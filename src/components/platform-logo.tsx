import Image from "next/image";

import { cn } from "@/lib/utils";
import type { PlatformLogoName, PlatformLogoProps } from "@/types/platform-logo";

const logos = {
  google: { src: "/platforms/google-maps.png", label: "Google Maps" },
  google_reviews: { src: "/platforms/google-reviews.png", label: "Google Reviews" },
  trustpilot: { src: "/platforms/trustpilot.png", label: "Trustpilot" },
  tripadvisor: { src: "/platforms/tripadvisor.png", label: "TripAdvisor" },
  appstore: { src: "/platforms/app-store.png", label: "App Store" },
  google_play: { src: "/platforms/google-play.png", label: "Google Play" },
  pagesjaunes: { src: "/platforms/pages-jaunes.png", label: "Pages Jaunes" },
  avis_verifies: { src: "/platforms/avis-verifies.png", label: "Avis Vérifiés" },
} satisfies Record<PlatformLogoName, { src: string; label: string }>;

export function PlatformLogo({
  platform,
  className,
  decorative = true,
}: PlatformLogoProps) {
  const logo = logos[platform];
  const isWordmark = platform === "google_reviews" || platform === "pagesjaunes";

  return (
    <Image
      data-slot="platform-logo"
      src={logo.src}
      alt={decorative ? "" : logo.label}
      aria-hidden={decorative || undefined}
      width={isWordmark ? 112 : 32}
      height={isWordmark ? 56 : 32}
      className={cn(
        "inline-block shrink-0 object-contain",
        isWordmark ? "h-14 w-28" : "size-5",
        className,
      )}
    />
  );
}
