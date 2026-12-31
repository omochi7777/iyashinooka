// もようがえ。家を箱庭のように上から眺めて、家具や小物を置く・動かす・回す・色を変える・しまう
import * as THREE from '../vendor/three/three.module.min.js';
import { clamp, lerp } from './rand.js';
import { displayPieces } from './models/cabinet.js';
import { CATALOG, CATS, SWATCHES } from './furniture.js';
import { HOUSE, FLOOR, STAIR, SIDES, WINDOWS, DOORS, wallTop } from './rooms.js';

const $ = id => document.getElementById(id), PI = Math.PI, { IX, IZ } = HOUSE, v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const WALLS = ['#f4e6ca', '#fbf6ea', '#e9dcc4', '#e8c9a4', '#e6b48c', '#d99a86', '#e5bcb4', '#cfd8b4', '#a9b98a', '#7f9a78', '#a8c8c0', '#6f9a98', '#b8cbdc', '#8fa6c0', '#c0b8d4', '#8a7f9c', '#c9b083', '#a87a56', '#6b4c3a', '#4a5560'];
const FLOORS = ['#d29a64', '#e3b987', '#c08a52', '#a87850', '#8a5e3c', '#6b4630', '#4e3526', '#e9d8bc', '#cfc4b0', '#a8a294', '#8d8f8c', '#b8623c', '#9b4a34', '#8fb7b0', '#6f8f8a', '#7f9468', '#9fb4c8', '#5f6f86', '#e5c4bc', '#fbf6ea'];

