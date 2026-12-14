import "server-only";

import { z } from "zod";

import { fetchGooglePlaces, googleLocationSchema, googlePlacesUrl, googlePrimaryTypeSchema } from "@/lib/places/google-places";
import {
  auditScoreLimits, type AuditCompetitor, type AuditPreview, type AuditPreviewRequest, type AuditScore,
} from "@/types/audit";
import type { NearbyPlaceContext, PlaceDetails } from "@/types/places";

export const auditPreviewRequestSchema = z.strictObject({
  address: z.string().trim().min(1).max(400).optional(),
  nearby: z.strictObject({
    location: googleLocationSchema,
    primaryType: googlePrimaryTypeSchema,
  }).optional(),
}) satisfies z.ZodType<AuditPreviewRequest>;

const placeSchema = z.object({
  id: z.string(),
  displayName: z.object({ text: z.string().trim().min(1) }),
  rating: z.number().min(1).max(5).optional(),
  userRatingCount: z.number().int().nonnegative().optional(),
  location: googleLocationSchema.optional(),
});

const auditDetailsSchema = placeSchema.extend({
  reviews: z.array(z.object({ publishTime: z.iso.datetime({ offset: true }).optional() })).optional(),
  websiteUri: z.string().trim().optional(),
  regularOpeningHours: z.object({ periods: z.array(z.object({})).optional() }).optional(),
  primaryType: googlePrimaryTypeSchema.optional(),
});

const nearbySchema = z.object({ places: z.array(placeSchema).default([]) });
const radiusMeters = 800;
const dayMs = 86_400_000;
const freshnessTiers = [
  { maxDays: 7, points: auditScoreLimits.freshness },
  { maxDays: 30, points: 12 },
  { maxDays: 90, points: 8 },
  { maxDays: 180, points: 4 },
];
const number = new Intl.NumberFormat("fr-FR");
const relativeTime = new Intl.RelativeTimeFormat("fr-FR", { numeric: "auto" });

function haversine(from: PlaceDetails["location"], to: PlaceDetails["location"]) {
  const radians = Math.PI / 180;
  const latitude = (to.latitude - from.latitude) * radians / 2;
  const longitude = (to.longitude - from.longitude) * radians / 2;
  const chord = Math.sin(latitude) ** 2
    + Math.cos(from.latitude * radians) * Math.cos(to.latitude * radians) * Math.sin(longitude) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(Math.min(1, chord)));
}

async function findNearby(context: NearbyPlaceContext, apiKey: string, signal: AbortSignal) {
  try {
    signal.throwIfAborted();
    const { places } = await fetchGooglePlaces(`${googlePlacesUrl}:searchNearby`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": "places.id,places.displayName,places.rating,places.userRatingCount,places.location",
      },
      body: JSON.stringify({
        includedPrimaryTypes: [context.primaryType],
        maxResultCount: 4,
        rankPreference: "DISTANCE",
        locationRestriction: { circle: { center: context.location, radius: radiusMeters } },
        languageCode: "fr",
      }),
      signal,
    }, nearbySchema);
    return places;
  } catch {
    return null;
  }
}

function sortCompetitors(
  placeId: string,
  center: PlaceDetails["location"] | undefined,
  nearby: z.infer<typeof placeSchema>[] | null,
): AuditPreview["competitors"] {
  if (!center || !nearby) return null;
  return nearby
    .flatMap((place) => place.id === placeId || !place.location ? [] : [{
      id: place.id,
      name: place.displayName.text,
      rating: place.rating ?? null,
      reviewCount: place.userRatingCount ?? 0,
      distanceMeters: haversine(center, place.location),
    }])
    .filter(({ distanceMeters }) => distanceMeters <= radiusMeters)
    .sort((a, b) => a.distanceMeters - b.distanceMeters)
    .slice(0, 3)
    .map((place) => ({ ...place, distanceMeters: Math.round(place.distanceMeters) }));
}

function reviewAge(days: number) {
  if (days < 30) return relativeTime.format(-days, "day");
  if (days < 365) return relativeTime.format(-Math.floor(days / 30), "month");
  return relativeTime.format(-Math.floor(days / 365), "year");
}

