import { withApiSecurity } from "@/lib/api-security";
import { auditPreviewRequestSchema, runAuditPreview } from "@/lib/audit/preview";
import { AuditError, runAudit } from "@/lib/audit/run";
import { auditHintSchema, auditPlaceIdSchema } from "@/lib/audit/schema";
import { withPlacesRequest } from "@/lib/places/google-places";
import type { AuditEvent, AuditFailure, AuditPhase, EstablishmentAudit } from "@/types/audit";

export const maxDuration = 240;

function developmentDetail(error: unknown) {
  if (process.env.NODE_ENV !== "development") return undefined;

  const cause: unknown = error instanceof AuditError ? error.cause : error;
  if (!cause || typeof cause !== "object" || !("message" in cause) || typeof cause.message !== "string") {
    return typeof cause === "string" ? hideAuditSecrets(cause) : undefined;
  }
  return hideAuditSecrets(cause.message);
}

function hideAuditSecrets(message: string) {
  for (const secret of [
    process.env.GEMINI_API_KEY,
    process.env.GOOGLE_API_KEY,
    process.env.GOOGLE_GENERATIVE_AI_API_KEY,
    process.env.GOOGLE_PLACES_API_KEY,
    process.env.APIFY_API_TOKEN,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
  ]) {
    if (secret?.trim()) message = message.replaceAll(secret.trim(), "[masqué]");
  }
  return message.slice(0, 2000);
}

function auditFailure(error: unknown, timeout: AbortSignal) {
  let failure: AuditError;
  if (timeout.aborted) {
    failure = new AuditError(504, "AUDIT_TIMEOUT", "L’audit prend plus de temps que prévu. Relancez la demande.");
  } else if (error instanceof AuditError) {
    failure = error;
  } else {
    console.error("[audit] Résultat indisponible.", error instanceof Error ? error.name : "CacheError");
    failure = new AuditError(503, "AUDIT_UNAVAILABLE", "Le diagnostic est temporairement indisponible.");
  }
  const { status, code, message } = failure;
  const detail = developmentDetail(error);
  const payload: AuditFailure = { code, message, ...(detail && { detail }) };
  return { status, payload };
}

function auditEventStream(
  run: (signal: AbortSignal, progress: (phase: AuditPhase) => void) => Promise<EstablishmentAudit>,
  timeout: AbortSignal,
) {
  const encoder = new TextEncoder();
  const canceled = new AbortController();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      function write(frame: string) {
        if (!canceled.signal.aborted) controller.enqueue(encoder.encode(frame));
      }
      const send = (event: AuditEvent) => write(`data: ${JSON.stringify(event)}\n\n`);
      write(": audit\n\n");
      const heartbeat = setInterval(() => write(": en cours\n\n"), 12_000);
      try {
        const data = await run(canceled.signal, (phase) => send({ type: "progress", phase }));
        send({ type: "complete", data });
      } catch (error) {
        if (!canceled.signal.aborted) {
          send({ type: "error", error: auditFailure(error, timeout).payload });
        }
      } finally {
        clearInterval(heartbeat);
        if (!canceled.signal.aborted) controller.close();
      }
    },
    cancel() {
      canceled.abort();
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "X-Accel-Buffering": "no",
    },
  });
}

export async function POST(request: Request, { params }: RouteContext<"/api/audit/[placeId]">) {
  const { placeId } = await params;
  if (new URL(request.url).searchParams.get("preview") === "1") {
    return withPlacesRequest("audit", auditPreviewRequestSchema, async (hint, apiKey, signal) => {
      if (!auditPlaceIdSchema.safeParse(placeId).success) {
        return Response.json({
          success: false,
          error: { code: "INVALID_AUDIT_REQUEST", message: "La fiche d’établissement est invalide." },
        }, { status: 400 });
      }

      const data = await runAuditPreview(placeId, hint, apiKey, signal);
      if (!data) {
        return Response.json({
          success: false,
          error: { code: "PLACE_CHANGED", message: "Cette fiche Google a changé. Recherchez à nouveau l’établissement." },
        }, { status: 404 });
      }
      return Response.json({ success: true, data });
    })(request);
  }

  return withApiSecurity(async (guardedRequest) => {
    const place = auditPlaceIdSchema.safeParse(placeId);
    const hint = auditHintSchema.safeParse(guardedRequest.body
      ? await guardedRequest.json().catch(() => null) : {});
    if (!place.success || !hint.success) {
      return Response.json({
        success: false,
        error: { code: "INVALID_AUDIT_REQUEST", message: "La fiche d’établissement est invalide." },
      }, { status: 400 });
    }

    const timeout = AbortSignal.timeout(225_000);
    const signal = AbortSignal.any([guardedRequest.signal, timeout]);
    if (guardedRequest.headers.get("accept")?.includes("text/event-stream")) {
      return auditEventStream(
        (canceled, progress) => runAudit(place.data, hint.data, AbortSignal.any([signal, canceled]), progress),
        timeout,
      );
    }
    try {
      const data = await runAudit(place.data, hint.data, signal);
      return Response.json({ success: true, data });
    } catch (error) {
      const { status, payload } = auditFailure(error, timeout);
      return Response.json({ success: false, error: payload }, { status });
    }
  }, { authentication: "public", maxBodyBytes: 4 * 1024, allowEmptyBody: true })(request);
}
