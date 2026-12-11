"use client";

import { type FormEvent, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, LoaderCircle, Search } from "lucide-react";

import { SourceInventory } from "@/components/dashboard/source-inventory";
import { PlatformLogo } from "@/components/platform-logo";
import { ingestSources } from "@/lib/sources/sync-client";
import { Button } from "@/components/ui/button";
import type { DiscoveredSource } from "@/types/source-discovery";

interface SelectableSource extends DiscoveredSource {
  selected: boolean;
}
interface ConnectorMeta {
  id: string;
  name: string;
  icon: string;
}
const SUCCESS_MESSAGE_KEY = "reviewpulse:source-import-success";

export default function SourcesPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const projectId = searchParams.get("projectId") ?? "";
  const [searched, setSearched] = useState(false);
  const [query, setQuery] = useState("");
  const [sources, setSources] = useState<SelectableSource[]>([]);
  const [connectors, setConnectors] = useState<ConnectorMeta[]>([]);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [loadingImport, setLoadingImport] = useState(false);
  const [progress, setProgress] = useState("");
  const [progressPercent, setProgressPercent] = useState(5);
  const [error, setError] = useState<string | null>(null);

  async function searchSources(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearched(false);
    setError(null);
    setLoadingSearch(true);
    setSources([]);
    try {
      const response = await fetch("/api/sources/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
      });
      const body = (await response.json()) as {
        success?: boolean;
        sources?: DiscoveredSource[];
        connectors?: ConnectorMeta[];
        error?: { message?: string };
      };
      if (!response.ok)
        throw new Error(body.error?.message ?? "La recherche a échoué.");
      setSearched(true);
      setConnectors(body.connectors ?? []);
      const uniqueByConnector = new Map<string, DiscoveredSource>();
      for (const source of body.sources ?? []) {
        const key = source.connector_id ?? source.platform;
        if (!uniqueByConnector.has(key)) uniqueByConnector.set(key, source);
      }
      setSources(
        [...uniqueByConnector.values()].map((source) => ({
          ...source,
          selected: false,
        })),
      );
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "La recherche a échoué.",
      );
    } finally {
      setLoadingSearch(false);
    }
  }

  function toggleSource(index: number) {
    setSources((current) =>
      current.map((source, sourceIndex) =>
        sourceIndex === index
          ? { ...source, selected: !source.selected }
          : source,
      ),
    );
  }

  async function ingestSelected() {
    const selected = sources.filter((source) => source.selected);
    if (!selected.length || !projectId) {
      setError("Sélectionnez au moins une source et vérifiez le projet actif.");
      return;
    }
    setError(null);
    setLoadingImport(true);
    try {
      const inputs = selected.map((source) => ({
        connector_id:
          source.connector_id ??
          (source.platform === "google" ? "google_maps" : source.platform),
        name: source.name,
        target_url: source.target_url,
        query: source.query ?? query,
      }));
      const { imported, analyzed } = await ingestSources(
        projectId,
        inputs,
        (event) => {
          setProgress(event.message);
          if (event.total > 0)
            setProgressPercent(
              Math.max(
                5,
                Math.min(
                  100,
                  Math.round((event.completed / event.total) * 100),
                ),
              ),
            );
        },
      );
      setProgressPercent(100);
      window.sessionStorage.setItem(
        SUCCESS_MESSAGE_KEY,
        `Collecte terminée · ${imported} avis importés, ${analyzed} analysés.`,
      );
      router.push(
        `/dashboard?projectId=${encodeURIComponent(projectId)}&sourceImport=success`,
      );
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "L’analyse a échoué.",
      );
    } finally {
      setLoadingImport(false);
      setProgress("");
      setProgressPercent(5);
    }
  }

  const selectedCount = sources.filter((source) => source.selected).length;
  return (
    <main className="min-h-screen bg-background px-4 py-10 sm:px-8">
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            Sources
          </h1>
          <p className="text-sm text-muted-foreground">
            Suivez vos collectes et connectez les plateformes de votre
            établissement.
          </p>
        </header>

        <SourceInventory projectId={projectId} />
        <h2 className="text-lg">Connecter une source</h2>
        <form
          onSubmit={searchSources}
          className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row"
        >
          <label htmlFor="business-search" className="sr-only">
            Nom de l’entreprise
          </label>
          <div className="relative flex-1">
            <Search
              aria-hidden="true"
              className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <input
              id="business-search"
              required
              minLength={2}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Entrez le nom de votre entreprise..."
              className="h-11 w-full rounded-xl border border-border pl-10 pr-3 text-sm outline-none focus:border-ring focus:ring-4 focus:ring-ring/15"
            />
          </div>
          <Button
            type="submit"
            disabled={loadingSearch}
            className="h-11 rounded-xl px-5"
          >
            {loadingSearch ? (
              <LoaderCircle aria-hidden="true" className="animate-spin" />
            ) : (
              <Search aria-hidden="true" />
            )}{" "}
            Rechercher
          </Button>
        </form>

        {searched && !sources.length && (
          <p role="status" className="empty-note">
            Aucune page trouvée. Précisez le nom ou la ville de l’établissement.
          </p>
        )}
        {sources.length > 0 && (
          <section aria-label="Sources trouvées" className="space-y-3">
            <h2 className="text-sm font-semibold text-foreground">
              Sélectionnez les pages à connecter
            </h2>
            <div className="grid gap-3 md:grid-cols-2">
              {sources.map((source, index) => (
                <div
                  key={`${source.connector_id}-${index}`}
                  role="button"
                  tabIndex={0}
                  aria-pressed={source.selected}
                  onClick={() => toggleSource(index)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      toggleSource(index);
                    }
                  }}
                  className={`flex flex-wrap cursor-pointer items-start gap-3 rounded-xl border bg-card p-4 transition-all hover:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${source.selected ? "border-primary bg-accent/50 ring-1 ring-ring" : "border-border"}`}
                >
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-muted">
                    <PlatformLogo
                      platform={source.platform}
                      className="size-7"
                    />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-foreground">
                      {source.name}
                    </span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {connectors.find(
                        (connector) => connector.id === source.connector_id,
                      )?.name ?? source.connector_id}
                    </span>
                    <span className="mt-1 block break-all text-xs text-primary">
                      {source.target_url}
                    </span>
                    {source.address && (
                      <span className="mt-1 block line-clamp-2 text-xs text-muted-foreground">
                        {source.address}
                      </span>
                    )}
                  </span>
                  {source.selected && (
                    <CheckCircle2
                      aria-label="Source sélectionnée"
                      className="size-5 shrink-0 fill-success/15 text-success"
                    />
                  )}
                  <span className="sr-only">
                    {source.selected
                      ? "Source sélectionnée"
                      : "Sélectionner cette source"}
                  </span>
                  <label className="sr-only" htmlFor={`connector-url-${index}`}>
                    URL de la source {source.name}
                  </label>
                  <input
                    id={`connector-url-${index}`}
                    type="url"
                    value={source.target_url}
                    onChange={(event) =>
                      setSources((current) =>
                        current.map((item, itemIndex) =>
                          itemIndex === index
                            ? { ...item, target_url: event.target.value }
                            : item,
                        ),
                      )
                    }
                    onClick={(event) => event.stopPropagation()}
                    onKeyDown={(event) => event.stopPropagation()}
                    className="w-full rounded-lg border border-border px-2 py-1.5 text-xs outline-none focus:border-ring"
                  />
                </div>
              ))}
            </div>
          </section>
        )}

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        {loadingImport && (
          <div
            role="status"
            aria-live="polite"
            className="space-y-2 rounded-xl border border-primary/20 bg-card p-4 text-sm text-primary"
          >
            <div className="flex items-center gap-2">
              <LoaderCircle
                aria-hidden="true"
                className="size-4 animate-spin"
              />
              {progress || "Préparation des scrapers..."}
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-accent">
              <div
                className="h-full rounded-full bg-primary transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}
        <div className="flex justify-end">
          <Button
            type="button"
            size="lg"
            disabled={selectedCount === 0 || loadingImport}
            onClick={ingestSelected}
            className="h-12 rounded-xl px-6"
          >
            {loadingImport && (
              <LoaderCircle aria-hidden="true" className="animate-spin" />
            )}
            Lancer l’analyse des {selectedCount} sources sélectionnées
          </Button>
        </div>
      </div>
    </main>
  );
}
