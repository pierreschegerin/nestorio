import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

import { PGlite } from "@electric-sql/pglite";

import { apifyReviewJob, normalizeApifyReviews } from "@/lib/apify/reviews";
import { analyzeAudit } from "@/lib/audit/analyze";
import { estimateAuditProgress } from "@/lib/audit/progress";
import { aggregateAuditEvolution, describeAuditPeriods } from "@/lib/audit/evolution";
import { recentUnansweredReviews } from "@/lib/audit/reviews";
import { auditSchema, savedAuditSchema } from "@/lib/audit/schema";
import type { NormalizedReview } from "@/types/source-ingestion";

function review(id: string, publishedAt: string, rating: number, ownerReply?: string): NormalizedReview {
  return { externalId: id, platform: "google_maps", authorName: "Client", content: "", publishedAt, rating, ownerReply };
}

test("audit progress follows phase milestones and reserves 100% for completion", () => {
  assert.equal(estimateAuditProgress("connecting", 0), 0);
  assert.ok(estimateAuditProgress("connecting", 1500) >= 24);
  assert.equal(estimateAuditProgress("scraping", 0), 30);
  assert.equal(estimateAuditProgress("analysis", 0), 72);
  assert.ok(estimateAuditProgress("analysis", 12_000) >= 94);
  assert.equal(estimateAuditProgress("finalizing", 0), 95);
  assert.equal(estimateAuditProgress("connecting", 300_000), 29);
  assert.equal(estimateAuditProgress("scraping", 300_000), 71);
  assert.equal(estimateAuditProgress("analysis", 300_000), 95);
  assert.equal(estimateAuditProgress("finalizing", 300_000), 96);
});

test("audit evolution counts only reviews in its six calendar months and leaves empty ratings null", () => {
  const reviews = [
    review("old", "2026-06-30T12:00:00Z", 5),
    review("first", "2026-07-01T12:00:00Z", 5),
    review("second", "2026-07-29T12:00:00Z", 4),
    review("last", "2026-12-10T12:00:00Z", 2),
    review("future", "2026-12-29T12:00:00Z", 5),
  ];
  const { granularity, evolution } = aggregateAuditEvolution(reviews, new Date("2026-12-12T12:00:00Z"));
  assert.equal(granularity, "month");
  assert.deepEqual(evolution.map(({ periodStart, rating, volume }) => [periodStart, rating, volume]), [
    ["2026-07-01", 4.5, 2], ["2026-08-01", null, 0], ["2026-09-01", null, 0],
    ["2026-10-01", null, 0], ["2026-11-01", null, 0], ["2026-12-01", 2, 1],
  ]);
});

test("weekly evolution spans the covered Mondays and compares through gaps", () => {
  const now = new Date("2026-12-31T12:00:00Z");
  const sample = [
    review("last", "2026-12-21T12:00:00Z", 2),
    review("first", "2026-12-06T12:00:00Z", 5),
    review("next-week", "2026-12-07T12:00:00Z", 4),
  ];
  const { granularity, evolution, periodByReview } = aggregateAuditEvolution(sample, now);
  assert.equal(granularity, "week");
  assert.deepEqual(evolution.map(({ periodStart, rating }) => [periodStart, rating]), [
    ["2026-11-30", 5], ["2026-12-07", 4], ["2026-12-14", null], ["2026-12-21", 2],
  ]);
  assert.equal(periodByReview.get("first"), evolution[0].periodLabel);
  assert.equal(describeAuditPeriods(evolution).at(-1)?.variation, -2);
  assert.deepEqual(aggregateAuditEvolution([], now).evolution, []);

  const onDay = (days: number) => review("threshold", new Date(Date.parse(sample[0].publishedAt) - days * 86_400_000).toISOString(), 3);
  assert.equal(aggregateAuditEvolution([sample[0], onDay(74)], now).granularity, "week");
  assert.equal(aggregateAuditEvolution([sample[0], onDay(75)], now).granularity, "month");
});

test("saved reports on the old monthly schema remain readable", () => {
  const legacy = {
    place: { id: "fixture", name: "Café", address: null, rating: 4 },
    analyzedAt: "2026-12-15T12:00:00Z",
    reviewCount: 1,
    summary: { strengths: [], irritants: [], priority: null },
    themes: ["products", "service", "waiting", "value"].map((id) => ({ id, rating: null, status: null, quotes: [] })),
    evolution: Array.from({ length: 6 }, (_, index) => ({ month: `2026-${String(index + 7).padStart(2, "0")}`, rating: 4, volume: 1 })),
    unansweredReviews: [],
  };
  assert.equal(auditSchema.safeParse(legacy).success, false);
  const converted = savedAuditSchema.parse(legacy);
  assert.equal(converted.granularity, "month");
  assert.equal(converted.evolution.at(-1)?.periodStart, "2026-12-01");
  assert.deepEqual(converted.periodInsights, []);
});

