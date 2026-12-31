// 焚き火の料理と、食堂のデッキで淹れるコーヒー。失敗はなく、手を動かすぶんだけ進む
import * as THREE from '../vendor/three/three.module.min.js';
import { Kit, lathe, blob, chamferBox } from './kit.js';
import { DISHES, FISH, CROPS } from './goods.js';
import { rng, clamp, lerp, smooth } from './rand.js';

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI;

/** 置き場所の座標系。正面 +z にプレイヤーが立つ */
class Stage {
  constructor(c, f) { this.c = c; this.f = f; this.g = new THREE.Group(); this.g.position.set(f.x, f.y, f.z); this.g.rotation.y = f.ry; c.scene.add(this.g); this.g.updateMatrixWorld(true); this.r = rng(12); }
  move(f) { this.f = f; this.g.position.set(f.x, f.y, f.z); this.g.rotation.y = f.ry; this.g.updateMatrixWorld(true); }
  kit(name, fn, seed = 5) { const k = new Kit(seed); const make=this.c.world.models?.station?.[name]; if(make)make(k,this.indoor);else fn(k); const g = k.build(this.c.mats, name); this.g.add(g); return g; }
  w(x, y, z) { return this.g.localToWorld(v3(x, y, z)); }
  /** half: 左右どこまで画面に入れたいか。縦長の画面では、そのぶん後ろへ引く */
  view(y, z, pitch, half = 0.3, look = 0.6) { const d = Math.min(0.75, Math.max(0, half / this.c.hands.hw - look)), p = this.w(0, y - Math.sin(pitch) * d, z + Math.cos(pitch) * d); this.c.player.goto({ x: p.x, y: p.y, z: p.z, yaw: this.f.ry, pitch, free: 0.22 }); }
}

const SLICE = {
  carrot: [k => { k.cyl(0, 0, 0, 0.021, 0.021, 0.013, '#ea7a2c', 'clay'); k.cyl(0, 0.0015, 0, 0.010, 0.010, 0.013, '#f2a35c', 'clay'); }, 0.2, 'ea7a2c'],
  potato: [k => k.cyl(0, 0, 0, 0.046, 0.044, 0.014, '#f0dc9c', 'clay', { s: [1, 1, 0.8] }), 0.16, 'f0dc9c'],
  turnip: [k => k.cyl(0, 0, 0, 0.056, 0.053, 0.015, '#fcf9f0', 'clay'), 0.15, 'fcf9f0'],
  tomato: [k => { k.cyl(0, 0, 0, 0.052, 0.050, 0.015, '#d83c26', 'clay'); k.cyl(0, 0.001, 0, 0.040, 0.040, 0.0155, '#ea6a4a', 'clay'); for (let i = 0; i < 5; i++) k.box(Math.cos(i * 1.257) * 0.024, 0.012, Math.sin(i * 1.257) * 0.024, 0.014, 0.006, 0.014, '#f0b45a', 'clay', { b: 0.004 }); }, 0.12, 'd8432c'],
  pumpkin: [k => { k.box(0, 0, 0, 0.055, 0.045, 0.05, '#f0a53c', 'clay', { b: 0.012 }); k.box(0, 0.036, 0, 0.056, 0.012, 0.051, '#d8792a', 'clay', { b: 0.005 }); }, 0.24, 'f0a53c'],
  fish: [k => { k.box(0, 0, 0, 0.05, 0.022, 0.07, '#f3ded0', 'clay', { b: 0.008 }); k.box(0, 0.017, 0, 0.049, 0.008, 0.069, '#8f9a9a', 'clay', { b: 0.003 }); }, 0.34, 'f3ded0'],
};

