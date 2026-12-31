// 部品を組み立てて素材ごとに 1 メッシュへまとめる、小さな模型キット
import * as THREE from '../vendor/three/three.module.min.js';
import { rng, noise3 } from './rand.js';

const _c = new THREE.Color(), _v = new THREE.Vector3(), _n = new THREE.Vector3();
const _m = new THREE.Matrix4(), _nm = new THREE.Matrix3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const UP = new THREE.Vector3(0, 1, 0);

/** 角を面取りした箱。面取りがハイライトを拾い、木や紙の工作らしく見える */
export function chamferBox(w, h, d, b = 0.02) {
  b = Math.min(b, w * 0.45, h * 0.45, d * 0.45);
  const x = w / 2, y = h / 2, z = d / 2, pos = [], nor = [], uv = [], idx = [];
  const long = Math.max(w, h, d), axis = long === w ? 0 : long === h ? 1 : 2;
  const id = {};
  const S = [-1, 1];
  for (const sx of S) for (const sy of S) for (const sz of S) for (let f = 0; f < 3; f++) {
    const s = [sx, sy, sz];
    const p = [sx * (x - (f === 0 ? 0 : b)), sy * (y - (f === 1 ? 0 : b)), sz * (z - (f === 2 ? 0 : b))];
    const n = [0, 0, 0]; n[f] = s[f];
    id[[sx, sy, sz, f]] = pos.length / 3;
    pos.push(...p); nor.push(...n);
    // 木目が長い辺に沿うよう、u を長辺方向にとる
    const others = [0, 1, 2].filter(a => a !== axis);
    uv.push(p[axis], f === others[0] ? p[others[1]] : f === others[1] ? p[others[0]] : p[others[0]] + p[others[1]] * 0.3);
  }
  const tri = (a, bb, c) => {
    const A = pos.slice(a * 3, a * 3 + 3), B = pos.slice(bb * 3, bb * 3 + 3), C = pos.slice(c * 3, c * 3 + 3);
    const nx = (B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]);
    const ny = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]);
    const nz = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
    const out = nx * (A[0] + B[0] + C[0]) + ny * (A[1] + B[1] + C[1]) + nz * (A[2] + B[2] + C[2]);
    out >= 0 ? idx.push(a, bb, c) : idx.push(a, c, bb);
  };
  const quad = (a, bb, c, dd) => { tri(a, bb, c); tri(a, c, dd); };
  for (let f = 0; f < 3; f++) {
    const [u, v] = [0, 1, 2].filter(a => a !== f);
    for (const s of S) {
      const k = (su, sv) => { const t = []; t[f] = s; t[u] = su; t[v] = sv; return id[[...t, f]]; };
      quad(k(-1, -1), k(1, -1), k(1, 1), k(-1, 1));
    }
    for (const su of S) for (const sv of S) { // f 軸に平行な辺の面取り
      const k = (sf, face) => { const t = []; t[f] = sf; t[u] = su; t[v] = sv; return id[[...t, face]]; };
      quad(k(-1, u), k(1, u), k(1, v), k(-1, v));
    }
  }
  for (const sx of S) for (const sy of S) for (const sz of S) tri(id[[sx, sy, sz, 0]], id[[sx, sy, sz, 1]], id[[sx, sy, sz, 2]]);
  return geom(pos, nor, uv, idx);
}

export function geom(pos, nor, uv, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv || new Array(pos.length / 3 * 2).fill(0), 2));
  if (idx) g.setIndex(idx);
  if (!nor) g.computeVertexNormals();
  return g;
}

/** いびつな丸石・茂みの芯など */
export function blob(r, detail, amp, seed = 0, flat = false) {
  let g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    _v.fromBufferAttribute(p, i);
    const k = r * (1 + (noise3(_v.x * 1.4 + seed, _v.y * 1.4 + seed * 1.7, _v.z * 1.4 - seed) - 0.5) * 2 * amp);
    p.setXYZ(i, _v.x * k, _v.y * k, _v.z * k);
  }
  if (flat) { g.computeVertexNormals(); return g; }
  return smoothNormals(g);
}

/** 位置が同じ頂点の法線を平均して、なめらかにする */
export function smoothNormals(g) {
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, m = new Map();
  const key = i => `${Math.round(p.getX(i) * 1e3)},${Math.round(p.getY(i) * 1e3)},${Math.round(p.getZ(i) * 1e3)}`;
  for (let i = 0; i < p.count; i++) {
    const k = key(i), a = m.get(k) || [0, 0, 0];
    a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); m.set(k, a);
  }
  for (let i = 0; i < p.count; i++) { const a = m.get(key(i)); _n.set(...a).normalize(); n.setXYZ(i, _n.x, _n.y, _n.z); }
  return g;
}

