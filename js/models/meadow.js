// ひと株ずつ別のシルエットにする。葉、花弁、花芯もすべて厚みや反りを持った立体。
import * as T from '../../vendor/three/three.module.min.js';
import { Kit } from '../kit.js';
import { rng } from '../rand.js';
import { TAU, vec, up, shade, tint, stem, bead, blade, leaf, put, surface } from './form.js';

const greens = ['#769849', '#9cae55', '#b6bb5e', '#739b63', '#92b264'];
const darks = ['#37583a', '#3f6244', '#516631', '#486039'];

// 曲線を描くイネ科の葉。近くでは折り目を入れ、遠くは外形だけ残す。
export function grass(k, seed = 1, simple = false, dry = false) {
  const r = rng(seed);
  for (let i = 0; i < (simple ? 5 : 8); i++) {
    const a = (i + r() * 0.7) * 2.4, l = r.range(0.095, 0.245), spread = r.range(0.22, 0.85);
    const h = l * (1.1 - 0.66 * spread), d = spread * l * 0.76, x = r.range(-0.052, 0.052), z = r.range(-0.052, 0.052);
    const w = r.range(0.008, 0.016), top = dry ? '#f4ce7e' : r.pick(greens), btm = dry ? '#8e6638' : r.pick(darks);
    const dir = vec(Math.cos(a), 0, Math.sin(a)), side = vec(-dir.z, 0, dir.x);
    const twist = r.range(-0.9, 0.9), steps = simple ? 2 : 5;
    const g = surface(simple ? 1 : 2, steps, (u, t) => {
      const e = 2 * u - 1, width = w * (1.05 - t * t);
      const p = vec(x, -0.025 + t * h + Math.sin(Math.PI * t) * d * 0.31, z)
        .addScaledVector(dir, d * t * t + (e * twist * t - e * e * 0.34) * width)
        .addScaledVector(side, e * width);
      return [p, tint(btm, top, t).multiplyScalar((0.36 + t * 0.75) * (e ? 1 - 0.17 * e : 1.18))];
    });
    put(k, g, 'petal');
  }
}

export function clover(k, seed, simple = false) {
  const r = rng(seed);
  for (let i = 0; i < (simple ? 2 : 4); i++) {
    const a = r() * TAU, h = r.range(0.058, 0.127), d = r.range(0.02, 0.109);
    const x = d * Math.cos(a), z = d * Math.sin(a);
    stem(k, [[x * 0.5, -0.018, z * 0.5, 0.0026], [x, h, z, 0.0018]], '#68813b', 'petal', { n: 1, sides: 3 });
    const base = r.pick(['#568252', '#497548', '#71914a']), size = r.range(0.032, 0.046);
    for (let j = 0; j < 3; j++) {
      leaf(k, [x,h,z], a + j * TAU / 3, size, r.range(-0.009, 0.018), 0.007, size * 0.43, null, null, {
        n: simple ? 3 : 7, round: !simple, cup: 0.29, twist: r.range(-0.15, 0.15),
        shape: t => Math.sin(Math.PI * t ** 1.47) ** 0.46,
        paint: (t,e) => tint(base, '#d0df8c', (Math.abs(t - 0.5 - Math.abs(e)/6) < 0.07 ? 0.41 : 0.12 * t))
          .multiplyScalar(0.86 + t * 0.19 + 0.10 * e),
      });
    }
  }
}

// 野の穂。茎に沿って、籾を左右交互に並べる。
export function oat(k, seed, simple = false) {
  const r = rng(seed);
  for (let j = 0; j < (simple ? 1 : 3); j++) {
    const h = r.range(0.26, 0.46), a = j * 2.4 + r(), x = Math.cos(a) * 0.11, z = Math.sin(a) * 0.11;
    const path = t => [x * t * t, t * h, z * t * t];
    stem(k, [[0,-0.015,0,0.0036],[...path(0.55),0.0027],[...path(1),0.001]], '#73813d', 'petal', { n: 4, sides: 4, tip: '#e2c478' });
    for (let i = 0; i < (simple ? 5 : 9); i++) {
      const t = 0.70 + i * (simple ? 0.06 : 0.032), b = i * 2.4 + a;
      leaf(k, path(t), b, 0.017, 0.036, 0.003, 0.005, '#a28946', r.pick(['#f7e6ac','#efc76c','#e3b556']), { n: 3, cup: 0.6 });
    }
    leaf(k, path(0.3), a + 1.5, 0.08, 0.081, 0.036, 0.012, '#608246', '#a3a751', { n: 4 });
  }
}

