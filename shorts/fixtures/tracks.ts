// A music list for tests, so they don't depend on which real tracks are on ours.

import { MOODS, type Track } from '../lib/music.ts';

/** Three for each mood, and all of them can be used. */
export const TRACKS: Track[] = MOODS.flatMap((mood) =>
  [1, 2, 3].map((id) => ({
    file: `sample-${mood}-${id}.mp3`,
    title: `Sample ${mood} ${id}`,
    artist: 'Sample Artist',
    url: `https://pixabay.com/music/sample-${mood}-${id}/`,
    license: 'https://pixabay.com/service/license-summary/',
    mood,
    inContentId: false,
    isAiMade: false,
    testedOn: '2026-12-31',
  })),
);
