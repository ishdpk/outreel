// Makes one video with the start of every track that nobody has tested, to upload to YouTube as private.
// Its copyright check then shows which tracks are registered, also those whose page doesn't say so.
// Run it with: npm run music-test

import { mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { ShortsError } from './lib/errors.ts';
import { runFfmpeg, type RunFfmpeg } from './lib/ffmpeg.ts';
import { fileExists } from './lib/files.ts';
import { MUSIC_FOLDER, readTracks, type Track } from './lib/music.ts';

/** How much of each track is in the video. A short uses at most the first 15. */
const SECONDS = 30;

type Setup = { musicFolder: string; workFolder: string; tracks: Track[]; run: RunFfmpeg; log: (line: string) => void };

export async function makeMusicTest({ musicFolder, workFolder, tracks, run, log }: Setup): Promise<void> {
  const untested = tracks.filter(({ inContentId, testedOn }) => !inContentId && testedOn === null);
  if (untested.length === 0) return log('Every track on the list was tested already. Add one to shorts/music.json first.');

  const here = untested.filter(({ file }) => fileExists(join(musicFolder, file)));
  const missing = untested.filter((track) => !here.includes(track));
  if (missing.length > 0) {
    log('Not in the video, because they are not in shorts/music/ under this name:');
    for (const { file, url } of missing) log(`- ${file} from ${url}`);
    const names = fileExists(musicFolder) ? readdirSync(musicFolder).filter((name) => name.endsWith('.mp3') && !tracks.some(({ file }) => file === name)) : [];
    if (names.length > 0) log(`These files are there, but no track on the list has their name: ${names.join(', ')}`);
  }
  if (here.length === 0) throw new ShortsError('Download at least one of these tracks into shorts/music/, then run this again.');

  mkdirSync(workFolder, { recursive: true });
  const video = join(workFolder, 'music-test.mp4');
  // Each part is exactly as long as the next, so the times below are right even for a short track.
  const parts = here.map((_, i) => `[${i}:a:0]aresample=48000,aformat=channel_layouts=stereo,apad,atrim=duration=${SECONDS},asetpts=N/SR/TB[a${i}]`);
  const filter = `${parts.join(';')};${here.map((_, i) => `[a${i}]`).join('')}concat=n=${here.length}:v=0:a=1[sound]`;
  await run([
    ...here.flatMap(({ file }) => ['-i', join(musicFolder, file)]),
    ...['-f', 'lavfi', '-i', `color=black:size=1280x720:rate=10:duration=${here.length * SECONDS}`],
    ...['-filter_complex', filter, '-map', `${here.length}:v:0`, '-map', '[sound]', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', video],
  ]);

  log(`\nSaved ${video}`);
  log('Upload it to YouTube as Private, and look at the copyright check. When a track plays:');
  here.forEach(({ title, artist }, i) => log(`${timeOf(i * SECONDS)}  ${title} by ${artist}`));
}

function timeOf(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

if (import.meta.main) {
  try {
    await makeMusicTest({ musicFolder: MUSIC_FOLDER, workFolder: join(import.meta.dirname, 'work'), tracks: readTracks(), run: runFfmpeg, log: console.log });
  } catch (error) {
    console.error(error instanceof ShortsError ? error.message : error);
    process.exitCode = 1;
  }
}