export class Kitchen {
  /** home: 家の台所。鍋はコンロにじか置きで、置き場所は料理のたびに決まる */
  constructor(c, fire, table, home = false) {
    this.c = c; this.home = home; this.onStop = null; this.fire = new Stage(c, fire); this.table = new Stage(c, table); this.id = null; const F = this.fire, T = this.table;
    F.indoor=T.indoor=home; this.models=c.world.models;
    this.pot = F.kit('pot', k => {
      k.add(lathe([[0, 0.45], [0.14, 0.45], [0.185, 0.48], [0.205, 0.56], [0.2, 0.68], [0.215, 0.70], [0.213, 0.715], [0.190, 0.71], [0.188, 0.56], [0.165, 0.49], [0, 0.475]], 34), 0, 0, 0, (x, y) => (y > 0.69 ? '#efe4cd' : '#5b857e'), 'clay', { j: 0 });
      k.tube([[-0.205, 0.67, 0], [-0.18, 0.86, 0], [0, 0.98, 0], [0.18, 0.86, 0], [0.205, 0.67, 0]], 0.008, '#3b3632', 'metal', { n: 26 }); for (const s of [-1, 1]) k.ball(s * 0.207, 0.665, 0, 0.018, '#3b3632', 'metal');
      if (!home) for (let i = 0; i < 9; i++) k.add(new THREE.TorusGeometry(0.022, 0.006, 6, 12), 0, 1.02 + i * 0.05, 0, '#4b4a49', 'metal', { r: [0, i % 2 ? PI / 2 : 0, 0], s: [0.75, 1.35, 1] });
    });
    this.pan = F.kit('pan', k => {
      if (!home) for (const [x, z] of [[-0.3, -0.24], [0.3, -0.24], [0.3, 0.24], [-0.3, 0.24]]) k.beam([x * 1.1, -0.05, z * 1.1], [x, 0.47, z], 0.022, 0.022, '#3b3632', 'metal', { round: true }); if (!home) for (const z of [-0.24, 0.24]) k.beam([-0.32, 0.47, z], [0.32, 0.47, z], 0.02, 0.02, '#3b3632', 'metal', { round: true }); if (!home) for (let i = 0; i < 9; i++) k.beam([-0.28 + i * 0.07, 0.475, -0.26], [-0.28 + i * 0.07, 0.475, 0.26], 0.011, 0.011, '#4b4a49', 'metal', { round: true, seg: 6 });
      k.add(lathe([[0, 0.485], [0.13, 0.485], [0.165, 0.52], [0.172, 0.53], [0.164, 0.533], [0.128, 0.497], [0, 0.496]], 34), 0, 0, 0, '#35332f', 'metal', { j: 0 }); k.beam([0.10, 0.52, 0.13], [0.24, 0.56, 0.40], 0.030, 0.024, '#7d5230', 'wood', { round: true });
    });
    this.soup = F.kit('soup', k => k.add(new THREE.CircleGeometry(0.188, 36).rotateX(-PI / 2), 0, 0, 0, '#ffffff', 'brew', { j: 0 })); this.soup.position.y = 0.645;
    this.ladle = c.hands.noShadow(c.goods.tool('ladle')); F.g.add(this.ladle);
    this.bits = []; // 鍋や フライパンの中身
    this.knife = c.goods.tool('knife'); T.g.add(this.knife); this.bowl = T.kit('mixbowl', k => { k.add(lathe([[0, 0], [0.06, 0], [0.065, 0.01], [0.115, 0.05], [0.140, 0.095], [0.1455, 0.112], [0.1435, 0.117], [0.1395, 0.1185], [0.136, 0.115], [0.13, 0.098], [0.10, 0.05], [0, 0.022]], 32), 0, 0.80, 0, (x, y) => (y > 0.10 ? '#f6efe0' : '#c8764a'), 'glaze', { j: 0 }); }); this.batter = T.kit('batter', k => k.add(new THREE.CircleGeometry(0.128, 32).rotateX(-PI / 2), 0, 0, 0, '#f3dda0', 'broth', { j: 0 })); this.batter.position.y = 0.885;
    if (home) this.board = T.kit('board', k => k.box(0, 0.80, 0, 0.46, 0.02, 0.27, '#d9b27c', 'wood', { b: 0.008 })); if (home) for (const S of [F, T]) S.g.traverse(o => o.layers.disable(1));
    if(this.models){
      this.whisk=c.goods.tool('whisk');
      T.g.add(this.whisk);
      if(home)this.whisk.traverse(o=>o.layers.disable(1));
      if(!home){this.bowl.position.y=.02;this.batter.position.y+=.02;}
    }
    this.panY=home&&this.models?.station ? .464 : .499;
    this.items = new THREE.Group(); T.g.add(this.items); this.reset(); if (home) return;
    const p = F.w(0, 0, 1.0); c.world.spots.push({ x: p.x, y: p.y, z: p.z, r: 1.9, tx: fire.x, tz: fire.z, label: () => (c.hands.item ? null : '焚き火で料理をする'), act: () => c.pickDish(id => this.start(id)) });
    const q = T.w(0, 0, 0.6); c.world.spots.push({ x: q.x, y: q.y, z: q.z, r: 1.3, tx: table.x, tz: table.z, label: () => (c.hands.item ? null : '料理のしたくをする'), act: () => c.pickDish(id => this.start(id)) });
  }

  reset() { this.pendingCut=null; if(this.whisk)this.whisk.visible=false; this.pot.visible = !this.home; if (this.board) this.board.visible = false; this.pan.visible = this.soup.visible = this.ladle.visible = this.knife.visible = this.bowl.visible = this.batter.visible = false; for (const b of this.bits) b.g.parent?.remove(b.g); this.bits = []; this.items.clear(); if (this.stick) { this.c.hands.free.remove(this.stick.g); this.stick = null; } this.c.steam2.want = 0; this.c.sound.loop('bubble', 0); this.c.sound.loop('sizzle', 0); }

