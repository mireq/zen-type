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
