import type { NextConfig } from "next";
import { getSupabaseEnvironment } from "./src/lib/supabase/env";

const publicVariables = new Set([
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "NEXT_PUBLIC_APP_URL",
  "NEXT_PUBLIC_SITE_URL",
]);
if (Object.keys(process.env).some((name) =>
  name.startsWith("NEXT_PUBLIC_") &&
  !publicVariables.has(name) &&
  !name.startsWith("NEXT_PUBLIC_VERCEL_"))) {
  throw new Error("Only approved public variables may use NEXT_PUBLIC_.");
}
// Catch a service key mistakenly stored under the public anon variable before
// Next.js can inline it into a browser asset.
if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) getSupabaseEnvironment();

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
      ],
    }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
