# How the words on screen should sound

The style for every purpose, and why. Ishaan chose plain words on December 31, 2026, as in Strae, because lines that try to be clever sound performed. It replaces the drier, jokier voice of December 30. Claude's instructions follow it in `shorts/prompts/script.ts`, with examples in `shorts/purposes/`.

## The voice

- **A caption for friends.** Short, plain and ordinary, the way someone captions their own video. One or two words are enough.
- **Say what is there.** Naming what is in the picture is fine. If the plain line feels boring, keep it. The pictures do the work.
- **Not clever.** No jokes, puns, teasing, slogans, poetry or feelings about the view or the food.
- **Two styles keep one punchline.** The group chat and the single line are built around it, so they have one, and every other word is plain.
- **True to the clip.** A line names a time of day only if a clip's text does.
- **The busiest close-up comes first.** Hands, food or people moving, not a slow wide view.
- **Nobody pretends.** It is stock footage, so no line says “I tried this” or “we went”. Our code refuses those.

| Purpose | Plain words | The one joke, in a chat or a single line |
| --- | --- | --- |
| Travel | “Morning walk”, “Lunch by the water” | Sore feet, one more street, too many photos |
| Food | “Into the oven”, “Pizza night” | Just one bite, sharing that isn't sharing |
| Entertainment | “Arcade first”, “Then bowling” | Leaving late, losing your voice, one more game |

## The styles

Captions still sounded like an ad, so on December 30, 2026 Ishaan chose four styles that give the words a job instead. Without `--style`, shorts take turns.

| Style | Why it should hold people | Example |
| --- | --- | --- |
| Group chat | Viewers stay to see how it ends | “u hungry”, “no”, “I'm getting pizza”, “omw” |
| This or that | Viewers want to answer | “Crust or cheese?”, “Which one?” |
| Top 3 | All three numbers show from the start, so viewers wait for number 1 | “Views, ranked”, then “River at sunset” as number 1 |
| One line | One joke, and the footage is the punchline | “me after saying I wasn't hungry” |

Lists led Virlo's travel formats for accounts with a breakout video. The reasons for the other three are our judgment, so real shorts have to prove them.

The rules are the same as before: no numbers or claims in Claude's words (our code writes 1, 2 and 3), and no places, businesses or people. In a chat, the two people are made up, so they can say what they did.

## What the research says

| Finding | Source | What we do |
| --- | --- | --- |
| Openings about a relatable moment beat an account's usual views most often in travel (29.6% of them did, against 21.5% of all travel videos) and in recipes (34.3% against 27.2%) | Virlo, [travel](https://virlo.ai/tiktok-ideas/travel) and [recipes](https://virlo.ai/tiktok-ideas/food/recipes), fall 2026 | The chat and the single line start from a moment viewers know. The other styles don't since December 31, by choice |
| Opening on movement did well in both: 29.4% in travel, 31.4% in recipes | The same pages | The busiest shot goes first |
| In entertainment, set-up openings did better (28%) than relatable ones (26.3%). In music, relatable was the weakest (9%), and opening on a crowd did best (26.8%) | Virlo, [entertainment](https://virlo.ai/tiktok-ideas/comedy-and-entertainment) and [music](https://virlo.ai/tiktok-ideas/music) | For live music, open on the crowd |
| Openings that leave a question open beat instructions and direct address in most categories, across 46,605 TikTok posts | [Mishra, 2025](https://sciety.org/articles/activity/10.31235/osf.io/rj2mz_v1), not yet peer reviewed | A ranking and a question leave something open. The chat sets up and pays off |
| Amusement and awe make people share, and low-energy sadness doesn't | [Berger and Milkman](https://faculty.wharton.upenn.edu/wp-content/uploads/2011/11/Virality.pdf), on news articles | A light joke in two styles, and never a sad mood |
| “It's not X, it's Y” and lists of three give away AI writing | [Fast Company](https://www.fastcompany.com/91469729/structure-sentence-dead-giveaway-that-ai-wrote-it) | `shorts/lib/wording.ts` looks for them |

Virlo's numbers are its own and show what went together, not what caused what. Most of those videos also have a person or a voice in them, and ours don't. So treat this as a starting point, and judge by real shorts.

## The check

`shorts/lib/wording.ts` looks for ad phrases, poetry, AI sentence patterns, dashes, lists of three and lines that start alike. If it finds one, Claude gets one more try. It never drops a topic, because this is taste and not a rule, and what is left is printed in the terminal. When a line slips through that sounds wrong, add its words there.
