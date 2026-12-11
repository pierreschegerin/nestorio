"use client";
import { Command } from "cmdk";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Command as CommandIcon, Search } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { CATEGORY_LABELS } from "@/lib/constants/taxonomy";
import { reviewSourcePlatform } from "@/lib/sources/review-source-url";
import { platformLabels } from "@/lib/sources/sync-client";
import { useWorkspace } from "./workspace-context";
import type { WorkspaceProject } from "@/types/workspace";

export function CommandPalette({
  projects,
  projectId,
}: {
  projects: WorkspaceProject[];
  projectId: string | null;
}) {
  const [open, setOpen] = useState(false),
    [query, setQuery] = useState("");
  const { summary, sync, busy, message } = useWorkspace();
  const router = useRouter();
  const select = (action: () => void) => {
    setOpen(false);
    setQuery("");
    action();
  };
  function go(path: string, params: Record<string, string> = {}) {
    select(() =>
      router.push(
        path +
          "?" +
          new URLSearchParams({
            ...(projectId ? { projectId } : {}),
            ...params,
          }),
      ),
    );
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
        setQuery("");
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  return (
    <>
      <button
        aria-label="Rechercher dans l’espace"
        className="command-trigger"
        onClick={() => {
          setQuery("");
          setOpen(true);
        }}
      >
        <Search size={14} />
        <span>Rechercher</span>
        <kbd>⌘ / Ctrl K</kbd>
      </button>
      {message && (
        <small role="status" className="max-w-52 text-xs text-muted-foreground">
          {message}
        </small>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="p-3">
          <DialogTitle className="sr-only">Palette de commandes</DialogTitle>
          <Command label="Commandes de l’espace" className="command">
            <div className="flex items-center gap-2 pr-7">
              <CommandIcon size={16} />
              <Command.Input
                autoFocus
                placeholder="Avis, thèmes, projets, synchronisation…"
                value={query}
                onValueChange={setQuery}
              />
            </div>
            <Command.List>
              <Command.Empty>Aucune commande correspondante.</Command.Empty>
              {projectId && (
                <Command.Group heading="Avis">
                  <Command.Item
                    value={"Rechercher un avis " + query}
                    onSelect={() =>
                      go(
                        "/dashboard/reviews",
                        query.trim() ? { search: query.trim() } : {},
                      )
                    }
                  >
                    {query.trim()
                      ? `Rechercher « ${query.trim()} » dans les avis`
                      : "Parcourir les avis"}
                  </Command.Item>
                  <Command.Item
                    onSelect={() =>
                      go("/dashboard/reviews", { status: "to_do" })
                    }
                  >
                    Avis à traiter
                  </Command.Item>
                </Command.Group>
              )}
              <Command.Group heading="Changer d’espace">
                {projects.map((p) => (
                  <Command.Item
                    key={p.id}
                    value={"Projet " + p.name + " " + p.id}
                    onSelect={() => go("/dashboard", { projectId: p.id })}
                  >
                    {p.name}
                  </Command.Item>
                ))}
              </Command.Group>
              {projectId && (
                <Command.Group heading="Sources">
                  {summary?.sources
                    .filter((s) => reviewSourcePlatform(s.platform))
                    .map((s) => (
                      <Command.Item
                        key={s.id}
                        disabled={!!busy}
                        value={
                          "Resynchroniser " + s.platform + " " + s.target_url
                        }
                        onSelect={() => select(() => void sync(s))}
                      >
                        Resynchroniser {platformLabels[s.platform]} ·{" "}
                        {s.target_url}
                      </Command.Item>
                    ))}
                  <Command.Item onSelect={() => go("/dashboard/sources")}>
                    Gérer les sources
                  </Command.Item>
                </Command.Group>
              )}
              {projectId && (
                <Command.Group heading="Filtrer par thème">
                  {Object.entries(CATEGORY_LABELS).map(([id, label]) => (
                    <Command.Item
                      key={id}
                      value={"Thème " + label}
                      onSelect={() => go("/dashboard/reviews", { theme: id })}
                    >
                      {label}
                    </Command.Item>
                  ))}
                </Command.Group>
              )}
            </Command.List>
          </Command>
        </DialogContent>
      </Dialog>
    </>
  );
}
