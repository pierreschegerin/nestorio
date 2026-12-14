import { MapPin, Star } from "lucide-react";
import type { ReactNode, Ref } from "react";

import type { AuditPlace } from "@/types/audit";

export const auditRatingFormat = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

interface AuditPlaceHeaderProps {
  place: AuditPlace;
  label: string;
  heading?: "h1" | "h2";
  headingId?: string;
  headingRef?: Ref<HTMLHeadingElement>;
  children?: ReactNode;
}

export function AuditPlaceHeader({ place, label, heading: Heading = "h1", headingId, headingRef, children }: AuditPlaceHeaderProps) {
  return (
    <header className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="h-1 bg-[image:var(--pulse-gradient)]" aria-hidden="true" />
      <div className="flex flex-wrap items-center justify-between gap-5 p-5 sm:px-7 sm:py-7">
        <div className="min-w-0 space-y-2">
          <p className="text-sm font-medium text-brand">{label}</p>
          <Heading
            ref={headingRef}
            id={headingId}
            tabIndex={headingRef ? -1 : undefined}
            className="scroll-mt-24 rounded-sm text-3xl leading-tight wrap-anywhere sm:text-4xl"
          >
            {place.name}
          </Heading>
          {place.address && (
            <p className="flex items-start gap-1.5 text-sm wrap-anywhere text-muted-foreground">
              <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {place.address}
            </p>
          )}
        </div>
        <div className="flex w-fit shrink-0 items-center gap-3 rounded-xl border border-border bg-background px-3 py-2.5">
          <span className="grid size-9 place-items-center rounded-lg bg-accent text-rating">
            <Star className="size-5 fill-sun" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Note Google</p>
            <p className="text-lg font-semibold tabular-nums">
              {place.rating === null ? "Indisponible" : <>{auditRatingFormat.format(place.rating)} <span className="text-xs font-medium text-muted-foreground">/ 5</span></>}
            </p>
          </div>
        </div>
      </div>
      {children}
    </header>
  );
}
