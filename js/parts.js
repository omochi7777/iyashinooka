// 屋根・窓・扉など、建物に共通の部品
import * as THREE from '../vendor/three/three.module.min.js';
import { chamferBox, archPlate, lathe, blob } from './kit.js';

const PI = Math.PI;

/** うろこ形の瓦 1 枚 */
function scaleTile(w, d, h) {
  const s = new THREE.Shape(), r = w / 2;
  s.moveTo(-r, -d / 2); s.lineTo(r, -d / 2); s.lineTo(r, d / 2 - r * 0.8);
  s.absellipse(0, d / 2 - r * 0.8, r, r * 0.8, 0, PI, false); s.lineTo(-r, -d / 2);
  const g = new THREE.ExtrudeGeometry(s, { depth: h * 0.5, bevelEnabled: true, bevelSize: 0.012, bevelThickness: h * 0.25, bevelSegments: 1, curveSegments: 5 });
  g.rotateX(PI / 2); g.translate(0, h * 0.5, 0);
  return g;
}

/** 斜面に瓦を葺く。原点が棟、+z へ下る。x 方向に幅 w、斜面長 len */
export function tiledSlope(k, w, len, pitch, cols, { tw = 0.34, tl = 0.36, scale = false, skip, bare = false } = {}) {
  const r = k.r, rows = Math.round(len / tl), n = Math.round(w / tw), sx = w / n, sl = len / rows;
  const g = scale ? scaleTile(sx * 0.96, sl * 1.42, 0.05) : chamferBox(sx * 0.965, 0.05, sl * 1.38, 0.014);
  if (!bare) k.add(chamferBox(w * 0.995, 0.09, len, 0.02), 0, -Math.sin(pitch) * len / 2 - 0.075, Math.cos(pitch) * len / 2, '#6b4c36', 'wood', { r: [pitch, 0, 0] });
  for (let i = 0; i < rows; i++) for (let j = -(i % 2); j < n; j++) {
    const s = (i + 0.5) * sl, x = (j + 0.5 + (i % 2) * 0.5 - n / 2) * sx;
    if (Math.abs(x) > w / 2 - sx * 0.2 || (skip && skip(x, s))) continue;
    k.add(g, x + r.range(-0.006, 0.006), -Math.sin(pitch) * s + 0.012, Math.cos(pitch) * s, r.pick(cols), 'tile', { r: [pitch - 0.085 + r.range(-0.02, 0.02), 0, r.range(-0.02, 0.02)], j: 0.1 });
  }
}

/** 切妻屋根。棟は x 方向 */
export function gableRoof(k, y, W, D, rise, over, cols, o = {}) {
  const half = D / 2, pitch = Math.atan2(rise, half), len = Math.hypot(rise, half) + over, w = W + over * 1.5;
  for (const s of [0, PI]) k.at(0, y + rise + 0.1, 0, s, () => tiledSlope(k, w, len, pitch, cols, { ...o, skip: s === 0 ? o.skip : undefined }));
  const n = Math.round(w / 0.36);
  for (let i = 0; i < n; i++) k.add(chamferBox(w / n * 0.96, 0.13, 0.24, 0.05), (i + 0.5 - n / 2) * w / n, y + rise + 0.13, 0, k.r.pick(cols), 'tile', { j: 0.1 });
  // 破風板
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const e = [sx * (w / 2 - 0.03), y + rise + 0.02, 0], f = [sx * (w / 2 - 0.03), y + rise + 0.02 - Math.sin(pitch) * len, sz * Math.cos(pitch) * len];
    k.beam(e, f, 0.06, 0.16, o.trim || '#7a5438', 'wood', { roll: 0 });
  }
}

export function gableWall(k, x, y, D, rise, th, color, mat) {
  const s = new THREE.Shape(); s.moveTo(-D / 2, 0); s.lineTo(D / 2, 0); s.lineTo(0, rise); s.lineTo(-D / 2, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false });
  k.add(g, x - th / 2, y, 0, color, mat, { r: [0, PI / 2, 0], j: 0.02 });
}

export function archShape(w, h, x = 0, y = 0) { const r = w / 2, s = new THREE.Path(); s.moveTo(x - r, y); s.lineTo(x + r, y); s.lineTo(x + r, y + h - r); s.absarc(x, y + h - r, r, 0, PI, false); s.lineTo(x - r, y); return new THREE.Shape(s.getPoints(9)); }

