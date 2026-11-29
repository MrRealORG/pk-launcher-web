/*
 * Tiny Minecraft-player renderer. WebGL1, no libraries.
 * Player = 6 boxes + 6 outer-layer boxes, textured from a 64x64 skin (64x32 legacy skins are
 * converted, slim 3px arms detected). UVs follow Minecraft's ModelBox layout face by face.
 * Model space: 1 unit = 1 skin pixel, y up, feet at y=0, the player faces +z (towards the camera).
 * Renders on demand: full rate while something moves, ~30 fps for idle breathing, and the loop
 * stops when the canvas is off-screen or the tab is hidden. DPR is capped.
 */
type V3 = [number, number, number];
type M4 = Float32Array;

// Per-face light: soft directional (from upper front left) + ambient, a touch of Minecraft's
// "top bright, bottom dark" face shading. Alpha-tested: outer-layer holes are discarded.
const VS = `attribute vec3 p;attribute vec2 t;attribute vec3 n;uniform mat4 M,P;varying vec2 vt;varying float l;
void main(){vt=t;vec3 nn=normalize(mat3(M)*n);l=.62+.38*max(dot(nn,normalize(vec3(-.45,.75,.85))),0.)+.07*nn.y;gl_Position=P*M*vec4(p,1.);}`;
const FS = `precision mediump float;uniform sampler2D s;varying vec2 vt;varying float l;
void main(){vec4 c=texture2D(s,vt);if(c.a<.5)discard;gl_FragColor=vec4(c.rgb*min(l,1.04),1.);}`;
// Soft round shadow on the floor plane (premultiplied, the canvas is premultiplied too).
const SVS = `attribute vec3 p;attribute vec2 t;attribute vec3 n;uniform mat4 M,P;varying vec2 q;void main(){q=t*2.-1.;gl_Position=P*M*vec4(p,1.);}`;
const SFS = `precision mediump float;varying vec2 q;uniform float a;void main(){float d=length(q);float k=a*(1.-smoothstep(.35,1.,d));gl_FragColor=vec4(0.,0.,0.,k);}`;

/* ---------- mat4 (column-major) ---------- */
const I = (): M4 => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
function mul(a: M4, b: M4): M4 {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s;
  }
  return o;
}
const T = (x: number, y: number, z: number): M4 => { const m = I(); m[12] = x; m[13] = y; m[14] = z; return m; };
const S = (x: number, y: number, z: number): M4 => { const m = I(); m[0] = x; m[5] = y; m[10] = z; return m; };
function R(axis: 0 | 1 | 2, a: number): M4 {
  const m = I(), c = Math.cos(a), s = Math.sin(a);
  if (axis === 0) { m[5] = c; m[6] = s; m[9] = -s; m[10] = c; }
  else if (axis === 1) { m[0] = c; m[2] = -s; m[8] = s; m[10] = c; }
  else { m[0] = c; m[1] = s; m[4] = -s; m[5] = c; }
  return m;
}
function persp(fov: number, asp: number, n: number, f: number): M4 {
  const m = new Float32Array(16), t = 1 / Math.tan(fov / 2);
  m[0] = t / asp; m[5] = t; m[10] = (f + n) / (n - f); m[11] = -1; m[14] = 2 * f * n / (n - f); return m;
}
const chain = (...ms: M4[]) => ms.reduce((a, b) => mul(a, b));
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const ease = (x: number) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

