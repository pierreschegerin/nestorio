import { ReviewFeed } from "@/components/dashboard/review-feed";
import { DashboardFilters } from "@/components/dashboard/dashboard-header";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getProjectDashboardData } from "@/lib/services/dashboard";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

interface ReviewsPageProps {
  searchParams: Promise<{
    projectId?: string;
    start_date?: string;
    end_date?: string;
    source_id?: string;
    sentiment?: string;
    intent?: string;
    rating?: string;
    theme?: string;
    search?: string;
    status?: string;
    urgent?: string;
    review?: string;
    insight?: string;
    kind?: string;
  }>;
}

export default async function ReviewsPage({ searchParams }: ReviewsPageProps) {
  const filters = await searchParams;
  if (!filters.projectId) {
    const supabase = await createClient();
    const { data: project } = await supabase.from("projects").select("id").order("created_at").limit(1).maybeSingle();
    if (project?.id) redirect(`/dashboard/reviews?projectId=${encodeURIComponent(project.id)}`);
    return <main className="p-6"><Card><CardHeader><CardTitle>Aucun projet disponible</CardTitle><CardDescription>Créez un projet pour consulter les avis.</CardDescription></CardHeader></Card></main>;
  }

  const dashboard = await getProjectDashboardData(filters.projectId, filters).catch(() => null);
  if (!dashboard) {
    return <main className="p-6"><Card><CardHeader><CardTitle>Avis indisponibles</CardTitle><CardDescription>Les données de ce projet ne sont pas disponibles pour le moment.</CardDescription></CardHeader></Card></main>;
  }
  return (
      <main className="min-h-screen px-4 py-8 sm:px-8 lg:py-10">
        <div className="mx-auto max-w-7xl space-y-6">
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-foreground">Tous les avis</h1>
              <p className="mt-1 text-sm text-muted-foreground">Consultez les retours et leur analyse détaillée.</p>
            </div>
          </header>
          <DashboardFilters sources={dashboard.sources} themes={dashboard.availableThemes} />
          <ReviewFeed key={JSON.stringify(filters)} initialReview={filters.review} reviews={dashboard.reviews} totalReviews={dashboard.totalReviews} sources={dashboard.sources} projectId={filters.projectId} />
        </div>
      </main>
  );
}
