alter table public.reviews
  add column if not exists status text not null default 'to_do';

alter table public.reviews
  drop constraint if exists reviews_status_check,
  add constraint reviews_status_check
    check (status in ('to_do', 'in_progress', 'done', 'ignored'));

create index if not exists reviews_status_idx on public.reviews (status);
