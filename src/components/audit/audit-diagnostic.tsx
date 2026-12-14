import { Check, Dot, Star, Target, TriangleAlert } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type { AuditSummary } from "@/types/audit";

const sentences = new Intl.Segmenter("fr", { granularity: "sentence" });

function splitFinding(item: string): [string, string] {
  const separators = /^(.{2,65}?)(?=\s+[:–—-]\s*|:\s+|\.\s+)(.*)$/u;
  const match = separators.exec(item);
  if (match) return [match[1], match[2]];

  // Older reports often start with a short phrase instead of a label.
  const words = item.split(/\s+/u);
  const lead = words[0].length > 18 ? 1 : 3;
  return [words.slice(0, lead).join(" "), words.length > lead ? " " + words.slice(lead).join(" ") : ""];
}

interface FindingCardProps {
  items: string[];
  tone: "strength" | "irritant";
}

function FindingCard({ items, tone }: FindingCardProps) {
  const positive = tone === "strength";
  const Icon = positive ? Star : TriangleAlert;
  const Bullet = positive ? Check : Dot;
  const accent = positive ? "bg-success/10 text-success" : "bg-warning/10 text-warning";

  return (
    <Card className={positive ? "ring-success/25" : "ring-warning/25"}>
      <CardHeader>
        <div className="flex items-start gap-3">
          <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${accent}`}><Icon className="size-4" aria-hidden="true" /></span>
          <div className="flex min-h-9 flex-col justify-center gap-1">
            <h3 className="text-base leading-snug">{positive ? "Ce que vos clients adorent" : "Ce qui vous coûte des étoiles"}</h3>
            {!positive && items.length > 0 && <Badge variant="outline" className="border-warning/25 bg-warning/10 text-warning">À corriger</Badge>}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {items.length > 0 ? (
          <ul className="divide-y divide-border border-t border-border">
            {items.map((item, index) => {
              const [lead, detail] = splitFinding(item);
              return (
                <li key={index} className="flex items-start gap-2 py-2.5 leading-6 text-muted-foreground last:pb-0">
                  <Bullet className={`mt-1 size-4 shrink-0 ${positive ? "text-success" : "text-warning"}`} aria-hidden="true" />
                  <span className="wrap-anywhere"><strong className="font-semibold text-foreground">{lead}</strong>{detail}</span>
                </li>
              );
            })}
          </ul>
        ) : <p className="leading-6 text-muted-foreground">{positive ? "Pas assez de retours pour dégager un point fort." : "Aucun irritant majeur n’a été relevé dans les avis analysés."}</p>}
      </CardContent>
    </Card>
  );
}

export function AuditDiagnostic({ summary }: { summary: AuditSummary }) {
  const priority = summary.priority
    ? Array.from(sentences.segment(summary.priority), ({ segment }) => segment).slice(0, 3).join("").trim()
    : null;

  return (
    <section className="grid gap-4" aria-labelledby="audit-summary">
      <h2 id="audit-summary" className="text-xl tracking-tight sm:text-2xl">Diagnostic Express</h2>
      <Card className="relative bg-linear-to-br from-accent to-card ring-brand/25">
        <div aria-hidden="true" className="absolute inset-y-0 start-0 w-1 bg-[image:var(--pulse-gradient)]" />
        <CardContent className="flex items-start gap-3 sm:gap-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground"><Target className="size-5" aria-hidden="true" /></span>
          <div className="grid gap-1.5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h3 className="text-base sm:text-lg">Priorité de la semaine</h3>
              {priority && <Badge variant="outline" className="border-brand/20 bg-card text-brand">Action immédiate</Badge>}
            </div>
            <p className="max-w-3xl leading-6 wrap-anywhere">{priority ?? "Les avis disponibles ne permettent pas de dégager une action prioritaire."}</p>
          </div>
        </CardContent>
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        <FindingCard items={summary.strengths} tone="strength" />
        <FindingCard items={summary.irritants} tone="irritant" />
      </div>
    </section>
  );
}
