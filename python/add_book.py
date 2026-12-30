#!/usr/bin/env python3
import argparse
import io
import json
from pathlib import Path
import re
import shlex
import shutil
import subprocess
import sys

from PIL import Image

from book_html import parse_book
from cleaner import CHAPTER_MODES, MAX_CHAPTER, clean_epub, epub_cover, length
from cleaner_cli import clean
from refine import apply_html_review, export_html_review, merge_review, read_json, write_json


ROOT = Path(__file__).resolve().parents[1]
GROUP_CHARS = 100_000
OUTLINE_LINES = 60
# Cheaper than the codex config default to save credits; subagents only compare chapter text with the source, so they get the cheapest model.
AGENT_MODEL = 'gpt-6.2-sol'
SUBAGENT_MODEL = 'gpt-6-luna'
STRUCTURE_OPTIONS = ('-m', AGENT_MODEL, '-c', 'model_reasoning_effort="low"')
# The structure agent's pick: {"chapters": "auto", a chapter mode or "selector", "selector": "<CSS>" for "selector", "reason": "..."}.
STRUCTURE = 'structure.json'
# Every split the structure agent tested with try_split.py, with its outline and failed code checks.
STRUCTURE_ATTEMPTS = 'structure-attempts.json'
MAX_ATTEMPTS = 3
# Share of the widest mode's text a split must keep; less means the first chapter start comes late or chapters lose text.
COVERAGE = 0.9
# Title suffix of a chapter cut into size parts; `sizeCut` in `review_app.html` matches the same.
SIZE_CUT = re.compile(r'\(\d+/\d+\)$')
# Library thumbnail bounds; `coverSize` and `coverQuality` in `src/book/cover.ts` hold the same values.
COVER_SIZE = (400, 600)
COVER_QUALITY = 85


def write_cover(epub, output):
	"""Write the EPUB cover as a JPEG within COVER_SIZE; return False when the EPUB has no readable raster cover."""
	data = epub_cover(epub)
	if data is None:
		return False
	try:
		image = Image.open(io.BytesIO(data))
		image.thumbnail(COVER_SIZE)
	except OSError:
		# Unknown format (such as SVG) or a broken file: the library falls back to a generated cover.
		return False
	# JPEG has no alpha; transparent areas become white.
	flat = Image.new('RGB', image.size, 'white')
	image = image.convert('RGBA')
	flat.paste(image, mask=image)
	flat.save(output, 'JPEG', quality=COVER_QUALITY)
	return True


def book_directory(book_id):
	if not re.fullmatch(r'[a-z0-9][a-z0-9-]*', book_id):
		raise ValueError('Book id must be lowercase letters, digits and dashes')
	return ROOT / 'fixtures' / 'books' / book_id


def book_options(directory):
	"""Cleaner options of a work directory: its own override from a re-split, else the project override."""
	for path in (directory / 'override.json', ROOT / 'overrides' / f'{directory.name}.json'):
		if path.exists():
			return read_json(path)
	return {}


def split_options(options, chapters, selector=None):
	"""Cleaner options with the chapter split replaced: 'auto', a chapter mode, or 'selector' with a CSS selector of chapter starts."""
	options = {key: value for key, value in options.items() if key not in ('chapters', 'chapterSelector')}
	if chapters == 'selector':
		if not isinstance(selector, str) or not selector.strip():
			raise ValueError('Chapter mode selector needs a CSS selector')
		return options | {'chapterSelector': selector.strip()}
	if chapters not in ('auto', *CHAPTER_MODES):
		raise ValueError(f"Chapter mode must be one of auto, selector, {', '.join(CHAPTER_MODES)}")
	return options | ({} if chapters == 'auto' else {'chapters': chapters})


def outline(epub, options):
	"""Chapter titles and sizes of one split, or the cleaner error."""
	try:
		book = parse_book(clean_epub(epub, options))
	except ValueError as error:
		return {'error': str(error)}
	return {'chapters': [{'title': chapter['title'], 'characters': chapter['end'] - chapter['start']} for chapter in book['chapters']]}


