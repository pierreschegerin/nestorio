import { getCountries, getCountryCallingCode } from "libphonenumber-js/min";
import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";

import { RestaurantSettings } from "@/components/dashboard/settings/restaurant-settings";
import { defaultRestaurantPreferences } from "@/lib/restaurant-preferences";
import { getProjectGoogleDestination } from "@/lib/sources/project-google";
import { createClient } from "@/lib/supabase/server";
import type { RestaurantPreferences } from "@/types/settings";

const countryNames = new Intl.DisplayNames("fr", { type: "region" });
const countries = getCountries().map((code) => ({
  code,
  name: countryNames.of(code) ?? code,
  dial: `+${getCountryCallingCode(code)}`,
})).sort((left, right) => left.name.localeCompare(right.name, "fr"));

export default async function SettingsPage({ searchParams }: PageProps<"/dashboard/settings">) {
  const requested = (await searchParams).projectId;
  const projectId = z.uuid().safeParse(requested).data;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  let project: { id: string; name: string | null; company_name: string | null } | null = null;
  if (user && !requested) {
    const { data } = await supabase.from("projects").select("id")
      .eq("owner_id", user.id).order("created_at").limit(1).maybeSingle();
    if (data) redirect("/dashboard/settings?" + new URLSearchParams({ projectId: data.id }));
  }
  if (user && projectId) {
    const { data } = await supabase.from("projects").select("id,name,company_name")
      .eq("id", projectId).eq("owner_id", user.id).maybeSingle();
    project = data;
  }

  return (
    <main className="app-page grid-cols-1">
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <h1 className="text-3xl tracking-tight">Alertes et assistant IA</h1>
        {project && (
          <Link className="text-sm font-medium text-brand underline-offset-4 hover:underline"
            href={{ pathname: "/dashboard/settings/advanced", query: { projectId: project.id } }}>
            Autres réglages
          </Link>
        )}
      </header>
      {project ? (
        <SavedRestaurantSettings project={project} supabase={supabase} />
      ) : (
        <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
          Sélectionnez un établissement dans Mon espace pour modifier ses réglages.
        </p>
      )}
    </main>
  );
}

async function SavedRestaurantSettings({
  project,
  supabase,
}: {
  project: { id: string; name: string | null; company_name: string | null };
  supabase: Awaited<ReturnType<typeof createClient>>;
}) {
  const [preferences, google] = await Promise.all([
    supabase.from("restaurants")
      .select("whatsapp_enabled,whatsapp_country,whatsapp_phone,whatsapp_trigger,whatsapp_two_bubbles,ai_tone,ai_signature")
      .eq("project_id", project.id).maybeSingle<RestaurantPreferences>(),
    getProjectGoogleDestination(supabase, project.id, project.company_name || project.name || "Établissement"),
  ]);

  if (preferences.error) {
    return <p role="alert" className="rounded-xl border border-border bg-card p-4 text-sm text-destructive">
      Les réglages sont temporairement indisponibles. Rechargez la page pour réessayer.
    </p>;
  }

  return <RestaurantSettings
    key={project.id}
    projectId={project.id}
    initialPreferences={preferences.data ?? defaultRestaurantPreferences}
    googleUrl={google.mapsUrl}
    countries={countries}
  />;
}
