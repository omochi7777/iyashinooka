// 地面・草・花。地形の情報は 2 枚のデータテクスチャにも焼き、シェーダーと当たり判定で共有する
import * as THREE from '../vendor/three/three.module.min.js';
import { U, MAP_SIZE } from './env.js';
import { rng, fbm, smooth, clamp } from './rand.js';
import { PATHS, polyDist, waterSD, coastDist, rawHeight, goldenMask } from './layout.js';
import { village, COMMON, FOLIAGE_LIGHT, FOLIAGE_FRAG } from './materials.js';

const N = 257, STEP = MAP_SIZE / (N - 1), HALF = MAP_SIZE / 2;
const half = THREE.DataUtils.toHalfFloat;

export class Terrain {
  constructor() {
    this.h = new Float32Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) this.h[j * N + i] = rawHeight(i * STEP - HALF, j * STEP - HALF);
    this.stamps = []; // 建物や木の足元: 草を抜き、接地影を落とす
    this.lamps = [];
  }

  height(x, z) {
    const u = clamp((x + HALF) / STEP, 0, N - 1.001), v = clamp((z + HALF) / STEP, 0, N - 1.001);
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * N + i, h = this.h;
    return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + N] * (1 - a) + h[k + N + 1] * a) * b;
  }

  /** 円形の足元 */
  stamp(x, z, r, ao = 0.5, clear = 1, soft = 0.6) { this.stamps.push({ x, z, r, ao, clear, soft }); }
  /** 四角い足元 */
  stampBox(x, z, w, d, ry, ao = 0.55, clear = 1, soft = 0.8) { this.stamps.push({ x, z, w: w / 2, d: d / 2, c: Math.cos(ry), s: Math.sin(ry), ao, clear, soft }); }
  lamp(p, color, power = 1, radius = 3.2) { this.lamps.push({ p: p.clone(), color: new THREE.Color(color), power, radius }); }

  /** 村ができあがった後に、マップとメッシュを仕上げる */
  finish(scene) {
    const A = new Uint16Array(N * N * 4), B = new Uint16Array(N * N * 4);
    const ao = new Float32Array(N * N).fill(1), clear = new Float32Array(N * N);
    for (const s of this.stamps) {
      const R = (s.r ?? Math.hypot(s.w, s.d)) + s.soft * 2;
      const i0 = Math.max(0, Math.floor((s.x - R + HALF) / STEP)), i1 = Math.min(N - 1, Math.ceil((s.x + R + HALF) / STEP));
      const j0 = Math.max(0, Math.floor((s.z - R + HALF) / STEP)), j1 = Math.min(N - 1, Math.ceil((s.z + R + HALF) / STEP));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const dx = i * STEP - HALF - s.x, dz = j * STEP - HALF - s.z;
        let d;
        if (s.r !== undefined) d = Math.hypot(dx, dz) - s.r;
        else {
          const lx = Math.abs(dx * s.c - dz * s.s) - s.w, lz = Math.abs(dx * s.s + dz * s.c) - s.d;
          d = Math.hypot(Math.max(lx, 0), Math.max(lz, 0)) + Math.min(Math.max(lx, lz), 0);
        }
        const k = j * N + i;
        ao[k] *= 1 - s.ao * smooth(s.soft * 1.6, -0.1, d);
        clear[k] = Math.max(clear[k], s.clear * smooth(0.25, -0.15, d));
      }
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i, x = i * STEP - HALF, z = j * STEP - HALF, h = this.h[k];
      let path = 0;
      for (const p of PATHS) path = Math.max(path, smooth(p.w + 0.55, p.w - 0.35, polyDist(p.p, x, z)));
      const w = waterSD(x, z), e = coastDist(x, z);
      const inland = smooth(1.5, 0, w.sd);
      const near = Math.max(smooth(4.5, -0.5, w.sd), smooth(3, -1, e) * 0.6);
      const gx = this.h[k + (i < N - 1 ? 1 : 0)] - this.h[k - (i > 0 ? 1 : 0)], gz = this.h[k + (j < N - 1 ? N : 0)] - this.h[k - (j > 0 ? N : 0)];
      const slope = Math.hypot(gx, gz) / (2 * STEP);
      const beach = smooth(5.5, 2.5, e + (fbm(x * 0.3, z * 0.3, 2) - 0.5) * 3);
      let grass = smooth(0.09, 0.22, h) * (1 - path) * smooth(0.85, 0.5, slope) * (1 - clear[k]) * (1 - beach * 0.92);
      const fl = smooth(0.50, 0.66, fbm(x * 0.13 + 3, z * 0.13 + 8, 3)) * grass;
      A.set([half(h), half(path), half(goldenMask(x, z)), half(near)], k * 4);
      B.set([half(grass), half(ao[k]), half(fl), half(clamp(smooth(8, -6, e) * (1 - inland)))], k * 4);
    }
    const tex = d => {
      const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, THREE.HalfFloatType);
      t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
    };
    U.uMapA.value = tex(A); U.uMapB.value = tex(B);
    U.uLampMap.value = this.bakeLamps();
    scene.add(this.mesh());
    // 沖の海底。浅い角度で水面をのぞいたとき、地形の外側が抜けて見えないようにする
    const deep = new THREE.Mesh(new THREE.CircleGeometry(700, 48).rotateX(-Math.PI / 2), village(new THREE.MeshLambertMaterial({ color: 0x1c3a44 })));
    deep.position.y = -4.75; deep.name = 'deep'; scene.add(deep);
  }

  /** 街灯のあかりを地図に焼く。灯りの数が増えても重くならない */
  bakeLamps(n = 192) {
    const d = new Uint16Array(n * n * 4), f = new Float32Array(n * n * 3), st = MAP_SIZE / n;
    for (const l of this.lamps) {
      const R = l.radius * 4.2;
      for (let j = Math.max(0, Math.floor((l.p.z - R + HALF) / st)); j < Math.min(n, (l.p.z + R + HALF) / st); j++)
        for (let i = Math.max(0, Math.floor((l.p.x - R + HALF) / st)); i < Math.min(n, (l.p.x + R + HALF) / st); i++) {
          const dx = (i + 0.5) * st - HALF - l.p.x, dz = (j + 0.5) * st - HALF - l.p.z, q = Math.hypot(dx, dz);
          const e = l.power / (1 + (q / l.radius * 1.5) ** 2) ** 1.5 * smooth(R, R * 0.25, q);
          const k = (j * n + i) * 3; f[k] += l.color.r * e; f[k + 1] += l.color.g * e; f[k + 2] += l.color.b * e;
        }
    }
    for (let i = 0; i < n * n; i++) { for (let c = 0; c < 3; c++) d[i * 4 + c] = half(f[i * 3 + c]); d[i * 4 + 3] = half(1); }
    const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat, THREE.HalfFloatType);
    t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
  }

  mesh() {
    const pos = new Float32Array(N * N * 3), nor = new Float32Array(N * N * 3), idx = [];
    const H = (i, j) => this.h[clamp(j, 0, N - 1) * N + clamp(i, 0, N - 1)];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = (j * N + i) * 3;
      pos[k] = i * STEP - HALF; pos[k + 1] = H(i, j); pos[k + 2] = j * STEP - HALF;
      const nx = H(i - 1, j) - H(i + 1, j), nz = H(i, j - 1) - H(i, j + 1), ny = 2 * STEP, l = Math.hypot(nx, ny, nz);
      nor[k] = nx / l; nor[k + 1] = ny / l; nor[k + 2] = nz / l;
      if (i < N - 1 && j < N - 1 && Math.max(H(i, j), H(i + 1, j), H(i, j + 1), H(i + 1, j + 1)) > -4.6) {
        const a = j * N + i, b = a + 1, c = a + N, e = c + 1;
        (i + j) & 1 ? idx.push(a, c, b, b, c, e) : idx.push(a, c, e, a, e, b);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(N * N * 2), 2));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, village(new THREE.MeshLambertMaterial({ color: 0xffffff }), { frag: GROUND, transl: 0.05 }));
    m.receiveShadow = true; m.castShadow = true; m.layers.enable(1); m.name = 'terrain';
    return m;
  }
}

