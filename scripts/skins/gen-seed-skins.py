# PK Originals: the seed skins of the Skins Marketplace. Every pixel is drawn by this script
# (original designs, no copyrighted characters). Standard 64x64 layout; slim skins use 3px arms.
#   python3 scripts/skins/gen-seed-skins.py   ->  public/skins/seed/<id>.png + src/skins/seed.json
import json, os, random
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'public', 'skins', 'seed')
os.makedirs(OUT, exist_ok=True)

def hx(h):
    h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
def mul(c, k): return tuple(max(0, min(255, int(v * k))) for v in c)

class Skin:
    def __init__(self, seed, slim=False):
        self.im = Image.new('RGBA', (64, 64), (0, 0, 0, 0)); self.px = self.im.load()
        self.rnd = random.Random(seed); self.slim = slim
    def put(self, x, y, c, amt=0.02, a=255):
        if c is None: return
        if isinstance(c, str): c = hx(c)
        k = 1 + self.rnd.uniform(-amt, amt)
        self.px[x, y] = mul(c, k) + (a,)
    @staticmethod
    def faces(u, v, w, h, d):
        return {'top': (u + d, v, w, d), 'bottom': (u + d + w, v, w, d), 'right': (u, v + d, d, h),
                'front': (u + d, v + d, w, h), 'left': (u + d + w, v + d, d, h), 'back': (u + 2 * d + w, v + d, w, h)}
    def fill(self, r, fn, amt=0.02):
        x0, y0, w, h = r
        for j in range(h):
            for i in range(w):
                self.put(x0 + i, y0 + j, fn(i, j, w, h), amt)
    def box(self, u, v, w, h, d, fn, amt=0.02):
        """fn(face, i, j, w, h) -> colour or None for every face of a box."""
        for k, r in self.faces(u, v, w, h, d).items():
            self.fill(r, lambda i, j, ww, hh, k=k: fn(k, i, j, ww, hh), amt)
    # body parts: (u, v, w, h, d) of base and outer layers
    def part(self, name, outer=False):
        aw = 3 if self.slim else 4
        return {
            'head': ((32, 0) if outer else (0, 0)) + (8, 8, 8),
            'body': ((16, 32) if outer else (16, 16)) + (8, 12, 4),
            'rarm': ((40, 32) if outer else (40, 16)) + (aw, 12, 4),
            'larm': ((48, 48) if outer else (32, 48)) + (aw, 12, 4),
            'rleg': ((0, 32) if outer else (0, 16)) + (4, 12, 4),
            'lleg': ((0, 48) if outer else (16, 48)) + (4, 12, 4),
        }[name]
    def paint(self, name, fn, outer=False, amt=0.02):
        u, v, w, h, d = self.part(name, outer); self.box(u, v, w, h, d, fn, amt)
    def grid(self, name, face, rows, cmap, outer=False, amt=0.02):
        u, v, w, h, d = self.part(name, outer)
        x0, y0, _, _ = self.faces(u, v, w, h, d)[face]
        for j, row in enumerate(rows):
            for i, ch in enumerate(row):
                if ch != '.': self.put(x0 + i, y0 + j, cmap[ch], amt)
    def save(self, sid):
        p = os.path.join(OUT, sid + '.png'); self.im.save(p, optimize=True); return p