def chapter_outlines(epub, options):
	"""Chapter titles and sizes for automatic detection, every forced mode and the override's selector, so a wrong split shows before the review."""
	result = {mode: outline(epub, split_options(options, mode)) for mode in ('auto', *CHAPTER_MODES)}
	if options.get('chapterSelector'):
		result['selector'] = outline(epub, options)
	return result


def outlines(directory, cleaned=False):
	"""The chapter mode in use and the outline of every mode.

	Work directories from before outlines get them on first use, with mode None: an older cleaner split them, so no mode may match.
	"""
	path = directory / 'outlines.json'
	if not path.exists():
		options = book_options(directory)
		mode = 'selector' if options.get('chapterSelector') else options.get('chapters', 'auto')
		write_json(path, {'mode': mode if cleaned else None, 'selector': options.get('chapterSelector'), 'outlines': chapter_outlines(directory / 'book.epub', options)})
	return read_json(path)


def structure_advice(directory):
	"""The structure agent's suggestion, or None when there is no valid one."""
	path = directory / STRUCTURE
	try:
		advice = read_json(path) if path.exists() else None
	except ValueError:
		return None
	if not isinstance(advice, dict) or not isinstance(advice.get('reason'), str):
		return None
	try:
		split_options({}, advice.get('chapters'), advice.get('selector'))
	except ValueError:
		return None
	selector = advice['selector'].strip() if advice['chapters'] == 'selector' else None
	attempts = structure_attempts(directory)
	# The agent must have tested its pick with try_split.py.
	if not any((attempt['chapters'], attempt['selector']) == (advice['chapters'], selector) for attempt in attempts):
		return None
	return {'chapters': advice['chapters'], 'selector': selector, 'reason': advice['reason'], 'attempts': attempts}


def structure_attempts(directory):
	path = directory / STRUCTURE_ATTEMPTS
	try:
		attempts = read_json(path) if path.exists() else []
	except ValueError:
		return []
	return attempts if isinstance(attempts, list) else []


def split_problems(result, widest):
	"""Code checks of one split outline; the agent still judges the titles itself."""
	if 'error' in result:
		return [result['error']]
	chapters = result['chapters']
	problems = []
	if len(chapters) < 2:
		problems.append('Fewer than 2 chapters.')
	cut = [chapter['title'] for chapter in chapters if SIZE_CUT.search(chapter['title'])]
	if cut:
		problems.append(f'{len(cut)} chapters are cut by size (over {MAX_CHAPTER} characters), first: {cut[0]!r}.')
	empty = sum(1 for chapter in chapters if not chapter['title'].strip())
	if empty:
		problems.append(f'{empty} chapters have no title.')
	titles = [chapter['title'] for chapter in chapters if chapter['title'].strip() and not SIZE_CUT.search(chapter['title'])]
	repeated = sorted({title for title in titles if titles.count(title) > 1})
	if repeated:
		problems.append(f"Repeated titles: {', '.join(json.dumps(title, ensure_ascii=False) for title in repeated[:5])}.")
	total = sum(chapter['characters'] for chapter in chapters)
	if widest and total < COVERAGE * widest:
		problems.append(f'Chapters hold {total} characters, {round(100 * total / widest)}% of the {widest} the widest mode keeps; text before the first chapter start is dropped.')
	return problems


