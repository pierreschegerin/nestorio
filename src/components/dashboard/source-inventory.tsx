"use client";
import { Cable, RefreshCw } from "lucide-react";
import { PlatformLogo } from "@/components/platform-logo";
import { reviewPlatforms } from "@/lib/sources/review-platforms";
import { useWorkspace } from "./workspace-context";
import { platformLabels } from "@/lib/sources/sync-client";

export function SourceInventory({ projectId }: { projectId: string }) {
  const { summary, error, busy, failedSource, sync, reload } = useWorkspace();
  return (
    <>
      <section
        aria-label="Plateformes disponibles"
        className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4"
      >
        {reviewPlatforms.map(({ name, platform, enabled }) => (
          <article key={name} className="rp-panel">
            <PlatformLogo
              platform={platform}
              className={platform === "google_reviews" ? "mb-3 h-8 w-16" : platform === "pagesjaunes" ? "mb-3 h-8 w-28" : "mb-3 size-8"}
            />
            <h2>{name}</h2>
            <small className="text-muted-foreground">
              {enabled ? "Disponible" : "À venir"}
            </small>
          </article>
        ))}
      </section>
      <section className="rp-panel">
        <h2>
          <Cable size={17} />
          Sources connectées
        </h2>
        {error ? (
          <p role="alert" className="empty-note">
            {error}{" "}
            <button className="underline" onClick={reload}>
              Réessayer
            </button>
          </p>
        ) : !projectId ? (
          <p className="empty-note">
            Créez un projet pour connecter votre établissement.
          </p>
        ) : !summary ? (
          <div
            role="status"
            className="mt-4 h-10 animate-pulse rounded bg-muted"
            aria-label="Chargement des sources"
          />
        ) : !summary.sources.length ? (
          <p className="empty-note">
            Recherchez votre établissement ci-dessous pour connecter sa première
            source.
          </p>
        ) : (
          <ul className="mt-3 divide-y">
            {summary.sources.map((source) => (
              <li
                key={source.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <PlatformLogo
                  platform={source.platform === "google" ? "google_reviews" : source.platform}
                  className={source.platform === "google" ? "h-6 w-12" : source.platform === "pagesjaunes" ? "h-6 w-20" : "size-6"}
                />
                <div className="min-w-0 flex-1">
                  <strong className="text-sm">
                    {platformLabels[source.platform]}
                  </strong>
                  <span className="ml-2 inline-flex rounded-full border bg-muted px-2 py-0.5 text-[10px] font-medium">
                    {busy === source.id
                      ? "Synchronisation…"
                      : failedSource === source.id
                        ? "Échec de la collecte"
                        : source.last_scraped_at
                          ? "Synchronisée"
                          : "En attente"}
                  </span>
                  <p className="break-all text-xs text-muted-foreground">
                    {source.target_url}
                  </p>
                  <small className="text-muted-foreground">
                    {busy === source.id
                      ? "Collecte en cours"
                      : source.last_scraped_at
                        ? "Dernière collecte · " +
                          new Intl.DateTimeFormat("fr-FR", {
                            dateStyle: "medium",
                            timeStyle: "short",
                            timeZone: "Europe/Paris",
                          }).format(new Date(source.last_scraped_at))
                        : "En attente de la première collecte"}
                  </small>
                </div>
                <button
                  disabled={!!busy || source.platform === "appstore"}
                  onClick={() => void sync(source)}
                  className="filter-choice disabled:opacity-50"
                >
                  <RefreshCw
                    size={13}
                    className={busy === source.id ? "animate-spin" : ""}
                  />
                  Resynchroniser
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
