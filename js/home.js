// わたしの家の暮らし。家具の配置と保存、部屋の灯り、座る・眠る・扉をあける
import * as THREE from '../vendor/three/three.module.min.js';
import { U } from './env.js';
import { Kit } from './kit.js';
import { clamp, smooth } from './rand.js';
import { displayPieces } from './models/cabinet.js';
import { CATALOG } from './furniture.js';
import { Interior } from './house.js';
import { Kitchen, Coffee } from './cook.js';
import { HOUSE, FLOOR, DOORS, STAIR, SIDES, WINDOWS, DORMERS, DEFAULT, ceilY } from './rooms.js';

const PI = Math.PI, { IX, IZ } = HOUSE, UP = new THREE.Vector3(0, 1, 0), v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const HEX = /^#[0-9a-f]{6}$/i, fin = (v, d = 0) => (Number.isFinite(v) ? v : d), r3 = v => +v.toFixed(3);
const FREE = [[0, -1.28, -0.22, 1.30, 2.1], [1, -1.22, -0.28, 1.35, 2.1], [0, -0.45, 0.16, -2.1, -1.1], [1, -2.95, -2.15, -2.1, -0.9]]; // 戸口と階段の前。ここに家具を置いても通り抜けられる
const LIMIT = 220;

export class Home {
  constructor(c, frame) {
    this.c = c; this.f = frame; this.int = new Interior(c.scene, c.world, c.mats, frame); this.g = this.int.g; this.inv = this.g.matrixWorld.clone().invert(); U.uRoomM.value.copy(this.inv);
    this.cos = Math.cos(frame.ry); this.sin = Math.sin(frame.ry); this.center = v3(frame.x, frame.y + 2.4, frame.z); this.cache = new Map(); this.bk = [new THREE.Group(), new THREE.Group()]; this.lv = new THREE.Group(); this.g.add(...this.bk, this.lv); this.live = new Map(); this.editing = false; this.hidden = new Set();
    this.own = false; this.k = 0; this.inside = false; this.floor = 0; this.nap = 0; this.lamps = []; this.expo = 1; this.pet = 0;
    this.kitchen = new Kitchen(c, frame, frame, true); this.coffee = new Coffee(c, frame, true); this.coffee.s.g.traverse(o => { o.layers.enable(2); o.layers.disable(1); });
    this.windows(); this.doorSpots(); this.reset();
  }

  // ---- 座標 ------------------------------------------------------------------
  /** 家の座標 → ワールド */
  w(x, y, z) { return v3(this.f.x + x * this.cos + z * this.sin, this.f.y + y, this.f.z - x * this.sin + z * this.cos); }
  local(p, o = v3()) { return o.copy(p).applyMatrix4(this.inv); }
  /** 家の座標での置き場所。土台の上の物は、土台といっしょに動く */
  pose(it) {
    const D = CATALOG[it.k]; if (it.on) { const P = this.items.get(it.on), q = this.pose(P), t = CATALOG[P.k].tops[it.t] || CATALOG[P.k].tops[0], c = Math.cos(q.r), s = Math.sin(q.r); return { x: q.x + it.x * c + it.z * s, y: q.y + t.y, z: q.z - it.x * s + it.z * c, r: q.r + it.r }; }
    if (D.place === 'wall') { const S = SIDES[it.w], a = S.ax === 'x'; return { x: a ? it.x : S.n[0] * -IX, y: FLOOR[it.f] + it.y, z: a ? S.n[1] * -IZ : it.z, r: S.ry + PI }; }
    return { x: it.x, y: FLOOR[it.f] + (D.place === 'ceil' ? D.hang : D.place === 'rug' ? 0.0012 * (it.i % 8) : 0), z: it.z, r: it.r };
  }
  kids(i) { return [...this.items.values()].filter(q => q.on === i); }

