// Travel shorts. Changing a word under `check` changes what Gemini is asked, and then the final check
// holds back every travel short that is already made. See STILL_GOOD_QUESTIONS in stages/footage-check.ts.

import type { Purpose } from './purpose.ts';

export const travel: Purpose = {
  name: 'travel',
  hasCity: true,
  script: {
    kind: 'travel',
    audience: 'They are for travelers aged 16 to 30. The feeling is a window seat after dark: calm, specific, about the place.',
    reader: 'the traveler',
    mustShowExample: 'boats on a wide river in a city',
    leaveOut: 'speed, lighting, time of day and the type of boat',
    tone: `Keep it calm and a little poetic, but something a person would really say. Name one real thing in the picture instead of a vague feeling. In one video, start each line with a different word, and start at most one with "Let" or "Stay". Avoid stock phrases such as "find you", "pull you in", "settle over" and "feels unhurried". The examples show the tone; never reuse them. Good: "Watch the windows light up, one by one", "Take the slow way through the park", "Gold roofs, just as the sun goes down". Too much: "Let the evening settle over golden spires".`,
    music: [
      'Calm suits temples, sunrises and skylines at night. Dreamy suits skylines at night and sunsets. Upbeat suits beaches, islands, markets, food and street life. Epic suits beaches, islands, mountains and drone shots.',
      'Where two fit, the feel decides: a lively beach is upbeat, and a sweeping drone shot of an island is epic.',
    ],
  },
  check: { kind: 'travel', viewers: 'Travelers', questions: [] },
  claims: null,
  names: null,
  topic: null,
};
