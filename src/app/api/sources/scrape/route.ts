import { isSourceUrlAllowed } from "@/lib/sources/url-policy";
import { withApiSecurity } from "@/lib/api-security";
import { NextResponse } from "next/server";
import { z } from "zod";
import { existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";

import { analyzeReview, toAnalysisResultRow } from "@/lib/llm/analyze-review";
import { createClient } from "@/lib/supabase/server";
import { getSourceConnector } from "@/lib/sources/registry";
import type { SourceIngestionProgress, SourceIngestionResult } from "@/types/source-ingestion";

export const maxDuration = 300;
const APIFY_RESPONSE_PATH = join(process.cwd(), "tmp", "last_apify_response.json");

const sourceSchema = z.strictObject({ source_id: z.string().uuid().optional(), connector_id: z.string().min(1).max(80), name: z.string().min(1).max(200), target_url: z.string().url().max(2000), query: z.string().trim().min(2).max(300) });
const requestSchema = z.strictObject({ project_id: z.string().uuid(), sources: z.array(sourceSchema).min(1).max(10) });

async function handlePOST(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ success: false, error: { code: "INVALID_JSON", message: "Le corps doit être un JSON valide." } }, { status: 400 });
  }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success || parsed.data.sources.some((source) => !getSourceConnector(source.connector_id) || !isSourceUrlAllowed(source.connector_id, source.target_url))) {
    return NextResponse.json({ success: false, error: { code: "INVALID_PAYLOAD", message: "Le projet ou les sources sélectionnées sont invalides.", details: parsed.success ? undefined : parsed.error.flatten() } }, { status: 400 });
  }

  const userClient = await createClient();
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return NextResponse.json({ success: false, error: { code: "UNAUTHENTICATED", message: "Connectez-vous pour lancer l’ingestion." } }, { status: 401 });
  const { data: ownedProject, error: projectError } = await userClient.from("projects").select("id").eq("id", parsed.data.project_id).eq("owner_id", user.id).maybeSingle();
  if (projectError || !ownedProject) return NextResponse.json({ success: false, error: { code: "PROJECT_ACCESS_DENIED", message: "Projet introuvable ou accès refusé." } }, { status: 404 });

  const preparedSources: Array<{
    sourceInput: z.infer<typeof sourceSchema>;
    connector: NonNullable<ReturnType<typeof getSourceConnector>>;
    input: Record<string, unknown>;
    targetUrl: string;
    reviews: Awaited<ReturnType<typeof getScrapedReviews>>;
  }> = [];
  try {
    for (const sourceInput of parsed.data.sources) {
      const connector = getSourceConnector(sourceInput.connector_id);
      if (!connector) throw new Error(`Connecteur inconnu : ${sourceInput.connector_id}`);
      if (sourceInput.source_id) {
        const existing = await userClient.from("sources").select("platform,target_url").eq("id", sourceInput.source_id).eq("project_id", parsed.data.project_id).maybeSingle();
        if (existing.error || !existing.data || existing.data.target_url !== sourceInput.target_url || existing.data.platform !== (connector.id === "google_maps" ? "google" : connector.id)) {
          return NextResponse.json({success:false,error:{message:"Source introuvable pour ce projet."}},{status:404});
        }
      }
      const inputValue = sourceInput.target_url;
      const input = connector.buildApifyInput(inputValue);
      const actorTargetUrl = typeof (input.startUrls as Array<{ url?: unknown }> | undefined)?.[0]?.url === "string"
        ? String((input.startUrls as Array<{ url: string }>)[0].url)
        : sourceInput.target_url;
      const targetUrl = connector.id === "google_maps" ? sourceInput.target_url : actorTargetUrl;
      const reviews = (await getScrapedReviews(connector.apifyActorId, input, connector.normalizeOutput, connector.id)).slice(0, 10);
      if (!reviews.length) {
        console.error("[source-ingestion] Opération échouée; consulter les métriques du fournisseur.");
        return NextResponse.json({ success: false, error: { code: "NO_REVIEWS_FOUND", message: `Aucun avis exploitable n’a été trouvé pour ${connector.name}.` } }, { status: 502 });
      }
      preparedSources.push({ sourceInput, connector, input, targetUrl, reviews });
    }
  } catch {
    console.error("[source-ingestion] Opération échouée; consulter les métriques du fournisseur.");
    return NextResponse.json({ success: false, error: { code: "SCRAPE_FAILED", message: "La récupération des avis a échoué." } }, { status: 502 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: SourceIngestionProgress | SourceIngestionResult | { type: "error"; message: string }) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      try {
        const supabase = userClient;
        let imported = 0;
        let analyzed = 0;
        for (const prepared of preparedSources) {
          const { sourceInput, connector, targetUrl, reviews } = prepared;
          if (request.signal.aborted) throw new Error("L’import a été interrompu.");
          const { data: source, error: sourceError } = sourceInput.source_id ? {data:{id:sourceInput.source_id},error:null} : await supabase.from("sources").insert({
            project_id: parsed.data.project_id,
            user_id: user.id,
          platform: connector.id === "google_maps" ? "google" : connector.id,
            target_url: targetUrl,
          }).select("id").single();
          if (sourceError || !source) {
            console.error("[source-ingestion] Opération échouée; consulter les métriques du fournisseur.");
            throw new Error(sourceError?.message ?? "Impossible de créer la source.");
          }

          const platformName = connector.name;
          send({ type: "progress", phase: "scraping", completed: imported, total: 0, message: `Scraping ${platformName} en cours...` });
          send({ type: "progress", phase: "scraping", completed: imported + reviews.length, total: 0, message: `${reviews.length} avis récupérés depuis ${platformName}.` });

          const reviewRows = reviews.map((item) => {
            const raw = item.rawData && typeof item.rawData === "object" ? item.rawData as Record<string, unknown> : {};
            const text = item.content?.trim() || "(Aucun commentaire)";
            const externalId = item.externalId;
            const author = item.author?.trim() || (typeof raw.name === "string" && raw.name.trim()) || (typeof raw.author === "string" && raw.author.trim()) || "Client Anonyme";
            const rating = Number.isFinite(item.rating) && item.rating > 0
              ? item.rating
              : Number(raw.stars || raw.rating) || 5;
            const date = item.publishedAt || (typeof raw.publishedAtDate === "string" ? raw.publishedAtDate : typeof raw.date === "string" ? raw.date : new Date().toISOString());
            return {
              source_id: source.id,
              external_id: externalId,
              author,
              rating,
              text,
              content: text,
              published_at: date,
              date,
            };
          });
          const { data: savedReviews, error: reviewError } = await supabase
            .from("reviews")
            .upsert(reviewRows, { onConflict: "source_id,external_id", ignoreDuplicates: true })
            .select("id, author, rating, text, content, date");
          if (reviewError || !savedReviews) {
            console.error("[source-ingestion] Opération échouée; consulter les métriques du fournisseur.");
            throw new Error(reviewError?.message ?? "Tous les avis n’ont pas pu être enregistrés.");
          }

          imported += savedReviews.length;

          const pending = await supabase.from("reviews").select("id,rating,text,content,analysis_results(id)").eq("source_id",source.id).in("external_id",reviewRows.map(row=>row.external_id));
          if (pending.error) throw new Error("Impossible de lire les avis à analyser.");
          for (const savedReview of pending.data.filter(row => Array.isArray(row.analysis_results) ? !row.analysis_results.length : !row.analysis_results)) {
            if (request.signal.aborted) throw new Error("L’import a été interrompu.");
            try {
              const text = savedReview.text?.trim() || savedReview.content?.trim() || "(Aucun commentaire)";
              const analysis = await analyzeReview(text, savedReview.rating, "gemini-3.5-flash-lite");
              const { error: analysisError } = await supabase.from("analysis_results").insert(toAnalysisResultRow(savedReview.id, analysis));
              if (analysisError) throw new Error("La requête n’a pas pu aboutir.");
              analyzed += 1;
              send({ type: "progress", phase: "analysis", completed: analyzed, total: imported, message: `Analyse Gemini ${analyzed} avis terminée...` });
            } catch {
              console.error("[source-ingestion] Opération échouée; consulter les métriques du fournisseur.");
              throw new Error("L’avis est enregistré, mais son analyse a échoué. Relancez la synchronisation.");
            }
            await new Promise((resolve) => setTimeout(resolve, 1500));
          }
          const { error: updateError } = await supabase.from("sources").update({ last_scraped_at: new Date().toISOString() }).eq("id", source.id);
          if (updateError) {
            console.error("[source-ingestion] Opération échouée; consulter les métriques du fournisseur.");
            throw new Error(updateError.message);
          }

        }
        send({ type: "complete", imported, analyzed });
      } catch {
        console.error("[source-ingestion] Opération échouée; consulter les métriques du fournisseur.");
        send({ type: "error", message: "L’ingestion a échoué. Réessayez plus tard." });
      } finally { controller.close(); }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" } });
}


async function getScrapedReviews(
  actorId: string,
  input: Record<string, unknown>,
  normalizeOutput: (item: unknown) => { external_id: string; author: string; rating: number; text: string; date: string; source: string },
  connectorId: string,
) {
  let items: unknown[];
  if (process.env.NODE_ENV !== "production" && process.env.USE_MOCK_SCRAPER === "true") {
    if (existsSync(APIFY_RESPONSE_PATH)) {
      try {
        const cached = JSON.parse(readFileSync(APIFY_RESPONSE_PATH, "utf8")) as unknown;
        if (!Array.isArray(cached)) throw new Error("Le cache Apify doit contenir un tableau JSON.");
        items = cached;
        console.log(`[source-ingestion] Mode mock actif: ${items.length} avis lus depuis ${APIFY_RESPONSE_PATH}.`);
      } catch {
        throw new Error(`Impossible de lire le cache Apify ${APIFY_RESPONSE_PATH}: ${"fichier invalide"}`);
      }
    } else {
      items = [
        {
          reviewId: "mock_review_1", name: "Client Test", stars: 5,
          text: "Très bonne expérience, service rapide et équipe accueillante.", publishedAtDate: new Date().toISOString(),
        },
        {
          reviewId: "mock_review_2", name: "Client Test 2", stars: 4,
          text: "Bon accueil et produit conforme à mes attentes.", publishedAtDate: new Date().toISOString(),
        },
      ];
      console.log("[source-ingestion] Cache Apify absent; utilisation des avis de démonstration.");
    }
  } else {
    const token = process.env.APIFY_API_TOKEN;
    if (!token) throw new Error("La variable APIFY_API_TOKEN est requise pour l’ingestion automatique.");
    const encodedActorId = actorId.replace("/", "~");
    const runResponse = await fetch(`https://api.apify.com/v2/acts/${encodedActorId}/runs?waitForFinish=120&timeout=120&maxItems=30&maxTotalChargeUsd=2`, {
      redirect: "error", signal: AbortSignal.timeout(130000), method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(input),
    });
    if (!runResponse.ok) throw new Error(`Apify a refusé le scraper ${connectorId} (HTTP ${runResponse.status}).`);
    const run = await runResponse.json() as { data?: { status?: string; defaultDatasetId?: string } };
    const datasetId = run.data?.defaultDatasetId;
    if (!datasetId || run.data?.status === "FAILED" || run.data?.status === "ABORTED") throw new Error(`Le scraper Apify ${connectorId} n’a pas pu terminer.`);
    const datasetResponse = await fetch(`https://api.apify.com/v2/datasets/${encodeURIComponent(datasetId)}/items?clean=true&format=json&limit=100`, { headers: { Authorization: `Bearer ${token}` }, redirect: "error", signal: AbortSignal.timeout(20000) });
    if (!datasetResponse.ok) throw new Error(`Impossible de récupérer les avis depuis Apify (HTTP ${datasetResponse.status}).`);
    items = await datasetResponse.json() as unknown[];
  }
  const rawReviews: unknown[] = [];
  if (["google_maps", "pagesjaunes", "avis_verifies"].includes(connectorId)) {
    for (const item of items) {
      const row = item && typeof item === "object" ? item as Record<string, unknown> : {};
      if (Array.isArray(row.reviews) && row.reviews.length > 0) {
        rawReviews.push(...row.reviews);
      } else if (Array.isArray(row.latestReviews) && row.latestReviews.length > 0) {
        rawReviews.push(...row.latestReviews);
      } else {
        rawReviews.push(item);
      }
    }
  } else {
    rawReviews.push(...items);
  }
  console.log("Nombre d’avis extraits au total:", rawReviews.length);
  return rawReviews.slice(0, 10).map((item) => {
    const normalized = normalizeOutput(item);
    if (!Number.isFinite(normalized.rating) || normalized.rating < 1 || normalized.rating > 5) return null;
    const raw = item && typeof item === "object" ? item as Record<string, unknown> : {};
    const externalId = typeof normalized.external_id === "string" ? normalized.external_id.trim() : "";
    const safeExternalId = externalId || createHash("sha256").update(JSON.stringify([connectorId,normalized.author,normalized.rating,normalized.text,raw.publishedAtDate ?? raw.date ?? null])).digest("hex");
    return {
      externalId: safeExternalId,
      author: normalized.author.slice(0, 300) || null,
      rating: normalized.rating,
      title: typeof raw.title === "string" ? raw.title : null,
      content: normalized.text.slice(0, 8000),
      publishedAt: normalized.date && !Number.isNaN(Date.parse(normalized.date)) ? new Date(normalized.date).toISOString() : null,
      rawData: { ...raw, source: normalized.source },
    };
  }).filter((review): review is NonNullable<typeof review> => review !== null).slice(0, 30);
}

export const POST = withApiSecurity(handlePOST, { quota: "source-scrape" });
