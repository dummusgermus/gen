export interface StandesamtMapping {
  /** Exact place name as used in people.json locations */
  place: string;
  /** Civil registry office responsible for this place (fill in manually) */
  standesamt?: string;
  /** Optional notes, e.g. historical jurisdiction or uncertainty */
  note?: string;
}

/**
 * Place → Standesamt mapping.
 * Loaded from standesaemter.json in the connected local data folder.
 */
let standesamtByPlace = new Map<string, StandesamtMapping>();

export function setStandesamtMappings(mappings: StandesamtMapping[]): void {
  standesamtByPlace = new Map(
    mappings
      .filter((entry) => entry && typeof entry.place === 'string' && entry.place.trim())
      .map((entry) => [entry.place, entry])
  );
}

export function getStandesamtForPlace(place: string | undefined | null): string | undefined {
  if (!place) return undefined;
  const value = standesamtByPlace.get(place)?.standesamt?.trim();
  return value || undefined;
}

export function getStandesamtMapping(place: string | undefined | null): StandesamtMapping | undefined {
  if (!place) return undefined;
  return standesamtByPlace.get(place);
}
