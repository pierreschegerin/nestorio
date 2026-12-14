create table public.establishment_audits (
  place_id text primary key check (char_length(place_id) between 1 and 512 and place_id ~ '^[A-Za-z0-9_-]+$'),
  payload jsonb,
  generated_at timestamptz,
  lease_token uuid,
  lease_expires_at timestamptz,
  check ((payload is null) = (generated_at is null)),
  check ((lease_token is null) = (lease_expires_at is null))
);

create table public.audit_generation_quota (
  singleton boolean primary key default true check (singleton),
  window_start timestamptz not null,
  runs integer not null check (runs between 0 and 30)
);

insert into public.audit_generation_quota (window_start, runs)
values (date_trunc('hour', now(), 'UTC'), 0);

alter table public.establishment_audits enable row level security;
alter table public.audit_generation_quota enable row level security;
revoke all on public.establishment_audits, public.audit_generation_quota from public, anon, authenticated;
grant select, insert, update on public.establishment_audits to service_role;
grant select, update on public.audit_generation_quota to service_role;

create function public.claim_establishment_audit(requested_place_id text, requested_token uuid)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  current_time_utc timestamptz := statement_timestamp();
  current_window timestamptz := date_trunc('hour', current_time_utc, 'UTC');
  cached_at timestamptz;
  lease_end timestamptz;
begin
  -- Serialize reservations only; collection and analysis happen outside the transaction.
  perform pg_advisory_xact_lock(hashtext('public.claim_establishment_audit'));
  select generated_at, lease_expires_at into cached_at, lease_end
  from public.establishment_audits where place_id = requested_place_id for update;

  if cached_at > current_time_utc - interval '168 hours' then
    return 'ready';
  end if;
  if lease_end > current_time_utc then
    return 'waiting';
  end if;

  update public.audit_generation_quota
  set window_start = current_window,
      runs = case when window_start = current_window then runs + 1 else 1 end
  where singleton and (window_start < current_window or (window_start = current_window and runs < 30));

  if not found then
    return 'rate_limited';
  end if;

  insert into public.establishment_audits (place_id, lease_token, lease_expires_at)
  values (requested_place_id, requested_token, current_time_utc + interval '4 minutes')
  on conflict (place_id) do update
    set lease_token = excluded.lease_token, lease_expires_at = excluded.lease_expires_at;
  return 'claimed';
end;
$$;

revoke all on function public.claim_establishment_audit(text, uuid) from public, anon, authenticated;
grant execute on function public.claim_establishment_audit(text, uuid) to service_role;
