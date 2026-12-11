import { Overview } from "@/components/dashboard/overview";
import {
  Card,
  CardHeader,
  CardDescription,
  CardTitle,
} from "@/components/ui/card";
import { getProjectDashboardData } from "@/lib/services/dashboard";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { SourceImportToast } from "@/components/dashboard/source-import-toast";

interface DashboardPageProps {
  searchParams: Promise<{
    projectId?: string;
    start_date?: string;
    end_date?: string;
    source_id?: string;
    sentiment?: string;
    theme?: string;
    search?: string;
    sourceImport?: string;
    access?: string;
  }>;
}

function DashboardUnavailable() {
  return (
    <main className="p-6">
      <Card>
        <CardHeader>
          <CardTitle>Tableau de bord indisponible</CardTitle>
          <CardDescription>Réessayez de charger ce projet.</CardDescription>
        </CardHeader>
      </Card>
    </main>
  );
}

export default async function DashboardPage({
  searchParams,
}: DashboardPageProps) {
  const {
    projectId,
    start_date,
    end_date,
    source_id,
    sentiment,
    theme,
    search,
    access,
  } = await searchParams;

  if (!projectId) {
    const supabase = await createClient();
    const { data: projectWithSource, error: sourceProjectError } =
      await supabase
        .from("projects")
        .select("id, sources!inner(id)")
        .limit(1)
        .maybeSingle();

    if (sourceProjectError) {
      console.error("[dashboard] Échec de la recherche d’un projet avec source", {
        operation: "projects.select(sources!inner)",
        code: sourceProjectError.code,
        message: sourceProjectError.message,
      });
    } else if (projectWithSource?.id) {
      redirect(
        `/dashboard?projectId=${encodeURIComponent(projectWithSource.id)}`,
      );
    }

    const { data: firstProject, error: firstProjectError } = await supabase
      .from("projects")
      .select("id")
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (firstProjectError) {
      console.error("[dashboard] Échec de la recherche du premier projet", {
        operation: "projects.select",
        code: firstProjectError.code,
        message: firstProjectError.message,
      });
      return <DashboardUnavailable />;
    }

    if (firstProject?.id) {
      redirect(`/dashboard?projectId=${encodeURIComponent(firstProject.id)}`);
    }

    return (
      <main className="min-h-screen bg-background px-5 py-16 sm:px-8">
        <div className="mx-auto max-w-3xl">
          {access === "denied" && (
            <p
              role="alert"
              className="mb-4 rounded-xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm text-destructive"
            >
              Accès non autorisé. Cette section est réservée aux
              administrateurs.
            </p>
          )}
          <Card className="border-dashed bg-card">
            <CardHeader>
              <CardTitle>Aucun projet disponible</CardTitle>
              <CardDescription>
                Créez un projet pour commencer à suivre vos avis.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </main>
    );
  }

  const dashboard = await getProjectDashboardData(projectId, {
    start_date,
    end_date,
    source_id,
    sentiment,
    theme,
    search,
  }).catch(() => null);
  if (!dashboard) return <DashboardUnavailable />;
  return (
    <main className="app-page">
      <SourceImportToast />
      {access === "denied" && (
        <p role="alert">Cette section est réservée aux administrateurs.</p>
      )}
      <Overview
        data={dashboard}
        projectId={projectId}
        end={
          end_date && Number.isFinite(Date.parse(end_date))
            ? end_date
            : new Date().toISOString()
        }
      />
    </main>
  );
}
