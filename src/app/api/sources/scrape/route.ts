import { z } from "zod";

import { withApiSecurity } from "@/lib/api-security";
import { collectApifyReviews, isMockScraperEnabled } from "@/lib/apify/client";
import { analyzeReview, toAnalysisResultRow } from "@/lib/llm/analyze-review";
import { mockTrustpilotReviews, scrapeTrustpilotReviews, TrustpilotScrapeError } from "@/lib/scrapers/trustpilot";
import { normalizeReviewSourceUrl } from "@/lib/sources/normalize-url";
import { MAX_REVIEWS_PER_COLLECTION, MIN_REVIEWS_PER_COLLECTION } from "@/lib/sources/review-limit";
import { reviewSourceLabels, reviewSourcePlatform, storedSourcePlatform } from "@/lib/sources/review-source-url";
import { createClient } from "@/lib/supabase/server";
import type { SourceIngestionProgress, SourceIngestionResult } from "@/types/source-ingestion";

export const maxDuration = 300;

const sourceSchema = z.strictObject({
  source_id: z.string().uuid().optional(),
  connector_id: z.string().min(1).max(80),
  name: z.string().min(1).max(200),
  target_url: z.string().trim().url().max(2000),
  query: z.string().trim().min(2).max(300),
  max_reviews: z.number().int().min(MIN_REVIEWS_PER_COLLECTION).max(MAX_REVIEWS_PER_COLLECTION).optional(),
});
const requestSchema = z.strictObject({ project_id: z.string().uuid(), sources: z.array(sourceSchema).min(1).max(10) });

function failure(status: number, code: string, message: string) {
  return Response.json({ success: false, error: { code, message } }, { status });
}

