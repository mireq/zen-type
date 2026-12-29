// Pixel city ambience: a night skyline in low-resolution pixel art, with windows that light up and cars on the road.
import './ambience.css';
import './pixel-city.css';
import type { StartScene } from './ambience.ts';
import { context2d, noise, runScene, seededRandom } from './canvas.ts';

/** CSS pixels per art pixel. */
const PIXEL_SIZE = 3;
/** Top to horizon; stepped bands with a dithered row between them, as old games drew gradients. */
const SKY_BANDS = ['#0b0a20', '#120f2e', '#1b153c', '#261b4a', '#352258', '#4a2a62'] as const;
/** Back to front: building color, height range as a share of the height, and whether its windows show. */
const LAYERS = [
	{ color: '#1e1b44', minHeight: 0.3, maxHeight: 0.55, windows: false },
	{ color: '#17153a', minHeight: 0.2, maxHeight: 0.45, windows: true },
	{ color: '#0e0d26', minHeight: 0.12, maxHeight: 0.32, windows: true },
] as const;
const WINDOW_COLORS = ['#ffd36b', '#ffb347', '#9ad7ff'] as const;
const CAR_COLORS = ['#5a4a8a', '#c0c0d8', '#8a3a5a'] as const;
const ROAD_HEIGHT = 6;

interface Building { x: number; width: number; top: number; layer: number }

function layout(width: number, height: number): Building[] {
	const random = seededRandom(5);
	const ground = height - ROAD_HEIGHT;
	const buildings: Building[] = [];
	LAYERS.forEach((layer, index) => {
		for (let x = -random() * 20; x < width;) {
			const buildingWidth = 10 + Math.floor(random() * (index === 2 ? 26 : 18));
			const top = Math.round(ground - height * (layer.minHeight + random() * (layer.maxHeight - layer.minHeight)));
			buildings.push({ x: Math.round(x), width: buildingWidth, top, layer: index });
			x += buildingWidth + (index === 0 ? 0 : Math.floor(random() * 6));
		}
	});
	return buildings;
}

export const start: StartScene = (canvas, animate) => {
	const context = context2d(canvas);
	const stars = Array.from({ length: 70 }, (_, index) => ({ x: noise(index, 1), y: noise(index, 2) * 0.5, phase: noise(index, 3) * Math.PI * 2 }));
	let buildings: Building[] = [];
	return runScene(canvas, { scale: 1 / PIXEL_SIZE, framesPerSecond: 12, animate }, (seconds, resized) => {
		const { width, height } = canvas;
		if (resized) buildings = layout(width, height);
		const time = animate ? seconds : 0;
		const ground = height - ROAD_HEIGHT;
		const bandHeight = Math.ceil(ground / SKY_BANDS.length);
		SKY_BANDS.forEach((color, band) => {
			context.fillStyle = color;
			context.fillRect(0, band * bandHeight, width, bandHeight);
			const next = SKY_BANDS[band + 1];
			if (next === undefined) return;
			context.fillStyle = next;
			for (let x = band % 2; x < width; x += 2) context.fillRect(x, (band + 1) * bandHeight - 1, 1, 1);
		});
		for (const star of stars) {
			context.fillStyle = Math.sin(time * 0.8 + star.phase) > -0.6 ? '#e8e4ff' : '#6a64a8';
			context.fillRect(Math.floor(star.x * width), Math.floor(star.y * ground), 1, 1);
		}
		// A pixel moon: a filled disc with a darker bite for the crescent.
		const moonX = Math.floor(width * 0.8);
		const moonY = Math.floor(ground * 0.18);
		for (let dy = -5; dy <= 5; dy++) {
			for (let dx = -5; dx <= 5; dx++) {
				if (dx * dx + dy * dy > 25) continue;
				context.fillStyle = (dx - 2) * (dx - 2) + (dy + 1) * (dy + 1) <= 12 ? SKY_BANDS[1] : '#f4ecc8';
				context.fillRect(moonX + dx, moonY + dy, 1, 1);
			}
		}
		buildings.forEach((building, buildingIndex) => {
			const layer = LAYERS[building.layer]!;
			context.fillStyle = layer.color;
			context.fillRect(building.x, building.top, building.width, ground - building.top);
			if (!layer.windows) return;
			let windowIndex = 0;
			for (let y = building.top + 3; y < ground - 3; y += 4) {
				for (let x = building.x + 2; x < building.x + building.width - 2; x += 3) {
					const seed = buildingIndex * 97 + windowIndex++;
					// Each window keeps its state for 20 to 60 seconds; about a third are lit.
					const slot = Math.floor(time / (20 + noise(seed, 4) * 40));
					const lit = noise(seed, slot) < 0.32;
					context.fillStyle = lit ? WINDOW_COLORS[Math.floor(noise(seed, 5) * WINDOW_COLORS.length)]! : '#24214a';
					context.fillRect(x, y, 1, 2);
				}
			}
		});
		context.fillStyle = '#08071a';
		context.fillRect(0, ground, width, ROAD_HEIGHT);
		context.fillStyle = '#3a3670';
		for (let x = Math.floor(-time * 4) % 6 + 6; x < width; x += 6) context.fillRect(x - 6, ground + 3, 3, 1);
		for (let car = 0; car < 5; car++) {
			const rightward = car % 2 === 0;
			const span = width + 20;
			const travelled = (noise(car, 6) * span + time * (14 + car * 5)) % span;
			const x = Math.floor(rightward ? travelled - 10 : width + 10 - travelled);
			const lane = ground + (rightward ? 4 : 1);
			context.fillStyle = CAR_COLORS[car % CAR_COLORS.length]!;
			context.fillRect(x, lane, 4, 2);
			context.fillStyle = rightward ? '#fff6c0' : '#ff4060';
			context.fillRect(rightward ? x + 4 : x - 1, lane + 1, 1, 1);
		}
	});
};
