import { NextResponse } from "next/server";
import { z } from "zod";

import { withApiSecurity } from "@/lib/api-security";
import { createClient } from "@/lib/supabase/server";
import { analyzeReview, toAnalysisResultRow } from "@/lib/llm/analyze-review";

const reviewSchema = z.strictObject({
  external_id: z.string().trim().min(1).max(500),
  author: z.string().max(300).nullable(),
  rating: z.number().int().min(1).max(5),
  title: z.string().max(500).nullable(),
  content: z.string().max(8000).nullable(),
  published_at: z.string().datetime({ offset: true }).nullable(),
  // Accept the worker's field for compatibility, but never persist opaque data.
  raw_data: z.unknown().optional(),
});
const webhookSchema = z.strictObject({
  source_id: z.string().uuid(),
  reviews: z.array(reviewSchema).max(50).refine(
    (reviews) => new Set(reviews.map((review) => review.external_id)).size === reviews.length,
    "Les identifiants doivent être uniques.",
  ),
});

async function handlePOST(request: Request) {
  const parsed = webhookSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ success: false, error: { code: "INVALID_PAYLOAD", message: "Le payload du webhook est invalide." } }, { status: 400 });

  const supabase = await createClient({ serviceRole: true });
  const { source_id, reviews } = parsed.data;
  const { data: source, error: sourceError } = await supabase.from("sources").select("id").eq("id", source_id).maybeSingle();
  if (sourceError) throw new Error("Source indisponible.");
  if (!source) return NextResponse.json({ success: false, error: { code: "SOURCE_NOT_FOUND", message: "Source introuvable." } }, { status: 404 });

  let inserted = 0;
  if (reviews.length) {
    // A replay cannot overwrite stored reviews. Only missing analyses are retried.
    const { data: saved, error } = await supabase.from("reviews").upsert(
      reviews.map((review) => ({
        source_id, external_id: review.external_id, author: review.author,
        rating: review.rating, title: review.title, content: review.content,
        published_at: review.published_at,
      })),
      { onConflict: "source_id,external_id", ignoreDuplicates: true },
    ).select("id, external_id");
    if (error) throw new Error("Échec de l’enregistrement des avis.");
    inserted = saved?.length ?? 0;
    const { data: pending, error: pendingError } = await supabase.from("reviews")
      .select("id, external_id, analysis_results(id)").eq("source_id", source_id)
      .in("external_id", reviews.map((review) => review.external_id));
    if (pendingError) throw new Error("Échec de lecture des analyses.");
    for (const row of (pending ?? []).filter((row) => Array.isArray(row.analysis_results) ? row.analysis_results.length === 0 : !row.analysis_results)) {
      const review = reviews.find((entry) => entry.external_id === row.external_id)!;
      const analysis = await analyzeReview(review.content ?? "", review.rating);
      const { error: analysisError } = await supabase.from("analysis_results").insert(toAnalysisResultRow(row.id, analysis));
      if (analysisError) throw new Error("Échec de l’enregistrement de l’analyse.");
    }
  }
  const { error } = await supabase.from("sources").update({ last_scraped_at: new Date().toISOString() }).eq("id", source_id);
  if (error) throw new Error("Échec de mise à jour de la source.");
  return NextResponse.json({ success: true, inserted });
}

export const POST = withApiSecurity(handlePOST, { authentication: "webhook", maxBodyBytes: 512 * 1024 });
