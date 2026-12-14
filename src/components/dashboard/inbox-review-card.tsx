"use client";

import { Check, Clipboard, ExternalLink, Sparkles, Star } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { requestReviewSuggestion, saveReviewStatus } from "@/lib/review-actions";
import type { InboxReview } from "@/types/dashboard";

import { useWorkspace } from "./workspace-context";

export function InboxReviewCard({
  review,
  pending,
  projectId,
  onCopy,
}: {
  review: InboxReview;
  pending: boolean;
  projectId: string;
  onCopy: (message: string) => void;
}) {
  const router = useRouter();
  const { reload } = useWorkspace();
  const card = useRef<HTMLElement>(null);
  const request = useRef<AbortController | null>(null);
  const edited = useRef(false);
  const [reply, setReply] = useState(review.suggestedReply ?? "");
  const [generating, setGenerating] = useState(false);
  const [generationError, setGenerationError] = useState("");
  const [copying, setCopying] = useState(false);
  const [copyError, setCopyError] = useState("");
  const [showOpenLink, setShowOpenLink] = useState(false);
  const [archiving, startArchiving] = useTransition();
  const [archiveError, setArchiveError] = useState("");
  const { source } = review;
  const destination = source?.url;
  const action = destination && source ? `Copier & Ouvrir ${source.label}` : "Copier la réponse";

  useEffect(() => () => request.current?.abort(), []);

  const generate = useCallback(async () => {
    if (request.current && !request.current.signal.aborted) return;
    const controller = new AbortController();
    request.current = controller;
    setGenerating(true);
    setGenerationError("");
    try {
      const suggestion = await requestReviewSuggestion({
        projectId,
        rating: review.rating,
        content: review.content.slice(0, 8000),
        frustration: review.frustration?.slice(0, 1000),
        featureRequested: review.featureRequested?.slice(0, 1000),
      }, controller.signal);
      if (!controller.signal.aborted && !edited.current) setReply(suggestion);
    } catch (error) {
      if (!controller.signal.aborted) {
        setGenerationError(error instanceof Error ? error.message : "Impossible de préparer la réponse.");
      }
    } finally {
      if (request.current === controller) request.current = null;
      if (!controller.signal.aborted) setGenerating(false);
    }
  }, [projectId, review.rating, review.content, review.frustration, review.featureRequested]);

  useEffect(() => {
    if (!pending || reply || generating || generationError || edited.current || !card.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        observer.disconnect();
        void generate();
      }
    });
    observer.observe(card.current);
    return () => observer.disconnect();
  }, [pending, reply, generating, generationError, generate]);

  async function copyAndOpen() {
    setCopying(true);
    setCopyError("");
    setShowOpenLink(false);
    let tab: Window | null = null;
    try {
      const copy = navigator.clipboard.writeText(reply);
      // Reserve the tab during the click so the browser retains user activation.
      if (destination) {
        tab = window.open("about:blank", "_blank");
        if (tab) tab.opener = null;
      }
      await copy;
    } catch {
      tab?.close();
      setCopyError("La copie a échoué. Sélectionnez le texte pour le copier manuellement.");
      setCopying(false);
      return;
    }

    onCopy(source?.isGoogle && destination
      ? "Réponse copiée ! Collez-la sur Google."
      : "Réponse copiée !");
    if (destination) {
      if (tab && !tab.closed) tab.location.replace(destination);
      else setShowOpenLink(true);
    }
    setCopying(false);
  }

  function archive() {
    setArchiveError("");
    startArchiving(async () => {
      try {
        await saveReviewStatus(review.id, "done");
        reload();
        startArchiving(() => router.refresh());
      } catch {
        setArchiveError("L’avis n’a pas pu être marqué comme répondu. Réessayez.");
      }
    });
  }

  return (
    <article ref={card} className="space-y-3 rounded-xl border border-border bg-card p-3.5 sm:p-5">
      <header className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <div className="min-w-0">
          <h2 className="text-base wrap-anywhere">{review.firstName}</h2>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="inline-flex items-center gap-0.5" aria-label={`Note de ${review.rating} sur 5 étoiles`}>
              {Array.from({ length: 5 }, (_, index) => (
                <Star key={index} aria-hidden="true" className={`size-3.5 ${index < review.rating ? "fill-sun text-rating" : "text-muted-foreground"}`} />
              ))}
            </span>
            {source && <span className="text-xs text-muted-foreground">{source.label}</span>}
          </div>
        </div>
        {review.date ? (
          <time dateTime={review.date} className="text-xs text-muted-foreground first-letter:uppercase">{review.relativeDate}</time>
        ) : (
          <span className="text-xs text-muted-foreground">{review.relativeDate}</span>
        )}
      </header>

      <p className="text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap">{review.content}</p>

      {pending ? (
        <>
          <label className="grid gap-2 rounded-lg bg-muted p-2.5 text-sm font-medium sm:p-3">
            <span className="flex items-center gap-2">
              <Sparkles aria-hidden="true" className="size-4 text-brand" />
              Brouillon de réponse
              {generating && <span role="status" className="text-xs font-normal text-muted-foreground">Rédaction IA…</span>}
            </span>
            <textarea
              aria-label="Brouillon de réponse"
              value={reply}
              onChange={(event) => {
                edited.current = true;
                setReply(event.target.value);
              }}
              placeholder="Rédigez ou modifiez votre réponse…"
              rows={3}
              className="min-h-24 w-full resize-y rounded-md border border-border bg-card p-2.5 text-base leading-relaxed font-normal focus-visible:outline-2 focus-visible:outline-ring sm:text-sm"
            />
          </label>
          {generationError && (
            <div className="flex flex-wrap items-center gap-x-2 text-sm">
              <p role="status" className="text-muted-foreground">{generationError}</p>
              <Button variant="link" className="min-h-11 px-1" onClick={() => {
                edited.current = false;
                void generate();
              }}>Relancer la rédaction IA</Button>
            </div>
          )}
          <Button className="min-h-12 w-full" disabled={!reply.trim() || copying} onClick={copyAndOpen}>
            <Clipboard aria-hidden="true" />
            {action}
          </Button>
          {showOpenLink && destination && (
            <a href={destination} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center justify-center gap-2 text-sm font-medium text-brand underline">
              Ouvrir {source?.label} <ExternalLink aria-hidden="true" className="size-4" />
            </a>
          )}
          {copyError && <p role="alert" className="text-sm text-destructive">{copyError}</p>}
          <div className="flex justify-center">
            <Button variant="ghost" className="min-h-11 text-muted-foreground" disabled={archiving} onClick={archive}>
              <Check aria-hidden="true" />
              {archiving ? "Enregistrement…" : "Marquer comme répondu"}
            </Button>
          </div>
          {archiveError && <p role="alert" className="text-sm text-destructive">{archiveError}</p>}
        </>
      ) : (
        <div className="space-y-1 rounded-lg bg-muted p-3 text-sm">
          <p className="font-medium">{review.ownerReply ? "Réponse publiée" : review.status === "ignored" ? "Avis ignoré" : "Marqué comme répondu"}</p>
          {review.ownerReply && <p className="leading-relaxed wrap-anywhere whitespace-pre-wrap">{review.ownerReply}</p>}
        </div>
      )}
    </article>
  );
}