const GROUND = /* glsl */`
{
  vec2 p = vWPos.xz;
  float under = SAT(-vWPos.y * 1.6);
  // 水ごしに見る底は、波でゆらゆら歪む
  if (under > 0.0) p += (texture2D(uWave, p * 0.09 + uTime * vec2(0.011, 0.008)).xy - 0.5) * under * 0.62;
  vec4 A = texture2D(uMapA, mapUV(vWPos.xz)), B = texture2D(uMapB, mapUV(vWPos.xz));
  vec4 n1 = texture2D(uNoise, p * 0.027), n2 = texture2D(uNoise, p * 0.17 + 0.3), n3 = texture2D(uNoise, p * 0.9);
  float h = vWPos.y;
  vec3 grass = mix(vec3(0.082, 0.138, 0.026), vec3(0.200, 0.232, 0.046), smoothstep(0.3, 0.7, n1.r));
  grass *= 0.62 + 0.42 * n2.r + 0.36 * n3.a;
  vec3 gold = mix(vec3(0.40, 0.235, 0.050), vec3(0.56, 0.37, 0.10), n2.r) * (0.62 + 0.5 * n3.a);
  grass = mix(grass, gold, A.b);
  vec3 dirt = mix(vec3(0.33, 0.205, 0.105), vec3(0.50, 0.35, 0.20), n2.r) * (0.70 + 0.45 * n3.a);
  float peb = smoothstep(0.62, 0.80, n3.b);
  dirt = mix(dirt, vec3(0.52, 0.47, 0.40), peb * 0.65);
  vec3 sand = mix(vec3(0.60, 0.46, 0.28), vec3(0.74, 0.61, 0.42), n2.r) * (0.80 + 0.28 * n3.a);
  // 水底の小石。大小 2 種を混ぜ、砂地と交互に現れる
  float s1 = texture2D(uNoise, p * 0.155).b, s2 = texture2D(uNoise, p * 0.36 + 0.21).b;
  float cob = mix(s1, s2, smoothstep(0.40, 0.55, texture2D(uNoise, p * 0.05 + 0.5).r));
  vec3 cobC = mix(vec3(0.17, 0.155, 0.14), vec3(0.72, 0.62, 0.48), cob) * mix(vec3(0.86, 0.98, 1.08), vec3(1.10, 0.98, 0.84), n1.r);
  vec3 bed = mix(sand * 0.80, cobC, smoothstep(0.38, 0.56, n2.r) * 0.92);

  float path = smoothstep(0.34, 0.60, A.g + (n2.r - 0.5) * 0.45 + (n3.a - 0.5) * 0.12);
  float g = smoothstep(0.30, 0.62, B.r + (n2.r - 0.5) * 0.5);
  vec3 c = mix(mix(dirt, sand, smoothstep(0.55, 0.12, h) ), grass, g);
  c = mix(c, dirt, path * smoothstep(0.05, 0.3, h));
  float slope = 1.0 - wn.y;
  c = mix(c, vec3(0.26, 0.17, 0.10) * (0.6 + 0.7 * n2.r), smoothstep(0.16, 0.30, slope) * step(0.0, h) * (1.0 - path));
  c = mix(c, bed, smoothstep(0.06, -0.18, h));
  float wet = smoothstep(0.16 + 0.05 * n2.r, 0.02, h);
  c *= mix(1.0, 0.62, wet * (1.0 - under));
  diffuseColor.rgb = c * mix(0.35, 1.0, B.g);
  // 足の下のやわらかい陰。二組の向きと体の長さを地面へ渡す。
  for(int i=0;i<2;i++){
    vec4 feet=uWalkerFeet[i];
    vec2 d=vWPos.xz-feet.xy;
    float across=dot(d,vec2(feet.w,-feet.z)), len=dot(feet.zw,feet.zw);
    diffuseColor.rgb*=1.-.53*exp(-3.7*(dot(d,d)*len+2.4*across*across)/(len*len));
  }
  // 狼の角灯が揺れるたびに、道の上の光も動く。
  vec3 lampDelta=uWalkerLamp.xyz-vWPos;
  emis+=diffuseColor.rgb*vec3(1.5,.79,.19)*uWalkerLamp.w*exp(-1.75*dot(lampDelta,lampDelta));
  det = h < 0.0 ? cob * 0.006 : (peb * 0.004 + n3.r * 0.010) * (1.0 - g);
}`;

