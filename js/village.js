// 村の組み立て。5 軒の家と、橋・桟橋・道ばたの小物
import * as THREE from '../vendor/three/three.module.min.js';
import { Kit } from './kit.js';
import { buildWoodlot } from './models/lumber.js';
import { Flora } from './flora.js';
import { rng, clamp } from './rand.js';
import { SITES, POND, BRIDGE, PIER, JETTY, HEARTH, PATHS, waterSD, coastDist, goldenMask, polyDist } from './layout.js';
import { redHouse } from './house.js';
import { gableRoof, gableWall, tiledSlope, windowAt, archDoor, archRot, pot, lantern, lampPost, barrel, crate, bench, chamferBox, archPlate, lathe, blob } from './parts.js';

const PI = Math.PI;
const RED = ['#b23a2e', '#c14a38', '#a3332b', '#cc5b43', '#b8402f'];

export function buildVillage(scene, world, mats, quality) {
  const out = { spin: [], signs: [] };
  const T = world.terrain;
  world.halos = [];
  const fk = new Kit(5);
  const flora = new Flora(world, fk, quality.leaves);

  /** 敷地の座標系で組み立て、当たり判定もその座標で足せるようにする */
  const site = (s, seed, fn, y = null) => {
    const k = new Kit(seed), c = Math.cos(s.ry || 0), n = Math.sin(s.ry || 0);
    const toW = (x, z) => [s.x + x * c + z * n, s.z - x * n + z * c];
    const base = y ?? T.height(s.x, s.z);
    const L = {
      wall: (x, z, w, d, y0 = -9, y1 = 99, ry = 0) => { const p = toW(x, z); world.wall(p[0], p[1], w, d, s.ry + ry, base + y0, base + y1); },
      solid: (x, z, r, y0 = -9, y1 = 99) => { const p = toW(x, z); world.solid(p[0], p[1], r, base + y0, base + y1); },
      floor: (x, z, w, d, h, kind) => { const p = toW(x, z); world.floor(p[0], p[1], w, d, s.ry, (a, b) => base + (typeof h === 'function' ? h(a, b) : h), kind); },
      stamp: (x, z, w, d, ao = 0.6, clear = 1, soft = 1) => { const p = toW(x, z); T.stampBox(p[0], p[1], w, d, s.ry, ao, clear, soft); },
      seat: (x, z, y, ry, name, table) => { const p = toW(x, z), t = table && toW(table[0], table[2]); world.seat(p[0], base + y, p[1], s.ry + ry, name, t && { x: t[0], y: base + table[1], z: t[1] }); },
      frame: (x, y, z, ry) => { const p = toW(x, z); return { x: p[0], y: base + y, z: p[1], ry: s.ry + ry }; },
      g: (x, z) => { const p = toW(x, z); return T.height(p[0], p[1]) - base; }, toW, base,
    };
    k.at(s.x, base, s.z, s.ry || 0, () => fn(k, L));
    const g = k.build(mats, 'site' + seed); scene.add(g);
    return g;
  };
  const sign = (k, text, x, y, z, ry, w, h, o = {}) => {
    const p = k.world(x, y, z), q = new THREE.Quaternion().setFromRotationMatrix(k.m).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry));
    out.signs.push({ text, p, q, w, h, ...o });
  };

  // ===== 赤い屋根の家(わたしの家) ==============================================
  site(SITES.red, 11, (k, L) => { redHouse(k, L, { flora, world, sign, out }); out.home = L.frame(0, 0, 0, 0); });

  // ===== 青い風車 =============================================================
  site(SITES.mill, 12, (k, L) => {
    const H = 6.0, R0 = 2.2, R1 = 1.52, rad = y => R0 + (R1 - R0) * (y / H), r = k.r;
    k.add(lathe([[0, -0.8], [R0 + 0.22, -0.8], [R0 + 0.2, 0.32], [R0 + 0.02, 0.4], [0, 0.4]], 26), 0, 0, 0, '#77808a', 'stone');
    k.add(lathe([[R0, 0.2], [rad(1.5) + 0.03, 1.5], [rad(3) - 0.02, 3], [rad(4.6) + 0.02, 4.6], [R1, H]], 26), 0, 0, 0, '#7c93a9', 'plaster', { j: 0 });
    for (let i = 0; i < 120; i++) { // 壁に埋まった石
      const y = 0.45 + Math.floor(r() * 25) * 0.215, a = r() * 6.283, w = r.range(0.24, 0.46);
      if (Math.abs(a - PI / 2) < 0.42 && y < 2.4) continue;
      const q = rad(y + 0.1);
      k.add(chamferBox(w, 0.19, 0.1, 0.035), Math.cos(a) * q, y + 0.1, Math.sin(a) * q, r.pick(['#8ea4b8', '#6d8499', '#a3b2be', '#637a92', '#9aa0a0']), 'stone', { r: [-0.11, PI / 2 - a, r.range(-0.05, 0.05)], j: 0.1 });
    }
    k.add(lathe([[R1, 0], [R1 + 0.22, 0.02], [R1 + 0.22, 0.16], [R1, 0.2]], 26), 0, H - 0.12, 0, '#8a5e3c', 'wood');
    // うろこ瓦のとんがり屋根
    const cone = 2.35, cr = R1 + 0.34;
    k.add(new THREE.ConeGeometry(cr - 0.05, cone - 0.05, 26), 0, H + 0.05 + cone / 2, 0, '#33496f', 'tile');
    for (let i = 0; i < 9; i++) { const t = (i + 0.4) / 9.2, q = cr * (1 - t), n = Math.max(6, Math.round(q * 6.283 / 0.34)); for (let j = 0; j < n; j++) { const a = (j + (i % 2) * 0.5) / n * 6.283; k.add(chamferBox(q * 6.283 / n * 0.95, 0.05, 0.42, 0.016), Math.cos(a) * q, H + 0.1 + cone * t, Math.sin(a) * q, r.pick(['#41619c', '#3a5689', '#4d70ab', '#35507f', '#5a7fb5']), 'tile', { r: [Math.atan2(cone, cr) - 0.1, PI / 2 - a, 0], j: 0.1 }); } }
    k.add(lathe([[0, 0], [0.13, 0], [0.08, 0.12], [0.1, 0.2], [0.03, 0.34], [0, 0.36]], 10), 0, H + cone - 0.02, 0, '#c79a45', 'metal');
    archDoor(k, 0, 0.36, rad(0.9) - 0.05, 0, 1.0, 1.85, '#41619c', { ring: '#b9c0c4', peek: true });
    k.box(0, -0.3, R0 + 0.5, 1.7, 0.5, 0.8, '#8e949a', 'stone', { b: 0.05 }); k.box(0, -0.4, R0 + 1.1, 2.0, 0.42, 0.7, '#8e949a', 'stone', { b: 0.05 });
    for (const [a, y, s] of [[0, 3.35, 1], [1.4, 2.0, 0.9], [-1.5, 2.0, 0.9], [1.7, 4.2, 0.8], [-1.35, 4.3, 0.8], [PI, 2.6, 1]]) windowAt(k, Math.sin(a) * (rad(y + 0.4) - 0.03), y, Math.cos(a) * (rad(y + 0.4) - 0.03), a, 0.52 * s, 1.0 * s, { arch: true, stone: true, color: '#e4dccb' });
    lantern(k, world, 0.95, 1.5, R0 + 0.12, 0.85, { radius: 3.4 }); k.beam([0.95, 1.9, R0 - 0.2], [0.95, 1.92, R0 + 0.12], 0.025, 0.025, '#2f2c2a', 'metal');
    barrel(k, 1.75, 0, 1.85, 1.1); barrel(k, 2.25, 0, 1.4, 0.95); crate(k, -1.9, 0, 1.9, 1.25, 0.5, '#d9a441');
    for (let i = 0; i < 3; i++) k.add(blob(0.3, 3, 0.1, i * 7), -2.3 + i * 0.42, 0.22 + (i === 1 ? 0.33 : 0), 2.1 - i * 0.2, '#e4d3ad', 'cloth', { s: [0.85, 1.15, 0.75] });
    L.solid(0, 0, R0 + 0.2); L.solid(1.9, 1.7, 0.45); L.solid(-2.0, 1.95, 0.5);
    L.stamp(0, 0, 4.2, 4.2, 0.55, 1, 1.0); L.floor(0, R0 + 0.8, 1.9, 1.5, 0.12, 'stone');
    // 羽根
    const s = new Kit(77);
    s.cyl(0, 0, 0, 0.17, 0.17, 0.1, '#5a4030', 'wood');
    s.add(new THREE.CylinderGeometry(0.2, 0.24, 0.5, 12), 0, 0, 0.0, '#5a4030', 'wood', { r: [PI / 2, 0, 0] }); s.ball(0, 0, 0.28, 0.17, '#c79a45', 'metal');
    for (let i = 0; i < 4; i++) {
      const M = new THREE.Matrix4().makeRotationZ(i * PI / 2 + 0.5); s.stack.push(s.m.clone()); s.m.multiply(M);
      const c = '#9a6f47', LN = 4.0, w0 = 0.12, w1 = 0.86;
      s.box(0, 0, 0.12, 0.11, LN, 0.09, c); s.box(w1, 0.75, 0.10, 0.055, LN - 0.75, 0.05, c); s.box(-w0 - 0.12, 0.75, 0.10, 0.05, LN - 0.75, 0.05, c);
      for (let j = 0; j <= 12; j++) s.box((w1 - w0 - 0.12) / 2, 0.75 + j * (LN - 0.8) / 12, 0.10, w1 + w0 + 0.2, 0.045, 0.04, c, 'wood', { j: 0.12 });
      for (let j = 1; j < 3; j++) s.box(w1 * j / 3, 0.75, 0.10, 0.035, LN - 0.75, 0.035, c);
      if (i % 2 === 0) s.add(new THREE.PlaneGeometry(w1 * 0.94, LN * 0.52, 4, 8), w1 / 2, LN * 0.66, 0.075, '#efe6d2', 'cloth');
      s.m = s.stack.pop();
    }
    const g = s.build(mats, 'sails'); const p = k.world(0, 4.95, R1 + 0.62);
    g.position.copy(p); g.rotation.set(-0.06, SITES.mill.ry, 0, 'YXZ'); scene.add(g); out.spin.push({ g, axis: 'z', speed: -0.32 });
    k.add(new THREE.CylinderGeometry(0.12, 0.12, 1.0, 10), 0, 4.95, R1 + 0.2, '#5a4030', 'wood', { r: [PI / 2, 0, 0] });
  });

  // かまぼこ屋根の家(白いアーチの家と荷車の家で共用)
  const vault = (k, W, wallH, D, wallC, cols, o) => {
    const R = W / 2, body = archPlate(W, wallH + R, D, 0.02), n = o.n || 11, over = o.over ?? 0.3;
    k.add(body, 0, 0, 0, wallC, 'plaster', { j: 0 });
    const rows = Math.round((D + over * 2) / 0.36);
    for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) {
      const a = (i + 0.5) / n * PI, q = R + 0.055, z = (j + 0.5 + (i % 2 ? 0.5 : 0)) / rows * (D + over * 2) - D / 2 - over;
      if (z > D / 2 + over) continue;
      const side = a < PI / 2 ? -1 : 1, tilt = side * 0.07; // 上の瓦が下の瓦に重なる向き
      const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), a - PI / 2 + tilt), 'YXZ');
      k.add(chamferBox(PI * q / n * 1.24, 0.05, (D + over * 2) / rows * 0.96, 0.018), Math.cos(a) * q, wallH + Math.sin(a) * q, z, k.r.pick(cols), 'tile', { r: [e.x, e.y, e.z], j: 0.1 });
    }
    return R;
  };

  // ===== ひだまり食堂(白いアーチの家 + ウッドデッキ) =========================
  site(SITES.white, 13, (k, L) => {
    const W = 4.5, wh = 1.7, D = 4.2, r = k.r, white = '#efe5d3';
    k.box(0, -0.6, 0, W + 0.2, 0.72, D + 0.2, '#a9a092', 'stone', { b: 0.05 });
    const R = vault(k, W, wh, D, white, ['#e9dcc4', '#e3d3b6', '#f0e6d2', '#ddcba9', '#e8d6b0'], { n: 13, over: 0.12 });
    // 正面の縁石
    const n = 19;
    for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * PI, q = R + 0.03; k.add(chamferBox(i % 2 ? 0.34 : 0.46, 0.34, q * PI / n * 0.97, 0.035), Math.cos(a) * q, wh + Math.sin(a) * q, D / 2 + 0.02, r.pick(['#cfc3b0', '#c4b8a5', '#d8cdbb']), 'stone', archRot(a)); }
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) k.box(s * (W / 2 - 0.02), i * wh / 6, D / 2 + 0.02, i % 2 ? 0.34 : 0.5, wh / 6 * 0.97, 0.34, r.pick(['#cfc3b0', '#c4b8a5', '#d8cdbb']), 'stone', { b: 0.035 });
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) k.box(s * (W / 2 - 0.02), i * wh / 6, -D / 2, i % 2 ? 0.34 : 0.5, wh / 6 * 0.97, 0.34, '#cfc3b0', 'stone', { b: 0.035 });
    archDoor(k, 0.35, 0.06, D / 2 + 0.02, 0, 1.15, 2.2, '#a8713f', { ring: '#8a5e3c', ringMat: 'wood', t: 0.15 });
    k.add(new THREE.TorusGeometry(0.17, 0.055, 8, 20), 0.35, 1.55, D / 2 + 0.17, '#c9a13a', 'felt');
    windowAt(k, -1.4, 0.75, D / 2, 0, 0.72, 1.1, { arch: true, color: '#a8713f' });
    windowAt(k, -W / 2, 0.6, -0.4, -PI / 2, 0.8, 1.15, { arch: true, color: '#a8713f' }); windowAt(k, W / 2, 0.6, 0.5, PI / 2, 0.8, 1.15, { arch: true, color: '#a8713f' });
    windowAt(k, 0, 1.0, -D / 2, PI, 0.8, 1.2, { arch: true, color: '#a8713f' });
    k.box(0.35, 2.66, D / 2 + 0.1, 2.0, 0.4, 0.08, '#8a5e3c'); sign(k, 'ひだまり食堂', 0.35, 2.86, D / 2 + 0.146, 0, 1.86, 0.32, { fg: '#fff3d6', bg: '#7a4f30' });
    for (const [x, y] of [[-0.62, 1.5], [1.32, 1.5]]) { lantern(k, world, x, y, D / 2 + 0.24, 0.85, { radius: 3 }); k.beam([x, y + 0.4, D / 2], [x, y + 0.42, D / 2 + 0.26], 0.025, 0.025, '#2f2c2a', 'metal'); }
    // 太陽光パネル
    k.at(-1.55, wh + 1.75, -0.2, 0, () => { const t = [0, 0, 0.82]; k.add(chamferBox(1.35, 0.05, 1.9, 0.015), 0, 0, 0, '#d8d4cb', 'metal', { r: t }); for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) { const u = (i - 1.5) * 0.31; k.add(chamferBox(0.29, 0.02, 0.29, 0.006), Math.cos(0.82) * u - 0.025, Math.sin(0.82) * u + 0.025, (j - 2.5) * 0.305, '#1f3560', 'metal', { r: t, j: 0.12 }); } });
    k.box(0.9, wh + R - 0.3, -1.0, 0.5, 0.95, 0.5, '#c99a86', 'stone'); k.box(0.9, wh + R + 0.62, -1.0, 0.62, 0.1, 0.62, '#b98973', 'stone');
    L.wall(0, 0, W + 0.1, D + 0.1); L.stamp(0, 0, W + 0.4, D + 0.4, 0.62);

    // ウッドデッキ
    const dz = D / 2 + 3.15, dw = 7.4, dd = 5.6, dy = 0.17;
    for (let i = 0; i < 26; i++) { const x = (i + 0.5) * dw / 26 - dw / 2 + 0.4, e = r.range(-0.16, 0.16); k.box(x, dy - 0.07, dz + e, dw / 26 - 0.014, 0.07, dd + r.range(-0.25, 0.15), r.pick(['#b8875a', '#a87748', '#c39464', '#ad7c50']), 'wood', { b: 0.012, j: 0.1 }); }
    for (const z of [-2.2, 0, 2.2]) k.box(0.4, -0.35, dz + z, dw - 0.2, 0.45, 0.14, '#7d5230');
    L.floor(0.4, dz, dw, dd, dy); L.stamp(0.4, dz, dw + 0.1, dd + 0.1, 0.35, 1, 0.8);
    // 大きなテーブルと丸太いす
    k.at(1.5, dy, dz + 0.55, 0.12, () => {
      for (let i = 0; i < 5; i++) k.box(0, 0.74, (i - 2) * 0.225, 2.7, 0.08, 0.215, '#d2ab78', 'wood', { j: 0.07 });
      for (const s of [-1, 1]) { k.box(s * 0.95, 0, 0, 0.16, 0.72, 0.62, '#b98d5b'); k.box(s * 0.95, 0.64, 0, 0.2, 0.1, 1.0, '#b98d5b'); k.box(s * 0.95, 0, 0, 0.2, 0.09, 0.95, '#b98d5b'); }
      k.box(0, 0.28, 0, 1.8, 0.1, 0.1, '#b98d5b');
      for (const [x, z] of [[-0.75, 1.0], [0.65, 1.05], [-0.7, -1.05], [0.75, -1.0]]) { k.box(x, 0.4, z, 0.62, 0.09, 0.4, '#cda06c', 'wood', { r: [0, k.r.range(-0.2, 0.2), 0] }); for (const s of [-1, 1]) k.box(x + s * 0.2, 0, z, 0.1, 0.42, 0.32, '#b98d5b'); }
      pot(k, flora, -1.0, 0.82, 0.05, 0.85, { flower: '#d8432c' }); pot(k, flora, 0.55, 0.82, -0.2, 1.0, { flower: '#d8432c' }); pot(k, flora, 1.05, 0.82, 0.22, 0.7); pot(k, flora, 0.35, 0.82, 0.3, 0.6);
      // 置き時計
      k.cyl(-0.05, 0.82, -0.05, 0.15, 0.15, 0.03, '#8a5e3c'); k.cyl(-0.05, 0.85, -0.05, 0.02, 0.02, 0.14, '#8a5e3c');
      k.add(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 26), -0.05, 1.15, -0.05, '#8a5e3c', 'wood', { r: [PI / 2, 0, 0] }); k.add(new THREE.CylinderGeometry(0.145, 0.145, 0.065, 26), -0.05, 1.15, -0.045, '#f7f0df', 'clay', { r: [PI / 2, 0, 0], j: 0 });
      k.beam([-0.05, 1.15, -0.008], [-0.05, 1.25, -0.008], 0.012, 0.012, '#3b3632'); k.beam([-0.05, 1.15, -0.008], [0.02, 1.12, -0.008], 0.014, 0.012, '#3b3632');
      // 灯りを入れたガラス瓶
      k.add(lathe([[0, 0], [0.09, 0], [0.11, 0.05], [0.1, 0.16], [0.04, 0.24], [0.045, 0.3]], 16), -0.55, 0.82, 0.12, '#9fc0c0', 'glass'); k.ball(-0.55, 0.93, 0.12, 0.05, '#ffca7a', 'glow'); { const p = k.world(-0.55, 0.95, 0.12); T.lamp(p, '#ffb060', 0.8, 2.2); world.halos.push({ p, s: 0.7, c: '#ffbf70' }); }
      k.add(new THREE.PlaneGeometry(0.34, 0.26), 0.05, 0.825, 0.3, '#f4ead2', 'cloth', { r: [-PI / 2, 0, 0.3] });
      for (const [x, z] of [[-0.35, 0.33], [0.85, -0.05]]) { k.cyl(x, 0.82, z, 0.05, 0.06, 0.1, '#7fa3b0', 'clay'); }
    });
    { const c = Math.cos(0.12), s = Math.sin(0.12), R = (x, z) => [1.5 + x * c + z * s, dz + 0.55 - x * s + z * c]; for (const [x, z] of [[-0.75, 1.0], [0.65, 1.05], [-0.7, -1.05], [0.75, -1.0]]) { const p = R(x, z), t = R(x * 0.94, Math.sign(z) * 0.36); L.seat(p[0], p[1], dy + 0.49, 0.12 + (z > 0 ? 0 : PI), 'ひだまり食堂のテーブル', [t[0], dy + 0.82, t[1]]); } }
    coffeeCart(k, L, world, -2.72, dy, 4.15);
    { const c = Math.cos(0.12), s = Math.sin(0.12); L.wall(1.5, dz + 0.55, 2.7, 1.15, -9, 1.2, 0.12); for (const z of [1.03, -1.03]) L.wall(1.5 + z * s, dz + 0.55 + z * c, 2.2, 0.42, -9, 0.7, 0.12); }
    // 赤いパラソルきのこ
    k.cyl(-2.3, dy, dz + 1.5, 0.16, 0.13, 0.1, '#8a8378', 'stone'); k.cyl(-2.3, dy, dz + 1.5, 0.03, 0.025, 2.2, '#7d5230'); k.add(lathe([[0.03, 2.0], [0.4, 2.02], [0.86, 1.92], [0.88, 1.96], [0.6, 2.16], [0.2, 2.28], [0, 2.3]], 20), -2.3, dy, dz + 1.5, '#d8432c', 'cloth'); L.solid(-2.3, dz + 1.5, 0.15);
    for (const [x, z, s] of [[-2.9, 0.75, 1.7], [-2.35, 0.6, 1.2], [3.6, 0.8, 1.6], [3.75, 1.5, 1.2], [3.2, 0.5, 1.1], [-3.1, 4.9, 1.5], [-2.5, 5.3, 1.2], [3.8, 4.8, 1.8], [3.3, 5.35, 1.3], [1.3, 0.55, 1.3], [-0.75, 0.5, 1.15]]) { pot(k, flora, x, dy, D / 2 + z, s); if (s > 1.4) L.solid(x, D / 2 + z, 0.24); }
    // 手押しポンプ
    k.at(4.6, L.g(4.6, 4.6), 4.6, -0.5, () => { k.cyl(0, -0.1, 0, 0.42, 0.38, 0.55, '#4b4a49', 'metal'); k.cyl(0, 0.4, 0, 0.2, 0.18, 0.35, '#5b5a56', 'metal'); k.cyl(0, 0.7, 0, 0.12, 0.12, 0.7, '#4b4a49', 'metal'); k.tube([[0, 1.1, 0.1], [0, 1.12, 0.35], [0, 0.95, 0.45]], 0.045, '#4b4a49'); k.tube([[0, 1.35, 0], [0, 1.65, -0.1], [0, 1.6, -0.5], [0, 1.1, -0.72]], 0.03, '#4b4a49'); });
    L.solid(4.6, 4.6, 0.5); L.stamp(4.6, 4.6, 0.8, 0.8, 0.5, 1, 0.5);
    // 電飾
    const poles = [[-3.0, D / 2 + 5.75], [3.95, D / 2 + 5.75], [3.95, D / 2 + 1.1], [-3.0, D / 2 + 1.1]];
    for (const [x, z] of poles) { k.box(x, -0.3, z, 0.09, 3.1, 0.09, '#8a5e3c'); L.solid(x, z, 0.1); }
    for (const [a, b] of [[0, 2], [1, 3], [0, 1]]) { const A = poles[a], B = poles[b], pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push([A[0] + (B[0] - A[0]) * t, 2.75 - Math.sin(t * PI) * 0.5, A[1] + (B[1] - A[1]) * t]); } k.tube(pts, 0.009, '#3b3632', 'metal', { n: 22, seg: 4 }); for (let i = 1; i < 10; i++) { const p = pts[i]; k.ball(p[0], p[1] - 0.075, p[2], 0.05, '#ffd08a', 'glow', { seg: 9, seg2: 7 }); k.cyl(p[0], p[1] - 0.04, p[2], 0.022, 0.018, 0.045, '#3b3632', 'metal', { seg: 6 }); world.halos.push({ p: k.world(p[0], p[1] - 0.075, p[2]), s: 0.42, c: '#ffc070' }); if (i % 3 === 0) T.lamp(k.world(...p), '#ffb060', 0.42, 2.6); } }
  });

  // ===== 荷車の家 =============================================================
  site(SITES.vardo, 14, (k, L) => {
    const W = 3.0, wh = 1.35, D = 4.0, r = k.r, y0 = 0.42;
    k.at(0, y0, 0, 0, () => {
      const R = vault(k, W, wh, D, '#8fa69a', ['#d65a3e', '#c84a33', '#e06d4b', '#b9412e', '#dc7550'], { n: 12, over: 0.34 });
      for (const z of [-D / 2 - 0.3, D / 2 + 0.3]) for (let i = 0; i < 15; i++) { const a = (i + 0.5) / 15 * PI, q = R + 0.05; k.add(chamferBox(0.24, 0.16, q * PI / 15 * 1.04, 0.03), Math.cos(a) * q, wh + Math.sin(a) * q, z, '#c48a4a', 'wood', archRot(a)); }
      for (const s of [-1, 1]) for (const z of [-D / 2 + 0.05, D / 2 - 0.05]) k.box(s * (W / 2 + 0.01), 0, z, 0.16, wh + 0.05, 0.16, '#b67c40');
      k.box(0, -0.12, 0, W + 0.2, 0.16, D + 0.3, '#8a5e3c'); for (const s of [-1, 1]) k.box(s * (W / 2 + 0.06), wh - 0.05, 0, 0.12, 0.13, D + 0.5, '#b67c40');
      archDoor(k, 0.1, 0.05, D / 2 + 0.01, 0, 0.95, 1.85, '#7d5230', { ring: '#c48a4a', ringMat: 'wood', t: 0.13, peek: true });
      windowAt(k, -W / 2, 0.45, 0, -PI / 2, 1.0, 0.95, { arch: true, color: '#c48a4a' }); windowAt(k, W / 2, 0.45, -0.2, PI / 2, 1.0, 0.95, { arch: true, color: '#c48a4a' }); windowAt(k, 0, 0.7, -D / 2, PI, 0.7, 0.9, { arch: true, color: '#c48a4a' });
      const fz = D / 2 + 0.03, tc = '#c48a4a';
      k.box(0, wh - 0.02, fz, W - 0.1, 0.1, 0.07, tc);
      for (const s of [-1, 1]) {
        k.box(s * 0.72 + 0.1 * (s > 0), 0.02, fz, 0.09, wh, 0.07, tc); k.beam([s * 0.78, 0.08, fz], [s * (W / 2 - 0.1), 0.62, fz], 0.075, 0.06, tc); k.beam([s * (W / 2 - 0.1), 0.08, fz], [s * 0.78, 0.62, fz], 0.075, 0.06, tc); k.box(s * 1.14, 0.64, fz, 0.72, 0.075, 0.07, tc);
        for (let i = 0; i < 4; i++) { const a = 0.35 + i * 0.27, q = s > 0 ? a : PI - a; k.beam([Math.cos(q) * 0.72, wh + 0.1 + Math.sin(q) * 0.62, fz], [Math.cos(q) * (R - 0.08), wh + Math.sin(q) * (R - 0.08), fz], 0.055, 0.05, tc); }
        k.box(s * 1.14, 0.70, fz + 0.12, 0.66, 0.14, 0.2, '#a5673a'); for (let i = 0; i < 9; i++) k.ball(s * 1.14 + (i % 5 - 2) * 0.13 + (i > 4 ? 0.06 : 0), 0.93 + (i % 3) * 0.035, fz + 0.1 + (i % 2) * 0.09, 0.045, r.pick(['#d8453a', '#f3efe2', '#e9b93a', '#e06a8e']), 'cloth', { seg: 8, seg2: 6 });
        const p = k.world(s * 1.14, 0.86, fz + 0.12); flora.puff('small', p.x, p.y, p.z, 0.17, 0.12, 0.17, '#6d9440'); const p2 = k.world(s * 1.32, 0.86, fz + 0.12); flora.puff('small', p2.x, p2.y, p2.z, 0.15, 0.11, 0.15, '#83a34a'); const p3 = k.world(s * 0.96, 0.86, fz + 0.12); flora.puff('small', p3.x, p3.y, p3.z, 0.15, 0.11, 0.15, '#83a34a');
      }
      lantern(k, world, -0.82, 1.45, D / 2 + 0.24, 0.8, { radius: 3 }); lantern(k, world, 1.05, 1.45, D / 2 + 0.24, 0.8, { radius: 3 });
      k.ball(0, wh + 0.98, D / 2 + 0.03, 0.16, '#ffcf86', 'glow', { s: [1, 1, 0.4] }); k.add(new THREE.TorusGeometry(0.18, 0.035, 8, 20), 0, wh + 0.98, D / 2 + 0.05, '#c48a4a', 'wood');
      k.cyl(0.7, wh + R - 0.35, -0.9, 0.12, 0.11, 0.9, '#6a5f58', 'metal'); k.add(new THREE.ConeGeometry(0.22, 0.2, 12), 0.7, wh + R + 0.68, -0.9, '#6a5f58', 'metal');
    });
    const wheel = (x, z, R, ry) => k.at(x, R - 0.05, z, ry, () => {
      k.add(new THREE.TorusGeometry(R - 0.05, 0.05, 8, 26), 0, 0, 0, '#a06d3c', 'wood', { s: [1, 1, 1.4] }); k.add(new THREE.CylinderGeometry(0.1, 0.1, 0.18, 12), 0, 0, 0, '#7d5230', 'wood', { r: [PI / 2, 0, 0] });
      for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; k.beam([0, 0, 0], [Math.cos(a) * (R - 0.06), Math.sin(a) * (R - 0.06), 0], 0.05, 0.05, '#b67c40'); }
    });
    for (const s of [-1, 1]) { wheel(s * (W / 2 + 0.2), 1.15, 0.52, PI / 2); wheel(s * (W / 2 + 0.2), -1.2, 0.62, PI / 2); }
    for (let i = 0; i < 2; i++) k.box(0.1, -0.05 + i * 0.2, D / 2 + 0.72 - i * 0.3, 1.1, 0.2, 0.36, '#a06d45', 'wood');
    // 赤いポスト
    k.at(1.95, 0, D / 2 + 1.0, -0.2, () => { k.box(0, -0.1, 0, 0.09, 0.95, 0.09, '#7d5230'); k.box(0, 0.8, 0, 0.34, 0.34, 0.26, '#c83a2c', 'clay', { b: 0.05 }); k.add(new THREE.CylinderGeometry(0.17, 0.17, 0.26, 16, 1, false, -PI / 2, PI), 0, 1.12, 0, '#d8483a', 'clay', { r: [PI / 2, 0, PI] }); k.box(0, 0.98, 0.135, 0.2, 0.025, 0.02, '#3b2320', 'clay'); });
    L.solid(1.95, D / 2 + 1.0, 0.2); crate(k, -2.2, 0, 1.9, 1.3, 0.3); k.cyl(-2.2, 0.45, 1.9, 0.11, 0.09, 0.42, '#f0e6d0', 'clay'); L.solid(-2.2, 1.9, 0.4);
    L.wall(0, 0, W + 0.5, D + 0.2); L.stamp(0, 0, W + 0.4, D + 0.3, 0.7, 0.95);
    for (let i = 0; i < 14; i++) { const p = k.world(-0.6 + r.range(-0.9, 0.9), y0 + wh + W / 2 + r.range(-0.2, 0.1), r.range(-1.9, 0.6)); flora.puff('small', p.x, p.y, p.z, 0.34, 0.2, 0.34, r.pick(['#6d9440', '#83a34a'])); }
  });

  // ===== 木の小屋と風力ポンプ ===================================================
  site(SITES.cabin, 15, (k, L) => {
    const W = 4.6, D = 3.3, H = 2.3, r = k.r, wc = ['#d3a552', '#c79645', '#dcb264', '#bd8c40'];
    k.box(0, -0.6, 0, W + 0.2, 0.75, D + 0.2, '#8d867b', 'stone', { b: 0.05 });
    k.box(0, 0.1, 0, W - 0.06, H, D - 0.06, '#8a6330', 'wood', { j: 0 });
    for (const sz of [-1, 1]) for (let i = 0; i < 18; i++) k.box((i + 0.5) * W / 18 - W / 2, 0.14, sz * D / 2, W / 18 - 0.012, H - 0.04, 0.05, r.pick(wc), 'wood', { b: 0.01 });
    for (const sx of [-1, 1]) for (let i = 0; i < 13; i++) { const z = (i + 0.5) * D / 13 - D / 2; k.box(sx * W / 2, 0.14, z, 0.05, H - 0.04 + (1 - Math.abs(z) / (D / 2)) * 1.62, D / 13 - 0.012, r.pick(wc), 'wood', { b: 0.01 }); }
    gableRoof(k, H + 0.08, W, D, 1.62, 0.42, ['#8d7d66', '#7c6d58', '#9a8b74', '#857153', '#74705c'], { tw: 0.26, tl: 0.27, trim: '#b98a48' });
    k.at(-0.15, 0.14, D / 2 + 0.03, 0, () => { k.box(0, 0, 0, 0.95, 1.85, 0.06, '#b5443a', 'wood', { j: 0 }); for (const s of [-1, 1]) k.box(s * 0.53, 0, 0.01, 0.1, 1.95, 0.1, '#e9dcc0'); k.box(0, 1.87, 0.01, 1.16, 0.1, 0.1, '#e9dcc0'); windowAt(k, 0, 0.98, 0.03, 0, 0.52, 0.6, { color: '#e9dcc0' }); k.box(0, 0.2, 0.035, 0.6, 0.5, 0.02, '#a53b32'); k.ball(0.36, 0.9, 0.07, 0.04, '#c79a45', 'metal'); });
    windowAt(k, -1.5, 0.95, D / 2 + 0.03, 0, 0.7, 0.85, { shutter: '#efe5cf', color: '#e9dcc0' }); windowAt(k, 1.4, 0.95, D / 2 + 0.03, 0, 0.7, 0.85, { shutter: '#efe5cf', color: '#e9dcc0' });
    windowAt(k, -W / 2 - 0.03, 0.95, 0, -PI / 2, 0.7, 0.85, { color: '#e9dcc0' }); windowAt(k, 0, 0.95, -D / 2 - 0.03, PI, 0.8, 0.85, { color: '#e9dcc0' });
    k.box(-0.15, -0.3, D / 2 + 0.45, 1.6, 0.42, 0.7, '#b07d48'); k.box(1.45, H + 0.7, -0.25, 0.55, 1.7, 0.55, '#a39a8c', 'stone', { b: 0.04 }); k.box(1.45, H + 2.38, -0.25, 0.7, 0.12, 0.7, '#8d867b', 'stone');
    out.smoke2 = k.world(1.45, H + 2.7, -0.25);
    lantern(k, world, 0.62, 1.5, D / 2 + 0.26, 0.8, { radius: 3 }); k.beam([0.62, 1.88, D / 2], [0.62, 1.9, D / 2 + 0.28], 0.025, 0.025, '#2f2c2a', 'metal');
    // 納屋
    k.at(W / 2 + 0.75, 0, -0.2, 0, () => { k.box(0, -0.2, 0, 1.45, 1.75, 2.2, '#b98a48', 'wood', { j: 0 }); for (let i = 0; i < 6; i++) k.box((i + 0.5) * 1.45 / 6 - 0.725, -0.1, 1.1, 0.23, 1.6, 0.05, r.pick(wc)); k.beam([-0.6, 0.1, 1.15], [0.6, 1.35, 1.15], 0.1, 0.04, '#e9dcc0'); k.beam([-0.6, 1.35, 1.15], [0.6, 0.1, 1.15], 0.1, 0.04, '#e9dcc0'); });
    k.at(W / 2 - 0.05, 2.1, -0.2, PI / 2, () => tiledSlope(k, 2.6, 1.85, 0.32, ['#8d7d66', '#7c6d58', '#9a8b74'], { tw: 0.26, tl: 0.27 }));
    L.wall(0, 0, W + 0.15, D + 0.15); L.wall(W / 2 + 0.75, -0.2, 1.5, 2.3); L.stamp(0.4, 0, W + 1.8, D + 0.4, 0.62);
    barrel(k, -2.7, 0, 1.2, 1.1); L.solid(-2.7, 1.2, 0.3); crate(k, 3.1, 0, 1.45, 1.2, 0.2, '#e08a2c'); L.solid(3.1, 1.45, 0.4);
    for (let i = 0; i < 9; i++) k.add(new THREE.CylinderGeometry(0.1, 0.1, 0.7, 9), -2.75, 0.1 + Math.floor(i / 4) * 0.19, -0.9 + (i % 4) * 0.21 + (Math.floor(i / 4) % 2) * 0.1, '#a87a4c', 'wood', { r: [0, 0, PI / 2] });
    for (const [x, z, s] of [[-1.0, 2.1, 1.3], [0.8, 2.1, 1.2], [1.9, 2.0, 1.5]]) pot(k, flora, x, L.g(x, z), z, s);
    for (let i = 0; i < 30; i++) { const s = r() < 0.5, p = s ? k.world(-W / 2 - 0.1, r.range(0.2, 2.5), r.range(-1.5, 1.5)) : k.world(r.range(-2.4, -0.7), H + r.range(0.5, 1.45), D / 2 - 0.35 - r() * 0.5); flora.puff('small', p.x, p.y, p.z, 0.3, 0.32, 0.3, r.pick(['#6d8f3a', '#5a7d35', '#89a044'])); }
    // 風力ポンプ
    k.at(-5.2, L.g(-5.2, -0.6), -0.6, 0.3, () => {
      const H2 = 5.2; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.beam([a * 0.62, -0.2, b * 0.62], [a * 0.08, H2, b * 0.08], 0.07, 0.07, '#6e5a48');
      for (let i = 1; i < 5; i++) { const y = i * 1.05, q = 0.62 - 0.54 * y / H2; for (const [a, b, c, d] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) { k.beam([a * q, y, b * q], [c * q, y, d * q], 0.045, 0.045, '#6e5a48'); } }
    });
    const f = new Kit(78); f.ball(0, 0, 0, 0.13, '#5b5a56', 'metal');
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; f.stack.push(f.m.clone()); f.m.multiply(new THREE.Matrix4().makeRotationZ(a)); f.add(chamferBox(0.26, 0.78, 0.02, 0.006), 0, 0.68, 0, i % 3 ? '#a7a296' : '#c0563f', 'metal', { r: [0, 0.5, 0] }); f.m = f.stack.pop(); }
    f.add(new THREE.TorusGeometry(0.75, 0.014, 5, 30), 0, 0, 0, '#5b5a56', 'metal');
    const g = f.build(mats, 'pump'); g.position.copy(k.world(-5.2, L.g(-5.2, -0.6) + 5.25, -0.3)); g.rotation.y = SITES.cabin.ry + 0.3; scene.add(g); out.spin.push({ g, axis: 'z', speed: 0.9 });
    k.at(-5.2, L.g(-5.2, -0.6) + 5.25, -0.6, 0.3, () => { k.beam([0, 0, 0.3], [0, 0, -1.1], 0.05, 0.05, '#5b5a56', 'metal'); k.box(0, -0.25, -1.25, 0.02, 0.5, 0.6, '#c0563f', 'metal'); });
    L.solid(-5.2, -0.6, 0.75); L.stamp(-5.2, -0.6, 1.3, 1.3, 0.3, 0.3);
  });

  // ===== 石橋・桟橋・浜の舟着き場 ==============================================
  const bank = T.height(BRIDGE.x, BRIDGE.z - BRIDGE.len / 2 - 0.4), bank2 = T.height(BRIDGE.x, BRIDGE.z + BRIDGE.len / 2 + 0.4);
  const bh = z => { const t = clamp(z / BRIDGE.len + 0.5); return bank + (bank2 - bank) * t + 0.86 * Math.sin(PI * t) ** 0.8; };
  site({ x: BRIDGE.x, z: BRIDGE.z, ry: 0 }, 16, (k, L) => {
    const r = k.r, LN = BRIDGE.len, W = 2.1, n = 17, g = ['#a49c8e', '#938b7e', '#b3ab9d', '#8b8a84'];
    for (let i = 0; i < n; i++) {
      const z0 = (i / n - 0.5) * LN, z1 = ((i + 1) / n - 0.5) * LN, zm = (z0 + z1) / 2, sl = Math.atan2(bh(z1) - bh(z0), z1 - z0);
      for (let j = 0; j < 4; j++) k.add(chamferBox(W / 4 * 0.97, 0.2, LN / n * 1.02, 0.03), (j - 1.5) * W / 4, bh(zm) - 0.1, zm, r.pick(g), 'stone', { r: [-sl, 0, 0], j: 0.12 });
      for (const s of [-1, 1]) {
        k.add(chamferBox(0.28, 0.36, LN / n * 0.98, 0.04), s * (W / 2 + 0.1), bh(zm) + 0.12, zm, r.pick(g), 'stone', { r: [-sl, 0, 0], j: 0.12 });
        k.add(chamferBox(0.36, 0.1, LN / n * 0.99, 0.03), s * (W / 2 + 0.1), bh(zm) + 0.35, zm, '#b8b0a2', 'stone', { r: [-sl, 0, 0], j: 0.1 });
      }
    }
    // アーチの側面: 迫石と間詰め石
    const Ra = LN * 0.36, ya = -0.35, m = 15;
    for (const s of [-1, 1]) {
      for (let i = 0; i < m; i++) { const a = (i + 0.5) / m * PI, e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -a), 'YXZ'); k.add(chamferBox(0.34, Ra * PI / m * 0.94, 0.34, 0.035), s * (W / 2 - 0.02), ya + Math.sin(a) * Ra * 0.56, Math.cos(a) * Ra * 1.0, r.pick(g), 'stone', { r: [e.x, 0, 0], j: 0.12 }); }
      for (let i = 0; i < 90; i++) { const z = r.range(-LN / 2, LN / 2), y = r.range(-0.7, bh(z) - 0.15), q = Math.hypot(z / Ra, (y - ya) / (Ra * 0.56)); if (q < 1.07 && y > ya) continue; k.box(s * (W / 2 - 0.05), y, z, 0.24, r.range(0.16, 0.24), r.range(0.24, 0.42), r.pick(g), 'stone', { b: 0.04, j: 0.12 }); }
    }
    const cr = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * PI; cr.push([Math.cos(a) * Ra * 0.98, ya + Math.sin(a) * Ra * 0.55]); } // アーチの内側
    for (let i = 0; i < 14; i++) { const [z0, y0] = cr[i], [z1, y1] = cr[i + 1]; k.beam([0, y0 + 0.1, z0], [0, y1 + 0.1, z1], W - 0.1, 0.16, '#8f877a', 'stone', { b: 0.02 }); }
    for (const s of [-1, 1]) for (const e of [-1, 1]) { const z = e * (LN / 2 + 0.05), y = bh(z) - L.base; k.box(s * (W / 2 + 0.1), y + L.base - 0.4, z, 0.44, 1.1, 0.44, '#a49c8e', 'stone', { b: 0.05 }); k.box(s * (W / 2 + 0.1), y + L.base + 0.7, z, 0.54, 0.1, 0.54, '#b8b0a2', 'stone', { b: 0.03 }); if (s * e > 0) lantern(k, world, s * (W / 2 + 0.1), y + L.base + 0.8, z, 1.1, { radius: 3.4 }); }
  }, 0);
  world.floor(BRIDGE.x, BRIDGE.z, 2.1, BRIDGE.len + 0.3, 0, (x, z) => bh(z), 'stone');
  for (const s of [-1, 1]) world.wall(BRIDGE.x + s * 1.18, BRIDGE.z, 0.3, BRIDGE.len + 0.5, 0);
  T.stampBox(BRIDGE.x, BRIDGE.z - 3.4, 2.2, 1, 0, 0.3, 0.9); T.stampBox(BRIDGE.x, BRIDGE.z + 3.4, 2.2, 1, 0, 0.3, 0.9);

  const pier = (x, z0, z1, y, w, seed, o = {}) => {
    site({ x, z: (z0 + z1) / 2, ry: 0 }, seed, k => {
      const r = k.r, LN = z1 - z0, n = Math.round(LN / 0.24);
      for (let i = 0; i < n; i++) k.box(r.range(-0.03, 0.03), y - 0.06, (i + 0.5) / n * LN - LN / 2, w + r.range(-0.08, 0.1), 0.06, LN / n - 0.018, r.pick(['#a87748', '#b8875a', '#966a42', '#c08f60']), 'wood', { b: 0.012, r: [0, r.range(-0.02, 0.02), r.range(-0.008, 0.008)], j: 0.1 });
      for (const s of [-1, 1]) k.box(s * (w / 2 - 0.15), y - 0.2, 0, 0.12, 0.14, LN, '#7d5230');
      const m = Math.max(2, Math.round(LN / 1.7)), top = y + 0.55;
      for (let i = 0; i <= m; i++) for (const s of [-1, 1]) {
        const z = i / m * (LN - 0.2) - LN / 2 + 0.1; k.cyl(s * (w / 2 + 0.02), -2.2, z, 0.085, 0.075, top + 2.2 + r.range(-0.05, 0.08), '#7d5a3a', 'wood');
        k.add(new THREE.TorusGeometry(0.088, 0.018, 5, 12), s * (w / 2 + 0.02), top - 0.12, z, '#e3d2a8', 'cloth', { r: [PI / 2, 0, 0] });
        if (i < m) { const zz = (i + 1) / m * (LN - 0.2) - LN / 2 + 0.1, X = s * (w / 2 + 0.02); k.tube([[X, top - 0.12, z], [X, top - 0.27, (z + zz) / 2], [X, top - 0.12, zz]], 0.02, '#e3d2a8', 'cloth', { n: 8 }); }
      }
      lantern(k, world, (o.lampSide || 1) * (w / 2 + 0.02), top + 0.05, LN / 2 - 0.1, 1.0, { radius: 3.4 });
      if (o.fish) { k.cyl(-0.4, y, LN / 2 - 0.5, 0.16, 0.18, 0.28, '#8fa3a8', 'metal'); }
    }, 0);
    world.floor(x, (z0 + z1) / 2, w, z1 - z0, 0, () => y);
    for (const s of [-1, 1]) world.wall(x + s * (w / 2 + 0.06), (z0 + z1) / 2, 0.1, z1 - z0, 0, y - 1, y + 0.6);
  };
  pier(PIER.x, PIER.z0, PIER.z1, 0.44, 1.55, 17, { fish: true });
  world.wall(PIER.x, PIER.z1 + 0.05, 1.7, 0.1, 0, -1, 1);
  pier(JETTY.x, JETTY.z0, JETTY.z1, 0.5, 1.8, 18, { lampSide: -1 });
  world.wall(JETTY.x, JETTY.z1 + 0.05, 2, 0.1, 0, -1, 1.1);

  // 釣りのできる場所。eye は腰かけたときの目の位置
  const by = bh(0);
  out.fishing = [
    { site: 'pond', x: PIER.x, y: 0.44, z: PIER.z1 - 0.75, eye: [PIER.x, 1.40, PIER.z1 - 0.2], yaw: PI, target: [PIER.x - 0.3, 2.6], rack: [PIER.x + 0.66, 0.44, PIER.z1 - 0.62], rackRy: 0.3 },
    { site: 'sea', x: JETTY.x, y: 0.5, z: JETTY.z1 - 0.8, eye: [JETTY.x, 1.46, JETTY.z1 - 0.2], yaw: PI, target: [JETTY.x, JETTY.z1 + 4.6], rack: [JETTY.x + 0.78, 0.5, JETTY.z1 - 0.62], rackRy: 0.3 },
    { site: 'stream', x: BRIDGE.x + 0.45, y: by, z: BRIDGE.z, eye: [BRIDGE.x + 0.98, by + 1.22, BRIDGE.z], yaw: -PI / 2, target: [BRIDGE.x + 5.4, 2.5], pitch: -0.40, rack: [BRIDGE.x + 0.92, by, BRIDGE.z + 1.0], rackRy: 0 },
  ];

  out.boat = boat(scene, mats, JETTY.x + 1.9, JETTY.z1 - 2.4);
  out.boat2 = boat(scene, mats, PIER.x + 1.75, PIER.z1 - 2.2, 0.8, '#5f8c9a');

  // ===== 道ばた ===============================================================
  const k = new Kit(21), r = rng(21), H = (x, z) => T.height(x, z);
  const onPath = (x, z, m = 1.3) => PATHS.some(p => polyDist(p.p, x, z) < p.w + m);
  const free = (x, z, m) => H(x, z) > 0.35 && !onPath(x, z, m) && coastDist(x, z) > 5 && waterSD(x, z).sd > m && Object.values(SITES).every(s => Math.hypot(x - s.x, z - s.z) > s.r + m) && Math.hypot(x - 21.5, z - 8) > 5.2 + m && Math.hypot(x + 12.4, z - 17.9) > 3.3 + m;

  for (const [x, z, h, s] of [[5.6, 12.2, 2.8, 1], [-10.6, 13.7, 2.8, 1], [18.4, 2.6, 2.7], [14.4, -6.2, 2.7], [2.6, -9.6, 2.6], [-5.6, -14.0, 2.7, 1], [-20.4, -1.8, 2.7, 1], [-14.4, 14.0, 2.9], [7.9, 21.6, 2.8], [8.8, 31.0, 2.8], [-17.0, -11.8, 2.7], [-16.4, 19.5, 2.7]]) lampPost(k, world, x, z, h, { sign: !!s, ry: r.range(-0.4, 0.4) });

  // 飛び石
  for (const p of PATHS) for (let i = 1; i < p.p.length - 1; i += 1) {
    const [x, z] = p.p[i]; if (H(x, z) < 0.25 || Math.abs(x - BRIDGE.x) < 1.6 && Math.abs(z - BRIDGE.z) < 4) continue;
    for (let j = 0; j < 2; j++) { const q = r.range(0.17, 0.34), sx = x + r.range(-0.55, 0.55), sz = z + r.range(-0.6, 0.6); k.add(blob(1, 1, 0.14, r() * 50), sx, H(sx, sz) - 0.01, sz, r.pick(['#a8a194', '#b8b0a0', '#968f84', '#aaa08c']), 'stone', { s: [q, 0.055, q * r.range(0.7, 1)], r: [0, r() * 6, 0], j: 0.12 }); }
  }

  // 水辺の岩・水草
  for (let i = 0; i < 700; i++) {
    const x = r.range(-44, 16), z = r.range(-11, 13), w = waterSD(x, z);
    if (w.sd < -0.55 || w.sd > 0.75 || coastDist(x, z) < 1 || Math.abs(x - BRIDGE.x) < 1.5 || (Math.abs(x - PIER.x) < 1.3 && z < 0)) continue;
    const t = r();
    if (w.sd > 0) for (let j = 0; j < 3; j++) { const px = x + r.range(-0.7, 0.7), pz = z + r.range(-0.5, 0.5), q = r.range(0.03, 0.095); k.add(blob(1, 1, 0.12, r() * 50), px, H(px, pz) + q * 0.25, pz, r.pick(['#c9bfae', '#a89d8c', '#8f8a82', '#d8cdb8', '#b58f74']), 'stone', { s: [q, q * 0.6, q * 0.8], r: [0, r() * 6, 0], j: 0.15 }); }
    if (t < 0.24) { const s = r.range(0.14, 0.62) ** 1.1; k.rock(x, H(x, z) + s * 0.12, z, s, r.pick(['#a39c90', '#8f8a82', '#b5ab98', '#7f8688', '#a08c74'])); if (s > 0.35) world.solid(x, z, s * 0.75); T.stamp(x, z, s * 0.9, 0.5, 0.9, 0.35); }
  }
  // 海岸の大岩
  for (let i = 0; i < 120; i++) { const a = r() * 6.283, d = 47 + r.range(-6, 5), x = Math.cos(a) * d, z = Math.sin(a) * d, e = coastDist(x, z); if (Math.abs(e) > 2.2 || (Math.abs(x - JETTY.x) < 9 && z > 0) || (z > 0 && Math.abs(a - 1.3) < 0.35)) continue; const s = r.range(0.35, 1.35); k.rock(x, H(x, z) + s * 0.1, z, s, r.pick(['#a69b88', '#948c80', '#b7a88e', '#858a8a']), { detail: 3, amp: 0.4 }); world.solid(x, z, s * 0.75); T.stamp(x, z, s * 0.9, 0.5, 1, 0.5); }

  // 柵
  const fence = pts => { for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 1.35)); for (let j = 0; j < n; j++) { const f = t => { const x = ax + (bx - ax) * t, z = az + (bz - az) * t; return [x, H(x, z), z]; }, a = f(j / n), b = f((j + 1) / n); k.box(a[0], a[1] - 0.15, a[2], 0.09, 0.95 + r.range(-0.05, 0.05), 0.09, '#a07a4e', 'wood', { r: [r.range(-0.05, 0.05), r() * 0.4, r.range(-0.05, 0.05)] }); for (const y of [0.62, 0.32]) k.beam([a[0], a[1] + y + r.range(-0.03, 0.03), a[2]], [b[0], b[1] + y + r.range(-0.03, 0.03), b[2]], 0.035, 0.09, '#b98d5b', 'wood', { j: 0.12 }); } world.wall((ax + bx) / 2, (az + bz) / 2, L, 0.1, -Math.atan2(bz - az, bx - ax), -9, H((ax + bx) / 2, (az + bz) / 2) + 0.8); } };
  fence([[-33.5, -4.6], [-29.5, -2.6], [-25.8, -2.4]]); fence([[-22.8, -7.5], [-21.8, -12.0], [-24.4, -15.6]]);
  fence([[-24.6, 13.2], [-26.8, 16.4], [-26.6, 21.0]]); fence([[29.0, 12.6], [24.5, 14.6], [20.0, 14.4]]);

  // ベンチ
  bench(k, world, -2.6, 11.5, PI + 0.05, '池のほとり'); bench(k, world, 12.4, 5.4, -PI / 2 - 0.1, '東の岸辺', { color: '#7f9c94' });
  bench(k, world, -9.0, -21.6, 0.42, '風車の丘', { color: '#6f8bb0' }); bench(k, world, 16.6, 40.2, 0.1, '南の浜', { color: '#c9a06a' }); bench(k, world, -24.8, -2.9 + 2.0, PI - 0.6, '小川のそば');

  // 丸太のきのこ広場(荷車の家の前)
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + 0.4, x = -13.6 + Math.cos(a) * 1.5, z = 18.2 + Math.sin(a) * 1.5; k.cyl(x, H(x, z) - 0.05, z, 0.24, 0.23, 0.4, '#8f6238'); k.add(new THREE.CylinderGeometry(0.215, 0.215, 0.012, 16), x, H(x, z) + 0.352, z, '#dcb888', 'wood'); world.solid(x, z, 0.24); T.stamp(x, z, 0.26, 0.5, 1, 0.3); world.seat(x, H(x, z) + 0.36, z, Math.atan2(Math.cos(a), Math.sin(a)), HEARTH.name); }
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; k.rock(-13.6 + Math.cos(a) * 0.42, H(-13.6, 18.2) + 0.03, 18.2 + Math.sin(a) * 0.42, 0.13, '#8f8a82'); }
  for (let i = 0; i < 4; i++) { const a = i * 0.8; k.beam([-13.6 + Math.cos(a) * 0.3, H(-13.6, 18.2) + 0.03, 18.2 + Math.sin(a) * 0.3], [-13.6 - Math.cos(a) * 0.12, H(-13.6, 18.2) + 0.3, 18.2 - Math.sin(a) * 0.12], 0.08, 0.07, '#5a4030', 'wood', { round: true }); }
  out.fire = new THREE.Vector3(-13.6, H(-13.6, 18.2) + 0.12, 18.2); T.lamp(out.fire, '#ff8a3c', 1.5, 3.6); T.stamp(-13.6, 18.2, 0.5, 0.6, 1, 0.8); T.stamp(-13.6, 18.2, 2.1, 0.12, 1, 0.9); world.solid(-13.6, 18.2, 0.5); world.halos.push({ p: out.fire.clone().add(new THREE.Vector3(0, 0.25, 0)), s: 2.0, c: '#ff9a48' });

  // 焚き火の三脚と、したくをする台
  site({ ...HEARTH }, 22, (k, L) => {
    for (const a of [1.05, -1.05, PI]) k.beam([Math.sin(a) * 0.74, L.g(Math.sin(a) * 0.74, Math.cos(a) * 0.74) - 0.08, Math.cos(a) * 0.74], [Math.sin(a) * -0.05, 1.62, Math.cos(a) * -0.05], 0.055, 0.045, '#8a5e3c', 'wood', { round: true });
    k.add(new THREE.TorusGeometry(0.055, 0.018, 6, 14), 0, 1.50, 0, '#e3d2a8', 'cloth', { r: [PI / 2, 0, 0] });
    out.hearth = L.frame(0, 0, 0, 0); const tz = 2.75, y0 = L.g(0, tz);
    out.table = L.frame(0, y0, tz, PI);
    k.at(0, y0, tz, PI, () => {
      const c = ['#c39464', '#b8875a', '#cda06c'];
      for (let i = 0; i < 4; i++) k.box(0, 0.735, (i - 1.5) * 0.155, 1.36, 0.045, 0.15, k.r.pick(c), 'wood', { j: 0.08 }); for (const x of [-0.6, 0.6]) for (const z of [-0.24, 0.24]) k.box(x, -0.12, z, 0.075, 0.86, 0.075, '#8a5e3c'); for (const z of [-0.24, 0.24]) k.box(0, 0.62, z, 1.2, 0.08, 0.04, '#8a5e3c'); k.box(0, 0.18, 0, 1.2, 0.03, 0.46, '#a87748');
      if(world.models){
        k.box(0,.78,0,.476,.02,.274,'#a86740','oak',{b:.006});
        world.models.station.board(k);
      }else k.box(0, 0.78, 0, 0.46, 0.04, 0.27, '#d9b27c', 'wood', { b: 0.012 });
      for (const [x, z, h, c2] of [[-0.56, -0.18, 0.13, '#efe4cd'], [-0.46, -0.21, 0.10, '#7fa3b0'], [-0.57, -0.06, 0.09, '#a9573a']]) { k.add(lathe([[0, 0], [0.036, 0], [0.042, 0.01], [0.042, h * 0.75], [0.030, h * 0.86], [0.030, h], [0, h]], 16), x, 0.78, z, c2, 'clay'); k.cyl(x, 0.78 + h, z, 0.026, 0.022, 0.02, '#b98d5b', 'wood'); }
      k.add(lathe([[0, 0], [0.06, 0], [0.11, 0.05], [0.104, 0.05], [0.05, 0.012], [0, 0.012]], 22), 0.52, 0.78, -0.14, '#f1e8d6', 'clay'); for (let i = 0; i < 5; i++) k.add(new THREE.SphereGeometry(0.028, 12, 9), 0.52 + Math.cos(i * 1.257) * 0.045, 0.815, -0.14 + Math.sin(i * 1.257) * 0.045, i % 2 ? '#f0dcc0' : '#e2c3a0', 'clay', { s: [1, 0.85, 1.2], r: [0, i, 0] });
      k.add(chamferBox(0.26, 0.012, 0.18, 0.004), 0.5, 0.782, 0.14, '#c8402f', 'cloth', { r: [0, 0.2, 0] });
      pot(k, flora, -0.52, 0.78, 0.15, 0.55, { flower: null, leaf: '#6fa04a' });
      crate(k, -0.28, 0.21, 0, 0.8, 0.1, '#d9b173'); for (let i = 0; i < 6; i++) k.add(new THREE.CylinderGeometry(0.05, 0.05, 0.42, 9), 0.34, 0.25 + Math.floor(i / 3) * 0.095, -0.1 + (i % 3) * 0.105, '#a87a4c', 'wood', { r: [0, 0, PI / 2] });
      // うしろの物干しざおに、にんにく・とうがらし・木べら
      for (const s of [-1, 1]) k.beam([s * 0.72, -0.15, -0.38], [s * 0.70, 1.78, -0.38], 0.06, 0.05, '#8a5e3c', 'wood', { round: true }); k.beam([-0.86, 1.68, -0.38], [0.86, 1.70, -0.38], 0.045, 0.045, '#a87748', 'wood', { round: true });
      for (let i = 0; i < 6; i++) k.ball(-0.42 + (i % 2) * 0.035, 1.60 - i * 0.055, -0.36, 0.030, '#f4ecdc', 'clay', { s: [1, 0.9, 1] }); for (let i = 0; i < 12; i++) k.beam([-0.16 + (i % 3 - 1) * 0.02, 1.64 - i * 0.022, -0.37], [-0.16 + (i % 3 - 1) * 0.045, 1.55 - i * 0.022, -0.35], 0.016, 0.005, '#c8342a', 'clay', { round: true, seg: 6 });
      k.beam([0.12, 1.66, -0.37], [0.12, 1.30, -0.37], 0.016, 0.014, '#b98d5b', 'wood', { round: true }); k.add(new THREE.SphereGeometry(0.035, 12, 8), 0.12, 1.29, -0.37, '#b98d5b', 'wood', { s: [1, 1.2, 0.35] }); k.beam([0.26, 1.66, -0.37], [0.26, 1.36, -0.37], 0.014, 0.012, '#4b4a49', 'metal', { round: true }); k.cyl(0.26, 1.31, -0.37, 0.07, 0.07, 0.05, '#35332f', 'metal', { r: [PI / 2, 0, 0] });
      lantern(k, world, 0.56, 1.24, -0.37, 0.85, { radius: 3 }); k.beam([0.56, 1.62, -0.37], [0.56, 1.69, -0.37], 0.012, 0.012, '#2f2c2a', 'metal');
    });
    L.wall(0, tz, 1.5, 0.75); L.stamp(0, tz, 1.6, 0.9, 0.45, 1, 0.6); L.stamp(0, 1.4, 1.3, 1.6, 0.1, 0.9, 0.6);
  });

  // ひなた畑
  site(SITES.field, 23, (k, L) => {
    const r = k.r, cells = []; out.cells = cells;
    for (const x of [-1.75, 0, 1.75]) {
      for (const s of [-1, 1]) { k.box(x + s * 0.47, -0.15, 0, 0.07, 0.40, 3.46, r.pick(['#b08050', '#a5764a', '#ba8a58']), 'wood', { j: 0.08 }); k.box(x, -0.15, s * 1.70, 1.0, 0.40, 0.07, r.pick(['#b08050', '#a5764a', '#ba8a58']), 'wood', { j: 0.08 }); for (const e of [-1, 1]) k.box(x + s * 0.47, -0.2, e * 1.70, 0.11, 0.50, 0.11, '#8a5e3c'); }
      k.box(x, -0.2, 0, 0.9, 0.352, 3.36, '#ffffff', 'soil', { j: 0 });
      for (let i = 0; i < 4; i++) cells.push(L.frame(x, 0.155, (i - 1.5) * 0.83, 0));
      L.wall(x, 0, 1.02, 3.5, -9, 0.6); L.stamp(x, 0, 1.1, 3.6, 0.4, 1, 0.45);
    }
    L.stamp(0, 0, 4.9, 4.2, 0.06, 0.8, 0.5);
    // うさぎ耳のかかし
    k.at(0, 0, -2.45, 0.1, () => {
      if(world.models)return world.models.woodland.scarecrow(k);
      k.beam([0, -0.2, 0], [0, 1.62, 0], 0.06, 0.05, '#8a5e3c', 'wood', { round: true }); k.beam([-0.62, 1.12, 0], [0.62, 1.16, 0], 0.045, 0.045, '#8a5e3c', 'wood', { round: true });
      k.add(lathe([[0.10, 1.26], [0.17, 1.20], [0.20, 0.95], [0.27, 0.62], [0.25, 0.62], [0, 0.66]], 14), 0, 0, 0, '#6f8bb0', 'cloth', { s: [1.15, 1, 0.7] }); for (const s of [-1, 1]) { k.beam([s * 0.14, 1.16, 0], [s * 0.52, 1.13, 0], 0.17, 0.13, '#6f8bb0', 'cloth', { round: true, seg: 10 }); for (let i = 0; i < 6; i++) k.beam([s * 0.54, 1.14, 0], [s * (0.64 + r() * 0.05), 1.09 + r() * 0.09, r.range(-0.06, 0.06)], 0.008, 0.005, '#dcb460', 'cloth'); }
      k.box(0.07, 0.80, 0.175, 0.11, 0.11, 0.012, '#c8402f', 'cloth'); k.box(-0.10, 0.96, 0.150, 0.08, 0.08, 0.012, '#e9b93a', 'cloth');
      k.add(blob(0.175, 3, 0.03, 4), 0, 1.45, 0, '#f1e3c6', 'felt', { s: [1, 0.95, 0.92] }); for (const s of [-1, 1]) { k.ball(s * 0.062, 1.47, 0.152, 0.017, '#241a18', 'metal'); k.ball(s * 0.105, 1.42, 0.140, 0.026, '#eaa89a', 'cloth', { s: [1, 0.6, 0.4] }); k.add(new THREE.SphereGeometry(0.055, 12, 10), s * 0.085, 1.76, -0.02, '#f1e3c6', 'felt', { s: [0.72, 2.7, 0.45], r: [-0.08, 0, -s * 0.18] }); }
      k.ball(0, 1.435, 0.168, 0.012, '#c97a76', 'clay'); k.add(lathe([[0.335, 1.545], [0.33, 1.56], [0.18, 1.60], [0.165, 1.68], [0.12, 1.72], [0, 1.73]], 22), 0, 0, 0, '#dcb460', 'cloth', { r: [0.06, 0, 0.05] }); k.add(lathe([[0.186, 1.592], [0.19, 1.63], [0.172, 1.63]], 22), 0, 0, 0, '#c8402f', 'cloth', { r: [0.06, 0, 0.05] });
      k.tube([[-0.13, 1.30, 0.08], [0, 1.24, 0.15], [0.13, 1.30, 0.08], [0, 1.31, -0.10], [-0.13, 1.30, 0.08]], 0.028, '#c8402f', 'cloth', { n: 24 });
    }); L.solid(0, -2.45, 0.2);
    // 水がめ、道具立て、名札、つるの棚
    barrel(k, 2.95, L.g(2.95, 1.7), 1.7, 1.15, '#7d6248'); k.add(new THREE.CircleGeometry(0.2, 20).rotateX(-PI / 2), 2.95, L.g(2.95, 1.7) + 0.70, 1.7, '#5f9aa8', 'clear'); L.solid(2.95, 1.7, 0.36); L.stamp(2.95, 1.7, 0.6, 0.6, 0.5, 1, 0.4);
    k.at(-2.95, L.g(-2.95, 1.5), 1.5, PI / 2 - 0.1, () => { for (const s of [-1, 1]) k.box(s * 0.45, -0.2, 0, 0.07, 1.15, 0.07, '#8a5e3c'); for (const y of [0.42, 0.82]) k.box(0, y, 0, 1.0, 0.06, 0.05, '#a87748'); k.beam([-0.22, 0, 0.14], [-0.2, 1.28, 0.04], 0.034, 0.03, '#b98d5b', 'wood', { round: true }); k.box(-0.2, 1.24, 0.11, 0.15, 0.03, 0.13, '#7d8488', 'metal'); k.beam([0.1, 0, 0.14], [0.08, 1.2, 0.04], 0.034, 0.03, '#b98d5b', 'wood', { round: true }); for (let i = 0; i < 5; i++) k.beam([0.08 + (i - 2) * 0.012, 1.18, 0.04], [0.08 + (i - 2) * 0.05, 1.42, 0.06], 0.010, 0.008, '#7d8488', 'metal'); }); L.wall(-2.95, 1.5, 0.35, 1.0);
    k.at(-1.0, L.g(-1.0, 2.35), 2.35, -0.1, () => { k.box(0, -0.2, 0, 0.07, 0.95, 0.06, '#8a5e3c'); k.box(0, 0.55, 0.045, 0.78, 0.30, 0.035, '#d9b27c'); sign(k, 'ひなた畑', 0, 0.70, 0.066, 0, 0.70, 0.24, { fg: '#5a3d28', bg: '#f3e6c8' }); }); L.solid(-1.0, 2.35, 0.12);
    crate(k, 2.95, L.g(2.95, 0.6), 0.6, 1.1, 0.25, '#dc3a26'); L.solid(2.95, 0.6, 0.34); k.add(blob(0.24, 3, 0.1, 3), 2.9, L.g(2.9, -0.35) + 0.2, -0.35, '#d9c49a', 'cloth', { s: [0.9, 1.1, 0.8] }); k.tube([[2.82, L.g(2.9, -0.35) + 0.44, -0.35], [2.9, L.g(2.9, -0.35) + 0.47, -0.30], [2.98, L.g(2.9, -0.35) + 0.44, -0.35]], 0.02, '#b98d5b', 'cloth', { n: 8 }); L.solid(2.9, -0.35, 0.24);
    for (const x of [-1.5, -0.75, 0.9, 1.6]) { const z = -2.6; for (const s of [-1, 1]) k.beam([x + s * 0.26, -0.1, z], [x, 1.72, z], 0.03, 0.025, '#b98d5b', 'wood', { round: true }); for (let i = 0; i < 7; i++) { const p = k.world(x + r.range(-0.16, 0.16) * (1 - i / 9), 0.2 + i * 0.22, z + 0.02); flora.puff('small', p.x, p.y, p.z, 0.20 - i * 0.012, 0.17, 0.17, r.pick(['#6d9440', '#7fa348', '#5f8a38'])); } for (let i = 0; i < 4; i++) k.beam([x + r.range(-0.15, 0.15), 0.6 + i * 0.25, z + 0.16], [x + r.range(-0.15, 0.15), 0.48 + i * 0.25, z + 0.18], 0.018, 0.012, '#94c04e', 'cloth', { round: true, seg: 6 }); L.solid(x, z, 0.24); }
  });

  // 案内板
  k.at(6.8, H(6.8, 13.9), 13.9, -0.55, () => { for (const s of [-1, 1]) k.box(s * 0.62, -0.2, 0, 0.1, 1.95, 0.1, '#8a5e3c'); k.box(0, 0.72, 0.03, 1.4, 0.9, 0.06, '#b07d48'); for (const s of [-1, 1]) k.add(chamferBox(0.95, 0.05, 0.42, 0.015), s * 0.42, 1.82, 0, '#b23a2e', 'tile', { r: [0, 0, -s * 0.42] }); sign(k, 'こもれび村\n↖ 風車の丘  ひなた畑 ↑\n← 石橋・焚き火  コーヒー →\n↓ 南の浜', 0, 1.17, 0.066, 0, 1.26, 0.78, { fg: '#5a3d28', bg: '#f3e6c8', multi: true }); });
  world.wall(6.8, 13.9, 1.4, 0.15, -0.55); T.stampBox(6.8, 13.9, 1.4, 0.2, -0.55, 0.4, 1, 0.4);

  // ===== 木・茂み・きのこ ======================================================
  const G = ['#7f9c3c', '#6c8c38', '#94a845', '#5f8240'];
  for (const [x, z, h, s, c] of [[-7.6, 14.9, 1.7, 1.05, 0], [16.8, -11.6, 2.2, 1.25, 1], [18.0, -16.2, 1.9, 1.1, 3], [21.6, -6.6, 2.0, 1.2, 2], [13.6, 16.8, 2.1, 1.3, 1], [-1.8, 21.8, 2.0, 1.25, 2], [-26.8, 24.6, 2.0, 1.2, 0], [31.5, 14.6, 2.0, 1.2, 1], [-0.4, -21.6, 2.1, 1.25, 0], [21.5, 24.2, 2.2, 1.4, 3], [32.5, -4.4, 2.0, 1.2, 0], [-4.8, 31.0, 2.1, 1.3, 1], [-36.5, 13.0, 1.9, 1.15, 2], [4.4, -28.5, 2.2, 1.35, 3]]) {
    if (!world.models?.tree(world, x, z, s)) flora.round(x, z, h, G[c], s);
  }
  for (const [x, z, h, s] of [[-34.0, -12.8, 2.6, 1.5], [-31.4, -15.6, 2.2, 1.25], [-22.6, -14.2, 2.0, 1.2], [-35.4, -5.4, 2.0, 1.15], [-23.0, -4.6 - 5.4, 1.7, 0.9], [-9.8, -9.2, 2.2, 1.25]]) flora.maple(x, z, h, '#e2a62a', s);
  for (const [x, z, h] of [[13.8, -20.2, 5.6], [16.4, -21.4, 4.4], [11.0, -22.0, 4.6], [6.0, -21.0, 5.0], [27.5, -14.5, 5.2], [30.2, -17.4, 4.2], [-6.6, -33.0, 5.0], [-20.6, -31.8, 4.6], [-22.8, -27.2, 5.4], [29.8, 1.0, 4.4], [31.8, 7.4, 5.0]]) flora.fir(x, z, h, r.pick(['#3d7a68', '#356e62', '#467f66']));
  for (const [x, z, h] of [[-25.6, 21.2, 4.6], [-28.0, 17.6, 5.2], [-28.8, 21.8, 3.8], [-24.2, 25.2, 4.2], [-31.0, 14.2, 4.2], [24.4, -18.4, 5.0], [21.2, -21.6, 4.4], [-28.4, -21.4, 5.2], [-33.4, -20.0, 4.4], [8.0, -30.4, 5.2], [12.0, -32.0, 4.4], [34.6, 19.8, 4.6], [30.0, 24.0, 5.2], [-12.4, 30.8, 4.8], [-16.8, 33.2, 4.2]]) flora.pine(x, z, h, r.pick(['#4e7340', '#587c42', '#436a40']));
  for (const [x, z, h, n] of [[-9.4, 20.8, 1.9, 5], [-7.0, 23.6, 1.5, 4], [15.0, 11.4, 1.6, 4], [18.4, 19.4, 1.9, 5], [-32.0, 20.0, 1.7, 5], [26.0, -7.4, 1.8, 5], [-3.6, -17.8, 1.6, 4]]) flora.yarn(x, z, h, '#e08a2c', n);
  for (const [x, z, s, n] of [[5.2, -20.0, 0.9, 4], [15.2, -14.8, 0.9, 3], [14.8, -9.9, 0.6, 3], [-17.4, -28.6, 0.9, 4], [-9.0, -30.0, 0.9, 3], [29.0, -1.0, 1.0, 4], [22.4, -0.6, 0.7, 3], [30.4, 10.4, 0.9, 4], [-24.6, 15.0, 0.8, 3], [-22.0, 22.6, 1.0, 4], [-18.4, 22.6, 0.7, 3], [-32.4, -7.0, 0.8, 3], [-13.6, 5.9 + 3.6, 0.55, 3], [8.9, 15.6, 0.6, 3], [-14.8, -8.8, 0.8, 4], [0.4, 18.2, 0.55, 3], [14.8, 1.2 + 6.8, 0.5, 2], [11.0, 26.4, 0.9, 4], [3.6, 27.4, 0.8, 3]]) flora.bush(x, z, s, r.pick(['#6f8f3a', '#7f9f42', '#5f8240', '#8aa550']), n);
  for (let i = 0; i < 900; i++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * 44, x = Math.cos(a) * d, z = Math.sin(a) * d; if (!free(x, z, 0.9)) continue;
    const t = r();
    if (t < 0.085) flora.bush(x, z, r.range(0.28, 0.75), goldenMask(x, z) > 0.5 ? r.pick(['#c79a3a', '#a89a44']) : r.pick(['#6f8f3a', '#7f9f42', '#5f8240', '#93a94e']), 3);
    else if (t < 0.13) { const s = r.range(0.12, 0.5); k.rock(x, H(x, z) + s * 0.1, z, s, r.pick(['#a39c90', '#b5ab98', '#938b7e'])); if (s > 0.34) world.solid(x, z, s * 0.7); T.stamp(x, z, s, 0.5, 0.8, 0.35); }
    else if (t < 0.17) { const n = 1 + Math.floor(r() * 3), c = r.pick(['#d8432c', '#e0752e', '#c9853f', '#d8432c']); for (let j = 0; j < n; j++) flora.shroom(x + r.range(-0.35, 0.35), z + r.range(-0.35, 0.35), r.range(0.14, 0.42), c); }
    else if (t < 0.185 && coastDist(x, z) > 8 && d > 18) r() < 0.5 ? flora.round(x, z, r.range(1.5, 2.1), r.pick(G), r.range(0.8, 1.2)) : flora.pine(x, z, r.range(2.8, 4.6), r.pick(['#4e7340', '#587c42']));
  }
  // 目を引く大きなきのこと、夜に光る青いきのこ
  for (const [x, z, h, c] of [[1.0, 11.9, 0.55, '#d8432c'], [0.55, 12.25, 0.34, '#e0752e'], [-11.6, -19.0, 1.15, '#e0752e'], [-10.6, -18.4, 0.7, '#d98a55'], [-12.4, 21.6, 1.3, '#d8432c'], [-11.3, 22.3, 0.8, '#e6a07a'], [9.6, 17.6, 0.9, '#d8432c'], [10.4, 18.1, 0.5, '#d8432c'], [22.6, -3.4, 1.0, '#e0752e']]) flora.shroom(x, z, h, c);
  for (const [x, z] of [[-10.5, 9.8], [-16.0, 21.9], [10.6, 8.7], [-14.6, -5.2], [3.6, -12.0], [-23.4, 7.4], [18.6, -8.8], [1.6, 24.6]]) { for (let i = 0; i < 6; i++) flora.shroom(x + r.range(-0.7, 0.7), z + r.range(-0.6, 0.6), r.range(0.16, 0.5), r.pick(['#5f8fd8', '#6fb0dc', '#7a86d6']), { glow: true, dots: 5, w: 0.42 }); const p = new THREE.Vector3(x, H(x, z) + 0.3, z); T.lamp(p, '#5fa8ff', 0.34, 1.9); world.halos.push({ p, s: 1.1, c: '#6fb4ff' }); }

  out.woodlot = buildWoodlot(scene, world, mats, flora, sign);
  scene.add(k.build(mats, 'props')); scene.add(fk.build(mats, 'flora'));
  flora.build(scene);
  for (const s of Object.values(SITES)) world.places.push({ name: s.name, x: s.x, z: s.z, r: s.r + 5 });
  world.places.push({ name: POND.name, x: 0, z: 1, r: 13.5 }, { name: JETTY.name, x: JETTY.x, z: 43, r: 8 }, { name: HEARTH.name, x: HEARTH.x, z: HEARTH.z, r: 4.5 }, { name: '小川の石橋', x: BRIDGE.x, z: BRIDGE.z, r: 5.5 });
  return out;
}

