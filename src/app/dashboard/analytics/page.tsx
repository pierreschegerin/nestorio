import { connection } from "next/server";
import Link from "next/link";
import { ImpactMatrix } from "@/components/dashboard/impact-matrix";
import { InsightsCharts } from "@/components/dashboard/insights-charts";
import { TrendAnalysis } from "@/components/dashboard/trend-analysis";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getProjectDashboardData } from "@/lib/services/dashboard";
import { getSavedAudit } from "@/lib/audit/saved-audit";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

interface AnalyticsPageProps {
  searchParams: Promise<{
    projectId?: string;
    period?: string;
    start_date?: string;
    end_date?: string;
    source_id?: string;
    sentiment?: string;
    theme?: string;
    search?: string;
  }>;
}

export default async function AnalyticsPage({
  searchParams,
}: AnalyticsPageProps) {
  const filters = await searchParams;
  if (!filters.projectId) {
    const supabase = await createClient();
    const { data: project } = await supabase
      .from("projects")
      .select("id")
      .order("created_at")
      .limit(1)
      .maybeSingle();
    if (project?.id)
      redirect(
        `/dashboard/analytics?projectId=${encodeURIComponent(project.id)}`,
      );
    return (
      <main className="p-6">
        <Card>
          <CardHeader>
            <CardTitle>Aucun projet disponible</CardTitle>
            <CardDescription>
              Créez un projet pour consulter les analytics.
            </CardDescription>
          </CardHeader>
        </Card>
      </main>
    );
  }

  const days = ["7", "30", "90"].includes(filters.period ?? "")
    ? Number(filters.period)
    : null;
  await connection();
  const today = new Date();
  const dayString = (date: Date) => date.toISOString().slice(0, 10);
  const dates = days
    ? {
        start_date: dayString(
          new Date(today.getTime() - (days - 1) * 86400000),
        ),
        end_date: dayString(today),
      }
    : { start_date: filters.start_date, end_date: filters.end_date };
  const [dashboard, audit] = await Promise.all([
    getProjectDashboardData(filters.projectId, { ...filters, ...dates, theme: undefined }).catch(() => null),
    getSavedAudit(filters.projectId).catch(() => null),
  ]);
  if (!dashboard)
    return (
      <main className="p-6">
        <Card>
          <CardHeader>
            <CardTitle>Analyses indisponibles</CardTitle>
            <CardDescription>Réessayez de charger ce projet.</CardDescription>
          </CardHeader>
        </Card>
      </main>
    );
  const base = new URLSearchParams(
    Object.entries(filters).filter(
      ([key]) => !["period", "start_date", "end_date", "theme"].includes(key),
    ),
  );
  const reviewParams = new URLSearchParams(base);
  if (dates.start_date) reviewParams.set("start_date", dates.start_date);
  if (dates.end_date) reviewParams.set("end_date", dates.end_date);
  const feed = "/dashboard/reviews?" + reviewParams;
  return (
    <main className="app-page">
      <h1 className="text-2xl sm:text-3xl">Analyse &amp; IA</h1>
      <TrendAnalysis audit={audit} projectId={filters.projectId} />
      <section aria-labelledby="review-analysis-title" className="grid min-w-0 gap-4">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="review-analysis-title" className="text-xl">Avis du tableau de bord</h2>
            <p className="mt-1 text-sm text-muted-foreground">Évolution du sentiment et impact des thèmes.</p>
          </div>
          <nav
            aria-label="Période d’analyse"
            className="grid w-full grid-cols-4 gap-1 rounded-lg border bg-card p-1 sm:w-auto"
          >
            {["7", "30", "90", "all"].map((p) => {
              const active = days
                ? String(days) === p
                : p === "all" && !dates.start_date && !dates.end_date;
              return (
                <Link
                  key={p}
                  aria-current={active ? "page" : undefined}
                  className={`grid min-h-11 place-items-center rounded-md border-b-2 px-3 text-center text-sm ${active ? "border-primary bg-accent font-semibold text-accent-foreground" : "border-transparent text-muted-foreground hover:bg-muted"}`}
                  href={"/dashboard/analytics?" + base + "&period=" + p}
                >
                  {p === "all" ? "Tout" : p + " j"}
                </Link>
              );
            })}
          </nav>
        </header>
        <InsightsCharts dailyTrend={dashboard.dailyTrend} themeSentiment={dashboard.themeSentiment} feed={feed} />
        <ImpactMatrix reviews={dashboard.reviews} feed={feed} />
      </section>
    </main>
  );
}
