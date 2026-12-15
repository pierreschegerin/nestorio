"use client";

import { TrendingDown, TrendingUp } from "lucide-react";
import { useId, useState } from "react";
import { Bar, CartesianGrid, ComposedChart, Line, ReferenceDot, ResponsiveContainer, Tooltip, type TooltipContentProps, XAxis, YAxis } from "recharts";

import { Badge } from "@/components/ui/badge";
import { describeAuditPeriods } from "@/lib/audit/evolution";
import type { AuditPeriod, AuditPeriodInsight } from "@/types/audit";

const rating = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
const signed = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1, signDisplay: "exceptZero" });
const axisTick = { fill: "var(--muted-foreground)", fontSize: 11 };
const styles = {
  positive: { dot: "var(--success)", badge: "border-success/25 bg-success/10 text-success", Icon: TrendingUp },
  negative: { dot: "var(--destructive)", badge: "border-destructive/25 bg-destructive/10 text-destructive", Icon: TrendingDown },
};

type ChartPeriod = ReturnType<typeof describeAuditPeriods>[number] & { insight?: AuditPeriodInsight };

function variationLabel(period: ChartPeriod) {
  if (period.variation === null) return period.rating === null ? "Note indisponible" : `${rating.format(period.rating)} / 5`;
  return `${signed.format(period.variation)} pt vs ${period.comparisonLabel}`;
}

function PeriodTooltip({ active, payload }: Pick<TooltipContentProps<number, string>, "active" | "payload">) {
  const period = payload[0]?.payload as ChartPeriod | undefined;
  if (!active || !period) return null;

  return (
    <div className="w-56 max-w-[65vw] rounded-lg border border-border bg-popover p-3 text-xs text-popover-foreground shadow-lg">
      <p className="mb-2 border-b border-border pb-2 text-sm font-semibold">{period.periodLabel}</p>
      <dl className="grid gap-1.5">
        <div className="flex items-center justify-between gap-2"><dt className="text-muted-foreground">Note moyenne</dt><dd className="font-semibold tabular-nums">{period.rating === null ? "—" : `${rating.format(period.rating)} / 5`}</dd></div>
        <div className="flex items-center justify-between gap-2"><dt className="text-muted-foreground">Nombre d’avis</dt><dd className="font-semibold tabular-nums">{period.volume}</dd></div>
      </dl>
      {period.insight && (
        <div className="mt-2 grid gap-1 border-t border-border pt-2">
          <p className="font-semibold">{period.insight.title}</p>
          <p className="text-muted-foreground">{period.insight.explanation}</p>
          <p className="text-muted-foreground">{variationLabel(period)}</p>
        </div>
      )}
    </div>
  );
}

