import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

import { createHash } from "node:crypto";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { isSourceUrlAllowed } from "../src/lib/sources/url-policy";

import { analyzeReview, toAnalysisResultRow } from "../src/lib/llm/analyze-review";

interface TrustpilotReview {
  externalId: string;
  author: string | null;
  rating: number;
  title: string | null;
  content: string;
  publishedAt: string | null;
  rawData: unknown;
}

interface CliArguments {
  url: string;
  projectId: string;
  sourceId: string;
}

function parseArguments(): CliArguments {
  const [url, projectId, sourceId] = process.argv.slice(2);
  if (!url || !projectId || !sourceId) {
    throw new Error(
      "Usage: npm run import:trustpilot -- <trustpilot-url> <project_id> <source_id>",
    );
  }

  const parsedUrl = new URL(url);
  if (!isSourceUrlAllowed("trustpilot", parsedUrl.toString())) {
    throw new Error("L’URL doit pointer vers trustpilot.com.");
  }
  z.string().uuid().parse(projectId);
  z.string().uuid().parse(sourceId);

  return { url: parsedUrl.toString(), projectId, sourceId };
}

function readString(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number") return String(value);
  return null;
}

function parseDate(value: unknown): string | null {
  const raw = readString(value);
  if (!raw) return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function extractReviewObjects(value: unknown, found: TrustpilotReview[]): void {
  if (Array.isArray(value)) {
    value.forEach((entry) => extractReviewObjects(entry, found));
    return;
  }
  if (!value || typeof value !== "object") return;

  const record = value as Record<string, unknown>;
  const consumer = record.consumer as Record<string, unknown> | undefined;
  const authorObject = record.author as Record<string, unknown> | undefined;
  const dates = record.dates as Record<string, unknown> | undefined;
  const ratingValue =
    record.rating ??
    record.stars ??
    (record.reviewRating as Record<string, unknown> | undefined)?.ratingValue;
  const rating = typeof ratingValue === "number" ? ratingValue : Number(ratingValue);
  const content = readString(record.text ?? record.reviewBody ?? record.content);

  if (content && Number.isFinite(rating) && rating >= 1 && rating <= 5) {
    const author =
      readString(consumer?.displayName) ??
      readString(authorObject?.name) ??
      readString(record.authorName) ??
      readString(record.consumerName);
    const publishedAt = parseDate(
      dates?.publishedDate ?? record.publishedAt ?? record.datePublished ?? record.createdAt,
    );
    const title = readString(record.title ?? record.headline);
    const providedId = readString(record.id ?? record.reviewId);
    const externalId =
      providedId ??
      createHash("sha256").update(`${author ?? ""}|${rating}|${publishedAt ?? ""}|${content}`).digest("hex");

    found.push({
      externalId,
      author,
      rating,
      title,
      content,
      publishedAt,
      rawData: record,
    });
  }

  Object.values(record).forEach((entry) => extractReviewObjects(entry, found));
}

function parseReviewsFromHtml(html: string): TrustpilotReview[] {
  const parsedDocuments: unknown[] = [];
  const nextData = html.match(/<script[^>]*id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i);
  if (nextData?.[1]) {
    try {
      parsedDocuments.push(JSON.parse(nextData[1]) as unknown);
    } catch {
      // Continue with JSON-LD scripts if Next.js data is malformed or absent.
    }
  }

  const jsonLdPattern = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  for (const match of html.matchAll(jsonLdPattern)) {
    try {
      parsedDocuments.push(JSON.parse(match[1]) as unknown);
    } catch {
      // Ignore unrelated or malformed JSON-LD blocks.
    }
  }

  const candidates: TrustpilotReview[] = [];
  parsedDocuments.forEach((document) => extractReviewObjects(document, candidates));

  const uniqueReviews = new Map<string, TrustpilotReview>();
  for (const review of candidates) {
    uniqueReviews.set(review.externalId, review);
  }
  return [...uniqueReviews.values()];
}

function parseReviewsFromJson(payload: unknown): TrustpilotReview[] {
  const candidates: TrustpilotReview[] = [];
  extractReviewObjects(payload, candidates);
  const uniqueReviews = new Map<string, TrustpilotReview>();
  for (const review of candidates) {
    uniqueReviews.set(review.externalId, review);
  }
  return [...uniqueReviews.values()];
}

function extractBusinessUnitId(payload: unknown, domain: string): string | null {
  if (Array.isArray(payload)) {
    for (const item of payload) {
      const id = extractBusinessUnitId(item, domain);
      if (id) return id;
    }
    return null;
  }
  if (!payload || typeof payload !== "object") return null;

  const record = payload as Record<string, unknown>;
  if (typeof record.businessUnitId === "string") return record.businessUnitId;

  const name = record.name as Record<string, unknown> | string | undefined;
  const identifyingName = typeof name === "string" ? name : name?.identifying;
  const domainValue = record.domain ?? record.websiteUrl ?? identifyingName;
  const normalizedDomain = typeof domainValue === "string"
    ? domainValue.replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0]
    : "";
  if (
    typeof record.id === "string" &&
    (normalizedDomain === domain || normalizedDomain.endsWith(`.${domain}`) || domain.endsWith(`.${normalizedDomain}`))
  ) {
    return record.id;
  }

  for (const value of Object.values(record)) {
    const id = extractBusinessUnitId(value, domain);
    if (id) return id;
  }
  return null;
}

