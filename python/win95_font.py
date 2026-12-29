"""Builds the pixel font of the Windows ambience: W95FA (Alina Sava, SIL OFL 1.1) redrawn on whole pixels, plus the
Central European letters, dashes and quotes it lacks, composed from its own glyphs and marks.

W95FA draws MS Sans Serif in CFF outlines on an 80-unit grid with half-pixel offsets and fractional advances, so it
blurs at every size. Each glyph is sampled back into pixels and written as one square per pixel run on a 1/12.5 em
grid, which stays sharp at every font size that is a multiple of 12.5px.

Run once after changing it, then commit the output (OFL allows modified copies under another name):
	./venv/bin/python python/win95_font.py
Prints the composed glyphs as text with `--preview`.
"""
import io
import sys
import urllib.request
from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.pointInsidePen import PointInsidePen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

SOURCE_URL = 'https://cdn.jsdelivr.net/fontsource/fonts/win95fa@5.3.1/latin-400-normal.woff2'
OUTPUT = Path(__file__).resolve().parent.parent / 'src' / 'ambience' / 'fonts' / 'w95fa-zen.woff2'
FAMILY = 'W95FA Zen'
# Source grid: pixel column 0 starts 50 units right of the origin; rows start at the baseline.
SOURCE_PIXEL = 80
SOURCE_LEFT = 50
PIXEL = 80
UNITS_PER_EM = 1000
# Rows above the baseline and below it; capital accents reach row 11.
ASCENT_ROWS = 12
DESCENT_ROWS = 3
# Rows where marks sit: their lowest row above lowercase and above capitals.
LOWER_MARK_ROW = 7
UPPER_MARK_ROW = 10

Bitmap = set[tuple[int, int]]  # (column, row) of each lit pixel, row 0 is the lowest row above the baseline.


def shape(*rows: str) -> Bitmap:
	"""Pixels from text rows, top row first, with the lowest row at row 0; '#' is a lit pixel."""
	return {(column, len(rows) - 1 - index) for index, row in enumerate(rows) for column, char in enumerate(row) if char == '#'}


def shifted(bitmap: Bitmap, columns: int, rows: int) -> Bitmap:
	return {(column + columns, row + rows) for column, row in bitmap}


def width_of(bitmap: Bitmap) -> int:
	return max(column for column, _ in bitmap) + 1 if bitmap else 0


