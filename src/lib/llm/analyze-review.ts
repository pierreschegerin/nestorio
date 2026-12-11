import "server-only";

import { setTimeout as delay } from "node:timers/promises";

import { GoogleGenAI } from "@google/genai";
import { z } from "zod";

export const canonicalReviewTaxonomy = {
  "Produit / Offre": ["product_quality", "product_range", "product_conformity", "product_durability"],
  "Prix & Facturation": ["price_value", "billing_errors", "refund_cancellation", "promotions"],
  "Service Client": ["staff_attitude", "responsiveness", "problem_resolution", "communication"],
  "Livraison & Logistique": ["delivery_delay", "delivery_condition", "tracking", "click_collect_pickup"],
  Expérience: ["website_app_ux", "ordering_payment", "store_ambiance_cleanliness", "wait_time_queue"],
  "Fiabilité & Confiance": ["reliability_bugs", "security_privacy", "transparency_honesty"],
  "Marque & Fidélité": ["brand_image", "loyalty_recommendation"],
  Sécurité: ["other_uncategorized"],
} as const;

export const canonicalReviewCategoryIds = Object.values(canonicalReviewTaxonomy).flat() as [string, ...string[]];

const themeSchema = z.strictObject({
  category_id: z.enum(canonicalReviewCategoryIds),
  subtheme: z.string().trim().min(1).max(80).refine(
    (value) => value.split(/\s+/).filter(Boolean).length <= 6,
    "Le sous-thème doit contenir au plus 6 mots.",
  ),
  sentiment: z.enum(["positive", "neutral", "negative", "mixed"]),
  evidence: z.string().trim().refine(
    (value) => value.split(/\s+/).filter(Boolean).length <= 15,
    "L’extrait justificatif doit contenir au plus 15 mots.",
  ),
});

export const reviewAnalysisSchema = z.strictObject({
  themes: z.array(themeSchema),
  intent: z.enum(["complaint", "praise", "suggestion", "question", "churn_risk", "comparison"]),
  emotion: z.enum(["joy", "satisfaction", "disappointment", "frustration", "anger", "neutral"]),
  urgency: z.enum(["low", "medium", "high"]),
  severity: z.number().int().min(1).max(4),
  actionability: z.enum(["fix_issue", "improve", "maintain", "none"]),
  confidence: z.number().min(0).max(1),
});

export type ReviewAnalysis = z.infer<typeof reviewAnalysisSchema>;
export type ReviewAnalysisTheme = ReviewAnalysis["themes"][number];

const taxonomyPrompt = Object.entries(canonicalReviewTaxonomy)
  .map(([domain, categories]) => `${domain}: ${categories.join(", ")}`)
  .join("\n");

const responseJsonSchema = {
  type: "OBJECT",
  properties: {
    themes: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          category_id: { type: "STRING", enum: canonicalReviewCategoryIds },
          subtheme: { type: "STRING", maxLength: 80 },
          sentiment: { type: "STRING", enum: ["positive", "neutral", "negative", "mixed"] },
          evidence: { type: "STRING", maxLength: 240 },
        },
        required: ["category_id", "subtheme", "sentiment", "evidence"],
        propertyOrdering: ["category_id", "subtheme", "sentiment", "evidence"],
      },
    },
    intent: { type: "STRING", enum: ["complaint", "praise", "suggestion", "question", "churn_risk", "comparison"] },
    emotion: { type: "STRING", enum: ["joy", "satisfaction", "disappointment", "frustration", "anger", "neutral"] },
    urgency: { type: "STRING", enum: ["low", "medium", "high"] },
    severity: { type: "INTEGER", minimum: 1, maximum: 4 },
    actionability: { type: "STRING", enum: ["fix_issue", "improve", "maintain", "none"] },
    confidence: { type: "NUMBER", minimum: 0, maximum: 1 },
  },
  required: ["themes", "intent", "emotion", "urgency", "severity", "actionability", "confidence"],
  propertyOrdering: ["themes", "intent", "emotion", "urgency", "severity", "actionability", "confidence"],
} as const;

