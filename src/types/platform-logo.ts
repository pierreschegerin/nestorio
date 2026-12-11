import type { SourcePlatform } from "@/types/dashboard";

export type PlatformLogoName = SourcePlatform | "tripadvisor" | "google_reviews";

export interface PlatformLogoProps {
  platform: PlatformLogoName;
  className?: string;
  decorative?: boolean;
}

export interface ReviewPlatform {
  name: string;
  platform: PlatformLogoName;
  enabled: boolean;
}
