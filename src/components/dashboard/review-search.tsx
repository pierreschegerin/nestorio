"use client";

import { Search } from "lucide-react";

import { parseAsString, useQueryState } from "nuqs";
import { useTransition } from "react";

import { Input } from "@/components/ui/input";

export function ReviewSearch({ compact = false }: { compact?: boolean }) {
  const [search, setSearch] = useQueryState(
    "search",
    parseAsString.withOptions({ history: "replace", shallow: false, scroll: false }),
  );
  const [isPending, startTransition] = useTransition();

  return (
    <div className={`relative w-full min-w-0 ${compact ? "max-w-none" : "max-w-xl"}`}>
      <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        aria-label="Rechercher dans les avis"
        placeholder="Rechercher dans les avis…"
        value={search ?? ""}
        onChange={(event) => startTransition(() => { void setSearch(event.target.value || null); })}
        aria-busy={isPending}
        className={`h-9 bg-card pl-9 pr-24 text-sm transition-opacity ${isPending ? "opacity-75" : ""}`}
      />

    </div>
  );
}
