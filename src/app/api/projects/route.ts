import { withApiSecurity } from "@/lib/api-security";
import { NextResponse } from "next/server";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

const createProjectSchema = z.strictObject({
  name: z.string().trim().min(1, "Saisissez le nom du projet.").max(160),
  industry: z.string().trim().max(120).optional(),
});

async function handleGET() {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError) return NextResponse.json({ error: "La requête n’a pas pu aboutir." }, { status: 400 });
    if (!user) return NextResponse.json({ success: false, error: { code: "UNAUTHENTICATED", message: "Connectez-vous pour consulter vos projets." } }, { status: 401 });

    const { data: projects, error } = await supabase
      .from("projects")
      .select("*")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: true });
    if (error) return NextResponse.json({ error: "La requête n’a pas pu aboutir." }, { status: 400 });
    return NextResponse.json({ success: true, projects });
  } catch {
    return NextResponse.json({ success: false, error: { code: "PROJECTS_READ_FAILED", message: "Impossible de charger les projets." } }, { status: 500 });
  }
}

async function handlePOST(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ success: false, error: { code: "INVALID_JSON", message: "Le corps doit être un JSON valide." } }, { status: 400 });
  }
  const parsed = createProjectSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ success: false, error: { code: "INVALID_PROJECT", message: "Le nom ou le secteur du projet est invalide.", details: parsed.error.flatten() } }, { status: 400 });

  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (!user || authError) {
      return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
    }
    const { data: project, error } = await supabase.from("projects").insert({
      name: parsed.data.name,
      industry: parsed.data.industry || "Général",
      owner_id: user.id,
      user_id: user.id,
    }).select().single();
    if (error) {
      console.error("Échec de création du projet.");
      return NextResponse.json({ error: "La requête n’a pas pu aboutir." }, { status: 400 });
    }
    return NextResponse.json({ success: true, project }, { status: 201 });
  } catch {
    return NextResponse.json({ success: false, error: { code: "PROJECT_CREATE_FAILED", message: "Impossible de créer le projet." } }, { status: 500 });
  }
}

export const GET = withApiSecurity(handleGET);

export const POST = withApiSecurity(handlePOST);
