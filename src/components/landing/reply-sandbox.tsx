"use client";

import { Check, Copy, MessageCircle } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { assistantTones, type AssistantTone } from "@/types/settings";

const toneLabels = {
  warm: "chaleureux",
  brief: "court",
  polished: "professionnel",
} satisfies Record<AssistantTone, string>;

const replies = {
  warm: "Merci de nous l’avoir dit franchement. Un pain au chocolat rassis et un accueil froid quand vous l’avez signalé, ce n’est pas ce que nous voulons pour notre maison. Passez nous voir quand vous voulez : j’aimerais en parler avec vous et vous offrir le prochain.",
  brief: "Merci pour votre retour sincère. Ce n’est pas le niveau d’exigence que nous visons au fournil ni à l’accueil. Passez nous voir lors de votre prochain passage, nous serions ravis de nous rattraper.",
  polished: "Nous vous remercions d’avoir pris le temps de nous signaler cet incident. La fraîcheur de nos produits et la qualité de l’accueil sont nos priorités. Nous avons fait le point avec l’équipe et espérons regagner votre confiance très vite.",
} satisfies Record<AssistantTone, string>;

const greeting = "Bonjour Julien,";
const author = "Martin";
const bakery = "Boulangerie Maison Durand";
const publishedMessage = "Validé et publié !";
const copiedMessage = "Copié !";

export function ReplySandbox() {
  const [tone, setTone] = useState<AssistantTone>("warm");
  const [published, setPublished] = useState(false);
  const [copyStatus, setCopyStatus] = useState<"copied" | "failed" | null>(null);
  const copyRequest = useRef(0);

  function selectTone(nextTone: AssistantTone) {
    if (nextTone === tone) return;

    copyRequest.current += 1;
    setTone(nextTone);
    setPublished(false);
    setCopyStatus(null);
  }

  async function copyReply() {
    const request = ++copyRequest.current;
    const message = [greeting, replies[tone], `${author}\n${bakery}`].join("\n\n");
    let status: "copied" | "failed";

    try {
      await navigator.clipboard.writeText(message);
      status = "copied";
    } catch {
      status = "failed";
    }

    if (request === copyRequest.current) setCopyStatus(status);
  }

  return (
    <>
      <div className="px-5 pt-5 pb-2 sm:px-6">
        <p className="mb-2 font-semibold">{greeting}</p>
        <div aria-live="polite" aria-atomic="true" className="grid text-sm leading-relaxed sm:text-base">
          {assistantTones.map((option) => (
            <p
              key={option}
              aria-hidden={option !== tone}
              className={`col-start-1 row-start-1 ${option === tone ? "motion-safe:animate-[reply-simulator-reveal_180ms_ease-out]" : "invisible select-none"}`}
            >
              {replies[option]}
            </p>
          ))}
        </div>

        <p className="mt-4 border-t pt-3">
          <strong className="block text-sm font-semibold">{author}</strong>
          <span className="block text-xs leading-relaxed text-muted-foreground">{bakery}</span>
        </p>

        <div role="group" aria-labelledby="reply-tone-label" className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
          <span id="reply-tone-label">Ton :</span>
          {assistantTones.map((option, index) => (
            <span key={option} className="inline-flex items-center gap-2">
              {index > 0 && <span aria-hidden="true">·</span>}
              <button
                type="button"
                aria-pressed={option === tone}
                onClick={() => selectTone(option)}
                className="min-h-11 rounded-sm underline-offset-4 transition-colors hover:text-foreground aria-pressed:font-semibold aria-pressed:text-foreground aria-pressed:underline aria-pressed:decoration-primary aria-pressed:decoration-2"
              >
                {toneLabels[option]}
              </button>
            </span>
          ))}
        </div>
      </div>

      <div className="rounded-b-[calc(var(--landing-frame-radius)-1px)] border-t bg-background/70 px-5 py-4 dark:bg-background/35 sm:px-6">
        <div className="flex flex-wrap gap-2.5">
          <Button
            type="button"
            onClick={() => setPublished(true)}
            aria-describedby="reply-simulator-note"
            className="h-auto min-h-11 grow basis-60 border-2 border-ink px-3 py-2 text-center font-bold whitespace-normal"
          >
            {published ? <Check aria-hidden="true" /> : <MessageCircle aria-hidden="true" />}
            {published ? publishedMessage : "Valider en 1 tap sur WhatsApp"}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={copyReply}
            className="h-auto min-h-11 grow basis-37 border-border bg-transparent px-3 py-2 text-center whitespace-normal dark:border-border dark:bg-transparent dark:hover:bg-muted"
          >
            {copyStatus === "copied" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
            {copyStatus === "copied" ? copiedMessage : "Copier la réponse"}
          </Button>
        </div>
        <p id="reply-simulator-note" className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
          Vous recevez chaque brouillon sur WhatsApp dès la publication de l’avis. Un tap suffit pour publier ou ajuster le texte.
        </p>
        <p role="status" className="sr-only">{published ? publishedMessage : ""}</p>
        <p role="status" className={copyStatus === "failed" ? "mt-2 text-xs text-muted-foreground" : "sr-only"}>
          {copyStatus === "copied" && copiedMessage}
          {copyStatus === "failed" && "Copie indisponible. Vous pouvez sélectionner le texte de la réponse."}
        </p>
      </div>
    </>
  );
}
