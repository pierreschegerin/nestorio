import { withApiSecurity } from "@/lib/api-security";
import { NextResponse } from "next/server";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

const projectIdSchema = z.string().uuid();
const DELETE_BATCH_SIZE = 200;

async function handleDELETE(request: Request) {
  const projectId = new URL(request.url).searchParams.get("project_id");
  if (!projectIdSchema.safeParse(projectId).success) return NextResponse.json({ success: false, error: { message: "Le projet sélectionné est invalide." } }, { status: 400 });
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ success: false, error: { message: "Connectez-vous pour supprimer les avis." } }, { status: 401 });
    const { data: project, error: projectError } = await supabase.from("projects").select("id").eq("id", projectId!).eq("owner_id", user.id).maybeSingle();
    if (projectError || !project) return NextResponse.json({ success: false, error: { message: "Projet introuvable ou accès refusé." } }, { status: 404 });

    const { data: sources, error: sourceError } = await supabase.from("sources").select("id").eq("project_id", projectId!).eq("user_id", user.id);
    if (sourceError) throw sourceError;
    const sourceIds = (sources ?? []).map((source) => source.id);
    if (!sourceIds.length) return NextResponse.json({ success: true, deleted_reviews: 0 });

    const reviewIds: string[] = [];
    for (const sourceId of sourceIds) {
      let offset = 0;
      while (true) {
        const { data, error } = await supabase.from("reviews").select("id").eq("source_id", sourceId).range(offset, offset + 999);
        if (error) throw error;
        const batch = data ?? [];
        reviewIds.push(...batch.map((review) => review.id));
        if (batch.length < 1000) break;
        offset += batch.length;
      }
    }
    for (let offset = 0; offset < reviewIds.length; offset += DELETE_BATCH_SIZE) {
      const reviewIdBatch = reviewIds.slice(offset, offset + DELETE_BATCH_SIZE);
      const { error } = await supabase.from("analysis_results").delete().in("review_id", reviewIdBatch);
      if (error) throw error;
    }
    for (let offset = 0; offset < sourceIds.length; offset += DELETE_BATCH_SIZE) {
      const sourceIdBatch = sourceIds.slice(offset, offset + DELETE_BATCH_SIZE);
      const { error } = await supabase.from("reviews").delete().in("source_id", sourceIdBatch);
      if (error) throw error;
    }
    return NextResponse.json({ success: true, deleted_reviews: reviewIds.length });
  } catch {
    return NextResponse.json({ success: false, error: { message: "Impossible de vider les avis du projet." } }, { status: 500 });
  }
}

export const DELETE = withApiSecurity(handleDELETE);
