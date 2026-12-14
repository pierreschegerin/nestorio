import type { ReactNode } from "react";

export interface CollectPageProps {
  searchParams: Promise<{ projectId?: string | string[] }>;
}

export interface CollectPanelProps {
  restaurantName: string;
  reviewUrl: string;
  hasPlaceId: boolean;
  missingPlaceHint: ReactNode;
}
