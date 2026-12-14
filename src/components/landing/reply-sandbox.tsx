"use client";

import { Check, Copy, Star } from "lucide-react";
import { useState } from "react";

import { PlatformLogo } from "@/components/platform-logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { WhatsAppPreviewFrame } from "@/components/whatsapp-preview-frame";
import { assistantTones, type AssistantTone } from "@/types/settings";

const review = "Le serveur est cordial par contre les délais de service sont extrêmement long.";
const reviewSource = "https://restaurant-italien.restaurants-de-france.fr/f/quindici-trattoria-6284042/#avis-google-62350644";

const demoToneLabels = {
  warm: "Chaleureux",
  brief: "Court",
  polished: "Professionnel",
} satisfies Record<AssistantTone, string>;

// Generated with Nestorio and edited for the demo so tone changes are instant.
const replies = {
  warm: "Merci pour votre mot sur notre accueil ! Ça nous fait plaisir que vous ayez apprécié l’équipe en salle, et nous sommes désolés de vous avoir fait attendre.",
  brief: "Merci pour votre retour sur l’accueil. Désolé pour l’attente.",
  polished: "Bonjour, veuillez accepter nos excuses pour le délai constaté lors de votre repas. Nous vous remercions pour votre compliment concernant l’accueil de notre équipe en salle et espérons avoir le plaisir de vous recevoir à nouveau.",
} satisfies Record<AssistantTone, string>;

function ExampleReply({ reply }: { reply: string }) {
  const [copyStatus, setCopyStatus] = useState<"copied" | "failed" | null>(null);

  async function copyReply() {
    try {
      await navigator.clipboard.writeText(reply);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("failed");
    }
  }

  return (
    <>
      <WhatsAppPreviewFrame subtitle="Aperçu WhatsApp">
        <div className="mr-3 space-y-1.5 rounded-xl rounded-tl-sm border border-border border-s-3 border-s-primary bg-card p-3 text-card-foreground sm:p-4">
          <p className="text-xs font-semibold">Réponse suggérée par Nestorio</p>
          <p className="select-text text-sm leading-relaxed">{reply}</p>
        </div>
      </WhatsAppPreviewFrame>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <Button type="button" variant="outline" className="min-h-11 px-3" onClick={copyReply}>
          {copyStatus === "copied" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          Copier l’exemple
        </Button>
        <p role="status" className={copyStatus === "failed" ? "text-xs text-destructive" : "text-xs text-success"}>
          {copyStatus === "copied" && "Exemple copié."}
          {copyStatus === "failed" && "Copie indisponible. Vous pouvez sélectionner le texte."}
        </p>
      </div>
    </>
  );
}

export function ReplySandbox() {
  return (
    <Card>
      <CardContent>
        <Tabs defaultValue="warm" className="sandbox-grid">
          <figure className="min-w-0 rounded-xl border border-border bg-background p-3.5 sm:p-4">
            <figcaption className="mb-3 flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <PlatformLogo platform="google" className="size-4" />
              Extrait d’un avis Google
            </figcaption>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold text-foreground">JL</span>
              <div className="mr-auto">
                <p className="font-semibold">Jérome Laurence</p>
                <p className="text-xs text-muted-foreground">Restaurant italien · Paris</p>
              </div>
              <span role="img" aria-label="3 étoiles sur 5" className="inline-flex gap-0.5">
                {Array.from({ length: 5 }, (_, index) => (
                  <Star key={index} aria-hidden="true" className={index < 3 ? "size-4 fill-sun text-rating" : "size-4 text-muted-foreground"} />
                ))}
              </span>
            </div>
            <blockquote cite={reviewSource} className="text-sm leading-relaxed">« {review} »</blockquote>
            <a href={reviewSource} className="mt-2 inline-flex min-h-11 items-center text-xs text-muted-foreground underline underline-offset-4">
              Lire l’avis d’origine
            </a>
          </figure>
          <div className="min-w-0 space-y-3">
            <div>
              <p id="demo-tone-label" className="text-sm font-semibold">Ton de la réponse</p>
              <TabsList variant="line" aria-labelledby="demo-tone-label" activateOnFocus className="grid w-full grid-cols-3 border-b border-border px-0 pt-0 pb-1 group-data-horizontal/tabs:h-auto">
                {assistantTones.map((tone) => (
                  <TabsTrigger key={tone} value={tone} className="h-full min-h-11 px-1 text-xs leading-tight whitespace-normal focus-visible:border-transparent focus-visible:ring-0 data-active:font-semibold dark:after:bg-primary">
                    {demoToneLabels[tone]}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>
            {assistantTones.map((tone) => (
              <TabsContent key={tone} value={tone} className="min-w-0 rounded-2xl focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2">
                <ExampleReply reply={replies[tone]} />
              </TabsContent>
            ))}
          </div>
        </Tabs>
      </CardContent>
    </Card>
  );
}
