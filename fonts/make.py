# turns letters.txt into three-pixels.woff2. needs: pip install fonttools brotli
import re, pathlib
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

here = pathlib.Path(__file__).parent
PX, ROWS = 100, 9  # font units per pixel, rows per letter (7 above the line, 2 below)

letters = {}
for band in (here / 'letters.txt').read_text().strip('\n').split('\n\n'):
    names, *rows = [re.split(r'\s+', line.strip()) for line in band.split('\n')]
    assert len(rows) == ROWS and all(len(r) == len(names) for r in rows), (names, [len(r) for r in rows])
    for i, name in enumerate(names):
        cells = [r[i] for r in rows]
        assert len({len(c) for c in cells}) == 1, (name, cells)
        letters[name] = cells

def outline(cells):
    """walks round the edge of the filled pixels, so neighbours don't leave a seam"""
    on = {(x, 6 - y) for y, row in enumerate(cells) for x, c in enumerate(row) if c == '#'}
    edges = {}
    for x, y in on:
        for a, b, n in [((x, y), (x, y + 1), (x - 1, y)), ((x, y + 1), (x + 1, y + 1), (x, y + 1)), ((x + 1, y + 1), (x + 1, y), (x + 1, y)), ((x + 1, y), (x, y), (x, y - 1))]:
            if n not in on:
                edges.setdefault(a, []).append(b)
    pen = TTGlyphPen(None)
    while edges:
        start = at = next(iter(edges))
        loop, last = [], None
        while True:
            outs = edges[at]
            pick = outs[0]
            if len(outs) > 1 and last:  # two corners touch: turn right, so they stay apart
                right = (last[1], -last[0])
                pick = next((o for o in outs if (o[0] - at[0], o[1] - at[1]) == right), outs[0])
            outs.remove(pick)
            if not outs:
                del edges[at]
            step = (pick[0] - at[0], pick[1] - at[1])
            if step != last:
                loop.append(at)
            last, at = step, pick
            if at == start:
                break
        pen.moveTo((loop[0][0] * PX, loop[0][1] * PX))
        for p in loop[1:]:
            pen.lineTo((p[0] * PX, p[1] * PX))
        pen.closePath()
    return pen.glyph()

glyphs, widths, cmap = {'.notdef': outline(letters['□'])}, {'.notdef': (700, 0)}, {}
for char, cells in letters.items():
    name = f'uni{ord(char):04X}'
    glyphs[name], widths[name], cmap[ord(char)] = outline(cells), ((len(cells[0]) + 1) * PX, 0), name
for code, width in [(32, 4), (160, 4)]:
    name = f'uni{code:04X}'
    glyphs[name], widths[name], cmap[code] = TTGlyphPen(None).glyph(), (width * PX, 0), name

fb = FontBuilder(1000, isTTF=True)
fb.setupGlyphOrder(list(glyphs))
fb.setupCharacterMap(cmap)
fb.setupGlyf(glyphs)
fb.setupHorizontalMetrics({n: (w, fb.font['glyf'][n].xMin if fb.font['glyf'][n].numberOfContours else 0) for n, (w, _) in widths.items()})
fb.setupHorizontalHeader(ascent=800, descent=-200)
fb.setupNameTable({'familyName': 'three pixels', 'styleName': 'Regular'})
fb.setupOS2(sTypoAscender=800, sTypoDescender=-200, sTypoLineGap=0, usWinAscent=800, usWinDescent=200, sxHeight=500, sCapHeight=700)
fb.setupPost()
fb.font.flavor = 'woff2'
fb.save(here / 'three-pixels.woff2')
print(len(letters), 'letters', (here / 'three-pixels.woff2').stat().st_size, 'bytes')
