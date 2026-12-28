#!/usr/bin/env python3
"""Polish a reviewed book: rule-based typography fixes; codex checks only the uncertain ones; results land in the review as decided changes.

Usage: ./venv/bin/python python/polish.py <book id or work directory> [--dry-run] [--model NAME]
"""

import argparse
import html
import json
from pathlib import Path
import re
import sys

import add_book
import review_app

REPORT = 'polish.json'
PROMPT = 'POLISH.md'
VERDICTS = 'polish-verdicts.json'
# Visible characters of a book HTML line skip tags and entities.
MARKUP = re.compile(r'<[^>]*>|&#?\w+;')
OPENING = set('([{—–-/“‘')
CONTEXT = 60
# A modified spot stays a typography fix, never a rewrite.
MAX_REPLACEMENT = 4


def visible_units(line):
	"""Visible characters of one HTML line as (offset, raw markup, character); the serializer writes some quotes as `&quot;`."""
	units, at = [], 0
	for match in MARKUP.finditer(line):
		units += [(offset, line[offset], line[offset]) for offset in range(at, match.start())]
		if match[0].startswith('&'):
			units.append((match.start(), match[0], html.unescape(match[0])))
		at = match.end()
	return units + [(offset, line[offset], line[offset]) for offset in range(at, len(line))]


def balanced(quotes):
	"""Whether double quotes alternate open, close, starting with open; a quote may stay open into the next paragraph."""
	return all(quote == ('“' if index % 2 == 0 else '”') for index, quote in enumerate(quotes))


def line_spots(line, curly):
	"""Candidate fixes of one HTML line as [offset, old, new, rule, certain, context]."""
	units = visible_units(line)
	text = ''.join(char for *_, char in units)
	spots, doubles = [], []
	for index, char in enumerate(text):
		before = text[index - 1] if index else ''
		after = text[index + 1] if index + 1 < len(text) else ''
		new = certain = None
		if char == '"' and curly['"']:
			new = '“' if not before or before.isspace() or before in OPENING else '”'
			rule = 'straight double quote'
		elif char == "'" and curly["'"]:
			rule = 'straight single quote'
			if before.isalnum() or before in set('.,!?;:—…'):
				new, certain = '’', bool(before)
			else:
				# 'tis and 'em take an apostrophe, a quotation an opening quote: codex decides.
				new, certain = ('‘' if after.isalnum() else '’'), False
		elif char == '-' and before.isalpha() and after == ' ' and text[index + 2:index + 3].isalpha() and units[index + 1][0] == units[index][0] + 1:
			# Line-break damage (`Fu- chaio`) or a suspended hyphen (`hind- and fore-legs`): codex decides.
			new, certain, rule = '-', False, 'hyphen before space'
		if new is None:
			if char in '“”':
				doubles.append(char)
			continue
		if rule == 'straight double quote':
			doubles.append(new)
		old = '- ' if rule == 'hyphen before space' else units[index][1]
		shown = '- ' if rule == 'hyphen before space' else char
		context = f"{text[max(0, index - CONTEXT):index]}⟦{shown}→{new}⟧{text[index + len(shown):index + len(shown) + CONTEXT]}"
		spots.append([units[index][0], old, new, rule, certain, context])
	for spot in spots:
		if spot[3] == 'straight double quote':
			spot[4] = balanced(doubles)
	return spots


def apply_spots(line, spots):
	for offset, old, new in sorted(spots, reverse=True):
		line = line[:offset] + new + line[offset + len(old):]
	return line


def chapter_markup(chapter, proposal):
	"""Chapter HTML after the agent edits that already apply, as `chapter_hunks` builds it."""
	markup = '\n'.join(chapter['base'])
	for edit in proposal.get('edits', []) if isinstance(proposal.get('edits'), list) else []:
		if isinstance(edit, dict) and isinstance(edit.get('find'), str) and edit['find'] and isinstance(edit.get('replace'), str) and markup.count(edit['find']) == 1:
			markup = markup.replace(edit['find'], edit['replace'], 1)
	return markup


