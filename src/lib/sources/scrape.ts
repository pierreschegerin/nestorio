import { isSourceUrlAllowed } from "@/lib/sources/url-policy";
import "server-only";

import type { ParsedSourceReview } from "@/types/source-ingestion";
import { scrapeTrustpilotReviews } from "@/lib/sources/trustpilot";

function googleDate(value: unknown): string | null {
  if (typeof value === "number") return new Date(value > 10_000_000_000 ? value : value * 1000).toISOString();
  if (typeof value !== "string" || !value.trim()) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function googleReview(value: unknown, index: number): ParsedSourceReview | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const authorObject = row.authorAttribution as Record<string, unknown> | undefined;
  const author = typeof row.author_name === "string" ? row.author_name : typeof authorObject?.displayName === "string" ? authorObject.displayName : null;
  const textObject = row.text as Record<string, unknown> | undefined;
  const content = typeof row.text === "string" ? row.text : typeof textObject?.text === "string" ? textObject.text : typeof row.originalText === "string" ? row.originalText : "";
  const ratingValue = row.rating ?? row.stars;
  const rating = typeof ratingValue === "number" ? ratingValue : Number(ratingValue);
  if (!content.trim() || !Number.isFinite(rating) || rating < 1 || rating > 5) return null;
  const dateValue = row.time ?? row.publishTime ?? row.relativeTimeDescription;
  const url = typeof row.googleMapsUri === "string" ? row.googleMapsUri : typeof row.author_url === "string" ? row.author_url : "";
  const externalId = typeof row.name === "string" ? row.name : typeof row.reviewId === "string" ? row.reviewId : `${author ?? "google"}-${rating}-${index}-${content.slice(0, 48)}`;
  return {
    externalId,
    author,
    rating,
    title: null,
    content: content.trim(),
    publishedAt: googleDate(dateValue),
    rawData: { ...row, source: "Google", googleMapsUri: url || undefined },
  };
}

function extractGoogleReviews(value: unknown): ParsedSourceReview[] {
  const results: ParsedSourceReview[] = [];
  const seen = new Set<string>();
  const visit = (node: unknown) => {
    if (Array.isArray(node)) {
      for (const item of node) visit(item);
      return;
    }
    if (!node || typeof node !== "object") return;
    const row = node as Record<string, unknown>;
    const candidate = googleReview(row, results.length);
    if (candidate && !seen.has(candidate.externalId)) {
      seen.add(candidate.externalId);
      results.push(candidate);
    }
    Object.values(row).forEach(visit);
  };
  visit(value);
  return results.slice(0, 20);
}

function extractPlaceId(targetUrl: string): string | null {
  const url = new URL(targetUrl);
  const queryId = url.searchParams.get("query_place_id") ?? url.searchParams.get("place_id");
  if (queryId) return queryId;
  const dataMatch = url.pathname.match(/!1s(ChI[a-zA-Z0-9_-]+)/);
  if (dataMatch?.[1]) return dataMatch[1];
  const placeMatch = url.pathname.match(/\/place\/([^/]+)/);
  if (placeMatch?.[1]) return decodeURIComponent(placeMatch[1]);
  return null;
}

async function scrapeGoogleWithPlaces(targetUrl: string, apiKey: string): Promise<ParsedSourceReview[]> {
  const placeId = extractPlaceId(targetUrl);
  const url = new URL("https://places.googleapis.com/v1/places:searchText");
  const mapsUrl = new URL(targetUrl);
  const query = mapsUrl.searchParams.get("query") ?? decodeURIComponent(mapsUrl.pathname.split("/place/")[1]?.split("/")[0] ?? "");
  const response = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(20000),
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": apiKey, "X-Goog-FieldMask": "places.id,places.reviews" },
    body: JSON.stringify(placeId ? { textQuery: query || placeId, pageSize: 1 } : { textQuery: query, pageSize: 1 }),
  });
  if (!response.ok) throw new Error(`Google Places a répondu HTTP ${response.status}.`);
  const payload = await response.json() as { places?: Array<{ id?: string; reviews?: unknown[] }> };
  const place = placeId ? payload.places?.find((entry) => entry.id === placeId) ?? payload.places?.[0] : payload.places?.[0];
  return extractGoogleReviews(place?.reviews ?? []);
}

