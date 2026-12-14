import { Clock, Quote, Utensils, Users, Wallet } from "lucide-react";
import dynamic from "next/dynamic";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { auditThemeLabels, type AuditSentiment, type EstablishmentAudit } from "@/types/audit";
import { AuditPreviewActions, AuditSaveBar, AuditUnlock } from "./audit-conversion";
import { AuditDiagnostic } from "./audit-diagnostic";
import { AuditEvolutionMetrics } from "./audit-evolution-metrics";
import { AuditPlaceHeader, auditRatingFormat } from "./audit-place-header";
import { AuditReviewReply } from "./audit-review-reply";

const AuditEvolution = dynamic(() => import("./audit-evolution").then((module) => module.AuditEvolution), {
  loading: () => <Skeleton className="h-64 w-full motion-reduce:animate-none" />,
});
const auditDate = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "Europe/Paris" });

const sentiments = {
  positif: { label: "Positif", text: "text-success", bar: "bg-success" },
  mitige: { label: "Mitigé", text: "text-warning", bar: "bg-warning" },
  negatif: { label: "À améliorer", text: "text-destructive", bar: "bg-destructive" },
} satisfies Record<AuditSentiment, { label: string; text: string; bar: string }>;

const themeIcons = { products: Utensils, service: Users, waiting: Clock, value: Wallet };

interface AuditDashboardProps {
  audit: EstablishmentAudit;
  publicPreview?: boolean;
}

export function AuditDashboard({ audit, publicPreview = false }: AuditDashboardProps) {
  const { place, reviewCount, summary, themes, granularity, evolution, periodInsights, unansweredReviews, analyzedAt } = audit;

  return (
    <div className="flex min-w-0 flex-col gap-9 sm:gap-12">
      <AuditPlaceHeader place={place} label={publicPreview ? "Audit des avis Google" : "Audit Google sauvegardé"}>
        {publicPreview ? <AuditPreviewActions placeId={place.id} reviewCount={reviewCount} /> : (
          <p className="border-t border-border bg-muted/35 px-5 py-3 text-sm text-muted-foreground sm:px-7">
            {reviewCount} {reviewCount === 1 ? "avis analysé" : "avis analysés"} · Diagnostic du {auditDate.format(new Date(analyzedAt))}
          </p>
        )}
      </AuditPlaceHeader>

      <AuditDiagnostic summary={summary} />

      <section className="grid min-w-0 gap-4" aria-labelledby="audit-evolution">
        <div>
          <h2 id="audit-evolution" className="text-xl tracking-tight sm:text-2xl">Évolution</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Évolution {granularity === "week" ? "hebdomadaire" : "mensuelle"}
            {reviewCount === 1 ? " sur le dernier avis" : reviewCount > 1 ? ` sur les ${reviewCount} derniers avis` : ""}
          </p>
          {granularity === "month" && reviewCount > 0 && evolution.reduce((total, period) => total + period.volume, 0) < reviewCount && (
            <p className="mt-1 text-xs text-muted-foreground">Le graphique couvre jusqu’à six mois de cet échantillon.</p>
          )}
        </div>
        <AuditEvolutionMetrics periods={evolution} granularity={granularity} />
        <Card>
          <CardContent>
            {evolution.length ? <AuditEvolution periods={evolution} insights={periodInsights} /> : (
              <p className="py-6 text-center text-muted-foreground">Aucun des avis analysés ne date de cette période.</p>
            )}
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-4" aria-labelledby="audit-themes">
        <h2 id="audit-themes" className="text-xl tracking-tight sm:text-2xl">Analyse par rubriques métier</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {themes.map((theme) => {
            const sentiment = theme.status && sentiments[theme.status];
            const Icon = themeIcons[theme.id];
            const label = auditThemeLabels[theme.id];

            return (
              <Card key={theme.id}>
                <CardHeader className="gap-3">
                  <div className="flex items-start gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-brand"><Icon className="size-4" aria-hidden="true" /></span>
                    <h3 className="self-center text-base">{label}</h3>
                  </div>
                  {theme.rating !== null && (
                    <div className="grid gap-1.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="text-2xl font-semibold tabular-nums">{auditRatingFormat.format(theme.rating)} <span className="text-xs font-medium text-muted-foreground">/ 5</span></span>
                        {sentiment && <Badge variant="outline" className={sentiment.text}>{sentiment.label}</Badge>}
                      </div>
                      <meter className="sr-only" min={0} max={5} value={theme.rating} aria-label={`Note de la rubrique ${label}`} />
                      <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-muted">
                        <div className={`h-full rounded-full ${sentiment?.bar ?? "bg-primary"}`} style={{ width: `${theme.rating * 20}%` }} />
                      </div>
                    </div>
                  )}
                </CardHeader>
                <CardContent>
                  {theme.quotes.length ? (
                    <div className="grid gap-2">
                      {theme.quotes.map((quote) => (
                        <blockquote key={quote} className="flex items-start gap-2 rounded-md border-s-2 border-brand/25 bg-muted/45 px-3 py-2.5 leading-6 text-muted-foreground">
                          <Quote className="mt-1 size-3.5 shrink-0 text-brand" aria-hidden="true" />
                          <span className="min-w-0 wrap-anywhere">« {quote} »</span>
                        </blockquote>
                      ))}
                    </div>
                  ) : (
                    <p className="text-muted-foreground">
                      {theme.rating === null ? "Pas assez de retours sur cette rubrique." : "Aucun extrait vérifiable pour cette rubrique."}
                    </p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      <section className="grid gap-4" aria-labelledby="audit-replies">
        <div>
          <h2 id="audit-replies" className="text-xl tracking-tight sm:text-2xl">Assistant de réponse IA</h2>
          <p className="mt-1 text-sm text-muted-foreground">Personnalisez les réponses proposées pour une sélection d’avis récents restés sans réponse.</p>
        </div>
        {unansweredReviews.length ? unansweredReviews.map((review) => <AuditReviewReply key={review.id} review={review} />) : (
          <Card><CardContent><p className="text-muted-foreground">Aucun commentaire en attente de réponse dans l’échantillon.</p></CardContent></Card>
        )}
      </section>
      {publicPreview && <><AuditUnlock placeId={place.id} /><AuditSaveBar placeId={place.id} /></>}
    </div>
  );
}