# ---------- shared pieces ----------
def head_basic(s, skin, hair, hair_l, eyes='#262431', white='#F6F4F0', mouth='#8A4436', fringe=2, rows=None, extra=None):
    """Skin-coloured head, hair on top/back/sides down to `fringe` rows, simple face."""
    def fn(f, i, j, w, h):
        if f == 'top': return hair_l if (i + j) % 5 == 0 else hair
        if f == 'bottom': return mul(hx(skin), .85)
        if f == 'back': return (hair_l if (i * 3 + j) % 7 == 0 else hair) if j <= 5 else mul(hx(skin), .92)
        if f in ('right', 'left'):
            edge = (7 - i) if f == 'right' else i
            if j < fringe: return hair
            if j <= 4 and edge >= 4: return hair
            if edge == 3 and j in (4, 5): return mul(hx(skin), .86)
            return skin
        return skin
    s.paint('head', fn)
    face = rows or ['HHHHHHHH', 'HHHHHHHH'[:0] + 'Hs' * 0 + 'HhHHHHhH', 'ssssssss', 'sWEssEWs', 'ssssssss', 'ssssssss', 'sssMMsss', 'ssssssss']
    face = face[:]
    if fringe == 1: face[1] = 'ssssssss'
    cmap = {'H': hair, 'h': hair_l, 's': skin, 'W': white, 'E': eyes, 'M': mouth, 'd': mul(hx(skin), .9)}
    if extra: cmap.update(extra)
    s.grid('head', 'front', face, cmap, amt=0.015)

def limbs(s, arm_fn, leg_fn):
    s.paint('rarm', arm_fn); s.paint('larm', arm_fn)
    s.paint('rleg', lambda f, i, j, w, h: leg_fn(f, i, j, w, h, 'r'))
    s.paint('lleg', lambda f, i, j, w, h: leg_fn(f, i, j, w, h, 'l'))

def simple_leg(pants, pants_d, shoe, sole, cuff=None, stripe=None):
    def fn(f, i, j, w, h, side):
        if f == 'top': return pants_d
        if f == 'bottom': return sole
        if j == 11: return sole
        if j == 10: return shoe
        if j == 9 and cuff: return cuff
        if stripe and ((side == 'r' and f == 'right') or (side == 'l' and f == 'left')) and i == 1: return stripe
        return pants if (i + j) % 6 else pants_d
    return fn

def sleeve_arm(cloth, cloth_d, cuff, hand, hand_d):
    def fn(f, i, j, w, h):
        if f == 'top': return cloth_d
        if f == 'bottom': return hand_d
        if j >= 10: return hand if j == 10 else hand_d
        if j == 9: return cuff
        return cloth if j < 8 else cloth_d
    return fn

SKINS = []
def skin(sid, name, tags, desc, slim=False):
    def deco(f):
        s = Skin(sum(map(ord, sid)), slim); f(s); s.save(sid)
        SKINS.append({'id': 'pk-' + sid, 'file': sid + '.png', 'name': name, 'tags': tags, 'description': desc, 'model': 'slim' if slim else 'classic'})
        return f
    return deco

# 1. Ember Knight: obsidian plate with molten seams, horned visor helm
@skin('ember-knight', 'Ember Knight', ['armor', 'fantasy', 'pvp'], 'Obsidian plate with molten seams and a horned visor helm.')
def _(s):
    OB, OB_L, OB_D, LAVA, LAVA_D = '#1E1B22', '#2E2A35', '#141217', '#FF6A2B', '#E0303B'
    s.paint('head', lambda f, i, j, w, h: (LAVA if (f == 'front' and j == 3 and 1 <= i <= 6) else OB_L if (i + j) % 4 == 0 else OB))
    s.grid('head', 'front', ['OOOOOOOO', 'OLLOOLLO', 'OOOOOOOO', 'ODFFFFDO', 'OOOOOOOO', 'OOLLLLOO', 'OOLDDLOO', 'OOOOOOOO'],
           {'O': OB, 'L': OB_L, 'D': OB_D, 'F': LAVA})
    s.grid('head', 'top', ['........', '.R....R.', '.R....R.', '........', '........', '........', '........', '........'], {'R': LAVA_D}, outer=True)
    s.grid('head', 'front', ['R......R', 'R......R', '........', '........', '........', '........', '........', '........'], {'R': LAVA_D}, outer=True)
    def body(f, i, j, w, h):
        if f == 'front' and (i in (3, 4)) and 2 <= j <= 9: return LAVA if j % 3 == 0 else LAVA_D
        if j in (0, 6): return OB_L
        if j == 11: return LAVA_D
        return OB if (i + j) % 5 else OB_D
    s.paint('body', body)
    arm = lambda f, i, j, w, h: LAVA if j in (0, 1) and f != 'bottom' and i % 2 == 0 else (OB_L if j in (2, 9) else OB)
    leg = lambda f, i, j, w, h, side: OB_D if j >= 10 else (LAVA_D if j == 4 and f == 'front' else OB)
    limbs(s, arm, leg)

