// Travel only changes on purpose, and a purpose without a city must get through every stage. Food is
// the example here, and what only food does is in food.test.ts.

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import type Anthropic from '@anthropic-ai/sdk';

import { footageCheck } from '../config.ts';
import { samplePlaces } from '../fixtures/sample-area.ts';
import { TRACKS } from '../fixtures/tracks.ts';
import { listTopicClips } from '../lib/clip-list.ts';
import { readJson, saveJson } from '../lib/files.ts';
import type { GeminiAnswer } from '../lib/gemini.ts';
import { readGeminiPlan } from '../lib/settings.ts';
import { markUsed, recentlyUsed } from '../lib/used-clips.ts';
import { checkRules, checkRulesFor } from '../prompts/footage-check.ts';
import { scriptRules, scriptRulesFor } from '../prompts/script.ts';
import { newRequest, runShort } from '../run.ts';
import type { FoundClip } from '../sources/source.ts';
import { cityLabelCheck, factsCheck, finalCheckStage, placesCheck, recordsCheck, type FinalCheckResult } from '../stages/final-check.ts';
import { footageCheckStage, QUESTIONS, type FootageCheckResult } from '../stages/footage-check.ts';
import { footageStage } from '../stages/footage.ts';
import type { RenderResult } from '../stages/render.ts';
import { ShotList } from '../schema.ts';
import { STYLES } from '../lib/styles.ts';
import { quickClipProblems, scriptStage, wordsOn, type ScriptResult } from '../stages/script.ts';
import type { ShortRequest } from '../stages/stage.ts';
import { food } from './food.ts';
import { travel } from './travel.ts';
import { purposes } from './purpose.ts';
import { wordingProblems } from '../lib/wording.ts';

const NOW = new Date(2026, 11, 28, 12);
const saved = <T>(name: string) => readJson<T>(join(import.meta.dirname, `../fixtures/${name}.json`));
const hash = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 12);

test("travel's instructions only change on purpose", () => {
  // A new QUESTIONS holds back every travel short that is already made.
  assert.deepEqual([hash(scriptRules), hash(checkRules), QUESTIONS], ['7553ad1db500', 'd43576d10ae9', 'b2ab12705182']);
});

test('without a city, nobody is asked about one', () => {
  const [script, check] = [scriptRulesFor(food), checkRulesFor(food)];
  assert.match(script, /silent food videos/);
  assert.match(script, /must not name any place, business, event or person/);
  assert.match(check, /short food videos.*Hungry people will trust/);
  for (const word of ['Put the city in it', 'list of places', 'traveler']) assert.ok(!script.includes(word), word);
  for (const word of ['couldBeCity', 'recognizesCity', 'landmarks', 'confirmsPlace', 'Travelers']) assert.ok(!check.includes(word), word);
  for (const word of ['showsShot', 'logos', 'children', 'clearFaces', 'looksAiMade']) assert.ok(check.includes(word), word);
});

