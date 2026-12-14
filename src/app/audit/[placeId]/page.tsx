import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AuditRun } from "@/components/audit/audit-run";
import { Brand } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { auditHintSchema, auditPlaceIdSchema } from "@/lib/audit/schema";

export const metadata: Metadata = {
  title: "Diagnostic des avis Google | Nestorio",
  robots: { index: false },
};

async function AuditContent({ params, searchParams }: PageProps<"/audit/[placeId]">) {
  const [{ placeId }, query] = await Promise.all([params, searchParams]);
  if (!auditPlaceIdSchema.safeParse(placeId).success) notFound();

  const name = auditHintSchema.shape.name.safeParse(query.name);
  const address = auditHintSchema.shape.address.safeParse(query.address);
  return <AuditRun key={placeId} placeId={placeId} name={name.data} address={address.data} />;
}

export default function AuditPage(props: PageProps<"/audit/[placeId]">) {
  return (
    <div className="brand-paper flex flex-1 flex-col">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link href="/" aria-label="Nestorio, accueil" className="rounded-md focus-visible:outline-2 focus-visible:outline-ring">
            <Brand />
          </Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <Link href="/#establishment-search-title" aria-label="Nouvelle recherche" className={buttonVariants({ variant: "ghost", className: "min-h-11" })}>
              <ArrowLeft data-icon="inline-start" aria-hidden="true" />
              <span className="hidden sm:inline">Nouvelle recherche</span>
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-9 lg:px-8">
        <Suspense fallback={
          <div className="mx-auto flex max-w-xl flex-col gap-6 py-6 sm:py-12" aria-hidden="true">
            <Skeleton className="h-9 w-3/4 motion-reduce:animate-none" />
            <Skeleton className="h-96 w-full rounded-xl motion-reduce:animate-none" />
          </div>
        }>
          <AuditContent {...props} />
        </Suspense>
      </main>
    </div>
  );
}
