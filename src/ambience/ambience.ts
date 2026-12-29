// Ambience: an animated background with its own palette behind the typing screen. Each scene is a separate chunk,
// so the app's first load stays the same size; a scene that fails to load or start leaves the usual colors.
import { writable } from 'svelte/store';
import type { Settings } from '../settings/settings.ts';
import { lazy } from '../ui/lazy.ts';

export type AmbienceName = Exclude<Settings['ambience'], 'none'>;
/** Draws on `canvas` until the returned stop function runs; throws when the browser lacks what the scene needs. */
export type StartScene = (canvas: HTMLCanvasElement, animate: boolean) => () => void;

const scenes: Record<AmbienceName, () => Promise<{ start: StartScene }>> = {
	vaporwave: lazy(() => import('./vaporwave.ts')),
	daylight: lazy(() => import('./daylight.ts')),
	forest: lazy(() => import('./forest.ts')),
	'pixel-city': lazy(() => import('./pixel-city.ts')),
	matrix: lazy(() => import('./matrix.ts')),
	windows: lazy(() => import('./windows.ts')),
	macintosh: lazy(() => import('./macintosh.ts')),
};

/** True while the chosen ambience could not start, so the settings panel unlocks the color settings again. */
export const ambienceFailed = writable(false);

export class Ambience {
	private canvas: HTMLCanvasElement | undefined;
	private stop: (() => void) | undefined;
	private shown = '';
	private version = 0;
	private readonly root: HTMLElement;
	private readonly host: HTMLElement;

	/** `host` gets the canvas as its first child; `data-ambience` on `root` switches the palette once the scene runs. */
	constructor(root: HTMLElement, host: HTMLElement) {
		this.root = root;
		this.host = host;
	}

	async show(name: Settings['ambience'], animate: boolean): Promise<void> {
		const shown = `${name} ${animate}`;
		if (shown === this.shown) return;
		this.shown = shown;
		const version = ++this.version;
		this.stop?.();
		this.stop = undefined;
		// A canvas keeps its first context type, so a WebGL scene and a 2D scene cannot share one.
		this.canvas?.remove();
		this.canvas = undefined;
		delete this.root.dataset.ambience;
		ambienceFailed.set(false);
		if (name === 'none') return;
		try {
			const scene = await scenes[name]();
			if (version !== this.version) return;
			const canvas = document.createElement('canvas');
			canvas.className = 'ambience';
			canvas.setAttribute('aria-hidden', 'true');
			this.host.prepend(canvas);
			this.canvas = canvas;
			this.stop = scene.start(canvas, animate);
			this.root.dataset.ambience = name;
		}
		catch (error) {
			console.error(error);
			if (version !== this.version) return;
			this.canvas?.remove();
			this.canvas = undefined;
			// Retries only on another choice or after the typing screen hides, so unrelated setting changes do not flicker the panel.
			ambienceFailed.set(true);
		}
	}
}
