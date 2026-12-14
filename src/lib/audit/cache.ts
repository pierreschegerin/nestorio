import "server-only";

import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { isMockScraperEnabled } from "@/lib/apify/client";
import { createClient } from "@/lib/supabase/server";
import type { AuditReviewCollection, EstablishmentAudit } from "@/types/audit";
import { auditReviewCollectionSchema, auditSchema, savedAuditSchema } from "./schema";

type ClaimStatus = "claimed" | "ready" | "waiting" | "rate_limited";

interface AuditCache {
  read(): Promise<EstablishmentAudit | null>;
  readPrevious(): Promise<{ audit: EstablishmentAudit; collection: AuditReviewCollection | null } | null>;
  claim(token: string): Promise<ClaimStatus>;
  save(token: string, audit: EstablishmentAudit, collection: AuditReviewCollection): Promise<void>;
  release(token: string): Promise<void>;
}

const ttl = 7 * 24 * 60 * 60 * 1000;
const localLeases = new Map<string, string>();

function localAuditCache(placeId: string, key: string): AuditCache {
  const directory = join(process.cwd(), "tmp", "establishment-audits");
  const file = join(directory, `${key}.json`);

  async function read() {
    try {
      const audit = auditSchema.safeParse(JSON.parse(await readFile(file, "utf8")) as unknown);
      return audit.success && audit.data.place.id === placeId
        && Date.parse(audit.data.analyzedAt) > Date.now() - ttl ? audit.data : null;
    } catch (error) {
      if (error instanceof SyntaxError || (error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  }

  return {
    read,
    async readPrevious() { return null; },
    async claim(token) {
      if (localLeases.has(placeId)) return "waiting";
      localLeases.set(placeId, token);
      try {
        if (!await read()) return "claimed";
      } catch (error) {
        localLeases.delete(placeId);
        throw error;
      }
      localLeases.delete(placeId);
      return "ready";
    },
    async save(token, audit) {
      if (localLeases.get(placeId) !== token) throw new Error("Bail d’audit local expiré.");
      const temporary = `${file}.${randomUUID()}.tmp`;
      await mkdir(directory, { recursive: true });
      try {
        await writeFile(temporary, JSON.stringify(audit));
        await rename(temporary, file);
        localLeases.delete(placeId);
      } finally {
        await rm(temporary, { force: true });
      }
    },
    async release(token) {
      if (localLeases.get(placeId) === token) localLeases.delete(placeId);
    },
  };
}

export function auditCacheKey(placeId: string, version: "v2" | "v3" = "v3") {
  // A new analysis version must regenerate reports built from the older prompt and selection.
  return `audit-${version}-${createHash("sha256").update(placeId).digest("hex")}`;
}

export async function createAuditCache(placeId: string, signal: AbortSignal): Promise<AuditCache> {
  const key = auditCacheKey(placeId);
  if (isMockScraperEnabled()) return localAuditCache(placeId, key);
  const db = await createClient({ serviceRole: true });
  const auditRow = () => db.from("establishment_audits");
  const operationSignal = () => AbortSignal.any([signal, AbortSignal.timeout(8000)]);

  return {
    async read() {
      const { data, error } = await auditRow().select("payload")
        .eq("place_id", key).gt("generated_at", new Date(Date.now() - ttl).toISOString())
        .abortSignal(operationSignal()).maybeSingle();
      if (error) throw error;
      return data ? auditSchema.parse(data.payload) : null;
    },
    async readPrevious() {
      const { data, error } = await auditRow().select("payload,review_collection")
        .eq("place_id", auditCacheKey(placeId, "v2"))
        .gt("generated_at", new Date(Date.now() - ttl).toISOString())
        .abortSignal(operationSignal()).maybeSingle();
      if (error) throw error;
      const audit = savedAuditSchema.safeParse(data?.payload).data;
      if (!audit || audit.place.id !== placeId) return null;
      const collection = auditReviewCollectionSchema.safeParse(data?.review_collection).data;
      return { audit, collection: collection?.reviews.length === audit.reviewCount ? collection : null };
    },
    async claim(token) {
      const { data, error } = await db.rpc("claim_establishment_audit", {
        requested_place_id: key,
        requested_token: token,
      }).abortSignal(operationSignal());
      if (error) throw error;
      if (data === "claimed" || data === "ready" || data === "waiting" || data === "rate_limited") return data;
      throw new Error("Statut de réservation d’audit inconnu.");
    },
    async save(token, audit, collection) {
      const { data, error } = await auditRow().update({
        payload: audit,
        review_collection: collection,
        generated_at: audit.analyzedAt,
        lease_token: null,
        lease_expires_at: null,
      }).eq("place_id", key).eq("lease_token", token).select("place_id")
        .abortSignal(operationSignal()).maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("Bail d’audit expiré.");
    },
    async release(token) {
      const { error } = await auditRow().update({ lease_token: null, lease_expires_at: null })
        .eq("place_id", key).eq("lease_token", token).abortSignal(AbortSignal.timeout(5000));
      if (error) throw error;
    },
  };
}
