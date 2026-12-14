import type { SupportedSourcePlatform } from "./source-ingestion";

export type ReviewSentiment = "positive" | "neutral" | "negative";
export type SourcePlatform = SupportedSourcePlatform | "pagesjaunes" | "avis_verifies";
export type ReviewIntent = "complaint" | "praise" | "suggestion" | "question" | "churn_risk" | "comparison";
export type ReviewEmotion = "joy" | "satisfaction" | "disappointment" | "frustration" | "anger" | "neutral";
export type ReviewUrgency = "low" | "medium" | "high";
export type ReviewActionability = "fix_issue" | "improve" | "maintain" | "none";
export type ReviewStatus = "to_do" | "in_progress" | "done" | "ignored";

export interface ReviewAnalysisTheme {
  category_id: string;
  subtheme: string;
  sentiment: ReviewSentiment | "mixed";
  evidence: string;
}

export interface DashboardSource {
  id: string;
  platform: SourcePlatform;
  target_url: string;
  last_scraped_at: string | null;
}

export interface ManualSourceDialogProps {
  projectId: string;
  platform: SupportedSourcePlatform;
  onAdded: (source: DashboardSource) => void;
}

export interface ReviewAnalysisResult {
  id?: string;
  review_id: string;
  status: ReviewStatus;
  themes?: ReviewAnalysisTheme[];
  intent?: ReviewIntent;
  emotion?: ReviewEmotion;
  urgency?: ReviewUrgency;
  severity?: 1 | 2 | 3 | 4;
  actionability?: ReviewActionability;
  confidence?: number;
  sentiment: ReviewSentiment;
  score: number;
  topics: string[];
  key_frustration?: string | null;
  feature_requested?: string | null;
  [field: string]: unknown;
}

export interface EnrichedReview {
  id: string;
  source_id: string;
  external_id: string;
  author: string | null;
  rating: number;
  status: ReviewStatus;
  title: string | null;
  content: string | null;
  published_at: string | null;
  created_at?: string | null;
  raw_data: unknown;
  analysis: ReviewAnalysisResult | null;
  [field: string]: unknown;
}

export interface DashboardSentimentDistribution {
  positive: number;
  neutral: number;
  negative: number;
}

export interface DashboardFrustration {
  key_frustration: string;
  count: number;
}

export interface DashboardTrendPoint {
  date: string;
  nss: number;
  volume: number;
}

export interface DashboardThemeSentiment {
  theme: string;
  positive: number;
  neutral: number;
  negative: number;
}

export interface ProjectDashboardData {
  sources: DashboardSource[];
  availableThemes: string[];
  totalReviews: number;
  averageRating: number;
  nss: number;
  nssDelta: number | null;
  analyzedReviews: number;
  analyzedReviewsDelta: number | null;
  frustrationRate: number;
  frustrationRateDelta: number | null;
  topTheme: string | null;
  topThemeReviewCount: number;
  topThemeDelta: number | null;
  dailyTrend: DashboardTrendPoint[];
  themeSentiment: DashboardThemeSentiment[];
  sentimentDistribution: DashboardSentimentDistribution;
  topFrustrations: DashboardFrustration[];
  topOpportunities: DashboardFrustration[];
  featureRequests: string[];
  reviews: EnrichedReview[];
}

export interface InboxReview {
  id: string;
  firstName: string;
  rating: number;
  content: string;
  date: string | null;
  relativeDate: string;
  status: ReviewStatus;
  ownerReply: string | null;
  suggestedReply: string | null;
  frustration?: string | null;
  featureRequested?: string | null;
  source: { url: string | null; label: string; isGoogle: boolean } | null;
}

export interface ReviewSuggestionInput {
  projectId?: string;
  rating: number;
  content: string;
  tone?: (typeof import("@/lib/constants/demo").tones)[number];
  frustration?: string | null;
  featureRequested?: string | null;
}
