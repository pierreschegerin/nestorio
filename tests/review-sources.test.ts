import assert from "node:assert/strict";
import { test } from "node:test";

import { collectApifyReviews } from "../src/lib/apify/client";
import { mockApifyReviews } from "../src/lib/apify/mock-reviews";
import { apifyReviewJob, normalizeApifyReviews } from "../src/lib/apify/reviews";
import { normalizeReviewSourceUrl } from "../src/lib/sources/normalize-url";
import { detectReviewSourceUrl } from "../src/lib/sources/review-source-url";

const now = "2026-12-11T12:30:45.123Z";
const google = { platform: "google_maps", url: "https://www.google.com/maps?cid=1234" } as const;
const tripadvisor = { platform: "tripadvisor", url: "https://www.tripadvisor.fr/Hotel_Review-g187801-d1469038-Reviews-Hotel.html" } as const;
const apple = { platform: "app_store", url: "https://apps.apple.com/be/app/example/id123", country: "be" } as const;
const play = { platform: "google_play", url: "https://play.google.com/store/apps/details?id=com.example.app" } as const;

test("détecte les plateformes et conserve les identifiants en supprimant le suivi", () => {
  for (const source of [google, tripadvisor, apple, play]) {
    const url = new URL(source.url);
    url.searchParams.set("utm_source", "test");
    url.searchParams.set("page", "2");
    url.hash = "reviews";
    const parsed = detectReviewSourceUrl(url.toString());
    assert.equal(parsed?.platform, source.platform);
    assert.equal(parsed?.url, source.url);
  }
  assert.equal(detectReviewSourceUrl(apple.url)?.country, "be");
  assert.equal(
    detectReviewSourceUrl(tripadvisor.url.replace("-Reviews-", "-Reviews-or10-"))?.url,
    tripadvisor.url,
  );
  for (const url of [
    "https://maps.app.goo.gl.evil.example/abc",
    "https://www.google.fr/url?q=https://example.com",
    "http://www.google.fr/maps/place/Example",
    "https://play.google.com/store/apps/details?hl=fr",
    "https://user@www.google.com/maps/place/Example",
    "https://www.tripadvisor.fr/Hotels-g123",
  ]) assert.equal(detectReviewSourceUrl(url), null);
});

test("une redirection courte est résolue sans requête vers une destination non autorisée", async (t) => {
  const calls: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, init?: RequestInit) => {
    calls.push(url);
    assert.equal(init?.method, "HEAD");
    assert.equal(init?.redirect, "manual");
    const location = url.includes("/example")
      ? "https://maps.app.goo.gl/abc123"
      : url.includes("abc123")
        ? "https://www.google.fr/maps/place/Example?utm_medium=share"
        : "https://unrelated.example/";
    return new Response(null, { status: 302, headers: { location } });
  });

  assert.equal((await normalizeReviewSourceUrl("https://g.page/example")).url, "https://www.google.com/maps/place/Example");
  await assert.rejects(normalizeReviewSourceUrl("https://maps.app.goo.gl/other"), /résoudre ce lien court/);
  assert.deepEqual(calls, ["https://g.page/example", "https://maps.app.goo.gl/abc123", "https://maps.app.goo.gl/other"]);
});

test("g.page convertit les liens Google Business en URL Maps ciblées", async (t) => {
  t.mock.method(globalThis, "fetch", async (url: string) => {
    const location = url.includes("/review")
      ? "https://search.google.com/local/writereview?placeid=ChIJExample"
      : "https://www.google.com/search?q=Example&ludocid=1234";
    return new Response(null, { status: 302, headers: { location } });
  });
  assert.equal((await normalizeReviewSourceUrl("https://g.page/r/abc/review")).url,
    "https://www.google.com/maps/search/?query_place_id=ChIJExample&query=ChIJExample&api=1");
  assert.equal((await normalizeReviewSourceUrl("https://g.page/r/abc")).url, google.url);
});

