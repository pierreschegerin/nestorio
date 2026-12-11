import type { ReviewPlatform } from "@/types/platform-logo";

export const reviewPlatforms = [
  { name: "Google Business", platform: "google_reviews", enabled: true },
  { name: "Trustpilot", platform: "trustpilot", enabled: true },
  { name: "TripAdvisor", platform: "tripadvisor", enabled: false },
  { name: "App Store", platform: "appstore", enabled: false },
  { name: "Pages Jaunes", platform: "pagesjaunes", enabled: true },
  { name: "Avis Vérifiés", platform: "avis_verifies", enabled: true },
] satisfies ReviewPlatform[];
