import type { ApifyReviewPlatform } from "@/types/source-ingestion";

export function mockApifyReviews(platform: ApifyReviewPlatform, now: string) {
  const text = "Service rapide et équipe accueillante.";
  if (platform === "google_maps") {
    return [
      { reviewId: "mock-google-1", name: "Camille", stars: 5, text, publishedAtDate: now, originalLanguage: "fr" },
      { reviewId: "mock-google-2", name: "Sacha", stars: 4, text: null, publishedAtDate: now },
    ];
  }
  if (platform === "tripadvisor") {
    return [{
      id: 100001, rating: 5, title: "Très bon séjour", text, publishedDate: now.slice(0, 10),
      userProfile: { displayName: "Camille" }, ownerResponse: { text: "Merci pour votre visite." }, language: "fr",
    }];
  }
  return [{
    recordType: "review", store: platform === "app_store" ? "apple" : "google",
    reviewId: "mock-store-1", rating: 5, title: "Simple à utiliser", text, author: "Camille", date: now,
    lang: platform === "google_play" ? "fr" : null,
    replyText: platform === "google_play" ? "Merci pour votre retour." : null,
  }];
}
