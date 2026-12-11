alter table public.projects
  add column if not exists user_id uuid references auth.users(id) on delete cascade;

alter table public.sources
  add column if not exists user_id uuid references auth.users(id) on delete cascade;

update public.sources s
set user_id = p.user_id
from public.projects p
where s.project_id = p.id and s.user_id is null and p.user_id is not null;

alter table public.projects enable row level security;
alter table public.sources enable row level security;
alter table public.reviews enable row level security;
alter table public.analysis_results enable row level security;

drop policy if exists "Users can manage their own projects" on public.projects;
create policy "Users can manage their own projects" on public.projects
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users can only see their own sources" on public.sources;
create policy "Users can only see their own sources" on public.sources
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users can access reviews from their sources" on public.reviews;
create policy "Users can access reviews from their sources" on public.reviews
  for all using (
    exists (select 1 from public.sources s where s.id = reviews.source_id and s.user_id = auth.uid())
  ) with check (
    exists (select 1 from public.sources s where s.id = reviews.source_id and s.user_id = auth.uid())
  );

drop policy if exists "Users can access analyses from their sources" on public.analysis_results;
create policy "Users can access analyses from their sources" on public.analysis_results
  for all using (
    exists (
      select 1 from public.reviews r
      join public.sources s on s.id = r.source_id
      where r.id = analysis_results.review_id and s.user_id = auth.uid()
    )
  ) with check (
    exists (
      select 1 from public.reviews r
      join public.sources s on s.id = r.source_id
      where r.id = analysis_results.review_id and s.user_id = auth.uid()
    )
  );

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
  insert into public.projects (user_id, name, company_name)
  values (new.id, workspace_name, workspace_name);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_default_project on auth.users;
create trigger on_auth_user_created_default_project
  after insert on auth.users
  for each row execute procedure public.create_default_project_for_new_user();