def candidates(directory, model, rejected):
	"""Fix spots on lines no change hunk covers, so earlier decisions stay valid; spots codex rejected before are skipped."""
	text = ''.join(chapter['text'] for chapter in model['chapters'])
	curly = {'"': any(char in text for char in '“”'), "'": any(char in text for char in '‘’')}
	found = []
	for chapter in model['chapters']:
		# Neighbour lines too: the diff merges an edit next to a change into that change's hunk, which drops its decision.
		covered = {line for item in chapter['hunks'] if item['change'] for line in range(item['start'] - 1, item['end'] + 1)}
		for number, line in enumerate(chapter['base']):
			if number in covered:
				continue
			for offset, old, new, rule, certain, context in line_spots(line, curly):
				identity = f"{chapter['index']}:{number}:{offset}"
				if rejected.get(identity) == review_app.fingerprint(line):
					continue
				found.append({'id': identity, 'chapter': chapter['index'], 'line': number, 'offset': offset, 'old': old, 'new': new, 'rule': rule, 'certain': certain, 'context': context})
	return found


def ask_codex(directory, spots, model_name):
	"""One codex call for all uncertain spots, low reasoning effort and no subagents, to keep tokens down."""
	listing = '\n'.join(json.dumps({'id': spot['id'], 'rule': spot['rule'], 'context': spot['context']}, ensure_ascii=False) for spot in spots)
	(directory / PROMPT).write_text(f"""# Typography check

Each line below is one proposed fix in a published book. `⟦old→new⟧` marks the spot; the text around it is the book text.
Decide each fix from the context alone. Do not open other files, run commands or spawn subagents.

- `approve`: the proposed character is right.
- `reject`: keep the old text.
- `modify`: another replacement for the marked spot is right; give it in `replacement` (at most {MAX_REPLACEMENT} characters, the spot only).

Rules: curly quotes open (“ ‘) before a quotation and close (” ’) after it. An apostrophe is always ’, also at a word start ('tis → ’tis).
A hyphen before a space is damage from a line break (`Fu- chaio` → `Fu-chaio`), unless it is a suspended hyphen (`hind- and fore-legs`, keep it: reject).

An unpaired quote that should go is not yours to remove: reject it.

Write `{VERDICTS}` in the working directory: a JSON array with exactly {len(spots)} objects, one per fix, `{{"id": "...", "verdict": "approve|reject|modify", "replacement": "...", "reason": "a few words"}}`. Reply only "done".

## Fixes

{listing}
""", encoding='utf-8')
	(directory / VERDICTS).unlink(missing_ok=True)
	options = ['-c', 'model_reasoning_effort="low"'] + (['-m', model_name] if model_name else [])
	with open(directory / 'agent.log', 'a', encoding='utf-8') as log:
		add_book.run_agent(directory, log, PROMPT, options)
	try:
		verdicts = json.loads((directory / VERDICTS).read_text(encoding='utf-8'))
	except (OSError, ValueError):
		return {}
	return {item['id']: item for item in verdicts if isinstance(item, dict) and isinstance(item.get('id'), str)} if isinstance(verdicts, list) else {}


def judge(spot, verdict):
	"""Replacement codex chose for a spot, or None to keep the old text; invalid answers keep the old text."""
	choice = verdict.get('verdict') if verdict else None
	if choice == 'approve':
		return spot['new']
	replacement = verdict.get('replacement') if verdict else None
	if choice == 'modify' and isinstance(replacement, str) and 0 < len(replacement) <= MAX_REPLACEMENT and not re.search(r'[<>&\n]', replacement) and not any(char.isalnum() for char in replacement):
		return replacement
	return None


