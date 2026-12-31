// 赤い屋根の家(わたしの家)。外まわりと、窓や扉に本物の穴があいた壁、階段、動く扉
import * as THREE from '../vendor/three/three.module.min.js';
import { Kit } from './kit.js';
import { clamp, smooth } from './rand.js';
import { gableRoof, tiledSlope, windowAt, archDoor, archShape, archRot, pot, lantern, barrel, crate, chamferBox, archPlate, lathe } from './parts.js';
import { HOUSE, FLOOR, DOORS, STAIR, SIDES, WINDOWS, DORMERS, ceilY } from './rooms.js';

const S0 = STAIR.x1 - 0.1, PI = Math.PI, { W, D, H, RISE, IX, IZ } = HOUSE, RED = ['#b23a2e', '#c14a38', '#a3332b', '#cc5b43', '#b8402f'], TRIM = '#8a5e3c';
const PITCH = Math.atan2(RISE, D / 2), SN = Math.sin(PITCH), CS = Math.cos(PITCH), RIDGE = H - 0.05 + RISE + 0.1;

// ---- 形の道具 ----------------------------------------------------------------
const holeOf = o => { const u = o.p === undefined ? o.x : o.p * SIDES[o.s].u; if (o.round) { const q = new THREE.Path(); q.absarc(u, o.y + o.h / 2, o.w / 2, 0, PI * 2, false); return new THREE.Path(q.getPoints(40)); } if (o.arch || o.f0) return new THREE.Path(archShape(o.w, o.h, u, o.y).getPoints(9)); const x = o.w / 2; return new THREE.Path([[u - x, o.y], [u + x, o.y], [u + x, o.y + o.h], [u - x, o.y + o.h]].map(p => new THREE.Vector2(...p))); };
/** 穴のあいた板。外の面が z=-d0、内の面が z=-d1 */
function plate(k, pts, holes, d0, d1, color, mat, o = {}) {
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))); for (const h of holes) s.holes.push(holeOf(h));
  k.add(new THREE.ExtrudeGeometry(s, { depth: d1 - d0, bevelEnabled: false, curveSegments: 9 }), 0, 0, -d1, color, mat, { j: 0, ...o });
}
/** 横から見た形 [z, y] を、x 方向に幅 w だけ伸ばす */
function prism(k, x, pts, w, color, mat) { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(-p[0], p[1]))); k.add(new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }), x - w / 2, 0, 0, color, mat, { r: [0, PI / 2, 0], j: 0.02 }); }
/** 屋根の斜面に沿った板。s は棟からの長さ、d0..d1 は表面から下へ */
function slope(k, w, s0, s1, holes, d0, d1, side, color, mat, o = {}) {
  const x = w / 2, q = new THREE.Shape([[-x, s0], [x, s0], [x, s1], [-x, s1]].map(p => new THREE.Vector2(...p))); for (const h of holes) q.holes.push(new THREE.Path([[h.x - h.w, h.a], [h.x + h.w, h.a], [h.x + h.w, h.b], [h.x - h.w, h.b]].map(p => new THREE.Vector2(...p))));
  const g = new THREE.ExtrudeGeometry(q, { depth: d1 - d0, bevelEnabled: false }), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const s = P.getY(i), d = d0 + P.getZ(i); P.setXYZ(i, P.getX(i), RIDGE - SN * s - CS * d, CS * s - SN * d); }
  const I = []; for (let i = 0; i < P.count; i += 3) I.push(i, i + 2, i + 1); g.setIndex(I); g.computeVertexNormals(); k.at(0, 0, 0, side ? PI : 0, () => k.add(g, 0, 0, 0, color, mat, { j: 0.02, ...o }));
}
const HOLES = DORMERS.map(x => ({ x, w: 0.33, a: 1.03, b: 2.45 }));
const wallPts = (s, inner) => { // 横の壁は、屋根の形に合わせた五角形
  const d = inner ? 0.16 : 0, L = SIDES[s].len / 2 - d; return s % 2 ? [[-L, 0], [L, 0], [L, inner ? ceilY(1, L) + 0.03 : H - 0.04], [0, inner ? ceilY(1, 0) + 0.03 : RIDGE - 0.12], [-L, inner ? ceilY(1, L) + 0.03 : H - 0.04]] : [[-L, 0], [L, 0], [L, inner ? ceilY(1, IZ) + 0.03 : H], [-L, inner ? ceilY(1, IZ) + 0.03 : H]];
};
const doorHole = d => ({ x: d.x, y: d.y - 0.02, w: d.w, h: d.h + 0.02, f0: 1 });

