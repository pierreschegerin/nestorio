import "server-only";

import { parseAuditPlaceId } from "@/lib/audit/paths";
import { detectReviewSourceUrl } from "@/lib/sources/review-source-url";
import type { createClient } from "@/lib/supabase/server";

export async function getProjectGoogleDestination(
  supabase: Awaited<ReturnType<typeof createClient>>,
  projectId: string,
  restaurantName: string,
) {
  const { data: audit } = await supabase.from("project_establishment_audits")
    .select("place_id").eq("project_id", projectId).maybeSingle();

  const savedPlaceId = parseAuditPlaceId(audit?.place_id);
  if (savedPlaceId) {
    const query = new URLSearchParams({ api: "1", query: restaurantName, query_place_id: savedPlaceId });
    return { placeId: savedPlaceId, mapsUrl: `https://www.google.com/maps/search/?${query}` };
  }

  const { data: rows } = await supabase.from("sources").select("target_url")
    .eq("project_id", projectId).in("platform", ["google", "google_maps"]).order("id");

  let mapsUrl: string | null = null;
  for (const { target_url } of rows ?? []) {
    if (typeof target_url !== "string") continue;
    const source = detectReviewSourceUrl(target_url);
    if (source?.platform !== "google_maps" || source.shortLink) continue;

    const url = new URL(source.url);
    const placeId = parseAuditPlaceId(url.searchParams.get("query_place_id"))
      ?? parseAuditPlaceId(url.searchParams.get("place_id"))
      ?? parseAuditPlaceId(url.pathname.match(/!1s(ChI[\w-]+)(?=[!/]|$)/u)?.[1]);
    if (placeId) return { placeId, mapsUrl: source.url };
    mapsUrl ??= source.url;
  }
  return { placeId: undefined, mapsUrl };
}
