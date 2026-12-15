import type { EnrichedReview, ReviewAnalysisResult } from "@/types/dashboard";

export function getImportedReviewReply(review: EnrichedReview) {
  const reply = (review.raw_data as { ownerReply?: unknown } | null)?.ownerReply;
  return typeof reply === "string" && reply.trim() ? reply : null;
}

export function isCriticalReview(review: EnrichedReview) {
  return review.status === "to_do" && (review.analysis?.severity ?? 0) >= 3 && !getImportedReviewReply(review);
}

export function reviewThemes(analysis: ReviewAnalysisResult | null) {
  return [
    ...new Set(
      [
        ...(analysis?.themes ?? []).map((theme) => theme.category_id),
        ...(analysis?.topics ?? []),
      ].filter(Boolean),
    ),
  ];
}
export function reviewDay(review: EnrichedReview) {
  return (review.published_at ?? review.created_at ?? "").slice(0, 10);
}
export function themeImpact(reviews: EnrichedReview[]) {
  const sums = new Map<string, { count: number; sum: number }>();
  for (const review of reviews)
    for (const theme of reviewThemes(review.analysis)) {
      const current = sums.get(theme) ?? { count: 0, sum: 0 };
      current.count++;
      current.sum += review.rating;
      sums.set(theme, current);
    }
  return [...sums]
    .map(([theme, { sum, count }]) => ({ theme, count, average: sum / count }))
    .sort((a, b) => a.average - b.average || b.count - a.count);
}
function metrics(rows: EnrichedReview[]) {
  return [
    rows.length
      ? rows.reduce((sum, r) => sum + r.rating, 0) / rows.length
      : null,
    rows.length,
    rows.filter((r) => r.status === "to_do").length,
  ];
}
export function monthlyMetrics(reviews: EnrichedReview[], end: Date) {
  const endDay = Date.UTC(
    end.getUTCFullYear(),
    end.getUTCMonth(),
    end.getUTCDate(),
  );
  const day = 86400000;
  const buckets: EnrichedReview[][] = Array.from({ length: 60 }, () => []);
  for (const review of reviews) {
    const index = 59 - (endDay - Date.parse(reviewDay(review))) / day;
    if (Number.isInteger(index) && index >= 0 && index < 60)
      buckets[index].push(review);
  }
  const previous = buckets.slice(0, 30).flat();
  const current = metrics(buckets.slice(30).flat());
  const baseline = metrics(previous);
  const series = buckets.slice(30).map(metrics);
  return current.map((value, i) => ({
    value,
    delta:
      previous.length && value !== null && baseline[i] !== null
        ? value - baseline[i]
        : null,
    series: series.map((values) => values[i]),
  }));
}