const FLOWER = {
  daisy: { petals: 13, core: '#de8125', tip: '#fff9df', base: '#eab674' },
  gold:  { petals: 8, core: '#ae5522', tip: '#ffcb3c', base: '#ec7025' },
  blush: { petals: 8, core: '#e78731', tip: '#ffad93', base: '#b83e43' },
};

// 先端の傾きと茎のしなりを別々に決める。中心から花弁の付け根が離れない。
export function flower(k, kind, seed, simple = false, h = 0.34) {
  const r = rng(seed), x = r.range(-0.045, 0.045), z = r.range(-0.035, 0.045);
  const a = r() * TAU;
  const path = t => [x * t + 0.022 * Math.sin(t * 4.8), h * t, z * t - 0.018 * Math.sin(t * 3.8)];
  const pts = [0,0.25,0.5,0.75,1].map(t => [...path(t), 0.005 - t * 0.0018]);
  pts[0][1] -= 0.02;
  stem(k, pts, '#4e723a', 'petal', { n: simple ? 4 : 9, sides: simple ? 3 : 5, tip: '#9aa748' });
  for (let j = 0; j < (simple ? 3 : 6); j++) {
    const t = 0.08 + j * (simple ? 0.19 : 0.106), L = (1 - t) * r.range(0.087,0.142);
    leaf(k, path(t), a + 2.38 * j, L, r.range(0.014,0.065), 0.028, L * 0.225, '#3c703f', r.pick(greens),
      { n: simple ? 3 : 7, ripple: 0.18, twist: r.range(-0.48,0.48), bend: 0.4 });
  }
  const ctr = vec(...path(1)), axis = vec(r.range(-0.52,0.52), r.range(0.51,1), r.range(0.28,0.82)).normalize();
  bloom(k, ctr, axis, kind, r, simple);
}

export function bloom(k, ctr, axis, kind, r, simple = false, paint) {
  const info = paint || FLOWER[kind], radius = r.range(0.05, 0.067), R = radius * 0.32;
  const right = vec().crossVectors(axis, vec(0,0,1)).normalize(), fwd = vec().crossVectors(right, axis);
  const v = a => right.clone().multiplyScalar(Math.cos(a)).addScaledVector(fwd, Math.sin(a));
  const ang = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(up, axis), 'YXZ').toArray();
  const count = info.petals - (simple && kind === 'daisy' ? 4 : 0);
  for (let i = 0; i < count; i++) {
    const a = (i + r() * 0.17) * TAU / count, d = v(a), w = v(a + Math.PI / 2);
    const L = radius * r.range(0.90, 1.08), lift = radius * r.range(-0.13,0.24) + (kind === 'daisy' ? 0 : 0.012);
    const mid = t => ctr.clone().addScaledVector(d, R * 0.29 + L * 0.95 * t)
      .addScaledVector(axis, lift * t * t + radius * (0.12 * Math.sin(t * Math.PI) - 0.04));
    const tip = shade(info.tip, r.range(0.92,1.10));
    blade(k, mid, w, axis, L * (kind === 'daisy' ? 0.2 : 0.36), info.base, tip, {
      n: simple ? 4 : 9, across: simple ? 2 : 4, round: true, cup: 0.23, twist: r.range(-0.17,0.17),
      shape: t => Math.sin(Math.PI * t ** 1.36) ** 0.39, vein: 0.052,
    });
  }
  bead(k, ctr.clone().addScaledVector(axis, -0.005).toArray(), [R, R * 0.54, R], '#618149', 'petal', ang, simple ? 5 : 9);
  bead(k, ctr.clone().addScaledVector(axis, 0.004).toArray(), [R, R * 0.70, R], info.core, 'petal', ang, simple ? 6 : 11);
  if (simple) return;
  for (let i = 0; i < 32; i++) {
    const q = Math.sqrt((i + 0.5) / 32) * 0.96;
    const p = ctr.clone().addScaledVector(v(i * 2.39996), q * R).addScaledVector(axis, R * 0.7 * Math.sqrt(1 - q * q) + 0.0042);
    bead(k, p.toArray(), R * r.range(0.128,0.18), r.pick(['#ffe07a','#f9ab2d','#ffce48']), 'petal', ang, 5);
  }
}