export function AuditEvolution({
  periods, insights, insightsFirst = false,
}: { periods: AuditPeriod[]; insights: AuditPeriodInsight[]; insightsFirst?: boolean }) {
  const volumeGradient = useId();
  const [selected, setSelected] = useState<string>();
  const [hovered, setHovered] = useState<string>();
  const [focused, setFocused] = useState<string>();
  const highlighted = hovered ?? focused ?? selected;
  const insightsByLabel = new Map(insights.map((insight) => [insight.periodLabel, insight]));
  const data = describeAuditPeriods(periods).map((period) => ({ ...period, insight: insightsByLabel.get(period.periodLabel) }));
  const moments = data.flatMap((period) => period.insight && period.rating !== null
    ? [{ period, insight: period.insight, rating: period.rating }]
    : []);

  const summary = moments.length > 0 && (
    <section className={insightsFirst ? "grid gap-3" : "grid gap-3 border-t border-border pt-4"} aria-label="Ce qui explique les variations">
      <h3 className="text-base">Ce qui explique les variations</h3>
      <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))]">
        {moments.map(({ period, insight }) => {
          const label = period.periodLabel;
          const { badge, Icon } = styles[insight.type];
          return (
            <button key={label} type="button" aria-pressed={selected === label}
              onPointerEnter={({ pointerType }) => { if (pointerType === "mouse") setHovered(label); }}
              onPointerLeave={() => setHovered(undefined)}
              onFocus={(event) => { if (event.currentTarget.matches(":focus-visible")) setFocused(label); }}
              onBlur={() => setFocused(undefined)}
              onClick={() => setSelected((value) => value === label ? undefined : label)}
              className={`grid cursor-pointer content-start gap-2 rounded-lg border p-3 text-start focus-visible:outline-2 focus-visible:outline-ring ${highlighted === label ? "border-brand bg-accent/40" : "border-border bg-card"}`}>
              <span className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className={badge}><Icon aria-hidden="true" />{insight.type === "positive" ? "Point fort" : "Point de vigilance"} · {label}</Badge>
                <span className="text-xs tabular-nums text-muted-foreground">{variationLabel(period)}</span>
              </span>
              <span className="text-sm font-semibold wrap-anywhere">{insight.title}</span>
              <span className="text-sm leading-5 wrap-anywhere text-muted-foreground">{insight.explanation}</span>
              <q className="border-s-2 border-brand/25 ps-2 text-sm leading-5 wrap-anywhere text-muted-foreground">{insight.quote}</q>
            </button>
          );
        })}
      </div>
    </section>
  );

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {insightsFirst && summary}
      <figure className="flex min-w-0 flex-col gap-4">
        <figcaption className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground sm:text-sm">
          <span className="inline-flex items-center gap-2"><i className="h-0.5 w-4 bg-chart-1" aria-hidden="true" />Note moyenne sur 5 (à gauche)</span>
          <span className="inline-flex items-center gap-2"><i className="size-2.5 rounded-xs bg-chart-4" aria-hidden="true" />Nombre d’avis (à droite)</span>
        </figcaption>
        <div className="min-w-0">
          <ResponsiveContainer width="100%" height={256} minWidth={0}>
            <ComposedChart data={data} margin={{ top: 16, right: 2, bottom: 4, left: 2 }}>
              <defs>
                <linearGradient id={volumeGradient} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="var(--chart-4)" stopOpacity={0.75} />
                  <stop offset="100%" stopColor="var(--chart-4)" stopOpacity={0.2} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="periodLabel" interval="preserveStartEnd" tick={axisTick} tickLine={false} axisLine={false} minTickGap={12} />
              <YAxis yAxisId="rating" domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} width={22} tick={axisTick} tickLine={false} axisLine={false} />
              <YAxis yAxisId="volume" orientation="right" allowDecimals={false} width={30} tick={axisTick} tickLine={false} axisLine={false} />
              <Tooltip content={PeriodTooltip} cursor={{ fill: "var(--muted)", fillOpacity: 0.7 }} isAnimationActive={false} />
              <Bar yAxisId="volume" dataKey="volume" name="Avis" fill={`url(#${volumeGradient})`}
                maxBarSize={48} radius={[5, 5, 0, 0]} isAnimationActive={false} />
              <Line yAxisId="rating" dataKey="rating" name="Note moyenne /5" stroke="var(--chart-1)" strokeWidth={2.5}
                dot={{ r: 4, fill: "var(--chart-1)", stroke: "var(--card)", strokeWidth: 2 }}
                activeDot={{ r: 6, fill: "var(--chart-1)", stroke: "var(--card)", strokeWidth: 2 }} isAnimationActive={false} />
              {moments.map(({ period, insight, rating }) => (
                <ReferenceDot key={period.periodLabel} x={period.periodLabel} y={rating} yAxisId="rating"
                  r={highlighted === period.periodLabel ? 10 : 6} fill={styles[insight.type].dot}
                  stroke="var(--card)" strokeWidth={highlighted === period.periodLabel ? 3 : 2}
                  pointerEvents="none" />
              ))}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </figure>
      {!insightsFirst && summary}
      <details className="text-sm">
        <summary className="w-fit cursor-pointer rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">Données par période</summary>
        <table className="mt-2 w-full text-start tabular-nums">
          <thead className="text-muted-foreground">
            <tr>
              <th scope="col" className="py-1 text-start font-medium">Période</th>
              <th scope="col" className="py-1 text-end font-medium">Note /5</th>
              <th scope="col" className="py-1 text-end font-medium">Avis</th>
            </tr>
          </thead>
          <tbody>
            {data.map((period) => (
              <tr key={period.periodStart} className="border-t border-border">
                <th scope="row" className="py-1 text-start font-normal">{period.periodLabel}</th>
                <td className="py-1 text-end">{period.rating === null ? "—" : rating.format(period.rating)}</td>
                <td className="py-1 text-end">{period.volume}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
