// 画像ファイルを使わず、質感・波・水底の光模様をすべて計算で作る
import * as THREE from '../vendor/three/three.module.min.js';
import { rng, fbm, vnoise } from './rand.js';

/** R:ゆるいムラ G:繊維(木目) B:粒(石・砂) A:細かいザラつき */
export function makeNoise(size = 256) {
  const d = new Uint8Array(size * size * 4);
  const r = rng(31);
  // 粒のための Worley ノイズ
  const CELLS = 20, pts = [];
  for (let i = 0; i < CELLS * CELLS; i++) pts.push([r(), r(), r()]);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size, i = (y * size + x) * 4;
      const cx = u * CELLS, cy = v * CELLS, ix = Math.floor(cx), iy = Math.floor(cy);
      let f1 = 9, f2 = 9, tone = 0;
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
        const p = pts[((iy + oy + CELLS) % CELLS) * CELLS + ((ix + ox + CELLS) % CELLS)];
        const dx = ix + ox + p[0] - cx, dy = iy + oy + p[1] - cy, dd = Math.sqrt(dx * dx + dy * dy);
        if (dd < f1) { f2 = f1; f1 = dd; tone = p[2]; } else if (dd < f2) f2 = dd;
      }
      const warp = fbm(u * 4, v * 4, 3, 4) * 2.2;
      const grain = vnoise(u * 5 + 3, (v * 40 + warp * 1.5), 40) * 0.6 + vnoise(u * 9, v * 110 + warp, 110) * 0.4;
      d[i] = fbm(u * 6, v * 6, 5, 6) * 255;
      d[i + 1] = grain * 255;
      d[i + 2] = Math.min(1, (f2 - f1) * 2.4 + 0.12) * (1 - 0.3 * f1 * f1) * (0.45 + 0.55 * tone) * 255; // 丸い小石。明るさは一粒ずつ違う
      d[i + 3] = (vnoise(u * 64, v * 64, 64) * 0.55 + r() * 0.45) * 255;
    }
  }
  return finish(new THREE.DataTexture(d, size, size, THREE.RGBAFormat));
}

function finish(t) {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/** 水面の法線。向きの違う波を重ねて継ぎ目なく作る (RG:傾き B:高さ) */
export function makeWaves(size = 256) {
  const r = rng(5), waves = [];
  for (let i = 0; i < 46; i++) {
    const k = 2 + Math.floor(r() ** 1.5 * 24), a = r() * Math.PI * 2;
    const kx = Math.round(Math.cos(a) * k), ky = Math.round(Math.sin(a) * k);
    const len = Math.hypot(kx, ky) || 1;
    waves.push([kx, ky, r() * 6.283, 1 / len ** 1.12]);
  }
  const d = new Uint8Array(size * size * 4), T = Math.PI * 2 / size;
  const gx = new Float32Array(size * size), gy = new Float32Array(size * size), hh = new Float32Array(size * size);
  let m = 0;
  for (const [kx, ky, ph, amp] of waves) {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const p = (kx * x + ky * y) * T + ph, c = Math.cos(p) * amp, i = y * size + x;
      gx[i] += kx * c; gy[i] += ky * c; hh[i] += Math.sin(p) * amp;
    }
  }
  for (let i = 0; i < gx.length; i++) m = Math.max(m, Math.abs(gx[i]), Math.abs(gy[i]));
  for (let i = 0; i < gx.length; i++) {
    d[i * 4] = (gx[i] / m * 0.5 + 0.5) * 255;
    d[i * 4 + 1] = (gy[i] / m * 0.5 + 0.5) * 255;
    d[i * 4 + 2] = Math.min(255, Math.max(0, hh[i] * 34 + 128));
    d[i * 4 + 3] = 255;
  }
  return finish(new THREE.DataTexture(d, size, size, THREE.RGBAFormat));
}

/**
 * 水底にゆらめく光の網(コースティクス)。
 * 波打つ水面で屈折した光の粒を実際に底へ落として集め、
 * 時間方向にもループする 3D テクスチャにする。
 */
export function makeCaustics(size = 128, frames = 24) {
  const r = rng(12), waves = [];
  for (let i = 0; i < 13; i++) {
    const k = 1 + Math.floor(r() * 4.6), a = r() * Math.PI * 2;
    const kx = Math.round(Math.cos(a) * k), ky = Math.round(Math.sin(a) * k);
    if (!kx && !ky) continue;
    waves.push([kx, ky, r() * 6.283, 1 / Math.hypot(kx, ky) ** 1.25, (1 + Math.floor(r() * 2)) * r.sign()]);
  }
  const out = new Uint8Array(size * size * frames), acc = new Float32Array(size * size);
  const T = Math.PI * 2, SUB = 2, N = size * SUB, K = 0.021;
  // sin/cos を座標ごとに前計算して高速化
  const tab = waves.map(([kx, ky]) => {
    const t = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      const a = kx * i / N * T, b = ky * i / N * T;
      t[i * 4] = Math.cos(a); t[i * 4 + 1] = Math.sin(a); t[i * 4 + 2] = Math.cos(b); t[i * 4 + 3] = Math.sin(b);
    }
    return t;
  });
  for (let f = 0; f < frames; f++) {
    acc.fill(0);
    const ph = waves.map(w => [Math.cos(w[2] + w[4] * f / frames * T), Math.sin(w[2] + w[4] * f / frames * T)]);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let dx = 0, dy = 0;
      for (let w = 0; w < waves.length; w++) {
        const t = tab[w], ca = t[x * 4], sa = t[x * 4 + 1], cb = t[y * 4 + 2], sb = t[y * 4 + 3];
        const c1 = ca * cb - sa * sb, s1 = sa * cb + ca * sb; // cos/sin(a+b)
        const g = (c1 * ph[w][0] - s1 * ph[w][1]) * waves[w][3];
        dx += waves[w][0] * g; dy += waves[w][1] * g;
      }
      const px = ((x / N - dx * K) % 1 + 1) % 1 * size, py = ((y / N - dy * K) % 1 + 1) % 1 * size;
      const ix = Math.floor(px), iy = Math.floor(py), fx = px - ix, fy = py - iy;
      const x0 = ix % size, x1 = (ix + 1) % size, y0 = (iy % size) * size, y1 = ((iy + 1) % size) * size;
      acc[y0 + x0] += (1 - fx) * (1 - fy); acc[y0 + x1] += fx * (1 - fy);
      acc[y1 + x0] += (1 - fx) * fy; acc[y1 + x1] += fx * fy;
    }
    const base = f * size * size, inv = 1 / (SUB * SUB);
    for (let i = 0; i < acc.length; i++) out[base + i] = Math.min(255, acc[i] * inv * 52); // 平均 ≒ 52
  }
  const t = new THREE.Data3DTexture(out, size, size, frames);
  t.format = THREE.RedFormat;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}
