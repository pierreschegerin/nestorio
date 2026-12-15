import { Sparkles } from "lucide-react";
import Link from "next/link";

import { AuditEvolution } from "@/components/audit/audit-evolution";
import { auditHref } from "@/config/site";
import type { EstablishmentAudit } from "@/types/audit";

const auditDate = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "Europe/Paris" });

export function TrendAnalysis({ audit, projectId }: { audit: EstablishmentAudit | null; projectId: string }) {
  return (
    <section aria-labelledby="trend-analysis-title" className="rp-panel grid gap-4">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="trend-analysis-title"><Sparkles aria-hidden="true" className="size-4" /> Tendances expliquées par l’IA</h2>
          {audit && (
            <p className="mt-1 text-xs text-muted-foreground">
              Audit Google du <time dateTime={audit.analyzedAt}>{auditDate.format(new Date(audit.analyzedAt))}</time>
            </p>
          )}
        </div>
        <Link href={audit ? { pathname: "/dashboard/audit", query: { projectId } } : auditHref}
          className="rounded-sm text-sm font-medium underline decoration-border underline-offset-4 hover:decoration-current">
          {audit ? "Voir l’audit" : "Lancer un audit Google"}
        </Link>
      </header>
      {!audit?.periodInsights.length && (
        <p className="text-sm text-muted-foreground">{audit
          ? "Cet audit ne contient pas d’explication des variations."
          : "Sauvegardez l’audit Google de cet établissement pour retrouver ici les explications des hausses et des baisses."}</p>
      )}
      {audit && audit.evolution.length > 0 && (
        <AuditEvolution periods={audit.evolution} insights={audit.periodInsights} insightsFirst />
      )}
    </section>
  );
}
