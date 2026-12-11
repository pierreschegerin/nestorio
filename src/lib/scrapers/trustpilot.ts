import "server-only";

import { setTimeout as delay } from "node:timers/promises";
import { z } from "zod";

import { detectReviewSourceUrl } from "@/lib/sources/review-source-url";
import type { NormalizedReview } from "@/types/source-ingestion";

const pageSize = 20;
const pageDelayMs = 400;
const headers = {
  "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.8",
};

const reviewSchema = z.object({
  id: z.string().trim().min(1),
  rating: z.union([z.number(), z.string()]).transform(Number).pipe(z.number().int().min(1).max(5)),
  dates: z.object({ publishedDate: z.iso.datetime({ offset: true }) }),
  consumer: z.object({ displayName: z.string().nullish() }).nullish(),
  title: z.string().nullish(),
  text: z.string().nullish(),
  reply: z.object({ message: z.string().nullish() }).nullish(),
  language: z.string().nullish(),
});
const pageSchema = z.object({
  props: z.object({ pageProps: z.object({ reviews: z.array(z.unknown()) }) }),
});

export class TrustpilotScrapeError extends Error {}

function normalizeReview(value: unknown): NormalizedReview | undefined {
  const parsed = reviewSchema.safeParse(value);
  if (!parsed.success) return undefined;
  const review = parsed.data;
  return {
    externalId: review.id,
    platform: "trustpilot",
    authorName: review.consumer?.displayName || "Client Trustpilot",
    rating: review.rating,
    title: review.title || null,
    content: review.text || "",
    publishedAt: new Date(review.dates.publishedDate).toISOString(),
    ownerReply: review.reply?.message || null,
    language: review.language || "fr",
  };
}

function extractPage(html: string) {
  const script = html.match(/<script\b[^>]*\sid\s*=\s*(?:"__NEXT_DATA__"|'__NEXT_DATA__')[^>]*>([\s\S]*?)<\/script>/i);
  if (!script) throw new TrustpilotScrapeError("Les données d’avis sont absentes de la page Trustpilot.");

  let payload: unknown;
  try {
    payload = JSON.parse(script[1]);
  } catch {
    throw new TrustpilotScrapeError("Les données d’avis de la page Trustpilot sont illisibles.");
  }
  const parsed = pageSchema.safeParse(payload);
  const rows = parsed.data?.props?.pageProps?.reviews;
  if (!rows) throw new TrustpilotScrapeError("Les données d’avis sont absentes de la page Trustpilot.");

  const reviews = rows.slice(0, pageSize).map(normalizeReview)
    .filter((review) => review !== undefined);
  if (rows.length && !reviews.length) {
    throw new TrustpilotScrapeError("La page Trustpilot ne contient aucun avis exploitable.");
  }
  return { reviews, count: rows.length };
}

async function fetchPage(canonicalUrl: string, page: number, signal?: AbortSignal) {
  const url = new URL(canonicalUrl);
  url.searchParams.set("sort", "recency");
  url.searchParams.set("page", String(page));

  const timeout = AbortSignal.timeout(20000);
  const response = await fetch(url, {
    headers,
    cache: "no-store",
    redirect: "error",
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (response.status === 404) throw new TrustpilotScrapeError("Page Trustpilot introuvable");
  if (response.status === 403 || response.status === 429) {
    throw new TrustpilotScrapeError(`Trustpilot bloque temporairement la collecte (HTTP ${response.status}). Réessayez plus tard.`);
  }
  if (!response.ok) throw new TrustpilotScrapeError(`Trustpilot a répondu avec le statut HTTP ${response.status}.`);
  return extractPage(await response.text());
}

export async function scrapeTrustpilotReviews(
  canonicalUrl: string,
  lastSyncedAt: string | null,
  signal?: AbortSignal,
  maxReviews?: number,
) {
  const source = detectReviewSourceUrl(canonicalUrl);
  if (source?.platform !== "trustpilot") throw new TrustpilotScrapeError("URL Trustpilot invalide.");

  const cutoff = lastSyncedAt ? Date.parse(lastSyncedAt) : -Infinity;
  const maxPages = maxReviews === undefined ? (lastSyncedAt ? 2 : 3) : Math.ceil(maxReviews / pageSize);
  const reviews = new Map<string, NormalizedReview>();

  for (let page = 1; page <= maxPages; page += 1) {
    if (page > 1) await delay(pageDelayMs, undefined, { signal });
    const result = await fetchPage(source.url, page, signal);
    const recent = result.reviews.filter((review) => Date.parse(review.publishedAt) > cutoff);
    for (const review of recent) reviews.set(review.externalId, review);

    if (reviews.size >= (maxReviews ?? Infinity) || result.count < pageSize || (lastSyncedAt && recent.length < pageSize)) break;
  }

  return [...reviews.values()].slice(0, maxReviews);
}

export function mockTrustpilotReviews(publishedAt: string): NormalizedReview[] {
  return [
    {
      externalId: "mock-trustpilot-1",
      platform: "trustpilot",
      authorName: "Camille",
      rating: 5,
      title: "Livraison rapide",
      content: "La commande est arrivée à la date prévue.",
      publishedAt,
      ownerReply: "Merci pour votre retour.",
      language: "fr",
    },
    {
      externalId: "mock-trustpilot-2",
      platform: "trustpilot",
      authorName: "Client Trustpilot",
      rating: 4,
      title: null,
      content: "",
      publishedAt,
      ownerReply: null,
      language: "fr",
    },
  ];
}
