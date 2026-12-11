"use client";

import { ArrowRight } from "lucide-react";
import { parseAsString, useQueryState } from "nuqs";
import { useTransition } from "react";

interface ThemeFilterButtonProps {
  theme: string;
}

export function ThemeFilterButton({ theme }: ThemeFilterButtonProps) {
  const [, setTheme] = useQueryState(
    "theme",
    parseAsString.withOptions({ history: "replace", shallow: false, scroll: false }),
  );
  const [, startTransition] = useTransition();

  return (
    <button
      type="button"
      onClick={() => startTransition(() => { void setTheme(theme); })}
      className="group flex w-full items-center justify-between gap-3 text-left transition-transform active:scale-95"
    >
      <span className="font-medium text-primary group-hover:text-primary">{theme}</span>
      <ArrowRight aria-hidden="true" className="size-4 text-primary transition-transform group-hover:translate-x-0.5" />
    </button>
  );
}
