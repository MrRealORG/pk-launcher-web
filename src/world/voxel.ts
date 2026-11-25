// Hand-written WebGL voxel diorama for the home hero. No dependencies.
// One static mesh (ambient-occluded, procedurally texelled in the fragment shader), one draw call,
// plus a points pass for stars/sun/moon. Rendered at half resolution and upscaled pixelated.

type V3 = [number, number, number];
export type Anchor = { id: string; pos: V3 };
export type WorldOpts = {
  canvas: HTMLCanvasElement;
  still?: boolean;               // reduced motion / poster: no time animation
  video?: HTMLVideoElement;      // optional: plays on the in-world screen (texture), muted
  poster?: string;               // still frame for the screen until (or instead of) the video
  onFrame?: (project: (p: V3) => [number, number, number], state: { t: number; day: number }) => void;
};

/* ---------- tiny math ---------- */
const persp = (fov: number, a: number, n: number, f: number) => {
  const t = 1 / Math.tan(fov / 2), nf = 1 / (n - f);
  return new Float32Array([t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) * nf, -1, 0, 0, 2 * f * n * nf, 0]);
};
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const norm = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const lookAt = (e: V3, c: V3): Float32Array => {
  const z = norm(sub(e, c)), x = norm(cross([0, 1, 0], z)), y = cross(z, x);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]);
};
const mul = (a: Float32Array, b: Float32Array) => {
  const o = new Float32Array(16);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s;
  }
  return o;
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const ease = (t: number) => t * t * (3 - 2 * t);

/* ---------- world generation ---------- */
// block types
const GRASS = 1, DIRT = 2, STONE = 3, SAND = 4, WATER = 5, LOG = 6, LEAF = 7, PLANK = 8, OBSID = 9, LAVA = 10,
  CLOUD = 11, RED = 12, GLASS = 13, PUMPKIN = 14, ORE = 15, EMBER = 16, LANTERN = 17, BEZEL = 18, SCREEN = 19, FLOWER = 20, PATH = 21;

let seed = 7;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const hash2 = (x: number, z: number) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const vnoise = (x: number, z: number) => {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = ease(xf), v = ease(zf);
  return lerp(lerp(hash2(xi, zi), hash2(xi + 1, zi), u), lerp(hash2(xi, zi + 1), hash2(xi + 1, zi + 1), u), v);
};

const N = 34, OFF = 17, YMIN = -16, YMAX = 22, H = YMAX - YMIN;
const grid = new Uint8Array(N * N * H);
const idx = (x: number, y: number, z: number) => ((x + OFF) * N + (z + OFF)) * H + (y - YMIN);
const inb = (x: number, y: number, z: number) => x >= -OFF && x < N - OFF && z >= -OFF && z < N - OFF && y >= YMIN && y < YMAX;
const get = (x: number, y: number, z: number) => (inb(x, y, z) ? grid[idx(x, y, z)] : 0);
const set = (x: number, y: number, z: number, t: number) => { if (inb(x, y, z)) grid[idx(x, y, z)] = t; };
const height: Record<string, number> = {};

export const ANCHORS: Record<string, V3> = {};

