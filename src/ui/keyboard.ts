// Keyboard map layouts (U12.4): the chars each key types, without and with Shift, per keyboard language and platform.
import { SETTINGS } from '../settings/settings.ts';

export const KEYBOARD_LANGUAGES = SETTINGS.keyboard.choices.filter(choice => choice !== 'app');
export const KEYBOARD_PLATFORMS = ['windows', 'linux', 'osx', 'android', 'ios'] as const;
export type KeyboardPlatform = typeof KEYBOARD_PLATFORMS[number];
export const PLATFORM_NAMES: Record<KeyboardPlatform, string> = { windows: 'Windows', linux: 'Linux', osx: 'macOS', android: 'Android', ios: 'iOS' };

// Left to right across both hands.
export const FINGERS = ['left-pinky', 'left-ring', 'left-middle', 'left-index', 'left-thumb', 'right-thumb', 'right-index', 'right-middle', 'right-ring', 'right-pinky'] as const;
export type Finger = typeof FINGERS[number];

/** One key: the char it types alone and with Shift, and the touch-typing finger; Enter is "\n", like the engine's typed char. */
export interface KeyCap {
	base: string;
	shift: string;
	finger: Finger;
	/** Char with AltGr (right Alt), and with Shift plus AltGr; desktop only. */
	altgr?: string;
	altgrShift?: string;
	/** Which of the key's chars are dead keys: they type nothing and add their mark to the next letter. */
	dead?: string;
}

// Fingers by column of the letter rows, from the leftmost letter key; columns past the table are the right pinky.
const COLUMN_FINGERS: readonly Finger[] = ['left-pinky', 'left-ring', 'left-middle', 'left-index', 'left-index', 'right-index', 'right-index', 'right-middle', 'right-ring', 'right-pinky'];

// A token is one key: its char and Shift char, or a lone letter whose Shift char is its uppercase.
// Rows of the main block; the row index picks its stagger in CSS. Dead keys show their mark and never collect stats.
const DESKTOP: Record<string, readonly string[]> = {
	en: ['`~ 1! 2@ 3# 4$ 5% 6^ 7& 8* 9( 0) -_ =+', 'q w e r t y u i o p [{ ]} \\|', 'a s d f g h j k l ;: \'"', 'z x c v b n m ,< .> /?'],
	cs: [';° +1 ě2 š3 č4 ř5 ž6 ý7 á8 í9 é0 =% ´ˇ', 'q w e r t z u i o p ú/ )( ¨\'', 'a s d f g h j k l ů" §!', '\\| y x c v b n m ,? .: -_'],
	sk: [';° +1 ľ2 š3 č4 ť5 ž6 ý7 á8 í9 é0 =% ´ˇ', 'q w e r t z u i o p ú/ ä( ň)', 'a s d f g h j k l ô" §!', '&* y x c v b n m ,? .: -_'],
	de: ['^° 1! 2" 3§ 4$ 5% 6& 7/ 8( 9) 0= ß? ´`', 'q w e r t z u i o p ü +* #\'', 'a s d f g h j k l ö ä', '<> y x c v b n m ,; .: -_'],
	fr: ['² &1 é2 "3 \'4 (5 -6 è7 _8 ç9 à0 )° =+', 'a z e r t y u i o p ^¨ $£ *µ', 'q s d f g h j k l m ù%', '<> w x c v b n ,? ;. :/ !§'],
	es: ['ºª 1! 2" 3· 4$ 5% 6& 7/ 8( 9) 0= \'? ¡¿', 'q w e r t y u i o p `^ +* çÇ', 'a s d f g h j k l ñ ´¨', '<> z x c v b n m ,; .: -_'],
};
// Polish programmer layout: US keys, Polish letters on AltGr.
DESKTOP.pl = DESKTOP.en!;
// AltGr chars of the Windows layouts, as pairs of a key's base char and its AltGr char. Linux xkb puts the same chars there.
// shortcut: written from memory and only the common chars; Mac Option layers are missing; check against the OS layouts when a user reports a wrong key.
const ALTGR: Record<string, string> = {
	cs: 'q\\ w| e€ f[ g] x# c& v@ b{ n} ,< .> -* ů$ ú÷ )× §ß',
	sk: 'q\\ w| e€ f[ g] x# c& v@ b{ n} ,< .> -* ô$ ú÷ ä× §ß',
	de: 'q@ e€ mµ 2² 3³ 7{ 8[ 9] 0} ß\\ +~ <|',
	fr: 'é~ "# \'{ ([ -| è` _\\ ç^ à@ )] =} e€ $¤',
	es: 'º\\ 1| 2@ 3# 4~ 6¬ e€ `[ +] ´{ ç}',
	pl: 'aą cć eę lł nń oó sś xź zż',
};
// Dead chars per layout: pressing one, then a letter, types the letter with that mark.
const DEAD: Record<string, string> = { cs: '´ˇ¨', sk: '´ˇ', de: '^´`', fr: '^¨~`', es: '`^´¨~' };
// Linux keeps the Windows layouts; only the Mac layouts that differ are listed.
// shortcut: Mac tables only for French; add others when a user reports a wrong key.
const MAC: Record<string, readonly string[]> = {
	fr: ['@# &1 é2 "3 \'4 (5 §6 è7 !8 ç9 à0 )° -_', 'a z e r t y u i o p ^¨ $* `£', 'q s d f g h j k l m ù%', '<> w x c v b n ,? ;. :/ =+'],
};
// Touch keyboards: letter rows only; digits, marks and accents sit on other pages or behind a long press.
const TOUCH: Record<string, readonly string[]> = {
	en: ['q w e r t y u i o p', 'a s d f g h j k l', 'z x c v b n m'],
	cs: ['q w e r t z u i o p', 'a s d f g h j k l', 'y x c v b n m'],
	sk: ['q w e r t z u i o p', 'a s d f g h j k l', 'y x c v b n m'],
	de: ['q w e r t z u i o p', 'a s d f g h j k l', 'y x c v b n m'],
	fr: ['a z e r t y u i o p', 'q s d f g h j k l m', 'w x c v b n'],
	es: ['q w e r t y u i o p', 'a s d f g h j k l ñ', 'z x c v b n m'],
};
// The iOS German keyboard has its own umlaut keys; Gboard puts them behind a long press.
const IOS: Record<string, readonly string[]> = {
	de: ['q w e r t z u i o p ü', 'a s d f g h j k l ö ä', 'y x c v b n m'],
};

