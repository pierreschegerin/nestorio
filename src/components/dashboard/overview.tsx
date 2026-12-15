import { ArrowRight, Bell, CircleCheck, QrCode, Star } from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { toInboxReviews } from "@/lib/inbox-reviews";
import { isCriticalReview, monthlyMetrics } from "@/lib/review-metrics";
import { reviewSourcePlatform } from "@/lib/sources/review-source-url";
import type { EstablishmentAudit } from "@/types/audit";
import type { InboxReview, ProjectDashboardData } from "@/types/dashboard";

import { InsightsCharts } from "./insights-charts";
import { ReviewInbox } from "./review-inbox";
import { TrendAnalysis } from "./trend-analysis";

const number = new Intl.NumberFormat("fr-FR");
const rating = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const ratingChange = new Intl.NumberFormat("fr-FR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
  signDisplay: "exceptZero",
});
const month = new Intl.DateTimeFormat("fr-FR", { month: "numeric", year: "numeric", timeZone: "Europe/Paris" });

function RecentReviews({ reviews, projectId }: { reviews: InboxReview[]; projectId: string }) {
  return (
    <section aria-labelledby="latest-reviews-title" className="rp-panel self-start">
      <h2 id="latest-reviews-title">Derniers avis</h2>
      {reviews.length ? (
        <ul className="mt-2 divide-y divide-border">
          {reviews.slice(0, 5).map((review) => (
            <li key={review.id}>
              <Link href={{ pathname: "/dashboard/reviews", query: { projectId, review: review.id } }}
                className="grid gap-1.5 rounded-sm py-3 hover:bg-muted/50">
                <div className="flex items-start justify-between gap-2">
                  <span className="min-w-0 font-semibold wrap-anywhere">{review.firstName}</span>
                  <span className="flex shrink-0 items-center gap-1 text-sm tabular-nums">
                    {review.rating}/5 <Star aria-hidden="true" className="size-3.5 fill-sun text-rating" />
                  </span>
                </div>
                <p className="line-clamp-2 text-sm wrap-anywhere">{review.content}</p>
                <p className="text-xs text-muted-foreground">
                  {review.source?.label && <>{review.source.label} · </>}
                  {review.date ? <time dateTime={review.date}>{review.relativeDate}</time> : review.relativeDate}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="py-4 text-sm text-muted-foreground">Aucun avis reçu pour le moment.</p>}
      <Link href={{ pathname: "/dashboard/reviews", query: { projectId } }}
        className="flex min-h-11 items-center gap-2 rounded-sm border-t border-border text-sm font-medium hover:underline">
        Voir tous les avis <ArrowRight aria-hidden="true" className="size-4" />
      </Link>
    </section>
  );
}

export function Overview({ data, projectId, audit }: {
  data: ProjectDashboardData;
  projectId: string;
  audit: EstablishmentAudit | null;
}) {
  const now = new Date();
  const currentMonth = month.format(now);
  const googleSources = new Set(data.sources.filter((source) => reviewSourcePlatform(source.platform) === "google_maps").map((source) => source.id));
  const googleReviews = data.reviews.filter((review) => googleSources.has(review.source_id));
  const average = googleReviews.length
    ? googleReviews.reduce((sum, review) => sum + review.rating, 0) / googleReviews.length
    : null;
  const delta = monthlyMetrics(googleReviews, now)[0].delta;
  const received = data.reviews.filter((review) => {
    const timestamp = Date.parse(review.published_at ?? review.created_at ?? "");
    return Number.isFinite(timestamp) && timestamp <= now.getTime() && month.format(timestamp) === currentMonth;
  }).length;

  const reviews = toInboxReviews(data.reviews, data.sources, audit, now);
  const critical = data.reviews.filter(isCriticalReview).length;
  const AlertIcon = critical ? Bell : CircleCheck;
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl lg:text-3xl">
          <span className="lg:hidden">Avis clients</span>
          <span className="hidden lg:inline">Vue d’ensemble</span>
        </h1>
        <Link href={{ pathname: "/dashboard/collect", query: { projectId } }}
          className={buttonVariants({ className: "min-h-11" })}>
          <QrCode aria-hidden="true" /> QR Code
        </Link>
      </div>
      <Link href={{ pathname: "/dashboard/alerts", query: { projectId } }}
        className={`flex min-w-0 items-center gap-3 rounded-xl border border-border px-3 py-3 text-sm hover:bg-muted sm:px-4 ${critical ? "border-s-4 border-s-primary bg-accent/50 font-semibold" : "bg-card text-muted-foreground"}`}>
        <AlertIcon aria-hidden="true" className="size-5 shrink-0" />
        <span className="flex-1">{critical ? `${number.format(critical)} avis critique${critical > 1 ? "s" : ""} à traiter` : "Aucune alerte critique à traiter"}</span>
        <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
      </Link>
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
      <div className="min-w-0 lg:hidden">
        <ReviewInbox reviews={reviews} projectId={projectId} />
      </div>
      <div className="hidden min-w-0 items-start gap-5 lg:grid lg:grid-cols-[minmax(0,1.8fr)_minmax(14rem,1fr)]">
        <div className="grid min-w-0 gap-5">
          <TrendAnalysis audit={audit} projectId={projectId} />
          <section aria-labelledby="overview-activity-title" className="grid min-w-0 gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="overview-activity-title" className="text-lg">Évolution des avis</h2>
              <Link href={{ pathname: "/dashboard/analytics", query: { projectId } }}
                className="inline-flex items-center gap-1.5 rounded-sm text-sm font-medium hover:underline">
                Analyse &amp; IA <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
            <InsightsCharts dailyTrend={data.dailyTrend} themeSentiment={data.themeSentiment} feed={`/dashboard/reviews?${new URLSearchParams({ projectId })}`} />
          </section>
        </div>
        <RecentReviews reviews={reviews} projectId={projectId} />
      </div>
    </>
  );
}
