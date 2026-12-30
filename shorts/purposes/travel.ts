// Travel shorts. Changing a word under `check` changes what Gemini is asked, and then the final check
// holds back every travel short that is already made. See STILL_GOOD_QUESTIONS in stages/footage-check.ts.

import type { Purpose } from './purpose.ts';

export const travel: Purpose = {
  name: 'travel',
  hasCity: true,
  script: {
    kind: 'travel',
    audience: 'They are for travelers aged 16 to 30. The feeling is a friend showing you a clip from their phone and making you want to go.',
    reader: 'the traveler',
    mustShowExample: 'boats on a wide river in a city',
    leaveOut: 'speed, lighting, time of day and the type of boat',
    tone: `Write about what a trip is really like: sore feet, one more street, photos nobody will look at, dinner far too late. Name one real thing in the picture instead of a vague feeling. The examples show the tone, and each is one whole video; never reuse them. Good: "You said you'd be back by dinner" then "Okay, one more bridge"; "Your feet hurt and you don't even care" then "Look at that though"; "Me: I won't take any more photos" then "Anyway, here's the river again". Too much: "Let the evening settle over golden spires", "Discover the magic of the city".`,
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
