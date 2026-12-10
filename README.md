<p align="center">
  <a href="https://git2026.com">
    <img src="public/og.jpg" alt="git2026: your year on GitHub, as a story you can share" width="100%" />
  </a>
</p>

<p align="center">
  <a href="https://git2026.com"><strong>git2026.com</strong></a>
</p>

<p align="center">
  <a href="https://github.com/camilocbarrera/git2026/stargazers"><img src="https://img.shields.io/github/stars/camilocbarrera/git2026?style=flat&color=b5a6ff&labelColor=121212" alt="GitHub stars" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-b5a6ff?style=flat&labelColor=121212" alt="MIT license" /></a>
  <img src="https://img.shields.io/badge/languages-en%20%C2%B7%20es%20%C2%B7%20pt%20%C2%B7%20zh%20%C2%B7%20ja-b5a6ff?style=flat&labelColor=121212" alt="Five languages" />
</p>

# git2026

Your year on GitHub, told one screen at a time. Sign in, get a story, share any slide as an image or the whole story as a video.

It reads public activity only and asks GitHub for no permissions.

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

Slides that have nothing to say are skipped, so a story has up to 14 screens.

## How it works

```
sign in with GitHub ──▶ read the year with your token ──▶ compute the story ──▶ save it ──▶ git2026.com/?u=you
```

1. **Sign in.** A GitHub OAuth app with no scopes. The token can read public data and nothing else.
2. **Read.** Around a hundred GraphQL requests for an active account, against your own rate limit, so the site has no shared ceiling.
3. **Compute.** `buildWrapped` turns the raw activity into one JSON document. No model, no guessing: every number on screen is counted.
4. **Save.** The document is stored in Postgres. The token is dropped as soon as the story is saved and is never written anywhere.
5. **Show.** Anyone with the link sees the story at `git2026.com/<login>`. Viewing never touches GitHub.
6. **Share.** Every story has its own link preview image, drawn on request from the saved story with `satori` and `resvg`.
7. **Video.** The whole story can leave as one vertical MP4, with the visit's music where the browser can encode AAC audio. It is made in the browser: the same painter draws every frame, WebCodecs encodes them and [Mediabunny](https://mediabunny.dev) packs the file. Nothing is uploaded, and the encoder only loads when you ask for a video.

### Design choices

- **One layout, one painter.** A slide is data. `layoutSlide` turns it into drawing operations in a 1080 × 1920 space, and the same `paintOps` draws the live screen, the exported image and every frame of the video. What you share is what you saw.
- **A shader for the backdrop.** The ring bands are one custom WGSL component on top of [`shaders`](https://shaders.com), running on WebGPU, with a 2D canvas fallback where WebGPU is missing.
- **Local time, recovered.** GitHub's API returns commit dates in UTC. The author's offset only survives in the raw patch, so the reader samples about 40 patches across the year and applies the nearest offset to each commit.
- **Private work as counts only.** If your profile shows private contributions, they are included in totals, streaks and the year map as anonymous daily counts. Nothing else about private work is read.
- **Copy as functions.** Each language is a dictionary of functions, so every language owns its plurals and word order. Chinese and Japanese wrap on word boundaries with `Intl.Segmenter`.

## Project layout

```
api/            HTTP endpoints: sign-in, callback, story, stars, link preview
server/         cookies, OAuth exchange, story storage
scripts/        fetch.ts, the same generator as a command
src/wrapped/    reading GitHub and computing the story
src/story/      slides, per-language copy, formatting
src/render/     layout, painting, visuals, theme
src/scene/      the WGSL backdrop
src/share/      image and video export
src/sound/      soundtrack player
src/ui/         React screens
```

## Run it locally

Requires Node 24.

```bash
git clone https://github.com/camilocbarrera/git2026.git
cd git2026
npm install
npm run dev
```

Open `http://localhost:5225/?u=camilocbarrera` to see the story that ships with the repository.

### Generate your own without signing in

With the [GitHub CLI](https://cli.github.com) signed in, or a `GITHUB_TOKEN` in your environment:

```bash
npm run fetch -- your-login 2026
```

This writes `public/data/your-login.json`. Open `http://localhost:5225/?u=your-login`.

### Run the full sign-in flow

1. Create a [GitHub OAuth app](https://github.com/settings/applications/new) with the callback `https://your-domain/api/auth/callback`.
2. Create a Postgres database and one table:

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

3. Copy `.env.example` to `.env.local` and fill in the three values.
4. Deploy to Vercel, or run `vercel dev`.

## Languages

English, Spanish, Portuguese, Simplified Chinese and Japanese. The browser language picks one, and `?lang=es` overrides it.

To add a language, copy `src/story/copy/en.ts`, translate it, and register it in `src/story/locale.ts` and `src/story/copy/index.ts`. Corrections from native speakers are very welcome, especially for Chinese and Japanese.

## Privacy

- Public data only. The OAuth app requests no scopes.
- You can only generate your own story. The login comes from GitHub, not from a form.
- The access token lives in an `HttpOnly` cookie for at most ten minutes and is cleared when the story is saved.
- What is stored: the computed story, keyed by login and year.

## Music

The story has an optional soundtrack, off by default. Each visit plays one of three tracks by [HoliznaCC0](https://freemusicarchive.org/music/holiznacc0/), released into the public domain under [CC0](https://creativecommons.org/publicdomain/zero/1.0/):

- Wave Maker
- City In The Rearview
- Bubbles

The files in `public/audio` are trimmed and lowered in volume. Add `?track=bubbles` to a link to pick one. The video uses the same track as the visit, even with the sound off.

## Clawd

Clawd, the crab from Claude, keeps you company in pixel art. While your story is being made, he works: he stretches and squashes with sparks over his head, and raises a checkered flag when it is ready. In the story he reacts to each slide with your own numbers: he dozes on a midnight first commit, sprints on a long streak, and celebrates the last slide. Between slides he walks, blinks, follows the pointer with his eyes and falls asleep if you leave. Tap him and he answers.

- It plays one act at a time from a script (`src/mascot/acts.ts`), so frames run only while he moves.
- In a shared image he signs the footer, between the link and your handle, in the pose of that slide. He shows only where the slide leaves room, and not at all when he is hidden.
- With reduced motion he stays still and only changes face.
- The button with his face in the top bar hides him, and the choice is remembered.

## Contributing

Issues and pull requests are welcome. Good first areas: translations, new slides, and making the story lighter to load.

If git2026 made you smile, [leave a star](https://github.com/camilocbarrera/git2026). It helps other people find it.

## License

[MIT](LICENSE)

The video export bundles [Mediabunny](https://github.com/Vanilagy/mediabunny), released under the [MPL-2.0](https://www.mozilla.org/MPL/2.0/).
