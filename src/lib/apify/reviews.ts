import type { NormalizedReview, ApifyReviewPlatform, ApifyReviewSource } from "@/types/source-ingestion";

export function apifyReviewJob(
  source: ApifyReviewSource,
  lastScrapedAt: string | null,
  limit: number,
) {
  const { platform, url, country = "fr", placeId } = source;
  const since = lastScrapedAt ? calendarDate(lastScrapedAt) : undefined;
  if (platform === "google_maps") {
    return {
      actor: "compass/google-maps-reviews-scraper",
      input: {
        ...(placeId && /^(ChIJ|GhIJ)[A-Za-z0-9_-]{23}$/.test(placeId)
          ? { placeIds: [placeId] }
          : { startUrls: [{ url }] }),
        maxReviews: limit,
        reviewsSort: "newest",
        language: "fr",
        reviewsOrigin: "google",
        personalData: true,
        ...(since && { reviewsStartDate: since }),
      },
    };
  }
  if (platform === "tripadvisor") {
    return {
      actor: "thewolves/tripadvisor-reviews-scraper",
      input: { startUrls: [url], maxItems: limit, ...(since && { since }) },
    };
  }
  return {
    actor: "actorlab/app-reviews-scraper",
    input: {
      apps: [url],
      countries: [country],
      language: "fr",
      sort: "newest",
      maxReviewsPerApp: limit,
      includeAppDetails: false,
      ...(since && { sinceDate: since }),
    },
  };
}

function calendarDate(value: string) {
  const day = value.match(/^\d{4}-\d{2}-\d{2}/)?.[0];
  const date = new Date(value);
  const midnight = new Date(day ?? "");
  if (!Number.isFinite(midnight.getTime()) || !Number.isFinite(date.getTime())
    || midnight.toISOString().slice(0, 10) !== day) return undefined;
  return date.toISOString().slice(0, 10);
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? value as Record<string, unknown> : {};
}

function asText(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function normalizeReview(value: unknown, platform: ApifyReviewPlatform): NormalizedReview | null {
  const row = asRecord(value);
  if (platform === "app_store" || platform === "google_play") {
    if (row.recordType !== "review") return null;
    const store = row.store === "apple" ? "app_store" : row.store === "google" ? "google_play" : null;
    if (store !== platform) return null;
    platform = store;
  }

  const user = asRecord(row.userProfile);
  const externalId = row.reviewId ?? row.id;
  const id = typeof externalId === "number" && Number.isSafeInteger(externalId)
    ? String(externalId)
    : asText(externalId);
  const ratingValue = platform === "google_maps" ? row.stars : row.rating;
  const rating = typeof ratingValue === "string" || typeof ratingValue === "number" ? Number(ratingValue) : NaN;
  const rawDate = asText(row.publishedAtDate ?? row.publishedDate ?? row.date);
  const date = rawDate && calendarDate(rawDate) ? new Date(rawDate) : null;
  if (!id || !Number.isFinite(rating) || rating < 1 || rating > 5 || !date) return null;

  return {
    externalId: id,
    platform,
    authorName: (asText(row.name ?? row.author ?? user.displayName ?? user.username) ?? "Client Anonyme").slice(0, 300),
    rating,
    title: asText(row.title),
    content: (asText(row.text ?? row.textTranslated) ?? "").slice(0, 8000),
    publishedAt: date.toISOString(),
    ownerReply: asText(row.responseFromOwnerText ?? asRecord(row.ownerResponse).text ?? row.replyText),
    language: asText(row.originalLanguage ?? row.language ?? row.lang),
  };
}

export function normalizeApifyReviews(
  items: unknown[], platform: ApifyReviewPlatform, limit: number, expectedPlaceId?: string,
) {
  const reviews = new Map<string, NormalizedReview>();
  let invalid = 0;
  let googlePlaceId: string | null = null;
  for (const item of items) {
    const row = asRecord(item);
    const candidates = Array.isArray(row.reviews) ? row.reviews : [item];
    for (const candidate of candidates) {
      const review = normalizeReview(candidate, platform);
      if (!review) {
        if (row.recordType !== "app") invalid++;
        continue;
      }
      // Historical Google search URLs can match multiple places.
      if (platform === "google_maps") {
        const placeId = asText(asRecord(candidate).placeId) ?? (expectedPlaceId ? asText(row.placeId) : null);
        if (expectedPlaceId && placeId !== expectedPlaceId) {
          invalid++;
          continue;
        }
        googlePlaceId ??= placeId;
        if (placeId && googlePlaceId !== placeId) continue;
      }
      if (!reviews.has(review.externalId)) reviews.set(review.externalId, review);
    }
  }
  return { reviews: [...reviews.values()].slice(0, limit), invalid };
}
