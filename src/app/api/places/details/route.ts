import { z } from "zod";

import {
  fetchGooglePlaces, googleLocationSchema, googlePlacesUrl, googlePrimaryTypeSchema, sessionTokenSchema, withPlacesRequest,
} from "@/lib/places/google-places";
import type { PlaceDetails } from "@/types/places";

const bodySchema = z.strictObject({
  placeId: z.string().regex(/^[A-Za-z0-9_-]+$/),
  sessionToken: sessionTokenSchema,
  forAudit: z.literal(true).optional(),
});

const googleResponseSchema = z.object({
  id: z.string().min(1),
  formattedAddress: z.string().trim().nullish(),
  location: googleLocationSchema,
  primaryType: googlePrimaryTypeSchema.optional(),
});

export const POST = withPlacesRequest("details", bodySchema, async ({ placeId, sessionToken, forAudit }, apiKey, signal) => {
  const url = new URL(`${googlePlacesUrl}/${placeId}`);
  url.search = new URLSearchParams({ sessionToken, languageCode: "fr" }).toString();

  const place = await fetchGooglePlaces(url, {
    method: "GET",
    headers: {
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": forAudit ? "id,formattedAddress,location,primaryType" : "id,formattedAddress,location",
    },
    signal,
  }, googleResponseSchema);

  const result: PlaceDetails = {
    id: place.id,
    formattedAddress: place.formattedAddress || null,
    location: place.location,
    ...(forAudit && place.primaryType && { primaryType: place.primaryType }),
  };
  return Response.json(result);
});
