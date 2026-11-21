# Builds "PK Blockletter", an original chunky pixel display face drawn for this site.
# 2-px stems on a 6x7 grid, caps only (lowercase maps to caps). Licensed under the SIL OFL 1.1.
# Run: python3 scripts/pixelfont.py  -> src/fonts/pk-blockletter.woff2 (+ .ttf for OG images)
import os
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

PX = 125          # one pixel in font units; em = 1000 = 8 px, so 16px text = 2 css px per pixel
G = {}
def g(ch, rows, top=0):
    G[ch] = (rows.strip('\n').split('\n'), top)

g('A', '.####.\n##..##\n##..##\n######\n##..##\n##..##\n##..##')
g('B', '#####.\n##..##\n##..##\n#####.\n##..##\n##..##\n#####.')
g('C', '.####.\n##..##\n##....\n##....\n##....\n##..##\n.####.')
g('D', '####..\n##.##.\n##..##\n##..##\n##..##\n##.##.\n####..')
g('E', '######\n##....\n##....\n#####.\n##....\n##....\n######')
g('F', '######\n##....\n##....\n#####.\n##....\n##....\n##....')
g('G', '.####.\n##..##\n##....\n##.###\n##..##\n##..##\n.#####')
g('H', '##..##\n##..##\n##..##\n######\n##..##\n##..##\n##..##')
g('I', '####\n.##.\n.##.\n.##.\n.##.\n.##.\n####')
g('J', '...###\n....##\n....##\n....##\n##..##\n##..##\n.####.')
g('K', '##..##\n##.##.\n####..\n###...\n####..\n##.##.\n##..##')
g('L', '##....\n##....\n##....\n##....\n##....\n##....\n######')
g('M', '##...##\n###.###\n#######\n##.#.##\n##...##\n##...##\n##...##')
g('N', '##..##\n###.##\n######\n##.###\n##..##\n##..##\n##..##')
g('O', '.####.\n##..##\n##..##\n##..##\n##..##\n##..##\n.####.')
g('P', '#####.\n##..##\n##..##\n#####.\n##....\n##....\n##....')
g('Q', '.####.\n##..##\n##..##\n##..##\n##.#.#\n##.##.\n.##.##')
g('R', '#####.\n##..##\n##..##\n#####.\n####..\n##.##.\n##..##')
g('S', '.####.\n##..##\n##....\n.####.\n....##\n##..##\n.####.')
g('T', '######\n..##..\n..##..\n..##..\n..##..\n..##..\n..##..')
g('U', '##..##\n##..##\n##..##\n##..##\n##..##\n##..##\n.####.')
g('V', '##..##\n##..##\n##..##\n##..##\n##..##\n.####.\n..##..')
g('W', '##...##\n##...##\n##...##\n##.#.##\n#######\n###.###\n##...##')
g('X', '##..##\n##..##\n.####.\n..##..\n.####.\n##..##\n##..##')
g('Y', '##..##\n##..##\n##..##\n.####.\n..##..\n..##..\n..##..')
g('Z', '######\n....##\n...##.\n..##..\n.##...\n##....\n######')
g('0', '.####.\n##..##\n##.###\n######\n###.##\n##..##\n.####.')
g('1', '.##.\n###.\n.##.\n.##.\n.##.\n.##.\n####')
g('2', '.####.\n##..##\n....##\n...##.\n.##...\n##....\n######')
g('3', '.####.\n##..##\n....##\n..###.\n....##\n##..##\n.####.')
g('4', '...###\n..####\n.##.##\n##..##\n######\n....##\n....##')
g('5', '######\n##....\n#####.\n....##\n....##\n##..##\n.####.')
g('6', '.####.\n##....\n##....\n#####.\n##..##\n##..##\n.####.')
g('7', '######\n....##\n...##.\n..##..\n..##..\n..##..\n..##..')
g('8', '.####.\n##..##\n##..##\n.####.\n##..##\n##..##\n.####.')
g('9', '.####.\n##..##\n##..##\n.#####\n....##\n...##.\n.###..')
g('.', '##\n##', 5)
g(',', '##\n##\n#.', 5)
g('!', '##\n##\n##\n##\n##\n..\n##')
g('?', '.####.\n##..##\n....##\n...##.\n..##..\n......\n..##..')
g(':', '##\n##\n..\n##\n##', 1)
g(';', '##\n##\n..\n##\n##\n#.', 1)
g('-', '####', 3)
g('+', '..##..\n..##..\n######\n..##..\n..##..', 1)
g('/', '....##\n...##.\n...##.\n..##..\n.##...\n.##...\n##....')
g("'", '##\n##')
g('’', '##\n##\n#.')
g('‘', '.#\n##\n##')
g('"', '##.##\n##.##')
g('“', '.#..#\n##.##\n##.##')
g('”', '##.##\n##.##\n#..#.')
g('(', '.##\n##.\n##.\n##.\n##.\n##.\n.##')
g(')', '##.\n.##\n.##\n.##\n.##\n.##\n##.')
g('[', '###\n##.\n##.\n##.\n##.\n##.\n###')
g(']', '###\n.##\n.##\n.##\n.##\n.##\n###')
g('%', '##..##\n##.##.\n...##.\n..##..\n.##...\n.##.##\n##..##')
g('&', '.###..\n##.##.\n.###..\n.###.#\n##.###\n##.##.\n.##.##')
g('#', '.#.#.\n#####\n.#.#.\n#####\n.#.#.', 1)
g('_', '######', 6)
g('=', '#####\n.....\n#####', 2)
g('>', '##...\n.##..\n..##.\n...##\n..##.\n.##..\n##...')
g('<', '...##\n..##.\n.##..\n##...\n.##..\n..##.\n...##')
g('·', '##\n##', 2)
g('×', '#...#\n.#.#.\n..#..\n.#.#.\n#...#', 1)
g('—', '########', 3)
g('–', '######', 3)
g('→', '...#..\n...##.\n######\n...##.\n...#..', 1)
g('←', '..#...\n.##...\n######\n.##...\n..#...', 1)
g('↓', '..##..\n..##..\n..##..\n######\n.####.\n..##..', 0)
g('↗', '..####\n....##\n...###\n..##.#\n.##...\n##....', 0)
g('▶', '#....\n###..\n#####\n###..\n#....', 1)
g('★', '..#..\n.###.\n#####\n.###.\n.#.#.', 1)
g('$', '..##..\n.#####\n##.#..\n.####.\n..#.##\n#####.\n..##..')
g('*', '#.#\n.#.\n#.#', 1)
g('@', '.####.\n##..##\n##.###\n##.###\n##.##.\n##....\n.####.')

