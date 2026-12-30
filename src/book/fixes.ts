import { articleHeader, sectionHtml, type ReaderBook } from './html.ts';

// Fixes run before the upload is saved, so no progress needs a remap (B10.3). Paragraph indexes count text lines, not scene breaks.
type FixBook = Pick<ReaderBook, 'language' | 'title' | 'author' | 'text' | 'chapters'>;
interface Section {
	title: string;
	metadataTitle: boolean;
	lines: string[];
}

const sceneBreak = '<hr>';

function sections(book: FixBook): Section[] {
	return book.chapters.map(({ title, metadataTitle, html }) => ({ title, metadataTitle, lines: html.split('\n') }));
}

function lineIndex(section: Section, paragraph: number): number {
	let count = -1;
	const index = section.lines.findIndex((line) => line !== sceneBreak && ++count === paragraph);
	if (index < 0) throw new Error('No such paragraph');
	return index;
}

/** A scene break needs text on both sides, so breaks at a chapter edge or next to another break go. */
function tidy(lines: string[]): string[] {
	const kept = lines.filter((line, i) => line !== sceneBreak || (i > 0 && lines[i - 1] !== sceneBreak));
	while (kept[0] === sceneBreak) kept.shift();
	while (kept.at(-1) === sceneBreak) kept.pop();
	return kept;
}

function render(book: FixBook, chapters: Section[]): string {
	const kept = chapters.map((chapter) => ({ ...chapter, lines: tidy(chapter.lines) })).filter((chapter) => chapter.lines.length);
	return [articleHeader(book), ...kept.map((chapter) => sectionHtml({ ...chapter, html: chapter.lines.join('\n') })), '</article>', ''].join('\n');
}

export function skipParagraph(book: FixBook, chapter: number, paragraph: number): string {
	const chapters = sections(book);
	const section = chapters[chapter]!;
	section.lines.splice(lineIndex(section, paragraph), 1);
	return render(book, chapters);
}

export function mergeWithNext(book: FixBook, chapter: number): string {
	const chapters = sections(book);
	const [first, second] = chapters.slice(chapter, chapter + 2);
	if (!first || !second) throw new Error('No next chapter');
	chapters.splice(chapter, 2, { ...first, lines: [...first.lines, ...second.lines] });
	return render(book, chapters);
}

export function splitAt(book: FixBook, chapter: number, paragraph: number): string {
	const chapters = sections(book);
	const section = chapters[chapter]!;
	const index = lineIndex(section, paragraph);
	if (!section.lines.slice(0, index).some((line) => line !== sceneBreak)) throw new Error('Nothing before the paragraph');
	const { start, end } = book.chapters[chapter]!;
	const text = book.text.slice(start, end).split('\n')[paragraph]!;
	const heading = /^<h[1-6]>/.test(section.lines[index]!);
	const excerpt = text.length > 40 ? `${text.slice(0, 40).replace(/\s+\S*$/, '')}…` : text;
	chapters.splice(chapter, 1, { ...section, lines: section.lines.slice(0, index) }, { title: heading ? text : excerpt, metadataTitle: !heading, lines: section.lines.slice(index) });
	return render(book, chapters);
}
