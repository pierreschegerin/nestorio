import "server-only";

import { detectReviewSourceUrl } from "./review-source-url";

const invalidLink = "Utilisez un lien HTTPS vers une fiche Google Maps, TripAdvisor, App Store, Google Play ou Trustpilot.";

function googleBusinessDestination(url: URL) {
  if (url.username || url.password) return url.toString();
  if (url.origin === "https://search.google.com" && url.pathname === "/local/writereview") {
    const placeId = url.searchParams.get("placeid");
    if (placeId && /^[a-z\d_-]+$/i.test(placeId)) {
      const params = new URLSearchParams({ api: "1", query: placeId, query_place_id: placeId });
      return `https://www.google.com/maps/search/?${params}`;
    }
  }
  if (url.origin === "https://www.google.com" && url.pathname === "/search") {
    const cid = url.searchParams.get("ludocid");
    if (cid && /^\d+$/.test(cid)) return `https://www.google.com/maps?cid=${cid}`;
  }
  return url.toString();
}

export async function normalizeReviewSourceUrl(rawUrl: string) {
  const detected = detectReviewSourceUrl(rawUrl);
  if (!detected) throw new Error(invalidLink);
  if (!detected.shortLink) return detected;

  let link = detected;
  const signal = AbortSignal.timeout(8000);
  try {
    // Check each destination before making a request. Only short links need a HEAD.
    for (let hop = 0; hop < 5; hop += 1) {
      const response = await fetch(link.url, { method: "HEAD", redirect: "manual", signal });
      const location = response.headers.get("location");
      if (response.status < 300 || response.status >= 400 || !location) break;

      const destination = new URL(location, link.url);
      const next = detectReviewSourceUrl(new URL(link.url).hostname === "g.page"
        ? googleBusinessDestination(destination)
        : destination.toString());
      if (next?.platform !== "google_maps") break;
      if (!next.shortLink) return next;
      link = next;
    }
  } catch {
    // A timeout and a missing or invalid redirect are both actionable as a URL error.
  }
  throw new Error("Impossible de résoudre ce lien court Google Maps. Collez le lien complet de la fiche.");
}