let built = false;
function build() {
  if (built) return; built = true; // module state: never append clouds/embers twice
  const R = 14.5;
  for (let x = -OFF; x < N - OFF; x++) for (let z = -OFF; z < N - OFF; z++) {
    const d = Math.hypot(x, z * 1.08);
    const edge = R * (0.82 + 0.22 * vnoise(x * 0.18 + 9, z * 0.18 + 3));
    if (d > edge) continue;
    const k = 1 - d / edge;
    const top = Math.round(2 + 4 * vnoise(x * 0.14, z * 0.14) + 2.2 * k);
    height[x + ',' + z] = top;
    const bottom = -Math.round(1 + k * 11 + 3 * vnoise(x * 0.3 + 5, z * 0.3 + 1));
    for (let y = bottom; y <= top; y++) {
      let t = STONE;
      if (y === top) t = GRASS; else if (y > top - 3) t = DIRT; else if (hash2(x * 3 + y, z * 7 - y) > 0.94) t = ORE;
      set(x, y, z, t);
    }
  }
  // pond, west side
  for (let x = -8; x <= -3; x++) for (let z = 1; z <= 6; z++) {
    const d = Math.hypot((x + 5.5) / 3.1, (z - 3.5) / 2.8);
    if (d > 1) continue;
    const top = height[x + ',' + z]; if (top === undefined) continue;
    const lvl = 3;
    for (let y = lvl; y <= top + 1; y++) set(x, y, z, 0);
    set(x, lvl, z, WATER); set(x, lvl - 1, z, d > 0.7 ? SAND : DIRT);
    height[x + ',' + z] = lvl;
  }
  // sand rim
  for (let x = -10; x <= -1; x++) for (let z = -1; z <= 8; z++) {
    const top = height[x + ',' + z]; if (top === undefined || get(x, top, z) !== GRASS) continue;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (get(x + dx, 3, z + dz) === WATER) { set(x, top, z, SAND); break; }
  }
  // flatten a pad and place things
  const pad = (cx: number, cz: number, w: number, d: number, y: number) => {
    for (let x = cx; x < cx + w; x++) for (let z = cz; z < cz + d; z++) {
      for (let yy = y + 1; yy < YMAX; yy++) set(x, yy, z, 0);
      for (let yy = y; yy > y - 4; yy--) if (!get(x, yy, z)) set(x, yy, z, yy === y ? GRASS : DIRT);
      set(x, y, z, GRASS); height[x + ',' + z] = y;
    }
  };
  // house (Launch)
  const hx = 1, hz = -6, hy = 6;
  pad(hx - 1, hz - 1, 8, 7, hy);
  for (let x = hx; x < hx + 6; x++) for (let z = hz; z < hz + 5; z++) for (let y = hy + 1; y <= hy + 4; y++) {
    const wall = x === hx || x === hx + 5 || z === hz || z === hz + 4;
    if (!wall) continue;
    const corner = (x === hx || x === hx + 5) && (z === hz || z === hz + 4);
    let t = corner ? LOG : PLANK;
    if (!corner && y >= hy + 2 && y <= hy + 3 && ((z === hz + 4 && (x === hx + 2 || x === hx + 3)) || (x === hx + 5 && z === hz + 2))) t = GLASS;
    if (z === hz + 4 && x === hx + 1 && y <= hy + 2) t = 0; // door
    set(x, y, z, t);
  }
  for (let i = 0; i < 4; i++) for (let x = hx - 1 + i; x <= hx + 6 - i; x++) for (let z = hz - 1; z <= hz + 5; z++) {
    if (x === hx - 1 + i || x === hx + 6 - i) set(x, hy + 5 + i, z, RED);
    else if (i === 3) set(x, hy + 5 + i, z, RED);
  }
  for (let x = hx - 1; x <= hx + 6; x++) set(x, hy + 5, hz - 1, RED), set(x, hy + 5, hz + 5, RED);
  // gable walls: the stepped roof is a hollow shell, so close both ends (was a see-through hole into the attic)
  for (const z of [hz, hz + 4]) for (let i = 0; i < 3; i++) for (let x = hx + i; x <= hx + 5 - i; x++) {
    const win = z === hz + 4 && i === 1 && (x === hx + 2 || x === hx + 3);
    set(x, hy + 5 + i, z, win ? GLASS : PLANK);
  }
  // a short path from the door
  for (let z = hz + 5; z <= hz + 8; z++) { const y = height[(hx + 1) + ',' + z]; if (y !== undefined && get(hx + 1, y, z) === GRASS) set(hx + 1, y, z, PATH); }
  set(hx + 1, hy + 1, hz + 5, PUMPKIN); set(hx + 4, hy + 1, hz + 6, PUMPKIN); set(hx - 1, hy + 1, hz + 3, LANTERN); LANTERNS.push([hx - 0.5, hy + 1.5, hz + 3.5]);
  ANCHORS.house = [hx + 3, hy + 10.5, hz + 2.5];

  // forge (Rust Edition), east
  const fx = 6, fz = 3, fy = height['8,5'] ?? 5;
  pad(fx - 1, fz - 1, 7, 7, fy);
  for (let x = fx; x < fx + 5; x++) for (let z = fz; z < fz + 5; z++) {
    const ring = x === fx || x === fx + 4 || z === fz || z === fz + 4;
    set(x, fy + 1, z, ring ? OBSID : LAVA);
    if (ring && (x === fx || x === fx + 4) && (z === fz || z === fz + 4)) { set(x, fy + 2, z, OBSID); set(x, fy + 3, z, OBSID); }
  }
  for (let y = fy + 2; y <= fy + 8; y++) set(fx + 2, y, fz + 2, y < fy + 4 ? LAVA : OBSID);
  set(fx + 2, fy + 8, fz + 2, 0);
  ANCHORS.forge = [fx + 2.5, fy + 10.5, fz + 2.5];
  EMBERS.push([fx + 2.5, fy + 8, fz + 2.5]);

  // trees
  const tree = (x: number, z: number, h: number) => {
    const y0 = height[x + ',' + z]; if (y0 === undefined) return;
    for (let y = 1; y <= h; y++) set(x, y0 + y, z, LOG);
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let dy = h - 2; dy <= h + 1; dy++) {
      const r = Math.abs(dx) + Math.abs(dz) + (dy > h - 1 ? 1.5 : 0);
      if (r > 3.2 || (dx === 0 && dz === 0 && dy <= h)) continue;
      if (hash2(x + dx * 3 + dy, z + dz * 5) > 0.9) continue;
      if (!get(x + dx, y0 + dy, z + dz)) set(x + dx, y0 + dy, z + dz, LEAF);
    }
    return y0 + h;
  };
  const t1 = tree(-6, -5, 5) ?? 10; tree(-10, -1, 4); tree(-2, 9, 4); tree(3, 9, 5); tree(-9, 8, 3);
  ANCHORS.tree = [-6, t1 + 4, -5];

  // server tower, south-east
  const sx = 9, sz = -6, sy = height['9,-6'] ?? 5;
  for (let y = sy + 1; y <= sy + 9; y++) for (let x = sx; x < sx + 2; x++) for (let z = sz; z < sz + 2; z++) set(x, y, z, y === sy + 9 ? RED : (y % 3 === 0 ? GLASS : STONE));
  set(sx, sy + 10, sz, LANTERN); LANTERNS.push([sx + 0.5, sy + 10.5, sz + 0.5]);
  ANCHORS.tower = [sx + 1, sy + 13, sz + 1];

  // flowers on open grass
  seed = 5;
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(rnd() * 30 - 15), z = Math.floor(rnd() * 30 - 15), y = height[x + ',' + z];
    if (y === undefined || get(x, y, z) !== GRASS || get(x, y + 1, z)) continue;
    FLOWERS.push([x, y + 1, z, rnd() > 0.5 ? 1 : 0]);
  }

  // clouds
  seed = 11;
  for (let c = 0; c < 9; c++) {
    const cx = Math.floor(rnd() * 100 - 50), cz = Math.floor(rnd() * 60 - 30), cy = 31 + Math.floor(rnd() * 3);
    const w = 4 + Math.floor(rnd() * 6), d = 3 + Math.floor(rnd() * 4);
    for (let x = 0; x < w; x++) for (let z = 0; z < d; z++) if (rnd() > 0.18) CLOUDS.push([cx + x, cy, cz + z, cx]);
  }
}
let base: Uint8Array | null = null; // terrain + buildings, before the screen goes in
// trailer screen (faces +z). Wide screens: a big screen standing behind the house, up in the open sky.
// Narrow (phones): the same screen bolted to the front cliff, the only spot clear of the headline there.
const SCREENS = {
  wide: { x0: -8, y0: 14, z: -12, w: 8, h: 4.5, legs: true },
  narrow: { x0: 0, y0: 1, z: 13, w: 8, h: 4.5, legs: false },
};
let SCR = SCREENS.wide;
function placeScreen(narrow: boolean) {
  if (!base) base = grid.slice(); else grid.set(base);
  SCR = narrow ? SCREENS.narrow : SCREENS.wide;
  const { x0, z, w, y0 } = SCR, hb = Math.ceil(SCR.h);
  for (let x = x0 - 1; x <= x0 + w; x++) for (let y = y0 - 1; y <= y0 + hb; y++) set(x, y, z, y === y0 + hb ? RED : BEZEL);
  if (SCR.legs) for (const lx of [x0 + 2, x0 + w - 3]) {
    if (height[lx + ',' + z] === undefined) continue; // never hang a pole into the void
    let g = y0 - 2; while (g > YMIN && !get(lx, g, z)) set(lx, g--, z, LOG);
  }
  ANCHORS.screen = [x0 + w / 2, y0 + hb + 1.5, z + 1];
}
const EMBERS: V3[] = [];
const LANTERNS: V3[] = [];
const CLOUDS: [number, number, number, number][] = []; // x, y, z, cloud anchor x (wraps as one piece)
const FLOWERS: [number, number, number, number][] = [];
// trailer screen (faces +z): lower-left block x0, bottom row y0, plane z; w x h blocks of picture
// corners of the picture (for the page to hit-test / label it)
export const screenCorners = (): V3[] => { const { x0, z, w, h } = SCR, y0 = SCR.y0 + (Math.ceil(h) - h) / 2, zz = z + 1.03; return [[x0, y0, zz], [x0 + w, y0, zz], [x0 + w, y0 + h, zz], [x0, y0 + h, zz]]; };