test("les inputs suivent les trois schémas Apify et le filtre est ajouté au second passage", () => {
  assert.deepEqual(apifyReviewJob(google, null, 100), {
    actor: "compass/google-maps-reviews-scraper",
    input: { startUrls: [{ url: google.url }], maxReviews: 100, reviewsSort: "newest", language: "fr", reviewsOrigin: "google", personalData: true },
  });
  const incremental = apifyReviewJob(google, now, 100).input;
  assert.ok("reviewsStartDate" in incremental);
  assert.equal(incremental.reviewsStartDate, "2026-12-11");
  assert.ok(!("reviewsStartDate" in apifyReviewJob(google, "2026-02-31T12:00:00Z", 100).input));
  assert.deepEqual(apifyReviewJob(tripadvisor, now, 40), {
    actor: "thewolves/tripadvisor-reviews-scraper",
    input: { startUrls: [tripadvisor.url], maxItems: 40, since: "2026-12-11" },
  });
  assert.deepEqual(apifyReviewJob(apple, now, 40), {
    actor: "actorlab/app-reviews-scraper",
    input: { apps: [apple.url], countries: ["be"], language: "fr", sort: "newest", maxReviewsPerApp: 40, includeAppDetails: false, sinceDate: "2026-12-11" },
  });
  const playInput = apifyReviewJob(play, null, 40).input;
  assert.ok("countries" in playInput);
  assert.deepEqual(playInput.countries, ["fr"]);
});

test("les quatre formats de sortie conservent leurs identifiants, notes et métadonnées", () => {
  for (const source of [google, tripadvisor, apple, play]) {
    const rows = mockApifyReviews(source.platform, now);
    const { reviews, invalid } = normalizeApifyReviews([...rows, ...rows], source.platform, 100);
    assert.equal(invalid, 0);
    assert.equal(reviews.length, rows.length);
    assert.equal(reviews[0].platform, source.platform);
    assert.ok(reviews[0].publishedAt.endsWith("Z"));
    assert.equal(reviews[0].authorName, "Camille");
    if (source.platform === "google_maps") assert.equal(reviews[1].content, "");
    if (source.platform === "tripadvisor") assert.equal(reviews[0].ownerReply, "Merci pour votre visite.");
    if (source.platform === "google_play") assert.equal(reviews[0].ownerReply, "Merci pour votre retour.");
  }
  assert.deepEqual(normalizeApifyReviews(mockApifyReviews("app_store", now), "google_play", 100).reviews, []);
});

test("la collecte attend que le run réussisse, accepte un dataset vide et refuse les autres états terminaux", async (t) => {
  const previousToken = process.env.APIFY_API_TOKEN;
  const previousMock = process.env.USE_MOCK_SCRAPER;
  const previousLimit = process.env.APIFY_REVIEW_LIMIT;
  process.env.APIFY_API_TOKEN = "synthetic-token";
  process.env.USE_MOCK_SCRAPER = "false";
  process.env.APIFY_REVIEW_LIMIT = "40";
  t.after(() => {
    if (previousToken === undefined) delete process.env.APIFY_API_TOKEN;
    else process.env.APIFY_API_TOKEN = previousToken;
    if (previousMock === undefined) delete process.env.USE_MOCK_SCRAPER;
    else process.env.USE_MOCK_SCRAPER = previousMock;
    if (previousLimit === undefined) delete process.env.APIFY_REVIEW_LIMIT;
    else process.env.APIFY_REVIEW_LIMIT = previousLimit;
  });
  const calls: string[] = [];
  let finalStatus = "SUCCEEDED";
  let expectedLimit = 12;
  t.mock.method(globalThis, "fetch", async (url: string, init?: RequestInit) => {
    const { pathname: path, searchParams } = new URL(url);
    calls.push(path);
    if (path.endsWith("/runs")) {
      assert.equal(init?.method, "POST");
      const input = JSON.parse(String(init?.body));
      assert.equal(input.reviewsStartDate, "2026-12-11");
      assert.equal(input.maxReviews, expectedLimit);
      assert.equal(searchParams.get("maxItems"), String(expectedLimit));
      return Response.json({ data: { id: "run", status: "RUNNING", defaultDatasetId: "dataset" } });
    }
    if (path.endsWith("/actor-runs/run")) {
      return Response.json({ data: { id: "run", status: finalStatus, defaultDatasetId: "dataset" } });
    }
    assert.equal(searchParams.get("limit"), String(expectedLimit));
    return Response.json([]);
  });
  assert.deepEqual(await collectApifyReviews(google, now, now, new AbortController().signal, 12), []);
  const [start, poll, dataset] = calls;
  assert.match(start, /compass~google-maps-reviews-scraper/);
  assert.equal(poll, "/v2/actor-runs/run");
  assert.equal(dataset, "/v2/datasets/dataset/items");

  calls.length = 0;
  finalStatus = "TIMED-OUT";
  expectedLimit = 40;
  await assert.rejects(collectApifyReviews(google, now, now, new AbortController().signal, 100), /TIMED-OUT/);
  assert.equal(calls.length, 2);
});
