// Stage 3 in PRD section 11: finds the clips there are, and then Claude writes the shot list for them. Its answer is checked here, and goes back
// once with the problems. If it is still wrong, the topic is dropped. A person still reads every
// short before it goes live, because no list of words can catch every fact or place.

import { join } from 'node:path';

import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';

import { normalizeName } from '../../places/clean.ts';
import { clipList, footage, quickClip, scriptModel, words as wordLimits } from '../config.ts';
import { listClips, listSearches, listTopicClips, topicSearches } from '../lib/clip-list.ts';
import { ServiceError, ShortsError, TopicDropped } from '../lib/errors.ts';
import { saveJson } from '../lib/files.ts';
import { moodProblems, moodsToOffer, MOODS, MUSIC_FOLDER, type Mood } from '../lib/music.ts';
import { choosePlaces, hasOurLetters, namesPlace, type PlaceChoice } from '../lib/places.ts';
import { Tries } from '../lib/retry.ts';
import { readGeminiPlan, readSetting } from '../lib/settings.ts';
import { clipKey, recentlyUsed } from '../lib/used-clips.ts';
import { styleNameOf, styleOf, type StyleName } from '../lib/styles.ts';
import { whereOf, type Where } from '../lib/where.ts';
import { wordingProblems } from '../lib/wording.ts';
import { scriptCorrection, scriptRequest, scriptRulesFor } from '../prompts/script.ts';
import { choiceWords, purposeOf, type Purpose } from '../purposes/purpose.ts';
import { ShotList, type Overlay } from '../schema.ts';
import { searchPixabay } from '../sources/pixabay.ts';
import type { FoundClip } from '../sources/source.ts';
import type { ShortRequest, Stage, StageContext } from './stage.ts';

/** Words the prompt bans because they claim something about a place, and numbers written out. */
const CLAIMS =
  /\b(free|quiet|empty|cheap(est)?|famous|since|best|oldest|newest|tallest|highest|biggest|largest|smallest|longest|busiest|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\w+teen|(twen|thir|for|fif|six|seven|eigh|nine)ty|hundreds?|thousands?|millions?)\b/i;
