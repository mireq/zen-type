#!/usr/bin/env python3
"""Command-line client of a running review app (`review_app.py`), for batches of books.

Every command calls the app's HTTP API, so the web page shows the same state. See CLEANING.md, "Review app from the command line".
"""

import argparse
import difflib
import json
from pathlib import Path
import re
import sys
import time
import urllib.error
import urllib.request


def call(base, path, body=None):
	"""GET without a body, POST with one; the app accepts POSTs only with its own Origin."""
	data = body if isinstance(body, bytes) or body is None else json.dumps(body).encode()
	request = urllib.request.Request(base + path, data=data, method='GET' if data is None else 'POST', headers={'Origin': base})
	try:
		with urllib.request.urlopen(request, timeout=900) as response:
			return json.loads(response.read())
	except urllib.error.HTTPError as error:
		raise SystemExit(f"{path}: {json.loads(error.read() or b'{}').get('error', error.code)}") from None


def pending(model, state):
	return [item for chapter in model['chapters'] for item in chapter['hunks'] if item['change'] and item['id'] not in state['decisions']]


def status_line(base, book_id):
	book = call(base, f'/api/books/{book_id}')
	agent = call(base, f'/api/books/{book_id}/agent')
	state, model = book['state'], book['model']
	steps = ' '.join(name for name, done in (('split-ok', state['split_checked']), ('polished', state['polished']), ('approved', state['approved']), ('published', bool(state['published']))) if done)
	return f"{book_id}\t{len(model['chapters'])} chapters\t{agent['task']}: {agent['status']}\t{len(pending(model, state))} undecided\t{steps}"


def outline(chapters, limit):
	shown = chapters if len(chapters) <= limit else chapters[:limit - 5] + [None] + chapters[-5:]
	return '\n'.join(f'  … {len(chapters) - limit + 5} more' if chapter is None else f"  {chapter['title']} ({chapter['characters']})" for chapter in shown)


def show_changes(item):
	print(f"## {item['id']} [{', '.join(item['types'])}]")
	for note in item['items']:
		print(f"  note: {note.get('note') or ''} {(note.get('source') or '')[:300]}".rstrip())
	new = item['proposal'] if item['proposal'] != item['base'] else item['original']
	if len(new) == len(item['base']):
		# Same line count: show only the changed words, long paragraphs hide a one-word edit.
		for old_line, new_line in zip(item['base'], new):
			old_words, new_words = old_line.split(' '), new_line.split(' ')
			for tag, old_start, old_end, new_start, new_end in difflib.SequenceMatcher(None, old_words, new_words, autojunk=False).get_opcodes():
				if tag != 'equal':
					print(f"  ~ …{' '.join(old_words[max(0, old_start - 4):old_start])} [-{' '.join(old_words[old_start:old_end])}-]{{+{' '.join(new_words[new_start:new_end])}+}} {' '.join(old_words[old_end:old_end + 4])}…")
		return
	for line in difflib.unified_diff(item['base'], new, lineterm='', n=0):
		if not line.startswith(('---', '+++', '@@')):
			print(f'  {line}')