  start(id) {
    const c = this.c, D = DISHES[id]; this.id = id;
    // 見学中に不足する場合だけ、一食分の仮の食材で試す。保存用のかごには入れない。
    this.practice=c.world.preview && !c.can(D.need);
    this.used=this.practice ? Object.keys(D.need).map(i=>i==='fish'?'aji':i) : c.take(D.need);
    this.fishId = this.used.find(u => FISH[u]) || 'aji'; c.enter(this); c.hands.hide = true; this.reset();
    const ing = [...new Set(this.used.map(u => (FISH[u] ? 'fish' : u)))]; this.plan = [];
    if (D.way === 'stick') this.plan.push(['stick']); else { if (id === 'pancake') this.plan.push(['mix']); else for (const i of ing) this.plan.push(['chop', i]); this.plan.push([D.way]); }
    this.ing = ing; this.next();
  }
  next() { const s = this.plan.shift(); if (!s) return this.finish(); this.p = 0; this.t = 0; this.hold = false; this.step = s[0]; this['in_' + s[0]](s[1]); }
  stop(done) { if (!done && !this.practice) this.c.giveBack(this.used); this.reset(); this.step = ''; this.c.hands.hide = false; this.c.player.leave(); this.onStop?.(); }
  finish() { const id = this.id, f = this.fishId, c = this.c; c.sound.fx('done'); c.exit(true); const g = c.goods.dish(id, FISH[f] && DISHES[id].need.fish ? f : 'aji'); c.hands.hold('dish', g, { id, hot: 1, left: g.userData.bites.length, max: g.userData.bites.length }); if(this.practice)c.toast(id,DISHES[id].name+'、できあがり');else c.cooked(id); }

  actions() {
    const end = { label: 'やめる', fn: () => this.c.exit() }, p = this.p, S = this.step;
    if (S === 'chop') return [{ label: this.done ? 'つぎへ' : 'とんとん切る', fn: () => (this.done ? 0 : this.cut()), p }, end];
    if (S === 'mix') return [{ label: '押しつづけて、まぜる', hold: v => { this.hold = v; }, p }, end];
    if (S === 'pot') return [{ label: this.t < 1.6 ? 'お鍋に入れます' : '押しつづけて、まぜる', hold: v => { this.hold = v; }, p }, end];
    if (S === 'pan') return [this.flipAt ? { label: 'うら返す', fn: () => this.flip(), hot: true } : { label: 'じゅうじゅう焼いています', p }, end];
    if (S === 'stick') return [{ label: '押しつづけて、くるくる回す', hold: v => { this.hold = v; }, p }, end];
    return [];
  }

  // ---- 切る ----------------------------------------------------------------
  in_chop(i) {
    const c = this.c; this.table.view(1.36, 0.50, -0.86); this.items.clear(); this.knife.visible = true; if (this.board) this.board.visible = true; this.what = i; this.n = 0; this.N = 5; this.done = 0; const [, w] = SLICE[i], g = i === 'fish' ? c.goods.fish(this.fishId) : c.goods.item(i), h = new THREE.Group(); h.add(g); this.items.add(h); this.whole = h; this.wide = w;
    g.traverse(o => { o.castShadow = true; }); const top = 0.822;
    if (i === 'carrot') { g.rotation.z = PI / 2; g.position.set(0, 0, 0); h.position.set(-0.13, top + 0.022, 0); } else if (i === 'fish') { g.rotation.set(0, PI / 2, PI / 2); g.scale.setScalar(w); g.position.x = w * 0.44; h.position.set(-0.17, top + 0.018, 0); } else { g.position.x = w / 2; h.position.set(-w / 2 - 0.05, top + { potato: 0.05, turnip: 0.06, tomato: 0.046, pumpkin: 0.088 }[i], 0); }
    this.pendingCut=null; this.sl = []; this.kt = 1; this.kx=undefined;
  }
  cut() {
    if (this.kt < 0.55 || this.n>=this.N) return; this.kt = 0; this.n++; const c = this.c, k = this.n / this.N, w = this.wide, x0 = this.whole.position.x, cx = x0 + w * (1 - (this.n - 0.5) / this.N); this.cx = cx;
    this.pendingCut=()=>{
      const prep=this.models?.prep, type=this.what, fish=this.fishId;
      c.sound.fx('chop'); this.whole.scale.x = Math.max(0.001, 1 - k); this.whole.visible = k < 0.99; const g = c.goods.build('sl-'+(type==='fish'?fish:type),prep?k=>prep.slice(k,type,fish):SLICE[type][0]), a = this.n * 2.1, flat = this.what === 'fish' || this.what === 'pumpkin'; g.traverse(o => { o.castShadow = true; }); g.position.set(cx, 0.85, 0); this.items.add(g);
      this.sl.push({ g, t: 0, to: v3(0.135 + Math.cos(a) * 0.035, (prep ? (flat?.832:.829) : .823) + (this.n > 3 ? (flat?.024:.016) : 0), Math.sin(a) * 0.065), from: g.position.clone(), rz: flat ? 0 : PI / 2, ry: a }); this.p = k; if (k >= 1) { this.done = 0.9; }
    };
  }
  up_chop(dt) {
    this.kt = Math.min(1, this.kt + dt / 0.30); const t = this.kt, y = t < 0.4 ? lerp(0.12, 0, smooth(0, 0.4, t)) : lerp(0, 0.12, smooth(0.5, 1, t)), nx = this.whole.position.x + this.wide * (1 - (this.n + 0.5) / this.N); this.kx = this.kx === undefined || this.t < 0.05 ? nx : this.kx + ((t < 0.5 ? this.cx ?? nx : nx) - this.kx) * Math.min(1, dt * 16);
    this.knife.position.set(this.kx, 0.852 + y + (this.done ? 0.1 : 0), 0.023 + y * 0.24);
    this.knife.rotation.set(y * 1.4, this.models ? y*1.08 : 0, this.models ? -y*4.68 : 0);
    if(t>=.385 && this.pendingCut){this.pendingCut();this.pendingCut=null;}
    for (const s of this.sl) { s.t = Math.min(1, s.t + dt * 3.4); const u = smooth(0, 1, s.t); s.g.position.lerpVectors(s.from, s.to, u); s.g.position.y += Math.sin(PI * u) * 0.03; s.g.rotation.set(0, s.ry * u, s.rz * (1 - u)); }
    if (this.done) { this.done -= dt; if (this.done <= 0) { this.done = 0; this.knife.visible = false; if (this.board) this.board.visible = false; this.next(); } }
  }

