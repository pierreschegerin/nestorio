"use client";

import { ThemeToggle } from "@/components/theme-toggle";
import { Brand } from "@/components/brand";
import { CommandPalette } from "./command-palette";
import { WorkspaceProvider, useWorkspace } from "./workspace-context";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  LayoutDashboard,
  MessageSquare,
  Settings,
  ChevronsUpDown,
  Menu,
  ChevronRight,
  Cable,
  LogOut,
  Shield,
  Plus,
  LoaderCircle,
} from "lucide-react";
import { parseAsString, useQueryState } from "nuqs";
import { useState, useEffect, useRef, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useTheme } from "next-themes";

import type { WorkspaceProject } from "@/types/workspace";

interface DashboardShellProps {
  children: ReactNode;
  projects: WorkspaceProject[];
  userLabel: string;
  userEmail: string;
  isAdmin: boolean;
}

const navigation = [
  {
    href: "/dashboard",
    label: "Vue générale",
    Icon: LayoutDashboard,
    exact: true,
  },
  {
    href: "/dashboard/reviews",
    label: "Tous les avis",
    Icon: MessageSquare,
    exact: false,
  },
  {
    href: "/dashboard/analytics",
    label: "Analyses",
    Icon: BarChart3,
    exact: false,
  },
  { href: "/dashboard/sources", label: "Sources", Icon: Cable, exact: false },
  {
    href: "/dashboard/settings",
    label: "Paramètres",
    Icon: Settings,
    exact: false,
  },
];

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
  const { summary } = useWorkspace();
  const [mobile, setMobile] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const [projectId, setProjectId] = useQueryState(
    "projectId",
    parseAsString.withOptions({ history: "replace", shallow: false }),
  );
  const projectOptions = projects;
  const [showNewProject, setShowNewProject] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [industry, setIndustry] = useState("");
  const [creatingProject, setCreatingProject] = useState(false);
  const [projectError, setProjectError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const selectedProject = projectOptions.find(
    (project) => project.id === projectId,
  );
  const initials =
    userLabel
      .split(/[\s@._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "U";

  useEffect(() => {
    if (
      projectId ||
      !projects[0] ||
      !["/dashboard/sources", "/dashboard/settings"].includes(pathname)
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

  async function createProject(event: React.FormEvent<HTMLFormElement>) {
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

  const sidebar = (selectorId: string) => (
    <>
      <Link
        href={projectId ? "/dashboard?projectId=" + projectId : "/dashboard"}
        className="mb-7 block px-2"
      >
        <Brand />
      </Link>
      <label
        className="mb-1 block px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
        htmlFor={selectorId}
      >
        Établissement
      </label>
      <div className="relative mb-2">
        <select
          id={selectorId}
          aria-label="Sélectionner un projet"
          value={selectedProject?.id ?? projectId ?? ""}
          onChange={(event) =>
            startTransition(() => {
              router.push(
                pathname +
                  "?" +
                  new URLSearchParams({ projectId: event.target.value }),
              );
              setMobile(false);
            })
          }
          className="h-9 w-full appearance-none rounded-md border border-border bg-card py-2 pl-2.5 pr-8 text-[13px] font-medium text-foreground outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/20"
        >
          {projectOptions.length === 0 && (
            <option value="">Aucun projet</option>
          )}
          {projectOptions.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
          {projectId && !selectedProject && (
            <option value={projectId}>Projet indisponible</option>
          )}
        </select>
        <ChevronsUpDown
          aria-hidden="true"
          className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
        />
      </div>
      <button
        type="button"
        onClick={() => {
          setProjectError(null);
          setMobile(false);
          setShowNewProject(true);
        }}
        className="mb-6 flex h-8 w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-border text-xs font-medium text-muted-foreground transition hover:border-ring hover:text-foreground"
      >
        <Plus className="size-3.5" />
        Nouveau projet
      </button>
      <nav aria-label="Navigation principale" className="space-y-0.5">
        {navigation.map(({ href, label, Icon, exact }) => {
          const active = exact
            ? pathname === href
            : pathname === href || pathname.startsWith(`${href}/`);
          const destination = projectId
            ? `${href}?projectId=${encodeURIComponent(projectId)}`
            : href;
          return (
            <Link
              key={href}
              href={destination}
              aria-current={active ? "page" : undefined}
              title={label}
              onClick={() => setMobile(false)}
              className={`flex h-9 items-center gap-2.5 rounded-md px-2.5 text-[13px] transition ${active ? "bg-[var(--brand-soft)] font-semibold text-[var(--brand)]" : "text-muted-foreground hover:bg-background hover:text-foreground"}`}
            >
              <Icon aria-hidden="true" className="size-4 shrink-0" />
              <span className="truncate">{label}</span>
            </Link>
          );
        })}
        {isAdmin && (
          <Link
            href="/admin"
            aria-current={pathname === "/admin" ? "page" : undefined}
            className={`flex h-9 items-center gap-2.5 rounded-md px-2.5 text-[13px] transition ${pathname.startsWith("/admin") ? "bg-[var(--brand-soft)] font-semibold text-[var(--brand)]" : "text-muted-foreground hover:bg-background hover:text-foreground"}`}
          >
            <Shield aria-hidden="true" className="size-4 shrink-0" />
            <span>Administration</span>
          </Link>
        )}
      </nav>
      {projectId && (
        <Link
          onClick={() => setMobile(false)}
          href={"/dashboard/reviews?projectId=" + projectId + "&status=to_do"}
          className="mt-4 flex items-center justify-between border-t px-3 pt-4 text-xs font-medium text-muted-foreground"
        >
          <span>À traiter</span>
          <b className="rounded bg-muted px-2 py-0.5">
            {summary?.pending ?? "…"}
          </b>
        </Link>
      )}
      <div className="absolute inset-x-3 bottom-4 flex items-center gap-2 border-t border-border px-2 pt-4">
        <span
          aria-label={`Profil : ${userLabel}`}
          title={userLabel}
          className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-foreground"
        >
          {initials}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-medium text-foreground">
            {userLabel}
          </span>
          <span className="block truncate text-[10px] text-muted-foreground">
            {userEmail}
          </span>
        </span>
        <button
          type="button"
          onClick={signOut}
          aria-label="Déconnexion"
          title="Déconnexion"
          className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground"
        >
          <LogOut className="size-4" />
        </button>
      </div>
    </>
  );
  const page =
    navigation.find((item) => item.href === pathname)?.label ?? "Espace";
  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-sidebar-border bg-sidebar px-3 py-5 md:block">
        {sidebar("dashboard-project-selector")}
      </aside>
      <div className="min-h-screen md:pl-60">
        <header className="workspace-header">
          <button
            onClick={() => setMobile(true)}
            className="rounded border p-2 md:hidden"
            aria-label="Ouvrir la navigation"
          >
            <Menu size={17} />
          </button>
          <nav
            aria-label="Fil d’Ariane"
            className="flex min-w-0 items-center gap-1.5 text-xs"
          >
            <Link
              className="truncate text-muted-foreground"
              href={
                projectId ? "/dashboard?projectId=" + projectId : "/dashboard"
              }
            >
              {selectedProject?.name || "Mon espace"}
            </Link>
            <ChevronRight size={13} className="shrink-0" />
            <span className="shrink-0" aria-current="page">
              {page}
            </span>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <CommandPalette projects={projectOptions} projectId={projectId} />
            <ThemeToggle />
          </div>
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
      <Sheet open={mobile} onOpenChange={setMobile}>
        <SheetContent side="left" className="bg-sidebar p-4">
          <SheetTitle className="sr-only">Navigation du projet</SheetTitle>
          {mobile && sidebar("mobile-project-selector")}
        </SheetContent>
      </Sheet>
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
