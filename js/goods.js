// 野菜・魚・料理・道具の模型と、その図鑑データ。絵柄(アイコン)もこの模型を撮影して作る
import * as THREE from '../vendor/three/three.module.min.js';
import { Kit, lathe, blob, geom, chamferBox } from './kit.js';
import { clamp, lerp, smooth, noise3 } from './rand.js';

const PI = Math.PI;

// hours: 実るまでの村の時間 / again: 収穫後も株が残り、また実る / n: 一度にとれる数
export const CROPS = {
  turnip:     { name: 'かぶ',     hours: 8,  n: [1, 1], fresh: '#f4efe4', note: '早くそだつ。ころんと白い' },
  carrot:     { name: 'にんじん', hours: 10, n: [1, 2], fresh: '#ea7a2c', note: '土の中で甘くなる' },
  strawberry: { name: 'いちご',   hours: 11, n: [3, 4], fresh: '#d8322e', note: 'とっても、また実る', again: 0.55 },
  potato:     { name: 'じゃがいも', hours: 12, n: [2, 3], fresh: '#d9b173', note: '掘るまでのおたのしみ' },
  tomato:     { name: 'トマト',   hours: 14, n: [2, 3], fresh: '#dc3a26', note: 'とっても、また実る', again: 0.62 },
  pumpkin:    { name: 'かぼちゃ', hours: 18, n: [1, 1], fresh: '#e58a2a', note: 'じっくり大きくそだつ' },
};

export const FISH = {
  funa:   { name: 'フナ',     at: ['pond'], w: 4, cm: [14, 26], back: '#6e6a3e', belly: '#d9cfa4', h: 1.15, note: 'のんびり屋。桟橋の影がすき' },
  ayu:    { name: 'アユ',     at: ['stream'], w: 4, cm: [15, 24], back: '#7c8a55', belly: '#efe9cf', h: 0.72, spot: '#e6bd3c', note: 'きれいな小川の証。すいかの香り' },
  yamame: { name: 'ヤマメ',   at: ['stream'], w: 3, cm: [16, 28], back: '#6f7f6c', belly: '#efe3cf', h: 0.82, bars: '#55688a', line: '#e59a86', note: '青い小判もようがならぶ' },
  masu:   { name: 'ニジマス', at: ['pond', 'stream'], w: 3, cm: [22, 41], back: '#5f7f74', belly: '#efe6d8', h: 0.9, line: '#e0708a', dots: true, note: '夕方の光で虹色にひかる' },
  namazu: { name: 'ナマズ',   at: ['pond'], w: 6, cm: [35, 58], back: '#4a4740', belly: '#b8ac90', h: 0.85, cat: true, night: true, note: '夜だけ、のっそりやってくる' },
  aji:    { name: 'アジ',     at: ['sea'], w: 5, cm: [15, 29], back: '#5d8290', belly: '#eceadf', h: 0.92, line: '#d9b74c', note: '浜の人気もの。塩焼きがいちばん' },
  karei:  { name: 'カレイ',   at: ['sea'], w: 3, cm: [22, 38], back: '#8a6c47', belly: '#c4a878', h: 1.9, dots: true, note: '砂のふりが上手' },
  tai:    { name: 'マダイ',   at: ['sea'], w: 2, cm: [28, 52], back: '#d8553f', belly: '#f6d3c0', h: 1.45, dots: '#8fc4e6', note: 'おめでたい、さくら色' },
  nushi:  { name: '池のぬし', at: ['pond'], w: 0.35, cm: [68, 90], back: '#e9a92c', belly: '#fbe6a6', h: 1.1, note: '金色のコイ。会えたらいいことがある', release: true },
};

// need: かごから使うもの('fish' はどの魚でも) / way: pot=煮る pan=焼く stick=火にかざす
export const DISHES = {
  marshmallow: { name: '焼きマシュマロ', need: {}, way: 'stick', note: 'まずはここから' },
  yakizakana:  { name: '焼き魚', need: { fish: 1 }, way: 'stick', note: '釣れたてを、じっくりあぶる' },
  soup:        { name: '畑のスープ', need: { carrot: 1, potato: 1 }, way: 'pot', broth: '#e0a04a', note: 'ことこと煮るだけ' },
  stew:        { name: 'かぶのミルク煮', need: { turnip: 2 }, way: 'pot', broth: '#f3e8cf', note: '朝にぴったりの白いひと皿' },
  potage:      { name: 'かぼちゃのポタージュ', need: { pumpkin: 1 }, way: 'pot', broth: '#eb9b36', note: 'まるごと 1 こ、ぜいたくに' },
  pasta:       { name: 'トマトのパスタ', need: { tomato: 2 }, way: 'pot', broth: '#d2452a', note: '完熟トマトをつぶして煮込む' },
  saute:       { name: '魚のハーブソテー', need: { fish: 1, potato: 1 }, way: 'pan', note: 'バターでこんがり' },
  pancake:     { name: 'いちごのパンケーキ', need: { strawberry: 2 }, way: 'pan', note: 'ごほうびの日に' },
};
export const FEE = { name: 'コーヒー' }, LATTE = { name: 'カフェオレ' };

