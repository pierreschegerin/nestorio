import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";

import { CollectPanel } from "@/components/dashboard/collect/collect-panel";
import { getProjectGoogleDestination } from "@/lib/sources/project-google";
import { createClient } from "@/lib/supabase/server";
import type { CollectPageProps } from "@/types/collect";

export default async function CollectPage({ searchParams }: CollectPageProps) {
  const requestedProject = (await searchParams).projectId;
  const projectId = z.uuid().safeParse(requestedProject).data;
  const supabase = await createClient();

  if (!requestedProject) {
    const { data: project } = await supabase.from("projects")
      .select("id").order("created_at").limit(1).maybeSingle();
    if (project?.id) redirect("/dashboard/collect?" + new URLSearchParams({ projectId: project.id }));
  }

  let restaurantName = "Votre restaurant";
  let placeId: string | undefined;
  let hasProject = false;

  if (projectId) {
    const { data: project } = await supabase.from("projects")
      .select("id, name, company_name").eq("id", projectId).maybeSingle();

    if (project) {
      hasProject = true;
      restaurantName = project.company_name?.trim() || project.name?.trim() || restaurantName;
      ({ placeId } = await getProjectGoogleDestination(supabase, projectId, restaurantName));
    }
  }

  const reviewUrl = "https://search.google.com/local/writereview?"
    + new URLSearchParams({ placeid: placeId ?? "PLACE_ID" });

  return (
    <main className="app-page grid-cols-1">
      <header className="grid gap-1">
        <h1 className="text-2xl tracking-tight sm:text-3xl">QR Code</h1>
        <p className="text-sm text-muted-foreground">Montrez le QR code à vos clients ou imprimez-le pour vos tables.</p>
      </header>
      <CollectPanel
        restaurantName={restaurantName}
        reviewUrl={reviewUrl}
        hasPlaceId={Boolean(placeId)}
        missingPlaceHint={hasProject ? (
          <Link
            className="font-medium text-brand underline underline-offset-4"
            href={{ pathname: "/dashboard/sources", query: { projectId } }}
          >
            Configurer la source Google
          </Link>
        ) : "Choisissez ou créez un établissement dans Mon espace."}
      />
    </main>
  );
}
