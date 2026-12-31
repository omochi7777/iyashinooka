// 村の生きものと、空気に漂うもの: うさぎ・鯉・蝶・蛍・雨粒・煙・灯りのにじみ
import * as THREE from '../vendor/three/three.module.min.js';
import { U } from './env.js';
import { rng, clamp } from './rand.js';
import { COMMON, FOLIAGE_LIGHT, FOLIAGE_FRAG, village } from './materials.js';
import { Kit, lathe, blob, geom } from './kit.js';
import { waterSD, POND, PIER, BRIDGE, coastDist } from './layout.js';

const PI = Math.PI;

const spriteMat = (vs, fs, uniforms = {}, blending = THREE.AdditiveBlending) => new THREE.ShaderMaterial({
  uniforms: { ...U, ...uniforms }, transparent: true, depthWrite: false, blending,
  vertexShader: `precision highp sampler3D;\n${COMMON}\n${vs}`, fragmentShader: `precision highp float; precision highp sampler3D;\n${COMMON}\n${fs}`,
});

export class Life {
  constructor(scene, world, mats, vil, q) {
    this.scene = scene; this.w = world; this.vil = vil; this.r = rng(77); this.onDrop = null;
    this.waterPlants(scene, mats, q);
    this.fish = this.makeFish(scene);
    this.bunnies = this.makeBunnies(scene, mats);
    this.makeButterflies(scene);
    this.makeHalos(scene, world.halos);
    this.makeMotes(scene, q);
    this.makeSmoke(scene, [vil.smoke, vil.smoke2, vil.fire]);
    this.makeRain(scene, mats);
  }

