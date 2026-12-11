import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";

// The repository's pre-audit migrations assume these existing tables. This is
// deliberately a minimal synthetic legacy schema, never a production bootstrap.
const legacySchema = `
create role anon;
create role authenticated;
create role service_role bypassrls;
create schema auth;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}', created_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid; $$;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
create table public.projects (id uuid primary key default gen_random_uuid(), name text, created_at timestamptz default now());
create table public.sources (id uuid primary key default gen_random_uuid(), project_id uuid references public.projects(id), platform text, target_url text, last_scraped_at timestamptz);
create table public.reviews (id uuid primary key default gen_random_uuid(), source_id uuid references public.sources(id), external_id text, author text, rating integer, title text, content text, text text, date timestamptz, published_at timestamptz, created_at timestamptz default now(), raw_data jsonb, unique(source_id, external_id));
create table public.analysis_results (id uuid primary key default gen_random_uuid(), review_id uuid references public.reviews(id), sentiment text, score numeric, topics text[], key_frustration text, feature_requested text);
grant all on all tables in schema public to anon, authenticated, service_role;
`;

const alice = "00000000-0000-4000-8000-000000000001";
const bob = "00000000-0000-4000-8000-000000000002";
const admin = "00000000-0000-4000-8000-000000000003";
const sourceA = "10000000-0000-4000-8000-000000000001";
const sourceB = "10000000-0000-4000-8000-000000000002";
const reviewA = "20000000-0000-4000-8000-000000000001";
const reviewB = "20000000-0000-4000-8000-000000000002";

test("migrations isolate tenants, block role escalation, secure RPCs and enforce quotas", async () => {
  const db = new PGlite();
  try {
    await db.exec(legacySchema);
    const directory = new URL("../supabase/migrations/", import.meta.url);
    for (const name of (await readdir(directory)).filter((name) => name.endsWith(".sql")).sort()) {
      if (name.endsWith("security_hardening.sql")) {
        // Simulate unknown permissive policies and legacy column-level grants.
        await db.exec(`create policy legacy_open on public.sources for all using (true) with check (true);
          grant update(role), insert(role) on public.profiles to authenticated;`);
      }
      await db.exec(await readFile(new URL(name, directory), "utf8"));
    }
    await db.exec(`insert into auth.users(id, email, raw_user_meta_data) values
      ('${alice}', 'alice@example.invalid', '{"role":"admin"}'),
      ('${bob}', 'bob@example.invalid', '{}'), ('${admin}', 'admin@example.invalid', '{}');
      update public.profiles set role = 'admin' where id = '${admin}';`);
    const rows = await db.query<{ id: string; owner_id: string }>("select id, owner_id from public.projects");
    const projectA = rows.rows.find((row) => row.owner_id === alice)!.id;
    const projectB = rows.rows.find((row) => row.owner_id === bob)!.id;
    await db.exec(`insert into public.sources(id, project_id, user_id) values ('${sourceA}', '${projectA}', '${alice}'), ('${sourceB}', '${projectB}', '${bob}');
      insert into public.reviews(id, source_id) values ('${reviewA}', '${sourceA}'), ('${reviewB}', '${sourceB}');
      insert into public.analysis_results(review_id) values ('${reviewA}'), ('${reviewB}');`);
    const assume = async (role: string, id = "") => db.exec(`reset role; set role ${role}; select set_config('request.jwt.claim.sub', '${id}', false);`);
    const count = async (table: string) => (await db.query<{ n: number }>(`select count(*)::int as n from public.${table}`)).rows[0].n;
    await assume("authenticated", alice);
    for (const table of ["projects", "sources", "reviews", "analysis_results", "profiles"]) assert.equal(await count(table), 1, table);
    assert.equal((await db.query<{ role: string }>("select role from public.profiles")).rows[0].role, "user", "user metadata must not grant admin");
    await assert.rejects(db.exec("update public.profiles set role = 'admin'"), /permission denied/);
    await assert.rejects(db.exec(`insert into public.profiles(id, role) values ('${alice}', 'admin')`), /permission denied/);
    await assert.rejects(db.exec(`insert into public.sources(project_id,user_id) values ('${projectB}', '${alice}')`), /row-level security/);
    await assert.rejects(db.exec(`insert into public.sources(project_id,user_id) values ('${projectA}', '${bob}')`), /row-level security/);
    await assert.rejects(db.exec(`update public.sources set project_id = '${projectB}' where id = '${sourceA}'`), /row-level security/);
    await assert.rejects(db.exec(`update public.reviews set source_id = '${sourceB}' where id = '${reviewA}'`), /row-level security/);
    await assert.rejects(db.exec(`update public.analysis_results set review_id = '${reviewB}' where review_id = '${reviewA}'`), /row-level security/);
    await assert.rejects(db.exec(`update public.projects set user_id = '${bob}' where id = '${projectA}'`), /check constraint/);
    await assert.rejects(db.exec(`update public.projects set owner_id = '${bob}', user_id = '${bob}' where id = '${projectA}'`), /row-level security/);
    assert.equal((await db.query(`update public.reviews set content = 'forged' where id = '${reviewB}' returning id`)).rows.length, 0);
    assert.equal((await db.query(`delete from public.sources where id = '${sourceB}' returning id`)).rows.length, 0);
    await db.exec(`update public.reviews set content = 'Synthetic edit' where id = '${reviewA}'`);
    await assert.rejects(db.exec("truncate public.reviews cascade"), /permission denied/);
    await assert.rejects(db.exec("select * from private.api_quotas"), /permission denied/);
    await assert.rejects(db.exec("select public.create_profile_for_new_user()"), /permission denied/);
    const quota = async (operation = "source-scrape") => (await db.query<{ allowed: boolean }>(`select public.consume_api_quota('${operation}') as allowed`)).rows[0].allowed;
    assert.deepEqual(await Promise.all([quota(), quota(), quota(), quota()]), [true, true, true, false]);
    await assert.rejects(quota("unknown-operation"), /Unknown operation/);
    await assume("authenticated", bob);
    assert.equal(await quota(), true, "quota must be isolated per user");
    // Advancing the hourly window cannot bypass the daily ceiling.
    for (let index = 0; index < 9; index++) {
      await assume("postgres");
      await db.exec(`update private.api_quotas set window_start = window_start - interval '1 hour' where user_id = '${bob}' and bucket = 'hour'`);
      await assume("authenticated", bob);
      assert.equal(await quota(), true);
    }
    await assume("postgres");
    await db.exec(`update private.api_quotas set window_start = window_start - interval '1 hour' where user_id = '${bob}' and bucket = 'hour'`);
    await assume("authenticated", bob);
    assert.equal(await quota(), false, "daily quota must survive hourly resets");
    await assume("authenticated", admin);
    assert.equal(await count("projects"), 3);
    assert.equal(await count("profiles"), 3);
    await assert.rejects(db.exec(`update public.profiles set role='user' where id='${admin}'`), /permission denied/);
    await assume("service_role");
    assert.equal(await count("reviews"), 2);
    await db.exec(`update public.profiles set full_name = 'Synthetic admin edit' where id = '${alice}'`);
    await assume("anon");
    for (const table of ["projects", "sources", "reviews", "analysis_results", "profiles"]) await assert.rejects(count(table), /permission denied/);
    await assert.rejects(quota(), /permission denied/);
    await assume("authenticated");
    assert.equal(await count("projects"), 0);
    await assert.rejects(quota(), /Authentication required/);
    await assume("postgres");
    const policies = await db.query("select * from pg_policies where policyname = 'legacy_open'");
    assert.equal(policies.rows.length, 0);
  } finally { await db.close(); }
});