# 2. Frost Ranger: blue cloak with a fur-lined hood, braided pale hair
@skin('frost-ranger', 'Frost Ranger', ['winter', 'fantasy'], 'A blue travelling cloak with a fur-lined hood and frost stitching.', slim=True)
def _(s):
    SK, HAIR, HAIR_L = '#E8C2A4', '#DCE6EE', '#F6FAFC'
    BLUE, BLUE_D, FUR, SILVER = '#2F5FA8', '#22477F', '#F1EEE8', '#BFD3E6'
    head_basic(s, SK, HAIR, HAIR_L, eyes='#3A7BC8', fringe=2)
    hood = lambda f, i, j, w, h: None if f == 'front' and 1 <= i <= 6 and j >= 1 else (FUR if f == 'front' or j == 7 else BLUE if (i + j) % 4 else BLUE_D)
    s.paint('head', hood, outer=True)
    s.paint('body', lambda f, i, j, w, h: (FUR if j == 0 else SILVER if f == 'front' and i in (3, 4) else BLUE if (i * 2 + j) % 5 else BLUE_D))
    s.paint('body', lambda f, i, j, w, h: (BLUE_D if f == 'back' else None if f == 'front' and 2 <= i <= 5 else BLUE if j > 2 else None), outer=True)
    limbs(s, sleeve_arm(BLUE, BLUE_D, FUR, SK, mul(hx(SK), .88)), simple_leg('#E9E4DA', '#CFC9BE', '#5B4637', '#3E3027', cuff=FUR))

# 3. Neon Runner: black techwear, cyan + magenta light lines, cap
@skin('neon-runner', 'Neon Runner', ['street', 'sci-fi'], 'Black techwear with glowing cyan and magenta lines and a backwards cap.')
def _(s):
    SK, BLK, BLK_L, CY, MG = '#B98462', '#16171C', '#24262E', '#38E1F2', '#F23FA0'
    head_basic(s, SK, '#1A1414', '#2A201E', eyes='#1B1B24', fringe=1)
    s.paint('head', lambda f, i, j, w, h: (BLK if f == 'top' or (j <= 1 and f != 'bottom') else None) if f != 'front' else (CY if j == 1 else BLK if j == 0 else None), outer=True)
    s.grid('head', 'back', ['........', '........', 'BBBBBBBB', '..BBBB..', '........', '........', '........', '........'], {'B': BLK}, outer=True)
    def body(f, i, j, w, h):
        if f == 'front' and i == 1 and j <= 9: return CY
        if f == 'front' and i == 6 and j <= 9: return MG
        if j == 11: return CY
        return BLK if (i + j) % 7 else BLK_L
    s.paint('body', body)
    arm = lambda f, i, j, w, h: (SK if j >= 11 else MG if j == 10 else CY if (f == 'right' or f == 'left') and i == 1 else BLK)
    limbs(s, arm, simple_leg(BLK, BLK_L, '#F3F3F3', CY, stripe=MG))

