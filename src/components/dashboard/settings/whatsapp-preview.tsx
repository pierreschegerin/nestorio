import { Bell, ExternalLink, Star } from "lucide-react";

import { WhatsAppPreviewFrame } from "@/components/whatsapp-preview-frame";
import type { AssistantTone, RestaurantPreferences } from "@/types/settings";

const sampleReplies: Record<AssistantTone, { positive: string; critical: string }> = {
  warm: {
    positive: "Merci Camille ! On est ravis que le dessert vous ait plu. À très vite à notre table !",
    critical: "Merci d’avoir pris le temps de nous écrire, Camille. On comprend votre déception après cette attente et on espère vous revoir.",
  },
  brief: {
    positive: "Merci pour votre retour, Camille. Au plaisir de vous revoir !",
    critical: "Merci pour votre retour. Désolés pour l’attente.",
  },
  polished: {
    positive: "Bonjour Camille, nous vous remercions pour votre commentaire. Nous sommes ravis que vous ayez apprécié votre visite.",
    critical: "Bonjour Camille, nous vous remercions pour votre retour et regrettons le temps d’attente lors de votre visite.",
  },
};

export function WhatsAppPreview({ preferences, googleUrl, destination }: {
  preferences: RestaurantPreferences;
  googleUrl: string | null;
  destination: string | null;
}) {
  const critical = preferences.whatsapp_trigger === "critical";
  const rating = critical ? 2 : 5;
  const reply = sampleReplies[preferences.ai_tone][critical ? "critical" : "positive"];
  const signature = preferences.ai_signature.trim();

  return (
    <section aria-labelledby="whatsapp-preview-title" className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="whatsapp-preview-title" className="text-base">Aperçu WhatsApp</h2>
        <span className="rounded-full bg-success/10 px-2.5 py-1 text-xs font-medium text-success">Activation Meta à venir</span>
      </div>
      <WhatsAppPreviewFrame subtitle={destination ?? "Discussion de démonstration"}>
        <div role="status" className="mx-auto w-fit rounded-full bg-accent px-3 py-1 text-center text-xs font-medium text-accent-foreground">
          {preferences.whatsapp_enabled ? "Simulation des alertes" : "Alertes désactivées"}
        </div>
        <ol aria-label="Messages simulés" className="space-y-2">
          <li className="mr-3 space-y-2 rounded-xl rounded-tl-sm bg-card p-3 text-sm shadow-sm">
            <p className="flex items-center gap-1.5 font-semibold">
              <Bell aria-hidden="true" className="size-3.5 shrink-0 text-brand" />
              {critical ? "Nouvel avis critique" : "Nouvel avis Google"}
            </p>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>Camille</span>
              <span className="flex gap-0.5" aria-label={`Note de ${rating} sur 5 étoiles`}>
                {Array.from({ length: 5 }, (_, index) => (
                  <Star key={index} aria-hidden="true" className={`size-3 ${index < rating ? "fill-sun text-rating" : "text-muted-foreground"}`} />
                ))}
              </span>
            </p>
            <p>{critical ? "Bon repas, mais nous avons attendu longtemps." : "Très bon accueil et excellent dessert !"}</p>
            {googleUrl ? (
              <a href={googleUrl} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-brand underline underline-offset-2">
                Voir sur Google <ExternalLink aria-hidden="true" className="size-3.5 shrink-0" />
              </a>
            ) : (
              <span className="block text-xs text-muted-foreground">Lien Google de démonstration</span>
            )}
            {!preferences.whatsapp_two_bubbles && (
              <div className="space-y-1 border-t border-border pt-2 wrap-anywhere">
                <p className="text-xs font-semibold text-brand">Réponse suggérée</p>
                <p>{reply}</p>
                {signature && <p>{signature}</p>}
              </div>
            )}
          </li>
          {preferences.whatsapp_two_bubbles && (
            <li className="mr-3 space-y-1 rounded-xl rounded-tl-sm border border-border border-s-3 border-s-primary bg-card p-3 text-sm wrap-anywhere text-card-foreground">
              <p>{reply}</p>
              {signature && <p>{signature}</p>}
            </li>
          )}
        </ol>
      </WhatsAppPreviewFrame>
    </section>
  );
}