def try_split(directory, chapters, selector=None):
	"""Run one structure agent attempt: split the book, check it, record it; return the report the agent reads."""
	attempts = structure_attempts(directory)
	if len(attempts) >= MAX_ATTEMPTS:
		raise ValueError(f'All {MAX_ATTEMPTS} attempts are used; write {STRUCTURE} with the best split you tried.')
	options = split_options(book_options(directory), chapters, selector)
	result = outline(directory / 'book.epub', options)
	widest = max((sum(chapter['characters'] for chapter in item['chapters']) for item in outlines(directory)['outlines'].values() if 'chapters' in item), default=0)
	problems = split_problems(result, widest)
	attempts.append({'chapters': chapters, 'selector': options.get('chapterSelector'), 'outline': result, 'problems': problems})
	(directory / STRUCTURE_ATTEMPTS).write_text(json.dumps(attempts, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
	rule = f'selector {options["chapterSelector"]!r}' if chapters == 'selector' else f'mode {chapters}'
	body = f"No chapters: {result['error']}" if 'error' in result else outline_lines(result['chapters'])
	checks = '\n'.join(f'- {problem}' for problem in problems) if problems else '- none failed'
	left = MAX_ATTEMPTS - len(attempts)
	ending = f"{left} attempt{'s' if left > 1 else ''} left." if left else f'This was the last attempt: write {STRUCTURE} now with the best split you tried.'
	return f"Attempt {len(attempts)} of {MAX_ATTEMPTS}: {rule}, {len(result.get('chapters', []))} chapters\n\n{body}\n\nCode checks:\n{checks}\n\n{ending}"


def resplit(book_id, chapters, selector=None):
	"""Clean the book again with another chapter split; the old split's agent review and decisions are dropped."""
	split_options({}, chapters, selector)
	directory = book_directory(book_id)
	backup = directory.with_name(f'.{book_id}.resplit')
	shutil.rmtree(backup, ignore_errors=True)
	directory.rename(backup)
	try:
		prepare(backup / 'book.epub', book_id, chapters, selector)
	except BaseException:
		# A failed clean must not lose the old split and its review.
		shutil.rmtree(directory, ignore_errors=True)
		backup.rename(directory)
		raise
	shutil.rmtree(backup)
	return directory


def prepare(input_path, book_id, chapters=None, selector=None):
	"""Clean the EPUB into a new work directory and write everything the review agent reads; return the directory.

	`chapters` ('auto', a cleaner chapter mode, or 'selector' with `selector`) replaces the chapter split of the project override in a work-directory copy.
	"""
	directory = book_directory(book_id)
	if directory.exists():
		raise ValueError(f'{directory} exists; remove it or pass another --id')
	(directory / 'proposals').mkdir(parents=True)
	(directory / 'accepted').mkdir()
	epub = directory / 'book.epub'
	shutil.copyfile(input_path, epub)
	# Published next to the book as public/books/<id>.jpg.
	cover = directory / f'{book_id}.jpg'
	write_cover(epub, cover)

	override = ROOT / 'overrides' / f'{book_id}.json'
	if chapters is not None:
		options = read_json(override) if override.exists() else {}
		if not isinstance(options, dict):
			raise ValueError(f'{override} must hold a JSON object')
		options = split_options(options, chapters, selector)
		override = directory / 'override.json'
		write_json(override, options)
	# Review can fix cleaner lint errors; the final book is linted again.
	# Collect the chapter source markup during the same pass that validates the override and writes the book.
	sources = []
	clean(epub, directory, override if override.exists() else None, sources)
	outlines(directory, cleaned=True)
	book = (directory / 'book.html').read_text(encoding='utf-8')
	review = export_html_review(book, str(epub))
	write_json(directory / 'review.json', review)
	print(f"Wrote {directory / 'review.json'}")
	(directory / 'chapters').mkdir()
	for index, source in enumerate(sources):
		(directory / 'chapters' / f'chapter-{index}.html').write_text(source, encoding='utf-8')
	groups = []
	size = GROUP_CHARS + 1
	for chapter in review['chapters']:
		if size + length(chapter['html']) > GROUP_CHARS:
			groups.append([])
			size = 0
		groups[-1].append(chapter['index'])
		size += length(chapter['html'])
	prompt = (ROOT / 'scripts' / 'review-prompt.md').read_text(encoding='utf-8')
	prompt = prompt.replace('{{groups}}', ', '.join(json.dumps(group) for group in groups)).replace('{{count}}', str(len(review['chapters']))).replace('{{subagent_model}}', SUBAGENT_MODEL)
	(directory / 'PROMPT.md').write_text(prompt, encoding='utf-8')
	return directory


def run_agent(directory, output=None, prompt='PROMPT.md', options=('-m', AGENT_MODEL)):
	subprocess.run(['codex', 'exec', '--skip-git-repo-check', '-s', 'workspace-write', *options, '-C', str(directory), f'Read {prompt} in the working directory and do the task it describes.'], stdin=subprocess.DEVNULL, stdout=output, stderr=output, check=True)


def outline_lines(chapters):
	# shortcut: long outlines show only their start and end, enough to see the pattern; upgrade if the agent misjudges books with uneven structure.
	shown = chapters if len(chapters) <= OUTLINE_LINES else chapters[:OUTLINE_LINES - 10] + [None] + chapters[-10:]
	return '\n'.join(f'- … {len(chapters) - OUTLINE_LINES + 10} more' if chapter is None else f"- {json.dumps(chapter['title'], ensure_ascii=False)} ({chapter['characters']} characters)" for chapter in shown)


def run_structure_agent(directory, output=None):
	"""Let the agent compare each chapter mode with the source structure and write its pick to STRUCTURE."""
	data = outlines(directory)
	sections = []
	for mode, outline in data['outlines'].items():
		body = f"No chapters: {outline['error']}" if 'error' in outline else outline_lines(outline['chapters'])
		sections.append(f"### {mode}: {len(outline.get('chapters', []))} chapters\n\n{body}")
	prompt = (ROOT / 'scripts' / 'structure-prompt.md').read_text(encoding='utf-8')
	current = f"`{data['mode']}`" if data['mode'] else 'an older cleaner version, whose split may match no mode'
	if data['mode'] == 'selector':
		current = f"selector `{data['selector']}`"
	command = f"{shlex.quote(sys.executable)} {shlex.quote(str(Path(__file__).with_name('try_split.py')))}"
	prompt = prompt.replace('{{mode}}', current).replace('{{max}}', str(MAX_CHAPTER)).replace('{{attempts}}', str(MAX_ATTEMPTS)).replace('{{try}}', command).replace('{{outlines}}', '\n\n'.join(sections))
	(directory / 'STRUCTURE.md').write_text(prompt, encoding='utf-8')
	(directory / STRUCTURE).unlink(missing_ok=True)
	(directory / STRUCTURE_ATTEMPTS).unlink(missing_ok=True)
	run_agent(directory, output, 'STRUCTURE.md', STRUCTURE_OPTIONS)


def main():
	parser = argparse.ArgumentParser()
	parser.add_argument('input')
	parser.add_argument('--id')
	parser.add_argument('--chapters', choices=('auto', *CHAPTER_MODES), help='Force how the book splits into chapters; see outlines.json of an earlier run')
	args = parser.parse_args()
	book_id = args.id if args.id is not None else Path(args.input).stem
	directory = prepare(args.input, book_id, args.chapters)
	cover = directory / f'{book_id}.jpg'
	has_cover = cover.exists()
	book = (directory / 'book.html').read_text(encoding='utf-8')
	review = read_json(directory / 'review.json')
	run_agent(directory)
	accepted = list((directory / 'accepted').glob('*.json'))
	if len(accepted) != len(review['chapters']):
		raise ValueError(f"Expected {len(review['chapters'])} accepted proposal files, found {len(accepted)}; see {directory}")
	proposals = [json.loads(path.read_text(encoding='utf-8')) for path in accepted]
	indexes = [proposal.get('index') for proposal in proposals]
	if any(type(index) is not int for index in indexes) or sorted(indexes) != list(range(len(review['chapters']))):
		raise ValueError(f'Accepted proposals must cover every chapter exactly once; see {directory}')
	merged = merge_review(review, directory / 'accepted')
	write_json(directory / 'review-merged.json', merged)
	print(f"Wrote {directory / 'review-merged.json'}")
	issues = []
	for proposal in proposals:
		issues.extend({'chapter': proposal['index'], **issue} for issue in proposal.get('issues', []))
	(directory / 'issues.json').write_text(json.dumps(issues, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
	try:
		apply_html_review(book, merged, directory / f'{book_id}.html')
	except Exception as error:
		print(error, file=sys.stderr)
		print(f'Not ready: fix the errors above with an override or edits, then rerun with a new --id. Work files: {directory}', file=sys.stderr)
		return 1
	print(f'Result: {directory / (book_id + ".html")}')
	print(f'Cover: {cover if has_cover else "none in the EPUB"}')
	print(f"Open issues: {len(issues)} in {directory / 'issues.json'}")
	return 0


if __name__ == '__main__':
	try:
		sys.exit(main())
	except (OSError, ValueError, subprocess.CalledProcessError) as error:
		print(error, file=sys.stderr)
		sys.exit(1)