export class Deco {
  constructor(c, { camera, renderer, env, resize }) {
    Object.assign(this, { c, camera, renderer, env, resize }); this.home = c.home; this.on = false; this.f = 0; this.sel = null; this.undoList = []; this.fade = 0; this.ray = new THREE.Raycaster(); this.ray.layers.set(2);
    this.o = { yaw: 0.35, pitch: 0.86, dist: 10, x: 0, z: 0 }; this.to = { ...this.o }; this.ptr = new Map(); this.shift = 0; this.step = '';
    this.hlMat = new THREE.MeshBasicMaterial({ color: '#ffb84a', transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); this.icons = {}; this.ui();
  }

  // ---- 出入り -----------------------------------------------------------------
  start() {
    const c = this.c, H = this.home; if (this.on || c.mode || c.hands.busy || !H.inside || H.nap || this.fade) return; if (c.player.seat) c.player.stand(); this.f = H.floor; c.enter(this); c.player.enabled = false; c.player.keys.clear(); document.exitPointerLock?.(); $('panel').hidden = true; c.sound.fx('page'); this.fade = 0.001; this.next = () => this.enter();
  }
  enter() {
    const H = this.home; this.on = true; H.editing = true; const h = this.env.hour; this.env.show = h > 7.5 && h < 16.4 ? h : 10.5; H.rebuild(); this.camera.layers.set(2); document.body.classList.add('deco'); $('deco').hidden = false; this.undoList = []; this.o = { ...this.first() }; this.o.dist *= 1.25; this.to = this.first(); this.select(null); this.level(this.f);
    const p=H.local(this.c.player.pos), yaw=this.c.player.yaw-H.f.ry;
    const shelf=[...H.items.values()].find(q=>{
      if(q.k!=='storycase'||q.f!==this.f)return false;
      const x=p.x-q.x,z=p.z-q.z,d=Math.hypot(x,z);
      return d<1.8 && x*Math.sin(q.r)+z*Math.cos(q.r)>.65*d && x*Math.sin(yaw)+z*Math.cos(yaw)>.87*d;
    });
    if(shelf)this.focus(shelf,true);
    this.view(0); this.told = false; $('say').classList.remove('on'); this.tip(matchMedia('(pointer: coarse)').matches ? '家具をさわって選びます。なにもない所をなぞると、ぐるっと眺められます' : '家具をつまんで動かせます。なにもない所をドラッグすると、ぐるっと眺められます');
  }
  tip(t) { const h = $('dHint'); h.textContent = t; h.classList.remove('off'); clearTimeout(this.tipT); this.tipT = setTimeout(() => h.classList.add('off'), 8000); }
  first() { const a = this.camera.aspect, t = Math.tan(this.fov(a) * PI / 360); return { y:.55, yaw: a < 1 ? 0.30 : 0.36, pitch: a < 1 ? 0.92 : 0.82, dist: clamp(Math.max(7.6 / (2 * t * a), 6.4 / (2 * t)), 7, 17), x: 0, z: 0 }; }
  focus(shelf,immediate=false) {
    const a=this.camera.aspect, yaw=shelf.r, d=yaw-this.o.yaw;
    this.to={x:shelf.x,y:.715,z:shelf.z,yaw:this.o.yaw+Math.atan2(Math.sin(d),Math.cos(d)),
      pitch:.26,dist:a<1?Math.max(2.85,1.26/a):3.65};
    if(immediate)this.o={...this.to};
    this.focused=shelf.i;
    $('dWide').hidden=false;
    this.select(null);
  }
  wide() {
    this.to=this.first();
    this.to.yaw+=2*PI*Math.round((this.o.yaw-this.to.yaw)/(2*PI));
    this.focused=null;
    $('dWide').hidden=true;
  }
  fov(a) { return a < 1 ? 46 : 34; }
  finish() { if (!this.on || this.fade) return; this.c.sound.fx('page'); this.fade = 0.001; this.next = () => this.c.exit(true); }
  stop() {
    const c = this.c, H = this.home, P = c.player; this.select(null); this.on = false; this.env.show = null; this.closePaint(); $('deco').hidden = true; document.body.classList.remove('deco'); if (!$('sheet').hidden) c.close(); this.ptr.clear(); H.editing = false; H.stage(null); H.rebuild(); H.commit(); this.camera.layers.enableAll(); this.camera.clearViewOffset(); this.resize();
    const f = H.floor, y = H.w(0, FLOOR[f], 0).y; if (!c.world.free(P.pos.x, P.pos.z, P.pos.y)) { const p = c.world.clear(P.pos.x, y, P.pos.z, P.yaw); P.pos.set(p.x, p.y, p.z); } P.eyeY = undefined; P.enabled = true; $('view').focus({ preventScroll: true });
  }
  actions() { return []; }

  // ---- 記録 ------------------------------------------------------------------
  mark() { this.undoList.push(this.home.save()); if (this.undoList.length > 40) this.undoList.shift(); this.paint(); }
  changed() { this.home.own = true; this.home.commit(); this.c.dirty(); this.paint(); }
  undo() { const s = this.undoList.pop(); if (!s) return; const id = this.sel?.i; this.select(null); this.home.load(s); this.stage(); this.c.sound.fx('lift'); this.changed(); const it = this.home.items.get(id); if (it && it.f === this.f) this.select(it); }

  // ---- 選ぶ・置く ---------------------------------------------------------------
  select(it) {
    if (this.hl) { this.hl.parent?.remove(this.hl); this.hl = null; } const was = this.sel; this.sel = it || null; if (it) { this.glow(); if (!this.told) { this.told = true; this.tip('選んだものは、つまんで動かせます。小物は、机や棚の上にも置けます'); } } if (!it || was !== it) this.closePaint(); this.paint();
  }
  glow() { if (this.hl) this.hl.parent?.remove(this.hl); const l = this.home.live.get(this.sel.i); this.hl = new THREE.Group(); for (const m of l.g.children) if (m.isMesh) { const o = new THREE.Mesh(m.geometry, this.hlMat); o.layers.set(2); o.renderOrder = 5; this.hl.add(o); } l.g.add(this.hl); }
  level(f) { if(!$('dWide').hidden)this.wide(); this.f = f; this.select(null); this.home.commit(); this.stage(); }
  stage() {
    const H=this.home;
    H.stage(this.f,this.camera.position);
    if(!this.focused)return;
    const shelf=H.items.get(this.focused);
    if(!shelf){this.wide();return;}
    // 寄っている間は、手前にあるほかの大きな家具とその上の小物を透かす。
    const o=this.o,c=Math.cos(o.yaw),s=Math.sin(o.yaw);
    if(Math.hypot(o.x-shelf.x,o.z-shelf.z)>.6 || o.pitch>.68 || o.dist>4.6)return;
    const blocked=new Set();
    for(const l of H.live.values()){
      const it=l.it, D=CATALOG[it.k];
      if(!l.g.visible||it.on||it===shelf||D.place!=='floor')continue;
      const x=it.x-shelf.x,z=it.z-shelf.z, front=x*s+z*c;
      const across=Math.abs(x*c-z*s),[w,d,h]=D.size;
      if(front<.32 || h<.18+front*Math.tan(o.pitch))continue;
      const a=it.r-o.yaw;
      if(across<.47+(Math.abs(w*Math.cos(a))+Math.abs(d*Math.sin(a)))/2)
        this.family(it,blocked);
    }
    for(const id of blocked)H.live.get(id).g.visible=false;
  }

  /** 画面の位置 → 家の座標での視線 */
  beam(px, py) { const w = innerWidth, h = innerHeight, H = this.home, d = v3(px / w * 2 - 1, 1 - py / h * 2, 0.5).unproject(this.camera).sub(this.camera.position).normalize(); this.ray.set(this.camera.position, d); return { o: H.local(this.camera.position), d: d.clone().applyAxisAngle(v3(0, 1, 0), -H.f.ry) }; }
  screen(x, y, z) { const p = this.home.w(x, y, z).project(this.camera); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]; }
  plane(B, y) { const t = (y - B.o.y) / B.d.y; return t > 0 ? [B.o.x + B.d.x * t, B.o.z + B.d.z * t, t] : null; }
  /** 指の下の家具。小さな物を選びやすいよう、まわりも少しさがす */
  pick(px, py, touch) {
    const H = this.home, L = [...H.live.values()].filter(l => l.it.f === this.f && l.g.visible).map(l => l.g), hit = (x, y) => { this.beam(x, y); let o = this.ray.intersectObjects(L, true).find(h => h.object.material !== this.hlMat); let g = o?.object; while (g && g.userData.i === undefined) g = g.parent; return g ? [H.items.get(g.userData.i), o.distance] : null; };
    const small = q => ['top', 'wall', 'ceil'].includes(CATALOG[q.k].place) && Math.max(...CATALOG[q.k].size) < 0.7, a = hit(px, py); if (a && small(a[0])) return a[0]; const R = touch ? 15 : 5;
    for (let i = 0; i < 8; i++) { const b = hit(px + Math.cos(i * PI / 4) * R, py + Math.sin(i * PI / 4) * R); if (b && small(b[0]) && (!a || b[1] < a[1] + 0.5)) return b[0]; } return a?.[0] || null;
  }

