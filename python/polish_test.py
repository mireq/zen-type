import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from zipfile import ZipFile

import add_book
import polish
import review_app


ROOT = Path(__file__).resolve().parents[1]
PAGE = '<html><body><h2>Chapter I</h2><p>He said, “Go.” Then "Stay," she said.</p><p>Mei Yao- Chen and North- West.</p><p>Plain.</p><p>Page 7</p><h2>Chapter II</h2><p>“More” story.</p></body></html>'
CURLY = {'"': True, "'": True}


class PolishTest(unittest.TestCase):
	def setUp(self):
		temporary = tempfile.TemporaryDirectory()
		self.addCleanup(temporary.cleanup)
		self.root = Path(temporary.name)
		(self.root / 'src' / 'engine').mkdir(parents=True)
		(self.root / 'scripts').mkdir()
		for name in ('typing-map.json', 'keyboard-letters.json'):
			(self.root / 'src' / 'engine' / name).symlink_to(ROOT / 'src' / 'engine' / name)
		(self.root / 'scripts' / 'review-prompt.md').symlink_to(ROOT / 'scripts' / 'review-prompt.md')
		epub = self.root / 'source.epub'
		with ZipFile(epub, 'w') as archive:
			archive.writestr('META-INF/container.xml', '<container><rootfile full-path="book.opf"/></container>')
			archive.writestr('book.opf', '<package><metadata><title>Book</title></metadata><manifest><item id="p" href="p.xhtml"/></manifest><spine><itemref idref="p"/></spine></package>')
			archive.writestr('p.xhtml', PAGE)
		patcher = patch.object(add_book, 'ROOT', self.root)
		patcher.start()
		self.addCleanup(patcher.stop)
		self.directory = add_book.prepare(epub, 'book')
		for index in (0, 1):
			edits = [{'find': '\n<p>Page 7</p>', 'replace': '', 'reason': 'Page number'}] if index == 0 else []
			(self.directory / 'accepted' / f'chapter-{index}.json').write_text(json.dumps({'index': index, 'edits': edits, 'issues': []}))

	def test_line_spots(self):
		spots = polish.line_spots('<p>He said, “Go.” Then &quot;Stay,&quot; it&quot;s <em>x</em>\'s \'tis.</p>', CURLY)
		self.assertEqual([(old, new, certain) for _, old, new, _, certain, _ in spots], [('&quot;', '“', False), ('&quot;', '”', False), ('&quot;', '”', False), ("'", '’', True), ("'", '‘', False)])
		balanced = polish.line_spots('<p>Then "Stay," she said, "go</p>', CURLY)
		self.assertEqual([(new, certain) for _, _, new, _, certain, _ in balanced], [('“', True), ('”', True), ('“', True)])
		hyphen = polish.line_spots('<p>Fu- chaio</p>', CURLY)
		self.assertEqual([(old, new, certain) for _, old, new, _, certain, _ in hyphen], [('- ', '-', False)])
		self.assertEqual(polish.apply_spots('<p>Fu- chaio</p>', [(hyphen[0][0], '- ', '-')]), '<p>Fu-chaio</p>')

	def test_polish_applies_certain_fixes_and_codex_verdicts(self):
		def codex(directory, output, prompt, options):
			fixes = [json.loads(line) for line in (directory / prompt).read_text(encoding='utf-8').split('## Fixes')[1].strip().split('\n')]
			verdicts = [{'id': fix['id'], 'verdict': 'reject' if '⟦- →-⟧West' in fix['context'] else 'approve', 'reason': 'test'} for fix in fixes]
			(directory / polish.VERDICTS).write_text(json.dumps(verdicts))
		with patch.object(add_book, 'run_agent', codex):
			report, _ = polish.polish(self.directory)
		self.assertEqual((report['certain'], report['asked'], report['approved']), (2, 2, 1))
		self.assertEqual(len(report['rejected']), 1)
		model = review_app.model_for(self.directory)
		state = review_app.read_state(self.directory, model)
		fixed = [item for item in model['chapters'][0]['hunks'] if 'polish edit' in item['types']]
		self.assertEqual([item['proposal'] for item in fixed], [['<p>He said, “Go.” Then “Stay,” she said.</p>', '<p>Mei Yao-Chen and North- West.</p>']])
		self.assertEqual(state['decisions'][fixed[0]['id']]['decision'], 'accepted')
		# The page number edit still waits for the reviewer, and a second run finds nothing new.
		self.assertEqual(review_app.blocking(model, state), [next(item['id'] for item in model['chapters'][0]['hunks'] if 'agent edit' in item['types'])])
		with patch.object(add_book, 'run_agent', codex):
			again, _ = polish.polish(self.directory)
		self.assertEqual((again['certain'], again['asked']), (0, 0))

	def test_review_app_runs_polish_in_the_background(self):
		with patch.object(add_book, 'run_agent', lambda directory, output, prompt, options: (directory / polish.VERDICTS).write_text('[]')):
			review_app.start_agent(self.directory, 'polish')
			review_app.agents[self.directory.name]['thread'].join()
		progress = review_app.agent_progress(self.directory, 2)
		self.assertEqual(progress['task'], 'polish')
		self.assertRegex(progress['summary'], r'^Polish: 2 rule fixes; codex checked 2: 0 approved, 0 modified, 0 rejected, 2 unanswered\.')

	def test_approved_book_is_refused(self):
		review_app.write_state(self.directory, {'approved': True})
		with self.assertRaisesRegex(ValueError, 'withdraw the approval'):
			polish.polish(self.directory)


if __name__ == '__main__':
	unittest.main()
