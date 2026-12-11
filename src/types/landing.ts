import type { LucideIcon } from "lucide-react";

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