  /** 壁や階段にめりこまない場所へ寄せる */
  fit(it) {
    const D = CATALOG[it.k], [w, d, h] = D.size, c = Math.abs(Math.cos(it.r)), s = Math.abs(Math.sin(it.r)); let ex = (w * c + d * s) / 2, ez = (w * s + d * c) / 2; if (D.round) ex = ez = w / 2;
    if (it.on) { const t = CATALOG[this.home.items.get(it.on).k].tops[it.t]; if (t.r) { const x = it.x - t.x, z = it.z - t.z, l = Math.hypot(x, z), m = Math.max(0, t.r - Math.min(ex, ez) * 0.8); if (l > m) { it.x = t.x + x / l * m; it.z = t.z + z / l * m; } } else { const mx = Math.max(0, t.w / 2 - ex * 0.8), mz = Math.max(0, t.d / 2 - ez * 0.8); it.x = clamp(it.x, t.x - mx, t.x + mx); it.z = clamp(it.z, t.z - mz, t.z + mz); } return it; }
    if (D.place === 'wall') { const S = SIDES[it.w], a = S.ax, m = (a === 'x' ? IX : IZ) - w / 2; it[a] = clamp(it[a], -Math.max(0, m), Math.max(0, m)); it.y = clamp(it.y, 0, Math.max(0, wallTop(it.f, it.w) - h)); if (D.snap === 'window') for (const q of WINDOWS) if (q.s === it.w && q.f === it.f && !q.round && !q.arch && Math.abs(q.p - it[a]) < 0.16) it[a] = clamp(q.p, -m, m); return it; }
    const X = Math.max(0, IX - ex), Z = Math.max(0, IZ - ez), box = () => { it.x = clamp(it.x, -X, X); it.z = clamp(it.z, -Z, Z); }; box(); if (D.place === 'rug' && !it.f) return it;
    const S = STAIR, run = S.x0 - S.x1, rise = FLOOR[1] - FLOOR[0], x0 = it.f ? S.x1 - 0.04 : D.place === 'ceil' ? S.x1 : Math.max(S.x1, S.x0 - (h + 0.22) / rise * run), x1 = it.f || D.place === 'ceil' ? S.hole + 0.09 : S.x0 + 0.08, z1 = S.z1 + 0.05; // 階段の場所
    if (it.x + ex > x0 && it.x - ex < x1 && it.z - ez < z1) { const L = [[x1 + ex, it.z], [x0 - ex, it.z], [it.x, z1 + ez]].filter(p => Math.abs(p[0]) <= X + 1e-6 && Math.abs(p[1]) <= Z + 1e-6).sort((a, b) => Math.hypot(a[0] - it.x, a[1] - it.z) - Math.hypot(b[0] - it.x, b[1] - it.z)); if (L.length) [it.x, it.z] = L[0]; } return it;
  }
  /** it とその上に乗っている物 */
  family(it, out = new Set()) { out.add(it.i); for (const q of this.home.kids(it.i)) this.family(q, out); return out; }

  /** 視線の先へ動かす。小物は、棚や机の上ならその上に、なければ床に置く */
  aim(it, px, py) {
    const H = this.home, D = CATALOG[it.k], B = this.beam(px, py), y0 = FLOOR[it.f];
    if (D.place === 'wall') { let best = null; for (const [i, S] of SIDES.entries()) { if (!H.seen(i)) continue; const a = S.ax, n = a === 'x' ? 'z' : 'x', at = a === 'x' ? S.n[1] * -IZ : S.n[0] * -IX, t = (at - B.o[n]) / B.d[n]; if (!(t > 0)) continue; const p = B.o[a] + B.d[a] * t, y = B.o.y + B.d.y * t - y0, m = a === 'x' ? IX : IZ, out = Math.max(0, Math.abs(p) - m) + Math.max(0, -y) + Math.max(0, y - wallTop(it.f, i)); if (!best || out < best.out - 1e-6 || (out < 0.01 && t < best.t)) best = { out, t, i, a, p, y }; } if (best) { it.w = best.i; it.x = it.z = 0; it[best.a] = best.p; it.y = best.y - D.size[2] / 2; } return this.fit(it); }
    if (D.place === 'ceil') { const p = this.plane(B, y0 + D.hang); if (p) { it.x = p[0]; it.z = p[1]; } return this.fit(it); }
    let p = this.plane(B, y0), top = null; if (D.place === 'top') { const own = this.family(it); for (const q of H.items.values()) { if (q.f !== it.f || own.has(q.i) || !CATALOG[q.k].tops || !H.live.get(q.i)?.g.visible) continue; const P = H.pose(q); for (const [j, t] of CATALOG[q.k].tops.entries()) { if (t.h && D.size[2] > t.h + 0.02) continue; const r = this.plane(B, P.y + t.y); if (!r || (top && r[2] > top.t)) continue; const dx = r[0] - P.x, dz = r[1] - P.z, c = Math.cos(P.r), s = Math.sin(P.r), x = dx * c - dz * s, z = dx * s + dz * c, m = 0.05; if (t.r ? Math.hypot(x - t.x, z - t.z) > t.r + m : Math.abs(x - t.x) > t.w / 2 + m || Math.abs(z - t.z) > t.d / 2 + m) continue; top = { t: r[2], q, j, x, z, r: P.r }; } } }
    const yaw = H.pose(it).r; if (top) { it.on = top.q.i; it.t = top.j; it.x = top.x; it.z = top.z; it.r = yaw - top.r; } else if (p) { delete it.on; delete it.t; it.x = p[0]; it.z = p[1]; it.r = yaw; } return this.fit(it);
  }