async function fetchReviewsFromPublicJson(targetUrl: string): Promise<TrustpilotReview[]> {
  const pageUrl = new URL(targetUrl);
  const businessDomain = pageUrl.pathname
    .split("/review/")[1]
    ?.split(/[/?#]/)[0];
  if (!businessDomain) {
    throw new Error("Impossible de déterminer le domaine de l’entreprise depuis l’URL Trustpilot.");
  }

  const headers = {
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    Accept: "application/json,text/plain,*/*",
    "Accept-Language": "fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7",
    Referer: targetUrl,
  };
  const localeHost = pageUrl.hostname;
  const searchUrl = new URL(`https://${localeHost}/api/categories/business-units/search`);
  searchUrl.searchParams.set("query", decodeURIComponent(businessDomain));

  const searchResponse = await fetch(searchUrl, { headers, redirect: "error", signal: AbortSignal.timeout(20000) });
  if (!searchResponse.ok) {
    throw new Error(`L’API JSON de recherche Trustpilot a répondu HTTP ${searchResponse.status}.`);
  }

  const searchPayload: unknown = await searchResponse.json();
  const businessUnitId = extractBusinessUnitId(searchPayload, decodeURIComponent(businessDomain));
  if (!businessUnitId) {
    throw new Error(`Aucune Business Unit Trustpilot trouvée pour ${businessDomain}.`);
  }

  const reviewsUrl = new URL(
    `https://${localeHost}/api/reviews/business-units/${encodeURIComponent(businessUnitId)}/reviews`,
  );
  reviewsUrl.searchParams.set("language", "fr");
  reviewsUrl.searchParams.set("perPage", "20");
  reviewsUrl.searchParams.set("page", "1");

  const reviewsResponse = await fetch(reviewsUrl, { headers, redirect: "error", signal: AbortSignal.timeout(20000) });
  if (!reviewsResponse.ok) {
    throw new Error(`L’API JSON publique des avis Trustpilot a répondu HTTP ${reviewsResponse.status}.`);
  }

  const payload: unknown = await reviewsResponse.json();
  return parseReviewsFromJson(payload).slice(0, 20);
}

async function main(): Promise<void> {
  const { url, projectId, sourceId } = parseArguments();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Définissez NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY.");
  }

  const supabase = createSupabaseClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: source, error: sourceError } = await supabase
    .from("sources")
    .select("id, project_id")
    .eq("id", sourceId)
    .eq("project_id", projectId)
    .maybeSingle();

  if (sourceError) throw new Error(`Impossible de vérifier la source : ${sourceError.message}`);
  if (!source) throw new Error("La source n’existe pas ou n’appartient pas au project_id fourni.");

  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(20000),
    headers: {
      "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
      "Accept-Language": "fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7",
    },
  });
  let reviews: TrustpilotReview[];
  if (response.status === 403) {
    console.warn("Trustpilot HTML renvoie 403 ; bascule vers ses endpoints publics JSON.");
    reviews = await fetchReviewsFromPublicJson(url);
  } else {
    if (!response.ok) throw new Error(`Trustpilot a répondu avec le statut HTTP ${response.status}.`);
    const html = await response.text();
    reviews = parseReviewsFromHtml(html);
  }
  if (reviews.length === 0) {
    throw new Error("Aucun avis structuré n’a été trouvé dans le HTML reçu de Trustpilot.");
  }

  let analyzedCount = 0;
  for (const review of reviews) {
    const { data: insertedReview, error: reviewError } = await supabase
      .from("reviews")
      .upsert(
        {
          source_id: sourceId,
          external_id: review.externalId,
          author: review.author,
          rating: review.rating,
          title: review.title,
          content: review.content,
          published_at: review.publishedAt,
          raw_data: review.rawData,
        },
        { onConflict: "source_id,external_id" },
      )
      .select("id")
      .single();

    if (reviewError || !insertedReview) {
      console.error(`Avis ignoré (${review.externalId}) : ${reviewError?.message ?? "ID manquant"}`);
      continue;
    }

    try {
      const analysis = await analyzeReview(review.content, review.rating);
      const { error: analysisError } = await supabase
        .from("analysis_results")
        .upsert(toAnalysisResultRow(insertedReview.id, analysis), { onConflict: "review_id" });

      if (analysisError) {
        console.error(`Analyse non enregistrée (${review.externalId}) : ${analysisError.message}`);
        continue;
      }
      analyzedCount += 1;
    } catch (error) {
      console.error(
        `Analyse échouée (${review.externalId}) :`,
        error instanceof Error ? error.message : error,
      );
    }
  }

  console.log(`Succès : ${analyzedCount} avis réels Trustpilot analysés et enregistrés.`);
}

main().catch((error: unknown) => {
  console.error("Échec de l’import Trustpilot :", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
