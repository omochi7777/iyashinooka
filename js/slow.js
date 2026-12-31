// 暮らし。畑・釣り・料理・コーヒーをつなぎ、かごと手帳、記録の保存、画面の表示を受け持つ
import * as THREE from '../vendor/three/three.module.min.js';
import { Goods, CROPS, FISH, DISHES } from './goods.js';
import { Steam, Bits, Marker, Hands } from './fx.js';
import { Field, FIRST } from './field.js';
import { Fishing } from './fishing.js';
import { Kitchen, Coffee } from './cook.js';
import { Woodshop } from './woodshop.js';
import { Study } from './study.js';
import { materials } from './botany.js';
import { Home } from './home.js';
import { portraits } from './models/portraits.js';
import { Deco } from './deco.js';
import { clamp, smooth } from './rand.js';

const $ = id => document.getElementById(id), HOUR = 75; // 村の 1 時間 = 75 秒
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const timber = { name: '木材' };
const nameOf = id => (CROPS[id] || FISH[id] || DISHES[id] || materials[id] || { timber, fish: { name: 'さかな' } }[id]).name;

export class Slow {
  constructor({ scene, world, mats, vil, player, sound, water, post, store, clock, view }) {
    Object.assign(this, { scene, world, mats, player, sound, water, post, store, clock }); // clock.hour: 村の時刻
    this.goods = new Goods(mats, world.models); this.inv = {}; this.book = { fish: {}, dish: {}, cup: 0 }; this.tips = {}; this.mode = null; this.acc = 0; this.flying = []; this.shown = ''; this.slots = []; this.touched = false; this.loadedAt = 0;
    this.steam = new Steam(scene, 8); this.steam2 = new Steam(scene, 14); this.bits = new Bits(scene); this.marker = new Marker(scene); this.hands = new Hands(scene, this.goods, this.steam); this.hands.sip = () => sound.fx('sip'); this.hands.emptied = () => sound.fx('put');
    this.field = new Field(this, vil.cells); this.fishing = new Fishing(this, vil.fishing); this.kitchen = new Kitchen(this, vil.hearth, vil.table); this.coffee = new Coffee(this, world.cart); this.home = new Home(this, vil.home); this.deco = new Deco(this, view); this.study = new Study(this); this.woodshop = new Woodshop(this,vil.woodlot,view);
    for (const s of world.seats) world.spots.push({ x: s.x, y: s.y - 0.4, z: s.z, r: 1.9, tx: s.x, tz: s.z, seat: s, label: () => 'すわって眺める', act: () => player.sit(s) });
    this.ui();
  }

