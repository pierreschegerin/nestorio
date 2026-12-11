import type { ReviewSourcePlatform, SupportedSourcePlatform } from "@/types/source-ingestion";

const googleHosts = new Set([
  "google.com", "www.google.com", "maps.google.com",
  "google.fr", "www.google.fr", "maps.google.fr",
  "google.co.uk", "www.google.co.uk", "maps.google.co.uk",
]);
const tripadvisorHosts = new Set([
  "tripadvisor.com", "tripadvisor.fr", "tripadvisor.co.uk", "tripadvisor.ca",
  "tripadvisor.de", "tripadvisor.es", "tripadvisor.it", "tripadvisor.ch",
  "tripadvisor.be", "tripadvisor.nl", "tripadvisor.com.au",
]);

export const reviewSourceLabels = {
  google_maps: "Google Maps",
  tripadvisor: "TripAdvisor",
  app_store: "App Store",
  google_play: "Google Play",
  trustpilot: "Trustpilot",
} satisfies Record<ReviewSourcePlatform, string>;

export function storedSourcePlatform(platform: ReviewSourcePlatform): SupportedSourcePlatform {
  if (platform === "google_maps") return "google";
  if (platform === "app_store") return "appstore";
  return platform;
}

export function reviewSourcePlatform(platform: string): ReviewSourcePlatform | null {
  if (platform === "google") return "google_maps";
  if (platform === "appstore") return "app_store";
  if (Object.hasOwn(reviewSourceLabels, platform)) return platform as ReviewSourcePlatform;
  return null;
}

/** Pure URL validation and cleanup, shared by the form and the server. */
export function detectReviewSourceUrl(rawUrl: string) {
  const value = rawUrl.trim();
  if (value.length > 2000 || /[\\\u0000-\u0020]/.test(value)) return null;

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }

  const { hostname, pathname } = url;
  if (url.protocol !== "https:" || url.port || url.username || url.password
    || /%(?:2f|5c|00|0a|0d)/i.test(pathname)) return null;

  let platform: ReviewSourcePlatform;
  let shortLink = false;
  let country: string | undefined;
  const params = new URLSearchParams();

  if ((hostname === "maps.app.goo.gl" && /^\/[a-z\d]+\/?$/i.test(pathname))
    || (hostname === "g.page" && /^\/(?:r\/)?[a-z\d_-]+(?:\/review)?\/?$/i.test(pathname))) {
    platform = "google_maps";
    shortLink = true;
  } else if (googleHosts.has(hostname) && /^\/maps(?:\/|$)/.test(pathname)) {
    const cid = url.searchParams.get("cid");
    const placeId = url.searchParams.get("query_place_id") ?? url.searchParams.get("place_id");
    const query = url.searchParams.get("query");
    if (cid && /^\d+$/.test(cid)) params.set("cid", cid);
    if (placeId && /^[a-z\d_-]+$/i.test(placeId)) params.set(url.searchParams.has("query_place_id") ? "query_place_id" : "place_id", placeId);
    if (query?.trim()) params.set("query", query);
    if (url.searchParams.get("api") === "1") params.set("api", "1");
    if (!/^\/maps\/(?:place|search|reviews)\/[^/]/.test(pathname)
      && !params.has("cid") && !params.has("query_place_id") && !params.has("place_id")
      && !(pathname.replace(/\/$/, "") === "/maps/search" && params.has("query"))) return null;
    if (!/^\/maps\/(?:place|search|reviews)(?:\/|$)/.test(pathname) && !/^\/maps\/?$/.test(pathname)) return null;
    url.hostname = "www.google.com";
    platform = "google_maps";
  } else if (tripadvisorHosts.has(hostname.replace(/^www\./, "")) &&
    /^\/(?:Hotel|Restaurant|Attraction)_Review-g\d+-d\d+-[^/]+\.html$/i.test(pathname)) {
    url.pathname = pathname.replace(/(-Reviews)-or\d+(?=-)/i, "$1");
    platform = "tripadvisor";
  } else if (hostname === "apps.apple.com") {
    const match = pathname.match(/^\/(?:([a-z]{2})\/)?app\/(?:[^/]+\/)?id\d+\/?$/i);
    if (!match) return null;
    country = match[1]?.toLowerCase() ?? "fr";
    platform = "app_store";
  } else if (hostname === "play.google.com" && pathname === "/store/apps/details") {
    const id = url.searchParams.get("id");
    if (!id || !/^[a-z][a-z\d_]*(?:\.[a-z][a-z\d_]*)+$/i.test(id)) return null;
    params.set("id", id);
    platform = "google_play";
  } else if ((hostname === "trustpilot.com" || hostname.endsWith(".trustpilot.com"))
    && /^\/review\/[a-z\d](?:[a-z\d-]*[a-z\d])?(?:\.[a-z\d](?:[a-z\d-]*[a-z\d])?)+\/?$/i.test(pathname)) {
    url.pathname = pathname.replace(/\/$/, "");
    platform = "trustpilot";
  } else {
    return null;
  }

  url.search = params.toString();
  url.hash = "";
  return { platform, url: url.toString(), shortLink, country };
}