/** 窓。壁の表面が z=0 で外が +z */
export function windowAt(k, x, y, z, ry, w, h, o = {}) {
  const c = o.color || '#8a5e3c', r = k.r, gm = o.open ? 'pane' : 'glass', gc = o.open ? '#8fa6a8' : '#26323a', gz = o.open ? -0.05 : 0; // open: 壁に本物の穴があいた窓
  k.at(x, y, z, ry, () => {
    if (o.round) {
      const R = w / 2; k.add(new THREE.CircleGeometry(R, 40), 0, R, -0.05, gc, gm, { j: 0 }); k.add(new THREE.TorusGeometry(R + 0.03, 0.062, 10, 44), 0, R, 0.02, o.ring || '#a8623c', 'metal'); k.box(0, 0, -0.04, 0.04, w, 0.045, c); k.box(0, R - 0.02, -0.04, w, 0.04, 0.045, c);
    } else if (o.arch) {
      const g = o.open ? new THREE.ShapeGeometry(archShape(w, h), 9) : archPlate(w, h, 0.05, 0);
      const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h);
      k.add(g, 0, 0, gz, gc, gm, { j: 0 });
      const R = w / 2, n = 9;
      for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * PI; k.add(chamferBox(0.09, 0.115, R * PI / n * 1.02, 0.02), Math.cos(a) * (R + 0.04), h - R + Math.sin(a) * (R + 0.04), 0.045, o.stone ? '#cbbfac' : c, o.stone ? 'stone' : 'wood', rot(a)); }
      for (const s of [-1, 1]) k.box(s * (R + 0.04), 0, 0.045, 0.09, h - R, 0.115, o.stone ? '#cbbfac' : c, o.stone ? 'stone' : 'wood');
      k.box(0, 0, 0.05, 0.035, h - 0.04, 0.04, c); k.box(0, h * 0.42, 0.05, w, 0.035, 0.04, c); k.box(0, h * 0.72, 0.05, w * 0.92, 0.03, 0.04, c);
      k.box(0, -0.09, 0.09, w + 0.3, 0.08, 0.2, o.stone ? '#cbbfac' : c, o.stone ? 'stone' : 'wood');
    } else {
      const g = new THREE.PlaneGeometry(w, h); k.add(g, 0, h / 2, 0.02 + gz, gc, gm, { j: 0 });
      k.box(0, h, 0.05, w + 0.2, 0.09, 0.12, c); k.box(0, -0.08, 0.08, w + 0.26, 0.08, 0.2, c);
      for (const s of [-1, 1]) k.box(s * (w / 2 + 0.03), 0, 0.045, 0.08, h, 0.1, c);
      k.box(0, 0, 0.04, 0.035, h, 0.045, c); k.box(0, h * 0.5, 0.04, w, 0.035, 0.045, c);
    }
    if (o.shutter) for (const s of [-1, 1]) k.at(s * (w / 2 + 0.09), 0, 0.06, s * r.range(-0.5, -0.12), () => {
      const sw = w * 0.52; k.box(s * sw / 2, 0, 0, sw, h, 0.04, o.shutter);
      for (let i = 1; i < 7; i++) k.box(s * sw / 2, h * i / 7 - 0.02, 0.025, sw * 0.8, 0.045, 0.03, o.shutter, 'wood', { r: [0.4, 0, 0] });
    });
  });
}

