import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { finalCheck, quickClip, video, words as limits } from '../config.ts';
import { runFfmpeg } from '../lib/ffmpeg.ts';
import { drawVideo } from '../lib/remotion.ts';
import { styleOf } from '../lib/styles.ts';
import { valuesOf } from '../stages/final-check.ts';
import { chatSize, linesOf, sideSize } from './fit.ts';
import { COMPOSITION, FONTS, safe, textArea, type VideoProps } from './layout.ts';

const FRAMES = 15;
/** Curved and slanted letters stick out a little on each side. */
const EDGE = 6;
const LONG_CITY = 'San Cristóbal de las Casas y Santiago de los Caballeros';
const WORDS = 'Watch the wide warm water move away, mile by mile, my friend';

/**
 * Draws the words over a clip that is black and then white, and then a shot with nothing on it. Measures
 * parts of a frame. One video for all of it, because starting Remotion is the slow part.
 */
async function draw(text: string | null, cityLabel: string | null) {
  const root = mkdtempSync(join(tmpdir(), 'draw-'));
  const folder = join(root, 'served');
  mkdirSync(folder);
  for (const font of Object.values(FONTS)) copyFileSync(join(import.meta.dirname, '../../assets/fonts', font), join(folder, font));
  const colors = ['black', 'white', 'black'].flatMap((color) => ['-f', 'lavfi', '-t', String(FRAMES / video.fps), '-i', `color=${color}:size=${video.width}x${video.height}:rate=${video.fps}`]);
  const encode = ['-map', '[v]', '-pix_fmt', 'yuv420p'];
  await runFfmpeg([...colors.slice(0, 12), '-filter_complex', '[0:v][1:v]concat=n=2:v=1[v]', ...encode, join(folder, 'shot-1.mp4')]);
  await runFfmpeg([...colors.slice(12), '-filter_complex', '[0:v]null[v]', ...encode, join(folder, 'shot-2.mp4')]);
  const file = join(root, 'drawn.mp4');
  const shots = [{ file: 'shot-1.mp4', frames: 2 * FRAMES, text }, { file: 'shot-2.mp4', frames: FRAMES, text: null }];
  await drawVideo({ props: { shots, cityLabel }, folder, bundleFolder: join(root, 'bundle'), file });
  const measure = async (value: 'YMAX' | 'YMIN', part: 'black' | 'white' | 'empty', x: number, y: number, right: number, bottom: number) => {
    const frame = FRAMES * (['black', 'white', 'empty'].indexOf(part) + 1) - 1;
    const filter = `select='eq(n,${frame})',crop=${right - x}:${bottom - y}:${x}:${y},signalstats,metadata=print`;
    return valuesOf(await runFfmpeg(['-v', 'info', '-nostats', '-i', file, '-vf', filter, '-f', 'null', '-']), value, 1)[0];
  };
  return { file, measure, clean: () => rmSync(root, { recursive: true }) };
}

const canDraw = existsSync(join(import.meta.dirname, '../../node_modules/.remotion')) && spawnSync('ffmpeg', ['-version']).status === 0;
test('a long city that wraps, above the longest words, stays inside the text area', { skip: canDraw ? false : "FFmpeg or Remotion's browser is not here" }, async () => {
  assert.equal(WORDS.length, quickClip.maxTextLength);
  const { width, height } = video;
  const { left, right, top, bottom } = textArea;
  // One after the other, because both write to the same build cache.
  const full = await draw(WORDS, LONG_CITY);
  const alone = await draw(null, 'New York');

  for (const { measure } of [full, alone]) {
    assert.ok((await measure('YMAX', 'black', left, top, right, bottom)) > 180, 'the words are there');
    for (const [x, y, x2, y2] of [[0, 0, left - EDGE, height], [right + EDGE, 0, width, height], [0, 0, width, top], [0, bottom, width, height]]) {
      const brightest = await measure('YMAX', 'black', x, y, x2, y2);
      assert.ok(brightest < 40, `${brightest} is drawn outside, from ${x},${y}`);
    }
    assert.ok((await measure('YMAX', 'empty', 0, 0, width, height)) < 40, 'only the first shot has a label');
  }
  // A label alone is one small line at the bottom of the area.
  assert.ok((await alone.measure('YMAX', 'black', left, top, right, bottom - 50)) < 40);
  // The final check compares these rows with the clip, so not even the shade may reach them.
  assert.ok((await full.measure('YMIN', 'white', 0, 0, width, finalCheck.wordlessTop)) > 225, 'the shade reaches the top');
  for (const { clean } of [full, alone]) clean();
});

type Overlay = NonNullable<VideoProps['overlay']>;
const HEADLINE = 'When someone who swore they had no room orders more cake';
const LABELS = ['Warm mushrooms with butter', 'Homemade cheeseburger week', 'Watermelon and mozzarella!'];
const CLOSER = 'You only get to choose one of them today';
const CHAT = ['you said one more song like an hour ago ok', 'I KNOW BUT THEY ARE PLAYING THE GOOD ONE!!', 'my feet hurt so much I might just sit down', 'ok ok', 'omw', 'WHERE!'];
/** The longest words each style may have, and how many boxes they are drawn in at the end. */
const LONGEST: { style: NonNullable<VideoProps['style']>; labels: (string | null)[]; overlay: Overlay; boxes: number }[] = [
  { style: 'group-chat', labels: [null], overlay: { headline: null, closer: null, messages: CHAT.map((text, i) => ({ from: i % 2 === 0 ? 'them' : 'me', text })) }, boxes: CHAT.length },
  { style: 'this-or-that', labels: LABELS.slice(0, 2), overlay: { headline: HEADLINE, closer: CLOSER, messages: [] }, boxes: 2 },
  { style: 'top-3', labels: LABELS, overlay: { headline: HEADLINE, closer: null, messages: [] }, boxes: 1 + LABELS.length },
  { style: 'one-line', labels: [null, null, null], overlay: { headline: HEADLINE, closer: null, messages: [] }, boxes: 1 },
];