  // ---- 記録 ------------------------------------------------------------------
  snapshot() { return { v: 1, at: Date.now(), inv: this.inv, book: this.book, tips: this.tips, seed: this.field.seed, field: this.field.save(), study: this.study.save(), woodshop: this.woodshop.save(), ...(this.home.own ? { home: this.home.save() } : {}) }; } // 部屋は、さわったあとだけ残す
  restore(s) {
    if (!s || s.v !== 1) return false; const num = o => Object.fromEntries(Object.entries(o || {}).filter(([k, v]) => (CROPS[k] || FISH[k] || Object.hasOwn(materials,k) || k==='timber') && Number.isSafeInteger(v) && v > 0)); this.inv = num(s.inv);
    this.book = { fish: { ...(s.book?.fish || {}) }, dish: { ...(s.book?.dish || {}) }, cup: s.book?.cup || 0 }; this.tips = { ...(s.tips || {}) }; this.field.seed = CROPS[s.seed] ? s.seed : 'turnip'; if (Array.isArray(s.field)) this.field.load(s.field); if (s.home) this.home.load(s.home);
    this.study.restore(s.study);
    this.woodshop.restore(s.woodshop);
    const elapsed=Number.isFinite(s.at)?clamp((Date.now()-s.at)/1000/HOUR,0,24):0;
    this.grow(elapsed); this.loadedAt = s.at; return true; // 留守のあいだも、村の 1 日ぶんまでは育つ
  }
  load() { try { const s = JSON.parse(this.store.get('slow') || 'null'); if (s) this.restore(s); } catch { /* はじめから */ } if (!this.world.preview) this.cloud(); }
  /** claude.ai 上では、本人だけが読める場所にも控えを置き、別の端末でも続きから遊べるようにする */
  async cloud() {
    try {
      const cl = window.claude; if (!cl?.use) return; const [db, user] = await Promise.all([cl.use('db'), cl.use('user')]); if (!db || !user) return; const id = await user.id(); if (!id) return; const doc = db.doc(`data/users/${id}/village`);
      let snap = await doc.get(); for (let i = 0; i < 4 && snap.metadata?.fromCache; i++) { await new Promise(r => setTimeout(r, 4000)); snap = await doc.get(); } if (snap.metadata?.fromCache) return;
      const s = snap.exists ? JSON.parse(JSON.stringify(snap.data())) : null; if (s && s.at > this.loadedAt) { while (this.mode || this.hands.item || this.hands.busy || !$('sheet').hidden) await new Promise(r => setTimeout(r, 500)); if (this.restore(s)) this.say('まえの続きから、はじめます'); } // 手が空いてから取り込む。それまでは上書きもしない
      this.doc = doc; if (this.touched) this.dirty();
    } catch { /* この端末だけに残す */ }
  }
  dirty() { this.touched = true; clearTimeout(this.saver); this.saver = setTimeout(() => this.flush(), 1500); }
  async flush() {
    if (!this.touched) return; const s = this.snapshot(); this.store.set('slow', JSON.stringify(s)); if (!this.doc) return; if (this.sending) { this.again = true; return; }
    this.sending = true; try { await this.doc.set(s); } catch { /* 次の変化のときにまた試す */ } this.sending = false; if (this.again) { this.again = false; this.dirty(); }
  }

  // ---- 活動の出入り -----------------------------------------------------------
  enter(m) { this.mode = m; this.hands.hide = true; this.marker.on = false; document.body.classList.add('busy'); }
  exit(done) { const m = this.mode; if (!m) return; this.mode = null; this.press(0, false); m.stop(done); this.hands.hide = false; document.body.classList.remove('busy'); }
  have(id) { return id === 'fish' ? Object.keys(FISH).reduce((a, f) => a + (this.inv[f] || 0), 0) : this.inv[id] || 0; }
  can(need) { return Object.entries(need).every(([k, n]) => this.have(k) >= n); }
  take(need) { const out = []; for (const [k, n] of Object.entries(need)) for (let i = 0; i < n; i++) { const id = k === 'fish' ? Object.keys(FISH).filter(f => this.inv[f] > 0).sort((a, b) => this.inv[b] - this.inv[a])[0] : k; this.inv[id]--; if (!this.inv[id]) delete this.inv[id]; out.push(id); } this.dirty(); return out; }
  giveBack(list) { for (const id of list) this.inv[id] = (this.inv[id] || 0) + 1; this.dirty(); }

  got(id, n) { this.inv[id] = (this.inv[id] || 0) + n; this.toast(id, `${nameOf(id)}  ×${n}`); this.dirty(); if (!this.tips.fire) { this.tips.fire = 1; setTimeout(() => this.say('とれたものは、赤い屋根の家の台所や、荷車の家の前の焚き火で料理できます'), 2600); } }
  caught(id, cm) {
    const f = FISH[id], b = this.book.fish[id] || { n: 0, best: 0 }, first = !b.n, rec = !first && cm > b.best; b.n++; b.best = Math.max(b.best, cm); this.book.fish[id] = b; this.sound.fx('catch');
    if (!f.release) this.inv[id] = (this.inv[id] || 0) + 1; this.card({ name: f.name, sub: `${cm} cm`, note: f.release ? 'そっと池にかえしました。今日はいい日です' : f.note, badge: first ? 'はじめて' : rec ? 'いちばん大きい' : '' }); this.dirty();
  }
  cooked(id) { this.book.dish[id] = (this.book.dish[id] || 0) + 1; this.dirty(); this.toast(id, `${DISHES[id].name}、できあがり`); }
  brewed() { this.book.cup++; this.dirty(); }