// ---- 草と花 ------------------------------------------------------------------
// 決まった数の株をカメラの周りだけに敷き詰め、歩くとタイル状に回り込ませる

const WRAP = /* glsl */`
uniform float uTile; uniform vec2 uCenter; uniform vec3 uFeet;
attribute vec4 aSeed;
vec2 place() { return aSeed.xy * uTile + uTile * floor((uCenter - aSeed.xy * uTile) / uTile + 0.5); }
float edgeFade(vec2 p) { vec2 q = abs(p - uCenter) / (uTile * 0.5); return 1.0 - smoothstep(0.72, 0.98, max(q.x, q.y)); }
`;

export class Meadow {
  constructor(scene, { count, tile, blades, flowers, makeLayers }) {
    this.tile = tile;
    this.u = { ...U, uTile: { value: tile }, uCenter: { value: new THREE.Vector2() }, uFeet: { value: new THREE.Vector3() } };
    if (makeLayers) {
      this.layers = makeLayers(this, { count, flowers });
      scene.add(...this.layers);
      return;
    }
    const r = rng(99);

    // 草の株
    const pos = [], bl = [], idx = [];
    for (let b = 0; b < blades; b++) {
      const a = r() * 6.283, rad = 0.04 + r() * 0.13, lean = 0.15 + r() * 0.5, h = 0.6 + r() * 0.5, w = 0.011 + r() * 0.008;
      const o = pos.length / 3, cx = Math.cos(a) * rad, cz = Math.sin(a) * rad, tw = r() * 6.283, tx = Math.cos(tw), tz = Math.sin(tw);
      const lx = Math.cos(a) * lean * 0.2, lz = Math.sin(a) * lean * 0.2;
      const put = (s, t, wd) => { pos.push(cx + tx * wd * s + lx * t * t, t * h, cz + tz * wd * s + lz * t * t); bl.push(t, r.range(-1, 1) * 0 + b / blades); };
      put(-1, 0, w); put(1, 0, w); put(-1, 0.55, w * 0.8); put(1, 0.55, w * 0.8); put(0, 1, 0);
      idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4);
    }
    this.grass = this.layer(pos, bl, idx, count, r, /* glsl */`
      attribute vec2 aBlade; varying vec3 vCol; varying vec3 vW;
      void main() {
        vec2 p = place();
        vec4 A = texture2D(uMapA, mapUV(p)), B = texture2D(uMapB, mapUV(p));
        float dens = B.r;
        float k = step(aSeed.z * 0.85 + 0.06, dens) * edgeFade(p);
        vec4 n = texture2D(uNoise, p * 0.027), n2 = texture2D(uNoise, p * 0.11);
        float tall = mix(0.13, 0.34, smoothstep(0.35, 0.72, n2.r)) * (0.75 + 0.5 * aSeed.w);
        tall = mix(tall, 0.42 + 0.2 * aSeed.w, A.b);
        tall *= mix(0.55, 1.0, smoothstep(0.1, 0.8, dens));
        float ca = cos(aSeed.w * 40.0), sa = sin(aSeed.w * 40.0);
        vec3 q = position; q.xz = mat2(ca, sa, -sa, ca) * q.xz;
        float t = aBlade.x;
        vec3 wp = vec3(p.x + q.x * (0.8 + tall), A.r + q.y * tall * k - 0.015, p.y + q.z * (0.8 + tall));
        wp.x += (1.0 - k) * 0.0;
        vec2 w = windAt(p) * t * t * tall * 0.85;
        vec2 away = wp.xz - uFeet.xz; float fd = length(away);
        float push = smoothstep(0.75, 0.1, fd) * smoothstep(0.9, 0.2, abs(wp.y - uFeet.y)) * t;
        w += away / max(fd, 0.05) * push * 0.22; wp.y -= push * tall * 0.55;
        wp.xz += w; wp.y -= dot(w, w) * 0.8;
        vec3 N = normalize(vec3(w.x * 0.8 + (q.x) * 0.9, 1.0, w.y * 0.8 + q.z * 0.9));
        vec3 alb = mix(vec3(0.082, 0.138, 0.026), vec3(0.200, 0.232, 0.046), smoothstep(0.3, 0.7, n.r));
        alb = mix(alb, mix(vec3(0.44, 0.26, 0.055), vec3(0.62, 0.42, 0.12), aSeed.w), A.b);
        alb *= mix(0.52, 1.42, t) * (0.82 + 0.36 * aBlade.y) * B.g;
        alb = mix(alb, alb * vec3(1.35, 1.15, 0.7), t * aSeed.w * 0.55);
        vCol = foliageLight(wp, N, alb, 0.62 * t, mix(0.55, 1.0, t));
        vW = wp;
        gl_Position = k < 0.02 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }`);
    scene.add(this.grass);

