"use client";

import { ArrowRight, Bookmark, CalendarClock, ChartNoAxesCombined, Database, LockKeyhole, Mail, Plus, Radar, Star } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { withAuditPlaceId } from "@/lib/audit/paths";

interface AuditConversionProps {
  placeId: string;
}

export function AuditPreviewActions({ placeId, reviewCount }: AuditConversionProps & { reviewCount: number }) {
  return (
    <Dialog>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-border bg-muted/35 px-5 py-3 sm:px-7">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Badge variant="outline" className="h-7 bg-card px-2.5">
            <Database aria-hidden="true" />
            {reviewCount} {reviewCount === 1 ? "avis analysé" : "avis analysés"}
          </Badge>
          <DialogTrigger render={<Button variant="link" className="min-h-11 px-0 underline sm:px-1" />}>
            Analyser tout l’historique
          </DialogTrigger>
        </div>
        <DialogTrigger render={<Button variant="outline" className="min-h-11 gap-2 px-3" />}>
          <Plus aria-hidden="true" /> Connecter Tripadvisor
        </DialogTrigger>
      </div>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:p-8">
        <DialogHeader className="mb-4">
          <span className="mb-2 grid size-10 place-items-center rounded-lg bg-accent text-brand">
            <ChartNoAxesCombined className="size-5" aria-hidden="true" />
          </span>
          <DialogTitle className="pr-5 text-2xl">Passez de l’audit au suivi des avis</DialogTitle>
          <DialogDescription>L’audit public est limité à 100 avis Google. Créez un compte gratuit pour sauvegarder cet établissement et poursuivre l’analyse depuis votre tableau de bord.</DialogDescription>
        </DialogHeader>
        <ul className="grid gap-3 border-y border-border py-4 text-sm">
          <li className="flex gap-2.5"><Plus className="size-4 shrink-0 text-brand" aria-hidden="true" /> Connectez Tripadvisor et retrouvez vos sources au même endroit.</li>
          <li className="flex gap-2.5"><Database className="size-4 shrink-0 text-brand" aria-hidden="true" /> Analysez tout l’historique des avis importés.</li>
          <li className="flex gap-2.5"><CalendarClock className="size-4 shrink-0 text-brand" aria-hidden="true" /> Suivez l’évolution de vos notes dans le temps.</li>
        </ul>
        <div className="mt-5 flex flex-col gap-1">
          <Link href={withAuditPlaceId("/signup", placeId)} className={buttonVariants({ className: "h-auto! min-h-11 px-3 py-2 text-center" })}>
            <span className="min-w-0 whitespace-normal">Sauvegarder cet établissement gratuitement</span>
            <ArrowRight aria-hidden="true" />
          </Link>
          <Link href={withAuditPlaceId("/login", placeId)} className={buttonVariants({ variant: "link", className: "min-h-11" })}>
            J’ai déjà un compte
          </Link>
        </div>
      </DialogContent>
    </Dialog>
  );
}

const previews = [
  { title: "Multi-sources", description: "Google et Tripadvisor au même endroit. TheFork est présenté en aperçu.", Icon: Database, kind: "sources" },
  { title: "Radar concurrentiel de quartier", description: "Aperçu du suivi de votre position face aux établissements voisins.", Icon: Radar, kind: "radar" },
  { title: "Alertes et bilan du lundi", description: "Aperçu du récapitulatif automatique et des alertes envoyés par e-mail.", Icon: Mail, kind: "digest" },
] as const;

