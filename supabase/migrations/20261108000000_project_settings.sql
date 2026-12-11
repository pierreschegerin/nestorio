alter table public.projects
  add column if not exists company_name text,
  add column if not exists industry text,
  add column if not exists contact_email text,
  add column if not exists alert_email text,
  add column if not exists urgency_threshold integer not null default 2,
  add column if not exists theme_preference text not null default 'system',
  add column if not exists accent_color text not null default 'indigo',
  add column if not exists auto_reply_enabled boolean not null default false,
  add column if not exists custom_ai_prompt text,
  add column if not exists immediate_alerts_enabled boolean not null default false,
  add column if not exists compact_review_feed boolean not null default false;

alter table public.projects
  add constraint projects_theme_preference_check
    check (theme_preference in ('light', 'dark', 'system')),
  add constraint projects_accent_color_check
    check (accent_color in ('indigo', 'emerald', 'violet')),
  add constraint projects_urgency_threshold_check
    check (urgency_threshold between 1 and 5);
