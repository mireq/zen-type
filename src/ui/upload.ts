import { uploadPrefix } from '../book/books.ts';
import { parseBook, type ReaderBook } from '../book/html.ts';
import { coverQuality, coverSize } from '../book/cover.ts';
import { mergeWithNext, skipParagraph, splitAt } from '../book/fixes.ts';
import type { LintIssue, LintReport } from '../book/lint.ts';
import type { PdfSource } from '../book/pdf.ts';
import { saveStoredBook, saveStoredCover, saveStoredPdf } from '../store/storage.ts';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import typingMap from '../engine/typing-map.json';

/** Cleans an EPUB, PDF, TXT or Markdown file, shows its lint report and stores it when the user accepts; resolves the new book id, or undefined when the user cancels. */
export async function addBook(file: File, onStatus: (text: string) => void): Promise<string | undefined> {
	onStatus(`Cleaning ${file.name}…`);
	// The cleaner and its zip library load only when a user opens a file.
	const [{ cleanEpub, epubCover }, { lintBook }, { textEpub }] = await Promise.all([import('../book/cleaner.ts'), import('../book/lint.ts'), import('../book/text.ts')]);
	const [, name = file.name, extension = ''] = /^(.*?)(?:\.([^.]*))?$/.exec(file.name) ?? [];
	const markdown = /^(?:md|markdown)$/i.test(extension) || file.type === 'text/markdown';
	const plain = !markdown && (/^(?:txt|text)$/i.test(extension) || file.type === 'text/plain');
	const pdf = /^pdf$/i.test(extension) || file.type === 'application/pdf';
	let bytes: Uint8Array = new Uint8Array(await file.arrayBuffer());
	let pdfSource: PdfSource | undefined;
	if (pdf) {
		pdfSource = await readPdfFile(bytes);
		bytes = (await import('../book/pdf.ts')).pdfEpub(pdfSource, name);
	}
	else if (plain || markdown) {
		let source: string;
		try {
			source = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
		}
		catch {
			throw new Error('The file is not UTF-8 text');
		}
		bytes = textEpub(source, name, markdown);
	}
	const cleanedHtml = cleanEpub(bytes, new DOMParser());
	const parsed = await parseBook(cleanedHtml);
	if (!parsed.text) throw new Error('No text found');
	onStatus(`Reviewing ${file.name}…`);
	const reviewed = await review(file, cleanedHtml, parsed, await lintBook(parsed));
	if (!reviewed) {
		onStatus(`Did not add ${file.name}.`);
		return undefined;
	}
	const { html, cleaned } = reviewed;
	// The same text reuses its id, so saved progress still applies after a re-upload.
	const id = `${uploadPrefix}${cleaned.textHash}`;
	const cover = await resizeCover(epubCover(bytes, new DOMParser()));
	// Cover and PDF first: a failed book save leaves only unused records, never a book that lost them.
	if (cover) await saveStoredCover(id, cover);
	if (pdfSource) await saveStoredPdf(id, { file, ...(await import('../book/pdf.ts')).pdfPageMap(cleaned.text, cleaned.textHash, pdfSource) });
	await saveStoredBook(id, { title: cleaned.title, html });
	onStatus(`Added ${cleaned.title || file.name}.`);
	return id;
}

async function readPdfFile(bytes: Uint8Array): Promise<PdfSource> {
	const [library, { readPdf }] = await Promise.all([import('./pdf-view.ts').then(({ pdfjs }) => pdfjs()), import('../book/pdf.ts')]);
	const task = library.getDocument({ data: bytes });
	try {
		let document: PDFDocumentProxy;
		try {
			document = await task.promise;
		}
		catch (error) {
			throw new Error(error instanceof Error && error.name === 'PasswordException' ? 'The PDF is password protected' : 'The file is not a readable PDF');
		}
		return await readPdf(document);
	}
	finally {
		await task.destroy();
	}
}

/** JPEG of the EPUB cover within `coverSize`, never enlarged; undefined without a cover the browser can decode. */
async function resizeCover(cover: { type: string; bytes: Uint8Array } | undefined): Promise<Blob | undefined> {
	if (!cover) return undefined;
	let bitmap: ImageBitmap;
	try {
		bitmap = await createImageBitmap(new Blob([cover.bytes as Uint8Array<ArrayBuffer>], { type: cover.type }));
	}
	catch {
		// SVG or a broken image: the library falls back to a generated cover.
		return undefined;
	}
	const scale = Math.min(1, coverSize.width / bitmap.width, coverSize.height / bitmap.height);
	const canvas = new OffscreenCanvas(Math.max(1, Math.round(bitmap.width * scale)), Math.max(1, Math.round(bitmap.height * scale)));
	const context = canvas.getContext('2d')!;
	// JPEG has no alpha; transparent areas become white.
	context.fillStyle = '#fff';
	context.fillRect(0, 0, canvas.width, canvas.height);
	context.imageSmoothingQuality = 'high';
	context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
	bitmap.close();
	return canvas.convertToBlob({ type: 'image/jpeg', quality: coverQuality / 100 });
}

let reviewDialog: HTMLDialogElement | undefined;

