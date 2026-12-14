export type ThemePreference = "light" | "dark" | "system";
export type AccentColor = "indigo" | "emerald" | "violet";

export interface ProjectSettings {
  project_id: string;
  company_name: string;
  industry: string;
  contact_email: string;
  alert_email: string;
  urgency_threshold: number;
  theme_preference: ThemePreference;
  accent_color: AccentColor;
  auto_reply_enabled: boolean;
  custom_ai_prompt: string;
  immediate_alerts_enabled: boolean;
  compact_review_feed: boolean;
}

export const whatsappTriggers = ["all", "critical"] as const;
export type WhatsAppTrigger = (typeof whatsappTriggers)[number];

export const assistantTones = ["warm", "brief", "polished"] as const;
export type AssistantTone = (typeof assistantTones)[number];

export interface RestaurantPreferences {
  whatsapp_enabled: boolean;
  whatsapp_country: import("libphonenumber-js").CountryCode;
  whatsapp_phone: string | null;
  whatsapp_trigger: WhatsAppTrigger;
  whatsapp_two_bubbles: boolean;
  ai_tone: AssistantTone;
  ai_signature: string;
}

export interface RestaurantSettingsProps {
  projectId: string;
  initialPreferences: RestaurantPreferences;
  googleUrl: string | null;
  countries: { code: RestaurantPreferences["whatsapp_country"]; name: string; dial: string }[];
}
