// Windows ambience: the typing screen as a Windows 2000 Notepad window on the teal-blue desktop. Nothing moves, so the
// scene draws nothing per frame; windows.css paints the desktop and the frame.
import './ambience.css';
import './windows.css';
import type { StartScene } from './ambience.ts';
import { mountChrome } from './desktop.ts';

// 16 by 16 pixel icon and caption button glyphs, one SVG unit per screen pixel.
const pixels = (width: number, height: number, body: string) => `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" shape-rendering="crispEdges">${body}</svg>`;
const notepadIcon = pixels(16, 16, '<path fill="#fff" d="M3 2h9v13H3z"/><path fill="#000" d="M2 1h11v1H2zM2 2h1v14H2zM12 2h1v14h-1zM3 15h9v1H3z"/><path fill="#808080" d="M4 5h7v1H4zM4 7h7v1H4zM4 9h7v1H4zM4 11h5v1H4z"/><path fill="#000080" d="M3 2h9v2H3z"/><path fill="#c0c0c0" d="M4 1h1v2H4zM7 1h1v2H7zM10 1h1v2h-1z"/>');
const minimizeGlyph = pixels(8, 7, '<path d="M1 5h6v2H1z"/>');
const maximizeGlyph = pixels(9, 9, '<path d="M0 0h9v2H0zM0 2h1v7H0zM8 2h1v7H8zM1 8h7v1H1z"/>');
const closeGlyph = pixels(8, 7, '<path d="M0 0h2v1H0zM6 0h2v1H6zM1 1h2v1H1zM5 1h2v1H5zM2 2h4v1H2zM3 3h2v1H3zM2 4h4v1H2zM1 5h2v1H1zM5 5h2v1H5zM0 6h2v1H0zM6 6h2v1H6z"/>');

export const start: StartScene = (canvas) => mountChrome(canvas, {
	buttons: `<span class="window-title__icon">${notepadIcon}</span><span class="window-title__button">${minimizeGlyph}</span><span class="window-title__button">${maximizeGlyph}</span><span class="window-title__button window-title__button--close">${closeGlyph}</span>`,
	titleSuffix: ' - Notepad',
	untitled: 'Untitled',
});
