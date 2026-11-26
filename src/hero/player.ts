/*
 * Tiny Minecraft-player renderer. WebGL1, no libraries.
 * Player = 6 boxes (+ 6 outer-layer boxes) textured from a 64x64 skin.
 * Renders on demand: a frame is drawn only while something moves, the loop stops when the
 * canvas is off-screen or the tab is hidden, and DPR is capped.
 */
type V3 = [number, number, number];
type M4 = Float32Array;

const VS = `attribute vec3 p;attribute vec2 t;attribute vec3 n;uniform mat4 M,P;varying vec2 vt;varying float l;
void main(){vt=t;vec3 nn=normalize(mat3(M)*n);l=.58+.42*max(dot(nn,normalize(vec3(.35,.8,.9))),0.)+.08*nn.y;gl_Position=P*M*vec4(p,1.);}`;
const FS = `precision mediump float;uniform sampler2D s;varying vec2 vt;varying float l;
void main(){vec4 c=texture2D(s,vt);if(c.a<.5)discard;gl_FragColor=vec4(c.rgb*l,1.);}`;

/* ---------- mat4 ---------- */
const I = (): M4 => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
function mul(a: M4, b: M4): M4 {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s;
  }
  return o;
}
const T = (x: number, y: number, z: number): M4 => { const m = I(); m[12] = x; m[13] = y; m[14] = z; return m; };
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

