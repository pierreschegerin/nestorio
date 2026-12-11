create or replace function public.get_dashboard_kpis(
  project_id uuid,
  start_date date,
  end_date date
)
returns table (
  nss numeric,
  review_volume bigint,
  frustration_rate numeric,
  watch_theme text,
  watch_theme_review_count bigint,
  nss_delta numeric,
  review_volume_delta bigint,
  frustration_rate_delta numeric,
  watch_theme_delta bigint
)
language sql
stable
security invoker
set search_path = public
as $$
  with periods as (
    select
      'current'::text as period_name,
      start_date as period_start,
      end_date as period_end
    union all
    select
      'previous'::text,
      start_date - (end_date - start_date + 1),
      start_date - 1
  ),
  period_reviews as (
    select
      p.period_name,
      r.id as review_id,
      ar.sentiment,
      nullif(btrim(ar.key_frustration), '') as key_frustration,
      ar.topics
    from periods p
    join public.sources s on s.project_id = $1
    join public.reviews r on r.source_id = s.id
    left join public.analysis_results ar on ar.review_id = r.id
    where coalesce(r.published_at::date, r.created_at::date) between p.period_start and p.period_end
  ),
  period_stats as (
    select
      p.period_name,
      count(distinct pr.review_id)::bigint as review_volume,
      coalesce(
        round(
          100.0 * (
            count(distinct pr.review_id) filter (where pr.sentiment = 'positive') -
            count(distinct pr.review_id) filter (where pr.sentiment = 'negative')
          ) / nullif(count(distinct pr.review_id) filter (where pr.sentiment in ('positive', 'neutral', 'negative')), 0),
          1
        ),
        0
      )::numeric as nss,
      coalesce(
        round(
          100.0 * count(distinct pr.review_id) filter (where pr.key_frustration is not null) /
          nullif(count(distinct pr.review_id), 0),
          1
        ),
        0
      )::numeric as frustration_rate
    from periods p
    left join period_reviews pr on pr.period_name = p.period_name
    group by p.period_name
  ),
  negative_topics as (
    select
      pr.period_name,
      lower(btrim(topic.value)) as topic,
      count(distinct pr.review_id)::bigint as review_count
    from period_reviews pr
    cross join lateral jsonb_array_elements_text(coalesce(to_jsonb(pr.topics), '[]'::jsonb)) as topic(value)
    where pr.sentiment = 'negative' and nullif(btrim(topic.value), '') is not null
    group by pr.period_name, lower(btrim(topic.value))
  ),
  current_watch_theme as (
    select topic, review_count
    from negative_topics
    where period_name = 'current'
    order by review_count desc, topic asc
    limit 1
  ),
  current_stats as (
    select * from period_stats where period_name = 'current'
  ),
  previous_stats as (
    select * from period_stats where period_name = 'previous'
  )
  select
    coalesce(c.nss, 0)::numeric,
    coalesce(c.review_volume, 0)::bigint,
    coalesce(c.frustration_rate, 0)::numeric,
    w.topic,
    coalesce(w.review_count, 0)::bigint,
    (coalesce(c.nss, 0) - coalesce(p.nss, 0))::numeric,
    (coalesce(c.review_volume, 0) - coalesce(p.review_volume, 0))::bigint,
    (coalesce(c.frustration_rate, 0) - coalesce(p.frustration_rate, 0))::numeric,
    (coalesce(w.review_count, 0) - coalesce(previous_theme.review_count, 0))::bigint
  from current_stats c
  full join previous_stats p on true
  left join current_watch_theme w on true
  left join negative_topics previous_theme
    on previous_theme.period_name = 'previous'
    and previous_theme.topic = w.topic;
$$;

comment on function public.get_dashboard_kpis(uuid, date, date) is
  'Returns project review KPIs for the requested date range and the immediately preceding range of equal duration. NSS is on a -100 to +100 scale.';

create or replace function public.get_top_frustrations_and_opportunities(
  project_id uuid,
  "limit" integer default 10
)
returns table (
  kind text,
  label text,
  review_count bigint
)
language sql
stable
security invoker
set search_path = public
as $$
  with labels as (
    select 'frustration'::text as kind, ar.key_frustration as label, r.id as review_id
    from public.sources s
    join public.reviews r on r.source_id = s.id
    join public.analysis_results ar on ar.review_id = r.id
    where s.project_id = $1
      and nullif(btrim(ar.key_frustration), '') is not null

    union all

    select 'opportunity'::text, ar.feature_requested, r.id
    from public.sources s
    join public.reviews r on r.source_id = s.id
    join public.analysis_results ar on ar.review_id = r.id
    where s.project_id = $1
      and nullif(btrim(ar.feature_requested), '') is not null
  ),
  aggregated as (
    select
      kind,
      min(btrim(label)) as label,
      count(distinct review_id)::bigint as review_count
    from labels
    group by kind, lower(btrim(label))
  )
  select kind, label, review_count
  from aggregated
  order by review_count desc, kind asc, label asc
  limit greatest(coalesce($2, 10), 0);
$$;

comment on function public.get_top_frustrations_and_opportunities(uuid, integer) is
  'Aggregates recurring key frustrations and requested features for all reviews belonging to a project.';
