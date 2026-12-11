"use client";
import { useEffect, useRef, useState } from "react";
import { Check, Clipboard, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { EnrichedReview } from "@/types/dashboard";
import { tones } from "@/lib/constants/demo";

export function ReplyStudio({
  review,
  projectId,
}: {
  review: EnrichedReview;
  projectId?: string;
}) {
  const [tone, setTone] = useState<(typeof tones)[number]>("Professionnel");
  const [reply, setReply] = useState(""),
    [error, setError] = useState("");
  const [busy, setBusy] = useState(false),
    [copied, setCopied] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  async function generate() {
    controller.current?.abort();
    const request = new AbortController();
    controller.current = request;
    setError("");
    setCopied(false);
    setBusy(true);
    try {
      const res = await fetch("/api/reviews/suggest-reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: request.signal,
        body: JSON.stringify({
          projectId,
          tone,
          rating: review.rating,
          content: review.content || review.title || "Avis sans texte",
          frustration: review.analysis?.key_frustration,
          featureRequested: review.analysis?.feature_requested,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.reply)
        throw new Error(data.error || "Génération impossible.");
      setReply(data.reply);
    } catch (e) {
      if (!request.signal.aborted)
        setError(e instanceof Error ? e.message : "Erreur de génération.");
    } finally {
      if (!request.signal.aborted) setBusy(false);
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(reply);
      setCopied(true);
      setError("");
    } catch {
      setError(
        "Copie indisponible. Sélectionnez le texte et copiez-le au clavier.",
      );
    }
  }
  return (
    <section className="space-y-3 rounded-xl border bg-muted/40 p-4">
      <h3 className="flex items-center gap-2 text-sm">
        <Sparkles size={16} />
        Studio de réponse IA
      </h3>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <label className="grid gap-1 text-xs text-muted-foreground">
          Ton de la réponse
          <select
            value={tone}
            disabled={busy}
            onChange={(e) => setTone(e.target.value as typeof tone)}
            className="rounded border bg-card p-2 text-foreground"
          >
            {tones.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <Button onClick={generate} disabled={busy} size="sm">
          {busy ? "Rédaction…" : "Générer une réponse"}
        </Button>
      </div>
      <textarea
        aria-label="Brouillon de réponse"
        placeholder="Rédigez une réponse ou générez un premier brouillon…"
        value={reply}
        onChange={(e) => {
          setReply(e.target.value);
          setCopied(false);
        }}
        rows={5}
        className="w-full rounded-md border bg-card p-3 text-sm"
      />
      <div className="flex items-center justify-between gap-2">
        <small className="text-muted-foreground">
          Relisez avant publication.
        </small>
        <Button variant="outline" size="sm" disabled={!reply} onClick={copy}>
          {copied ? <Check /> : <Clipboard />}
          {copied ? "Copié" : "Copier"}
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}