// ---- 外まわり ------------------------------------------------------------------
export function redHouse(k, L, { flora, world, sign, out }) {
  const wall = '#d6cab8', bay = (x0, x1, z, w, d) => k.box((x0 + x1) / 2, -0.6, z, x1 - x0, 0.95, d, '#8d867b', 'stone', { b: 0.05 });
  bay(-W / 2 - 0.12, -1.3, D / 2 + 0.03, 0, 0.2); bay(-0.2, W / 2 + 0.12, D / 2 + 0.03, 0, 0.2); bay(-W / 2 - 0.12, W / 2 + 0.12, -D / 2 - 0.03, 0, 0.2); for (const s of [-1, 1]) k.box(s * (W / 2 + 0.03), -0.6, 0, 0.2, 0.95, D, '#8d867b', 'stone', { b: 0.05 });
  for (const [i, s] of SIDES.entries()) k.at(s.x, 0, s.z, s.ry, () => {
    const ws = WINDOWS.filter(w => w.s === i); plate(k, wallPts(i, false), [...ws, ...(i === 2 ? DOORS.map(doorHole) : [])], 0, 0.115, wall, 'plaster');
    for (const w of ws) windowAt(k, w.p * s.u, w.y, 0, 0, w.w, w.h, { open: true, shutter: w.shutter, arch: w.arch, round: w.round, stone: w.arch });
  });
  // 角の石と、はがれた漆喰からのぞくレンガ
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let i = 0; i < 12; i++) k.box(sx * (W / 2 - (i % 2 ? 0.055 : -0.02)), 0.33 + i * 0.335, sz * (D / 2 - (i % 2 ? -0.02 : 0.055)), i % 2 ? 0.30 : 0.14, 0.31, i % 2 ? 0.14 : 0.30, '#b7ab98', 'stone', { b: 0.03, j: 0.12 });
  for (let i = 0; i < 26; i++) { const a = k.r.pick([[-2.3, 0.66], [0.14, 3.7], [2.75, 1.5], [-1.52, 4.05]]); k.box(a[0] + k.r.range(-0.2, 0.2), a[1] + Math.floor(k.r.range(-2, 2.9)) * 0.1, D / 2 + 0.005, 0.19, 0.075, 0.03, k.r.pick(['#b06a4c', '#a55b42', '#bd7c5c']), 'stone', { b: 0.01, j: 0.15 }); }
  k.box(0, 2.2, D / 2 + 0.01, W + 0.1, 0.15, 0.08, TRIM);
  // 屋根。野地板は、屋根窓のところに穴をあけておく
  gableRoof(k, H - 0.05, W, D, RISE, 0.5, RED, { bare: true, skip: (x, s) => (Math.abs(Math.abs(x) - 1.45) < 0.36 && s > 0.95 && s < 2.5) });
  const len = Math.hypot(RISE, D / 2) + 0.5; for (const s of [0, 1]) slope(k, (W + 0.75) * 0.995, 0, len, s ? [] : HOLES, 0.03, 0.12, s, '#6b4c36', 'wood');
  for (const sx of DORMERS) k.at(sx, H + 0.55, 1.62, 0, () => {
    const s = new THREE.Shape([[-0.43, -0.2], [0.43, -0.2], [0.43, 1.0], [0, 1.36], [-0.43, 1.0]].map(p => new THREE.Vector2(...p))); s.holes.push(new THREE.Path([[-0.22, 0.16], [0.22, 0.16], [0.22, 0.72], [-0.22, 0.72]].map(p => new THREE.Vector2(...p))));
    k.add(new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: false }), 0, 0, 0.13, '#e2d8c8', 'plaster', { j: 0 }); windowAt(k, 0, 0.16, 0.2, 0, 0.44, 0.56, { color: '#a06d45', open: true });
    for (const e of [-1, 1]) { prism(k, e * 0.4, [[0.2, -0.2], [0.2, 1.0], [-0.95, 1.0]], 0.06, '#e2d8c8', 'plaster'); k.at(0, 1.42, -0.25, e * PI / 2, () => tiledSlope(k, 1.35, 0.72, 0.72, RED, { tw: 0.27, tl: 0.24 })); }
  });
  // 煙突(屋根の上だけ)
  const ry = z => RIDGE - 0.17 - Math.abs(z) * 1.0227; prism(k, 2.0, [[-1.06, ry(1.06)], [-0.44, ry(0.44)], [-0.44, H + 2.85], [-1.06, H + 2.85]], 0.62, '#b3aa9a', 'stone'); k.box(2.0, H + 2.82, -0.75, 0.78, 0.14, 0.78, '#9c9385', 'stone', { b: 0.03 });
  for (const s of [-1, 1]) k.cyl(2.0 + s * 0.15, H + 2.95, -0.75, 0.1, 0.085, 0.3, '#b8623c', 'clay');
  out.smoke = k.world(2.0, H + 3.3, -0.75);

  // 玄関
  const d0 = DOORS[0], d1 = DOORS[1]; archDoor(k, d0.x, d0.y, D / 2, 0, d0.w, d0.h, '', { ring: '#b7a78f', frame: true }); k.box(d0.x, -0.25, D / 2 + 0.36, 1.5, 0.35, 0.72, '#a39a8c', 'stone', { b: 0.04 });
  lantern(k, world, 0.12, 1.55, D / 2 + 0.22, 0.8, { radius: 2.8 }); k.beam([0.12, 1.92, D / 2], [0.12, 1.94, D / 2 + 0.24], 0.025, 0.025, '#2f2c2a', 'metal');
  // しましま屋根の八百屋さん
  k.at(1.7, 0, D / 2, 0, () => {
    for (let i = 0; i < 9; i++) k.add(chamferBox(0.235, 0.025, 1.12, 0.008), (i - 4) * 0.235, 1.94, 0.5, i % 2 ? '#f3ead8' : '#c8402f', 'cloth', { r: [0.36, 0, 0], j: 0.02 });
    for (let i = 0; i < 9; i++) k.add(archPlate(0.225, 0.22, 0.02, 0), (i - 4) * 0.235, 1.74, 1.02, i % 2 ? '#f3ead8' : '#c8402f', 'cloth', { r: [PI, 0, 0], j: 0.02 });
    for (const s of [-1, 1]) k.box(s * 1.0, 0, 0.98, 0.06, 1.75, 0.06, '#a06d45');
    k.box(0, 0.52, 0.66, 2.1, 0.06, 0.62, '#b07d48'); k.box(0, 0.05, 0.9, 2.0, 0.44, 0.04, '#a06d45');
    crate(k, -0.62, 0.58, 0.62, 0.95, 0.05, '#d8432c'); crate(k, 0.02, 0.58, 0.64, 0.95, -0.04, '#e8a233'); crate(k, 0.66, 0.58, 0.62, 0.95, 0.03, '#7da344');
  });
  // バルコニー(外の階段からも、2 階の扉からも出られる)
  const by = FLOOR[1], bz = D / 2, bd = 1.25, x0 = -W / 2 - 1.25, x1 = W / 2 - 0.1;
  for (let i = 0; i < 34; i++) k.box(x0 + (i + 0.5) * (x1 - x0) / 34, by - 0.07, bz + bd / 2, (x1 - x0) / 34 - 0.012, 0.07, bd, '#b88a58', 'wood', { b: 0.01, j: 0.1 });
  for (const z of [0.12, bd - 0.06]) k.box((x0 + x1) / 2, by - 0.2, bz + z, x1 - x0, 0.13, 0.1, TRIM);
  for (const x of [x0 + 0.08, -W / 2 + 0.2, 0.25, x1 - 0.08]) k.box(x, -0.4, bz + bd - 0.08, 0.13, by + 0.25, 0.13, TRIM);
  const rail = (xa, za, xb, zb, ya = by, yb = by) => {
    const n = Math.max(2, Math.round(Math.hypot(xb - xa, zb - za) / 0.24));
    for (let i = 0; i <= n; i++) { const t = i / n, h = i % 4 === 0 || i === n ? 0.92 : 0.8; k.box(xa + (xb - xa) * t, ya + (yb - ya) * t, za + (zb - za) * t, h > 0.9 ? 0.085 : 0.045, h, h > 0.9 ? 0.085 : 0.045, '#d9b27c'); }
    for (const y of [0.8, 0.14]) k.beam([xa, ya + y, za], [xb, yb + y, zb], 0.08, 0.06, '#d9b27c');
  };
  rail(x0 + 0.05, bz + bd - 0.06, x1 - 0.05, bz + bd - 0.06); rail(x1 - 0.05, bz + bd - 0.06, x1 - 0.05, bz + 0.05); rail(x0 + 0.05, bz + bd - 0.06, x0 + 0.05, bz);
  const st = 10, run = 3.9;
  for (let i = 0; i < st; i++) { const t = (i + 0.5) / st; k.box(-W / 2 - 0.66, by * (1 - t) - 0.05, bz - run * t, 1.06, 0.06, run / st + 0.05, '#b88a58', 'wood', { j: 0.1 }); }
  for (const x of [-W / 2 - 1.2, -W / 2 - 0.12]) k.beam([x, by - 0.12, bz + 0.02], [x, -0.12, bz - run], 0.07, 0.24, TRIM);
  rail(x0 + 0.03, bz, x0 + 0.03, bz - run, by, 0.0);
  L.floor((x0 + x1) / 2, bz + bd / 2, x1 - x0, bd, by); L.floor(-W / 2 - 0.66, bz - run / 2, 1.1, run + 0.02, (x, z) => by * clamp((z + run / 2) / run)); L.floor(d0.x, D / 2 + 0.36, 1.5, 0.72, 0.10, 'stone');
  archDoor(k, d1.x, by, D / 2, 0, d1.w, d1.h, '', { ring: '#a58a68', ringMat: 'wood', t: 0.1, frame: true });
  for (let i = 0; i < 4; i++) pot(k, flora, 0.1 + i * 0.9, by, bz + bd - 0.32, 0.95);
  pot(k, flora, -1.62, 0.02, D / 2 + 0.45, 1.5); pot(k, flora, 0.25, 0.02, D / 2 + 0.5, 1.2);
  k.box(1.55, by + 0.24, bz + bd + 0.0, 1.9, 0.46, 0.06, TRIM); sign(k, 'あかやね商店', 1.55, by + 0.47, bz + bd + 0.035, 0, 1.74, 0.34, { fg: '#fff3d6', bg: '#a63a2c' });

  // 赤いクロスの丸テーブル
  k.at(-3.3, L.g(-3.3, 5.1), 5.1, 0.3, () => {
    k.cyl(0, 0, 0, 0.22, 0.05, 0.1, '#7d5230'); k.cyl(0, 0.05, 0, 0.05, 0.05, 0.62, '#7d5230');
    k.add(lathe([[0, 0.70], [0.56, 0.70], [0.585, 0.68], [0.6, 0.5], [0.585, 0.5], [0.55, 0.66]], 28), 0, 0, 0, '#c8402f', 'cloth', { j: 0 });
    k.cyl(0.18, 0.7, 0.1, 0.05, 0.055, 0.1, '#f1ead9', 'clay'); k.cyl(-0.2, 0.7, -0.05, 0.05, 0.055, 0.1, '#f1ead9', 'clay'); k.add(lathe([[0, 0], [0.08, 0], [0.12, 0.06], [0.1, 0.13], [0.04, 0.16], [0, 0.16]], 14), 0, 0.7, -0.2, '#8fb0b4', 'clay');
    for (let i = 0; i < 3; i++) { const a = i * 2.09 + 0.4; k.at(Math.cos(a) * 0.95, 0, Math.sin(a) * 0.95, -a - PI / 2, () => { k.cyl(0, 0.36, 0, 0.21, 0.21, 0.05, '#b07d48'); for (let j = 0; j < 4; j++) { const b = j * 1.57 + 0.78; k.beam([Math.cos(b) * 0.12, 0.37, Math.sin(b) * 0.12], [Math.cos(b) * 0.19, -0.04, Math.sin(b) * 0.19], 0.035, 0.035, TRIM); } }); }
  });
  { const gy = L.g(-3.3, 5.1), rot = (x, z) => [-3.3 + x * Math.cos(0.3) + z * Math.sin(0.3), 5.1 - x * Math.sin(0.3) + z * Math.cos(0.3)]; for (let i = 0; i < 3; i++) { const a = i * 2.09 + 0.4, p = rot(Math.cos(a) * 0.95, Math.sin(a) * 0.95), q = rot(Math.cos(a) * 0.32, Math.sin(a) * 0.32); L.seat(p[0], p[1], gy + 0.41, Math.atan2(p[0] + 3.3, p[1] - 5.1), '赤いクロスのテーブル', [q[0], gy + 0.70, q[1]]); } }
  L.solid(-3.3, 5.1, 0.62); L.stamp(-3.3, 5.1, 1.8, 1.8, 0.35, 0.8);
  barrel(k, 3.35, 0, D / 2 + 0.5, 1.15); barrel(k, 3.45, 0, D / 2 - 0.15, 1.0); L.solid(3.35, D / 2 + 0.4, 0.35);
  crate(k, 3.4, -0.05, -0.8, 1.2, 0.3); crate(k, 3.45, 0.38, -0.8, 1.05, 0.1); L.solid(3.42, -0.8, 0.3);
  L.wall(1.7, D / 2 + 0.55, 2.15, 0.95, -9, 2.2);
  L.wall((x0 + x1) / 2, bz + bd - 0.02, x1 - x0, 0.06, by, by + 1.4); L.wall(x1, bz + bd / 2, 0.06, bd, by, by + 1.4); L.wall(x0 + 0.02, bz + bd / 2 - run / 2, 0.06, bd + run, 0.7, by + 1.4);
  for (const x of [x0 + 0.08, 0.25, x1 - 0.08]) L.solid(x, bz + bd - 0.08, 0.08);
  L.stamp(0, 0, W + 0.4, D + 0.4, 0.62); L.stamp(0, D / 2 + 0.6, W + 1.6, 1.4, 0.42, 0.95);
  for (let i = 0; i < 16; i++) { const p = k.world(W / 2 - 0.2 + k.r.range(-0.7, 0.2), k.r.range(0.4, 4.0), -D / 2 - 0.26); flora.puff('small', p.x, p.y, p.z, 0.34, 0.42, 0.2, '#64863a'); } // つた

  // 壁の当たり判定。戸口はあけておき、扉が閉まっているあいだだけふさぐ
  L.wall(0, -D / 2 + 0.08, W + 0.1, 0.28); for (const s of [-1, 1]) L.wall(s * (W / 2 - 0.08), 0, 0.28, D + 0.1);
  for (const [i, d] of DOORS.entries()) { const a = d.x - d.w / 2, b = d.x + d.w / 2, y0 = i ? by : -9, y1 = i ? 99 : by + 0.1; L.wall((-W / 2 + a) / 2, D / 2 - 0.08, a + W / 2, 0.28, y0, y1); L.wall((W / 2 + b) / 2, D / 2 - 0.08, W / 2 - b, 0.28, y0, y1); }
  const F = FLOOR, S = STAIR; L.floor(0, 0, IX * 2 + 0.1, IZ * 2 + 0.1, F[0]); L.floor(d0.x, D / 2 - 0.06, 1.2, 0.3, F[0]); // 1 階
  L.floor(0, (S.z1 + D / 2) / 2, IX * 2 + 0.1, D / 2 - S.z1, F[1]); L.floor((S.hole + IX) / 2, (-IZ + S.z1) / 2 - 0.02, IX - S.hole, S.z1 + IZ + 0.05, F[1]); L.floor((-IX + S.x1) / 2, (-IZ + S.z1) / 2 - 0.02, S.x1 + IX, S.z1 + IZ + 0.05, F[1]); // 2 階(階段の穴をよける)
  const rn = S.x0 - S.x1; L.floor((S.x0 + S.x1) / 2, (S.z0 + S.z1) / 2, rn, S.z1 - S.z0 + 0.04, x => F[0] + (F[1] - F[0]) * clamp((rn / 2 - x) / rn));
  L.wall((S.x1 + S.hole) / 2, S.z1, S.hole - S.x1, 0.06, F[0], F[1] + 1.2); L.wall(S.x1 + 0.03, (S.z0 + S.z1) / 2, 0.06, S.z1 - S.z0, F[0], F[0] + 1.6); L.wall(S.hole + 0.03, (S.z0 + S.z1) / 2, 0.06, S.z1 - S.z0, F[1] + 0.25, F[1] + 1.2); // 下りてくる人の頭が当たらない高さから
}

