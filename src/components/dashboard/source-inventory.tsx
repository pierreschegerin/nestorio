"use client";

import {
  Check,
  CircleAlert,
  Clock3,
  LoaderCircle,
  Plug,
  Plus,
  RefreshCw,
} from "lucide-react";
import { useId, useRef, useState } from "react";

import { PlatformLogo } from "@/components/platform-logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { MAX_REVIEWS_PER_COLLECTION, MIN_REVIEWS_PER_COLLECTION } from "@/lib/sources/review-limit";
import { reviewSourcePlatform } from "@/lib/sources/review-source-url";
import { platformLabels } from "@/lib/sources/sync-client";
import { cn } from "@/lib/utils";
import type { DashboardSource } from "@/types/dashboard";
import type { PlatformLogoProps } from "@/types/platform-logo";

import { ManualSourceDialog } from "./manual-source-dialog";
import { useWorkspace } from "./workspace-context";

const platformStatus = {
  connected: { label: "Connectée", Icon: Check, color: "bg-success/10 text-success" },
  upcoming: { label: "À venir", Icon: Clock3, color: "bg-muted text-muted-foreground" },
  available: { label: "Disponible", Icon: Plus, color: "bg-primary/10 text-primary" },
  loading: { label: "Vérification…", Icon: LoaderCircle, color: "bg-muted text-muted-foreground" },
  unknown: { label: "État inconnu", Icon: CircleAlert, color: "bg-muted text-muted-foreground" },
};

const collectionDate = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Paris",
});

const catalog = [
  { platform: "google", available: true, name: platformLabels.google },
  { platform: "tripadvisor", available: true, name: platformLabels.tripadvisor },
  { platform: "appstore", available: true, name: platformLabels.appstore },
  { platform: "google_play", available: true, name: platformLabels.google_play },
  { platform: "trustpilot", available: true, name: platformLabels.trustpilot },
  { platform: "pagesjaunes", available: false, name: platformLabels.pagesjaunes },
  { platform: "avis_verifies", available: false, name: platformLabels.avis_verifies },
] as const;

function SourceLogo({ platform }: Pick<PlatformLogoProps, "platform">) {
  if (platform !== "pagesjaunes") {
    return <PlatformLogo platform={platform} className="size-7" />;
  }

  return (
    <span className="relative block size-7 overflow-hidden">
      <PlatformLogo
        platform={platform}
        className="absolute -left-2.5 top-1/2 h-9 w-36 max-w-none -translate-y-1/2"
      />
    </span>
  );
}

