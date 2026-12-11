"use client";

import { Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { Input } from "@/components/ui/input";
import type { ReviewSentiment } from "@/types/dashboard";

interface ReviewFiltersProps {
  className?: string;
}

const SENTIMENT_OPTIONS: Array<{ value: "all" | ReviewSentiment; label: string }> = [
  { value: "all", label: "Tous les sentiments" },
  { value: "positive", label: "Positif" },
  { value: "neutral", label: "Neutre" },
  { value: "negative", label: "Négatif" },
];

export function ReviewFilters({ className }: ReviewFiltersProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function updateParam(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }

    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  return (
    <div className={className ?? "grid gap-3 sm:grid-cols-[minmax(220px,1fr)_190px_150px]"}>
      <div className="relative">
        <Search aria-hidden="true" className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          aria-label="Rechercher dans les avis"
          type="search"
          placeholder="Rechercher un mot-clé…"
          value={searchParams.get("q") ?? ""}
          onChange={(event) => updateParam("q", event.target.value)}
          className="pl-9"
        />
      </div>

      <select
        aria-label="Filtrer par sentiment"
        value={searchParams.get("sentiment") ?? "all"}
        onChange={(event) => updateParam("sentiment", event.target.value === "all" ? "" : event.target.value)}
        className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none transition focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30"
      >
        {SENTIMENT_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>

      <select
        aria-label="Filtrer par note"
        value={searchParams.get("rating") ?? "all"}
        onChange={(event) => updateParam("rating", event.target.value === "all" ? "" : event.target.value)}
        className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none transition focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30"
      >
        <option value="all">Toutes les notes</option>
        {[1, 2, 3, 4, 5].map((rating) => (
          <option key={rating} value={rating}>{rating} {rating === 1 ? "star" : "stars"}</option>
        ))}
      </select>
    </div>
  );
}