// ---- 葉と実の部品 ------------------------------------------------------------
/** 付け根が原点で +y へ伸び、先が +z へ垂れる葉 */
function leaf(w, l, bend = 0.4, tip = 0.5, wave = 0) {
  const pos = [], idx = [], n = 5;
  for (let i = 0; i <= n; i++) {
    const t = i / n, s = Math.pow(Math.sin(PI * Math.min(1, Math.pow(t, tip) * 0.96 + 0.03)), 0.8) * w / 2, z = bend * l * t * t, y = l * t * (1 - bend * 0.35 * t);
    for (const e of [-1, 0, 1]) pos.push(e * s, y + (e ? wave * Math.sin(i * 2.4 + e) * w : 0), z + (e ? 0.16 * w : 0));
    if (i < n) for (let j = 0; j < 2; j++) { const a = i * 3 + j; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
  }
  return geom(pos, null, null, idx);
}
const G = ['#6f9a3c', '#83ab45', '#5f8a38', '#93b654'];
const lf = (k, g, x, y, z, yaw, tilt, c, s = 1) => k.add(g, x, y, z, c || k.r.pick(G), 'cloth', { r: [tilt, yaw, 0], s: [s, s, s], j: 0.12 });

const carrotRoot = L => lathe([[0, -L], [L * 0.05, -L * 0.96], [L * 0.13, -L * 0.62], [L * 0.2, -L * 0.25], [L * 0.215, -L * 0.07], [L * 0.15, 0], [0, 0.004]], 14);
const strawG = R => lathe([[0, -R * 1.35], [R * 0.35, -R * 1.12], [R * 0.82, -R * 0.35], [R * 0.95, R * 0.12], [R * 0.7, R * 0.42], [0, R * 0.46]], 12);
export function pumpkinG(R) {
  const g = new THREE.SphereGeometry(R, 40, 18), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.atan2(z, x), q = Math.hypot(x, z) / R, m = 1 - 0.11 * Math.pow(Math.abs(Math.cos(a * 4.5)), 6) * q; P.setXYZ(i, x * m, y * (0.78 - 0.24 * Math.exp(-q * q * 9)), z * m); }
  g.computeVertexNormals(); return g;
}
const calyx = (k, x, y, z, s, n = 5, c = '#5f8a38') => { const g = leaf(0.42 * s, 0.95 * s, 0.5); for (let i = 0; i < n; i++) k.add(g, x, y, z, c, 'cloth', { r: [1.15, i / n * 2 * PI, 0] }); };

