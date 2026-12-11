import type { SupabaseEnvironment } from "@/types/supabase";

export function getSupabaseEnvironment(): SupabaseEnvironment {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !publishableKey) {
    throw new Error(
      "Missing Supabase environment variables. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    );
  }

  let role: unknown;
  try {
    const payload = publishableKey.split(".")[1];
    if (payload) role = (JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/"))) as { role?: unknown }).role;
  } catch { /* Non-JWT publishable keys have no role claim. */ }
  if (publishableKey.startsWith("sb_secret_") || (role !== undefined && role !== "anon")) {
    throw new Error("NEXT_PUBLIC_SUPABASE_ANON_KEY must be an unprivileged public key.");
  }

  return { url, publishableKey };
}
