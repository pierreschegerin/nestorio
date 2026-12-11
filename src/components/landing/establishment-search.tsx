"use client";

import { LoaderCircle, Search } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";

const examples = [
  "Le Petit Bouchon, Lyon…",
  "Boulangerie Maison Durand, Nantes…",
  "Brasserie de la Gare, Grenoble…",
];

export function EstablishmentSearch() {
  const [isSearching, setIsSearching] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (searchTimer.current !== null) clearTimeout(searchTimer.current);
    };
  }, []);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (searchTimer.current !== null) return;

    const input = inputRef.current;
    if (!input?.value.trim()) {
      input?.focus();
      return;
    }

    setIsSearching(true);
    searchTimer.current = setTimeout(() => {
      searchTimer.current = null;
      setIsSearching(false);
    }, 1500);
  }

  return (
    <form
      role="search"
      aria-labelledby="establishment-search-title"
      className="establishment-search"
      data-slot="establishment-search"
      onSubmit={handleSubmit}
    >
      <label htmlFor="establishment-search" className="sr-only">
        Nom et ville de l’établissement
      </label>
      <Search className="establishment-search-icon" size={21} aria-hidden="true" />
      <div className="establishment-search-field">
        <input
          ref={inputRef}
          id="establishment-search"
          data-slot="input"
          type="search"
          autoComplete="off"
          enterKeyHint="search"
          placeholder="Nom et ville"
        />
        <div className="establishment-search-examples" aria-hidden="true">
          <div>
            {[...examples, examples[0]].map((example, index) => (
              <span key={index}>{example}</span>
            ))}
          </div>
        </div>
      </div>
      <button
        type="submit"
        className="rp-primary"
        data-slot="button"
        aria-disabled={isSearching}
      >
        {isSearching && (
          <span className="motion-safe:animate-spin" aria-hidden="true">
            <LoaderCircle size={15} />
          </span>
        )}
        {isSearching ? "Recherche…" : "Analyser"}
      </button>
      <span className="sr-only" role="status">
        {isSearching ? "Recherche en cours" : ""}
      </span>
    </form>
  );
}
