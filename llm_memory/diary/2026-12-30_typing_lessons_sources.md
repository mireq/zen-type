# Typing lesson sources (U20.1)

Research only, no code. Candidates for touch-typing lessons with a reuse-friendly license.

## Public domain scans on archive.org (US: published 1930 or earlier)
- `rationaltypewrit0000rupe` — Rational Typewriting, revised edition, SoRelle and Cutler, 1917. Classic graded drill course. SoRelle died 1937, so also public domain in the EU.
- `RationalTypewriting-RevisedEdition` — same book, 1916 scan.
- `TheVanSantSystemOfTouchTypewriting-ForSmithPremier` — Van Sant, 1902. Early touch method.
- `20thcenturytouch0000iegr` — 20th Century Touch Typewriting, Grisso, 1920.
- `scientificcourse00depe` / `_0` — A Scientific Course in Typewriting, Depew, 1922/1923.
- `cihm_991434` — A Model Course in Touch Typewriting, supplement, George M. James, 1917.
- `newpracticaltype00unse` — New Practical Typewriting, 1923, author unknown.
- `howtobecomeexpe00barngoog` — How to Become Expert in Typewriting, Barnes, 1890.
- `practicaltypewri00torr` — Practical Typewriting, Bates Torrey, 1894 (all-finger method).
- `mc-gurrins-method-of-typewriting` — McGurrin, 1893.
- `manualtypewrite00harr` — A Manual of the Type-Writer, Harrison; Smithsonian marks it public domain.
- HathiTrust 100947045 — Junior Typewriting Studies, Harned, full view.

## Not usable under the U20.1 license list
- GNU Typist lessons: GPL v3. KTouch courses: GPL 2. Klavaro: GPL v3. keybr: AGPL v3.
- Modern typing sites (typing.com, how-to-type.com, agilefingers): no open license found.

## Warnings
- EU term is author's life plus 70 years. Check author death years before use; only SoRelle confirmed.
- All candidates are English, 1890s to 1920s. Typewriter-era keyboards: no modern symbols, some old layouts, sometimes `l` for 1.
- OCR quality of scans unchecked; drill lines may need manual cleanup.
- No German, French, Spanish, Czech, Slovak or Polish candidates found.
- Drill lines like "asdf jkl;" are likely not copyrightable. Generated drills from the U20.2 finger map need no license at all.

## GPL sources checked (decision: GPL allowed as separate data files)
Clones in `~/temp/-home-mirec-Documents-Praca-python-marathype-web/typing_lessons/` (KTouch master, GNU Typist master). Stats script: `scripts/ktouch_stats.py`.

### KTouch `data/courses/*.xml` (47 courses)
- Repo license GPL-2.0-or-later (`LICENSES/`). Only `nl2.xml` states GPL in the file; others carry author credits only.
- Courses built from other sources, need checks before use: `de2`/`ch2` (Tipptrainer, states GPL2), `it` (Appunti di informatica libera), `lt.std` (KP Typing Tutor, no license), `pl` (TTCoach, no license), `us.dvorak2` (Dan Wood ABCD, no license), `fr.bepo` (bepo.fr wiki), `in.mal_enhanced1` (Malayalam Wikipedia, CC BY-SA). `us.colemak` says public domain.
- `de2` has long encyclopedic prose (Linux, Stallman, GPL); likely copied text, source not stated.
- Quality: most courses are Perl-generated. Random dictionary words, rare words, names.
  - `us`, `gb`: one letter pair per lesson, 15 lessons. `gb` words are cut off ("terminat", "trafficke").
  - `de1`: 50 lessons, home row drills then frequent German words. Best hand-made German course.
  - `fr`: 28 lessons, word variety 0.23, endless repeated names.
  - `es1`: generated, rare words.
  - `cz`, `sk`: same generator, 40 lessons. `sk` has Slovak letters but final lessons are mixed Czech-Slovak pseudo-words ("neotypujem", "zahoukanost").
  - `pl`: from TTCoach, drill and symbol lessons fine, final lessons Markov gibberish ("Czegatorać", "Mowtowszyskaleadtp").

### GNU Typist `lessons/*.typ`
- Every file has a GPL v3-or-later header with copyright lines (Simon Baldwin 1998–2003, Felix Natter, Mihai Gătejescu and others).
- `kt*.typ` are 2024 conversions of KTouch courses; no new material.
- Native English series: Q quick QWERTY, R long QWERTY (speed and accuracy, typewriter-era sentences), T QWERTY touch typing, V yet another QWERTY, U review, M drills, S speed drills, N keypad, D Dvorak, C Colemak, P programmer symbols. Real sentences, graded by new keys, short explanations. Best quality found.
- `cs.typ`: Czech, series R by Richard Susta, exported from his program Psací stroj; also mixes English lines.
- `esp.typ`: Spanish QWERTY, 20 drill blocks.
- No German, French, Slovak or Polish native series.

