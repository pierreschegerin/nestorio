import { isSupportedCountry, type CountryCode } from "libphonenumber-js/min";
import { z } from "zod";

import { withApiSecurity } from "@/lib/api-security";
import { normalizeWhatsAppPhone } from "@/lib/restaurant-preferences";
import { createClient } from "@/lib/supabase/server";
import { assistantTones, whatsappTriggers } from "@/types/settings";

const preferencesSchema = z.strictObject({
  project_id: z.uuid(),
  whatsapp_enabled: z.boolean(),
  whatsapp_country: z.custom<CountryCode>((value) => typeof value === "string" && isSupportedCountry(value)),
  whatsapp_phone: z.string().trim().max(40).nullable(),
  whatsapp_trigger: z.enum(whatsappTriggers),
  whatsapp_two_bubbles: z.boolean(),
  ai_tone: z.enum(assistantTones),
  ai_signature: z.string().trim().max(120),
});

function failure(status: number, code: string, message: string, field?: string) {
  return Response.json({ success: false, error: { code, message, field } }, { status });
}

async function handlePUT(request: Request) {
  const parsed = preferencesSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure(400, "INVALID_PREFERENCES", "Vérifiez les réglages saisis.");

  const values = parsed.data;
  const number = values.whatsapp_phone
    ? normalizeWhatsAppPhone(values.whatsapp_phone, values.whatsapp_country)
    : null;
  if (!number && (values.whatsapp_enabled || values.whatsapp_phone)) {
    return failure(400, "INVALID_PHONE", "Saisissez un numéro WhatsApp valide pour l’indicatif choisi.", "whatsapp_phone");
  }

  const supabase = await createClient();
  const { error } = await supabase.from("restaurants").upsert(
    { ...values, whatsapp_phone: number },
    { onConflict: "project_id" },
  );

  if (error?.code === "42501" || error?.code === "23503") {
    return failure(404, "RESTAURANT_NOT_FOUND", "Établissement introuvable ou accès refusé.");
  }
  if (error) return failure(500, "PREFERENCES_SAVE_FAILED", "Impossible d’enregistrer les réglages. Réessayez.");

  return Response.json({ success: true });
}

export const PUT = withApiSecurity(handlePUT);
