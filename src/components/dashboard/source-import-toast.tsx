"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check, X } from "lucide-react";

const SUCCESS_MESSAGE_KEY = "reviewpulse:source-import-success";

export function SourceImportToast() {
  const searchParams = useSearchParams();
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (searchParams.get("sourceImport") !== "success") return;
    const show = window.setTimeout(() => {
      setMessage(window.sessionStorage.getItem(SUCCESS_MESSAGE_KEY) ?? "Analyse automatique terminée !");
    window.sessionStorage.removeItem(SUCCESS_MESSAGE_KEY);
    }, 0);
    const timeout = window.setTimeout(() => setMessage(null), 6000);
    return () => { window.clearTimeout(show); window.clearTimeout(timeout); };
  }, [searchParams]);

  if (!message) return null;
  return (
    <div role="status" aria-live="polite" className="fixed right-5 top-5 z-[100] flex max-w-sm items-center gap-3 rounded-xl border border-success/25 bg-card px-4 py-3 text-sm font-medium text-foreground shadow-lg">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-success/10 text-success"><Check aria-hidden="true" className="size-4" /></span>
      <span className="flex-1">{message}</span>
      <button type="button" aria-label="Fermer la notification" onClick={() => setMessage(null)} className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"><X aria-hidden="true" className="size-4" /></button>
    </div>
  );
}