/** 収穫した 1 個。手に持つ・切る・アイコンに使う */
const ITEM = {
  carrot(k) { k.add(carrotRoot(0.2), 0, 0, 0, (x, y) => (Math.sin(y * 190) > 0.86 ? '#cf6420' : '#ea7a2c'), 'clay'); const g = leaf(0.018, 0.13, 0.3); for (let i = 0; i < 9; i++) lf(k, g, 0, 0, 0, i * 2.4, 0.12 + (i % 3) * 0.14); },
  turnip(k) { k.add(lathe([[0, -0.105], [0.008, -0.085], [0.03, -0.066], [0.066, -0.03], [0.074, 0.008], [0.05, 0.045], [0.014, 0.055], [0, 0.055]], 18), 0, 0, 0, (x, y) => (y > 0.03 ? '#e6e8c6' : '#f7f3ea'), 'clay', { j: 0 }); const g = leaf(0.055, 0.17, 0.35, 0.8, 0.12); for (let i = 0; i < 6; i++) lf(k, g, 0, 0.045, 0, i * 1.05, 0.18 + (i % 2) * 0.25); },
  potato(k) { k.add(blob(0.062, 4, 0.16, 7), 0, 0, 0, '#d3a764', 'clay', { s: [1.3, 0.86, 0.95] }); for (let i = 0; i < 7; i++) { const a = i * 2.4; k.ball(Math.cos(a) * 0.068, Math.sin(i * 1.7) * 0.03, Math.sin(a) * 0.05, 0.006, '#a87d42', 'clay', { seg: 6, seg2: 5 }); } },
  tomato(k) { k.add(new THREE.SphereGeometry(0.056, 20, 14), 0, 0, 0, '#dc3a26', 'clay', { s: [1.08, 0.88, 1.08], j: 0 }); calyx(k, 0, 0.044, 0, 0.05, 6); k.cyl(0, 0.044, 0, 0.005, 0.004, 0.02, '#5f8a38', 'cloth', { seg: 6 }); },
  strawberry(k) { const R = 0.034; k.add(strawG(R), 0, 0, 0, '#d8322e', 'clay', { j: 0 }); for (let i = 0; i < 26; i++) { const a = i * 2.4, t = (i + 1) / 28, y = lerp(-1.1, 0.2, t) * R, q = R * lerp(0.4, 0.95, Math.pow(t, 0.6)); k.ball(Math.cos(a) * q, y, Math.sin(a) * q, 0.0022, '#f2cf6a', 'clay', { seg: 5, seg2: 4 }); } calyx(k, 0, R * 0.4, 0, 0.032, 7); },
  pumpkin(k) { k.add(pumpkinG(0.12), 0, 0, 0, '#e58a2a', 'clay', { j: 0 }); k.beam([0, 0.055, 0], [0.018, 0.115, 0.01], 0.022, 0.028, '#7d8a45', 'wood', { round: true }); },
};
/** 畑で育つ株。[葉, 実] */
const PLANT = {
  turnip: [k => { const g = leaf(0.085, 0.30, 0.45, 0.8, 0.12); for (let i = 0; i < 10; i++) lf(k, g, 0, 0.02, 0, i * 2.4, 0.15 + (i % 4) * 0.2); }, k => k.add(lathe([[0, -0.06], [0.07, -0.03], [0.088, 0.015], [0.055, 0.06], [0, 0.066]], 18), 0, 0.012, 0, '#f7f3ea', 'clay', { j: 0 })],
  carrot: [k => { const g = leaf(0.022, 0.09, 0.3); for (let i = 0; i < 9; i++) { const a = i * 2.4, e = 0.16 + (i % 3) * 0.2, L = 0.32 - (i % 3) * 0.05, dx = Math.sin(a) * Math.sin(e), dz = Math.cos(a) * Math.sin(e), dy = Math.cos(e); k.beam([0, 0, 0], [dx * L, dy * L, dz * L], 0.007, 0.004, '#83ab45', 'cloth', { round: true, seg: 5 }); for (let j = 0; j < 6; j++) { const t = 0.4 + j * 0.12; lf(k, g, dx * L * t, dy * L * t, dz * L * t, a + (j % 2 ? 1.3 : -1.3), 0.75, null, 1.1 - j * 0.1); } } }, k => k.add(lathe([[0, -0.05], [0.042, -0.045], [0.044, 0.012], [0.03, 0.03], [0, 0.032]], 14), 0, 0.01, 0, '#ea7a2c', 'clay')],
  potato: [k => { const g = leaf(0.075, 0.12, 0.35, 0.7); for (let s = 0; s < 4; s++) { const a = s * 1.7 + 0.4, x = Math.sin(a) * 0.12, z = Math.cos(a) * 0.12, h = 0.26 + (s % 2) * 0.05; k.beam([x * 0.2, 0, z * 0.2], [x, h, z], 0.012, 0.008, '#7a9a48', 'cloth', { round: true, seg: 5 }); for (let j = 0; j < 8; j++) { const t = 0.3 + j * 0.1; lf(k, g, x * t, h * t, z * t, a + j * 2.4, 0.95, k.r.pick(['#4f7d38', '#5f8a38', '#6f9a3c'])); } } }, k => { for (let i = 0; i < 6; i++) { const a = i * 2.4, q = 0.05 + (i % 3) * 0.035; for (let p = 0; p < 5; p++) k.add(leaf(0.016, 0.02, 0.2), Math.sin(a) * q, 0.31 + (i % 2) * 0.03, Math.cos(a) * q, '#f6eef4', 'cloth', { r: [1.2, p * 1.257, 0], j: 0 }); k.ball(Math.sin(a) * q, 0.315 + (i % 2) * 0.03, Math.cos(a) * q, 0.006, '#edc13c', 'cloth', { seg: 6, seg2: 5 }); } }],
  tomato: [k => { k.beam([0.02, -0.05, 0], [0.02, 0.82, 0], 0.022, 0.02, '#a8713f', 'wood', { round: true }); k.tube([[0, 0, 0], [0.035, 0.25, 0.02], [0, 0.5, -0.015], [0.03, 0.72, 0]], 0.010, '#6f9a3c', 'cloth', { n: 14 }); const g = leaf(0.07, 0.15, 0.5, 0.7); for (let i = 0; i < 18; i++) { const y = 0.12 + i * 0.035, a = i * 2.4; lf(k, g, Math.sin(a) * 0.02, y, Math.cos(a) * 0.02, a, 0.9 + (i % 3) * 0.15); lf(k, g, Math.sin(a) * 0.09, y + 0.05, Math.cos(a) * 0.09, a + 0.9, 1.2, null, 0.7); } k.add(new THREE.TorusGeometry(0.02, 0.004, 5, 10), 0.02, 0.45, 0, '#e3d2a8', 'cloth', { r: [PI / 2, 0, 0] }); }, k => { for (let i = 0; i < 7; i++) { const a = i * 2.4 + 0.5, y = 0.2 + i * 0.065, q = 0.095, R = 0.038 + (i % 3) * 0.005; k.beam([0, y + 0.06, 0], [Math.sin(a) * q, y + R, Math.cos(a) * q], 0.005, 0.005, '#6f9a3c', 'cloth', { round: true, seg: 4 }); k.add(new THREE.SphereGeometry(R, 14, 10), Math.sin(a) * q, y, Math.cos(a) * q, i === 6 ? '#e8913a' : '#dc3a26', 'clay', { s: [1.06, 0.9, 1.06] }); calyx(k, Math.sin(a) * q, y + R * 0.8, Math.cos(a) * q, 0.03); } }],
  strawberry: [k => { const g = leaf(0.075, 0.085, 0.3, 0.9, 0.06); for (let i = 0; i < 10; i++) { const a = i * 2.4, q = 0.05 + (i % 3) * 0.045, y = 0.13 - (i % 3) * 0.02; k.beam([0, 0, 0], [Math.sin(a) * q, y, Math.cos(a) * q], 0.006, 0.005, '#83ab45', 'cloth', { round: true, seg: 4 }); for (const e of [-1, 0, 1]) lf(k, g, Math.sin(a) * q, y, Math.cos(a) * q, a + e * 1.15, 1.2, k.r.pick(['#4f8a38', '#5f9a3c', '#6fa545'])); } for (let i = 0; i < 3; i++) { const a = i * 2.1 + 1; for (let p = 0; p < 5; p++) k.add(leaf(0.018, 0.019, 0.15), Math.sin(a) * 0.12, 0.14, Math.cos(a) * 0.12, '#fbf6ec', 'cloth', { r: [1.25, p * 1.257, 0], j: 0 }); k.ball(Math.sin(a) * 0.12, 0.143, Math.cos(a) * 0.12, 0.007, '#edc13c', 'cloth', { seg: 6, seg2: 5 }); } }, k => { for (let i = 0; i < 7; i++) { const a = i * 2.4, q = 0.15 + (i % 2) * 0.03, y = 0.045 + (i % 3) * 0.012; k.tube([[0, 0.05, 0], [Math.sin(a) * q * 0.7, 0.115, Math.cos(a) * q * 0.7], [Math.sin(a) * q, y + 0.016, Math.cos(a) * q]], 0.003, '#83ab45', 'cloth', { n: 7, seg: 4 }); k.add(strawG(0.027), Math.sin(a) * q, y, Math.cos(a) * q, i === 5 ? '#ea9a7a' : '#d8322e', 'clay'); calyx(k, Math.sin(a) * q, y + 0.011, Math.cos(a) * q, 0.022); } }],
  pumpkin: [k => { const g = leaf(0.26, 0.20, 0.25, 1.0, 0.05); for (let i = 0; i < 8; i++) { const a = i * 2.4 + 0.3, q = 0.16 + (i % 3) * 0.06, y = 0.15 + (i % 4) * 0.035; k.tube([[0, 0.02, 0], [Math.sin(a) * q * 0.5, y * 0.8, Math.cos(a) * q * 0.5], [Math.sin(a) * q, y, Math.cos(a) * q]], 0.008, '#83ab45', 'cloth', { n: 7, seg: 5 }); lf(k, g, Math.sin(a) * (q - 0.06), y, Math.cos(a) * (q - 0.06), a, 1.25, k.r.pick(['#4f7d38', '#5f8a38', '#6f9a3c'])); } }, k => { k.add(pumpkinG(0.17), 0.10, 0.12, 0.12, '#e58a2a', 'clay', { j: 0 }); k.beam([0.10, 0.2, 0.12], [0.08, 0.285, 0.10], 0.026, 0.034, '#7d8a45', 'wood', { round: true }); }],
  sprout: [k => { const g = leaf(0.035, 0.05, 0.3, 0.9); for (let s = 0; s < 3; s++) { const x = (s - 1) * 0.13, z = (s % 2) * 0.06 - 0.03; k.beam([x, -0.01, z], [x, 0.045, z], 0.006, 0.005, '#a5c765', 'cloth', { round: true, seg: 5 }); for (const e of [0, PI]) lf(k, g, x, 0.042, z, e + s, 0.85, '#94c04e'); } }, null],
};