order = ['.notdef', 'space', 'nbsp'] + [f'g{ord(c):04X}' for c in G]
fb = FontBuilder(1000, isTTF=True)
fb.setupGlyphOrder(order)
cmap = {32: 'space', 160: 'nbsp'}
for c in G:
    cmap[ord(c)] = f'g{ord(c):04X}'
    if c.isalpha() and c.isupper():
        cmap[ord(c.lower())] = f'g{ord(c):04X}'
fb.setupCharacterMap(cmap)

glyphs, metrics = {}, {}
def box(pen, x0, y0, x1, y1):
    pen.moveTo((x0, y0)); pen.lineTo((x0, y1)); pen.lineTo((x1, y1)); pen.lineTo((x1, y0)); pen.closePath()

for name in ('.notdef', 'space', 'nbsp'):
    pen = TTGlyphPen(None)
    if name == '.notdef': box(pen, 0, 0, 5 * PX, 7 * PX)
    glyphs[name] = pen.glyph()
    metrics[name] = (4 * PX if name != '.notdef' else 6 * PX, 0)
for c, (rows, top) in G.items():
    pen = TTGlyphPen(None)
    w = max(len(r) for r in rows)
    for ri, row in enumerate(rows):
        y = (6 - (top + ri)) * PX   # row 0 = cap top; row 6 sits on the baseline; row 7 is a descender
        x = 0
        while x < len(row):
            if row[x] == '#':
                s = x
                while x < len(row) and row[x] == '#': x += 1
                box(pen, s * PX, y, x * PX, y + PX)
            else:
                x += 1
    glyphs[f'g{ord(c):04X}'] = pen.glyph()
    metrics[f'g{ord(c):04X}'] = ((w + 1) * PX, 0)

fb.setupGlyf(glyphs)
fb.setupHorizontalMetrics(metrics)
fb.setupHorizontalHeader(ascent=1000, descent=-250)
fb.setupNameTable({'familyName': 'PK Blockletter', 'styleName': 'Regular',
                   'copyright': 'PK Launcher website. SIL Open Font License 1.1',
                   'licenseDescription': 'This Font Software is licensed under the SIL Open Font License, Version 1.1.'})
fb.setupOS2(sTypoAscender=1000, sTypoDescender=-250, usWinAscent=1000, usWinDescent=250, sxHeight=875, sCapHeight=875)
fb.setupPost()
here = os.path.dirname(os.path.abspath(__file__))
out = os.path.join(here, '..', 'src', 'fonts')
fb.save(os.path.join(out, 'pk-blockletter.ttf'))
fb.font.flavor = 'woff2'
fb.save(os.path.join(out, 'pk-blockletter.woff2'))
print('glyphs', len(G))
