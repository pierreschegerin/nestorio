import { ArrowRight, CheckCircle2, Star } from "lucide-react";
import Link from "next/link";
import type { Ref } from "react";

import { GoogleMapsAttribution } from "@/components/google-maps-attribution";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { withAuditPlaceId } from "@/lib/audit/paths";
import { auditScoreLimits, type AuditPreview as AuditPreviewData } from "@/types/audit";
import { AuditPlaceHeader, auditRatingFormat } from "./audit-place-header";

const scoreLabels = {
  rating: "Note moyenne",
  volume: "Volume d’avis",
  freshness: "Fraîcheur des avis",
  completeness: "Fiche complète",
} as const;
const scoreKeys = ["rating", "volume", "freshness", "completeness"] as const;
const number = new Intl.NumberFormat("fr-FR");

function NearbyComparison({ place, reviewCount, competitors }: AuditPreviewData) {
  const rows = [{ ...place, reviewCount, distanceMeters: 0 }, ...(competitors ?? [])];

  return (
    <Card>
      <CardHeader>
        <h3 id="audit-preview-nearby" className="text-lg font-semibold tracking-tight">Comparatif avec les établissements voisins</h3>
        <p id="audit-preview-nearby-description" className="text-sm text-muted-foreground">Jusqu’à trois établissements de la même catégorie dans un rayon de 800 m.</p>
      </CardHeader>
      <CardContent>
        <Table aria-labelledby="audit-preview-nearby" aria-describedby="audit-preview-nearby-description">
          <TableHeader>
            <TableRow>
              <TableHead scope="col">Établissement</TableHead>
              <TableHead scope="col" className="text-end">Note</TableHead>
              <TableHead scope="col" className="text-end">Avis</TableHead>
              <TableHead scope="col" className="text-end">Distance</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => {
              const isAudited = row.id === place.id;
              return (
                <TableRow key={row.id} className={isAudited ? "bg-accent hover:bg-accent" : undefined}>
                  <TableHead scope="row" className="h-auto py-2 leading-snug whitespace-normal wrap-anywhere">
                    {row.name}
                    {isAudited && <span className="block text-xs font-medium text-brand">Fiche auditée</span>}
                  </TableHead>
                  <TableCell className="text-end tabular-nums">
                    {row.rating === null ? <span aria-label="Note indisponible">—</span> : (
                      <span className="inline-flex items-center gap-1">
                        {auditRatingFormat.format(row.rating)}
                        <Star className="size-3 fill-sun text-rating" aria-hidden="true" />
                        <span className="sr-only"> étoiles sur 5</span>
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-end tabular-nums">{number.format(row.reviewCount)}</TableCell>
                  <TableCell className="text-end tabular-nums">{number.format(row.distanceMeters)} m</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        {competitors === null && <p className="mt-3 text-sm text-muted-foreground">Le comparatif est temporairement indisponible pour cette fiche.</p>}
        {competitors?.length === 0 && <p className="mt-3 text-sm text-muted-foreground">Google n’a trouvé aucun autre établissement de la même catégorie dans ce rayon.</p>}
        <GoogleMapsAttribution className="mt-4 flex justify-end" />
      </CardContent>
    </Card>
  );
}

export function AuditPreview({ audit, headingRef }: { audit: AuditPreviewData; headingRef: Ref<HTMLHeadingElement> }) {
  const { place, score, findings } = audit;

  return (
    <section className="mt-5 grid gap-4 text-start" aria-labelledby="audit-preview-place">
      <AuditPlaceHeader place={place} label="Audit gratuit de la fiche Google" heading="h2" headingId="audit-preview-place" headingRef={headingRef} />
      <Card>
        <CardHeader className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h3 className="text-lg font-semibold tracking-tight">Score global</h3>
          <p className="text-3xl font-semibold tracking-tight text-brand tabular-nums">
            {score.total} <span className="text-base font-medium text-muted-foreground">/ 100</span>
          </p>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {scoreKeys.map((key) => (
              <div key={key} className="grid gap-1 rounded-lg bg-muted/50 px-3 py-2">
                <dt className="text-xs text-muted-foreground">{scoreLabels[key]}</dt>
                <dd className="text-sm font-semibold tabular-nums">{score[key]} / {auditScoreLimits[key]}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><h3 className="text-lg font-semibold tracking-tight">3 constats sur votre fiche</h3></CardHeader>
        <CardContent>
          <ul className="grid gap-3 text-sm leading-relaxed">
            {findings.map((finding) => (
              <li key={finding} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
                <span>{finding}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
      <NearbyComparison {...audit} />
      <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-end">
        <Link
          href={{
            pathname: `/audit/${encodeURIComponent(place.id)}`,
            query: { name: place.name, ...(place.address && { address: place.address }) },
          }}
          prefetch={false}
          className="rounded-sm text-center text-sm font-medium underline underline-offset-4"
        >
          Voir le diagnostic détaillé
        </Link>
        <Link href={withAuditPlaceId("/signup", place.id)} className="rp-primary w-full py-3 text-center sm:w-auto">
          Créer mon espace Nestorio
          <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