// ---- 内側 ----------------------------------------------------------------------
/** 部屋の内側(壁紙・床・天井・階段・扉)。g の中は家の座標のまま置く */
export class Interior {
  constructor(scene, world, mats, frame) {
    this.mats = mats; this.g = new THREE.Group(); this.g.name = 'home'; this.g.position.set(frame.x, frame.y, frame.z); this.g.rotation.y = frame.ry; scene.add(this.g); this.g.updateMatrixWorld(true);
    this.wall = [[], []]; this.floor = []; const K = (fn, seed = 3) => { const k = new Kit(seed); fn(k); return this.add(k.build(mats, 'room')); }; this.kit = K;
    this.stair = K(k => this.makeStair(k)); this.rail = K(k => this.makeRail(k)); this.under = K(k => this.makeSlab(k)); this.beams = K(k => this.makeBeams(k)); this.attic = K(k => this.makeAttic(k));
    this.doors = DOORS.map((d, i) => this.makeDoor(d, i, world, frame));
  }
  add(g, parent = this.g) { g.traverse(o => { o.layers.disable(1); o.layers.enable(2); }); parent.add(g); return g; } // 2 = 模様替えの箱庭に出すもの
  drop(g) { if (!g) return; g.parent?.remove(g); g.traverse(o => o.geometry?.dispose()); }

