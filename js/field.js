// 畑。たがやす → 種をまく → 水をやる → 実る → 収穫。水が切れても枯れず、そだつのがゆっくりになるだけ
import * as THREE from '../vendor/three/three.module.min.js';
import { Kit } from './kit.js';
import { CROPS } from './goods.js';
import { rng, clamp, lerp, smooth, noise3 } from './rand.js';

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), WET = 14; // 1 回の水やりがもつ時間
export const FIRST = [ // はじめての日。すぐに収穫も、種まきもできる
  { c: 'tomato', g: 1 }, { c: 'tomato', g: 0.93 }, { c: 'strawberry', g: 1 }, { c: 'strawberry', g: 0.7 },
  { c: 'carrot', g: 1 }, { c: 'carrot', g: 1 }, { c: 'potato', g: 1 }, { c: 'turnip', g: 0.5 },
  { c: 'pumpkin', g: 1 }, {}, { till: 1 }, { till: 1 },
];

function soilGeo(ridge, seed) {
  const n = 16, S = 0.76, g = new THREE.PlaneGeometry(S, S, n, n).rotateX(-Math.PI / 2), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), e = smooth(0.5, 0.40, Math.max(Math.abs(x), Math.abs(z)) / S), n1 = noise3(x * 9 + seed, 3, z * 9) - 0.5, n2 = noise3(x * 26 + seed, 7, z * 26) - 0.5; P.setY(i, (ridge ? 0.055 * (0.5 + 0.5 * Math.cos(x * 2 * Math.PI / 0.38)) + n1 * 0.025 + n2 * 0.018 : n1 * 0.05 + n2 * 0.03) * e); }
  g.computeVertexNormals(); return g;
}

export class Field {
  constructor(c, cells) {
    this.c = c; this.geo = [soilGeo(false, 2), soilGeo(true, 5)]; this.seed = 'turnip'; this.cur = null;
    this.cells = cells.map((q, i) => {
      const m = new THREE.Mesh(this.geo[0], c.mats.soil); m.position.set(q.x, q.y, q.z); m.rotation.y = q.ry; m.receiveShadow = true; m.castShadow = false; c.scene.add(m);
      const cell = { ...q, i, m, till: 0, crop: null, g: 0, wet: 0, pl: null }; cell.spot = { x: q.x, y: q.y - 0.2, z: q.z, r: 1.55, tx: q.x, tz: q.z, look: 2.2, label: () => this.label(cell), act: () => this.work(cell), cell }; c.world.spots.push(cell.spot); return cell;
    });
    // 種の袋を立てた札のかわりに、まだ土だけのときは小さな種粒を見せる
    const k = new Kit(71), r = rng(8); for (let i = 0; i < 6; i++) k.ball((i % 2 ? 0.19 : 0) + r.range(-0.03, 0.03) - 0.0, 0.055, r.range(-0.28, 0.28), 0.010, '#e6cf9a', 'clay', { seg: 7, seg2: 5 }); this.seeds = k.build(c.mats, 'seeds');
    this.load(FIRST);
  }

  load(list) { list.forEach((s, i) => { const q = this.cells[i]; if (!q) return; q.till = s.c || s.till ? 1 : 0; q.crop = CROPS[s.c] ? s.c : null; q.g = s.g || 0; q.wet = s.w || 0; this.dress(q); }); }
  save() { return this.cells.map(q => ({ c: q.crop, g: +q.g.toFixed(4), w: +q.wet.toFixed(2), till: q.till })); }

  /** 状態に合わせて土と株の見た目を差し替える */
  dress(q) {
    q.m.geometry = this.geo[q.till]; if (q.pl) { this.c.scene.remove(q.pl); q.pl = null; } if (q.sd) { this.c.scene.remove(q.sd); q.sd = null; }
    if (q.crop) {
      const g = q.g < 0.30 ? this.c.goods.plant('sprout') : this.c.goods.plant(q.crop); q.kind = q.g < 0.30 ? 'sprout' : 'plant'; g.position.set(q.x, q.y + 0.045, q.z); g.rotation.y = q.ry + q.i * 1.9; g.traverse(o => { o.castShadow = true; }); this.c.scene.add(g); q.pl = g;
      if (q.g < 0.12) { q.sd = this.seeds.clone(); q.sd.position.set(q.x, q.y, q.z); q.sd.rotation.y = q.ry; this.c.scene.add(q.sd); }
    }
    this.pose(q);
  }
  pose(q) {
    q.m.material = q.wet > 0 ? this.c.mats.soilWet : this.c.mats.soil; if (!q.pl) return;
    if (q.kind === 'sprout') { const s = smooth(0.03, 0.26, q.g); q.pl.visible = s > 0.02; q.pl.scale.setScalar(0.35 + 1.15 * s); q.pl.position.y = q.y + 0.045 - (1 - s) * 0.03; }
    else { const s = lerp(0.42, { tomato: 1.12, pumpkin: 1.2 }[q.crop] || 1.4, smooth(0.28, 0.92, q.g)), f = smooth(0.72, 1, q.g); q.pl.scale.setScalar(s); q.pl.userData.fruit.visible = f > 0.02; const low = q.crop === 'pumpkin' || q.crop === 'turnip' || q.crop === 'carrot'; if (low) q.pl.userData.fruit.scale.setScalar(0.25 + 0.75 * f); else { const w = q.crop === 'strawberry' ? 1.28 : 1; q.pl.userData.fruit.scale.set(w, 1, w).multiplyScalar(0.85 + 0.15 * f); } }
    if (q.sd && q.g > 0.12) { this.c.scene.remove(q.sd); q.sd = null; }
  }