test('the words that are drawn are the longest that are allowed', () => {
  assert.equal(HEADLINE.length, limits.headline);
  for (const label of LABELS) assert.equal(label.length, limits.label);
  assert.equal(CLOSER.length, limits.closer);
  assert.equal(CHAT.length, limits.maxMessages);
  assert.equal(Math.max(...CHAT.map(({ length }) => length)), limits.message);
  assert.equal(CHAT.join('').length, limits.wholeChat);
});

test('short words keep their size, and a long word gets smaller instead of being broken in two', () => {
  assert.equal(sideSize('Crust'), 92);
  assert.equal(chatSize(['u hungry', 'no', "I'm getting pizza", 'omw']), 50);
  assert.equal(linesOf('Cheeseburgers', 580, 92), Infinity);
  assert.equal(linesOf('Cheeseburgers', 580, sideSize('Cheeseburgers')), 1);
});

/** Which rows of a picture have something on them, as runs, and whether any of it is outside the safe area. */
function lookAt(pixels: Buffer) {
  const { width, height } = video;
  const clip = pixels[width * 40 + width / 2];
  const outside: string[] = [];
  let boxes = 0;
  let wasDrawn = false;
  for (let y = 0; y < height; y += 1) {
    const right = y < safe.buttonsFrom ? safe.right : safe.rightBesideButtons;
    let isDrawn = false;
    for (let x = 0; x < width; x += 1) {
      if (Math.abs(pixels[y * width + x] - clip) <= 20) continue;
      isDrawn = true;
      if (y < safe.top || y >= safe.bottom || x < safe.left || x >= right) outside.push(`${x},${y}`);
    }
    if (isDrawn && !wasDrawn) boxes += 1;
    wasDrawn = isDrawn;
  }
  return { boxes, outside };
}

test('the longest words of every style stay where no app covers them, and off each other', { skip: canDraw ? false : "FFmpeg or Remotion's browser is not here" }, async () => {
  const { bundle } = await import('@remotion/bundler');
  const { openBrowser, renderStill, selectComposition } = await import('@remotion/renderer');
  const root = mkdtempSync(join(tmpdir(), 'longest-'));
  const folder = join(root, 'served');
  mkdirSync(folder);
  for (const font of Object.values(FONTS)) copyFileSync(join(import.meta.dirname, '../../assets/fonts', font), join(folder, font));
  // Lighter than the dark boxes and darker than the white ones, so both can be told from the clip.
  await runFfmpeg(['-f', 'lavfi', '-t', '10', '-i', `color=0xb0b0b0:size=${video.width}x${video.height}:rate=${video.fps}`, '-pix_fmt', 'yuv420p', join(folder, 'shot-1.mp4')]);
  for (const name of ['shot-2.mp4', 'shot-3.mp4']) copyFileSync(join(folder, 'shot-1.mp4'), join(folder, name));
  const serveUrl = await bundle({ entryPoint: join(import.meta.dirname, 'index.tsx'), publicDir: folder, outDir: join(root, 'bundle') });
  const quiet = { serveUrl, logLevel: 'error' as const, puppeteerInstance: await openBrowser('chrome', { logLevel: 'error' }) };

  try {
    await Promise.all(LONGEST.map(async ({ style, labels, overlay, boxes }) => {
      const frames = styleOf({ style }).seconds[labels.length] * video.fps;
      for (const cityLabel of [null, LONG_CITY]) {
        const inputProps: VideoProps = { style, overlay, cityLabel, shots: labels.map((text, i) => ({ file: `shot-${i + 1}.mp4`, frames, text })) };
        const composition = await selectComposition({ ...quiet, id: COMPOSITION, inputProps });
        // The end of the first shot, which is the last one with the city, and the end of the video.
        for (const frame of new Set([frames - 1, frames * labels.length - 1])) {
          const name = `${style}-${cityLabel === null ? 'plain' : 'city'}-${frame}`;
          const picture = join(root, `${name}.png`);
          await renderStill({ ...quiet, composition, inputProps, frame, output: picture });
          await runFfmpeg(['-i', picture, '-pix_fmt', 'gray', '-f', 'rawvideo', join(root, `${name}.gray`)]);
          const seen = lookAt(readFileSync(join(root, `${name}.gray`)));
          assert.deepEqual(seen.outside.slice(0, 3), [], `${name} is drawn outside`);
          assert.equal(seen.boxes, boxes + Number(cityLabel !== null && frame < frames), `${name} has boxes that touch, or one is missing`);
        }
      }
    }));
  } finally {
    await quiet.puppeteerInstance.close({ silent: true });
  }
  rmSync(root, { recursive: true });
});
