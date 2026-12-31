# Outreel: product requirements

A customer picks travel, food or entertainment, chooses stock footage or animation, fills in a short form and gets a finished vertical video. How and when it gets built is in [build-plan.md](build-plan.md).

## Decisions

Ishaan settled the scope and the price on December 29, 2026. The name is a working one.

| Topic | Decision | State |
| --- | --- | --- |
| Animated shorts | Customers pick from an approved set of drawings, for now | Decided |
| Entertainment | Nights out and things to do: live music, festivals, gaming, attractions and similar | Decided |
| Price | $10 a month for 50 shorts | Decided |
| End card | None. Videos end on the last shot | Decided |
| Strae code | Ishar and Alex are fine with its use in a paid product, Ishaan says | Decided. Keep their yes in writing |
| Repo | Public, and the website goes in this same repo | Public decided December 30. Staying in one repo is suggested |
| Name | Outreel | For now. Check domains and trademarks before step 6. It sounds like OpenReel, another video company |

## The product

The product is for people who post short videos and don't want to edit them: creators, small travel and food pages, and event promoters. It succeeds when someone goes from an empty form to a video they are willing to post without help.

### What a customer does

1. Signs up and confirms they are 18 or older.
2. Picks a purpose, then stock or animated, then a short type.
3. Fills in the fields and presses Create.
4. Watches the progress, one line per stage. They can close the page and come back.
5. Watches the video, sees any warnings, then downloads it with its credits.

### Fields for each purpose

| Purpose | Required | Optional |
| --- | --- | --- |
| Travel | City, from the cities we support. Topic, such as “bridge at sunrise” | Mood |
| Food | Dish, drink or cuisine | Setting (street food, home cooking, café, fine dining), mood |
| Entertainment | Activity, such as live music or an arcade | Time of day, mood |

Food and entertainment have no city for now, Ishaan decided on December 30, 2026. It can be added later.

Mood is calm, dreamy, upbeat or epic, or left to the builder. Animated shorts replace the free-text field with a picker of drawings.

### Short types

| Look | Short type | Length | What it is | State today |
| --- | --- | --- | --- | --- |
| Stock | Quick clip | 8–15 s | 1 to 5 shots in one of four styles: a group chat, this or that, a top 3, or one line over fast cuts. Chosen by Ishaan on December 30, 2026. Captions on each shot are still there on request | Built for all three purposes |
| Animated | One subject | 18–20 s | One landmark, dish or night out, with one checked fact | Planned for Strae |
| Animated | A few | 15–20 s | Three subjects, one fact each | Planned for Strae |
| Animated | Four ways | 12–14 s | Four scenes cut on the beat, no facts | Planned for Strae |

Narrated lists and guides come after launch. The builder's format has room for them, but the voice step doesn't exist yet.

### Rules every short follows

- Stock footage is never presented as a specific restaurant, bar, hotel or venue.
- Stock shorts state no facts. Animated ones may, with two independent sources for each fact.
- Animated shorts carry a “Made with AI” label for their whole length.
- No film or TV clips, games that can be recognized on a screen, celebrities, children or recognizable faces. No prominent logos, adverts or storefronts either: none that is the main subject, fills about a quarter of a frame or more, or is shown close up. Small signs in the background are allowed since December 31, 2026, as in Strae.
- The customer must watch the video before downloading it. The site shows the builder's own “check by eye” warnings next to it.
- A short that fails or is dropped costs the customer nothing, and the site says why and what to try.

### Not in the first version

Posting straight to TikTok, Instagram or YouTube, an editing timeline, uploading your own clips, narration, teams, and a phone app.
