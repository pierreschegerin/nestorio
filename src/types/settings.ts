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
