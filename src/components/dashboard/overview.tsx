import { Star } from "lucide-react";

import { monthlyMetrics } from "@/lib/review-metrics";
import { detectReviewSourceUrl, reviewSourceLabels, reviewSourcePlatform } from "@/lib/sources/review-source-url";
import type { EstablishmentAudit } from "@/types/audit";
import type { InboxReview, ProjectDashboardData } from "@/types/dashboard";

import { ReviewInbox } from "./review-inbox";

const number = new Intl.NumberFormat("fr-FR");
const rating = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const ratingChange = new Intl.NumberFormat("fr-FR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
  signDisplay: "exceptZero",
});
const month = new Intl.DateTimeFormat("fr-FR", { month: "numeric", year: "numeric", timeZone: "Europe/Paris" });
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

export function Overview({
  data,
  projectId,
  audit,
}: {
  data: ProjectDashboardData;
  projectId: string;
  audit: EstablishmentAudit | null;
}) {
  const now = new Date();
  const currentMonth = month.format(now);
  const sources = new Map(data.sources.map((source) => {
    const platform = reviewSourcePlatform(source.platform);
    const destination = detectReviewSourceUrl(source.target_url);
    const isGoogle = platform === "google_maps";
    return [source.id, {
      isGoogle,
      label: isGoogle ? "Google" : platform ? reviewSourceLabels[platform] : "la source",
      url: platform && destination?.platform === platform ? destination.url : null,
    }];
  }));
  const googleReviews = data.reviews.filter((review) => sources.get(review.source_id)?.isGoogle);
  const average = googleReviews.length
    ? googleReviews.reduce((sum, review) => sum + review.rating, 0) / googleReviews.length
    : null;
  const delta = monthlyMetrics(googleReviews, now)[0].delta;
  const received = data.reviews.filter((review) => {
    const timestamp = Date.parse(review.published_at ?? review.created_at ?? "");
    return Number.isFinite(timestamp) && timestamp <= now.getTime() && month.format(timestamp) === currentMonth;
  }).length;

  const auditDrafts = new Map(audit?.unansweredReviews.map((review) => [review.id, review.suggestedReply]));
  const reviews: InboxReview[] = data.reviews
    .map((review) => {
      const date = review.published_at ?? review.created_at ?? null;
      const timestamp = Date.parse(date ?? "");
      const source = sources.get(review.source_id) ?? null;
      const importedReply = (review.raw_data as { ownerReply?: unknown } | null)?.ownerReply;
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
          ownerReply: typeof importedReply === "string" && importedReply.trim() ? importedReply : null,
          suggestedReply: source?.isGoogle ? auditDrafts.get(review.external_id) ?? null : null,
          frustration: review.analysis?.key_frustration,
          featureRequested: review.analysis?.feature_requested,
          source,
        },
      };
    })
    .sort((left, right) => right.timestamp - left.timestamp)
    .map(({ review }) => review);

  const metrics = [
    { label: "Note Google", value: average === null ? "—" : rating.format(average), star: average !== null },
    {
      label: "Évolution sur 30 j",
      value: delta === null ? "—" : ratingChange.format(delta),
      star: delta !== null,
      color: delta !== null && delta >= 0.05 ? "text-success" : delta !== null && delta <= -0.05 ? "text-destructive" : "",
    },
    { label: "Avis ce mois-ci", value: number.format(received) },
  ];

  return (
    <>
      <h1 className="sr-only">Avis clients</h1>
      <dl className="grid grid-cols-3 gap-2 sm:gap-3">
        {metrics.map(({ label, value, star, color }) => (
          <div key={label} className="grid content-start gap-1.5 rounded-xl border border-border bg-card p-2.5 sm:p-4">
            <dt className="min-h-8 text-xs leading-4 text-muted-foreground sm:min-h-0 sm:text-sm">{label}</dt>
            <dd className={`flex items-center gap-1 text-xl leading-none font-semibold tracking-tight tabular-nums sm:text-2xl ${color ?? ""}`}>
              {value}
              {star && <Star aria-label="étoiles" className="size-3.5 fill-sun text-rating sm:size-4" />}
            </dd>
          </div>
        ))}
      </dl>
      <ReviewInbox reviews={reviews} projectId={projectId} />
    </>
  );
}
