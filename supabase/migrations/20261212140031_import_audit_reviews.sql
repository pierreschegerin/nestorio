alter table public.establishment_audits
  add column review_collection jsonb check (jsonb_typeof(review_collection) = 'object');

create function public.save_establishment_audit_with_reviews(
  account_id uuid, google_place_id text, cache_key text, signup_project_name text default null
)
returns table (saved_project_id uuid, saved_source_id uuid)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  target_project uuid;
  target_source uuid;
  collection jsonb;
  source_url text;
  collected_at timestamptz;
begin
  -- The existing save routine holds the account lock through this transaction.
  target_project := public.save_establishment_audit(account_id, google_place_id, cache_key, signup_project_name);
  if target_project is null then
    return;
  end if;

  select a.review_collection into collection
  from public.establishment_audits a
  where a.place_id = cache_key and a.payload #>> '{place,id}' = google_place_id;

  if jsonb_array_length(collection -> 'reviews') > 0 then
    source_url := collection ->> 'sourceUrl';
    collected_at := (collection ->> 'collectedAt')::timestamptz;

    select s.id into target_source
    from public.sources s
    where s.project_id = target_project and s.user_id = account_id
      and s.platform in ('google', 'google_maps')
      and (s.target_url = source_url
        or substring(s.target_url from '[?&](?:query_place_id|place_id)=([^&#]+)') = google_place_id)
    order by s.target_url = source_url desc, s.id
    limit 1
    for update;

    if target_source is null then
      insert into public.sources(project_id, user_id, platform, target_url)
      values (target_project, account_id, 'google', source_url)
      returning id into target_source;
    end if;

    insert into public.reviews(
      source_id, external_id, author, rating, title, text, content, published_at, date, raw_data
    )
    select target_source, item."externalId", item."authorName", item.rating, item.title,
      coalesce(nullif(item.content, ''), '(Aucun commentaire)'),
      coalesce(nullif(item.content, ''), '(Aucun commentaire)'),
      item."publishedAt", item."publishedAt",
      jsonb_build_object('platform', 'google_maps', 'ownerReply', item."ownerReply", 'language', item.language)
    from jsonb_to_recordset(collection -> 'reviews') as item(
      "externalId" text, "authorName" text, rating integer, title text, content text,
      "publishedAt" timestamptz, "ownerReply" text, language text
    )
    on conflict (source_id, external_id) do nothing;

    update public.sources set last_scraped_at = collected_at
    where id = target_source and (last_scraped_at is null or last_scraped_at < collected_at);
  end if;

  return query select target_project, target_source;
end;
$$;

revoke all on function public.save_establishment_audit_with_reviews(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.save_establishment_audit_with_reviews(uuid, text, text, text) to service_role;
