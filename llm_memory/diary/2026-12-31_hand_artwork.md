# Hand artwork for the on-screen keyboard (U20.5)

## Decision: draw the hands ourselves

The roadmap item allowed either licensed artwork (public domain, CC0, CC BY) or our own drawing. I chose our own drawing without searching for artwork. Any found artwork would have to be retraced into separate palm and finger segments for the U20.6 rig anyway, and it would carry a credit requirement. Drawing from published average hand proportions gives realistic sizes directly and needs no credit.

## What was built

- `src/ui/hand-art.ts` (new, pure, no DOM): a right hand seen from above, in millimetres. A standard key is 19.05 mm (`MILLIMETRES_PER_KEY`), so the hand has its real size on the keyboard. The origin is the middle of the wrist and the fingers point toward negative y. The left hand is the same artwork inside `scale(-1 1)`.
	- `HAND`: per digit the root joint on the palm, the rest angle and three segments (length, width at base and end). The thumb's first segment is its metacarpal, which forms the ball of the thumb. Sizes are for a hand of about 19.5 cm from wrist crease to the middle fingertip and 8.5 cm across the knuckles. The last segment ends at the middle of the fingertip pad, the point that presses a key; the pad reaches about 0.58 of its width further.
	- `PALM_OUTLINE`: the back of the hand from the forearm over the knuckles, as a fixed path.
	- `segmentOutline`, `nailOutline`, `creaseOutline`: shapes in a segment's local frame (joint at the origin, segment along negative y). Segments have round ends so they overlap at the joints.
	- `placeSegments(pose)`: forward kinematics. Each segment starts at the previous one's end, turns by its pose angle relative to the previous segment and is scaled along its length by `foreshortening` (1 is flat), because a curled finger seen from above looks shorter. It returns an SVG transform per segment plus joint and end points in hand coordinates.
	- `thumbWebOutline(placed)`: the skin between the thumb and the index finger, built from the placed thumb so it follows the rig. Without it the thumb looked like a stick standing apart from the hand.
- `src/ui/hand-art.test.ts`: segments chain joint to end; a flat finger reaches its full length; foreshortening and summed angles behave.

## Drawing recipe (for U20.6)

Per digit: draw all its segments once with a thick stroke, then the same segments again filled without stroke. This merges the segments of one finger into one silhouette, while neighboring fingers stay separated by their outlines. Order per hand: thumb web, thumb, palm (fill and outline), index to pinky, then the palm again with fill only; creases on segments 2 and 3, nail on the last segment.

Connecting the fingers to the palm (after the user asked for better-connected outlines inside the hand): the palm's top edge now runs through the webs between the fingers, and its side edges end on the outer sides of the index and little fingers, with control points along those fingers so the edges have no kink. The final fill-only palm pass hides the round finger bases, so each finger's outline runs into the palm edge or ends at a web instead of drawing a U across the back of the hand. The palm and thumb web outlines need the fingers' full stroke width (2.4 mm in the preview), because the fill passes cover the inner half of every outline. The thumb web's corner at the palm moved inside the palm edge, and its free edge sags less toward the wrist; before, a dark wedge showed between the palm edge and the web.

## Preview

`~/temp/-home-mirec-Documents-Praca-python-marathype-web/hands/preview.ts` renders flat hands and a curled typing pose over the US keyboard: `node preview.ts <repo> hands.svg && rsvg-convert hands.svg -o hands.png`. The typing pose uses foreshortening 0.82, 0.55 and 0.4 for the three finger segments; the middle fingertips land on D and K and the other fingers on their home keys.

## State

- `node --test src/ui/hand-art.test.ts`: 2 tests pass. `npx tsc --noEmit` is clean.
- The keyboard guide (`src/ui/keyboard-guide.ts`) still draws the old procedural hands; the new artwork is wired in with the U20.6 rig.

## Problems and warnings

- At real size the hands cover most of the keyboard and the palms run far below the space bar; the guide must crop them and keep the labels on top, as it does now.
- In the preview's typing pose the thumbs point inward and cross under the other palm. The thumb pose belongs to the rig, but the rest angle and the joint limits must keep the thumb tips on the space bar.
- The user approved the look after the palm connection fix (2026-12-31); U20.5 is done.

