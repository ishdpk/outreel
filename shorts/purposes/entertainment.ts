// Nights out and things to do: live music, festivals, gaming, attractions. They have no city, never look as
// if they advertise a certain event, and show no film, show or game that can be recognized.

import type { Purpose } from './purpose.ts';

export const entertainment: Purpose = {
  name: 'entertainment',
  hasCity: false,
  script: {
    kind: 'entertainment',
    audience: 'They are for people who like going out and doing things with friends. The feeling is a friend showing you a clip from last weekend that makes you wish you had come.',
    reader: 'someone deciding whether to leave the house',
    mustShowExample: 'a crowd with raised hands in front of a lit stage',
    leaveOut: 'the kind of music, the number of people, the weather and the time of day',
    about: `Write about what going out is really like: leaving early that never happens, losing your voice, one more game, sore feet on the way home. Name one real thing in the picture, such as the crowd, the lights or the queue, instead of a vague feeling. Say nothing about when or where something is on, tickets, who plays, drinking or winning money. For live music and festivals, open on the crowd if a clip shows it.`,
    examples: {
      'group-chat': ['them: one song then we leave / me: ok / them: ok one more / me: my shoes are gone', "me: I'm so bad at this game / them: same / them: rematch / me: it's been hours / them: AGAIN"],
      'this-or-that': ['Front row or back row? / Front row / Back row / Your knees already know', 'Ferris wheel or roller coaster? / Ferris wheel / Roller coaster / Your stomach gets a vote too'],
      'top-3': ["Lies before a concert, ranked / Home by midnight / Just for one song / I won't film it", 'Excuses for losing, ranked / Broken controller / I was going easy / Sun in my eyes, indoors'],
      'one-line': ['me on the ride I said looked easy', 'my voice the day after a concert'],
      captions: ["You said you'd leave early / That was before this song", "Everybody's good at this until someone's watching / Anyway, your turn"],
    },
    music: [
      'Upbeat suits concerts, parties, arcades, bowling and fairs. Epic suits big stages, fireworks, roller coasters and drone shots. Dreamy suits a Ferris wheel at dusk, lanterns and slow lights. Calm suits museums, aquariums and board games.',
      'Where two fit, the feel of the shots decides.',
    ],
  },
  check: {
    kind: 'entertainment',
    viewers: 'People looking for something to do',
    questions: [
      {
        name: 'showsSubject',
        ask: 'true only if the frames clearly show the activity the topic names, or the place where people do it. False if it is another activity, such as an office meeting when the topic is board games, or if you can\'t tell.',
        good: true,
        problem: 'is not clearly the activity in the topic',
      },
      {
        name: 'knownWork',
        ask: 'true if a film, TV show, video game or one of their characters could be recognized anywhere in the frames, such as on a screen, a machine, a poster, a costume or a toy. Also true if a screen shows one clearly and you only don\'t know its name. False if there is none, or if the screen is too blurred, dark, bright or far away for anyone to tell what is on it.',
        good: false,
        problem: 'shows a film, show or game that could be recognized',
      },
    ],
  },
  claims:
    /\b(tonight|tomorrow|this (week|weekend|month|summer|winter|friday|saturday|sunday)|tickets?|sold[- ]out|live now|on now|line-?ups?|headlin(er|ers|ing)|doors open|admission|entry|guest ?list|book (now|your|a)|sign up|coming soon|limited|last chance|official|world tour|drunk|wasted|tipsy|hung ?over|high on|jackpot|win(ning)? (big|money|cash)|gambl\w*)\b/i,
  names: /\b(DJs?|TV|VR|EDM|R&B|K-pop|J-pop|Latin|Halloween|New Year)\b/g,
  topic: {
    search: null,
    vague: ['live', 'fun', 'event', 'show', 'night', 'out', 'party', 'entertainment', 'activity', 'game', 'thing', 'friends', 'people', 'watching', 'playing', 'going'],
    sameAs: [
      ['live music', 'concert', 'gig', 'live band', 'music festival'],
      ['festival', 'music festival', 'festival crowd'],
      ['gaming', 'video game', 'gamer', 'videogame', 'esports'],
      ['arcade', 'arcade machine', 'pinball', 'claw machine'],
      ['amusement park', 'theme park', 'fun fair', 'funfair', 'fairground', 'carnival ride'],
      ['ferris wheel', 'big wheel', 'observation wheel'],
      ['roller coaster', 'rollercoaster'],
      ['pool', 'billiards', 'snooker'],
      ['clubbing', 'nightclub', 'night club', 'dance floor', 'disco'],
      ['karaoke', 'singing microphone'],
      ['fireworks', 'firework'],
    ],
    choice: {
      option: 'time',
      label: 'Time of day',
      values: {
        day: ['day', 'daytime', 'sunny'],
        sunset: ['sunset', 'dusk', 'evening'],
        night: ['night', 'lights', 'neon'],
      },
    },
  },
};
