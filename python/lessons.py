"""Checks the typing lessons in public/lessons (U20): each line uses only chars taught so far.

Run: ./venv/bin/python python/lessons.py
"""
import json
from pathlib import Path
import sys

LESSONS = Path(__file__).resolve().parent.parent / 'public/lessons'


def lesson_problems(language, lessons, read_lesson):
	"""Problems in one language's lesson list; read_lesson returns the text of a file under public/lessons."""
	problems = []
	taught = set()
	for lesson in lessons:
		where = f'{language}: {lesson["file"]}'
		for char in lesson['chars']:
			if len(char) != 1:
				problems.append(f'{where}: "{char}" is not one char')
			if char in taught:
				problems.append(f'{where}: "{char}" taught twice')
		taught |= set(lesson['chars'])
		one, two, three = lesson['stars']
		if not 0 < one < two < three:
			problems.append(f'{where}: stars must rise: {lesson["stars"]}')
		if not 0 < lesson['maxErrorRate'] < 1:
			problems.append(f'{where}: maxErrorRate must be between 0 and 1')
		lines = [line for line in read_lesson(lesson['file']).split('\n') if line]
		if not lines:
			problems.append(f'{where}: no lines')
		for number, line in enumerate(lines, 1):
			bad = sorted(set(line) - taught)
			if bad:
				problems.append(f'{where}:{number}: chars not taught yet: {" ".join(json.dumps(char, ensure_ascii=False) for char in bad)}')
			if line != line.strip() or '  ' in line:
				problems.append(f'{where}:{number}: extra spaces')
		text = ' '.join(lines)
		for char in lesson['chars']:
			if char not in text:
				problems.append(f'{where}: new char {json.dumps(char)} never typed')
	return problems


def main():
	languages = sorted(path.name for path in LESSONS.iterdir() if path.is_dir())
	problems = []
	for language in languages:
		index = json.loads((LESSONS / language / 'index.json').read_text(encoding='utf-8'))
		problems += lesson_problems(language, index['lessons'], lambda file: (LESSONS / file).read_text(encoding='utf-8'))
		listed = {lesson['file'] for lesson in index['lessons']}
		problems += [f'{language}: {path.name} is not in index.json' for path in sorted((LESSONS / language).glob('*.txt')) if f'{language}/{path.name}' not in listed]
	for problem in problems:
		print(problem)
	print(f'{len(problems)} problems' if problems else f'lessons ok: {", ".join(languages)}')
	return 1 if problems else 0


if __name__ == '__main__':
	sys.exit(main())