test('a request is checked before anything is made', () => {
  const setup: Parameters<typeof newRequest>[1] = { workFolder: mkdtempSync(join(tmpdir(), 'shorts-')), now: NOW };
  const ask = (more: object, from = setup) => newRequest({ format: 'quick', topic: 'Ramen', ...more }, from);
  assert.throws(() => ask({ purpose: 'sports' }), /has to be one of: travel, food, entertainment/);
  assert.throws(() => ask({ purpose: 'entertainment' }, { ...setup, purposes: { travel, food } }), /can't make entertainment shorts yet. It can make: travel, food/);
  assert.throws(() => ask({}), /--city/);
  for (const more of [{ city: 'Tokyo' }, { area: 'sample' }]) assert.throws(() => ask({ purpose: 'food', ...more }), /food short has no city/);
  assert.throws(() => ask({ city: 'New York', setting: 'cafe' }), /travel short has no --setting/);
  assert.throws(() => ask({ purpose: 'food', setting: 'space' }), /--setting has to be one of: street-food/);

  const { purpose, city, choice } = ask({ purpose: 'food', setting: 'Street-Food' });
  assert.deepEqual([purpose, city, choice], ['food', null, 'street-food']);
  assert.equal(ask({ purpose: 'food' }).choice, null);
  assert.equal(ask({ city: 'New York' }).purpose, 'travel');
});

const found = (id: string, about: string, more: Partial<FoundClip> = {}): FoundClip => ({
  source: 'pixabay', credit: { id, author: 'x', url: 'https://example.com' }, license: 'x', seconds: 20, about, noAiTraining: false,
  file: { url: '', width: 1080, height: 1920, bytes: 1 }, ...more,
});

test('without a city, clips from anywhere fit, but only of the topic', () => {
  const clips = [found('1', 'Ramen. ramen, japan'), found('2', 'Ramen in Osaka'), found('3', 'Noodles. ramen'), found('4', 'Pizza. italy')];
  const list = (topic: string, from = clips) => listTopicClips(from, topic, food.topic!, [], new Set(), 'free').map(({ credit }) => credit.id);
  assert.deepEqual(list('ramen'), ['1', '2', '3']);
  assert.throws(() => list('ramen', clips.slice(1)), /2 usable clips fit it, and it takes 3/);
  // It has no word that says what to show, so every clip would fit.
  for (const topic of ['the view', 'delicious food']) assert.throws(() => list(topic), /0 usable clips fit/);
});

test('the Gemini plan decides which clips may be sent', () => {
  const clips = ['1', '2', '3'].map((id) => found(id, 'ramen', { noAiTraining: true }));
  assert.throws(() => listTopicClips(clips, 'ramen', food.topic!, [], new Set(), 'free'), /0 usable clips/);
  assert.equal(listTopicClips(clips, 'ramen', food.topic!, [], new Set(), 'paid').length, 3);
  assert.deepEqual([{}, { GEMINI_PLAN: '' }, { GEMINI_PLAN: ' Paid ' }].map(readGeminiPlan), ['free', 'free', 'paid']);
  assert.throws(() => readGeminiPlan({ GEMINI_PLAN: 'payed' }), /free or paid/);
});

test('without a city, used clips are counted for each purpose', () => {
  const list = join(mkdtempSync(join(tmpdir(), 'shorts-')), 'used-clips.json');
  markUsed(list, { id: 'a', city: null, purpose: 'food' }, ['clip'], NOW);
  const used = (short: Pick<ShortRequest, 'city' | 'purpose'>) => recentlyUsed(list, { id: 'b', ...short }, NOW).size;
  assert.equal(used({ city: null, purpose: 'food' }), 1);
  assert.equal(used({ city: null, purpose: 'entertainment' }), 0);
  assert.equal(used({ city: 'New York', purpose: 'travel' }), 0);
});

/** A food short with stand-ins for every service, and Claude's words for its first shot. */
function setUp(env: NodeJS.ProcessEnv = {}, screenText = 'Steam, then the first spoonful', isDish = [true], styled: object | null = null) {
  const workFolder = mkdtempSync(join(tmpdir(), 'shorts-'));
  const musicFolder = join(workFolder, 'music');
  mkdirSync(musicFolder);
  for (const { file } of TRACKS) writeFileSync(join(musicFolder, file), 'music');
  const hits = [1, 2, 3].map((id) => ({
    id, pageURL: `https://pixabay.com/videos/id-${id}/`, type: 'film', duration: 20, user: 'Sample Author', isAiGenerated: false, noAiTraining: false,
    heading: 'Ramen bowl', tags: 'ramen, japan, noodles', description: '', videos: { large: { url: `https://cdn.example.com/${id}.mp4`, width: 1080, height: 1920, size: 1 } },
  }));
  const draft = {
    title: 'Ramen', mood: 'upbeat',
    segments: [1, 2].map((clip) => ({
      screenText: clip === 1 ? screenText : null, query: 'ramen bowl', backupQuery: 'noodle soup', mustShow: 'A bowl of ramen', placeId: null, placesNamed: [], clips: [clip],
    })),
  };
  const good = saved<Anthropic.Message>('claude-quick');
  const seen = { seen: 'Soup', showsShot: true, showsSubject: true, logos: false, children: false, clearFaces: false, looksAiMade: false, reason: 'It is ramen.' };
  const gemini = saved<GeminiAnswer>('gemini-check-pass');
  const [sent, searched, lines]: string[][] = [[], [], []];
  const setup = {
    tracks: TRACKS,
    workFolder, musicFolder, retryWaitMs: 0, geminiGapMs: 0, now: NOW,
    // Empty, so a stage that still looks for a city's places fails.
    placesFolder: join(workFolder, 'no-places'),
    env: { ANTHROPIC_API_KEY: 'a', PIXABAY_API_KEY: 'b', GEMINI_API_KEY: 'c', SHORTS_MAX_USD_PER_SHORT: '0.50', ...env },
    log: (line: string) => void lines.push(line),
    runFfmpeg: async (args: string[]) => {
      writeFileSync(args.at(-1)!, 'a picture');
      return '';
    },
    fetch: (async (address, init) => {
      const url = new URL(String(address));
      if (url.host === 'pixabay.com') return searched.push(url.searchParams.get('q')!), Response.json({ hits });
      if (url.host === 'cdn.example.com') return new Response('a video', { headers: { 'content-type': 'video/mp4' } });
      const body = String(init!.body);
      sent.push(body);
      if (url.host === 'api.anthropic.com') return Response.json({ ...good, content: [{ type: 'text', text: JSON.stringify(styled ?? draft) }] });
      return Response.json({ ...gemini, steps: [{ type: 'model_output', content: [{ type: 'text', text: JSON.stringify({ ...seen, showsSubject: isDish.shift() ?? true }) }] }] });
    }) as typeof fetch,
  };
  const args = ['--format', 'quick', '--style', 'captions', '--purpose', 'food', '--topic', 'Ramen'];
  return { setup, args, sent, searched, lines, read: <T>(id: string, name: string) => readJson<T>(join(workFolder, id, `${name}.json`)) };
}
const threeStages = [scriptStage, footageStage, footageCheckStage];

test('a short without a city gets from the topic to checked footage', async () => {
  const { setup, args, sent, searched, read } = setUp();
  const id = await runShort(args, setup, threeStages);
  assert.equal(read<ScriptResult>(id, 'script').shotList.city, null);
  assert.deepEqual(searched, ['Ramen', 'Ramen food', 'ramen bowl', 'noodle soup']);
  assert.ok(sent.every((body) => !body.includes('City:')));

  const result = read<FootageCheckResult>(id, 'footage-check');
  assert.equal(result.shots.length, 2);
  // One look at each clip: there is no city to prove, so no better clip to look for.
  assert.equal(result.checks.length, 2);
  assert.equal(result.cityLabel?.text, null);
  assert.notEqual(result.questions, QUESTIONS);
});

test('a clip of another dish is rejected, and the next one is tried', async () => {
  const { setup, args, sent, read } = setUp({}, undefined, [false]);
  const id = await runShort([...args, '--setting', 'cafe'], setup, threeStages);
  const { checks, shots } = read<FootageCheckResult>(id, 'footage-check');
  assert.deepEqual(checks[0].problems, ['is not clearly the dish in the topic']);
  assert.ok(!shots.some(({ clip }) => `pixabay-${clip.credit.id}` === checks[0].clip));
  // Gemini and Claude are told the topic, and only Claude the setting.
  assert.match(sent[0], /Setting: cafe/);
  assert.ok(sent[1].includes('Topic: \\"Ramen') && !sent[1].includes('Setting'));
});

/** Claude's answer for a style with a shot for each label, or without words of its own. */
const styledAs = (own: object, labels: (string | null)[]) => ({
  title: 'Ramen', mood: 'upbeat', namesUsed: [], ...own,
  segments: labels.map((label, i) => ({ query: 'ramen bowl', backupQuery: 'noodle soup', mustShow: 'A bowl of ramen', clips: [i + 1], ...(label === null ? {} : { label }) })),
});
const withStyle = (args: string[], style: string) => args.map((arg) => (arg === 'captions' ? style : arg));

test('a group chat gets from the topic to a drawn video with its words on record', async () => {
  const messages = ['u hungry', 'no', "I'm getting ramen", 'omw'].map((text, i) => ({ from: i % 2 ? 'me' : 'them', text }));
  const { setup, args, sent, read } = setUp({}, undefined, undefined, styledAs({ messages }, [null, null]));
  const id = await runShort(withStyle(args, 'group-chat'), setup, threeStages);
  assert.match(sent[0], /The style: a group chat/);
  assert.ok(!sent[0].includes('Places you can name'));
  const { shotList } = read<ScriptResult>(id, 'script');
  assert.deepEqual(shotList.overlay?.messages, messages);
  assert.deepEqual(read<FootageCheckResult>(id, 'footage-check').shots.map(({ seconds, screenText }) => [seconds, screenText]), [[5, null], [5, null]]);

  const { footage, render } = await finished();
  const cut = { shots: footage.shots.map(({ clip }) => ({ clip: `pixabay-${clip.credit.id}`, file: '', frames: 1 })), totalSeconds: 8 };
  const { overlay } = shotList;
  assert.deepEqual(recordsCheck(footage, cut, { ...render, overlay }, overlay).problems, []);
  assert.match(recordsCheck(footage, cut, { ...render, overlay: { ...overlay!, messages: messages.slice(1) as [] } }, overlay).problems.join(), /other words than the script/);
  assert.match(recordsCheck(footage, cut, render, overlay).problems.join(), /other words than the script/);
});

test('a style that needs every shot drops the topic when one has no clip', async () => {
  const styled = styledAs({ headline: 'Broth or noodles?', closer: 'You only get one' }, ['Broth', 'Noodles']);
  const { setup, args } = setUp({}, undefined, [true, false, false, false], styled);
  await assert.rejects(runShort(withStyle(args, 'this-or-that'), setup, threeStages), /this style needs every shot/);
});

test('a style has to be one we have, and one is chosen if it is left out', () => {
  const setup = { workFolder: mkdtempSync(join(tmpdir(), 'shorts-')), now: NOW };
  assert.throws(() => newRequest({ format: 'quick', purpose: 'food', topic: 'Ramen', style: 'poem' }, setup), /--style has to be one of: group-chat/);
  assert.equal(newRequest({ format: 'quick', purpose: 'food', topic: 'Ramen', style: 'Top-3' }, setup).style, 'top-3');
  assert.ok(STYLES.includes(newRequest({ format: 'quick', purpose: 'food', topic: 'Ramen' }, setup).style!));
});

test("a purpose's own banned words send the script back", async () => {
  const { setup, args } = setUp({}, 'A healthy bowl');
  await assert.rejects(runShort(args, setup, [scriptStage]), /"healthy" in screenText reads as a fact/);
});

test('on the paid plan, Gemini counts toward the spending cap', async () => {
  const spentOnGemini = async (plan: string) => {
    const { setup, args, read } = setUp({ GEMINI_PLAN: plan });
    const id = await runShort(args, setup, threeStages);
    return read<{ what: string; usd: number }[]>(id, 'spend').filter(({ what }) => what.startsWith('Gemini')).map(({ usd }) => usd);
  };
  assert.ok((await spentOnGemini('free')).every((usd) => usd === 0));
  const { total_input_tokens: input, total_output_tokens: output, total_thought_tokens: thought } = saved<GeminiAnswer>('gemini-check-pass').usage;
  assert.equal((await spentOnGemini('paid'))[0], (input * footageCheck.inputPrice + (output + thought) * footageCheck.outputPrice) / 1_000_000);
});

/** What the final check reads of a short without a city. */
async function finished() {
  const run = setUp();
  const id = await runShort(run.args, run.setup, threeStages);
  const footage = run.read<FootageCheckResult>(id, 'footage-check');
  const { shotList, places } = run.read<ScriptResult>(id, 'script');
  const track = TRACKS.find(({ mood }) => mood === 'upbeat')!;
  const render: RenderResult = {
    file: `${id}.mp4`, frames: 240, loudness: -14, cityLabel: null, track,
    shown: footage.shots.map(({ clip, screenText }) => ({ clip: `pixabay-${clip.credit.id}`, text: screenText })),
    credits: { footage: footage.shots.map(({ clip }) => ({ ...clip.credit, license: clip.license })), music: `${track.title} by ${track.artist}`, hasAiVoice: false },
  };
  return { ...run, id, footage, shotList, places, render };
}

test('the final check of a short without a city runs all its checks, and none about the city fail', async () => {
  const { setup, id, footage, render } = await finished();
  const folder = join(setup.workFolder, id);
  mkdirSync(join(folder, 'build'), { recursive: true });
  const shots = footage.shots.map(({ clip, seconds }, i) => ({ clip: `pixabay-${clip.credit.id}`, file: `build/seg-0${i + 1}.mp4`, frames: seconds * 30 }));
  saveJson(join(folder, 'cut.json'), { shots, totalSeconds: 8 });
  saveJson(join(folder, 'render.json'), render);
  for (const file of [render.file, ...shots.map((shot) => shot.file)]) writeFileSync(join(folder, file), 'a video');
  // The stand-in FFmpeg measures nothing, so the checks of the picture and sound fail. The records are real.
  const quiet = { ...setup, runFfmpeg: async () => '', runFfprobe: async () => '{"streams":[]}' };
  await assert.rejects(runShort(['--resume', id], quiet, [finalCheckStage]), /held back/);
  const { checks } = readJson<FinalCheckResult>(join(folder, 'held-back.json'));
  assert.equal(checks.length, 16);
  const about = ['Records match the video', 'Footage was checked', 'Named places', 'City label', 'No facts stated', 'Licenses', 'Music fits the mood'];
  for (const name of about) assert.deepEqual(checks.find((check) => check.name === name)?.problems, [], name);
});

test('a place or a city that slips into a short without a city holds it back', async () => {
  const { footage, shotList, places, render } = await finished();
  assert.match(cityLabelCheck(footage, { ...render, cityLabel: 'Tokyo' }, null, []).problems.join(), /shows Tokyo/);
  const labelled = { ...footage, cityLabel: { text: 'Tokyo', reason: '', proofs: [] } };
  assert.match(cityLabelCheck(labelled, { ...render, cityLabel: 'Tokyo' }, null, []).problems.join(), /has no city/);
  const [first, second] = footage.shots;
  const named = { ...footage, shots: [{ ...first, placeId: 'esb' }, second] };
  assert.match(placesCheck(shotList, named, new Set()).problems.join(), /not in our places/);
  const words = { ...footage, shots: [{ ...first, screenText: 'A healthy bowl in Shibuya' }, second] };
  const problems = factsCheck(shotList, words, places, food).problems.join();
  assert.match(problems, /healthy/);
  assert.match(problems, /Shibuya/);
});

test('an older short without a purpose is still travel', async () => {
  const { setup } = setUp();
  const folder = join(setup.workFolder, 'old');
  mkdirSync(folder);
  saveJson(join(folder, 'request.json'), { id: 'old', format: 'quick', topic: 'Ramen', city: 'New York', areaId: null });
  // It looks for the city's places, and the clips it finds say they are of Japan.
  await assert.rejects(runShort(['--resume', 'old'], { ...setup, placesFolder: samplePlaces(setup.workFolder) }, [scriptStage]), /not enough footage of "Ramen" in New York/);
  await assert.rejects(runShort(['--resume', 'old', '--purpose', 'food'], setup, []), /only works when you start/);
});

test('every example in the prompt is a video that our own checks accept', () => {
  for (const purpose of Object.values(purposes)) {
    for (const style of STYLES) {
      assert.ok(purpose.script.examples[style].length >= 2, `${purpose.name} ${style}`);
      for (const example of purpose.script.examples[style]) {
        const parts = example.split(' / ');
        const isLine = style === 'one-line' || style === 'group-chat';
        const labels = style === 'captions' ? parts : isLine ? Array<null>(3).fill(null) : parts.slice(1, style === 'top-3' ? 4 : 3);
        const overlay = {
          headline: style === 'group-chat' ? null : parts[0],
          closer: style === 'this-or-that' ? parts[3] : null,
          messages: style === 'group-chat' ? parts.map((part) => ({ from: part.split(': ')[0] as 'me' | 'them', text: part.slice(part.indexOf(': ') + 2) })) : [],
        };
        const segments = labels.map((screenText) => ({ voice: null, screenText, query: 'x', backupQuery: 'x', mustShow: 'x', placeId: null, sourceUrl: null }));
        const list = ShotList.parse({ id: 'x', format: 'quick', city: null, title: 'x', style, segments, ...(style === 'captions' ? {} : { overlay }) });
        assert.deepEqual(quickClipProblems(list, [], purpose), [], example);
        assert.deepEqual(wordingProblems(wordsOn(list), style === 'captions'), [], example);
      }
    }
  }
});

test('only the chat and the single line may joke, and the rest are told to be plain', () => {
  for (const purpose of Object.values(purposes)) {
    for (const style of STYLES) {
      const rules = scriptRulesFor(purpose, style);
      const jokes = style === 'group-chat' || style === 'one-line';
      assert.equal(rules.includes('no jokes, puns, wordplay or teasing'), !jokes, `${purpose.name} ${style}`);
      assert.equal(rules.includes(purpose.script.moments), jokes, `${purpose.name} ${style}`);
    }
  }
});

test('small signs in the background are fine, and only a logo that stands out rejects a clip', () => {
  for (const purpose of Object.values(purposes)) assert.match(checkRulesFor(purpose), /"logos": true only if .* stands out .*False for signs that are small, far away or in the background/);
});

test('each style has its own instructions, and every purpose has them all', () => {
  for (const purpose of Object.values(purposes)) {
    const all = STYLES.map((style) => scriptRulesFor(purpose, style));
    assert.equal(new Set(all).size, STYLES.length);
    for (const rules of all.slice(0, -1)) for (const word of ['placeId', 'screenText', 'undefined']) assert.ok(!rules.includes(word), word);
  }
});