// ---- 魚 ----------------------------------------------------------------------
/** 頭が +z。長さ 1 で作り、使うときに拡大縮小する */
export function fishKit(k, f) {
  const H = 0.15 * f.h, W = 0.085 * (f.cat ? 1.35 : f.h > 1.7 ? 0.35 : 1), g = new THREE.SphereGeometry(1, 30, 18), P = g.attributes.position, back = new THREE.Color(f.back), belly = new THREE.Color(f.belly), c = new THREE.Color();
  g.rotateX(PI / 2); // 極を前後に向ける
  const prof = t => (f.cat ? Math.pow(Math.sin(PI * Math.pow(clamp(1 - t), 0.52)), 0.72) : Math.pow(Math.sin(PI * Math.pow(clamp(1 - t), 0.70)), 0.80)) * 0.94 + 0.06; // t=1 が鼻先
  for (let i = 0; i < P.count; i++) { const z = P.getZ(i), t = clamp((z + 1) / 2), q = Math.hypot(P.getX(i), P.getY(i)) || 1, r = prof(t) * (Math.abs(z) > 0.999 ? 0 : 1); P.setXYZ(i, P.getX(i) / q * r * W, P.getY(i) / q * r * H, (t - 0.44) * 0.86); }
  g.computeVertexNormals();
  const dot = (x, y, z) => { const n = noise3(z * 38, y * 38, x > 0 ? 3 : 9); return n > 0.71; };
  k.add(g, 0, 0, 0, (x, y, z) => {
    const v = clamp(y / H * 0.5 + 0.5); c.copy(belly).lerp(back, smooth(0.42, 0.74, v));
    if (f.line && Math.abs(v - 0.52) < 0.09 && z < 0.3) c.lerp(new THREE.Color(f.line), 0.75);
    if (f.bars && z < 0.28 && v > 0.36 && v < 0.72 && Math.sin(z * 46) > 0.35) c.lerp(new THREE.Color(f.bars), 0.75);
    if (f.spot && Math.hypot(z - 0.2, (v - 0.55) * 0.25) < 0.05) c.set(f.spot);
    if (f.dots && v > 0.5 && dot(x, y, z)) c.lerp(new THREE.Color(f.dots === true ? '#2f2a24' : f.dots), 0.75);
    return '#' + c.getHexString();
  }, 'clay', { j: 0.02 });
  const fin = (pts, col) => { const n = pts.length, idx = []; for (let i = 1; i < n - 1; i++) idx.push(0, i, i + 1); k.add(geom(pts.flat(), null, null, idx), 0, 0, 0, col || f.back, 'cloth', { j: 0.04 }); };
  const T = f.cat ? 0.09 : 0.15 * Math.min(1.15, f.h);
  fin([[0, 0, -0.34], [0, T, -0.53], [0, T * 0.35, -0.465], [0, -T * 0.35, -0.465], [0, -T, -0.53]]);
  const flat = f.h > 1.7; // カレイは上下のひれが縁を取り巻く
  fin([[0, H * 0.8, 0.12], [0, H * (flat ? 1.22 : 1.5), 0.04], [0, H * (flat ? 1.25 : 1.35), -0.10], [0, H * 0.55, -0.2]]); fin([[0, -H * 0.7, -0.02], [0, -H * (flat ? 1.22 : 1.3), -0.10], [0, -H * 0.5, -0.2]]);
  for (const s of [-1, 1]) {
    fin([[s * W * 0.9, -H * 0.1, 0.17], [s * (W + 0.05), -H * 0.55, 0.06], [s * (W + 0.03), -H * 0.7, 0.02], [s * W * 0.95, -H * 0.35, 0.10]], f.belly);
    k.ball(s * W * 0.72, H * 0.18, 0.345, 0.018, '#f7f2e4', 'clay', { s: [0.5, 1, 1], j: 0 }); k.ball(s * W * 0.80, H * 0.18, 0.349, 0.011, '#1d1a18', 'metal', { s: [0.6, 1, 1], j: 0 });
    if (f.cat) { k.tube([[s * 0.05, -0.01, 0.45], [s * 0.15, 0.0, 0.52], [s * 0.24, -0.06, 0.46]], 0.006, '#4a4740', 'clay', { n: 8 }); k.tube([[s * 0.03, -0.04, 0.45], [s * 0.07, -0.09, 0.48], [s * 0.1, -0.14, 0.43]], 0.005, '#8a8068', 'clay', { n: 6 }); }
  }
}

