// 一人称の移動。キーボード+マウス / タッチ(左で歩く・右で見まわす)
import * as THREE from '../vendor/three/three.module.min.js';
import { clamp, smooth } from './rand.js';

const EYE = 1.42, RADIUS = 0.27;

export class Player {
  constructor(world, dom, stick) {
    this.w = world; this.dom = dom; this.stick = stick;
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector2();
    this.yaw = this.tyaw = 0; this.pitch = this.tpitch = 0;
    this.vy = 0; this.air = false; this.bob = 0; this.eye = EYE; this.seat = null; this.station = null; this.sitT = 0; this.blendT = 1; this.from = new THREE.Vector3();
    this.keys = new Set(); this.move = new THREE.Vector2(); this.enabled = false; this.kind = 'grass';
    this.sense = 1; this.onStep = null; this.onSit = null; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.bind();
  }

  spawn({ x, z, yaw, pitch, y = 3 }) { // y: 何階にいたか
    this.pos.set(x, 0, z); this.pos.y = this.w.ground(x, z, y).h; this.yaw = this.tyaw = yaw; this.pitch = this.tpitch = pitch;
  }

  bind() {
    const MAP = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', ShiftLeft: 'run', ShiftRight: 'run' };
    const typing = e => e.target.closest?.('input,button,select');
    addEventListener('keydown', e => {
      if (!this.enabled || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = MAP[e.code]; if (k && !(typing(e) && e.target.type === 'range')) { this.keys.add(k); e.preventDefault(); }
      if (e.code === 'Space' && !typing(e)) { e.preventDefault(); if (this.station) return; if (this.seat) this.stand(); else if (!this.air) { this.vy = 2.7; this.air = true; } }
    });
    addEventListener('keyup', e => { const k = MAP[e.code]; if (k) this.keys.delete(k); });
    addEventListener('blur', () => this.keys.clear());

    const look = (dx, dy, k) => { this.tyaw -= dx * k * this.sense; this.tpitch = clamp(this.tpitch - dy * k * this.sense, -1.35, 1.3); };
    const d = this.dom; let drag = null, joy = null;
    d.addEventListener('pointerdown', e => {
      if (!this.enabled) return;
      if (e.pointerType === 'mouse') {
        try { const p = d.requestPointerLock?.(); p?.catch?.(() => {}); } catch { /* 埋め込み先で禁止されていてもドラッグで操作できる */ }
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; d.setPointerCapture?.(e.pointerId); return;
      }
      if (e.clientX < innerWidth * 0.45 && !joy && !this.station) { joy = { id: e.pointerId, x: e.clientX, y: e.clientY }; this.stick.show(e.clientX, e.clientY); }
      else if (!drag) drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      d.setPointerCapture?.(e.pointerId);
    });
    d.addEventListener('pointermove', e => {
      if (document.pointerLockElement === d) return;
      if (joy && e.pointerId === joy.id) {
        const R = 56; let x = (e.clientX - joy.x) / R, y = (e.clientY - joy.y) / R; const l = Math.hypot(x, y);
        if (l > 1) { x /= l; y /= l; } this.move.set(x, y); this.stick.set(x * R, y * R);
      } else if (drag && e.pointerId === drag.id) { look(e.clientX - drag.x, e.clientY - drag.y, e.pointerType === 'mouse' ? 0.0032 : 0.0052); drag.x = e.clientX; drag.y = e.clientY; }
    });
    const up = e => { if (joy && e.pointerId === joy.id) { joy = null; this.move.set(0, 0); this.stick.hide(); } if (drag && e.pointerId === drag.id) drag = null; };
    d.addEventListener('pointerup', up); d.addEventListener('pointercancel', up);
    document.addEventListener('mousemove', e => { if (document.pointerLockElement === d && this.enabled) look(clamp(e.movementX, -120, 120), clamp(e.movementY, -120, 120), 0.0021); });
    document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement !== d) drag = null; });
    d.addEventListener('contextmenu', e => e.preventDefault());
  }

  /** いまの視点から、次の視点へなめらかに移る */
  blend(speed) { this.from.copy(this.cam?.position || this.pos); this.blendT = 0; this.blendV = speed; }
  face(yaw, pitch) { this.tyaw = yaw + Math.round((this.tyaw - yaw) / 6.28319) * 6.28319; this.tpitch = pitch; }
  sit(s) { this.blend(1.1); this.seat = s; this.sitT = 0; this.face(s.yaw, s.pitch ?? (s.table ? -0.36 : -0.04)); this.onSit?.(true); }
  stand() {
    if (!this.seat) return; const s = this.seat; this.blend(1.9); this.seat = null; const k = s.table ? -0.62 : 0.75; this.pos.set(s.x - Math.sin(s.yaw) * k, s.y, s.z - Math.cos(s.yaw) * k);
    if (s.home) this.pos.copy(this.w.clear(s.x, s.y0, s.z, s.yaw, s.table ? 2.3 : 0)); else this.pos.y = this.w.ground(this.pos.x, this.pos.z, s.y + 0.5).h; this.eyeY = undefined; this.onSit?.(false);
  }
  /** 釣りや料理のあいだ、決まった場所に腰をすえる。free は見まわせる幅 */
  goto(st) { this.blend(st.v || 1.5); this.station = st; this.keys.clear(); this.move.set(0, 0); this.face(st.yaw, st.pitch); }
  leave() { if (!this.station) return; this.blend(1.9); this.station = null; this.tpitch = -0.08; this.eyeY = undefined; }

  update(dt, cam) {
    const k = this.keys; this.cam = cam;
    let mx = (k.has('r') ? 1 : 0) - (k.has('l') ? 1 : 0) + this.move.x, mz = (k.has('b') ? 1 : 0) - (k.has('f') ? 1 : 0) + this.move.y;
    const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
    if (!this.enabled || this.station) mx = mz = 0;
    if (this.seat && Math.hypot(mx, mz) > 0.5 && this.sitT > 0.8) this.stand();

    const st = this.station; if (st) { this.tyaw = clamp(this.tyaw, st.yaw + this.turn(st) - st.free, st.yaw + this.turn(st) + st.free); this.tpitch = clamp(this.tpitch, st.pitch - st.free * 0.7, st.pitch + st.free * 0.7); }
    const s = 1 - Math.exp(-dt * (this.blendT < 1 ? 5 : 16)); this.yaw += (this.tyaw - this.yaw) * s; this.pitch += (this.tpitch - this.pitch) * s;

    this.blendT = Math.min(1, this.blendT + dt * (this.blendV || 1.5));
    if (st) { cam.position.set(st.x, st.y, st.z); this.vel.set(0, 0); } else if (this.seat) {
      this.sitT = Math.min(1, this.sitT + dt * 1.1); const q = this.seat;
      cam.position.set(q.x - Math.sin(q.yaw) * 0.08, q.y + (q.eye ?? 0.82), q.z - Math.cos(q.yaw) * 0.08); this.pos.set(q.x, q.y0 ?? q.y - 0.42, q.z); this.vel.set(0, 0);
    } else {
      const run = k.has('run') || this.move.length() > 0.97 ? 1.55 : 1, wade = this.pos.y < 0 ? 1 - clamp(-this.pos.y) * 0.8 : 1, sp = 2.5 * run * wade;
      const c = Math.cos(this.yaw), n = Math.sin(this.yaw), wx = (mx * c + mz * n) * sp, wz = (-mx * n + mz * c) * sp, a = 1 - Math.exp(-dt * (this.air ? 2 : 9));
      this.vel.x += (wx - this.vel.x) * a; this.vel.y += (wz - this.vel.y) * a;
      const steps = Math.ceil(Math.hypot(this.vel.x, this.vel.y) * dt / 0.12) || 1;
      for (let i = 0; i < steps; i++) {
        const p = { x: this.pos.x + this.vel.x * dt / steps, z: this.pos.z + this.vel.y * dt / steps };
        this.w.resolve(p, RADIUS, this.pos.y);
        // 深い水と急な崖には入れない(軸ごとに滑らせる)
        const ok = (x, z) => { const g = this.w.ground(x, z, this.pos.y); return g.h > -0.52 && g.h - this.pos.y < 0.55; };
        if (!ok(p.x, p.z)) { if (ok(p.x, this.pos.z)) p.z = this.pos.z; else if (ok(this.pos.x, p.z)) p.x = this.pos.x; else { p.x = this.pos.x; p.z = this.pos.z; } }
        this.pos.x = p.x; this.pos.z = p.z;
      }
      const g = this.w.ground(this.pos.x, this.pos.z, this.pos.y); this.kind = g.kind;
      if (this.air || this.pos.y - g.h > 0.6) { this.air = true; this.vy -= 8.5 * dt; this.pos.y += this.vy * dt; if (this.pos.y <= g.h) { this.pos.y = g.h; this.air = false; this.vy = 0; this.onStep?.(this.kind, 1.2); } }
      else this.pos.y = g.h;
      const v = Math.hypot(this.vel.x, this.vel.y), pb = this.bob; if (!this.air) this.bob += v * dt * 2.35;
      if (Math.floor(this.bob / Math.PI) !== Math.floor(pb / Math.PI) && v > 0.4) this.onStep?.(this.kind, 0.6 + v * 0.12);
      const amp = this.calm ? 0 : Math.min(1, v / 2.5), ey = this.pos.y + EYE;
      this.eyeY = this.eyeY === undefined ? ey : this.air ? ey : this.eyeY + (ey - this.eyeY) * (1 - Math.exp(-dt * 13));
      cam.position.set(this.pos.x + Math.cos(this.yaw) * Math.cos(this.bob) * 0.012 * amp, this.eyeY + Math.abs(Math.sin(this.bob)) * 0.03 * amp - 0.012 * amp, this.pos.z - Math.sin(this.yaw) * Math.cos(this.bob) * 0.012 * amp);
    }
    if (this.blendT < 1) cam.position.lerpVectors(this.from, cam.position.clone(), smooth(0, 1, this.blendT));
    cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }
  turn(st) { return Math.round((this.tyaw - st.yaw) / 6.28319) * 6.28319; }
}