  // ---- 操作 ------------------------------------------------------------------
  turn(a) { const it = this.sel; if (!it || CATALOG[it.k].place === 'wall') return; it.r = (it.r + a) % (PI * 2); this.fit(it); this.home.move(it); }
  away() { const it = this.sel; if (!it) return; this.mark(); const F = this.family(it); this.select(null); for (const i of F) { const l = this.home.live.get(i); if (l) this.home.unlive(l); this.home.live.delete(i); this.home.items.delete(i); } this.home.sync(); this.c.sound.fx('lift'); this.changed(); }
  colour(j, hex) { const it = this.sel; if (it) { it.c = it.c.slice(); it.c[j] = hex; this.home.spawn(it); this.glow(); } else { const H = this.home; (j ? H.ground : H.wall)[this.f] = hex; H.int.paint(this.f, H.wall[this.f], H.ground[this.f]); } this.stage(); this.home.own = true; this.c.dirty(); }
  room(n=1) { return this.home.items.size+n <= 220 ? true : (this.c.say('もういっぱいです。なにかしまうと、また置けます'), false); }

  /** 壁飾りは窓枠・扉・ほかの壁飾りを避けて、視野の中心に近い位置へ。 */
  artWall(it) {
    const H=this.home,D=CATALOG[it.k],[w,,h]=D.size,cx=it.x,cz=it.z;
    let best=Infinity;
    for(const [i,S] of SIDES.entries()){
      if(!H.seen(i))continue;
      const a=S.ax,m=(a==='x'?IX:IZ)-w/2,top=wallTop(it.f,i)-h;
      const blocks=WINDOWS.filter(q=>q.s===i && q.f===it.f && !q.arch)
        .map(q=>[q.p,q.y-FLOOR[it.f],q.w+.18,q.h+.06]);
      if(i===2)for(const q of DOORS)if(q.f===it.f)blocks.push([q.x,0,q.w+.18,q.h+.11]);
      for(const q of H.items.values())if(q.f===it.f && q.w===i){
        const [width,,height]=CATALOG[q.k].size;
        blocks.push([q[a],q.y,width,height]);
      }
      for(let p=-m;p<=m;p+=.064)for(const dy of [0,.2,-.2,.4,-.4,.6,-.6,-.8]){
        const y=clamp(D.y+dy,0,top),x=a==='x'?p:-IX*S.n[0],z=a==='z'?p:-IZ*S.n[1];
        const [u,v]=this.screen(x,FLOOR[it.f]+y+h*.5,z);
        let sc=Math.abs(y-D.y)*.58+.18*Math.hypot(x-cx,z-cz)+Math.hypot(u/innerWidth-.5,v/innerHeight-.42);
        if(u<22||u>innerWidth-22||v<58||v>innerHeight-108)sc+=5;
        for(const [px,py,pw,ph] of blocks)
          if(Math.abs(p-px)<(w+pw)/2+.028 && y<py+ph+.02 && y+h>py-.02)sc+=3;
        if(sc<best){
          best=sc;
          Object.assign(it,{w:i,x:0,y,z:0,[a]:p});
        }
      }
    }
  }

  /** 飾る小物は、画面に入っている棚や机の空いた部分を探す。 */
  artSurface(it) {
    const H=this.home, [w,d,h]=CATALOG[it.k].size;
    let best=null, score=Infinity;
    for(const q of H.items.values()){
      const parent=CATALOG[q.k];
      if(q.f!==this.f || !H.live.get(q.i)?.g.visible ||
        !(parent.cat==='table'||q.k==='wallshelf'||q.k==='counter'))continue;
      const P=H.pose(q),c=Math.cos(P.r),s=Math.sin(P.r);
      const occupied=H.kids(q.i).map(o=>{
        const [a,b]=CATALOG[o.k].size,co=Math.abs(Math.cos(o.r)),si=Math.abs(Math.sin(o.r));
        return {...o,ex:(w+a*co+b*si)/2+.012,ez:(d+b*co+a*si)/2+.012};
      });
      for(const [j,t] of (parent.tops||[]).entries()){
        if(t.h && (h>t.h || Math.cos(this.o.yaw-P.r)<.48 || this.o.pitch>.82))continue;
        const mx=(t.w-w)/2,mz=(t.d-d)/2;
        if(mx<0||mz<0)continue;
        for(let a=-4;a<=4;a++)for(const b of [0,1,-1]){
          const x=t.x+a*mx*.238,z=t.z+b*mz*.92;
          if(t.r && Math.hypot(x-t.x,z-t.z)+Math.hypot(w,d)/2>t.r)continue;
          if(occupied.some(o=>o.t===j && Math.abs(x-o.x)<o.ex && Math.abs(z-o.z)<o.ez))continue;
          const X=P.x+c*x+s*z,Z=P.z-s*x+c*z,Y=P.y+t.y+h*.5;
          const [u,v]=this.screen(X,Y,Z);
          if(u<16||u>innerWidth-16||v<62||v>innerHeight-100)continue;
          const cost=Math.hypot(X-it.x,Z-it.z)+.36*Math.hypot(u/innerWidth-.5,v/innerHeight-.5)+.06*Math.abs(b);
          if(cost>=score)continue;
          // 選んだ直後に、ほかの家具や棚板に隠れてしまう場所は避ける。
          this.beam(u,v);
          const range=this.camera.position.distanceTo(H.w(X,Y,Z));
          if([...H.live.values()].some(l=>l.g.visible && this.ray.intersectObject(l.g,true)[0]?.distance<range-.005))continue;
          score=cost;
          best={on:q.i,t:j,x,z,r:0};
        }
      }
    }
    if(best)Object.assign(it,best);
    else if(this.focused){
      // 棚が満杯のときは、画面外やボタンの裏に置かないよう部屋全体を見渡す。
      this.wide();
      this.o={...this.to};
      this.view(0);
      it.x=it.z=0;
      this.artSurface(it);
    } else it.r=Math.round(this.to.yaw*2/PI)*PI/2;
  }

