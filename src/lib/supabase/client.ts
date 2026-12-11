import { createBrowserClient } from "@supabase/ssr";

import { getSupabaseEnvironment } from "./env";

/** Create a Supabase client for Client Components and browser-side code. */
export function createClient() {
  const { url, publishableKey } = getSupabaseEnvironment();

  return createBrowserClient(url, publishableKey);
}