function PreviewVisual({ kind }: { kind: typeof previews[number]["kind"] }) {
  if (kind === "sources") {
    return (
      <div className="grid gap-1.5">
        {["Google", "Tripadvisor", "TheFork"].map((source, index) => (
          <div className="flex items-center gap-2 rounded-md border border-on-ink/15 bg-on-ink/5 px-2 py-1" key={source}>
            <Database className="size-3 text-on-ink-muted" />
            <span className="grow">{source}</span>
            <span className="flex items-center gap-1 tabular-nums"><Star className="size-3 fill-current text-sun" />{["4,6", "4,4", "4,8"][index]}</span>
          </div>
        ))}
      </div>
    );
  }
  if (kind === "radar") {
    return (
      <div className="grid gap-2">
        {["Votre établissement", "La Table du Marché", "Café du Quartier"].map((name, index) => (
          <div className="grid grid-cols-[7rem_1fr_auto] items-center gap-2" key={name}>
            <span className="truncate">{name}</span>
            <span className="h-1.5 overflow-hidden rounded-full bg-on-ink/15">
              <span className="block h-full rounded-full bg-[image:var(--pulse-gradient)]" style={{ width: `${[92, 86, 80][index]}%` }} />
            </span>
            <span>{["4,6", "4,3", "4,0"][index]}</span>
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="rounded-md border border-on-ink/15 bg-on-ink/5 p-3">
      <div className="flex items-center gap-2"><Mail className="size-3" /> Votre bilan du lundi</div>
      <div className="mt-3 flex flex-wrap gap-2 text-on-ink-muted">
        <span className="rounded-sm bg-on-ink/10 px-2 py-1">12 nouveaux avis</span>
        <span className="rounded-sm bg-on-ink/10 px-2 py-1">2 alertes</span>
      </div>
    </div>
  );
}

export function AuditUnlock({ placeId }: AuditConversionProps) {
  return (
    <section className="brand-night-panel rounded-2xl border border-on-ink/10 p-5 sm:p-8" aria-labelledby="audit-unlock">
      <h2 id="audit-unlock" className="text-2xl tracking-tight text-on-ink sm:text-3xl">Débloquez le tableau de bord complet</h2>
      <p className="mt-2 text-sm leading-6 text-on-ink-muted">Gardez ce diagnostic à portée de main et rassemblez les avis de votre établissement.</p>
      <div className="mt-5 grid gap-3 md:grid-cols-3">
        {previews.map(({ title, description, Icon, kind }) => (
          <article key={kind} className="min-w-0 overflow-hidden rounded-xl border border-on-ink/15 bg-on-ink/5">
            <div className="relative grid min-h-28 content-center border-b border-on-ink/15 bg-ink/40 p-3">
              <div aria-hidden="true" className="select-none text-xs text-on-ink blur-[1.4px] opacity-70">
                <PreviewVisual kind={kind} />
              </div>
              <span className="absolute right-2 bottom-2 inline-flex items-center gap-1.5 rounded-md border border-on-ink/20 bg-ink px-2 py-1 text-xs text-on-ink">
                <LockKeyhole className="size-3" aria-hidden="true" /> Exemple
              </span>
            </div>
            <div className="p-3.5">
              <h3 className="flex items-center gap-2 text-sm text-on-ink"><Icon className="size-4 shrink-0" aria-hidden="true" />{title}</h3>
              <p className="mt-1 text-sm leading-6 text-on-ink-muted">{description}</p>
            </div>
          </article>
        ))}
      </div>
      <Link href={withAuditPlaceId("/signup", placeId)} className={buttonVariants({ className: "mt-6 h-auto! min-h-11 w-full px-3 py-2.5 text-center sm:w-fit sm:px-4" })}>
        <span className="min-w-0 whitespace-normal">Sauvegarder cet établissement gratuitement</span>
        <ArrowRight aria-hidden="true" />
      </Link>
    </section>
  );
}

export function AuditSaveBar({ placeId }: AuditConversionProps) {
  return (
    <aside data-slot="audit-save-bar" aria-label="Sauvegarder cet audit" className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_color-mix(in_srgb,var(--ink)_5%,transparent)] backdrop-blur-md">
      <div className="mx-auto flex min-h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-8">
        <div className="hidden items-center gap-3 sm:flex">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-brand"><Bookmark className="size-4" aria-hidden="true" /></span>
          <span className="text-sm font-medium">Retrouvez cet audit dans votre tableau de bord.</span>
        </div>
        <Link href={withAuditPlaceId("/signup", placeId)} className={buttonVariants({ className: "h-auto! min-h-11 w-full px-3 py-2 text-center sm:w-auto sm:px-4" })}>
          <Bookmark className="size-4 sm:hidden" aria-hidden="true" />
          <span className="min-w-0 whitespace-normal">Sauvegarder l’audit gratuitement</span>
          <ArrowRight aria-hidden="true" />
        </Link>
      </div>
    </aside>
  );
}
