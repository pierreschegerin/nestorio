import { detectReviewSourceUrl } from "@/lib/sources/review-source-url";
import { withApiSecurity } from "@/lib/api-security";
import { NextResponse } from "next/server";
import { z } from "zod";

import { sourceConnectors } from "@/lib/sources/registry";
import { createClient } from "@/lib/supabase/server";
import type { ReviewSourcePlatform } from "@/types/source-ingestion";
import type { DiscoveredSource } from "@/types/source-discovery";

const schema = z.strictObject({ query: z.string().trim().min(2).max(160) });
interface SerperResult { title?: string; link?: string; snippet?: string; rating?: number; ratingCount?: number }


function discoverSource(
  results: SerperResult[],
  connector: { id: ReviewSourcePlatform; name: string },
  query: string,
): DiscoveredSource[] {
  for (const result of results) {
    if (!result.link) continue;
    const source = detectReviewSourceUrl(result.link);
    if (source?.platform !== connector.id) continue;
    return [{
      platform: connector.id === "google_maps" ? "google" : "tripadvisor",
      connector_id: connector.id,
      name: result.title?.trim() || connector.name,
      target_url: source.url,
      query,
      address: result.snippet,
      rating: result.rating,
      review_count: result.ratingCount,
    }];
  }
  return [];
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
    const searches = await Promise.all(sourceConnectors.map(async (connector) => {
      const response = await fetch("https://google.serper.dev/search", {
        redirect: "error", signal: AbortSignal.timeout(15000), method: "POST", headers: { "X-API-KEY": apiKey, "Content-Type": "application/json" },
        body: JSON.stringify({ q: connector.serpQuery(parsed.data.query), gl: "fr", hl: "fr", location: "France", num: 8 }),
      });
      if (!response.ok) throw new Error(`La recherche SERP a répondu HTTP ${response.status}.`);
      const payload = await response.json() as { organic?: SerperResult[]; places?: SerperResult[]; localResults?: SerperResult[] };
      const results = [...(payload.organic ?? []), ...(connector.id === "google_maps" ? [...(payload.places ?? []), ...(payload.localResults ?? [])] : [])];
      return discoverSource(results, connector, parsed.data.query);
    }));
    return NextResponse.json({ success: true, sources: searches.flat(), connectors: sourceConnectors.map(({ id, name, icon }) => ({ id, name, icon })) });
  } catch {
    return NextResponse.json({ success: false, error: { code: "SERP_SEARCH_FAILED", message: "La recherche des sources a échoué." } }, { status: 502 });
  }
}

export const POST = withApiSecurity(handlePOST, { quota: "source-search" });
