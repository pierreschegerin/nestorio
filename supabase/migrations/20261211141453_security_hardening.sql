begin;

-- Unknown legacy policies are additive (OR), so replace the entire policy set
-- on these application tables rather than only dropping known policy names.
do $$
declare policy_row record;
begin
  for policy_row in
    select tablename, policyname from pg_policies
    where schemaname = 'public'
      and tablename in ('projects', 'sources', 'reviews', 'analysis_results', 'profiles')
  loop
    execute format('drop policy %I on public.%I', policy_row.policyname, policy_row.tablename);
  end loop;
end $$;

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;

create or replace function private.is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select (select auth.uid()) is not null and exists (
    select 1 from public.profiles where id = (select auth.uid()) and role = 'admin'
  );
$$;
revoke all on function private.is_admin() from public, anon;
grant execute on function private.is_admin() to authenticated, service_role;
-- Retain the old RPC signature with invoker rights for existing clients.
create or replace function public.is_admin()
returns boolean language sql stable security invoker set search_path = ''
as $$ select private.is_admin(); $$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated, service_role;

-- Canonical ownership: the legacy alias must never grant a second owner access.
update public.projects set user_id = owner_id where user_id is distinct from owner_id;
alter table public.projects alter column owner_id set not null;
alter table public.projects drop constraint if exists projects_owner_alias_matches;
alter table public.projects add constraint projects_owner_alias_matches
  check (user_id is null or user_id = owner_id);

alter table public.projects enable row level security;
alter table public.sources enable row level security;
alter table public.reviews enable row level security;
alter table public.analysis_results enable row level security;
alter table public.profiles enable row level security;

create policy projects_owner on public.projects for all to authenticated
  using (owner_id = (select auth.uid()) or (select private.is_admin()))
  with check (owner_id = (select auth.uid()) or (select private.is_admin()));

-- A forged user_id cannot attach a source to someone else's project.
create policy sources_owner on public.sources for all to authenticated
  using ((user_id = (select auth.uid()) and exists (
    select 1 from public.projects p where p.id = sources.project_id and p.owner_id = (select auth.uid())
  )) or (select private.is_admin()))
  with check ((user_id = (select auth.uid()) and exists (
    select 1 from public.projects p where p.id = sources.project_id and p.owner_id = (select auth.uid())
  )) or (select private.is_admin()));

create policy reviews_owner on public.reviews for all to authenticated
  using (exists (select 1 from public.sources s where s.id = reviews.source_id))
  with check (exists (select 1 from public.sources s where s.id = reviews.source_id));
create policy analyses_owner on public.analysis_results for all to authenticated
  using (exists (select 1 from public.reviews r where r.id = analysis_results.review_id))
  with check (exists (select 1 from public.reviews r where r.id = analysis_results.review_id));
create policy profiles_read on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()));

-- Roles are writable only through the server's service_role admin route.
-- Revoke column grants too: a previous deployment might have granted them.
revoke all on public.profiles from public, anon, authenticated;
do $$
declare column_row record;
begin
  for column_row in select column_name from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles'
  loop
    execute format('revoke all (%I) on public.profiles from public, anon, authenticated', column_row.column_name);
  end loop;
end $$;
grant select on public.profiles to authenticated;
grant all on public.profiles to service_role;
revoke all on public.projects, public.sources, public.reviews, public.analysis_results from public, anon, authenticated;
grant select, insert, update, delete on public.projects, public.sources, public.reviews, public.analysis_results to authenticated;
grant all on public.projects, public.sources, public.reviews, public.analysis_results to service_role;

-- Trigger functions are not public RPCs.
revoke all on function public.create_default_project_for_new_user() from public, anon, authenticated;
revoke all on function public.create_profile_for_new_user() from public, anon, authenticated;
alter function public.create_default_project_for_new_user() set search_path = '';
alter function public.create_profile_for_new_user() set search_path = '';
revoke all on function public.get_dashboard_kpis(uuid, date, date) from public, anon;
revoke all on function public.get_top_frustrations_and_opportunities(uuid, integer) from public, anon;
grant execute on function public.get_dashboard_kpis(uuid, date, date), public.get_top_frustrations_and_opportunities(uuid, integer) to authenticated, service_role;

create index if not exists projects_owner_id_idx on public.projects(owner_id);
create index if not exists sources_project_user_idx on public.sources(project_id, user_id);
create index if not exists reviews_source_id_idx on public.reviews(source_id);
create index if not exists analysis_results_review_id_idx on public.analysis_results(review_id);

-- Store only the latest two windows per user/operation. No client table access.
create table if not exists private.api_quotas (
  user_id uuid not null references auth.users(id) on delete cascade,
  operation text not null,
  bucket text not null check (bucket in ('hour', 'day')),
  window_start timestamptz not null,
  requests integer not null check (requests > 0),
  primary key (user_id, operation, bucket)
);
alter table private.api_quotas enable row level security;
revoke all on private.api_quotas from public, anon, authenticated;

create or replace function public.consume_api_quota(operation text)
returns boolean language plpgsql security invoker set search_path = ''
as $$ begin return private.consume_api_quota(operation); end; $$;

create or replace function private.consume_api_quota(requested_operation text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  hourly_limit integer;
  daily_limit integer;
  request_count integer;
  window_name text;
  window_limit integer;
  window_value timestamptz;
begin
  if caller is null then raise insufficient_privilege using message = 'Authentication required'; end if;
  case requested_operation
    when 'source-search' then hourly_limit := 10; daily_limit := 30;
    when 'source-scrape' then hourly_limit := 3; daily_limit := 10;
    when 'source-create' then hourly_limit := 5; daily_limit := 20;
    when 'reply' then hourly_limit := 30; daily_limit := 100;
    else raise invalid_parameter_value using message = 'Unknown operation';
  end case;
  -- Serialize this user's quota decisions across requests and application instances.
  perform pg_advisory_xact_lock(hashtextextended(caller::text, 0));
  foreach window_name in array array['hour', 'day'] loop
    window_limit := case when window_name = 'hour' then hourly_limit else daily_limit end;
    window_value := date_trunc(window_name, statement_timestamp() at time zone 'UTC') at time zone 'UTC';
    insert into private.api_quotas as q (user_id, operation, bucket, window_start, requests)
    values (caller, requested_operation, window_name, window_value, 1)
    on conflict (user_id, operation, bucket) do update set
      window_start = excluded.window_start,
      requests = case when q.window_start = excluded.window_start then q.requests + 1 else 1 end
    returning requests into request_count;
    if request_count > window_limit then return false; end if;
  end loop;
  return true;
end;
$$;
revoke all on function private.consume_api_quota(text), public.consume_api_quota(text) from public, anon;
grant execute on function private.consume_api_quota(text), public.consume_api_quota(text) to authenticated;

notify pgrst, 'reload schema';
commit;
