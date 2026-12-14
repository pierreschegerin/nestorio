import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test, type TestContext } from "node:test";

import { POST as audit } from "../src/app/api/audit/[placeId]/route";
import { POST as autocomplete } from "../src/app/api/places/autocomplete/route";
import { POST as details } from "../src/app/api/places/details/route";

const origin = "https://app.example.com";
const mockKey = "synthetic-places-api-key";

function configurePlaces(t: TestContext) {
  for (const [name, value] of Object.entries({ GOOGLE_PLACES_API_KEY: mockKey, APP_URL: origin })) {
    const previous = process.env[name];
    process.env[name] = value;
    t.after(() => {
      if (previous === undefined) delete process.env[name];
      else process.env[name] = previous;
    });
  }
}

function request(operation: string, body: object, headers?: Record<string, string>) {
  return new Request(`${origin}/api/places/${operation}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

function auditPreview(placeId: string, body: object) {
  return audit(new Request(`${origin}/api/audit/${placeId}?preview=1`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }), { params: Promise.resolve({ placeId }) });
}

test("Places forwards one session with French suggestions and the Essentials Details field mask", async (t) => {
  configurePlaces(t);
  const sessionToken = randomUUID();
  const coordinates = { latitude: 45.75, longitude: 4.85 };
  const fetchMock = t.mock.method(globalThis, "fetch", async (url: string | URL, init: RequestInit) => {
    assert.equal(new Headers(init.headers).get("X-Goog-Api-Key"), mockKey);
    assert.equal(init.cache, "no-store");
    if (init.method === "POST") {
      assert.equal(String(url), "https://places.googleapis.com/v1/places:autocomplete");
      assert.deepEqual(JSON.parse(String(init.body)), {
        input: "Café Lyon", sessionToken, includedRegionCodes: ["fr"], languageCode: "fr",
      });
      return Response.json({ suggestions: Array.from({ length: 6 }, (_, index) => ({
        placePrediction: {
          placeId: `Place_${index}`,
          structuredFormat: { mainText: { text: "Café des Arts" } },
        },
      })) });
    }
    assert.equal(init.method, "GET");
    assert.equal(String(url), `https://places.googleapis.com/v1/places/Place_0?sessionToken=${sessionToken}&languageCode=fr`);
    assert.equal(new Headers(init.headers).get("X-Goog-FieldMask"), "id,formattedAddress,location");
    return Response.json({ id: "Place_0", formattedAddress: "Lyon, France", location: coordinates });
  });

  const suggestions = await autocomplete(request("autocomplete", { input: " Café Lyon ", sessionToken }));
  assert.equal(suggestions.status, 200);
  assert.equal(suggestions.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await suggestions.json(), Array.from({ length: 5 }, (_, index) => ({
    placeId: `Place_${index}`, mainText: "Café des Arts", secondaryText: "",
  })));

  const place = await details(request("details", { placeId: "Place_0", sessionToken }));
  assert.equal(place.status, 200);
  assert.deepEqual(await place.json(), {
    id: "Place_0", formattedAddress: "Lyon, France", location: coordinates,
  });
  assert.equal(fetchMock.mock.callCount(), 2);
});

test("Details accepts an omitted or blank address so the client can use the suggestion", async (t) => {
  configurePlaces(t);
  const location = { latitude: 45.75, longitude: 4.85 };
  for (const formattedAddress of [undefined, "   "]) {
    const fetchMock = t.mock.method(globalThis, "fetch", async () => Response.json({
      id: "Place_1", formattedAddress, location,
    }));
    try {
      const place = await details(request("details", { placeId: "Place_1", sessionToken: randomUUID() }));
      assert.equal(place.status, 200);
      assert.deepEqual(await place.json(), { id: "Place_1", formattedAddress: null, location });
    } finally {
      fetchMock.mock.restore();
    }
  }
});

test("Places stops invalid input before Google and returns structured upstream errors", async (t) => {
  configurePlaces(t);
  const sessionToken = randomUUID();
  const fetchMock = t.mock.method(globalThis, "fetch", async () => Response.json({ error: "provider details" }, { status: 403 }));
  assert.equal((await autocomplete(request("autocomplete", { input: "ca", sessionToken }))).status, 400);
  assert.equal((await autocomplete(request("autocomplete", { input: "Café", sessionToken: "not-a-uuid" }))).status, 400);
  assert.equal((await details(request("details", { placeId: "../other", sessionToken }))).status, 400);
  assert.equal((await details(request("details", { placeId: "Place_1", sessionToken }, { origin: "https://other.example.com" }))).status, 403);
  assert.equal(fetchMock.mock.callCount(), 0);

  const upstreamError = await details(request("details", { placeId: "Place_1", sessionToken }));
  assert.equal(upstreamError.status, 502);
  assert.deepEqual(await upstreamError.json(), {
    success: false,
    error: { code: "PLACES_UPSTREAM_ERROR", message: "Google Maps est temporairement indisponible." },
  });
});

