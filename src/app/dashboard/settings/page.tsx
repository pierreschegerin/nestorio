"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Building2, Check, LoaderCircle, Palette, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ProjectSettings } from "@/types/settings";

type SettingsSection = "company" | "appearance" | "automation";
const defaults = (projectId: string): ProjectSettings => ({
  project_id: projectId, company_name: "", industry: "", contact_email: "", alert_email: "",
  urgency_threshold: 2, theme_preference: "light", accent_color: "indigo", auto_reply_enabled: false,
  custom_ai_prompt: "", immediate_alerts_enabled: false, compact_review_feed: false,
});

const sections: Array<{ id: SettingsSection; label: string; icon: typeof Building2 }> = [
  { id: "company", label: "Profil & Entreprise", icon: Building2 },
  { id: "appearance", label: "Apparence & Thème", icon: Palette },
  { id: "automation", label: "IA & Automation", icon: Sparkles },
];

export default function SettingsPage() {
  const projectId = useSearchParams().get("projectId") ?? "";
  return <WorkspaceSettings key={projectId} projectId={projectId} />;
}

function WorkspaceSettings({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [section, setSection] = useState<SettingsSection>("company");
  const [settings, setSettings] = useState<ProjectSettings>(defaults(projectId));
  const [loading, setLoading] = useState(Boolean(projectId));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!projectId) return;
    let active = true;
    fetch(`/api/settings?projectId=${encodeURIComponent(projectId)}`)
      .then(async (response) => {
        const body = await response.json() as { settings?: ProjectSettings; error?: { message?: string } };
        if (!response.ok) throw new Error(body.error?.message ?? "Impossible de charger les paramètres.");
        if (active && body.settings) setSettings(body.settings);
      })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Impossible de charger les paramètres."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [projectId]);

  function update<K extends keyof ProjectSettings>(key: K, value: ProjectSettings[K]) {
    setSettings((current) => ({ ...current, [key]: value }));
    setSaved(false);
  }

  async function saveSettings() {
    setError(null); setSaved(false); setSaving(true);
    try {
      const response = await fetch("/api/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(settings) });
      const body = await response.json() as { settings?: ProjectSettings; error?: { message?: string } };
      if (!response.ok) throw new Error(body.error?.message ?? "Impossible d’enregistrer les paramètres.");
      if (body.settings) setSettings(body.settings);
      setSaved(true);
      router.refresh();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Impossible d’enregistrer les paramètres."); }
    finally { setSaving(false); }
  }

  const fieldClass = "space-y-2";
  const labelClass = "block text-sm font-medium text-foreground";
  const toggleClass = "flex items-center justify-between gap-4 rounded-xl border border-border bg-card p-4";
  const activeSection = sections.find((item) => item.id === section)!;
  return (
    <main className="min-h-screen bg-background px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-5xl space-y-7">
        <header className="space-y-2">
          <p className="text-sm font-medium text-primary">Votre espace</p>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">Paramètres</h1>
          <p className="text-sm text-muted-foreground">Gérez le profil de votre entreprise, l’apparence et les automatismes.</p>
        </header>

        {!projectId ? <p role="alert" className="rounded-xl border border-warning/25 bg-warning/10 p-4 text-sm text-warning">Sélectionnez un projet dans la navigation pour modifier ses paramètres.</p> : loading ? <div role="status" className="flex items-center gap-2 rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin" />Chargement des paramètres…</div> : <>
          <nav aria-label="Sections des paramètres" className="grid gap-2 rounded-xl border border-border bg-card p-2 sm:grid-cols-3">
            {sections.map(({ id, label, icon: Icon }) => <button key={id} type="button" onClick={() => setSection(id)} aria-current={section === id ? "page" : undefined} className={`flex items-center gap-2 rounded-xl px-3 py-3 text-left text-sm font-medium transition ${section === id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-background"}`}><Icon className="size-4" />{label}</button>)}
          </nav>

          <section className="rounded-xl border border-border bg-card p-5 sm:p-7">
            <div className="mb-6 flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-xl bg-accent text-primary"><activeSection.icon className="size-5" /></span><div><h2 className="font-semibold text-foreground">{activeSection.label}</h2><p className="text-sm text-muted-foreground">Les réglages sont enregistrés pour le projet actif.</p></div></div>

            {section === "company" && <div className="max-w-2xl space-y-5">
              <div className={fieldClass}><label className={labelClass} htmlFor="company-name">Nom du commerce</label><Input id="company-name" value={settings.company_name} onChange={(event) => update("company_name", event.target.value)} placeholder="Ex. Atelier Martin" /></div>
              <div className={fieldClass}><label className={labelClass} htmlFor="industry">Secteur d’activité</label><Input id="industry" value={settings.industry} onChange={(event) => update("industry", event.target.value)} placeholder="Ex. Restauration, commerce…" /></div>
              <div className={fieldClass}><label className={labelClass} htmlFor="contact-email">Email de contact principal</label><Input id="contact-email" type="email" value={settings.contact_email} onChange={(event) => update("contact_email", event.target.value)} placeholder="contact@entreprise.fr" /></div>
              <div className={toggleClass}><div><p className="text-sm font-medium text-foreground">Activer les alertes immédiates</p><p className="mt-1 text-xs text-muted-foreground">Recevoir un email lorsqu’un avis atteint le seuil d’urgence.</p></div><input aria-label="Activer les alertes immédiates" type="checkbox" checked={settings.immediate_alerts_enabled} onChange={(event) => update("immediate_alerts_enabled", event.target.checked)} className="size-4 accent-primary" /></div>
              {settings.immediate_alerts_enabled && <div className={fieldClass}><label className={labelClass} htmlFor="alert-email">Email de réception des alertes</label><Input id="alert-email" type="email" value={settings.alert_email} onChange={(event) => update("alert_email", event.target.value)} placeholder="alertes@entreprise.fr" /></div>}
            </div>}

            {section === "appearance" && <div className="max-w-2xl space-y-5">
              <div className={fieldClass}><label className={labelClass} htmlFor="theme-preference">Thème</label><select id="theme-preference" value={settings.theme_preference} onChange={(event) => update("theme_preference", event.target.value as ProjectSettings["theme_preference"])} className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm"><option value="light">Clair</option><option value="dark">Sombre</option><option value="system">Thème système</option></select><p className="text-xs text-muted-foreground">Le choix est mémorisé pour cette organisation.</p></div>
              <div className={fieldClass}><label className={labelClass} htmlFor="accent-color">Couleur d’accentuation</label><select id="accent-color" value={settings.accent_color} onChange={(event) => update("accent_color", event.target.value as ProjectSettings["accent_color"])} className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm"><option value="indigo">Violet ReviewPulse</option><option value="emerald">Émeraude</option><option value="violet">Violet</option></select></div>
              <div className={toggleClass}><div><p className="text-sm font-medium text-foreground">Vue compacte du Review Feed</p><p className="mt-1 text-xs text-muted-foreground">Réduit la hauteur des lignes dans la liste des avis.</p></div><input aria-label="Vue compacte du Review Feed" type="checkbox" checked={settings.compact_review_feed} onChange={(event) => update("compact_review_feed", event.target.checked)} className="size-4 accent-primary" /></div>
            </div>}

            {section === "automation" && <div className="max-w-2xl space-y-5">
              <div className={fieldClass}><label className={labelClass} htmlFor="urgency-threshold">Seuil d’urgence</label><select id="urgency-threshold" value={settings.urgency_threshold} onChange={(event) => update("urgency_threshold", Number(event.target.value))} className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm"><option value={1}>1 étoile ou moins</option><option value={2}>2 étoiles ou moins</option><option value={3}>3 étoiles ou moins</option><option value={4}>4 étoiles ou moins</option><option value={5}>5 étoiles ou moins</option></select></div>
              <div className={fieldClass}><label className={labelClass} htmlFor="custom-ai-prompt">Consignes personnalisées pour Gemini</label><textarea id="custom-ai-prompt" rows={5} value={settings.custom_ai_prompt} onChange={(event) => update("custom_ai_prompt", event.target.value)} placeholder="Ex. Prioriser les retours sur l’accueil et la propreté." className="w-full rounded-lg border border-border px-3 py-2 text-sm outline-none focus:border-ring focus:ring-2 focus:ring-ring/20" /></div>
              <div className={toggleClass}><div><p className="text-sm font-medium text-foreground">Assistant de réponse</p><p className="mt-1 text-xs text-muted-foreground">Autoriser Gemini à pré-rédiger des réponses aux avis.</p></div><input aria-label="Activer l’assistant de réponse" type="checkbox" checked={settings.auto_reply_enabled} onChange={(event) => update("auto_reply_enabled", event.target.checked)} className="size-4 accent-primary" /></div>
            </div>}
          </section>

          {error && <p role="alert" className="rounded-xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>}
          <div className="flex items-center justify-end gap-3">{saved && <span role="status" className="flex items-center gap-1 text-sm text-success"><Check className="size-4" />Enregistré</span>}<Button type="button" disabled={saving} onClick={saveSettings} className="h-10 rounded-xl px-5">{saving && <LoaderCircle className="size-4 animate-spin" />}Enregistrer les paramètres</Button></div>
        </>}
      </div>
    </main>
  );
}
