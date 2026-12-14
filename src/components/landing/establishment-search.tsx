"use client";

import { Combobox } from "@base-ui/react/combobox";
import { ArrowRight, CheckCircle2, LoaderCircle, Search } from "lucide-react";
import { useEffect, useId, useRef } from "react";

import { AuditPreview } from "@/components/audit/audit-preview";
import { GoogleMapsAttribution } from "@/components/google-maps-attribution";
import { Button } from "@/components/ui/button";
import { auditSectionId } from "@/config/site";
import { PLACES_MAX_INPUT_LENGTH, PLACES_MIN_INPUT_LENGTH } from "@/lib/places/search-limits";
import type { EstablishmentSearchProps } from "@/types/landing";
import type { PlaceSuggestion } from "@/types/places";
import { useEstablishmentSearch } from "./use-establishment-search";

const examples = [
  "Le Petit Bouchon, Lyon…",
  "Boulangerie Maison Durand, Nantes…",
  "Brasserie de la Gare, Grenoble…",
];

const noSuggestions: PlaceSuggestion[] = [];

export function EstablishmentSearch({ examplePlaceId, children, photo }: EstablishmentSearchProps) {
  const {
    input, open, search, selection, audit, setOpen, changeInput, focusInput, submitSearch, selectPlace, launchAudit, launchExample,
  } = useEstablishmentSearch();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const auditHeadingRef = useRef<HTMLHeadingElement>(null);
  const suggestions = search?.result && "data" in search.result ? search.result.data : noSuggestions;
  const searchError = search?.result && "error" in search.result ? search.result.error : null;
  const selectionError = selection?.result && "error" in selection.result ? selection.result.error : null;
  const place = selection?.result && "data" in selection.result ? selection.result.data : null;
  const isVerifying = selection?.result === null;
  const isOpen = open && search !== null && selection === null;
  const isAuditing = audit?.type === "loading";

  useEffect(() => {
    if (audit?.type === "complete") auditHeadingRef.current?.focus();
  }, [audit]);

  let searchStatus = "Recherche d’établissements…";
  if (search?.result) {
    if (searchError) searchStatus = searchError;
    else if (suggestions.length === 0) searchStatus = "Aucun établissement trouvé. Essayez avec le nom et la ville.";
    else searchStatus = suggestions.length === 1 ? "1 suggestion" : `${suggestions.length} suggestions`;
  }

  return (
    <>
      <div className="search-hero-inner">
        <div className="search-hero-copy">
          {children}
          <Combobox.Root<PlaceSuggestion>
            items={suggestions}
            value={null}
            inputValue={input}
            open={isOpen}
            filter={null}
            itemToStringLabel={(item) => item.mainText}
            onInputValueChange={(value, { reason }) => {
              if (reason === "input-change") changeInput(value);
            }}
            onOpenChange={setOpen}
            onValueChange={(item) => { if (item) void selectPlace(item); }}
          >
            <form
              ref={formRef}
              role="search"
              aria-labelledby={auditSectionId}
              className="establishment-search"
              data-slot="establishment-search"
              onSubmit={(event) => {
                event.preventDefault();
                inputRef.current?.focus();
                if (input.trim().length >= PLACES_MIN_INPUT_LENGTH) submitSearch();
              }}
            >
              <label htmlFor={inputId} className="sr-only">Nom et ville de l’établissement</label>
              <Search className="establishment-search-icon" size={21} aria-hidden="true" />
              <div className="establishment-search-field">
                <Combobox.Input
                  ref={inputRef}
                  id={inputId}
                  data-slot="input"
                  inputMode="search"
                  enterKeyHint="search"
                  maxLength={PLACES_MAX_INPUT_LENGTH}
                  placeholder="Nom et ville"
                  onFocus={focusInput}
                />
                <div className="establishment-search-examples" aria-hidden="true">
                  <div>
                    {[...examples, examples[0]].map((example, index) => <span key={index}>{example}</span>)}
                  </div>
                </div>
              </div>
              <button type="submit" className="rp-primary" data-slot="button" disabled={isVerifying}>
                {isVerifying && <LoaderCircle size={15} className="motion-safe:animate-spin" aria-hidden="true" />}
                Rechercher
              </button>
            </form>

            <Combobox.Portal>
              <Combobox.Positioner anchor={formRef} sideOffset={8} className="establishment-search-positioner">
                <Combobox.Popup data-slot="combobox-content" className="establishment-search-results">
                  <Combobox.Status className={suggestions.length ? "sr-only" : "establishment-search-results-status"}>
                    {searchStatus}
                  </Combobox.Status>
                  <Combobox.List aria-label="Suggestions d’établissements" data-slot="combobox-list" className="establishment-search-list">
                    {(item: PlaceSuggestion) => (
                      <Combobox.Item key={item.placeId} value={item} data-slot="combobox-item" className="establishment-search-option">
                        <strong>{item.mainText}</strong>
                        {item.secondaryText && <span>{item.secondaryText}</span>}
                      </Combobox.Item>
                    )}
                  </Combobox.List>
                  {suggestions.length > 0 && <GoogleMapsAttribution className="establishment-search-attribution" />}
                </Combobox.Popup>
              </Combobox.Positioner>
            </Combobox.Portal>
          </Combobox.Root>

          <Button
            type="button"
            variant="link"
            className="mt-1 h-auto min-h-11 whitespace-normal px-2 text-muted-foreground"
            disabled={isAuditing}
            onClick={() => launchExample(examplePlaceId)}
          >
            Tester avec un exemple (Le Procope)
          </Button>

          <span role="status" className="sr-only">
            {isVerifying ? "Vérification de l’établissement…" : place ? "Établissement prêt à analyser." : ""}
          </span>
          {selectionError && <p role="alert" className="mt-3 text-start">{selectionError}</p>}
          {place && audit?.type !== "complete" && (
            <div className="establishment-search-confirmation">
              <div className="establishment-search-confirmation-copy">
                <span className="establishment-search-ready">
                  <CheckCircle2 size={16} aria-hidden="true" /> Prêt à analyser
                </span>
                <strong>{place.name}</strong>
                {place.address && <span>{place.address}</span>}
              </div>
              <div className="establishment-search-confirmation-actions">
                <button
                  type="button"
                  className="rp-primary"
                  disabled={isAuditing}
                  onClick={() => void launchAudit(place.place_id, {
                    address: place.address || undefined,
                    nearby: place.primaryType ? { location: place.location, primaryType: place.primaryType } : undefined,
                  })}
                >
                  Lancer l’audit gratuit <ArrowRight size={16} aria-hidden="true" />
                </button>
                <GoogleMapsAttribution className="establishment-search-attribution" />
              </div>
            </div>
          )}
          {isAuditing && (
            <p role="status" className="mt-3 flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <LoaderCircle size={16} className="motion-safe:animate-spin" aria-hidden="true" />
              Analyse de la fiche Google…
            </p>
          )}
          {audit?.type === "error" && (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-sm">
              <p role="alert">{audit.message}</p>
              <Button type="button" variant="outline" onClick={() => void launchAudit(audit.placeId, audit.request)}>Réessayer</Button>
            </div>
          )}
        </div>
        {photo}
      </div>
      {audit?.type === "complete" && <AuditPreview audit={audit.data} headingRef={auditHeadingRef} />}
    </>
  );
}