/** コーヒーの屋台。+x 側(デッキの内側)に立って淹れる */
function coffeeCart(k, L, world, x, y, z) {
  world.cart = L.frame(x, y, z, PI / 2); const r = k.r;
  k.at(x, y, z, PI / 2, () => {
    for (let i = 0; i < 4; i++) k.box(0, 0.815, (i - 1.5) * 0.145, 1.30, 0.045, 0.14, r.pick(['#c39464', '#b8875a', '#cda06c']), 'wood', { j: 0.08 }); k.box(0, 0.24, 0, 1.12, 0.52, 0.46, '#7f9c94', 'wood', { j: 0 });
    for (let i = 0; i < 8; i++) k.box(-0.49 + i * 0.14, 0.27, 0.235, 0.125, 0.46, 0.02, '#8faaa2', 'wood', { j: 0.06 }); k.box(0, 0.74, 0.0, 1.2, 0.07, 0.5, '#8a5e3c');
    for (const s of [-1, 1]) k.at(s * 0.42, 0.21, 0.285, 0, () => { k.add(new THREE.TorusGeometry(0.17, 0.028, 8, 24), 0, 0, 0, '#a06d3c', 'wood'); for (let i = 0; i < 6; i++) { const a = i * PI / 3; k.beam([0, 0, 0], [Math.cos(a) * 0.16, Math.sin(a) * 0.16, 0], 0.024, 0.02, '#b67c40'); } k.ball(0, 0, 0.01, 0.032, '#7d5230', 'wood'); });
    for (const s of [-1, 1]) for (const b of [-0.2]) k.box(s * 0.60, 0.0, b, 0.05, 2.02, 0.05, '#8a5e3c'); k.box(0, 1.60, -0.21, 1.2, 0.035, 0.13, '#a87748');
    for (let i = 0; i < 9; i++) { k.add(chamferBox(0.155, 0.022, 0.78, 0.007), (i - 4) * 0.155, 2.02, 0.08, i % 2 ? '#f3ead8' : '#7f9c94', 'cloth', { r: [0.24, 0, 0], j: 0.02 }); k.add(archPlate(0.148, 0.14, 0.018, 0), (i - 4) * 0.155, 1.925, 0.455, i % 2 ? '#f3ead8' : '#7f9c94', 'cloth', { r: [PI, 0, 0], j: 0.02 }); }
    for (const [i, c] of ['#c8764a', '#efe4cd', '#6f8bb0', '#efe4cd', '#a9573a'].entries()) { k.add(lathe([[0, 0], [0.030, 0], [0.041, 0.045], [0.0425, 0.078], [0.036, 0.078], [0, 0.03]], 18), -0.42 + i * 0.115, 1.635, -0.21, c, 'clay'); }
    for (const [i, c] of ['#4a2a18', '#6b3f22', '#8a5a30'].entries()) { k.add(lathe([[0, 0], [0.04, 0], [0.044, 0.01], [0.044, 0.09], [0, 0.092]], 16), 0.24 + i * 0.12, 1.635, -0.21, c, 'clay'); k.add(lathe([[0.046, 0], [0.050, 0.004], [0.050, 0.11], [0.036, 0.125]], 18), 0.24 + i * 0.12, 1.634, -0.21, '#e4f0ee', 'clear', { j: 0 }); k.cyl(0.24 + i * 0.12, 1.755, -0.21, 0.038, 0.034, 0.022, '#b98d5b'); }
    k.add(blob(0.13, 3, 0.08, 6), 0.52, 0.14, 0.44, '#c9ad7c', 'cloth', { s: [1, 1.25, 0.85] }); k.add(blob(0.10, 3, 0.06, 2), 0.52, 0.29, 0.44, '#4a2a18', 'clay', { s: [0.75, 0.32, 0.62] });
    k.beam([-0.62, 1.52, -0.2], [-0.62, 1.52, 0.16], 0.022, 0.022, '#2f2c2a', 'metal'); lantern(k, world, -0.62, 1.12, 0.14, 0.8, { radius: 2.8 });
  });
  L.wall(x, z, 0.62, 1.3); L.stamp(x, z, 0.7, 1.3, 0.3);
}

