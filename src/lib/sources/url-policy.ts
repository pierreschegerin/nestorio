/** Shared validation without secrets; only canonical review pages are accepted. */
export function isSourceUrlAllowed(connector: string, value: string): boolean {
  try {
    if (value.length > 2000) return false;
    const url = new URL(value);
    if (url.protocol !== "https:" || url.port || url.username || url.password || url.hash) return false;
    const host = url.hostname;
    const path = url.pathname;
    // Reject encoded separators and traversal before passing URLs to remote actors.
    if (/%(?:2f|5c|00|0a|0d)/i.test(value) || path.includes("\\")) return false;
    if (connector === "google" || connector === "google_maps") {
      return ["google.com", "www.google.com", "maps.google.com"].includes(host)
        && /^\/maps\/(?:place|search)(?:\/|$)/.test(path)
        && [...url.searchParams.keys()].every((key) => ["query", "query_place_id", "place_id", "api", "hl"].includes(key));
    }
    if (url.search) return false;
    if (connector === "trustpilot") return ["trustpilot.com", "www.trustpilot.com", "fr.trustpilot.com", "uk.trustpilot.com"].includes(host) && /^\/review\/[a-z0-9][a-z0-9.-]+\/?$/i.test(path);
    if (connector === "pagesjaunes") return ["pagesjaunes.fr", "www.pagesjaunes.fr"].includes(host) && /^\/pros\/\d+\/?$/.test(path);
    if (connector === "avis_verifies") return ["avis-verifies.com", "www.avis-verifies.com"].includes(host) && /^\/avis-clients\/[a-z0-9][a-z0-9.-]+\/?$/i.test(path);
    if (connector === "appstore" || connector === "app_store") return host === "apps.apple.com" && /^\/[a-z]{2}\/app\/[^/]+\/id\d+\/?$/i.test(path);
    return false;
  } catch { return false; }
}
