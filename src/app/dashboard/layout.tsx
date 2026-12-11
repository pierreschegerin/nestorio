import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";

import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { createClient } from "@/lib/supabase/server";

import type { WorkspaceProject } from "@/types/workspace";

function projectName(project: Record<string, unknown>, index: number): string {
  for (const key of ["name", "title", "display_name", "project_name"]) {
    const value = project[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return `Projet ${index + 1}`;
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div
          role="status"
          className="m-6 h-24 animate-pulse rounded-xl bg-muted p-5 text-muted-foreground"
        >
          Chargement de l’espace…
        </div>
      }
    >
      <AuthenticatedLayout>{children}</AuthenticatedLayout>
    </Suspense>
  );
}

async function AuthenticatedLayout({ children }: { children: ReactNode }) {
  await connection();
  let projects: WorkspaceProject[] = [];
  let userLabel = "Mon compte";
  let userEmail = "";
  let isAdmin = false;

  try {
    const supabase = await createClient();
    const [{ data: projectRows }, { data: userData }] = await Promise.all([
      supabase
        .from("projects")
        .select("*")
        .order("created_at", { ascending: true }),
      supabase.auth.getUser(),
    ]);

    projects = (projectRows ?? []).flatMap((row, index) => {
      if (typeof row.id !== "string") return [];
      return [
        {
          id: row.id,
          name: projectName(row as Record<string, unknown>, index),
          theme:
            row.theme_preference === "light" || row.theme_preference === "dark"
              ? row.theme_preference
              : "light",
          accent:
            row.accent_color === "emerald" || row.accent_color === "violet"
              ? row.accent_color
              : "indigo",
          compact: row.compact_review_feed === true,
        },
      ];
    });
    userEmail = userData.user?.email ?? "";
    userLabel =
      userData.user?.user_metadata?.full_name || userEmail || userLabel;
    if (userData.user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", userData.user.id)
        .maybeSingle();
      isAdmin = profile?.role === "admin";
    }
  } catch {
    // Keep the dashboard shell available when Supabase is not configured yet.
  }

  return (
    <DashboardShell
      projects={projects}
      userLabel={userLabel}
      userEmail={userEmail}
      isAdmin={isAdmin}
    >
      {children}
    </DashboardShell>
  );
}
