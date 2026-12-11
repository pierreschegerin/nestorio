import { z } from "zod";

import { withApiSecurity } from "@/lib/api-security";
import { createClient } from "@/lib/supabase/server";

function workspaceError(status: number, code: string, message: string) {
  return Response.json({ success: false, error: { code, message } }, { status });
}

async function handleGET(request: Request) {
  const projectId = z.string().uuid().safeParse(new URL(request.url).searchParams.get("projectId"));
  if (!projectId.success) {
    return workspaceError(400, "INVALID_PROJECT", "Projet invalide.");
  }

  const db = await createClient();
  // Match the dashboard's row-level policies for owners and administrators.
  const { data: project, error: projectError } = await db
    .from("projects")
    .select("id")
    .eq("id", projectId.data)
    .maybeSingle();
  if (projectError) {
    console.error("[workspace] projects.select", { code: projectError.code });
    return workspaceError(503, "PROJECT_UNAVAILABLE", "Lecture du projet indisponible.");
  }
  if (!project) {
    return workspaceError(404, "PROJECT_NOT_FOUND", "Projet introuvable ou inaccessible.");
  }

  const [sources, pending] = await Promise.all([
    db
      .from("sources")
      .select("id,platform,target_url,last_scraped_at")
      .eq("project_id", project.id)
      .order("id"),
    db
      .from("reviews")
      .select("id,sources!inner(project_id)", { count: "exact", head: true })
      .eq("sources.project_id", project.id)
      .eq("status", "to_do"),
  ]);
  if (sources.error || pending.error) {
    console.error("[workspace] Résumé indisponible", {
      sources: sources.error?.code,
      reviews: pending.error?.code,
    });
    return workspaceError(503, "WORKSPACE_UNAVAILABLE", "Lecture des connexions indisponible.");
  }

  return Response.json({
    sources: sources.data,
    pending: pending.count ?? 0,
  });
}

export const GET = withApiSecurity(handleGET);
