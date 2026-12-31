// 赤い屋根の家(わたしの家)の間取り。家の座標: 原点は家の中心の地面、+x が右、+z が玄関の側。単位は m
const PI = Math.PI;

export const HOUSE = { W: 6.2, D: 4.4, H: 4.4, RISE: 2.25, IX: 2.94, IZ: 2.04 }; // IX, IZ: 部屋の内のりの半分
export const FLOOR = [0.14, 2.36];                       // 1 階・2 階の床の高さ
export const HEAD = [2.10, 2.02];                        // 壁に物を掛けられる高さ(床から)
export const DOORS = [
  { x: -0.75, y: 0.14, w: 0.95, h: 1.9, f: 0, color: '#9b4a34' },
  { x: -0.75, y: 2.36, w: 0.82, h: 1.62, f: 1, color: '#6f8f8a' },
];
// 階段。x0 の足元から x1 へのぼる
export const STAIR = { x0: -0.35, x1: -2.15, z0: -2.04, z1: -1.30, hole: -0.75 };

// 壁の向き 0:奥 1:右 2:正面 3:左。ry は外向き、u は家の座標 → 壁に沿った座標
export const SIDES = [
  { x: 0, z: -2.2, ry: PI, len: 6.2, u: -1, ax: 'x', n: [0, 1] },
  { x: 3.1, z: 0, ry: PI / 2, len: 4.4, u: -1, ax: 'z', n: [-1, 0] },
  { x: 0, z: 2.2, ry: 0, len: 6.2, u: 1, ax: 'x', n: [0, -1] },
  { x: -3.1, z: 0, ry: -PI / 2, len: 4.4, u: 1, ax: 'z', n: [1, 0] },
];

// 窓。s: 壁 / p: 壁に沿った位置(家の座標) / y: 下の高さ
export const WINDOWS = [
  { s: 2, p: -2.25, y: 1.02, w: 0.74, h: 0.95, f: 0, shutter: '#7f9c94' },
  { s: 2, p: 1.55, y: 0.95, w: 1.35, h: 0.95, f: 0 },
  { s: 1, p: -0.9, y: 1.0, w: 0.66, h: 0.9, f: 0, shutter: '#7f9c94' },
  { s: 1, p: 0.9, y: 1.0, w: 0.66, h: 0.9, f: 0, shutter: '#7f9c94' },
  { s: 0, p: -1.8, y: 1.0, w: 0.66, h: 0.9, f: 0 },
  { s: 0, p: 1.48, y: 1.08, w: 0.86, h: 0.86, f: 0 },
  { s: 2, p: -2.25, y: 2.98, w: 0.72, h: 0.9, f: 1, shutter: '#7f9c94' },
  { s: 2, p: 1.0, y: 2.98, w: 0.72, h: 0.9, f: 1, shutter: '#7f9c94' },
  { s: 2, p: 2.35, y: 2.98, w: 0.6, h: 0.9, f: 1 },
  { s: 1, p: -0.9, y: 3.0, w: 0.66, h: 0.9, f: 1, shutter: '#7f9c94' },
  { s: 1, p: 0.9, y: 3.0, w: 0.66, h: 0.9, f: 1, shutter: '#7f9c94' },
  { s: 0, p: -1.8, y: 3.0, w: 0.66, h: 0.9, f: 1 },
  { s: 0, p: 0.0, y: 3.0, w: 0.66, h: 0.9, f: 1 },
  { s: 0, p: 1.8, y: 3.0, w: 0.66, h: 0.9, f: 1 },
  { s: 1, p: 0, y: 5.1, w: 0.5, h: 0.8, f: 1, arch: true },
  { s: 3, p: 0.42, y: 2.96, w: 1.16, h: 1.16, f: 1, round: true }, // 星の見える丸窓
];
export const DORMERS = [-1.45, 1.45];
/** 天井の高さ(家の座標) */
export const ceilY = (f, z) => (f ? 6.49 - Math.abs(z) * 1.0227 : 2.24);
/** 壁に掛ける物の、いちばん上の高さ(床から)。2 階の左右の壁は三角屋根のぶん高い */
export const wallTop = (f, s) => (f && s % 2 ? 2.7 : HEAD[f]);