test("the selected place supplies its primary type for the audit without changing the existing Details response", async (t) => {
  configurePlaces(t);
  const place = { id: "Place_1", formattedAddress: "Lyon, France", location: { latitude: 45.75, longitude: 4.85 } };
  t.mock.method(globalThis, "fetch", async (_url: string | URL, init: RequestInit) => {
    assert.equal(new Headers(init.headers).get("X-Goog-FieldMask"), "id,formattedAddress,location,primaryType");
    return Response.json({ ...place, primaryType: "restaurant" });
  });
  const response = await details(request("details", { placeId: place.id, sessionToken: randomUUID(), forAudit: true }));
  assert.deepEqual(await response.json(), { ...place, primaryType: "restaurant" });
});

test("the audit starts Details and Nearby Search together and excludes the audited listing", { timeout: 3000 }, async (t) => {
  configurePlaces(t);
  const location = { latitude: 0, longitude: 0 };
  const nearby = { location, primaryType: "restaurant" };
  let releaseDetails: () => void = () => {};
  const nearbyStarted = new Promise<void>((resolve) => { releaseDetails = resolve; });
  const otherPlace = (id: string, latitude: number) => ({
    id, displayName: { text: id }, rating: 4, userRatingCount: 300, location: { latitude, longitude: 0 },
  });
  const fetchMock = t.mock.method(globalThis, "fetch", async (url: string | URL, init: RequestInit) => {
    const headers = new Headers(init.headers);
    assert.equal(headers.get("X-Goog-Api-Key"), mockKey);
    if (init.method === "GET") {
      assert.equal(String(url), "https://places.googleapis.com/v1/places/Place_0?languageCode=fr");
      assert.equal(headers.get("X-Goog-FieldMask"), "id,displayName,rating,userRatingCount,reviews,websiteUri,regularOpeningHours,primaryType,location");
      await nearbyStarted;
      return Response.json({
        ...otherPlace("Place_0", 0), primaryType: nearby.primaryType, rating: 4.5, userRatingCount: 100,
        websiteUri: "https://restaurant.example.com", regularOpeningHours: { periods: [{}] },
        reviews: [{ publishTime: new Date().toISOString() }, { publishTime: "2020-01-01T10:00:00Z" }],
      });
    }

    releaseDetails();
    assert.equal(String(url), "https://places.googleapis.com/v1/places:searchNearby");
    assert.equal(headers.get("X-Goog-FieldMask"), "places.id,places.displayName,places.rating,places.userRatingCount,places.location");
    assert.deepEqual(JSON.parse(String(init.body)), {
      includedPrimaryTypes: [nearby.primaryType], maxResultCount: 4, rankPreference: "DISTANCE",
      locationRestriction: { circle: { center: location, radius: 800 } }, languageCode: "fr",
    });
    return Response.json({ places: [
      otherPlace("Far", 0.003), otherPlace("Place_0", 0), otherPlace("Near", 0.001), otherPlace("Mid", 0.002),
    ] });
  });

  const response = await auditPreview("Place_0", { nearby, address: "Lyon" });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(fetchMock.mock.callCount(), 2);
  const { data } = await response.json();
  assert.deepEqual(data.score, { total: 85, rating: 32, volume: 13, freshness: 15, completeness: 25 });
  assert.equal(data.findings.length, 3);
  assert.match(data.findings[0], /aujourd’hui|aujourd'hui/);
  assert.match(data.findings[2], /100 avis, contre 300/);
  assert.deepEqual(data.competitors.map(({ id, distanceMeters }: { id: string; distanceMeters: number }) => [id, distanceMeters]), [
    ["Near", 111], ["Mid", 222], ["Far", 334],
  ]);
});

test("an audit launched with just a Place ID still returns the score if Nearby Search fails", async (t) => {
  configurePlaces(t);
  const location = { latitude: 45.75, longitude: 4.85 };
  const fetchMock = t.mock.method(globalThis, "fetch", async (_url: string | URL, init: RequestInit) => {
    if (init.method === "GET") {
      return Response.json({ id: "Place_0", displayName: { text: "Café des Arts" }, primaryType: "cafe", location });
    }
    const body = JSON.parse(String(init.body));
    assert.deepEqual(body.includedPrimaryTypes, ["cafe"]);
    assert.deepEqual(body.locationRestriction.circle.center, location);
    return Response.json({ error: "provider details" }, { status: 503 });
  });

  const response = await auditPreview("Place_0", {});
  assert.equal(response.status, 200);
  assert.deepEqual(fetchMock.mock.calls.map(({ arguments: [, init] }) => init?.method), ["GET", "POST"]);
  const { data } = await response.json();
  assert.equal(data.competitors, null);
  assert.equal(data.score.total, 0);
  assert.equal(data.findings.length, 3);
});
