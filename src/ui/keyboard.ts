// Keyboard map layouts (U12.4): the chars each key types, without and with Shift, per keyboard language and platform.
import { SETTINGS } from '../settings/settings.ts';

export const KEYBOARD_LANGUAGES = SETTINGS.keyboard.choices.filter(choice => choice !== 'app');
export const KEYBOARD_PLATFORMS = ['windows', 'linux', 'osx', 'android', 'ios'] as const;
export type KeyboardPlatform = typeof KEYBOARD_PLATFORMS[number];
export const PLATFORM_NAMES: Record<KeyboardPlatform, string> = { windows: 'Windows', linux: 'Linux', osx: 'macOS', android: 'Android', ios: 'iOS' };

/** One key: the char it types alone and with Shift; Enter is "\n", like the engine's typed char. */
export interface KeyCap {
	base: string;
	shift: string;
}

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

const ENTER: KeyCap = { base: '\n', shift: '\n' };
const SPACE: KeyCap = { base: ' ', shift: ' ' };

export const isTouchPlatform = (platform: KeyboardPlatform): boolean => platform === 'android' || platform === 'ios';

/** Key rows of a layout; an unknown language falls back to English. */
export function keyboardRows(language: string, platform: KeyboardPlatform): KeyCap[][] {
	const touch = isTouchPlatform(platform);
	const tables = touch ? (platform === 'ios' ? [IOS, TOUCH] : [TOUCH]) : (platform === 'osx' ? [MAC, DESKTOP] : [DESKTOP]);
	const rows = tables.map(table => table[language]).find(Boolean) ?? (touch ? TOUCH : DESKTOP).en!;
	const caps = rows.map(row => row.split(' ').map(token => {
		const [base, shift] = Array.from(token);
		return { base: base!, shift: shift ?? base!.toLocaleUpperCase(language) };
	}));
	if (!touch) caps[2]!.push(ENTER);
	return [...caps, [SPACE]];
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
