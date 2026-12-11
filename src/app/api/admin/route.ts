import { withApiSecurity } from "@/lib/api-security";
import { NextResponse } from "next/server";
import { z } from "zod";

import { getAdminSession } from "@/lib/admin-auth";
import { createClient } from "@/lib/supabase/server";
import type { AdminUserRow } from "@/types/admin";

const roleSchema = z.strictObject({ user_id: z.string().uuid(), role: z.enum(["user", "admin"]) });

async function authorizeAdmin() {
  const session = await getAdminSession();
  if (!session.user) return { ...session, response: NextResponse.json({ success: false, error: { message: "Authentification requise." } }, { status: 401 }) };
  if (!session.isAdmin) return { ...session, response: NextResponse.json({ success: false, error: { message: "Accès réservé aux administrateurs." } }, { status: 403 }) };
  return { ...session, response: null };
}

async function handleGET() {
  const auth = await authorizeAdmin();
  if (auth.response) return auth.response;
  try {
    const supabase = await createClient({ serviceRole: true });
    const [{ count: totalSources, error: sourceError }, { count: analyzedReviews, error: analysisError }, { data: profiles, error: profileError }, { data: projects, error: projectError }, { data: sources, error: sourcesError }] = await Promise.all([
      supabase.from("sources").select("id", { count: "exact", head: true }),
      supabase.from("analysis_results").select("review_id", { count: "exact", head: true }),
      supabase.from("profiles").select("id, email, full_name, role, created_at"),
      supabase.from("projects").select("owner_id, user_id, name"),
      supabase.from("sources").select("user_id"),
    ]);
    const error = sourceError ?? analysisError ?? profileError ?? projectError ?? sourcesError;
    if (error) throw error;

    const companyByUser = new Map<string, string>();
    for (const project of projects ?? []) {
      const projectOwner = project.owner_id ?? project.user_id;
      if (typeof projectOwner === "string" && !companyByUser.has(projectOwner)) {
        companyByUser.set(projectOwner, String(project.name ?? ""));
      }
    }
    const sourceCounts = new Map<string, number>();
    for (const source of sources ?? []) {
      if (typeof source.user_id === "string") sourceCounts.set(source.user_id, (sourceCounts.get(source.user_id) ?? 0) + 1);
    }
    const users: AdminUserRow[] = (profiles ?? []).map((profile) => ({
      id: profile.id,
      name: String(profile.full_name ?? ""),
      email: String(profile.email ?? ""),
      company: companyByUser.get(profile.id) ?? "",
      created_at: String(profile.created_at),
      sources_count: sourceCounts.get(profile.id) ?? 0,
      role: profile.role === "admin" ? "admin" : "user",
    }));
    return NextResponse.json({ success: true, stats: { total_users: users.length, total_sources: totalSources ?? 0, total_analyzed_reviews: analyzedReviews ?? 0 }, users });
  } catch {
    return NextResponse.json({ success: false, error: { message: "Impossible de charger les données d’administration." } }, { status: 500 });
  }
}

async function handlePATCH(request: Request) {
  const auth = await authorizeAdmin();
  if (auth.response) return auth.response;
  const parsed = roleSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ success: false, error: { message: "La modification de rôle est invalide." } }, { status: 400 });

  try {
    const supabase = await createClient({ serviceRole: true });
    if (parsed.data.role === "user") {
      const { count, error: countError } = await supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "admin");
      if (countError) throw countError;
      if (count !== null && count <= 1) return NextResponse.json({ success: false, error: { message: "Impossible de retirer le dernier rôle administrateur." } }, { status: 409 });
    }
    const { data, error } = await supabase.from("profiles").update({ role: parsed.data.role }).eq("id", parsed.data.user_id).select("id, role").maybeSingle();
    if (error) throw error;
    if (!data) return NextResponse.json({ success: false, error: { message: "Utilisateur introuvable." } }, { status: 404 });
    return NextResponse.json({ success: true, user: data });
  } catch {
    return NextResponse.json({ success: false, error: { message: "Impossible de modifier ce rôle." } }, { status: 500 });
  }
}

export const GET = withApiSecurity(handleGET);

export const PATCH = withApiSecurity(handlePATCH);
