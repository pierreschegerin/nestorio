import { reviewSourceLabels } from "./review-source-url";

export const sourceConnectors = [
  {
    id: "google_maps",
    name: reviewSourceLabels.google_maps,
    icon: "MapPin",
    serpQuery: (query: string) => `${query} google maps`,
  },
  {
    id: "tripadvisor",
    name: reviewSourceLabels.tripadvisor,
    icon: "MapPin",
    serpQuery: (query: string) => `site:tripadvisor.fr ${query}`,
  },
] as const;
