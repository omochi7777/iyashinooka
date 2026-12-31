// 当たり判定・歩ける床・座れる場所
export class World {
  constructor(terrain) {
    this.terrain = terrain;
    this.circles = []; this.boxes = []; this.indoor = []; // indoor: 家具の当たり判定。模様替えのたびに入れ替わる
    this.floors = []; this.seats = []; this.places = [];
    this.spots = []; // なにかできる場所 { x, y, z, r: 届く距離, tx, tz: 見る先, label(), act() }
  }

  solid(x, z, r, y0 = -9, y1 = 99) { this.circles.push({ x, z, r, y0, y1 }); }
  wall(x, z, w, d, ry, y0 = -9, y1 = 99) { const b = { x, z, w: w / 2, d: d / 2, c: Math.cos(ry), s: Math.sin(ry), y0, y1, off: false }; this.boxes.push(b); return b; }
  /** h(lx, lz) は床の高さ。床は下をくぐることも、上に乗ることもできる */
  floor(x, z, w, d, ry, h, kind = 'wood') { this.floors.push({ x, z, w: w / 2, d: d / 2, c: Math.cos(ry), s: Math.sin(ry), h, kind }); }
  /** table: 座ったとき、皿やカップを置く場所 */
  seat(x, y, z, yaw, name = 'ひとやすみ', table = null) { this.seats.push({ x, y, z, yaw, name, table }); }

  /** 足元の高さと素材。y は今の足の高さで、少しの段差なら登れる */
  ground(x, z, y) {
    let h = this.terrain.height(x, z), kind = h < 0.02 ? 'water' : 'grass';
    for (const f of this.floors) {
      const dx = x - f.x, dz = z - f.z, lx = dx * f.c - dz * f.s, lz = dx * f.s + dz * f.c;
      if (Math.abs(lx) > f.w || Math.abs(lz) > f.d) continue;
      const fh = f.h(lx, lz);
      if (fh > h && fh < y + 0.5) { h = fh; kind = f.kind; }
    }
    return { h, kind };
  }

  /** 半径 r の円を、ぶつかる物の外へ押し出す */
  resolve(p, r, y) {
    for (let it = 0; it < 3; it++) {
      let hit = false;
      for (const c of this.circles) {
        if (y > c.y1 - 0.3 || y + 1.5 < c.y0) continue;
        const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), R = c.r + r;
        if (d < R) { const k = d > 1e-4 ? R / d : 0; p.x = c.x + (k ? dx * k : R); p.z = c.z + dz * k; hit = true; }
      }
      for (const list of [this.boxes, this.indoor]) for (const b of list) {
        if (b.off || y > b.y1 - 0.3 || y + 1.5 < b.y0) continue;
        const dx = p.x - b.x, dz = p.z - b.z; let lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c;
        const qx = Math.max(-b.w, Math.min(b.w, lx)), qz = Math.max(-b.d, Math.min(b.d, lz)), ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez);
        if (d >= r) continue;
        if (d > 1e-4) { lx = qx + ex / d * r; lz = qz + ez / d * r; }
        else { // 中に入ってしまったら近い面へ
          const px = b.w - Math.abs(lx), pz = b.d - Math.abs(lz);
          if (px < pz) lx = Math.sign(lx || 1) * (b.w + r); else lz = Math.sign(lz || 1) * (b.d + r);
        }
        p.x = b.x + lx * b.c + lz * b.s; p.z = b.z - lx * b.s + lz * b.c; hit = true;
      }
      if (!hit) break;
    }
  }

  /** (x, z) に人が立てるか */
  free(x, z, y, r = 0.27) { const p = { x, z }; this.resolve(p, r, y); return Math.hypot(p.x - x, p.z - z) < 0.01 && Math.abs(this.ground(x, z, y).h - y) < 0.3; }
  /** (x, z) のそばで、人が立てる場所をさがす。yaw + turn の向きから順に試す */
  clear(x, y, z, yaw, turn = 0) {
    for (const d of [0.62, 0.75, 0.9, 1.1, 1.4, 1.8, 2.3]) for (const a of [0, 0.8, -0.8, 1.57, -1.57, 2.3, -2.3, 3.14]) { const q = yaw + turn + a, X = x - Math.sin(q) * d, Z = z - Math.cos(q) * d; if (this.free(X, Z, y)) return { x: X, y: this.ground(X, Z, y).h, z: Z }; }
    return { x, y, z };
  }
}