// ---- 料理。base は器、bites は食べると減っていく中身 -------------------------
const bowl = (k, c = '#7fa3b0') => k.add(lathe([[0, 0], [0.045, 0], [0.05, 0.012], [0.085, 0.035], [0.106, 0.072], [0.1115, 0.088], [0.1112, 0.0915], [0.1080, 0.0940], [0.1045, 0.0915], [0.1035, 0.088], [0.097, 0.072], [0.075, 0.036], [0, 0.022]], 30), 0, 0, 0, (x, y) => (y > 0.082 ? '#f6efe0' : c), 'glaze', { j: 0 });
const plate = (k, c = '#f1e8d6') => k.add(lathe([[0, 0], [0.075, 0], [0.085, 0.006], [0.13, 0.0155], [0.139, 0.020], [0.1415, 0.0235], [0.1385, 0.0262], [0.130, 0.0235], [0.095, 0.014], [0, 0.012]], 34), 0, 0, 0, (x, y, z) => (Math.hypot(x, z) > 0.122 && Math.hypot(x, z) < 0.132 ? '#7fa3b0' : c), 'glaze', { j: 0 });
const chunk = (k, x, y, z, s, c, m = 'clay') => k.add(blob(s, 2, 0.12, k.r() * 40), x, y, z, c, m, { s: [1, 0.7, 1], r: [0, k.r() * 6, 0] });
const herb = (k, n, R, y) => { const g = leaf(0.012, 0.018, 0.2); for (let i = 0; i < n; i++) { const a = k.r() * 6.28, q = Math.sqrt(k.r()) * R; k.add(g, Math.cos(a) * q, y, Math.sin(a) * q, '#5f9a3c', 'cloth', { r: [1.4, k.r() * 6, 0] }); } };

