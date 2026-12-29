// Matrix ambience: columns of green glyphs raining down, each with a bright head and a fading trail.
// Speed: the canvas renders at half the CSS resolution and the browser scales it up, which also softens it like phosphor.
// Each glyph is drawn once with its glow into a sprite sheet; a frame only copies sprites, with no text layout or blur.
import './ambience.css';
import './matrix.css';
import type { StartScene } from './ambience.ts';
import { context2d, noise, runScene } from './canvas.ts';

// Half-width katakana, digits and a few symbols; fonts without katakana fall back to a system font.
const GLYPHS = 'ｦｱｳｴｵｶｷｹｺｻｼｽｾｿﾀﾂﾃﾅﾆﾇﾈﾊﾋﾎﾏﾐﾑﾒﾓﾔﾕﾗﾘﾜ0123456789:.=*+<>¦';
/** CSS pixels per glyph cell. */
const GLYPH_SIZE = 20;
/** Backing pixels per CSS pixel, whatever the screen density. */
const RENDER_SCALE = 0.5;
const TRAIL_LENGTH = 22;
/** Sprite rows in the sheet: the bright head, then the trail color. */
const HEAD = 0;
const TRAIL = 1;

/** One sprite per glyph and row, twice the cell size so the glow fits around the glyph. */
function spriteSheet(cell: number): HTMLCanvasElement {
	const sprite = cell * 2;
	const sheet = document.createElement('canvas');
	sheet.width = GLYPHS.length * sprite;
	sheet.height = 2 * sprite;
	const context = context2d(sheet);
	context.font = `${Math.round(cell * 0.95)}px monospace`;
	context.textAlign = 'center';
	context.textBaseline = 'middle';
	context.shadowColor = '#3dff6e';
	for (const [row, color, glow] of [[HEAD, '#e4ffe0', 1], [TRAIL, '#3dff6e', 0.6]] as const) {
		context.fillStyle = color;
		for (let index = 0; index < GLYPHS.length; index++) {
			const x = index * sprite + sprite / 2;
			const y = row * sprite + sprite / 2;
			// A wide pass for the bloom, then a tight one for the core halo.
			context.shadowBlur = cell * glow;
			context.fillText(GLYPHS.charAt(index), x, y);
			context.shadowBlur = cell * 0.2;
			context.fillText(GLYPHS.charAt(index), x, y);
		}
	}
	return sheet;
}

export const start: StartScene = (canvas, animate) => {
	const context = context2d(canvas);
	const cell = Math.round(GLYPH_SIZE * RENDER_SCALE);
	const sprite = cell * 2;
	const sheet = spriteSheet(cell);
	// Every frame redraws the trails, not a fading overlay, so the still frame for reduced motion shows them too.
	return runScene(canvas, { scale: RENDER_SCALE, framesPerSecond: 20, animate }, (seconds) => {
		const { width, height } = canvas;
		const columns = Math.ceil(width / cell);
		const rows = Math.ceil(height / cell);
		const time = animate ? seconds : 0;
		context.globalAlpha = 1;
		context.fillStyle = '#020a04';
		context.fillRect(0, 0, width, height);
		for (let column = 0; column < columns; column++) {
			const rowsPerSecond = 4 + noise(column, 1) * 8;
			// The extra rows are the pause before a column falls again.
			const cycle = rows + TRAIL_LENGTH + Math.floor(noise(column, 2) * rows);
			const headRow = Math.floor((noise(column, 3) * cycle + time * rowsPerSecond) % cycle);
			const x = column * cell - cell / 2;
			for (let step = 0; step < TRAIL_LENGTH; step++) {
				const row = headRow - step;
				if (row < 0 || row >= rows) continue;
				// The head flickers fast, the trail glyphs change now and then.
				const slot = Math.floor(time * (step === 0 ? 8 : 1.5) + noise(column, row) * 10);
				const glyph = Math.floor(noise(column * 131 + row, slot) * GLYPHS.length);
				context.globalAlpha = step === 0 ? 1 : (1 - step / TRAIL_LENGTH) * 0.85;
				context.drawImage(sheet, glyph * sprite, (step === 0 ? HEAD : TRAIL) * sprite, sprite, sprite, x, row * cell - cell / 2, sprite, sprite);
			}
		}
	});
};
