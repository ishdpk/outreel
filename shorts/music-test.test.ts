import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { TRACKS } from './fixtures/tracks.ts';
import { runFfmpeg } from './lib/ffmpeg.ts';
import { makeMusicTest } from './music-test.ts';

const [one, two, three, done] = TRACKS.map((track, i) => ({ ...track, testedOn: i === 3 ? track.testedOn : null }));

function setUp() {
  const root = mkdtempSync(join(tmpdir(), 'music-test-'));
  const musicFolder = join(root, 'music');
  mkdirSync(musicFolder);
  const lines: string[] = [];
  return { musicFolder, workFolder: join(root, 'work'), lines, log: (line: string) => void lines.push(line), run: async () => assert.fail('nothing to make') };
}

test('without a file or an untested track, no video is made, and it says why', async () => {
  const setup = setUp();
  writeFileSync(join(setup.musicFolder, 'renamed.mp3'), 'music');
  await assert.rejects(makeMusicTest({ ...setup, tracks: [one, done] }), /Download at least one/);
  const said = setup.lines.join('\n');
  assert.ok(said.includes(one.url) && !said.includes(done.url));
  assert.match(said, /no track on the list has their name: renamed.mp3/);
  await makeMusicTest({ ...setup, tracks: [done, { ...one, inContentId: true }] });
  assert.match(setup.lines.at(-1)!, /tested already/);
});

const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0;
test('each track gets 30 seconds, whatever its length, and the times are listed', { skip: hasFfmpeg ? false : 'FFmpeg is not installed here' }, async () => {
  const setup = setUp();
  for (const [{ file }, seconds] of [[one, 12], [three, 40]] as const) {
    await runFfmpeg(['-f', 'lavfi', '-i', `sine=duration=${seconds}`, '-f', 'wav', join(setup.musicFolder, file)]);
  }
  await makeMusicTest({ ...setup, tracks: [one, two, three, done], run: runFfmpeg });
  assert.deepEqual(setup.lines.slice(-2), [`0:00  ${one.title} by ${one.artist}`, `0:30  ${three.title} by ${three.artist}`]);
  const said = await runFfmpeg(['-v', 'info', '-i', join(setup.workFolder, 'music-test.mp4'), '-f', 'null', '-']);
  assert.match(said, /Duration: 00:01:00/);
});
