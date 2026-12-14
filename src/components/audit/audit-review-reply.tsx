"use client";

import { Check, Copy, Star } from "lucide-react";
import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { AuditReview } from "@/types/audit";

const reviewDate = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "UTC" });

export function AuditReviewReply({ review }: { review: AuditReview }) {
  const id = useId();
  const [reply, setReply] = useState(review.suggestedReply);
  const [copyResult, setCopyResult] = useState<{ text: string; status: "copied" | "failed" }>();
  const copyStatus = copyResult?.text === reply ? copyResult.status : null;
  const [copying, setCopying] = useState(false);

  async function copyReply() {
    setCopying(true);
    try {
      await navigator.clipboard.writeText(reply);
      setCopyResult({ text: reply, status: "copied" });
    } catch {
      setCopyResult({ text: reply, status: "failed" });
    } finally {
      setCopying(false);
    }
  }

  return (
    <Card>
      <CardContent className="grid gap-5 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2">
          <h3 className="font-semibold [overflow-wrap:anywhere]">{review.author}</h3>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Star className="size-3.5 fill-sun text-rating" aria-hidden="true" />{review.rating}/5
            </span>
            <time dateTime={review.publishedAt}>{reviewDate.format(new Date(review.publishedAt))}</time>
          </p>
          <p className="whitespace-pre-line leading-relaxed [overflow-wrap:anywhere]">{review.content}</p>
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <label htmlFor={id} className="font-medium">Réponse proposée <span className="sr-only">à {review.author}</span></label>
          <textarea
            id={id}
            data-slot="textarea"
            className="min-h-28 w-full resize-y rounded-md border border-input bg-background px-3 py-2 leading-relaxed focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
            value={reply}
            onChange={(event) => {
              setReply(event.target.value);
              setCopyResult(undefined);
            }}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" className="min-h-11" disabled={!reply.trim() || copying} onClick={copyReply}>
              {copyStatus === "copied" ? <Check data-icon="inline-start" aria-hidden="true" /> : <Copy data-icon="inline-start" aria-hidden="true" />}
              {copyStatus === "copied" ? "Copié !" : "Copier la réponse"}
            </Button>
            <span role="status" className={copyStatus === "failed" ? "text-xs text-destructive" : "sr-only"}>
              {copyStatus === "failed" ? "Copie indisponible. Sélectionnez le texte pour le copier." : copyStatus === "copied" ? "Copié !" : ""}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