export function lathe(pts, seg = 16) {
  return new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(Math.max(p[0], 0.0001), p[1])), seg);
}

/** 上がアーチになった板(扉・窓・看板) */
export function archPlate(w, h, d, bevel = 0.02) {
  const s = new THREE.Shape(), r = w / 2;
  s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r);
  s.absarc(0, h - r, r, 0, Math.PI, false); s.lineTo(-r, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 9 });
  g.translate(0, 0, -(d - bevel * 2) / 2);
  return g;
}

/** 柄もの。nx × ny のます目を 1 ますずつ塗り分ける。shape(u, v) → [x, y, z]、color(i, j, u, v) → 色(null なら抜く) */
export function patch(nx, ny, color, shape, { two = false } = {}) {
  const pos = [], uv = [], col = [], idx = [], c = new THREE.Color();
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const q = color(i, j, (i + 0.5) / nx, (j + 0.5) / ny); if (q === null) continue; c.set(q); const o = pos.length / 3;
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const p = shape((i + a) / nx, (j + b) / ny); pos.push(...p); uv.push((i + a) / nx, (j + b) / ny); col.push(c.r, c.g, c.b); }
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3); if (two) idx.push(o, o + 2, o + 1, o, o + 3, o + 2);
  }
  const g = geom(pos, null, uv, idx); smoothNormals(g); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}

export class Kit {
  constructor(seed = 1) {
    this.buckets = {};
    this.r = rng(seed);
    this.stack = [];
    this.m = new THREE.Matrix4();
  }

  /** この中で置いた物は (x,y,z) を原点、ry を向きとして配置される */
  at(x, y, z, ry, fn, s = 1) {
    this.stack.push(this.m.clone());
    _q.setFromAxisAngle(UP, ry);
    this.m.multiply(_m.compose(_v.set(x, y, z), _q, _n.set(s, s, s)));
    fn(this);
    this.m = this.stack.pop();
    return this;
  }

