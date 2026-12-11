"use client";

import { AlertTriangle, ChevronLeft, ChevronRight, Globe, Star, Trash2 } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";

import { ReplyStudio } from "./reply-studio";
import { useWorkspace } from "./workspace-context";
import { Badge } from "@/components/ui/badge";
import { PlatformLogo } from "@/components/platform-logo";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
} from "@/components/ui/table";
import type { DashboardSource, EnrichedReview, ReviewSentiment } from "@/types/dashboard";
import { getCategoryLabel } from "@/lib/constants/taxonomy";
import { createClient } from "@/lib/supabase/client";
import type { ReviewStatus } from "@/types/dashboard";

interface ReviewFeedProps {
  reviews: EnrichedReview[];
  totalReviews: number;
  sources: DashboardSource[];
  projectId?: string;
  initialReview?: string;
}

const sentimentLabels: Record<ReviewSentiment, string> = {
  positive: "Positif",
  neutral: "Neutre",
  negative: "Négatif",
};

const sentimentClasses: Record<ReviewSentiment, string> = {
  positive: "border-success/25 bg-success/10 text-success",
  neutral: "border-border bg-muted text-foreground",
  negative: "border-destructive/25 bg-destructive/10 text-destructive",
};

function StarRating({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`Note : ${rating} sur 5 étoiles`}>
      {Array.from({ length: 5 }, (_, index) => (
        <Star
          key={index}
          aria-hidden="true"
          className={`size-3.5 ${index < rating ? "fill-warning text-warning" : "text-border"}`}
        />
      ))}
    </span>
  );
}

function SentimentBadge({ sentiment }: { sentiment?: ReviewSentiment }) {
  if (!sentiment) {
    return <Badge variant="outline" aria-label="Sentiment : analyse en attente">En attente</Badge>;
  }
  return (
    <Badge variant="outline" className={sentimentClasses[sentiment]} aria-label={`Sentiment : ${sentimentLabels[sentiment]}`}>
      {sentimentLabels[sentiment]}
    </Badge>
  );
}

function formatDate(value: string | null): string {
  if (!value) return "Date inconnue";
  if (!Number.isFinite(Date.parse(value))) return "Date inconnue";
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone:"Europe/Paris" }).format(new Date(value));
}

function highlightEvidence(content: string, evidence: string[]) {
  const matches = evidence
    .map((quote) => ({ quote, index: content.toLocaleLowerCase().indexOf(quote.toLocaleLowerCase()) }))
    .filter((match) => match.index >= 0)
    .sort((left, right) => left.index - right.index);
  const nodes: ReactNode[] = [];
  let cursor = 0;

  for (const [index, match] of matches.entries()) {
    if (match.index < cursor) continue;
    nodes.push(content.slice(cursor, match.index));
    nodes.push(
      <mark key={`${match.index}-${index}`} className="rounded bg-warning/15 px-0.5 text-warning decoration-warning/40">
        {content.slice(match.index, match.index + match.quote.length)}
      </mark>,
    );
    cursor = match.index + match.quote.length;
  }
  nodes.push(content.slice(cursor));
  return nodes;
}

function sourceLabel(source?: DashboardSource): string {
  if (!source) return "Source inconnue";
  return {
    trustpilot: "Trustpilot",
    google: "Google Business",
    appstore: "App Store",
    pagesjaunes: "Pages Jaunes",
    avis_verifies: "Avis Vérifiés",
  }[source.platform];
}

function SourceBadge({ source }: { source?: DashboardSource }) {
  const label = sourceLabel(source);
  const color = source?.platform === "trustpilot"
    ? "border-success/25 bg-success/10 text-success"
    : source?.platform === "google"
      ? "border-primary/25 bg-accent text-primary"
      : "border-border bg-muted text-foreground";

  return (
    <Badge variant="outline" className={`gap-1.5 ${color}`}>
      {source ? (
        <PlatformLogo platform={source.platform} className="size-3.5" />
      ) : (
        <Globe aria-hidden="true" className="size-3.5" />
      )}
      {label}
    </Badge>
  );
}

