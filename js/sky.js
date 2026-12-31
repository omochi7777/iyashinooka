// 空のドーム、粘土の雲、遠くの島影
import * as THREE from '../vendor/three/three.module.min.js';
import { U } from './env.js';
import { COMMON } from './materials.js';
import { rng } from './rand.js';
import { blob, Kit } from './kit.js';

export function makeSky(scene) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false, depthTest: true,
    vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position * 400.0, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `precision highp float; precision highp sampler3D;
      ${COMMON}
      varying vec3 vD;
      float hash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      void main() {
        vec3 d = normalize(vD);
        vec3 c = skyColor(vec3(d.x, max(d.y, 0.0) + 0.015, d.z));
        // 筆で刷いたような薄い雲
        vec2 q = d.xz / (max(d.y, 0.0) + 0.22);
        float n = texture2D(uNoise, q * 0.055 + uTime * 0.0006).r * 0.62 + texture2D(uNoise, q * vec2(0.13, 0.21) - uTime * 0.0009).r * 0.38;
        float cl = smoothstep(0.50, 0.78, n) * smoothstep(0.02, 0.26, d.y);
        float s = max(dot(d, uSunDir), 0.0);
        c = mix(c, uSkyHor * 0.92 + uSunCol * 0.16 + uSunGlow * pow(s, 6.0) * 0.8, cl * 0.42);
        // 太陽・月
        float night = uStars;
        float disc = smoothstep(0.99962 - night * 0.0007, 0.99980 - night * 0.0007, s);
        vec3 moon = vec3(1.5, 1.45, 1.25) * (0.78 + 0.3 * texture2D(uNoise, d.xy * 3.0).r);
        c += disc * mix(uSunCol * 9.0, moon * 1.5, smoothstep(0.0, 0.3, night)) * step(0.0, d.y);
        // 星
        if (night > 0.01) {
          float R = 62.0, row = floor(asin(clamp(d.y, 0.0, 1.0)) * R), n = max(3.0, floor(cos((row + 0.5) / R) * 6.28318 * R));
          float u = (atan(d.z, d.x) / 6.28318 + 0.5) * n; vec2 id = vec2(floor(u), row);
          float h = hash(vec3(id, 1.7));
          vec2 o = vec2(fract(u), fract(asin(clamp(d.y, 0.0, 1.0)) * R)) - 0.5 - (vec2(hash(vec3(id, 5.1)), hash(vec3(id, 9.3))) - 0.5) * 0.7;
          float big = pow(fract(h * 57.0), 3.0);
          float tw = 0.65 + 0.35 * sin(uTime * (1.0 + h * 3.0) + h * 60.0);
          float st = (smoothstep(0.05 + 0.05 * big, 0.0, length(o)) * 1.6 + pow(max(0.0, 1.0 - length(o) * 5.0), 3.0) * 0.4 * big) * step(0.90, h) * tw * (0.30 + 3.4 * big);
          c += st * night * smoothstep(0.03, 0.3, d.y) * vec3(1.0, 0.94, 0.82) * (1.0 - cl);
        }
        gl_FragColor = vec4(c, 0.0); // alpha=0 は「空」の印。水面の太陽反射を遮蔽する判定に使う
      }`,
  }));
  m.frustumCulled = false; m.renderOrder = 10; m.layers.enable(1); m.name = 'sky';
  m.layers.enable(2); scene.add(m);
  return m;
}

/** 粘土をこねたような立体の雲。しずくを糸で吊るす */
export function makeClouds(scene, mats) {
  const r = rng(404), group = new THREE.Group(), list = [];
  const defs = [ // x, y, z, 大きさ, しずくの数
    [-3.5, 7.4, -1.5, 1.35, 0], [-6, 10.6, -24, 1.25, 7], [-20, 8.2, -20, 0.9, 4], [18, 11.5, -19, 1.5, 6],
    [30, 10, 10, 1.2, 5], [-27, 9.5, 6, 1.25, 5], [-33, 13, -24, 1.7, 0], [10, 13, 28, 1.6, 6], [-14, 12, 34, 1.4, 0], [38, 14, -30, 2.0, 0],
  ];
  for (const [x, y, z, s, drops] of defs) {
    const k = new Kit(Math.floor(r() * 1e6)), n = 5 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0 : i / (n - 1) - 0.5, rad = (0.62 + 0.75 * (1 - Math.abs(t * 1.7) ** 1.6)) * r.range(0.72, 1.0);
      k.add(blob(rad, 4, 0.06, r() * 60), t * 3.3, rad * 0.42 + r() * 0.15, r.range(-0.45, 0.45), '#f6f1e8', 'cloud', { j: 0.02 });
      if (r() > 0.45) k.add(blob(rad * 0.55, 3, 0.05, r() * 60), t * 3.3 + r.range(-0.4, 0.4), rad * 0.3, r.range(0.45, 0.8) * r.sign(), '#f4efe6', 'cloud', { j: 0.02 });
    }
    for (let i = 0; i < drops; i++) {
      const dx = r.range(-1.5, 1.5), dz = r.range(-0.4, 0.4), len = r.range(0.7, 2.0);
      k.beam([dx, 0.25, dz], [dx, -len, dz], 0.007, 0.007, '#efe7d6', 'cloth');
      const c = r.pick(['#7f8b4e', '#a58c4c', '#6f9aa3', '#8a7b4a']);
      k.add(new THREE.SphereGeometry(0.075, 12, 9), dx, -len - 0.05, dz, c, 'clay', { s: [1, 1.25, 1] });
      k.add(new THREE.ConeGeometry(0.052, 0.14, 12), dx, -len + 0.075, dz, c, 'clay');
    }
    const g = k.build(mats, 'cloud'); g.traverse(o => { o.receiveShadow = false; });
    g.position.set(x, y, z); g.scale.setScalar(s); g.rotation.y = r.range(-0.5, 0.5);
    group.add(g); list.push({ g, x, y, z, ph: r() * 6.28 });
  }
  scene.add(group);
  return {
    rain: list[0].g,
    update(t) {
      for (const c of list) {
        c.g.position.set(c.x + Math.sin(t * 0.045 + c.ph) * 0.9, c.y + Math.sin(t * 0.32 + c.ph) * 0.13, c.z + Math.cos(t * 0.037 + c.ph) * 0.7);
        c.g.rotation.z = Math.sin(t * 0.27 + c.ph * 2) * 0.018;
      }
    },
  };
}

/** 沖に浮かぶ小島のシルエット。霧に溶けて奥行きを作る */
export function makeFarIslands(scene, mats) {
  const k = new Kit(88), r = rng(88);
  for (let i = 0; i < 11; i++) {
    const a = i / 11 * 6.283 + r.range(-0.15, 0.15), d = r.range(125, 210), s = r.range(9, 21);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    k.add(blob(1, 4, 0.3, r() * 90), x, -s * 0.12, z, '#7d9668', 'felt', { s: [s * r.range(1.3, 2.2), s * r.range(0.42, 0.8), s * 1.2], r: [0, r() * 6, 0] });
    for (let j = 0; j < 5; j++) {
      const q = r.range(-1, 1) * s, w = r.range(1.4, 2.6);
      k.add(new THREE.ConeGeometry(w, w * 3, 9), x + q, s * 0.42 + w, z + r.range(-0.4, 0.4) * s, '#5c7d5a', 'felt');
    }
  }
  const g = k.build(mats, 'far');
  g.traverse(o => { o.castShadow = false; o.receiveShadow = false; });
  scene.add(g);
}