  /** 壁紙と床の色を塗りなおす */
  paint(f, wall, floor) {
    if (this.wc?.[f] !== wall) { for (const g of this.wall[f]) this.drop(g); this.wall[f] = SIDES.map((s, i) => this.kit(k => k.at(s.x, 0, s.z, s.ry, () => this.makeWall(k, i, f, wall)), 5 + i)); (this.wc ||= [])[f] = wall; }
    if (this.fc?.[f] !== floor) { this.drop(this.floor[f]); this.floor[f] = this.kit(k => this.makeFloor(k, f, floor), 9 + f); (this.fc ||= [])[f] = floor; }
  }

  makeWall(k, i, f, color) {
    const L = SIDES[i].len / 2 - 0.16, u = SIDES[i].u, y0 = f ? 2.30 : 0.05, y1 = f ? 0 : 2.25, pts = f ? wallPts(i, true).map(p => [p[0], Math.max(p[1], y0)]) : [[-L, y0], [L, y0], [L, y1], [-L, y1]];
    const ws = WINDOWS.filter(w => w.s === i && w.f === f), ds = i === 2 ? [DOORS[f]] : []; plate(k, pts, [...ws, ...ds.map(d => ({ ...doorHole(d), y: d.y + (f ? 0.0 : 0.0) }))], 0.115, 0.16, color, 'plaster');
    const c = '#a87a4c', z = -0.175, base = FLOOR[f];
    for (const w of ws) { // 窓枠と窓台
      const x = w.p * u, h = w.h; if (w.round) { k.add(new THREE.TorusGeometry(w.w / 2 + 0.035, 0.055, 12, 48), x, w.y + h / 2, z + 0.01, '#b0683e', 'metal', { j: 0 }); continue; }
      if (w.arch) { const R = w.w / 2; for (let j = 0; j < 9; j++) { const a = (j + 0.5) / 9 * PI; k.add(chamferBox(0.07, 0.045, R * PI / 9 * 1.12, 0.012), x + Math.cos(a) * (R + 0.03), w.y + h - R + Math.sin(a) * (R + 0.03), z, c, 'wood', archRot(a)); } for (const s of [-1, 1]) k.box(x + s * (R + 0.03), w.y, z, 0.07, h - R, 0.045, c); k.box(x, w.y - 0.07, z - 0.02, w.w + 0.2, 0.06, 0.1, c); continue; }
      k.box(x, w.y + h, z, w.w + 0.2, 0.085, 0.05, c); for (const s of [-1, 1]) k.box(x + s * (w.w / 2 + 0.035), w.y, z, 0.075, h, 0.045, c); k.box(x, w.y - 0.05, z - 0.045, w.w + 0.24, 0.05, 0.15, c);
    }
    for (const d of ds) { const R = d.w / 2, n = 11; for (let j = 0; j < n; j++) { const a = (j + 0.5) / n * PI; k.add(chamferBox(0.09, 0.05, (R + 0.045) * PI / n * 1.06, 0.012), d.x + Math.cos(a) * (R + 0.045), d.y + d.h - R + Math.sin(a) * (R + 0.045), z, c, 'wood', archRot(a)); } for (const s of [-1, 1]) k.box(d.x + s * (R + 0.045), d.y, z, 0.09, d.h - R, 0.05, c); }
    // 幅木(戸口をよける)
    const seg = ds.length ? [[-L, ds[0].x - ds[0].w / 2 - 0.09], [ds[0].x + ds[0].w / 2 + 0.09, L]] : [[-L, L]]; for (const [a, b] of seg) { k.box((a + b) / 2, base, z, b - a, 0.11, 0.035, '#8f6642', 'wood', { b: 0.008 }); if (!f) k.box((a + b) / 2, 2.16, z, b - a, 0.07, 0.04, '#8f6642', 'wood', { b: 0.008 }); }
  }

