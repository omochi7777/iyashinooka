// 釣り。待つ → 影が寄る → うきが沈む → ひきあげる。逃げても、そのまま待てばまた来る
import * as THREE from '../vendor/three/three.module.min.js';
import { U } from './env.js';
import { Kit } from './kit.js';
import { FISH } from './goods.js';
import { rng, clamp, lerp, smooth } from './rand.js';

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), SEG = 6;

export class Fishing {
  /** c: 道具立て { scene, hands, goods, bits, water, sound, player, world, say, got, card } */
  constructor(c, spots) {
    this.c = c; this.r = rng(Date.now() & 0xffff); this.on = false;
    // さお: 6 節をつないで、しなる
    const detail=c.world.models?.angling;
    this.rod = new THREE.Group(); let p = this.rod; this.seg = [];
    for (let i = 0; i < SEG; i++) { const k = new Kit(40 + i), L = 0.34, r0 = 0.020 * (1 - i / SEG) + 0.004, r1 = 0.020 * (1 - (i + 1) / SEG) + 0.004; if(detail)detail.rod(k,i); else { k.beam([0, 0, 0], [0, L, 0], r0, r1, i ? '#b98a4e' : '#7d5230', 'wood', { round: true }); if (!i) { k.beam([0, -0.5, 0], [0, 0.02, 0], 0.017, 0.017, '#7d5230', 'wood', { round: true }); k.cyl(0, 0.02, 0, 0.0175, 0.0175, 0.15, '#c8402f', 'cloth'); k.add(new THREE.CylinderGeometry(0.030, 0.030, 0.026, 16), 0, 0.23, 0.035, '#c79a45', 'metal', { r: [0, 0, Math.PI / 2] }); } k.add(new THREE.TorusGeometry(0.009, 0.002, 5, 10), 0, L - 0.01, 0.012, '#c79a45', 'metal'); }
      const g = c.hands.noShadow(k.build(c.mats, 'rod')); g.position.y = i ? 0.34 : 0; p.add(g); p = g; this.seg.push(g); }
    this.tip = new THREE.Object3D(); this.tip.position.y = 0.34; p.add(this.tip); this.rod.visible = false; c.hands.rig.add(this.rod);
    const b = new Kit(44); if(detail)detail.bobber(b);else { b.ball(0, 0.014, 0, 0.052, '#d8432c', 'clay', { j: 0 }); b.add(new THREE.SphereGeometry(0.0525, 18, 8, 0, 6.283, 1.45, 1.7), 0, 0.012, 0, '#f7f0df', 'clay', { j: 0 }); b.cyl(0, 0.055, 0, 0.007, 0.005, 0.085, '#e9b93a', 'clay', { seg: 6 }); }
    this.bob = b.build(c.mats, 'bobber'); this.bob.visible = false; c.scene.add(this.bob);
    this.line = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(17 * 3), 3)), new THREE.LineBasicMaterial({ color: '#fff', transparent: true, opacity: 0.8 })); this.line.frustumCulled = false; this.line.visible = false; c.scene.add(this.line);
    this.spots = spots; this.fish = null; this.t = 0; this.state = ''; this.sw = 0; this.bend = 0; this.bp = v3();
    for (const s of spots) { // だれでも使える竿を立てかけておく
      const k = new Kit(48);
      if(detail) {
        for(let i=0;i<SEG;i++)k.at(0,.34+i*.34*.7,0,0,()=>detail.rod(k,i),.7);
      }else { k.beam([0, 0, 0], [0.10, 1.75, 0.12], 0.032, 0.010, '#b98a4e', 'wood', { round: true }); k.add(new THREE.CylinderGeometry(0.030, 0.030, 0.026, 14), 0.02, 0.3, 0.055, '#c79a45', 'metal', { r: [0, 0, Math.PI / 2] }); }
      s.prop = k.build(c.mats, 'rodprop');
      if(detail)s.prop.rotation.set(.069,0,-.057,'YXZ'); s.prop.position.set(...s.rack); s.prop.rotation.y = s.rackRy || 0; c.scene.add(s.prop);
      c.world.spots.push({ x: s.x, y: s.y, z: s.z, r: 1.7, tx: s.target[0], tz: s.target[1], label: () => '釣りをする', act: () => this.start(s) });
    }
  }

  start(s) {
    const c = this.c; this.on = true; this.s = s; s.prop.visible = false; c.enter(this); this.rod.visible = this.line.visible = this.bob.visible = true; this.count = 0;
    c.player.goto({ x: s.eye[0], y: s.eye[1], z: s.eye[2], yaw: s.yaw, pitch: s.pitch ?? -0.23, free: 0.75 }); this.cast();
  }
  stop() { this.on = false; this.s.prop.visible = true; this.rod.visible = this.line.visible = this.bob.visible = false; this.free(); this.c.card(null); this.c.player.leave(); }
  free() { if (this.fish) { this.c.scene.remove(this.fish.g); this.fish = null; } }

  cast() { this.free(); this.c.card(null); this.state = 'cast'; this.t = 0; this.fly = false; const [x, z] = this.s.target; this.aim = v3(x + this.r.range(-0.9, 0.9), 0, z + this.r.range(-0.6, 0.6)); }
  pick() {
    const night = U.uLamp.value > 0.75, L = Object.entries(FISH).filter(([, f]) => f.at.includes(this.s.site) && (!f.night || night)), W = L.map(([, f]) => (f.night ? f.w * 1.2 : f.w)); let q = this.r() * W.reduce((a, b) => a + b, 0);
    let i = 0; while ((q -= W[i]) > 0 && i < L.length - 1) i++; const [id, f] = L[i], cm = Math.round(lerp(f.cm[0], f.cm[1], this.r() ** 1.4));
    const g = this.c.goods.fish(id), S = cm / 100 * 1.25; g.scale.setScalar(S); g.traverse(o => { o.castShadow = true; }); const a = this.r() * 6.283; this.fish = { id, cm, g, S, a, p: v3(this.aim.x + Math.cos(a) * 3.2, -0.42, this.aim.z + Math.sin(a) * 3.2) }; g.visible = false; this.c.scene.add(g);
  }
  waitAgain(first) { this.state = 'wait'; this.t = 0; this.T = first ? this.r.range(4.5, 9) : this.r.range(5, 10); this.nib = this.r() < 0.6 ? this.r.range(0.45, 0.7) * this.T : -1; if (!this.fish) this.pick(); }

  actions() {
    const end = { label: 'おしまい', fn: () => this.c.exit() };
    if (this.state === 'bite') return [{ label: 'いま、ひきあげる', fn: () => this.hit(), hot: true }, end];
    if (this.state === 'show') return [{ label: 'もういちど投げる', fn: () => this.cast() }, end];
    return [{ label: this.state === 'land' ? 'よいしょ…' : 'うきを眺めて待つ' }, end];
  }
  hit() { const c = this.c; this.state = 'land'; this.t = 0; c.sound.fx('splash'); c.water.ripple(this.aim.x, this.aim.z, 1.6); c.bits.burst(v3(this.aim.x, 0.03, this.aim.z), 22, 2.2, 0.022, ['#e8f6f8', '#cfeaf0']); }

  update(dt, t) {
    if (!this.on) return; const c = this.c, rig = c.hands.rig, S = this.state; this.t += dt; let want = 0.10, sw = 0;
    const x = Math.min(0.24, c.hands.hw * 0.5 * 0.55), F = this.fish, w = Math.sin(t * 2.1) * 0.010;
    if (S === 'cast') {
      const u = this.t / 0.95; sw = u < 0.4 ? smooth(0, 0.4, u) * 0.85 : u < 0.62 ? lerp(0.85, -0.35, smooth(0.4, 0.62, u)) : lerp(-0.35, 0, smooth(0.62, 1, u)); want = u > 0.4 && u < 0.7 ? -0.6 : 0.1;
      if (u > 0.5 && !this.fly) { this.fly = true; this.from = this.tip.getWorldPosition(v3()); c.sound.fx('swish'); }
    }
    if (S === 'land') { want = 0.95 * (1 - smooth(0.5, 1.1, this.t)); sw = 0.5 * smooth(0, 0.5, this.t); }
    if (S === 'bite') want = 0.55 + Math.sin(t * 26) * 0.08;
    this.sw += (sw - this.sw) * Math.min(1, dt * 14); this.bend += (want - this.bend) * Math.min(1, dt * 9);
    this.rod.position.set(x, -0.27, -0.42); this.rod.rotation.set(-0.62 + this.sw + w, 0.10, 0.10); this.seg.forEach((g, i) => { if (i) g.rotation.x = -this.bend * 0.16 * (0.5 + i * 0.22); }); rig.updateMatrixWorld(true);
    const tip = this.tip.getWorldPosition(v3());

    if (S === 'cast') {
      if (!this.fly) this.bp.copy(tip).add(v3(0, -0.22, 0)); else { const u = clamp((this.t - 0.5) / 0.75); this.bp.lerpVectors(this.from, this.aim, u); this.bp.y += Math.sin(Math.PI * u) * 1.1; if (u >= 1) { c.water.ripple(this.aim.x, this.aim.z, 1.1); c.sound.fx('plop'); c.bits.burst(this.aim, 9, 1.1, 0.014, ['#e8f6f8']); this.waitAgain(!this.count++); } }
    } else if (S === 'wait' || S === 'bite') {
      let y = Math.sin(t * 1.7) * 0.008 + 0.004; const near = this.T - this.t;
      if (S === 'wait') {
        if (this.nib > 0 && this.t > this.nib) { this.nib = -1; this.dip = 0.45; c.water.ripple(this.aim.x, this.aim.z, 0.5); c.sound.fx('nib'); }
        if (this.dip > 0) { this.dip -= dt; y -= Math.abs(Math.sin(this.dip * 16)) * 0.045; }
        F.g.visible = near < 3.6; const q = smooth(3.4, 0.15, near), R = lerp(3.2, 0.06, q), a = F.a + q * 1.6 + Math.sin(t * 1.3) * 0.12; F.p.set(this.aim.x + Math.cos(a) * R, lerp(-0.5, -0.24, q), this.aim.z + Math.sin(a) * R);
        if (this.t > this.T) { this.state = 'bite'; this.t = 0; c.sound.fx('bite'); c.water.ripple(this.aim.x, this.aim.z, 1.4); try { navigator.vibrate?.(60); } catch { /* 振動がない端末 */ } }
      } else { y = -0.10 + Math.sin(t * 23) * 0.035; F.p.set(this.aim.x + Math.sin(t * 9) * 0.08, -0.26, this.aim.z + Math.cos(t * 8) * 0.08); if (Math.floor(t * 5) !== Math.floor((t - dt) * 5)) c.water.ripple(this.aim.x, this.aim.z, 0.6); if (this.t > 3.2) { c.say('するりと逃げちゃった。待っていれば、また来ます'); this.run = { f: F, t: 0 }; this.fish = null; this.waitAgain(); } }
      this.bp.set(this.aim.x, y, this.aim.z); if (F === this.fish) this.swim(F, dt, t);
    } else if (S === 'land') {
      const cam = rig.localToWorld(v3(0, -0.02, -0.62)), u = smooth(0.35, 1.25, this.t), g = F.g, len = lerp(F.S, Math.min(0.40 + F.cm * 0.0022, c.hands.hw * 1.02), u); F.g.visible = true;
      g.position.lerpVectors(v3(this.aim.x, -0.2, this.aim.z), cam, u); g.position.y += Math.sin(Math.PI * u) * 0.9; g.scale.setScalar(len); g.quaternion.copy(rig.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(t * 18) * 0.25 * (1 - u), -Math.PI / 2 + (1 - u) * 5, 0.2)));
      this.bp.copy(g.position).add(v3(0, 0.12, 0)); if (this.t < 1 && Math.random() < 0.5) c.bits.one(g.position, v3((Math.random() - 0.5) * 0.5, 0.2, (Math.random() - 0.5) * 0.5), 0.012, '#e8f6f8', 0.7);
      if (this.t > 1.35) { this.state = 'show'; g.traverse(o => { o.castShadow = false; }); c.caught(F.id, F.cm); }
    } else if (S === 'show') {
      const g = F.g; g.position.copy(rig.localToWorld(v3(0, 0.02 + Math.sin(t * 1.6) * 0.006, -0.62))); g.quaternion.copy(rig.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.06, -Math.PI / 2 + Math.sin(t * 0.8) * 0.35, Math.sin(t * 7) * 0.05 * Math.exp(-this.t * 0.6)))); this.bp.set(0, -9, 0);
    }
    if (this.run) { const q = this.run; q.t += dt; q.f.p.x += Math.cos(q.f.a) * dt * 2.4; q.f.p.z += Math.sin(q.f.a) * dt * 2.4; q.f.p.y -= dt * 0.12; this.swim(q.f, dt, t); if (q.t > 1.5) { c.scene.remove(q.f.g); this.run = null; } }

    this.bob.position.copy(this.bp); this.bob.rotation.set(Math.sin(t * 1.3) * 0.12, 0, Math.cos(t * 1.1) * 0.12); this.bob.visible = S !== 'show' && S !== 'land'; this.line.visible = S !== 'show';
    const P = this.line.geometry.attributes.position, sag = S === 'bite' || S === 'land' ? 0.02 : S === 'cast' ? 0.12 : 0.42; for (let i = 0; i < 17; i++) { const u = i / 16; P.setXYZ(i, lerp(tip.x, this.bp.x, u), lerp(tip.y, this.bp.y + 0.12, u) - Math.sin(Math.PI * u) * sag, lerp(tip.z, this.bp.z, u)); } P.needsUpdate = true;
    const L = U.uHemiSky.value, s = U.uSunCol.value; this.line.material.color.setRGB(L.x + s.x * 0.5, L.y + s.y * 0.5, L.z + s.z * 0.5);
  }
  swim(F, dt, t) { const g = F.g, q = F.last || F.p.clone(), dx = F.p.x - q.x, dz = F.p.z - q.z; if (dx * dx + dz * dz > 1e-8) F.h = Math.atan2(dx, dz); F.last = (F.last || v3()).copy(F.p); g.position.copy(F.p); g.rotation.set(0, (F.h || 0) + Math.sin(t * 9) * 0.12, 0); }
}