  waterPlants(scene, mats, q) {
    const r = this.r, k = new Kit(301), T = this.w.terrain;
    // 睡蓮の葉と花
    const pad = R => { const p = [], uv = [], n = 20, idx = []; p.push(0, 0, 0); uv.push(0, 0); for (let i = 0; i <= n; i++) { const a = 0.22 + i / n * (6.283 - 0.44), w = R * (1 + 0.03 * Math.sin(a * 7)); p.push(Math.cos(a) * w, 0.012 * (1 + Math.sin(a * 3)), Math.sin(a) * w); uv.push(Math.cos(a), Math.sin(a)); if (i < n) idx.push(0, i + 2, i + 1); } return geom(p, null, uv, idx); };
    let n = 0;
    for (let t = 0; t < 900 && n < 46; t++) {
      const x = r.range(-12, 12), z = r.range(-7, 9), w = waterSD(x, z).sd; if (w > -0.7 || w < -3.6 || Math.abs(x - PIER.x) < 1.6 && z < 0) continue;
      if (Math.sin(x * 0.55 + 1) + Math.cos(z * 0.7) < 0.35) continue; n++;
      const R = r.range(0.16, 0.46);
      k.add(pad(R), x, 0.018, z, r.pick(['#5f9148', '#73a552', '#4d7f42', '#86ad58']), 'cloth', { r: [0, r() * 6, 0], j: 0.1 });
      if (r() < 0.26) this.lotus(k, x + 0.1, 0.03, z, r.pick(['#f3c6cf', '#f8f0e4', '#eaa7b8']), r.range(0.8, 1.2));
    }
    scene.add(k.build(mats, 'lily'));
    // 葦と水草
    const blades = (count, h, spread, seed, cat) => {
      const q2 = rng(seed), pos = [], nor = [], leaf = [], idx = [];
      for (let i = 0; i < count; i++) {
        const a = q2() * 6.283, d = Math.sqrt(q2()) * spread, x = Math.cos(a) * d, z = Math.sin(a) * d, H = h * q2.range(0.6, 1.1), w = 0.016, tw = q2() * 6.283, tx = Math.cos(tw) * w, tz = Math.sin(tw) * w, lx = Math.cos(a) * H * 0.16 * q2.range(0.3, 1.4), lz = Math.sin(a) * H * 0.16;
        const o = pos.length / 3, br = q2();
        for (const [t, s] of [[0, 1], [0.4, 0.95], [0.75, 0.6], [1, 0.05]]) for (const e of [-1, 1]) { pos.push(x + lx * t * t + tx * e * s, H * t, z + lz * t * t + tz * e * s); nor.push(Math.cos(a) * 0.5, 0.85, Math.sin(a) * 0.5); leaf.push(x, t * 1.6, z, br * 0.6 + t * 0.4); }
        for (let j = 0; j < 3; j++) { const e = o + j * 2; idx.push(e, e + 1, e + 2, e + 1, e + 3, e + 2); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aLeaf', new THREE.Float32BufferAttribute(leaf, 4)); g.setIndex(idx); return g;
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: U, side: THREE.DoubleSide,
      vertexShader: `precision highp sampler3D;\n${COMMON}${FOLIAGE_LIGHT} attribute vec4 aLeaf; varying vec3 vCol; varying vec3 vW;
        void main() { vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0); vec3 N = normalize(mat3(instanceMatrix) * normal);
          float s = length(instanceMatrix[1].xyz), t = aLeaf.y / 1.6; vec2 w = windAt(wp.xz) * t * t * 0.16 * s;
          if (wp.y < 0.0) w = vec2(sin(uTime * 0.9 + wp.x * 2.0 + t * 2.5), cos(uTime * 0.7 + wp.z * 2.0 + t * 2.0)) * 0.07 * t;
          wp.xz += w; vec3 alb = instanceColor * (0.55 + 0.75 * aLeaf.w);
          vec3 c = foliageLight(wp.xyz, N, alb, 0.65, 0.55 + 0.45 * t);
          if (wp.y < 0.0) c *= 0.55 + caustic(wp.xz * 0.21, uTime * 0.075) * 0.7;
          vCol = underwater(c, wp.xyz, cameraPosition); vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
      fragmentShader: FOLIAGE_FRAG,
    });
    const reeds = [], weeds = [], tails = new Kit(302);
    for (let i = 0; i < 1500; i++) {
      const x = r.range(-40, 14), z = r.range(-9, 12), w = waterSD(x, z).sd; if (Math.abs(x - BRIDGE.x) < 1.8 || Math.abs(x - PIER.x) < 1.6 && z < 0 || coastDist(x, z) < 2) continue;
      const clump = Math.sin(x * 0.9 + 2) + Math.sin(z * 1.1 + x * 0.3);
      if (w > -0.5 && w < 0.4 && clump > 0.55 && Math.abs(x - 1) > 4.0 && reeds.length < 110) { const s = r.range(0.7, 1.3); reeds.push([x, T.height(x, z) - 0.05, z, s]); if (r() < 0.5) { const h = r.range(0.75, 1.15) * s, y = T.height(x, z); tails.beam([x, y, z], [x + 0.05, y + h + 0.2, z], 0.012, 0.01, '#8a8f4a', 'wood', { round: true, seg: 5 }); tails.cyl(x + 0.035, y + h - 0.12, z, 0.028, 0.026, 0.2, '#7d5230', 'felt', { seg: 8 }); } }
      else if (w < -1.0 && r() < 0.22 && weeds.length < 90) weeds.push([x, T.height(x, z) - 0.02, z, r.range(0.5, 1.1)]);
    }
    scene.add(tails.build(mats, 'cattail'));
    const inst = (g, list, cols, layer) => { const m = new THREE.InstancedMesh(g, mat, Math.max(1, list.length)), d = new THREE.Object3D(), c = new THREE.Color(); list.forEach(([x, y, z, s], i) => { d.position.set(x, y, z); d.rotation.y = r() * 6.28; d.scale.setScalar(s); d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i, c.set(r.pick(cols))); }); m.count = list.length; m.frustumCulled = false; m.castShadow = true; if (layer) m.layers.enable(1); scene.add(m); };
    inst(blades(15, 1.05, 0.2, 8), reeds, ['#8fa04a', '#7a9440', '#a8a652'], true);
    inst(blades(9, 0.62, 0.13, 9), weeds, ['#4f8a3c', '#6d9a3f', '#7f7f3a'], false);
  }

  lotus(k, x, y, z, c, s) {
    const petal = new THREE.SphereGeometry(0.075 * s, 8, 6);
    for (const [n, tilt, R, h] of [[8, 1.05, 0.085, 0.03], [6, 0.65, 0.05, 0.055], [4, 0.3, 0.025, 0.07]]) for (let i = 0; i < n; i++) { const a = i / n * 6.283 + tilt; k.add(petal, x + Math.cos(a) * R * s, y + h * s, z + Math.sin(a) * R * s, c, 'cloth', { s: [0.55, 1.15, 0.2], r: [tilt, PI / 2 - a, 0], j: 0.04 }); }
    k.ball(x, y + 0.075 * s, z, 0.024 * s, '#e9b93a', 'cloth', { seg: 8, seg2: 6 });
  }

  // ---- 鯉 --------------------------------------------------------------------
  makeFish(scene) {
    const N = 11, r = this.r, k = new Kit(1);
    if (this.w.models) this.w.models.koi(k);
    else {
      const g0 = new THREE.SphereGeometry(1, 14, 10), P = g0.attributes.position;
      for (let i = 0; i < P.count; i++) { const z = P.getZ(i), t = (z + 1) / 2; P.setXYZ(i, P.getX(i) * 0.062 * (0.55 + 0.6 * t), P.getY(i) * 0.075 * (0.5 + 0.65 * t), z * 0.27); }
      k.add(g0, 0, 0, 0, '#ffffff', 'clay', { j: 0 });
      const fin = (pts, m) => { const g = geom(pts.flat(), null, null, [0, 1, 2, 0, 2, 3]); k.add(g, 0, 0, 0, '#ffffff', 'clay', { j: 0 }); };
      fin([[0, 0, -0.2], [0, 0.085, -0.4], [0, 0, -0.34], [0, -0.085, -0.4]]); fin([[0, 0.05, 0.08], [0, 0.13, -0.02], [0, 0.1, -0.12], [0, 0.045, -0.1]]);
      for (const s of [-1, 1]) fin([[s * 0.04, -0.02, 0.1], [s * 0.15, -0.05, 0.02], [s * 0.13, -0.05, -0.05], [s * 0.04, -0.03, 0.02]]);
    }
    const b = k.buckets.clay, g = geom(b.p, b.n, b.u, b.i);
    if (this.w.models) g.setAttribute('color',new THREE.Float32BufferAttribute(b.c,3));
    const mat = village(new THREE.MeshStandardMaterial({ roughness: 0.35, side: THREE.DoubleSide, vertexColors:!!this.w.models }), {
      vertHead: 'varying vec3 vFish; attribute float aPh; varying float vPh;',
      vert: `float sw = sin(uTime * (3.4 + aPh) + transformed.z * -9.0 + aPh * 40.0); transformed.x += sw * 0.055 * smoothstep(0.16, -0.4, transformed.z); vFish = position; vPh = aPh;`,
      frag: `{ float n = texture2D(uNoise, vFish.xz * vec2(1.6, 1.1) + vPh * 7.0).r; float m = smoothstep(0.43, 0.47, n + vFish.y * 0.6);
        vec3 red = vPh < 0.7 ? vec3(0.85, 0.16, 0.03) : vec3(0.88, 0.50, 0.05);
        diffuseColor.rgb *= vPh > 0.45 && vPh < 0.58 ? vec3(0.9, 0.42, 0.04) : mix(vec3(0.92, 0.88, 0.80), red, m); }`,
    });
    const obc = mat.onBeforeCompile; mat.onBeforeCompile = sh => { obc(sh); sh.fragmentShader = 'varying vec3 vFish; varying float vPh;\n' + sh.fragmentShader; };
    const m = new THREE.InstancedMesh(g, mat, N), ph = new Float32Array(N), list = [];
    for (let i = 0; i < N; i++) { ph[i] = r(); const a = r() * 6.283, d = r.range(1, 5); list.push({ x: Math.cos(a) * d, z: 1 + Math.sin(a) * d * 0.6, y: -r.range(0.3, 0.7), a: r() * 6.28, v: r.range(0.25, 0.5), s: r.range(0.9, 1.7), t: r() * 10, turn: 0 }); }
    g.setAttribute('aPh', new THREE.InstancedBufferAttribute(ph, 1));
    m.frustumCulled = false; m.castShadow = true; scene.add(m);
    return { m, list, d: new THREE.Object3D() };
  }

  // ---- うさぎ ----------------------------------------------------------------
  makeBunnies(scene, mats) {
    const make = (col, mat) => {
      const k = new Kit(9);
      k.add(blob(0.17, 4, 0.05, 1), 0, 0.17, -0.02, col, mat, { s: [0.92, 0.95, 1.12], j: 0 }); k.add(blob(0.125, 4, 0.03, 2), 0, 0.37, 0.09, col, mat, { s: [1, 0.95, 0.98], j: 0 });
      for (const s of [-1, 1]) {
        k.add(new THREE.SphereGeometry(0.05, 12, 10), s * 0.05, 0.56, 0.05, col, mat, { s: [0.62, 2.4, 0.42], r: [-0.12, 0, -s * 0.14], j: 0 }); k.add(new THREE.SphereGeometry(0.034, 10, 8), s * 0.05, 0.56, 0.066, '#f0b7b0', mat, { s: [0.6, 2.4, 0.3], r: [-0.12, 0, -s * 0.14], j: 0 });
        k.ball(s * 0.055, 0.385, 0.198, 0.0155, '#241a18', 'metal'); k.add(new THREE.SphereGeometry(0.02, 8, 6), s * 0.075, 0.35, 0.185, '#f3b9ad', mat, { s: [1, 0.6, 0.4], j: 0 });
        k.add(new THREE.SphereGeometry(0.05, 10, 8), s * 0.075, 0.04, 0.12, col, mat, { s: [0.8, 0.7, 1.3], j: 0 }); k.add(new THREE.SphereGeometry(0.07, 10, 8), s * 0.11, 0.06, -0.06, col, mat, { s: [0.7, 0.85, 1.35], j: 0 });
      }
      k.ball(0, 0.35, 0.212, 0.011, '#c97a76', 'clay', { seg: 8, seg2: 6 }); k.add(blob(0.055, 3, 0.1, 3), 0, 0.17, -0.2, '#fffaf0', mat, { j: 0 });
      this.w.models?.bunnyTrim(k,col);
      const g = k.build(mats, 'bunny'); g.traverse(o => { o.castShadow = true; }); return g;
    };
    const r = this.r, list = [];
    for (const [x, z, c, glow, s] of [[0.2, 10.9, '#f7f1e6', 0, 1], [8.0, 13.0, '#e2cdb0', 0, 1], [-15.4, 13.8, '#fdf6e2', 1, 1.55], [-10.0, 16.6, '#f7f1e6', 0, 0.95], [-14.6, -15.0, '#d9c3a6', 0, 1], [15.8, 7.6, '#f7f1e6', 0, 1], [3.0, -11.0, '#f7f1e6', 0, 0.9], [-24.2, -4.6, '#e9d9c0', 0, 1]]) {
      const g = make(c, glow ? 'shroom' : this.w.models ? 'linen' : 'clay'); g.scale.setScalar(s); scene.add(g);
      const b = { g, hx: x, hz: z, x, z, a: r() * 6.28, s, hop: 0, wait: r.range(0.5, 4), n: 0, glow }; list.push(b);
      if (glow) { const p = new THREE.Vector3(x, this.w.terrain.height(x, z) + 0.5, z); this.w.terrain.lamp(p, '#ffe08a', 0.9, 2.8); b.halo = { p, s: 2.3, c: '#ffe39a' }; this.w.halos.push(b.halo); }
    }
    return list;
  }

  // ---- 蝶(羽ばたきと飛行はすべて GPU) -------------------------------------
  makeButterflies(scene) {
    const n = 26, p = [], w = [], idx = [];
    for (const s of [-1, 1]) for (const [a, b, c, d] of [[[0, 0.02], [0.075, 0.075], [0.095, 0.02], [0.03, -0.01]], [[0, -0.005], [0.03, -0.01], [0.062, -0.045], [0.02, -0.062]]]) { const o = p.length / 3; for (const v of [a, b, c, d]) { p.push(v[0] * s, 0, v[1]); w.push(v[0] * s); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx);
    const r = this.r, sd = new Float32Array(n * 4), T = this.w.terrain, spots = [[2, 12.5], [8, 17], [-6, 14.5], [-13, 17], [18, 9], [-24, -6], [-9, -20], [4, 22], [11, 31], [12, -7.5], [-16, 8]];
    for (let i = 0; i < n; i++) { const s = r.pick(spots), x = s[0] + r.range(-3, 3), z = s[1] + r.range(-3, 3); sd.set([x, Math.max(T.height(x, z), 0) + r.range(0.4, 1.1), z, r()], i * 4); }
    g.setAttribute('aS', new THREE.InstancedBufferAttribute(sd, 4)); g.instanceCount = n;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, vertexShader: `precision highp sampler3D;\n${COMMON}${FOLIAGE_LIGHT} attribute vec4 aS; varying vec3 vCol; varying vec3 vW;
      vec3 path(float t) { float k = aS.w * 50.0; return vec3(sin(t * 0.43 + k) * 1.5 + sin(t * 0.97 + k * 2.0) * 0.6, sin(t * 1.3 + k) * 0.24 + sin(t * 2.9 + k) * 0.07, cos(t * 0.37 + k * 1.7) * 1.5 + cos(t * 1.13 + k) * 0.5); }
      void main() { float t = uTime * (0.8 + 0.4 * aS.w); vec3 c = path(t), f = normalize(path(t + 0.05) - c); float fl = sin(uTime * (13.0 + aS.w * 5.0) + aS.w * 90.0) * 0.95 + 0.25, a = fl * sign(position.x);
        vec3 q = vec3(position.x * cos(fl), abs(position.x) * sin(fl), position.z) * (1.0 + aS.w * 0.5); vec3 rt = normalize(cross(vec3(0, 1, 0), f)); 
        vec3 wp = aS.xyz + c + rt * q.x + vec3(0, 1, 0) * q.y + f * q.z; vec3 N = normalize(vec3(0, 1, 0) + rt * a * 0.6);
        vec3 col = aS.w < 0.4 ? vec3(0.92, 0.88, 0.72) : aS.w < 0.7 ? vec3(0.95, 0.62, 0.10) : vec3(0.36, 0.55, 0.90);
        vCol = foliageLight(wp, N, col * (0.55 + 0.45 * smoothstep(0.10, 0.03, abs(position.x))), 0.7, 1.0); vW = wp; gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
        if (uLamp > 0.6) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`, fragmentShader: FOLIAGE_FRAG }));
    m.frustumCulled = false; scene.add(m);
  }

  // ---- 灯りのにじみ -----------------------------------------------------------
  makeHalos(scene, halos) {
    const n = halos.length, g = new THREE.InstancedBufferGeometry(), a = new Float32Array(n * 4), c = new Float32Array(n * 3), q = new THREE.Color();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    halos.forEach((h, i) => { a.set([h.p.x, h.p.y, h.p.z, h.s], i * 4); q.set(h.c); c.set([q.r, q.g, q.b], i * 3); });
    g.setAttribute('aP', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(c, 3)); g.instanceCount = n;
    const m = new THREE.Mesh(g, spriteMat(`attribute vec4 aP; attribute vec3 aC; varying vec2 vQ; varying vec3 vC;
      void main() { vQ = position.xy; vec4 v = viewMatrix * vec4(aP.xyz, 1.0); float d = -v.z; v.xyz += normalize(-v.xyz) * 0.18; float R = aP.w * 0.85; v.xy += position.xy * R;
        float fl = 0.94 + 0.06 * sin(uTime * 7.0 + aP.x * 9.0) * sin(uTime * 3.3 + aP.z * 5.0); vC = aC * (0.05 + uLamp) * fl * exp(-d * uFog * 1.2) * smoothstep(0.3, 1.2, d); gl_Position = projectionMatrix * v; }`,
      `varying vec2 vQ; varying vec3 vC; void main() { float d = length(vQ); if (d > 1.0) discard; float g = pow(1.0 - d, 3.0) * 0.55 + pow(max(1.0 - d * 2.6, 0.0), 2.0) * 0.9; gl_FragColor = vec4(vC * g, 1.0); }`));
    m.frustumCulled = false; m.renderOrder = 30; m.layers.enable(1); scene.add(m); this.haloAttr = g.attributes.aP; this.halos = halos;
  }

  // ---- 昼は光に舞う綿毛、夜は蛍 ----------------------------------------------
  makeMotes(scene, q) {
    const n = q.motes, g = new THREE.InstancedBufferGeometry(), a = new Float32Array(n * 4), r = this.r;
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    for (let i = 0; i < n * 4; i++) a[i] = r(); g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
    const m = new THREE.Mesh(g, spriteMat(`attribute vec4 aS; varying vec2 vQ; varying vec3 vC;
      void main() { vQ = position.xy; float fly = step(aS.w, 0.30); vec3 box = vec3(18.0, 4.2, 18.0);
        vec3 p = aS.xyz * box + vec3(uTime * 0.16, -uTime * 0.045, uTime * 0.09) * (0.5 + aS.w) + 0.35 * vec3(sin(uTime * 0.7 + aS.x * 60.0), sin(uTime * 0.9 + aS.y * 70.0), cos(uTime * 0.6 + aS.z * 50.0));
        vec3 cc = cameraPosition + vec3(0.0, 0.4, 0.0); vec3 w = p + box * floor((cc - p) / box + 0.5); vec3 e = abs(w - cc) / (box * 0.5); float edge = 1.0 - smoothstep(0.75, 1.0, max(e.x, max(e.y, e.z)));
        float day = 1.0 - uLamp, d = distance(w, cameraPosition), gh = texture2D(uMapA, mapUV(w.xz)).r;
        float sun = sunVisibility(w); vec3 V = normalize(w - cameraPosition); float ph = 0.25 + 2.6 * pow(SAT(dot(V, uSunDir)), 6.0);
        vec3 dust = uSunCol * sun * ph * (0.35 + 0.65 * day) * 0.30;
        float bl = pow(SAT(sin(uTime * (0.8 + aS.w * 3.0) + aS.x * 80.0)), 3.0);
        vec3 ff = vec3(0.75, 1.0, 0.22) * bl * 3.4 * smoothstep(0.75, 1.0, uLamp) * fly * step(w.y, max(gh, 0.0) + 2.0);
        float R = mix(0.0085 + 0.008 * aS.x, 0.055, step(0.5, uLamp) * fly) * (1.0 + d * 0.055);
        float rm = roomIn(roomP(w)); vC = (dust * (1.0 - step(0.75, uLamp) * fly) * (1.0 + 2.0 * rm) + ff * (1.0 - rm)) * edge * smoothstep(0.35, 1.2, d) * step(max(gh, 0.0), w.y);
        vec4 v = viewMatrix * vec4(w, 1.0); v.xy += position.xy * R; gl_Position = projectionMatrix * v; if (max(vC.r, vC.g) < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
      `varying vec2 vQ; varying vec3 vC; void main() { float d = length(vQ); gl_FragColor = vec4(vC * pow(max(1.0 - d, 0.0), 1.6), 1.0); }`));
    m.frustumCulled = false; m.renderOrder = 31; scene.add(m);
  }

  // ---- 煙突のけむりと焚き火 ----------------------------------------------------
  makeSmoke(scene, src) {
    const per = 14, n = src.length * per, g = new THREE.InstancedBufferGeometry(), a = new Float32Array(n * 4), b = new Float32Array(n * 2), r = this.r;
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    for (let i = 0; i < n; i++) { const s = src[Math.floor(i / per)]; a.set([s.x, s.y, s.z, (i % per) / per], i * 4); b.set([r(), s === src[2] ? 1 : 0], i * 2); }
    g.setAttribute('aP', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aQ', new THREE.InstancedBufferAttribute(b, 2)); g.instanceCount = n;
    const m = new THREE.Mesh(g, spriteMat(`attribute vec4 aP; attribute vec2 aQ; varying vec2 vQ; varying vec4 vC; varying float vS;
      void main() { vQ = position.xy; vS = aQ.x * 9.0; float fire = aQ.y, t = fract(uTime * mix(0.10, 0.85, fire) + aP.w), k = aQ.x * 6.28; vec3 p = aP.xyz;
        p += mix(vec3(t * t * 1.3 + sin(t * 5.0 + k) * 0.10, t * 2.6, t * t * 0.6 + cos(t * 4.0 + k) * 0.10), vec3(sin(k) * 0.13 * (1.0 - t), 0.04 + t * 0.62, cos(k) * 0.13 * (1.0 - t)), fire);
        float R = mix(0.10 + t * 0.55, 0.17 * (1.0 - t * 0.75), fire); vec4 v = viewMatrix * vec4(p, 1.0); v.xy += position.xy * R; gl_Position = projectionMatrix * v;
        vec3 sm = (uHemiSky + uSunCol * 0.45) * 0.9; float al = smoothstep(0.0, 0.12, t) * pow(1.0 - t, 1.4) * 0.34;
        vC = fire > 0.5 ? vec4(mix(vec3(5.0, 2.3, 0.55), vec3(3.2, 0.55, 0.08), t) * (1.0 - t) * (0.35 + 0.65 * uLamp), 0.0) : vec4(applyAir(sm, p, cameraPosition) * al, al); }`,
      `varying vec2 vQ; varying vec4 vC; varying float vS; void main() { float d = length(vQ); float n = texture2D(uNoise, vQ * 0.10 + vS).r; float g = smoothstep(1.0, 0.1, d + (n - 0.5) * 0.9); gl_FragColor = vC * g; }`, {}, THREE.CustomBlending));
    m.material.blendSrc = THREE.OneFactor; m.material.blendDst = THREE.OneMinusSrcAlphaFactor; m.material.premultipliedAlpha = true;
    m.frustumCulled = false; m.renderOrder = 32; scene.add(m);
  }

  // ---- 池の雲から落ちる雨粒 ---------------------------------------------------
  makeRain(scene, mats) {
    const n = 16, g = new THREE.SphereGeometry(0.034, 8, 8), P = g.attributes.position; for (let i = 0; i < P.count; i++) if (P.getY(i) > 0) P.setY(i, P.getY(i) * 3.2);
    const m = new THREE.InstancedMesh(g, spriteMat(`varying vec3 vN2; varying vec3 vP2; void main() { vec4 w = instanceMatrix * vec4(position, 1.0); vP2 = w.xyz; vN2 = normalize(normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
      `varying vec3 vN2; varying vec3 vP2; void main() { vec3 V = normalize(vP2 - cameraPosition); float f = 0.25 + 0.75 * pow(1.0 - abs(dot(V, vN2)), 2.0); gl_FragColor = vec4(skyColor(reflect(V, vN2)) * f * 0.8 + uSunCol * pow(SAT(dot(V, uSunDir)), 8.0) * 0.8, 1.0); }`), n);
    m.frustumCulled = false; m.renderOrder = 29; scene.add(m);
    this.rain = { m, list: Array.from({ length: n }, () => ({ y: -1, wait: this.r.range(0, 9), x: 0, z: 0, v: 0 })), d: new THREE.Object3D() };
  }

  update(dt, t, player, water) {
    const T = this.w.terrain, r = this.r;
    // 雨粒 → 波紋と音
    const R = this.rain, cl = this.vil.cloud;
    R.list.forEach((d, i) => {
      if (d.wait > 0) { d.wait -= dt; if (d.wait <= 0) { d.x = cl.position.x + r.range(-2.2, 2.2); d.z = cl.position.z + r.range(-0.8, 0.8); d.y = cl.position.y - 0.1; d.v = 0; } }
      else { d.v = Math.min(d.v + 6 * dt, 5.2); d.y -= d.v * dt; if (d.y < 0.02) { water.ripple(d.x, d.z, r.range(0.7, 1.15)); this.onDrop?.(d.x, d.z); d.wait = r.range(2.2, 9); d.y = -9; } }
      R.d.position.set(d.x, d.wait > 0 ? -9 : d.y, d.z); R.d.updateMatrix(); R.m.setMatrixAt(i, R.d.matrix);
    });
    R.m.instanceMatrix.needsUpdate = true;

    // 鯉: 岸と桟橋を避けながら回遊し、ときどき水面を揺らす
    const F = this.fish;
    F.list.forEach((f, i) => {
      f.t += dt; const nx = f.x + Math.sin(f.a) * 1.1, nz = f.z + Math.cos(f.a) * 1.1, w = waterSD(nx, nz).pond;
      let turn = Math.sin(f.t * 0.6 + i) * 0.5;
      if (w > -2.0) { const cx = POND.x - f.x, cz = POND.z - f.z, want = Math.atan2(cx, cz), da = Math.atan2(Math.sin(want - f.a), Math.cos(want - f.a)); turn = Math.sign(da) * 1.7; }
      const pd = Math.hypot(f.x - player.pos.x, f.z - player.pos.z), sp = f.v * (pd < 1.8 ? 2.2 : 1);
      f.turn += (turn - f.turn) * Math.min(1, dt * 2.5); f.a += f.turn * dt; f.x += Math.sin(f.a) * sp * dt; f.z += Math.cos(f.a) * sp * dt;
      const y = Math.max(f.y + Math.sin(f.t * 0.35 + i * 2) * 0.16, T.height(f.x, f.z) + 0.12);
      if (y > -0.22 && r() < dt * 0.35) water.ripple(f.x, f.z, 0.45);
      F.d.position.set(f.x, Math.min(y, -0.1), f.z); F.d.rotation.set(0, f.a, -f.turn * 0.18); F.d.scale.setScalar(f.s); F.d.updateMatrix(); F.m.setMatrixAt(i, F.d.matrix);
    });
    F.m.instanceMatrix.needsUpdate = true;

    // うさぎ: 気ままに跳ね、近づくとこちらを向く
    for (const b of this.bunnies) {
      const px = player.pos.x - b.x, pz = player.pos.z - b.z, pd = Math.hypot(px, pz);
      if (b.hop > 0) {
        b.hop = Math.max(0, b.hop - dt * 2.7); const u = 1 - b.hop, sp = 1.15 * b.s, nx = b.x + Math.sin(b.a) * sp * dt * 1.3, nz = b.z + Math.cos(b.a) * sp * dt * 1.3, p = { x: nx, z: nz };
        this.w.resolve(p, 0.2, T.height(nx, nz)); if (T.height(p.x, p.z) > 0.3) { b.x = p.x; b.z = p.z; } b.y = Math.sin(u * PI) * 0.24 * b.s;
        if (!b.hop && b.n-- > 0) b.hop = 1;
      } else {
        b.y = 0; b.wait -= dt;
        if (pd < 3.2) { const da = Math.atan2(px, pz) - b.a; b.a += Math.atan2(Math.sin(da), Math.cos(da)) * Math.min(1, dt * 3); if (pd < 0.9) { b.a = Math.atan2(-px, -pz); b.hop = 1; b.n = 2; } }
        else if (b.wait <= 0) { const home = Math.hypot(b.hx - b.x, b.hz - b.z); b.a = home > (b.glow ? 0.8 : 2.6) ? Math.atan2(b.hx - b.x, b.hz - b.z) : b.a + r.range(-1.6, 1.6); b.hop = 1; b.n = b.glow ? 0 : Math.floor(r() * 3); b.wait = r.range(2, 7); }
      }
      const st = b.y / (0.24 * b.s), br = Math.sin(t * 3 + b.hx) * 0.012;
      b.g.position.set(b.x, T.height(b.x, b.z) + b.y, b.z); b.g.rotation.y = b.a; b.g.scale.set(b.s * (1 - st * 0.07 + br), b.s * (1 + st * 0.12 - br), b.s * (1 + st * 0.06)); b.g.rotation.x = b.hop > 0 ? (b.hop - 0.5) * -0.45 * -1 : 0;
      if (b.halo) { b.halo.p.set(b.x, b.g.position.y + 0.42, b.z); const i = this.halos.indexOf(b.halo); this.haloAttr.setXYZ(i, b.halo.p.x, b.halo.p.y, b.halo.p.z); this.haloAttr.needsUpdate = true; }
    }

    for (const s of this.vil.spin) s.g.rotateZ(s.speed * dt);
    for (const [b, k] of [[this.vil.boat, 0], [this.vil.boat2, 2]]) { b.position.y = -0.10 + Math.sin(t * 0.9 + k) * 0.025; b.rotation.set(Math.sin(t * 0.7 + k) * 0.022, 0.12 + Math.sin(t * 0.21 + k) * 0.07, Math.sin(t * 1.1 + k) * 0.035); }
  }
}

/** 看板の文字 */
export function makeSigns(scene, signs) {
  for (const s of signs) {
    const px = 220, c = document.createElement('canvas'); c.width = Math.round(s.w * px); c.height = Math.round(s.h * px);
    const g = c.getContext('2d'), W = c.width, H = c.height;
    g.fillStyle = s.bg || '#f3e6c8'; g.fillRect(0, 0, W, H);
    g.fillStyle = s.fg || '#6b3b28'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const L = s.text.split('\n'), F = '"Kiwi Maru", "Hiragino Maru Gothic ProN", "Yu Gothic", serif';
    L.forEach((t, i) => { let q = L.length > 1 ? (i ? H * 0.115 : H * 0.18) : H * 0.62; g.font = `500 ${q}px ${F}`; const m = g.measureText(t).width; if (m > W * 0.92) g.font = `500 ${q * W * 0.92 / m}px ${F}`; g.fillText(t, W / 2, L.length > 1 ? (i ? H * (0.24 + i * 0.165) : H * 0.18) : H * 0.53); });
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), village(new THREE.MeshLambertMaterial({ map: tx }), {}));
    m.position.copy(s.p); m.quaternion.copy(s.q); m.receiveShadow = true; m.layers.enable(1); scene.add(m);
  }
}
