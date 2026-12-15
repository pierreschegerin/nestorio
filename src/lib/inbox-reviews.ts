import { getImportedReviewReply } from "@/lib/review-metrics";
import { detectReviewSourceUrl, reviewSourceLabels, reviewSourcePlatform } from "@/lib/sources/review-source-url";
import type { EstablishmentAudit } from "@/types/audit";
import type { DashboardSource, EnrichedReview, InboxReview } from "@/types/dashboard";

const relativeTime = new Intl.RelativeTimeFormat("fr-FR", { numeric: "always", style: "short" });

function relativeDate(timestamp: number, now: number) {
  if (!Number.isFinite(timestamp)) return "Date inconnue";

  const minutes = Math.max(0, Math.floor((now - timestamp) / 60_000));
  if (minutes === 0) return "À l’instant";
  if (minutes < 60) return relativeTime.format(-minutes, "minute");
  if (minutes < 1_440) return relativeTime.format(-Math.floor(minutes / 60), "hour");
  const days = Math.floor(minutes / 1_440);
  if (days < 30) return relativeTime.format(-days, "day");
  if (days < 365) return relativeTime.format(-Math.floor(days / 30), "month");
  return relativeTime.format(-Math.floor(days / 365), "year");
}

export function toInboxReviews(
  reviews: EnrichedReview[],
  sources: DashboardSource[],
  audit: EstablishmentAudit | null,
  now: Date,
): InboxReview[] {
  const destinations = new Map(sources.map((source) => {
    const platform = reviewSourcePlatform(source.platform);
    const destination = detectReviewSourceUrl(source.target_url);
    const isGoogle = platform === "google_maps";
    return [source.id, {
      isGoogle,
      label: isGoogle ? "Google" : platform ? reviewSourceLabels[platform] : "la source",
      url: platform && destination?.platform === platform ? destination.url : null,
    }];
  }));
  const auditDrafts = new Map(audit?.unansweredReviews.map((review) => [review.id, review.suggestedReply]));

  return reviews.map((review) => {
    const date = review.published_at ?? review.created_at ?? null;
    const timestamp = Date.parse(date ?? "");
    const source = destinations.get(review.source_id) ?? null;
    return {
      timestamp: Number.isFinite(timestamp) ? timestamp : Number.NEGATIVE_INFINITY,
      review: {
        id: review.id,
        firstName: review.author?.trim().split(/\s+/u)[0] || "Anonyme",
        rating: review.rating,
        content: review.content || review.title || "Avis sans commentaire",
        date: Number.isFinite(timestamp) ? date : null,
        relativeDate: relativeDate(timestamp, now.getTime()),
        status: review.status,
        ownerReply: getImportedReviewReply(review),
        suggestedReply: source?.isGoogle ? auditDrafts.get(review.external_id) ?? null : null,
        frustration: review.analysis?.key_frustration,
        featureRequested: review.analysis?.feature_requested,
        source,
      },
    };
  }).sort((left, right) => right.timestamp - left.timestamp).map(({ review }) => review);
}
