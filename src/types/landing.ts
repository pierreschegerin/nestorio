import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export interface EstablishmentSearchProps {
  examplePlaceId: string;
  children: ReactNode;
  photo: ReactNode;
}

export interface PreviewSector {
  label: string;
  Icon: LucideIcon;
  venue: string;
  area: string;
  score: string;
  gain: string;
  count: number;
  alerts: number;
  theme: string;
  alert: string;
  reviews: [string, string];
  reply: string;
  values: number[];
}
