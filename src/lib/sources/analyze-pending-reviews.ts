import "server-only";

import { analyzeReview, analyzeReviewBatch, toAnalysisResultRow } from "@/lib/llm/analyze-review";
import type { createClient } from "@/lib/supabase/server";
import type { SourceIngestionProgress } from "@/types/source-ingestion";

interface AnalysisOptions {
  signal: AbortSignal;
  batchSize?: number;
  onProgress?: (event: SourceIngestionProgress) => void;
}

export async function analyzePendingReviews(
  db: Awaited<ReturnType<typeof createClient>>,
  sourceIds: string[],
  { signal, batchSize = 1, onProgress }: AnalysisOptions,
) {
  let analyzed = 0;
  try {
    const { data, error } = await db.from("reviews")
      .select("id,rating,text,content,analysis_results()")
      .in("source_id", sourceIds).is("analysis_results", null)
      .order("created_at").order("id").limit(101);
    if (error) throw error;

    const batch = data.slice(0, 100);
    for (let i = 0; i < batch.length; i += batchSize) {
      signal.throwIfAborted();
      const reviews = batch.slice(i, i + batchSize).map((review) => ({
        id: review.id,
        rating: review.rating,
        content: review.text?.trim() || review.content?.trim() || "(Aucun commentaire)",
      }));
      const first = reviews[0];
      const analyses = reviews.length === 1
        ? new Map([[0, await analyzeReview(first.content, first.rating, "gemini-3.5-flash-lite", signal)]])
        : await analyzeReviewBatch(reviews, signal);
      const rows = reviews.map((review, index) => {
        const analysis = analyses.get(index);
        if (!analysis) throw new Error("Analyse d’avis manquante.");
        return toAnalysisResultRow(review.id, analysis);
      });
      const saved = await db.from("analysis_results")
        .upsert(rows, { onConflict: "review_id", ignoreDuplicates: true }).select("id");
      if (saved.error) throw saved.error;
      analyzed += saved.data.length;
      onProgress?.({ type: "progress", phase: "analysis", completed: analyzed, total: batch.length, message: `${analyzed} avis analysés.` });
    }
    return { analyzed, analysisPending: data.length > batch.length };
  } catch (error) {
    console.error("[source-ingestion] Analyse en attente", { sourceIds, error: error instanceof Error ? error.name : "DatabaseError" });
    return { analyzed, analysisPending: true };
  }
}
