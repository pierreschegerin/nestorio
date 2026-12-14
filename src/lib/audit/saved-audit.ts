import "server-only";

import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import { savedAuditSchema } from "./schema";

export async function getSavedAudit(projectId: string) {
  if (!z.uuid().safeParse(projectId).success) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("project_establishment_audits")
    .select("payload").eq("project_id", projectId).maybeSingle();

  if (error) {
    console.error("[audit] Échec du chargement d’un audit sauvegardé", { code: error.code });
    return null;
  }
  return savedAuditSchema.safeParse(data?.payload).data ?? null;
}
