import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { listTopicClips, topicSearches } from '../lib/clip-list.ts';
import { checkRulesFor } from '../prompts/footage-check.ts';
import { newRequest } from '../run.ts';
import type { ShotList } from '../schema.ts';
import type { FoundClip } from '../sources/source.ts';
import { quickClipProblems } from '../stages/script.ts';
import { entertainment } from './entertainment.ts';
import { food } from './food.ts';
import { choiceWords } from './purpose.ts';

const problems = (headline: string) => {
  const segment = { voice: null, screenText: null, query: 'x', backupQuery: 'x', mustShow: 'x', placeId: null, sourceUrl: null };
  const list: ShotList = { id: 'x', format: 'quick', city: null, title: 'x', style: 'one-line', overlay: { headline, closer: null, messages: [] }, segments: [segment, segment, segment] };
  return quickClipProblems(list, [], entertainment).join();
};

test('nothing reads like an advert for an event, a drink or a bet', () => {
  for (const text of ['see you tonight', 'grab your tickets', 'sold out again', 'live now', 'doors open at the back', 'free entry', 'me getting drunk', 'jackpot energy', 'this weekend only']) {
    assert.match(problems(text), /reads as a fact/, text);
  }
  for (const text of ['me when the DJ plays my song', 'my voice the day after a concert', 'the queue was worth it', 'me at K-pop karaoke']) assert.equal(problems(text), '', text);
  for (const text of ['me at Glastonbury', 'me and Beyonce']) assert.match(problems(text), /names a place/, text);
});

const clip = (id: string, about: string): FoundClip => ({
  source: 'pixabay', credit: { id, author: 'x', url: 'https://example.com' }, license: 'x', seconds: 20, about, noAiTraining: false,
  file: { url: '', width: 1080, height: 1920, bytes: 1 },
});
const idsFor = (topic: string, clips: FoundClip[], choice: string[] = [], rules = entertainment.topic!) =>
  listTopicClips(clips, topic, rules, choice, new Set(), 'free').map(({ credit }) => credit.id);

test('a clip that says it another way still fits', () => {
  const clips = [clip('gig', 'Crowd at a gig'), clip('concert', 'Concert. stage, lights'), clip('band', 'Live band on stage'), clip('phones', 'Music on headphones'), clip('cat', 'A cat')];
  assert.deepEqual(idsFor('live music', clips), ['gig', 'concert', 'band']);
  const games = [clip('a', 'Gamer with a controller'), clip('b', 'Video game at home'), clip('c', 'Esports hall'), clip('board', 'Board game')];
  assert.deepEqual(idsFor('gaming', games), ['a', 'b', 'c']);
  assert.deepEqual(idsFor('video game', games), ['a', 'b', 'c']);
  // The other words of a topic still count.
  const fairs = [clip('x', 'Fairground at night'), clip('y', 'Theme park fireworks'), clip('z', 'Amusement park')];
  assert.equal(idsFor('amusement park fireworks', fairs)[0], 'y');
  assert.deepEqual(idsFor('bbq', [clip('1', 'Barbecue'), clip('2', 'BBQ ribs'), clip('3', 'Meat on a grill')], [], food.topic!), ['1', '2', '3']);
});

test('the same thing is searched for in other words, and at the time of day', () => {
  const night = choiceWords({ choice: 'night' }, entertainment);
  assert.deepEqual(topicSearches('live music', entertainment.topic!, night), ['live music', 'concert', 'live music night']);
  assert.deepEqual(topicSearches('bowling', entertainment.topic!, []), ['bowling']);
});

test('clips at the chosen time come first, and none is dropped for it', () => {
  const clips = [clip('day', 'Ferris wheel'), clip('dark', 'Ferris wheel at night'), clip('sky', 'Ferris wheel and sky')];
  assert.deepEqual(idsFor('ferris wheel', clips, choiceWords({ choice: 'night' }, entertainment)), ['dark', 'day', 'sky']);
});

test('--time is for entertainment only', () => {
  const setup = { workFolder: mkdtempSync(join(tmpdir(), 'shorts-')), now: new Date(2026, 11, 31) };
  const ask = (more: object) => newRequest({ format: 'quick', purpose: 'entertainment', topic: 'Live music', ...more }, setup);
  const { purpose, city, choice } = ask({ time: 'Night' });
  assert.deepEqual([purpose, city, choice], ['entertainment', null, 'night']);
  assert.throws(() => ask({ time: 'noon' }), /--time has to be one of: day, sunset, night/);
  assert.throws(() => ask({ setting: 'cafe' }), /entertainment short has no --setting/);
  assert.throws(() => ask({ purpose: 'food', time: 'night' }), /food short has no --time/);
});

test('Gemini is asked about the activity, and about films, shows and games', () => {
  const rules = checkRulesFor(entertainment);
  assert.match(rules, /"showsSubject": true only if the frames clearly show the activity/);
  assert.match(rules, /"knownWork": true if a film, TV show, video game/);
  assert.deepEqual(entertainment.check.questions.map(({ good }) => good), [true, false]);
});
