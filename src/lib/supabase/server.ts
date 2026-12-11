import "server-only";

import { connection } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

import { getSupabaseEnvironment } from "./env";

/** Create a Supabase client for Server Components, Server Actions, and Route Handlers. */
export async function createClient(options: { serviceRole?: boolean } = {}) {
  await connection();
  const { url, publishableKey } = getSupabaseEnvironment();

  if (options.serviceRole) {
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!serviceRoleKey) {
      throw new Error("Missing Supabase environment variable: SUPABASE_SERVICE_ROLE_KEY.");
    }

    return createSupabaseClient(url, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }

  const cookieStore = await cookies();

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Server Components cannot write cookies. Middleware or a Server Action
          // is responsible for persisting refreshed auth cookies in that context.
        }
      },
    },
  });
}
