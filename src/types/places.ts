export interface PlaceSuggestion {
  placeId: string;
  mainText: string;
  secondaryText: string;
}

export interface PlaceDetails {
  id: string;
  formattedAddress: string | null;
  location: {
    latitude: number;
    longitude: number;
  };
  primaryType?: string;
}

export interface NearbyPlaceContext {
  location: PlaceDetails["location"];
  primaryType: string;
}

export interface SelectedPlace {
  place_id: string;
  name: string;
  address: string;
  location: PlaceDetails["location"];
  primaryType?: string;
}