  /** hours: 進んだ村の時間 */
  grow(hours) {
    if (hours <= 0) return;
    for (const q of this.cells) {
      const was = q.wet > 0; if (q.crop && q.g < 1) { const on = Math.min(hours, q.wet), H = CROPS[q.crop].hours, before = q.g; q.g = Math.min(1, q.g + on / H + (hours - on) * 0.3 / H); if (before < 0.30 && q.g >= 0.30) this.dress(q); else this.pose(q); if (q.g >= 1) this.c.dirty(); }
      if (q.wet > 0) { q.wet = Math.max(0, q.wet - hours); if (was !== q.wet > 0) this.pose(q); }
    }
  }

  label(q) {
    if (!q.till) return 'たがやす'; if (!q.crop) return '種をまく'; const n = CROPS[q.crop].name;
    if (q.g >= 1) return `${n}を収穫する`; if (q.wet <= 0) return `${n}に水をやる`;
    return { text: `${n}　${q.g < 0.12 ? '土の中で目をさますところ' : q.g < 0.30 ? '芽が出ました' : q.g < 0.72 ? '葉っぱをひろげています' : 'もうすぐ実ります'}` };
  }
  work(q) {
    const c = this.c, H = c.hands; if (H.busy) return; const at = v3(q.x, q.y + 0.05, q.z);
    if (!q.till) { const dig = last => { c.sound.fx('dig'); c.bits.burst(at, 12, 1.1, 0.022, ['#6b4a30', '#59402b', '#7d5a3a'], { floor: q.y }); if (last) { q.till = 1; this.dress(q); c.dirty(); } }; H.swing('hoe', 0.9, 0.56, () => dig(false), null, () => H.swing('hoe', 0.9, 0.56, () => dig(true))); return; }
    if (!q.crop) return c.pickSeed(this.seed, id => this.sow(q, id));
    if (q.g >= 1) return this.reap(q);
    if (q.wet > 0) return;
    c.sound.fx('water'); H.swing('can', 2.3, 0.62, () => { q.wet = WET; this.pose(q); c.dirty(); }, t => {
      if (t < 0.2 || t > 0.8) return; const tl = H.tool.g, p = tl.localToWorld(v3(0, 0.105, -0.31)), r = c.bits.r; // 注ぎ口から弧を描いて落ちる
      for (let i = 0; i < 3; i++) { const to = v3(q.x + r.range(-0.26, 0.26), q.y, q.z + r.range(-0.26, 0.26)), T = 0.42; c.bits.one(p, v3((to.x - p.x) / T, (to.y - p.y + 0.5 * 6 * T * T) / T, (to.z - p.z) / T), 0.0085, '#dff2f6', T + 0.04, 6, q.y + 0.01); }
    });
  }
  sow(q, id) { const c = this.c; this.seed = id; q.crop = id; q.g = 0; q.wet = 0; this.dress(q); c.sound.fx('sow'); c.bits.burst(v3(q.x, q.y + 0.22, q.z), 10, 0.5, 0.009, ['#e6cf9a', '#d9b77a'], { floor: q.y + 0.03 }); c.dirty(); c.say(`${CROPS[id].name}の種をまきました。水をあげましょう`); }
  reap(q) {
    const c = this.c, id = q.crop, C = CROPS[id], n = C.n[0] + Math.floor(c.bits.r() * (C.n[1] - C.n[0] + 1)); c.sound.fx('pick'); c.bits.burst(v3(q.x, q.y + 0.15, q.z), 14, 1.3, 0.016, ['#6b4a30', '#83ab45', '#93b654'], { floor: q.y });
    c.flyIn(id, v3(q.x, q.y + (id === 'tomato' ? 0.4 : 0.15), q.z)); c.got(id, n); if (C.again) { q.g = C.again; q.wet = Math.min(q.wet, 0); } else { q.crop = null; q.g = 0; q.till = 0; } this.dress(q); c.dirty();
  }
}