  /** 出す。いま見ているあたりの、空いているところへ */
  add(k, like, {swap=false, contents=[]}={}) {
    const H = this.home, D = CATALOG[k];
    if(D.cat==='craft'&&!this.c.woodshop.available(k))return;
    if (!swap&&!this.room(1+contents.length)) return; const dup = D.max && [...H.items.values()].find(q => q.k === k); if (dup) { this.level(dup.f); this.select(dup); this.c.say(`${D.name}は、ひとつだけ置けます`); return; } this.mark();
    if(this.focused && D.place==='floor')this.wide();
    const it = { i: swap?like.i:H.n++, k, f: this.f, x: this.to.x, z: this.to.z, r: 0, c: like ? [...like.c] : D.colors.map(q => q[1]) }, R = Math.hypot(D.size[0], D.size[1]) / 2 * 0.8, near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    if(k==='storycase' && !like)it.r=Math.round(this.to.yaw*2/PI)*PI/2;
    if (like) { const p = H.pose(like); it.x = p.x; it.z = p.z; it.r = like.r; }
    if(swap){
      this.select(null);
      H.unlive(H.live.get(like.i));H.live.delete(like.i);H.items.delete(like.i);
      it.r=0;
    }
    if (D.place === 'wall' && D.art) {
      this.artWall(it);
    } else if (D.place === 'wall') {
      const L = SIDES.map((S, i) => i).filter(i => H.seen(i)); let best = null; it.y = D.y ?? 1.2;
      for (const i of L) { const S = SIDES[i], m = (S.ax === 'x' ? IX : IZ) - D.size[0] / 2, win = WINDOWS.filter(q => q.s === i && q.f === this.f && !q.arch), others = [...H.items.values()].filter(q => q.f === this.f && q.w === i); for (let p = -m; p <= m + 0.001; p += 0.08) { const y0 = it.y, y1 = y0 + D.size[2], hit = o => others.reduce((a, q) => a + (Math.abs(q[S.ax] - p) < (CATALOG[q.k].size[0] + D.size[0]) / 2 && q.y < y1 && q.y + CATALOG[q.k].size[2] > y0 ? 1 : 0), 0); let sc = hit() * 3 + near([S.ax === 'x' ? p : S.x, S.ax === 'x' ? S.z : p], [it.x, it.z]) * 0.2; const w = win.reduce((a, q) => Math.min(a, Math.abs(q.p - p)), 9), over = win.some(q => Math.abs(q.p - p) < (q.w + D.size[0]) / 2 && q.y - FLOOR[this.f] < y1); sc += D.snap === 'window' ? (w < 0.05 ? 0 : 4) : over ? 2 : 0; if (!best || sc < best.sc) best = { sc, i, p, a: S.ax }; } }
      it.w = best.i; it.x = it.z = 0; it[best.a] = best.p;
    } else if(D.art||(D.cat==='craft'&&D.place==='top')) {
      this.artSurface(it);
    } else if (D.place === 'top') {
      let best = null; const cx = it.x, cz = it.z; for (const q of H.items.values()) { if (q.f !== this.f || !H.live.get(q.i)?.g.visible) continue; const P = H.pose(q), kids = H.kids(q.i); for (const [j, t] of (CATALOG[q.k].tops || []).entries()) { if (t.h) continue; for (let a = 0; a < 9; a++) { const x = t.x + (a % 3 - 1) * t.w * 0.3, z = t.z + (Math.floor(a / 3) - 1) * t.d * 0.28; if (kids.some(o => o.t === j && Math.hypot(o.x - x, o.z - z) < R + Math.hypot(...CATALOG[o.k].size.slice(0, 2)) * 0.36)) continue; const X = P.x + x * Math.cos(P.r) + z * Math.sin(P.r), Z = P.z - x * Math.sin(P.r) + z * Math.cos(P.r), sc = near([X, Z], [cx, cz]) + (CATALOG[q.k].cat === 'table' || CATALOG[q.k].cat === 'kitchen' ? 0 : 0.8) + (R * 2 > Math.max(t.w, t.d) + 0.1 ? 5 : 0); if (!best || sc < best.sc) best = { sc, q, j, x, z, r: P.r }; } } }
      if (best && best.sc < 3.2) { it.on = best.q.i; it.t = best.j; it.x = best.x; it.z = best.z; it.r = 0; }
    }
    if (!it.on && D.place !== 'wall') { const L = [...H.items.values()].filter(q => q.f === this.f && !q.on && CATALOG[q.k].place !== 'wall' && (CATALOG[q.k].place === 'rug') === (D.place === 'rug') && (CATALOG[q.k].place === 'ceil') === (D.place === 'ceil')), cx = it.x, cz = it.z; let best = null; for (let i = 0; i < 90; i++) { const q = Math.sqrt(i / 90) * 3.4, a = i * 2.4, t = this.fit({ ...it, x: cx + Math.cos(a) * q, z: cz + Math.sin(a) * q }), sc = L.reduce((s, o) => s + Math.max(0, R + Math.hypot(...CATALOG[o.k].size.slice(0, 2)) / 2 * 0.8 - Math.hypot(o.x - t.x, o.z - t.z)), 0) * 3 + near([t.x, t.z], [cx, cz]) * 0.5; if (!best || sc < best.sc) best = { sc, t }; } it.x = best.t.x; it.z = best.t.z; }
    this.fit(it); H.items.set(it.i, it); H.spawn(it);
    for(const child of contents){
      const q={...child,i:H.n++,on:it.i,f:it.f,c:CATALOG[child.k].colors.map(pair=>pair[1])};
      H.items.set(q.i,q);H.spawn(q);
    }
    H.sync(); this.stage(); this.select(it);
    if(contents.length)this.tip('「棚に寄る」で、小物をひとつずつ動かせます。棚を動かすと小物も一緒に移動します');
    else if((D.art||D.cat==='craft') && !it.on && D.place==='top')this.tip('いったん床に置きました。つまんで棚や机の上に動かせます');
    this.c.sound.fx('put'); this.changed();
  }

