# Zen-type

Practice typing by retyping a good book. Zen-type is a calm typing trainer that runs in the browser: pick a classic novel or import your own EPUB, PDF, TXT or Markdown file, and type it chapter by chapter at your own pace.

No account, no install, no telemetry. Everything stays in your browser, and the app works offline once loaded. Try it at [zen-type.com](https://zen-type.com).

![Typing a chapter of Pride and Prejudice](screenshots/typing.png)

## Features

### Forgiving typing

One typo won't stop you. A skipped letter, an extra letter or a missed space counts as one mistake, and you keep typing. If you lose your place entirely, Zen-type finds you again a few words later, and the skipped part is never counted against you.

- Type what looks closest on your keyboard: `-` for —, `...` for …, `ae` for æ.
- Choose which accents you want to type: all of them, only those of your native language, or none.
- Press Backspace to fix a mistake, or let it go.

### Your books

Choose from the built-in classics or import your own book. Imported books are prepared right in your browser and stay on your device. Each chapter keeps its own progress, speed and accuracy.

![Library](screenshots/library.png)

![Book page with chapter list](screenshots/book.png)

### Statistics and practice

Every keystroke is measured, even when the stats are hidden. A calendar shows how much you typed each day. Charts show speed and accuracy over any date range. A keyboard map shows your slow and slippery keys, and the trickiest letter pairs come with a short drill built from sentences in your own book.

![Statistics](screenshots/stats.png)

Each session and each chapter has its own report.

![Session report](screenshots/session.png)

![Chapter statistics](screenshots/chapter-stats.png)

### Views and settings

Type in continuous, paged or fragment view, or read without typing. Change the font, text size, spacing and colors, with light, sepia, dark and custom color schemes. Pick an I-beam, block or underline cursor. Live speed and accuracy, a pace ghost, a metronome, key sounds and word praise are all off until you want them.

![Settings panel](screenshots/settings.png)

![Dark theme](screenshots/typing-dark.png)

### Your data

Progress, statistics and books live in IndexedDB in your browser. Export everything to one file and restore it on another device, or connect Google Drive: your browser syncs directly with Drive, and the server only keeps a session and an encrypted token. The interface is available in English, German, French, Spanish, Czech and Slovak.

## Development

Requires Node.js with built-in TypeScript support (Node runs the `.ts` scripts and tests directly) and npm.

```sh
npm ci
npm run dev
```

The dev server downloads the web fonts to `src/fonts/` first. Prebuilt books are served from `public/books/`.

| Task | Command |
| --- | --- |
| Test one file | `node --test src/<folder>/<name>.test.ts` |
| Type check | `npx tsc --noEmit` |
| Production build | `npm run build` |
| Engine benchmark | `npm run bench` |
| Golden corpus | `npm run golden` |

### Project layout

- `src/engine/`: typing engine, key map and a simulated typist for tests.
- `src/store/`: recorder, statistics, raw key log and IndexedDB storage.
- `src/book/`: book cleaner, lint, covers and book loading.
- `src/reader/`: input, rendering and layout, without a framework.
- `src/ui/`: Svelte app shell, router, typing screen and pages.
- `src/settings/`: typed settings registry, applied live as CSS variables.
- `src/locales/`: app translations (gettext `.po` catalogs, extracted by Wuchale).
- `presentation/`: landing page templates, styles and design rules.
- `python/`: offline book pipeline: cleaner, agent review and a review web app.
- `scripts/`: Node scripts for the corpus, benchmarks, browser checks and screenshots.
- `backend/`: small Flask service for Google Drive sign-in.

See [AGENTS.md](AGENTS.md) for code rules, [CLEANING.md](CLEANING.md) for the book pipeline and [INSTALL.md](INSTALL.md) for deployment.

### Screenshots

```sh
npm run screenshots
```

The script needs Chrome and a free port 5199. Its first run replays about three months of simulated typing through the engine, recorder and storage code in Node, then restores the result as a backup into a browser profile in `screenshots/.profile/`. This takes a few minutes. Later runs reuse the profile and only take the shots. `RESEED=1 npm run screenshots` starts again from an empty profile. Framed images go to `screenshots/`, plain ones to `screenshots/raw/`; neither is tracked.

## License

MIT, see [LICENSE](LICENSE). Third-party notices are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
