import { parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js/min";

import type { AssistantTone, RestaurantPreferences } from "@/types/settings";

export const assistantToneLabels: Record<AssistantTone, string> = {
  warm: "Chaleureux & Commerçant",
  brief: "Court & Efficace",
  polished: "Professionnel & Soigné",
};

export const defaultRestaurantPreferences: RestaurantPreferences = {
  whatsapp_enabled: false,
  whatsapp_country: "FR",
  whatsapp_phone: null,
  whatsapp_trigger: "all",
  whatsapp_two_bubbles: false,
  ai_tone: "polished",
  ai_signature: "",
};

export function normalizeWhatsAppPhone(value: string, country: CountryCode): string | null {
  const phone = parsePhoneNumberFromString(value.trim(), { defaultCountry: country, extract: false });
  if (!phone || phone.country !== country || phone.ext || !phone.isValid()) return null;
  return phone.number;
}
