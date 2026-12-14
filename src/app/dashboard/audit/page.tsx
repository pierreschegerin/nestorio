import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { AuditDashboard } from "@/components/audit/audit-dashboard";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getSavedAudit } from "@/lib/audit/saved-audit";

async function SavedAudit({ searchParams }: PageProps<"/dashboard/audit">) {
  const { projectId } = await searchParams;
  const id = typeof projectId === "string" ? projectId : undefined;
  const audit = id ? await getSavedAudit(id) : null;

  return (
    <main className="app-page">
      <Link href={id ? "/dashboard?" + new URLSearchParams({ projectId: id }) : "/dashboard"} className={buttonVariants({ variant: "outline", className: "min-h-11 w-fit px-3" })}>
        <ArrowLeft aria-hidden="true" /> Vue générale
      </Link>
      {audit ? <AuditDashboard audit={audit} /> : (
        <Card>
          <CardHeader>
            <CardTitle><h1>Audit indisponible</h1></CardTitle>
            <CardDescription>Aucun audit sauvegardé n’est accessible pour ce projet.</CardDescription>
          </CardHeader>
        </Card>
      )}
    </main>
  );
}

export default function SavedAuditPage(props: PageProps<"/dashboard/audit">) {
  return (
    <Suspense fallback={<p role="status" className="app-page text-sm text-muted-foreground">Chargement de l’audit…</p>}>
      <SavedAudit {...props} />
    </Suspense>
  );
}