// 紫の小花を穂状に咲かせる
export function lavender(k, seed, simple = false) {
  const r = rng(seed);
  for (let j = 0; j < (simple ? 1 : 3); j++) {
    const a = j * 2.37 + r(), h = r.range(0.29,0.48), x = Math.cos(a) * 0.09, z = Math.sin(a) * 0.09;
    const path = t => [x * t, t * h, z * t];
    stem(k, [[0,-0.015,0,0.004],[...path(1),0.002]], '#668063', 'petal', { n: 2, sides: 4 });
    for (let i = 0; i < (simple ? 5 : 10); i++) {
      const t = i * (simple ? 0.10 : 0.05) + 0.10;
      leaf(k, path(t), a + i * 2.38, 0.07 * (1 - t), 0.064, 0.016, 0.0098, '#477064', '#94b682', { n: 3 });
    }
    for (let i = 0; i < (simple ? 10 : 20); i++) {
      const t = 0.68 + (simple ? i * 0.033 : i * 0.016), ang = a + i * 2.4, p = vec(...path(t)), size = (1 - t) * 0.022 + 0.009;
      p.x += size * Math.cos(ang) * 0.65; p.z += size * Math.sin(ang) * 0.65;
      const c = tint(r.pick(['#705595','#8464aa','#655999']), '#d4b6df', (t - 0.68) * 2.4);
      if (simple || t > 0.91) {
        bead(k, p.toArray(), [size * 0.68, size, size * 0.68], c, 'petal', [0.68,Math.PI / 2 - ang,0], simple ? 4 : 7);
        continue;
      }
      const bell = surface(10,4,(u,v) => {
        const w = u * TAU, tip = Math.cos(5*w);
        const R = size * (0.17 + 0.50*Math.sin(v*1.9) + (v===1? 0.24 + 0.16*tip : 0));
        return [vec(Math.sin(w)*R,size*(v*1.78-0.72+0.19*tip*v**3),Math.cos(w)*R),
          v===1 ? tint(c,'#edd5ff',0.48) : tint('#483277', c, v*1.34)];
      }, {loop:true});
      k.add(bell, ...p.toArray(),null,'petal',{j:0,r:[1.02,Math.PI/2-ang,0]});
      const st = p.addScaledVector(vec(Math.cos(ang),0.57,Math.sin(ang)),size*0.65);
      bead(k,st.toArray(),size*.24,'#eab55e','petal',null,5);
    }
  }
}

// ゲームと見本で同じ形を使い、遠景用は花芯・折り目の分割数だけ抑える。
export function tuft(kind, seed, simple = false) {
  const k = new Kit(seed);
  if (kind === 'grass' || kind === 'dry') grass(k, seed, simple, kind === 'dry');
  else if (kind === 'clover') clover(k, seed, simple);
  else if (kind === 'oat') oat(k, seed, simple);
  else if (kind === 'lavender') lavender(k, seed, simple);
  else flower(k, kind, seed, simple, 0.30 + (seed % 6) * 0.024);
  const { p, n, c, u, i } = k.buckets.petal;
  const g = new T.BufferGeometry();
  for (const [name, arr, size] of [['position',p,3],['normal',n,3],['color',c,3],['uv',u,2]]) {
    g.setAttribute(name, new T.Float32BufferAttribute(arr, size));
  }
  g.setIndex(i);
  return g;
}