    // 花: 茎 + 5 枚の花びら + 芯
    const fp = [], fb = [], fi = [];
    const quad = (a, b, c, d, id) => { const o = fp.length / 3; for (const v of [a, b, c, d]) { fp.push(...v); fb.push(v[1], id); } fi.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    quad([-0.006, 0, 0], [0.006, 0, 0], [0.004, 1, 0], [-0.004, 1, 0], 0);
    quad([0, 0, -0.006], [0, 0, 0.006], [0, 1, 0.004], [0, 1, -0.004], 0);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * 6.283, c = Math.cos(a), s = Math.sin(a), R = 0.052, W = 0.021;
      quad([c * 0.008, 1, s * 0.008], [c * R * 0.65 - s * W, 1.02, s * R * 0.65 + c * W], [c * R, 1.03, s * R], [c * R * 0.65 + s * W, 1.02, s * R * 0.65 - c * W], 1);
    }
    for (let i = 0; i < 3; i++) {
      const p = k => { const a = (i * 2 + k) / 6 * 6.283; return [Math.cos(a) * 0.017, 1.035, Math.sin(a) * 0.017]; };
      quad([0, 1.05, 0], p(0), p(1), p(2), 2);
    }
    this.flowers = this.layer(fp, fb, fi, flowers, r, /* glsl */`
      attribute vec2 aBlade; varying vec3 vCol; varying vec3 vW;
      void main() {
        vec2 p = place();
        vec4 A = texture2D(uMapA, mapUV(p)), B = texture2D(uMapB, mapUV(p));
        float k = step(aSeed.z * 0.9 + 0.03, max(B.b, B.r * 0.10) * (1.0 - A.b * 0.8)) * edgeFade(p);
        float kind = texture2D(uNoise, p * 0.021 + 0.4).r + (aSeed.w - 0.5) * 0.16;
        float hgt = 0.20 + 0.20 * aSeed.w, big = 0.75 + 0.6 * fract(aSeed.w * 7.3);
        float head = step(0.5, aBlade.y);
        vec3 q = position;
        float ca = cos(aSeed.w * 90.0), sa = sin(aSeed.w * 90.0);
        q.xz = mat2(ca, sa, -sa, ca) * q.xz * mix(1.0, big, head);
        float tilt = (fract(aSeed.w * 13.7) - 0.3) * 0.9; // 花の顔は少しだけ手前に傾く
        q.y = mix(q.y * hgt, hgt + (q.y - 1.0) * big + q.x * tilt * head, head);
        vec3 wp = vec3(p.x + q.x, A.r + q.y * k, p.y + q.z);
        vec2 w = windAt(p) * aBlade.x * hgt * 0.5;
        vec2 away = wp.xz - uFeet.xz; float fd = length(away);
        w += away / max(fd, 0.05) * smoothstep(0.6, 0.1, fd) * aBlade.x * 0.16 * step(abs(wp.y - uFeet.y), 1.0);
        wp.xz += w;
        vec3 petal = kind < 0.42 ? vec3(0.86, 0.84, 0.78) : kind < 0.50 ? vec3(0.86, 0.50, 0.56) : kind < 0.57 ? vec3(0.34, 0.36, 0.82) : vec3(0.88, 0.60, 0.10);
        if (fract(aSeed.w * 31.0) > 0.72) petal = vec3(0.86, 0.84, 0.78);
        vec3 alb = aBlade.y < 0.5 ? vec3(0.13, 0.22, 0.04) : aBlade.y < 1.5 ? petal : vec3(0.85, 0.52, 0.06);
        vec3 N = normalize(vec3(tilt * -head, 1.0, 0.15));
        vCol = foliageLight(wp, N, alb, 0.55, 0.95); vW = wp;
        gl_Position = k < 0.02 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }`);
    scene.add(this.flowers);
    this.layers = [this.grass, this.flowers];
  }

  layer(pos, bl, idx, count, r, main) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aBlade', new THREE.Float32BufferAttribute(bl, 2));
    g.setIndex(idx);
    return this.instances(g, count, r, main);
  }

  instances(shape, count, r, main) {
    const g = new THREE.InstancedBufferGeometry();
    g.setIndex(shape.index);
    for (const [name, attr] of Object.entries(shape.attributes)) g.setAttribute(name, attr);
    const s = new Float32Array(count * 4);
    for (let i = 0; i < count * 4; i++) s[i] = r();
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(s, 4));
    g.instanceCount = count;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.u, side: THREE.DoubleSide,
      vertexShader: `precision highp sampler3D;\n${COMMON}${FOLIAGE_LIGHT}${WRAP}${main}`,
      fragmentShader: FOLIAGE_FRAG,
    }));
    m.frustumCulled = false;
    return m;
  }

  update(pos, yaw) {
    // 見ている方向に寄せて、背中側の無駄な草を減らす
    const k = this.tile * 0.34;
    this.u.uCenter.value.set(pos.x - Math.sin(yaw) * k, pos.z - Math.cos(yaw) * k);
    this.u.uFeet.value.copy(pos);
  }
}
