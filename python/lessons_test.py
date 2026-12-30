import unittest

from lessons import lesson_problems


def entry(file, chars):
	return {'file': file, 'title': file, 'chars': chars, 'stars': [8, 12, 16], 'maxErrorRate': 0.08}


class LessonsTest(unittest.TestCase):
	def test_lines_use_only_taught_chars(self):
		files = {'en/fj.txt': 'fj jf\n', 'en/words.txt': 'jj fd\n'}
		problems = lesson_problems('en', [entry('en/fj.txt', ['f', 'j', ' ']), entry('en/words.txt', [])], files.get)
		self.assertEqual(problems, ['en: en/words.txt:1: chars not taught yet: "d"'])

	def test_uppercase_needs_its_own_entry(self):
		files = {'en/a.txt': 'aa a\n', 'en/upper.txt': 'Aa a\n'}
		problems = lesson_problems('en', [entry('en/a.txt', ['a', ' ']), entry('en/upper.txt', [])], files.get)
		self.assertEqual(problems, ['en: en/upper.txt:1: chars not taught yet: "A"'])


if __name__ == '__main__':
	unittest.main()
