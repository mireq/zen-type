// Window chrome shared by the desktop ambiences (Windows, Macintosh): the typing screen becomes a window on a desktop.
// The scene CSS draws the desktop on the canvas element and the frame on `.typing`; this adds the title bar, which
// names the open book, the one part CSS cannot make.
import './desktop.css';

export interface Chrome {
	/** Window buttons, placed by the scene CSS. */
	buttons: string;
	/** Shown after the book title, as an application names its document window. */
	titleSuffix: string;
	untitled: string;
}

/** Adds the chrome next to the scene canvas; returns the function that removes it. */
export function mountChrome(canvas: HTMLCanvasElement, chrome: Chrome): () => void {
	const typing = canvas.parentElement!;
	const titleBar = document.createElement('div');
	titleBar.className = 'window-title';
	titleBar.setAttribute('aria-hidden', 'true');
	titleBar.innerHTML = `<span class="window-title__text"></span>${chrome.buttons}`;
	const titleText = titleBar.querySelector('.window-title__text')!;
	canvas.after(titleBar);
	const status = typing.querySelector('#status')!;
	const showTitle = () => {
		const book = status.querySelector('#book-title')?.textContent;
		titleText.textContent = (book || chrome.untitled) + chrome.titleSuffix;
	};
	showTitle();
	const observer = new MutationObserver(showTitle);
	observer.observe(status, { childList: true, characterData: true, subtree: true });
	return () => {
		observer.disconnect();
		titleBar.remove();
	};
}