// ---- 最初の配置 ----------------------------------------------------------------
// k: カタログの名前 / x, z: 家の座標 / r: 向き(0 で正面が +z) / c: 色(省くとカタログの色) / on: 上に乗せる物(x, z は土台からの位置、t は何段目の面か)
// 壁の物は w: 壁の番号、p: 壁に沿った位置、y: 床からの高さ
const L = PI / 2, R = -PI / 2;
export const DEFAULT = {
  wall: ['#f4e6ca', '#f0dcbc'], floor: ['#d29a64', '#a87850'],
  items: [
    // 1 階 台所
    { f: 0, k: 'range', x: 0.67, z: -1.76, r: 0, on: [{ k: 'kettle', x: -0.18, z: 0, r: 0.5 }, { k: 'nabe', x: 0.18, z: 0, r: 0.2 }] },
    { f: 0, k: 'sink', x: 1.49, z: -1.76, r: 0, on: [{ k: 'succulents', x: 0.36, z: -0.10, r: 0.3, t: 1, c: ['#e2734a', '#8fae9a'] }] },
    { f: 0, k: 'counter', x: 2.41, z: -1.76, r: 0, on: [{ k: 'bread', x: -0.12, z: 0.06, r: 0.08 }, { k: 'jam', x: -0.22, z: -0.17, r: 0 }, { k: 'spoons', x: 0.12, z: -0.18, r: 0 }, { k: 'lantern', x: 0.33, z: -0.08, r: 0.4 }] },
    { f: 0, k: 'wallshelf', w: 0, p: 2.42, y: 1.08, on: [{ k: 'jars', x: -0.24, z: 0.115, r: 0 }, { k: 'teapot', x: 0.06, z: 0.115, r: 0.2 }, { k: 'plates', x: 0.29, z: 0.115, r: 0 }, { k: 'bigjar', x: -0.28, z: 0.115, r: 0, t: 1 }, { k: 'jam', x: 0.02, z: 0.115, r: 0, t: 1, c: ['#c8553d', '#c8a03c', '#6f9a5d'] }, { k: 'herbs', x: 0.26, z: 0.10, r: 0, t: 1 }] },
    { f: 0, k: 'utensils', w: 0, p: 0.60, y: 1.16 },
    { f: 0, k: 'gingham', w: 0, p: 1.48, y: 0.97 },
    { f: 0, k: 'dried', x: 0.95, z: -1.30, r: 0 }, { f: 0, k: 'dried', x: 2.76, z: -1.10, r: 1, c: ['#c86a5a', '#8a9460'] },
    { f: 0, k: 'dresser', x: 2.73, z: 0, r: R, on: [{ k: 'fruit', x: -0.22, z: 0.07, r: 0 }, { k: 'teacup', x: 0.10, z: 0.09, r: 0.5, c: ['#f3ead8', '#b98a58', '#7a3b1c'] }, { k: 'wicker', x: 0.0, z: -0.06, r: 0, t: 1 }] },
    { f: 0, k: 'coffeebar', x: 2.70, z: 1.32, r: R, on: [{ k: 'bigjar', x: -0.26, z: 0, r: 0, c: ['#7a4a2c', '#b98a58'] }, { k: 'plates', x: 0.10, z: 0, r: 0, c: ['#f3ead8', '#c8402f'] }] },
    { f: 0, k: 'rugLong', x: 1.52, z: -1.16, r: 0 },
    { f: 0, k: 'roundtable', x: 1.30, z: 0.48, r: 0, on: [{ k: 'vase', x: 0, z: -0.25, r: 0 }, { k: 'teacup', x: 0.25, z: -0.18, r: 2.4, c: ['#8fb0b4', '#f3ead8', '#7a3b1c'] }] },
    { f: 0, k: 'chair', x: 0.66, z: 0.48, r: L }, { f: 0, k: 'chair', x: 1.92, z: 0.44, r: R - 0.15 }, { f: 0, k: 'chair', x: 1.34, z: 1.14, r: PI + 0.12 },
    { f: 0, k: 'pendant', x: 1.30, z: 0.48, r: 0 },
    { f: 0, k: 'sack', x: 0.10, z: -1.84, r: 0.4 },
    { f: 0, k: 'crate', x: 1.98, z: 1.82, r: PI, on: [{ k: 'basket', x: 0, z: 0, r: 0.2 }] },
    { f: 0, k: 'tree', x: 0.32, z: 1.74, r: 0 },
    { f: 0, k: 'posters', w: 2, p: 0.33, y: 1.45 },
    // 1 階 くつろぎ場所
    { f: 0, k: 'woodstove', x: -2.62, z: -0.52, r: L, on: [{ k: 'kettle', x: 0.02, z: 0.06, r: 0.8, c: ['#3d5a86', '#8a5e3c'] }] },
    { f: 0, k: 'logs', x: -2.72, z: 0.28, r: L }, { f: 0, k: 'wicker', x: -2.62, z: -1.18, r: 1.4 },
    { f: 0, k: 'sofa', x: -2.10, z: 1.64, r: PI, on: [{ k: 'pillow', x: -0.36, z: 0.04, r: 0.25 }, { k: 'cat', x: 0.26, z: 0.06, r: -0.35 }] },
    { f: 0, k: 'rugRound', x: -1.52, z: 0.22, r: 0 },
    { f: 0, k: 'lowtable', x: -1.62, z: 0.40, r: 0.06, on: [{ k: 'fruit', x: -0.20, z: -0.02, r: 0 }, { k: 'teacup', x: 0.10, z: 0.10, r: 0.6, c: ['#5f7f8a', '#b98a58', '#7a3b1c'] }, { k: 'candle', x: 0.24, z: -0.08, r: 0 }] },
    { f: 0, k: 'zabuton', x: -1.12, z: -0.40, r: 0.35 }, { f: 0, k: 'zabuton', x: -1.86, z: -0.42, r: -0.2, c: ['#8ea45a', '#f0cd6c'] },
    { f: 0, k: 'floorlamp', x: -2.70, z: 1.04, r: 0 },
    { f: 0, k: 'hexquilt', w: 3, p: 0.42, y: 0.98 }, { f: 0, k: 'clock', w: 3, p: 1.14, y: 1.48 },
    { f: 0, k: 'gingham', w: 2, p: -2.25, y: 0.92, c: ['#c8553d', '#fbf6ea', '#8a5e3c'] },
    // 2 階 寝る場所
    { f: 1, k: 'bed', x: -2.38, z: 0.42, r: PI, on: [{ k: 'bunnydoll', x: 0.18, z: -0.18, r: 0.2 }] },
    { f: 1, k: 'chest', x: -1.68, z: 1.82, r: PI, on: [{ k: 'lantern', x: 0.24, z: 0.0, r: 0.4 }, { k: 'teacup', x: 0.02, z: 0.06, r: 1, c: ['#c8553d', '#f3ead8', '#7a3b1c'] }, { k: 'herbs', x: -0.20, z: -0.04, r: 0, c: ['#c8764a'] }] },
    { f: 1, k: 'sidetable', x: -2.68, z: 1.80, r: PI, on: [{ k: 'tablelamp', x: 0.05, z: -0.05, r: 0, c: ['#f7e2b4', '#e9b44c'] }, { k: 'notebook', x: 0, z: 0, r: 0.1, t: 1 }] },
    { f: 1, k: 'rugFringe', x: -1.26, z: 0.34, r: L }, { f: 1, k: 'slippers', x: -1.56, z: 0.06, r: L + 0.2 },
    { f: 1, k: 'bookstack', x: -1.64, z: 1.30, r: 0.5, on: [{ k: 'candle', x: 0, z: 0, r: 0 }] },
    { f: 1, k: 'garland', w: 3, p: 0.42, y: 1.88 }, { f: 1, k: 'mirror', w: 2, p: -1.58, y: 1.02 }, { f: 1, k: 'hexquilt', w: 3, p: -0.86, y: 0.96, c: ['#e9b44c', '#6f9a8d', '#f0e2c4'] },
    { f: 1, k: 'wreath', w: 2, p: 0.20, y: 1.12 }, { f: 1, k: 'lace', w: 0, p: 0.0, y: 0.14 },
    // 2 階 書斎
    { f: 1, k: 'desk', x: 2.58, z: 0.14, r: R, on: [{ k: 'typewriter', x: -0.49, z: 0.02, r: 0.06 }, { k: 'scrapbook', x: 0.06, z: 0.08, r: -0.04 }, { k: 'oillamp', x: -0.16, z: -0.23, r: 0 }, { k: 'teacup', x: 0.10, z: -0.22, r: 2.2 }, { k: 'terrarium', x: 0.53, z: -0.17, r: 0.1 }, { k: 'camera', x: 0.54, z: 0.12, r: -0.35 }] },
    { f: 1, k: 'chair', x: 1.98, z: 0.16, r: L + 0.15, c: ['#6b4630', '#4f7147'] },
    { f: 1, k: 'bookshelf', x: 0.90, z: -1.88, r: 0, on: [{ k: 'bottlebox', x: -0.22, z: 0, r: 0 }, { k: 'succulents', x: 0.24, z: 0.02, r: 0 }, { k: 'camera', x: 0.02, z: 0.02, r: 0.3, t: 1, c: ['#7a4a2c'] }] },
    { f: 1, k: 'crate', x: 1.80, z: -1.80, r: 0, c: ['#8a5e3c'], on: [{ k: 'bookrow', x: 0, z: 0, r: 0, c: ['#3f5f4d'] }] },
    { f: 1, k: 'monstera', x: 2.58, z: -1.62, r: 0.4 },
    { f: 1, k: 'botanical', w: 1, p: -0.22, y: 1.06 }, { f: 1, k: 'botanical', w: 1, p: 0.22, y: 1.06, c: ['#8a5e3c', '#a85a4a', '#f0e4c6'] },
    { f: 1, k: 'armchair', x: 1.42, z: 1.42, r: PI + 0.35 }, { f: 1, k: 'floorlamp', x: 2.10, z: 1.72, r: 0, c: ['#f3dcae', '#4e3526'] }, { f: 1, k: 'crate', x: 2.62, z: 1.70, r: R, on: [{ k: 'vase', x: 0, z: 0, r: 0, c: ['#e9b44c', '#f3ead8'] }] },
    { f: 1, k: 'rugFluffy', x: 1.10, z: 0.66, r: 0.5 },
    { f: 1, k: 'pendant', x: 1.60, z: 0.10, r: 0, c: ['#8c3b2e'] }, { f: 1, k: 'ivy', x: 2.62, z: 1.10, r: 0 },
  ],
};