function dishParts(id, fishId) {
  const f = FISH[fishId] || FISH.aji, soup = (c, R = 0.099) => k => k.add(new THREE.CircleGeometry(R, 28).rotateX(-PI / 2), 0, 0, 0, c, 'broth', { j: 0 });
  switch (id) {
    case 'soup': return { base: k => bowl(k, '#a9573a'), soup: soup('#e0a04a'), bites: [0, 1, 2, 3, 4].map(i => k => { const a = i * 1.257; chunk(k, Math.cos(a) * 0.05, 0.074, Math.sin(a) * 0.05, 0.022, '#e5bf78'); k.cyl(Math.cos(a + 0.6) * 0.06, 0.068, Math.sin(a + 0.6) * 0.06, 0.017, 0.017, 0.012, '#ea7a2c', 'clay', { r: [0.2, 0, 0.1] }); herb(k, 2, 0.08, 0.079); }) };
    case 'stew': return { base: k => bowl(k, '#7fa3b0'), soup: soup('#f6ecd6'), bites: [0, 1, 2, 3, 4].map(i => k => { const a = i * 1.257; k.add(blob(0.03, 3, 0.05, i), Math.cos(a) * 0.054, 0.074, Math.sin(a) * 0.054, '#fbf7ee', 'clay', { s: [1, 0.72, 1] }); lf(k, leaf(0.022, 0.04, 0.3), Math.cos(a + 0.5) * 0.04, 0.08, Math.sin(a + 0.5) * 0.04, a, 1.3, '#8fb84e'); }) };
    case 'potage': return { base: k => bowl(k, '#5f8c6a'), soup: soup('#eb9b36'), bites: [k => k.add(new THREE.TorusGeometry(0.045, 0.004, 5, 30, 5.2), 0, 0.0725, 0, '#fbf3df', 'clay', { r: [PI / 2, 0, 0], s: [1, 1, 0.5] }), k => herb(k, 9, 0.05, 0.076), k => { for (let i = 0; i < 5; i++) k.box(Math.cos(i * 1.3) * 0.055, 0.069, Math.sin(i * 1.3) * 0.055, 0.017, 0.014, 0.017, '#c98f45', 'clay', { r: [0, i, 0], b: 0.003 }); }, () => {}, () => {}] };
    case 'pasta': return { base: k => plate(k), bites: [0, 1, 2, 3, 4].map(i => k => { const a = i * 1.257, x = i === 4 ? 0 : Math.cos(a * 1.25) * 0.045, z = i === 4 ? 0 : Math.sin(a * 1.25) * 0.045, y = i === 4 ? 0.045 : 0.022; for (let j = 0; j < 7; j++) k.add(new THREE.TorusGeometry(0.018 + j * 0.0042, 0.0032, 5, 18), x, y + (j % 3) * 0.005, z, '#ecc878', 'clay', { r: [PI / 2 + k.r.range(-0.35, 0.35), k.r.range(-0.3, 0.3), 0] }); chunk(k, x, y + 0.017, z, 0.022, '#c93a22'); chunk(k, x + 0.018, y + 0.014, z + 0.01, 0.014, '#d8452a'); herb(k, 2, 0.03, y + 0.033); }) };
    case 'saute': return { base: k => plate(k), bites: [k => { k.at(-0.005, 0.03, 0.02, PI / 2, () => k.add(new THREE.BoxGeometry(0.001, 0.001, 0.001), 0, 0, 0, '#c98f45', 'clay')); for (let i = 0; i < 3; i++) { chunk(k, -0.05 + i * 0.035, 0.026, -0.062, 0.021, '#e3b45e'); } }, ...[0, 1, 2, 3].map(i => k => { k.add(chamferBox(0.043, 0.026, 0.062, 0.010), -0.068 + i * 0.045, 0.027, 0.022, i % 2 ? '#d99a4c' : '#cf8f42', 'clay', { r: [0, 0.12, 0], j: 0.1 }); k.box(-0.068 + i * 0.045, 0.026, 0.022, 0.03, 0.017, 0.05, f.back, 'clay', { j: 0.1, r: [0, 0.12, 0] }); herb(k, 3, 0.05, 0.046); if (i === 1) { k.cyl(0.0, 0.044, 0.02, 0.022, 0.022, 0.006, '#f2d14a', 'clay', { r: [0.12, 0, 0.1] }); k.cyl(0.0, 0.046, 0.02, 0.017, 0.017, 0.006, '#f8e9a0', 'clay', { r: [0.12, 0, 0.1] }); } })] };
    case 'pancake': return { base: k => plate(k), bites: [k => { for (let i = 0; i < 2; i++) { k.add(strawG(0.021), -0.012 + i * 0.03, 0.085, 0.006 * (i ? -1 : 1), '#d8322e', 'clay', { r: [1.2 * (i ? -1 : 1), i, 0] }); } k.add(blob(0.024, 3, 0.08, 2), 0, 0.078, 0.0, '#fffaf0', 'clay', { s: [1.2, 0.7, 1.2] }); }, ...[2, 1, 0].map(i => k => { k.add(lathe([[0, 0], [0.066, 0], [0.076, 0.006], [0.076, 0.014], [0.068, 0.020], [0, 0.021]], 30), i % 2 ? 0.004 : -0.003, 0.012 + i * 0.0205, 0, (x, y) => (y > 0.017 || y < 0.002 ? '#c5823a' : '#f1d08c'), 'clay', { j: 0.03 }); if (i === 2) for (let j = 0; j < 5; j++) { const a = j * 1.3; k.add(new THREE.SphereGeometry(0.010, 8, 6), Math.cos(a) * 0.076, 0.012 + 0.02 * i, Math.sin(a) * 0.076, '#b8651c', 'broth', { s: [0.8, 1.8, 0.8] }); } }), k => { for (let i = 0; i < 3; i++) k.add(strawG(0.018), Math.cos(i * 0.8 + 0.3) * 0.105, 0.032, Math.sin(i * 0.8 + 0.3) * 0.105, '#d8322e', 'clay', { r: [1.3, i * 2, 0] }); }] };
    case 'marshmallow': return { stick: true, base: k => k.beam([0, -0.30, 0], [0, 0.10, 0], 0.012, 0.007, '#a87a4c', 'wood', { round: true }), bites: [2, 1, 0].map(i => k => k.add(lathe([[0, 0], [0.02, 0], [0.025, 0.006], [0.025, 0.032], [0.02, 0.038], [0, 0.038]], 18), 0, -0.02 + i * 0.041, 0, (x, y, z) => (noise3(x * 60 + i, y * 60, z * 60) > 0.52 ? '#c98a4a' : '#f6e7cc'), 'clay', { j: 0.03 })) };
    default: { // 焼き魚。頭からしっぽへ 4 つに分けて減らす
      const L = 0.26, full = new Kit(5); fishKit(full, { ...f, back: '#8a5a30', belly: '#e0b577', dots: '#4a2f1a', line: null, bars: null, spot: null });
      const cut = (a, b) => k => { for (const [m, q] of Object.entries(full.buckets)) { const idx = []; for (let i = 0; i < q.i.length; i += 3) { const z = (q.p[q.i[i] * 3 + 2] + q.p[q.i[i + 1] * 3 + 2] + q.p[q.i[i + 2] * 3 + 2]) / 3; if (z >= a && z < b) idx.push(q.i[i], q.i[i + 1], q.i[i + 2]); } if (!idx.length) continue; const g = geom(q.p, q.n, q.u, idx), C = q.c; let n = 0; k.add(g, 0, 0.01, 0, () => { const o = n++ * 3; return new THREE.Color(C[o], C[o + 1], C[o + 2]); }, m, { r: [-PI / 2, PI / 2, 0], s: [L, L, L], j: 0 }); } };
      return { stick: true, base: k => k.beam([0, -0.28, 0], [0, 0.17, 0], 0.011, 0.006, '#a87a4c', 'wood', { round: true }), bites: [cut(0.22, 9), cut(0.02, 0.22), cut(-0.18, 0.02), cut(-9, -0.18)] };
    }
  }
}