## Own lessons, first block (English)
Decision (user): write own lessons instead of reusing KTouch or GNU Typist. Style like TypingClub: patterns for a few keys, short texts, repeat until the keyboard is covered. Common patterns without accents serve every language; texts are written per language, not translated. Factual texts must be checked against internet sources.
- Storage: `public/lessons/common/*.txt` (patterns in US QWERTY positions), `public/lessons/<lang>/*.txt` (texts), `public/lessons/<lang>/index.json` (order, title, new keys, star WPM, max error rate). One exercise per line.
- Checker: `python/lessons.py`, test `python/lessons_test.py` (4 pass); rewritten from TypeScript at user request. Reads the DESKTOP table of `src/ui/keyboard.ts` by regex. Maps keys by position through `src/ui/keyboard.ts` tables; bottom row aligns from the right for the ISO key. Common lesson keys must type a plain letter in every layout.
- Block 1: f j space, d k, s l, a (common); home row words and phrases (en). `./venv/bin/python python/lessons.py` reports ok. Decision (user): one file per lesson.
- Waiting for user review before the next block and other languages.
- Simplified (user): each lesson lists its new chars in `chars`, uppercase as its own chars; no layout table parsing, no Shift logic. Common lessons may use only letters on the same key in QWERTY, QWERTZ and AZERTY (`COMMON_CHARS`: no a, q, w, z, y, m), so `04-a.txt` moved to `en/`. 3 tests pass, checker ok.
- Added `common/07-g-h.txt` (G and H patterns, index fingers reach inward). Checker ok.
- Added `en/08-g-h-words.txt` and `en/09-g-h-phrases.txt`; no factual content. Checker ok. Waiting for user review.
- Added E and I round: `common/10-e-i.txt`, `en/11-e-i-words.txt`, `en/12-e-i-phrases.txt`. Checker ok.
- Added R and U round: `common/13-r-u.txt`, `en/14-r-u-words.txt`, `en/15-r-u-phrases.txt`. Checker ok.
- Added rounds T/O, N/C, P/V, B/X (common patterns) and W/Y, M/Q/Z (en only), lessons 16-33. All 26 letters taught. Checker ok. Next block (capitals, punctuation, digits) needs decisions.
- Decision (user): no shared `common/` folder; each language has its own pattern files. Moved patterns to `en/`, removed `COMMON_CHARS` rule and its test (2 tests pass).
- Decisions (user): order capitals, `. ,`, `' ; : ? !`, digits. German gets its own lessons. Limits rise after uppercase. Factual texts start now.
- Capitals block, lessons 34-37: left Shift with right-hand capitals, right Shift with left-hand capitals (old limits), capital words and facts (stars 15/22/30, max 5%). Checker ok.
- Facts in `en/37-capital-facts.txt` checked by web search: Everest highest above sea level (NOAA, Guinness), Pacific largest and holds deepest point (Mariana Trench), Jupiter largest, Venus retrograde spin and day longer than year (243 days), octopus three hearts (Live Science), Marie Curie Nobel in physics 1903 and chemistry 1911 (nobelprize.org), about 60% of Amazon in Brazil (WWF, TNC), sunlight about 8 min 20 s (Smithsonian, NASA Goddard), Antarctica coldest (Australian Antarctic Division, AMNH), honey bee colony one queen.
- Review block, lessons 38-42: earlier phrase lessons joined (copies of 06/09/12, 15/18, 21/24, 27/30/33, 37), stars 20/28/36, max 4%. Checker ok.
- Period and comma, lessons 43-45 (pattern 12/18/24 max 6%, texts 15/22/30 max 5%). Facts checked: rocky and giant planets, Curie born in Warsaw and worked in Paris (nobelprize.org, NPS), Amazon into Atlantic, Everest on Nepal-China border, octopus blue blood (Live Science). Checker ok.
- Punctuation block, lessons 46-50: ; :, apostrophe, ? !, mixed sentences, question-and-answer facts (reuse facts verified for 37 and 45, no new facts). Checker ok.
- Digits block, lessons 51-55: index 4 5 6 7, middle and ring 3 8 2 9, pinky 1 0 (patterns 10/15/20 max 6%), number sentences and number facts (15/22/30 max 5%). Facts reuse earlier searches: Everest 8,848.86 m, Challenger Deep 10,911-10,924 m, Venus day 243 days, Jupiter under 10 h, Curie 1867 Warsaw, Nobel 1903 and 1911, professor 1906, Amazon 58-60% Brazil, Sun 150 million km, 8 min 20 s, Vostok -89.2 C on 21 July 1983. Checker ok.
- Decision (user): British spelling unless untaught chars force another word. Fixed mom to mum (33, 41), practice to practise (49), meters and kilometers to metres and kilometres (55).
- Mastery block, lessons 56-59: new mixed sentences, short story, facts paragraph (facts from earlier searches; 1903 prize shared), numbers and punctuation. Stars 25/35/45, max 3%. Removed double quotes (not taught). Checker ok.
- Replaced repeated facts (user): 45, 50, 55 now hold new facts; 58 became a short article (decision: last block uses short articles like TypingClub). Each fact appears once outside review lessons; topics heart, Sahara and Canberra appear twice with different facts.
- New facts checked by web search: penguins Southern Hemisphere, Galapagos penguin north of Equator (PBS, WWF); bats only mammals with true flight; Sahara largest hot desert, 9.1-9.2 million km2 (Guinness, Live Science); Mandarin most native speakers (Ethnologue); koalas eucalyptus (San Diego Zoo); heart four chambers (NIH SEER), about 100,000 beats a day; lightning about five times hotter than Sun surface (AIP, weather.gov); skin largest organ; giraffe tallest land animal (Guinness); mercury only liquid metal (Wikipedia, USGS); Mona Lisa by Leonardo, Romeo and Juliet by Shakespeare; Canberra capital, site chosen 1908; Indian Ocean between Africa and Australia (Britannica); 206 adult bones, about 270 at birth; light 299,792,458 m/s (NIST, BIPM); Eiffel Tower 1889, Titanic April 1912, Berlin Wall 9 November 1989, Apollo 11 20 July 1969; Gutenberg 1440s, Mainz 1450, Bible 1452-1455 about 180 copies, 270+ cities by 1500, earlier movable type in China (Bi Sheng 1040) and Korea (metal, 1234).
- Dropped unverified: diamond hardness, water boiling point, leap year, football team size.
- Decision (user): at most 2 new symbols per block, then articles. Enter not taught as its own lesson; user considers it trained by line breaks (open: depends on U20.4 showing lines).
- Symbol blocks 60-65: `" -` with a dialogue story, `( )` with a tea how-to, `/ &` with a library notice (patterns 12/18/24 max 6%, texts 20/28/36 max 4%).
- Articles block 66-69 (30/40/50, max 2%): the Moon (384,400 km mean distance, same face, 27.3-day orbit, twelve walkers 1969-1972, lunar rover; NASA, NHM, RMG), bamboo (a grass, about 91 cm a day, about 30 m tall, about 99% of panda diet; San Diego Zoo, PMC), why practice matters (opinion), a walk by the sea (fiction). Checker ok.
- Not done: rare symbols `* @ # $ % + = _ [ ] { } \ | ~ ^ < >` and backtick.
- Rare symbols, lessons 70-89: pairs `* @`, `# $`, `% +`, `= _`, `[ ]`, `{ }`, `\ |`, `< >`, `~ ^`, then backtick alone; each pattern (12/18/24, max 6%) followed by a short article (20/28/36, max 4%). Paths article checked: Windows backslash paths, pipe example `ls | grep`, Markdown backticks (Wikipedia, Lenovo).
- Lesson 90 all symbols (15/22/30, max 5%); articles 91-93 with mixed symbols (online order, meeting notes, pancake recipe card; 35/45/55, max 1.5%). Sums in 73, 91 and 90 checked by hand. Checker ok. English course: 93 lessons, full US keyboard.
- Enjoyment articles, lessons 94-113 (user: TypingClub-style longer articles on varied themes): 12 stories and essays, 8 factual (Great Barrier Reef, hedgehogs, northern lights, London Underground, chess, bicycle, owls, Dead Sea). 94-133 words each. Stars 35/45/55 for 94-103, 40/50/60 for 104-113, max 1.5%. Checker ok.
- Facts checked (GBRMPA, NOAA, Queensland gov; NHM, Mammal Society; NASA, Australian Antarctic Program; TfL, London Museum, English Heritage; IBM, History.com, World History Encyclopedia; History.com, Live Science; National Geographic, Audubon; Wikipedia, NASA JPL). Dropped or softened unverified: reef World Heritage year, hedgehog name origin, chess 16 pieces, owl soft feathers, nitrogen purple, millions online, cities copying the Tube map.
- Shortcut: Dead Sea figures written as "more than 400 metres" and "around nine times" because sources range 418-430.5 m and 8.6-9.6 times.
