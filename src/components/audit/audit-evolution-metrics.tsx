import { CalendarDays, ChartNoAxesCombined, Layers, Minus, TrendingDown, TrendingUp } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { describeAuditPeriods } from "@/lib/audit/evolution";
import type { AuditGranularity, AuditPeriod } from "@/types/audit";

const amount = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
const signedAmount = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1, signDisplay: "exceptZero" });

export function AuditEvolutionMetrics({ periods, granularity }: { periods: AuditPeriod[]; granularity: AuditGranularity }) {
  const weekly = granularity === "week";
  const recent = describeAuditPeriods(periods).filter(({ rating }) => rating !== null).at(-1);
  const change = recent?.variation ?? null;
  const busiest = periods.reduce<AuditPeriod | undefined>((top, period) => (
    period.volume > 0 && period.volume >= (top?.volume ?? 0) ? period : top
  ), undefined);
  const average = periods.length ? periods.reduce((total, period) => total + period.volume, 0) / periods.length : 0;
  const Direction = change === null || change === 0 ? Minus : change > 0 ? TrendingUp : TrendingDown;
  const changeStyle = change === null || change === 0 ? "text-muted-foreground" : change > 0 ? "bg-success/10 text-success" : "bg-warning/10 text-warning";

  return (
    <dl className="grid gap-3 sm:grid-cols-3">
      <Card className="gap-1 px-4">
        <dt className="flex items-center gap-2 text-sm font-medium"><ChartNoAxesCombined className="size-4 text-brand" aria-hidden="true" /> Tendance récente</dt>
        <dd className="mt-1 flex min-h-7 items-center">
          <Badge variant="outline" className={`h-6 tabular-nums ${changeStyle}`}>
            <Direction aria-hidden="true" />
            {change === null ? "Données insuffisantes" : change === 0 ? "Stable · 0 pt" : `${signedAmount.format(change)} pt`}
          </Badge>
        </dd>
        <dd className="text-xs text-muted-foreground">{change !== null ? `${recent?.comparisonLabel} → ${recent?.periodLabel}` : "Deux périodes avec des avis sont nécessaires."}</dd>
      </Card>
      <Card className="gap-1 px-4">
        <dt className="flex items-center gap-2 text-sm font-medium"><CalendarDays className="size-4 text-brand" aria-hidden="true" /> {weekly ? "Semaine la plus active" : "Mois le plus actif"}</dt>
        <dd className="mt-1 text-lg font-semibold first-letter:uppercase">{busiest ? busiest.periodLabel : "Aucun"}</dd>
        <dd className="text-xs text-muted-foreground">{busiest?.volume ?? 0} avis</dd>
      </Card>
      <Card className="gap-1 px-4">
        <dt className="flex items-center gap-2 text-sm font-medium"><Layers className="size-4 text-brand" aria-hidden="true" /> {weekly ? "Volume moyen hebdomadaire" : "Volume moyen mensuel"}</dt>
        <dd className="mt-1 text-lg font-semibold tabular-nums">{amount.format(average)} <span className="text-sm font-medium text-muted-foreground">avis / {weekly ? "semaine" : "mois"}</span></dd>
        <dd className="text-xs text-muted-foreground">Périodes sans avis incluses</dd>
      </Card>
    </dl>
  );
}
