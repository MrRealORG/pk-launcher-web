# Open Graph cards for the Skins Marketplace and Cosmetics pages, in the og.py style, using the
# pre-rendered PK Originals (public/skins/seed/render) and cosmetic renders (public/img/cosmetics).
import os, random, textwrap
from PIL import Image, ImageDraw, ImageFont
from fontTools.ttLib import TTFont
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
IMG = os.path.join(R, 'public', 'img'); OUT = os.path.join(IMG, 'og')
if not os.path.exists('/tmp/inter.ttf'):
    f = TTFont(os.path.join(R, 'src/fonts/inter-var.woff2')); f.flavor = None; f.save('/tmp/inter.ttf')
PX = os.path.join(R, 'src/fonts/pk-blockletter.ttf')
def inter(size, w=b'Medium'):
    f = ImageFont.truetype('/tmp/inter.ttf', size); f.set_variation_by_name(w); return f
mark = Image.open(os.path.join(IMG, 'mark.webp')).convert('RGBA'); mark = mark.resize((int(mark.width * 34 / mark.height), 34))
BG, ACC, INK, BG3 = '#141518', '#F2333F', '#F3F1EE', '#25282D'
CARDS = {
  'skins': ('WEAR SOMETHING\nNEW.', 'Original Minecraft skins by PK players. Free.', [os.path.join(R, 'public/skins/seed/render', f + '.webp') for f in ('ember-knight', 'fox-hoodie', 'byte-bot', 'frost-ranger')]),
  'cosmetics': ('DRESS UP.', 'Hats, wings, pets and auras. Never capes.', [os.path.join(IMG, 'cosmetics', f + '.webp') for f in ('ember_crown', 'mini_dragon', 'nether_wings')]),
}
for k, (title, sub, pics) in CARDS.items():
    im = Image.new('RGB', (1200, 630), BG); d = ImageDraw.Draw(im)
    n = len(pics); x0 = 640; w = (1160 - x0) // n
    d.rectangle([x0, 120, 1160, 560], fill=BG3)
    for i, p in enumerate(pics):
        s = Image.open(p).convert('RGBA'); s = s.crop(s.getbbox()); s.thumbnail((w - 10, 380 if n == 4 else 400))
        im.paste(s, (x0 + i * w + (w - s.width) // 2, 548 - s.height), s)
    rr = random.Random(k); hh = 2
    for i in range(0, 1200, 20):
        if rr.random() < 0.4: hh = max(1, min(3, hh + rr.choice([-1, 1])))
        d.rectangle([i, 630 - hh * 14, i + 19, 630], fill=ACC)
    im.paste(mark, (60, 52), mark)
    d.text((60 + mark.width + 12, 58), 'PK LAUNCHER', font=ImageFont.truetype(PX, 24), fill=INK)
    tf = ImageFont.truetype(PX, 52)
    y = 170
    lines = title.split('\n')
    for line in lines:
        d.text((66, y + 6), line, font=tf, fill='#000000')
        d.text((60, y), line, font=tf, fill=ACC if line == lines[-1] else INK); y += int(tf.size * 1.12)
    for j, line in enumerate(textwrap.wrap(sub, 24)):
        d.text((62, y + 24 + j * 34), line, font=inter(26), fill=INK)
    im.save(os.path.join(OUT, f'{k}.png'), optimize=True)
print('ok')
