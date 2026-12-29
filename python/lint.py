"""Validate cleaned books and report unusual text."""

from collections import Counter
import hashlib
import json
from pathlib import Path
import unicodedata

import icu
import regex

from cleaner import MAX_CHAPTER, length


TYPING_MAP = json.loads((Path(__file__).parent.parent / 'src' / 'engine' / 'typing-map.json').read_text())
KEYBOARD_LETTERS = json.loads((Path(__file__).parent.parent / 'src' / 'engine' / 'keyboard-letters.json').read_text())
ACCENT_RANGES = [(0x00c0, 0x024f), (0x0370, 0x04ff), (0x1e00, 0x1fff)]
STROKE_LETTERS = 'øØłŁđĐħĦıŧŦŀĿ'
SYMBOL_CATEGORIES =r'[\p{S}\p{P}\p{C}\p{M}\p{N}]'
COLLATOR = icu.Collator.createInstance(icu.Locale('en_US'))
ERRORS = [
	('astral character', r'[\U00010000-\U0010ffff]'),
	('empty paragraph', r'\n\n|^\n|\n$'),
	('double space', r' {2}'),
	('space next to newline', r' \n|\n '),
	('space at text edge', r'^ | $'),
	('leftover boilerplate', r'Project Gutenberg|Gutenberg(?:-tm|™| Literary| EBook)|\*\*\* ?START|\*\*\* ?END|eBook|http'),
]
WARNINGS = [
	('markup-like character', r'[\[\]{}<>_*#|~]'),
	('number-only paragraph', r'(?im)^(?:\d+|[ivxlcdm]+)\.?$'),
	('all caps run of 4+ words', r'\b\p{Lu}{2,}(?:[\s,;:—-]+\p{Lu}{2,}){3,}\b'),
	('hyphen before space', r'\p{L}- \p{L}'),
	('paragraph over 5000 chars', r'(?m)^.{5001,}$'),
	('paragraph under 3 chars', r'(?m)^.{1,2}$'),
]


def accented_letters():
	"""Same letters as `accentedLetters` in `src/engine/accents.ts`: the accent setting can accept their base letter."""
	letters = set(STROKE_LETTERS)
	for first, last in ACCENT_RANGES:
		for code in range(first, last + 1):
			letter = chr(code)
			base, *marks = unicodedata.normalize('NFD', letter)
			if base != letter and marks and unicodedata.category(base).startswith('L') and all(unicodedata.category(mark).startswith('M') for mark in marks):
				letters.add(letter)
	return letters


ACCENTED_LETTERS = frozenset(accented_letters())


def typable_letters(language):
	"""Letters with a way to type them besides the typing map: the language's keyboard or a base letter for the accent setting."""
	letters = KEYBOARD_LETTERS.get((language or '').split('-')[0].lower(), '')
	return set(letters + letters.upper()) | ACCENTED_LETTERS


def lint_book(book):
	text = book['text']
	typable = typable_letters(book['language'] if 'language' in book else book['article'].get('lang'))
	chapters = book['chapters']
	utf16 = text.encode('utf-16-le', 'surrogatepass')

	def slice_units(start, end):
		return utf16[max(0, start) * 2:end * 2].decode('utf-16-le', 'surrogatepass')

	def issue(rule, hits):
		return [{'rule': rule, 'count': len(hits), 'contexts': [slice_units(at - 30, at + size + 30) for at, size in hits[:3]]}] if hits else []

	def run(rules):
		result = []
		for rule, pattern in rules:
			hits = [(length(text[:match.start()]), length(match[0])) for match in regex.finditer(pattern, text)]
			result.extend(issue(rule, hits))
		return result

	def unmapped(prefix, category, letters=frozenset()):
		found = {}
		pos = 0
		for char in text:
			if (ord(char) > 127 or ord(char) < 32 and char != '\n' or ord(char) == 127) and regex.fullmatch(category, char) and char not in TYPING_MAP and char not in letters:
				entry = found.setdefault(char, {'count': 0, 'contexts': []})
				entry['count'] += 1
				if len(entry['contexts']) < 3:
					entry['contexts'].append(slice_units(pos - 30, pos + length(char) + 30).replace('\n', ' '))
			pos += length(char)
		return [{'rule': f'{prefix} {char} U+{ord(char):04X}', **found[char]} for char in sorted(found, key=COLLATOR.getSortKey)]

	def broken(rule, values):
		return [{'rule': rule, 'count': len(values), 'contexts': values[:3]}] if values else []

	errors = []
	hash_value = hashlib.sha256(text.encode()).hexdigest()
	errors += broken('invariant: textHash', [] if hash_value == book['textHash'] else [f"textHash {book['textHash']} does not match the text"])
	ranges = [] if chapters else ['no chapters']
	for i, chapter in enumerate(chapters):
		start = chapters[i - 1]['end'] + 1 if i else 0
		if chapter['start'] != start or chapter['end'] <= chapter['start'] or (i and slice_units(chapter['start'] - 1, chapter['start']) != '\n'):
			ranges.append(f"{chapter['title']} [{chapter['start']}, {chapter['end']})")
	if chapters and chapters[-1]['end'] != length(text):
		ranges.append(f"last chapter ends at {chapters[-1]['end']}, text at {length(text)}")
	errors += broken('invariant: chapter ranges', ranges)
	if 'marks' in book:
		errors += broken('invariant: split position', [f'split at {pos}' for i, pos in enumerate(book['splits']) if not isinstance(pos, int) or pos <= 0 or pos > length(text) or (pos < length(text) and slice_units(pos, pos + 1) != '\n') or (i and pos <= book['splits'][i - 1])])
		errors += broken('invariant: mark range', [f"{m['type']} [{m['start']}, {m['end']})" for m in book['marks'] if m['type'] not in ('italic', 'bold', 'verse') or m['start'] >= m['end'] or not any(c['start'] <= m['start'] and m['end'] <= c['end'] for c in chapters)])
	errors += run(ERRORS)
	errors += unmapped('unmapped symbol', SYMBOL_CATEGORIES)
	warnings = run(WARNINGS)
	for straight, curly, rule in [('"', '“”', 'straight double quote in a book with curly quotes'), ("'", '‘’', 'straight single quote in a book with curly quotes')]:
		if any(char in text for char in curly):
			warnings += issue(rule, [(length(text[:i]), 1) for i, char in enumerate(text) if char == straight])
	for rule, test in [('chapter under 500 chars', lambda n: n < 500), ('chapter over 60K chars', lambda n: n > MAX_CHAPTER)]:
		warnings += broken(rule, [chapter['title'] for chapter in chapters if test(chapter['end'] - chapter['start'])])
	warnings += unmapped('unmapped letter', r'\p{L}', typable)
	histogram = Counter(text)
	return {'errors': errors, 'warnings': warnings, 'histogram': sorted(([char, count] for char, count in histogram.items()), key=lambda pair: (-pair[1], COLLATOR.getSortKey(pair[0]))), 'chapters': [{'title': c['title'], 'chars': c['end'] - c['start']} for c in chapters]}
