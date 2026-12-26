# Kidsify

Music for whatever a child is doing right now. Pick a picture (sleep, brush teeth, eat, tidy up, party, car, birthday, …),
and the right children's songs play from YouTube. German and English, more than 1,700 songs.

- **Everyday helpers:** a sleep timer that gets quieter and goes dark, a two-minute tooth-brushing guide, a tidy-up clock,
  freeze dance and "dance like a frog".
- **For small children:** big pictures instead of text, a child lock (hold two seconds to open), hearts for favourites.
- **For parents:** a separate area behind a small sum: age, languages, volume limit, songs to never play again.
- **Private:** no account, no analytics, no advertising of its own. Settings stay in the browser. YouTube is contacted only
  after a parent agrees, and always through its privacy-enhanced player.

## Run it

    npm install
    npm run dev          # http://localhost:3000

On Vercel no settings are needed: import the repository and deploy. The site address for canonical links and the sitemap is
filled in automatically; elsewhere set `NEXT_PUBLIC_SITE_URL`.

## Before you tell people about it

1. **Tag the site as child-directed** in Google Search Console
   ([how](https://support.google.com/policies/answer/9664901)). YouTube requires this from sites for children that embed its
   videos. The privacy-enhanced player does not replace it.
2. **Say who runs the site.** The Impressum and the privacy page read these environment variables (on Vercel: Settings,
   Environment Variables, then deploy again). Until the first three are set, both pages are marked as drafts.

   | Variable | Example |
   |---|---|
   | `LEGAL_NAME` | `Erika Mustermann` |
   | `LEGAL_ADDRESS` | `Musterstraße 1, 12345 Musterstadt` |
   | `LEGAL_EMAIL` | `hallo@example.com` |
   | `LEGAL_PHONE` | optional |
   | `LEGAL_REPRESENTED_BY`, `LEGAL_REGISTER`, `LEGAL_VAT_ID` | companies only |

3. **Decide on the name.** A children's music app called Kidsify already exists, and Spotify has acted against similar names.
   The name is one line in `src/lib/brand.ts`.

## Where things are

| What | Where |
|---|---|
| Product name | `src/lib/brand.ts` |
| German / English texts | `src/i18n/de.ts`, `src/i18n/en.ts` |
| Moments: picture, colour, helper, season | `src/lib/moments.ts` |
| How songs are picked | `src/lib/set-builder.ts` |
| Two-deck player, crossfade, recovery, queue | `src/lib/player-engine.ts` |
| Start screen / player / helpers | `src/components/home.tsx`, `player.tsx`, `stage.tsx` |
| Parents' area, gate, child lock | `src/components/parents.tsx`, `gate.tsx`, `lock.tsx` |
| The bear | `src/components/mascot.tsx` |
| Wallpaper colours | `src/lib/looks.ts` |
| Who runs the site (legal pages) | `src/lib/owner.ts` |
| Glass | `src/lib/glass/`, `src/components/glass/` |
| Song list you edit | `data/songs.tsv` |
| Generated library, don't edit | `src/data/songs.json` |

## Adding songs

Add a line to `data/songs.tsv` (tab separated), then run `npm run catalog`. It checks the list and writes the library.

| Column | Meaning |
|---|---|
| `lang` | `de` or `en` |
| `title`, `artist` | as shown on screen |
| `youtube` | video ID; several with commas, the next one is used when the first doesn't play |
| `moments` | keys from `src/lib/moments.ts`, with commas |
| `age` | from-to, for example `3-9` |
| `energy` | 1 (lullaby) to 10 (jumping) |
| `pop` | how well known, 0 to 100; better-known songs come up more often |
| `work` | same key for every version of a song, so that it isn't played twice in a row |
| `sec` | length in seconds, optional |

Use uploads from the artist, the label or an official children's channel, and look at the video first.

## YouTube's rules for the player

The video stays visible at 200×200 pixels or more, nothing covers it, and nothing plays in the background or without it.
Please keep it that way when you change the player; the tests check it.

## Glass

The glass is a port of [Backdrop](https://github.com/Kyant0/AndroidLiquidGlass), an Android library. Chromium browsers bend
the live page with an SVG displacement map. Safari and Firefox can't do that, so there WebGL draws the bent rim from the
wallpaper and the middle is a normal blur. Add `?glass` to the address to see that version in Chromium.

## Tests

`npm run build && npx next start -p 3210`, then `npm test` (needs Playwright). It drives the real pages with a simulated
YouTube player: every helper, crossfades, broken videos, network loss, iPhone mode, child lock, parents' area, screen sizes,
and that nothing contacts YouTube before a parent agrees. Name scenarios to run only those: `node tests/engine.mjs sleep`.

## Not checked yet

- Songs were matched by title and channel. Nobody has watched all 1,700 videos.
- YouTube's "made for kids" mark was not looked up for each video; that needs a YouTube API key.
- Safari, Firefox and real phones: tests ran in Chromium only.

## Licenses

Work by others is listed in `licenses/`.
