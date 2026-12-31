import assert from 'node:assert/strict';
import { test } from 'node:test';

import { video, words } from '../config.ts';
import type { ShotList } from '../schema.ts';
import type { FoundClip } from '../sources/source.ts';
import { messageTimes, timing } from '../template/layout.ts';
import { quickClipProblems, readAnswer, wordsOn } from '../stages/script.ts';
import { styleFor, styleOf, STYLES, type StyleName } from './styles.ts';

test('every number of shots a style allows makes a video of 8 to 15 seconds', () => {
  for (const style of STYLES) {
    const { minShots, maxShots, seconds } = styleOf({ style });
    for (let shots = minShots; shots <= maxShots; shots += 1) {
      const total = shots * seconds[shots];
      assert.ok(total >= video.minSeconds && total <= video.maxSeconds, `${style}, ${shots} shots: ${total} s`);
    }
  }
});

test('without a style, shorts take turns, and never get captions', () => {
  const given = Array.from({ length: 60 }, (_, i) => styleFor(`pizza-20261230-${i}`));
  assert.deepEqual(new Set(given), new Set(STYLES.filter((style) => style !== 'captions')));
  assert.equal(styleFor('pizza-20261230'), styleFor('pizza-20261230'));
  assert.equal(styleOf({}), styleOf({ style: 'captions' }));
});

test('every message has time to be read', () => {
  for (const seconds of [8, 10, 12]) {
    for (let count = words.minMessages; count <= words.maxMessages; count += 1) {
      const times = messageTimes(count, seconds);
      assert.equal(times[0], 0);
      assert.ok(Math.abs(times.at(-1)! - (seconds - timing.lastMessage)) < 0.001);
      assert.ok(times.slice(1).every((time, i) => time - times[i] > timing.typing), `${count} in ${seconds} s`);
    }
  }
});

const clips = [1, 2, 3, 4, 5].map((id): FoundClip => ({
  source: 'pixabay', credit: { id: String(id), author: 'x', url: 'https://example.com' }, license: 'x', seconds: 20, about: 'Pizza', noAiTraining: false,
  file: { url: '', width: 1080, height: 1920, bytes: 1 },
}));
const shot = (clip: number, label?: string) => ({ query: 'pizza', backupQuery: 'pizza', mustShow: 'A pizza', clips: [clip], ...(label ? { label } : {}) });
const chat = (...messages: string[]) => messages.map((line, i) => ({ from: i % 2 ? 'me' : 'them', text: line }));
const good: Record<Exclude<StyleName, 'captions'>, object> = {
  'group-chat': { messages: chat('u hungry', 'no', "I'm getting pizza", 'omw'), segments: [shot(1), shot(2)] },
  'this-or-that': { headline: 'Crust or cheese?', closer: 'You only get one', segments: [shot(1, 'Crust'), shot(2, 'Cheese')] },
  'top-3': { headline: 'Pizza slices, ranked', segments: [shot(1, 'First slice'), shot(2, 'Last slice'), shot(3, 'Cold, next morning')] },
  'one-line': { headline: "me after saying I wasn't hungry", segments: [shot(1), shot(2), shot(3), shot(4)] },
};
/** What our checks say about Claude's answer in a style, with some of it changed. */
function read(style: Exclude<StyleName, 'captions'>, change: object = {}, city: string | null = null) {
  const draft = { title: 'Pizza', mood: 'upbeat', namesUsed: [], ...good[style], ...change };
  const answer = { stop_reason: 'end_turn' as const, content: [{ type: 'text' as const, text: JSON.stringify(draft), citations: null }] };
  return readAnswer(answer, { id: 'pizza', format: 'quick', city, style }, [], ['upbeat'], clips);
}

test('a good answer in each style becomes a shot list with all its words', () => {
  const lines = (style: Exclude<StyleName, 'captions'>) => wordsOn(read(style).shotList!).filter((line) => line !== null);
  for (const style of ['group-chat', 'this-or-that', 'top-3', 'one-line'] as const) assert.deepEqual(read(style).problems, [], style);
  assert.deepEqual(lines('group-chat'), ['u hungry', 'no', "I'm getting pizza", 'omw']);
  assert.deepEqual(lines('this-or-that'), ['Crust or cheese?', 'Crust', 'Cheese', 'You only get one']);
  assert.deepEqual(lines('top-3'), ['Pizza slices, ranked', 'First slice', 'Last slice', 'Cold, next morning']);
  assert.deepEqual(lines('one-line'), ["me after saying I wasn't hungry"]);
});

test('an answer that misses a part of its style goes back', () => {
  for (const [style, change, why] of [
    ['group-chat', { messages: chat('hey', 'no', 'ok') }, /3 messages. It takes 4 to 6/],
    ['group-chat', { messages: good['group-chat'] && chat('a', 'b', 'c', 'd').map((one) => ({ ...one, from: 'me' })) }, /Only one person/],
    ['group-chat', { messages: chat(...Array(4).fill('this message is a bit too long for it all')) }, /longer than 140/],
    ['this-or-that', { headline: 'Crust and cheese' }, /not a question/],
    ['this-or-that', { segments: [shot(1, 'Crust')] }, /1 shots/],
    ['this-or-that', { closer: ' ' }, /closer is empty/],
    ['top-3', { segments: [shot(1, 'A'), shot(2, 'B')] }, /2 shots/],
    ['top-3', { segments: [shot(1, 'Cold slice'), shot(2, 'B'), shot(3, 'cold slice')] }, /same words/],
    ['one-line', { segments: [shot(1), shot(2)] }, /2 shots/],
    ['one-line', { headline: 'x'.repeat(57) }, /longer than 56/],
  ] as const) assert.match(read(style, change).problems.join('; '), why);
});

test('the rules for facts, places and claims hold for every kind of words', () => {
  const say = (line: string) => [
    read('group-chat', { messages: chat(line, 'no', 'why', 'ok') }),
    read('this-or-that', { closer: line }),
    read('top-3', { segments: [shot(1, line), shot(2, 'B'), shot(3, 'C')] }),
    read('one-line', { headline: line }),
  ].map(({ problems }) => problems.join('; '));
  for (const [line, why] of [['open since 1950', /number/], ['the best pizza', /reads as a fact/], ['meet at Dumbo', /names a place/], ['go go go!', /exclamation/], ['pizza 🍕', /font lacks/]] as const) {
    for (const problems of say(line)) assert.match(problems, why, line);
  }
  // Shouting is fine in a chat, and an unknown word in capitals could be a place.
  assert.deepEqual(read('group-chat', { messages: chat('where are you', "don't be mad", 'WHERE', 'ok so') }).problems, []);
  assert.match(read('group-chat', { messages: chat('where are you', 'ok', 'NYC', 'ok so') }).problems.join(), /NYC/);
  assert.match(read('one-line', { headline: 'me in new york' }, 'New York').problems.join(), /New York/);
  assert.match(read('one-line', { namesUsed: ['Dumbo'] }).problems.join(), /Dumbo/);
  // Made-up people can say what they did. Nobody else was there.
  assert.deepEqual(read('group-chat', { messages: chat('i made pasta', 'ok', 'for me', 'and?') }).problems, []);
  assert.match(read('one-line', { headline: 'we tried the pizza' }).problems.join(), /we were there/);
});

test('the final check reads the words of the whole video too', () => {
  const list = read('one-line').shotList as ShotList;
  assert.match(quickClipProblems({ ...list, overlay: { ...list.overlay!, headline: 'the oldest pizza' } }, []).join(), /oldest/);
});
