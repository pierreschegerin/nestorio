export interface DiscoveredSource {
  platform: "google" | "trustpilot" | "pagesjaunes" | "avis_verifies" | "tripadvisor";
  connector_id?: string;
  name: string;
  target_url: string;
  query?: string;
  address?: string;
  rating?: number;
  review_count?: number;
}
