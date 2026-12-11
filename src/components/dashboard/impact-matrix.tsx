import Link from "next/link";
import { getCategoryLabel } from "@/lib/constants/taxonomy";
import { themeImpact } from "@/lib/review-metrics";
import type { EnrichedReview } from "@/types/dashboard";

export function ImpactMatrix({
  reviews,
  feed,
}: {
  reviews: EnrichedReview[];
  feed: string;
}) {
  const themes = themeImpact(reviews);
  const sorted = themes.map((t) => t.count).sort((a, b) => a - b);
  const threshold = Math.max(2, sorted[Math.floor(sorted.length / 2)] ?? 2);
  return (
    <section className="rp-panel">
      <h2>Matrice d’impact des thèmes</h2>
      <p className="panel-caption mt-1">
        Fréquence de mention et note moyenne des avis associés. Chaque avis
        compte une fois par thème.
      </p>
      {!themes.length ? (
        <p className="empty-note">
          La matrice se remplira dès qu’un avis analysé contiendra un thème.
        </p>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {[true, false].flatMap((frequent) =>
            [true, false].map((low) => {
              const group = themes.filter(
                (t) =>
                  t.count >= threshold === frequent && t.average < 3.5 === low,
              );
              return (
                <article
                  key={String(frequent) + String(low)}
                  className="rounded-lg border bg-muted/40 p-3"
                >
                  <h3 className="text-sm">
                    {frequent ? "Fréquent" : "Occasionnel"} ·{" "}
                    {low ? "Note faible" : "Note favorable"}
                  </h3>
                  <p className="my-1 text-xs text-muted-foreground">
                    {frequent ? "≥" : "<"} {threshold} mentions ·{" "}
                    {low ? "<" : "≥"} 3,5/5
                  </p>
                  {group.length ? (
                    <ul>
                      {group.map((t) => (
                        <li key={t.theme}>
                          <Link
                            href={
                              feed + "&theme=" + encodeURIComponent(t.theme)
                            }
                            className="flex items-center justify-between gap-2 py-1 text-sm hover:text-primary"
                          >
                            <span>{getCategoryLabel(t.theme)}</span>
                            <small className="shrink-0">
                              {t.count} avis ·{" "}
                              {t.average.toLocaleString("fr-FR", {
                                maximumFractionDigits: 1,
                              })}
                              /5
                            </small>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <small className="text-muted-foreground">Aucun thème</small>
                  )}
                </article>
              );
            }),
          )}
        </div>
      )}
    </section>
  );
}
