import { createServerClient } from "@supabase/ssr";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { parseAuditPlaceId, withAuditPlaceId } from "@/lib/audit/paths";
import { getSupabaseEnvironment } from "./env";

/** Refresh the Supabase auth session and forward updated cookies to the response. */
export async function updateSession(request: NextRequest) {
  // API handlers enforce their own authentication and JSON errors. Do not make
  // cookie/session setup a prerequisite for public demos or bearer webhooks.
  const pathname = request.nextUrl.pathname;
  if (pathname.startsWith("/api/") || pathname.startsWith("/audit/") || pathname === "/auth/confirm") {
    return NextResponse.next({ request });
  }
  let response = NextResponse.next({ request });
  const { url, publishableKey } = getSupabaseEnvironment();

  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });

        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  // Validate and refresh the token before guarding dashboard and auth pages.
  const { data: { user } } = await supabase.auth.getUser();
  const isDashboard = pathname === "/dashboard" || pathname.startsWith("/dashboard/");
  const isAuthPage = pathname === "/login" || pathname === "/signup";
  const placeId = parseAuditPlaceId(request.nextUrl.searchParams.get("placeId"));
  const confirmationRetry = request.nextUrl.searchParams.get("confirmation") === "retry";
  const destination = isDashboard && !user
    ? withAuditPlaceId("/login", placeId)
    : isAuthPage && user && !confirmationRetry ? withAuditPlaceId("/dashboard", placeId) : null;

  if (destination) {
    const redirect = NextResponse.redirect(new URL(destination, request.url));
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }

  return response;
}
