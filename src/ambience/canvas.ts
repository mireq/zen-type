// Shared frame loop for ambience scenes; loaded only with a scene chunk.

export interface SceneLoop {
	/** Backing pixels per CSS pixel; below 1 for pixel art, which CSS scales up. */
	scale: number;
	/** Upper bound on redraws per second; backgrounds need far fewer than 60. */
	framesPerSecond: number;
	/** False draws once per resize: reduced motion. */
	animate: boolean;
}

/** Keeps the canvas backing store at its CSS size times `scale` and calls `draw`; returns the stop function. */
export function runScene(canvas: HTMLCanvasElement, loop: SceneLoop, draw: (seconds: number, resized: boolean) => void): () => void {
	let frame = 0;
	let lastDraw = -Infinity;
	let resized = true;
	const render = (now: number) => {
		draw(now / 1000, resized);
		resized = false;
	};
	const tick = (now: number) => {
		frame = requestAnimationFrame(tick);
		if (now - lastDraw < 1000 / loop.framesPerSecond) return;
		lastDraw = now;
		render(now);
	};
	// Fires once on observe, so the first frame waits for a real size.
	const observer = new ResizeObserver(() => {
		const width = Math.max(1, Math.round(canvas.clientWidth * loop.scale));
		const height = Math.max(1, Math.round(canvas.clientHeight * loop.scale));
		if (canvas.width !== width || canvas.height !== height) {
			canvas.width = width;
			canvas.height = height;
		}
		resized = true;
		if (loop.animate) lastDraw = -Infinity;
		else render(performance.now());
	});
	observer.observe(canvas);
	if (loop.animate) frame = requestAnimationFrame(tick);
	return () => {
		cancelAnimationFrame(frame);
		observer.disconnect();
	};
}

/** Seeded random numbers in [0, 1), so a scene keeps its layout across resizes. */
export function seededRandom(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
		mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
		return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
	};
}

/** Stable value in [0, 1) per pair, so a scene can vary by cell and time slot without stored state. */
export function noise(first: number, second: number): number {
	const value = Math.sin(first * 127.1 + second * 311.7) * 43758.5453;
	return value - Math.floor(value);
}

export function context2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
	const context = canvas.getContext('2d');
	if (!context) throw new Error('Canvas 2D is not available');
	return context;
}
