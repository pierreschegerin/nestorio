import type { NormalizedReview } from "@/types/source-ingestion";

export function auditReviewText(content: string) {
  const text = content.replace(/\s+/gu, " ").trim();
  return /^note sans commentaire[.!…]*$/iu.test(text) ? "" : text;
}

export function recentUnansweredReviews(reviews: NormalizedReview[]) {
  const recent = reviews
    .filter((review) => !review.ownerReply && auditReviewText(review.content))
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt) || a.rating - b.rating);

  const selected = new Set([
    ...recent.filter(({ rating }) => rating <= 2).slice(0, 2),
    ...recent.filter(({ rating }) => rating === 3).slice(0, 1),
    ...recent.filter(({ rating }) => rating >= 4).slice(0, 2),
  ]);
  for (const review of recent) {
    if (selected.size === 5) break;
    selected.add(review);
  }
  return recent.filter((review) => selected.has(review));
}

const quoteSegmenter = new Intl.Segmenter("fr", { granularity: "grapheme" });

function normalizeQuote(value: string) {
  return value.normalize("NFC").toLowerCase()
    .replace(/[’‘ʼ]/gu, "'")
    .replace(/[“”«»]/gu, '"')
    .replace(/[‐‑–—]/gu, "-")
    .replace(/\s+/gu, " ");
}

export function findVerifiedAuditQuote(text: string, quote: string): string | null {
  if (!quote || quote.length > 350) return null;
  if (text.includes(quote)) return quote;

  const normalized = normalizeQuote(quote).replace(/^"\s*|\s*"$/g, "").trim();
  if (!normalized) return null;

  // Keep the original offsets so punctuation and spacing come from the review.
  const offsets: Array<{ start: number; end: number }> = [];
  let searchable = "";
  for (const { segment, index } of quoteSegmenter.segment(text)) {
    const folded = normalizeQuote(segment);
    if (folded === " " && searchable.endsWith(" ")) continue;
    searchable += folded;
    for (let unit = 0; unit < folded.length; unit++) {
      offsets.push({ start: index, end: index + segment.length });
    }
  }
  const start = searchable.indexOf(normalized);
  return start === -1 ? null : text.slice(offsets[start].start, offsets[start + normalized.length - 1].end);
}