  // ---- 生地をまぜる ----------------------------------------------------------
  in_mix() {
    this.table.view(1.36,.50,-.86);
    this.items.clear();
    this.mixer=this.whisk || this.ladle;
    this.bowl.visible=this.batter.visible=this.mixer.visible=true;
    this.table.g.add(this.mixer);
    this.a=0;
  }
  up_mix(dt) {
    const sp=this.hold?7:.6;
    this.a+=sp*dt;
    if(this.hold){
      this.p=Math.min(1,this.p+dt/3);
      if((Math.sin(this.a)>0)!==(Math.sin(this.a-sp*dt)>0))this.c.sound.fx(this.whisk?'whisk':'stir');
    }
    const x=Math.cos(this.a),z=Math.sin(this.a);
    this.mixer.position.set(x*.062,.862+this.bowl.position.y+.005*Math.sin(2*this.a),z*.055);
    if(this.whisk)this.mixer.rotation.set(-.08-.085*z,-this.a*.53,-.4+.09*x,'ZXY');
    else this.mixer.rotation.set(.12-.09*z,-this.a*.15,0);
    this.batter.rotation.y=-this.a*.35;
    if(this.p>=1){
      this.mixer.visible=this.bowl.visible=this.batter.visible=false;
      if(!this.whisk)this.fire.g.add(this.ladle);
      this.next();
    }
  }

  // ---- 煮る ----------------------------------------------------------------
  in_pot() {
    const c = this.c, D = DISHES[this.id]; this.fire.view(1.36, 0.60, -0.84); this.pot.visible = this.soup.visible = this.ladle.visible = true; this.fire.g.add(this.ladle); this.a = 0; this.col0 = new THREE.Color(this.id === 'stew' ? '#f6f0e2' : '#d9cda6'); this.col1 = new THREE.Color(D.broth); this.fire.g.add(this.soup);
    const n = 10; for (let i = 0; i < n; i++) { const w = this.ing[i % this.ing.length], col = '#' + SLICE[w][2], g = c.goods.build('pc-' + w, this.models?.prep?k=>this.models.prep.simmer(k,w):k => k.add(blob(0.030, 2, 0.12, 4), 0, 0, 0, col, 'clay', { s: [1.1, 0.75, 1] })); g.position.y = 5; this.fire.g.add(g); this.bits.push({ g, a: i * 2.4, q: 0.04 + (i % 4) * 0.036, t: -0.3 - i * 0.10, s: this.r_(0.75, 1.15) }); }
  }
  r_(a, b) { return this.fire.r.range(a, b); }
  up_pot(dt, t) {
    const c = this.c, sp = this.hold && this.t > 1.6 ? 3.4 : 0.25; this.a += sp * dt; if (this.t > 1.6) this.p = Math.min(1, this.p + dt / (this.hold ? 5 : 22)); if(this.hold && this.t>1.6 && (Math.sin(this.a)>0)!==(Math.sin(this.a-sp*dt)>0)) c.sound.fx('stir');
    this.c.mats.brew.color.copy(this.col0).lerp(this.col1, smooth(0.05, 0.85, this.p)); this.soup.rotation.y = -this.a * 0.6;
    for (const b of this.bits) { b.t += dt; const u = clamp(b.t / 0.5); b.g.visible = u > 0; if (u < 1) b.g.position.set(lerp(0.12, Math.cos(b.a) * b.q, u), lerp(1.05, 0.645, u * u), lerp(0.18, Math.sin(b.a) * b.q, u)); else { if (!b.in) { b.in = true; c.sound.fx('plop', 0.5); c.bits.burst(this.fire.w(Math.cos(b.a) * b.q, 0.66, Math.sin(b.a) * b.q), 4, 0.5, 0.007, ['#f3e6c8']); } b.a -= dt * sp * 0.55; const melt = this.id === 'potage' || this.id === 'pasta' ? 1 - smooth(0.3, 0.95, this.p) : 1; b.g.position.set(Math.cos(b.a) * b.q, 0.638 + Math.sin(t * 2.2 + b.a * 3) * 0.004 - (1 - melt) * 0.03, Math.sin(b.a) * b.q); b.g.scale.setScalar(b.s * (0.4 + 0.6 * melt)); if(this.models?.prep)b.g.rotation.set(.16*Math.sin(b.a),-b.a,.12*Math.sin(t*3+b.a)); } }
    this.ladle.position.set(Math.cos(this.a)*.095, this.models ? .625+.004*Math.sin(this.a*2) : .62, Math.sin(this.a)*.095);
    this.ladle.rotation.set(-.05, this.models ? -.19*Math.sin(this.a) : -this.a*.1, this.models ? -.16 : .10);
    c.steam2.at(this.fire.w(0, 0.66, 0), 0.34, 0.3 + this.p * 0.8); c.sound.loop('bubble', 0.35 + this.p * 0.65); if (Math.random() < dt * (2 + this.p * 9)) { const a = Math.random() * 6.28, q = Math.sqrt(Math.random()) * 0.15; c.bits.one(this.fire.w(Math.cos(a) * q, 0.648, Math.sin(a) * q), v3(0, 0.12, 0), 0.009, '#f6e9cb', 0.3, 1); }
    if (this.p >= 1) this.next();
  }

