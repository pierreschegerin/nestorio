export interface SourceConnector {
  id: string;
  name: string;
  icon: string;
  serpQuery: (userQuery: string) => string;
  apifyActorId: string;
  buildApifyInput: (targetUrlOrQuery: string) => Record<string, unknown>;
  normalizeOutput: (item: unknown) => { external_id: string; author: string; rating: number; text: string; date: string; source: string };
  enabled: boolean;
}

function normalizeItem(item: unknown, source: string) {
  const row = item && typeof item === "object" ? item as Record<string, unknown> : {};
  const externalId = row.reviewId ?? row.id ?? row.url ?? "";
  const author = [row.author, row.authorName, row.reviewerName, (row.author as Record<string, unknown> | undefined)?.userName, (row.author as Record<string, unknown> | undefined)?.name, (row.reviewer as Record<string, unknown> | undefined)?.name]
    .find((value): value is string => typeof value === "string") ?? "Anonyme";
  const ratingValue = row.rating ?? row.stars ?? row.starRating ?? row.reviewRating;
  const textValue = row.text ?? row.reviewText ?? row.reviewBody ?? row.content ?? row.comment;
  const dateValue = row.publishedAt ?? row.publishedDate ?? row.reviewDate ?? row.createdDate ?? row.date ?? row.createdAt;
  return {
    external_id: String(externalId),
    author,
    rating: typeof ratingValue === "number" ? ratingValue : Number(ratingValue),
    text: typeof textValue === "string" ? textValue.trim() : "",
    date: typeof dateValue === "string" || typeof dateValue === "number" ? String(dateValue) : "",
    source,
  };
}

export const sourceConnectors: SourceConnector[] = [
  {
    id: "google_maps", name: "Google Maps", icon: "MapPin", serpQuery: (query) => `${query} google maps`,
    apifyActorId: "compass/crawler-google-places",
    buildApifyInput: (targetUrlOrQuery: string) => ({
    // Si c'est une URL, on utilise startUrls, sinon searchStringsArray
    searchStringsArray: targetUrlOrQuery.startsWith('http') ? undefined : [targetUrlOrQuery],
    startUrls: targetUrlOrQuery.startsWith('http') ? [{ url: targetUrlOrQuery }] : undefined,
    
    // Paramètres clés pour extraire les avis
    maxReviews: 10,
    reviewsSort: 'newest',
    language: 'fr',
    
    // FORCER l'extraction complète des avis sur la fiche
    personalData: true,
    scrapeReviewerName: true,
    scrapeReviewerUrl: false,
    scrapeResponseFromOwner: false,
    
    // Empêcher l'Actor de s'arrêter au résumé de la fiche
    oneReviewPerRow: false,
    }),
    normalizeOutput: (item) => {
      const row = item && typeof item === "object" ? item as Record<string, unknown> : {};
      const author = row.name ?? row.authorName ?? row.reviewerName;
      const rating = row.stars ?? row.rating ?? row.starsCount ?? 5;
      const text = row.text ?? row.reviewText ?? row.textTranslated ?? row.caption ?? "";
      const date = row.publishedAtDate ?? row.date ?? row.publishedDate ?? new Date().toISOString();
      const externalId = row.reviewId || row.id || row.url || "";
      return {
        external_id: String(externalId),
        author: typeof author === "string" && author.trim() ? author.trim() : "Client Anonyme",
        rating: typeof rating === "number" ? rating : Number(rating),
        text: typeof text === "string" && text.trim() ? text.trim() : "(Avis sans commentaire écrit)",
        date: typeof date === "string" || typeof date === "number" ? String(date) : new Date().toISOString(),
        source: "Google Maps",
      };
    }, enabled: true,
  },
  {
    id: "trustpilot", name: "Trustpilot", icon: "Star", serpQuery: (query) => `site:trustpilot.com/review ${query}`,
    apifyActorId: "apify/trustpilot-scraper",
    buildApifyInput: (target) => ({ startUrls: [{ url: target }], maxItems: 10, language: "fr" }),
    normalizeOutput: (item) => normalizeItem(item, "Trustpilot"), enabled: true,
  },
  {
    id: "pagesjaunes", name: "Pages Jaunes", icon: "Building2", serpQuery: (query) => `site:pagesjaunes.fr/pros ${query}`,
    apifyActorId: "reviewly/pagesjaunes-reviews-scraper",
    buildApifyInput: (target) => ({ startUrls: [{ url: target }], maxNumberOfReviews: 10, proxyConfiguration: { useApifyProxy: true, apifyProxyGroups: ["RESIDENTIAL"], apifyProxyCountry: "FR" } }),
    normalizeOutput: (item) => normalizeItem(item, "Pages Jaunes"), enabled: true,
  },
  {
    id: "avis_verifies", name: "Avis Vérifiés", icon: "BadgeCheck", serpQuery: (query) => `site:avis-verifies.com/avis-clients ${query}`,
    apifyActorId: "reviewly/avisverifies-reviews-scraper",
    buildApifyInput: (target) => ({ startUrls: [{ url: target }], maxNumberOfReviews: 10, proxyConfiguration: { useApifyProxy: true, apifyProxyGroups: ["RESIDENTIAL"] } }),
    normalizeOutput: (item) => normalizeItem(item, "Avis Vérifiés"), enabled: true,
  },
  {
    id: "app_store", name: "App Store", icon: "Apple", serpQuery: (query) => `site:apps.apple.com ${query}`,
    apifyActorId: "", buildApifyInput: () => ({}), normalizeOutput: (item) => normalizeItem(item, "App Store"), enabled: false,
  },
  {
    id: "amazon", name: "Amazon", icon: "ShoppingBag", serpQuery: (query) => `site:amazon.fr ${query}`,
    apifyActorId: "", buildApifyInput: () => ({}), normalizeOutput: (item) => normalizeItem(item, "Amazon"), enabled: false,
  },
];

export function getSourceConnector(id: string): SourceConnector | undefined {
  return sourceConnectors.find((connector) => connector.id === id && connector.enabled);
}
