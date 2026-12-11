<p align="center">
  <a href="https://gh-wrap.vercel.app">
    <img src="public/og.jpg" alt="gh-wrapped: your year on GitHub, as a story you can share" width="100%" />
  </a>
</p>

<p align="center">
  <a href="https://gh-wrap.vercel.app"><strong>gh-wrap.vercel.app</strong></a>
</p>

<p align="center">
  <a href="https://github.com/atarico/gh-wrapped/stargazers"><img src="https://img.shields.io/github/stars/atarico/gh-wrapped?style=flat&color=238636&labelColor=0d1117" alt="GitHub stars" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-238636?style=flat&labelColor=0d1117" alt="MIT license" /></a>
  <img src="https://img.shields.io/badge/languages-en%20%C2%B7%20es%20%C2%B7%20pt%20%C2%B7%20zh%20%C2%B7%20ja-238636?style=flat&labelColor=0d1117" alt="Five languages" />
</p>

# gh-wrapped

Your year on GitHub, told one screen at a time. Sign in, get a story that plays on its own, and share a single slide as an image or the whole story as a video.

It reads public activity only and asks GitHub for no permissions.

## Features

- **A story that plays itself.** Seven seconds per slide. Press and hold to pause, tap the edges or use the arrow keys to move, Space to pause or resume.
- **Slide image.** Any slide leaves as a 1080 x 1920 PNG, drawn by the same painter as the screen.
- **Whole-story video.** One vertical MP4, encoded in your browser. Nothing is uploaded.
- **Share menu.** One button for this slide or the whole story, with Instagram, LinkedIn, X and copy link. On a phone the files go through the native share sheet.
- **Five languages.** English, Spanish, Portuguese, Simplified Chinese and Japanese.
- **A mascot that reacts.** A little pixel contribution square that reacts to your numbers. You can hide it.

## What is in a story

| Slide | What it shows |
| --- | --- |
| First commit | The day, the local time and the message that opened your year |
| Year map | Every day you contributed, with your biggest day |
| Longest streak | The longest run of days in a row, with its dates |
| Loudest month | Your busiest month against a normal one |
| Coding clock | The hour you commit most, in your own time zone |
| Top languages | Languages weighted by your commits, not by repository size |
| Top repos | Where your commits went |
| Beyond commits | Issues, pull requests and reviews |
| Organizations | Who you built with |
| Open source | The best-known project that merged your code |
| Stars | Stars your repositories gained this year |
| Achievements | Your GitHub badges |
| Archetype | One of six developer types, picked from your own numbers |

Slides that have nothing to say are skipped, so a story has up to 14 screens. A closing thank-you screen follows them, with a star button and links to the author on GitHub and LinkedIn. It is only on screen and never in the exported image or video.

## How it works

```
sign in with GitHub ──▶ read the year with your token ──▶ compute the story ──▶ save it ──▶ gh-wrap.vercel.app/you
```

