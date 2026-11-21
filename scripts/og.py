# Builds 1200x630 Open Graph cards per page from real screenshots, the pixel font and the island art.
# Needs /tmp/inter.ttf (decompressed from src/fonts/inter-var.woff2) — the script makes it.
import os
from PIL import Image, ImageDraw, ImageFont
from fontTools.ttLib import TTFont
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
IMG = os.path.join(R, 'public', 'img'); OUT = os.path.join(IMG, 'og'); os.makedirs(OUT, exist_ok=True)
if not os.path.exists('/tmp/inter.ttf'):
    f = TTFont(os.path.join(R, 'src/fonts/inter-var.woff2')); f.flavor = None; f.save('/tmp/inter.ttf')
PX = os.path.join(R, 'src/fonts/pk-blockletter.ttf')
def inter(size, w=b'Medium'):
    f = ImageFont.truetype('/tmp/inter.ttf', size); f.set_variation_by_name(w); return f
P = 'https://' and None
CARDS = {
  'home': ('MINECRAFT,\nLAUNCHED FASTER.', 'A fast, free Minecraft: Java Edition launcher', '#141518', '#F2333F', '#F3F1EE', None),
  'features': ('EVERYTHING\nIN THE BOX.', 'Boost FPS, instances, PK Assistant, skins & stats', '#0D1712', '#9BE15D', '#EEF6E8', 'performance'),
  'rust': ('SAME LAUNCHER.\nOTHER ENGINE.', 'Rust Edition plays Horizon by the Horizon Team', '#120D0C', '#F0712C', '#F6ECE6', 'rust-home'),
  'themes': ('WEAR A DIFFERENT\nLAUNCHER.', '11 UI packs, 8 animated. Theme Store coming soon', '#130B12', '#FF8A1F', '#FFF3E8', 'halloween'),
  'multiplayer': ('PING IT\nFOR REAL.', 'Servers, friends and a new browser coming soon', '#0C1520', '#8FD3FF', '#F1F7FC', 'servers'),
  'ai': ('ASK THE\nLAUNCHER.', 'PK Assistant today. MCP server coming soon', '#0C0A16', '#C59BFF', '#F3F0FF', 'mcp-tools'),
  'mobile': ('THE LAUNCHER,\nPOCKET SIZE.', 'Android apps coming soon', '#1A0F0B', '#F08A4B', '#FFF1E6', 'm-themes'),
  'download': ('PRESS PLAY.', 'Free for Windows 10 and 11', '#141518', '#F2333F', '#F3F1EE', 'home'),
  'changelog': ('DIG DOWN.', 'Every PK Launcher release, newest first', '#130B12', '#FF8A1F', '#FFF3E8', None),
  'docs': ('ASK AWAY.', 'Answers about PK Launcher', '#06161F', '#38BDF8', '#ECF8FF', None),
  'bug': ('SOMETHING\nBROKE?', 'Report a bug as a ready-made GitHub issue', '#170707', '#FF5A36', '#FFF0EA', None),
}
def step_mask(w, h, n):
    m = Image.new('L', (w, h), 255); d = ImageDraw.Draw(m)
    for (x, y) in [(0, 0), (w - n, 0), (0, h - n), (w - n, h - n)]: d.rectangle([x, y, x + n - 1, y + n - 1], fill=0)
    return m
mark = Image.open(os.path.join(IMG, 'mark.webp')).convert('RGBA'); mark = mark.resize((int(mark.width * 34 / mark.height), 34))
island = Image.open(os.path.join(R, 'scripts', 'assets', 'island.png')).convert('RGBA')
for k, (title, sub, bg, acc, ink, shot) in CARDS.items():
    im = Image.new('RGB', (1200, 630), bg); d = ImageDraw.Draw(im)
    if shot:
        phone = shot.startswith('m-')
        s = Image.open(os.path.join(IMG, f'{shot}-{780 if phone else 1440}.webp')).convert('RGB')
        if phone: s = s.resize((250, int(250 * s.height / s.width))); x, y = 905, 150
        else: s = s.resize((760, int(760 * s.height / s.width))); x, y = 690, 300
        fw, fh = s.width + 16, s.height + 16
        frame = Image.new('RGB', (fw, fh), acc)
        frame.paste(s, (8, 8), step_mask(s.width, s.height, 6))
        im.paste(frame, (x, y), step_mask(fw, fh, 10))
    elif k in ('home', 'changelog', 'docs', 'bug'):
        isl = island.copy(); isl.thumbnail((540, 390)); im.paste(isl, (1200 - isl.width + 10, 630 - isl.height + 10), isl)
    # terrain strip
    import random; rr = random.Random(k); hh = 2
    for i in range(0, 1200, 20):
        if rr.random() < 0.4: hh = max(1, min(3, hh + rr.choice([-1, 1])))
        d.rectangle([i, 630 - hh * 14, i + 19, 630], fill=acc)
    im.paste(mark, (60, 52), mark)
    d.text((60 + mark.width + 12, 58), 'PK LAUNCHER', font=ImageFont.truetype(PX, 24), fill=ink)
    tf = ImageFont.truetype(PX, 72 if max(len(l) for l in title.split('\n')) <= 14 else 58)
    y = 170
    for line in title.split('\n'):
        d.text((66, y + 7), line, font=tf, fill='#000000')
        d.text((60, y), line, font=tf, fill=acc if line == title.split('\n')[-1] else ink); y += int(tf.size * 1.12)
    import textwrap
    for j, line in enumerate(textwrap.wrap(sub, 34)):
        d.text((62, y + 26 + j * 38), line, font=inter(28), fill=ink)
    im.save(os.path.join(OUT, f'{k}.png'), optimize=True)
print('ok', len(CARDS))
