"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { readServerEvents } from "@/lib/server-events";
import type { AuditEvent, AuditFailure, AuditPhase, AuditPlaceHint, EstablishmentAudit } from "@/types/audit";
import { AuditDashboard } from "./audit-dashboard";
import { AuditProgress } from "./audit-progress";

type RunState =
  | { type: "loading"; phase?: AuditPhase }
  | { type: "finishing" }
  | { type: "complete"; data: EstablishmentAudit }
  | { type: "error"; message: string; detail?: string };

const interrupted = "La connexion au diagnostic a été interrompue. Réessayez.";

export function AuditRun({ placeId, name, address }: AuditPlaceHint & { placeId: string }) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<RunState>({ type: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let revealTimer: number | undefined;
    let auditStarted = false;

    function fail(error?: Pick<AuditFailure, "message" | "detail">) {
      if (!signal.aborted) setState({ type: "error", message: error?.message || interrupted, detail: error?.detail });
    }

    async function load() {
      const response = await fetch(`/api/audit/${encodeURIComponent(placeId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify({ name, address }),
        signal,
      });
      if (!response.ok || !response.body) {
        const payload = await response.json().catch(() => null) as { error?: AuditFailure } | null;
        fail(payload?.error);
        return;
      }
      for await (const event of readServerEvents<AuditEvent>(response.body)) {
        if (signal.aborted) return;
        if (event.type === "progress") {
          auditStarted = true;
          setState({ type: "loading", phase: event.phase });
        }
        if (event.type === "error") {
          fail(event.error);
          return;
        }
        if (event.type === "complete") {
          if (auditStarted) {
            setState({ type: "finishing" });
            revealTimer = window.setTimeout(() => setState(event), 360);
          } else {
            setState(event);
          }
          return;
        }
      }
      fail();
    }

    void load().catch(() => fail());
    return () => {
      controller.abort();
      window.clearTimeout(revealTimer);
    };
  }, [address, attempt, name, placeId]);

  if (state.type === "complete") return <AuditDashboard audit={state.data} publicPreview />;

  return (
    <section className="mx-auto flex max-w-xl flex-col gap-6 py-6 sm:py-12" aria-labelledby="audit-title">
      <div className="flex flex-col gap-2">
        <h1 id="audit-title" className="text-3xl font-semibold tracking-tight [overflow-wrap:anywhere]">
          {name || "Diagnostic de vos avis Google"}
        </h1>
        {address && <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">{address}</p>}
      </div>
      {state.type === "error" ? (
        <Card>
          <CardHeader>
            <CardTitle><h2>Diagnostic indisponible</h2></CardTitle>
            <CardDescription role="alert">{state.message}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-start gap-4">
            {process.env.NODE_ENV === "development" && state.detail && (
              <pre className="w-full whitespace-pre-wrap rounded-md bg-muted p-3 text-xs [overflow-wrap:anywhere]">{state.detail}</pre>
            )}
            <Button className="min-h-11" onClick={() => {
              setState({ type: "loading" });
              setAttempt((previous) => previous + 1);
            }}>Réessayer</Button>
          </CardContent>
        </Card>
      ) : (
        <AuditProgress phase={state.type === "loading" ? state.phase : "finalizing"} complete={state.type === "finishing"} />
      )}
    </section>
  );
}