test("reply selection takes the freshest two negative, one mixed and two positive comments", () => {
  const reviews = [5, 4, 5, 2, 1, 2, 3, 3].map((rating, index) => ({
    ...review(String(index + 1), new Date(Date.UTC(2026, 11, 12 - index)).toISOString(), rating),
    content: "Commentaire du client.",
  }));
  assert.deepEqual(recentUnansweredReviews(reviews).map(({ externalId }) => externalId), ["1", "2", "4", "5", "7"]);
});

test("reply selection backfills by date and excludes empty, placeholder and answered reviews", () => {
  const reviews = [
    { ...review("blank", "2026-12-12T12:00:00Z", 5), content: " \n " },
    { ...review("placeholder", "2026-12-12T11:00:00Z", 2), content: " Note sans commentaire. " },
    { ...review("answered", "2026-12-12T10:00:00Z", 3, "Merci !"), content: "Équipe agréable." },
    ...[5, 4, 5, 1, 4, 5].map((rating, index) => ({
      ...review(String(index + 1), new Date(Date.UTC(2026, 11, 11 - index)).toISOString(), rating),
      content: "Commentaire du client.",
    })),
  ];
  assert.deepEqual(recentUnansweredReviews(reviews).map(({ externalId }) => externalId), ["1", "2", "3", "4", "5"]);
  assert.deepEqual(recentUnansweredReviews(reviews.slice(0, 4)).map(({ externalId }) => externalId), ["1"]);
});

test("Gemini uses the textual sample for theme distributions and missing drafts have a fallback", async (t) => {
  const now = new Date("2026-12-16T12:00:00Z");
  const reviews = [
    { ...review("rating-only", "2026-12-15T12:00:00Z", 1), content: " \n " },
    { ...review("with-reply", "2026-12-10T12:00:00Z", 5), content: "L’accueil était chaleureux.\nUn service rapide." },
    { ...review("no-draft", "2026-12-09T12:00:00Z", 4), content: "Un bon repas. ".repeat(200) },
    { ...review("answered", "2026-12-14T12:00:00Z", 5, "Réponse déjà publiée."), content: "Cuisine de saison. L’accueil était froid. Prix élevés pour la portion." },
  ];
  const previousKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = " synthetic-audit-key ";
  t.after(() => {
    if (previousKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousKey;
  });

  const unsupportedTheme = { positif: [], mitige: [], negatif: [], quotes: [] };
  const fetch = t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    assert.match(request.url, /gemini-3\.5-flash-lite:generateContent$/);
    assert.equal(request.headers.get("x-goog-api-key"), "synthetic-audit-key");
    const payload = await request.json();
    assert.equal(payload.generationConfig.responseMimeType, "application/json");
    const positiveMentions = payload.generationConfig.responseJsonSchema.properties.themes.properties.service.properties.positif;
    assert.equal(positiveMentions.maxItems, undefined);
    assert.deepEqual(positiveMentions.items, { type: "integer" });
    const inputs = JSON.parse(payload.contents[0].parts[0].text);
    assert.equal(inputs.granularity, "week");
    const [first, second] = inputs.periods;
    assert.equal(second.variation, -1.5);
    assert.deepEqual(inputs.reviews, [
      { review: 1, rating: 5, publishedAt: reviews[1].publishedAt, periodLabel: first.periodLabel, text: "L’accueil était chaleureux. Un service rapide." },
      { review: 2, rating: 4, publishedAt: reviews[2].publishedAt, periodLabel: first.periodLabel, text: reviews[2].content.trim().slice(0, 1200).trimEnd() },
      { review: 3, rating: 5, publishedAt: reviews[3].publishedAt, periodLabel: second.periodLabel, text: reviews[3].content },
    ]);
    assert.match(payload.systemInstruction.parts[0].text, /numéros d’avis : \[1,2\]/);

    const analysis = {
      summary: { strengths: ["Accueil chaleureux."], irritants: [], priority: null },
      themes: {
        products: { ...unsupportedTheme, positif: [2, 3] },
        waiting: unsupportedTheme,
        service: { ...unsupportedTheme, positif: [1, 1, 2], negatif: [3], quotes: [
          { review: 1, text: "L'accueil était chaleureux. Un service rapide.", sentiment: "positif" },
          { review: 2, text: "une citation inventée", sentiment: "positif" },
          { review: 3, text: "L’accueil était froid.", sentiment: "negatif" },
        ] },
        value: { ...unsupportedTheme, negatif: [3, 99], quotes: [
          { review: 3, text: "Prix élevés pour la portion.", sentiment: "negatif" },
        ] },
      },
      replies: [{ review: 1, text: "Merci pour vos compliments sur notre accueil." }],
      periodInsights: [
        { periodLabel: second.periodLabel, type: "negative", title: "Mauvaise semaine", explanation: "Cet avis provient d’une autre semaine.", quote: "Un service rapide." },
        { periodLabel: first.periodLabel, type: "positive", title: "Accueil chaleureux", explanation: "Un client a apprécié la qualité de l’accueil.", quote: "L'accueil était chaleureux." },
        { periodLabel: second.periodLabel, type: "negative", title: "Accueil froid", explanation: "Un avis mentionne un accueil froid.", quote: "L’accueil était froid." },
      ],
    };
    return Response.json({ candidates: [{ content: { parts: [{ text: "```json\n" + JSON.stringify(analysis) + "\n```" }] } }] });
  });

  const result = await analyzeAudit(reviews, now, new AbortController().signal);
  assert.deepEqual(result.themes, [
    { id: "products", rating: 5, status: "positif", quotes: [] },
    { id: "service", rating: 3.7, status: "mitige", quotes: ["L’accueil était chaleureux.\nUn service rapide.", "L’accueil était froid."] },
    { id: "waiting", rating: null, status: null, quotes: [] },
    { id: "value", rating: 1, status: "negatif", quotes: ["Prix élevés pour la portion."] },
  ]);
  assert.equal(result.granularity, "week");
  assert.deepEqual(result.evolution.map(({ rating, volume }) => [rating, volume]), [[4.5, 2], [3, 2]]);
  assert.deepEqual(result.periodInsights.map(({ title, quote }) => [title, quote]), [
    ["Accueil chaleureux", "L’accueil était chaleureux."], ["Accueil froid", "L’accueil était froid."],
  ]);
  assert.deepEqual(result.unansweredReviews.map(({ id }) => id), ["with-reply", "no-draft"]);
  assert.equal(result.unansweredReviews[0].suggestedReply, "Merci pour vos compliments sur notre accueil.");
  assert.match(result.unansweredReviews[1].suggestedReply, /revoir/);
  assert.equal(fetch.mock.callCount(), 1);

  const ratingOnly = await analyzeAudit([reviews[0]], now, new AbortController().signal);
  assert.equal(ratingOnly.evolution.at(-1)?.volume, 1);
  assert.equal(ratingOnly.unansweredReviews.length, 0);
  assert.deepEqual(ratingOnly.summary.strengths, []);
  assert.equal(fetch.mock.callCount(), 1);
});

