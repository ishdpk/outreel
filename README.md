# Outreel

> **Where this is going:** this repo is becoming a website called Outreel (a working name) that makes travel, food and entertainment shorts, from stock footage or animation. [docs/prd.md](docs/prd.md) says what it will be, and [docs/build-plan.md](docs/build-plan.md) says how it gets built. The rest of this page is what works today: travel, food and entertainment shorts, made from the terminal.

Makes short vertical travel, food and entertainment videos from a topic. You give it a topic, and a city for travel, and it finds stock footage, writes the on-screen words, checks the footage, cuts it, adds music and saves a finished MP4 of 8 to 15 seconds.

```
topic → script → footage → footage check → cut → render → final check → <short-id>.mp4
```

Claude writes the shot list, Pixabay supplies the clips, Gemini looks at them, FFmpeg cuts them and Remotion draws the video. **A person still has to watch every video before it is used.**

This is a standalone copy of the shorts builder in [Strae](https://github.com/IsharDhaul/Strae)'s `pipeline/` folder, taken at commit `afa45ff`. The two are not linked, so a change in one does not reach the other.

## What you need

- **Node 24** (`node -v` shows yours)
- **FFmpeg**: `brew install ffmpeg` on a Mac
- **Three API keys**:
  - [Claude](https://platform.claude.com/), which is paid
  - [Pixabay](https://pixabay.com/api/docs/), which is free. The page shows your key when you are signed in
  - [Gemini](https://aistudio.google.com/apikey), whose free plan is enough
- About 500 MB of free space for the browser Remotion downloads the first time it draws

## Set it up

**1. Install.**

```sh
git clone https://github.com/ishdpk/outreel.git
cd outreel
npm install
cp .env.example .env
```

**2. Fill in `.env`.** Git ignores this file, so your keys stay on your computer.

| Name | What it is |
|---|---|
| `ANTHROPIC_API_KEY` | Your Claude key |
| `PIXABAY_API_KEY` | Your Pixabay key |
| `GEMINI_API_KEY` | Your Gemini key |
| `GEMINI_PLAN` | `free`, or `paid` if billing is on for that key. Left out, it means `free` |
| `SHORTS_MAX_USD_PER_SHORT` | The most one short may cost, in US dollars, such as `0.50` |

**3. Download some music.** The music files are not in this repo. Open `shorts/music.json`, follow a track's `url`, and download it into a new folder called `shorts/music/`, under the exact name in `file`. Only a track with a date in `testedOn` can be used. One track per mood (`calm`, `dreamy`, `upbeat`, `epic`) is enough to start.

**4. Get the places.** The builder only names real places, which it reads from [Overture Maps](https://overturemaps.org/). This needs no key. The two sample areas are Lisbon and Manhattan:

```sh
npm run places -- --areas places/fixtures/areas.json
```

## Make a short

```sh
npm run shorts -- --format quick --topic "Brooklyn Bridge at sunrise" --city "New York" --area sample-manhattan
```

For food, name a dish, a drink or a cuisine. There is no city, so step 4 above isn't needed:

```sh
npm run shorts -- --format quick --purpose food --topic "coffee" --setting cafe
```

For a night out or something to do, name the activity, such as live music, an arcade, a festival or a Ferris wheel:

```sh
npm run shorts -- --format quick --purpose entertainment --topic "live music" --time night
```

`--style` picks what the words do. Leave it out and the shorts take turns:

| Style | What it looks like |
|---|---|
| `group-chat` | A chat between two friends pops up over the footage, bubble by bubble |
| `this-or-that` | A question with two sides, one shot each, such as "Crust or cheese?", and a last line such as "Which one?" |
| `top-3` | "Views, ranked", then a countdown from 3 to 1 with the numbers on screen from the start |
| `one-line` | One joke stays on screen over 3 to 5 quick shots |
| `captions` | A line of text on each shot, the way it was before. Only made if you ask for it |

The words are plain on purpose, like a caption someone writes on their own video for friends. Only `group-chat` and `one-line` have a joke, and just one.

The video is saved as `shorts/work/<short-id>/<short-id>.mp4`. The run prints PASS or FAIL for each final check, then lists any clips that nothing proves are of your city. Look at those before you use the video.

| Option | What it does |
|---|---|
| `--format quick` | The kind of video. `quick` is the only one built so far |
| `--purpose <purpose>` | `travel`, `food` or `entertainment`. Without it you get travel |
| `--topic "…"` | What the video is about |
| `--city "…"` | The city. Travel only |
| `--area <id>` | The area's ID in your areas file. Leave it out if the area is called the same as the city |
| `--setting <setting>` | `street-food`, `home-cooking`, `cafe` or `fine-dining`. Food only. Clips that fit it go first, but it is no promise |
| `--time <time>` | `day`, `sunset` or `night`. Entertainment only. Clips that fit it go first, but it is no promise |
| `--style <style>` | What the words do, from the table above |
| `--mood <mood>` | `calm`, `dreamy`, `upbeat` or `epic`. Without it, the topic and Claude decide |
| `--resume <short-id>` | Carry on from the stage that failed. Use it alone |

Run one short at a time in this repo, because two at once can pick the same clips or music. A Strae short can run at the same time.

## Add your own city

Make `places/areas.json`, which Git ignores, in the shape of `places/fixtures/areas.json`:

```json
[
  {
    "id": "sample-lisbon",
    "name": "Lisbon",
    "west": -9.23, "south": 38.69, "east": -9.09, "north": 38.8,
    "landmarks": ["Castelo de São Jorge", "Torre de Belém (Belém Tower)"]
  }
]
```

The four numbers are the edges of a box on the map, in degrees. `landmarks` are a few famous sights, spelled the way Overture spells them. If one is missing from the result, that area is not saved and the message says which. Then run `npm run places`.

## Add music

Customers post these videos, so the builder refuses a track that YouTube could claim. Pixabay marks registered tracks, but not every musician sets the mark, so each track is also tested on YouTube.

1. Find a track on [Pixabay's music page](https://pixabay.com/music/). Open its own page, because search results don't show the mark. Skip it if the page says "Content ID Registered".
2. Pick one without singing, and listen to the start. A short uses at most the first 15 seconds.
3. Download it into `shorts/music/`.
4. Copy an entry in `shorts/music.json` and change `file`, `title`, `artist`, `url` and `mood`. Set `isAiMade` to `true` if the page says "AI generated", and `testedOn` to `null`.
5. Run `npm run music-test`. It puts the first 30 seconds of every untested track into `shorts/work/music-test.mp4`, and prints when each one plays.
6. Upload that video to YouTube as **Private**, and wait for the copyright check. Take a claimed track off the list. For the others, set `testedOn` to today, such as `"2026-12-31"`.
7. Run `npm test`, which finds most mistakes.

YouTube says its check isn't final, and it says nothing about Instagram or TikTok. If a video is claimed later, take its track off the list. The next `--resume` of a short that has it fails the final check, and says how to get other music.

## When it stops

| Message | What to do |
|---|---|
| A setting is missing or mistyped | Correct it in `.env` |
| `node: .env: not found` | Run `cp .env.example .env`, then fill it in |
| No saved places | Run `npm run places`, and check `--area` |
| No music for this short | Download one of the tracks it lists, or start again with another `--mood`. Nothing has been paid for yet |
| No track on the list has passed the YouTube test | Follow "Add music" from step 5 |
| `the music is not in music.json`, or a problem with its track | Delete `render.json` from the short's folder, then use `--resume`. It gets other music, for free |
| The topic was dropped | Pixabay has too little footage that fits. Try another topic, or a plainer word for a dish, such as "noodles". A dropped topic can't be resumed |
| `names a place` for a cuisine | Add the word to `names` in `shorts/purposes/food.ts`, unless it is a real place or a restaurant |
| Stopped at the spending cap | Raise `SHORTS_MAX_USD_PER_SHORT`, then use `--resume` |
| A Gemini limit is reached | Wait until the time it gives, then use `--resume` |
| `still has the old end card` | It was made before the end card was removed. Delete `cut.json` and `render.json` from its folder, then use `--resume` |
| `Read the words before you post this` | A line may still sound like an AI after a second try. The short is made anyway |
| The final check failed | Read `held-back.json` in the short's folder. There is no way to skip a check |

To block a short yourself, put `not-for-publishing.json` in its folder with `{ "reason": "…" }`, then use `--resume`.

## How it works

Each short has a folder in `shorts/work/`. Every stage saves its answer there as `<stage>.json`, and a finished stage is not run again. The final check is the exception: it runs every time.

1. **Script.** Searches Pixabay first, and drops the topic before Claude is paid if fewer than 3 clips name the city and fit the topic. Claude then sees up to 25 clips and writes shots those clips can fill. For food and entertainment, 3 clips that fit the topic are enough, wherever they were filmed. If the words sound like an AI wrote them, Claude gets one more try.
2. **Footage.** Lists up to six clips per shot and downloads the first. Clips that are too small, too short, marked as AI-made or of another city are skipped.
3. **Footage check.** Gemini looks at frames of each clip. One that shows the wrong thing, a prominent logo, a child or a clear face is rejected, and so is another dish or activity than the one you asked for. For entertainment, so is a film, show or game that could be recognized. Then the next is tried, up to three per shot. A logo, advert or storefront is prominent if it is the main subject, fills about a quarter of a frame or more, or is shown close up. Small signs in the background are allowed. **This carries a license risk:** [Pixabay's terms](https://pixabay.com/service/terms/) limit commercial use of content that shows trademarks, logos or brands, and list no exception for small ones.
4. **Cut.** Trims and crops each clip to 1080 × 1920 at 30 frames a second, without sound.
5. **Render.** Draws the words, the city's name if enough clips are proven to be of it, then adds the music. The video ends on the last shot.
6. **Final check.** Checks the finished file (shape, length, loudness, black or frozen picture) and its records (licenses, places, clips).

**Spending.** Before each paid call, the builder adds that call's highest possible cost to what the short has used, and stops if the total would pass your cap. `spend.json` in the short's folder says what was spent. The prices are in `shorts/config.ts`, copied on 28 December 2026, so check them when you change a model.

**Gemini's free plan.** Google may train on what you send, and people may read it. Only frames and what the shot needs are sent. If you turn on billing, set `GEMINI_PLAN=paid` in `.env`, or the cap won't count those calls. On the paid plan, clips whose author said no to AI training can be used too. Calls are counted in `~/.strae/gemini-calls.json`. Strae's own copy uses the same file on purpose, so both share one count if they use the same key on one computer. They can run at the same time: each waits for its turn.

## Change how it looks

| To change | Edit |
|---|---|
| Models, prices, limits, shot lengths | `shorts/config.ts` |
| Colors, sizes and where words go | `shorts/template/layout.ts` |
| The styles: shots, lengths and which ones there are | `shorts/lib/styles.ts`, and their look in `shorts/template/overlay.tsx` |
| How the words on screen sound | `shorts/prompts/script.ts` and `shorts/purposes/`. The style is in [docs/writing-style.md](docs/writing-style.md), and the phrases to avoid in `shorts/lib/wording.ts` |
| The instructions given to Claude and Gemini | `shorts/prompts/`, and `shorts/purposes/` for what differs by purpose |

Every style keeps its words, and the city's name, in the part of the picture that TikTok, Instagram Reels and YouTube Shorts all leave clear. That area is `safe` in `shorts/template/layout.ts`. Long words get smaller to stay inside it, in `shorts/template/fit.ts`. Captions also stay clear of what Strae's app draws.

To make a short again with a new look, delete `render.json` from its folder and use `--resume`. That is free, because its words and clips are saved.

## What is where

| Folder | What is in it |
|---|---|
| `shorts/` | The builder: `run.ts` runs the stages in `stages/`, with shared parts in `lib/` |
| `shorts/purposes/` | One file for each kind of short, with its audience, tone and banned words. Travel, food and entertainment |
| `shorts/fixtures/` | Saved answers from each service, so tests need no keys |
| `places/` | Reads places from Overture |
| `cities/` | A list of the world's cities, used to notice clips filmed somewhere else |
| `assets/fonts/` | The typeface in the videos |
| `docs/` | What the website will be, and the plan for building it |

Comments in the code that mention the PRD or `DESIGN.md` mean the ones in the Strae repo, not `docs/prd.md` here.

## Check your changes

```sh
npm run typecheck
npm test
```

Neither needs keys. The tests that draw real pictures are skipped until Remotion has downloaded its browser. GitHub downloads it, so they always run there.

## How changes are made

Every change is a pull request, one for each step of the [build plan](docs/build-plan.md). GitHub runs both checks above on it, and Ishaan merges it by hand. The working rules are in [CLAUDE.md](CLAUDE.md).

## Licenses

No license has been chosen for this code yet. Strae's own repo says all rights reserved, so nobody else has permission to reuse it until that changes. The repo being public lets people read the code, not reuse it.

- **Remotion** is free for a company of up to three people, freelancers included. [Check its license](https://www.remotion.dev/docs/license) before a fourth joins.
- **Pixabay** footage and music follow [its terms](https://pixabay.com/service/terms/). Each short's records keep the author, link and license of every clip.
- **TikTok Sans**, the typeface, is under the SIL Open Font License 1.1, in `assets/fonts/tiktok-sans-license.txt`.
- **The city list** is made from [GeoNames](https://www.geonames.org/) data under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). It was changed: small places and suburbs of big cities are left out, and each city has a radius worked out from its population.
- **The sample places** come from Overture Maps places data, from Meta, under the [CDLA Permissive 2.0 license](https://cdla.dev/permissive-2-0/).