  makeFloor(k, f, color) {
    const y = FLOOR[f], n = 24, w = (IZ * 2 + 0.06) / n, S = STAIR, c = new THREE.Color(color), r = k.r, under = (x0, x1, z0, z1) => k.box((x0 + x1) / 2, y - 0.06, (z0 + z1) / 2, x1 - x0, 0.05, z1 - z0, '#3a2a1e', 'wood', { b: 0.002 }); // 板のすきまから光がもれないように
    if (f) { under(-IX, IX, S.z1, IZ); under(-IX, S.x1, -IZ, S.z1); under(S.hole, IX, -IZ, S.z1); } else under(-IX, IX, -IZ, IZ);
    const put = (a, b, z) => { let x = a; while (x < b - 0.01) { const l = Math.min(b - x, r.range(1.1, 2.3)); const e = b - x - l < 0.5 ? b - x : l, q = c.clone().offsetHSL(r.range(-0.012, 0.012), 0, r.range(-0.035, 0.035)); k.box(x + e / 2, y - 0.05, z, e - 0.006, 0.05, w - 0.006, '#' + q.getHexString(), 'wood', { b: 0.007, j: 0.05 }); x += e; } };
    for (let i = 0; i < n; i++) { const z = -IZ - 0.03 + (i + 0.5) * w; if (f && z < S.z1 - w / 2) { put(-IX - 0.02, S.x1, z); put(S.hole, IX + 0.02, z); } else put(-IX - 0.02, IX + 0.02, z); }
    const d = DOORS[f]; k.box(d.x, y - 0.05, 2.12, d.w, 0.05, 0.2, '#8a5e3c');
  }

