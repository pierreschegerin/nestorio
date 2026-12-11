import "server-only";

import { reviewThemes } from "@/lib/review-metrics";
import { createClient } from "@/lib/supabase/server";
import type {
  DashboardFrustration,
  DashboardSource,
  EnrichedReview,
  DashboardTrendPoint,
  DashboardThemeSentiment,
  ProjectDashboardData,
  ReviewAnalysisResult,
  ReviewSentiment,
} from "@/types/dashboard";

type ReviewRow = {
  id: string;
  source_id: string;
  external_id: string;
  author: string | null;
  rating: number;
  status?: EnrichedReview["status"] | null;
  title: string | null;
  content: string | null;
  published_at: string | null;
  created_at?: string | null;
  date?: string | null;
  raw_data: unknown;
};

const SENTIMENTS: readonly ReviewSentiment[] = ["positive", "neutral", "negative"];

function reviewDate(review: EnrichedReview): string | null {
  const rawCreatedAt = review.created_at;
  const timestamp = review.published_at ?? (typeof rawCreatedAt === "string" ? rawCreatedAt : null);
  return timestamp?.slice(0, 10) ?? null;
}

function getNss(reviews: EnrichedReview[]): number {
  const analyzed = reviews.filter((review) => review.analysis?.sentiment && SENTIMENTS.includes(review.analysis.sentiment)).length;
  if (analyzed === 0) return 0;
  const positive = reviews.filter((review) => review.analysis?.sentiment === "positive").length;
  const negative = reviews.filter((review) => review.analysis?.sentiment === "negative").length;
  return Number((((positive - negative) / analyzed) * 100).toFixed(1));
}

function getFrustrationRate(reviews: EnrichedReview[]): number {
  const analyzed = reviews.filter((review) => review.analysis?.sentiment && SENTIMENTS.includes(review.analysis.sentiment)).length;
  if (analyzed === 0) return 0;
  const frustrated = reviews.filter((review) => Boolean(review.analysis?.key_frustration?.trim())).length;
  return Number(((frustrated / analyzed) * 100).toFixed(1));
}

function countLabels(reviews: EnrichedReview[], getLabel: (review: EnrichedReview) => string | null | undefined): DashboardFrustration[] {
  const counts = new Map<string, number>();
  for (const review of reviews) {
    const label = getLabel(review)?.trim();
    if (label) counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([key_frustration, count]) => ({ key_frustration, count }))
    .sort((left, right) => right.count - left.count || left.key_frustration.localeCompare(right.key_frustration));
}

export interface DashboardReviewFilters {
  insight?: string;
  kind?: string;
  sentiment?: string;
  intent?: string;
  rating?: string;
  source_id?: string;
  theme?: string;
  search?: string;
  start_date?: string;
  end_date?: string;
  status?: string;
  urgent?: string;
}

class DashboardLoadError extends Error {
  constructor(
    readonly operation: string,
    failure: { code?: string; message: string },
  ) {
    super(failure.message);
    this.code = failure.code;
  }

  readonly code?: string;
}

export async function getProjectDashboardData(
  projectId: string,
  filters?: DashboardReviewFilters,
): Promise<ProjectDashboardData> {
  try {
    return await loadProjectDashboardData(projectId, filters);
  } catch (error) {
    if (error instanceof DashboardLoadError) {
      console.error("[dashboard] Échec du chargement", {
        projectId,
        operation: error.operation,
        code: error.code,
        message: error.message,
      });
    } else {
      console.error("[dashboard] Erreur inattendue au chargement", { projectId, error });
    }
    throw error;
  }
}

