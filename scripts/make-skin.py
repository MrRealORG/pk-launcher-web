# Draws the original "PK" default skin (64x64, classic arms) used by the 3D hero.
# Original art for this site: charcoal hoodie with a red PK stripe. Not based on any Mojang skin.
from PIL import Image
import random
random.seed(67)
S = Image.new('RGBA', (64, 64), (0, 0, 0, 0))
px = S.load()
def jit(c, a=10):
    d = random.randint(-a, a)
    return tuple(max(0, min(255, v + d)) for v in c[:3]) + (255,)
def fill(x, y, w, h, c, a=8):
    for i in range(x, x + w):
        for j in range(y, y + h):
            px[i, j] = jit(c, a)
def box(u, v, w, h, d, c, a=8):
    fill(u + d, v, w, d, c, a); fill(u + d + w, v, w, d, c, a)
    fill(u, v + d, 2 * d + 2 * w, h, c, a)
def face(u, v, w, h, d, which):
    return {'top': (u + d, v, w, d), 'bottom': (u + d + w, v, w, d), 'right': (u, v + d, d, h),
            'front': (u + d, v + d, w, h), 'left': (u + d + w, v + d, d, h), 'back': (u + 2 * d + w, v + d, w, h)}[which]

SKIN = (176, 120, 86); HAIR = (34, 26, 24); HOOD = (40, 42, 48); HOOD2 = (30, 31, 36)
RED = (242, 51, 63); PANTS = (52, 56, 66); SHOE = (22, 22, 26); WHITE = (240, 238, 234)

# head
box(0, 0, 8, 8, 8, SKIN, 6)
fx, fy, _, _ = face(0, 0, 8, 8, 8, 'front')
fill(fx, fy, 8, 2, HAIR, 5)                       # fringe
px[fx, fy + 2] = jit(HAIR); px[fx + 7, fy + 2] = jit(HAIR); px[fx + 5, fy + 2] = jit(HAIR)
for x in (1, 5):                                  # eyes
    px[fx + x, fy + 4] = WHITE + (255,); px[fx + x + 1, fy + 4] = (54, 34, 22, 255)
px[fx + 2, fy + 4] = (54, 34, 22, 255); px[fx + 1, fy + 4] = WHITE + (255,)
px[fx + 5, fy + 4] = (54, 34, 22, 255); px[fx + 6, fy + 4] = WHITE + (255,)
px[fx + 3, fy + 5] = jit((150, 98, 70)); px[fx + 4, fy + 5] = jit((150, 98, 70))  # nose shade
fill(fx + 3, fy + 6, 2, 1, (120, 62, 52), 4)      # mouth
for f in ('top', 'back'): x, y, w, h = face(0, 0, 8, 8, 8, f); fill(x, y, w, h, HAIR, 5)
for f in ('right', 'left'):
    x, y, w, h = face(0, 0, 8, 8, 8, f); fill(x, y, w, 3, HAIR, 5)
    fill(x + (0 if f == 'left' else 5), y + 3, 3, 2, HAIR, 5)
# hat layer: hood rim around the back/sides only (front stays open)
for f in ('back', 'top'):
    x, y, w, h = face(32, 0, 8, 8, 8, f); fill(x, y, w, h, HOOD2, 6)
for f in ('right', 'left'):
    x, y, w, h = face(32, 0, 8, 8, 8, f)
    if f == 'right': fill(x, y, 6, 8, HOOD2, 6); fill(x + 6, y, 2, 8, RED, 6)
    else: fill(x + 2, y, 6, 8, HOOD2, 6); fill(x, y, 2, 8, RED, 6)
x, y, w, h = face(32, 0, 8, 8, 8, 'front'); fill(x, y, 8, 1, RED, 6)

# body
box(16, 16, 8, 12, 4, HOOD, 6)
x, y, w, h = face(16, 16, 8, 12, 4, 'front')
fill(x + 3, y, 2, 12, RED, 6)                      # zip stripe
fill(x, y + 10, 8, 2, HOOD2, 5)                    # hem
fill(x + 1, y + 6, 2, 3, HOOD2, 4); fill(x + 5, y + 6, 2, 3, HOOD2, 4)  # pockets
px[x + 2, y + 1] = WHITE + (255,); px[x + 5, y + 1] = WHITE + (255,)    # drawstrings
px[x + 2, y + 2] = jit(WHITE); px[x + 5, y + 2] = jit(WHITE)
bx, by, _, _ = face(16, 16, 8, 12, 4, 'back')
# "PK" on the back, 3x5 pixels each
P = ['111', '101', '111', '100', '100']; K = ['101', '110', '100', '110', '101']
for r in range(5):
    for c in range(3):
        if P[r][c] == '1': px[bx + c, by + 2 + r] = RED + (255,)
        if K[r][c] == '1': px[bx + 4 + c, by + 2 + r] = RED + (255,)
# arms (classic 4px)
for u, v in ((40, 16), (32, 48)):
    box(u, v, 4, 12, 4, HOOD, 6)
    for f in ('front', 'back', 'left', 'right'):
        x, y, w, h = face(u, v, 4, 12, 4, f); fill(x, y + 10, w, 2, SKIN, 5); fill(x, y + 9, w, 1, RED, 5)
    x, y, w, h = face(u, v, 4, 12, 4, 'bottom'); fill(x, y, w, h, SKIN, 5)
# legs
for u, v in ((0, 16), (16, 48)):
    box(u, v, 4, 12, 4, PANTS, 6)
    for f in ('front', 'back', 'left', 'right'):
        x, y, w, h = face(u, v, 4, 12, 4, f); fill(x, y + 10, w, 2, SHOE, 4); fill(x, y + 9, w, 1, WHITE, 6)
    x, y, w, h = face(u, v, 4, 12, 4, 'bottom'); fill(x, y, w, h, SHOE, 4)
S.save('public/img/pk-skin.png', optimize=True)
print('ok')
