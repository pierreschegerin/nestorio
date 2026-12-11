import Link from "next/link";
import { Brand } from "@/components/brand";
import { Footer } from "@/components/layout/Footer";
import { ThemeToggle } from "@/components/theme-toggle";

export default function PublicLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <a href="#contenu" className="sr-only focus:not-sr-only focus:p-4">
        Aller au contenu
      </a>
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link
            href="/"
            aria-label="ReviewPulse, accueil"
            className="inline-flex min-h-11 items-center rounded-sm"
          >
            <Brand />
          </Link>
          <ThemeToggle />
        </div>
      </header>
      <main id="contenu" className="flex-1">
        {children}
      </main>
      <Footer />
    </>
  );
}
