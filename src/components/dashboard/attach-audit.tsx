"use client";

import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { withAuditPlaceId } from "@/lib/audit/paths";
import type { AttachAuditResponse } from "@/types/audit";

export function AttachAudit({ placeId }: { placeId: string }) {
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState<string>();

  useEffect(() => {
    const controller = new AbortController();
    async function attach() {
      const response = await fetch("/api/projects/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ placeId }),
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      if (response.status === 401) {
        window.location.replace(withAuditPlaceId("/login", placeId));
        return;
      }
      const result = await response.json() as AttachAuditResponse;
      if (controller.signal.aborted) return;
      if (!result.success) {
        setError(result.error.message);
      } else {
        window.location.replace("/dashboard?" + new URLSearchParams({ projectId: result.projectId }));
      }
    }

    void attach().catch(() => {
      if (!controller.signal.aborted) setError("Impossible de sauvegarder l’audit. Réessayez dans un instant.");
    });

    return () => controller.abort();
  }, [attempt, placeId]);

  return (
    <main className="app-page">
      <Card className="mx-auto mt-8 w-full max-w-lg">
        <CardHeader>
          <CardTitle><h1>{error ? "Audit à sauvegarder" : "Sauvegarde de votre établissement"}</h1></CardTitle>
          <CardDescription role={error ? "alert" : "status"} className="flex items-center gap-2">
            {error ?? <><LoaderCircle aria-hidden="true" className="size-4 shrink-0 animate-spin motion-reduce:animate-none" /> Préparation de votre tableau de bord…</>}
          </CardDescription>
        </CardHeader>
        {error && (
          <CardContent className="flex flex-wrap gap-2">
            <Button className="min-h-11" onClick={() => { setError(undefined); setAttempt(attempt + 1); }}>Réessayer</Button>
            <Link href={`/audit/${encodeURIComponent(placeId)}`} className={buttonVariants({ variant: "outline", className: "min-h-11" })}>Ouvrir l’audit</Link>
            <Link href="/dashboard" className={buttonVariants({ variant: "ghost", className: "min-h-11" })}>Tableau de bord</Link>
          </CardContent>
        )}
      </Card>
    </main>
  );
}
