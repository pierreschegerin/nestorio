import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";

import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";

const inclusions = [
  "Suivi des avis Google d’un établissement",
  "Avis illimités dans l’offre prévue",
  "Réponses suggérées par l’IA, au ton de votre choix",
  "Kit QR Code à imprimer",
  "Alertes et validation sur WhatsApp dès leur disponibilité",
];

export function Pricing() {
  return (
    <section id="tarifs" className="landing-section scroll-mt-24" aria-labelledby="pricing-title">
      <div className="section-intro text-center">
        <h2 id="pricing-title">Un tarif simple et transparent</h2>
        <p>Une formule mensuelle, sans engagement de durée.</p>
      </div>
      <Card className="mx-auto max-w-lg border border-border sm:py-7">
        <CardHeader className="gap-1 sm:px-7">
          <h3 className="font-semibold">Offre Nestorio</h3>
          <p className="mt-1 text-5xl font-semibold tracking-tight text-brand">
            24 € <span className="text-sm font-medium tracking-normal text-muted-foreground">/ mois</span>
          </p>
          <p className="text-sm text-muted-foreground">Tarif indicatif · Sans engagement</p>
        </CardHeader>
        <CardContent className="sm:px-7">
          <ul className="grid gap-2.5 border-t border-border pt-4 text-sm">
            {inclusions.map((inclusion) => (
              <li key={inclusion} className="flex items-start gap-2.5">
                <Check className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
                {inclusion}
              </li>
            ))}
          </ul>
        </CardContent>
        <CardFooter className="sm:px-7">
          <Link href="/signup" className="rp-primary w-full">
            Essai gratuit <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </CardFooter>
      </Card>
    </section>
  );
}
