import "server-only";

import { createHash, timingSafeEqual } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import type { ApiSecurityOptions } from "@/types/api-security";

function failure(status: number, code: string, message: string) {
  return Response.json({ success: false, error: { code, message } }, { status, headers: { "Cache-Control": "private, no-store" } });
}

export function validWebhookAuthorization(request: Request): boolean {
  const expected = process.env.SCRAPING_WEBHOOK_SECRET;
  const authorization = request.headers.get("authorization");
  const provided = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;
  if (!expected || expected.length < 32 || !provided) return false;
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(expected), digest(provided));
}

/** Enforce guards here so newly added handlers cannot accidentally skip them. */
export function withApiSecurity(
  handler: (request: Request) => Promise<Response>,
  options: ApiSecurityOptions = {},
) {
  return async (request: Request): Promise<Response> => {
    try {
      const authentication = options.authentication ?? "user";
      const mutation = !["GET", "HEAD", "OPTIONS"].includes(request.method);
      if (authentication === "webhook") {
        if (!validWebhookAuthorization(request)) return failure(401, "UNAUTHORIZED_WEBHOOK", "Authentification du webhook invalide.");
      } else if (mutation) {
        const origin = request.headers.get("origin");
        const site = request.headers.get("sec-fetch-site");
        const allowedOrigin = new URL(process.env.APP_URL ?? request.url).origin;
        if (site === "cross-site" || (origin && origin !== allowedOrigin)) {
          return failure(403, "INVALID_ORIGIN", "Origine de la requête refusée.");
        }
      }

      const db = authentication === "user" ? await createClient() : null;
      if (db) {
        const { data: { user }, error } = await db.auth.getUser();
        if (error || !user) return failure(401, "UNAUTHENTICATED", "Authentification requise.");
      }

      if (mutation && request.body) {
        const isJson = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() === "application/json";
        if (!isJson && !options.allowEmptyBody) {
          return failure(415, "INVALID_CONTENT_TYPE", "Un corps application/json est requis.");
        }
        const maximum = options.maxBodyBytes ?? 64 * 1024;
        if (Number(request.headers.get("content-length")) > maximum) return failure(413, "PAYLOAD_TOO_LARGE", "Corps de requête trop volumineux.");
        const reader = request.body.getReader();
        const chunks: Uint8Array[] = [];
        let length = 0;
        while (true) {
          const part = await reader.read();
          if (part.done) break;
          length += part.value.byteLength;
          if (!isJson && length > 0) {
            await reader.cancel();
            return failure(415, "INVALID_CONTENT_TYPE", "Un corps application/json est requis.");
          }
          if (length > maximum) {
            await reader.cancel();
            return failure(413, "PAYLOAD_TOO_LARGE", "Corps de requête trop volumineux.");
          }
          chunks.push(part.value);
        }
        request = new Request(request.url, {
          method: request.method, headers: request.headers,
          body: options.allowEmptyBody && length === 0 ? null : Buffer.concat(chunks), signal: request.signal,
        });
      }

      if (db && options.quota) {
        // Atomic and shared by all instances; fail closed if the migration is absent.
        const { data, error } = await db.rpc("consume_api_quota", { operation: options.quota });
        if (error) {
          console.error("[api-security] Contrôle du quota indisponible", { operation: options.quota, error });
          return failure(503, "QUOTA_UNAVAILABLE", "Le contrôle du quota est temporairement indisponible.");
        }
        if (data !== true) {
          const response = failure(429, "QUOTA_EXCEEDED", "Quota atteint. Réessayez plus tard.");
          response.headers.set("Retry-After", "3600");
          return response;
        }
      }

      const response = await handler(request);
      response.headers.set("Cache-Control", "private, no-store");
      return response;
    } catch {
      // SDK/network exceptions may embed API keys or request URLs.
      return failure(503, "SERVICE_UNAVAILABLE", "Service temporairement indisponible.");
    }
  };
}
