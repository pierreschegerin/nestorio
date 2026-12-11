import { isSourceUrlAllowed } from "@/lib/sources/url-policy";
import { withApiSecurity } from "@/lib/api-security";
import { NextResponse } from "next/server";
import { z } from "zod";

import { sourceConnectors } from "@/lib/sources/registry";
import { createClient } from "@/lib/supabase/server";
import type { DiscoveredSource } from "@/types/source-discovery";

const schema = z.strictObject({ query: z.string().trim().min(2).max(160) });
interface SerperResult { title?: string; link?: string; snippet?: string; rating?: number; ratingCount?: number }


function cleanUrl(value: string): URL {
  const url = new URL(value);
  url.search = "";
  url.hash = "";
  return url;
}

function canonicalTrustpilot(results: SerperResult[], query: string): DiscoveredSource[] {
  const match = results.find((result) => {
    if (!result.link) return false;
    try {
      const url = cleanUrl(result.link);
      return isSourceUrlAllowed("trustpilot", url.toString()) && url.pathname.includes("/review/");
    } catch { return false; }
  });
  if (!match?.link) return [];
  const url = cleanUrl(match.link);
  const canonical = new URL(url.pathname.replace(/\/$/, ""), "https://fr.trustpilot.com");
  // Prefer Trustpilot's French canonical host whenever SERP provides a .fr business domain.
  if (url.pathname.includes("/review/") && /\.fr(?:\/|$)/i.test(url.pathname)) canonical.hostname = "fr.trustpilot.com";
  return [{ platform: "trustpilot", connector_id: "trustpilot", name: match.title?.trim() || "Trustpilot", query, target_url: canonical.toString(), address: match.snippet }];
}

function googlePlaceSources(results: SerperResult[], query: string, name: string): DiscoveredSource[] {
  const direct = results.find((result) => {
    if (!result.link) return false;
    try {
      const url = cleanUrl(result.link);
      return isSourceUrlAllowed("google_maps", url.toString()) && (url.hostname === "maps.app.goo.gl" || /\/maps\/place\//i.test(url.pathname));
    } catch { return false; }
  });
  if (!direct?.link) {
    return [{ platform: "google", connector_id: "google_maps", name, query, target_url: `https://www.google.com/maps/search/${encodeURIComponent(query)}`, address: "Recherche Google Maps par nom" }];
  }
  return [{
    platform: "google", connector_id: "google_maps", name: direct.title?.trim() || name, query,
    target_url: cleanUrl(direct.link).toString(), address: direct.snippet,
    rating: typeof direct.rating === "number" ? direct.rating : undefined,
    review_count: typeof direct.ratingCount === "number" ? direct.ratingCount : undefined,
  }];
}

async function handlePOST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ success: false, error: { code: "UNAUTHENTICATED", message: "Connectez-vous pour rechercher des sources." } }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ success: false, error: { code: "INVALID_JSON", message: "Le corps doit être un JSON valide." } }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ success: false, error: { code: "INVALID_QUERY", message: "Saisissez le nom de votre établissement." } }, { status: 400 });

  const apiKey = process.env.SERPER_API_KEY;
  if (!apiKey) return NextResponse.json({ success: false, error: { code: "SERP_NOT_CONFIGURED", message: "Configurez SERPER_API_KEY pour rechercher les pages réelles des plateformes." } }, { status: 503 });

  try {
    const searches = await Promise.all(sourceConnectors.filter((connector) => connector.enabled).map(async (connector) => {
      const response = await fetch("https://google.serper.dev/search", {
        redirect: "error", signal: AbortSignal.timeout(15000), method: "POST", headers: { "X-API-KEY": apiKey, "Content-Type": "application/json" },
        body: JSON.stringify({ q: connector.serpQuery(parsed.data.query), gl: "fr", hl: "fr", location: "France", num: 8 }),
      });
      if (!response.ok) throw new Error(`La recherche SERP a répondu HTTP ${response.status}.`);
      const payload = await response.json() as { organic?: SerperResult[]; places?: SerperResult[]; localResults?: SerperResult[] };
      const results = [...(payload.organic ?? []), ...(connector.id === "google_maps" ? [...(payload.places ?? []), ...(payload.localResults ?? [])] : [])];
      if (connector.id === "trustpilot") return canonicalTrustpilot(results, parsed.data.query);
      if (connector.id === "google_maps") return googlePlaceSources(results, parsed.data.query, connector.name);
      const unique = new Map<string, DiscoveredSource>();
      for (const result of results) {
        if (!result.link || !isSourceUrlAllowed(connector.id, result.link)) continue;
        const targetUrl = cleanUrl(result.link).toString();
        const validPath = connector.id === "pagesjaunes"
          ? /\/pros\/[^/]+/i.test(new URL(targetUrl).pathname)
          : connector.id === "avis_verifies"
            ? /\/avis-clients\/[^/]+/i.test(new URL(targetUrl).pathname)
            : false;
        if (validPath && !unique.has(targetUrl)) unique.set(targetUrl, { platform: connector.id as "pagesjaunes" | "avis_verifies", connector_id: connector.id, name: result.title?.trim() || connector.name, query: parsed.data.query, target_url: targetUrl, address: result.snippet });
      }
      return [...unique.values()].slice(0, 1);
    }));
    return NextResponse.json({ success: true, sources: searches.flat(), connectors: sourceConnectors.filter(({ enabled }) => enabled).map(({ id, name, icon }) => ({ id, name, icon })) });
  } catch {
    return NextResponse.json({ success: false, error: { code: "SERP_SEARCH_FAILED", message: "La recherche des sources a échoué." } }, { status: 502 });
  }
}

export const POST = withApiSecurity(handlePOST, { quota: "source-search" });