export function ReviewFeed({ reviews, totalReviews, sources, projectId, initialReview }: ReviewFeedProps) {
  const {reload,compact}=useWorkspace();
  const [pendingStatus,setPendingStatus]=useState<string|null>(null);
  const reviewItems=reviews;
  const [selectedId,setSelectedId]=useState(initialReview??null);
  const position=reviews.findIndex(r=>r.id===selectedId);
  const selectedIndex=position<0?null:position;
  const [statusError, setStatusError] = useState<string | null>(null);
  const [clearingReviews, setClearingReviews] = useState(false);
  const [clearError, setClearError] = useState<string | null>(null);
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const reviewCount = reviewItems.length;
  const selectedReview = selectedIndex === null ? null : reviewItems[selectedIndex] ?? null;
  const selectedSource = selectedReview ? sources.find((source) => source.id === selectedReview.source_id) : undefined;

  function openReview(index: number) {
    setStatusError(null);
    setSelectedId(reviewItems[index]?.id??null);
  }

  async function updateStatus(reviewId: string, status: ReviewStatus) {
    if (pendingStatus) return;
    setStatusError(null);setPendingStatus(reviewId);
    try {
      const {data,error}=await createClient().from("reviews").update({status}).eq("id",reviewId).select("id").single();
      if (error || !data) throw new Error();
      reload();router.refresh();
    } catch {setStatusError("Le statut n’a pas pu être enregistré. Réessayez.");}
    finally {setPendingStatus(null);}
  }

  async function clearReviews() {
    if (!projectId || !window.confirm("Supprimer tous les avis et leurs analyses pour ce projet ? Cette action est irréversible.")) return;
    setClearingReviews(true); setClearError(null);
    try {
      const response = await fetch(`/api/reviews?project_id=${encodeURIComponent(projectId)}`, { method: "DELETE" });
      const result = await response.json() as { success?: boolean; error?: { message?: string } };
      if (!response.ok || !result.success) throw new Error(result.error?.message ?? "Impossible de supprimer les avis.");
      reload(); setSelectedId(null); router.refresh();
    } catch (error) {
      setClearError(error instanceof Error ? error.message : "Impossible de supprimer les avis.");
    } finally { setClearingReviews(false); }
  }

  useEffect(() => {
    if (selectedIndex === null) return;

    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;

      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key.toLowerCase() === "j") {
        event.preventDefault();
        setSelectedId(reviewItems[Math.min(reviewCount-1,(selectedIndex??0)+1)]?.id??null);
      } else if (event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSelectedId(reviewItems[Math.max(0,(selectedIndex??0)-1)]?.id??null);
            }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedIndex, reviewCount, reviewItems]);

  const selectedEvidence = selectedReview?.analysis?.themes?.map((theme) => theme.evidence).filter(Boolean) ?? [];

  return (
    <section aria-labelledby="review-feed-heading" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="review-feed-heading" className="text-xl font-semibold tracking-tight text-foreground">Fil des avis</h2>
          <p className="mt-1 text-sm text-muted-foreground">Frustrations, opportunités et retours de vos clients.</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="bg-card">{reviewCount} avis</Badge>
          <Button type="button" variant="outline" size="sm" disabled={!projectId || totalReviews === 0 || clearingReviews} onClick={() => void clearReviews()} className="border-destructive/25 text-destructive hover:bg-destructive/10"><Trash2 className="size-3.5" />{clearingReviews ? "Suppression…" : "Vider les avis"}</Button>
        </div>
      </div>

      {clearError && <p role="alert" className="rounded-lg border border-destructive/25 bg-destructive/10 px-3 py-2 text-sm text-destructive">{clearError}</p>}

      <div className="overflow-hidden rounded-lg border border-border/80 bg-card shadow-sm">
        <Table>
          <TableBody>
            {reviewItems.length > 0 ? reviewItems.map((review, index) => {
              const frustration = review.analysis?.key_frustration?.trim();
              const opportunity = review.analysis?.feature_requested?.trim();
              return (
                <motion.tr
                  key={review.id}
                  tabIndex={0}
                  aria-label={`Ouvrir l’avis de ${review.author || "auteur anonyme"}, noté ${review.rating} sur 5`}
                  onClick={() => openReview(index)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      openReview(index);
                    }
                  }}
                  initial={false}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, delay: reduceMotion ? 0 : Math.min(index * 0.02, 0.2) }}
                  className={`cursor-pointer transition-colors duration-150 focus-visible:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${selectedIndex === index ? "bg-background" : "hover:bg-background/70"}`}
                >
                  <TableCell className={`w-full whitespace-normal px-4 ${compact ? "py-1.5" : "py-3"}`}>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold text-foreground">
                      {frustration && <span><span className="mr-1 text-destructive">Frustration</span>{frustration}</span>}
                      {opportunity && <span><span className="mr-1 text-primary">Opportunité</span>{opportunity}</span>}
                      {!frustration && !opportunity && <span>{review.title || "Avis client"}</span>}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px]">
                      <span className={`max-w-xl flex-1 text-muted-foreground ${compact ? "truncate" : "line-clamp-2 whitespace-normal"}`}>{review.content || "Aucun texte fourni."}</span>
                      <StarRating rating={review.rating} />
                      <SentimentBadge sentiment={review.analysis?.sentiment} />
                      <select
                        aria-label={`Statut de l’avis de ${review.author || "auteur anonyme"}`}
                        disabled={!!pendingStatus} value={review.status ?? "to_do"}
                        onClick={(event) => event.stopPropagation()}
                        onKeyDown={(event) => event.stopPropagation()}
                        onChange={(event) => { event.stopPropagation(); void updateStatus(review.id, event.target.value as ReviewStatus); }}
                        className="h-7 rounded-md border border-border bg-card px-2 text-xs font-medium text-foreground outline-none focus:ring-2 focus:ring-ring/20"
                      >
                        <option value="to_do">À traiter</option><option value="in_progress">En cours</option><option value="done">Résolu</option><option value="ignored">Ignoré</option>
                      </select>
                      <span className="flex flex-wrap gap-1.5">
                        {review.analysis?.themes?.length
                          ? review.analysis.themes.map((theme,i) => <Badge key={`${theme.category_id}-${theme.subtheme}-${i}`} variant="secondary" className="font-normal">{getCategoryLabel(theme.category_id)}</Badge>)
                          : [...new Set(review.analysis?.topics)].map((topic) => <Badge key={topic} variant="secondary" className="font-normal">{getCategoryLabel(topic)}</Badge>)}
                      </span>
                    </div>
                  </TableCell>
                </motion.tr>
              );
            }) : (
              <tr>
                <TableCell className="h-28 text-center text-sm text-muted-foreground">Aucun avis ne correspond aux filtres.</TableCell>
              </tr>
            )}
          </TableBody>
        </Table>
      </div>
      {statusError && <p role="alert" className="text-sm text-destructive">{statusError}</p>}

      <Sheet open={selectedReview !== null} onOpenChange={(open) => { if (!open) {
        setSelectedId(null);
        const url=new URL(window.location.href);
        if (url.searchParams.has("review")) {url.searchParams.delete("review");window.history.replaceState(null,"",url);}
      } }}>
        <SheetContent side="right" className="gap-0 overflow-hidden data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
          {selectedReview && (
            <>
              <SheetHeader className="border-b border-border px-6 py-5">
                <p className="text-xs font-medium uppercase tracking-wide text-primary">Inspection de l’avis</p>
                <SheetTitle className="pr-8 text-xl font-semibold text-foreground">
                  {selectedReview.title || selectedReview.analysis?.key_frustration || "Avis client"}
                </SheetTitle>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <SheetDescription>{selectedReview.author || "Auteur anonyme"}</SheetDescription>
                  <StarRating rating={selectedReview.rating} />
                  <SourceBadge source={selectedSource} />
                  <span className="text-xs text-muted-foreground">{formatDate(selectedReview.published_at ?? selectedReview.created_at ?? null)}</span>
                </div>
              </SheetHeader>

              <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-5">
                <section aria-label="Avis complet" className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-sm font-semibold text-foreground">Avis complet</h3>
                    <StarRating rating={selectedReview.rating} />
                  </div>
                  <p className="whitespace-pre-wrap rounded-xl bg-background p-4 text-sm leading-7 text-foreground">
                    {selectedReview.content ? highlightEvidence(selectedReview.content, selectedEvidence) : "Aucun texte fourni."}
                  </p>
                </section>

                <label className="flex items-center justify-between gap-2 text-sm font-medium">Statut de traitement<select disabled={!!pendingStatus} className="rounded-md border bg-card px-2 py-1.5" value={selectedReview.status} onChange={e=>void updateStatus(selectedReview.id,e.target.value as ReviewStatus)}><option value="to_do">À traiter</option><option value="in_progress">En cours</option><option value="done">Résolu</option><option value="ignored">Ignoré</option></select></label>
                {statusError&&<p role="alert" className="text-destructive">{statusError}</p>}
                <ReplyStudio key={selectedReview.id} review={selectedReview} projectId={projectId}/>
              <section aria-labelledby="review-analysis-heading" className="space-y-3 border-t py-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 id="review-analysis-heading" className="text-sm font-semibold text-foreground">Analyse IA</h3>
                    <SentimentBadge sentiment={selectedReview.analysis?.sentiment} />
                  </div>
                  {selectedReview.analysis ? (
                    <>
                      {((selectedReview.analysis.confidence ?? selectedReview.analysis.score) < 0.6) && (
                        <div role="status" className="space-y-2 rounded-lg border border-warning/25 bg-warning/10 px-3 py-2.5">
                          <div className="flex items-center justify-between gap-2 text-xs text-warning">
                            <span className="inline-flex items-center gap-1.5 font-medium"><AlertTriangle aria-hidden="true" className="size-3.5" />Confiance faible</span>
                            <span className="font-semibold tabular-nums">{Math.round((selectedReview.analysis.confidence ?? selectedReview.analysis.score) * 100)}%</span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-warning/20"><div className="h-full rounded-full bg-warning" style={{ width: `${Math.max(0, Math.min(100, (selectedReview.analysis.confidence ?? selectedReview.analysis.score) * 100))}%` }} /></div>
                        </div>
                      )}
                      {(selectedReview.analysis.themes?.length || selectedReview.analysis.topics?.length || 0) > 0 && (
                        <div>
                          <p className="mb-2 text-xs font-medium text-muted-foreground">Thèmes</p>
                          <div className="flex flex-wrap gap-1.5">
                            {selectedReview.analysis.themes?.length
                              ? selectedReview.analysis.themes.map((theme,i) => <Badge key={`${theme.category_id}-${theme.subtheme}-${i}`} variant="secondary" title={`${theme.subtheme} · ${theme.sentiment}`}>{getCategoryLabel(theme.category_id)}</Badge>)
                              : [...new Set(selectedReview.analysis.topics??[])].map((topic) => <Badge key={topic} variant="secondary">{getCategoryLabel(topic)}</Badge>)}
                          </div>
                        </div>
                      )}
                      {(selectedReview.analysis.intent || selectedReview.analysis.emotion || selectedReview.analysis.urgency || selectedReview.analysis.severity !== undefined || selectedReview.analysis.actionability) && (
                        <dl className="grid grid-cols-2 gap-3 border-t border-border pt-4 text-sm">
                          {selectedReview.analysis.intent && <div><dt className="text-xs text-muted-foreground">Intention</dt><dd className="mt-1"><Badge variant="outline" className="border-primary/25 bg-accent text-primary">{({ complaint: "Réclamation", praise: "Éloge", suggestion: "Suggestion", question: "Question", churn_risk: "Risque de départ", comparison: "Comparaison" } as Record<string, string>)[selectedReview.analysis.intent] ?? selectedReview.analysis.intent}</Badge></dd></div>}
                          {selectedReview.analysis.emotion && <div><dt className="text-xs text-muted-foreground">Émotion</dt><dd className="mt-1 font-medium text-foreground">{{joy:"Joie",satisfaction:"Satisfaction",disappointment:"Déception",frustration:"Frustration",anger:"Colère",neutral:"Neutre"}[selectedReview.analysis.emotion]}</dd></div>}
                          {selectedReview.analysis.urgency && <div><dt className="text-xs text-muted-foreground">Urgence</dt><dd className="mt-1 font-medium text-foreground">{{low:"Faible",medium:"Modérée",high:"Élevée"}[selectedReview.analysis.urgency]}</dd></div>}
                          {selectedReview.analysis.severity !== undefined && <div><dt className="text-xs text-muted-foreground">Sévérité</dt><dd className="mt-1"><Badge variant="outline" className={selectedReview.analysis.severity >= 3 ? "border-destructive/25 bg-destructive/10 text-destructive" : "border-warning/25 bg-warning/10 text-warning"}>{selectedReview.analysis.severity}/4</Badge></dd></div>}
                          {selectedReview.analysis.actionability && <div><dt className="text-xs text-muted-foreground">Action</dt><dd className="mt-1 font-medium text-foreground">{{fix_issue:"Corriger",improve:"Améliorer",maintain:"Maintenir",none:"Aucune"}[selectedReview.analysis.actionability]}</dd></div>}
                        </dl>
                      )}
                      {selectedReview.analysis.key_frustration && (
                        <div><p className="text-xs font-medium text-muted-foreground">Frustration clé</p><p className="mt-1 text-sm text-foreground">{selectedReview.analysis.key_frustration}</p></div>
                      )}
                      {selectedReview.analysis.feature_requested && (
                        <div><p className="text-xs font-medium text-muted-foreground">Opportunité demandée</p><p className="mt-1 text-sm text-foreground">{selectedReview.analysis.feature_requested}</p></div>
                      )}
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">L’analyse de cet avis est en attente.</p>
                  )}
              </section>

              </div>
              <SheetFooter className="flex-row justify-between border-t border-border bg-card px-6 py-4">
                <Button
                  type="button"
                  variant="outline"
                  disabled={selectedIndex === null || selectedIndex <= 0}
                  onClick={() => setSelectedId(reviewItems[Math.max(0,(selectedIndex??0)-1)]?.id??null)}
                >
                  <ChevronLeft aria-hidden="true" /> Précédent
                </Button>
                <span className="self-center text-xs text-muted-foreground">{(selectedIndex ?? 0) + 1} / {reviewItems.length}</span>
                <Button
                  type="button"
                  variant="outline"
                  disabled={selectedIndex === null || selectedIndex >= reviewItems.length - 1}
                  onClick={() => setSelectedId(reviewItems[Math.min(reviewCount-1,(selectedIndex??0)+1)]?.id??null)}
                >
                  Suivant <ChevronRight aria-hidden="true" />
                </Button>
              </SheetFooter>
            </>
          )}
        </SheetContent>
      </Sheet>
    </section>
  );
}
