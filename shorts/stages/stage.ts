import type { RunFfmpeg, RunFfprobe } from '../lib/ffmpeg.ts';
import type { Mood, Track } from '../lib/music.ts';
import type { DrawVideo } from '../lib/remotion.ts';
import type { StyleName } from '../lib/styles.ts';
import type { Spending } from '../lib/spending.ts';
import type { PurposeName, Purposes } from '../purposes/purpose.ts';

/** What someone asked for. Saved first, so even a short with no script yet can be resumed. */
export type ShortRequest = {
  id: string;
  format: 'quick';
  /** Missing in older shorts, which are all travel. */
  purpose?: PurposeName;
  topic: string;
  /** What the words do. Missing in older shorts, which have captions. */
  style?: StyleName;
  /** Null for a purpose without a city. */
  city: string | null;
  /** Which file of saved places to use, when its name is not the city's. */
  areaId: string | null;
  /** What a person added to the topic, such as street-food. Its purpose says what can be. */
  choice?: string | null;
  /** The mood a person set with --mood. It wins over Claude's choice. Missing in older shorts. */
  mood?: Mood | null;
};

export type StageContext = {
  request: ShortRequest;
  /** This short's own folder in work/. */
  folder: string;
  /** Holds every short's folder, and what they share. */
  workFolder: string;
  placesFolder: string;
  env: NodeJS.ProcessEnv;
  spending: Spending;
  log: (line: string) => void;
  now: Date;
  /** Tests put a stand-in here, so they need no internet. */
  fetch: typeof fetch;
  /** Tests put a purpose of their own here. */
  purposes?: Purposes;
  /** Tests set 0. */
  retryWaitMs?: number;
  /** The least time between two Gemini calls. Tests set 0. */
  geminiGapMs?: number;
  /** Where Gemini calls are counted. In the work folder if left out. */
  geminiCallsFile?: string;
  /** Tests put a stand-in here, so they need no FFmpeg. */
  runFfmpeg?: RunFfmpeg;
  runFfprobe?: RunFfprobe;
  /** Tests put a stand-in here, so they need no browser. */
  drawVideo?: DrawVideo;
  /** Tests use their own, because Git doesn't have our music. */
  musicFolder?: string;
  /** Tests use their own list, so a change in ours doesn't break them. */
  tracks?: Track[];
};

export type Stage = {
  /** True for a stage that runs even if its answer is already saved. */
  runsAgain?: true;
  /** Its answer is saved as `<name>.json` in the short's folder. */
  name: string;
  run: (context: StageContext) => Promise<unknown>;
};