async function scrapeGoogleDirect(targetUrl: string): Promise<ParsedSourceReview[]> {
  const response = await fetch(targetUrl, { redirect: "error", signal: AbortSignal.timeout(20000),
    headers: {
      "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "Accept-Language": "fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7",
    },
  });
  if (!response.ok) throw new Error(`Google Maps a répondu HTTP ${response.status}.`);
  const html = await response.text();
  const documents: unknown[] = [];
  const pattern = /<script[^>]*>([\s\S]*?)<\/script>/gi;
  for (const match of html.matchAll(pattern)) {
    if (!match[1].includes("review") && !match[1].includes("Review")) continue;
    try { documents.push(JSON.parse(match[1]) as unknown); } catch { /* Google embeds non-JSON scripts too. */ }
  }
  const reviews = extractGoogleReviews(documents);
  if (!reviews.length) throw new Error("Aucun avis Google lisible n’a été trouvé. Configurez GOOGLE_PLACES_API_KEY pour importer cette page.");
  return reviews;
}

export async function scrapeSourceReviews(platform: "trustpilot" | "google", targetUrl: string): Promise<ParsedSourceReview[]> {
  if (!isSourceUrlAllowed(platform, targetUrl)) throw new Error("URL de source refusée.");
  if (platform === "trustpilot") return scrapeTrustpilotReviews(targetUrl);
  const apiKey = process.env.GOOGLE_PLACES_API_KEY;
  return apiKey ? scrapeGoogleWithPlaces(targetUrl, apiKey) : scrapeGoogleDirect(targetUrl);
}

function actorReview(value: unknown, index: number, platform: "trustpilot" | "google"): ParsedSourceReview | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const author = [row.author, row.authorName, row.reviewerName, (row.reviewer as Record<string, unknown> | undefined)?.name]
    .find((entry): entry is string => typeof entry === "string") ?? null;
  const ratingValue = row.rating ?? row.stars ?? row.starRating;
  const rating = typeof ratingValue === "number" ? ratingValue : Number(ratingValue);
  const contentValue = row.text ?? row.reviewText ?? row.content ?? row.comment;
  const content = typeof contentValue === "string" ? contentValue.trim() : "";
  if (!content || !Number.isFinite(rating) || rating < 1 || rating > 5) return null;
  const dateValue = row.publishedAt ?? row.publishedDate ?? row.date ?? row.createdAt;
  return {
    externalId: String(row.id ?? row.reviewId ?? `${platform}-${author ?? "review"}-${rating}-${index}-${content.slice(0, 60)}`),
    author,
    rating,
    title: typeof row.title === "string" ? row.title : null,
    content,
    publishedAt: googleDate(dateValue),
    rawData: { ...row, source: platform === "google" ? "Google" : "Trustpilot" },
  };
}

export async function scrapeWithApify(platform: "trustpilot" | "google", targetUrl: string): Promise<ParsedSourceReview[]> {
  if (!isSourceUrlAllowed(platform, targetUrl)) throw new Error("URL de source refusée.");
  const token = process.env.APIFY_API_TOKEN;
  if (!token) throw new Error("La variable APIFY_API_TOKEN est requise pour l’ingestion automatique.");
  const actorId = platform === "google" ? "apify~google-maps-scraper" : "apify~trustpilot-scraper";
  const runResponse = await fetch(`https://api.apify.com/v2/acts/${actorId}/runs?waitForFinish=120&timeout=120&maxItems=30&maxTotalChargeUsd=2`, {
    redirect: "error",
    signal: AbortSignal.timeout(130000),
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(platform === "google"
      ? { startUrls: [{ url: targetUrl }], maxReviews: 30, language: "fr" }
      : { startUrls: [{ url: targetUrl }], maxReviews: 30, language: "fr" }),
  });
  if (!runResponse.ok) throw new Error(`Apify a refusé le scraper ${platform} (HTTP ${runResponse.status}).`);
  const run = await runResponse.json() as { data?: { id?: string; status?: string; defaultDatasetId?: string } };
  const datasetId = run.data?.defaultDatasetId;
  if (!datasetId || run.data?.status === "FAILED" || run.data?.status === "ABORTED") throw new Error(`Le scraper Apify ${platform} n’a pas pu terminer.`);
  const datasetResponse = await fetch(`https://api.apify.com/v2/datasets/${encodeURIComponent(datasetId)}/items?clean=true&format=json&limit=100`, { headers: { Authorization: `Bearer ${token}` }, redirect: "error", signal: AbortSignal.timeout(20000) });
  if (!datasetResponse.ok) throw new Error(`Impossible de récupérer les avis depuis Apify (HTTP ${datasetResponse.status}).`);
  const items = await datasetResponse.json() as unknown[];
  return items.map((item, index) => actorReview(item, index, platform)).filter((item): item is ParsedSourceReview => item !== null).slice(0, 30);
}