1. **Sign in.** A GitHub OAuth app with no scopes. The token can read public data and nothing else.
2. **Read.** Around a hundred GraphQL requests for an active account, against your own rate limit, so the site has no shared ceiling.
3. **Compute.** `buildWrapped` turns the raw activity into one JSON document. No model, no guessing: every number on screen is counted.
4. **Save.** The document is stored in Postgres. The token is dropped as soon as the story is saved and is never written anywhere.
5. **Show.** Anyone with the link sees the story at `/<login>`. Viewing never touches GitHub.
6. **Share.** Every story has its own link preview image, drawn on request from the saved story with `satori` and `resvg`.
7. **Video.** The same painter draws every frame, WebCodecs encodes them and [Mediabunny](https://mediabunny.dev) packs the file. The encoder only loads when you ask for a video.

### Design choices

- **One layout, one painter.** A slide is data. `layoutSlide` turns it into drawing operations in a 1080 x 1920 space, and the same `paintOps` draws the live screen, the exported image and every frame of the video. What you share is what you saw.
- **Local time, recovered.** GitHub's API returns commit dates in UTC. The author's offset only survives in the raw patch, so the reader samples about 40 patches across the year and applies the nearest offset to each commit.
- **Private work as counts only.** If your profile shows private contributions, they are included in totals, streaks and the year map as anonymous daily counts. Nothing else about private work is read.
- **Copy as functions.** Each language is a dictionary of functions, so every language owns its plurals and word order. Chinese and Japanese wrap on word boundaries with `Intl.Segmenter`.

## Project layout

```
api/            HTTP endpoints: sign-in, callback, story, link preview
server/         cookies, OAuth exchange, story storage
scripts/        fetch.ts, the same generator as a command
src/wrapped/    reading GitHub and computing the story
src/story/      slides, per-language copy, formatting
src/render/     layout, painting, theme
src/mascot/     the pixel mascot
src/share/      image and video export
src/sound/      soundtrack player
src/ui/         React screens
```

## Run it locally

Requires Node 24.

```bash
git clone https://github.com/atarico/gh-wrapped.git
cd gh-wrapped
npm install
npm run dev
```

Open `http://localhost:5225/?u=atarico` to see the story that ships with the repository.

### Generate your own without signing in

With the [GitHub CLI](https://cli.github.com) signed in, or a `GITHUB_TOKEN` in your environment:

```bash
npm run fetch -- your-login 2026
```

This writes `public/data/your-login.json`. Open `http://localhost:5225/?u=your-login`.

## Deploy

1. Import the repository into [Vercel](https://vercel.com).
2. In Vercel Storage, create a Neon Postgres database and connect it to the project. It provides `DATABASE_URL`. Then create the table:

   ```sql
   create table stories (
     login text not null,
     year integer not null,
     data jsonb not null,
     created_at timestamptz not null default now(),
     updated_at timestamptz not null default now(),
     primary key (login, year)
   );
   ```

3. Create a [GitHub OAuth App](https://github.com/settings/applications/new) with no scopes and the callback `https://your-domain/api/auth/callback`.
4. Add `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` to the project environment, and redeploy.

For local sign-in, copy `.env.example` to `.env.local`, fill it in, and run `vercel dev`.

## Languages

The browser language picks one, and `?lang=es` overrides it. To add a language, copy `src/story/copy/en.ts`, translate it, and register it in `src/story/locale.ts` and `src/story/copy/index.ts`. Corrections from native speakers are very welcome.

## Privacy

- Public data only. The OAuth app requests no scopes.
- You can only generate your own story. The login comes from GitHub, not from a form.
- The access token lives in an `HttpOnly` cookie for at most ten minutes and is cleared when the story is saved.
- What is stored: the computed story, keyed by login and year.

## Credits

- Music: three tracks by [HoliznaCC0](https://freemusicarchive.org/music/holiznacc0/), released into the public domain under [CC0](https://creativecommons.org/publicdomain/zero/1.0/): Wave Maker, City In The Rearview and Bubbles. The files in `public/audio` are trimmed and lowered in volume.
- Fonts: [Mona Sans](https://github.com/github/mona-sans), [Hubot Sans](https://github.com/github/hubot-sans) and [Monaspace](https://github.com/githubnext/monaspace) by GitHub, under the [SIL Open Font License 1.1](https://openfontlicense.org).
- Video: [Mediabunny](https://github.com/Vanilagy/mediabunny), under the [MPL-2.0](https://www.mozilla.org/MPL/2.0/).
- Inspired by [git2026](https://github.com/camilocbarrera/git2026).

## Support

If gh-wrapped made you smile, [leave us a star](https://github.com/atarico/gh-wrapped). It helps other people find it.

## License

[MIT](LICENSE). The original code this project grew from is MIT too, so its copyright notice stays in the license.

Not affiliated with GitHub. GitHub is a trademark of GitHub, Inc.