  // ---- 記録 ------------------------------------------------------------------
  reset() { const s = { wall: DEFAULT.wall, floor: DEFAULT.floor, items: [] }; let n = 1; const put = (d, f, on) => { const q = { ...d, i: n++, f, on }; if (d.w !== undefined) { const a = SIDES[d.w].ax === 'x'; q.x = a ? d.p : 0; q.z = a ? 0 : d.p; } s.items.push(q); for (const e of d.on || []) put(e, f, q.i); }; for (const d of DEFAULT.items) {
      if(this.c.world.preview && d.k==='wreath' && d.f===1)continue;
      put(d,d.f);
    }
    if(this.c.world.preview){
      put({k:'storycase',x:.205,z:1.856,r:PI,on:displayPieces},1);
      for(const [k,p,y] of [['artP12Wall',.264,1.395],['artP19Wall',.485,1.41],['artP20Wall',-.035,1.485],['artP15Wall',.062,1.269]])
        put({k,w:2,p,y},1);
    }
    this.set(s); }
  /** 知らない家具や壊れた値は、とばして読む */
  set(s) {
    const col = (v, d) => (HEX.test(v) ? v : d); this.wall = [0, 1].map(i => col(s.wall?.[i], DEFAULT.wall[i])); this.ground = [0, 1].map(i => col(s.floor?.[i], DEFAULT.floor[i])); this.items = new Map(); this.n = 1;
    for (const q of s.items.slice(0, LIMIT)) {
      const D = CATALOG[q.k]; if (!D || !(q.i > 0) || this.items.has(q.i)) continue; const P = q.on ? this.items.get(q.on) : null; if (q.on && !(P && CATALOG[P.k].tops?.[q.t || 0])) continue; if (D.place === 'wall' && !SIDES[q.w]) continue;
      const it = { i: q.i, k: q.k, f: P ? P.f : q.f ? 1 : 0, x: fin(q.x), z: fin(q.z), r: fin(q.r), c: D.colors.map((d, j) => col(q.c?.[j], d[1])) }; if (P) { it.on = q.on; it.t = q.t || 0; } if (D.place === 'wall') { it.w = q.w; it.y = fin(q.y, D.y || 1); } if (q.o === 0 || q.o === 1) it.o = q.o; this.items.set(it.i, it); this.n = Math.max(this.n, it.i + 1);
    }
    this.apply();
  }
  get() { return { wall: [...this.wall], floor: [...this.ground], items: [...this.items.values()].map(q => { const o = { i: q.i, k: q.k, f: q.f, x: r3(q.x), z: r3(q.z), r: r3(q.r), c: q.c }; if (q.on) { o.on = q.on; o.t = q.t; } if (q.w !== undefined) { o.w = q.w; o.y = r3(q.y); } if (q.o !== undefined) o.o = q.o; return o; }) }; }
  save() { return JSON.stringify(this.get()); }
  load(s) { try { const d = JSON.parse(s); if (Array.isArray(d?.items)) { this.set(d); this.own = true; } } catch { /* 最初の配置のまま */ } }

  // ---- 組み立て ----------------------------------------------------------------
  /** 家具 1 つぶんの形。同じ色なら使いまわす */
  model(it) {
    const key = it.k + it.c.join(''); let g = this.cache.get(key); if (g) { this.cache.delete(key); this.cache.set(key, g); return g; }
    const k = new Kit(7), model = this.c.world.models?.furniture[it.k];
    if (model) model(k, it.c);
    else CATALOG[it.k].build(k, it.c);
    g = k.build(this.c.mats, it.k); this.cache.set(key, g);
    if (this.cache.size > 320) { const [a, o] = this.cache.entries().next().value; if (![...this.live.values()].some(l => l.key === a)) { o.traverse(m => m.geometry?.dispose()); this.cache.delete(a); } } return g;
  }
  /** 天井までのびる煙突や吊りひも */
  stem(it, p) { const u = CATALOG[it.k].up; if (!u) return null; const c = Math.cos(p.r), s = Math.sin(p.r), z = p.z - u.x * s + u.z * c, h = ceilY(it.f, z) - p.y - u.y; if (h < 0.02) return null; const k = new Kit(3); k.cyl(u.x, u.y, u.z, u.r, u.r, h, u.c !== undefined ? it.c[u.c] : u.color, u.mat, { seg: 14 }); return k.build(this.c.mats, 'stem'); }
  place(g, p) { g.position.set(p.x, p.y, p.z); g.rotation.set(0, p.r, 0); }