# 4. Moss Golem: mossy stone body with glowing amber eyes
@skin('moss-golem', 'Moss Golem', ['nature', 'fantasy'], 'Living stone wrapped in moss, with warm amber eyes.')
def _(s):
    ST, ST_L, ST_D, MOSS, MOSS_L, AMB = '#7C8088', '#959AA2', '#5C6067', '#4E8B3A', '#6FAE4E', '#FFB338'
    stone = lambda f, i, j, w, h: (MOSS if f == 'top' or (j < 2 and (i + j) % 3) else ST_L if (i * 7 + j * 3) % 11 == 0 else ST_D if (i + 2 * j) % 9 == 0 else ST)
    for p in ('head', 'body', 'rarm', 'larm', 'rleg', 'lleg'): s.paint(p, stone, amt=0.05)
    s.grid('head', 'front', ['MMMMMMMM', 'MmMMmMMM', 'SSSSSSSS', 'SAASSAAS', 'SSSSSSSS', 'SSDSSDSS', 'SSDDDDSS', 'SSSSSSSS'],
           {'M': MOSS, 'm': MOSS_L, 'S': ST, 'A': AMB, 'D': ST_D}, amt=0.04)
    s.paint('head', lambda f, i, j, w, h: (MOSS_L if f == 'top' and (i + j) % 3 == 0 else MOSS if f != 'bottom' and j == 0 and i % 2 else None), outer=True)
    s.paint('body', lambda f, i, j, w, h: (MOSS if (j == 0 or (f == 'front' and i < 3 and j < 4)) and (i + j) % 2 == 0 else None), outer=True)

# 5. Byte Bot: friendly robot with a screen face
@skin('byte-bot', 'Byte Bot', ['robot', 'sci-fi', 'cute'], 'A friendly service bot with a pixel screen face and a PK red core.')
def _(s):
    MET, MET_L, MET_D, SCR, GLOW, RED = '#C9CED6', '#E3E7EC', '#9AA1AC', '#1D2430', '#5CF2B5', '#F2333F'
    metal = lambda f, i, j, w, h: (MET_L if j == 0 or i == 0 else MET_D if j == h - 1 else MET)
    for p in ('head', 'body', 'rarm', 'larm', 'rleg', 'lleg'): s.paint(p, metal, amt=0.01)
    s.grid('head', 'front', ['MMMMMMMM', 'MSSSSSSM', 'MSGSSGSM', 'MSGSSGSM', 'MSSSSSSM', 'MSGSSGSM', 'MSSGGSSM', 'MMMMMMMM'],
           {'M': MET, 'S': SCR, 'G': GLOW}, amt=0)
    s.grid('head', 'top', ['........', '........', '........', '...RR...', '...RR...', '........', '........', '........'], {'R': RED}, outer=True)
    s.grid('body', 'front', ['DDDDDDDD', 'D......D', 'D..RR..D', 'D.RRRR.D', 'D..RR..D', 'D......D', 'DDDDDDDD', '.D.DD.D.', '........', '........', 'DDDDDDDD', '........'],
           {'D': MET_D, 'R': RED}, amt=0)

# 6. Pumpkin Pal: grinning pumpkin head, patched overalls
@skin('pumpkin-pal', 'Pumpkin Pal', ['spooky', 'cute'], 'A grinning pumpkin head in patched denim overalls.')
def _(s):
    PU, PU_D, PU_L, GLOW, STEM = '#F08A24', '#C96A14', '#FFA845', '#FFE066', '#4F7A2B'
    s.paint('head', lambda f, i, j, w, h: (STEM if f == 'top' and i in (3, 4) and j in (3, 4) else PU_D if i in (2, 5) else PU_L if i in (0, 7) else PU), amt=0.03)
    s.grid('head', 'front', ['........', '........', '.GG..GG.', '.GG..GG.', '........', '.G.GG.G.', '..GGGG..', '........'], {'G': GLOW}, amt=0)
    s.grid('head', 'top', ['........', '........', '........', '...SS...', '...SS...', '........', '........', '........'], {'S': STEM}, outer=True)
    DEN, DEN_D, SHIRT = '#3E5FA3', '#2E4A80', '#E9E1CF'
    s.paint('body', lambda f, i, j, w, h: (SHIRT if j < 3 and f != 'back' and not (i in (1, 6)) else DEN_D if f == 'front' and j == 6 else '#D2A64A' if f == 'front' and j == 3 and i in (1, 6) else DEN))
    s.grid('body', 'front', ['........', '........', '........', '........', '........', '.......', '.....PP.', '.....PP.', '........', '........', '........', '........'], {'P': '#B0413E'})
    limbs(s, sleeve_arm(SHIRT, mul(hx(SHIRT), .9), SHIRT, '#4F7A2B', '#3E6022'), simple_leg(DEN, DEN_D, '#5A3B26', '#3B2618'))

