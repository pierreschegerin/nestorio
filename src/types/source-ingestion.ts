export type ApifyReviewPlatform = "google_maps" | "tripadvisor" | "app_store" | "google_play";
export type ReviewSourcePlatform = ApifyReviewPlatform | "trustpilot";
export type SupportedSourcePlatform = "google" | "tripadvisor" | "appstore" | "google_play" | "trustpilot";

export interface ApifyReviewSource {
  platform: ApifyReviewPlatform;
  url: string;
  country?: string;
  placeId?: string;
}

export interface NormalizedReview {
  externalId: string;
  platform: ReviewSourcePlatform;
  authorName: string;
  rating: number;
  title?: string | null;
  content: string;
  publishedAt: string;
  ownerReply?: string | null;
  language?: string | null;
}

export interface ParsedSourceReview {
  externalId: string;
  author: string | null;
  rating: number;
  title: string | null;
  content: string;
  publishedAt: string | null;
  rawData: unknown;
}

export interface SourceIngestionProgress {
  type: "progress";
  phase: "scraping" | "analysis";
  completed: number;
  total: number;
  message: string;
}

export interface SourceIngestionResult {
  type: "complete";
  imported: number;
  analyzed: number;
  analysisPending?: boolean;
}

export interface SourceIngestionInput {
  source_id?: string;
  connector_id: string;
  name: string;
  target_url: string;
  query: string;
  max_reviews?: number;
}
