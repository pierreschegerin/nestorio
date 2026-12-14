import { useEffect, useRef, useState } from "react";

import { PLACES_MIN_INPUT_LENGTH } from "@/lib/places/search-limits";
import type { AuditPreview, AuditPreviewRequest, AuditPreviewResponse } from "@/types/audit";
import type { PlaceDetails, PlaceSuggestion, SelectedPlace } from "@/types/places";

const debounceMs = 350;

type PlacesResult<Data> = { data: Data } | { error: string };
type SearchState = { query: string; result: PlacesResult<PlaceSuggestion[]> | null };
type SelectionState = { result: PlacesResult<SelectedPlace> | null };
type AuditState =
  | { type: "loading" }
  | { type: "complete"; data: AuditPreview }
  | { type: "error"; message: string; placeId: string; request: AuditPreviewRequest };

async function postPlaces<Data>(path: string, body: object, signal: AbortSignal): Promise<PlacesResult<Data>> {
  try {
    const response = await fetch(`/api/places/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
    if (response.ok) return { data: await response.json() as Data };

    const payload = await response.json() as { error?: { message?: string } };
    if (payload.error?.message) return { error: payload.error.message };
  } catch {
    // The caller discards the result when it intentionally aborts a request.
  }
  return { error: "La recherche est temporairement indisponible. Réessayez dans un instant." };
}

export function useEstablishmentSearch() {
  const [input, setInput] = useState("");
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState<SearchState | null>(null);
  const [selection, setSelection] = useState<SelectionState | null>(null);
  const [audit, setAudit] = useState<AuditState | null>(null);
  const sessionToken = useRef<string | null>(null);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autocompleteRequest = useRef<AbortController | null>(null);
  const detailsRequest = useRef<AbortController | null>(null);
  const auditRequest = useRef<AbortController | null>(null);

  useEffect(() => () => {
    if (debounceTimer.current !== null) clearTimeout(debounceTimer.current);
    autocompleteRequest.current?.abort();
    detailsRequest.current?.abort();
    auditRequest.current?.abort();
  }, []);

  function getSessionToken() {
    sessionToken.current ??= crypto.randomUUID();
    return sessionToken.current;
  }

  function cancelAutocomplete() {
    if (debounceTimer.current !== null) clearTimeout(debounceTimer.current);
    debounceTimer.current = null;
    autocompleteRequest.current?.abort();
    autocompleteRequest.current = null;
  }

  function searchFor(query: string) {
    const token = getSessionToken();
    if (query.length < PLACES_MIN_INPUT_LENGTH) {
      cancelAutocomplete();
      setSearch(null);
      setOpen(false);
      return;
    }

    setOpen(true);
    if (search?.query === query && (search.result === null || "data" in search.result)) return;

    cancelAutocomplete();
    setSearch({ query, result: null });
    const controller = new AbortController();
    autocompleteRequest.current = controller;
    debounceTimer.current = setTimeout(async () => {
      debounceTimer.current = null;
      const result = await postPlaces<PlaceSuggestion[]>("autocomplete", { input: query, sessionToken: token }, controller.signal);
      if (controller.signal.aborted) return;
      autocompleteRequest.current = null;
      setSearch({ query, result });
    }, debounceMs);
  }

  function changeInput(value: string) {
    clearAudit();
    detailsRequest.current?.abort();
    detailsRequest.current = null;
    setSelection(null);
    setInput(value);
    searchFor(value.trim());
  }

  function focusInput() {
    if (selection) return;
    getSessionToken();
    if (search) setOpen(true);
  }

  function submitSearch() {
    if (detailsRequest.current) return;
    clearAudit();
    setSelection(null);
    searchFor(input.trim());
  }

  async function selectPlace(place: PlaceSuggestion) {
    const token = sessionToken.current;
    if (!token || detailsRequest.current) return;

    sessionToken.current = null;
    cancelAutocomplete();
    setSearch(null);
    setOpen(false);
    setInput(place.mainText);
    setSelection({ result: null });

    const controller = new AbortController();
    detailsRequest.current = controller;
    const result = await postPlaces<PlaceDetails>("details", {
      placeId: place.placeId, sessionToken: token, forAudit: true,
    }, controller.signal);
    if (controller.signal.aborted) return;
    detailsRequest.current = null;
    if ("error" in result) {
      setSelection({ result });
      return;
    }

    const { id, formattedAddress, location, primaryType } = result.data;
    const selectedPlace: SelectedPlace = {
      place_id: id,
      name: place.mainText,
      address: formattedAddress || place.secondaryText,
      location,
      primaryType,
    };
    setSelection({ result: { data: selectedPlace } });
  }

  function clearAudit() {
    auditRequest.current?.abort();
    auditRequest.current = null;
    setAudit(null);
  }

  async function launchAudit(placeId: string, request: AuditPreviewRequest = {}) {
    auditRequest.current?.abort();
    const controller = new AbortController();
    auditRequest.current = controller;
    setAudit({ type: "loading" });

    try {
      const response = await fetch(`/api/audit/${encodeURIComponent(placeId)}?preview=1`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
        signal: controller.signal,
      });
      const result = await response.json() as AuditPreviewResponse;
      if (controller.signal.aborted) return;
      setAudit(result.success
        ? { type: "complete", data: result.data }
        : { type: "error", message: result.error.message, placeId, request });
    } catch {
      if (!controller.signal.aborted) {
        setAudit({ type: "error", message: "L’audit est temporairement indisponible.", placeId, request });
      }
    } finally {
      if (auditRequest.current === controller) auditRequest.current = null;
    }
  }

  function launchExample(placeId: string) {
    cancelAutocomplete();
    detailsRequest.current?.abort();
    detailsRequest.current = null;
    sessionToken.current = null;
    setOpen(false);
    setInput("");
    setSearch(null);
    setSelection(null);
    void launchAudit(placeId);
  }

  return {
    input, open, search, selection, audit, setOpen, changeInput, focusInput, submitSearch, selectPlace, launchAudit, launchExample,
  };
}
