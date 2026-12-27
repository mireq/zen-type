#!/usr/bin/env python3
"""The structure agent's tool: split the book in the current work directory one way, print its outline and code checks."""
import argparse
from pathlib import Path
import sys

from add_book import CHAPTER_MODES, try_split


def main():
	parser = argparse.ArgumentParser()
	parser.add_argument('mode', nargs='?', choices=('auto', *CHAPTER_MODES), help='A chapter mode; omit it when you pass --selector')
	parser.add_argument('--selector', help='CSS selector of the elements that start chapters')
	args = parser.parse_args()
	if (args.mode is None) == (args.selector is None):
		parser.error('pass either a mode or --selector')
	print(try_split(Path.cwd(), 'selector' if args.selector is not None else args.mode, args.selector))
	return 0


if __name__ == '__main__':
	try:
		sys.exit(main())
	except (OSError, ValueError) as error:
		print(error, file=sys.stderr)
		sys.exit(1)
