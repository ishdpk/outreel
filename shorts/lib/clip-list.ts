// Finds the clips there are before Claude writes, so it writes shots that footage exists for. Nothing
// here is paid for. A topic with too little footage stops the run, and says what there is instead.

import { clipList, footage, quickClip, shotSeconds } from '../config.ts';
import type { FoundClip } from '../sources/source.ts';
import { TopicDropped } from './errors.ts';
import { isElsewhere, namesHome, type Home } from './other-place.ts';
import { namesIt, namesPlace, wordsOf } from './places.ts';
import type { Purpose } from '../purposes/purpose.ts';
import type { GeminiPlan } from './settings.ts';
import { clipKey } from './used-clips.ts';

/** Words of a topic that say how it is filmed, which few clips mention. */
const VAGUE = new Set(['above', 'below', 'view', 'views', 'video', 'clip']);
const SHOWN_TITLES = 8;
const SHOWN_SUBJECTS = 10;

/** What any clip must be, before anyone looks at it. */
export function canUse(clip: FoundClip, seconds: number, used: Set<string>, plan: GeminiPlan): boolean {
  return (
    clip.seconds >= seconds + footage.spareSeconds &&
    clip.file.bytes <= footage.maxBytes &&
    !used.has(clipKey(clip)) &&
    // The footage check would send its frames to Google, which may train on them.
    !(plan === 'free' && clip.noAiTraining)
  );
}

/** Short searches find more of a city than long ones, because Pixabay matches loosely. */
export function listSearches(topic: string, { city, country }: Home): string[] {
  return asSearches([`${city} ${topic}`, city, ...(country ? [`${city} ${country}`] : [])]);
}

/** The searches for a topic without a city. `choice` is what the person added to it, such as a setting. */
export function topicSearches(topic: string, { search, sameAs }: TopicRules, choice: string[]): string[] {
  const other = groupsOf(topic, sameAs).flatMap(({ names, said }) => names.find((name) => name !== said) ?? []).slice(0, 1);
  return asSearches([topic, ...(search === null || wordsOf(topic).includes(search) ? [] : [`${topic} ${search}`]), ...other, ...choice.slice(0, 1).map((words) => `${topic} ${words}`)]);
}

/** The groups of words for one thing that a topic names, and how it says it. The longest way counts. */
function groupsOf(topic: string, sameAs: string[][]): { names: string[]; said: string }[] {
  const words = wordsIn(topic);
  return sameAs.flatMap((names) => {
    const said = names.filter((name) => wordsIn(name).every((word) => words.includes(word))).sort((a, b) => b.length - a.length)[0];
    return said === undefined ? [] : [{ names, said }];
  });
}

function asSearches(all: string[]): string[] {
  return [...new Set(all.map((query) => query.slice(0, quickClip.maxQueryLength).trim()))];
}

/**
 * The clips Claude can write for: first those of the city that fit the topic, then others of the
 * city, then those that fit the topic and name no place. `sights` are the city's landmarks, and
 * `seconds` how long the shots of its style last.
 */
export function listClips(found: FoundClip[], topic: string, home: Home, sights: string[], used: Set<string>, plan: GeminiPlan = 'free', seconds: Record<number, number> = shotSeconds): FoundClip[] {
  const shortest = Math.min(...Object.values(seconds));
  const usable = [...new Map(found.map((clip) => [clipKey(clip), clip])).values()].filter(
    (clip) => canUse(clip, shortest, used, plan) && !isElsewhere(clip.about, home),
  );
  const fits = fitsTopic(topic, home.city);
  const isOfCity = ({ about }: FoundClip) => namesHome(about, home) || sights.some((name) => namesPlace(about, name));
  const ofCity = usable.filter(isOfCity);
  const fitting = ofCity.filter(fits);
  if (fitting.length < clipList.minClips) throw new TopicDropped(tooFew(home.city, topic, ofCity, fitting.length));
  return [...fitting, ...ofCity.filter((clip) => !fits(clip)), ...usable.filter((clip) => !isOfCity(clip) && fits(clip))].slice(0, clipList.maxClips);
}

type TopicRules = NonNullable<Purpose['topic']>;

/**
 * The clips Claude can write for when there is no city, wherever they were filmed. Those with more of
 * the topic's words come first, and then those that fit what the person added to it.
 */
