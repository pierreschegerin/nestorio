import type { NearbyPlaceContext } from "./places";

export const auditThemeLabels = {
  products: "Cuisine / Produits",
  service: "Accueil & Service",
  waiting: "Temps d’attente",
  value: "Rapport qualité-prix",
} as const;

export type AuditThemeId = keyof typeof auditThemeLabels;
export type AuditSentiment = "positif" | "mitige" | "negatif";

export interface AuditPlaceHint {
  name?: string;
  address?: string;
}

export interface AuditPlace {
  id: string;
  name: string;
  address: string | null;
  rating: number | null;
}

export interface AuditPreviewRequest {
  address?: string;
  nearby?: NearbyPlaceContext;
}

export const auditScoreLimits = {
  rating: 35,
  volume: 25,
  freshness: 15,
  completeness: 25,
} as const;

export interface AuditScore {
  total: number;
  rating: number;
  volume: number;
  freshness: number;
  completeness: number;
}

export interface AuditCompetitor {
  id: string;
  name: string;
  rating: number | null;
  reviewCount: number;
  distanceMeters: number;
}

export interface AuditPreview {
  place: AuditPlace;
  reviewCount: number;
  score: AuditScore;
  findings: [string, string, string];
  competitors: AuditCompetitor[] | null;
}

export type AuditPreviewResponse =
  | { success: true; data: AuditPreview }
  | { success: false; error: AuditFailure };

export interface AuditSummary {
  strengths: string[];
  irritants: string[];
  priority: string | null;
}

export interface AuditTheme {
  id: AuditThemeId;
  rating: number | null;
  status: AuditSentiment | null;
  quotes: string[];
}

export type AuditGranularity = "week" | "month";

export interface AuditPeriod {
  periodStart: string;
  periodLabel: string;
  rating: number | null;
  volume: number;
}

export interface AuditPeriodInsight {
  periodLabel: string;
  type: "positive" | "negative";
  title: string;
  explanation: string;
  quote: string;
}

export interface AuditReview {
  id: string;
  author: string;
  rating: number;
  content: string;
  publishedAt: string;
  suggestedReply: string;
}

export interface EstablishmentAudit {
  place: AuditPlace;
  analyzedAt: string;
  reviewCount: number;
  summary: AuditSummary;
  themes: AuditTheme[];
  granularity: AuditGranularity;
  evolution: AuditPeriod[];
  periodInsights: AuditPeriodInsight[];
  unansweredReviews: AuditReview[];
}

export const auditPhases = ["connecting", "scraping", "analysis", "finalizing"] as const;
export type AuditPhase = (typeof auditPhases)[number];

export interface AuditFailure {
  code: string;
  message: string;
  detail?: string;
}

export type AttachAuditResponse =
  | { success: true; projectId: string }
  | { success: false; error: AuditFailure };

export type AuditEvent =
  | { type: "progress"; phase: AuditPhase }
  | { type: "complete"; data: EstablishmentAudit }
  | { type: "error"; error: AuditFailure };

export interface AuditReviewCollection {
  sourceUrl: string;
  collectedAt: string;
  reviews: import("./source-ingestion").NormalizedReview[];
}