/** 手こぎ舟 */
function boat(scene, mats, x, z, s = 1, color = '#b8503a') {
  const k = new Kit(60 + s * 10), L = 1.5, n = 12, pos = [], idx = [];
  const sec = (t, off) => { const u = t * 2 - 1, w = 0.55 * (1 - Math.abs(u) ** 2.6) + 0.03 - off, rise = 0.2 * u * u, o = []; for (let j = 0; j <= 6; j++) { const a = j / 6 * PI; o.push([-Math.cos(a) * w, 0.36 + rise - Math.sin(a) * (0.46 - off * 1.4) * (1 - Math.abs(u) ** 5 * 0.4), u * L]); } return o; };
  const shell = (off, flip) => { const b = pos.length / 3; for (let i = 0; i <= n; i++) for (const p of sec(i / n, off)) pos.push(...p); for (let i = 0; i < n; i++) for (let j = 0; j < 6; j++) { const a = b + i * 7 + j; flip ? idx.push(a, a + 1, a + 7, a + 1, a + 8, a + 7) : idx.push(a, a + 7, a + 1, a + 1, a + 7, a + 8); } };
  shell(0, true); shell(0.05, false);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const uv = []; for (let i = 0; i < pos.length; i += 3) uv.push(pos[i + 2], pos[i + 1] + pos[i]); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  k.add(g, 0, 0, 0, (px, py) => (py > 0.26 ? '#efe2c6' : color), 'wood', { j: 0 });
  for (const s2 of [-1, 1]) { const p = []; for (let i = 0; i <= n; i++) { const q = sec(i / n, 0)[s2 < 0 ? 0 : 6]; p.push([q[0], q[1] + 0.015, q[2]]); } k.tube(p, 0.03, '#8a5e3c', 'wood', { n: 24 }); }
  for (const q of [-0.6, 0.35]) k.box(0, 0.24, q, 0.92, 0.04, 0.24, '#c39464');
  k.beam([-0.35, 0.36, -0.9], [0.42, 0.42, 0.95], 0.035, 0.035, '#c39464', 'wood', { round: true }); k.box(0.45, 0.4, 1.05, 0.13, 0.03, 0.34, '#c39464');
  const m = k.build(mats, 'boat'); m.scale.setScalar(s); m.position.set(x, -0.12, z); scene.add(m);
  return m;
}