export function listTopicClips(found: FoundClip[], topic: string, { vague, sameAs }: TopicRules, choice: string[], used: Set<string>, plan: GeminiPlan, seconds: Record<number, number> = shotSeconds): FoundClip[] {
  const shortest = Math.min(...Object.values(seconds));
  const empty = new Set([...VAGUE, ...wordsIn(vague.join(' '))]);
  const groups = groupsOf(topic, sameAs);
  // A word of a group counts even if it says little alone, such as the game in "video game".
  const inGroups = new Set(groups.flatMap(({ said }) => wordsIn(said)));
  const wanted = wordsIn(topic).filter((word) => inGroups.has(word) || !empty.has(word));
  const ranked = [...new Map(found.map((clip) => [clipKey(clip), clip])).values()]
    .filter((clip) => canUse(clip, shortest, used, plan))
    .map((clip) => {
      const words = new Set(wordsIn(clip.about));
      const has = (name: string) => wordsIn(name).every((word) => words.has(word));
      const namesGroupOf = (word: string) => groups.some(({ names, said }) => wordsIn(said).includes(word) && names.some(has));
      return {
        clip,
        shared: wanted.filter((word) => (inGroups.has(word) ? namesGroupOf(word) : words.has(word))).length,
        isChosen: choice.some((phrase) => wordsIn(phrase).every((word) => words.has(word))),
      };
    })
    // At least half of the words, and at least one: a topic of only vague words would fit every clip.
    .filter(({ shared }) => shared > 0 && shared >= wanted.length / 2)
    .sort((a, b) => b.shared - a.shared || Number(b.isChosen) - Number(a.isChosen));
  if (ranked.length < clipList.minClips) {
    throw new TopicDropped(
      `There is not enough footage of "${topic}", so this topic is dropped before Claude is paid. ${ranked.length} usable clips fit it, and it takes ${clipList.minClips}. A plainer or more specific word may find more.`,
    );
  }
  return ranked.slice(0, clipList.maxClips).map(({ clip }) => clip);
}

/** "beaches" is "beach", "ferries" is "ferry" and "boats" is "boat". */
function singular(word: string): string {
  if (word.length <= 3 || word.endsWith('ss')) return word;
  if (word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  return word.replace(/(?<=ch|sh|x|ss)es$|s$/, '');
}

function wordsIn(text: string): string[] {
  return [...new Set(wordsOf(text).map(singular))];
}

/** At least half of the topic's words, where "boats" is also "boat". */
function fitsTopic(topic: string, city: string): (clip: FoundClip) => boolean {
  const cityWords = wordsIn(city);
  const wanted = wordsIn(topic).filter((word) => !cityWords.includes(word) && !VAGUE.has(word));
  return ({ about }) => {
    const words = new Set(wordsIn(about));
    return wanted.filter((word) => words.has(word)).length >= Math.ceil(wanted.length / 2);
  };
}

function tooFew(city: string, topic: string, clips: FoundClip[], fitting: number): string {
  const start = `There is not enough footage of "${topic}" in ${city}, so this topic is dropped before Claude is paid. ${fitting} usable clips fit it, and it takes ${clipList.minClips}.`;
  if (clips.length === 0) return `${start} Pixabay has no usable clips that name ${city}.`;
  const counts = new Map<string, number>();
  // The title, then the tags, then a sentence.
  for (const { about } of clips) {
    const tags = (about.split('. ')[1] ?? '').split(',').map((tag) => tag.trim().toLowerCase().replaceAll('-', ' '));
    for (const tag of new Set(tags)) if (tag && !namesIt(tag, city.toLowerCase())) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  const subjects = [...counts].sort((a, b) => b[1] - a[1]).slice(0, SHOWN_SUBJECTS).map(([tag, count]) => `${tag} (${count})`);
  const titles = clips.slice(0, SHOWN_TITLES).map(({ about }) => `\n- ${about.split('. ')[0]}`);
  return `${start}\nPixabay has ${clips.length} usable clips that name ${city}, such as:${titles.join('')}\nTheir most common subjects: ${subjects.join(', ')}.`;
}

/** What Claude reads about a clip. Each one is on a single line, in quotes, so its text can't look like part of our request. */
export function clipLine({ about, seconds }: FoundClip, index: number): string {
  return `${index + 1} | ${Math.floor(seconds)} s | ${JSON.stringify(about.split(/\s+/).filter(Boolean).slice(0, clipList.maxWords).join(' '))}`;
}