  // ---- 焼く ----------------------------------------------------------------
  in_pan() {
    const c = this.c; this.fire.view(1.22, 0.56, -0.92); this.pot.visible = this.soup.visible = false; this.pan.visible = true; this.flips = 0; this.landing=false; this.flipAt = false; this.ft = 1; c.sound.fx('sizzle');
    const prep=this.models?.prep;
    const add = (key, fn, x, z, s = 1) => {
      const cake=key==='pc-cake',potato=key==='pc-pot';
      const make=prep ? (cake?prep.batterCake:potato?prep.roast:k=>prep.fillet(k,this.fishId)) : fn;
      const g=c.goods.build(key,make);
      g.position.set(x,this.panY,z);g.scale.setScalar(s);
      g.traverse(o=>{o.castShadow=true;});
      this.fire.g.add(g);
      this.bits.push({g,x,h:prep?(cake?.018:potato?.026:.03)*s:.018});
    };
    if (this.id === 'pancake') for (const [i, [x, z]] of [[-0.062, -0.045], [0.066, -0.028], [0.0, 0.075]].entries()) add('pc-cake', k => k.add(lathe([[0, 0], [0.052, 0], [0.060, 0.006], [0.060, 0.013], [0.054, 0.018], [0, 0.019]], 28), 0, 0, 0, (px, y) => (y < 0.008 ? '#c5823a' : '#f3dca4'), 'clay', { j: 0.03 }), x, z, 1 + i * 0.03);
    else { const f = FISH[this.fishId]; add('pc-fil' + this.fishId, k => { k.add(chamferBox(0.19, 0.028, 0.072, 0.012), 0, 0.015, 0, (x, y) => (y < 0 ? '#c98f45' : '#f3ded0'), 'clay'); k.box(0, 0.026, 0, 0.18, 0.007, 0.064, f.back, 'clay', { b: 0.003 }); }, 0, -0.03, 1); for (let i = 0; i < 4; i++) add('pc-pot', k => k.cyl(0, 0, 0, 0.026, 0.025, 0.012, '#edc873', 'clay'), -0.075 + i * 0.05, 0.075 - Math.abs(i - 1.5) * 0.018); }
  }
  flip() { this.flipAt = false; this.flips++; this.ft = 0; this.c.sound.fx('swish'); this.landing=true; }
  up_pan(dt, t) {
    const c = this.c; this.ft = Math.min(1, this.ft + dt / 0.55); const u = this.ft; if (!this.flipAt && u >= 1) this.p = Math.min(1, this.p + dt / 5.2); if (this.flips < 1 && this.p > 0.5) this.flipAt = true;
    if(this.landing && u>=.965){this.landing=false;c.sound.fx('sizzle');}
    for (const b of this.bits) { b.g.position.y = this.panY + Math.sin(PI * u) * 0.17 + (this.flips ? b.h*smooth(.15,.85,u) : 0) + (u >= 1 ? Math.abs(Math.sin(t * 31 + b.x * 50)) * 0.0012 : 0); b.g.rotation.z = this.flips ? PI * smooth(0.05, 0.95, u) : 0; }
    c.steam2.at(this.fire.w(0, this.panY+.021, 0), 0.24, 0.8); c.sound.loop('sizzle', 0.7); if (Math.random() < dt * 14) { const a = Math.random() * 6.28; c.bits.one(this.fire.w(Math.cos(a) * 0.11, this.panY+.011, Math.sin(a) * 0.11), v3((Math.random() - 0.5) * 0.3, 0.5, (Math.random() - 0.5) * 0.3), 0.0035, '#f6d98a', 0.3, 5); }
    if (this.p >= 1) this.next();
  }