  /** @param o {r:[rx,ry,rz], s:[sx,sy,sz], j:色ムラ, ao:[y0,y1,暗さ]} */
  add(g, x, y, z, color, mat = 'clay', o = {}) {
    const b = this.buckets[mat] || (this.buckets[mat] = { p: [], n: [], u: [], c: [], i: [] });
    const r = o.r || [0, 0, 0], s = o.s || [1, 1, 1];
    const M = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(r[0], r[1], r[2], 'YXZ')), new THREE.Vector3(s[0], s[1], s[2]));
    M.premultiply(this.m);
    _nm.getNormalMatrix(M);
    const P = g.attributes.position, N = g.attributes.normal, UVA = g.attributes.uv, base = b.p.length / 3;
    const jit = o.j ?? 0.07, k = 1 + (this.r() - 0.5) * 2 * jit, warm = (this.r() - 0.5) * jit * 0.5;
    const fnCol = typeof color === 'function', own = !color && g.attributes.color; // 色を持つ形(柄もの)は、その色のまま
    if (!fnCol && !own) _c.set(color);
    const uo = this.r() * 9, vo = this.r() * 9;
    for (let i = 0; i < P.count; i++) {
      if (fnCol) _c.set(color(P.getX(i), P.getY(i), P.getZ(i))); else if (own) _c.fromBufferAttribute(own, i);
      const ly = P.getY(i);
      _v.fromBufferAttribute(P, i).applyMatrix4(M); b.p.push(_v.x, _v.y, _v.z);
      _n.fromBufferAttribute(N, i).applyMatrix3(_nm).normalize(); b.n.push(_n.x, _n.y, _n.z);
      b.u.push((UVA ? UVA.getX(i) : 0) + (mat === 'glass' || o.keepUV ? 0 : uo), (UVA ? UVA.getY(i) : 0) + (mat === 'glass' || o.keepUV ? 0 : vo));
      let a = k;
      if (o.ao) a *= 1 - o.ao[2] * (1 - Math.min(1, Math.max(0, (ly - o.ao[0]) / (o.ao[1] - o.ao[0]))));
      b.c.push(_c.r * a * (1 + warm), _c.g * a, _c.b * a * (1 - warm));
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) b.i.push(base + g.index.getX(i));
    else for (let i = 0; i < P.count; i++) b.i.push(base + i);
    return this;
  }

  /** 箱。y は底面の高さ */
  box(x, y, z, w, h, d, color, mat = 'wood', o = {}) {
    return this.add(chamferBox(w, h, d, o.b ?? 0.018), x, y + h / 2, z, color, mat, o);
  }

  cyl(x, y, z, r0, r1, h, color, mat = 'wood', o = {}) {
    const b = Math.min(o.b ?? 0.015, h * 0.4, Math.max(r0, r1) * 0.4);
    const seg = o.seg || 14;
    const g = lathe([[0, 0], [r0 - b, 0], [r0, b], [r1, h - b], [r1 - b, h], [0, h]], seg);
    const uv = g.attributes.uv, p = g.attributes.position; // 木目を縦に
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getY(i), uv.getX(i) * Math.max(r0, r1) * 6.28);
    return this.add(flatCaps(g), x, y, z, color, mat, o);
  }

  /** 2 点を結ぶ角材・丸棒 */
  beam(a, b, w, h, color, mat = 'wood', o = {}) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B);
    const mid = A.clone().add(B).multiplyScalar(0.5), dir = B.sub(A).normalize();
    const g = o.round ? new THREE.CylinderGeometry(w / 2, h / 2, L, o.seg || 8) : chamferBox(w, L, h, o.b ?? 0.015);
    if (o.round) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * L, uv.getX(i) * w * 3); }
    const q = new THREE.Quaternion().setFromUnitVectors(UP, dir);
    if (o.roll) q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, o.roll));
    const e = new THREE.Euler().setFromQuaternion(q, 'YXZ');
    return this.add(g, mid.x, mid.y, mid.z, color, mat, { ...o, r: [e.x, e.y, e.z] });
  }

  tube(pts, r, color, mat = 'metal', o = {}) {
    const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
    return this.add(new THREE.TubeGeometry(c, o.n || pts.length * 6, r, o.seg || 6), 0, 0, 0, color, mat, o);
  }

  ball(x, y, z, r, color, mat = 'clay', o = {}) {
    return this.add(new THREE.SphereGeometry(r, o.seg || 14, o.seg2 || 10), x, y, z, color, mat, o);
  }

  rock(x, y, z, r, color = '#9a958c', o = {}) {
    const s = o.s || [1, 0.7 + this.r() * 0.3, 1];
    return this.add(blob(r, o.detail ?? 2, o.amp ?? 0.34, this.r() * 50, o.flat ?? false), x, y, z, color, 'stone', { r: [this.r() * 0.5, this.r() * 6, this.r() * 0.5], ...o, s });
  }

  /** 現在の座標系での点をワールド座標に直す */
  world(x, y, z) { return new THREE.Vector3(x, y, z).applyMatrix4(this.m); }

  build(mats, name = 'kit') {
    const g = new THREE.Group(); g.name = name;
    for (const [k, b] of Object.entries(this.buckets)) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3));
      geo.setIndex(b.i);
      const m = new THREE.Mesh(geo, mats[k]);
      m.name = `${name}:${k}`;
      m.castShadow = k !== 'glow' && k !== 'glass';
      m.receiveShadow = true;
      m.layers.enable(1); // 1 = 水面に映るもの
      g.add(m);
    }
    this.buckets = {};
    return g;
  }
}

// Lathe の法線は上下の面でも丸まるので、面ごとに立て直す
function flatCaps(g) {
  const n = g.toNonIndexed();
  n.computeVertexNormals();
  const src = n.attributes.normal, p = n.attributes.position, m = new Map();
  // 近い向きの法線だけを平均する(角度しきい値つきスムージング)
  const key = i => `${Math.round(p.getX(i) * 2e3)},${Math.round(p.getY(i) * 2e3)},${Math.round(p.getZ(i) * 2e3)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i); if (!m.has(k)) m.set(k, []); m.get(k).push([src.getX(i), src.getY(i), src.getZ(i)]); }
  const out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const a = [src.getX(i), src.getY(i), src.getZ(i)]; let x = 0, y = 0, z = 0;
    for (const o of m.get(key(i))) if (o[0] * a[0] + o[1] * a[1] + o[2] * a[2] > 0.55) { x += o[0]; y += o[1]; z += o[2]; }
    const l = Math.hypot(x, y, z) || 1; out[i * 3] = x / l; out[i * 3 + 1] = y / l; out[i * 3 + 2] = z / l;
  }
  n.setAttribute('normal', new THREE.BufferAttribute(out, 3));
  return n;
}
