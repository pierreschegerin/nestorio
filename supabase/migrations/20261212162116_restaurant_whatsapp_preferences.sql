begin;

create table public.restaurants (
  project_id uuid primary key references public.projects(id) on delete cascade,
  whatsapp_enabled boolean not null default false,
  whatsapp_country text not null default 'FR' check (whatsapp_country ~ '^[A-Z]{2}$'),
  whatsapp_phone text check (whatsapp_phone ~ '^\+[1-9][0-9]{1,14}$'),
  whatsapp_trigger text not null default 'all' check (whatsapp_trigger in ('all', 'critical')),
  whatsapp_two_bubbles boolean not null default false,
  ai_tone text not null default 'polished' check (ai_tone in ('warm', 'brief', 'polished')),
  ai_signature text not null default '' check (char_length(ai_signature) <= 120),
  constraint restaurants_enabled_phone_required check (not whatsapp_enabled or whatsapp_phone is not null)
);

alter table public.restaurants enable row level security;
revoke all on public.restaurants from public, anon, authenticated;
grant select, insert, update on public.restaurants to authenticated;
grant select, insert, update, delete on public.restaurants to service_role;

create policy restaurants_owner on public.restaurants for all to authenticated
  using (exists (
    select 1 from public.projects p
    where p.id = restaurants.project_id and p.owner_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.projects p
    where p.id = restaurants.project_id and p.owner_id = (select auth.uid())
  ));

commit;
