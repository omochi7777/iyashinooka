// 村の地図。単位は m、+x が東、-z が北。水面はすべて y=0
import { fbm, clamp, lerp, smooth } from './rand.js';

export const SITES = {
  red:   { x: 9.5,  z: -13.5, ry: -0.42, r: 5.2, h: 0.75, name: '赤い屋根の家' },
  mill:  { x: -13,  z: -27,   ry: 0.35,  r: 4.2, h: 4.6,  name: '青い風車の丘' },
  white: { x: 25.5, z: 5,     ry: -0.95, r: 7.0, h: 0.95, name: 'ひだまり食堂' },
  vardo: { x: -21,  z: 18,    ry: 1.95,  r: 4.6, h: 0.9,  name: '荷車の家' },
  cabin: { x: -28,  z: -9,    ry: 0.62,  r: 4.6, h: 1.1,  name: '木の小屋' },
  field: { x: 1.9,  z: -16.4, ry: -0.35, r: 3.7, h: 0.95, name: 'ひなた畑' },
};
export const POND = { x: 0, z: 1, rx: 13, rz: 8.5, name: 'しずくの池' };
export const BRIDGE = { x: -18.6, z: 2.7, len: 6.6 };
export const PIER = { x: 6.2, z0: -7.4, z1: -1.4 };
export const JETTY = { x: 12.5, z0: 39.5, z1: 47.5, name: '南の浜' };
export const HEARTH = { x: -13.6, z: 18.2, ry: 1.80, name: '焚き火のひろば' }; // 正面(ry の向き)に料理をする人が立つ
export const SPAWN = { x: 2.6, z: 14.6, yaw: 0.20, pitch: -0.07 };

const STREAM = [[-10, 1], [-15, 2.6], [-20, 2.9], [-26, 1.6], [-33, 4.2], [-40, 5.2], [-56, 4]];

export const PATHS = [
  { w: 0.85, p: [[4, 13.2], [12, 12], [17, 6.5], [17, -2], [13.2, -7.2], [6.5, -9.3], [-1, -12], [-7, -17], [-11.4, -21.8]] },
  { w: 0.85, p: [[4, 13.2], [-5, 12.8], [-12, 12.4], [-16.6, 10.5], [-18.6, 6.6], [-18.6, -1.2], [-21.5, -3.6], [-25.2, -5.2]] },
  { w: 0.70, p: [[-21.5, -3.6], [-19, -10], [-15.5, -16], [-11.4, -21.8]] },
  { w: 0.80, p: [[17, 6.5], [20.2, 8.6]] },
  { w: 0.75, p: [[4, 13.2], [6, 21], [9.5, 30], [12.5, 39.8]] },
  { w: 0.65, p: [[-12, 12.4], [-16.4, 15.6]] },
].map(({ w, p }) => ({ w, p: catmull(p) }));

function catmull(p, n = 10) {
  const o = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
    for (let j = 0; j < n; j++) {
      const t = j / n, t2 = t * t, t3 = t2 * t;
      o.push([0, 1].map(k => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3)));
    }
  }
  o.push(p[p.length - 1]);
  return o;
}
const STREAM_C = catmull(STREAM);

export function polyDist(pts, x, z) {
  let m = 1e9;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], dx = bx - ax, dz = bz - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1));
    const d = (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2;
    if (d < m) m = d;
  }
  return Math.sqrt(m);
}
const smin = (a, b, k) => { const h = clamp(0.5 + (b - a) / (2 * k)); return lerp(b, a, h) - k * h * (1 - h); };

/** 池と小川までの符号つき距離(内側が負) */
export function waterSD(x, z) {
  const dx = x - POND.x, dz = z - POND.z, a = Math.atan2(dz / POND.rz, dx / POND.rx);
  const q = Math.hypot(dx / POND.rx, dz / POND.rz) + 0.05 * Math.sin(3 * a + 1) + 0.035 * Math.sin(5 * a + 0.4);
  const pond = (q - 1) * 9;
  const s = polyDist(STREAM_C, x, z) - 1.75 - 0.35 * Math.sin(x * 0.6);
  return { pond, stream: s, sd: smin(pond, s, 1.2) };
}

/** 海岸線までの距離(陸側が正) */
export function coastDist(x, z) {
  const a = Math.atan2(z, x);
  const R = 47 + 3.2 * Math.sin(2 * a + 1.1) + 2.2 * Math.sin(3 * a + 0.4) + 1.4 * Math.sin(5 * a + 2) + 0.6 * Math.sin(9 * a);
  return R - Math.hypot(x, z);
}

/** 地面の高さ */
export function rawHeight(x, z) {
  const hill = (cx, cz, h, s) => h * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (2 * s * s));
  let h = 0.62 + (fbm(x * 0.09 + 40, z * 0.09 + 40, 3) - 0.45) * 1.5;
  h += hill(-13, -27, 4.3, 8.5) + hill(-29, -14, 1.3, 9) + hill(27, -22, 2.7, 8) + hill(31, 22, 1.5, 7) + hill(-31, 27, 1.3, 7);
  for (const s of Object.values(SITES)) {
    const d = Math.hypot(x - s.x, z - s.z);
    h = lerp(s.h, h, smooth(s.r - 0.4, s.r + 4.5, d));
  }
  const e = coastDist(x, z), a = Math.atan2(z, x);
  const steep = 0.2 + 0.38 * smooth(0.35, 0.75, fbm(Math.cos(a) * 2 + 9, Math.sin(a) * 2 + 9, 2));
  const coast = e > 0 ? e * steep : Math.max(-6, e * 0.34);
  h = smin(h, coast, 0.55);
  const w = waterSD(x, z);
  const deep = lerp(0.85, 1.75, smooth(0.6, -3.5, w.pond));
  const bank = w.sd > 0 ? w.sd * 0.40 : -deep * (1 - Math.exp(w.sd * 0.52));
  h = smin(h, bank, 0.32);
  if (h < 0) h += (fbm(x * 0.5, z * 0.5, 3) - 0.5) * 0.28 * smooth(0, -0.5, h);
  return h;
}

export const goldenMask = (x, z) => {
  const d = Math.hypot((x + 29) / 13, (z + 11) / 11);
  return smooth(1.05, 0.62, d + (fbm(x * 0.2, z * 0.2, 3) - 0.5) * 0.7);
};
