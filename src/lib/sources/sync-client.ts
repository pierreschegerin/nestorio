import type {
  SourceIngestionInput,
  SourceIngestionProgress,
  SourceIngestionResult,
} from "@/types/source-ingestion";
import { reviewSourceLabels, reviewSourcePlatform } from "@/lib/sources/review-source-url";
import type { DashboardSource, SourcePlatform } from "@/types/dashboard";
export const platformLabels = {
  google: reviewSourceLabels.google_maps,
  trustpilot: reviewSourceLabels.trustpilot,
  appstore: reviewSourceLabels.app_store,
  tripadvisor: reviewSourceLabels.tripadvisor,
  google_play: reviewSourceLabels.google_play,
  pagesjaunes: "Pages Jaunes",
  avis_verifies: "Avis Vérifiés",
} satisfies Record<SourcePlatform, string>;

export async function syncSource(
  projectId: string,
  source: DashboardSource,
  maxReviews: number,
  onProgress?: (event: SourceIngestionProgress) => void,
) {
  const platform = reviewSourcePlatform(source.platform);
  if (!platform) throw new Error("Cette plateforme ne prend plus en charge la collecte automatique.");
  return ingestSources(projectId, [
    {
      source_id: source.id,
      connector_id: platform,
      name: platformLabels[source.platform],
      target_url: source.target_url,
      query: source.target_url.slice(0, 300),
      max_reviews: maxReviews,
    },
  ], onProgress);
}

export async function ingestSources(
  projectId: string,
  sources: SourceIngestionInput[],
  onProgress?: (event: SourceIngestionProgress) => void,
): Promise<SourceIngestionResult> {
  const response = await fetch("/api/sources/scrape", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify({ project_id: projectId, sources }),
  });
  if (!response.ok || !response.body) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error?.message || "Synchronisation impossible.");
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let result: SourceIngestionResult | null = null;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += value;
      const frames = buffer.split("\n\n");
      buffer = frames.pop() ?? "";
      for (const frame of frames) {
        const line = frame.split("\n").find((s) => s.startsWith("data: "));
        if (!line) continue;
        const event = JSON.parse(line.slice(6)) as
          | SourceIngestionProgress
          | SourceIngestionResult
          | { type: "error"; message?: string };
        if (event.type === "error")
          throw new Error(event.message || "Synchronisation interrompue.");
        if (event.type === "progress") onProgress?.(event);
        if (event.type === "complete") result = event;
      }
    }
  } finally {
    reader.releaseLock();
  }
  if (!result) throw new Error("La collecte a été interrompue.");
  return result;
}
