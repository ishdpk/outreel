import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { TRACKS } from '../fixtures/tracks.ts';
import { saveJson } from './files.ts';
import { chooseTrack, moodProblems, MOODS, moodsFor, moodsToOffer, MUSIC_FOLDER, readTracks, trackFor, trackProblem, type Mood } from './music.ts';

/** Ours is only looked at by the first tests. The rest use a list that doesn't change. */
const ours = readTracks();
const tracks = TRACKS;

/** A work folder, and a music folder with stand-ins for the tracks of these moods. */
function setUp(moods: readonly Mood[] = MOODS) {
  const workFolder = mkdtempSync(join(tmpdir(), 'music-'));
  const musicFolder = join(workFolder, 'music');
  mkdirSync(musicFolder);
  for (const { file, mood } of tracks) if (moods.includes(mood)) writeFileSync(join(musicFolder, file), 'music');
  return { workFolder, musicFolder };
}

test('every mood has two tracks, none is listed twice, and none is registered', () => {
  for (const mood of MOODS) assert.ok(ours.filter((track) => track.mood === mood).length >= 2, mood);
  for (const key of ['file', 'url'] as const) assert.equal(new Set(ours.map((track) => track[key])).size, ours.length);
  assert.deepEqual(ours.filter(({ inContentId }) => inContentId), [], 'take a registered track off the list');
});

test('a track that is registered or untested is never offered or given to a short', () => {
  const { workFolder, musicFolder } = setUp(['epic']);
  const [first, second, third] = tracks.filter(({ mood }) => mood === 'epic');
  const list = [{ ...first, inContentId: true }, { ...second, testedOn: null }];
  assert.match(trackProblem(list[0])!, /Content ID/);
  assert.match(trackProblem(list[1])!, /YouTube test/);
  assert.equal(trackProblem(third), null);
  assert.throws(() => moodsToOffer({ topic: 'Mountains' }, musicFolder, list), /npm run music-test/);
  assert.throws(() => trackFor('one', 'epic', { workFolder, musicFolder }, list), /npm run music-test/);
  // Not even to a short that had it before.
  saveJson(join(workFolder, 'used-tracks.json'), [{ shortId: 'one', file: first.file }]);
  assert.equal(trackFor('one', 'epic', { workFolder, musicFolder }, [...list, third]).file, third.file);
});

test('a topic only gets the moods that suit it', () => {
  for (const [topic, moods] of [
    ['Temples at sunrise', 'calm'],
    ['Skyline at night', 'calm,dreamy'],
    ['Skyline at nighttime', 'calm,dreamy'],
    ['Sunset from a rooftop', 'dreamy'],
    ['Street life', 'upbeat'],
    ['Night market street food', 'upbeat'],
    ['Drone shots of the mountains', 'epic'],
    ['Mountain temple', 'calm,epic'],
    // Nothing on the list, so Claude decides.
    ['Quiet street at dusk', 'calm,dreamy,upbeat,epic'],
    ['Autumn walk', 'calm,dreamy,upbeat,epic'],
    ['skyline', 'calm,dreamy,upbeat,epic'],
    // Whatever else is in it, a beach or an island is never calm or dreamy.
    ['Beach', 'upbeat,epic'],
    ['Sunset on the beaches', 'upbeat,epic'],
    ['Beachfront sunset', 'upbeat,epic'],
    ['Island temple at sunrise', 'upbeat,epic'],
  ]) assert.equal(moodsFor(topic).join(), moods, topic);
});

test('a beach in the shots rules out calm and dreamy, even if the topic had none', () => {
  for (const mood of ['calm', 'dreamy'] as const) {
    assert.match(moodProblems(mood, ['A wide view', 'Waves on a Beach.']).join(), /never calm or dreamy/);
    assert.deepEqual(moodProblems(mood, ['A quiet street']), []);
  }
  for (const mood of ['upbeat', 'epic'] as const) assert.deepEqual(moodProblems(mood, ['Waves on a beach']), []);
});

test('only moods with music on this computer are offered, and a mood without any says what to do', () => {
  const { musicFolder } = setUp(['calm', 'epic']);
  assert.deepEqual(moodsToOffer({ topic: 'Skyline at night' }, musicFolder, tracks), ['calm']);
  assert.deepEqual(moodsToOffer({ topic: 'Autumn walk' }, musicFolder, tracks), ['calm', 'epic']);
  // A person's choice wins, even for a beach.
  assert.deepEqual(moodsToOffer({ topic: 'Beach', mood: 'calm' }, musicFolder, tracks), ['calm']);
  assert.throws(() => moodsToOffer({ topic: 'Sunset' }, musicFolder, tracks), /needs a track that is dreamy.*Download one of these[^]*pixabay\.com/);
  assert.throws(() => moodsToOffer({ topic: 'Beach' }, setUp(['calm']).musicFolder, tracks), /upbeat or epic/);
  assert.throws(() => moodsToOffer({ topic: 'Temple', mood: 'upbeat' }, musicFolder, tracks), /needs a track that is upbeat/);
});

test('a short gets a track with its mood, not the one the last short got, and keeps it', () => {
  const folders = setUp();
  let last = '';
  const first = trackFor('short-0', 'epic', folders, tracks);
  for (let i = 0; i < 20; i += 1) {
    const track = trackFor(`short-${i}`, 'epic', folders, tracks);
    assert.equal(track.mood, 'epic');
    assert.notEqual(track.file, last);
    last = track.file;
  }
  assert.equal(trackFor('short-0', 'epic', folders, tracks).file, first.file);
  // Asking again for an old short doesn't make it the last one.
  assert.notEqual(trackFor('short-20', 'epic', folders, tracks).file, last);
});

test('the only track of a mood is used again', () => {
  const folders = setUp([]);
  const only = tracks.find(({ mood }) => mood === 'dreamy')!;
  writeFileSync(join(folders.musicFolder, only.file), 'music');
  for (const id of ['one', 'two']) assert.equal(trackFor(id, 'dreamy', folders, tracks).file, only.file);
});

test('a kept track that is missing stops, and one whose mood was corrected is replaced', () => {
  const { workFolder } = setUp();
  const calm = tracks.find(({ mood }) => mood === 'calm')!;
  saveJson(join(workFolder, 'used-tracks.json'), [{ shortId: 'one', file: calm.file }]);
  assert.throws(() => trackFor('one', 'calm', { workFolder, musicFolder: setUp([]).musicFolder }, tracks), /is missing.*Download it/);
  assert.equal(trackFor('one', 'epic', { workFolder, musicFolder: setUp().musicFolder }, tracks).mood, 'epic');
});

test('a short from before moods gets a calm track', () => {
  assert.equal(trackFor('old', null, setUp(), tracks).mood, 'calm');
});

// Git doesn't have the music, so this only finds something on a computer that does.
test('every music file here is on the list, so a misspelled name is noticed', () => {
  const files = existsSync(MUSIC_FOLDER) ? readdirSync(MUSIC_FOLDER).filter((file) => file.endsWith('.mp3')) : [];
  assert.deepEqual(files.filter((file) => !ours.some((track) => track.file === file)), []);
});

test('different shorts use every track of a mood', () => {
  const calm = tracks.filter(({ mood }) => mood === 'calm');
  assert.equal(new Set(Array.from({ length: 30 }, (_, i) => chooseTrack(calm, `short-${i}`).file)).size, calm.length);
});
