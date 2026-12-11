import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { redirect } from "next/navigation";

import { getAdminSession } from "@/lib/admin-auth";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<div role="status" className="m-6 h-24 animate-pulse rounded-xl bg-muted p-5 text-muted-foreground">Chargement de l’espace…</div>}><AuthenticatedLayout>{children}</AuthenticatedLayout></Suspense>;
}

async function AuthenticatedLayout({ children }: { children: ReactNode }) {
  await connection();
  const { user, isAdmin } = await getAdminSession();
  if (!user) redirect("/login");
  if (!isAdmin) redirect("/dashboard?access=denied");
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex min-h-16 max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-3">
          <Link href="/dashboard" aria-label="ReviewPulse, tableau de bord"><Brand /></Link>
          <div className="flex items-center gap-3">
            <Link href="/dashboard" className="text-sm text-muted-foreground hover:text-primary">Retour au dashboard</Link>
            <ThemeToggle />
          </div>
        </div>
      </header>
      {children}
    </div>
  );
}
