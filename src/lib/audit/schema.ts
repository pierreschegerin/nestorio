import { z } from "zod";

import { auditThemeLabels } from "@/types/audit";
import { auditPlaceIdPattern } from "./paths";
import { auditReviewText } from "./reviews";
import { auditPeriodLabel } from "./evolution";

export const auditPlaceIdSchema = z.string().regex(auditPlaceIdPattern);
export const auditHintSchema = z.strictObject({
  name: z.string().trim().min(1).max(300).optional(),
  address: z.string().trim().min(1).max(500).optional(),
});

const ratingSchema = z.number().min(1).max(5);
export const auditReviewCollectionSchema = z.object({
  sourceUrl: z.url(),
  collectedAt: z.iso.datetime(),
  reviews: z.array(z.object({
    externalId: z.string().min(1),
    platform: z.literal("google_maps"),
    authorName: z.string(),
    rating: ratingSchema,
    title: z.string().nullish(),
    content: z.string(),
    publishedAt: z.iso.datetime(),
    ownerReply: z.string().nullish(),
    language: z.string().nullish(),
  })).max(100),
});
export const auditSentimentSchema = z.enum(["positif", "mitige", "negatif"]);
export const auditSummarySchema = z.object({
  strengths: z.array(z.string().trim().min(1).max(350)).max(3),
  irritants: z.array(z.string().trim().min(1).max(350)).max(3),
  priority: z.string().trim().min(1).max(600).nullable(),
});

export const auditPeriodInsightSchema = z.object({
  periodLabel: z.string().trim().min(1).max(40),
  type: z.enum(["positive", "negative"]),
  title: z.string().trim().min(1).max(100),
  explanation: z.string().trim().min(1).max(300),
  quote: z.string().trim().min(1).max(350),
});

const auditPeriodSchema = z.object({
  periodStart: z.iso.date(),
  periodLabel: z.string().min(1).max(40),
  rating: ratingSchema.nullable(),
  volume: z.number().int().min(0).max(100),
});

const auditBaseSchema = z.object({
  place: z.object({
    id: auditPlaceIdSchema,
    name: z.string().min(1),
    address: z.string().nullable(),
    rating: ratingSchema.nullable(),
  }),
  analyzedAt: z.iso.datetime(),
  reviewCount: z.number().int().min(0).max(100),
  summary: auditSummarySchema,
  themes: z.array(z.object({
    id: z.enum(Object.keys(auditThemeLabels) as [keyof typeof auditThemeLabels, ...Array<keyof typeof auditThemeLabels>]),
    rating: ratingSchema.nullable(),
    status: auditSentimentSchema.nullable(),
    quotes: z.array(z.string().min(1)).max(2),
  })).length(4),
  unansweredReviews: z.array(z.object({
    id: z.string(),
    author: z.string(),
    rating: ratingSchema,
    content: z.string().refine((content) => Boolean(auditReviewText(content))),
    publishedAt: z.iso.datetime(),
    suggestedReply: z.string().min(1),
  })).max(5),
});

export const auditSchema = auditBaseSchema.extend({
  granularity: z.enum(["week", "month"]),
  evolution: z.array(auditPeriodSchema).max(12),
  periodInsights: z.array(auditPeriodInsightSchema).max(3),
});

export const savedAuditSchema = z.union([
  auditSchema,
  auditBaseSchema.extend({
    evolution: z.array(z.object({
      month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
      rating: ratingSchema.nullable(),
      volume: z.number().int().min(0).max(100),
    })).length(6),
  }).transform(({ evolution, ...audit }) => ({
    ...audit,
    granularity: "month" as const,
    evolution: evolution.map(({ month, ...period }) => {
      const periodStart = `${month}-01`;
      return { ...period, periodStart, periodLabel: auditPeriodLabel(periodStart, "month") };
    }),
    periodInsights: [],
  })),
]);