  // ---- あぶる ----------------------------------------------------------------
  in_stick() {
    const c = this.c; this.fire.view(1.10, 0.84, -0.50); this.pot.visible = false; const g = new THREE.Group(), long = c.goods.build('longstick', k => k.beam([0, -0.95, 0], [0, 0.0, 0], 0.017, 0.012, '#a87a4c', 'wood', { round: true })); let raw;
    if (this.id === 'marshmallow') raw = c.goods.build('mm-raw', k => { for (let i = 0; i < 3; i++) k.add(lathe([[0, 0], [0.018, 0], [0.022, 0.006], [0.022, 0.030], [0.018, 0.036], [0, 0.036]], 18), 0, -0.02 + i * 0.041, 0, '#fdf8f0', 'clay', { j: 0 }); k.beam([0, -0.1, 0], [0, 0.11, 0], 0.012, 0.007, '#a87a4c', 'wood', { round: true }); }); else { raw = new THREE.Group(); const f = c.goods.fish(this.fishId); f.scale.setScalar(0.26); f.rotation.set(-PI / 2, PI / 2, 0, 'XYZ'); f.quaternion.setFromEuler(new THREE.Euler(-PI / 2, PI / 2, 0, 'YXZ')); f.position.y = 0.01; raw.add(f); }
    const cooked = c.goods.dish(this.id, this.fishId); cooked.visible = false; g.add(long, raw, cooked); c.hands.noShadow(g); g.scale.setScalar(1.45); c.hands.free.add(g); this.stick = { g, raw, cooked, a: 0 };
  }
  up_stick(dt, t) {
    const S = this.stick, c = this.c, sp = this.hold ? 3.2 : 0.35; S.a += sp * dt; this.p = Math.min(1, this.p + dt / (this.hold ? 4.5 : 16)); const u = smooth(0, 0.9, this.t), from = this.fire.w(0.34, 0.66, 0.80), to = this.fire.w(0.02, 0.74 + Math.sin(t * 1.3) * 0.008, 0.10), dir = to.clone().sub(from).normalize();
    S.g.position.lerpVectors(from, to, u); S.g.quaternion.setFromUnitVectors(v3(0, 1, 0), dir).multiply(new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), S.a)); const done = this.p > 0.55; S.raw.visible = !done; S.cooked.visible = done; if (done && !S.pop) { S.pop = true; c.sound.fx('sizzle'); c.bits.burst(S.g.position, 8, 0.4, 0.005, ['#ffcf8a', '#f6d98a'], { life: 0.5 }); }
    c.steam2.at(S.g.position, 0.16, this.p); c.sound.loop('sizzle', 0.25 + 0.3 * this.p); if (this.p >= 1) this.next();
  }

  update(dt, t) { if (!this.step) return; this.t += dt; this['up_' + this.step](dt, t); }
}

