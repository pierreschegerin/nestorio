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

async function applyMigrations(db: PGlite, beforeSecurityHardening?: () => Promise<unknown>) {
  const directory = new URL("../supabase/migrations/", import.meta.url);
  for (const name of (await readdir(directory)).filter((name) => name.endsWith(".sql")).sort()) {
    if (name.endsWith("security_hardening.sql")) await beforeSecurityHardening?.();
    await db.exec(await readFile(new URL(name, directory), "utf8"));
  }
}

test("migrations isolate tenants, block role escalation, secure RPCs and enforce quotas", async () => {
  const db = new PGlite();
  try {
    await db.exec(legacySchema);
    // Simulate unknown permissive policies and legacy column-level grants.
    await applyMigrations(db, () => db.exec(`create policy legacy_open on public.sources for all using (true) with check (true);
      grant update(role), insert(role) on public.profiles to authenticated;`));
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
    await assert.rejects(db.exec(`insert into public.restaurants(project_id, whatsapp_enabled) values ('${projectA}', true)`), /check constraint/);
    await db.exec(`insert into public.restaurants(project_id, whatsapp_enabled, whatsapp_phone, ai_tone)
      values ('${projectA}', true, '+33612345678', 'brief');`);
    const updated = await db.query<{ ai_tone: string }>(`insert into public.restaurants(project_id, ai_tone)
      values ('${projectA}', 'warm') on conflict (project_id) do update set ai_tone = excluded.ai_tone returning ai_tone;`);
    assert.deepEqual(updated.rows, [{ ai_tone: "warm" }]);
    await assert.rejects(db.exec(`insert into public.restaurants(project_id) values ('${projectB}')`), /row-level security/);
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
    assert.equal(await count("restaurants"), 0, "another account cannot read WhatsApp preferences");
    assert.equal((await db.query(`update public.restaurants set ai_signature = 'forged' where project_id = '${projectA}' returning project_id`)).rows.length, 0);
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
    await assert.rejects(count("restaurants"), /permission denied/);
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

test("saving a cached audit reuses the signup project, survives retries and isolates accounts", async () => {
  const db = new PGlite();
  try {
    await db.exec(legacySchema);
    await applyMigrations(db);
    await db.query("insert into auth.users(id, email, raw_user_meta_data) values ($1, 'alice@example.invalid', $2), ($3, 'bob@example.invalid', '{}')",
      [alice, JSON.stringify({ company_name: "Café du Marché" }), bob]);
    const defaultProject = (await db.query<{ id: string }>("select id from public.projects where owner_id = $1", [alice])).rows[0].id;
    await db.exec("set role service_role");

    const save = async (accountId: string, signupName: string | null, place = "ChIJ-audit", cacheKey = "audit-v2-demo") => (
      await db.query<{ id: string | null }>("select public.save_establishment_audit($1, $2, $3, $4) as id",
        [accountId, place, cacheKey, signupName])
    ).rows[0].id;
    const audit = { place: { id: "ChIJ-audit", name: "Café du Marché" }, reviewCount: 73 };
    assert.equal(await save(alice, null), null);
    await db.query("insert into public.establishment_audits(place_id, payload, generated_at) values ($1, $2, now() - interval '8 days')",
      ["audit-v2-demo", JSON.stringify(audit)]);
    assert.equal(await save(alice, null, "ChIJ-other"), null);
    assert.equal(await save(alice, "Café du Marché"), defaultProject);
    const otherProject = await save(bob, null);
    assert.notEqual(otherProject, defaultProject);
    assert.deepEqual(await Promise.all([save(bob, null), save(bob, null)]), [otherProject, otherProject]);
    const importReviews = () => db.query<{ saved_project_id: string; saved_source_id: string | null }>(
      "select * from public.save_establishment_audit_with_reviews($1, $2, $3, null)",
      [bob, "ChIJ-audit", "audit-v2-demo"],
    );
    assert.deepEqual((await importReviews()).rows, [{ saved_project_id: otherProject, saved_source_id: null }]);
    const collection = {
      sourceUrl: "https://www.google.com/maps/search/?api=1&query=Caf%C3%A9&query_place_id=ChIJ-audit",
      collectedAt: "2026-12-10T18:00:00Z",
      reviews: [
        { externalId: "review-a", authorName: "Camille", rating: 5, content: "Excellent", publishedAt: "2026-12-10T12:00:00Z", ownerReply: "Merci" },
        { externalId: "review-b", authorName: "Léa", rating: 3, content: "", publishedAt: "2026-12-09T12:00:00Z" },
      ],
    };
    await db.query("update public.establishment_audits set review_collection = $1 where place_id = $2",
      [JSON.stringify(collection), "audit-v2-demo"]);
    const imported = (await importReviews()).rows[0];
    assert.equal(imported.saved_project_id, otherProject);
    assert.ok(imported.saved_source_id);
    assert.deepEqual((await importReviews()).rows, [imported]);
    const reviews = await db.query("select external_id, content, status, raw_data->>'ownerReply' as reply from public.reviews order by external_id");
    assert.deepEqual(reviews.rows, [
      { external_id: "review-a", content: "Excellent", status: "to_do", reply: "Merci" },
      { external_id: "review-b", content: "(Aucun commentaire)", status: "to_do", reply: null },
    ]);
    assert.equal((await db.query("select id from public.sources")).rows.length, 1);
    const refreshedAudit = { ...audit, reviewCount: 99 };
    await db.query("update public.establishment_audits set payload = $1 where place_id = $2",
      [JSON.stringify(refreshedAudit), "audit-v2-demo"]);
    const snapshot = await db.query("select payload from public.project_establishment_audits where project_id = $1", [defaultProject]);
    assert.deepEqual(snapshot.rows, [{ payload: audit }]);
    assert.equal(await save(alice, null), defaultProject);
    await db.query("update public.establishment_audits set payload = null, generated_at = null where place_id = $1", ["audit-v2-demo"]);
    assert.equal(await save(alice, null), defaultProject);

    await db.exec("reset role; set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [alice]);
    const { rows } = await db.query("select project_id, payload from public.project_establishment_audits");
    assert.deepEqual(rows, [{ project_id: defaultProject, payload: refreshedAudit }]);
    await assert.rejects(save(bob, null), /permission denied/);
    await assert.rejects(importReviews(), /permission denied/);
    assert.equal((await db.query("select id from public.reviews")).rows.length, 0);
    await assert.rejects(db.exec("update public.project_establishment_audits set payload = '{}'"), /permission denied/);
    await db.query("delete from public.projects where id = $1", [defaultProject]);
    assert.equal((await db.query("select * from public.project_establishment_audits")).rows.length, 0);
  } finally { await db.close(); }
});
