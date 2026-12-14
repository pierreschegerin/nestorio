import "server-only";

import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { z } from "zod";

import { collectApifyReviews, isMockScraperEnabled } from "@/lib/apify/client";
import { getGeminiApiKey } from "@/lib/llm/gemini";
import { fetchGooglePlaces, googlePlacesUrl } from "@/lib/places/google-places";
import type { AuditPhase, AuditPlace, AuditPlaceHint, EstablishmentAudit } from "@/types/audit";
import { analyzeAudit } from "./analyze";
import { createAuditCache } from "./cache";
import { auditSchema } from "./schema";

export class AuditError extends Error {
  constructor(public readonly status: number, public readonly code: string, message: string, options?: ErrorOptions) {
    super(message, options);
  }
}

const googlePlaceSchema = z.object({
  id: z.string(),
  displayName: z.object({ text: z.string().trim().min(1) }),
  formattedAddress: z.string().trim().optional(),
  rating: z.number().min(1).max(5).optional(),
  googleMapsUri: z.url().optional(),
});

async function lookupPlace(id: string, hint: AuditPlaceHint, signal: AbortSignal) {
  if (isMockScraperEnabled()) {
    return { place: { id, name: hint.name ?? "Établissement de démonstration", address: hint.address ?? null, rating: null }, mapsUri: null };
  }

  const apiKey = process.env.GOOGLE_PLACES_API_KEY?.trim();
  if (!apiKey) throw new AuditError(503, "AUDIT_UNAVAILABLE", "L’audit gratuit est temporairement indisponible.");
  const url = new URL(`${googlePlacesUrl}/${id}`);
  url.searchParams.set("languageCode", "fr");
  const result = await fetchGooglePlaces(url, {
    headers: {
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": "id,displayName,formattedAddress,rating,googleMapsUri",
    },
    signal: AbortSignal.any([signal, AbortSignal.timeout(7000)]),
  }, googlePlaceSchema).catch(() => {
    throw new AuditError(502, "PLACE_LOOKUP_FAILED", "La fiche Google est introuvable ou temporairement indisponible.");
  });
  if (result.id !== id) {
    throw new AuditError(404, "PLACE_CHANGED", "Cette fiche Google a changé. Recherchez à nouveau l’établissement.");
  }

  const place: AuditPlace = {
    id,
    name: result.displayName.text,
    address: result.formattedAddress || null,
    rating: result.rating ?? null,
  };
  return { place, mapsUri: result.googleMapsUri ?? null };
}

function googleMapsUrl(place: AuditPlace, mapsUri: string | null) {
  // A CID targets one listing even when the actor cannot accept its Place ID directly.
  const uri = mapsUri ? new URL(mapsUri) : null;
  const cid = uri?.searchParams.get("cid");
  if (cid && /^\d+$/.test(cid)) return `https://www.google.com/maps?cid=${cid}`;
  const query = [place.name, place.address].filter(Boolean).join(" ");
  const params = new URLSearchParams({ api: "1", query, query_place_id: place.id });
  return `https://www.google.com/maps/search/?${params}`;
}

async function collectAuditSample(
  placeId: string, hint: AuditPlaceHint, signal: AbortSignal, onProgress?: (phase: AuditPhase) => void,
) {
  const { place, mapsUri } = await lookupPlace(placeId, hint, signal);
  onProgress?.("scraping");
  const collectedAt = new Date().toISOString();
  const sourceUrl = googleMapsUrl(place, mapsUri);
  const reviews = await collectApifyReviews({
    platform: "google_maps", url: sourceUrl, placeId,
  }, null, collectedAt, signal).catch(() => {
    throw new AuditError(502, "REVIEWS_UNAVAILABLE", "La collecte des avis Google a échoué. Réessayez dans un instant.");
  });

  if (isMockScraperEnabled() && reviews.length) {
    place.rating = reviews.reduce((total, review) => total + review.rating, 0) / reviews.length;
  }
  return { place, collection: { sourceUrl, collectedAt, reviews } };
}

export async function runAudit(
  placeId: string,
  hint: AuditPlaceHint,
  signal: AbortSignal,
  onProgress?: (phase: AuditPhase) => void,
): Promise<EstablishmentAudit> {
  const cache = await createAuditCache(placeId, signal);
  const token = randomUUID();

  while (true) {
    signal.throwIfAborted();
    const cached = await cache.read();
    if (cached) return cached;
    if (!getGeminiApiKey()) {
      throw new AuditError(503, "AUDIT_UNAVAILABLE", "L’analyse IA est temporairement indisponible.", {
        cause: new Error("GEMINI_API_KEY et ses alias sont absents ou vides."),
      });
    }
    const claim = await cache.claim(token);
    if (claim === "claimed") break;
    if (claim === "rate_limited") {
      throw new AuditError(429, "AUDIT_RATE_LIMITED", "Le nombre d’audits gratuits est momentanément atteint. Réessayez plus tard.");
    }
    await delay(3500, undefined, { signal });
  }

  try {
    onProgress?.("connecting");
    const previous = await cache.readPrevious();
    const { place, collection } = previous?.collection
      ? { place: previous.audit.place, collection: previous.collection }
      : await collectAuditSample(placeId, hint, signal, onProgress);
    const { reviews, collectedAt } = collection;

    onProgress?.("analysis");
    const analysis = await analyzeAudit(reviews, new Date(collectedAt), signal).catch((error: unknown) => {
      console.error("[Audit Gemini Error]", error);
      throw new AuditError(502, "ANALYSIS_FAILED", "L’analyse des avis a été interrompue. Réessayez dans un instant.", {
        cause: error,
      });
    });

    onProgress?.("finalizing");
    const audit = auditSchema.parse({
      place,
      analyzedAt: new Date().toISOString(),
      reviewCount: reviews.length,
      ...analysis,
    });
    await cache.save(token, audit, collection);
    return audit;
  } catch (error) {
    await cache.release(token).catch(() => console.error("[audit] Libération de la réservation impossible."));
    throw error;
  }
}
