"use client";

import { Popover } from "@base-ui/react/popover";
import { ThemeToggle } from "@/components/theme-toggle";
import { WorkspaceProvider } from "./workspace-context";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Building2,
  ChevronDown,
  MessageSquare,
  QrCode,
  LogOut,
  Shield,
  Plus,
  LoaderCircle,
} from "lucide-react";
import { parseAsString, useQueryState } from "nuqs";
import { useState, useEffect, useRef, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { useTheme } from "next-themes";

import type { DashboardShellProps } from "@/types/workspace";

const navigation = [
  { href: "/dashboard", label: "Avis", Icon: MessageSquare },
  { href: "/dashboard/collect", label: "Collecter", Icon: QrCode },
  { href: "/dashboard/settings", label: "Alertes", Icon: Bell },
] as const;

export function DashboardShell(props: DashboardShellProps) {
  const [projectId] = useQueryState("projectId");
  const project = props.projects.find((item) => item.id === projectId);
  return (
    <WorkspaceProvider
      key={projectId ?? "empty"}
      projectId={project?.id ?? null}
      compact={project?.compact ?? false}
    >
      <WorkspaceShell {...props} />
    </WorkspaceProvider>
  );
}
function WorkspaceShell({
  children,
  projects,
  userLabel,
  userEmail,
  isAdmin,
}: DashboardShellProps) {
  const { setTheme } = useTheme();
  const setWorkspaceTheme = useRef(setTheme);
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const [projectId, setProjectId] = useQueryState(
    "projectId",
    parseAsString.withOptions({ history: "replace", shallow: false }),
  );
  const [showNewProject, setShowNewProject] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [industry, setIndustry] = useState("");
  const [creatingProject, setCreatingProject] = useState(false);
  const [projectError, setProjectError] = useState<string | null>(null);
  const selectedProject = projects.find((project) => project.id === projectId);

  useEffect(() => {
    if (
      projectId ||
      !projects[0] ||
      !["/dashboard/sources", "/dashboard/settings/advanced"].includes(pathname)
    )
      return;
    const url = new URL(window.location.href);
    url.searchParams.set("projectId", projects[0].id);
    router.replace(url.pathname + url.search);
  }, [projectId, projects, pathname, router]);

  async function signOut() {
    await createClient().auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  async function createProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProjectError(null);
    setCreatingProject(true);
    try {
      const response = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: projectName, industry }),
      });
      const body = (await response.json()) as {
        project?: { id: string; name?: string };
        error?: string | { message?: string };
      };
      const apiError =
        typeof body.error === "string" ? body.error : body.error?.message;
      if (!response.ok || !body.project)
        throw new Error(apiError ?? "Impossible de créer ce projet.");
      const created = {
        id: body.project.id,
        name: body.project.name || projectName,
      };
      setShowNewProject(false);
      setProjectName("");
      setIndustry("");
      await setProjectId(created.id);
      router.refresh();
    } catch (reason) {
      setProjectError(
        reason instanceof Error
          ? reason.message
          : "Impossible de créer ce projet.",
      );
    } finally {
      setCreatingProject(false);
    }
  }

  useEffect(() => {
    if (!selectedProject) return;
    setWorkspaceTheme.current(selectedProject.theme);
    document.documentElement.dataset.accent = selectedProject.accent;
    return () => {
      delete document.documentElement.dataset.accent;
    };
  }, [selectedProject]);

  return (
    <div className="min-h-dvh bg-background">
      <nav
        data-slot="dashboard-navigation"
        aria-label="Navigation principale"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card pb-[env(safe-area-inset-bottom,0px)] md:static md:mx-auto md:max-w-2xl md:border-t-0 md:border-b md:bg-background md:pb-0"
      >
        <ul className="grid grid-cols-3 gap-1 px-2 py-2 md:px-4">
          {navigation.map(({ href, label, Icon }) => {
            const current = pathname === href;
            const active = current || (href === "/dashboard"
              ? pathname === "/dashboard/reviews"
              : pathname.startsWith(`${href}/`));
            return (
              <li key={href}>
                <Link
                  href={projectId ? { pathname: href, query: { projectId } } : href}
                  aria-current={current ? "page" : active ? "location" : undefined}
                  className={`flex min-h-13 flex-col items-center justify-center gap-1 rounded-xl px-2 py-1 text-sm font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 md:min-h-11 md:flex-row md:gap-2 ${active
                    ? "bg-sidebar-primary text-sidebar-primary-foreground ring-1 ring-brand/20 ring-inset focus-visible:outline-sidebar-primary-foreground"
                    : "text-foreground hover:bg-muted focus-visible:outline-ring"
                  }`}
                >
                  <Icon aria-hidden="true" className="size-5 shrink-0" />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="mx-auto max-w-2xl">
        <header className="px-4 pt-3">
          <Popover.Root open={workspaceOpen} onOpenChange={setWorkspaceOpen}>
            <Popover.Trigger
              className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-lg px-2 text-sm font-semibold text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
            >
              <Building2 aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
              <span className="truncate">{selectedProject?.name ?? "Mon espace"}</span>
              <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner align="start" sideOffset={4} className="z-40">
                <Popover.Popup
                  aria-label="Établissement et compte"
                  className="w-72 max-w-[calc(100vw-2rem)] space-y-3 rounded-xl border border-border bg-popover p-3 text-sm text-popover-foreground shadow-lg"
                >
                  <div className="space-y-1">
                    <label className="font-medium" htmlFor="dashboard-project-selector">
                      Établissement
                    </label>
                    <select
                      id="dashboard-project-selector"
                      value={projectId ?? ""}
                      onChange={(event) => {
                        setWorkspaceOpen(false);
                        router.push(pathname + "?" + new URLSearchParams({
                          projectId: event.target.value,
                        }));
                      }}
                      className="min-h-11 w-full rounded-lg border border-border bg-card px-2 focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      {!projectId && (
                        <option value="" disabled>
                          {projects.length === 0 ? "Aucun projet" : "Choisir un établissement"}
                        </option>
                      )}
                      {projects.map((project) => (
                        <option key={project.id} value={project.id}>
                          {project.name}
                        </option>
                      ))}
                      {projectId && !selectedProject && (
                        <option value={projectId} disabled>Projet indisponible</option>
                      )}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProjectError(null);
                      setWorkspaceOpen(false);
                      setShowNewProject(true);
                    }}
                    className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <Plus aria-hidden="true" className="size-4" />
                    Nouveau projet
                  </button>
                  {isAdmin && (
                    <Link
                      href="/admin"
                      className="flex min-h-11 items-center gap-2 rounded-lg px-2 font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <Shield aria-hidden="true" className="size-4" />
                      Administration
                    </Link>
                  )}
                  <div className="space-y-2 border-t border-border pt-3">
                    <div className="flex items-center gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{userLabel}</p>
                        {userEmail && userEmail !== userLabel && (
                          <p className="truncate text-xs text-muted-foreground">{userEmail}</p>
                        )}
                      </div>
                      <ThemeToggle />
                    </div>
                    <button
                      type="button"
                      onClick={signOut}
                      className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <LogOut aria-hidden="true" className="size-4" />
                      Déconnexion
                    </button>
                  </div>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </header>
        {projectId && !selectedProject ? (
          <main className="app-page">
            <section className="rp-panel">
              <h1 className="text-xl">Projet indisponible</h1>
              <p className="my-3 text-sm text-muted-foreground">
                Cet établissement ne figure pas dans vos espaces accessibles.
              </p>
              <Link href="/dashboard" className="app-action">
                Revenir à mes projets
              </Link>
            </section>
          </main>
        ) : (
          children
        )}
      </div>
      <Dialog open={showNewProject} onOpenChange={setShowNewProject}>
        <DialogContent>
          <DialogTitle>Nouveau projet</DialogTitle>
          <p className="mb-5 text-sm text-muted-foreground">
            Créez un espace pour suivre une entreprise.
          </p>
          <form onSubmit={createProject} className="space-y-4">
            <div>
              <label
                htmlFor="new-project-name"
                className="mb-1.5 block text-sm font-medium text-foreground"
              >
                Nom du projet
              </label>
              <input
                id="new-project-name"
                required
                maxLength={160}
                value={projectName}
                onChange={(event) => setProjectName(event.target.value)}
                className="h-10 w-full rounded-lg border border-border px-3 text-sm outline-none focus:border-ring focus:ring-2 focus:ring-ring/20"
                placeholder="Ex. Boutique Lyon"
              />
            </div>
            <div>
              <label
                htmlFor="new-project-industry"
                className="mb-1.5 block text-sm font-medium text-foreground"
              >
                Secteur d’activité
              </label>
              <input
                id="new-project-industry"
                maxLength={120}
                value={industry}
                onChange={(event) => setIndustry(event.target.value)}
                className="h-10 w-full rounded-lg border border-border px-3 text-sm outline-none focus:border-ring focus:ring-2 focus:ring-ring/20"
                placeholder="Ex. Commerce, restauration…"
              />
            </div>
            {projectError && (
              <p role="alert" className="text-sm text-destructive">
                {projectError}
              </p>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewProject(false)}
                className="h-9 rounded-lg px-3 text-sm text-muted-foreground hover:bg-muted"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={creatingProject}
                className="flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-60"
              >
                {creatingProject && (
                  <LoaderCircle className="size-4 animate-spin" />
                )}
                Créer le projet
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