async function handlePOST(request: Request) {
  const startedAt = new Date().toISOString();
  const body: unknown = await request.json().catch(() => null);
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) return failure(400, "INVALID_PAYLOAD", "Le projet ou les sources sélectionnées sont invalides.");

  const { project_id: projectId, sources } = parsed.data;
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return failure(401, "UNAUTHENTICATED", "Connectez-vous pour lancer la collecte.");
  const userId = user.id;
  const { data: project, error: projectError } = await db.from("projects").select("owner_id").eq("id", projectId).maybeSingle();
  if (projectError) {
    console.error("[source-ingestion] Lecture du projet", { projectId, error: projectError });
    return failure(503, "PROJECT_UNAVAILABLE", "Impossible de vérifier l’accès au projet.");
  }
  if (!project || (project.owner_id !== userId && (await db.rpc("is_admin")).data !== true)) {
    return failure(404, "PROJECT_ACCESS_DENIED", "Projet introuvable ou accès refusé.");
  }

  const sourceIds = sources.flatMap(({ source_id }) => source_id ? [source_id] : []);
  if (new Set(sourceIds).size !== sourceIds.length) return failure(400, "DUPLICATE_SOURCE", "Une source est sélectionnée plusieurs fois.");
  const existing = new Map<string, { platform: string; target_url: string; last_scraped_at: string | null }>();
  if (sourceIds.length) {
    const { data, error } = await db.from("sources").select("id,platform,target_url,last_scraped_at")
      .eq("project_id", projectId).in("id", sourceIds);
    if (error) {
      console.error("[source-ingestion] Lecture des sources", { projectId, error });
      return failure(503, "SOURCES_UNAVAILABLE", "Impossible de lire les sources du projet.");
    }
    for (const source of data) existing.set(source.id, source);
    if (existing.size !== sourceIds.length) return failure(404, "SOURCE_NOT_FOUND", "Source introuvable pour ce projet.");
  }

  let prepared: Awaited<ReturnType<typeof prepareSources>>;
  try {
    prepared = await prepareSources();
  } catch (error) {
    return failure(400, "INVALID_SOURCE_URL", error instanceof Error ? error.message : "Lien de source invalide.");
  }

  function prepareSources() {
    return Promise.all(sources.map(async (source) => {
      const row = source.source_id ? existing.get(source.source_id) : undefined;
      // The persisted source is authoritative during resynchronization.
      const platform = reviewSourcePlatform(row?.platform ?? source.connector_id);
      if (!platform) throw new Error("Cette plateforme ne prend plus en charge la collecte automatique.");
      const normalized = await normalizeReviewSourceUrl(row?.target_url ?? source.target_url);
      if (normalized.platform !== platform) throw new Error("Le lien ne correspond pas à la plateforme de cette source.");
      return {
        normalized,
        sourceId: source.source_id,
        lastScrapedAt: row?.last_scraped_at ?? null,
        maxReviews: source.max_reviews,
      };
    }));
  }

  const cancelled = new AbortController();
  const signal = AbortSignal.any([request.signal, cancelled.signal, AbortSignal.timeout(255000)]);
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: SourceIngestionProgress | SourceIngestionResult | { type: "error"; message: string }) => {
        if (!cancelled.signal.aborted) controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      };
      const heartbeat = setInterval(() => {
        if (!cancelled.signal.aborted) controller.enqueue(encoder.encode(": collecte en cours\n\n"));
      }, 10000);

      try {
        send({ type: "progress", phase: "scraping", completed: 0, total: prepared.length, message: "Collecte des avis en cours…" });
        const results = await Promise.allSettled(prepared.map(async ({ normalized, sourceId, lastScrapedAt, maxReviews }) => {
          const { platform, url, country } = normalized;
          const label = reviewSourceLabels[platform];
          try {
            const reviews = platform === "trustpilot"
              ? isMockScraperEnabled()
                ? mockTrustpilotReviews(startedAt).slice(0, maxReviews)
                : await scrapeTrustpilotReviews(url, lastScrapedAt, signal, maxReviews)
              : await collectApifyReviews({ platform, url, country }, lastScrapedAt, startedAt, signal, maxReviews);
            const source = sourceId ?? await createSource(normalized.platform, normalized.url);
            let imported = 0;
            if (reviews.length) {
              const rows = reviews.map((review) => {
                const content = review.content || "(Aucun commentaire)";
                return {
                  source_id: source,
                  external_id: review.externalId,
                  author: review.authorName,
                  rating: review.rating,
                  title: review.title,
                  text: content,
                  content,
                  published_at: review.publishedAt,
                  date: review.publishedAt,
                  raw_data: { platform: review.platform, ownerReply: review.ownerReply, language: review.language },
                };
              });
              const saved = await db.from("reviews")
                .upsert(rows, { onConflict: "source_id,external_id", ignoreDuplicates: true })
                .select("id");
              if (saved.error) throw saved.error;
              imported = saved.data.length;
            }
            const { error } = await db.from("sources").update({ last_scraped_at: startedAt })
              .eq("id", source).eq("project_id", projectId)
              .or(`last_scraped_at.is.null,last_scraped_at.lt.${startedAt}`);
            if (error) throw error;
            send({ type: "progress", phase: "scraping", completed: imported, total: 0, message: `${imported} avis importés depuis ${label}.` });
            return { source, imported };
          } catch (error) {
            console.error("[source-ingestion] Collecte ou enregistrement", { projectId, sourceId, platform: normalized.platform, error });
            if (error instanceof TrustpilotScrapeError) throw error;
            throw new Error(`La collecte de la source ${label} a échoué.`);
          }
        }));

        const successes = results.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
        const failure = results.find((result) => result.status === "rejected");
        if (failure) {
          send({ type: "error", message: failure.reason.message });
          return;
        }

        const imported = successes.reduce((total, result) => total + result.imported, 0);
        const analysis = isMockScraperEnabled()
          ? { analyzed: 0, analysisPending: imported > 0 }
          : await analyzePending(successes.map(({ source }) => source), imported, signal, send);
        send({ type: "complete", imported, ...analysis });
      } catch (error) {
        console.error("[source-ingestion] Synchronisation interrompue", { projectId, error });
        send({ type: "error", message: "La synchronisation a été interrompue. Réessayez." });
      } finally {
        clearInterval(heartbeat);
        if (!cancelled.signal.aborted) controller.close();
      }
    },
    cancel() {
      cancelled.abort();
    },
  });

  async function createSource(platform: Parameters<typeof storedSourcePlatform>[0], targetUrl: string) {
    const { data, error } = await db.from("sources").insert({
      project_id: projectId, user_id: userId, platform: storedSourcePlatform(platform), target_url: targetUrl,
    }).select("id").single();
    if (error) throw error;
    return data.id as string;
  }

  async function analyzePending(
    sourceIds: string[],
    imported: number,
    signal: AbortSignal,
    send: (event: SourceIngestionProgress) => void,
  ) {
    let analyzed = 0;
    try {
      const { data, error } = await db.from("reviews")
        .select("id,rating,text,content,analysis_results()")
        .in("source_id", sourceIds).is("analysis_results", null)
        .order("created_at").order("id").limit(101);
      if (error) throw error;
      const batch = data.slice(0, 100);
      for (const review of batch) {
        signal.throwIfAborted();
        const text = review.text?.trim() || review.content?.trim() || "(Aucun commentaire)";
        const analysis = await analyzeReview(text, review.rating, "gemini-3.5-flash-lite", signal);
        const saved = await db.from("analysis_results")
          .upsert(toAnalysisResultRow(review.id, analysis), { onConflict: "review_id", ignoreDuplicates: true })
          .select("id");
        if (saved.error) throw saved.error;
        analyzed += saved.data.length;
        send({ type: "progress", phase: "analysis", completed: analyzed, total: batch.length, message: `${analyzed} avis analysés.` });
      }
      return { analyzed, analysisPending: data.length > batch.length };
    } catch (error) {
      console.error("[source-ingestion] Analyse en attente après collecte", { projectId, sourceIds, imported, error });
      return { analyzed, analysisPending: true };
    }
  }

  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform" },
  });
}

export const POST = withApiSecurity(handlePOST, { quota: "source-scrape" });