# Hand rig (U20.6)

## What was built

- `src/ui/hand-rig.ts` (new, pure): places the right-hand artwork on the keyboard and solves each digit toward a key.
	- Model: seen from above, a digit turns sideways only at its root (knuckle, or the thumb's wrist joint) within `SPREAD_LIMITS` (thumb −30..45°, index −25..15°, middle and ring ±15°, little finger −15..35°; positive turns toward the little finger). Curling is one value from 0 to 1 per digit that interpolates each segment's foreshortening between stretched (0.98, 0.92, 0.85; thumb 0.98, 0.95, 0.9) and curled (0.6, 0.3, 0.2; thumb 0.8, 0.6, 0.5). The shown length is linear in the curl, so the curl that fits a distance is solved directly.
	- Rest: `restPlacement` puts the middle finger, straight and at curl 0.65, on its home key with the hand turned −10° (fingers lean toward the other hand). Every other digit is solved to its home key once; digits without a target keep that rest pose and move with the hand.
	- Reaching (`rigHand`): the guide's `handFollow` first leans the hand a little toward the key (8% of the reach per key unit, at most 30%, half of it vertically). Then up to eight rounds: the wrist turns by the angle the reaching fingers miss at their joint limits (at most ±12° from rest, thumbs never turn the wrist), and the hand slides by the remaining tip miss.
	- Coordinates: keyboard in key units, hand in millimetres; `toHand`, `toKeyboard` and `placementTransform` convert. The left hand is solved as a right hand on a keyboard mirrored around its width and drawn inside `translate(width 0) scale(-1 1)`.
- `src/ui/hand-rig.test.ts`: fingers sit on their home keys at rest; a near key bends the finger without moving the hand; Backspace with the little finger moves the hand, respects the joint limit and leaves the other fingers in their rest pose.
- `src/ui/keyboard-guide.ts`: the procedural hands (`FINGER_SHAPES`, `fingerOutline`, `placeFinger`, `palmOutline`) are gone. `drawHands` builds the U20.5 artwork once per hand (thumb web, thumb, palm, fingers, palm cover; per digit an outline layer under a skin layer) and `placeHand` updates only transforms and the thumb web path. A thumb pressing Space stays at its rest point on Space; thumbs rest 0.2 keys below the middle of Space.
- `src/ui/hand-art.ts`: the thumb grew to the long end of the usual range (metacarpal 47 mm, proximal 33 mm, root 3 mm higher), because the thumbs ended about 0.3 keys below Space at rest.
- `src/style.css`: hand widths are now millimetres (outline 1.4, active 2, crease 0.6, nail 0.4). The line color is opaque (`--hand-line` mixed into the surface instead of transparent), because the overlapping segments of a digit would darken a see-through line at the joints. The active finger is marked on its digit group.

## Checks

- `node --test src/ui/hand-rig.test.ts src/ui/hand-art.test.ts src/ui/keyboard-guide.test.ts`: 8 pass. `npx tsc --noEmit` is clean.
- Visual: `~/temp/-home-mirec-Documents-Praca-python-marathype-web/hands/guide.ts` renders the real `KeyboardGuide` in Node through linkedom for a list of chars (`node guide.ts <repo> <out-dir> [language] [chars]`), with fixed colors for rsvg. I looked at a, ;, B, P, Y, Q, 1, Space, `\` and `+`, and at B and `|` in headless Chrome with the real `src/style.css` (light theme).

## Problems and warnings

- With the first `handFollow` (12% plus 12% per key, at most 60%) the hand slid a whole row for B and right Shift; the rig alone needed only a wrist turn. With a 20° wrist limit, right Shift swung all right fingers about two keys sideways; 12° plus a wider little-finger limit look natural.
- Far keys (number row with the little finger, `\`, `+`) still move the whole hand a row up, which matches real typing.
- Not checked: the dark theme, the app itself in a browser, the drill screen, and other layouts than US English.
- The palms are cut off: at real size the knuckles sit near the bottom edge of the 6.4-key-high drawing, so the hands show mostly as fingers.

# Linux keyboard tables (U20.3 follow-up)

The user reported that some chars, such as `^`, have a problem on Linux, and asked whether `\|` on the key left of Y is standard on a Slovak keyboard.

## Finding

`keyboard.ts` said "Linux keeps the Windows layouts", which is wrong. On Linux Slovak and Czech, `^` had no chord at all (the guide showed nothing), because the from-memory AltGr tables had no number-row entries. The Linux xkb Slovak layout differs from our Windows table in many places: the key left of Y is `\ |` (AltGr `/`), the number row has the US symbols on AltGr (`! @ # $ % ^ & * { }`) and dead marks on Shift plus AltGr, and almost every letter has an AltGr char. Our Windows Slovak table has `& *` on that key, written from memory and not verified.

## What was done

- Compiled the default variant of each xkb layout without a display: `printf 'xkb_keymap { xkb_keycodes { include "evdev+aliases(qwerty)" }; xkb_types { include "complete" }; xkb_compat { include "complete" }; xkb_symbols { include "pc+sk+inet(evdev)" }; };' | xkbcomp -w0 -I/usr/share/X11/xkb -xkb - sk.xkb`. This resolves the `include` lines of the symbol files.
- `~/temp/-home-mirec-Documents-Praca-python-marathype-web/xkb/tables.ts` turns compiled keymaps into `keyboard.ts` tables (`node tables.ts <dir> us pl de fr es sk cz`). Keysyms map to chars through `/usr/include/X11/keysymdef.h` (Latin-1 values, `U+` comments, `Uxxxx` names); dead keysyms map to spacing marks. A fourth level without a third level is dropped.
- `src/ui/keyboard.ts`: new `LINUX` rows (only Slovak and French differ from Windows), `LINUX_ALTGR` and `LINUX_DEAD` for cs, sk, de, fr, es and pl. AltGr tokens may now carry a third char for Shift plus AltGr. Dead keys are now listed per key (base char plus its dead chars) instead of per layout, because Linux Slovak `^` is dead on Shift+AltGr+3 but plain on AltGr+6 and AltGr+M. The Windows dead tokens were converted so that every Windows key keeps exactly its previous dead chars (checked by printing them before and after).
- `src/ui/keyboard-guide.test.ts`: a Linux test (Slovak `\`, `|`, `^`, `ŝ`, German `…`, and Windows Slovak `\` unchanged).

## State

- `node --test` on keyboard-guide, keyboard, hand-rig and hand-art: 12 pass. `npx tsc --noEmit` is clean. Rendered the Linux Slovak guide for `^`, `|` and `ŝ`.

## Problems and warnings

- Rig problem, which predates the Linux tables and shows with every AltGr char: a right thumb pressing AltGr turns toward the little finger under the palm, which is drawn over the thumb, so the thumb is hidden. With a second target in the same hand (AltGr+6), the averaged correction leaves the thumb short of the key.
- Windows tables are still from memory; Windows Slovak `^` (AltGr+3, dead) is still missing.

## Regenerated from upstream

The user said this machine has a nonstandard layout and asked to regenerate the tables for the standard one. I downloaded the upstream xkeyboard-config master (version 2.49, released 2026-10-21) to `~/temp/-home-mirec-Documents-Praca-python-marathype-web/xkb/upstream/` and compiled the keymaps against it with `xkbcomp -I -I<upstream dir>` (the bare `-I` drops the system path) into `xkb/standard/`.

- The installed xkb files (xkeyboard-config 2.48) are standard: `symbols/sk` and `symbols/cz` are byte-identical to upstream, and of the included files only `symbols/inet` (media keys) differs. Whatever the user sees as nonstandard does not come from the system xkb data; it is probably a session setting (another variant, an option, or a user keymap).
- The only table change: Polish AltGr+8 is now `⋅` (U+22C5) and AltGr+M is `μ` (Greek), from the 2.49 change "pl: Replaced mu and periodcentered with same-looking but more appropriate characters". Distributions with 2.48 or older still type `·` and `µ` there.
- Slovak `\ |` on the key left of Y stays: it is the upstream standard.
