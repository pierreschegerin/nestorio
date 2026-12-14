import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Brand } from "@/components/brand";
import { MobileNavigation } from "@/components/landing/mobile-navigation";
import { ThemeToggle } from "@/components/theme-toggle";

const links = [
  ["Fonctionnement", "/#fonctionnalites"],
  ["Tarif", "/#tarifs"],
  ["Blog", "/blog"],
];

export function SiteHeader() {
  return (
    <header className="landing-masthead">
      <div className="landing-nav">
        <Link href="/" aria-label="Nestorio, accueil" className="justify-self-start">
          <Brand />
        </Link>
        <nav aria-label="Navigation principale">
          {links.map(([label, href]) => (
            <Link key={href} href={href}>{label}</Link>
          ))}
        </nav>
        <div className="nav-actions justify-self-end">
          <ThemeToggle />
          <Link href="/login" className="rp-secondary">Connexion</Link>
          <Link href="/signup" className="rp-primary">
            Essai gratuit <ArrowRight size={14} aria-hidden="true" />
          </Link>
          <MobileNavigation links={links} />
        </div>
      </div>
    </header>
  );
}