async function loadProjectDashboardData(
  projectId: string,
  filters?: DashboardReviewFilters,
): Promise<ProjectDashboardData> {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError) throw new DashboardLoadError("auth.getUser", authError);
  if (!user) {
    throw new DashboardLoadError("auth.getUser", {
      code: "UNAUTHENTICATED",
      message: "Authentification requise.",
    });
  }

  // Use the same RLS visibility as the sidebar, including administrator access.
  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .maybeSingle();
  if (projectError) throw new DashboardLoadError("projects.select", projectError);
  if (!project) {
    throw new DashboardLoadError("projects.select", {
      code: "PROJECT_NOT_VISIBLE",
      message: "Le projet est absent ou inaccessible pour la session.",
    });
  }

  const { data: sourceRows, error: sourceError } = await supabase
    .from("sources")
    .select("id, platform, target_url, last_scraped_at")
    .eq("project_id", projectId);

  if (sourceError) throw new DashboardLoadError("sources.select", sourceError);

  const sources = (sourceRows ?? []) as DashboardSource[];
  const sourceIds = filters?.source_id
    ? sources.filter((source) => source.id === filters.source_id).map((source) => source.id)
    : sources.map((source) => source.id);

  const reviewRows: ReviewRow[] = [];
  if (sourceIds.length) {
    // Split pages and analysis lookups to stay below PostgREST row and URL limits.
    const pageSize = 500;
    for (let offset = 0; ; offset += pageSize) {
      const { data, error } = await supabase
        .from("reviews")
        .select("*")
        .in("source_id", sourceIds)
        .order("published_at", { ascending: false, nullsFirst: false })
        .order("id")
        .range(offset, offset + pageSize - 1);
      if (error) throw new DashboardLoadError("reviews.select", error);
      reviewRows.push(...(data as ReviewRow[]));
      if (data.length < pageSize) break;
    }
  }
  const analysesByReviewId = new Map<string, ReviewAnalysisResult>();
  const batchSize = 100;
  for (let offset = 0; offset < reviewRows.length; offset += batchSize) {
    const ids = reviewRows.slice(offset, offset + batchSize).map((row) => row.id);
    const { data, error } = await supabase.from("analysis_results").select("*").in("review_id", ids);
    if (error) throw new DashboardLoadError("analysis_results.select", error);
    for (const analysis of data as ReviewAnalysisResult[]) {
      analysesByReviewId.set(analysis.review_id, analysis);
    }
  }
  const reviews: EnrichedReview[] = reviewRows.map(review => ({
    ...review,
    published_at:review.published_at ?? review.date ?? null,
    status:review.status ?? "to_do",
    analysis:analysesByReviewId.get(review.id) ?? null,
  }));

  const availableThemes = [...new Set(
    reviews.flatMap((review) => reviewThemes(review.analysis)).filter(Boolean),
  )].sort((left, right) => left.localeCompare(right));
  const normalizedQuery = filters?.search?.trim().toLocaleLowerCase();
  const unperiodFilteredReviews = reviews.filter((review) => {
    if (filters?.status && filters.status !== "all" && review.status !== filters.status) return false;
    if (filters?.urgent === "true" && (review.status !== "to_do" || (review.analysis?.severity ?? 0) < 3)) return false;
    if (filters?.sentiment && filters.sentiment !== "all" && review.analysis?.sentiment !== filters.sentiment) {
      return false;
    }

    if (filters?.intent && review.analysis?.intent !== filters.intent) {
      return false;
    }

    if (filters?.rating && review.rating !== Number(filters.rating)) {
      return false;
    }

    if (filters?.theme && !reviewThemes(review.analysis).includes(filters.theme)) {
      return false;
    }

    if (filters?.insight) {
      const field = filters.kind === "opportunity" ? "feature_requested" : "key_frustration";
      if (review.analysis?.[field]?.trim() !== filters.insight) return false;
    }
    if (normalizedQuery) {
      const searchableText = [review.title, review.content, review.author]
        .filter((value): value is string => typeof value === "string")
        .join(" ")
        .toLocaleLowerCase();
      if (!searchableText.includes(normalizedQuery)) return false;
    }

    return true;
  });

  const filteredReviews = unperiodFilteredReviews.filter((review) => {
    const date = reviewDate(review);
    if (filters?.start_date && (!date || date < filters.start_date)) return false;
    if (filters?.end_date && (!date || date > filters.end_date)) return false;
    return true;
  });

  let previousReviews: EnrichedReview[] | null = null;
  if (filters?.start_date && filters.end_date) {
    const currentStart = new Date(`${filters.start_date}T00:00:00.000Z`);
    const currentEnd = new Date(`${filters.end_date}T00:00:00.000Z`);
    const dayCount = Math.floor((currentEnd.getTime() - currentStart.getTime()) / 86_400_000) + 1;
    if (dayCount > 0) {
      const previousEnd = new Date(currentStart.getTime() - 86_400_000).toISOString().slice(0, 10);
      const previousStart = new Date(currentStart.getTime() - dayCount * 86_400_000).toISOString().slice(0, 10);
      previousReviews = unperiodFilteredReviews.filter((review) => {
        const date = reviewDate(review);
        return Boolean(date && date >= previousStart && date <= previousEnd);
      });
    }
  }

  const sentimentCounts: Record<ReviewSentiment, number> = {
    positive: 0,
    neutral: 0,
    negative: 0,
  };
  for (const review of filteredReviews) {
    const sentiment = review.analysis?.sentiment;
    if (sentiment && SENTIMENTS.includes(sentiment)) {
      sentimentCounts[sentiment] += 1;
    }
  }

  const analyzedCount = Object.values(sentimentCounts).reduce((sum, count) => sum + count, 0);
  const sentimentDistribution: ProjectDashboardData["sentimentDistribution"] = {
    positive: analyzedCount === 0 ? 0 : Number(((sentimentCounts.positive / analyzedCount) * 100).toFixed(1)),
    neutral: analyzedCount === 0 ? 0 : Number(((sentimentCounts.neutral / analyzedCount) * 100).toFixed(1)),
    negative: analyzedCount === 0 ? 0 : Number(((sentimentCounts.negative / analyzedCount) * 100).toFixed(1)),
  };

  const topFrustrations = countLabels(filteredReviews, (review) => review.analysis?.key_frustration).slice(0, 5);
  const topOpportunities = countLabels(filteredReviews, (review) => review.analysis?.feature_requested).slice(0, 5);
  const analyzedReviews = analyzedCount;
  const nss = getNss(filteredReviews);
  const frustrationRate = getFrustrationRate(filteredReviews);
  const nssDelta = previousReviews ? Number((nss - getNss(previousReviews)).toFixed(1)) : null;
  const analyzedReviewsDelta = previousReviews
    ? analyzedReviews - previousReviews.filter((review) => review.analysis?.sentiment && SENTIMENTS.includes(review.analysis.sentiment)).length
    : null;
  const frustrationRateDelta = previousReviews
    ? Number((frustrationRate - getFrustrationRate(previousReviews)).toFixed(1))
    : null;

  const themeCounts = new Map<string, DashboardThemeSentiment>();
  for (const review of filteredReviews) {
    const analysis = review.analysis;
    if (!analysis) continue;

    if (analysis.themes?.length) {
      // Canonical IDs remain the aggregation keys; labels are applied only by the chart axis.
      const categoriesOnReview = new Set<string>();
      for (const analyzedTheme of analysis.themes) {
        const categoryId = analyzedTheme.category_id;
        const sentiment = analyzedTheme.sentiment;
        if (categoriesOnReview.has(categoryId) || sentiment === "mixed" || !SENTIMENTS.includes(sentiment)) continue;
        categoriesOnReview.add(categoryId);
        const counts = themeCounts.get(categoryId) ?? { theme: categoryId, positive: 0, neutral: 0, negative: 0 };
        counts[sentiment] += 1;
        themeCounts.set(categoryId, counts);
      }
      continue;
    }

    // Older analysis rows have only `topics` and one review-level sentiment.
    const sentiment = analysis.sentiment;
    if (!SENTIMENTS.includes(sentiment)) continue;
    for (const categoryId of new Set(analysis.topics ?? [])) {
      const counts = themeCounts.get(categoryId) ?? { theme: categoryId, positive: 0, neutral: 0, negative: 0 };
      counts[sentiment] += 1;
      themeCounts.set(categoryId, counts);
    }
  }
  const themeSentiment = [...themeCounts.values()]
    .sort((left, right) => (right.positive + right.neutral + right.negative) - (left.positive + left.neutral + left.negative))
    .slice(0, 10);
  const topTheme = [...themeCounts.values()]
    .map((counts) => ({ theme: counts.theme, count: counts.negative }))
    .filter((entry) => entry.count > 0)
    .sort((left, right) => right.count - left.count || left.theme.localeCompare(right.theme))[0];
  const topThemeDelta = previousReviews && topTheme
    ? topTheme.count - previousReviews.reduce((count, review) => {
      const analysis = review.analysis;
      const hasNegativeCategory = analysis?.themes?.length
        ? analysis.themes.some((theme) => theme.category_id === topTheme.theme && theme.sentiment === "negative")
        : analysis?.sentiment === "negative" && analysis.topics.includes(topTheme.theme);
      return count + Number(hasNegativeCategory);
    }, 0)
    : previousReviews ? 0 : null;

  const trendByDate = new Map<string, { positive: number; negative: number; analyzed: number; volume: number }>();
  for (const review of filteredReviews) {
    const date = reviewDate(review);
    if (!date) continue;
    const point = trendByDate.get(date) ?? { positive: 0, negative: 0, analyzed: 0, volume: 0 };
    point.volume += 1;
    const sentiment = review.analysis?.sentiment;
    if (sentiment && SENTIMENTS.includes(sentiment)) {
      point.analyzed += 1;
      if (sentiment === "positive") point.positive += 1;
      if (sentiment === "negative") point.negative += 1;
    }
    trendByDate.set(date, point);
  }
  const dailyTrend: DashboardTrendPoint[] = [...trendByDate.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([date, point]) => ({
      date,
      volume: point.volume,
      nss: point.analyzed ? Number((((point.positive - point.negative) / point.analyzed) * 100).toFixed(1)) : 0,
    }));

  return {
    sources,
    availableThemes,
    totalReviews: filteredReviews.length,
    averageRating: filteredReviews.length
      ? Number((filteredReviews.reduce((total, review) => total + review.rating, 0) / filteredReviews.length).toFixed(1))
      : 0,
    nss,
    nssDelta,
    analyzedReviews,
    analyzedReviewsDelta,
    frustrationRate,
    frustrationRateDelta,
    topTheme: topTheme?.theme ?? null,
    topThemeReviewCount: topTheme?.count ?? 0,
    topThemeDelta,
    dailyTrend,
    themeSentiment,
    sentimentDistribution,
    topFrustrations,
    topOpportunities,
    featureRequests: topOpportunities.map((opportunity) => opportunity.key_frustration),
    reviews: filteredReviews,
  };
}
