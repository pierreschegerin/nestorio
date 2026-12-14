import assert from "node:assert/strict";
import { test } from "node:test";
import { withApiSecurity } from "../src/lib/api-security";
import { isSourceUrlAllowed } from "../src/lib/sources/url-policy";
import { POST as webhook } from "../src/app/api/webhooks/reviews/route";
import { POST as demo } from "../src/app/api/demo/reply/route";
import { getSupabaseEnvironment } from "../src/lib/supabase/env";

const origin = "https://app.example.com";
function request(body: string, headers: Record<string, string> = {}) {
  return new Request(`${origin}/api/test`, { method: "POST", headers: { "content-type": "application/json", ...headers }, body });
}

test("privileged Supabase keys cannot be used as the browser anon key", () => {
  const previousUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const previousKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  try {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "sb_secret_synthetic";
    assert.throws(getSupabaseEnvironment, /unprivileged/);
    const jwt = (role: string) => `header.${Buffer.from(JSON.stringify({ role })).toString("base64url")}.signature`;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = jwt("service_role");
    assert.throws(getSupabaseEnvironment, /unprivileged/);
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = jwt("anon");
    assert.equal(getSupabaseEnvironment().publishableKey, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  } finally {
    if (previousUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = previousKey;
  }
});

test("canonical review URLs reject SSRF, open redirect paths and credentials", () => {
  for (const [platform, url] of [
    ["trustpilot", "https://fr.trustpilot.com/review/example.com"],
    ["google_maps", "https://www.google.com/maps/place/Example"],
    ["google_maps", "https://www.google.com/maps/search/?query=Example&api=1"],
    ["pagesjaunes", "https://www.pagesjaunes.fr/pros/12345678"],
    ["avis_verifies", "https://www.avis-verifies.com/avis-clients/example.com"],
  ]) assert.equal(isSourceUrlAllowed(platform, url), true, url);
  for (const url of [
    "https://127.0.0.1/review/example.com", "https://169.254.169.254/latest/meta-data",
    "http://fr.trustpilot.com/review/example.com", "ftp://fr.trustpilot.com/review/example.com",
    "https://eviltrustpilot.com/review/example.com", "https://trustpilot.com.evil.example/review/example.com",
    "https://user:password@fr.trustpilot.com/review/example.com", "https://fr.trustpilot.com:8443/review/example.com",
    "https://fr.trustpilot.com/review/example.com?url=http://localhost", "https://fr.trustpilot.com/review/example.com%2fother",
    "https://fr.trustpilot.com/redirect?url=http://localhost",
  ]) assert.equal(isSourceUrlAllowed("trustpilot", url), false, url);
  for (const url of ["https://www.google.com/url?q=http://localhost", "https://www.google.com/maps/search/test?url=http://localhost", "https://maps.app.goo.gl/redirect", "https://www.google.com/maps/search/test#fragment"])
    assert.equal(isSourceUrlAllowed("google_maps", url), false, url);
});

test("API guard checks origin, content type and bytes, including chunked bodies", async () => {
  const handler = withApiSecurity(async () => Response.json({ success: true }), { authentication: "public", maxBodyBytes: 16 });
  assert.equal((await handler(request("{}", { origin: "https://evil.example" }))).status, 403);
  assert.equal((await handler(request("{}", { "sec-fetch-site": "cross-site" }))).status, 403);
  assert.equal((await handler(request("{}", { "content-type": "text/plain" }))).status, 415);
  assert.equal((await handler(request("12345678901234567"))).status, 413);
  assert.equal((await handler(request("{}", { "content-length": "10000" }))).status, 413);
  assert.equal((await handler(request("{}", { origin }))).status, 200);
  const stream = new ReadableStream({ start(controller) { controller.enqueue(new TextEncoder().encode("a".repeat(17))); controller.close(); } });
  const streamed = new Request(`${origin}/api/test`, { method: "POST", headers: { "content-type": "application/json" }, body: stream, duplex: "half" } as RequestInit);
  assert.equal((await handler(streamed)).status, 413);
});

test("API guard can accept an empty request stream while rejecting non-JSON bodies", async () => {
  const handler = withApiSecurity(async (guarded) => Response.json({ hasBody: guarded.body !== null }), {
    authentication: "public", allowEmptyBody: true,
  });
  const empty = new Request(`${origin}/api/test`, {
    method: "POST",
    body: new ReadableStream({ start(controller) { controller.close(); } }),
    duplex: "half",
  } as RequestInit);
  assert.deepEqual(await (await handler(empty)).json(), { hasBody: false });
  assert.equal((await handler(request("not JSON", { "content-type": "text/plain" }))).status, 415);
  assert.deepEqual(await (await handler(request("{}"))).json(), { hasBody: true });
});

test("webhook bearer is mandatory, query tokens are refused, validation precedes DB access", async () => {
  process.env.SCRAPING_WEBHOOK_SECRET = "synthetic-test-secret-32-characters-minimum";
  assert.equal((await webhook(request("{}"))).status, 401);
  assert.equal((await webhook(new Request(`${origin}/api/test?token=${process.env.SCRAPING_WEBHOOK_SECRET}`, { method: "POST", body: "{}" }))).status, 401);
  assert.equal((await webhook(request("{}", { authorization: "Bearer incorrect" }))).status, 401);
  assert.equal((await webhook(request("{}", { authorization: process.env.SCRAPING_WEBHOOK_SECRET }))).status, 401);
  const headers = { authorization: `Bearer ${process.env.SCRAPING_WEBHOOK_SECRET}` };
  assert.equal((await webhook(request("{}", headers))).status, 400);
  assert.equal((await webhook(request(JSON.stringify({ source_id: "00000000-0000-4000-8000-000000000001", reviews: Array.from({ length: 51 }, () => ({})) }), headers))).status, 400);
});

test("public demo works without paid API credentials and rejects unknown fields", async () => {
  for (const key of ["GEMINI_API_KEY", "GOOGLE_API_KEY", "GOOGLE_GENERATIVE_AI_API_KEY"]) delete process.env[key];
  const response = await demo(request(JSON.stringify({ index: 0, tone: "Professionnel" })));
  assert.equal(response.status, 200);
  assert.equal(typeof (await response.json()).reply, "string");
  assert.equal((await demo(request('{"index":0,"tone":"Professionnel","content":"ignored"}'))).status, 400);
});

test("unexpected failures do not expose credentials", async () => {
  const handler = withApiSecurity(async () => { throw new Error("secret-provider-key"); }, { authentication: "public" });
  const response = await handler(request("{}"));
  assert.equal(response.status, 503);
  assert.equal((await response.text()).includes("secret-provider-key"), false);
});