  /** ひとくち食べる。文字は出さず、手元の動きと音だけ */
  nibble() {
    const H = this.hands, it = H.item, I = H.info; if (!it || H.act > 0) return; H.bite(); this.sound.fx('munch'); I.left--;
    setTimeout(() => {
      if (H.item !== it) return; const u = it.userData, n = I.max - I.left; u.bites[n - 1].visible = false;
      if (u.soup) { u.soup.position.y = 0.070 - 0.044 * n / I.max; const s = 1 - 0.30 * n / I.max; u.soup.scale.set(s, 1, s); u.soup.visible = I.left > 0; for (const b of u.bites) b.position.y = u.soup.position.y - 0.070; }
    }, 620);
    if (I.left <= 0) setTimeout(() => { if (H.item === it) { H.drop(); this.sound.fx('put'); } }, 2400);
  }

  flyIn(id, p) { const g = this.goods.item(id); this.scene.add(g); g.position.copy(p); this.flying.push({ g, from: p.clone(), t: 0 }); }

  // ---- いまできること ---------------------------------------------------------
  /** lamp: あかりは、ほかのことの邪魔をしないよう、2 つめのボタンに出す */
  near(cam, lamp = false) {
    const P = this.player, fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw); let best = null, bs = 1e9; const aim = this._aim ||= new THREE.Vector3(), dir = cam.getWorldDirection(new THREE.Vector3());
    for (const s of this.world.spots) {
      if (!!s.lamp !== lamp) continue; const dx = s.x - P.pos.x, dz = s.z - P.pos.z, d = Math.hypot(dx, dz); if (d > (s.look ? 2.2 : s.r) || Math.abs(s.y - P.pos.y) > 1.3) continue; let score;
      if (s.look) { const t = dir.y < -0.12 ? Math.min(2.6, (s.y + 0.2 - cam.position.y) / dir.y) : 1.5; aim.copy(cam.position).addScaledVector(dir, t); const q = Math.hypot(aim.x - s.x, aim.z - s.z); if (q > 0.85) continue; score = q * 1.2; }
      else { const tx = s.tx - P.pos.x, tz = s.tz - P.pos.z, l = Math.hypot(tx, tz), c = l > 0.25 ? (tx * fx + tz * fz) / l : 1; if (c < (lamp ? 0.55 : 0.15) && d > 0.55) continue; score = d * 0.7 + 1.3 * (1 - c) + (s.seat ? 0.25 : 0) + (s.bias || 0); }
      if (score < bs && s.label()) { bs = score; best = s; }
    }
    return best;
  }
  actions(cam) {
    if (!this.player.enabled || !$('sheet').hidden) return []; if (this.mode) return this.mode.actions(); const it = this.hands.item, H = this.hands, eat = !it ? null : H.kind === 'cup' ? (H.info.left > 0 ? { label: '押しているあいだ飲む', hold: v => { H.drink = v; } } : null) : { label: 'ひとくち食べる', fn: H.act > 0 || H.info.left <= 0 ? null : () => this.nibble() }; this.marker.on = false;
    const sit = this.player.seat; if(sit&&!it){
      const desk=this.study.deskAtSeat(sit);
      if(desk)return [this.study.action(desk),{label:'立ちあがる',fn:()=>this.player.stand()}];
    }
    if (sit) return sit.bed && !it ? this.home.bedActions() : [{ label: sit.bed ? '起きあがる' : '立ちあがる', fn: () => this.player.stand() }, eat]; if (H.busy) return [null, null];
    const s = this.near(cam); let a = null; if (s) { const l = s.label(); a = typeof l === 'string' ? { label: l, fn: s.act } : { label: l.text }; if (s.cell && a.fn) { const q = s.cell; this.marker.at(q.x, q.y + 0.075, q.z, q.ry, 0.84); } }
    let b = eat; if (!it) { const l = this.near(cam, true); if (l) { b = { label: l.label(), fn: l.act }; if (!a) { a = b; b = null; } } } return [a, b];
  }
  press(i, down) { const a = this.slots[i]; if (down) { if (!a) return; if (a.hold) { if (this.held) this.press(this.heldI, false); a.hold(true); this.held = a; this.heldI = i; } else a.fn?.(); } else if (this.held && this.heldI === i) { this.held.hold(false); this.held = null; } }

  // ---- 表示 ------------------------------------------------------------------
  ui() {
    this.btn = [$('act1'), $('act2')];
    this.btn.forEach((b, i) => {
      // 長押しの途中でボタンが次の操作に変わっても、離した指で決定しない。
      let wasHold=false;
      b.addEventListener('pointerdown', e => { const a = this.slots[i]; wasHold=!!a?.hold; if (wasHold) { e.preventDefault(); b.setPointerCapture?.(e.pointerId); this.press(i, true); } }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => this.press(i, false));
      b.addEventListener('click', e => { if(wasHold&&e.detail>0)return; const a = this.slots[i]; if (a && !a.hold) this.press(i, true); }); b.addEventListener('contextmenu', e => e.preventDefault());
    });
    const typing = e => e.target.closest?.('input,select'), KEY = { KeyE: 0, KeyF: 1 };
    addEventListener('keydown', e => { if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || typing(e) || !this.player.enabled) return; if (e.code in KEY) this.press(KEY[e.code], true); if (e.code === 'KeyB') $('bag').click(); if (e.key === 'Escape' && !$('sheet').hidden) this.close(); });
    addEventListener('keyup', e => { if (e.code in KEY) this.press(KEY[e.code], false); });
    // 活動中は、画面のどこを押しても主な動作になる
    const v = $('view'); v.addEventListener('pointerdown', () => { const a = this.slots[0]; if (this.mode && a && (a.hold || a.hot || this.mode.step === 'chop')) this.press(0, true); }); addEventListener('pointerup', () => this.press(0, false)); addEventListener('blur', () => { this.press(0, false); this.press(1, false); });
    $('bag').onclick = () => ($('sheet').hidden || this.kind !== 'book' ? this.showBook() : this.close()); $('sheetClose').onclick = () => this.close(); addEventListener('pagehide', () => this.flush()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.flush(); });
  }
  paint() {
    const key = this.slots.map(a => (a ? a.label + (a.fn || a.hold ? 1 : 0) + (a.hot ? 'h' : '') : '')).join('|');
    if (key !== this.shown) { this.shown = key; this.btn.forEach((b, i) => { const a = this.slots[i]; b.hidden = !a; if (!a) return; b.firstElementChild.textContent = a.label; b.classList.toggle('mute', !a.fn && !a.hold); b.classList.toggle('hot', !!a.hot); b.disabled = !a.fn && !a.hold; b.lastElementChild.hidden = b.disabled; }); }
    const p = this.slots[0]?.p; if (p !== this.lastP) { this.lastP = p; this.btn[0].style.setProperty('--p', p === undefined ? 0 : p.toFixed(3)); }
  }
  say(t) { const s = $('say'); s.textContent = t; s.classList.add('on'); clearTimeout(this.sayT); this.sayT = setTimeout(() => s.classList.remove('on'), 4200); }
  toast(id, text) { const t = $('got'), i = el('img'); i.src = this.goods.icons[id] || ''; i.alt = ''; t.replaceChildren(i, el('span', '', text)); t.classList.add('on'); clearTimeout(this.gotT); this.gotT = setTimeout(() => t.classList.remove('on'), 3200); }
  card(d) { const c = $('card'); c.classList.toggle('on', !!d); if (!d) return; const h = el('h2', '', d.name); if (d.badge) h.append(el('b', '', d.badge)); c.replaceChildren(h, el('p', 'cm', d.sub), el('p', '', d.note)); }

  open(kind, title, body, cb) { this.kind = kind; this.cb = cb; document.exitPointerLock?.(); this.player.keys.clear(); $('panel').hidden = true; $('sheetTitle').textContent = title; $('sheetBody').replaceChildren(...body); $('sheetBody').scrollTop = 0; $('sheet').hidden = false; $('sheet').className = kind; document.body.classList.add('sheeted'); $('sheet').focus({ preventScroll: true }); this.sound.fx('page'); }
  close() { $('sheet').hidden = true; document.body.classList.remove('sheeted'); this.cb = null; $('view').focus({ preventScroll: true }); }
  tile(id, title, sub, on, off) { const b = el('button', 'tile'), i = el('img'), d = el('div'); i.src = this.goods.icons[id] || ''; i.alt = ''; d.append(el('strong', '', title), ...sub.map(s => el('span', s[1] || '', s[0]))); b.append(i, d); b.disabled = !!off; b.onclick = () => { const f = on; this.close(); f(); }; return b; }
  pickSeed(cur, cb) { const L = Object.entries(CROPS).map(([id, c]) => this.tile(id, c.name, [[`村の時間で ${c.hours} 時間ほど`], [c.note, 'dim']], () => cb(id))), g = el('div', 'tiles'); g.append(...L); this.open('seed', 'どの種をまきますか', [g]); }
  pickDish(cb, home) { // 家の台所では、火にかざす料理はしない
    const g = el('div', 'tiles'), L = Object.entries(DISHES).filter(([, d]) => !home || d.way !== 'stick').map(([id, d]) => { const ok = this.can(d.need), need = Object.entries(d.need).map(([k, n]) => `${nameOf(k)} ${n}`).join('・') || '材料いらず', miss = Object.entries(d.need).filter(([k, n]) => this.have(k) < n).map(([k, n]) => `${nameOf(k)} ${n - this.have(k)}`).join('・'); return [ok, this.tile(id, d.name, [[need], [ok ? d.note : this.world.preview?'見本の材料で試す' : `あと ${miss}`, ok||this.world.preview ? 'dim' : 'miss']], () => cb(id), !ok&&!this.world.preview)]; });
    g.append(...L.filter(l => l[0]).map(l => l[1]), ...L.filter(l => !l[0]).map(l => l[1])); this.open('dish', home ? '台所で、なにを作りますか' : '焚き火で、なにを作りますか', [g]);
  }
  residentPage() {
    const heading=this.residents.preview?'見本の散歩':`今日の住人　${this.residents.calendar.day}日目`;
    const rows=this.residents.info(),key=JSON.stringify([heading,rows]);
    if(key===this.visitKey)return;
    this.visitKey=key;
    const list=el('div','residents');
    for(const [id,who,where,distance] of rows){
      const row=el('div'),img=el('img'),text=el('div');
      img.src=portraits[id];img.alt='';
      text.append(el('strong','',who),el('span','',where+'　'+distance+' m'));
      row.append(img,text);list.append(row);
    }
    this.visits.replaceChildren(el('h3','',heading),list,el('p','dim','朝6時に顔ぶれが変わります。近くであいさつしてみましょう。'));
  }
  showBook() {
    const sec = (t, ...c) => { const s = el('section'); s.append(el('h3', '', t), ...c); return s; }, cell = (id, a, b, known) => { const d = el('div', 'cell' + (known ? '' : ' unknown')), i = el('img'); i.src = this.goods.icons[id] || ''; i.alt = ''; d.append(i, el('strong', '', known ? a : 'まだ'), el('span', '', known ? b : '')); return d; }, grid = c => { const g = el('div', 'cells'); g.append(...c); return g; };
    const ripe = this.field.cells.find(q => q.crop && q.g >= 1), inv = Object.keys({ ...CROPS, ...FISH, ...materials, timber }).filter(k => this.inv[k] > 0), dl = el('dl');
    for (const [a, b] of [['わたしの家', '赤い屋根の家。ドアをあけて中へ。家の中では、家具や色を自由に変えられます'], ['書斎', '2階の書きもの机。花はバルコニーで育てて、キノコは池の南や畑のそばで採れます'], ['木工', '石橋を渡って木の小屋へ。川辺のリボンの木を切り、小屋の前の作業台で家具を作ります。家の「もようがえ」から「手作り」を選んで飾れます'], ['畑', '赤い屋根の家のとなり、ひなた畑'], ['釣り', '池の桟橋、小川の石橋、南の浜'], ['料理', '荷車の家の前の焚き火と、わたしの家の台所'], ['コーヒー', 'ひだまり食堂のデッキと、わたしの家の棚']]) dl.append(el('dt', '', a), el('dd', '', b));
    this.visits=el('section','residentPage');this.visitKey=null;this.residentPage();
    this.open('book', 'かごと手帳', [sec('かご', inv.length ? grid(inv.map(k => cell(k, nameOf(k), `×${this.inv[k]}`, true))) : el('p', 'dim', ripe ? `からっぽです。畑の${CROPS[ripe.crop].name}が食べごろですよ` : 'からっぽです。畑や釣り場でとれたものが、ここに入ります')), this.visits, this.study.pages.bookRow(), sec('できること', dl), sec('つくった料理', grid(Object.entries(DISHES).map(([k, d]) => cell(k, d.name, `${this.book.dish[k]} 回`, this.book.dish[k])).concat(cell('cup', 'コーヒー', `${this.book.cup} 杯`, this.book.cup)))), sec('であった魚', grid(Object.entries(FISH).map(([k, f]) => cell(k, f.name, `${this.book.fish[k]?.best} cm`, this.book.fish[k]))))]);
  }

  // ---- 進行 ------------------------------------------------------------------
  grow(hours) { this.field.grow(hours); this.study.grow(hours); this.woodshop.grow(hours); }
  update(dt, t, cam, hours) {
    this.acc += hours; if (this.acc > 0.004) { this.grow(this.acc); this.acc = 0; }
    if (this.mode) this.mode.update(dt, t); this.deco.blink(dt); this.hands.update(dt, cam, this.player); this.steam.update(dt); this.steam2.update(dt); this.bits.update(dt); this.marker.update(dt);
    this.flying = this.flying.filter(f => { f.t += dt / 0.75; const u = smooth(0, 1, f.t), to = cam.localToWorld(new THREE.Vector3(0, -0.32, -0.5)); f.g.position.lerpVectors(f.from, to, u); f.g.position.y += Math.sin(Math.PI * u) * 0.35; f.g.rotation.y += dt * 5; f.g.scale.setScalar(1.25 * (1 - 0.7 * smooth(0.7, 1, f.t))); if (f.t >= 1) { this.scene.remove(f.g); return false; } return true; });
    const h = this.post.uHold, want = this.mode || this.hands.item || this.hands.tool ? 1 : 0; h.value += (want - h.value) * Math.min(1, dt * 5);
    this.home.update(dt, t, cam); if (this.home.inside && !this.tips.home && !this.mode) { this.tips.home = 1; this.say('ここは、あなたの家です。右上の「もようがえ」で、家具も色も好きなように変えられます'); this.dirty(); } const F = this.world.fire; if (F) this.sound.loop('fire', Math.max(clamp(1.15 - Math.hypot(F.x - this.player.pos.x, F.z - this.player.pos.z) / 9) ** 2, this.home.fire * 0.8));
    this.study.gardenView();this.residents.update(dt,t);
    if(this.kind==='book' && !$('sheet').hidden && t>=(this.visitTime||0)){
      this.visitTime=t+.5;this.residentPage();
    }
    this.slots = this.actions(cam); this.paint();
  }
}
