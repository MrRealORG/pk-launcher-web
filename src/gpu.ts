/**
 * Should this device run the WebGL scenes (voxel world, 3D player)?
 * No when WebGL is missing, when the browser draws WebGL in software (SwiftShader, llvmpipe:
 * a blocklisted or missing GPU, where a 3D scene would freeze the page), or with Save-Data on.
 * Those visitors keep the static posters, which show the same scene. ?3d=1 forces the 3D on.
 */
let memo: boolean | null = null;
export function fastGL(): boolean {
  if (memo !== null) return memo;
  try {
    const q = new URLSearchParams(location.search);
    if (q.get('3d') === '1' || q.has('poster')) return (memo = true);
    const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (nav.connection?.saveData) return (memo = false);
    const c = document.createElement('canvas');
    const gl = (c.getContext('webgl') || c.getContext('experimental-webgl')) as WebGLRenderingContext | null;
    if (!gl) return (memo = false);
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const r = String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    memo = !/swiftshader|llvmpipe|softpipe|software|basic render|microsoft basic/i.test(r);
  } catch { memo = false; }
  return memo;
}
