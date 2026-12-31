// The styles of a quick clip: what the words do, and how many shots there are. A style with an overlay has words that
// belong to the whole video, not to one shot. Its instructions are in prompts/script.ts, and its look in template/.

import { shotSeconds } from '../config.ts';

export const STYLES = ['group-chat', 'this-or-that', 'top-3', 'one-line', 'captions'] as const;
export type StyleName = (typeof STYLES)[number];
/** What a short gets when nobody asked for a style. Captions are only made on request. */
const TAKES_TURNS = STYLES.filter((name) => name !== 'captions');

export type StyleRules = {
  minShots: number;
  maxShots: number;
  /** How long each shot lasts, by how many there are. */
  seconds: Record<number, number>;
  /** Whether the video still makes sense when no clip passes for one shot. */
  canLoseShots: boolean;
};

const rules: Record<StyleName, StyleRules> = {
  'group-chat': { minShots: 1, maxShots: 3, seconds: { 1: 10, 2: 5, 3: 4 }, canLoseShots: true },
  'this-or-that': { minShots: 2, maxShots: 2, seconds: { 2: 5 }, canLoseShots: false },
  'top-3': { minShots: 3, maxShots: 3, seconds: { 3: 4 }, canLoseShots: false },
  'one-line': { minShots: 3, maxShots: 5, seconds: { 3: 3, 4: 2, 5: 2 }, canLoseShots: true },
  captions: { minShots: 1, maxShots: 3, seconds: shotSeconds, canLoseShots: true },
};

/** Shorts from before there were styles have captions. */
export function styleNameOf({ style }: { style?: StyleName }): StyleName {
  return style ?? 'captions';
}

export function styleOf(short: { style?: StyleName }): StyleRules {
  return rules[styleNameOf(short)];
}

/** The same ID always gives the same style, and different ones are spread over all of them. */
export function styleFor(id: string): StyleName {
  const sum = [...id].reduce((total, letter) => (total * 31 + letter.codePointAt(0)!) % 1_000_003, 7);
  return TAKES_TURNS[sum % TAKES_TURNS.length];
}
