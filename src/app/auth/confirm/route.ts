import { type NextRequest, NextResponse } from "next/server";

import { parseAuditPlaceId, withAuditPlaceId } from "@/lib/audit/paths";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const placeId = parseAuditPlaceId(searchParams.get("placeId"));
  const code = searchParams.get("code");
  const flowId = searchParams.get("sb_flow_id");

  if (code) {
    try {
      const supabase = await createClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code, flowId ? { flowId } : undefined);
      if (!error) {
        return NextResponse.redirect(new URL(withAuditPlaceId("/dashboard", placeId), request.url));
      }
    } catch {
      // The confirmed account can still be accessed with a password.
    }
  }

  const login = new URL(withAuditPlaceId("/login", placeId), request.url);
  login.searchParams.set("confirmation", "retry");
  return NextResponse.redirect(login);
}
