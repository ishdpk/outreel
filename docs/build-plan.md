# Outreel: build plan

How the website in [prd.md](prd.md) gets built, in order. Terms were checked on December 29, 2026, so check them again before relying on them. Costs and margins are kept outside this repo, because it is public.

## Steps

Eleven steps, most of them one pull request each. Step 2 took four: the groundwork, food, the four styles, then entertainment. Step 3 takes two: the words, then the music. Work starts on a step only after Ishaan says go, and he merges every pull request by hand. Stock footage goes online first, then animation, then payments.

| Step | What it delivers | Done when | Needed from Ishaan |
| --- | --- | --- | --- |
| 1. Ground rules | The PRD and this plan, a short README update and a `CLAUDE.md` in the repo. GitHub runs the tests on every pull request | A pull request shows a green check | — |
| 2. Three purposes | Travel, food and entertainment in the builder, run from the terminal | Travel still finds and checks footage as before, and one real short of each purpose passes the final check | Claude, Pixabay and Gemini keys. Gemini's free plan is enough here |
| 3. Our look | Words where no app covers them, then a new music list. Three picks became the top 3 style in step 2 | A short of each style looks right in TikTok and Instagram drafts on a phone, and its music isn't in Content ID | 8 or more tracks without Content ID, and a private YouTube upload to test them |
| 4. Worker and database | Tables, queue, storage, and a worker that runs the builder | A row added by hand becomes a stored video, and a worker stopped halfway carries on | A Supabase project |
| 5. Site | Sign-in, form, progress, My shorts, download with credits | A new account makes a stock short of each purpose without the terminal | — |
| 6. Online for invited people | Site and worker on Railway, limits, error alerts | Five invited people each make a short | Final name, domain, Railway account, five testers |
| 7. Animation player | The moves, one test drawing, preview and approve | The test drawing moves smoothly and carries the label | — |
| 8. Drawings and facts | The research command and the first 30 drawings | Each drawing is approved, and every fact opens to a page that says it | Look at each drawing beside real photos |
| 9. Animated on the site | Three animated types, the picker and requests for drawings | One of each type, for each purpose, passes its final check | — |
| 10. Stripe | Checkout, portal, allowance and access | In Stripe's test mode, paying, renewing, failing, cancelling and refunding all leave the right access | Stripe account, price |
| 11. Launch | Terms, privacy page, refund rule, account deletion, live payments | A real card pays, makes a short and gets refunded | Written answer from Pixabay |

### Two points to stop and look

- **After step 2, before any website work.** Run 10 topics for each purpose. Go on if at least 6 of 10 become a video you would post. If food or entertainment falls short, add a second footage source or lead with animation for that purpose.
- **After step 6, before animation.** Ask the five testers whether they would pay, and for what. If they want stock footage only, move Stripe ahead of animation.

The 6 of 10 mark is a judgment, not a measured target.

## What the existing builder can and can't do

The C2 pipeline is a sound base: six stages, resumable, with a spending cap and a final check. On Node 24 its type check passes and 172 of its 173 tests pass. The other one is skipped because it needs Remotion's browser. No real short was made for this plan, because that needs the API keys.

It can't be pointed at food or entertainment by changing the prompt alone. These parts need work:

| Part | Today | Change |
| --- | --- | --- |
| `prompts/script.ts` | Writes “silent travel videos” for travelers | Each purpose brings its own audience, tone and examples |
| `lib/clip-list.ts` | Drops a topic unless 3 clips name the city and fit the topic | Food and entertainment have no city, so 3 clips that fit the subject are enough |
| `stages/footage-check.ts` | Rejects a clip that couldn't be the city | Asks about the city for travel only, and about the dish or activity instead. For entertainment, also rejects a film, TV show or game that can be recognized on a screen |
| `lib/places.ts` | Stops if the city has no saved places | Needed for travel only. Food and entertainment name no venue |
| `stages/final-check.ts` | Checks place names and the city label | Keeps every check. Without a city, those two make sure that no place is named and no city is shown |
| `lib/used-clips.ts` | One list for everyone, by city, for 30 days | By purpose when there is no city. In step 4, one list for each customer, or popular topics run out of footage |
| `template/` | Words placed for Strae's app. The “stræ” end card is gone since step 2, so a single shot now lasts 8 seconds | Words stay clear of the TikTok, Reels and Shorts buttons and captions. Done in step 3, as below |
| `run.ts` | Reads typed commands, one short at a time | Checks a request object in `newRequest`, so the website can use the same rules |
| `lib/gemini.ts` | Free plan, calls counted in a file | Free plan while building, and the paid one with `GEMINI_PLAN=paid` before outside customers use the site in step 6. In step 4, calls counted in the database |
| `music.json` | All 13 tracks were marked as registered with Content ID | Replaced in step 3. A registered track, or one that hasn't passed a private YouTube upload, is refused, because customers will post these videos |

