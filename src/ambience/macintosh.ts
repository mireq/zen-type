// Macintosh ambience: the typing screen as a black and white classic Mac OS document window on the gray desktop, with
// the app bar as the screen menu bar. Nothing moves, so the scene draws nothing per frame; macintosh.css paints it all.
import './ambience.css';
import './macintosh.css';
import type { StartScene } from './ambience.ts';
import { mountChrome } from './desktop.ts';

// Close and zoom boxes of 11 by 11 pixels; CSS scales one pixel to two screen pixels.
const box = (inner: string) => `<svg viewBox="0 0 11 11" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h11v11H0z"/><path d="M0 0h11v1H0zM0 10h11v1H0zM0 1h1v9H0zM10 1h1v9h-1z${inner}"/></svg>`;

export const start: StartScene = (canvas) => mountChrome(canvas, {
	buttons: `<span class="window-title__button window-title__button--close">${box('')}</span><span class="window-title__button window-title__button--zoom">${box('M1 6h6v1H1zM6 1h1v5H6z')}</span>`,
	titleSuffix: '',
	untitled: 'Untitled',
});