/** アーチの扉 */
export function archDoor(k, x, y, z, ry, w, h, color, o = {}) {
  k.at(x, y, z, ry, () => {
    const R = w / 2, n = 11, ring = o.ring || '#c9baa2', rm = o.ringMat || 'stone', t = o.t || 0.17;
    if (!o.frame) k.add(archPlate(w, h, 0.08, 0.01), 0, 0, 0.02, color, 'wood', { j: 0.02 }); // frame: 枠の石だけ(扉は別に動く)
    if (!o.frame) for (let i = 0; i < 5; i++) { const px = (i - 2) * w / 5, ph = h - R + Math.sqrt(Math.max(0, R * R - px * px)) - 0.02; k.box(px, 0.02, 0.07, w / 5 - 0.012, ph - 0.03, 0.035, color, 'wood', { b: 0.012, j: 0.1 }); }
    for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * PI; k.add(chamferBox(t, 0.2, (R + t / 2) * PI / n * 0.97, 0.025), Math.cos(a) * (R + t / 2), h - R + Math.sin(a) * (R + t / 2), 0.06, ring, rm, { r: [0, 0, 0], ...rot(a), j: 0.1 }); }
    const m = Math.round((h - R) / 0.3);
    for (const s of [-1, 1]) for (let i = 0; i < m; i++) k.box(s * (R + t / 2), i * (h - R) / m, 0.06, t * (i % 2 ? 1 : 1.18), (h - R) / m * 0.96, 0.2, ring, rm, { b: 0.025, j: 0.1 });
    if (o.frame) return;
    for (const yy of [h * 0.24, h * 0.62]) k.box(-w * 0.16, yy, 0.095, w * 0.62, 0.05, 0.02, '#3b3632', 'metal');
    k.ball(w * 0.33, h * 0.45, 0.13, 0.042, '#c79a45', 'metal');
    if (o.peek) { k.ball(0, h * 0.7, 0.10, 0.12, '#ffbf6a', 'glow', { s: [1, 1, 0.35] }); k.add(new THREE.TorusGeometry(0.13, 0.025, 8, 18), 0, h * 0.7, 0.115, ring, 'wood'); }
  });
}
// アーチに沿って石を並べるときの回転(z 軸まわり + 奥行き方向へ向ける)
function rot(a) { const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), a).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), PI / 2)), 'YXZ'); return { r: [e.x, e.y, e.z] }; }
export { rot as archRot };

/** 植木鉢 */
export function pot(k, flora, x, y, z, s, o = {}) {
  const r = k.r, c = o.color || r.pick(['#b8623c', '#c8764a', '#a9573a', '#d8c7a8', '#7f9aa0']);
  k.add(lathe([[0, 0], [0.10 * s, 0], [0.115 * s, 0.02 * s], [0.155 * s, 0.22 * s], [0.18 * s, 0.225 * s], [0.18 * s, 0.28 * s], [0.155 * s, 0.28 * s], [0.145 * s, 0.24 * s], [0, 0.24 * s]], 16), x, y, z, c, 'clay');
  const p = k.world(x, y + 0.36 * s, z), g = o.leaf || r.pick(['#6d9440', '#83a34a', '#4f7d45', '#8fae9a']);
  flora.puff('small', p.x, p.y, p.z, 0.2 * s, 0.17 * s, 0.2 * s, g);
  const fc = o.flower ?? r.pick(['#d8453a', '#e8843a', '#e06a8e', '#f3efe2', '#e9b93a', null]);
  if (fc) for (let i = 0; i < 7; i++) { const a = i * 2.4, d = 0.14 * s * Math.sqrt((i + 0.5) / 7); k.ball(x + Math.cos(a) * d, y + (0.50 - i * 0.012) * s + r.range(-0.02, 0.02), z + Math.sin(a) * d, 0.034 * s, fc, 'cloth', { seg: 8, seg2: 6 }); }
}

/** 街灯。灯りは terrain.lamp に登録されて夜に周囲を照らす */
export function lantern(k, w, x, y, z, s = 1, o = {}) {
  const c = '#2f2c2a';
  k.add(lathe([[0, 0], [0.09 * s, 0], [0.11 * s, 0.03 * s], [0.05 * s, 0.06 * s], [0, 0.06 * s]], 6), x, y, z, c, 'metal');
  k.add(new THREE.CylinderGeometry(0.095 * s, 0.07 * s, 0.22 * s, 6), x, y + 0.17 * s, z, '#ffcf86', 'glow', { j: 0 });
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + 0.52; k.beam([x + Math.cos(a) * 0.075 * s, y + 0.05 * s, z + Math.sin(a) * 0.075 * s], [x + Math.cos(a) * 0.1 * s, y + 0.29 * s, z + Math.sin(a) * 0.1 * s], 0.012 * s, 0.012 * s, c, 'metal'); }
  k.add(lathe([[0.02 * s, 0.28 * s], [0.14 * s, 0.28 * s], [0.13 * s, 0.31 * s], [0.05 * s, 0.39 * s], [0.02 * s, 0.41 * s], [0.025 * s, 0.45 * s], [0, 0.47 * s]], 6), x, y, z, c, 'metal');
  const p = k.world(x, y + 0.17 * s, z);
  w.terrain.lamp(p, o.color || '#ffb060', o.power ?? 1, o.radius ?? 3.2);
  w.halos.push({ p, s: (o.halo ?? 1) * s, c: '#ffb765' });
}

