"use client";

import { Check, CircleCheck, Inbox, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { InboxReview } from "@/types/dashboard";

import { InboxReviewCard } from "./inbox-review-card";

const pageSize = 20;
const number = new Intl.NumberFormat("fr-FR");
const needsReply = (review: InboxReview) =>
  !review.ownerReply && (review.status === "to_do" || review.status === "in_progress");

export function ReviewInbox({ reviews, projectId, alerts = false }: { reviews: InboxReview[]; projectId: string; alerts?: boolean }) {
  const [filter, setFilter] = useState("all");
  const [limit, setLimit] = useState(pageSize);
  const [toast, setToast] = useState<{ message: string } | null>(null);
  const pending = reviews.filter(needsReply);
  const filtered = !alerts && filter === "pending" ? pending : reviews;

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 6_000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const feed = (
    <div className="space-y-3">
      {filtered.length ? (
        <ul className="grid gap-3">
          {filtered.slice(0, limit).map((review) => (
            <li key={review.id} className="min-w-0">
              <InboxReviewCard
                review={review}
                pending={needsReply(review)}
                projectId={projectId}
                onCopy={(message) => setToast({ message })}
              />
            </li>
          ))}
        </ul>
      ) : (
        <div className="grid justify-items-center gap-2 rounded-xl border border-dashed border-border bg-card px-4 py-8 text-center">
          {alerts || reviews.length ? (
            <>
              <CircleCheck aria-hidden="true" className="size-7 text-success" />
              <p className="font-semibold">Vous êtes à jour !</p>
              <p className="text-muted-foreground">{alerts ? "Aucun avis critique à traiter." : "Aucun avis en attente de réponse."}</p>
            </>
          ) : (
            <>
              <Inbox aria-hidden="true" className="size-7 text-muted-foreground" />
              <p className="font-semibold">Aucun avis reçu pour le moment.</p>
              <Link className="font-medium text-brand underline underline-offset-4" href={`/dashboard/sources?${new URLSearchParams({ projectId })}`}>
                Gérer les sources
              </Link>
            </>
          )}
        </div>
      )}
      {filtered.length > limit && (
        <Button className="min-h-11 w-full" variant="outline" onClick={() => setLimit((value) => value + pageSize)}>Afficher plus d’avis</Button>
      )}
    </div>
  );

  return (
    <>
      {alerts ? feed : (
        <Tabs value={filter} onValueChange={(value) => { setFilter(value); setLimit(pageSize); }} className="min-w-0 gap-4">
          <TabsList aria-label="Filtrer les avis" className="grid min-h-12 w-full grid-cols-2">
            <TabsTrigger value="all" className="font-semibold">Tous les avis</TabsTrigger>
            <TabsTrigger value="pending" className="font-semibold">À répondre ({number.format(pending.length)})</TabsTrigger>
          </TabsList>
          <TabsContent value={filter}>{feed}</TabsContent>
        </Tabs>
      )}

      <div role="status" aria-live="polite">
        {toast && (
          <div className="fixed inset-x-4 top-4 z-50 mx-auto flex max-w-sm items-center gap-2 rounded-xl border border-success/30 bg-card px-3 py-2 text-sm font-medium shadow-lg lg:top-auto lg:bottom-5">
            <Check aria-hidden="true" className="size-5 shrink-0 text-success" />
            <span className="flex-1">{toast.message}</span>
            <Button variant="ghost" size="icon" aria-label="Fermer la notification" onClick={() => setToast(null)}>
              <X aria-hidden="true" />
            </Button>
          </div>
        )}
      </div>
    </>
  );
}
