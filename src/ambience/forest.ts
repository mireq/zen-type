// Forest ambience: pine ridges at dusk in vector shapes, with drifting fog and fireflies.
import './ambience.css';
import './forest.css';
import type { StartScene } from './ambience.ts';
import { context2d, runScene, seededRandom } from './canvas.ts';

/** Back to front: ridge line as a share of the height, color, trees per 1000 CSS pixels and tree height as a share of the height. */
const RIDGES = [
	{ base: 0.6, color: '#3d5a55', density: 34, treeHeight: 0.08 },
	{ base: 0.68, color: '#2c4740', density: 26, treeHeight: 0.12 },
	{ base: 0.78, color: '#1d342c', density: 18, treeHeight: 0.18 },
	{ base: 0.9, color: '#10221b', density: 11, treeHeight: 0.28 },
] as const;
const FIREFLY_COUNT = 28;

function drawPine(context: CanvasRenderingContext2D, x: number, baseY: number, height: number): void {
	const width = height * 0.38;
	context.fillRect(x - width * 0.04, baseY - height * 0.15, width * 0.08, height * 0.2);
	for (let tier = 0; tier < 4; tier++) {
		const tierBase = baseY - height * (0.12 + tier * 0.2);
		const tierWidth = width * (1 - tier * 0.2);
		context.beginPath();
		context.moveTo(x - tierWidth / 2, tierBase);
		context.lineTo(x, tierBase - height * 0.38);
		context.lineTo(x + tierWidth / 2, tierBase);
		context.fill();
	}
}

function drawLandscape(target: HTMLCanvasElement, scale: number): void {
	const context = context2d(target);
	const { width, height } = target;
	const sky = context.createLinearGradient(0, 0, 0, height * 0.75);
	sky.addColorStop(0, '#16303d');
	sky.addColorStop(0.55, '#4f7470');
	sky.addColorStop(1, '#c9b98f');
	context.fillStyle = sky;
	context.fillRect(0, 0, width, height);
	context.fillStyle = 'rgb(246 240 214 / .9)';
	context.beginPath();
	context.arc(width * 0.78, height * 0.2, Math.min(width, height) * 0.04, 0, Math.PI * 2);
	context.fill();
	const random = seededRandom(11);
	for (const ridge of RIDGES) {
		context.fillStyle = ridge.color;
		const phase = random() * 10;
		const ridgeY = (x: number) => height * (ridge.base - 0.025 * Math.sin(x / width * 5 + phase) - 0.012 * Math.sin(x / width * 23 + phase));
		context.beginPath();
		context.moveTo(0, height);
		for (let x = 0; x <= width; x += 6 * scale) context.lineTo(x, ridgeY(x));
		context.lineTo(width, height);
		context.fill();
		const trees = Math.ceil(width / scale / 1000 * ridge.density);
		for (let tree = 0; tree < trees; tree++) {
			const x = (tree + random()) / trees * width;
			drawPine(context, x, ridgeY(x) + height * 0.01, height * ridge.treeHeight * (0.7 + random() * 0.5));
		}
	}
}

export const start: StartScene = (canvas, animate) => {
	const context = context2d(canvas);
	const scale = Math.min(devicePixelRatio, 2);
	// The ridges change only on resize, so they render once into a buffer that each frame copies.
	const landscape = document.createElement('canvas');
	const random = seededRandom(23);
	const fireflies = Array.from({ length: FIREFLY_COUNT }, () => ({ x: random(), y: 0.62 + random() * 0.33, speed: 0.2 + random() * 0.4, phase: random() * Math.PI * 2 }));
	return runScene(canvas, { scale, framesPerSecond: 24, animate }, (seconds, resized) => {
		const { width, height } = canvas;
		if (resized) {
			landscape.width = width;
			landscape.height = height;
			drawLandscape(landscape, scale);
		}
		context.drawImage(landscape, 0, 0);
		const time = animate ? seconds : 0;
		for (let band = 0; band < 3; band++) {
			const y = height * (0.64 + band * 0.1);
			const fog = context.createLinearGradient(0, y - height * 0.05, 0, y + height * 0.05);
			fog.addColorStop(0, 'rgb(220 230 220 / 0)');
			fog.addColorStop(0.5, `rgb(220 230 220 / ${0.1 + 0.04 * Math.sin(time * 0.2 + band)})`);
			fog.addColorStop(1, 'rgb(220 230 220 / 0)');
			context.fillStyle = fog;
			context.fillRect(0, y - height * 0.05, width, height * 0.1);
		}
		for (const firefly of fireflies) {
			const x = (firefly.x + 0.03 * Math.sin(time * firefly.speed + firefly.phase)) * width;
			const y = (firefly.y + 0.02 * Math.sin(time * firefly.speed * 1.7 + firefly.phase * 2)) * height;
			const glow = Math.max(0, Math.sin(time * firefly.speed * 2 + firefly.phase));
			const radius = 6 * scale;
			const light = context.createRadialGradient(x, y, 0, x, y, radius);
			light.addColorStop(0, `rgb(255 233 160 / ${0.2 + 0.7 * glow})`);
			light.addColorStop(1, 'rgb(255 233 160 / 0)');
			context.fillStyle = light;
			context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
		}
	});
};