  // ---- 指とマウス ---------------------------------------------------------------
  down(e) {
    if (!this.on || this.fade) return; const t = e.pointerType !== 'mouse', P = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), touch: t, pan: e.button === 1 || e.button === 2 }; $('view').setPointerCapture?.(e.pointerId); this.ptr.set(e.pointerId, P); if (this.ptr.size > 1) { this.drop(); for (const q of this.ptr.values()) q.multi = true; this.pinch = null; return; } if (P.pan) return;
    const hit = this.pick(e.clientX, e.clientY, t); P.hit = hit; if (hit && (hit === this.sel || !t)) P.grab = hit;
  }
  moved(e) {
    const P = this.ptr.get(e.pointerId); if (!P) return; const dx = e.clientX - P.x, dy = e.clientY - P.y; P.x = e.clientX; P.y = e.clientY; const far = Math.hypot(P.x - P.x0, P.y - P.y0) > (P.touch ? 9 : 4);
    if (this.ptr.size > 1) { const [a, b] = [...this.ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; if (this.pinch) { this.zoom(this.pinch.d / d, mx, my); this.pan(mx - this.pinch.x, my - this.pinch.y); } this.pinch = { d, x: mx, y: my }; return; }
    if (P.multi) return; if (!P.live) { if (!far) return; P.live = true; if (P.grab) this.lift(P); }
    if (this.drag) { this.drag.x = P.x + this.drag.dx; this.drag.y = P.y + this.drag.dy; this.drag.go = true; } else if (P.pan) this.pan(dx, dy); else { this.to.yaw -= dx * 0.0058; this.to.pitch = clamp(this.to.pitch + dy * 0.0050, 0.24, 1.42); }
  }
  up(e) {
    const P = this.ptr.get(e.pointerId); if (!P) return; this.ptr.delete(e.pointerId); this.pinch = null; if (this.drag) return this.drop(); if (P.live || P.multi || P.pan || e.type === 'pointercancel') return; if (P.hit !== this.sel) this.c.sound.fx(P.hit ? 'click' : 'lift'); this.select(P.hit === this.sel && P.hit ? this.sel : P.hit);
  }
  lift(P) { if (P.grab !== this.sel) this.select(P.grab); const it = this.sel, p = this.home.pose(it), D = CATALOG[it.k], s = this.screen(p.x, p.y + (D.place === 'wall' ? D.size[2] / 2 : 0), p.z); this.before = this.home.save(); this.drag = { it, dx: s[0] - P.x0, dy: s[1] - P.y0, go: false }; this.c.sound.fx('lift'); }
  drop() { if (!this.drag) return; const go = this.drag.moved; this.drag = null; if (!go) return; this.undoList.push(this.before); this.home.sync(); this.stage(); this.c.sound.fx('put'); this.changed(); }
  zoom(k, px, py) { const a = this.plane(this.beam(px, py), FLOOR[this.f]), d = clamp(this.to.dist * k, 2.6, 18), q = d / this.to.dist; this.to.dist = d; if (a && q < 1) { this.to.x = lerp(a[0], this.to.x, q); this.to.z = lerp(a[1], this.to.z, q); } this.keep(); }
  pan(dx, dy) { const k = this.o.dist * Math.tan(this.camera.fov * PI / 360) * 2 / innerHeight, c = Math.cos(this.o.yaw), s = Math.sin(this.o.yaw), f = dy * k / Math.max(0.45, Math.sin(this.o.pitch)); this.to.x += -dx * k * c - f * s; this.to.z += dx * k * s - f * c; this.keep(); }
  keep() { this.to.x = clamp(this.to.x, -IX, IX); this.to.z = clamp(this.to.z, -IZ, IZ); }

  // ---- 画面 ------------------------------------------------------------------
  ui() {
    const v = $('view'); v.addEventListener('pointerdown', e => this.down(e)); v.addEventListener('pointermove', e => this.moved(e)); for (const n of ['pointerup', 'pointercancel']) v.addEventListener(n, e => this.up(e)); v.addEventListener('wheel', e => { if (!this.on) return; e.preventDefault(); this.zoom(Math.exp(clamp(e.deltaY, -120, 120) * 0.0016), e.clientX, e.clientY); }, { passive: false });
    $('decoBtn').onclick = () => this.start(); $('dDone').onclick = () => this.finish(); $('dUndo').onclick = () => this.undo(); $('dAdd').onclick = () => this.shelf(); $('dAway').onclick = () => this.away(); $('dCopy').onclick = () => { if (this.sel) this.add(this.sel.k, this.sel); }; $('dNone').onclick = () => this.select(null);
    $('dWide').onclick=()=>this.wide();
    $('dFocus').onclick=()=>this.focus(this.sel);
    $('dMount').onclick=()=>{
      const it=this.sel, mount=it&&CATALOG[it.k].mount;
      if(mount)this.add(mount,it,{swap:true});
    };
    $('dColor').onclick = $('dRoom').onclick = () => ($('dPaint').hidden ? this.openPaint(0) : this.closePaint()); $('dReset').onclick = () => { this.mark(); this.select(null); this.home.reset(); this.stage(); this.changed(); this.c.sound.fx('put'); this.c.say('最初の配置にもどしました。「ひとつ戻す」で、さっきの部屋に戻せます'); };
    for (const b of document.querySelectorAll('[data-floor]')) b.onclick = () => { if (this.f !== +b.dataset.floor) { this.level(+b.dataset.floor); this.c.sound.fx('click'); } };
    // 回す: 押すたびに 45 度、押しつづけると少しずつ
    const t = $('dTurn'), end = () => { if (this.spin) { if (this.spin.t < 0.35) this.turn(PI / 4); this.spin = null; this.c.sound.fx('put'); this.changed(); } }; t.addEventListener('pointerdown', e => { t.setPointerCapture?.(e.pointerId); this.mark(); this.spin = { t: 0 }; }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) t.addEventListener(n, end); t.addEventListener('contextmenu', e => e.preventDefault()); t.addEventListener('click', e => { if (!e.detail && this.sel) { this.mark(); this.turn(PI / 4); this.changed(); } });
    addEventListener('keydown', e => {
      if (e.target.closest?.('input,select') || e.altKey || !$('sheet').hidden) return; if (!this.on) { if (e.code === 'KeyR' && !e.repeat && !e.ctrlKey && !e.metaKey && this.c.player.enabled) this.start(); return; }
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); this.undo(); } else if (e.ctrlKey || e.metaKey) return; else if (e.code === 'KeyR' && !e.repeat && this.sel) { this.mark(); this.turn(e.shiftKey ? -PI / 4 : PI / 4); this.changed(); } else if ((e.key === 'Delete' || e.key === 'Backspace') && this.sel) this.away(); else if (e.key === 'Escape') this.sel || !$('dPaint').hidden ? this.select(null) : this.finish();
      else if (/^Arrow/.test(e.key)) { e.preventDefault(); if (e.key === 'ArrowLeft') this.to.yaw += 0.2; if (e.key === 'ArrowRight') this.to.yaw -= 0.2; if (e.key === 'ArrowUp') this.to.pitch = Math.min(1.42, this.to.pitch + 0.12); if (e.key === 'ArrowDown') this.to.pitch = Math.max(0.24, this.to.pitch - 0.12); }
    });
  }
  paint() {
    const it = this.sel; $('dItem').hidden = !it; $('dMain').hidden = !!it; $('dUndo').disabled = !this.undoList.length; for (const b of document.querySelectorAll('[data-floor]')) b.setAttribute('aria-pressed', +b.dataset.floor === this.f);
    if(it){
      const D=CATALOG[it.k];
      $('dName').textContent=D.name;
      $('dTurn').hidden=D.place==='wall';
      $('dFocus').hidden=it.k!=='storycase';
      $('dMount').hidden=!D.mount;
      $('dMount').textContent=D.place==='wall'?'台にのせる':'壁に掛ける';
      $('dColor').hidden=!D.colors.length||!!(D.mount&&D.place==='wall');
      $('dCopy').hidden=!!D.max||D.cat==='craft';
    }
  }
  openPaint(j) {
    const it = this.sel, slots = it ? CATALOG[it.k].colors : [['かべ'], ['ゆか']], cur = () => (it ? it.c[j] : (j ? this.home.ground : this.home.wall)[this.f]), box = $('dPaint'), tabs = el('div', 'seg'), grid = el('div', 'dots'); let marked = false; const set = hex => { if (!marked) { this.mark(); marked = true; } this.colour(j, hex); show(); };
    slots.forEach((s, i) => { const b = el('button', '', s[0]); b.setAttribute('aria-pressed', i === j); b.onclick = () => this.openPaint(i); tabs.append(b); });
    const dots = (it ? SWATCHES : j ? FLOORS : WALLS).map(h => { const b = el('button', 'dot'); b.style.setProperty('--c', h); b.dataset.c = h; b.setAttribute('aria-label', `色 ${h}`); b.onclick = () => { marked = false; set(h); this.c.sound.fx('click'); }; return b; });
    const own = el('label', 'dot own'), inp = el('input'); inp.type = 'color'; inp.setAttribute('aria-label', '好きな色をえらぶ'); inp.value = cur(); inp.oninput = () => { this.want = () => set(inp.value); }; inp.onchange = () => { this.want = null; set(inp.value); marked = false; }; own.append(inp); const show = () => { const c = cur(); for (const b of dots) b.setAttribute('aria-pressed', b.dataset.c === c); own.style.setProperty('--c', c); };
    show(); grid.append(...dots, own); box.replaceChildren(tabs, grid); box.hidden = false; (it ? $('dColor') : $('dRoom')).setAttribute('aria-expanded', 'true');
  }
  closePaint() { $('dPaint').hidden = true; this.want = null; for (const b of ['dColor', 'dRoom']) $(b).setAttribute('aria-expanded', 'false'); }

  /** 家具と小物の一覧 */
  shelf(cat = this.cat || 'seat') {
    this.cat=cat;
    const header=el('div','shelfHead'),tabs=el('div','chips'),line=el('div','collections'),grid=el('div','goods'),wait=[];
    const tab=(id,label)=>{
      const b=el('button','',label);
      b.setAttribute('aria-pressed',String(cat===id));b.onclick=()=>this.shelf(id);
      return b;
    };
    for(const [k,n] of CATS)tabs.append(tab(k,n));
    for(const [id,n] of [['ehon','絵本の旅'],['hoshi','星のアトリエ'],['dolls','飾り人形'],['craft','手作り']])line.append(tab(id,n));
    header.append(tabs,line);
    const body=$('sheetBody'),quiet=!$('sheet').hidden && this.c.kind==='shelf';
    const left=quiet?body.querySelector('.chips').scrollLeft:0;
    const nodes=[header];
    if(cat==='craft')nodes.push(el('p','dim','石橋の先の木工所で作った分だけ飾れます。しまうと、またここから出せます。'));
    const special=['ehon','hoshi','dolls'].includes(cat);
    if(special){
      const preset=el('button','displayPreset');
      preset.append(el('span','','星の飾り棚'),el('small','','小物12点と一緒に置く'));
      preset.onclick=()=>{this.c.close();this.add('storycase',null,{contents:displayPieces});};
      nodes.push(preset);
    }
    for(const [k,D] of Object.entries(CATALOG)){
      if(D.cat!==cat)continue;
      const b=el('button','good'),i=el('img');
      i.alt='';
      if(this.icons[k])i.src=this.icons[k];else wait.push([k,i]);
      b.append(i,el('span','',D.name));
      if(D.cat==='craft'){
        const n=this.c.woodshop.available(k);
        b.disabled=!n;
        b.append(el('small','',n?`あと ${n} 点`:this.c.woodshop.made[k]?'飾っています':`木工所で作る　木材 ×${D.cost}`));
      }
      if(D.art){
        const type=D.place==='wall'?'壁かざり':D.mount?'台・壁':D.light?'あかり':'置きもの';
        b.append(el('small','',(/^[A-Z]\d\d$/.test(D.art)?D.art+'　':'')+type));
      }
      b.onclick=()=>{this.c.close();this.add(k);};grid.append(b);
    }
    nodes.push(grid);
    if(quiet)body.replaceChildren(...nodes);else this.c.open('shelf','家具と小物',nodes);
    body.scrollTop=0;tabs.scrollLeft=left;
    const on=tabs.querySelector('[aria-pressed=true]');
    if(on&&(on.offsetLeft<left||on.offsetLeft+on.offsetWidth>left+tabs.clientWidth))tabs.scrollLeft=on.offsetLeft-20;
    this.shots=wait;
  }
  /** 一覧の絵を、少しずつ撮る */
  develop() { const L = this.shots?.splice(0, 3); if (!L?.length) return; Object.assign(this.icons, this.c.goods.shoot(this.renderer, this.c.scene, this.env, L.map(l => l[0]), k => { const D = CATALOG[k], g = this.home.model({ k, c: D.colors.map(q => q[1]) }).clone(); g.rotation.set(0,D.art ? .16 : D.place === 'wall' ? -0.3 : D.place === 'rug' ? 0.3 : 0.5, 0); return { g, up: D.art ? .15 : { rug: 1.25, wall: 0.10, ceil: 0.05 }[D.place] ?? 0.55 }; })); for (const [k, i] of L) i.src = this.icons[k]; }

  // ---- 進行 ------------------------------------------------------------------
  update(dt) {
    if (this.spin) { this.spin.t += dt; if (this.spin.t > 0.35) this.turn(dt * 1.8); } if (this.want) { const f = this.want; this.want = null; f(); } if (this.on) this.develop();
    const D = this.drag; if (D?.go) { D.go = false; const it = D.it, was = it.on; this.aim(it, D.x, D.y); D.moved = true; this.home.move(it); if (CATALOG[it.k].light || this.home.kids(it.i).some(q => CATALOG[q.k].light)) this.home.commit(); if (was !== it.on) this.c.sound.fx('click'); }
    this.hlMat.opacity = 0.22 + 0.10 * Math.sin(performance.now() * 0.005);
  }
  /** 出入りの暗転。活動の外でも動かすので、別に呼ぶ */
  blink(dt) { if (!this.fade) return; const a = this.fade, b = this.fade = a + dt, F = this.c.post.mFinal.uniforms.uFade; if (a < 0.28 && b >= 0.28) { const f = this.next; this.next = null; f(); } F.value = b < 0.28 ? 1 - b / 0.28 : Math.min(1, (b - 0.30) / 0.35); if (b > 0.66) { this.fade = 0; F.value = 1; } }
  /** カメラを箱庭の外へ */
  view(dt) {
    const o = this.o, t = this.to, k = dt ? 1 - Math.exp(-dt * 11) : 0, cam = this.camera, w = innerWidth, h = innerHeight; for (const n in o) o[n] += (t[n] - o[n]) * k; const c = Math.cos(o.pitch) * o.dist, p = this.home.w(o.x + Math.sin(o.yaw) * c, FLOOR[this.f] + o.y + Math.sin(o.pitch) * o.dist, o.z + Math.cos(o.yaw) * c);
    cam.position.copy(p); cam.rotation.set(-o.pitch, this.home.f.ry + o.yaw, 0, 'YXZ'); cam.fov = this.fov(w / h); cam.aspect = w / h; const s = ($('dPaint').hidden ? 60 : 60 + $('dPaint').offsetHeight) - 56; this.shift += (s / 2 - this.shift) * (dt ? Math.min(1, dt * 8) : 1); cam.setViewOffset(w, h, 0, this.shift, w, h); cam.updateMatrixWorld(); this.stage();
  }
}