  apply() { for (const f of [0, 1]) this.int.paint(f, this.wall[f], this.ground[f]); this.rebuild(); this.commit(); }
  /** 模様替え中は 1 つずつ、ふだんは素材ごとに 1 つへまとめて軽くする */
  rebuild() {
    for (const l of this.live.values()) this.unlive(l); this.live.clear(); for (const b of this.bk) { b.traverse(o => o.geometry?.dispose()); b.clear(); }
    for (const it of this.items.values()) if (this.editing || CATALOG[it.k].live) this.spawn(it); if (!this.editing) for (const f of [0, 1]) this.bake(f); this.sync();
  }
  unlive(l) { this.lv.remove(l.g); l.stem?.traverse(o => o.geometry?.dispose()); }
  spawn(it) {
    const old = this.live.get(it.i); if (old) this.unlive(old); const m = this.model(it), g = new THREE.Group(); for (const a of m.children) { const b = new THREE.Mesh(a.geometry, a.material); b.castShadow = a.castShadow; b.receiveShadow = true; b.name = a.name; g.add(b); }
    const p = this.pose(it), l = { it, g, key: it.k + it.c.join(''), stem: this.stem(it, p) }; if (l.stem) g.add(l.stem); if (CATALOG[it.k].live === 'clock') l.hands = this.hands(g); this.int.add(g, this.lv); g.userData.i = it.i; this.place(g, p); this.live.set(it.i, l); return l;
  }
  hands(g) { const mk = (l, w) => { const k = new Kit(2); k.box(0, -0.012, 0, w, l, 0.003, '#3a2b1c', 'wood', { b: 0.001 }); const m = k.build(this.c.mats, 'hand'); m.position.set(0, 0.16, 0.042); g.add(m); return m; }; return [mk(0.072, 0.010), mk(0.105, 0.007)]; }
  bake(f) {
    const B = {}, M = new THREE.Matrix4(), N = new THREE.Matrix3(), q = new THREE.Quaternion(), one = v3(1, 1, 1), add = (g) => { for (const m of g.children) (B[m.name.split(':')[1]] ||= []).push([m.geometry, M.clone()]); }, tmp = [];
    for (const it of this.items.values()) { if (it.f !== f || CATALOG[it.k].live || this.hidden.has(it.i)) continue; const p = this.pose(it); M.compose(v3(p.x, p.y, p.z), q.setFromAxisAngle(UP, p.r), one); add(this.model(it)); const s = this.stem(it, p); if (s) { add(s); tmp.push(s); } }
    for (const [mat, list] of Object.entries(B)) {
      let nv = 0, ni = 0; for (const [g] of list) { nv += g.attributes.position.count; ni += g.index.count; } const P = new Float32Array(nv * 3), n = new Float32Array(nv * 3), u = new Float32Array(nv * 2), C = new Float32Array(nv * 3), I = new Uint32Array(ni); let a = 0, b = 0;
      for (const [g, m] of list) { const e = m.elements, p = g.attributes.position.array, o = g.attributes.normal.array, k = p.length / 3; for (let i = 0; i < k; i++) { const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], X = o[i * 3], Y = o[i * 3 + 1], Z = o[i * 3 + 2], j = (a + i) * 3; P[j] = e[0] * x + e[8] * z + e[12]; P[j + 1] = y + e[13]; P[j + 2] = e[2] * x + e[10] * z + e[14]; n[j] = e[0] * X + e[8] * Z; n[j + 1] = Y; n[j + 2] = e[2] * X + e[10] * Z; } u.set(g.attributes.uv.array, a * 2); C.set(g.attributes.color.array, a * 3); const s = g.index.array; for (let i = 0; i < s.length; i++) I[b + i] = s[i] + a; a += k; b += s.length; }
      const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(n, 3)); G.setAttribute('uv', new THREE.BufferAttribute(u, 2)); G.setAttribute('color', new THREE.BufferAttribute(C, 3)); G.setIndex(new THREE.BufferAttribute(I, 1)); const m = new THREE.Mesh(G, this.c.mats[mat]); m.name = 'home:' + mat; m.castShadow = !['glow', 'clear'].includes(mat); m.receiveShadow = true; m.layers.enable(2); this.bk[f].add(m);
    }
    for (const s of tmp) s.traverse(o => o.geometry?.dispose()); this.cast = null;
  }
  /** 動かした物と、その上の物の見た目を合わせる */
  move(it) { const l = this.live.get(it.i); if (l) { const p = this.pose(it); if (CATALOG[it.k].up) { l.stem && l.g.remove(l.stem); l.stem?.traverse(o => o.geometry?.dispose()); l.stem = this.stem(it, p); if (l.stem) this.int.add(l.stem, l.g); } this.place(l.g, p); } for (const q of this.kids(it.i)) this.move(q); if (it.k === 'coffeebar') this.sync(); }
  /** コーヒーの道具一式を、棚の上へ */
  sync() { const it = this.bar = [...this.items.values()].find(q => q.k === 'coffeebar'), S = this.coffee.s; if (it) { const p = this.pose(it), w = this.w(p.x, p.y + 0.78 - 0.86, p.z); S.move({ x: w.x, y: w.y, z: w.z, ry: this.f.ry + p.r }); } }

  // ---- 部屋の決まりごと(当たり判定・座れる場所・灯り) ----------------------------
  commit() {
    const W = this.c.world, S = W.spots, c = this.c; W.spots = S.filter(s => !s.home); W.indoor = []; this.lamps = []; const spot = o => W.spots.push({ home: true, ...o });
    for (const it of this.items.values()) {
      const D = CATALOG[it.k], p = this.pose(it), q = this.w(p.x, p.y, p.z), ry = this.f.ry + p.r, [w, d, h] = D.size, at = (x, y, z) => this.w(p.x + x * Math.cos(p.r) + z * Math.sin(p.r), p.y + y, p.z - x * Math.sin(p.r) + z * Math.cos(p.r)), Y = q.y;
      if (!it.on && (D.place === 'floor' || D.place === 'top') && D.solid !== false && h > 0.2) { const e = D.round ? 0.8 : 0.94, R = Math.hypot(w, d) / 2 * 0.8, hit = FREE.some(z => z[0] === it.f && p.x + R * 0.8 > z[1] && p.x - R * 0.8 < z[2] && p.z + R * 0.8 > z[3] && p.z - R * 0.8 < z[4]); if (!hit) W.indoor.push({ x: q.x, z: q.z, w: w * e / 2, d: d * e / 2, c: Math.cos(ry), s: Math.sin(ry), y0: Y, y1: Y + Math.max(h, 0.6), off: false }); }
      for (const [x, y, z] of D.use === 'sleep' ? [] : D.seats || []) { const a = at(x, y, z), s = { x: a.x, y: a.y, z: a.z, yaw: ry + PI, name: D.name, table: this.tableAt(it, at(x, 0, z + 0.55), at(x, 0, z + 0.75)), y0: Y, home: true }; spot({ x: a.x, y: Y, z: a.z, r: 1.5, tx: a.x, tz: a.z, seat: s, label: () => (this.kids(it.i).some(q => Math.abs(q.x - x) < 0.2 && q.k === 'cat') ? null : 'すわる'), act: () => c.player.sit(s) }); }
      if (D.light) { const [x, y, z, col, k, r] = D.light, a = v3(p.x + x * Math.cos(p.r) + z * Math.sin(p.r), p.y + y, p.z - x * Math.sin(p.r) + z * Math.cos(p.r)), L = { it, p: a, w: this.w(a.x, a.y, a.z), c: new THREE.Color(col), k, r, fire: D.use === 'fire', wob: D.flicker || ['candle', 'oillamp', 'lantern', 'woodstove'].includes(it.k), on: null }; this.lamps.push(L); const g = this.w(a.x, FLOOR[it.f], a.z); spot({ x: g.x, y: g.y, z: g.z, r: D.place === 'wall' || D.place === 'ceil' ? 1.1 : 1.45, tx: g.x, tz: g.z, lamp: !L.fire, label: () => (L.fire ? (this.want(L) ? 'ストーブの火を消す' : 'ストーブに火をつける') : this.want(L) ? 'あかりを消す' : 'あかりをつける'), act: () => { it.o = this.want(L) ? 0 : 1; this.own = true; c.sound.fx(L.fire ? 'match' : 'click'); c.dirty(); } }); }
      if (D.use === 'pet') spot({ x: q.x, y: this.w(0, FLOOR[it.f], 0).y, z: q.z, r: 1.15, tx: q.x, tz: q.z, bias: -0.2, label: () => 'なでる', act: () => { this.pet = 2.4; c.sound.fx('purr'); } });
      if (D.use === 'sleep') { const a = at(0, 0.52, -0.52), s = { x: a.x, y: a.y, z: a.z, y0: Y, yaw: ry + PI, eye: 0.26, pitch: 0.24, bed: it.i, name: D.name, home: true }, e = at(0, 0, 0.1); spot({ x: e.x, y: Y, z: e.z, r: 1.6, tx: e.x, tz: e.z, seat: s, bias: -0.1, label: () => 'ベッドに横になる', act: () => c.player.sit(s) }); }
      if (it.k === 'desk') {
        const front=at(0,0,.28);
        spot({x:front.x,y:Y,z:front.z,r:1.58,tx:q.x,tz:q.z,bias:-.38,
          label:()=>this.inside&&!c.hands.item&&c.study.action(it).label,
          act:()=>c.study.action(it).fn()});
      }
      if (D.use === 'cook') spot({ x: q.x, y: Y, z: q.z, r: 1.6, tx: q.x, tz: q.z, bias: -0.25, label: () => (c.hands.item ? null : '台所で料理をする'), act: () => c.pickDish(id => this.cook(it, id), true) });
      if (D.use === 'coffee') spot({ x: q.x, y: Y, z: q.z, r: 1.6, tx: q.x, tz: q.z, bias: -0.25, label: () => (c.hands.item ? null : 'コーヒーを淹れる'), act: () => this.brew(it) });
    }
    W.models?.balanceLights(this.lamps);
    for (const L of this.lamps) L.v = this.want(L) ? 1 : 0;
  }
  /** 座った人の前にテーブルがあれば、そこに皿を置く */
  tableAt(me, ...pts) { for (const P of pts) { const l = this.local(P); for (const it of this.items.values()) { const D = CATALOG[it.k]; if (it === me || it.f !== me.f || it.on || !D.tops || D.place !== 'floor' || D.cat === 'seat' || D.cat === 'bed') continue; const p = this.pose(it), dx = l.x - p.x, dz = l.z - p.z, x = dx * Math.cos(p.r) - dz * Math.sin(p.r), z = dx * Math.sin(p.r) + dz * Math.cos(p.r); for (const t of D.tops) if (t.y > 0.3 && t.y < 0.85 && !t.h && Math.abs(x - t.x) < t.w / 2 && Math.abs(z - t.z) < t.d / 2) { const w = this.w(l.x, p.y + t.y, l.z); return { x: w.x, y: w.y, z: w.z }; } } } return null; }
  doorSpots() { for (const o of this.int.doors) this.c.world.spots.push({ x: o.x, y: o.y, z: o.z, r: 1.45, tx: o.x, tz: o.z, bias: -0.5, label: () => (o.to || Math.abs(o.a) > 0.1 ? null : 'ドアをあける'), act: () => this.int.toggle(o, this.c.player.pos, this.c.sound) }); }

  windows() {
    const P = U.uWinP.value, D = U.uWinD.value; let n = 0; this.win = []; const add = (x, y, z, a, d, f) => { P[n].set(x, y, z, a); D[n].copy(d); this.win.push({ a, d, f }); n++; };
    for (const w of WINDOWS) { const S = SIDES[w.s], a = S.ax === 'x'; add(a ? w.p : S.x, w.y + w.h / 2, a ? S.z : w.p, w.w * w.h * (w.round ? 0.78 : 1), v3(S.n[0], 0, S.n[1]), w.f); } for (const x of DORMERS) add(x, 5.3, 1.45, 0.3, v3(0, -0.5, -0.86), 1); U.uWinN.value = n;
  }

  // ---- 灯り ------------------------------------------------------------------
  /** 自分で切り替えていなければ、日が暮れると灯る。ストーブはいつも燃えている */
  want(L) { return L.it.o !== undefined ? !!L.it.o : L.fire || U.uLamp.value > 0.3; }
  light(dt, t, cam) {
    const list = this.lamps, P = U.uLitP.value, C = U.uLitC.value; for (const L of list) { L.v += ((this.want(L) ? 1 : 0) - L.v) * Math.min(1, dt * 5); L.d = L.w.distanceToSquared(cam); } const on = list.filter(L => L.v > 0.01); if (on.length > 13) on.sort((a, b) => a.d - b.d);
    let n = 0; for (const L of on.slice(0, 13)) { const f = L.wob ? 1 + 0.07 * Math.sin(t * 9 + L.it.i * 7) + 0.06 * Math.sin(t * 23 + L.it.i) + (L.fire ? 0.10 * Math.sin(t * 5.3) : 0) : 1, k = L.k * L.v * f * 0.62; P[n].set(L.p.x, L.p.y, L.p.z, L.r); C[n].set(L.c.r * k, L.c.g * k, L.c.b * k); n++; }
    if (this.burner) { P[n].set(this.burner.x, this.burner.y, this.burner.z, 1.3); C[n].set(0.5, 0.22, 0.07); n++; } 
    // 手元灯。調理台の向きに合わせ、道具の縁とガラスに窓からの光を返す。
    if(this.c.world.models){
      const mode=this.c.mode,prep=mode===this.kitchen&&(mode.step==='chop'||mode.step==='mix');
      const stage=mode===this.coffee?mode.s:prep?mode.table:null;
      if(stage){
        const source=this.local(stage.w(-.29,1.36,.28));
        P[n].set(source.x,source.y,source.z,1.44);
        C[n++].set(.27,.217,.137);
      }
    }
    const desk=this.c.study?.taskLight;
    if(desk&&n<P.length){
      P[n].set(desk.x,desk.y,desk.z,1.25);
      C[n++].set(.305,.268,.206);
    }
    U.uLitN.value = n;
    const s = U.uSunDir.value, q = U.uSunCol.value, B = U.uBounce.value, sum = [0, 0], d = this._d ||= v3(); d.copy(s).applyAxisAngle(UP, -this.f.ry); for (const w of this.win) sum[w.f] += w.a * Math.max(0, -d.dot(w.d)); for (const f of [0, 1]) B[f].set(q.x * 1.05, q.y * 0.92, q.z * 0.74).multiplyScalar(sum[f] * 0.042);
  }

  // ---- 料理と眠り --------------------------------------------------------------
  /** コンロで料理をする。まな板は、いちばん近い台の上に出す */
  cook(it, id) {
    const p = this.pose(it), W = (q, x, y, z) => { const w = this.w(q.x + x * Math.cos(q.r) + z * Math.sin(q.r), y, q.z - x * Math.sin(q.r) + z * Math.cos(q.r)); return { x: w.x, y: w.y, z: w.z, ry: this.f.ry + q.r }; }; let best = null, bd = 9;
    for (const q of this.items.values()) { const D = CATALOG[q.k]; if (q.on || q.f !== it.f || q === it || D.place !== 'floor' || !D.tops || D.cat === 'seat' || D.cat === 'bed') continue; const t = D.tops.find(t => t.y > 0.6 && t.y < 0.9 && !t.h && t.w > 0.5); if (!t) continue; const a = this.pose(q), d = Math.hypot(a.x - p.x, a.z - p.z) + (D.cat === 'kitchen' ? 0 : 1.5); if (d < bd) { bd = d; best = { q, a, t }; } }
    const fire = W(p, 0.18, p.y + 0.815 - 0.45, 0), table = best ? W(best.a, best.t.x, best.a.y + best.t.y - 0.80, best.t.z) : W(p, 0, p.y + 0.02, 0); const front = [p, ...(best ? [best.a] : [])]; this.tuck(it.f, [...this.kids(it.i).filter(q => q.x > -0.05), ...(best ? this.kids(best.q.i) : []), ...this.inTheWay(it.f, front, [it, best?.q])]);
    const l = this.local(v3(fire.x, fire.y + 0.44, fire.z)); this.burner = l; this.kitchen.fire.move(fire); this.kitchen.table.move(table); this.kitchen.onStop = () => { this.burner = null; this.tuck(it.f, []); }; this.kitchen.start(id);
  }
  brew(it) { this.sync(); this.tuck(it.f, this.inTheWay(it.f, [this.pose(it)], [it])); this.coffee.onStop = () => this.tuck(it.f, []); this.coffee.start(); }
  /** 台の前に立ったとき、目の前をふさぐ物(つるした花や、背の高い鉢など) */
  inTheWay(f, stands, keep) {
    return [...this.items.values()].filter(q => { const D = CATALOG[q.k]; if (q.f !== f || q.on || D.place === 'wall' || D.place === 'rug' || keep.includes(q)) return false; const a = this.pose(q), hung = D.place === 'ceil', R = Math.max(D.size[0], D.size[1]) / 2; return stands.some(p => { const at = d => Math.hypot(p.x + Math.sin(p.r) * d - a.x, p.z + Math.cos(p.r) * d - a.z) - R; return hung ? Math.min(at(0.1), at(0.45), at(0.8)) < 0.45 : a.y + D.size[2] > FLOOR[f] + 0.9 && Math.min(at(0.6), at(0.8)) < 0.15; }); });
  }
  /** 作業のあいだだけ、物をどけておく。上に乗っている物もいっしょに */
  tuck(f, list) {
    const S = this.hidden = new Set(), put = q => { S.add(q.i); for (const k of this.kids(q.i)) put(k); }; list.forEach(put); for (const l of this.live.values()) if (!this.editing) l.g.visible = !S.has(l.it.i); this.refresh(f);
  }
  refresh(f) { if (this.editing) return; this.bk[f].traverse(o => o.geometry?.dispose()); this.bk[f].clear(); this.bake(f); }

  bedActions() { if (this.nap) return []; return [{ label: '起きあがる', fn: () => this.c.player.stand() }, { label: '朝まで眠る', fn: () => { this.nap = 0.001; this.c.sound.fx('sleep'); } }]; }
  sleeping(dt) {
    if (!this.nap) return; const a = this.nap, b = this.nap = a + dt, F = this.c.post.mFinal.uniforms.uFade, C = this.c.clock; if (a < 2.4 && b >= 2.4) { const h = (30.7 - C.hour) % 24; C.hour = 6.7; this.c.residents.nextDay(); this.c.grow(h); this.c.dirty(); }
    F.value = b < 2.4 ? 1 - smooth(0, 2.0, b) : smooth(3.2, 6.0, b); if (b > 6.2) { this.nap = 0; F.value = 1; }
  }

  // ---- 模様替えの箱庭 -----------------------------------------------------------
  /** 編集中の階だけを、カメラ側の壁をはずして見せる。f = null でもとに戻す */
  stage(f, cam) {
    const I = this.int, on = f !== null, up = f === 1; this.level = f; if (on) { const l = this.local(cam, this._c ||= v3()); this.open = SIDES.map(s => (l.x - s.n[0] * -IX) * s.n[0] + (l.z - s.n[1] * -IZ) * s.n[1] < 0); }
    for (const g of [0, 1]) { I.wall[g].forEach((w, i) => { w.visible = !on || (g === f ? !this.open[i] : g < f); }); I.floor[g].visible = !on || g <= f; I.doors[g].piv.visible = !on || (g === f ? !this.open[2] : g < f); } I.beams.visible = I.attic.visible = !on; I.under.visible = I.rail.visible = !on || up;
    if (on) for (const l of this.live.values()) l.g.visible = l.it.f === f && !(this.root(l.it).w !== undefined && this.open[this.root(l.it).w]);
  }
  seen(i) { return !this.open?.[i]; }
  root(it) { while (it.on) it = this.items.get(it.on); return it; }

  // ---- 進行 ------------------------------------------------------------------
  /** 今いる階(外なら -1) */
  where(p) { const l = this.local(p, this._l ||= v3()); return Math.abs(l.x) < 3.0 && Math.abs(l.z) < 2.12 && l.y > -0.2 && l.y < 5 ? (l.y > 1.7 ? 1 : 0) : -1; }
  update(dt, t, cam) {
    const c = this.c, P = c.player, at = this.where(P.pos), was = this.inside; this.inside = at >= 0; if (at >= 0) this.floor = at; if (was !== this.inside) document.body.classList.toggle('inside', this.inside);
    const eye = this.local(cam.position, this._e ||= v3()), deep = clamp((3.05 - Math.abs(eye.x)) / 0.3) * clamp((2.35 - Math.abs(eye.z)) / 0.5) * (eye.y > 0 && eye.y < 6.2 ? 1 : 0); this.k += ((this.editing ? 0 : deep) - this.k) * Math.min(1, dt * 3.2); U.uRoomIn.value = this.k; U.uRoomK.value = this.editing ? 0 : 1; this.expo = this.editing ? 0.84 + 0.50 * U.uLamp.value + (c.deco.focused ? .56*clamp((.8-c.deco.o.pitch)*2) : 0) : 1 + this.k * (0.84 - 0.44 * U.uLamp.value); c.sound.inside = this.k; c.post.uDof.value = this.editing ? 0.45 : 1 - 0.55 * this.k;
    const far = Math.hypot(cam.position.x - this.f.x, cam.position.z - this.f.z), show = this.editing || far < 26, cast = this.editing || far < 7; if (!this.editing) { this.bk[0].visible = this.bk[1].visible = this.lv.visible = show; if (this.cast !== cast) { this.cast = cast; for (const g of [...this.bk, this.lv]) g.traverse(o => { if (o.isMesh) o.castShadow = cast && !/glow|clear/.test(o.name); }); } }
    this.int.update(dt, P.pos, c.sound); this.light(dt, t, cam.position); this.sleeping(dt); this.coffee.s.g.visible = !!this.bar && (this.editing ? this.bar.f === this.level : show);
    this.pet = Math.max(0, this.pet - dt); for (const l of this.live.values()) { const m = CATALOG[l.it.k].live; if (m === 'cat') { const b = Math.sin(t * 1.9) * 0.012, q = this.pet > 0 ? Math.sin(t * 9) * 0.02 * Math.min(1, this.pet) : 0; l.g.scale.set(1 + q * 0.6 - b * 0.4, 1 + b - Math.min(1, this.pet) * 0.03, 1 + q); } else if (l.hands) { const h = c.clock.hour; l.hands[0].rotation.z = -h / 12 * PI * 2; l.hands[1].rotation.z = -(h % 1) * PI * 2; } }
    const F = this.lamps.find(L => L.fire && L.v > 0.3); this.fire = F ? F.v * clamp(1.05 - F.w.distanceTo(P.pos) / 5) : 0;
  }
}
