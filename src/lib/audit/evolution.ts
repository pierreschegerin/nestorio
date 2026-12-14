import type { AuditGranularity, AuditPeriod } from "@/types/audit";
import type { NormalizedReview } from "@/types/source-ingestion";

const day = 86_400_000;
const week = 7 * day;
const weekLabel = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });
const monthLabel = new Intl.DateTimeFormat("fr-FR", { month: "short", year: "2-digit", timeZone: "UTC" });

export function auditPeriodLabel(periodStart: string, granularity: AuditGranularity) {
  return (granularity === "week" ? weekLabel : monthLabel).format(new Date(periodStart));
}

function periodStart(time: number, granularity: AuditGranularity) {
  const date = new Date(time);
  if (granularity === "month") return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1);
  const daysSinceMonday = (date.getUTCDay() + 6) % 7;
  return Math.floor(time / day) * day - daysSinceMonday * day;
}

function shiftMonth(time: number, offset: number) {
  const date = new Date(time);
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1);
}

export function aggregateAuditEvolution(reviews: NormalizedReview[], now: Date) {
  const dated = reviews.map((review) => ({ review, time: Date.parse(review.publishedAt) }))
    .filter(({ time }) => Number.isFinite(time) && time <= now.getTime());
  const periodByReview = new Map<string, string>();
  const evolution: AuditPeriod[] = [];
  if (!dated.length) return { granularity: "month" as const, evolution, periodByReview };

  const times = dated.map(({ time }) => time);
  const oldest = Math.min(...times);
  const newest = Math.max(...times);
  const granularity: AuditGranularity = newest - oldest < 75 * day ? "week" : "month";
  const last = periodStart(newest, granularity);
  const oldestPeriod = periodStart(oldest, granularity);
  const first = granularity === "week" ? oldestPeriod : Math.max(oldestPeriod, shiftMonth(last, -5));
  const totals = new Map<number, { sum: number; volume: number }>();

  for (const { review, time } of dated) {
    const start = periodStart(time, granularity);
    if (start < first) continue;
    const total = totals.get(start) ?? { sum: 0, volume: 0 };
    total.sum += review.rating;
    total.volume += 1;
    totals.set(start, total);
  }

  const labels = new Map<number, string>();
  for (let start = first; start <= last; start = granularity === "week" ? start + week : shiftMonth(start, 1)) {
    const date = new Date(start).toISOString().slice(0, 10);
    const label = auditPeriodLabel(date, granularity);
    labels.set(start, label);
    const total = totals.get(start);
    evolution.push({ periodStart: date, periodLabel: label, rating: total ? Math.round(total.sum / total.volume * 10) / 10 : null, volume: total?.volume ?? 0 });
  }
  for (const { review, time } of dated) {
    const label = labels.get(periodStart(time, granularity));
    if (label) periodByReview.set(review.externalId, label);
  }
  return { granularity, evolution, periodByReview } as const;
}

export function describeAuditPeriods(periods: AuditPeriod[]) {
  let previous: AuditPeriod | undefined;
  return periods.map((period) => {
    const variation = period.rating !== null && previous?.rating != null
      ? Math.round((period.rating - previous.rating) * 10) / 10
      : null;
    const comparisonLabel = variation === null ? null : previous?.periodLabel ?? null;
    if (period.rating !== null) previous = period;
    return { ...period, variation, comparisonLabel };
  });
}
