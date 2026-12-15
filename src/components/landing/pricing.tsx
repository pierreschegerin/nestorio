import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";

import { Card, CardContent, CardHeader } from "@/components/ui/card";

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
      <div className="landing-offset mx-auto max-w-lg">
        <Card className="landing-frame gap-5 bg-white p-5 ring-0 sm:gap-6 sm:p-8 dark:bg-card">
          <CardHeader className="gap-1 px-0">
            <p className="launch-badge mb-3 justify-self-start">Offre de lancement · Sans engagement</p>
            <h3 className="font-semibold">Offre Nestorio</h3>
            <p className="mt-1 text-5xl font-bold tracking-tight text-foreground sm:text-6xl">
              24 € <span className="text-sm font-medium tracking-normal text-muted-foreground">/ mois</span>
            </p>
            <p className="text-sm text-muted-foreground">Tarif indicatif</p>
          </CardHeader>
          <CardContent className="px-0">
            <ul className="landing-rule grid gap-3 border-t pt-5 text-sm">
              {inclusions.map((inclusion) => (
                <li key={inclusion} className="flex items-start gap-2.5">
                  <span className="pricing-check" aria-hidden="true">
                    <Check size={13} strokeWidth={2.5} />
                  </span>
                  {inclusion}
                </li>
              ))}
            </ul>
          </CardContent>
          <Link href="/signup" className="rp-primary">
            Essai gratuit <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </Card>
      </div>
    </section>
  );
}
