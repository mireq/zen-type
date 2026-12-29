// Sky colors over a day for the daylight ambience; no DOM, so a test can check the blending.

/** Local hour of the day, 0 to 24, and the sky's top and horizon colors at that hour. */
const SKY_KEYS: readonly (readonly [hour: number, top: string, horizon: string])[] = [
	[0, '#070b1a', '#141c35'],
	[5, '#0d1530', '#2a2f55'],
	[6.25, '#3a4a7a', '#f2a072'],
	[7.5, '#6fa3d8', '#f5d3a8'],
	[12, '#4f8fd6', '#bcdcf5'],
	[16.5, '#5a96d6', '#cfe2f2'],
	[18.5, '#4a5f9a', '#f6a16a'],
	[19.75, '#1d2350', '#7a4a6a'],
	[21, '#0b1124', '#1a2140'],
	[24, '#070b1a', '#141c35'],
];
/** The sun is up between these hours; the palette switches to night outside them. */
export const SUNRISE_HOUR = 6.25;
export const SUNSET_HOUR = 19.25;

/** `#rrggbb` between `from` (share 0) and `to` (share 1). */
export function blend(from: string, to: string, share: number): string {
	const channel = (hex: string, index: number) => parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16);
	const mixed = [0, 1, 2].map(index => Math.round(channel(from, index) + (channel(to, index) - channel(from, index)) * share));
	return `#${mixed.map(value => value.toString(16).padStart(2, '0')).join('')}`;
}

export function skyAt(hour: number): { top: string; horizon: string } {
	const wrapped = ((hour % 24) + 24) % 24;
	const next = SKY_KEYS.findIndex(([keyHour]) => keyHour > wrapped);
	const [fromHour, fromTop, fromHorizon] = SKY_KEYS[next - 1]!;
	const [toHour, toTop, toHorizon] = SKY_KEYS[next]!;
	const share = (wrapped - fromHour) / (toHour - fromHour);
	return { top: blend(fromTop, toTop, share), horizon: blend(fromHorizon, toHorizon, share) };
}