// ---- 道具 --------------------------------------------------------------------
const TOOL = {
  hoe(k) { k.beam([0, -0.75, 0], [0, 0.55, 0], 0.034, 0.03, '#b98d5b', 'wood', { round: true }); k.box(0, 0.50, 0.07, 0.15, 0.10, 0.014, '#7d8488', 'metal', { r: [1.25, 0, 0] }); k.box(0, 0.5, 0.0, 0.05, 0.07, 0.06, '#5b5a56', 'metal'); },
  can(k) { k.add(lathe([[0, 0], [0.095, 0], [0.1, 0.01], [0.092, 0.17], [0.085, 0.175], [0.08, 0.17], [0, 0.15]], 22), 0, -0.09, 0, '#6f9c94', 'metal', { j: 0 }); k.beam([0, -0.04, -0.08], [0, 0.10, -0.29], 0.036, 0.026, '#6f9c94', 'metal', { round: true, seg: 10 }); k.add(lathe([[0.012, 0], [0.042, 0.03], [0.042, 0.036], [0, 0.044]], 16), 0, 0.095, -0.28, '#c79a45', 'metal', { r: [-0.95, 0, 0] }); k.tube([[0, 0.07, 0.07], [0, 0.17, 0.10], [0, 0.20, 0.0], [0, 0.10, -0.075]], 0.011, '#5b857e', 'metal', { n: 16 }); },
  knife(k) { k.box(0, 0, 0.0, 0.008, 0.05, 0.17, '#c9d0d2', 'metal', { b: 0.003 }); k.box(0, 0.018, 0.14, 0.02, 0.028, 0.11, '#7d5230', 'wood', { b: 0.006 }); },
  ladle(k) { k.beam([0, 0.03, 0], [0.05, 0.42, 0.05], 0.014, 0.016, '#b98d5b', 'wood', { round: true }); k.add(lathe([[0, -0.012], [0.026, 0], [0.036, 0.022], [0.032, 0.022], [0.022, 0.004], [0, -0.004]], 16), 0, 0.01, 0, '#b98d5b', 'wood'); },
  spoon(k) { k.beam([0, 0, 0.02], [0, 0.018, 0.13], 0.007, 0.009, '#b98d5b', 'wood', { round: true }); k.add(new THREE.SphereGeometry(0.017, 12, 8), 0, 0, 0, '#c39464', 'wood', { s: [0.85, 0.35, 1.25] }); },
  cup(k) { k.add(lathe([[0, 0], [0.030, 0], [0.034, 0.004], [0.041, 0.045], [0.0423, 0.0755], [0.0425, 0.0785], [0.0410, 0.0803], [0.0394, 0.0785], [0.0390, 0.0755], [0.0375, 0.045], [0.030, 0.010], [0, 0.009]], 40), 0, 0, 0, (x, y) => (y > 0.075 ? '#f8f1e2' : y < 0.02 ? '#c8764a' : '#efe4cd'), 'glaze', { j: 0 }); k.tube([[0.040, 0.062, 0], [0.068, 0.060, 0], [0.066, 0.026, 0], [0.037, 0.020, 0]], 0.0055, '#efe4cd', 'glaze', { n: 16, seg: 8 }); },
};

