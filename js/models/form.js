// 模型共通の曲面。村の Kit に入れ、同じ材質の部品は最後に一つにまとめる。
import * as T from '../../vendor/three/three.module.min.js';
import { geom } from '../kit.js';
import { clamp, lerp } from '../rand.js';

export const TAU = Math.PI * 2;
export const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const tint = (a, b, t) => new T.Color(a).lerp(new T.Color(b), clamp(t));
export const shade = (a, f) => new T.Color(a).multiplyScalar(f);
export const up = vec(0, 1, 0);

// u は幅方向、v は長さ方向。返り値は [位置(Vector3), 色, U, V]。
export function surface(n, m, at, { flip = false, loop = false } = {}) {
  const p = [], c = [], uv = [], idx = [], col = new T.Color();
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
    const [v, color, u0 = i / n, v0 = j / m] = at(i / n, j / m, i, j);
    p.push(v.x, v.y, v.z);
    if (color != null) { col.set(color); c.push(col.r, col.g, col.b); }
    uv.push(u0, v0);
    if (i === n || j === m) continue;
    const a = i + j * (n + 1), b = a + 1, d = a + n + 1, e = d + 1;
    if (flip) idx.push(a, d, b, d, e, b);
    else idx.push(a, b, d, b, e, d);
  }
  const g = geom(p, null, uv, idx);
  if (c.length) g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  if (loop) {
    const N = g.attributes.normal, v = vec(), w = vec();
    for (let j = 0; j <= m; j++) {
      const i = j * (n + 1);
      v.fromBufferAttribute(N, i).add(w.fromBufferAttribute(N, i + n)).normalize();
      for (const a of [i, i + n]) N.setXYZ(a, v.x, v.y, v.z);
    }
  }
  return g;
}

export function put(k, g, mat, color = null, o = {}) {
  k.add(g, 0, 0, 0, color, mat, { j: 0, ...o });
}

export function bead(k, at, size, color, mat, rot, seg = 9) {
  const r = Array.isArray(size) ? size : [size, size, size];
  k.ball(...at, 1, color, mat, { j: 0, r: rot, s: r, seg, seg2: Math.max(4, Math.round(seg * 0.63)) });
}

// 太さを変えながら曲線をなぞる。各制御点は [x, y, z, 半径]。
// 断面を少しずつ回して前の面の向きを引き継ぎ、急なカーブでもねじれないようにする。
export function stem(k, pts, color, mat = 'petal', options = {}) {
  const { n = (pts.length - 1) * 3, sides = 6, shape, tip, end = false } = options;
  const curve = new T.CatmullRomCurve3(pts.map(p => vec(...p)));
  const length = curve.getLength();
  let dir, right, side, center, width;
  const g = surface(sides, n, (u, t, i) => {
    if (i === 0) {
      const s = t * (pts.length - 1), a = Math.min(Math.floor(s), pts.length - 2);
      width = lerp(pts[a][3], pts[a + 1][3], s - a);
      center = curve.getPoint(t);
      const next = curve.getTangent(t);
      if (dir) right.applyQuaternion(new T.Quaternion().setFromUnitVectors(dir, next));
      else right = vec().crossVectors(next, Math.abs(next.y) > 0.9 ? vec(0, 0, 1) : up).normalize();
      dir = next;
      side = vec().crossVectors(dir, right).normalize();
    }
    const a = TAU * u;
    const [r, c = color] = shape ? shape(width, a, t) : [width, tip ? tint(color, tip, t) : color];
    const p = center.clone().addScaledVector(right, r * Math.cos(a)).addScaledVector(side, r * Math.sin(a));
    return [p, c, length * t, u * TAU * pts[0][3]];
  }, { loop: true });
  put(k, g, mat);
  if (end) for (const p of [pts[0], pts[pts.length - 1]]) bead(k, p.slice(0, 3), p[3], color, mat, null, sides);
}

// 細い葉から丸い花弁まで。mid(t) は主脈、side は葉の左右、normal は表の向き。
export function blade(k, mid, side, normal, width, base, tip, opt = {}) {
  const { n = 5, across = 2, mat = 'petal', shape = t => Math.sin(Math.PI * t) ** 0.74,
    cup = 0.22, vein = 0.13, twist = 0, ripple = 0, flip = false, paint } = opt;
  const g = surface(across, n, (u, v, i, j) => {
    const t = opt.round ? 1 - (1 - v) ** 1.58 : v;
    const e = 2 * u - 1, w = width * Math.max(0.008, shape(t));
    const p = mid(t).addScaledVector(side, e * w).addScaledVector(normal,
      w * (e * e * cup + twist * e * t + ripple * e * Math.sin(t * 11 + e)));
    const col = paint ? paint(t, e, i, j) : tint(base, tip, t).multiplyScalar(1 + (e === 0 ? vein : -0.05 * e));
    return [p, col];
  }, { flip });
  put(k, g, mat);
}

// 曲げた薄板を、水平角 a の方向に伸ばす。rise と arc で垂れ具合を変える。
export function leaf(k, origin, a, span, rise, arc, w, base, tip, opt = {}) {
  const radial = vec(Math.cos(a), 0, Math.sin(a)), side = vec(-radial.z, 0, radial.x);
  const normal = vec().crossVectors(side, vec().copy(radial).multiplyScalar(span).addScaledVector(up, rise)).normalize();
  const mid = t => vec(...origin).addScaledVector(radial, span * (t + (opt.bend || 0) * t * (t - 1)))
    .addScaledVector(up, t * rise + Math.sin(t * Math.PI) * arc).addScaledVector(side, (opt.drift || 0) * t * t);
  blade(k, mid, side, normal, w, base, tip, opt);
  return mid;
}

// 接線が連続した回転体。輪郭、色むら、縦筋を一つの面に書き込める。
export function spun(k, rows, mat, color, sides = 32, warp) {
  const g = surface(sides, rows.length - 1, (u, t, i, j) => {
    const [r, y, c] = rows[j], a = u * TAU;
    const v = vec(Math.sin(a) * Math.max(0.00001, r), y, Math.cos(a) * Math.max(0.00001, r));
    if (warp) warp(v, a, t, j);
    return [v, c || (typeof color === 'function' ? color(v, a, t, j) : color)];
  }, { loop: true });
  put(k, g, mat);
}

export function ring(k, x, y, z, r, wire, c, mat = 'brass', segments = 32, rot = [Math.PI / 2, 0, 0]) {
  k.add(new T.TorusGeometry(r, wire, 6, segments), x, y, z, c, mat, { j: 0, r: rot });
}