# 7. Fox Hoodie: orange hoodie with fox ears and a white muzzle pocket
@skin('fox-hoodie', 'Fox Hoodie', ['animal', 'hoodie', 'cute'], 'An orange fox hoodie with pointy ears and a cream muzzle pocket.', slim=True)
def _(s):
    SK, OR, OR_D, CRM, DARK = '#F0C3A0', '#E8742A', '#C25A1C', '#F6EADB', '#2B2422'
    head_basic(s, SK, '#6B3E26', '#7E4C30', eyes='#2B2422', fringe=2)
    hood = lambda f, i, j, w, h: None if f == 'front' and 1 <= i <= 6 and j >= 2 else (OR_D if j == 7 or f == 'bottom' else OR)
    s.paint('head', hood, outer=True)
    s.grid('head', 'front', ['D.....D.'[:0] + 'DO....OD', 'OO....OO', 'O......O', 'O......O', 'O......O', 'O......O', 'O......O', 'OOOOOOOO'], {'D': DARK, 'O': OR}, outer=True)
    s.paint('body', lambda f, i, j, w, h: (CRM if f == 'front' and 2 <= i <= 5 and 5 <= j <= 9 else OR_D if j >= 10 else OR))
    limbs(s, sleeve_arm(OR, OR_D, CRM, SK, mul(hx(SK), .88)), simple_leg('#3A3533', '#2C2826', DARK, CRM))

# 8. Sky Pilot: leather flight jacket, goggles and scarf
@skin('sky-pilot', 'Sky Pilot', ['retro'], 'Leather flight jacket, brass goggles and a long red scarf.')
def _(s):
    SK, LEA, LEA_D, FLE, BRASS, LENS, RED = '#D9A27D', '#7A4A2A', '#5C3720', '#EFE6D6', '#C9A040', '#7FC6E8', '#D7262F'
    head_basic(s, SK, '#5A3A24', '#6E4A30', eyes='#2B2422', fringe=1)
    s.paint('head', lambda f, i, j, w, h: (LEA if f == 'top' or (j <= 2 and f != 'bottom' and f != 'front') else LEA_D if f != 'front' and j == 3 else None), outer=True)
    s.grid('head', 'front', ['LLLLLLLL', 'BLLBBLLB'[:0] + 'BAABBAAB', 'BAABBAAB', '........', '........', '........', '........', '........'],
           {'L': LEA, 'B': BRASS, 'A': LENS}, outer=True, amt=0)
    s.paint('body', lambda f, i, j, w, h: (FLE if j == 0 else RED if j == 1 or (f == 'front' and i == 5 and j <= 6) else LEA_D if f == 'front' and i in (3, 4) else LEA if (i + j) % 6 else LEA_D))
    limbs(s, sleeve_arm(LEA, LEA_D, FLE, SK, mul(hx(SK), .88)), simple_leg('#5E6A4E', '#4A543D', '#3B2A20', '#2A1E17'))

# 9. Desert Nomad: sand wraps and a face scarf
@skin('desert-nomad', 'Desert Nomad', ['fantasy', 'nature'], 'Layered sand wraps, a face scarf and sun-worn boots.')
def _(s):
    SK, SAND, SAND_D, SAND_L, TEAL, BOOT = '#B8835E', '#D9C29A', '#B9A27A', '#EADBBB', '#2E8C8C', '#6B4B33'
    head_basic(s, SK, SAND, SAND_L, eyes='#1F2A2A', fringe=2)
    s.paint('head', lambda f, i, j, w, h: (None if f == 'front' and j in (3, 4) else SAND if (i + j) % 4 else SAND_D) if f != 'bottom' else None, outer=True)
    s.grid('head', 'front', ['........', '........', '........', '........', '........', 'TTTTTTTT', 'SSSSSSSS', 'SSSSSSSS'], {'T': TEAL, 'S': SAND_D}, outer=True)
    s.paint('body', lambda f, i, j, w, h: (TEAL if j == 7 else SAND_D if (i + j) % 3 == 0 else SAND))
    limbs(s, sleeve_arm(SAND, SAND_D, TEAL, SK, mul(hx(SK), .88)), simple_leg(SAND_D, mul(hx(SAND_D), .85), BOOT, mul(hx(BOOT), .7), cuff=SAND_L))