/* ---------- box geometry with Minecraft skin UVs ---------- */
// box w x h x d (pixels), placed so its local origin is `o` (min corner), uv origin (u,v)
function boxGeo(w: number, h: number, d: number, u: number, v: number, inflate: number, o: V3) {
  const P: number[] = [], Tc: number[] = [], N: number[] = [], Ix: number[] = [];
  const x0 = o[0] - inflate, x1 = o[0] + w + inflate, y0 = o[1] - inflate, y1 = o[1] + h + inflate, z0 = o[2] - inflate, z1 = o[2] + d + inflate;
  // each face: 4 corners (tl, tr, br, bl as seen from outside), uv rect [u, v, w, h], normal
  const F: [V3, V3, V3, V3, number[], V3][] = [
    [[x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [x0, y0, z1], [u + d, v + d, w, h], [0, 0, 1]],          // front
    [[x1, y1, z0], [x0, y1, z0], [x0, y0, z0], [x1, y0, z0], [u + 2 * d + w, v + d, w, h], [0, 0, -1]], // back
    [[x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [x0, y0, z0], [u, v + d, d, h], [-1, 0, 0]],             // right (player's)
    [[x1, y1, z1], [x1, y1, z0], [x1, y0, z0], [x1, y0, z1], [u + d + w, v + d, d, h], [1, 0, 0]],      // left
    [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [u + d, v, w, d], [0, 1, 0]],              // top
    [[x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0], [u + d + w, v, w, d], [0, -1, 0]],         // bottom
  ];
  for (const [a, b, c, e, r, n] of F) {
    const base = P.length / 3;
    P.push(...a, ...b, ...c, ...e);
    const [U, Vv, W, H] = r; const s = 1 / 64;
    Tc.push(U * s, Vv * s, (U + W) * s, Vv * s, (U + W) * s, (Vv + H) * s, U * s, (Vv + H) * s);
    for (let i = 0; i < 4; i++) N.push(...n);
    Ix.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return { P, Tc, N, Ix };
}

type Part = { name: string; pivot: V3; start: number; count: number; outer: boolean };

export type Gesture = 'wave' | 'sixseven' | 'nod' | 'jump' | 'look';
export interface PlayerApi {
  setSkin(src: string | HTMLImageElement | HTMLCanvasElement): Promise<void>;
  gesture(g: Gesture): void;
  headScreen(): [number, number];
  destroy(): void;
}

export async function createPlayer(canvas: HTMLCanvasElement, opts: { skin: string; still?: boolean; onFrame?: () => void; dprCap?: number }): Promise<PlayerApi | null> {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' }) as WebGLRenderingContext | null;
  if (!gl) return null;
  const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  const uM = gl.getUniformLocation(prog, 'M'), uP = gl.getUniformLocation(prog, 'P');

  let slim = false;
  const parts: Part[] = [];
  let buffers: WebGLBuffer[] = [];
  function build() {
    const P: number[] = [], Tc: number[] = [], N: number[] = [], Ix: number[] = [];
    parts.length = 0;
    const aw = slim ? 3 : 4;
    // [name, w,h,d, u,v, ou,ov, origin(min corner rel. pivot), pivot]
    const defs: [string, number, number, number, number, number, number, number, V3, V3][] = [
      ['head', 8, 8, 8, 0, 0, 32, 0, [-4, 0, -4], [0, 24, 0]],
      ['body', 8, 12, 4, 16, 16, 16, 32, [-4, -12, -2], [0, 24, 0]],
      ['rarm', aw, 12, 4, 40, 16, 40, 32, [-aw, -10, -2], [-4, 22, 0]],
      ['larm', aw, 12, 4, 32, 48, 48, 48, [0, -10, -2], [4, 22, 0]],
      ['rleg', 4, 12, 4, 0, 16, 0, 32, [-2, -12, -2], [-2, 12, 0]],
      ['lleg', 4, 12, 4, 16, 48, 0, 48, [-2, -12, -2], [2, 12, 0]],
    ];
    for (const outer of [false, true]) for (const [name, w, h, d, u, v, ou, ov, o] of defs) {
      const pv = defs.find((x) => x[0] === name)![9];
      const g = boxGeo(w, h, d, outer ? ou : u, outer ? ov : v, outer ? (name === 'head' ? 0.5 : 0.25) : 0, o);
      const base = P.length / 3, start = Ix.length;
      P.push(...g.P); Tc.push(...g.Tc); N.push(...g.N); Ix.push(...g.Ix.map((i) => i + base));
      parts.push({ name, pivot: pv, start, count: g.Ix.length, outer });
    }
    buffers.forEach((b) => gl!.deleteBuffer(b)); buffers = [];
    const attr = (name: string, data: number[], size: number) => {
      const b = gl!.createBuffer()!; buffers.push(b);
      gl!.bindBuffer(gl!.ARRAY_BUFFER, b); gl!.bufferData(gl!.ARRAY_BUFFER, new Float32Array(data), gl!.STATIC_DRAW);
      const loc = gl!.getAttribLocation(prog, name); gl!.enableVertexAttribArray(loc); gl!.vertexAttribPointer(loc, size, gl!.FLOAT, false, 0, 0);
    };
    attr('p', P, 3); attr('t', Tc, 2); attr('n', N, 3);
    const ib = gl!.createBuffer()!; buffers.push(ib);
    gl!.bindBuffer(gl!.ELEMENT_ARRAY_BUFFER, ib); gl!.bufferData(gl!.ELEMENT_ARRAY_BUFFER, new Uint16Array(Ix), gl!.STATIC_DRAW);
  }

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
    gl.texParameteri(gl.TEXTURE_2D, k, v);

  /** Normalises 64x32 legacy skins to 64x64 and detects slim arms. */
  function normalise(img: HTMLImageElement | HTMLCanvasElement) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64;
    const x = c.getContext('2d', { willReadFrequently: true })!;
    x.imageSmoothingEnabled = false;
    const legacy = img.height === 32 || img.height * 2 === img.width;
    x.drawImage(img, 0, 0, 64, legacy ? 32 : 64);
    if (legacy) {
      // copy right leg/arm to left slots, mirrored per face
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
    // Old skins often fill the hat layer with solid black. Like the game, a hat layer with no
    // transparent pixel at all is treated as empty.
    const hat = x.getImageData(32, 0, 32, 16);
    let solid = true;
    for (let i = 3; i < hat.data.length; i += 4) if (hat.data[i] < 128) { solid = false; break; }
    if (solid) x.clearRect(32, 0, 32, 16);
    const d = x.getImageData(54, 20, 2, 12).data; let empty = true;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 0) { empty = false; break; }
    slim = empty;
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
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, c);
    build();
    kick();
  }

  /* ---------- state ---------- */
  const still = !!opts.still;
  let target = [0, 0], look = [0, 0];      // yaw, pitch
  let gest: { g: Gesture; t0: number; dur: number } | null = null;
  let t0 = performance.now(), last = 0, raf = 0, visible = true, onScreen = true, lastMove = 0;
  let headPos: [number, number] = [0, 0];
  const cap = Math.min(window.devicePixelRatio || 1, opts.dprCap ?? 1.5);

  function resize() {
    const w = Math.max(1, Math.round(canvas.clientWidth * cap)), h = Math.max(1, Math.round(canvas.clientHeight * cap));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }

  function draw(now: number) {
    resize();
    const t = (now - t0) / 1000;
    const k = Math.min(1, (now - (last || now)) / 1000 * 9 + (still ? 1 : 0));
    look[0] += (target[0] - look[0]) * (k || 0.15); look[1] += (target[1] - look[1]) * (k || 0.15);

    const idle = still ? 0 : 1;
    const breathe = Math.sin(t * 1.6) * idle;
    const pose: Record<string, M4> = {};
    let rArm = R(2, 0.05 + breathe * 0.03), lArm = R(2, -0.05 - breathe * 0.03), rLeg = I(), lLeg = I();
    let hx = look[1], hy = look[0], hz = 0, lift = 0;
    let bodyY = look[0] * 0.22;
    if (gest) {
      const p = (now - gest.t0) / gest.dur;
      if (p >= 1) gest = null;
      else {
        const env = Math.sin(Math.min(1, p) * Math.PI); // ease in/out
        const e2 = Math.min(1, Math.min(p, 1 - p) * 6);
        if (gest.g === 'wave') {
          rArm = chain(R(2, -2.6 * e2 + Math.sin(t * 14) * 0.35 * e2), R(0, -0.2 * e2));
          hz = 0.12 * env;
        } else if (gest.g === 'sixseven') {
          // "6 7": both forearms out, palms up, alternating up and down like a scale
          const s = Math.sin(t * 13) * e2;
          rArm = chain(R(0, -1.35 * e2 + s * 0.45), R(2, 0.12 * e2));
          lArm = chain(R(0, -1.35 * e2 - s * 0.45), R(2, -0.12 * e2));
          hx += Math.sin(t * 13) * 0.08 * e2; hz = Math.sin(t * 6.5) * 0.12 * e2;
        } else if (gest.g === 'nod') {
          hx += Math.sin(p * Math.PI * 4) * 0.35 * env;
        } else if (gest.g === 'jump') {
          lift = Math.max(0, Math.sin(p * Math.PI)) * 7;
          rArm = R(2, 0.6 * env); lArm = R(2, -0.6 * env);
          rLeg = R(0, 0.3 * env); lLeg = R(0, -0.3 * env);
        } else if (gest.g === 'look') {
          hy += Math.sin(p * Math.PI * 2) * 0.9 * env; bodyY += Math.sin(p * Math.PI * 2) * 0.15 * env;
        }
      }
    }
    hx = Math.max(-0.6, Math.min(0.6, hx)); hy = Math.max(-1.1, Math.min(1.1, hy));
    pose.head = chain(R(1, hy - bodyY), R(0, hx), R(2, hz));
    pose.body = I(); pose.rarm = rArm; pose.larm = lArm; pose.rleg = rLeg; pose.lleg = lLeg;

    const asp = canvas.width / canvas.height;
    const proj = persp(0.52, asp, 1, 400);
    const narrow = asp < 0.8 ? 1.25 : 1;
    const view = chain(T(0, -17.5 + (narrow - 1) * 0, -88 * narrow), R(0, 0.1), R(1, -0.38));
    const root = chain(view, T(0, lift + breathe * 0.15, 0), R(1, bodyY));

    gl!.viewport(0, 0, canvas.width, canvas.height);
    gl!.clearColor(0, 0, 0, 0); gl!.clear(gl!.COLOR_BUFFER_BIT | gl!.DEPTH_BUFFER_BIT);
    gl!.enable(gl!.DEPTH_TEST);
    gl!.uniformMatrix4fv(uP, false, proj);
    for (const p of parts) {
      if (p.outer) gl!.disable(gl!.CULL_FACE); else { gl!.enable(gl!.CULL_FACE); gl!.cullFace(gl!.BACK); }
      const m = chain(root, T(...p.pivot), pose[p.name]);
      gl!.uniformMatrix4fv(uM, false, m);
      gl!.drawElements(gl!.TRIANGLES, p.count, gl!.UNSIGNED_SHORT, p.start * 2);
      if (p.name === 'head' && !p.outer) {
        const v = mul(proj, chain(m, T(0, 13, 0)));
        const w = v[15];
        headPos = [(v[12] / w * 0.5 + 0.5) * canvas.clientWidth, (0.5 - v[13] / w * 0.5) * canvas.clientHeight];
      }
    }
    opts.onFrame?.();
  }

  // Note: winding — faces listed tl,tr,br,bl from outside give clockwise; flip to CCW front faces.
  gl.frontFace(gl.CW);

  function loop(now: number) {
    raf = 0;
    if (!visible || !onScreen) return;
    const busy = !!gest || now - lastMove < 900 || Math.abs(target[0] - look[0]) + Math.abs(target[1] - look[1]) > 0.002;
    // idle breathing runs at ~20 fps; pointer and gestures at full rate
    if (busy || now - last > 50) { draw(now); last = now; }
    if (!still || busy) raf = requestAnimationFrame(loop);
  }
  function kick() { if (!raf && visible && onScreen) raf = requestAnimationFrame(loop); }

  const onPointer = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height * 0.28;
    target = [Math.max(-1, Math.min(1, (e.clientX - cx) / (innerWidth * 0.5))) * 0.9, Math.max(-1, Math.min(1, (e.clientY - cy) / (innerHeight * 0.6))) * 0.55];
    lastMove = performance.now(); kick();
  };
  addEventListener('pointermove', onPointer, { passive: true });
  const onVis = () => { visible = document.visibilityState === 'visible'; if (visible) kick(); };
  document.addEventListener('visibilitychange', onVis);
  const io = new IntersectionObserver((e) => { onScreen = e[0].isIntersecting; if (onScreen) kick(); });
  io.observe(canvas);
  const ro = new ResizeObserver(() => { last = 0; kick(); });
  ro.observe(canvas);

  await setSkin(opts.skin);
  draw(performance.now());

  return {
    setSkin,
    gesture(g) { gest = { g, t0: performance.now(), dur: g === 'sixseven' ? 2600 : g === 'wave' ? 1900 : g === 'jump' ? 650 : 1400 }; kick(); },
    headScreen: () => headPos,
    destroy() { cancelAnimationFrame(raf); removeEventListener('pointermove', onPointer); document.removeEventListener('visibilitychange', onVis); io.disconnect(); ro.disconnect(); },
  };
}
