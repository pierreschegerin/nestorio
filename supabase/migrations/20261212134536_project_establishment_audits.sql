create table public.project_establishment_audits (
  project_id uuid primary key references public.projects(id) on delete cascade,
  place_id text not null check (char_length(place_id) between 1 and 512 and place_id ~ '^[A-Za-z0-9_-]+$'),
  payload jsonb not null
);

create index project_establishment_audits_place_idx
  on public.project_establishment_audits(place_id);

alter table public.project_establishment_audits enable row level security;
revoke all on public.project_establishment_audits from public, anon, authenticated;
grant select on public.project_establishment_audits to authenticated;
grant select, insert, update on public.project_establishment_audits to service_role;

create policy project_establishment_audits_read on public.project_establishment_audits
  for select to authenticated using (
    exists (select 1 from public.projects p where p.id = project_id)
  );

create function public.save_establishment_audit(
  account_id uuid, google_place_id text, cache_key text, signup_project_name text default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  target_project uuid;
  cached_audit jsonb;
  place_name text;
begin
  -- One onboarding transaction per account, including simultaneous retries.
  perform pg_advisory_xact_lock(hashtext('save_establishment_audit'), hashtext(account_id::text));

  select p.id into target_project
  from public.project_establishment_audits a
  join public.projects p on p.id = a.project_id
  where a.place_id = google_place_id and p.owner_id = account_id;
  select a.payload into cached_audit
  from public.establishment_audits a
  where a.place_id = cache_key and a.payload #>> '{place,id}' = google_place_id;

  place_name := nullif(btrim(cached_audit #>> '{place,name}'), '');
  if target_project is not null then
    -- An explicit new save can refresh the snapshot. Losing the cache cannot
    -- erase an audit that is already in the workspace.
    if place_name is not null then
      update public.project_establishment_audits set payload = cached_audit
      where project_id = target_project and payload is distinct from cached_audit;
    end if;
    return target_project;
  end if;

  if place_name is null then
    return null;
  end if;

  -- Reuse the signup flow's empty workspace when its name matches the report.
  if signup_project_name = place_name then
    select p.id into target_project
    from public.projects p
    where p.owner_id = account_id and p.name = place_name and p.company_name = place_name
      and not exists (select 1 from public.sources s where s.project_id = p.id)
      and not exists (select 1 from public.project_establishment_audits a where a.project_id = p.id)
    order by p.created_at, p.id
    limit 1
    for update;
  end if;

  if target_project is null then
    insert into public.projects(owner_id, user_id, name, company_name, industry)
    values (account_id, account_id, place_name, place_name, 'Général')
    returning id into target_project;
  end if;

  insert into public.project_establishment_audits(project_id, place_id, payload)
  values (target_project, google_place_id, cached_audit);
  return target_project;
end;
$$;

revoke all on function public.save_establishment_audit(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.save_establishment_audit(uuid, text, text, text) to service_role;
