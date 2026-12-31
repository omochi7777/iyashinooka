// 暮らしの動きに添える小さな効果: 湯気・しずくや土の粒・足元のしるし・手に持つ物
import * as THREE from '../vendor/three/three.module.min.js';
import { U } from './env.js';
import { COMMON, village } from './materials.js';
import { rng, clamp, smooth } from './rand.js';

const quad = g => { g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };

/** 湯気。at の場所からゆらゆら立ちのぼる */
export class Steam {
  constructor(scene, n = 9) {
    const r = rng(n * 7), g = quad(new THREE.InstancedBufferGeometry()), a = new Float32Array(n * 2); for (let i = 0; i < n; i++) { a[i * 2] = i / n; a[i * 2 + 1] = r(); }
    g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 2)); g.instanceCount = n;
    this.u = { ...U, uAt: { value: new THREE.Vector3(0, -50, 0) }, uSize: { value: 1 }, uK: { value: 0 } };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `precision highp sampler3D;\n${COMMON} attribute vec2 aS; uniform vec3 uAt; uniform float uSize, uK; varying vec2 vQ; varying vec4 vC; varying float vS;
        void main() { vQ = position.xy; vS = aS.y * 9.0; float t = fract(uTime * 0.30 + aS.x), k = aS.y * 6.28; vec3 p = uAt + uSize * vec3(sin(t * 5.0 + k + uTime * 0.4) * 0.16 * t + cos(k) * 0.12, t * 1.25, cos(t * 4.0 + k) * 0.12 * t + sin(k) * 0.12);
          vec4 v = viewMatrix * vec4(p, 1.0); v.xy += position.xy * uSize * (0.12 + 0.30 * t); gl_Position = projectionMatrix * v;
          float al = smoothstep(0.0, 0.2, t) * pow(1.0 - t, 1.3) * 0.26 * uK; vC = vec4((uHemiSky + uSunCol * 0.5 + texture2D(uLampMap, mapUV(p.xz)).rgb * uLamp * 0.4) * 0.9 * al, al); if (uK < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
      fragmentShader: `precision highp float; precision highp sampler3D;\n${COMMON} varying vec2 vQ; varying vec4 vC; varying float vS; void main() { float d = length(vQ), n = texture2D(uNoise, vQ * 0.09 + vS + uTime * 0.01).r; gl_FragColor = vC * smoothstep(1.0, 0.0, d + (n - 0.5) * 0.9); }` }));
    this.m.frustumCulled = false; this.m.renderOrder = 34; scene.add(this.m); this.k = 0; this.want = 0;
  }
  at(p, size, k = 1) { this.u.uAt.value.copy(p); this.u.uSize.value = size; this.want = k; }
  update(dt) { this.k += (this.want - this.k) * Math.min(1, dt * 2.5); this.u.uK.value = this.k; }
}

/** しずく・土・かけら。小さな粒が飛んで落ちる */
export class Bits {
  constructor(scene, n = 110) {
    this.m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), village(new THREE.MeshStandardMaterial({ roughness: 0.25 }), {}), n);
    this.m.frustumCulled = false; this.m.castShadow = false; this.m.receiveShadow = true; this.list = Array.from({ length: n }, () => ({ t: 0, p: new THREE.Vector3(0, -9, 0), v: new THREE.Vector3(), r: 0.01, g: 6, fl: 0 }));
    this.d = new THREE.Object3D(); this.c = new THREE.Color(); this.i = 0; this.r = rng(4); this.onWater = null; for (let i = 0; i < n; i++) this.m.setColorAt(i, this.c.set('#fff')); scene.add(this.m); this.flush();
  }
  one(p, v, r, color, life = 0.9, g = 6, floor = -9) { const i = this.i = (this.i + 1) % this.list.length, b = this.list[i]; b.p.copy(p); b.v.copy(v); b.r = r; b.t = b.life = life; b.g = g; b.fl = floor; this.m.setColorAt(i, this.c.set(color)); this.m.instanceColor.needsUpdate = true; }
  burst(p, n, speed, r, colors, o = {}) { const R = this.r; for (let i = 0; i < n; i++) { const a = R() * 6.283, e = R.range(0.25, 1); this.one(p, new THREE.Vector3(Math.cos(a) * speed * (1 - e * 0.6), speed * e * (o.up ?? 1.2), Math.sin(a) * speed * (1 - e * 0.6)), r * R.range(0.5, 1.3), R.pick(colors), o.life ?? 0.9, o.g ?? 6, o.floor ?? -9); } }
  flush() { this.list.forEach((b, i) => { const k = b.t > 0 ? b.r * Math.min(1, b.t / b.life * 2.5) : 0; this.d.position.copy(b.p); this.d.scale.setScalar(k || 1e-5); this.d.updateMatrix(); this.m.setMatrixAt(i, this.d.matrix); }); this.m.instanceMatrix.needsUpdate = true; }
  update(dt) { let live = false; for (const b of this.list) { if (b.t <= 0) continue; live = true; b.t -= dt; b.v.y -= b.g * dt; b.p.addScaledVector(b.v, dt); if (b.p.y < b.fl) { b.p.y = b.fl; b.v.set(0, 0, 0); } } if (live || this.was) this.flush(); this.was = live; }
}

/** いま向き合っている畝を、やわらかい光の枠で示す */
export class Marker {
  constructor(scene) {
    this.u = { ...U, uK: { value: 0 } };
    this.m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vQ; void main() { vQ = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `precision highp float; precision highp sampler3D;\n${COMMON} uniform float uK; varying vec2 vQ; void main() { vec2 q = abs(vQ) - 0.70; float d = length(max(q, 0.0)) - 0.16; float l = smoothstep(0.055, 0.0, abs(d)) + 0.16 * smoothstep(0.0, -0.3, d); gl_FragColor = vec4(vec3(1.0, 0.82, 0.42) * l * uK * (0.55 + 0.2 * sin(uTime * 3.0)) * (0.35 + uSunCol.r * 0.55), 1.0); }` }));
    this.m.renderOrder = 6; this.k = 0; this.on = false; scene.add(this.m);
  }
  at(x, y, z, ry, s) { this.m.position.set(x, y, z); this.m.rotation.y = ry; this.m.scale.setScalar(s); this.on = true; }
  update(dt) { this.k += ((this.on ? 1 : 0) - this.k) * Math.min(1, dt * 8); this.u.uK.value = this.k; this.m.visible = this.k > 0.02; }
}

const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _p2 = new THREE.Vector3(), _q2 = new THREE.Quaternion();

/** 目の前の手元。カメラに付いて動く台(rig)と、持ち歩くカップや皿 */
export class Hands {
  constructor(scene, goods, steam) {
    this.rig = new THREE.Group(); this.free = new THREE.Group(); scene.add(this.rig, this.free); this.goods = goods; this.steam = steam;
    this.item = null; this.kind = ''; this.act = 0; this.onTable = 0; this.spoon = goods.tool('spoon'); this.spoon.visible = false; this.free.add(this.spoon); this.hide = false; this.hw = 0.4;
    this.drink = false; this.lift = 0; this.gulp = 0; this.gone = 0; this.sip = null; // 飲む: 押しているあいだだけ true
  }
  noShadow(g) { g.traverse(o => { o.castShadow = false; o.layers.disable(1); }); return g; }

  /** 手に持つ。kind: 'cup' | 'dish' */
  hold(kind, g, info) { this.drop(); this.kind = kind; this.item = this.noShadow(g); this.info = info; this.act = this.onTable = this.lift = this.gone = 0; this.drink = false; this.free.add(g); }
  drop() { if (this.item) { this.item.userData.returnCup?.();this.free.remove(this.item); } this.item = null; this.kind = ''; this.spoon.visible = false; }
  bite() { this.act = 1; }

  /** 道具を振る。type ごとの動きを dur 秒、at の割合で fn を呼ぶ */
  swing(type, dur, at, fn, during, next) { if (this.tool) this.rig.remove(this.tool.g); const g = this.noShadow(this.goods.tool(type)); this.rig.add(g); this.tool = { g, type, dur, at, fn, during, next, t: 0 }; }
  get busy() { return !!this.tool; }

  /** カップを口元へ。押しているあいだだけ傾けて、減っていく */
  sipping(dt) {
    const I = this.info, b = this.item.userData.brew, up = this.drink && I.left > 0; this.lift = clamp(this.lift + dt * (up ? 1.9 : -1.7));
    if (up && this.lift > 0.86) { I.left = Math.max(0, I.left - dt / 12); this.gulp -= dt; if (this.gulp <= 0) { this.gulp = 1.25; this.sip?.(); } b.position.y = 0.014 + 0.056 * I.left; b.scale.setScalar(0.72 + 0.28 * I.left); b.visible = I.left > 0; } else if (!up) this.gulp = 0;
    if (I.left <= 0) { this.gone += dt; if (this.gone > 1.5) { this.drop(); this.emptied?.(); return false; } }
    return true;
  }

  update(dt, cam, player) {
    this.rig.position.copy(cam.position); this.rig.quaternion.copy(cam.quaternion); this.rig.updateMatrixWorld(true);
    this.hw = Math.tan(cam.fov * Math.PI / 360) * cam.aspect; // 奥行き 1 での横幅の半分
    const side = z => Math.min(0.26, this.hw * z * 0.52), bob = Math.sin(player.bob) * 0.006 * Math.min(1, player.vel.length());
    const T = this.tool;
    if (T) {
      T.t += dt / T.dur; const t = T.t; if (T.fn && t >= T.at) { const f = T.fn; T.fn = null; f(); } T.during?.(clamp(t));
      if (T.type === 'hoe') { const u = t < 0.42 ? smooth(0, 0.42, t) : t < 0.58 ? 1 - smooth(0.42, 0.58, t) * 1.5 : -0.5 + smooth(0.7, 1, t) * 0.5; T.g.position.set(side(0.8) * 0.7, -0.36 + u * 0.18, -0.72); T.g.rotation.set(-0.95 + u * 1.15, 0.12, 0.12); }
      else if (T.type === 'can') { const u = smooth(0, 0.22, t) * (1 - smooth(0.82, 1, t)); T.g.position.set(side(0.7), -0.34 + u * 0.14, -0.62); T.g.rotation.set(-u * 0.72, 0.28, 0); }
      if (t >= 1) { this.rig.remove(T.g); this.tool = null; T.next?.(); }
    }
    const it = this.item; if (!it) { this.steam.want = 0; return; }
    it.visible = !this.hide && !(T && this.kind); if (this.act > 0) this.act = Math.max(0, this.act - dt / 1.35); if (this.kind === 'cup' && !this.sipping(dt)) return;
    const tb = player.seat?.table && player.blendT > 0.55 ? player.seat.table : null; this.onTable += ((tb ? 1 : 0) - this.onTable) * Math.min(1, dt * 4);
    const stick = it.userData.stick, u = this.act > 0 ? Math.sin(Math.PI * Math.pow(1 - this.act, 0.8)) : 0, lift = this.kind === 'cup' ? smooth(0, 1, this.lift) : smooth(0.1, 0.8, u);
    // 手に持つ位置
    if (this.kind === 'cup') { _p.set(Math.min(side(0.42), this.hw * 0.4 - 0.092), -0.175 + bob, -0.40); _e.set(this.goods.models ? .197 : .05, -.41, 0); }
    else if (stick) { _p.set(side(0.45) * 0.8, -0.10 + bob, -0.46); _e.set(-0.25, -0.35, -0.22); }
    else if(this.goods.models){ _p.set(0,-.184+bob,-.46); _e.set(.203,.4,0); }
    else { _p.set(0, -0.235 + bob, -0.46); _e.set(0.10, 0.4, 0); }
    _q.setFromEuler(_e); if (tb && !stick) { _p2.set(tb.x, tb.y, tb.z); this.rig.worldToLocal(_p2); _p.lerp(_p2, smooth(0, 1, this.onTable)); _q2.copy(cam.quaternion).invert().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), player.seat.yaw - 0.5)); _q.slerp(_q2, smooth(0, 1, this.onTable)); }
    if (this.kind === 'cup') { _p.lerp(_p2.set(0.0, -0.125, -0.165), lift); _q.slerp(_q2.setFromEuler(_e.set(0.56 + 0.62 * (1 - this.info.left), -0.3, 0)), lift); }
    else if (stick) { _p.lerp(_p2.set(0.0, -0.215, -0.27), lift); _q.slerp(_q2.setFromEuler(_e.set(0.35, 0, 0)), lift); }
    it.position.copy(_p).applyMatrix4(this.rig.matrixWorld); it.quaternion.copy(cam.quaternion).multiply(_q);
    // さじは皿と口のあいだを行き来する
    const sp = this.kind === 'dish' && !stick; this.spoon.visible = sp && it.visible && this.act > 0;
    if (this.spoon.visible) { _p2.copy(_p).add(new THREE.Vector3(0.0, 0.055, 0.01)); _p2.lerp(new THREE.Vector3(0.015, -0.085, -0.15), lift); this.spoon.position.copy(_p2).applyMatrix4(this.rig.matrixWorld); this.spoon.quaternion.copy(cam.quaternion).multiply(_q2.setFromEuler(_e.set(-0.25 + lift * 0.4, 0.35, 0))); }
    if (it.visible && this.info.hot > 0) { this.info.hot -= dt / 240; _p2.set(0, stick ? 0.08 : this.kind === 'cup' ? 0.085 : 0.07, 0).applyQuaternion(it.quaternion).add(it.position); this.steam.at(_p2, this.kind === 'cup' ? 0.10 : 0.15, clamp(this.info.hot * 1.6) * (1 - lift)); } else this.steam.want = 0;
  }
}
