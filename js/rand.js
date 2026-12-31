// 毎回おなじ村になるよう、乱数はシード固定
export function rng(seed) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.pick = arr => arr[Math.floor(f() * arr.length)];
  f.sign = () => (f() < 0.5 ? -1 : 1);
  return f;
}

const P = new Uint8Array(512);
{
  const r = rng(7);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
}
const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
const mod = (n, m) => ((n % m) + m) % m;

/** 2D バリューノイズ。period を渡すと継ぎ目なく繰り返す */
export function vnoise(x, y, period = 256) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const u = fade(x - xi), v = fade(y - yi);
  const x0 = mod(xi, period) & 255, x1 = mod(xi + 1, period) & 255;
  const y0 = mod(yi, period) & 255, y1 = mod(yi + 1, period) & 255;
  const h = (a, b) => P[P[a] + b] / 255;
  const a = h(x0, y0), b = h(x1, y0), c = h(x0, y1), d = h(x1, y1);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}

export function fbm(x, y, oct = 4, period = 256) {
  let s = 0, amp = 0.5, n = 0, p = period;
  for (let i = 0; i < oct; i++) {
    s += vnoise(x, y, p) * amp; n += amp;
    amp *= 0.5; x *= 2; y *= 2; p = Math.min(256, p * 2);
  }
  return s / n;
}

/** 3D 風ノイズ(石や木の形をいびつにする用) */
export function noise3(x, y, z) {
  return (vnoise(x + z * 0.71 + 11.3, y - z * 0.53 + 5.1) + vnoise(y + 31.7 + x * 0.37, z + 17.9 - x * 0.29)) * 0.5;
}

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
