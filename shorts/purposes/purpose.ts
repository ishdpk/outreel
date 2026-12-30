// What makes one kind of short different from another. The stages are shared, and ask the purpose for
// the rest: its words for Claude and Gemini, and whether it is about a city.

import { ShortsError } from '../lib/errors.ts';
import { travel } from './travel.ts';

export const PURPOSES = ['travel', 'food', 'entertainment'] as const;
export type PurposeName = (typeof PURPOSES)[number];

export type Purpose = {
  name: PurposeName;
  /** With a city, clips have to be of it, and a famous sight can be named. Without one, no place is named at all. */
  hasCity: boolean;
  /** Goes into Claude's instructions, in prompts/script.ts. */
  script: {
    /** The kind of video, as in "silent travel videos". */
    kind: string;
    /** Who watches, and what it should feel like. */
    audience: string;
    /** Who the words on screen speak to. */
    reader: string;
    /** One good answer to "what has to be visible". */
    mustShowExample: string;
    /** What not to ask of a clip unless its own text says it has it. */
    leaveOut: string;
    /** The tone of the words on screen, with good and bad examples. */
    tone: string;
    /** Which moods suit which scenes, one line each. */
    music: string[];
  };
  /** Goes into Gemini's instructions, in prompts/footage-check.ts. */
  check: { kind: string; viewers: string };
  /** Words this purpose may not put on screen, on top of those that no short may. */
  claims: RegExp | null;
};
export type Purposes = Partial<Record<PurposeName, Purpose>>;

/** The ones that are built. */
export const purposes: Purposes = { travel };

/** Shorts from before there were purposes are travel. Tests bring their own list. */
export function purposeOf({ purpose = 'travel' }: { purpose?: PurposeName }, from: Purposes = purposes): Purpose {
  const found = from[purpose];
  if (!found) throw new ShortsError(`The builder can't make ${purpose} shorts yet. It can make: ${Object.keys(from).join(', ')}.`);
  return found;
}
