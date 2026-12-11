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
}

export interface SourceIngestionInput {
  source_id?: string;
  connector_id: string;
  name: string;
  target_url: string;
  query: string;
}
