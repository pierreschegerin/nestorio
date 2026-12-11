import { withApiSecurity } from "@/lib/api-security";
import { createSourceSchema } from "@/lib/sources/create-schema";
import { normalizeReviewSourceUrl } from "@/lib/sources/normalize-url";
import { reviewSourcePlatform, storedSourcePlatform } from "@/lib/sources/review-source-url";
import { createClient } from "@/lib/supabase/server";

function failure(status: number, code: string, message: string) {
  return Response.json({ success: false, error: { code, message } }, { status });
}

async function handlePOST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const parsed = createSourceSchema.safeParse(body);
  if (!parsed.success) {
    return failure(400, "INVALID_PAYLOAD", "Vérifiez le lien de la page d’avis et le projet choisi.");
  }

  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return failure(401, "UNAUTHENTICATED", "Connectez-vous pour ajouter une source.");

  const { data: project, error: projectError } = await db
    .from("projects")
    .select("id, owner_id")
    .eq("id", parsed.data.project_id)
    .maybeSingle();
  if (projectError) return failure(503, "PROJECT_UNAVAILABLE", "Impossible de vérifier l’accès au projet.");

  const canManageProject = project
    && (project.owner_id === user.id || (await db.rpc("is_admin")).data === true);
  if (!canManageProject) {
    return failure(404, "PROJECT_ACCESS_DENIED", "Projet introuvable ou accès refusé.");
  }

  const normalized = await normalizeReviewSourceUrl(parsed.data.target_url).catch((error: Error) => error);
  if (normalized instanceof Error) return failure(400, "INVALID_SOURCE_URL", normalized.message);
  if (parsed.data.platform && reviewSourcePlatform(parsed.data.platform) !== normalized.platform) {
    return failure(400, "PLATFORM_MISMATCH", "Le lien ne correspond pas à la plateforme sélectionnée.");
  }

  const { data: source, error } = await db
    .from("sources")
    .insert({
      project_id: parsed.data.project_id,
      user_id: user.id,
      platform: storedSourcePlatform(normalized.platform),
      target_url: normalized.url,
    })
    .select("id, platform, target_url, last_scraped_at")
    .single();
  if (error || !source) {
    console.error("[source-ingestion] Création de la source", { projectId: parsed.data.project_id, error });
    return failure(503, "SOURCE_INSERT_FAILED", "Impossible d’ajouter la source. Réessayez.");
  }

  return Response.json({ success: true, source }, { status: 201 });
}

export const POST = withApiSecurity(handlePOST, { quota: "source-create" });
