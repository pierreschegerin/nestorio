import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CircleAlert,
  Inbox,
  Layers,
  MessageSquare,
  Sparkles,
  Star,
} from "lucide-react";
import { monthlyMetrics, reviewDay } from "@/lib/review-metrics";
import { getCategoryLabel } from "@/lib/constants/taxonomy";
import type {
  DashboardFrustration,
  ProjectDashboardData,
} from "@/types/dashboard";

function Sparkline({ values }: { values: (number | null)[] }) {
  const points = values.flatMap((v, i) =>
    v === null ? [] : [{ x: 3 + i * 3.1, y: v }],
  );
  if (points.length < 2)
    return (
      <span className="text-xs text-muted-foreground">
        Historique insuffisant
      </span>
    );
  const min = Math.min(...points.map((p) => p.y)),
    max = Math.max(...points.map((p) => p.y));
  return (
    <svg viewBox="0 0 96 32" width="96" height="32" aria-hidden>
      <polyline
        fill="none"
        stroke="var(--brand)"
        strokeWidth="2.2"
        strokeLinejoin="round"
        points={points
          .map(
            (p) =>
              `${p.x},${max === min ? 17 : 28 - (24 * (p.y - min)) / (max - min)}`,
          )
          .join(" ")}
      />
    </svg>
  );
}
export function Overview({
  data,
  projectId,
  end,
}: {
  data: ProjectDashboardData;
  projectId: string;
  end: string;
}) {
  const metrics = monthlyMetrics(data.reviews, new Date(end));
  const recent = [...data.reviews]
    .sort((a, b) =>
      (b.published_at ?? b.created_at ?? "").localeCompare(
        a.published_at ?? a.created_at ?? "",
      ),
    )
    .slice(0, 5);
  const feed = "/dashboard/reviews?projectId=" + encodeURIComponent(projectId);
  const metricNames = [
    { label: "Satisfaction", Icon: Star },
    { label: "Volume", Icon: Layers },
    { label: "À traiter", Icon: Inbox },
  ];
  function insights(rows: DashboardFrustration[], opportunity: boolean) {
    const Icon = opportunity ? Sparkles : CircleAlert;
    return (
      <section className="rp-panel">
        <h2>
          <Icon size={18} />
          {opportunity ? "Opportunités" : "Frustrations"}
        </h2>
        <p className="panel-caption">
          {opportunity
            ? "Les améliorations demandées"
            : "Les irritants les plus cités"}
        </p>
        {!rows.length ? (
          <p className="empty-note">
            Aucun signal identifié dans les avis analysés.
          </p>
        ) : (
          <ul>
            {rows.map((row) => {
              const associated = data.reviews.filter(
                (r) =>
                  r.analysis?.[
                    opportunity ? "feature_requested" : "key_frustration"
                  ]?.trim() === row.key_frustration,
              );
              const severity = Math.max(
                0,
                ...associated.map((r) => r.analysis?.severity ?? 0),
              );
              const params = new URLSearchParams({
                insight: row.key_frustration,
                kind: opportunity ? "opportunity" : "frustration",
              });
              return (
                <li key={row.key_frustration}>
                  <Link className="insight-row" href={feed + "&" + params}>
                    <span>
                      {getCategoryLabel(row.key_frustration)}
                      <b>{row.count} avis</b>
                    </span>
                    <i>
                      <em
                        style={{
                          width:
                            (100 * row.count) / Math.max(1, data.totalReviews) +
                            "%",
                        }}
                      />
                    </i>
                    <small>
                      {severity
                        ? `Sévérité maximale · ${severity}/4`
                        : "Sévérité non évaluée"}
                    </small>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    );
  }
  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mb-1 text-xs font-medium text-muted-foreground">
            Pilotage de la réputation
          </p>
          <h1 className="text-3xl tracking-tight">Vue générale</h1>
        </div>
        <Link
          href={"/dashboard/sources?projectId=" + projectId}
          className="app-action"
        >
          Gérer les sources <ArrowUpRight size={15} />
        </Link>
      </header>
      <section>
        <p className="mb-2 text-xs text-muted-foreground">
          30 jours au{" "}
          {new Intl.DateTimeFormat("fr-FR", {
            dateStyle: "medium",
            timeZone: "UTC",
          }).format(new Date(end))}{" "}
          · avis reçus sur la période
        </p>
        <div className="grid gap-3 md:grid-cols-3">
          {metrics.map(({ value, delta, series }, i) => {
            const { label, Icon } = metricNames[i];
            return (
              <article key={label} className="rp-panel">
                <h2>
                  <Icon size={16} />
                  {label}
                </h2>
                <div className="my-3 flex items-end justify-between gap-2">
                  <strong className="text-4xl font-semibold tracking-tighter">
                    {value === null
                      ? "—"
                      : value.toLocaleString("fr-FR", {
                          maximumFractionDigits: 1,
                        })}
                    {i === 0 && (
                      <small className="ml-1 text-sm text-muted-foreground">
                        /5
                      </small>
                    )}
                  </strong>
                  <Sparkline values={series} />
                </div>
                <small className="text-muted-foreground">
                  {delta === null
                    ? "Comparaison indisponible"
                    : `${delta > 0 ? "+" : ""}${delta.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} vs 30 jours précédents`}
                </small>
              </article>
            );
          })}
        </div>
      </section>
      <div className="grid gap-3 lg:grid-cols-2">
        {insights(data.topFrustrations, false)}
        {insights(data.topOpportunities, true)}
      </div>
      <section className="rp-panel">
        <div className="flex items-center justify-between">
          <h2>
            <MessageSquare size={18} />
            Avis récents
          </h2>
          <Link href={feed} className="text-sm text-primary">
            Tous les avis
          </Link>
        </div>
        {recent.length ? (
          <ul className="mt-3 divide-y">
            {recent.map((review) => (
              <li key={review.id}>
                <Link
                  href={feed + "&review=" + review.id}
                  className="flex items-center gap-3 py-3 hover:text-primary"
                >
                  <div className="min-w-0 flex-1">
                    <strong className="text-sm">
                      {review.author || "Auteur anonyme"}
                    </strong>
                    <p className="truncate text-sm text-muted-foreground">
                      {review.content ||
                        review.title ||
                        "Avis sans commentaire"}
                    </p>
                  </div>
                  <small>{review.rating}/5</small>
                  <span className="sr-only">
                    Inspecter l’avis du {reviewDay(review)}
                  </span>
                  <ArrowRight size={16} />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty-note">
            Connectez une source pour retrouver ici vos cinq derniers avis.
          </p>
        )}
      </section>
    </>
  );
}