/* ---------- box geometry with Minecraft skin UVs ---------- */
// Box w x h x d (pixels) with its min corner at `o`, skin uv origin (u,v), grown by `inf` on every side.
// Each face lists its corners as seen from outside: top-left, top-right, bottom-right, bottom-left
// (clockwise), and the skin rect that lands there, top-left first. Matches Minecraft's ModelBox:
//   top    (u+d,     v,   w, d)  texture top row = back edge, bottom row = front edge
//   bottom (u+d+w,   v,   w, d)  texture top row = back edge as well (seen from below)
//   right  (u,       v+d, d, h)  player's right side (-x)
//   front  (u+d,     v+d, w, h)
//   left   (u+d+w,   v+d, d, h)  player's left side (+x)
//   back   (u+2d+w,  v+d, w, h)
const E = 0.02; // inset in texels so nearest sampling never bleeds into the neighbouring region
function boxGeo(w: number, h: number, d: number, u: number, v: number, inf: number, o: V3, out: { P: number[]; Tc: number[]; N: number[]; Ix: number[] }) {
  const x0 = o[0] - inf, x1 = o[0] + w + inf, y0 = o[1] - inf, y1 = o[1] + h + inf, z0 = o[2] - inf, z1 = o[2] + d + inf;
  const F: [V3, V3, V3, V3, number[], V3][] = [
    [[x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [x0, y0, z1], [u + d, v + d, w, h], [0, 0, 1]],          // front
    [[x1, y1, z0], [x0, y1, z0], [x0, y0, z0], [x1, y0, z0], [u + 2 * d + w, v + d, w, h], [0, 0, -1]], // back
    [[x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [x0, y0, z0], [u, v + d, d, h], [-1, 0, 0]],             // right (-x)
    [[x1, y1, z1], [x1, y1, z0], [x1, y0, z0], [x1, y0, z1], [u + d + w, v + d, d, h], [1, 0, 0]],      // left (+x)
    [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [u + d, v, w, d], [0, 1, 0]],              // top
    [[x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0], [u + d + w, v + d, w, -d], [0, -1, 0]],    // bottom: back at top row
  ];
  const s = 1 / 64;
  for (const [a, b, c, e, r, n] of F) {
    const base = out.P.length / 3;
    out.P.push(...a, ...b, ...c, ...e);
    const [U, V, W, H] = r;
    const ua = (U + E) * s, ub = (U + W - E) * s, va = (V + Math.sign(H) * E) * s, vb = (V + H - Math.sign(H) * E) * s;
    out.Tc.push(ua, va, ub, va, ub, vb, ua, vb);
    for (let i = 0; i < 4; i++) out.N.push(...n);
    out.Ix.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
}

type PartName = 'head' | 'body' | 'rarm' | 'larm' | 'rleg' | 'lleg';
type Part = { name: PartName; pivot: V3; start: number; count: number };

export type Gesture = 'wave' | 'sixseven' | 'nod' | 'jump' | 'look' | 'walk';
/** Camera framing. yaw/pitch are added to the default 3/4 view; fit/fitW are how many skin pixels of height/width the view must hold; cy is the height the camera looks at. */
export interface View { yaw: number; pitch: number; fit: number; fitW: number; cy: number }
export interface PlayerApi {
  setView(v: Partial<View>): void;
  setSkin(src: string | HTMLImageElement | HTMLCanvasElement): Promise<void>;
  gesture(g: Gesture): void;
  headScreen(): [number, number];
  /** Test hook (freezes the loop): draw one frame with gesture `g` frozen at progress 0..1, camera yaw offset `yaw`. */
  shot(g: Gesture | null, progress: number, yaw?: number, pitch?: number): void;
  destroy(): void;
}

/* Pose: all the numbers one frame needs. Blended as a flat array so gestures never snap. */
// 0-2 head x,y,z | 3 body yaw | 4-5 rarm x,z | 6-7 larm x,z | 8 rleg x | 9 lleg x | 10 lift | 11 squash
const PN = 12;

export async function createPlayer(canvas: HTMLCanvasElement, opts: { skin: string; still?: boolean; onFrame?: () => void; dprCap?: number; view?: Partial<View> }): Promise<PlayerApi | null> {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true, depth: true, powerPreference: 'low-power' }) as WebGLRenderingContext | null;
  if (!gl) return null;
  const mk = (vs: string, fs: string) => {
    const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const p = gl.createProgram()!;
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'p'); gl.bindAttribLocation(p, 1, 't'); gl.bindAttribLocation(p, 2, 'n');
    gl.linkProgram(p);
    return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
  };
  const prog = mk(VS, FS), sprog = mk(SVS, SFS);
  if (!prog || !sprog) return null;
  const uM = gl.getUniformLocation(prog, 'M'), uP = gl.getUniformLocation(prog, 'P');
  const sM = gl.getUniformLocation(sprog, 'M'), sP = gl.getUniformLocation(sprog, 'P'), sA = gl.getUniformLocation(sprog, 'a');

  let slim = false;
  const inner: Part[] = [], outer: Part[] = [];
  let buffers: WebGLBuffer[] = [];
  let shadowStart = 0;
  function build() {
    const g = { P: [] as number[], Tc: [] as number[], N: [] as number[], Ix: [] as number[] };
    inner.length = 0; outer.length = 0;
    const aw = slim ? 3 : 4, ay = slim ? 21.5 : 22;
    // [name, w,h,d, u,v, outer u,v, min corner relative to pivot, pivot] — Minecraft PlayerModel values
    const defs: [PartName, number, number, number, number, number, number, number, V3, V3][] = [
      ['head', 8, 8, 8, 0, 0, 32, 0, [-4, 0, -4], [0, 24, 0]],
      ['body', 8, 12, 4, 16, 16, 16, 32, [-4, -12, -2], [0, 24, 0]],
      ['rarm', aw, 12, 4, 40, 16, 40, 32, [1 - aw, -10, -2], [-5, ay, 0]],
      ['larm', aw, 12, 4, 32, 48, 48, 48, [-1, -10, -2], [5, ay, 0]],
      ['rleg', 4, 12, 4, 0, 16, 0, 32, [-2, -12, -2], [-2, 12, 0]],
      ['lleg', 4, 12, 4, 16, 48, 0, 48, [-2, -12, -2], [2, 12, 0]],
    ];
    for (const isOuter of [false, true]) for (const [name, w, h, d, u, v, ou, ov, o, pivot] of defs) {
      const start = g.Ix.length;
      boxGeo(w, h, d, isOuter ? ou : u, isOuter ? ov : v, isOuter ? (name === 'head' ? 0.5 : 0.25) : 0, o, g);
      (isOuter ? outer : inner).push({ name, pivot, start, count: g.Ix.length - start });
    }
    // shadow quad on the floor (y = 0.05), uv 0..1 across it, wound clockwise when seen from above
    const b = g.P.length / 3; shadowStart = g.Ix.length;
    g.P.push(-7, 0.05, -5, 7, 0.05, -5, 7, 0.05, 5, -7, 0.05, 5);
    g.Tc.push(0, 0, 1, 0, 1, 1, 0, 1); g.N.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
    g.Ix.push(b, b + 1, b + 2, b, b + 2, b + 3);

    buffers.forEach((x) => gl!.deleteBuffer(x)); buffers = [];
    const attr = (loc: number, data: number[], size: number) => {
      const buf = gl!.createBuffer()!; buffers.push(buf);
      gl!.bindBuffer(gl!.ARRAY_BUFFER, buf); gl!.bufferData(gl!.ARRAY_BUFFER, new Float32Array(data), gl!.STATIC_DRAW);
      gl!.enableVertexAttribArray(loc); gl!.vertexAttribPointer(loc, size, gl!.FLOAT, false, 0, 0);
    };
    attr(0, g.P, 3); attr(1, g.Tc, 2); attr(2, g.N, 3);
    const ib = gl!.createBuffer()!; buffers.push(ib);
    gl!.bindBuffer(gl!.ELEMENT_ARRAY_BUFFER, ib); gl!.bufferData(gl!.ELEMENT_ARRAY_BUFFER, new Uint16Array(g.Ix), gl!.STATIC_DRAW);
  }

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
    gl.texParameteri(gl.TEXTURE_2D, k, v);

  /** Normalises any skin to a clean 64x64: legacy 64x32 conversion, opaque base layer, slim detection. */
  function normalise(img: HTMLImageElement | HTMLCanvasElement) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64;
    const x = c.getContext('2d', { willReadFrequently: true })!;
    x.imageSmoothingEnabled = false;
    const iw = (img as HTMLImageElement).naturalWidth || img.width, ih = (img as HTMLImageElement).naturalHeight || img.height;
    const legacy = iw === ih * 2;
    x.drawImage(img, 0, 0, iw, ih, 0, 0, 64, legacy ? 32 : 64);
    if (legacy) {
      // Old skins have no left arm/leg: Minecraft draws the right ones mirrored. Copy each face
      // of the right limb into the left slot, flipped, and swap the two side faces.
      const mirror = (sx: number, sy: number, dx: number, dy: number) => {
        const rects: [number, number, number, number, number, number][] = [
          [4, 0, 4, 4, 4, 0], [8, 0, 4, 4, 8, 0], [0, 4, 4, 12, 8, 4], [4, 4, 4, 12, 4, 4], [8, 4, 4, 12, 0, 4], [12, 4, 4, 12, 12, 4]];
        for (const [rx, ry, w, h, tx, ty] of rects) {
          x.save(); x.translate(dx + tx + w, dy + ty); x.scale(-1, 1);
          x.drawImage(c, sx + rx, sy + ry, w, h, 0, 0, w, h); x.restore();
        }
      };
      mirror(0, 16, 16, 48); mirror(40, 16, 32, 48);
    }
    // Slim arms: the 2 columns past a 3px arm's back face are empty.
    const d = x.getImageData(54, 20, 2, 12).data; let empty = true;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 0) { empty = false; break; }
    slim = !legacy && empty;
    // Like the game: the base layer is always opaque (transparent pixels show as black, no holes).
    for (const [rx, ry, rw, rh] of [[0, 0, 32, 16], [0, 16, 64, 16], [16, 48, 32, 16]]) {
      const id = x.getImageData(rx, ry, rw, rh);
      for (let i = 3; i < id.data.length; i += 4) id.data[i] = 255;
      x.putImageData(id, rx, ry);
    }
    // Old skins often fill the hat layer with solid black. A hat with no transparent pixel at all is empty.
    const hat = x.getImageData(32, 0, 32, 16).data;
    let solid = true;
    for (let i = 3; i < hat.length; i += 4) if (hat[i] < 128) { solid = false; break; }
    if (solid) x.clearRect(32, 0, 32, 16);
    return c;
  }

  function load(src: string): Promise<HTMLImageElement> {
    return new Promise((res, rej) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = rej; im.src = src; });
  }

  async function setSkin(src: string | HTMLImageElement | HTMLCanvasElement) {
    const img = typeof src === 'string' ? await load(src) : src;
    const c = normalise(img);
    gl!.bindTexture(gl!.TEXTURE_2D, tex);
    gl!.pixelStorei(gl!.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl!.pixelStorei(gl!.UNPACK_FLIP_Y_WEBGL, false);
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, c);
    build();
    kick();
  }

  /* ---------- state ---------- */
  const still = !!opts.still;
  let target = [0, 0], look = [0, 0];      // yaw, pitch (smoothed with delta time)
  let gest: { g: Gesture; t0: number; dur: number } | null = null;
  let raf = 0, visible = true, onScreen = true, lastMove = 0, last = 0, lastDraw = 0;
  const t0 = performance.now();
  let headPos: [number, number] = [0, 0];
  const cap = Math.min(window.devicePixelRatio || 1, opts.dprCap ?? 1.5);
  let outPose: Float32Array = new Float32Array(PN), from: Float32Array | null = null, fromT = 0;
  const BLEND = 220;

  function resize() {
    const w = Math.max(1, Math.round(canvas.clientWidth * cap)), h = Math.max(1, Math.round(canvas.clientHeight * cap));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }

  /** Pose for time t (s) with gesture g at progress p (0..1). */
  function pose(t: number, g: Gesture | null, p: number): Float32Array {
    const o = new Float32Array(PN);
    const idle = still ? 0 : 1;
    // idle: breathing + Minecraft's slow arm sway, arms hang slightly outwards
    const br = Math.sin(t * 1.7) * idle, sw = Math.sin(t * 1.1) * idle;
    o[0] = look[1]; o[1] = look[0]; o[3] = look[0] * 0.2;
    o[4] = sw * 0.04; o[5] = -0.06 - br * 0.03;
    o[6] = -sw * 0.04; o[7] = 0.06 + br * 0.03;
    if (g) {
      const env = Math.sin(clamp(p, 0, 1) * Math.PI);          // 0 → 1 → 0
      const inOut = ease(Math.min(p, 1 - p) * 6);              // quick in, hold, quick out
      if (g === 'wave') {
        o[5] = -0.06 * (1 - inOut) - 2.4 * inOut + Math.sin(t * 12) * 0.32 * inOut;
        o[4] = -0.15 * inOut; o[2] = 0.1 * env;
      } else if (g === 'sixseven') {
        // "6 7": both forearms out, palms up, alternating up and down like a scale
        const s = Math.sin(p * Math.PI * 2 * 5) * inOut;
        o[4] = -1.3 * inOut + s * 0.42; o[5] = -0.06 - 0.1 * inOut;
        o[6] = -1.3 * inOut - s * 0.42; o[7] = 0.06 + 0.1 * inOut;
        o[0] += s * 0.07; o[2] = Math.sin(p * Math.PI * 4) * 0.1 * inOut;
      } else if (g === 'nod') {
        o[0] += Math.sin(p * Math.PI * 4) * 0.3 * env;
        o[5] -= 0.25 * env; o[7] += 0.25 * env;
      } else if (g === 'look') {
        o[1] += Math.sin(p * Math.PI * 2) * 0.85 * env; o[3] += Math.sin(p * Math.PI * 2) * 0.15 * env;
      } else if (g === 'walk') {
        const w = Math.sin(p * Math.PI * 2 * 3) * inOut;
        o[8] = w * 0.6; o[9] = -w * 0.6; o[4] = -w * 0.55; o[6] = w * 0.55;
        o[10] = Math.abs(Math.cos(p * Math.PI * 2 * 3)) * 0.6 * inOut;
      } else if (g === 'jump') {
        // crouch 0-.16, air .16-.80 (eased parabola), land .80-1 with a small settle
        const A = 0.16, L = 0.8;
        if (p < A) { const k = ease(p / A); o[11] = -0.05 * k; }
        else if (p < L) {
          const q = (p - A) / (L - A);
          o[10] = 7 * 4 * q * (1 - q);
          o[11] = 0.035 * Math.sin(q * Math.PI) - 0.05 * (1 - ease(q * 5));
        } else { const k = (p - L) / (1 - L); o[11] = -0.045 * Math.sin(k * Math.PI); }
        const air = p < A ? 0 : p < L ? Math.sin(((p - A) / (L - A)) * Math.PI) : 0;
        const lead = ease(p / 0.3) * (1 - ease((p - 0.75) / 0.25));
        o[5] -= 0.3 * lead; o[7] += 0.3 * lead;            // arms lift out a little
        o[4] -= 0.2 * air; o[6] -= 0.2 * air;
        o[8] = -0.22 * air; o[9] = 0.18 * air;             // legs tuck a little, one forward
        o[0] -= 0.12 * air;
      }
    }
    // never twist the neck further than a real one goes (keeps the camera view clean)
    o[0] = clamp(o[0], -0.45, 0.45); o[1] = clamp(o[1], -0.8, 0.8); o[3] = clamp(o[3], -0.3, 0.3);
    return o;
  }

  const FOV = 0.52;
  const view: View = { yaw: 0, pitch: 0, fit: 52, fitW: 30, cy: 20, ...opts.view };
  function render(P: Float32Array, yawOff = 0, pitchOff = 0) {
    if (!inner.length) return; // skin not built yet
    resize();
    const asp = canvas.width / canvas.height, tf = Math.tan(FOV / 2);
    // fit ~52 px of height and ~30 px of width, whatever the canvas shape (no sudden jumps)
    const dist = Math.max(view.fit / (2 * tf), view.fitW / (2 * tf * asp));
    const proj = persp(FOV, asp, Math.min(30, dist * 0.5), dist + 60);
    const cam = chain(T(0, -view.cy, -dist), R(0, 0.1 + view.pitch + pitchOff), R(1, -0.38 + view.yaw + yawOff));
    const sq = P[11];
    const root = chain(cam, T(0, P[10], 0), S(1 - sq * 0.5, 1 + sq, 1 - sq * 0.5), R(1, P[3]));
    const mats: Record<PartName, M4> = {
      head: chain(root, T(0, 24, 0), R(1, P[1] - P[3]), R(0, P[0]), R(2, P[2])),
      body: chain(root, T(0, 24, 0)),
      rarm: chain(root, T(-5, slim ? 21.5 : 22, 0), R(0, P[4]), R(2, P[5])),
      larm: chain(root, T(5, slim ? 21.5 : 22, 0), R(0, P[6]), R(2, P[7])),
      rleg: chain(root, T(-2, 12, 0), R(0, P[8])),
      lleg: chain(root, T(2, 12, 0), R(0, P[9])),
    };

    gl!.viewport(0, 0, canvas.width, canvas.height);
    gl!.clearColor(0, 0, 0, 0); gl!.clear(gl!.COLOR_BUFFER_BIT | gl!.DEPTH_BUFFER_BIT);

    // shadow first: blended, no depth write, shrinks and fades while in the air
    gl!.useProgram(sprog);
    gl!.disable(gl!.DEPTH_TEST); gl!.disable(gl!.CULL_FACE);
    gl!.enable(gl!.BLEND); gl!.blendFunc(gl!.ONE, gl!.ONE_MINUS_SRC_ALPHA);
    const h = P[10], sc = 1 - Math.min(0.35, h / 22);
    gl!.uniformMatrix4fv(sP, false, proj);
    gl!.uniformMatrix4fv(sM, false, chain(cam, S(sc, 1, sc)));
    gl!.uniform1f(sA, 0.42 * (1 - Math.min(0.55, h / 14)));
    gl!.drawElements(gl!.TRIANGLES, 6, gl!.UNSIGNED_SHORT, shadowStart * 2);
    gl!.disable(gl!.BLEND);

    // body: depth test + back-face culling for both layers (no inside faces, ever)
    gl!.useProgram(prog);
    gl!.enable(gl!.DEPTH_TEST); gl!.depthFunc(gl!.LEQUAL); gl!.depthMask(true);
    gl!.enable(gl!.CULL_FACE); gl!.cullFace(gl!.BACK); gl!.frontFace(gl!.CW);
    gl!.uniformMatrix4fv(uP, false, proj);
    for (const p of inner.concat(outer)) {
      gl!.uniformMatrix4fv(uM, false, mats[p.name]);
      gl!.drawElements(gl!.TRIANGLES, p.count, gl!.UNSIGNED_SHORT, p.start * 2);
    }
    const v = mul(proj, chain(mats.head, T(0, 12, 0)));
    const w = v[15];
    headPos = [(v[12] / w * 0.5 + 0.5) * canvas.clientWidth, (0.5 - v[13] / w * 0.5) * canvas.clientHeight];
    opts.onFrame?.();
  }

  function draw(now: number) {
    const dt = clamp((now - (last || now)) / 1000, 0, 0.1); last = now;
    const k = still ? 1 : 1 - Math.exp(-dt * 9);
    look[0] += (target[0] - look[0]) * k; look[1] += (target[1] - look[1]) * k;
    let g: Gesture | null = null, p = 0;
    if (gest) { p = (now - gest.t0) / gest.dur; if (p >= 1) { gest = null; p = 0; } else g = gest.g; }
    let P: Float32Array = pose((now - t0) / 1000, g, p);
    if (from) {
      const b = ease((now - fromT) / BLEND);
      if (b >= 1) from = null; else { const f = from; P = P.map((x, i) => f[i] + (x - f[i]) * b); }
    }
    outPose = P;
    render(P);
  }

  function loop(now: number) {
    raf = 0;
    if (!visible || !onScreen) { last = 0; return; }
    const busy = !!gest || !!from || now - lastMove < 900 || Math.abs(target[0] - look[0]) + Math.abs(target[1] - look[1]) > 0.002;
    // idle breathing at ~30 fps; pointer and gestures at full rate
    if (busy || now - lastDraw > 32) { draw(now); lastDraw = now; }
    if (!still || busy) raf = requestAnimationFrame(loop);
  }
  function kick() { if (raf === 0 && visible && onScreen) raf = requestAnimationFrame(loop); }

  const onPointer = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height * 0.28;
    target = [clamp((e.clientX - cx) / (innerWidth * 0.5), -1, 1) * 0.7, clamp((e.clientY - cy) / (innerHeight * 0.6), -1, 1) * 0.35];
    lastMove = performance.now(); kick();
  };
  addEventListener('pointermove', onPointer, { passive: true });
  const onVis = () => { visible = document.visibilityState === 'visible'; if (visible) kick(); };
  document.addEventListener('visibilitychange', onVis);
  const io = new IntersectionObserver((e) => { onScreen = e[0].isIntersecting; if (onScreen) kick(); });
  io.observe(canvas);
  const ro = new ResizeObserver(() => { lastDraw = 0; kick(); });
  ro.observe(canvas);

  await setSkin(opts.skin);
  draw(performance.now());

  return {
    setView(v) { Object.assign(view, v); lastDraw = 0; kick(); },
    setSkin,
    gesture(g) {
      from = outPose.slice(); fromT = performance.now();
      gest = { g, t0: fromT, dur: g === 'sixseven' ? 2600 : g === 'wave' ? 1900 : g === 'jump' ? 900 : g === 'walk' ? 2400 : 1400 };
      kick();
    },
    headScreen: () => headPos,
    shot(g, progress, yaw = 0, pitch = 0) { cancelAnimationFrame(raf); raf = -1; from = null; render(pose(0.4, g, progress), yaw, pitch); },
    destroy() { cancelAnimationFrame(raf); raf = -1; removeEventListener('pointermove', onPointer); document.removeEventListener('visibilitychange', onVis); io.disconnect(); ro.disconnect(); },
  };
}