def main():
	parser = argparse.ArgumentParser(description=__doc__)
	parser.add_argument('--url', default='http://127.0.0.1:8765')
	commands = parser.add_subparsers(dest='command', required=True)
	commands.add_parser('load', help='upload EPUBs; ID defaults to the id the app suggests').add_argument('epubs', nargs='+', metavar='EPUB[=ID]')
	commands.add_parser('status', help='one line per book: chapters, agent, undecided changes, done steps').add_argument('ids', nargs='*')
	chapters = commands.add_parser('chapters', help='current split, structure agent advice and outlines')
	chapters.add_argument('id')
	chapters.add_argument('--limit', type=int, default=40, help='outline lines per mode')
	for name, text in (('structure', 'start the structure agent'), ('review', 'start the review agent'), ('polish', 'start polish')):
		commands.add_parser(name, help=text).add_argument('ids', nargs='+')
	resplit = commands.add_parser('resplit', help='clean again with another split (drops the agent review)')
	resplit.add_argument('id')
	resplit.add_argument('chapters', help='auto, a chapter mode, or selector')
	resplit.add_argument('selector', nargs='?')
	commands.add_parser('split-ok', help='mark the current split as checked').add_argument('ids', nargs='+')
	wait = commands.add_parser('wait', help='wait until no agent of these books runs')
	wait.add_argument('ids', nargs='+')
	wait.add_argument('--every', type=int, default=60, help='seconds between checks')
	changes = commands.add_parser('changes', help='undecided changes as diffs')
	changes.add_argument('id')
	changes.add_argument('--type', help='only changes with this type')
	changes.add_argument('--chapter', type=int)
	changes.add_argument('--limit', type=int, default=50)
	changes.add_argument('--summary', action='store_true', help='group changes by their first note: count, note, first change ids')
	decide = commands.add_parser('decide', help='accept, reject or revise one change')
	decide.add_argument('id')
	decide.add_argument('changes', nargs='+', metavar='CHANGE', help='change ids from `changes`')
	decide.add_argument('--as', dest='decision', required=True, choices=('accepted', 'rejected', 'revised', 'pending'))
	decide.add_argument('--text', help='lines of a revised change')
	decide_type = commands.add_parser('decide-type', help='accept or reject every undecided change of one type')
	decide_type.add_argument('id')
	decide_type.add_argument('type')
	decide_type.add_argument('decision', choices=('accepted', 'rejected'))
	args = parser.parse_args()
	base = args.url.rstrip('/')

	if args.command == 'load':
		for value in args.epubs:
			path, _, book_id = value.partition('=')
			body = Path(path).read_bytes()
			book_id = book_id or call(base, '/api/suggest-id', body)['id']
			print(f"{path}\t{call(base, f'/api/books?id={book_id}', body)['id']}")
	elif args.command == 'status':
		for book_id in args.ids or call(base, '/api/books')['books']:
			print(status_line(base, book_id))
	elif args.command == 'chapters':
		data = call(base, f'/api/books/{args.id}/chapters')
		advice = data['advice']
		print(f"current: {data['mode']}{' ' + data['selector'] if data.get('selector') else ''}")
		print(f"advice: {advice['chapters']}{' ' + advice['selector'] if advice['selector'] else ''}: {advice['reason']}" if advice else 'advice: none')
		if advice and advice['chapters'] == 'selector':
			tried = next((attempt for attempt in advice['attempts'] if attempt['selector'] == advice['selector']), None)
			if tried and 'chapters' in tried['outline']:
				print(f"\n### advised selector: {len(tried['outline']['chapters'])} chapters\n{outline(tried['outline']['chapters'], args.limit)}")
		for mode, result in data['outlines'].items():
			print(f"\n### {mode}: " + (f"error: {result['error']}" if 'error' in result else f"{len(result['chapters'])} chapters\n{outline(result['chapters'], args.limit)}"))
	elif args.command in ('structure', 'review', 'polish'):
		for book_id in args.ids:
			print(book_id, call(base, f"/api/books/{book_id}/{'agent' if args.command == 'review' else args.command}", {}))
	elif args.command == 'resplit':
		print(call(base, f'/api/books/{args.id}/resplit', {'chapters': args.chapters, 'selector': args.selector}))
	elif args.command == 'split-ok':
		for book_id in args.ids:
			call(base, f'/api/books/{book_id}/split-checked', {'checked': True})
			print(book_id, 'split checked')
	elif args.command == 'wait':
		while running := [book_id for book_id in args.ids if call(base, f'/api/books/{book_id}/agent')['status'] == 'running']:
			print(f"{time.strftime('%H:%M')} running: {' '.join(running)}", file=sys.stderr)
			time.sleep(args.every)
		for book_id in args.ids:
			agent = call(base, f'/api/books/{book_id}/agent')
			print(f"{book_id}\t{agent['task']}: {agent['status']}\t{agent.get('summary') or ''}")
	elif args.command == 'changes':
		book = call(base, f'/api/books/{args.id}')
		items = [item for item in pending(book['model'], book['state']) if (not args.type or args.type in item['types']) and (args.chapter is None or item['chapter'] == args.chapter)]
		counts = {}
		for item in items:
			for kind in item['types']:
				counts[kind] = counts.get(kind, 0) + 1
		print(f"{len(items)} undecided: {json.dumps(counts, ensure_ascii=False)}")
		if args.summary:
			groups = {}
			for item in items:
				notes = [note.get('note') or '' for note in item['items'] if not (note.get('note') or '').startswith('Found in')]
				groups.setdefault(re.split(r'[.<]', notes[0] if notes else '')[0][:70], []).append(item['id'])
			for note, ids in sorted(groups.items(), key=lambda group: -len(group[1])):
				print(f"{len(ids):4}  {note}  [{', '.join(ids[:3])}{', …' if len(ids) > 3 else ''}]")
			return
		for item in items[:args.limit]:
			show_changes(item)
	elif args.command == 'decide':
		chapters = {item['id']: item['chapter'] for chapter in call(base, f'/api/books/{args.id}')['model']['chapters'] for item in chapter['hunks']}
		for change in args.changes:
			if change not in chapters:
				raise SystemExit(f'Unknown change {change}')
			call(base, f'/api/books/{args.id}/decision', {'id': change, 'chapter': chapters[change], 'decision': args.decision, 'text': args.text})
			print(change, args.decision)
	elif args.command == 'decide-type':
		result = call(base, f'/api/books/{args.id}/decide-type', {'type': args.type, 'decision': args.decision})
		print(f"applied {result['applied']}", *result['errors'], sep='\n')


if __name__ == '__main__':
	main()
