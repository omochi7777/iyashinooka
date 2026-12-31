// 木・茂み・きのこ・水草
import * as THREE from '../vendor/three/three.module.min.js';
import { rng } from './rand.js';
import { leafMaterial } from './materials.js';
import { blob, lathe } from './kit.js';

/** 小さな葉をびっしり貼った、もこもこのかたまり(半径 1) */
function fluff(count, size, seed, shape = 'ball') {
  const r = rng(seed), pos = [], nor = [], leaf = [], idx = [];
  const v = () => new THREE.Vector3(), n = v(), c = v(), t = v(), b = v(), d = v(), p = v(), q = v();
  const order = Array.from({ length: count }, (_, i) => i); // 並びを混ぜ、先頭から何枚使っても全体を覆うようにする
  for (let i = count - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const surf = (i) => {
    if (shape === 'cone') {
      const u = 1 - Math.sqrt((i + r()) / count), a = i * 2.399963 + r() * 0.3; // 下ほど多く
      const tier = 1 - ((u * 5.5) % 1) * 0.24;
      const R = (1 - u) * 0.46 * tier + 0.012;
      c.set(Math.cos(a) * R, u, Math.sin(a) * R); n.set(Math.cos(a), 0.42, Math.sin(a)).normalize();
    } else {
      const y = 1 - 2 * (i + 0.5) / count, a = i * 2.399963 + r() * 0.4, s = Math.sqrt(1 - y * y);
      n.set(Math.cos(a) * s, y, Math.sin(a) * s).normalize();
      const k = shape === 'open' ? 0.45 + 0.6 * Math.cbrt(r()) : r.range(0.86, 1.06);
      c.copy(n).multiplyScalar(k * (1 + 0.07 * Math.sin(n.x * 5 + seed) * Math.sin(n.y * 4 + n.z * 5)));
    }
  };
  const core = [];
  for (let i = 0; i < count; i++) {
    surf(order[i]);
    t.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(n).normalize(); b.crossVectors(n, t);
    d.copy(t).addScaledVector(n, r.range(0.15, shape === 'open' ? 1.2 : 0.75)).normalize(); // 葉の伸びる向き
    if (shape === 'cone') d.y -= 0.35;
    const L = size * r.range(0.7, 1.25), W = L * r.range(0.3, 0.42), o = pos.length / 3, br = r();
    const pts = [p.copy(c).addScaledVector(d, -L * 0.4).clone(), p.copy(c).addScaledVector(b, W).addScaledVector(n, 0.12 * L).clone(), p.copy(c).addScaledVector(d, L * 0.6).clone(), p.copy(c).addScaledVector(b, -W).addScaledVector(n, 0.12 * L).clone()];
    for (const P of pts) {
      pos.push(P.x, P.y, P.z);
      q.copy(n).addScaledVector(t, (r() - 0.5) * 0.55).addScaledVector(b, (r() - 0.5) * 0.55).normalize();
      nor.push(q.x, q.y, q.z); leaf.push(c.x, c.y, c.z, br);
    }
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  // 透けすぎないための暗い芯
  if (shape !== 'open') {
    const g = shape === 'cone' ? new THREE.ConeGeometry(0.36, 0.9, 10, 1, true).translate(0, 0.45, 0) : new THREE.IcosahedronGeometry(0.84, 2);
    const o = pos.length / 3, P = g.attributes.position, Nn = g.attributes.normal;
    for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(Nn.getX(i), Nn.getY(i), Nn.getZ(i)); leaf.push(P.getX(i), P.getY(i), P.getZ(i), -0.45); }
    for (let i = 0; i < (g.index ? g.index.count : P.count); i++) core.push(o + (g.index ? g.index.getX(i) : i));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aLeaf', new THREE.Float32BufferAttribute(leaf, 4));
  g.setIndex(core.concat(idx));
  g.userData = { core: core.length, count };
  return g;
}

export class Flora {
  constructor(world, kit, density = 1) {
    this.w = world; this.k = kit; this.r = rng(2024);
    const n = c => Math.floor(c * density), z = 1 / Math.sqrt(density);
    this.protos = {
      small: { geo: fluff(n(300), 0.235 * z, 3), list: [] },
      ball: { geo: fluff(n(950), 0.135 * z, 4), list: [] },
      open: { geo: fluff(n(330), 0.24 * z, 5, 'open'), list: [] },
      cone: { geo: fluff(n(1100), 0.085 * z, 6, 'cone'), list: [] },
    };
  }

  puff(kind, x, y, z, sx, sy, sz, color) {
    const r = this.r, m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(kind === 'cone' ? 0 : r.range(-0.3, 0.3), r() * 6.28, kind === 'cone' ? 0 : r.range(-0.3, 0.3))), new THREE.Vector3(sx, sy, sz));
    const c = new THREE.Color(color), k = r.range(0.88, 1.1); c.multiplyScalar(k);
    this.protos[kind].list.push([m, c]);
  }

  ground(x, z) { return this.w.terrain.height(x, z); }

  bush(x, z, s, color = '#6f8f3a', n = 3) {
    const y = this.ground(x, z), r = this.r;
    for (let i = 0; i < n; i++) {
      const a = r() * 6.28, d = i ? s * r.range(0.45, 0.85) : 0, q = s * (i ? r.range(0.45, 0.75) : 1);
      this.puff(q > 0.6 ? 'ball' : 'small', x + Math.cos(a) * d, y + q * 0.62, z + Math.sin(a) * d, q, q * r.range(0.82, 0.98), q, color);
    }
    this.w.terrain.stamp(x, z, s * 1.0, 0.55, 0.9, 0.7);
    if (s > 0.45) this.w.solid(x, z, s * 0.85);
  }

  trunk(x, z, h, r0, color = '#7a5638') {
    const y = this.ground(x, z), r = this.r, lean = [r.range(-0.12, 0.12) * h * 0.4, r.range(-0.12, 0.12) * h * 0.4];
    const curve = new THREE.CatmullRomCurve3([[0, -0.15, 0], [lean[0] * 0.2, h * 0.33, lean[1] * 0.5], [lean[0] * 0.8, h * 0.7, lean[1] * 0.7], [lean[0], h, lean[1]]].map(p => new THREE.Vector3(...p)));
    const g = new THREE.TubeGeometry(curve, 10, 1, 9), P = g.attributes.position, U = g.attributes.uv;
    for (let i = 0; i <= 10; i++) { // 根元を太く、上を細く
      const t = i / 10, c = curve.getPointAt(t), R = r0 * (1 - 0.55 * t + 0.75 * Math.exp(-t * 9));
      for (let j = 0; j <= 9; j++) {
        const o = i * 10 + j, w = R * (1 + 0.14 * Math.sin(j * 2.1 + i * 0.6));
        P.setXYZ(o, c.x + (P.getX(o) - c.x) * w, c.y + (P.getY(o) - c.y) * w, c.z + (P.getZ(o) - c.z) * w);
        U.setXY(o, t * h * 0.8, j / 9 * 1.2);
      }
    }
    g.computeVertexNormals();
    this.k.add(g, x, y, z, color, this.w.models?'bark':'wood');
    this.w.models?.woodland.roots(this.k,x,y,z,h,r0,color);
    this.w.terrain.stamp(x, z, r0 * 2.2, 0.55, 0.8, 0.8);
    this.w.solid(x, z, r0 + 0.12);
    return [x + lean[0], y + h, z + lean[1]];
  }

  /** 丸いもこもこの木 */
  round(x, z, h, color = '#7d9c3f', s = 1) {
    const [tx, ty, tz] = this.trunk(x, z, h, 0.13 * s + 0.03), r = this.r, R = 0.95 * s;
    this.puff('ball', tx, ty + R * 0.55, tz, R, R * 0.95, R, color);
    const n = 4;
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.28 + r() * 0.8, q = R * r.range(0.5, 0.72);
      this.w.models?.woodland.limb(this.k,tx,ty,tz,a,R*.78,ty+.32*R,.089*s);
      this.puff('ball', tx + Math.cos(a) * R * 0.78, ty + R * r.range(0.1, 0.95), tz + Math.sin(a) * R * 0.78, q, q * 0.94, q, color);
    }
  }

  /** 黄葉の木。枝を広げ、葉がまばらで光が透ける */
  maple(x, z, h, color = '#e0a326', s = 1) {
    const [tx, ty, tz] = this.trunk(x, z, h, 0.15 * s, '#5d432e'), r = this.r;
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4 + r() * 0.5, e = r.range(0.15, 1.3), L = r.range(0.8, 1.35) * s;
      const b = [tx + Math.cos(a) * Math.cos(e) * L, ty + Math.sin(e) * L * 1.05 - 0.05, tz + Math.sin(a) * Math.cos(e) * L];
      this.k.tube([[tx, ty - 0.3 * s, tz], [(tx + b[0]) / 2, (ty + b[1]) / 2 + 0.05, (tz + b[2]) / 2], b], 0.03 * s, '#5d432e', 'wood', { n: 6, seg: 5 });
      const q = r.range(0.62, 0.92) * s;
      this.puff('open', ...b, q, q * 0.8, q, r.pick([color, color, '#efbd43', '#d08c1f']));
      if (r() > 0.4) this.puff('open', b[0] + r.range(-0.5, 0.5) * s, b[1] + r.range(-0.1, 0.5) * s, b[2] + r.range(-0.5, 0.5) * s, q * 0.75, q * 0.62, q * 0.75, color);
    }
    // 根元に積もる落ち葉
    for (let i = 0; i < 3; i++) { const lx = x + r.range(-1.2, 1.2), lz = z + r.range(-1.2, 1.2); this.puff('open', lx, this.ground(lx, lz) + 0.01, lz, 0.7, 0.045, 0.7, color); }
  }

  /** とんがり木(葉つき) */
  pine(x, z, h, color = '#4e7340') {
    const y = this.ground(x, z);
    this.k.cyl(x, y - 0.1, z, h * 0.035, h * 0.03, h * 0.2, '#6b4a30', 'wood');
    this.puff('cone', x, y + h * 0.1, z, h * 0.82, h * 0.92, h * 0.82, color);
    this.w.terrain.stamp(x, z, h * 0.2, 0.55, 0.9, 1.0); this.w.solid(x, z, h * 0.15 + 0.1);
  }

  /** 折り紙のような段々のもみの木 */
  fir(x, z, h, color = '#3d7a68') {
    const y = this.ground(x, z), r = this.r, tiers = 5, k = this.k;
    k.cyl(x, y - 0.1, z, h * 0.04, h * 0.035, h * 0.24, '#6b4a30', 'wood');
    for (let t = 0; t < tiers; t++) {
      const u = t / tiers, R = h * 0.27 * (1 - u * 0.78), y0 = y + h * (0.13 + u * 0.68), H = h * 0.34 * (1 - u * 0.28), seg = 9;
      const pos = [], a0 = r() * 6;
      this.w.models?.woodland.boughs(k,x,y0,z,h,t,R,H,a0,color);
      const pt = (i, rad, yy) => { const a = a0 + i / (seg * 2) * 6.283; return [Math.cos(a) * rad, yy, Math.sin(a) * rad]; };
      for (let i = 0; i < seg * 2; i++) {
        const o = j => (j % 2 ? pt(j, R * 0.84, H * 0.09) : pt(j, R, -H * 0.03));
        const m = j => pt(j, R * (j % 2 ? 0.34 : 0.42), H * 0.55), A = o(i), B = o((i + 1) % (seg * 2)), C = m(i), D = m((i + 1) % (seg * 2));
        pos.push(...A, ...C, ...B, ...B, ...C, ...D, ...C, 0, H, 0, ...D, ...A, ...B, 0, H * 0.12, 0);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
      const c0 = new THREE.Color(color), c1 = c0.clone().offsetHSL(0.01, -0.02, 0.07);
      k.add(g, x, y0, z, (px, py) => c0.clone().lerp(c1, Math.min(1, Math.max(0, 1 - py / H))), 'felt', { j: 0.05 });
    }
    this.w.terrain.stamp(x, z, h * 0.2, 0.6, 0.9, 1.0); this.w.solid(x, z, h * 0.16 + 0.1);
  }

  /** 毛糸玉のような橙色の木 */
  yarn(x, z, h, color = '#e08a2c', n = 4) {
    const [tx, ty, tz] = this.trunk(x, z, h, 0.09, '#6d4a2c'), r = this.r;
    for (let i = 0; i < n; i++) {
      const a = i * 2.3 + r(), R = r.range(0.34, 0.6) * (i ? 0.95 : 1.35), d = i ? 0.75 : 0;
      const seed=r()*40, cx=tx+Math.cos(a)*d, cy=ty+R*.6+(i?r.range(-.25,.6):.1), cz=tz+Math.sin(a)*d;
      const tint=r.pick([color,'#eaa23c','#d5772a']);
      this.k.add(blob(R,4,.05,seed),cx,cy,cz,tint,'felt');
      if(this.w.models){
        this.w.models.woodland.golden(this.k,cx,cy,cz,R,tint,seed);
        this.w.models.woodland.limb(this.k,tx,ty,tz,a,d,cy,.056);
        continue;
      }
      this.k.beam([tx, ty - 0.3, tz], [tx + Math.cos(a) * d, ty + R * 0.5, tz + Math.sin(a) * d], 0.05, 0.05, '#6d4a2c', 'wood', { round: true });
    }
  }

  /** きのこ */
  shroom(x, z, h, cap = '#d8432c', o = {}) {
    const y = this.ground(x, z) - 0.03, r = this.r, k = this.k, R = h * (o.w ?? 0.52), mat = o.glow ? 'shroom' : 'clay', lean = r.range(-0.1, 0.1);
    k.at(x, y, z, r() * 6.28, () => {
      if(this.w.models){
        const dots=Array.from({length:o.dots??9},()=>.062*r.range(.6,1.25));
        return this.w.models.woodland.toadstool(k,h,R,cap,lean,dots,o.glow);
      }
      k.add(lathe([[0, 0], [h * 0.15, 0], [h * 0.13, h * 0.1], [h * 0.085, h * 0.45], [h * 0.1, h * 0.8], [0, h * 0.82]], 12), 0, 0, 0, '#efe3cb', mat, { r: [0, 0, lean] });
      const cx = -Math.sin(lean) * h * 0.75, pr = [[0, h * 0.70], [R * 0.6, h * 0.69], [R * 0.96, h * 0.66], [R * 1.0, h * 0.71], [R * 0.9, h * 0.84], [R * 0.62, h * 0.98], [R * 0.3, h * 1.06], [0, h * 1.08]];
      k.add(lathe(pr, h > 0.45 ? 22 : 13), cx, 0, 0, (px, py) => (py < h * 0.695 ? '#ead9bb' : cap), mat, { r: [0, 0, lean * 0.6] });
      for (let i = 0; i < (o.dots ?? 9); i++) {
        const a = i * 2.4, t = 0.18 + (i / 9) * 0.68, rr = R * t * 1.02, yy = h * (1.075 - 0.34 * t ** 2.3);
        k.add(new THREE.SphereGeometry(h * 0.055 * r.range(0.6, 1.25), 7, 4), cx + Math.cos(a) * rr, yy, Math.sin(a) * rr, '#fbf3e2', mat, { s: [1, 0.55, 1], r: [Math.sin(a) * t, 0, -Math.cos(a) * t] });
      }
    });
    this.w.terrain.stamp(x, z, h * 0.3, 0.45, 0.3, 0.4);
    if (h > 0.6) this.w.solid(x, z, h * 0.18);
    (this.w.mushrooms ||= []).push({x,y,z,h,id:o.glow?'glowcap':cap==='#d8432c'||cap==='#e6a07a'?'redcap':'honeycap'});
  }

  /** 地区ごとに分けて、視界の外を描かず、遠くは葉の枚数を減らす */
  build(scene) {
    const sway = { small: 1, ball: 1, open: 1.8, cone: 0.45 }, CELL = 24, eye = new THREE.Vector3();
    for (const [k, p] of Object.entries(this.protos)) {
      const mat = leafMaterial(sway[k]), cells = new Map(), { core, count } = p.geo.userData, max = p.geo.index.count;
      for (const it of p.list) { const e = it[0].elements, key = Math.floor(e[12] / CELL) + ',' + Math.floor(e[14] / CELL); if (!cells.has(key)) cells.set(key, []); cells.get(key).push(it); }
      const use = f => { p.geo.setDrawRange(0, Math.min(max, core + Math.ceil(count * f) * 6)); };
      for (const list of cells.values()) {
        const m = new THREE.InstancedMesh(p.geo, mat, list.length);
        list.forEach(([mx, c], i) => { m.setMatrixAt(i, mx); m.setColorAt(i, c); });
        m.computeBoundingSphere(); m.boundingSphere.radius += 0.6;
        const ctr = m.boundingSphere.center, rad = m.boundingSphere.radius;
        m.onBeforeRender = (_r, _s, cam) => {
          const d = Math.max(0, eye.setFromMatrixPosition(cam.matrixWorld).distanceTo(ctr) - rad * 0.8), f = cam.userData.mirror ? 0.42 : d < 9 ? 1 : d < 24 ? 0.66 : 0.4;
          use(f); mat.uniforms.uLeafK.value = 1 / Math.sqrt(f); mat.uniformsNeedUpdate = true;
        };
        m.onBeforeShadow = () => use(0.5);
        m.castShadow = true; m.layers.enable(1); m.name = 'leaf-' + k;
        scene.add(m);
      }
    }
  }
}
