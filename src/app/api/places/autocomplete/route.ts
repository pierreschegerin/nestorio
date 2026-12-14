import { z } from "zod";

import { fetchGooglePlaces, googlePlacesUrl, sessionTokenSchema, withPlacesRequest } from "@/lib/places/google-places";
import { PLACES_MAX_INPUT_LENGTH, PLACES_MIN_INPUT_LENGTH } from "@/lib/places/search-limits";
import type { PlaceSuggestion } from "@/types/places";

const bodySchema = z.strictObject({
  input: z.string().trim().min(PLACES_MIN_INPUT_LENGTH).max(PLACES_MAX_INPUT_LENGTH),
  sessionToken: sessionTokenSchema,
});

const formattedTextSchema = z.object({ text: z.string() });
const googleResponseSchema = z.object({
  suggestions: z.array(z.object({
    placePrediction: z.object({
      placeId: z.string().min(1),
      structuredFormat: z.object({
        mainText: formattedTextSchema,
        secondaryText: formattedTextSchema.optional(),
      }),
    }).optional(),
  })).default([]),
});

export const POST = withPlacesRequest("autocomplete", bodySchema, async ({ input, sessionToken }, apiKey, signal) => {
  const { suggestions } = await fetchGooglePlaces(`${googlePlacesUrl}:autocomplete`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": "suggestions.placePrediction.placeId,suggestions.placePrediction.structuredFormat.mainText.text,suggestions.placePrediction.structuredFormat.secondaryText.text",
    },
    body: JSON.stringify({ input, sessionToken, includedRegionCodes: ["fr"], languageCode: "fr" }),
    signal,
  }, googleResponseSchema);

  const results = suggestions.flatMap<PlaceSuggestion>(({ placePrediction }) => {
    if (!placePrediction) return [];
    const { placeId, structuredFormat } = placePrediction;
    return [{
      placeId,
      mainText: structuredFormat.mainText.text,
      secondaryText: structuredFormat.secondaryText?.text ?? "",
    }];
  });
  return Response.json(results.slice(0, 5));
});
