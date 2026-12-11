import { withApiSecurity } from "@/lib/api-security";
import { NextResponse } from "next/server";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import type { ProjectSettings } from "@/types/settings";

const projectIdSchema = z.string().uuid();
const settingsSchema = z.strictObject({
  project_id: projectIdSchema,
  company_name: z.string().trim().max(160).default(""),
  industry: z.string().trim().max(120).default(""),
  contact_email: z.union([z.string().trim().email(), z.literal("")]).default(""),
  alert_email: z.union([z.string().trim().email(), z.literal("")]).default(""),
  urgency_threshold: z.number().int().min(1).max(5),
  theme_preference: z.enum(["light", "dark", "system"]),
  accent_color: z.enum(["indigo", "emerald", "violet"]),
  auto_reply_enabled: z.boolean(),
  custom_ai_prompt: z.string().trim().max(5000).default(""),
  immediate_alerts_enabled: z.boolean(),
  compact_review_feed: z.boolean(),
});

function toSettings(projectId: string, row: Record<string, unknown>): ProjectSettings {
  return {
    project_id: projectId,
    company_name: String(row.company_name ?? row.name ?? ""),
    industry: String(row.industry ?? ""),
    contact_email: String(row.contact_email ?? ""),
    alert_email: String(row.alert_email ?? ""),
    urgency_threshold: Number(row.urgency_threshold ?? 2),
    theme_preference: row.theme_preference === "light" || row.theme_preference === "dark" ? row.theme_preference : "light",
    accent_color: row.accent_color === "emerald" || row.accent_color === "violet" ? row.accent_color : "indigo",
    auto_reply_enabled: row.auto_reply_enabled === true,
    custom_ai_prompt: String(row.custom_ai_prompt ?? ""),
    immediate_alerts_enabled: row.immediate_alerts_enabled === true,
    compact_review_feed: row.compact_review_feed === true,
  };
}

async function handleGET(request: Request) {
  const projectId = new URL(request.url).searchParams.get("projectId");
  if (!projectIdSchema.safeParse(projectId).success) {
    return NextResponse.json({ success: false, error: { code: "INVALID_PROJECT", message: "Sélectionnez un projet valide." } }, { status: 400 });
  }
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ success: false, error: { code: "UNAUTHENTICATED", message: "Connectez-vous pour consulter les paramètres." } }, { status: 401 });
    const { data, error } = await supabase.from("projects").select("*").eq("id", projectId!).eq("owner_id", user.id).maybeSingle();
    if (error) throw error;
    if (!data) return NextResponse.json({ success: false, error: { code: "PROJECT_NOT_FOUND", message: "Projet introuvable ou accès refusé." } }, { status: 404 });
    return NextResponse.json({ success: true, settings: toSettings(projectId!, data as Record<string, unknown>) });
  } catch {
    return NextResponse.json({ success: false, error: { code: "SETTINGS_READ_FAILED", message: "Impossible de lire les paramètres." } }, { status: 500 });
  }
}

async function handlePUT(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ success: false, error: { code: "INVALID_JSON", message: "Le corps doit être un JSON valide." } }, { status: 400 });
  }
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ success: false, error: { code: "INVALID_SETTINGS", message: "Certains paramètres sont invalides.", details: parsed.error.flatten() } }, { status: 400 });

  try {
    const { project_id, ...values } = parsed.data;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ success: false, error: { code: "UNAUTHENTICATED", message: "Connectez-vous pour modifier les paramètres." } }, { status: 401 });
    const { data, error } = await supabase.from("projects").update({
      ...values,
      company_name: values.company_name || null,
      contact_email: values.contact_email || null,
      alert_email: values.alert_email || null,
      custom_ai_prompt: values.custom_ai_prompt || null,
    }).eq("id", project_id).eq("owner_id", user.id).select("*").maybeSingle();
    if (error) throw error;
    if (!data) return NextResponse.json({ success: false, error: { code: "PROJECT_NOT_FOUND", message: "Projet introuvable ou accès refusé." } }, { status: 404 });
    return NextResponse.json({ success: true, settings: toSettings(project_id, data as Record<string, unknown>) });
  } catch {
    return NextResponse.json({ success: false, error: { code: "SETTINGS_SAVE_FAILED", message: "Impossible d’enregistrer les paramètres." } }, { status: 500 });
  }
}

export const GET = withApiSecurity(handleGET);

export const PUT = withApiSecurity(handlePUT);
