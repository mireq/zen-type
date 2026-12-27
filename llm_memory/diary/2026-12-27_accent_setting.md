# 2026-12-27 Accent setting (E4.6)

## Decisions (user confirmed app language, 2026-12-27)
- Country language = app UI language (`document.documentElement.lang`). No separate keyboard-language setting. Marked as a `shortcut:` in `src/engine/accents.ts`.
- Kept accents per language (standard keyboard letters, plus uppercase): cs `áčďéěíňóřšťúůýž`, sk `áäčďéíĺľňóôŕšťúýž`, de `äöü`, fr `àâçéèêëîïôùûüÿ`, es `áéíñóúü`, en none.
- Default `ignore-foreign`. Existing users get it too (settings normalize to defaults), so foreign accents stop counting as errors for them.

## Change
- New `src/engine/accents.ts` (pure): `withAccents(map, mode, language)` adds the base letter as a 1:1 alternative for every accented letter not kept. Accented letters come from NFD (base letter + marks only) over Latin, Greek, Cyrillic and extended blocks, plus stroke letters ø ł đ ħ. Computed once, lazily.
- No engine change: alternatives already work 1:1. A folded letter reports `OP.MATCH`, like other 1:1 alternatives.
- `src/settings/settings.ts`: `accents` choice (`ignore-foreign`, `ignore`, `require`), group `input`.
- `src/ui/typing.ts`: builds alternatives from stand-ins + accents; recompiles only when either changes. Keys already typed keep their verdicts.
- `src/ui/SettingsPanel.svelte`: "Accents" select under "ASCII stand-ins" in the Typing tab. Labels: "App language only", "Not required", "Always required".
- Translations in cs, sk, de, es, fr (infinitive forms).

## State
- `src/engine/accents.test.ts` 3 tests; with engine and settings tests 58/58 pass. `npx tsc --noEmit` and `svelte-check` clean.
- Browser check (Slovak UI): select shows under "Náhrady v ASCII", value "Len jazyk aplikácie".

## Warnings
- Cyrillic й, ё and Greek tonos fold to their base in modes other than `require`; in Russian, й is its own letter.

## Help popover (follow-up)
- `SettingsPanel.svelte`: `PreviewToggle` `help-accents` next to the select. It explains the three modes and lists the app language's kept letters (`KEYBOARD_ACCENTS`, now exported), or says none are required.
- `.accent-letters` style in `src/style.css`. Six new strings translated in cs, sk, de, es, fr.
- Browser check (Slovak): popover opens and lists `áäčďéíĺľňóôŕšťúýž`. `svelte-check` clean, accents tests pass.
- Typing a folded letter in a real book was not tried in the browser; covered by unit tests only.