def polish(directory, dry_run=False, model_name=None):
	model = review_app.model_for(directory)
	state = review_app.read_state(directory, model)
	if state['approved'] and not dry_run:
		raise ValueError('The book is approved; withdraw the approval to polish it')
	report_path = directory / REPORT
	previous = json.loads(report_path.read_text(encoding='utf-8')) if report_path.exists() else {}
	rejected = previous.get('rejected', {})
	spots = candidates(directory, model, rejected)
	uncertain = [spot for spot in spots if not spot['certain']]
	report = {'certain': len(spots) - len(uncertain), 'asked': len(uncertain), 'approved': 0, 'modified': 0, 'rejected': rejected, 'unanswered': [], 'skipped': [], 'accepted hunks': 0, 'pending hunks': []}
	if dry_run:
		return report, spots
	verdicts = ask_codex(directory, uncertain, model_name) if uncertain else {}
	chosen = {}
	for spot in spots:
		replacement, reason = spot['new'], spot['rule']
		if not spot['certain']:
			verdict = verdicts.get(spot['id'])
			if verdict is None:
				report['unanswered'].append(spot['id'])
				continue
			replacement = judge(spot, verdict)
			if replacement is None:
				rejected[spot['id']] = review_app.fingerprint(model['chapters'][spot['chapter']]['base'][spot['line']])
				continue
			report['modified' if replacement != spot['new'] else 'approved'] += 1
			reason = f"{spot['rule']}, codex: {verdict.get('reason') or verdict.get('verdict')}"
		chosen.setdefault((spot['chapter'], spot['line']), []).append((spot['offset'], spot['old'], replacement, reason))
	proposals = review_app.read_proposals(directory)
	touched = set()
	for chapter in model['chapters']:
		lines = sorted(line for index, line in chosen if index == chapter['index'])
		if not lines:
			continue
		proposal = proposals.get(chapter['index'])
		if proposal is None:
			report['skipped'] += [f"{chapter['index']}:{line}: chapter has no agent review" for line in lines]
			continue
		markup = chapter_markup(chapter, proposal)
		edits = []
		for number in lines:
			line = chapter['base'][number]
			fixes = chosen[(chapter['index'], number)]
			if markup.count(line) != 1:
				report['skipped'].append(f"{chapter['index']}:{number}: line text is not unique in the chapter")
				continue
			reasons = sorted({reason for *_, reason in fixes})
			edits.append({'find': line, 'replace': apply_spots(line, [fix[:3] for fix in fixes]), 'reason': f"Polish: {'; '.join(reasons)}", 'kind': 'polish'})
		if edits:
			proposal['edits'] = [*(proposal.get('edits') or []), *edits]
			(directory / 'accepted' / f"chapter-{chapter['index']}.json").write_text(json.dumps(proposal, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
			touched.add(chapter['index'])
	report['rejected'] = rejected
	report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
	if touched:
		model = review_app.model_for(directory)
		state = review_app.read_state(directory, model)
		for index in sorted(touched):
			chapter = model['chapters'][index]
			polished = [item for item in chapter['hunks'] if 'polish edit' in item['types'] and item['id'] not in state['decisions']]
			targets = [item for item in polished if not review_app.CHANGE_TYPES.difference({'polish edit'}).intersection(item['types'])]
			# A fix diffed together with a neighbouring agent change needs the reviewer's decision on both.
			report['pending hunks'] += [f"{item['id']}: shares lines with another change" for item in polished if item not in targets]
			trial = {**state, 'decisions': {**state['decisions'], **{item['id']: {'decision': 'accepted', 'fingerprint': item['fingerprint'], 'by': 'polish'} for item in targets}}}
			try:
				review_app.validate_chapter(chapter, trial)
			except ValueError as error:
				report['pending hunks'] += [f"{item['id']}: {error}" for item in targets]
				continue
			state = trial
			report['accepted hunks'] += len(targets)
		review_app.write_state(directory, state)
		report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
	return report, spots


def summary(report):
	pending = len(report['pending hunks']) + len(report['skipped'])
	return (f"Polish: {report['certain']} rule fixes; codex checked {report['asked']}: {report['approved']} approved, {report['modified']} modified, "
		f"{report['asked'] - report['approved'] - report['modified'] - len(report['unanswered'])} rejected, {len(report['unanswered'])} unanswered. "
		f"{report['accepted hunks']} changes accepted{f', {pending} left for review (see {REPORT})' if pending else ''}.")


def main():
	parser = argparse.ArgumentParser()
	parser.add_argument('book', help='book id under fixtures/books/, or a work directory')
	parser.add_argument('--dry-run', action='store_true', help='count the fixes, do not ask codex or write anything')
	parser.add_argument('--model', help='codex model; default from the codex config')
	args = parser.parse_args()
	directory = Path(args.book) if '/' in args.book else add_book.book_directory(args.book)
	if not (directory / 'book.html').is_file():
		sys.exit(f'{directory} is not a review work directory')
	report, spots = polish(directory, args.dry_run, args.model)
	if args.dry_run:
		for spot in spots:
			if not spot['certain']:
				print(f"{spot['id']} {spot['rule']}: {spot['context']}")
	print(summary(report))


if __name__ == '__main__':
	main()