# 10. PK Courier: PK red jacket, cap and a messenger strap
@skin('pk-courier', 'PK Courier', ['pk', 'street'], 'PK red courier jacket, cap and a messenger strap. Delivers launches.')
def _(s):
    SK, RED, RED_D, OBS, WHITE = '#E2A985', '#F2333F', '#C8222D', '#1B1C21', '#F4F3F1'
    head_basic(s, SK, '#2E2420', '#3E302A', fringe=1)
    s.paint('head', lambda f, i, j, w, h: (RED if f == 'top' or (j <= 1 and f != 'bottom') else None), outer=True)
    s.grid('head', 'front', ['RRRRRRRR', 'OOOOOOOO', '........', '........', '........', '........', '........', '........'], {'R': RED, 'O': OBS}, outer=True)
    def body(f, i, j, w, h):
        if f == 'front' and i == j - 1 and j <= 9: return OBS     # strap
        if f == 'back' and (7 - i) == j - 1 and j <= 9: return OBS
        if f == 'front' and i in (3, 4) and j == 0: return WHITE
        if j == 11: return RED_D
        return RED
    s.paint('body', body)
    limbs(s, sleeve_arm(RED, RED_D, OBS, SK, mul(hx(SK), .88)), simple_leg(OBS, '#121317', WHITE, '#D6D2CC', stripe=RED))

# 11. Mono: minimal black and white
@skin('mono', 'Mono', ['minimal'], 'Black tee, white trousers, nothing extra. Clean.')
def _(s):
    SK, BLK, WHT, WHT_D = '#E8BE9C', '#141416', '#F2F1EE', '#DAD8D3'
    head_basic(s, SK, BLK, '#24242A', fringe=2)
    s.paint('body', lambda f, i, j, w, h: BLK if j < 11 else WHT_D)
    limbs(s, lambda f, i, j, w, h: (BLK if j < 4 else SK if j < 11 else mul(hx(SK), .88)), simple_leg(WHT, WHT_D, BLK, BLK))

# 12. Panda Chef: panda face, chef whites
@skin('panda-chef', 'Panda Chef', ['animal', 'cute'], 'A panda in chef whites with a tall hat and a red neckerchief.')
def _(s):
    W, W_D, K, RED = '#F4F2EE', '#DCD8D1', '#1E1E22', '#E0303B'
    s.paint('head', lambda f, i, j, w, h: K if f in ('right', 'left') and j < 3 and ((7 - i) if f == 'right' else i) >= 5 else W)
    s.grid('head', 'front', ['WWWWWWWW', 'WWWWWWWW', 'WKKWWKKW', 'WKEWWEKW', 'WKKWWKKW', 'WWWKKWWW', 'WWWWWWWW', 'WWWWWWWW'], {'W': W, 'K': K, 'E': '#F4F2EE'}, amt=0.01)
    s.paint('head', lambda f, i, j, w, h: (W if f == 'top' or (j <= 2 and f != 'bottom') else None), outer=True)
    s.paint('body', lambda f, i, j, w, h: (RED if j == 0 else W_D if f == 'front' and i in (2, 5) and j in (3, 6, 9) else W))
    limbs(s, lambda f, i, j, w, h: K if j >= 9 else W, simple_leg('#3A3A40', '#2A2A30', K, K))

