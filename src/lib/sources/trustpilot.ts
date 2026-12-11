import { isSourceUrlAllowed } from "@/lib/sources/url-policy";
import "server-only";

import { createHash } from "node:crypto";

import type { ParsedSourceReview } from "@/types/source-ingestion";

function readString(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number") return String(value);
  return null;
}

function parseDate(value: unknown): string | null {
  const raw = readString(value);
  if (!raw) return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function extractReviewObjects(value: unknown, found: ParsedSourceReview[]): void {
  if (Array.isArray(value)) {
    value.forEach((entry) => extractReviewObjects(entry, found));
    return;
  }
  if (!value || typeof value !== "object") return;

  const record = value as Record<string, unknown>;
  const consumer = record.consumer as Record<string, unknown> | undefined;
  const authorObject = record.author as Record<string, unknown> | undefined;
  const dates = record.dates as Record<string, unknown> | undefined;
  const ratingValue = record.rating ?? record.stars ?? (record.reviewRating as Record<string, unknown> | undefined)?.ratingValue;
  const rating = typeof ratingValue === "number" ? ratingValue : Number(ratingValue);
  const content = readString(record.text ?? record.reviewBody ?? record.content);

  if (content && Number.isFinite(rating) && rating >= 1 && rating <= 5) {
    const author = readString(consumer?.displayName) ?? readString(authorObject?.name) ?? readString(record.authorName) ?? readString(record.consumerName);
    const publishedAt = parseDate(dates?.publishedDate ?? record.publishedAt ?? record.datePublished ?? record.createdAt);
    const title = readString(record.title ?? record.headline);
    const providedId = readString(record.id ?? record.reviewId);
    const externalId = providedId ?? createHash("sha256").update(`${author ?? ""}|${rating}|${publishedAt ?? ""}|${content}`).digest("hex");
    found.push({ externalId, author, rating, title, content, publishedAt, rawData: record });
  }

  Object.values(record).forEach((entry) => extractReviewObjects(entry, found));
}

function unique(reviews: ParsedSourceReview[]): ParsedSourceReview[] {
  const byId = new Map<string, ParsedSourceReview>();
  for (const review of reviews) byId.set(review.externalId, review);
  return [...byId.values()];
}

function parseHtml(html: string): ParsedSourceReview[] {
  const documents: unknown[] = [];
  const nextData = html.match(/<script[^>]*id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i);
  if (nextData?.[1]) {
    try { documents.push(JSON.parse(nextData[1]) as unknown); } catch { /* Try JSON-LD below. */ }
  }
  const jsonLdPattern = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  for (const match of html.matchAll(jsonLdPattern)) {
    try { documents.push(JSON.parse(match[1]) as unknown); } catch { /* Ignore unrelated JSON-LD. */ }
  }
  const found: ParsedSourceReview[] = [];
  documents.forEach((document) => extractReviewObjects(document, found));
  return unique(found);
}

function parseJson(payload: unknown): ParsedSourceReview[] {
  const found: ParsedSourceReview[] = [];
  extractReviewObjects(payload, found);
  return unique(found);
}

function findBusinessUnitId(payload: unknown, domain: string): string | null {
  if (Array.isArray(payload)) {
    for (const item of payload) { const id = findBusinessUnitId(item, domain); if (id) return id; }
    return null;
  }
  if (!payload || typeof payload !== "object") return null;
  const record = payload as Record<string, unknown>;
  if (typeof record.businessUnitId === "string") return record.businessUnitId;
  const name = record.name as Record<string, unknown> | string | undefined;
  const identifyingName = typeof name === "string" ? name : name?.identifying;
  const domainValue = record.domain ?? record.websiteUrl ?? identifyingName;
  const normalized = typeof domainValue === "string" ? domainValue.replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0] : "";
  if (typeof record.id === "string" && (normalized === domain || normalized.endsWith(`.${domain}`) || domain.endsWith(`.${normalized}`))) return record.id;
  for (const child of Object.values(record)) { const id = findBusinessUnitId(child, domain); if (id) return id; }
  return null;
}

const browserHeaders = {
  "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "Accept-Language": "fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7",
};

async function fetchPublicJson(targetUrl: string): Promise<ParsedSourceReview[]> {
  const pageUrl = new URL(targetUrl);
  const businessDomain = decodeURIComponent(pageUrl.pathname.split("/review/")[1]?.split(/[/?#]/)[0] ?? "");
  if (!businessDomain) throw new Error("Impossible de déterminer le domaine de l’entreprise depuis l’URL Trustpilot.");
  const headers = { ...browserHeaders, Accept: "application/json,text/plain,*/*", Referer: targetUrl };
  const searchUrl = new URL(`https://${pageUrl.hostname}/api/categories/business-units/search`);
  searchUrl.searchParams.set("query", businessDomain);
  const searchResponse = await fetch(searchUrl, { headers, redirect: "error", signal: AbortSignal.timeout(20000) });
  if (!searchResponse.ok) throw new Error(`L’API de recherche Trustpilot a répondu HTTP ${searchResponse.status}.`);
  const businessUnitId = findBusinessUnitId(await searchResponse.json() as unknown, businessDomain);
  if (!businessUnitId) throw new Error(`Aucune Business Unit Trustpilot trouvée pour ${businessDomain}.`);
  const reviewsUrl = new URL(`https://${pageUrl.hostname}/api/reviews/business-units/${encodeURIComponent(businessUnitId)}/reviews`);
  reviewsUrl.searchParams.set("language", "fr"); reviewsUrl.searchParams.set("perPage", "20"); reviewsUrl.searchParams.set("page", "1");
  const response = await fetch(reviewsUrl, { headers, redirect: "error", signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error(`L’API publique des avis Trustpilot a répondu HTTP ${response.status}.`);
  return parseJson(await response.json() as unknown).slice(0, 20);
}

export async function scrapeTrustpilotReviews(targetUrl: string): Promise<ParsedSourceReview[]> {
  const url = new URL(targetUrl);
  if (!isSourceUrlAllowed("trustpilot", url.toString())) throw new Error("L’URL doit pointer vers trustpilot.com.");
  const response = await fetch(targetUrl, { redirect: "error", signal: AbortSignal.timeout(20000), headers: { ...browserHeaders, Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8" } });
  if (response.status === 403) return fetchPublicJson(targetUrl);
  if (!response.ok) throw new Error(`Trustpilot a répondu avec le statut HTTP ${response.status}.`);
  const reviews = parseHtml(await response.text()).slice(0, 20);
  return reviews.length ? reviews : fetchPublicJson(targetUrl);
}