  makeSlab(k) { // 1 階の天井板。2 階の床の下
    const S = STAIR, c = '#c9a877', b = (x0, x1, z0, z1) => k.box((x0 + x1) / 2, 2.24, (z0 + z1) / 2, x1 - x0, 0.07, z1 - z0, c, 'wood', { b: 0.004, j: 0.02 }); b(-IX, IX, S.z1, IZ + 0.02); b(-IX, S.x1, -IZ - 0.02, S.z1); b(S.hole, IX, -IZ - 0.02, S.z1);
  }
  makeBeams(k) { const c = '#8a5e3c'; for (const x of [-2.55, -1.45, 0.55, 1.65, 2.75]) k.box(x, 2.13, x > S0 && x < 0 ? (STAIR.z1 + IZ) / 2 : 0, 0.13, 0.12, x > S0 && x < 0 ? IZ - STAIR.z1 : IZ * 2, c, 'wood', { b: 0.015 }); k.box((STAIR.x1 + STAIR.hole) / 2, 2.12, STAIR.z1 + 0.04, STAIR.hole - STAIR.x1 + 0.2, 0.14, 0.09, c); k.box(STAIR.hole + 0.04, 2.12, (STAIR.z0 + STAIR.z1) / 2, 0.09, 0.14, STAIR.z1 - STAIR.z0, c); }
  makeAttic(k) { // 屋根裏の板と梁
    for (const s of [0, 1]) slope(k, IX * 2 + 0.06, 0, 2.95, s ? [] : HOLES, 0.12, 0.145, s, '#c9a274', 'wood');
    for (const x of [-2.86, -2.0, -0.62, 0.62, 2.0, 2.86]) for (const s of [-1, 1]) k.beam([x, 6.43, s * 0.02], [x, 6.43 - 2.0 * 1.0227, s * 2.0], 0.10, 0.12, '#8a5e3c', 'wood', { b: 0.012 });
    k.box(0, 6.28, 0, IX * 2, 0.16, 0.12, '#7d5230'); for (const x of [-2.0, -0.62, 0.62, 2.0]) k.box(x, 5.18, 0, 0.10, 0.12, 2.36, '#8a5e3c', 'wood', { b: 0.012 }); for (const s of [-1, 1]) k.box(0, 4.28, s * (IZ - 0.06), IX * 2, 0.17, 0.14, '#8a5e3c');
  }
  makeStair(k) {
    const S = STAIR, n = 9, run = S.x0 - S.x1, rise = FLOOR[1] - FLOOR[0], z = (S.z0 + S.z1) / 2, w = S.z1 - S.z0;
    for (let i = 0; i < n - 1; i++) k.box(S.x0 - (i + 0.5) * run / n - 0.01, FLOOR[0] + (i + 1) * rise / n - 0.045, z, run / n + 0.07, 0.045, w - 0.05, '#b98a58', 'wood', { j: 0.08, b: 0.01 });
    for (const s of [S.z0 + 0.03, S.z1 - 0.03]) k.beam([S.x0 + 0.06, FLOOR[0] - 0.02, s], [S.x1 - 0.02, FLOOR[1] - 0.13, s], 0.05, 0.20, '#8f6642', 'wood', { roll: PI / 2 });
    for (let i = 1; i < 6; i++) { const t = i / 8, x = S.x0 - t * run, y = FLOOR[0] + t * rise; k.box(x, y, S.z1 - 0.03, 0.04, Math.min(0.82, 2.14 - y), 0.04, '#d9b27c'); } k.box(S.x0 + 0.02, FLOOR[0], S.z1 - 0.03, 0.09, 1.0, 0.09, '#b98a58'); k.ball(S.x0 + 0.02, FLOOR[0] + 1.04, S.z1 - 0.03, 0.055, '#b98a58', 'wood'); k.beam([S.x0, FLOOR[0] + 0.92, S.z1 - 0.03], [S.x0 - run * 0.53, FLOOR[0] + 0.92 + rise * 0.53, S.z1 - 0.03], 0.06, 0.05, '#b98a58');
  }
  makeRail(k) { // 2 階、階段の穴のまわり
    const S = STAIR, y = FLOOR[1], c = '#d9b27c', line = (xa, za, xb, zb) => { const n = Math.round(Math.hypot(xb - xa, zb - za) / 0.17); for (let i = 0; i <= n; i++) k.box(xa + (xb - xa) * i / n, y, za + (zb - za) * i / n, i % n ? 0.035 : 0.075, i % n ? 0.74 : 0.86, i % n ? 0.035 : 0.075, c); k.beam([xa, y + 0.76, za], [xb, y + 0.76, zb], 0.06, 0.05, '#b98a58'); }; line(S.x1, S.z1, S.hole + 0.03, S.z1); line(S.hole + 0.03, S.z1, S.hole + 0.03, S.z0 + 0.05);
  }

