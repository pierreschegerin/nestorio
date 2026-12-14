import { ArrowRight, BookmarkCheck, MapPin, Star } from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import type { EstablishmentAudit } from "@/types/audit";

const rating = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function SavedAuditCard({ projectId, audit }: { projectId: string; audit: EstablishmentAudit }) {
  const { place, reviewCount } = audit;

  return (
    <section aria-labelledby="saved-audit-title" className="rp-panel flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent text-brand"><BookmarkCheck className="size-5" aria-hidden="true" /></span>
        <div className="min-w-0">
          <p className="text-xs font-medium text-brand">Audit Google sauvegardé</p>
          <h2 id="saved-audit-title" className="mt-1 wrap-anywhere">{place.name}</h2>
          {place.address && (
            <p className="mt-1 flex items-start gap-1.5 text-sm wrap-anywhere text-muted-foreground">
              <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{place.address}
            </p>
          )}
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            {place.rating !== null && <span className="inline-flex items-center gap-1.5"><Star className="size-4 fill-sun text-rating" aria-hidden="true" />{rating.format(place.rating)} / 5</span>}
            <span>{reviewCount} {reviewCount === 1 ? "avis analysé" : "avis analysés"}</span>
          </p>
        </div>
      </div>
      <Link href={"/dashboard/audit?" + new URLSearchParams({ projectId })} className={buttonVariants({ variant: "outline", className: "min-h-11 px-3" })}>
        Consulter l’audit
        <ArrowRight aria-hidden="true" />
      </Link>
    </section>
  );
}
