import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { analyzeReview, toAnalysisResultRow } from "../src/lib/llm/analyze-review";

const SOURCE_ID = process.env.TEST_SOURCE_ID ?? "";
const SAMPLE_PATH = "scripts/sample-trustpilot.json";

interface ParsedReview {
  external_id: string;
  author: string | null;
  rating: number;
  title: string | null;
  content: string;
  published_at: string | null;
  raw_data: unknown;
}

function readString(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number") return String(value);
  return null;
}

function parseDate(value: unknown): string | null {
  const rawDate = readString(value);
  if (!rawDate) return null;
  const date = new Date(rawDate);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function parseReviewObject(value: unknown): ParsedReview | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;

  const review = value as Record<string, unknown>;
  const consumer = review.consumer as Record<string, unknown> | undefined;
  const dates = review.dates as Record<string, unknown> | undefined;
  const ratingValue = review.rating ?? review.stars;
  const rating = typeof ratingValue === "number" ? ratingValue : Number(ratingValue);
  const content = readString(review.text ?? review.content ?? review.reviewBody);

  if (!content || !Number.isFinite(rating) || rating < 1 || rating > 5) return null;

  const author =
    readString(consumer?.displayName) ??
    readString(review.authorName) ??
    readString((review.author as Record<string, unknown> | undefined)?.name);
  const publishedAt = parseDate(
    dates?.publishedDate ?? review.createdAt ?? review.publishedAt ?? review.datePublished,
  );
  const providedId = readString(review.id ?? review.reviewId ?? review.external_id);
  const externalId = providedId ?? createHash("sha256")
    .update(`${author ?? ""}|${rating}|${publishedAt ?? ""}|${content}`)
    .digest("hex");

  return {
    external_id: externalId,
    author,
    rating,
    title: readString(review.title ?? review.headline),
    content,
    published_at: publishedAt,
    raw_data: review,
  };
}

function findReviews(value: unknown, found: ParsedReview[]): void {
  if (Array.isArray(value)) {
    for (const item of value) {
      const review = parseReviewObject(item);
      if (review) found.push(review);
      else findReviews(item, found);
    }
    return;
  }

  if (!value || typeof value !== "object") return;
  for (const child of Object.values(value as Record<string, unknown>)) {
    findReviews(child, found);
  }
}

function extractReviews(sample: unknown): ParsedReview[] {
  const root = sample as Record<string, unknown>;
  const props = root.props as Record<string, unknown> | undefined;
  const pageProps = props?.pageProps as Record<string, unknown> | undefined;
  const pageReviews = pageProps?.reviews;
  const candidates: ParsedReview[] = [];

  if (Array.isArray(pageReviews)) {
    for (const item of pageReviews) {
      const review = parseReviewObject(item);
      if (review) candidates.push(review);
    }
  }

  if (candidates.length === 0) {
    findReviews(sample, candidates);
  }

  const uniqueReviews = new Map<string, ParsedReview>();
  for (const review of candidates) uniqueReviews.set(review.external_id, review);
  return [...uniqueReviews.values()];
}

async function main(): Promise<void> {
  z.string().uuid().parse(SOURCE_ID);
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Définissez NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY dans .env.local.");
  }

  const sampleText = await readFile(SAMPLE_PATH, "utf8");
  const sample: unknown = JSON.parse(sampleText);
  const reviews = extractReviews(sample);
  if (reviews.length === 0) {
    throw new Error(`Aucun avis exploitable trouvé dans ${SAMPLE_PATH}.`);
  }

  const supabase = createSupabaseClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  let processedCount = 0;
  for (const [index, review] of reviews.entries()) {
    const { data: storedReview, error: reviewError } = await supabase
      .from("reviews")
      .upsert(
        {
          source_id: SOURCE_ID,
          author: review.author,
          rating: review.rating,
          content: review.content,
          created_at: review.published_at,
          external_id: review.external_id,
        },
        { onConflict: "source_id,external_id" },
      )
      .select("id")
      .single();

    if (reviewError || !storedReview) {
      console.error(`Avis ignoré (${review.external_id}) : ${reviewError?.message ?? "ID manquant"}`);
      continue;
    }

    try {
      let analysis;
      try {
        analysis = await analyzeReview(review.content, review.rating, "gemini-3.5-flash-lite");
      } finally {
        if (index < reviews.length - 1) {
          await new Promise((res) => setTimeout(res, 4000));
        }
      }
      const { error: analysisError } = await supabase
        .from("analysis_results")
        .upsert(toAnalysisResultRow(storedReview.id, analysis), { onConflict: "review_id" });

      if (analysisError) {
        console.error(`Analyse non enregistrée (${review.external_id}) : ${analysisError.message}`);
        continue;
      }

      processedCount += 1;
    } catch (error) {
      console.error(
        `Analyse échouée (${review.external_id}) :`,
        error instanceof Error ? error.message : error,
      );
    }
  }

  console.log(`Confirmation : ${processedCount} avis réels Trustpilot traités et analysés avec Gemini 3.5 Flash Lite.`);
}

main().catch((error: unknown) => {
  console.error("Échec du parsing local Trustpilot :", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
