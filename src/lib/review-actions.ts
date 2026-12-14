import { createClient } from "@/lib/supabase/client";
import type { ReviewStatus, ReviewSuggestionInput } from "@/types/dashboard";

export async function requestReviewSuggestion(input: ReviewSuggestionInput, signal: AbortSignal) {
  const response = await fetch("/api/reviews/suggest-reply", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
    signal,
  });
  const result = await response.json() as {
    reply?: string;
    error?: string | { message?: string };
  };
  if (!response.ok || !result.reply?.trim()) {
    const message = typeof result.error === "string" ? result.error : result.error?.message;
    throw new Error(message ?? "Impossible de préparer la réponse.");
  }
  return result.reply;
}

export async function saveReviewStatus(reviewId: string, status: ReviewStatus) {
  const { data, error } = await createClient()
    .from("reviews")
    .update({ status })
    .eq("id", reviewId)
    .select("id")
    .single();

  if (error || !data) throw new Error("Le statut n’a pas pu être enregistré. Réessayez.");
}
