import assert from "node:assert/strict";
import { test } from "node:test";

import { mockTrustpilotReviews, scrapeTrustpilotReviews } from "../src/lib/scrapers/trustpilot";
import { createSourceSchema } from "../src/lib/sources/create-schema";
import { normalizeReviewSourceUrl } from "../src/lib/sources/normalize-url";
import { storedSourcePlatform } from "../src/lib/sources/review-source-url";

const canonicalUrl = "https://fr.trustpilot.com/review/decathlon.fr";
const cutoff = "2026-12-10T12:00:00Z";
const newer = "2026-12-10T13:00:01+01:00";

function review(id: string, publishedDate = newer) {
  return { id, rating: "5", dates: { publishedDate } };
}

function responseWithReviews(reviews: unknown[]) {
  const json = JSON.stringify({ props: { pageProps: { reviews } } });
  return new Response(`<script type="application/json" id='__NEXT_DATA__'>${json}</script>`);
}

test("les URL Trustpilot conservent leur locale et perdent les paramètres", async () => {
  const rawUrl = canonicalUrl + "/?sort=recency&page=2&utm_source=test#avis";
  const source = await normalizeReviewSourceUrl(rawUrl);
  assert.equal(source.platform, "trustpilot");
  assert.equal(source.url, canonicalUrl);
  assert.equal(storedSourcePlatform(source.platform), "trustpilot");
  assert.equal(createSourceSchema.safeParse({
    project_id: "00000000-0000-4000-8000-000000000001",
    platform: source.platform,
    target_url: rawUrl,
  }).success, true);
  assert.equal((await normalizeReviewSourceUrl("https://www.trustpilot.com/review/example.com")).platform, "trustpilot");

  for (const invalid of [
    "https://trustpilot.com.example.com/review/decathlon.fr",
    "https://fr.trustpilot.com/review/decathlon.fr/other",
    "https://fr.trustpilot.com/review/example.com%2Fother",
    "https://test@fr.trustpilot.com/review/decathlon.fr",
  ]) await assert.rejects(normalizeReviewSourceUrl(invalid));
});

test("le premier import s’arrête à 60 avis et conserve la réponse du propriétaire", async (t) => {
  const urls: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: URL, init?: RequestInit) => {
    urls.push(url.href);
    assert.equal(init?.cache, "no-store");
    assert.equal(init?.redirect, "error");
    assert.equal(new Headers(init?.headers).get("Accept-Language"), "fr-FR,fr;q=0.9,en;q=0.8");
    return responseWithReviews(Array.from({ length: 20 }, (_, i) => ({
      ...review(`${urls.length}-${i}`),
      consumer: { displayName: "Camille" },
      title: "Très bien",
      text: "Livraison rapide",
      reply: { message: "Merci !" },
      language: "en",
    })));
  });

  const reviews = await scrapeTrustpilotReviews(canonicalUrl, null);
  assert.deepEqual(urls, [1, 2, 3].map((page) => `${canonicalUrl}?sort=recency&page=${page}`));
  assert.equal(reviews.length, 60);
  assert.deepEqual(reviews[0], {
    externalId: "1-0",
    platform: "trustpilot",
    authorName: "Camille",
    rating: 5,
    title: "Très bien",
    content: "Livraison rapide",
    publishedAt: "2026-12-10T12:00:01.000Z",
    ownerReply: "Merci !",
    language: "en",
  });
});

test("la resynchronisation s’arrête sur la première page si elle contient un avis à la date de coupure", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => responseWithReviews([
    ...Array.from({ length: 18 }, (_, i) => review(String(i))),
    review("equal", cutoff),
    review("older", "2026-12-09T12:00:00Z"),
  ]));
  const reviews = await scrapeTrustpilotReviews(canonicalUrl, cutoff);
  assert.equal(fetch.mock.callCount(), 1);
  assert.equal(reviews.length, 18);
  assert.deepEqual(reviews[0], {
    externalId: "0",
    platform: "trustpilot",
    authorName: "Client Trustpilot",
    rating: 5,
    title: null,
    content: "",
    publishedAt: "2026-12-10T12:00:01.000Z",
    ownerReply: null,
    language: "fr",
  });
});

test("une première page entièrement récente déclenche une seule page supplémentaire et les doublons sont retirés", async (t) => {
  const pages: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: URL) => {
    pages.push(url.searchParams.get("page") ?? "");
    return responseWithReviews(pages.length === 1
      ? Array.from({ length: 20 }, (_, i) => review(String(i)))
      : [review("19"), review("20"), review("equal", cutoff)]);
  });
  const reviews = await scrapeTrustpilotReviews(canonicalUrl, cutoff);
  assert.deepEqual(pages, ["1", "2"]);
  assert.equal(reviews.length, 21);
  assert.equal(reviews.at(-1)?.externalId, "20");
});

test("un import court ou vide s’arrête à la première page", async (t) => {
  let rows: unknown[] = [review("1")];
  const fetch = t.mock.method(globalThis, "fetch", async () => responseWithReviews(rows));
  assert.equal((await scrapeTrustpilotReviews(canonicalUrl, null)).length, 1);
  assert.equal(fetch.mock.callCount(), 1);
  rows = [];
  assert.deepEqual(await scrapeTrustpilotReviews(canonicalUrl, null), []);
  assert.equal(fetch.mock.callCount(), 2);
});

test("la limite demandée borne les avis retournés et le nombre de pages Trustpilot", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async (url: URL) => {
    const page = url.searchParams.get("page");
    return responseWithReviews(Array.from({ length: 20 }, (_, index) => review(`${page}-${index}`)));
  });

  for (const [limit, pageCount] of [[1, 1], [21, 2], [100, 5]]) {
    fetch.mock.resetCalls();
    const reviews = await scrapeTrustpilotReviews(canonicalUrl, cutoff, undefined, limit);
    assert.equal(reviews.length, limit);
    assert.equal(fetch.mock.callCount(), pageCount);
  }
});

test("les erreurs HTTP et les pages sans données d’avis ont un message distinct", async (t) => {
  let status = 404;
  t.mock.method(globalThis, "fetch", async () => new Response("<html></html>", { status }));
  await assert.rejects(scrapeTrustpilotReviews(canonicalUrl, null), { message: "Page Trustpilot introuvable" });
  for (status of [403, 429]) {
    await assert.rejects(scrapeTrustpilotReviews(canonicalUrl, null), /bloque temporairement/);
  }
  status = 200;
  await assert.rejects(scrapeTrustpilotReviews(canonicalUrl, null), /données d’avis sont absentes/);
});

test("les avis fictifs ont des identifiants stables pour permettre la resynchronisation", () => {
  const first = mockTrustpilotReviews(cutoff);
  assert.equal(first.length, 2);
  assert.ok(first.every(({ platform }) => platform === "trustpilot"));
  assert.deepEqual(first.map(({ externalId }) => externalId), mockTrustpilotReviews(newer).map(({ externalId }) => externalId));
});