function placementFinding(rating: number | undefined, reviewCount: number, competitors: AuditCompetitor[] | null) {
  if (!reviewCount) return "Votre fiche n’a pas encore de note publiée. Invitez vos clients à partager leur expérience.";
  if (competitors?.length) {
    const average = Math.round(competitors.reduce((total, place) => total + place.reviewCount, 0) / competitors.length);
    if (reviewCount < average) {
      const start = rating !== undefined && rating >= 4 ? "Votre note est bonne, mais votre fiche" : "Votre fiche";
      return `${start} compte ${number.format(reviewCount)} avis, contre ${number.format(average)} en moyenne chez les concurrents affichés.`;
    }
    if (reviewCount > average) {
      return `Avec ${number.format(reviewCount)} avis, votre fiche en compte plus que la moyenne des concurrents affichés (${number.format(average)}).`;
    }
  }
  const count = reviewCount === 1 ? "un avis" : `${number.format(reviewCount)} avis`;
  if (rating === undefined) return `Votre fiche totalise ${count}.`;
  return `Votre fiche affiche une note moyenne de ${number.format(rating)} sur 5 pour ${count}.`;
}

function evaluate(place: z.infer<typeof auditDetailsSchema>, competitors: AuditPreview["competitors"], now: number) {
  const latestReview = Math.max(...(place.reviews ?? []).flatMap(({ publishTime }) => {
    const time = Date.parse(publishTime ?? "");
    return Number.isFinite(time) && time <= now ? [time] : [];
  }));
  const days = latestReview === -Infinity ? null : Math.floor((now - latestReview) / dayMs);
  const hasWebsite = Boolean(place.websiteUri);
  const hasHours = Boolean(place.regularOpeningHours?.periods?.length);
  const reviewCount = place.userRatingCount ?? 0;
  const rating = Math.round((place.rating ?? 0) / 5 * auditScoreLimits.rating);
  const volume = Math.round(Math.min(reviewCount / 200, 1) * auditScoreLimits.volume);
  const freshness = days === null ? 0 : freshnessTiers.find(({ maxDays }) => days <= maxDays)?.points ?? 0;
  const completeness = (hasWebsite ? 10 : 0) + (hasHours ? 15 : 0);
  const score: AuditScore = { total: rating + volume + freshness + completeness, rating, volume, freshness, completeness };

  const freshnessFinding = days === null
    ? "Google n’a fourni aucun avis daté pour cet aperçu."
    : `L’avis le plus récent dans l’échantillon Google a été publié ${reviewAge(days)}.`;

  let completenessFinding = "Ajoutez votre site web et vos horaires pour que vos clients puissent préparer leur visite.";
  if (hasWebsite && hasHours) completenessFinding = "Votre fiche affiche votre site web et vos horaires d’ouverture.";
  else if (hasWebsite) completenessFinding = "Ajoutez vos horaires pour que vos clients sachent quand venir.";
  else if (hasHours) completenessFinding = "Ajoutez votre site web pour que vos clients puissent en savoir plus avant de venir.";

  return {
    reviewCount,
    score,
    findings: [freshnessFinding, completenessFinding, placementFinding(place.rating, reviewCount, competitors)],
  } satisfies Pick<AuditPreview, "reviewCount" | "score" | "findings">;
}

export async function runAuditPreview(
  id: string, hint: AuditPreviewRequest, apiKey: string, signal: AbortSignal,
): Promise<AuditPreview | null> {
  const url = new URL(`${googlePlacesUrl}/${id}`);
  url.searchParams.set("languageCode", "fr");
  const nearbySignal = AbortSignal.any([signal, AbortSignal.timeout(1_000)]);
  const placeRequest = fetchGooglePlaces(url, {
    method: "GET",
    headers: {
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": "id,displayName,rating,userRatingCount,reviews,websiteUri,regularOpeningHours,primaryType,location",
    },
    signal,
  }, auditDetailsSchema);

  function searchFromDetails({ id: foundId, location, primaryType }: z.infer<typeof auditDetailsSchema>) {
    return foundId === id && location && primaryType
      ? findNearby({ location, primaryType }, apiKey, nearbySignal)
      : null;
  }

  const [place, nearby] = await Promise.all([
    placeRequest,
    hint.nearby ? findNearby(hint.nearby, apiKey, nearbySignal) : placeRequest.then(searchFromDetails),
  ]);
  if (place.id !== id) return null;

  // The selection can be stale. Use Google's current type and center if they changed.
  const matches = !hint.nearby || (
    place.primaryType === hint.nearby.primaryType &&
    place.location?.latitude === hint.nearby.location.latitude &&
    place.location?.longitude === hint.nearby.location.longitude
  );
  const competitors = sortCompetitors(id, place.location, matches ? nearby : await searchFromDetails(place));
  return {
    place: { id, name: place.displayName.text, address: hint.address ?? null, rating: place.rating ?? null },
    competitors,
    ...evaluate(place, competitors, Date.now()),
  };
}