const ENTER: KeyCap = { base: '\n', shift: '\n', finger: 'right-pinky' };
// Either thumb presses Space; the right one is the common habit.
const SPACE: KeyCap = { base: ' ', shift: ' ', finger: 'right-thumb' };

export const isTouchPlatform = (platform: KeyboardPlatform): boolean => platform === 'android' || platform === 'ios';

/** Desktop finger of a key. The number row sits half a key left, so its second key is the first letter column; ISO boards add a key left of the bottom row's first letter. */
function desktopFinger(rowIndex: number, column: number, rowLength: number): Finger {
	const shift = rowIndex === 0 ? 1 : rowIndex === 3 ? rowLength - 10 : 0;
	return COLUMN_FINGERS[Math.min(Math.max(column - shift, 0), COLUMN_FINGERS.length - 1)]!;
}

/** Key rows of a layout; an unknown language falls back to English. */
export function keyboardRows(language: string, platform: KeyboardPlatform): KeyCap[][] {
	const touch = isTouchPlatform(platform);
	const tables = touch ? (platform === 'ios' ? [IOS, TOUCH] : [TOUCH]) : (platform === 'osx' ? [MAC, DESKTOP] : [DESKTOP]);
	const rows = tables.map(table => table[language]).find(Boolean) ?? (touch ? TOUCH : DESKTOP).en!;
	// Touch keys take the thumb of the hand that types the same letter on the desktop layout.
	const desktopFingers = touch ? new Map(keyboardRows(language, 'windows').flat().map(cap => [cap.base, cap.finger])) : undefined;
	const altgrChars = new Map((touch || platform === 'osx' ? '' : ALTGR[language] ?? '').split(' ').filter(Boolean).map(pair => Array.from(pair) as [string, string]));
	const deadChars = touch ? '' : DEAD[language] ?? '';
	const caps = rows.map((row, rowIndex) => row.split(' ').map((token, column, tokens): KeyCap => {
		const [base, shift] = Array.from(token);
		const finger = desktopFingers ? (desktopFingers.get(base!)!.startsWith('left') ? 'left-thumb' : 'right-thumb') : desktopFinger(rowIndex, column, tokens.length);
		const cap: KeyCap = { base: base!, shift: shift ?? base!.toLocaleUpperCase(language), finger };
		const altgr = altgrChars.get(cap.base);
		if (altgr) {
			cap.altgr = altgr;
			// Letters on AltGr (Polish ą) take Shift for their capital; other AltGr chars have no Shift level here.
			if (altgr.toLocaleUpperCase(language) !== altgr) cap.altgrShift = altgr.toLocaleUpperCase(language);
		}
		const dead = [cap.base, cap.shift, cap.altgr ?? ''].join('').split('').filter(char => deadChars.includes(char)).join('');
		if (dead) cap.dead = dead;
		return cap;
	}));
	if (!touch) caps[2]!.push(ENTER);
	return [...caps, [SPACE]];
}

// The picked layout stays across visits and is shared by the stats keyboard map and the typing keyboard.
export const LAYOUT_STORAGE_KEY = 'zen-type:keymap-layout';

/** The layout picked on the stats page; without a pick, the keyboard setting (or the app language) and the browser's platform. */
export function pickedLayout(keyboardSetting: string): { language: string; platform: KeyboardPlatform } {
	const appLanguage = keyboardSetting === 'app' ? document.documentElement.lang : keyboardSetting;
	const fallback = { language: KEYBOARD_LANGUAGES.includes(appLanguage as never) ? appLanguage : 'en', platform: detectPlatform() };
	try {
		const saved = JSON.parse(localStorage.getItem(LAYOUT_STORAGE_KEY) ?? 'null') as { language?: unknown; platform?: unknown } | null;
		const language = KEYBOARD_LANGUAGES.find(choice => choice === saved?.language);
		const platform = KEYBOARD_PLATFORMS.find(choice => choice === saved?.platform);
		return language && platform ? { language, platform } : fallback;
	}
	catch {
		return fallback;
	}
}

/** Platform of the browser, for the default layout. Android and iPadOS also claim Linux and Mac, so they go first. */
export function detectPlatform(agent = navigator.userAgent, touchPoints = navigator.maxTouchPoints): KeyboardPlatform {
	if (/Android/i.test(agent)) return 'android';
	if (/iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && touchPoints > 1)) return 'ios';
	if (/Mac/.test(agent)) return 'osx';
	if (/Win/.test(agent)) return 'windows';
	return 'linux';
}

const HEAT_LEVELS = 4;

/** Heat class level 1 (fine) to 4 (worst) of a quantile shade; 0 without enough samples. */
export function heatLevel(shade: number | undefined): number {
	return shade === undefined ? 0 : Math.min(HEAT_LEVELS, 1 + Math.floor(shade * HEAT_LEVELS));
}
