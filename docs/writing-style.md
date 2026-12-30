# How the words on screen should sound

The style for every purpose, and why. Ishaan chose the voice on December 30, 2026: a mix of texting a friend and plain understatement. Claude's instructions follow it in `shorts/prompts/script.ts`, with examples in `shorts/purposes/`.

## The voice

- **A friend's text, not a caption.** Relatable, dry, in everyday words. At most one joke per video, and plain remarks around it.
- **The first line earns the second.** It names something viewers recognize in themselves, or starts a thought they want to see finished. It never introduces the topic.
- **One thought per video.** The lines are told in order, and the last one is the payoff.
- **The busiest close-up comes first.** Hands, food or people moving, not a slow wide view.
- **Nobody pretends.** It is stock footage, so no line says “I tried this” or “we went”. Our code refuses those.

| Purpose | Write about | Sounds like |
| --- | --- | --- |
| Travel | Sore feet, one more street, too many photos, a late dinner | “You said you'd be back by dinner”, then “Okay, one more bridge” |
| Food | Just one bite, sharing that isn't sharing, dessert after being full | “Me: I'm not even hungry”, then “Okay but look at that crust” |
| Entertainment, when it is built | Leaving late, losing your voice, one more game, the walk home | “You said you'd leave early”, then “That was before this song” |

## What the research says

| Finding | Source | What we do |
| --- | --- | --- |
| Openings about a relatable moment beat an account's usual views most often in travel (29.6% of them did, against 21.5% of all travel videos) and in recipes (34.3% against 27.2%) | Virlo, [travel](https://virlo.ai/tiktok-ideas/travel) and [recipes](https://virlo.ai/tiktok-ideas/food/recipes), fall 2026 | The first line is a moment viewers know |
| Opening on movement did well in both: 29.4% in travel, 31.4% in recipes | The same pages | The busiest shot goes first |
| In entertainment, set-up openings did better (28%) than relatable ones (26.3%). In music, relatable was the weakest (9%), and opening on a crowd did best (26.8%) | Virlo, [entertainment](https://virlo.ai/tiktok-ideas/comedy-and-entertainment) and [music](https://virlo.ai/tiktok-ideas/music) | For live music, open on the crowd and set up a scene |
| Openings that leave a question open beat instructions and direct address in most categories, across 46,605 TikTok posts | [Mishra, 2025](https://sciety.org/articles/activity/10.31235/osf.io/rj2mz_v1), not yet peer reviewed | The lines set up and pay off |
| Amusement and awe make people share, and low-energy sadness doesn't | [Berger and Milkman](https://faculty.wharton.upenn.edu/wp-content/uploads/2011/11/Virality.pdf), on news articles | A light joke, not a mood |
| “It's not X, it's Y” and lists of three give away AI writing | [Fast Company](https://www.fastcompany.com/91469729/structure-sentence-dead-giveaway-that-ai-wrote-it) | `shorts/lib/wording.ts` looks for them |

Virlo's numbers are its own and show what went together, not what caused what. Most of those videos also have a person or a voice in them, and ours don't. So treat this as a starting point, and judge by real shorts.

## The check

`shorts/lib/wording.ts` looks for ad phrases, poetry, AI sentence patterns, dashes, lists of three and lines that start alike. If it finds one, Claude gets one more try. It never drops a topic, because this is taste and not a rule, and what is left is printed in the terminal. When a line slips through that sounds wrong, add its words there.
