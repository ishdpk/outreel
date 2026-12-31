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
    about: `Name one real thing in the picture instead of a vague feeling.`,
    moments: `Write about what a trip is really like: sore feet, one more street, photos nobody will look at, dinner far too late.`,
    examples: {
      'group-chat': ["them: where are you / me: don't be mad / them: WHERE / me: ok so there was a boat", "me: quick walk then bed / them: sure / them: it's midnight / me: found another bridge"],
      'this-or-that': ['Rooftop or street level? / Rooftop / Street level / Send your answers', 'Beach or mountains? / Beach / Mountains / Which one?'],
      'top-3': ['Views, ranked / Bridge at night / Rooftops / River at sunset', 'Beaches, ranked / Rocky beach / Beach with palm trees / Beach at sunset'],
      'one-line': ["me telling everyone I'm not a tourist", "my feet when I say one more street"],
      captions: ['Morning walk / Lunch by the water / Sunset', 'Boats on the river / Then back over the bridge'],
    },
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
