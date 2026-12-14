import "server-only";

import { isIP } from "node:net";
import { z } from "zod";

import { withApiSecurity } from "@/lib/api-security";

export const googlePlacesUrl = "https://places.googleapis.com/v1/places";
export const sessionTokenSchema = z.uuidv4();
export const googleLocationSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});
export const googlePrimaryTypeSchema = z.string().regex(/^[a-z][a-z0-9_]{0,79}$/);

const limits = {
  autocomplete: { perClient: 60, perInstance: 300 },
  details: { perClient: 12, perInstance: 60 },
  audit: { perClient: 12, perInstance: 60 },
};
type PlacesOperation = keyof typeof limits;

const minute = 60_000;
let windowEndsAt = 0;
const requestCounts = new Map<string, number>();

function consumePlacesQuota(request: Request, operation: PlacesOperation) {
  const now = Date.now();
  if (now >= windowEndsAt) {
    requestCounts.clear();
    windowEndsAt = now + minute;
  }

  // Only trust the client IP header on the platform that supplies it.
  const ip = process.env.VERCEL === "1" ? request.headers.get("x-vercel-forwarded-for") : null;
  const client = ip && isIP(ip) ? `${operation}:${ip}` : null;
  const clientCount = client ? requestCounts.get(client) ?? 0 : 0;
  const total = requestCounts.get(operation) ?? 0;
  const limit = limits[operation];

  if (clientCount >= limit.perClient || total >= limit.perInstance) {
    return Math.ceil((windowEndsAt - now) / 1000);
  }

  if (client) requestCounts.set(client, clientCount + 1);
  requestCounts.set(operation, total + 1);
  return 0;
}

function failure(status: number, code: string, message: string, headers?: HeadersInit) {
  return Response.json({ success: false, error: { code, message } }, { status, headers });
}

export function withPlacesRequest<Body>(
  operation: PlacesOperation,
  bodySchema: z.ZodType<Body>,
  handle: (body: Body, apiKey: string, signal: AbortSignal) => Promise<Response>,
) {
  return withApiSecurity(async (request) => {
    const body = bodySchema.safeParse(await request.json().catch(() => null));
    if (!body.success) {
      return failure(400, "INVALID_PLACES_REQUEST", "Les paramètres de recherche sont invalides.");
    }

    const apiKey = process.env.GOOGLE_PLACES_API_KEY?.trim();
    if (!apiKey) {
      return failure(503, "PLACES_NOT_CONFIGURED", "La recherche d’établissements est indisponible.");
    }

    const retryAfter = consumePlacesQuota(request, operation);
    if (retryAfter) {
      return failure(429, "PLACES_RATE_LIMITED", "Trop de recherches. Réessayez dans un instant.", {
        "Retry-After": String(retryAfter),
      });
    }

    const timeout = AbortSignal.timeout(7_000);
    const signal = AbortSignal.any([request.signal, timeout]);
    try {
      signal.throwIfAborted();
      return await handle(body.data, apiKey, signal);
    } catch {
      if (timeout.aborted) {
        return failure(504, "PLACES_TIMEOUT", "Google Maps tarde à répondre. Réessayez dans un instant.");
      }
      return failure(502, "PLACES_UPSTREAM_ERROR", "Google Maps est temporairement indisponible.");
    }
  }, { authentication: "public", maxBodyBytes: 4 * 1024 });
}

export async function fetchGooglePlaces<Payload>(
  url: string | URL,
  init: RequestInit,
  schema: z.ZodType<Payload>,
): Promise<Payload> {
  const response = await fetch(url, { ...init, cache: "no-store", redirect: "error" });
  if (!response.ok) throw new Error("Échec de la requête Google Places.");
  return schema.parse(await response.json());
}
