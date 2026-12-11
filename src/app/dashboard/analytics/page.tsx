import { connection } from "next/server";
import Link from "next/link";
import { ImpactMatrix } from "@/components/dashboard/impact-matrix";
import { InsightsCharts } from "@/components/dashboard/insights-charts";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getProjectDashboardData } from "@/lib/services/dashboard";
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
  const dashboard = await getProjectDashboardData(filters.projectId, {
    ...filters,
    ...dates,
    theme: undefined,
  }).catch(() => null);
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
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">Analyses</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Évolution du sentiment et impact des thèmes sur votre note.
          </p>
        </div>
        <nav
          aria-label="Période d’analyse"
          className="flex gap-1 rounded-lg border bg-card p-1"
        >
          {["7", "30", "90", "all"].map((p) => {
            const active = days
              ? String(days) === p
              : p === "all" && !dates.start_date && !dates.end_date;
            return (
              <Link
                key={p}
                aria-current={active ? "page" : undefined}
                className={`rounded px-3 py-1.5 text-xs ${active ? "bg-[var(--brand-soft)] text-primary" : "text-muted-foreground"}`}
                href={"/dashboard/analytics?" + base + "&period=" + p}
              >
                {p === "all" ? "Tout" : p + " j"}
              </Link>
            );
          })}
        </nav>
      </header>
      <InsightsCharts
        dailyTrend={dashboard.dailyTrend}
        themeSentiment={dashboard.themeSentiment}
        feed={feed}
      />
      <ImpactMatrix reviews={dashboard.reviews} feed={feed} />
    </main>
  );
}
