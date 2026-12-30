# 2026-12-30 WCAG 2.2 AA conformance check

Follow-up to the [2026-12-23 audit](2026-12-23_accessibility.md), which left 2.4.11, 1.4.12, screen readers and other browsers unchecked.

## Done
- `node scripts/a11y.check.ts`: passed (axe on landing and 6 app screens, focus rings, reflow at 640 px and 200% text, contrast in every scheme).
- Scratch script `~/temp/-home-mirec-Documents-Praca-python-marathype-web/wcag/check.ts`, run at 1280x800 and 390x844:
	- axe on about, privacy, terms, 404, `de/`, chapter statistics and reader mode: 0 violations.
	- 2.4.11 Focus Not Obscured: Tab through every screen; a control fails when it is covered at all 5 sample points. 0 failures. The first run flagged links as off screen because `scroll-behavior: smooth` was still moving them; a 1.2 s recheck cleared them all.
	- 1.4.12 Text Spacing: WCAG override values injected, then checked for text clipped by `overflow: hidden`. 1 failure.

## Failure
- 1.4.12: the settings panel font picker button (`.navigation-select button`, `nowrap` plus `text-overflow: ellipsis`) shows "Literata (def…" with the spacing override (scrollWidth 210, clientWidth 182). Without the override, the full label fits. Other dropdown buttons in that panel can truncate the same way with longer labels, for example in German. Possible fix: let the label wrap and drop the fixed 38 px height. Not fixed yet; the user decides.

## Still not checked
- Real screen readers (NVDA, VoiceOver, Orca).
- Firefox and Safari.
- Drill screen and upload dialog: not in either script.
- Manual-only criteria: 1.3.3, 2.5.1, 2.5.2, 3.2.x, 3.3.x (import errors), 1.4.13 (error popup, word-speed labels).
