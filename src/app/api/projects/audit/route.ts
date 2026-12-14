import { after, NextResponse } from "next/server";
import { z } from "zod";

import { withApiSecurity } from "@/lib/api-security";
import { auditCacheKey } from "@/lib/audit/cache";
import { auditPlaceIdSchema } from "@/lib/audit/schema";
import { isMockScraperEnabled } from "@/lib/apify/client";
import { getGeminiApiKey } from "@/lib/llm/gemini";
import { analyzePendingReviews } from "@/lib/sources/analyze-pending-reviews";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 300;

const requestSchema = z.strictObject({ placeId: auditPlaceIdSchema });

function failure(status: number, code: string, message: string) {
  return NextResponse.json({ success: false, error: { code, message } }, { status });
}

export const POST = withApiSecurity(async (request) => {
  const input = requestSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) return failure(400, "INVALID_PLACE", "La fiche Google est invalide.");

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return failure(401, "UNAUTHENTICATED", "Connectez-vous pour sauvegarder cet audit.");

  const { placeId } = input.data;
  const signupProjectName = user.user_metadata?.audit_place_id === placeId
    && typeof user.user_metadata.company_name === "string" ? user.user_metadata.company_name : null;
  const db = await createClient({ serviceRole: true });
  const key = auditCacheKey(placeId);
  const latest = await db.from("establishment_audits").select("place_id")
    .eq("place_id", key).not("payload", "is", null).maybeSingle();
  const { data: saved, error } = latest.error ? { data: null, error: latest.error } : await db.rpc("save_establishment_audit_with_reviews", {
    account_id: user.id,
    google_place_id: placeId,
    cache_key: latest.data ? key : auditCacheKey(placeId, "v2"),
    signup_project_name: signupProjectName,
  }).maybeSingle<{ saved_project_id: string; saved_source_id: string | null }>();

  if (error) {
    console.error("[audit] Échec du rattachement", { code: error.code });
    return failure(503, "ATTACH_FAILED", "La sauvegarde est temporairement indisponible. Réessayez dans un instant.");
  }
  if (!saved) return failure(404, "AUDIT_NOT_FOUND", "Cet audit est introuvable. Ouvrez le diagnostic, puis réessayez.");

  const { saved_project_id: projectId, saved_source_id: sourceId } = saved;
  if (sourceId && !isMockScraperEnabled() && getGeminiApiKey()) {
    after(async () => {
      await analyzePendingReviews(db, [sourceId], { signal: AbortSignal.timeout(240_000), batchSize: 12 });
    });
  }
  return NextResponse.json({ success: true, projectId });
}, { maxBodyBytes: 1024 });