const FACES: { n: V3; c: V3[] }[] = [
  { n: [1, 0, 0], c: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]] },
  { n: [-1, 0, 0], c: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]] },
  { n: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { n: [0, 0, 1], c: [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]] },
  { n: [0, 0, -1], c: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]] },
];
const opaque = (t: number) => t !== 0 && t !== WATER && t !== CLOUD;
// corner coords of the face loop, used for bilinear AO and per-face uv
const CUV = [[0, 0], [0, 1], [1, 1], [1, 0]];
const STRIDE = 12; // pos3 info3(face,type,extra) ao4 uv2

function mesh(): { solid: Float32Array; clear: Float32Array } {
  const solid: number[] = [], clear: number[] = [];
  const quad = (out: number[], x: number, y: number, z: number, f: number, t: number, aos: number[], extra = 0, size = 1, sh: V3 = [0, 0, 0], sy = size) => {
    const F = FACES[f];
    const v = F.c.map((c) => [x + sh[0] + c[0] * size, y + sh[1] + c[1] * sy, z + sh[2] + c[2] * size] as V3);
    for (const i of [0, 1, 2, 0, 2, 3]) out.push(v[i][0], v[i][1], v[i][2], f, t, extra, aos[0], aos[1], aos[2], aos[3], CUV[i][0], CUV[i][1]);
  };
  for (let x = -OFF; x < N - OFF; x++) for (let z = -OFF; z < N - OFF; z++) for (let y = YMIN; y < YMAX; y++) {
    const t = get(x, y, z); if (!t) continue;
    FACES.forEach((F, f) => {
      const nb = get(x + F.n[0], y + F.n[1], z + F.n[2]);
      if (t === WATER ? f !== 2 || nb : opaque(nb)) return;
      // ambient occlusion per corner (0 = fully occluded .. 3 = open), interpolated bilinearly in the shader
      const ax = F.n[0] !== 0 ? 0 : F.n[1] !== 0 ? 1 : 2;
      const [u, w] = [0, 1, 2].filter((a) => a !== ax);
      const aos = F.c.map((c) => {
        const su = c[u] ? 1 : -1, sv = c[w] ? 1 : -1;
        const b: V3 = [x + F.n[0], y + F.n[1], z + F.n[2]];
        const o = (du: number, dv: number) => { const p: V3 = [...b]; p[u] += du; p[w] += dv; return opaque(get(p[0], p[1], p[2])) ? 1 : 0; };
        const s1 = o(su, 0), s2 = o(0, sv), cr = o(su, sv);
        return s1 && s2 ? 0 : 3 - (s1 + s2 + cr);
      });
      quad(t === WATER ? clear : solid, x, y, z, f, t, aos);
    });
  }
  for (const c of CLOUDS) FACES.forEach((F, f) => {
    if (f !== 2 && f !== 3 && CLOUDS.some((o) => o[0] === c[0] + F.n[0] && o[2] === c[2] + F.n[2] && o[1] === c[1])) return;
    quad(solid, c[0], c[1], c[2], f, CLOUD, [3, 3, 3, 3], c[3]);
  });
  // flowers: a stem and a bloom, tiny cubes
  for (const [x, y, z, k] of FLOWERS) FACES.forEach((_F, f) => {
    if (f === 3 || get(x, y, z)) return;
    quad(solid, x, y, z, f, FLOWER, [3, 3, 3, 3], 0, 0.12, [0.44, 0, 0.44], 0.34);
    quad(solid, x, y, z, f, FLOWER, [3, 3, 3, 3], 1 + k, 0.3, [0.35, 0.3, 0.35], 0.24);
  });
  // the picture: one quad just in front of the bezel, uv = video uv
  {
    const { x0, z, w, h } = SCR, zz = z + 1.03, y0 = SCR.y0 + (Math.ceil(h) - h) / 2;
    const P: [number, number, number, number][] = [[x0 + w, y0, 1, 0], [x0 + w, y0 + h, 1, 1], [x0, y0 + h, 0, 1], [x0, y0, 0, 0]];
    for (const i of [0, 1, 2, 0, 2, 3]) solid.push(P[i][0], P[i][1], zz, 4, SCREEN, 0, 3, 3, 3, 3, P[i][2], P[i][3]);
  }
  // embers: tiny cubes; extra carries a seed (translucent pass)
  EMBERS.forEach((e) => { for (let i = 0; i < 14; i++) FACES.forEach((_F, f) => quad(clear, e[0] - 0.12, e[1], e[2] - 0.12, f, EMBER, [3, 3, 3, 3], i, 0.24)); });
  return { solid: new Float32Array(solid), clear: new Float32Array(clear) };
}