How the words should sound is in [writing-style.md](writing-style.md). Each purpose becomes one settings file in `shorts/purposes/`, holding its prompt text, moods, banned words and check questions. The stages stay shared. Travel finds and checks footage exactly as before. Its words and its ending changed on December 30, 2026, because Ishaan asked for a more human voice and no end card. On December 31, 2026 he brought over two changes from Strae: plainer words, and small logos in the background no longer reject a clip.

### Where words can go

One area works in all three apps, so customers get one file and post it where they like. The numbers are pixels to keep free on a 1080 × 1920 video, checked on December 31, 2026. The apps publish them for ads only, and a normal post looks much the same, so a look at a draft on a phone still decides.

| App | Top | Bottom | Left | Right |
| --- | --- | --- | --- | --- |
| [TikTok](https://adkit.so/tools/safe-zones/tiktok) | 240 | 660 | 120 | 120, and 300 from row 840 down |
| [Instagram Reels](https://www.socialync.io/tools/safe-zones/instagram-reels) | 269 | 672 | 65 | 65 |
| [YouTube Shorts](https://www.socialync.io/tools/safe-zones/youtube-shorts) | 288 | 672 | 48 | 192 |
| **Ours** | **330** | **672** | **120** | **192, and 300 from row 840 down** |

A longer caption takes more room in TikTok, so a very long one may still reach the lowest words.

## How it fits together

Making a short is too slow and heavy for a normal web request, so the site only adds a job and a separate worker makes the video.

```mermaid
flowchart TD
  browser["Customer's browser<br/>Form, progress, video"] --> site["Site: Next.js on Railway<br/>Checks sign-in and allowance"]
  site <--> stripe["Stripe<br/>Takes the payment"]
  site <-->|adds a job, reads its progress| db["Supabase<br/>Accounts, job queue, finished videos"]
  db <-->|takes a job, saves the video| worker["Worker on Railway<br/>The existing builder"]
  art["Drawing library<br/>Animated shorts only"] --> worker
  worker <--> ai["Claude, Pixabay, Gemini"]
```

- **Code:** the builder stays where it is in `shorts/`. The site goes in `web/` and the worker in `worker/`, in the same repo.
- **Queue:** a table in Postgres. It needs no extra service at this size.
- **Tables:** `profiles`, `shorts`, `jobs`, `credit_entries`, `subscriptions`, `stripe_events`, `used_clips` and `api_calls`. Each customer can read only their own rows.
- **Limits:** one short running and three waiting for each customer, a spending cap per short, and a daily cap for the whole site that pauses new jobs.
- **Why these tools:** the Strae setup already uses Supabase, and Railway runs both the site and a long-running worker, so there are two hosts to look after instead of three.

## Animated shorts

The Strae animation plan carries over almost whole: a subject is drawn once as a file of shapes, our code moves the parts, and every later short reuses the drawing. The difference is who starts a short. In Strae it is you at your Mac, and here it is a customer who can't wait for a drawing.

That is why the plan starts with a library. Food and entertainment suit it better than travel does, because one drawing of a ramen bowl or a concert stage works for any city, while a landmark works for one.

| Purpose | First 10 drawings | One subject | A few | Four ways |
| --- | --- | --- | --- | --- |
| Travel | Famous landmarks in the launch cities | One landmark | Three landmarks | A city through nature, food, culture and night |
| Food | Popular dishes and drinks | One dish and how it came about | Three dishes to try | Four dishes, each landing on the beat |
| Entertainment | Scenes such as a stage, a cinema and an arcade | One kind of night out | Three things to do | One evening in four scenes |

**Kept from Strae's plan:** the ten moves, cuts on the beat, two sources for each fact, the approval of each drawing by a person, and the “Made with AI” label.

**Changed:** the drawings live in private storage instead of a folder on your Mac, the facts are researched when a drawing is added and not when a customer orders, and people can request a drawing that's missing. The requests show what to draw next.

Drawing on demand can come later as a paid extra. It would need an automatic check of the drawing and a clear warning that nobody has compared it with the real thing.

## Payments with Stripe

People pay a monthly subscription for access, with a set number of shorts included. A flat “unlimited” plan is risky here, because every short costs real money to make.

- **Plan:** one plan at launch, $10 a month for 50 shorts. New accounts get 2 free shorts with a watermark, once their email is confirmed.
- **Paying:** Stripe's own checkout page takes the card. Stripe's customer portal handles cancelling, card changes and receipts, so we build neither.
- **Access:** the site reads access from our database, and only Stripe's signed messages change it. Returning from the checkout page never grants access by itself.
- **Tax:** use Stripe Managed Payments if the account is accepted. For an extra 3.5% it works out, collects and files sales tax and VAT. Stripe reviews each business first.

| When Stripe says | The site does |
| --- | --- |
| `invoice.paid`, and the subscription is active | Gives access and adds 50 shorts for the period |
| `customer.subscription.updated` | Saves the new state. A failed payment shows a “fix your card” notice |
| `customer.subscription.deleted` | Ends access. Finished videos can still be downloaded for 30 days |
| `charge.refunded` or `charge.dispute.created` | Stops new shorts and tells you |

**Counting shorts.** Pressing Create sets one aside. It is used up when the video passes the final check, and given back if the short fails or is dropped. Every change is its own row in `credit_entries`, so a balance can always be explained.

**Repeated messages.** Stripe can send the same message twice or out of order. Each message's ID is saved and handled once, and the current state is fetched from Stripe before anything changes.

## Risks to settle early

Footage is the biggest one. Everything stock depends on Pixabay having enough good clips and allowing this use.

| Risk | What we know | What to do |
| --- | --- | --- |
| Pixabay objects to a paid service | Commercial use of edited clips is allowed. Its [API rules](https://pixabay.com/api/docs/) ban “systematic mass downloads”, and its [terms](https://pixabay.com/en/service/terms/) ban building a similar or competing service | Ask in writing during step 2. Keep footage code behind one interface, as it is now |
| Too few usable clips | The check rejects prominent logos, clear faces and children, which are common in food and event footage | Measure after step 2. [Coverr](https://coverr.co/blog/free-stock-video-api-2026) is a possible second source: it says its clips are cleared for commercial use, and higher limits cost $24 a month |
| Small logos in stock clips | Pixabay's terms limit commercial use of content that shows trademarks, logos or brands, with no exception for small ones. Customers will use these videos commercially | Decide before outside customers use the site: accept it, ask Pixabay, or go back to rejecting every logo |
| Music claims | Step 3 replaced the registered tracks and tests new ones on YouTube. YouTube's check isn't final, and Instagram and TikTok have their own | Take a track off the list when it is claimed, and offer a download without music in step 5 |
| Gemini's free plan | [Google's terms](https://ai.google.dev/terms?hl=ru) require the paid plan for users in Europe and the UK, and users must be 18 or older | Paid plan from step 6, before outside customers, and an 18+ box at sign-up |
| Rights to the code | It is copied from Strae, whose README reserves all rights | Ishaan says Ishar and Alex agree. Keep their yes in writing |
| Customers type something harmful or try to steer the AI | The topic goes into Claude's prompt | Short length limit, a check before the job starts, and the typed text treated as information only |
| Slow at busy times | One worker makes one short at a time | Show the place in the queue. Add workers once calls are counted in the database |

## Sources

- **Code:** this repo, copied from Strae at commit `afa45ff`
- **Strae plans:** [C2 shorts builder](https://claude.ai/artifact/PVboJhXBfiPUuqVV5CrErr), [Animated shorts](https://claude.ai/artifact/K8i588sCQt1yqJZGa4dHTx) and [architecture map](https://claude.ai/artifact/383LL8ZRVex5H6Pwyu4Eb3)
- **Stripe:** [subscription messages](https://docs.stripe.com/billing/subscriptions/webhooks), [Managed Payments pricing](https://support.stripe.com/questions/managed-payments-pricing) and [who can use it](https://docs.stripe.com/payments/managed-payments/eligibility)
- **Rules:** [Pixabay API](https://pixabay.com/api/docs/), [Pixabay terms](https://pixabay.com/en/service/terms/), [Pixabay license summary](https://pixabay.com/service/license-summary/), [Gemini API terms](https://ai.google.dev/terms?hl=ru) and [Remotion license questions](https://www.remotion.dev/docs/license/faq)
