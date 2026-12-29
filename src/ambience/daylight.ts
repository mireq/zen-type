// Daylight ambience: a calm sky that follows the local time, with the sun or moon, drifting clouds and far hills.
import './ambience.css';
import './daylight.css';
import type { StartScene } from './ambience.ts';
import { context2d, runScene, seededRandom } from './canvas.ts';
import { blend, skyAt, SUNRISE_HOUR, SUNSET_HOUR } from './sky.ts';

const random = seededRandom(7);
const STARS = Array.from({ length: 120 }, () => ({ x: random(), y: random() * 0.7, size: 0.5 + random() * 1.2, phase: random() * Math.PI * 2 }));
const CLOUDS = Array.from({ length: 7 }, () => ({ x: random(), y: 0.08 + random() * 0.4, size: 40 + random() * 70, speed: 2 + random() * 4 }));

export const start: StartScene = (canvas, animate) => {
	const context = context2d(canvas);
	const scale = Math.min(devicePixelRatio, 2);
	// Without motion the sky still follows the clock, so it redraws twice a minute instead of stopping.
	return runScene(canvas, { scale, framesPerSecond: animate ? 15 : 1 / 30, animate: true }, (seconds) => {
		const now = new Date();
		const hour = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
		const { width, height } = canvas;
		const sky = skyAt(hour);
		const isDay = hour >= SUNRISE_HOUR && hour < SUNSET_HOUR;
		canvas.dataset.phase = isDay ? 'day' : 'night';
		const gradient = context.createLinearGradient(0, 0, 0, height);
		gradient.addColorStop(0, sky.top);
		gradient.addColorStop(0.75, sky.horizon);
		context.fillStyle = gradient;
		context.fillRect(0, 0, width, height);

		// Stars fade in once the red of the sky top drops below dawn level; the day sky has more red than that.
		const darkness = (0x40 - parseInt(sky.top.slice(1, 3), 16)) / 0x30;
		if (darkness > 0) {
			context.fillStyle = '#ffffff';
			for (const star of STARS) {
				const twinkle = animate ? 0.75 + 0.25 * Math.sin(seconds * 1.3 + star.phase) : 1;
				context.globalAlpha = Math.min(1, darkness) * 0.8 * twinkle;
				context.fillRect(star.x * width, star.y * height, star.size * scale, star.size * scale);
			}
			context.globalAlpha = 1;
		}

		// The sun crosses from sunrise to sunset, the moon over the night; both ride a low arc.
		const nightLength = 24 - (SUNSET_HOUR - SUNRISE_HOUR);
		const progress = isDay ? (hour - SUNRISE_HOUR) / (SUNSET_HOUR - SUNRISE_HOUR) : (((hour - SUNSET_HOUR) % 24) + 24) % 24 / nightLength;
		const bodyX = width * (0.1 + 0.8 * progress);
		const bodyY = height * (0.8 - 0.6 * Math.sin(Math.PI * progress));
		const radius = Math.min(width, height) * (isDay ? 0.05 : 0.035);
		const glow = context.createRadialGradient(bodyX, bodyY, radius * 0.5, bodyX, bodyY, radius * 6);
		glow.addColorStop(0, isDay ? 'rgb(255 236 190 / .55)' : 'rgb(220 230 255 / .25)');
		glow.addColorStop(1, 'rgb(255 255 255 / 0)');
		context.fillStyle = glow;
		context.fillRect(0, 0, width, height);
		context.fillStyle = isDay ? '#fff4d6' : '#e8ecf5';
		context.beginPath();
		context.arc(bodyX, bodyY, radius, 0, Math.PI * 2);
		context.fill();

		context.fillStyle = isDay ? 'rgb(255 255 255 / .55)' : 'rgb(200 210 235 / .08)';
		const driftSeconds = animate ? seconds : 0;
		for (const cloud of CLOUDS) {
			const size = cloud.size * scale;
			const span = width + size * 4;
			const x = ((cloud.x * span + driftSeconds * cloud.speed * scale) % span) - size * 2;
			const y = cloud.y * height;
			// One path, so overlaps do not double the alpha; `moveTo` keeps the puffs from joining with straight edges.
			context.beginPath();
			for (const [offsetX, offsetY, radiusX, radiusY] of [[0, 0, 1.6, 0.45], [0.6, -0.3, 0.8, 0.5], [-0.5, -0.15, 0.6, 0.4]] as const) {
				context.moveTo(x + (offsetX + radiusX) * size, y + offsetY * size);
				context.ellipse(x + offsetX * size, y + offsetY * size, radiusX * size, radiusY * size, 0, 0, Math.PI * 2);
			}
			context.fill();
		}

		// Far hills take the horizon color, darker in front, so they change with the sky.
		// Light shades: by day the dark text runs over the hills.
		const hills = [[0.82, 0.15, 1.3], [0.9, 0.28, 2.1]] as const;
		for (const [base, shade, frequency] of hills) {
			context.fillStyle = blend(sky.horizon, '#1d2a38', shade);
			context.beginPath();
			context.moveTo(0, height);
			for (let x = 0; x <= width; x += 8 * scale) {
				const along = x / width;
				context.lineTo(x, height * (base - 0.04 * Math.sin(along * Math.PI * frequency + base * 10) - 0.02 * Math.sin(along * 17 * frequency)));
			}
			context.lineTo(width, height);
			context.fill();
		}
	});
};