/** Shows the lint report of a cleaned upload with quick fixes; resolves the fixed book when the user adds it. */
function review(file: File, html: string, cleaned: ReaderBook, report: LintReport): Promise<{ html: string; cleaned: ReaderBook } | undefined> {
	// Lives on the body, so it shows from any screen; the typing page and the shell hide their own parts.
	if (!reviewDialog) {
		reviewDialog = document.createElement('dialog');
		reviewDialog.id = 'review';
		reviewDialog.setAttribute('aria-labelledby', 'review-title');
		reviewDialog.innerHTML = `<h2 id="review-title"></h2><div id="review-body"></div>
<form method="dialog"><button value="cancel">${/* @wc-include */ 'Cancel'}</button><button value="accept">${'Add book'}</button></form>`;
		document.body.append(reviewDialog);
	}
	const dialog = reviewDialog;
	// Book text is untrusted, so the report is built with textContent only.
	const element = (tag: string, text: string, ...children: Node[]): HTMLElement => {
		const node = document.createElement(tag);
		node.textContent = text;
		node.append(...children);
		return node;
	};
	const section = (title: string, items: HTMLElement[]): HTMLElement[] => (items.length ? [element('h3', `${title} (${items.length})`), element('ul', '', ...items)] : []);
	const issues = (list: LintIssue[]): HTMLElement[] => list.map((issue) => element('li', `${issue.rule} ×${issue.count}`,
		element('ul', '', ...issue.contexts.map((context) => element('li', context.replace(/\n/g, ' ¶ '))))));
	// Wuchale loads the runtime only in a top-level function with its own text; the nested helpers below share it.
	const mergeLabel = 'Merge with next chapter';
	const button = (text: string, label: string, fix: () => string, chapter: number): HTMLElement => {
		const node = element('button', text);
		node.setAttribute('type', 'button');
		node.setAttribute('aria-label', label);
		node.addEventListener('click', () => void apply(fix, chapter));
		return node;
	};
	const paragraphs = (chapter: number): HTMLElement => {
		const { start, end } = cleaned.chapters[chapter]!;
		const single = !cleaned.text.includes('\n');
		const items = cleaned.text.slice(start, end).split('\n').map((text, paragraph) => element('li', '',
			element('span', text.length > 160 ? `${text.slice(0, 160)}…` : text),
			...(paragraph ? [button('New chapter', `Start a new chapter at paragraph ${paragraph + 1}`, () => splitAt(cleaned, chapter, paragraph), chapter)] : []),
			...(single ? [] : [button(/* @wc-include */ 'Skip', `Skip paragraph ${paragraph + 1}`, () => skipParagraph(cleaned, chapter, paragraph), chapter)])));
		const next = chapter + 1 < cleaned.chapters.length ? [button(mergeLabel, mergeLabel, () => mergeWithNext(cleaned, chapter), chapter)] : [];
		return element('div', '', ...next, element('ol', '', ...items));
	};
	const render = (openChapter?: number, failure = ''): void => {
		const alternatives: Record<string, string[]> = typingMap;
		const replaced = report.histogram.filter(([char]) => Object.hasOwn(alternatives, char))
			.map(([char, count]) => element('li', `${char} ×${count} typed as ${alternatives[char]!.join(' or ')}`));
		// Paragraph lists fill only when opened: a long book has thousands.
		const chapters = report.chapters.map((chapter, index) => {
			const summary = element('summary', `${chapter.title} · ${chapter.chars.toLocaleString()} characters`);
			const details = element('details', '', summary) as HTMLDetailsElement;
			details.addEventListener('toggle', () => {
				if (details.open && details.childElementCount === 1) details.append(paragraphs(index));
			});
			details.open = index === openChapter;
			return element('li', '', details);
		});
		dialog.querySelector('#review-title')!.textContent = [cleaned.title || file.name, cleaned.author].filter(Boolean).join(' · ');
		dialog.querySelector('#review-body')!.replaceChildren(
			element('p', `${cleaned.chapters.length} chapters, ${cleaned.text.length.toLocaleString()} characters. Review the report, then add the book or cancel. Open a chapter to skip paragraphs, merge or split chapters.`),
			...(failure ? [Object.assign(element('p', failure), { role: 'alert' })] : []),
			...section(/* @wc-include */ 'Errors', issues(report.errors)),
			...section(/* @wc-include */ 'Warnings', issues(report.warnings)),
			...section('Typed with alternatives', replaced),
			...section(/* @wc-include */ 'Chapters', chapters),
		);
		// The clicked button is gone after a fix, so focus returns to its chapter.
		if (openChapter !== undefined) dialog.querySelectorAll<HTMLElement>('#review-body summary')[Math.min(openChapter, cleaned.chapters.length - 1)]?.focus();
	};
	const apply = async (fix: () => string, chapter: number): Promise<void> => {
		try {
			const fixed = fix();
			const book = await parseBook(fixed);
			const { lintBook } = await import('../book/lint.ts');
			report = await lintBook(book);
			[html, cleaned] = [fixed, book];
			render(chapter);
		}
		catch (error) {
			render(chapter, error instanceof Error ? error.message : String(error));
		}
	};
	render();
	// Escape closes without a button value, which counts as cancel.
	dialog.returnValue = '';
	dialog.showModal();
	return new Promise((resolve) => dialog.addEventListener('close', () => resolve(dialog.returnValue === 'accept' ? { html, cleaned } : undefined), { once: true }));
}
