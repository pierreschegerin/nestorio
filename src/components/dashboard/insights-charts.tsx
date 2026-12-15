"use client";

import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";

import type { DashboardThemeSentiment, DashboardTrendPoint } from "@/types/dashboard";
import { getCategoryLabel } from "@/lib/constants/taxonomy";

const shortDate = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });
const longDate = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeZone: "UTC" });

function themeTick(value: string) {
  const label = getCategoryLabel(value);
  return label.length > 18 ? `${label.slice(0, 17).trimEnd()}…` : label;
}

interface InsightsChartsProps {
  dailyTrend: DashboardTrendPoint[];
  themeSentiment: DashboardThemeSentiment[];
  feed: string;
}

export function InsightsCharts({ dailyTrend, themeSentiment, feed }: InsightsChartsProps) {
  const router = useRouter();

  return (
    <div className="@container/charts min-w-0">
      <div className="grid min-w-0 gap-4 @min-[42rem]/charts:grid-cols-2">
        <motion.div initial={false} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28 }} className="min-w-0 rounded-xl border border-border bg-card p-3 sm:p-5">
          <div className="mb-4">
            <h3 className="font-sans font-semibold tracking-tight text-foreground">Évolution du sentiment et du volume</h3>
            <p className="mt-1 text-xs text-muted-foreground">Score net de sentiment (% positifs − % négatifs) à gauche · volume à droite</p>
          </div>
          {dailyTrend.length > 1 ? (
            <ResponsiveContainer width="100%" height={242} minWidth={0}>
              <ComposedChart data={dailyTrend} margin={{ top: 8, right: 3, bottom: 2, left: 3 }}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={(value: string) => shortDate.format(new Date(value))}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={24}
                />
                <YAxis yAxisId="nss" domain={[-100, 100]} ticks={[-100, -50, 0, 50, 100]} width={30} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis yAxisId="volume" orientation="right" allowDecimals={false} tickCount={5} width={30} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip
                  cursor={{ stroke: "var(--border)" }}
                  labelFormatter={(value) => longDate.format(new Date(String(value)))}
                  contentStyle={{ borderRadius: 12, borderColor: "var(--border)", background:"var(--card)", color:"var(--foreground)", fontSize: 12 }}
                />
                <Bar yAxisId="volume" dataKey="volume" name="Avis" fill="var(--chart-4)" fillOpacity={0.35} radius={[4, 4, 0, 0]} barSize={16} />
                <Area yAxisId="nss" dataKey="nss" name="Score net de sentiment" type="monotone" stroke="var(--chart-1)" fill="var(--chart-1)" fillOpacity={0.14} strokeWidth={2.5} activeDot={{ r: 4 }} />
              </ComposedChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex min-h-[242px] items-center justify-center rounded-lg bg-muted/40 px-4 text-center text-sm text-muted-foreground">{dailyTrend[0] ? `Une seule journée observée (${longDate.format(new Date(dailyTrend[0].date))}) · ${dailyTrend[0].volume} avis · NSS ${dailyTrend[0].nss}. Élargissez la période pour tracer une tendance.` : "Aucun avis sur cette période. Élargissez la sélection ou connectez une source."}</div>
          )}
        </motion.div>

        <motion.div initial={false} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, delay: 0.05 }} className="min-w-0 rounded-xl border border-border bg-card p-3 sm:p-5">
          <div className="mb-4">
            <h3 className="font-sans font-semibold tracking-tight text-foreground">Thèmes × sentiment</h3>
            <p className="mt-1 text-xs text-muted-foreground">Sélectionnez une barre pour consulter les avis du thème.</p>
          </div>
          {themeSentiment.length > 0 ? (
            <ResponsiveContainer width="100%" height={Math.max(242, themeSentiment.length * 26 + 32)} minWidth={0}>
              <BarChart
                data={themeSentiment}
                layout="vertical"
                margin={{ top: 4, right: 10, bottom: 4, left: 0 }}
                barCategoryGap={10}
                onClick={(state) => {
                  if (typeof state.activeLabel === "string") {
                    const categoryId = state.activeLabel;
                    router.push(`${feed}&theme=${encodeURIComponent(categoryId)}`);
                  }
                }}
                className="cursor-pointer"
              >
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="theme" width={110} tickFormatter={themeTick} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip cursor={{ fill: "var(--muted)", fillOpacity: 0.6 }} labelFormatter={value=>getCategoryLabel(String(value))} contentStyle={{ borderRadius: 12, borderColor: "var(--border)", background:"var(--card)", color:"var(--foreground)", fontSize: 12 }} />
                <Bar dataKey="positive" name="Positif" stackId="sentiment" fill="var(--chart-3)" />
                <Bar dataKey="neutral" name="Neutre" stackId="sentiment" fill="var(--chart-4)" />
                <Bar dataKey="negative" name="Négatif" stackId="sentiment" fill="var(--chart-5)" radius={[0, 5, 5, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex min-h-[242px] items-center justify-center rounded-lg bg-muted/40 px-4 text-center text-sm text-muted-foreground">Aucun thème analysé sur cette sélection.</div>
          )}
          <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full bg-chart-3" />Positif</span>
            <span className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full bg-chart-4" />Neutre</span>
            <span className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full bg-chart-5" />Négatif</span>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