export function SourceInventory() {
  const { projectId, summary, error, busy, failedSource, message, progress, maxReviews, setMaxReviews, sync, addSource, reload } = useWorkspace();
  const [addedName, setAddedName] = useState("");
  const connectedTitle = useRef<HTMLHeadingElement>(null);
  const limitLabelId = useId();
  const sources = error ? undefined : summary?.sources;
  const connectedPlatforms = new Set(sources?.map((source) => source.platform));
  const pendingStatus = error ? "unknown" : "loading";

  function handleSourceAdded(source: DashboardSource) {
    addSource(source);
    reload();
    setAddedName(platformLabels[source.platform]);
    requestAnimationFrame(() => connectedTitle.current?.focus({ preventScroll: true }));
  }

  return (
    <>
      <section aria-labelledby="platforms-title" data-slot="platform-catalog" className="@container grid gap-3">
        <h2 id="platforms-title" className="text-base font-semibold tracking-tight">
          Plateformes
        </h2>
        <ul className="grid gap-px overflow-hidden rounded-2xl border border-border bg-border @md:grid-cols-2 @2xl:grid-cols-4 @5xl:grid-cols-7">
          {catalog.map(({ platform, available, name }) => {
            const connected = connectedPlatforms.has(platform);
            const status = connected
              ? "connected"
              : !available
                ? "upcoming"
                : projectId && !sources
                  ? pendingStatus
                  : "available";
            const canAdd = available && projectId && status === "available";
            const { label, Icon, color } = platformStatus[status];

            return (
              <li
                key={platform}
                data-slot="platform"
                data-status={status}
                className={cn(
                  "flex items-center gap-3 bg-card px-3 py-2 @md:flex-col @md:gap-2 @md:px-2 @md:py-4",
                  status === "upcoming" && "bg-background",
                )}
              >
                <span
                  data-slot="platform-medallion"
                  className={cn(
                    "grid size-9 shrink-0 place-items-center rounded-full bg-muted ring-1 ring-border @md:size-12",
                    connected && "bg-success/10 ring-success/25",
                    status === "upcoming" && "opacity-65 grayscale",
                  )}
                >
                  <SourceLogo platform={platform} />
                </span>
                <span className="min-w-0 flex-1 text-sm font-medium @md:flex-none @md:text-center">
                  {name}
                </span>
                {canAdd ? (
                  <ManualSourceDialog projectId={projectId} platform={platform} onAdded={handleSourceAdded} />
                ) : (
                  <Badge className={cn("h-6 rounded-full px-2", color)}>
                    <Icon aria-hidden="true" className={status === "loading" ? "motion-safe:animate-spin" : undefined} />
                    {label}
                  </Badge>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="connected-sources-title" data-slot="connected-sources" className="grid gap-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <h2 ref={connectedTitle} tabIndex={-1} id="connected-sources-title" className="text-base font-semibold tracking-tight">
              Sources connectées
            </h2>
            {sources && (
              <Badge variant="secondary" className="h-6 rounded-full tabular-nums">
                {sources.length}
              </Badge>
            )}
          </div>
          <div data-slot="collection-limit" className="grid w-full max-w-56 gap-1">
            <div className="flex items-center justify-between gap-2 text-sm">
              <span id={limitLabelId} className="font-medium">Avis max. par collecte</span>
              <span aria-hidden="true" className="tabular-nums text-muted-foreground">{maxReviews}</span>
            </div>
            <Slider
              aria-labelledby={limitLabelId}
              min={MIN_REVIEWS_PER_COLLECTION}
              max={MAX_REVIEWS_PER_COLLECTION}
              step={1}
              value={[maxReviews]}
              onValueChange={(value) => setMaxReviews(Array.isArray(value) ? value[0] : value)}
              disabled={Boolean(busy)}
            />
          </div>
        </div>

        <p role="status" className={addedName ? "text-sm text-success" : "sr-only"}>
          {addedName && `La source ${addedName} a été connectée.`}
        </p>

        {message && !busy && <p role="status" className="text-sm text-muted-foreground">{message}</p>}

        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          {error ? (
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2">
              <p role="alert" className="flex items-start gap-2 text-sm text-muted-foreground">
                <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning" />
                {error}
              </p>
              <Button type="button" variant="outline" className="h-10 rounded-full" onClick={reload}>
                Réessayer
              </Button>
            </div>
          ) : !projectId ? (
            <p className="px-4 py-4 text-sm text-muted-foreground">
              Sélectionnez ou créez un projet pour connecter votre établissement.
            </p>
          ) : !sources ? (
            <p role="status" className="flex items-center gap-2 px-4 py-4 text-sm text-muted-foreground">
              <LoaderCircle aria-hidden="true" className="size-4 motion-safe:animate-spin" />
              Chargement des sources…
            </p>
          ) : !sources.length ? (
            <p className="flex items-start gap-3 px-4 py-4 text-sm text-muted-foreground">
              <Plug aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
              Choisissez une plateforme ci-dessus pour ajouter son lien.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {sources.map((source) => {
                const { platform } = source;
                const collecting = busy === source.id;
                const failed = failedSource === source.id;
                const supportsCollection = !!reviewSourcePlatform(platform);
                const analysisPercent = progress?.phase === "analysis" && progress.total > 0
                  ? Math.min(100, Math.round(progress.completed * 100 / progress.total))
                  : undefined;
                const lastCollection = source.last_scraped_at
                  ? collectionDate.format(new Date(source.last_scraped_at))
                  : null;

                return (
                  <li
                    key={source.id}
                    className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-2 px-4 py-3 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center"
                  >
                    <span className="grid size-10 place-items-center rounded-full bg-muted">
                      <SourceLogo platform={platform} />
                    </span>
                    <div className="grid min-w-0 gap-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-sm font-semibold">{platformLabels[platform]}</span>
                        <Badge
                          variant="secondary"
                          className={cn(
                            "rounded-full",
                            failed && "bg-destructive/10 text-destructive",
                            !collecting && !failed && lastCollection && "bg-success/10 text-success",
                          )}
                        >
                          {collecting ? "Synchronisation…" : failed ? "Échec de la collecte" : lastCollection ? "Synchronisée" : "En attente"}
                        </Badge>
                      </div>
                      <p className="text-xs break-all text-muted-foreground">{source.target_url}</p>
                      <p className="text-xs text-muted-foreground">
                        {lastCollection ? `Dernière collecte le ${lastCollection}` : "En attente de la première collecte"}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={!!busy || !supportsCollection}
                      onClick={() => void sync(source)}
                      className="col-start-2 h-11 w-fit rounded-full sm:col-start-3"
                    >
                      <RefreshCw aria-hidden="true" className={collecting ? "motion-safe:animate-spin" : undefined} />
                      {!supportsCollection ? "Collecte indisponible" : lastCollection ? "Resynchroniser" : "Synchroniser"}
                    </Button>
                    {collecting && (
                      <div data-slot="source-progress" className="col-start-2 grid gap-1 sm:col-span-2">
                        <div
                          role="progressbar"
                          aria-label={`Synchronisation ${platformLabels[platform]}`}
                          aria-valuenow={analysisPercent}
                          className="h-1 overflow-hidden rounded-full bg-muted"
                        >
                          <div
                            className={cn(
                              "h-full rounded-full bg-primary motion-safe:transition-[width]",
                              analysisPercent === undefined && "w-1/3 motion-safe:animate-pulse",
                            )}
                            style={analysisPercent === undefined ? undefined : { width: `${analysisPercent}%` }}
                          />
                        </div>
                        <p role="status" className="text-xs text-muted-foreground">
                          {progress?.message ?? "Collecte des avis en cours…"}
                        </p>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