# 13. Void Mage: violet robe, glowing eyes, star trim
@skin('void-mage', 'Void Mage', ['fantasy', 'spooky'], 'A deep violet robe with star trim and eyes that glow in the dark.')
def _(s):
    VI, VI_D, VI_L, GLOW, GOLD, SHADOW = '#3D2470', '#2A1850', '#563496', '#C77DFF', '#E8C35A', '#120C1E'
    s.paint('head', lambda f, i, j, w, h: VI if f != 'front' else SHADOW)
    s.grid('head', 'front', ['VVVVVVVV', 'VSSSSSSV', 'SSSSSSSS', 'SGGSSGGS', 'SSSSSSSS', 'SSSSSSSS', 'SSSSSSSS', 'SSSSSSSS'], {'V': VI, 'S': SHADOW, 'G': GLOW}, amt=0)
    s.paint('head', lambda f, i, j, w, h: (None if f == 'front' and j >= 2 and 1 <= i <= 6 else GOLD if j == 7 and f != 'top' else VI_D if (i + j) % 5 == 0 else VI), outer=True)
    s.paint('body', lambda f, i, j, w, h: (GOLD if (f == 'front' and i in (3, 4)) or j == 11 else VI_L if (i * 5 + j * 3) % 13 == 0 else VI))
    s.paint('body', lambda f, i, j, w, h: (VI_D if j >= 6 and f != 'top' else None), outer=True)
    limbs(s, sleeve_arm(VI, VI_D, GOLD, '#B49CD8', '#8F78B8'), lambda f, i, j, w, h, side: (GOLD if j == 11 else VI_D if (i + j) % 4 == 0 else VI))

# 14. Arena Duelist: sleeveless red/black, wrist wraps, headband
@skin('arena-duelist', 'Arena Duelist', ['pvp', 'street'], 'Sleeveless red and black fight gear, wrist wraps and a headband.')
def _(s):
    SK, RED, RED_D, K, WRAP = '#C68A62', '#E0303B', '#B0222C', '#17171B', '#EDE6DA'
    head_basic(s, SK, '#1C1716', '#2C2321', eyes='#1C1716', fringe=2)
    s.paint('head', lambda f, i, j, w, h: (RED if j == 2 and f not in ('top', 'bottom') else None), outer=True)
    s.paint('body', lambda f, i, j, w, h: (K if j >= 9 else RED_D if f == 'front' and i in (0, 7) else RED))
    s.grid('body', 'front', ['............', '............', '...KK...', '..K..K..', '...KK...'], {'K': K})
    limbs(s, lambda f, i, j, w, h: (WRAP if j in (8, 9) else SK if j < 11 else mul(hx(SK), .85)), simple_leg(K, '#0F0F12', RED, K, stripe=RED))

# 15. Lime Skater: slim, oversized tee, lime + grey
@skin('lime-skater', 'Lime Skater', ['street', 'retro'], 'Oversized lime tee, grey cargos and checkered shoes.', slim=True)
def _(s):
    SK, LIME, LIME_D, GREY, GREY_D = '#EDBF9B', '#A6E22E', '#86BA1F', '#8A8F98', '#6D727B'
    head_basic(s, SK, '#C04A2A', '#D95E3A', eyes='#2B2422', fringe=2)
    s.paint('body', lambda f, i, j, w, h: (LIME_D if j in (0, 11) else '#1E1E22' if f == 'front' and 2 <= i <= 5 and j in (4, 5) and (i + j) % 2 else LIME))
    def leg(f, i, j, w, h, side):
        if j >= 10: return '#F2F2F2' if (i + j) % 2 else '#1E1E22'
        return GREY_D if f == 'right' and side == 'r' and 3 <= j <= 6 else GREY
    limbs(s, lambda f, i, j, w, h: (LIME if j < 4 else SK if j < 11 else mul(hx(SK), .88)), leg)

with open(os.path.join(ROOT, 'src', 'skins', 'seed.json'), 'w') as fh:
    json.dump(SKINS, fh, indent=1)
print(len(SKINS), 'skins ->', OUT)
