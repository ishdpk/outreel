// Where a short is set. Every stage that cares asks here, so a short without a city is handled in one place.

import type { StageContext } from '../stages/stage.ts';
import { homeOf, type Home } from './other-place.ts';
import { readPlaces, sightsOf, type SavedPlaces } from './places.ts';

/** `home` and `saved` are null for a short without a city. Then no place is named, and a clip from anywhere will do. */
export type Where = { saved: SavedPlaces; home: Home; sights: string[] } | { saved: null; home: null; sights: string[] };

export function whereOf({ request, placesFolder }: Pick<StageContext, 'request' | 'placesFolder'>): Where {
  if (request.city === null) return { saved: null, home: null, sights: [] };
  const saved = readPlaces(placesFolder, request.city, request.areaId);
  return { saved, home: homeOf(saved.area, request.city), sights: sightsOf(saved.area) };
}
