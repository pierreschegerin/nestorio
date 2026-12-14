import type { Metadata } from "next";

import { SiteHeader } from "@/components/landing/site-header";
import { siteUrl } from "@/config/site";
import "../landing.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
};

export default function BlogLayout({ children }: LayoutProps<"/blog">) {
  return (
    <div className="landing flex-1">
      <a href="#contenu" className="sr-only focus:not-sr-only focus:inline-block focus:p-4">
        Aller au contenu
      </a>
      <SiteHeader />
      <main id="contenu">{children}</main>
    </div>
  );
}
