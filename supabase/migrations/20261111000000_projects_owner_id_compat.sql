-- Normalize projects to the owner_id key used by the application and preserve
-- existing ownership values from earlier schema variants.
alter table public.projects
  add column if not exists owner_id uuid references auth.users(id) on delete cascade;

-- Ensure project profile fields exist in environments where the settings
-- migration was not applied, then refresh PostgREST's schema cache.
alter table public.projects
  add column if not exists company_name text,
  add column if not exists industry text;

do $$
declare
  source_column text;
begin
  select candidate.column_name
    into source_column
  from (values ('profile_id', 1), ('user_id', 2)) as candidate(column_name, priority)
  join information_schema.columns c
    on c.table_schema = 'public'
   and c.table_name = 'projects'
   and c.column_name = candidate.column_name
  order by candidate.priority
  limit 1;

  if source_column is not null then
    execute format('update public.projects set owner_id = %I where owner_id is null', source_column);
  end if;

  if exists (
    select 1 from public.projects where owner_id is null
  ) then
    raise exception 'Some public.projects rows have no owner; backfill owner_id before applying this migration.';
  end if;
end $$;

drop policy if exists "Users can manage their own projects" on public.projects;
drop policy if exists "Project owners and admins can read projects" on public.projects;
drop policy if exists "Project owners can insert projects" on public.projects;
drop policy if exists "Project owners can update projects" on public.projects;
drop policy if exists "Project owners can delete projects" on public.projects;

create policy "Project owners and admins can read projects" on public.projects
  for select using (auth.uid() = owner_id or public.is_admin());
create policy "Project owners can insert projects" on public.projects
  for insert with check (auth.uid() = owner_id);
create policy "Project owners can update projects" on public.projects
  for update using (auth.uid() = owner_id or public.is_admin())
  with check (auth.uid() = owner_id or public.is_admin());
create policy "Project owners can delete projects" on public.projects
  for delete using (auth.uid() = owner_id or public.is_admin());

create or replace function public.create_default_project_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  workspace_name text;
begin
  workspace_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'company_name'), ''),
    split_part(coalesce(new.email, 'Mon entreprise'), '@', 1),
    'Mon entreprise'
  );
  insert into public.projects (owner_id, name, company_name)
  values (new.id, workspace_name, workspace_name);
  return new;
end;
$$;

notify pgrst, 'reload schema';
