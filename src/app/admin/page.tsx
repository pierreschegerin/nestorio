"use client";

import { useCallback, useEffect, useState } from "react";
import { LoaderCircle, MessageSquare, Shield, ShieldCheck, Star, Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { AdminOverview, AdminUserRow } from "@/types/admin";

export default function AdminPage() {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [changingUser, setChangingUser] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback((signal?: AbortSignal) =>
    fetch("/api/admin", { signal }).then(async response => {
      const body = await response.json() as {stats?: Omit<AdminOverview,"users">; users?: AdminUserRow[]; error?: {message?:string}};
      if (!response.ok || !body.stats || !body.users) throw new Error(body.error?.message ?? "Impossible de charger les données administrateur.");
      if (!signal?.aborted) setOverview({...body.stats,users:body.users});
    }).catch((reason:unknown) => {
      if (!signal?.aborted) setError(reason instanceof Error ? reason.message : "Chargement impossible.");
    }).finally(() => { if (!signal?.aborted) setLoading(false); }), []);
  useEffect(() => {
    const controller = new AbortController();
    void loadOverview(controller.signal);
    return () => controller.abort();
  }, [loadOverview]);

  async function toggleRole(user: AdminUserRow) {
    const nextRole = user.role === "admin" ? "user" : "admin";
    setChangingUser(user.id); setError(null);
    try {
      const response = await fetch("/api/admin", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ user_id: user.id, role: nextRole }) });
      const body = await response.json() as { error?: { message?: string } };
      if (!response.ok) throw new Error(body.error?.message ?? "Impossible de modifier ce rôle.");
      await loadOverview();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Impossible de modifier ce rôle."); }
    finally { setChangingUser(null); }
  }

  const statCards = overview ? [
    { label: "Clients inscrits", value: overview.total_users, icon: Users, color: "text-primary bg-accent" },
    { label: "Sources enregistrées", value: overview.total_sources, icon: Star, color: "text-warning bg-warning/10" },
    { label: "Avis analysés", value: overview.total_analyzed_reviews, icon: MessageSquare, color: "text-success bg-success/10" },
  ] : [];

  return (
    <main className="mx-auto max-w-7xl space-y-8 px-5 py-8 sm:px-8">
      <header><p className="flex items-center gap-2 text-sm font-medium text-primary"><ShieldCheck className="size-4" />Console sécurisée</p><h1 className="mt-2 text-3xl font-semibold tracking-tight text-foreground">Administration</h1><p className="mt-2 text-sm text-muted-foreground">Vue globale des comptes, sources et avis analysés.</p></header>
      {error && <p role="alert" className="rounded-xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>}
      {loading ? <div role="status" className="flex items-center gap-2 rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin" />Chargement de l’administration…</div> : overview && <>
        <section aria-label="Statistiques globales" className="grid gap-4 sm:grid-cols-3">
          {statCards.map(({ label, value, icon: Icon, color }) => <article key={label} className="rounded-xl border border-border bg-card p-5"><div className={`flex size-10 items-center justify-center rounded-xl ${color}`}><Icon className="size-5" /></div><p className="mt-4 text-2xl font-semibold text-foreground">{value.toLocaleString("fr-FR")}</p><p className="mt-1 text-sm text-muted-foreground">{label}</p></article>)}
        </section>
        <section className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border px-5 py-4"><div><h2 className="font-semibold text-foreground">Gestion des utilisateurs</h2><p className="mt-1 text-sm text-muted-foreground">{overview.users.length} comptes</p></div><Users className="size-5 text-muted-foreground" /></div>
          <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-background text-xs uppercase tracking-wide text-muted-foreground"><tr><th className="px-5 py-3 font-medium">Nom</th><th className="px-5 py-3 font-medium">Email</th><th className="px-5 py-3 font-medium">Entreprise</th><th className="px-5 py-3 font-medium">Inscription</th><th className="px-5 py-3 text-right font-medium">Sources</th><th className="px-5 py-3 font-medium">Rôle</th><th className="px-5 py-3 font-medium">Action</th></tr></thead><tbody className="divide-y divide-border">
            {overview.users.map((user) => <tr key={user.id} className="text-foreground"><td className="px-5 py-3 font-medium text-foreground">{user.name || "—"}</td><td className="px-5 py-3">{user.email || "—"}</td><td className="px-5 py-3">{user.company || "—"}</td><td className="px-5 py-3">{user.created_at ? new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium" }).format(new Date(user.created_at)) : "—"}</td><td className="px-5 py-3 text-right">{user.sources_count}</td><td className="px-5 py-3"><span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${user.role === "admin" ? "bg-accent text-accent-foreground" : "bg-muted text-foreground"}`}>{user.role === "admin" && <Shield className="size-3" />}{user.role === "admin" ? "Admin" : "User"}</span></td><td className="px-5 py-3"><Button size="sm" variant="outline" disabled={changingUser === user.id} onClick={() => void toggleRole(user)}>{changingUser === user.id && <LoaderCircle className="size-3.5 animate-spin" />}{user.role === "admin" ? "Rétrograder" : "Promouvoir admin"}</Button></td></tr>)}
          </tbody></table></div>
        </section>
      </>}
    </main>
  );
}