def sample(font: TTFont, char: str) -> tuple[Bitmap, int]:
	"""Pixels of a source glyph and its advance in whole pixels (the source adds a quarter pixel to every advance)."""
	glyph_set = font.getGlyphSet()
	glyph = glyph_set[font.getBestCmap()[ord(char)]]
	pixels: Bitmap = set()
	for row in range(-DESCENT_ROWS, ASCENT_ROWS):
		for column in range(-1, 16):
			pen = PointInsidePen(glyph_set, (SOURCE_LEFT + SOURCE_PIXEL * column + SOURCE_PIXEL / 2, SOURCE_PIXEL * row + SOURCE_PIXEL / 2))
			glyph.draw(pen)
			if pen.getResult():
				pixels.add((column, row))
	return pixels, int(glyph.width // SOURCE_PIXEL)


# Marks drawn in the source style: one-pixel strokes, two rows tall.
ACUTE = shape('.#', '#.')
CARON = shape('#.#', '.#.')
RING = shape('.#.', '#.#', '.#.')
DOUBLE_ACUTE = shape('.#.#', '#.#.')
DOT = shape('#')
BREVE = shape('#..#', '.##.')
UPPER_ACUTE = shape('.#', '#.')
UPPER_CARON = shape('#.#', '.#.')
# Caron of d, l, t and L: an apostrophe right of the stem.
APOSTROPHE_CARON = shape('#', '#')
OGONEK = shape('#.', '.#')

# Letter: (base, mark, kind). 'lower', 'upper' and 'tall' (lowercase with an ascender) center the mark above the ink,
# 'right' and 'stem' put it after the ink or after the stem at the top, 'ogonek' hangs it under the right end.
COMPOSED: dict[str, tuple[str, Bitmap, str]] = {
	'ć': ('c', ACUTE, 'lower'), 'ĺ': ('l', ACUTE, 'tall'), 'ń': ('n', ACUTE, 'lower'), 'ŕ': ('r', ACUTE, 'lower'),
	'ś': ('s', ACUTE, 'lower'), 'ź': ('z', ACUTE, 'lower'), 'ý': ('y', ACUTE, 'lower'),
	'Ć': ('C', UPPER_ACUTE, 'upper'), 'Ĺ': ('L', UPPER_ACUTE, 'upper'), 'Ń': ('N', UPPER_ACUTE, 'upper'),
	'Ŕ': ('R', UPPER_ACUTE, 'upper'), 'Ś': ('S', UPPER_ACUTE, 'upper'), 'Ź': ('Z', UPPER_ACUTE, 'upper'), 'Ý': ('Y', UPPER_ACUTE, 'upper'),
	'č': ('c', CARON, 'lower'), 'ě': ('e', CARON, 'lower'), 'ň': ('n', CARON, 'lower'), 'ř': ('r', CARON, 'lower'),
	'š': ('s', CARON, 'lower'), 'ž': ('z', CARON, 'lower'),
	'Č': ('C', UPPER_CARON, 'upper'), 'Ě': ('E', UPPER_CARON, 'upper'), 'Ň': ('N', UPPER_CARON, 'upper'),
	'Ř': ('R', UPPER_CARON, 'upper'), 'Š': ('S', UPPER_CARON, 'upper'), 'Ž': ('Z', UPPER_CARON, 'upper'), 'Ď': ('D', UPPER_CARON, 'upper'),
	'Ť': ('T', UPPER_CARON, 'upper'),
	'ď': ('d', APOSTROPHE_CARON, 'right'), 'ľ': ('l', APOSTROPHE_CARON, 'right'), 'ť': ('t', APOSTROPHE_CARON, 'right'),
	'Ľ': ('L', APOSTROPHE_CARON, 'stem'),
	'ů': ('u', RING, 'lower'), 'Ů': ('U', RING, 'upper'),
	'ő': ('o', DOUBLE_ACUTE, 'lower'), 'ű': ('u', DOUBLE_ACUTE, 'lower'), 'Ő': ('O', DOUBLE_ACUTE, 'upper'), 'Ű': ('U', DOUBLE_ACUTE, 'upper'),
	'ż': ('z', DOT, 'lower'), 'Ż': ('Z', DOT, 'upper'),
	'ŭ': ('u', BREVE, 'lower'), 'Ŭ': ('U', BREVE, 'upper'),
	'ą': ('a', OGONEK, 'ogonek'), 'ę': ('e', OGONEK, 'ogonek'), 'Ą': ('A', OGONEK, 'ogonek'), 'Ę': ('E', OGONEK, 'ogonek'),
}

# Drawn whole: (pixels, advance).
DRAWN: dict[str, tuple[Bitmap, int]] = {
	'ł': (shape('.#.', '.#.', '.#.', '.##', '##.', '.#.', '.#.', '.#.', '.#.'), 4),
	'Ł': (shape('.#...', '.#...', '.#...', '.#.#.', '.##..', '##...', '.#...', '.#...', '.####'), 6),
	'«': (shifted(shape('.#.#', '#.#.', '.#.#'), 0, 2), 5),
	'»': (shifted(shape('#.#.', '.#.#', '#.#.'), 0, 2), 5),
	'·': ({(0, 3)}, 2),
	# Page arrows, the chapter menu mark and the paragraph end mark of the app.
	'‹': (shifted(shape('...#', '..##', '.###', '####', '.###', '..##', '...#'), 0, 1), 5),
	'›': (shifted(shape('#...', '##..', '###.', '####', '###.', '##..', '#...'), 0, 1), 5),
	'▾': (shifted(shape('#####', '.###.', '..#..'), 0, 2), 6),
	'↵': (shape('.....#', '..#..#', '.##..#', '######', '.##...', '..#...'), 7),
	'°': (shifted(shape('.#.', '#.#', '.#.'), 0, 6), 4),
	'´': (shifted(ACUTE, 0, 7), 3),
	'£': (shape('..##.', '.#..#', '.#...', '.#...', '###..', '.#...', '.#...', '.#...', '#####'), 6),
	'½': (shape('.#.....#.', '##....#..', '.#....#..', '.#...#...', '###.#.##.', '....#...#', '...#...#.', '...#..#..', '..#..####'), 10),
	'†': (shape('.#.', '###', '.#.', '.#.', '.#.', '.#.', '.#.', '.#.'), 4),
}


def compose(base: tuple[Bitmap, int], mark: Bitmap, kind: str) -> tuple[Bitmap, int]:
	pixels, advance = base
	left = min(column for column, _ in pixels)
	right = max(column for column, _ in pixels)
	top = max(row for _, row in pixels)
	mark_width = width_of(mark)
	mark_height = max(row for _, row in mark) + 1
	if kind in ('right', 'stem'):
		placed = shifted(mark, (right if kind == 'right' else left) + 2, top - mark_height + 1)
	elif kind == 'ogonek':
		placed = shifted(mark, right - 1, -mark_height)
	elif kind == 'lower':
		placed = shifted(mark, left + (right - left + 1 - mark_width + 1) // 2, LOWER_MARK_ROW)
	else:
		# A three-row ring over a capital would pass the ascent, so it drops to touch the letter, as in the source Å.
		row = min(UPPER_MARK_ROW, ASCENT_ROWS - mark_height)
		placed = shifted(mark, left + (right - left + 1 - mark_width + 1) // 2, row)
	combined = pixels | placed
	return combined, max(advance, width_of(combined) + 1)


def glyph(pixels: Bitmap) -> object:
	"""One rectangle contour per horizontal run of lit pixels, clockwise as TrueType wants."""
	pen = TTGlyphPen(None)
	for column, row in sorted(pixels, key=lambda pixel: (pixel[1], pixel[0])):
		if (column - 1, row) in pixels:
			continue
		end = column
		while (end + 1, row) in pixels:
			end += 1
		left, right, bottom, top = column * PIXEL, (end + 1) * PIXEL, row * PIXEL, (row + 1) * PIXEL
		pen.moveTo((left, bottom))
		pen.lineTo((left, top))
		pen.lineTo((right, top))
		pen.lineTo((right, bottom))
		pen.closePath()
	return pen.glyph()


def preview(char: str, pixels: Bitmap) -> str:
	rows = range(ASCENT_ROWS - 1, -DESCENT_ROWS - 1, -1)
	columns = range(0, max(width_of(pixels), 1))
	return char + '\n' + '\n'.join(''.join('#' if (column, row) in pixels else '.' for column in columns) for row in rows)


def main() -> None:
	source = TTFont(io.BytesIO(urllib.request.urlopen(SOURCE_URL).read()))
	glyphs: dict[str, tuple[Bitmap, int]] = {}
	for code in sorted(source.getBestCmap()):
		char = chr(code)
		if char in COMPOSED or char in DRAWN:
			continue  # The source's ý and Ý lack their accent, so they are composed too.
		glyphs[char] = sample(source, char)
	for char, (base, mark, kind) in COMPOSED.items():
		glyphs[char] = compose(glyphs[base], mark, kind)
	glyphs.update(DRAWN)
	hyphen, hyphen_advance = glyphs['-']
	row = min(row for _, row in hyphen)
	glyphs['‐'] = (hyphen, hyphen_advance)
	glyphs['–'] = ({(column, row) for column in range(6)}, 7)
	glyphs['—'] = ({(column, row) for column in range(11)}, 12)
	comma, _ = glyphs[',']
	glyphs['‚'] = glyphs[',']
	glyphs['„'] = (comma | shifted(comma, 3, 0), width_of(comma) + 4)
	period, _ = glyphs['.']
	glyphs['…'] = (period | shifted(period, 3, 0) | shifted(period, 6, 0), 8)
	# Inverted marks: the upright mark turned half a turn, hanging below the x-height.
	for upright, inverted in (('!', '¡'), ('?', '¿')):
		pixels, advance = glyphs[upright]
		right = max(column for column, _ in pixels)
		top = max(row for _, row in pixels)
		glyphs[inverted] = ({(right - column + min(c for c, _ in pixels), top - row - DESCENT_ROWS) for column, row in pixels}, advance)
	if '--preview' in sys.argv:
		for char in [*COMPOSED, *DRAWN, '–', '—', '„', '…', '¡', '¿']:
			print(preview(char, glyphs[char][0]))
		return

	names = ['.notdef'] + [f'uni{ord(char):04X}' for char in glyphs]
	builder = FontBuilder(UNITS_PER_EM, isTTF=True)
	builder.setupGlyphOrder(names)
	builder.setupCharacterMap({ord(char): f'uni{ord(char):04X}' for char in glyphs})
	empty = TTGlyphPen(None).glyph()
	builder.setupGlyf({'.notdef': empty, **{f'uni{ord(char):04X}': glyph(pixels) if pixels else empty for char, (pixels, _) in glyphs.items()}})
	metrics = {'.notdef': (6 * PIXEL, 0)}
	for char, (pixels, advance) in glyphs.items():
		metrics[f'uni{ord(char):04X}'] = (advance * PIXEL, min((column for column, _ in pixels), default=0) * PIXEL)
	builder.setupHorizontalMetrics(metrics)
	ascent, descent = ASCENT_ROWS * PIXEL, DESCENT_ROWS * PIXEL
	builder.setupHorizontalHeader(ascent=ascent, descent=-descent)
	builder.setupOS2(version=4, sTypoAscender=ascent, sTypoDescender=-descent, sTypoLineGap=0, usWinAscent=ascent, usWinDescent=descent, fsSelection=0x80)
	builder.setupNameTable({
		'familyName': FAMILY, 'styleName': 'Regular',
		'copyright': 'W95FA by Alina Sava (FontsArena.com); pixel grid and Central European letters added for Zen-type.',
		'licenseDescription': 'SIL Open Font License 1.1', 'licenseInfoURL': 'https://openfontlicense.org',
	})
	builder.setupPost()
	OUTPUT.parent.mkdir(parents=True, exist_ok=True)
	builder.font.flavor = 'woff2'
	builder.save(str(OUTPUT))
	print(f'{OUTPUT}: {len(glyphs)} glyphs')


if __name__ == '__main__':
	main()
