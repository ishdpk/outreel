// What makes one kind of short different from another. The stages are shared, and ask the purpose for
// the rest: its words for Claude and Gemini, whether it is about a city, and what else can be asked for.

import { ShortsError } from '../lib/errors.ts';
import type { StyleName } from '../lib/styles.ts';
import { entertainment } from './entertainment.ts';
import { food } from './food.ts';
import { travel } from './travel.ts';

export const PURPOSES = ['travel', 'food', 'entertainment'] as const;
export type PurposeName = (typeof PURPOSES)[number];

/** A yes-or-no question only this purpose asks Gemini about a clip. Any answer but `good` rejects it, for every shot. */
export type OwnQuestion = { name: string; ask: string; good: boolean; problem: string };

/** One thing a person can add to the topic. It steers the search, and no clip is dropped for it. */
export type Choice = {
  /** Its name on the command line, without the dashes. */
  option: ChoiceOption;
  label: string;
  /** What to search for with each value, and which words in a clip's text show that it fits. */
  values: Record<string, string[]>;
};
export const CHOICE_OPTIONS = ['setting', 'time'] as const;
export type ChoiceOption = (typeof CHOICE_OPTIONS)[number];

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
    /** What the words on screen can name and what they leave out. How they sound is the same for every purpose. */
    about: string;
    /** What the joke can be about, in the two styles that have one. */
    moments: string;
    /** For each style, a few whole videos: the lines of one are split by " / ". Claude is told never to reuse them. */
    examples: Record<StyleName, string[]>;
    /** Which moods suit which scenes, one line each. */
    music: string[];
  };
  /** Goes into Gemini's instructions, in prompts/footage-check.ts. */
  check: { kind: string; viewers: string; questions: OwnQuestion[] };
  /** Words this purpose may not put on screen, on top of those that no short may. */
  claims: RegExp | null;
  /** Names with a capital that are fine on screen, although our code would take them for places. */
  names: RegExp | null;
  /** How clips of a topic are found when there is no city. Null with one. */
  topic: {
    /** Added to the topic for a second search, if there is one. */
    search: string | null;
    /** Words that say nothing about which clips fit. */
    vague: string[];
    /** Words for the same thing. A clip with any of a group fits a topic with another, and one of them is searched for too. */
    sameAs: string[][];
    choice: Choice;
  } | null;
};
export type Purposes = Partial<Record<PurposeName, Purpose>>;

/** The ones that are built. */
export const purposes: Purposes = { travel, food, entertainment };

/** What to search for with the choice a person made, best first. Empty if there is none. */
export function choiceWords({ choice }: { choice?: string | null }, { topic }: Purpose): string[] {
  return (choice && topic?.choice.values[choice]) || [];
}

/** Shorts from before there were purposes are travel. Tests bring their own list. */
export function purposeOf({ purpose = 'travel' }: { purpose?: PurposeName }, from: Purposes = purposes): Purpose {
  const found = from[purpose];
  if (!found) throw new ShortsError(`The builder can't make ${purpose} shorts yet. It can make: ${Object.keys(from).join(', ')}.`);
  return found;
}