/* ---------- shaders ---------- */
const VS = `
attribute vec3 aPos; attribute vec3 aInfo; attribute vec4 aAo; attribute vec2 aUv;
uniform mat4 uVP; uniform float uTime; uniform vec3 uCam;
varying vec3 vPos; varying float vFace; varying float vType; varying vec4 vAo; varying vec2 vUv; varying float vDist; varying float vSeed; varying float vEdge;
void main(){
  vec3 p = aPos; float t = aInfo.y;
  vSeed = 0.0; vEdge = 1.0;
  if (t == 11.0) {
    // move a whole cloud as one piece (wrapping per vertex used to smear blocks across the sky)
    float ax = aInfo.z;
    float sx = mod(ax + uTime * 0.5 + 60.0, 120.0) - 60.0;
    p.x += sx - ax;
    vEdge = 1.0 - smoothstep(40.0, 58.0, abs(sx));
  }
  if (t == 5.0) { p.y -= 0.14 + 0.05 * sin(uTime * 1.4 + p.x * 0.8 + p.z * 0.6); }
  if (t == 16.0) {
    float s = aInfo.z;
    float k = fract(uTime * 0.22 + s * 0.137);
    p.y += k * 7.0; p.x += sin(s * 3.1 + k * 6.0) * 1.2 * k; p.z += cos(s * 1.7 + k * 5.0) * 1.2 * k;
    vSeed = k;
  }
  if (t == 20.0) vSeed = aInfo.z;
  vPos = aPos; vFace = aInfo.x; vType = t; vAo = aAo; vUv = aUv; vDist = length(p - uCam);
  gl_Position = uVP * vec4(p, 1.0);
}`;
const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec3 vPos; varying float vFace; varying float vType; varying vec4 vAo; varying vec2 vUv; varying float vDist; varying float vSeed; varying float vEdge;
uniform vec3 uSky; uniform float uDay; uniform float uTimeF; uniform vec3 uSun; uniform float uFog;
uniform sampler2D uVid; uniform float uVidOn; uniform vec3 uL[4]; uniform vec3 uLc[4];
float h21(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
void main(){
  float t = floor(vType + 0.5);
  vec2 uv = vFace < 1.5 ? vPos.zy : (vFace < 3.5 ? vPos.xz : vPos.xy);
  vec2 cell = floor(uv + 0.0001);
  vec2 tx = floor(fract(uv + 0.0001) * 8.0);
  float n = h21(tx + cell * 17.0 + vType * 3.1);
  float n2 = h21(floor(tx * 0.5) + cell * 13.0 + vType);
  float ly = fract(vPos.y + 0.0001);
  bool top = vFace > 1.5 && vFace < 2.5;
  bool side = vFace < 1.5 || vFace > 3.5;
  bool rim = tx.x == 0.0 || tx.y == 0.0 || tx.x == 7.0 || tx.y == 7.0;
  vec3 c = vec3(1.0); float emit = 0.0; float alpha = 1.0;
  if (t == 1.0) {
    float tint = 0.93 + 0.12 * h21(floor(cell / 3.0) + 7.0);
    vec3 g = mix(vec3(0.33, 0.64, 0.21), vec3(0.45, 0.76, 0.27), n) * tint;
    if (top && n2 > 0.82) g *= 1.08;
    vec3 d = mix(vec3(0.45, 0.31, 0.20), vec3(0.54, 0.38, 0.25), n);
    if (n < 0.12) d *= 0.82;
    c = top ? g : (side && ly > 0.74 - step(0.6, n) * 0.13 - step(0.85, n2) * 0.12 ? g * 0.9 : d);
  } else if (t == 2.0) { c = mix(vec3(0.45, 0.31, 0.20), vec3(0.54, 0.38, 0.25), n); if (n < 0.12) c *= 0.82; }
  else if (t == 3.0 || t == 15.0) {
    c = mix(vec3(0.44, 0.45, 0.47), vec3(0.54, 0.55, 0.57), n) * (0.92 + 0.12 * n2);
    if (rim) c *= 0.94;
    if (t == 15.0 && n > 0.78) { c = vec3(0.95, 0.20, 0.25); emit = 0.35; }
  }
  else if (t == 4.0) c = mix(vec3(0.86, 0.80, 0.58), vec3(0.93, 0.88, 0.66), n);
  else if (t == 5.0) {
    float w = 0.5 + 0.5 * sin(uTimeF * 1.6 + (tx.x + cell.x * 8.0) * 0.6 + (tx.y + cell.y * 8.0) * 0.4);
    c = mix(vec3(0.14, 0.40, 0.76), vec3(0.30, 0.60, 0.94), w * 0.7 + n * 0.3);
    if (w > 0.93 && n > 0.6) c = mix(c, vec3(0.9, 0.96, 1.0), 0.55 * uDay);
    alpha = 0.84;
  }
  else if (t == 6.0) c = top ? mix(vec3(0.62, 0.48, 0.30), vec3(0.50, 0.37, 0.22), step(0.5, fract(length(fract(uv) - 0.5) * 4.0))) : mix(vec3(0.33, 0.24, 0.15), vec3(0.42, 0.31, 0.19), step(0.5, fract(tx.x * 0.5)) * 0.6 + n * 0.4);
  else if (t == 7.0) { c = mix(vec3(0.19, 0.48, 0.16), vec3(0.29, 0.63, 0.22), n); if (n > 0.86) c *= 0.55; if (n2 > 0.9) c *= 1.12; }
  else if (t == 8.0) {
    c = mix(vec3(0.70, 0.53, 0.33), vec3(0.78, 0.61, 0.39), n);
    if (mod(tx.y, 4.0) == 0.0) c *= 0.8;
    if (tx.x == (mod(floor(tx.y / 4.0) + cell.x + cell.y, 2.0) == 0.0 ? 2.0 : 6.0)) c *= 0.86;
  }
  else if (t == 9.0) { c = mix(vec3(0.07, 0.05, 0.10), vec3(0.13, 0.09, 0.18), n); if (n > 0.9) c = vec3(0.32, 0.22, 0.45); }
  else if (t == 10.0) { float f = 0.5 + 0.5 * sin(uTimeF * 2.3 + n * 6.28); c = mix(vec3(0.94, 0.44, 0.17), vec3(1.0, 0.78, 0.38), n * 0.6 + f * 0.4); emit = 1.0; }
  else if (t == 11.0) { c = vec3(1.0); emit = 0.55; }
  else if (t == 12.0) { c = mix(vec3(0.83, 0.16, 0.20), vec3(0.95, 0.20, 0.25), n); if (rim) c *= 0.9; }
  else if (t == 13.0) { c = mix(vec3(0.20, 0.30, 0.42), vec3(1.0, 0.78, 0.42), 1.0 - uDay); emit = 1.0 - uDay; if (tx.x == 3.0 || tx.y == 3.0) c *= 0.6; }
  else if (t == 14.0) { c = mix(vec3(0.89, 0.47, 0.10), vec3(0.95, 0.56, 0.16), n); if (mod(tx.x, 3.0) == 0.0) c *= 0.85; if (top) c = vec3(0.40, 0.55, 0.18); }
  else if (t == 16.0) { c = vec3(1.0, 0.62, 0.25); emit = 1.0; alpha = 1.0 - vSeed; }
  else if (t == 17.0) { c = vec3(1.0, 0.82, 0.45); emit = 1.0; }
  else if (t == 18.0) {
    if (vFace > 4.5) { c = mix(vec3(0.40, 0.29, 0.18), vec3(0.47, 0.35, 0.22), n); if (mod(tx.y, 4.0) == 0.0) c *= 0.78; } // the back: dark oak boards
    else { c = mix(vec3(0.10, 0.11, 0.13), vec3(0.15, 0.16, 0.19), n); if (rim) c *= 0.8; }
  }
  else if (t == 19.0) {
    // the trailer: video (or its poster) on the screen, slightly lifted so it reads at night too
    vec3 v = texture2D(uVid, vUv).rgb;
    vec2 q = vUv - 0.5;
    c = mix(vec3(0.05, 0.05, 0.07), v, uVidOn) * (1.0 - dot(q, q) * 0.5);
    emit = 0.88;
  }
  else if (t == 20.0) { c = vSeed < 0.5 ? vec3(0.27, 0.55, 0.18) : (vSeed < 1.5 ? vec3(0.93, 0.20, 0.24) : vec3(1.0, 0.84, 0.25)); }
  else if (t == 21.0) { c = top ? mix(vec3(0.56, 0.45, 0.30), vec3(0.64, 0.52, 0.35), n) : mix(vec3(0.45, 0.31, 0.20), vec3(0.54, 0.38, 0.25), n); if (top && n2 > 0.8) c *= 0.85; }

  // light: hemisphere ambient + sun, Minecraft-style per-face shade, smooth (bilinear, texel-snapped) AO
  float face = top ? 1.0 : (vFace < 3.5 && vFace > 2.5 ? 0.5 : (vFace < 1.5 ? 0.82 : 0.7));
  vec3 nrm = vFace < 0.5 ? vec3(1,0,0) : vFace < 1.5 ? vec3(-1,0,0) : vFace < 2.5 ? vec3(0,1,0) : vFace < 3.5 ? vec3(0,-1,0) : vFace < 4.5 ? vec3(0,0,1) : vec3(0,0,-1);
  float sun = max(dot(nrm, uSun), 0.0);
  float hemi = nrm.y * 0.5 + 0.5;
  vec3 dayL = mix(vec3(0.50, 0.45, 0.40), vec3(0.66, 0.68, 0.72), hemi) + vec3(0.47, 0.43, 0.36) * sun;
  vec3 nightL = mix(vec3(0.13, 0.13, 0.22), vec3(0.21, 0.25, 0.43), hemi) + vec3(0.10, 0.12, 0.22) * sun;
  vec2 au = (floor(vUv * 8.0) + 0.5) / 8.0;
  float a = mix(mix(vAo.x, vAo.y, au.y), mix(vAo.w, vAo.z, au.y), au.x) / 3.0;
  float ao = t == 16.0 || t == 11.0 || t == 19.0 ? 1.0 : 0.5 + 0.5 * a * (2.0 - a);
  vec3 L = mix(nightL, dayL, uDay);
  // warm point lights: forge lava, lanterns; a cool spill from the screen (stronger at night)
  vec3 pl = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    vec3 d = uL[i] - vPos; float dd = dot(d, d);
    pl += uLc[i] * max(dot(nrm, normalize(d)) * 0.6 + 0.4, 0.0) / (1.0 + dd * 0.09);
  }
  L += pl * (0.25 + 0.95 * (1.0 - uDay));
  vec3 col = c * L * face * ao;
  col = mix(col, c, emit);
  float fog = smoothstep(34.0, 95.0, vDist) * uFog;
  // the underside of the island dissolves into the sky
  fog = max(fog, smoothstep(-4.0, -17.0, vPos.y) * 0.5 * uFog);
  if (t == 11.0 && uFog < 0.5) discard;
  if (t == 11.0) fog = max(fog * 0.5, 1.0 - vEdge);
  if (t == 19.0) fog *= 0.35;
  col = mix(col, uSky, fog);
  if (t == 16.0 && alpha < 0.15) discard;
  gl_FragColor = vec4(col, alpha);
}`;
const PVS = `attribute vec4 aP; uniform mat4 uVP; uniform float uScale; varying float vK;
void main(){ vK = aP.w; vec4 p = uVP * vec4(aP.xyz, 1.0); gl_Position = p.xyww; gl_PointSize = (aP.w > 1.5 ? 46.0 : (aP.w > 0.5 ? 46.0 : 2.0 + step(0.6, fract(aP.x * 7.3)) * 2.0)) * uScale; }`;
const PFS = `precision mediump float; varying float vK; uniform float uDay; uniform vec3 uSky;
void main(){
  vec2 q = gl_PointCoord - 0.5;
  if (vK < 0.5) { gl_FragColor = vec4(vec3(1.0, 0.98, 0.9), (1.0 - uDay) * 0.9); return; }
  if (vK < 1.5) { float r = max(abs(q.x), abs(q.y)); vec3 c = r > 0.36 ? vec3(1.0, 0.86, 0.45) : vec3(1.0, 0.97, 0.78); gl_FragColor = vec4(c, uDay); return; }
  float r = max(abs(q.x), abs(q.y)); vec3 c = vec3(0.86, 0.88, 0.94); if (q.x > 0.05 && q.y < -0.05 && q.x < 0.25) c *= 0.8; gl_FragColor = vec4(c, (1.0 - uDay) * step(r, 0.5));
}`;

/* ---------- camera path (scroll beats) ---------- */
type Beat = { pos: V3; at: V3 };
let BEATS_W: Beat[] = [], BEATS_N: Beat[] = [];
function frameOn(A: V3, dir: V3, dist: number, shift: number, drop: number): Beat {
  const d = norm(dir);
  const right = norm(cross([0, 1, 0], d));
  const at: V3 = [A[0] - right[0] * shift, A[1] - drop, A[2] - right[2] * shift];
  return { pos: [at[0] + d[0] * dist, at[1] + d[1] * dist, at[2] + d[2] * dist], at };
}
function makeBeats() {
  const views: [string, V3][] = [['house', [0.9, 0.62, 1.5]], ['tree', [-1.3, 0.62, 0.7]], ['forge', [1.4, 0.7, 0.9]], ['tower', [1.25, 0.55, -1.05]]];
  BEATS_W = [{ pos: [30, 26, 44], at: [-7, 5, 6] }, ...views.map(([id, d]) => frameOn(ANCHORS[id], d, 27, -7, 1.5))];
  BEATS_N = [{ pos: [30, 32, 40], at: [0, 1, 0] }, ...views.map(([id, d]) => frameOn(ANCHORS[id], d, 30, 0, 3))];
}
function camAt(p: number, narrow = false): Beat {
  const B = narrow ? BEATS_N : BEATS_W;
  const n = B.length - 1, f = Math.min(n - 1e-6, Math.max(0, p * n)), i = Math.floor(f), k = ease(f - i);
  return { pos: lerp3(B[i].pos, B[i + 1].pos, k), at: lerp3(B[i].at, B[i + 1].at, k) };
}

/* ---------- run ---------- */
export function createWorld(o: WorldOpts) {
  const { canvas } = o;
  const CUT = new URLSearchParams(location.search).get('poster') === 'cut';
  const ctx = canvas.getContext('webgl', { antialias: false, alpha: CUT, premultipliedAlpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: new URLSearchParams(location.search).has('poster') });
  if (!ctx) throw new Error('no webgl');
  const gl: WebGLRenderingContext = ctx;
  build();
  makeBeats();
  const isNarrow = () => { const r = canvas.getBoundingClientRect(); return r.width / Math.max(1, r.height) < 0.9; };
  let layout = isNarrow();
  placeScreen(layout);
  const data = mesh();
  const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader'); return s; };
  const prog = (v: string, f: string) => { const p = gl.createProgram()!; gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(p)); return p; };
  const P = prog(VS, FS), Q = prog(PVS, PFS);
  // one buffer: solid geometry first, then the translucent pass (water, embers)
  const all = new Float32Array(data.solid.length + data.clear.length); all.set(data.solid); all.set(data.clear, data.solid.length);
  const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, all, gl.STATIC_DRAW);
  let nSolid = data.solid.length / STRIDE, nClear = data.clear.length / STRIDE;
  // phone <-> wide (rotation, window resize): move the screen and re-mesh once
  const relayout = (narrow: boolean) => {
    if (narrow === layout) return; layout = narrow;
    placeScreen(narrow);
    const d = mesh(), a2 = new Float32Array(d.solid.length + d.clear.length); a2.set(d.solid); a2.set(d.clear, d.solid.length);
    gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, a2, gl.STATIC_DRAW);
    nSolid = d.solid.length / STRIDE; nClear = d.clear.length / STRIDE;
    const sc2 = ANCHORS.screen; LP.set([sc2[0], sc2[1] - 4.5, sc2[2] + 2.5], 9);
  };
  // stars + sun + moon
  seed = 3; const pts: number[] = [];
  for (let i = 0; i < 260; i++) { const th = rnd() * Math.PI * 2, ph = Math.acos(rnd() * 0.9); pts.push(Math.cos(th) * Math.sin(ph) * 200, Math.cos(ph) * 200, Math.sin(th) * Math.sin(ph) * 200, 0); }
  pts.push(0, 0, 0, 1, 0, 0, 0, 2);
  const pArr = new Float32Array(pts);
  const pb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.bufferData(gl.ARRAY_BUFFER, pArr, gl.DYNAMIC_DRAW);
  const U = (p: WebGLProgram, n: string) => gl.getUniformLocation(p, n);
  const uVP = U(P, 'uVP'), uTime = U(P, 'uTime'), uCam = U(P, 'uCam'), uSky = U(P, 'uSky'), uTimeF = U(P, 'uTimeF'), uDay = U(P, 'uDay'), uSun = U(P, 'uSun'), uFog = U(P, 'uFog');
  const qVP = U(Q, 'uVP'), qScale = U(Q, 'uScale'), qDay = U(Q, 'uDay');
  const aPos = gl.getAttribLocation(P, 'aPos'), aInfo = gl.getAttribLocation(P, 'aInfo'), aAo = gl.getAttribLocation(P, 'aAo'), aUv = gl.getAttribLocation(P, 'aUv'), aP = gl.getAttribLocation(Q, 'aP');
  const uVid = U(P, 'uVid'), uVidOn = U(P, 'uVidOn'), uL = U(P, 'uL'), uLc = U(P, 'uLc');
  // point lights: forge, house lantern, tower lantern, screen spill
  const sc = ANCHORS.screen;
  const LP = new Float32Array([...EMBERS[0].map((v, i) => (i === 1 ? v - 5 : v)), ...LANTERNS[0], ...LANTERNS[1], sc[0], sc[1] - 4.5, sc[2] + 2.5]);
  const LC = new Float32Array([2.4, 1.1, 0.35, 1.3, 0.95, 0.5, 1.3, 0.95, 0.5, 0.35, 0.42, 0.6]);

  /* trailer texture: poster first, then live video frames */
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([12, 13, 16, 255]));
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  let vidOn = 0, vidDirty = false;
  const upload = (src: TexImageSource) => {
    try {
      gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); vidOn = 1;
    } catch { /* a frame that is not ready yet: keep the last one */ }
  };
  if (o.poster) {
    const im = new Image(); im.decoding = 'async';
    im.onload = () => { if (!vidPlaying) { upload(im); if (!running) frame(performance.now()); } };
    im.src = o.poster;
  }
  const vid = o.video;
  let vidPlaying = false;
  if (vid) {
    const mark = () => { vidDirty = true; };
    const rvfc = (vid as HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number }).requestVideoFrameCallback?.bind(vid);
    if (rvfc) { const onv = () => { mark(); rvfc(onv); }; rvfc(onv); }
    vid.addEventListener('playing', () => { vidPlaying = true; mark(); });
    vid.addEventListener('pause', () => { vidPlaying = false; });
    vid.addEventListener('timeupdate', () => { if (!rvfc) mark(); });
  }
  const playVid = () => { if (vid && !o.still) vid.play().catch(() => { /* autoplay refused: the poster stays */ }); };
  const pauseVid = () => { if (vid && !vid.paused) vid.pause(); };
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  let w = 0, h = 0, scale = 1, raf = 0, running = false, visible = true;
  let target = 0, prog01 = 0, t0 = performance.now(), tPaused = 0, mx = 0, my = 0, smx = 0, smy = 0, last = 0;
  let dayTarget: number | null = null, dayVal = 1, cycle = 0;
  const resize = () => {
    const r = canvas.getBoundingClientRect();
    scale = Math.min(window.devicePixelRatio || 1, 2) * (r.width < 700 ? 0.5 : 0.5);
    w = Math.max(2, Math.round(r.width * scale)); h = Math.max(2, Math.round(r.height * scale));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  };
  resize();
  const ro = new ResizeObserver(() => { resize(); relayout(w / h < 0.9); if (!running) frame(performance.now()); }); ro.observe(canvas);

  const skyDay: V3 = [0.53, 0.75, 0.93], skyDusk: V3 = [0.98, 0.66, 0.46], skyNight: V3 = [0.05, 0.06, 0.13];
  function frame(now: number) {
    const t = o.still ? 8 : (now - t0) / 1000 - tPaused;
    // frame-rate independent easing (same feel at 60 Hz, no speed-up on 120/144 Hz screens, no lurch after a hitch)
    const dt = last ? Math.min(0.1, Math.max(0, (now - last) / 1000)) : 1 / 60; last = now;
    const k = (r: number) => 1 - Math.pow(1 - r, dt * 60);
    prog01 += (target - prog01) * (o.still ? 1 : k(0.075));
    smx += (mx - smx) * k(0.05); smy += (my - smy) * k(0.05);
    // day/night: slow automatic cycle unless the user picked one
    if (dayTarget !== null) dayVal += (dayTarget - dayVal) * (o.still ? 1 : k(0.04));
    else if (!o.still) { cycle = (t / 70) % 1; dayVal = Math.min(1, Math.max(0, 0.5 + 0.9 * Math.cos(cycle * Math.PI * 2))); }
    const day = dayVal;
    const ang = (1 - day) * Math.PI * 0.85 + 0.35;
    const sunDir = norm([Math.cos(ang) * 0.8, Math.sin(ang) * 0.9 + 0.1, 0.45]);
    const dusk = Math.max(0, 1 - Math.abs(day - 0.55) * 4.5);
    let sky = lerp3(skyNight, skyDay, day); sky = lerp3(sky, skyDusk, dusk * 0.75);
    const narrow = w / h < 0.9;
    const c = CUT ? { pos: [40, 34, 50] as V3, at: [0, -1, 0] as V3 } : camAt(prog01, narrow);
    const drift = o.still ? 0 : Math.sin(t * 0.11) * 0.06;
    const rot = drift + smx * 0.06;
    const cs = Math.cos(rot), sn = Math.sin(rot);
    const rel = sub(c.pos, c.at);
    const eye: V3 = [c.at[0] + rel[0] * cs - rel[2] * sn, c.pos[1] + smy * 1.5 + (o.still ? 0 : Math.sin(t * 0.37) * 0.4), c.at[2] + rel[0] * sn + rel[2] * cs];
    const pm = persp((narrow ? 52 : 38) * Math.PI / 180, w / h, 0.5, 400);
    const vp = mul(pm, lookAt(eye, c.at));
    gl.viewport(0, 0, w, h);
    gl.clearColor(sky[0], sky[1], sky[2], CUT ? 0 : 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // points: stars, sun, moon (sun/moon follow view direction so they sit in the sky)
    const sunPos: V3 = [sunDir[0] * 190, sunDir[1] * 190, sunDir[2] * 190];
    pArr.set([sunPos[0], sunPos[1], sunPos[2], 1, -sunPos[0], Math.abs(sunPos[1]) * 0.8 + 60, -sunPos[2], 2], 260 * 4);
    gl.useProgram(Q); gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.bufferSubData(gl.ARRAY_BUFFER, 260 * 16, pArr.subarray(260 * 4));
    gl.enableVertexAttribArray(aP); gl.vertexAttribPointer(aP, 4, gl.FLOAT, false, 16, 0);
    gl.uniformMatrix4fv(qVP, false, vp); gl.uniform1f(qScale, scale * 2); gl.uniform1f(qDay, day);
    if (!CUT) { gl.disable(gl.DEPTH_TEST); gl.drawArrays(gl.POINTS, 0, 262); gl.enable(gl.DEPTH_TEST); }
    gl.disableVertexAttribArray(aP);
    // world
    if (vid && vidDirty && vidPlaying && vid.readyState >= 2) { vidDirty = false; upload(vid); }
    gl.useProgram(P); gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    const B = STRIDE * 4;
    gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, B, 0);
    gl.enableVertexAttribArray(aInfo); gl.vertexAttribPointer(aInfo, 3, gl.FLOAT, false, B, 12);
    gl.enableVertexAttribArray(aAo); gl.vertexAttribPointer(aAo, 4, gl.FLOAT, false, B, 24);
    gl.enableVertexAttribArray(aUv); gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, B, 40);
    gl.uniformMatrix4fv(uVP, false, vp); gl.uniform1f(uTime, t); gl.uniform1f(uTimeF, t % 600); gl.uniform3fv(uCam, eye);
    gl.uniform3fv(uSky, sky); gl.uniform1f(uFog, CUT ? 0 : 1); gl.uniform1f(uDay, day); gl.uniform3fv(uSun, sunDir);
    gl.uniform3fv(uL, LP); gl.uniform3fv(uLc, LC);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(uVid, 0); gl.uniform1f(uVidOn, vidOn);
    gl.drawArrays(gl.TRIANGLES, 0, nSolid);
    gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, nSolid, nClear); gl.depthMask(true);
    gl.disableVertexAttribArray(aPos); gl.disableVertexAttribArray(aInfo); gl.disableVertexAttribArray(aAo); gl.disableVertexAttribArray(aUv);
    if (o.onFrame) {
      const r = canvas.getBoundingClientRect();
      o.onFrame((p) => {
        const x = vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12], y = vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13];
        const ww = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15];
        return [(x / ww * 0.5 + 0.5) * r.width, (1 - (y / ww * 0.5 + 0.5)) * r.height, ww];
      }, { t, day });
    }
  }
  const loop = (now: number) => { if (!running) return; frame(now); raf = requestAnimationFrame(loop); };
  let hiddenAt = 0;
  const start = () => { if (running || o.still || !visible || document.hidden) return; running = true; last = 0; if (hiddenAt) { tPaused += (performance.now() - hiddenAt) / 1000; hiddenAt = 0; } playVid(); raf = requestAnimationFrame(loop); };
  const stop = () => { if (!running) return; running = false; cancelAnimationFrame(raf); hiddenAt = performance.now(); pauseVid(); };
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? start() : stop(); });
  io.observe(canvas);
  frame(performance.now());
  start();
  return {
    setProgress(p: number) { target = p; if (o.still) frame(performance.now()); },
    setPointer(x: number, y: number) { mx = x; my = y; },
    setDay(d: number | null) { dayTarget = d; if (o.still && d !== null) { dayVal = d; frame(performance.now()); } },
    get day() { return dayVal; },
  };
}
