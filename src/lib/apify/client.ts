import "server-only";

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { MAX_REVIEWS_PER_COLLECTION, MIN_REVIEWS_PER_COLLECTION } from "@/lib/sources/review-limit";
import { mockApifyReviews } from "./mock-reviews";
import { apifyReviewJob, normalizeApifyReviews } from "./reviews";
import type { ApifyReviewPlatform, ApifyReviewSource } from "@/types/source-ingestion";

const endpoint = "https://api.apify.com/v2";
const runningStatuses = new Set(["READY", "RUNNING", "TIMING-OUT", "ABORTING"]);

function configuredLimit() {
  const value = Number(process.env.APIFY_REVIEW_LIMIT ?? MAX_REVIEWS_PER_COLLECTION);
  return Number.isInteger(value) && value >= MIN_REVIEWS_PER_COLLECTION && value <= MAX_REVIEWS_PER_COLLECTION
    ? value
    : MAX_REVIEWS_PER_COLLECTION;
}

export function isMockScraperEnabled() {
  return process.env.NODE_ENV !== "production" && process.env.USE_MOCK_SCRAPER === "true";
}

async function apifyJson<T>(path: string, token: string, signal: AbortSignal, input?: Record<string, unknown>): Promise<T> {
  const response = await fetch(endpoint + path, {
    method: input ? "POST" : "GET",
    headers: { Authorization: `Bearer ${token}`, ...(input && { "Content-Type": "application/json" }) },
    body: input ? JSON.stringify(input) : undefined,
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.any([signal, AbortSignal.timeout(18000)]),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { error?: { type?: string } } | null;
    const type = body?.error?.type?.match(/^[a-z0-9_-]{1,80}$/i)?.[0];
    throw new Error(`Apify HTTP ${response.status}${type ? ` (${type})` : ""} sur ${path.split("?")[0]}.`);
  }
  return response.json() as Promise<T>;
}

interface ActorResponse {
  data: { id: string; status: string; defaultDatasetId?: string };
}

async function readDataset(actor: string, input: Record<string, unknown>, maxReviews: number, signal: AbortSignal) {
  const token = process.env.APIFY_API_TOKEN;
  if (!token) throw new Error("APIFY_API_TOKEN est absent.");

  const options = new URLSearchParams({ timeout: "115", maxItems: String(maxReviews), maxTotalChargeUsd: "2" });
  let { data: run } = await apifyJson<ActorResponse>(`/actors/${actor.replace("/", "~")}/runs?${options}`, token, signal, input);
  const runId = encodeURIComponent(run.id);
  try {
    while (runningStatuses.has(run.status)) {
      ({ data: run } = await apifyJson<ActorResponse>(`/actor-runs/${runId}?waitForFinish=10`, token, signal));
    }
  } catch (error) {
    throw new Error(`Suivi du run Apify ${runId} interrompu.`, { cause: error });
  }
  if (run.status !== "SUCCEEDED" || !run.defaultDatasetId) {
    throw new Error(`Run Apify ${runId} terminé avec le statut ${run.status} (dataset: ${run.defaultDatasetId ?? "absent"}).`);
  }
  return apifyJson<unknown>(`/datasets/${encodeURIComponent(run.defaultDatasetId)}/items?clean=true&format=json&limit=${maxReviews}`, token, signal);
}

async function readMock(platform: ApifyReviewPlatform, now: string) {
  // The preexisting cache captures Google Maps output only.
  if (platform === "google_maps") {
    try {
      return JSON.parse(await readFile(join(process.cwd(), "tmp", "last_apify_response.json"), "utf8")) as unknown;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }
  return mockApifyReviews(platform, now);
}

export async function collectApifyReviews(
  source: ApifyReviewSource,
  lastScrapedAt: string | null,
  startedAt: string,
  signal: AbortSignal,
  requestedLimit = MAX_REVIEWS_PER_COLLECTION,
) {
  // The public audit always takes the latest 100. Workspace sync keeps its configured cap.
  const maxReviews = source.placeId ? MAX_REVIEWS_PER_COLLECTION : Math.min(configuredLimit(), requestedLimit);
  const { actor, input } = apifyReviewJob(source, lastScrapedAt, maxReviews);
  const mock = isMockScraperEnabled();
  const items = mock
    ? await readMock(source.platform, startedAt)
    : await readDataset(actor, input, maxReviews, AbortSignal.any([signal, AbortSignal.timeout(145000)]));
  if (!Array.isArray(items)) throw new Error(`Dataset Apify invalide pour ${actor}.`);

  const { reviews, invalid } = normalizeApifyReviews(items, source.platform, maxReviews, mock ? undefined : source.placeId);
  if (invalid) {
    console.error("[source-ingestion] Avis Apify invalides", { actor, invalid, valid: reviews.length });
    if (!reviews.length) throw new Error(`Le dataset de ${actor} ne contient aucun avis exploitable.`);
  }
  return reviews;
}