test("a Google audit scopes the Apify job and discards results for other listings", () => {
  const placeId = "ChIJreV9aqYWdkgROM_boL6YbwA";
  const { input } = apifyReviewJob({ platform: "google_maps", placeId, url: "https://www.google.com/maps" }, null, 100);
  assert.ok("placeIds" in input);
  assert.deepEqual(input.placeIds, [placeId]);
  assert.equal(input.maxReviews, 100);
  assert.equal(input.reviewsSort, "newest");
  const row = { reviewId: "review", stars: 4, publishedAtDate: "2026-12-01T12:00:00Z" };
  const { reviews, invalid } = normalizeApifyReviews([
    { ...row, placeId: "wrongPlace" },
    { ...row, reviewId: "unscoped" },
    { placeId, reviews: [row] },
  ], "google_maps", 100, placeId);
  assert.deepEqual(reviews.map(({ externalId }) => externalId), ["review"]);
  assert.equal(invalid, 2);
});

test("audit cache reserves generation once, respects its seven-day TTL and keeps the quota service-only", async () => {
  const db = new PGlite();
  try {
    await db.exec("create role anon; create role authenticated; create role service_role bypassrls;");
    const migration = new URL("../supabase/migrations/20261211231211_establishment_audits.sql", import.meta.url);
    await db.exec(await readFile(migration, "utf8"));

    const token = "00000000-0000-4000-8000-000000000001";
    const placeId = "ChIJAuditFixture";
    const claim = async (id = placeId) => (await db.query<{ state: string }>(
      "select public.claim_establishment_audit($1, $2) as state", [id, token],
    )).rows[0].state;

    for (const role of ["anon", "authenticated"]) {
      await db.exec(`set role ${role}`);
      await assert.rejects(claim(), /permission denied/);
      await assert.rejects(db.exec("select * from public.establishment_audits"), /permission denied/);
      await db.exec("reset role");
    }

    await db.exec("set role service_role");
    assert.deepEqual(await Promise.all([claim(), claim()]), ["claimed", "waiting"]);
    await db.query(
      "update public.establishment_audits set payload = '{}', generated_at = now(), lease_token = null, lease_expires_at = null where place_id = $1", [placeId],
    );
    assert.equal(await claim(), "ready");
    assert.equal((await db.query<{ runs: number }>("select runs from public.audit_generation_quota")).rows[0].runs, 1);
    await db.exec("update public.establishment_audits set generated_at = now() - interval '7 days';");
    assert.equal(await claim(), "claimed");
    await db.exec("update public.audit_generation_quota set runs = 30;");
    assert.equal(await claim("AnotherPlace"), "rate_limited");
    assert.equal((await db.query("select place_id from public.establishment_audits")).rows.length, 1);
  } finally {
    await db.close();
  }
});
