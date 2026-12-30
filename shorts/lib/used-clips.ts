// Remembers which clips our shorts used, so the same footage doesn't come back for a city too soon.
// Shorts without a city are counted by their purpose instead.
// It is one file for all shorts, in work/, so it never shows our cities in Git.

import { normalizeName } from '../../places/clean.ts';
import { footage } from '../config.ts';
import type { FoundClip } from '../sources/source.ts';
import type { PurposeName } from '../purposes/purpose.ts';
import { fileExists, readJson, saveJson } from './files.ts';

/** `purpose` is only there when there is no city. */
type UsedClip = { clip: string; city: string | null; purpose?: PurposeName; shortId: string; usedAt: string };
type Short = { id: string; city: string | null; purpose?: PurposeName };

function groupOf({ city, purpose }: Short): Pick<UsedClip, 'city' | 'purpose'> {
  return city === null ? { city, purpose } : { city: normalizeName(city) };
}

export function clipKey({ source, credit }: Pick<FoundClip, 'source' | 'credit'>): string {
  return `${source}-${credit.id}`;
}

/** Clips other shorts used for this city, or this purpose if there is no city, lately. A short's own clips don't count against it when it resumes. */
export function recentlyUsed(file: string, short: Short, now: Date): Set<string> {
  const { city, purpose } = groupOf(short);
  const oldest = now.getTime() - footage.reuseAfterDays * 86_400_000;
  return new Set(
    read(file)
      .filter((used) => used.shortId !== short.id && used.city === city && used.purpose === purpose && new Date(used.usedAt).getTime() > oldest)
      .map(({ clip }) => clip),
  );
}

/**
 * Replaces what this short had before, in case it was finished again with other clips. A clip it
 * already had keeps its date, so running a finished short again doesn't block the clip for longer.
 */
export function markUsed(file: string, short: Short, clips: string[], now: Date): void {
  const { id } = short;
  const all = read(file);
  const others = all.filter(({ shortId }) => shortId !== id);
  const mine = clips.map((clip) => {
    const before = all.find((used) => used.shortId === id && used.clip === clip);
    return before ?? { clip, ...groupOf(short), shortId: id, usedAt: now.toISOString() };
  });
  saveJson(file, [...others, ...mine]);
}

function read(file: string): UsedClip[] {
  return fileExists(file) ? readJson<UsedClip[]>(file) : [];
}
