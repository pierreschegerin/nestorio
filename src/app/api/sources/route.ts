import { normalizeReviewSourceUrl } from "@/lib/sources/normalize-url";
import { reviewSourcePlatform, storedSourcePlatform } from "@/lib/sources/review-source-url";
import type { SupportedSourcePlatform } from "@/types/source-ingestion";
import { createSourceSchema } from "@/lib/sources/create-schema";
import { withApiSecurity } from "@/lib/api-security";
import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";

const INITIAL_REVIEW_LIMIT = 50;

interface ScrapingJob {
  event: "source/scrape.requested";
  source_id: string;
  project_id: string;
  platform: Exclude<SupportedSourcePlatform, "trustpilot">;
  target_url: string;
  limit: number;
  callback_url: string;
}

async function dispatchScrapingJob(job: ScrapingJob): Promise<void> {
  const webhookUrl = process.env.SCRAPING_WEBHOOK_URL;

  if (!webhookUrl) {
    console.info("Scraping worker not configured; no external job dispatched.");
    return;
  }
  if (!process.env.SCRAPING_WEBHOOK_SECRET || process.env.SCRAPING_WEBHOOK_SECRET.length < 32) {
    throw new Error("SCRAPING_WEBHOOK_SECRET doit être configuré pour sécuriser le callback de scraping.");
  }

  if (new URL(webhookUrl).protocol !== "https:") throw new Error("Le worker doit utiliser HTTPS.");
  const response = await fetch(webhookUrl, {
    redirect: "error",
    signal: AbortSignal.timeout(15000),
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.SCRAPING_WEBHOOK_SECRET}` },
    body: JSON.stringify(job),
  });

  if (!response.ok) {
    throw new Error(`Le webhook de scraping a répondu avec le statut ${response.status}.`);
  }
}

async function handlePOST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, error: { code: "INVALID_JSON", message: "Le corps doit être un JSON valide." } },
      { status: 400 },
    );
  }

  const parsed = createSourceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INVALID_PAYLOAD",
          message: "Les champs project_id, platform ou target_url sont invalides.",
          details: parsed.success ? undefined : parsed.error.flatten(),
        },
      },
      { status: 400 },
    );
  }

  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ success: false, error: { code: "UNAUTHENTICATED", message: "Connectez-vous pour ajouter une source." } }, { status: 401 });
    const { data: project, error: projectError } = await supabase.from("projects").select("id").eq("id", parsed.data.project_id).eq("owner_id", user.id).maybeSingle();
    if (projectError || !project) return NextResponse.json({ success: false, error: { code: "PROJECT_ACCESS_DENIED", message: "Projet introuvable ou accès refusé." } }, { status: 404 });
    const normalized = await normalizeReviewSourceUrl(parsed.data.target_url).catch((error: Error) => error);
    if (normalized instanceof Error || (parsed.data.platform && reviewSourcePlatform(parsed.data.platform) !== normalized.platform)) {
      const message = normalized instanceof Error ? normalized.message : "Le lien ne correspond pas à la plateforme sélectionnée.";
      return NextResponse.json({ success: false, error: { code: "INVALID_SOURCE_URL", message } }, { status: 400 });
    }
    const platform = storedSourcePlatform(normalized.platform);
    const { data: source, error: insertError } = await supabase
      .from("sources")
      .insert({ project_id: parsed.data.project_id, platform, target_url: normalized.url, user_id: user.id })
      .select("*")
      .single();

    if (insertError) {
      console.error("[source-ingestion] Création de la source", { projectId: parsed.data.project_id, error: insertError });
      return NextResponse.json(
        { success: false, error: { code: "SOURCE_INSERT_FAILED", message: "La requête n’a pas pu aboutir." } },
        { status: 500 },
      );
    }

    if (platform === "trustpilot" || !process.env.SCRAPING_WEBHOOK_URL) {
      return NextResponse.json({ success: true, source }, { status: 201 });
    }

    const appUrl = process.env.APP_URL;
    if (!appUrl || new URL(appUrl).protocol !== "https:") throw new Error("APP_URL doit être une origine HTTPS configurée côté serveur.");
    const callbackUrl = new URL("/api/webhooks/reviews", appUrl);
    const job: ScrapingJob = {
      event: "source/scrape.requested",
      source_id: source.id,
      project_id: parsed.data.project_id,
      platform,
      target_url: normalized.url,
      limit: INITIAL_REVIEW_LIMIT,
      callback_url: callbackUrl.toString(),
    };

    try {
      await dispatchScrapingJob(job);
    } catch (error) {
      console.error("[source-ingestion] Déclenchement du worker externe", { sourceId: source.id, error });
      const message = "Échec du déclenchement du scraping.";
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "SCRAPING_DISPATCH_FAILED",
            message,
            source_id: source.id,
          },
        },
        { status: 502 },
      );
    }

    return NextResponse.json({ success: true, source }, { status: 201 });
  } catch {
    const message = "Une erreur interne est survenue.";
    return NextResponse.json(
      { success: false, error: { code: "INTERNAL_ERROR", message } },
      { status: 500 },
    );
  }
}

export const POST = withApiSecurity(handlePOST, { quota: "source-create" });
