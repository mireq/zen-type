# Zen-type: free typing practice with books

**Improve your typing speed and accuracy by retyping books you love.**

Zen-type is a free typing trainer that runs in your browser. Pick a classic novel or import your own book, then type it chapter by chapter. It works offline, needs no account, and keeps your data on your device.

**[Start typing at zen-type.com](https://zen-type.com)**

![Zen-type typing practice: a chapter of Pride and Prejudice with typed text, a slip and live speed](https://raw.githubusercontent.com/wiki/mireq/zen-type/screenshots/typing.png)

## Why Zen-type?

- **Real books, not random words.** Practice typing with whole novels and enjoy the story while you train.
- **Forgiving by design.** A typo does not stop you. You keep typing, and Zen-type keeps up.
- **Your progress is saved.** Close the page and pick up where you left off.
- **Free and private.** No account and no tracking.
- **Works offline.** Once loaded, it runs on a train, a plane or in a cabin with no signal.

## Type the books you love

Choose from built-in classics such as *Pride and Prejudice*, *Alice's Adventures in Wonderland* or *The Call of the Wild*. You can also import your own EPUB, PDF, TXT or Markdown file. Your books stay in your browser.

![Zen-type library with classic books to practice typing](https://raw.githubusercontent.com/wiki/mireq/zen-type/screenshots/library.png)

Every chapter has its own progress, speed and accuracy. Start with any chapter and switch at any time.

![Book page with chapter progress, typing speed and accuracy](https://raw.githubusercontent.com/wiki/mireq/zen-type/screenshots/book.png)

## Mistakes are part of the practice

You can type without watching the cursor. A missing letter, an extra letter or a missed space counts as one mistake. If you lose your place, Zen-type finds you again a few words later.

- Type `-` for a long dash or `...` for an ellipsis. No need to hunt for special characters.
- Choose which accents you want to type.
- Fix a mistake with Backspace, or let it go.

## See your progress

Zen-type measures every keystroke, even when the stats are hidden. A calendar shows how much you typed each day. Charts show your typing speed in words per minute (WPM) and your accuracy over time.

![Typing statistics: activity calendar, WPM and accuracy chart, keyboard heat map](https://raw.githubusercontent.com/wiki/mireq/zen-type/screenshots/stats.png)

A keyboard map shows your slowest keys. The trickiest letter pairs come with a short drill made from sentences in your book. Each session ends with a short report.

![Session report with typing speed, accuracy and slips](https://raw.githubusercontent.com/wiki/mireq/zen-type/screenshots/session.png)
## Make it yours

Change the font, text size, spacing and colors. Pick a light, sepia or dark theme. Choose your cursor style. Live speed, a pace cursor, a metronome and key sounds are off until you want them.

![Settings panel with color schemes and typing options](https://raw.githubusercontent.com/wiki/mireq/zen-type/screenshots/settings.png)

![Typing practice in dark mode](https://raw.githubusercontent.com/wiki/mireq/zen-type/screenshots/typing-dark.png)
## Your data stays yours

Your books, progress and statistics live in your browser. Export everything to one file and restore it on another device. You can also sync with Google Drive. Your browser talks to Drive directly.

Zen-type is available in English, German, French, Spanish, Czech and Slovak.

## Frequently asked questions

**Is Zen-type free?**
Yes. It is free to use, and you need no account.

**Can I practice typing with my own books?**
Yes. Import an EPUB, PDF, TXT or Markdown file.

**Does it work without internet?**
Yes. Once the page has loaded, it works offline.

**How is typing speed calculated?**
Zen-type counts correctly typed characters per minute of active typing. Five characters make one word.

## More screenshots

| Home page | Welcome back |
| --- | --- |
| [![Zen-type home page: practice typing with books you love](https://raw.githubusercontent.com/wiki/mireq/zen-type/screenshots/landing.png)](https://raw.githubusercontent.com/wiki/mireq/zen-type/screenshots/landing.png) | [![Recently opened books with reading progress](https://raw.githubusercontent.com/wiki/mireq/zen-type/screenshots/home.png)](https://raw.githubusercontent.com/wiki/mireq/zen-type/screenshots/home.png) |
| **Chapter statistics** | **Statistics in dark mode** |
| [![Chapter statistics with typing sessions, WPM and accuracy](https://raw.githubusercontent.com/wiki/mireq/zen-type/screenshots/chapter-stats.png)](https://raw.githubusercontent.com/wiki/mireq/zen-type/screenshots/chapter-stats.png) | [![Typing statistics in dark mode](https://raw.githubusercontent.com/wiki/mireq/zen-type/screenshots/stats-dark.png)](https://raw.githubusercontent.com/wiki/mireq/zen-type/screenshots/stats-dark.png) |

## For developers

Zen-type is a browser app built with TypeScript and Svelte. You need Node.js and npm.

```sh
npm ci
npm run dev
```

- Test one file: `node --test src/<folder>/<name>.test.ts`
- Type check: `npx tsc --noEmit`
- Build: `npm run build`
- Screenshots: `npm run screenshots` (needs Chrome; images go to the wiki clone in `wiki/screenshots/`)

Code rules are in [AGENTS.md](AGENTS.md), the book pipeline in [CLEANING.md](CLEANING.md), and deployment in [INSTALL.md](INSTALL.md).

## License

MIT, see [LICENSE](LICENSE). Third-party notices are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