/** Nobody we know was there, because it is stock footage. */
const FIRSTHAND = /\b(I|we)(['’]ve)? (just |finally |once )?(tried|made|ate|had|went|found|visited|cooked|baked|ordered|tasted|filmed|stayed|discovered)\b/i;
/** Capitalized in English, but not places. */
const DATES = /^(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)days?$|^(January|February|March|April|May|June|July|August|September|October|November|December)$/;

/** What Claude fills in. The rest of the shot list never changes for a quick clip, so our code adds it. */
const Draft = z.object({
  title: z.string(),
  mood: z.enum(MOODS),
  segments: z.array(
    z.object({
      screenText: z.string().nullable(),
      query: z.string(),
      backupQuery: z.string(),
      mustShow: z.string(),
      placeId: z.string().nullable(),
      /** Claude knows "Dumbo" is a place where our code would only see the start of a sentence. */
      placesNamed: z.array(z.string()),
      /** Numbers from the list of clips. */
      clips: z.array(z.number()),
    }),
  ),
});

/** What Claude fills in for a style whose words belong to the whole video. Each style has only the parts it uses. */
const text = z.string();
const StyledShot = z.object({ query: text, backupQuery: text, mustShow: text, clips: z.array(z.number()) });
const styled = <Words extends z.ZodRawShape, Shot extends z.ZodRawShape>(own: Words, shot: Shot) =>
  z.object({ title: text, mood: z.enum(MOODS), ...own, namesUsed: z.array(text), segments: z.array(StyledShot.extend(shot)) });
const drafts = {
  'group-chat': styled({ messages: z.array(z.object({ from: z.enum(['me', 'them']), text })) }, {}),
  'this-or-that': styled({ headline: text, closer: text }, { label: text }),
  'top-3': styled({ headline: text }, { label: text }),
  'one-line': styled({ headline: text }, {}),
  captions: Draft,
} satisfies Record<StyleName, z.ZodType>;
/** Any styled draft, with the parts that its style may lack. */
type StyledDraft = { title: string; mood: Mood; namesUsed: string[]; headline?: string; closer?: string; messages?: Overlay['messages']; segments: (z.infer<typeof StyledShot> & { label?: string })[] };

/** `mood` picks the music. `clips` is what Claude chose from. Older shorts have neither. */
export type ScriptResult = { shotList: ShotList; places: PlaceChoice[]; mood?: Mood; clips?: FoundClip[] };

export const scriptStage: Stage = {
  name: 'script',
  async run(context): Promise<ScriptResult> {
    const { request, folder, log } = context;
    const purpose = purposeOf(request, context.purposes);
    const choice = choiceWords(request, purpose);
    // First, because without music there is no point in paying for a script.
    const moods = moodsToOffer({ ...request, topic: [request.topic, ...choice.slice(0, 1)].join(' ') }, context.musicFolder ?? MUSIC_FOLDER, context.tracks);
    const where = whereOf(context);
    const places = where.home ? choosePlaces(where.saved, request.topic, where.home.city) : [];
    const tries = new Tries(log, context.retryWaitMs);
    const clips = await findClips(context, tries, where, purpose);
    const offered = places.filter(({ name }) => clips.some(({ about }) => namesPlace(about, name)));
    const style = styleNameOf(request);
    const isCaptions = style === 'captions';
    const rules = scriptRulesFor(purpose, style);
    const ask = scriptRequest(request, offered, moods, clips, choice.length > 0 ? `${purpose.topic!.choice.label}: ${choice[0]}` : null, isCaptions);

    let message = ask;
    /** A script that follows the rules but may sound like an AI. Better than none if the next try is worse. */
    let kept: ScriptResult | null = null;
    for (let attempt = 1; ; attempt += 1) {
      let answer: Anthropic.Message;
      try {
        answer = await tries.call(() => askClaude(context, rules, message));
      } catch (error) {
        if (!kept) throw error;
        log('Claude could not be asked again, so the first words stay.');
        return kept;
      }
      saveJson(join(folder, `script-answer-${attempt}.json`), answer);
      const { shotList, mood, problems, text } = readAnswer(answer, request, places, moods, clips, purpose);
      const wording = shotList ? wordingProblems(wordsOn(shotList), isCaptions) : [];
      if (shotList && mood) {
        const result = { shotList, places, mood, clips };
        const isLast = attempt === 2 || !tries.take();
        if (wording.length === 0 || isLast) {
          if (wording.length > 0) log(`Read the words before you post this:\n- ${wording.join('\n- ')}`);
          log(`Mood: ${mood}${request.mood ? ', set by you' : ', chosen by Claude'}.`);
          return result;
        }
        kept = result;
        log('The words sound like an AI wrote them. Asking Claude to say them another way.');
      } else {
        const list = `\n- ${problems.join('\n- ')}`;
        if (attempt === 2 && kept) {
          log('The second try broke our rules, so the first words stay.');
          return kept;
        }
        if (attempt === 2) throw new TopicDropped(`Claude's shot list broke the rules twice, so this topic is dropped:${list}`);
        if (!tries.take()) throw new ShortsError(`Claude's shot list broke the rules, and no tries are left:${list}`);
        log(`The shot list broke ${problems.length} of our rules. Asking Claude to fix it.`);
      }
      message = `${ask}\n\n${scriptCorrection(text, [...problems, ...wording])}`;
    }
  },
};

async function findClips(context: StageContext, tries: Tries, { home, sights }: Where, purpose: Purpose): Promise<FoundClip[]> {
  const { request, workFolder, env, fetch, now, log } = context;
  const search = { env, fetch, now, cacheFolder: join(workFolder, 'searches') };
  const choice = choiceWords(request, purpose);
  const searches = home ? listSearches(request.topic, home) : topicSearches(request.topic, purpose.topic!, choice);
  const found: FoundClip[] = [];
  for (const query of searches) found.push(...(await tries.call(() => searchPixabay(query, search))));
  const used = recentlyUsed(join(workFolder, 'used-clips.json'), request, now);
  const plan = readGeminiPlan(env);
  const clips = home ? listClips(found, request.topic, home, sights, used, plan, styleOf(request).seconds) : listTopicClips(found, request.topic, purpose.topic!, choice, used, plan, styleOf(request).seconds);
  log(`Found ${clips.length} clips for Claude to choose from.`);
  return clips;
}

async function askClaude({ request, env, fetch, spending }: StageContext, rules: string, content: string): Promise<Anthropic.Message> {
  const client = new Anthropic({
    apiKey: readSetting(env, 'ANTHROPIC_API_KEY'),
    // Set here so that settings of other tools on this computer can't send our key somewhere else.
    authToken: null,
    baseURL: 'https://api.anthropic.com',
    // Our own code counts tries and checks the cap before each one.
    maxRetries: 0,
    logLevel: 'off',
    timeout: 120_000,
    fetch,
  });
  const body: Anthropic.MessageCreateParamsNonStreaming = {
    model: scriptModel.name,
    max_tokens: scriptModel.maxOutputTokens,
    system: rules,
    messages: [{ role: 'user', content }],
    output_config: { effort: scriptModel.effort, format: zodOutputFormat(drafts[styleNameOf(request)]) },
  };
  return spending.pay('Claude, script', highestCost(body), async () => {
    try {
      const answer = await client.messages.create(body);
      return { answer, usd: costOf(answer.usage.input_tokens, answer.usage.output_tokens) };
    } catch (error) {
      throw new ServiceError('Claude', error instanceof Anthropic.APIError ? error.status : undefined);
    }
  });
}

/** A token is never shorter than a byte. The extra covers the instructions Anthropic adds for the format. */
function highestCost(body: Anthropic.MessageCreateParamsNonStreaming): number {
  return costOf(Buffer.byteLength(JSON.stringify(body)) + 2000, body.max_tokens);
}

function costOf(inputTokens: number, outputTokens: number): number {
  return (inputTokens * scriptModel.inputPrice + outputTokens * scriptModel.outputPrice) / 1_000_000;
}

/** Either a shot list that passes every rule, or what is wrong with it. */
export function readAnswer(
  answer: Pick<Anthropic.Message, 'content' | 'stop_reason'>,
  request: Pick<ShortRequest, 'id' | 'format' | 'city' | 'mood' | 'style'>,
  places: PlaceChoice[],
  moods: Mood[],
  clips: FoundClip[],
  words: WordRules = NO_WORD_RULES,
): { shotList: ShotList | null; mood?: Mood; problems: string[]; text: string } {
  const text = answer.content.filter((block) => block.type === 'text').at(-1)?.text ?? '';
  if (answer.stop_reason === 'refusal') throw new TopicDropped('Claude refused to write about this topic.');
  // With any other stop reason the JSON can be cut short.
  if (answer.stop_reason !== 'end_turn') {
    return { shotList: null, problems: [`The answer was not finished (${answer.stop_reason})`], text };
  }
  const style = styleNameOf(request);
  if (style !== 'captions') return readStyled(text, style, request, moods, clips, words);
  const draft = Draft.safeParse(parseJson(text));
  if (!draft.success) return { shotList: null, problems: issuesOf(draft.error), text };

  const parsed = ShotList.safeParse({
    id: request.id,
    format: request.format,
    city: request.city,
    title: draft.data.title,
    segments: draft.data.segments.map(({ placesNamed: _, clips: numbers, ...segment }) => ({
      voice: null,
      ...segment,
      sourceUrl: null,
      clips: keysOf(numbers, clips),
    })),
  });
  if (!parsed.success) return { shotList: null, problems: issuesOf(parsed.error), text };
  // A person's choice always wins, so it isn't checked.
  const mood = request.mood ?? draft.data.mood;
  const problems = [...(request.mood ? [] : moodRules(mood, moods, parsed.data, places)), ...quickClipProblems(parsed.data, places, words), ...fallbackProblems(parsed.data, places), ...undeclaredPlaces(draft.data, request.city, places, words), ...sameLines(parsed.data), ...clipProblems(parsed.data, places, clips)];
  return { shotList: problems.length === 0 ? parsed.data : null, mood, problems, text };
}

/** The same for a style whose words belong to the whole video. None of them can name a place. */
function readStyled(answer: string, style: StyleName, request: Pick<ShortRequest, 'id' | 'format' | 'city' | 'mood'>, moods: Mood[], clips: FoundClip[], words: WordRules) {
  const draft = drafts[style].safeParse(parseJson(answer));
  if (!draft.success) return { shotList: null, problems: issuesOf(draft.error), text: answer };
  const { title, headline = null, closer = null, messages = [], namesUsed, segments, ...rest } = draft.data as StyledDraft;
  const parsed = ShotList.safeParse({
    id: request.id,
    format: request.format,
    city: request.city,
    title,
    style,
    overlay: { headline, closer, messages },
    segments: segments.map(({ label = null, clips: numbers, ...segment }) => ({
      voice: null, ...segment, screenText: label, placeId: null, sourceUrl: null, clips: keysOf(numbers, clips),
    })),
  });
  if (!parsed.success) return { shotList: null, problems: issuesOf(parsed.error), text: answer };
  const mood = request.mood ?? rest.mood;
  // Claude may list a cuisine too, which is not a place.
  const named = namesUsed.filter((name) => !isAllowedName(name, words.names));
  const { minShots } = styleOf({ style });
  const problems = [
    ...(segments.length < minShots ? [`There are ${segments.length} shots. It takes at least ${minShots}`] : []),
    ...(request.mood ? [] : moodRules(mood, moods, parsed.data, [])),
    ...quickClipProblems(parsed.data, [], words),
    ...(named.length > 0 ? [`namesUsed has a name that can't be on screen: ${named.join(', ')}`] : []),
    ...sameLines(parsed.data),
    ...clipProblems(parsed.data, [], clips),
  ];
  return { shotList: problems.length === 0 ? parsed.data : null, mood, problems, text: answer };
}

/** Two shots with the same words. Only asked of a new script, so older shorts aren't held back for it. */
function sameLines({ segments }: ShotList): string[] {
  const lines = segments.flatMap(({ screenText }) => normalizeName(screenText ?? '') || []);
  return new Set(lines).size < lines.length ? ['Two shots have the same words'] : [];
}

/** The clips behind the numbers Claude gave, each one once. */
function keysOf(numbers: number[], clips: FoundClip[]): string[] {
  return [...new Set(numbers)].flatMap((number) => (clips[number - 1] ? clipKey(clips[number - 1]) : []));
}

/** Every line on screen, in about the order it is read. */
export function wordsOn({ overlay, segments }: Pick<ShotList, 'overlay' | 'segments'>): (string | null)[] {
  return [overlay?.headline ?? null, ...(overlay?.messages ?? []).map((message) => message.text), ...segments.map(({ screenText }) => screenText), overlay?.closer ?? null];
}

function moodRules(mood: Mood, offered: Mood[], { city, segments }: ShotList, places: PlaceChoice[]): string[] {
  if (!offered.includes(mood)) return [`The mood ${mood} was not offered. Choose from: ${offered.join(', ')}`];
  // Only what viewers see and read. A name such as "Miami Beach" doesn't mean there is a beach in the shot.
  const names = [...(city === null ? [] : [city]), ...places.map(({ name }) => name)];
  const withoutNames = (text: string) => names.reduce((rest, name) => rest.replaceAll(name, ''), text);
  return moodProblems(mood, segments.flatMap(({ screenText, mustShow }) => [screenText ?? '', mustShow]).map(withoutNames));
}

/** Places Claude says its text names, apart from the one it gave the ID of and that one's city. */
function undeclaredPlaces({ segments }: z.infer<typeof Draft>, city: string | null, places: PlaceChoice[], { names }: WordRules): string[] {
  return segments.flatMap(({ placeId, placesNamed }, index) => {
    const place = places.find(({ id }) => id === placeId);
    const others = placesNamed.filter((name) => !isAllowedName(name, names)).filter((name) => !place || (name !== place.name && name !== city));
    return others.length > 0 ? [`Shot ${index + 1}: placesNamed has a place without its placeId: ${others.join(', ')}`] : [];
  });
}

/** Claude may list a cuisine too, which is not a place. */
function isAllowedName(name: string, names: RegExp | null): boolean {
  return lowered(name, names) !== name && lowered(name, names) === name.toLowerCase();
}

/** Details that only some clips have. A shot may ask for one if a clip it can use has it. */
const DETAILS = [
  { name: 'speed', words: /\b(fast|quick|quickly|speed\w*|racing|rushing)\b/i },
  { name: 'night or lights', words: /\b(night|nighttime|lit(?! by (\w+ )*sun)|lights|illuminated|glowing|neon)\b/i },
  { name: 'dusk or sunset', words: /\b(dusk|sunsets?|twilight|evening|golden (hour|light))\b/i },
  { name: 'dawn or sunrise', words: /\b(dawn|sunrise|morning)\b/i },
  { name: 'daylight', words: /\b(day|daylight|daytime|midday|noon|sunny|sunlight|sunlit)\b/i },
  ...['long-?\\s?tail(ed)?', 'speed-?\\s?boats?', 'motor-?\\s?boats?', 'sail-?\\s?boats?', 'ferry|ferries', 'yachts?', 'canoes?', 'kayaks?', 'paddle-?\\s?boats?', 'cruise', 'gondolas?', 'row-?\\s?boats?', 'catamarans?', 'wooden (\\w+ )?boats?'].map((words) => ({
    name: 'a type of boat',
    words: new RegExp(`\\b(${words})\\b`, 'i'),
  })),
];

/** Whether the clips Claude was shown can fill its shots. Only asked of a new script, because older ones had no list. */
export function clipProblems({ city, style, segments }: ShotList, places: PlaceChoice[], found: FoundClip[]): string[] {
  // Fewer shots are longer, so a clip can be long enough for three shots and too short for one.
  const needed = (styleOf({ style }).seconds[segments.length] ?? 0) + footage.spareSeconds;
  return segments.flatMap(({ clips = [], mustShow, backupQuery, placeId }, index) => {
    const listed = found.filter((clip) => clips.includes(clipKey(clip)));
    const texts = listed.filter(({ seconds }) => seconds >= needed).map(({ about }) => about);
    const place = places.find(({ id }) => id === placeId);
    const asked = DETAILS.filter(({ words }) => words.test(mustShow) && !texts.some((text) => words.test(text)));
    return [
      (listed.length === 0 || clips.length > clipList.perShot) && `clips needs 1 to ${clipList.perShot} numbers from the list`,
      listed.length > 0 && texts.length === 0 && `its clips are too short. With this many shots, one has to be at least ${needed} s long`,
      city !== null && !includesName(backupQuery, city) && `backupQuery does not have the city, ${city}`,
      place && !texts.some((text) => namesPlace(text, place.name)) && `none of its clips names "${place.name}", so it can't be named`,
      ...asked.map(({ name, words }) => `mustShow asks for ${name} ("${words.exec(mustShow)![0]}"), and none of its clips has it`),
    ].flatMap((problem) => (problem ? [`Shot ${index + 1}: ${problem}`] : []));
  });
}

/** What a script needs so that the short still works when the footage check can't confirm a place. */
export function fallbackProblems({ segments }: ShotList, places: PlaceChoice[]): string[] {
  const problems = segments.flatMap(({ mustShow, placeId }, index) => {
    // One word, such as a park called "Park", can also be an ordinary word. It counts if it is the
    // place of this shot, or has a capital that isn't the start of the sentence.
    const later = mustShow.split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(1);
    const named = places.filter(
      ({ id, name }) => includesName(mustShow, name) && (id === placeId || normalizeName(name).includes(' ') || later.includes(name)),
    );
    return named.map(({ name }) => `Shot ${index + 1}: mustShow names "${name}". Describe the kind of view instead`);
  });
  if (!segments.some(({ screenText, placeId }) => screenText?.trim() && placeId === null)) {
    problems.push('No shot has text that names no place, so the clip could end up with no words');
  }
  return problems;
}

/** What a purpose bans and allows on top of the rules for every quick clip. */
export type WordRules = Pick<Purpose, 'claims' | 'names'>;
const NO_WORD_RULES: WordRules = { claims: null, names: null };

/** Takes the capitals off the names a purpose allows, so they read as ordinary words. */
function lowered(text: string, names: RegExp | null): string {
  return names === null ? text : text.replace(names, (name) => name.toLowerCase());
}

/** The rules for a quick clip that the shot list format itself doesn't hold. */
export function quickClipProblems(shotList: ShotList, places: PlaceChoice[], words: WordRules = NO_WORD_RULES): string[] {
  const { title, city, segments } = shotList;
  const { claims, names } = words;
  const problems = shotList.overlay ? overlayProblems(shotList, words) : [];
  const { maxShots } = styleOf(shotList);
  if (segments.length > maxShots) problems.push(`There are ${segments.length} shots. The most is ${maxShots}`);
  // A sight's own name can hold a number.
  const titleWithoutPlaces = places.reduce((text, { name }) => text.replaceAll(name, 'it'), title);
  if (/\p{N}/u.test(titleWithoutPlaces)) problems.push('The title has a number in it');

  segments.forEach(({ voice, sourceUrl, screenText, query, backupQuery, placeId }, index) => {
    const report = (problem: string) => problems.push(`Shot ${index + 1}: ${problem}`);
    if (voice !== null) report('a quick clip has no voice');
    if (sourceUrl !== null) report('a quick clip states no facts, so it has no source');
    for (const search of [query, backupQuery]) {
      if (search.length > quickClip.maxQueryLength) report(`a search is longer than ${quickClip.maxQueryLength} characters`);
    }

    const place = places.find(({ id }) => id === placeId);
    if (placeId !== null && !place) report('placeId is not in the list of places');
    if (shotList.overlay) return;
    if (screenText === null) {
      if (placeId !== null) report('placeId is set, but no text names the place');
      return;
    }
    if (screenText.trim() === '') report('screenText is empty. Use null for no text');
    if (screenText.length > quickClip.maxTextLength) report(`screenText is longer than ${quickClip.maxTextLength} characters`);
    for (const problem of signProblems(screenText)) report(`screenText ${problem}`);
    if (place && !screenText.includes(place.name)) report(`screenText does not name "${place.name}" exactly as listed`);

    // Once a sight is confirmed, its city is too. Without one, the city is a place like any other.
    const rest = place ? screenText.replaceAll(place.name, 'it').replaceAll(city ?? place.name, 'it') : screenText;
    for (const problem of factProblems(rest, claims)) report(problem);
    const firsthand = FIRSTHAND.exec(rest)?.[0];
    if (firsthand) report(`"${firsthand}" says that we were there, and this is stock footage`);
    // One word, such as a park called "Park" or a city called "Nice", can also be an ordinary word.
    const others = [...places.map(({ name }) => name), ...(city === null ? [] : [city])].filter((name) => normalizeName(name).includes(' '));
    const named = [...others.filter((name) => includesName(rest, name)), ...capitalized(lowered(rest, names))];
    if (city !== null && new RegExp(`(^|[^\\p{L}])${RegExp.escape(city)}([^\\p{L}]|$)`, 'u').test(rest)) named.push(city);
    if (named.length > 0) report(`screenText names a place without its placeId: ${[...new Set(named)].join(', ')}`);
  });
  return problems;
}

function signProblems(text: string): string[] {
  return [
    ...(hasOurLetters(text) ? [] : ['has a character our font lacks, such as an emoji or an arrow']),
    ...(text.includes('!') ? ['has an exclamation mark'] : []),
  ];
}

function factProblems(text: string, claims: RegExp | null): string[] {
  const claim = (CLAIMS.exec(text) ?? claims?.exec(text))?.[0];
  return [...(/\p{N}/u.test(text) ? ['screenText has a number in it, which reads as a fact'] : []), ...(claim ? [`"${claim}" in screenText reads as a fact`] : [])];
}

/** Words people shout in a chat. Any other word in capitals could be a name, such as NYC. */
const SHOUTS = /\b(WHAT|WHERE|WHEN|WHY|WHO|HOW|NO|YES|NOW|STOP|WAIT|OK|OMG|LOL|HELLO|PLEASE|BRO|NEVER|AGAIN|ALL|YOU|ME|OUT|STILL|ALREADY|TODAY|HURRY|REALLY|SERIOUSLY)\b/g;

/** The rules for words that belong to the whole video: what each style needs, and what no words may say. */
function overlayProblems({ style, city, overlay, segments }: ShotList, { claims, names }: WordRules): string[] {
  const { headline, closer, messages } = overlay!;
  const { minShots } = styleOf({ style });
  const isChat = style === 'group-chat';
  const hasLabels = style === 'this-or-that' || style === 'top-3';
  const { headline: maxHeadline, label, closer: maxCloser, message, minMessages, maxMessages, wholeChat } = wordLimits;
  const speakers = new Set(messages.map(({ from }) => from));
  const lines = [
    ...(isChat ? [] : [{ name: 'headline', text: headline, most: maxHeadline }]),
    ...(style === 'this-or-that' ? [{ name: 'closer', text: closer, most: maxCloser }] : []),
    ...messages.map(({ text }, i) => ({ name: `message ${i + 1}`, text, most: message })),
    ...(hasLabels ? segments.map(({ screenText }, i) => ({ name: `label ${i + 1}`, text: screenText, most: label })) : []),
  ];
  return [
    // Shots that were left out later are the footage check's business, so this only counts for a style that needs them all.
    ...(segments.length < minShots && !styleOf({ style }).canLoseShots ? [`There are ${segments.length} shots. It takes ${minShots}`] : []),
    ...(isChat && (messages.length < minMessages || messages.length > maxMessages) ? [`There are ${messages.length} messages. It takes ${minMessages} to ${maxMessages}`] : []),
    ...(messages.reduce((sum, { text }) => sum + text.length, 0) > wholeChat ? [`The chat is longer than ${wholeChat} characters`] : []),
    ...(isChat && speakers.size < 2 ? ['Only one person writes in the chat'] : []),
    ...(style === 'this-or-that' && !headline?.trim().endsWith('?') ? ['headline is not a question'] : []),
    ...lines.flatMap(({ name, text, most }) => {
      if (!text?.trim()) return [`${name} is empty`];
      const others = capitalized(lowered(isChat ? text.replace(SHOUTS, (word) => word.toLowerCase()) : text, names));
      if (city !== null && includesName(text, city)) others.push(city);
      // The people in a chat are made up, so they can say what they did.
      const firsthand = isChat ? undefined : FIRSTHAND.exec(text)?.[0];
      return [
        ...(text.length > most ? [`is longer than ${most} characters`] : []),
        ...signProblems(text),
        ...factProblems(text, claims).map((problem) => problem.replace('screenText ', '').replace(' in screenText', '')),
        ...(firsthand ? [`has "${firsthand}", which says that we were there, and this is stock footage`] : []),
        ...(others.length > 0 ? [`names a place, business or person: ${[...new Set(others)].join(', ')}`] : []),
      ].map((problem) => `${name}: ${problem}`);
    }),
  ];
}

function includesName(text: string, name: string): boolean {
  return ` ${normalizeName(text)} `.includes(` ${normalizeName(name)} `);
}

/**
 * Words that look like names. Our text is in sentence case, so a capital anywhere but at the start
 * of a sentence is a name, and so is one inside a word. This catches places that are not on our list.
 */
function capitalized(text: string): string[] {
  let atStart = true;
  const names: string[] = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const letters = word.replace(/[^\p{L}'’]/gu, '');
    const isPronoun = /^I(['’]|$)/.test(letters);
    if (!isPronoun && !DATES.test(letters) && (/.\p{Lu}/u.test(letters) || (!atStart && /^\p{Lu}/u.test(letters)))) names.push(letters);
    atStart = /[.?…:]$/.test(word);
  }
  return names;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function issuesOf(error: z.ZodError): string[] {
  return error.issues.map((issue) => `${issue.path.join('.') || 'answer'}: ${issue.message}`);
}
