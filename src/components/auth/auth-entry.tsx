import { Suspense } from "react";

import { createAuditCache } from "@/lib/audit/cache";
import { parseAuditPlaceId } from "@/lib/audit/paths";
import { AuthPage } from "./auth-page";

interface AuthEntryProps {
  mode: "login" | "signup";
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

async function AuthForm({ mode, searchParams }: AuthEntryProps) {
  const query = await searchParams;
  const placeId = parseAuditPlaceId(query.placeId);
  const audit = placeId && mode === "signup"
    ? await createAuditCache(placeId, AbortSignal.timeout(3000))
      .then(async (cache) => await cache.read() ?? (await cache.readPrevious())?.audit)
      .catch(() => null)
    : null;

  return (
    <AuthPage
      key={placeId ?? mode}
      initialMode={mode}
      placeId={placeId}
      establishmentName={audit?.place.name}
      confirmationRetry={query.confirmation === "retry"}
    />
  );
}

export function AuthEntry(props: AuthEntryProps) {
  return (
    <Suspense fallback={<div className="m-auto p-8 text-sm text-muted-foreground" role="status">Chargement…</div>}>
      <AuthForm {...props} />
    </Suspense>
  );
}