export class Coffee {
  constructor(c, cart, home = false) {
    this.c = c; const S = this.s = new Stage(c, cart); this.step = '';
    this.models=c.world.models;
    if(this.models){
      this.beans=S.kit('beans',this.models.station.beans);
      this.beans.position.set(-.36,1.028,0);
      this.drip=S.kit('drip',k=>k.ball(0,0,0,.0043,'#8b441c','broth',{s:[1,1.8,1]}));
    }
    S.kit('mill', k => { k.box(-0.36, 0.86, 0, 0.15, 0.11, 0.15, '#8a5e3c', 'wood', { b: 0.012 }); k.box(-0.36, 0.885, 0.076, 0.09, 0.05, 0.008, '#a87748'); k.ball(-0.36, 0.91, 0.088, 0.010, '#c79a45', 'metal'); k.add(lathe([[0.03, 0], [0.052, 0.012], [0.07, 0.075], [0.066, 0.077], [0.045, 0.014], [0, 0.012]], 24), -0.36, 0.97, 0, '#c79a45', 'metal'); k.ball(-0.36, 1.02, 0, 0.055, '#4a2a18', 'clay', { s: [1, 0.35, 1] }); k.cyl(-0.36, 0.97, 0, 0.007, 0.007, 0.12, '#5b5a56', 'metal'); });
    this.crank = S.kit('crank', k => { k.beam([0, 0, 0], [0.115, 0.012, 0], 0.011, 0.014, '#5b5a56', 'metal'); k.cyl(0.115, 0.01, 0, 0.009, 0.015, 0.045, '#7d5230', 'wood'); }); this.crank.position.set(-0.36, 1.09, 0);
    S.kit('server', k => { k.add(lathe([[0, 0.862], [0.062, 0.862], [0.072, 0.872], [0.066, 0.94], [0.045, 0.975], [0.047, 0.984]], 28), 0, 0, 0, '#e4f0ee', 'clear', { j: 0 }); k.tube([[0.064, 0.955, 0], [0.10, 0.95, 0], [0.10, 0.89, 0], [0.07, 0.885, 0]], 0.006, '#d4e6e3', 'clear', { n: 14 }); k.add(lathe([[0, 0.985], [0.062, 0.985], [0.064, 0.99], [0.022, 0.994], [0.030, 1.002], [0.0725, 1.074], [0.0752, 1.078], [0.0742, 1.0815], [0.0705, 1.079], [0.024, 1.008], [0, 1.006]], 40), 0, 0, 0, '#f6efe0', 'glaze', { j: 0 }); k.tube([[0.066, 1.06, 0], [0.095, 1.055, 0], [0.09, 1.02, 0], [0.046, 1.018, 0]], 0.0055, '#f6efe0', 'clay', { n: 12 }); k.add(lathe([[0.020, 1.004], [0.0725, 1.084], [0.0715, 1.085], [0.018, 1.005]], 30), 0, 0, 0, '#e9dcc0', 'cloth', { j: 0 }); });
    this.level = S.kit('coffee', k => k.add(lathe([[0, 0], [0.066, 0], [0.0685, 0.012], [0.064, 0.068], [0, 0.068]], 26), 0, 0, 0, '#4a2411', 'broth', { j: 0 })); this.level.position.y = 0.866; this.grounds = S.kit('grounds', k => k.add(new THREE.SphereGeometry(0.056, 24, 10, 0, 6.283, 0, PI / 2), 0, 0, 0, '#5d371f', 'soil', { s: [1, 1, 1], j: 0 })); this.grounds.position.y = 1.050;
    this.kettle = S.kit('kettle', k => { k.add(lathe([[0, 0], [0.078, 0], [0.085, 0.008], [0.076, 0.06], [0.050, 0.098], [0.046, 0.102], [0.02, 0.112], [0, 0.113]], 28), 0, 0, 0, '#b8623c', 'metal', { j: 0 }); k.ball(0, 0.122, 0, 0.012, '#3b3632', 'metal'); k.tube([[-0.07, 0.022, 0], [-0.115, 0.03, 0], [-0.118, 0.085, 0], [-0.145, 0.118, 0], [-0.168, 0.112, 0]], 0.0075, '#b8623c', 'metal', { n: 24, seg: 8 }); k.tube([[0.048, 0.095, 0], [0.12, 0.10, 0], [0.13, 0.035, 0], [0.105, 0.012, 0]], 0.009, '#7d5230', 'wood', { n: 16 }); });
    S.kit('burner', k => { k.cyl(0.36, 0.86, 0, 0.085, 0.075, 0.035, '#4b4a49', 'metal'); k.add(new THREE.TorusGeometry(0.045, 0.008, 6, 22), 0.36, 0.899, 0, '#ffb060', 'glow', { r: [PI / 2, 0, 0] }); }); this.home = v3(this.models?.station ? .345 : .36, 0.905, 0); this.kettle.position.copy(this.home);
    this.stream = S.kit('stream', k => k.add(new THREE.CylinderGeometry(0.0032, 0.0024, 1, 7), 0, -0.5, 0, '#dcecee', 'clear')); this.stream.visible = false; this.cup = c.goods.tool('cup'); this.cup.position.set(this.models ? .183 : .17, this.models ? .865 : .862, this.models ? .141 : .12); S.g.add(this.cup); this.cup.traverse(o => { o.castShadow = true; }); this.idle(); if (home) return;
    const p = S.w(0, 0, 0.75); c.world.spots.push({ x: p.x, y: p.y, z: p.z, r: 1.7, tx: cart.x, tz: cart.z, label: () => (c.hands.item ? null : 'コーヒーを淹れる'), act: () => this.start() });
  }
  idle() { if(this.drip)this.drip.visible=false; if(this.beans){this.beans.visible=true;this.beans.scale.setScalar(1);this.beans.position.y=1.028;} this.puff=0; this.sp=0; this.step = ''; this.level.scale.y = 0.001; this.level.visible = false; this.grounds.visible = false; this.cup.visible = true; this.stream.visible = false; this.kettle.position.copy(this.home); this.kettle.rotation.z = 0; }
  start() { this.idle(); this.step = 'grind'; this.p = 0; this.t = 0; this.a = 0; this.hold = false; this.c.enter(this); this.s.view(1.42, 0.58, -0.70, this.models?.station ? .517 : .47, .72); }
  stop() { this.idle(); this.c.sound.loop('grind', 0); this.c.sound.loop('pour', 0); this.c.steam2.want = 0; this.c.player.leave(); this.onStop?.(); }
  actions() {
    const end = { label: 'やめる', fn: () => this.c.exit() }, hold = v => { this.hold = v; };
    if (this.step === 'grind') return [{ label: '押しつづけて、豆をひく', hold, p: this.p }, end];
    if (this.step === 'pour') return [{ label: '押しつづけて、お湯をそそぐ', hold, p: this.p }, end];
    return [{ label: 'そのまま飲む', fn: () => this.serve(false) }, { label: 'ミルクを入れる', fn: () => this.serve(true) }];
  }
  serve(milk) {
    const c = this.c, g = new THREE.Group(), cup = c.goods.tool('cup'), brew = c.goods.build(milk ? 'br-m' : 'br-b', this.models?.drink ? k=>this.models.drink(k,milk) : k => k.add(new THREE.CircleGeometry(0.0385, 26).rotateX(-PI / 2), 0, 0, 0, (x, y, z) => { const q = Math.hypot(x, z); return q > 0.034 ? (milk ? '#a8713f' : '#8a5628') : milk ? '#c99a68' : '#3a1c0d'; }, 'broth', { j: 0 }));
    if (milk && !this.models?.drink) brew.add(c.goods.build('br-heart', k => { const s = new THREE.Shape(); s.moveTo(0, -0.018); s.bezierCurveTo(-0.034, 0.002, -0.016, 0.024, 0, 0.010); s.bezierCurveTo(0.016, 0.024, 0.034, 0.002, 0, -0.018); k.add(new THREE.ShapeGeometry(s, 8).rotateX(-PI / 2), 0, 0.0008, 0, '#fbf3e4', 'broth', { j: 0 }); }));
    brew.position.y = 0.070; g.add(cup, brew); g.userData = { brew }; c.sound.fx(milk?'milk':'pourcup'); c.exit(true);
    this.cup.visible=false;g.userData.returnCup=()=>{this.cup.visible=true;};
    c.hands.hold('cup', g, { id: milk ? 'latte' : 'coffee', hot: 1.6, left: 1, max: 1 }); c.brewed();
  }
  update(dt, t) {
    if (!this.step) return; this.t += dt; const c = this.c, S = this.step;
    if (S === 'grind') { const v = this.hold ? 6.2 : 0; this.sp = (this.sp || 0) + (v - (this.sp || 0)) * Math.min(1, dt * 7); this.a += this.sp * dt; if (this.hold) this.p = Math.min(1, this.p + dt / 2.8); c.sound.loop('grind', this.sp / 6.2);
      if(this.beans){
        const size=1-.39*smooth(.08,1,this.p);
        this.beans.scale.setScalar(size);
        this.beans.position.y=1.028-.031*this.p;
        this.beans.rotation.y=-.17*this.a;
        this.beans.visible=this.p<1;
      }
      if (this.p >= 1) { this.step = 'pour'; this.p = 0; this.hold = false; this.grounds.visible = true; this.grounds.scale.set(1, 0.12, 1); this.kt = 0; c.sound.loop('grind', 0); c.sound.fx('grounds'); } }
    else if (S === 'pour') {
      const last=this.kt;
      this.kt = clamp(this.kt + dt * (this.hold ? 2.2 : -2.2));
      if(last>0 && this.kt===0)c.sound.fx('kettleDown'); const u = smooth(0, 1, this.kt), a = t * 2.6, q = 0.014 + 0.012 * Math.sin(t * 0.7), x = Math.cos(a) * q, z = Math.sin(a) * q; this.kettle.position.lerpVectors(this.home, v3((this.models ? .202 : .185) + x, 1.115, z), u); this.kettle.rotation.z = u * 0.50 + (this.hold ? 0.06 * Math.sin(t * 1.1) : 0) * u;
      const on = this.hold && this.kt > 0.92; c.sound.loop('pour', on ? 1 : 0); if (on) { this.p = Math.min(1, this.p + dt / 5.5); const tip = this.kettle.localToWorld(v3(-0.170, 0.110, 0)); this.s.g.worldToLocal(tip); this.stream.visible = true; this.stream.position.copy(tip); this.stream.scale.set(1, Math.max(0.01, tip.y - (this.models ? 1.050 + this.puff*.038 : 1.058)), 1); } else this.stream.visible = false;
      this.puff = (this.puff || 0.12) + ((on ? 0.12 + 0.62 * smooth(0, 0.25, this.p) * (1 - 0.35 * smooth(0.6, 1, this.p)) : 0.18 + 0.2 * this.p) - (this.puff || 0.12)) * Math.min(1, dt * 2); this.grounds.scale.y = this.puff; this.level.visible = this.p > 0.10; this.level.scale.y = Math.max(0.001, smooth(0.08, 1, this.p)); if(this.drip){
        const f=(this.t*5)%1;
        this.drip.visible=on && this.p>.035 && this.p<1;
        this.drip.position.y=.96-f*f*(.094-.067*this.level.scale.y);
      } else if (this.p > 0.05 && Math.random() < dt * 9) c.bits.one(this.s.w(0, 0.99, 0), v3(0, -0.1, 0), 0.0035, '#4a2411', 0.16, 6);
      c.steam2.at(this.s.w(0, 1.08, 0), 0.17, 0.25 + this.p * 0.75); if (this.p >= 1) { this.step = 'serve'; this.hold = false; this.stream.visible = false; c.sound.loop('pour', 0); c.sound.fx('done'); }
    } else { const before=this.kt;
      this.kt=clamp(this.kt-dt*2.2);
      if(before>0 && this.kt===0)c.sound.fx('kettleDown');
      this.kettle.position.lerpVectors(this.home, v3(this.models?.station ? .202 : .185, 1.115, 0), smooth(0, 1, this.kt)); this.kettle.rotation.z = smooth(0, 1, this.kt) * 0.5; }
    this.crank.rotation.y = -this.a;
  }
}
