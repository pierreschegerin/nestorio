"use client";
import { useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { Command } from "cmdk";
import { Check, ChevronDown, Filter, RotateCcw } from "lucide-react";
import { parseAsString, useQueryStates } from "nuqs";
import { getCategoryLabel } from "@/lib/constants/taxonomy";
import { platformLabels } from "@/lib/sources/sync-client";
import type { DashboardSource } from "@/types/dashboard";
import { ReviewSearch } from "./review-search";

const keys = {
  status: parseAsString,
  source_id: parseAsString,
  sentiment: parseAsString,
  intent: parseAsString,
  rating: parseAsString,
  theme: parseAsString,
  urgent: parseAsString,
  start_date: parseAsString,
  end_date: parseAsString,
  search: parseAsString,
  insight: parseAsString,
  kind: parseAsString,
};
type Choice = [string, string];
function FilterChoice({
  label,
  value,
  choices,
  onChange,
}: {
  label: string;
  value: string | null;
  choices: Choice[];
  onChange: (v: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger className="filter-choice" aria-label={label}>
        {choices.find((c) => c[0] === value)?.[1] ?? label}
        <ChevronDown size={13} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={5} className="z-50">
          <Popover.Popup className="command max-w-[90vw] rounded-lg border bg-popover p-2 shadow-lg">
            <Command label={label}>
              <Command.Input placeholder={"Rechercher…"} aria-label={label} />
              <Command.List>
                <Command.Empty>Aucun résultat</Command.Empty>
                {([["", label], ...choices] as Choice[]).map(([id, name]) => (
                  <Command.Item
                    key={id}
                    value={name + " " + id}
                    onSelect={() => {
                      onChange(id || null);
                      setOpen(false);
                    }}
                  >
                    {name}
                    {(value ?? "") === id && <Check size={13} />}
                  </Command.Item>
                ))}
              </Command.List>
            </Command>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
export function DashboardFilters({
  sources,
  themes,
}: {
  sources: DashboardSource[];
  themes: string[];
}) {
  const [filters, set] = useQueryStates(keys, {
    history: "replace",
    shallow: false,
    scroll: false,
  });
  const options: {
    key: keyof typeof keys;
    label: string;
    choices: Choice[];
  }[] = [
    {
      key: "status",
      label: "Tous les statuts",
      choices: [
        ["to_do", "À traiter"],
        ["in_progress", "En cours"],
        ["done", "Résolu"],
        ["ignored", "Ignoré"],
      ],
    },
    {
      key: "source_id",
      label: "Toutes les sources",
      choices: sources.map((s) => [
        s.id,
        platformLabels[s.platform] + " · " + s.target_url,
      ]),
    },
    {
      key: "theme",
      label: "Tous les thèmes",
      choices: themes.map((t) => [t, getCategoryLabel(t)]),
    },
    {
      key: "sentiment",
      label: "Tous les sentiments",
      choices: [
        ["negative", "Négatif"],
        ["neutral", "Neutre"],
        ["positive", "Positif"],
      ],
    },
    {
      key: "intent",
      label: "Toutes les intentions",
      choices: [
        ["complaint", "Réclamation"],
        ["praise", "Éloge"],
        ["suggestion", "Suggestion"],
        ["question", "Question"],
        ["churn_risk", "Risque de départ"],
        ["comparison", "Comparaison"],
      ],
    },
    {
      key: "rating",
      label: "Toutes les notes",
      choices: [1, 2, 3, 4, 5].map((n) => [String(n), n + " / 5"]),
    },
  ];
  const count = Object.entries(filters).filter(
    ([k, v]) => v && k !== "kind",
  ).length;
  return (
    <section aria-label="Filtres des avis" className="rp-panel space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Filter size={15} />
          Filtres{" "}
          {count > 0 && <b className="rounded bg-muted px-1.5">{count}</b>}
        </div>
        {count > 0 && (
          <button
            onClick={() => void set(null)}
            className="flex items-center gap-1 text-xs text-primary"
          >
            <RotateCcw size={12} />
            Réinitialiser les filtres
          </button>
        )}
      </div>
      <ReviewSearch compact />
      <div className="flex flex-wrap gap-2">
        {options.map(({ key, label, choices }) => (
          <FilterChoice
            key={key}
            label={label}
            value={filters[key]}
            choices={choices}
            onChange={(v) => void set({ [key]: v })}
          />
        ))}
        <button
          className="filter-choice"
          aria-pressed={filters.urgent === "true"}
          onClick={() =>
            void set({ urgent: filters.urgent ? null : "true", status: null })
          }
        >
          Avis urgents
        </button>
        {filters.insight && (
          <button
            className="filter-choice"
            onClick={() => void set({ insight: null, kind: null })}
          >
            {getCategoryLabel(filters.insight)} ×
          </button>
        )}
      </div>
      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
        {(["start_date", "end_date"] as const).map((key, i) => (
          <label key={key}>
            {i ? "Au" : "Du"}{" "}
            <input
              className="rounded border px-2 py-1"
              type="date"
              min={i ? (filters.start_date ?? undefined) : undefined}
              max={!i ? (filters.end_date ?? undefined) : undefined}
              value={filters[key] ?? ""}
              onChange={(e) => void set({ [key]: e.target.value || null })}
            />
          </label>
        ))}
      </div>
    </section>
  );
}