export async function analyzeReview(
  content: string,
  rating: number,
  model = "gemini-2.5-flash",
  signal?: AbortSignal,
): Promise<ReviewAnalysis> {
  const apiKey = process.env.GEMINI_API_KEY
    ?? process.env.GOOGLE_API_KEY
    ?? process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (!apiKey) {
    throw new Error("Missing Google Gen AI API key. Set GEMINI_API_KEY, GOOGLE_API_KEY, or GOOGLE_GENERATIVE_AI_API_KEY.");
  }

  const ai = new GoogleGenAI({ apiKey });
  const systemInstruction = `Tu analyses des avis clients en français. Respecte strictement la taxonomie canonique suivante, sans inventer ni reformuler les category_id :\n${taxonomyPrompt}\nPour un avis hors taxonomie, utilise other_uncategorized. Retourne uniquement les champs décrits par le schéma de réponse structuré. Chaque subtheme doit contenir au plus 4 mots. evidence doit être un extrait concis de 15 mots maximum. N'ajoute aucun exemple ni commentaire. severity est un entier : 1 gêne, 2 dégradation, 3 blocage, 4 critique.`;
  const request = {
    contents: `Note : ${rating}/5\nAvis : ${content.slice(0, 8000)}`,
    config: {
      maxOutputTokens: 4096,
      abortSignal: signal,
      httpOptions: { timeout: 20000 },
      systemInstruction,
      responseMimeType: "application/json",
      responseSchema: responseJsonSchema,
      temperature: 0.1,
    },
  } as const;

  let response: Awaited<ReturnType<typeof ai.models.generateContent>> | undefined;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      response = await ai.models.generateContent({ ...request, model });
      break;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const isRetryable = /503|overload|overloaded|unavailable|resource.?exhausted/i.test(errorMessage);
      if (signal?.aborted || !isRetryable || attempt === 3) throw error;
      await delay(3000, undefined, { signal });
    }
  }

  if (!response) throw new Error("Google Gen AI failed after three attempts.");
  if (!response.text) throw new Error("Google Gen AI returned an empty analysis.");
  return reviewAnalysisSchema.parse(JSON.parse(response.text) as unknown);
}

/** Keeps legacy dashboard columns populated alongside the structured fields. */
export function toAnalysisResultRow(reviewId: string, analysis: ReviewAnalysis) {
  const counts = { positive: 0, neutral: 0, negative: 0 };
  for (const theme of analysis.themes) {
    if (theme.sentiment !== "mixed") counts[theme.sentiment] += 1;
  }
  const sentiment = counts.positive === counts.negative
    ? "neutral"
    : counts.positive > counts.negative ? "positive" : "negative";
  const topics = [...new Set(analysis.themes.map((theme) => theme.category_id))];
  const negativeThemes = analysis.themes.filter((theme) => theme.sentiment === "negative");
  const keyFrustration = analysis.intent === "complaint" || analysis.intent === "churn_risk"
    ? negativeThemes.map((theme) => theme.subtheme).filter(Boolean).join(" · ") || undefined
    : undefined;
  const featureRequested = analysis.intent === "suggestion"
    ? analysis.themes.map((theme) => theme.subtheme).filter(Boolean).join(" · ") || undefined
    : undefined;

  return {
    review_id: reviewId,
    themes: analysis.themes,
    intent: analysis.intent,
    emotion: analysis.emotion,
    urgency: analysis.urgency,
    severity: analysis.severity,
    actionability: analysis.actionability,
    confidence: analysis.confidence,
    sentiment,
    score: analysis.confidence,
    topics,
    ...(keyFrustration ? { key_frustration: keyFrustration } : {}),
    ...(featureRequested ? { feature_requested: featureRequested } : {}),
  };
}