  makeDoor(d, i, world, F) {
    const piv = new THREE.Group(); piv.position.set(d.x - d.w / 2 + 0.002, d.y + 0.006, 2.11); this.g.add(piv); const w = d.w - 0.004, h = d.h - 0.008, R = w / 2, k = new Kit(31 + i);
    k.add(archPlate(w, h, 0.03, 0.004), R, 0, 0, d.color, 'wood', { j: 0.02 });
    for (const s of [-1, 1]) { for (let j = 0; j < 5; j++) { const px = (j - 2) * w / 5, ph = h - R + Math.sqrt(Math.max(0, R * R - (Math.abs(px) + w / 10) ** 2)) - 0.012; k.box(R + px, 0.015, s * 0.026, w / 5 - 0.010, ph, 0.026, d.color, 'wood', { b: 0.008, j: 0.1 }); } for (const y of [h * 0.22, h * 0.62]) k.box(R - w * 0.12, y, s * 0.044, w * 0.66, 0.05, 0.012, '#3b3632', 'metal'); k.ball(w * 0.88, h * 0.46, s * 0.075, 0.034, '#c79a45', 'metal'); k.cyl(w * 0.88, h * 0.46, s * 0.04, 0.012, 0.012, 0.04, '#c79a45', 'metal', { r: [s * PI / 2, 0, 0] }); }
    const g = k.build(this.mats, 'door'); g.traverse(o => { o.layers.enable(2); }); piv.add(g);
    const c = Math.cos(F.ry), n = Math.sin(F.ry), lz = 2.12, x = F.x + d.x * c + lz * n, z = F.z - d.x * n + lz * c; return { d, i, piv, a: 0, to: 0, x, z, y: F.y + d.y, box: world.wall(x, z, d.w, 0.10, F.ry, F.y + (i ? d.y : -9), F.y + d.y + (i ? 9 : 2.1)) };
  }
  /** 扉をあける。向こうへ押しひらくよう、立っている側で向きを変える */
  update(dt, P, sound) {
    for (const o of this.doors) {
      const q = this.g.worldToLocal(_v.copy(P)), dx = q.x - o.d.x, dz = q.z - 2.12, near = Math.abs(P.y - o.y) < 1.1 && Math.hypot(dx, dz) < 1.45;
      if (o.to && !near) { o.hold = (o.hold || 0) + dt; if (o.hold > 0.5) { o.to = 0; sound?.fx('door', 0.7); } } else o.hold = 0;
      const pa = o.a; o.a += clamp(o.to - o.a, -dt * 2.4, dt * 2.4); o.box.off = Math.abs(o.a) > 0.75; if (pa && !o.a) sound?.fx('latch'); o.piv.rotation.y = smooth(0, 1.75, Math.abs(o.a)) * 1.75 * Math.sign(o.a || 1);
    }
  }
  toggle(o, P, sound) { if (o.to) o.to = 0; else { const q = this.g.worldToLocal(_v.copy(P)); o.to = q.z > 2.12 ? 1.75 : -1.75; } sound?.fx('door'); }
}
const _v = new THREE.Vector3();