export class Goods {
  constructor(mats, models) { this.mats = mats; this.models = models; this.cache = new Map(); this.icons = {}; }
  build(key, fn, seed = 3) { if (!this.cache.has(key)) { const k = new Kit(seed); fn(k); this.cache.set(key, k.build(this.mats, key)); } const g = this.cache.get(key).clone(); g.traverse(o => o.layers.disable(1)); return g; }
  item(id) { return FISH[id] ? this.fish(id) : this.build('i-' + id, this.models?.items[id] ?? ITEM[id]); }
  plant(id) { const [a, b] = this.models?.plants[id] ?? PLANT[id], g = new THREE.Group(), L = this.build('pl-' + id, a), F = b ? this.build('pf-' + id, b) : new THREE.Group(); g.add(L, F); g.userData = { leaf: L, fruit: F }; return g; }
  fish(id) { return this.build('f-' + id, this.models?.fish[id] ?? (k => fishKit(k, FISH[id]))); }
  tool(id) { return this.build('t-' + id, this.models?.tools?.[id] ?? TOOL[id]); }
  dish(id, fishId = '') {
    const p = this.models?.meals?.(id,fishId) ?? dishParts(id, fishId), g = new THREE.Group(), key = 'd-' + id + fishId; g.add(this.build(key, p.base));
    const bites = p.bites.map((f, i) => { const b = this.build(key + i, f, 20 + i); g.add(b); return b; });
    let soup = null; if (p.soup) { soup = this.build(key + 's', p.soup); soup.position.y = 0.070; g.add(soup); }
    g.userData = { bites, soup, stick: !!p.stick }; return g;
  }

  /** 模型を小さなスタジオで撮って絵にする。光は昼前に固定 */
  shoot(renderer, scene, env, ids, make) { // make(id) → { g, up: 見おろす強さ } で、家具なども撮れる
    const S = 128, rt = new THREE.WebGLRenderTarget(S, S, { samples: 4 }), cam = new THREE.PerspectiveCamera(24, 1, 0.05, 20), stage = new THREE.Scene(), hour = env.hour, buf = new Uint8Array(S * S * 4), cv = document.createElement('canvas'), cx = cv.getContext('2d'); cv.width = cv.height = S;
    env.hour = 10; env.apply(); const sun = env.sun.clone(false), hemi = env.hemi.clone(); sun.castShadow = false; sun.position.set(-0.6, 1, 0.75); sun.target = new THREE.Object3D(); sun.intensity = 3.6; hemi.intensity *= 1.25; stage.add(sun, hemi, sun.target); for (const l of [sun, hemi]) l.layers.enableAll();
    const auto = renderer.shadowMap.enabled, box = new THREE.Box3(), c = new THREE.Vector3(), s = new THREE.Vector3(), prev = renderer.getRenderTarget(), holder = new THREE.Group(); renderer.shadowMap.needsUpdate = false; stage.add(holder); holder.position.set(0, 60, 0);
    for (const id of ids) {
      let g, up; if (make) ({ g, up } = make(id)); else if (DISHES[id]) { g = this.dish(id, 'aji'); g.rotation.set(g.userData.stick ? 0 : 0.1, 0.5, g.userData.stick ? -0.6 : 0); } else if (id === 'cup') { g = this.tool('cup'); g.rotation.set(0.35, -0.6, 0); } else { g = this.item(id); FISH[id] ? g.rotation.set(0.1, PI / 2 - 0.45, 0.0) : g.rotation.set(0.25, 0.4, id === 'carrot' ? 0.55 : 0.12); }
      holder.add(g); holder.updateMatrixWorld(true); box.setFromObject(g, true); box.getCenter(c); box.getSize(s);
      const R = Math.max(s.x, s.y, s.z * 0.8) * 0.54, d = R / Math.tan(12 * PI / 180); cam.position.set(c.x, c.y + d * (up ?? (DISHES[id] && !g.userData.stick ? 0.62 : 0.22)), c.z + d * 0.97); cam.near = d * 0.3; cam.far = d * 3; cam.lookAt(c); cam.updateProjectionMatrix();
      renderer.setRenderTarget(rt); renderer.clear(); renderer.render(stage, cam); renderer.readRenderTargetPixels(rt, 0, 0, S, S, buf);
      const im = cx.createImageData(S, S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4, o = ((S - 1 - y) * S + x) * 4, a = buf[i + 3] / 255; for (let q = 0; q < 3; q++) im.data[o + q] = a ? 255 * Math.pow(clamp(buf[i + q] / 255 / a * 1.02), 1 / 2.2) : 0; im.data[o + 3] = buf[i + 3]; }
      cx.putImageData(im, 0, 0); this.icons[id] = cv.toDataURL(); holder.remove(g);
    }
    renderer.setRenderTarget(prev); renderer.shadowMap.enabled = auto; rt.dispose(); env.hour = hour; env.apply(); return this.icons;
  }
}
