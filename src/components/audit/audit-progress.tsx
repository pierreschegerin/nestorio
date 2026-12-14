"use client";

import { Check, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { auditProgressStages, estimateAuditProgress } from "@/lib/audit/progress";
import { cn } from "@/lib/utils";
import { auditPhases, type AuditPhase } from "@/types/audit";

const stepLabels = {
  connecting: "Connexion à la fiche Google Maps",
  scraping: "Récupération et tri des 100 derniers avis",
  analysis: "Analyse sémantique des thématiques par IA",
  finalizing: "Rédaction du diagnostic et des réponses suggérées",
} satisfies Record<AuditPhase, string>;

const stepMessages = {
  connecting: ["Vérification d’un diagnostic existant…", "Connexion à l’établissement sur Google Maps…"],
  scraping: ["Lecture des commentaires clients…", "Tri des avis les plus récents…", "Préparation des commentaires pour l’analyse…"],
  analysis: ["Détection des points forts et irritants…", "Calcul des tendances par rubrique…", "Préparation de réponses adaptées aux avis…"],
  finalizing: ["Mise en forme du diagnostic…", "Rassemblement des résultats…"],
} satisfies Record<AuditPhase, string[]>;

const fillTransition = "motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-linear";

export function AuditProgress({ phase = "connecting", complete = false }: { phase?: AuditPhase; complete?: boolean }) {
  const [estimated, setEstimated] = useState(0);
  const [messageIndex, setMessageIndex] = useState(0);

  useEffect(() => {
    if (complete) return;
    const startedAt = performance.now();
    const timer = window.setInterval(() => {
      const percent = estimateAuditProgress(phase, performance.now() - startedAt);
      setEstimated((previous) => Math.max(previous, percent));
      if (percent === auditProgressStages[phase].cap) window.clearInterval(timer);
    }, 140);
    return () => window.clearInterval(timer);
  }, [phase, complete]);

  useEffect(() => {
    if (complete) return;
    const timer = window.setInterval(() => setMessageIndex((previous) => previous + 1), 3500);
    return () => window.clearInterval(timer);
  }, [complete]);

  const percent = complete ? 100 : Math.max(auditProgressStages[phase].start, estimated);
  const activeStep = complete ? auditPhases.length : auditPhases.indexOf(phase);
  const messages = stepMessages[phase];
  const message = complete ? "Votre diagnostic est prêt." : messages[messageIndex % messages.length];

  return (
    <Card className="gap-5 [--card-spacing:--spacing(5)] sm:[--card-spacing:--spacing(6)]">
      <CardHeader>
        <CardTitle><h2>Votre diagnostic se prépare</h2></CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-sm text-muted-foreground">Progression estimée</span>
            <span className="text-base font-semibold text-brand tabular-nums" aria-hidden="true">{percent}&nbsp;%</span>
          </div>
          <div
            role="progressbar"
            aria-label="Progression estimée de l’audit"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="h-2.5 overflow-hidden rounded-full bg-muted"
          >
            <div className={cn("h-full origin-left rounded-full bg-primary", fillTransition)} style={{ transform: `scaleX(${percent / 100})` }} />
          </div>
          <p key={message} className="min-h-10 text-sm leading-5 text-muted-foreground motion-safe:animate-in motion-safe:fade-in motion-safe:duration-300 sm:min-h-5">
            {message}
          </p>
        </div>

        <p className="sr-only" role="status">{complete ? message : stepLabels[phase]}</p>
        <ol aria-label="Étapes de l’audit">
          {auditPhases.map((step, index) => {
            const done = index < activeStep;
            const current = index === activeStep;
            const nextStep = auditPhases[index + 1];
            const start = auditProgressStages[step].start;
            const fill = nextStep
              ? Math.min(1, Math.max(0, (percent - start) / (auditProgressStages[nextStep].start - start)))
              : 0;

            return (
              <li
                key={step}
                aria-current={current ? "step" : undefined}
                className="relative grid grid-cols-[1.5rem_minmax(0,1fr)] items-start gap-3 pb-4 last:pb-0"
              >
                {nextStep && (
                  <span aria-hidden="true" className="absolute inset-bs-6 inset-be-0 start-3 w-0.5 -translate-x-1/2 overflow-hidden bg-border">
                    <span className={cn("block h-full origin-top bg-success", fillTransition)} style={{ transform: `scaleY(${fill})` }} />
                  </span>
                )}
                <span
                  aria-hidden="true"
                  className={cn(
                    "relative grid size-6 place-items-center rounded-full border bg-card",
                    done && "border-success/30 bg-success/10 text-success",
                    current && "border-brand/40 bg-accent text-brand",
                  )}
                >
                  {done ? <Check className="size-3.5" /> : current
                    ? <LoaderCircle className="size-3.5 motion-safe:animate-spin" />
                    : <span className="size-1.5 rounded-full bg-border" />}
                </span>
                <span className={cn("self-center leading-5", current ? "font-medium" : "text-muted-foreground")}>
                  {done && <span className="sr-only">Terminée. </span>}
                  {stepLabels[step]}
                </span>
              </li>
            );
          })}
        </ol>
        <p className="border-t border-border pt-4 text-xs leading-5 text-muted-foreground">
          L’analyse complète de 100 avis prend généralement 15 à 25 secondes.
        </p>
      </CardContent>
    </Card>
  );
}
