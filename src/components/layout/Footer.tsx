import Link from "next/link";
import { ExternalLink, Globe2, Mail, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { Brand } from "@/components/brand";
import { CookiePreferences } from "@/components/layout/cookie-preferences";
import { footerConfig } from "@/config/footer";
import { reviewPlatforms } from "@/lib/sources/review-platforms";
import type { FooterProps } from "@/types/footer";

const linkClass =
  "inline-flex min-h-11 items-center rounded-sm py-2 text-sm leading-5 text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring";

export function Footer({ className }: FooterProps) {
  return (
    <footer
      data-slot="footer"
      aria-label="Pied de page ReviewPulse"
      className={cn(
        "border-t border-border bg-background text-foreground",
        className,
      )}
    >
      <div className="mx-auto w-full max-w-[1338px] px-4 sm:px-6 lg:px-11">
        <div className="grid grid-cols-1 gap-8 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:gap-10">
          <div className="flex min-w-0 flex-col items-start gap-4">
            <Link
              href="/"
              aria-label="ReviewPulse, accueil"
              className="inline-flex min-h-11 items-center rounded-sm"
            >
              <Brand />
            </Link>
            <p className="max-w-xs text-sm leading-6 text-muted-foreground">
              {footerConfig.baseline}
            </p>
            <span className="inline-flex items-center gap-2 rounded-md border border-border px-2 py-1 text-xs text-muted-foreground">
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-success"
              />
              {footerConfig.status}
            </span>
            <a
              href={`mailto:${footerConfig.email}`}
              className={cn(linkClass, "gap-2 break-all")}
            >
              <Mail className="size-4 shrink-0" aria-hidden="true" />
              {footerConfig.email}
            </a>
            <ul aria-label="Réseaux sociaux" className="flex flex-wrap gap-4">
              {footerConfig.socials.map((social) => (
                <li key={social.label}>
                  {social.href ? (
                    <a
                      href={social.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${social.label} — nouvel onglet`}
                      className={linkClass}
                    >
                      <ExternalLink
                        className="mr-2 size-4"
                        aria-hidden="true"
                      />
                      {social.label}
                    </a>
                  ) : (
                    <span className="inline-flex min-h-11 items-center text-xs text-muted-foreground">
                      {social.label} · à venir
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
          {footerConfig.sections.map((section) => (
            <nav
              key={section.title}
              aria-label={section.title}
              className="min-w-0"
            >
              <h2 className="mb-4 text-sm font-semibold">{section.title}</h2>
              <ul className="flex flex-col">
                {section.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className={linkClass}>
                      {link.label}
                    </Link>
                    {link.href === "/#sources" && (
                      <ul
                        className="mb-2 flex flex-col gap-2 text-xs leading-5 text-muted-foreground"
                        aria-label="Plateformes d’avis"
                      >
                        {reviewPlatforms.slice(0, 4).map((platform) => (
                          <li key={platform.platform}>
                            {platform.name}
                            {!platform.enabled && " · à venir"}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
                {section.title === "Légal & conformité" && (
                  <li>
                    <CookiePreferences />
                  </li>
                )}
              </ul>
            </nav>
          ))}
        </div>
        <div className="flex flex-col gap-4 border-t border-border py-6 text-xs text-muted-foreground lg:flex-row lg:items-center lg:justify-between">
          <p>
            © {footerConfig.copyrightYear} {footerConfig.name}. Tous droits
            réservés.
          </p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <Link
              href="/mentions-legales#hebergement"
              className="inline-flex min-h-11 items-center gap-2 rounded-sm hover:text-foreground"
            >
              <Globe2 className="size-4" aria-hidden="true" />
              {footerConfig.trust.euHostingVerified
                ? "Hébergé en Union Européenne"
                : "Hébergement · informations légales"}
            </Link>
            <Link
              href="/confidentialite"
              className="inline-flex min-h-11 items-center gap-2 rounded-sm hover:text-foreground"
            >
              <ShieldCheck className="size-4" aria-hidden="true" />
              {footerConfig.trust.gdprReviewed
                ? "Conforme RGPD"
                : "Données personnelles & RGPD"}
            </Link>
            <span
              aria-label={footerConfig.language.label}
              lang="fr"
              className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border px-3"
            >
              <Globe2 className="size-3.5" aria-hidden="true" />
              {footerConfig.language.code}
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
