import { withApiSecurity } from "@/lib/api-security";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

async function handleGET(request: Request) {
  const projectId = new URL(request.url).searchParams.get("projectId");
  if (!z.string().uuid().safeParse(projectId).success)
    return Response.json({ error: "Projet invalide." }, { status: 400 });
  try {
    const db = await createClient();
    const { data: { user }, error: authError } = await db.auth.getUser();
    if (authError || !user) return Response.json({ success: false, error: { code: "UNAUTHENTICATED", message: "Authentification requise." } }, { status: 401 });
    const { data: project, error: projectError } = await db.from("projects").select("id").eq("id", projectId).eq("owner_id", user.id).maybeSingle();
    if (projectError || !project) return Response.json({ success: false, error: { code: "PROJECT_NOT_FOUND", message: "Projet introuvable." } }, { status: 404 });
    const [sources, pending] = await Promise.all([
      db
        .from("sources")
        .select("id,platform,target_url,last_scraped_at")
        .eq("project_id", projectId)
        .order("id"),
      db
        .from("reviews")
        .select("id,sources!inner(project_id)", { count: "exact", head: true })
        .eq("sources.project_id", projectId)
        .eq("status", "to_do"),
    ]);
    if (sources.error || pending.error) throw new Error();
    return Response.json({
      sources: sources.data,
      pending: pending.count ?? 0,
    });
  } catch {
    return Response.json(
      { error: "Lecture du projet indisponible." },
      { status: 503 },
    );
  }
}

export const GET = withApiSecurity(handleGET);
