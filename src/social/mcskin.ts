import { SKIN_API } from '../config';

/**
 * Minecraft: Java Edition skin by player name.
 *
 * 1. playerdb.co (CORS) turns the name into the profile's real texture on textures.minecraft.net (CORS),
 *    and tells a name that doesn't exist apart from a network problem.
 * 2. If that lookup is down, minotar.net is the fallback. Minotar answers unknown names with Steve,
 *    so it is only used when the lookup could not answer at all.
 *
 * Result: { url } for a skin to load, or { missing: true } when no Java account has that name.
 */
export type McSkin = { url: string; missing?: false; slim?: boolean } | { url?: undefined; missing: true };

export const MC_NAME_RE = /^[A-Za-z0-9_]{3,16}$/;
const cache = new Map<string, Promise<McSkin>>();

async function lookup(name: string): Promise<McSkin> {
  const fallback: McSkin = { url: SKIN_API.replace('{name}', encodeURIComponent(name)) };
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 6000);
    const r = await fetch(`https://playerdb.co/api/player/minecraft/${encodeURIComponent(name)}`, { signal: ctl.signal, headers: { Accept: 'application/json' } });
    clearTimeout(t);
    const j = await r.json().catch(() => null) as { success?: boolean; code?: string; data?: { player?: { skin_texture?: string; properties?: { name: string; value: string }[] } } } | null;
    if (j && j.success === false && /invalid_username|not_found|unknown/i.test(j.code || '')) return { missing: true };
    const p = j?.data?.player;
    if (!r.ok || !p) return fallback;
    let slim = false;
    let url = p.skin_texture || '';
    try {
      const tex = p.properties?.find((x) => x.name === 'textures');
      if (tex) {
        const d = JSON.parse(atob(tex.value)) as { textures?: { SKIN?: { url?: string; metadata?: { model?: string } } } };
        url = d.textures?.SKIN?.url || url;
        slim = d.textures?.SKIN?.metadata?.model === 'slim';
      }
    } catch { /* keep skin_texture */ }
    // No custom skin: Mojang's default for this account isn't in the profile, so let minotar pick the right default.
    if (!url) return fallback;
    return { url: url.replace(/^http:\/\//, 'https://'), slim };
  } catch {
    return fallback;
  }
}

/** Cached per name for this page view. */
export function mcSkin(name: string): Promise<McSkin> {
  const k = name.trim().toLowerCase();
  if (!MC_NAME_RE.test(k)) return Promise.resolve({ missing: true });
  if (!cache.has(k)) cache.set(k, lookup(name.trim()));
  return cache.get(k)!;
}