export function lampPost(k, w, x, z, h = 2.7, o = {}) {
  const y = w.terrain.height(x, z);
  k.at(x, y, z, o.ry || 0, () => {
    k.add(lathe([[0, -0.1], [0.13, -0.1], [0.13, 0.05], [0.09, 0.09], [0.075, 0.25], [0.045, 0.33], [0.035, h * 0.55], [0.05, h * 0.57], [0.03, h * 0.6], [0.026, h - 0.03], [0.06, h], [0, h]], 10), 0, 0, 0, '#2f2c2a', 'metal');
    lantern(k, w, 0, h, 0, 1.15, { radius: 3.6 });
    if (o.sign) k.at(0, h * 0.74, 0, 0.0, () => { for (const [i, s] of [-1, 1].entries()) k.box(s * 0.12, -i * 0.2, 0.04, 0.62, 0.13, 0.03, '#efe2c4', 'wood', { r: [0, 0, s * 0.05] }); });
  });
  w.terrain.stamp(x, z, 0.16, 0.5, 0.8, 0.35);
  w.solid(x, z, 0.12);
}

export function barrel(k, x, y, z, s = 1, color = '#8f6238') {
  k.add(lathe([[0, 0], [0.2 * s, 0], [0.25 * s, 0.2 * s], [0.265 * s, 0.34 * s], [0.25 * s, 0.48 * s], [0.2 * s, 0.68 * s], [0.18 * s, 0.68 * s], [0.18 * s, 0.63 * s], [0, 0.63 * s]], 14), x, y, z, color, 'wood');
  for (const t of [0.13, 0.52]) k.add(new THREE.TorusGeometry(0.243 * s, 0.012 * s, 5, 18), x, y + t * s, z, '#3b3632', 'metal', { r: [PI / 2, 0, 0], s: [1, 1, 2] });
}

export function crate(k, x, y, z, s = 1, ry = 0, fill = null) {
  k.at(x, y, z, ry, () => {
    const c = '#b07d48';
    for (const sz of [-1, 1]) for (let i = 0; i < 3; i++) k.box(0, i * 0.12 * s, sz * 0.2 * s, 0.56 * s, 0.1 * s, 0.025 * s, c, 'wood', { j: 0.12 });
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) k.box(sx * 0.27 * s, i * 0.12 * s, 0, 0.025 * s, 0.1 * s, 0.38 * s, c, 'wood', { j: 0.12 });
    k.box(0, 0.0, 0, 0.52 * s, 0.03 * s, 0.38 * s, '#8f6238');
    if (fill) for (let i = 0; i < 12; i++) k.ball((i % 4 - 1.5) * 0.125 * s, 0.29 * s + (i % 3) * 0.015, (Math.floor(i / 4) - 1) * 0.12 * s, 0.066 * s, fill, 'clay', { seg: 9, seg2: 7, j: 0.16 });
  });
}

/** ベンチ。座るとその方向を眺められる */
export function bench(k, w, x, z, ry, name, o = {}) {
  const y = o.y ?? w.terrain.height(x, z), c = o.color || '#a8713f';
  k.at(x, y, z, ry, () => {
    if (w.models?.bench) return w.models.bench(k, o.color);
    for (let i = 0; i < 3; i++) k.box(0, 0.38, -0.13 + i * 0.14, 1.35, 0.045, 0.125, c, 'wood', { j: 0.1 });
    for (let i = 0; i < 2; i++) k.box(0, 0.58 + i * 0.17, -0.27 - i * 0.03, 1.35, 0.13, 0.04, c, 'wood', { r: [-0.16, 0, 0], j: 0.1 });
    for (const s of [-1, 1]) { k.box(s * 0.55, -0.05, 0.1, 0.07, 0.44, 0.07, '#7d5230'); k.beam([s * 0.55, -0.05, -0.2], [s * 0.55, 0.92, -0.33], 0.07, 0.06, '#7d5230'); k.box(s * 0.55, 0.32, -0.05, 0.06, 0.06, 0.42, '#7d5230'); }
  });
  if (!o.y) { w.terrain.stampBox(x, z, 1.3, 0.5, ry, 0.45, 0.6, 0.4); }
  w.wall(x, z, 1.35, 0.35, ry, y, y + 0.9);
  w.seat(x + Math.sin(ry) * 0.02, y + 0.42, z + Math.cos(ry) * 0.02, ry + PI, name);
}

export { chamferBox, archPlate, lathe, blob };
