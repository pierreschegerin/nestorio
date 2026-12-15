import { Settings } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { ReviewInbox } from "@/components/dashboard/review-inbox";
import { buttonVariants } from "@/components/ui/button";
import { getSavedAudit } from "@/lib/audit/saved-audit";
import { toInboxReviews } from "@/lib/inbox-reviews";
import { getProjectDashboardData } from "@/lib/services/dashboard";
import { createClient } from "@/lib/supabase/server";

export default async function AlertsPage({ searchParams }: PageProps<"/dashboard/alerts">) {
  const { projectId } = await searchParams;
  const id = typeof projectId === "string" ? projectId : undefined;

  if (!id) {
    const supabase = await createClient();
    const { data: project, error } = await supabase.from("projects").select("id")
      .order("created_at").limit(1).maybeSingle();
    if (project?.id) redirect(`/dashboard/alerts?${new URLSearchParams({ projectId: project.id })}`);

    return (
      <main className="app-page">
        <h1 className="text-2xl">Alertes</h1>
        <p className="rp-panel text-sm text-muted-foreground">
          {error ? "Les alertes sont indisponibles pour le moment." : "Créez un projet pour consulter vos alertes."}
        </p>
      </main>
    );
  }

  const [dashboard, audit] = await Promise.all([
    getProjectDashboardData(id, { urgent: "true" }).catch(() => null),
    getSavedAudit(id).catch(() => null),
  ]);

  return (
    <main className="app-page">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl">Alertes</h1>
          <p className="mt-1 text-sm text-muted-foreground">Avis critiques à traiter en priorité.</p>
        </div>
        <Link href={{ pathname: "/dashboard/settings", query: { projectId: id } }}
          className={buttonVariants({ variant: "outline", className: "min-h-11" })}>
          <Settings aria-hidden="true" /> Réglages des alertes
        </Link>
      </header>
      {dashboard ? (
        <div className="w-full max-w-3xl">
          <ReviewInbox reviews={toInboxReviews(dashboard.reviews, dashboard.sources, audit, new Date())} projectId={id} alerts />
        </div>
      ) : <p role="alert" className="rp-panel text-sm">Les alertes sont indisponibles pour le moment.</p>}
    </main>
  );
}
