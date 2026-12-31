// 光と空気の設定。時刻から太陽・空・霧の色を決め、全シェーダーが共有する uniform を更新する。
import * as THREE from '../vendor/three/three.module.min.js';

export const MAP_SIZE = 128; // 地形データが覆う広さ (m)

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** すべてのマテリアルが同じ参照を持つ uniform。ここを書き換えると全体に反映される。 */
export const U = {
  uTime: { value: 0 },
  uWalkerFeet: { value: [new THREE.Vector4(999,999,0,1), new THREE.Vector4(999,999,0,1)] },
  uWalkerLamp: { value: new THREE.Vector4(0,0,0,0) },
  uSunDir: { value: v3(0, 1, 0) },
  uSunCol: { value: v3(1, 1, 1) },     // 太陽(夜は月)の放射照度 / π
  uHemiSky: { value: v3() },           // 上からの環境光 / π
  uHemiGnd: { value: v3() },           // 下からの照り返し / π
  uSkyTop: { value: v3() },
  uSkyMid: { value: v3() },
  uSkyHor: { value: v3() },
  uSunGlow: { value: v3() },
  uFog: { value: 0.006 },
  uMist: { value: 0.3 },
  uLamp: { value: 0 },                 // 0=昼(消灯) 1=夜(点灯)
  uStars: { value: 0 },
  uWaterCol: { value: v3() },          // 水中で散乱する光の色
  uMapA: { value: null },              // R:高さ G:道 B:枯れ草 A:水辺の近さ
  uMapB: { value: null },              // R:草の密度 G:接地影 B:花 A:外海らしさ
  uLampMap: { value: null },
  uNoise: { value: null },
  uCaustic: { value: null },
  uWave: { value: null },
  uShadowMap: { value: null },
  uShadowMat: { value: new THREE.Matrix4() },
  uShadowTexel: { value: 1 / 2048 },
  // ---- 家の中 ----
  uRoomM: { value: new THREE.Matrix4().makeTranslation(0, -999, 0) }, // ワールド → 家の座標
  uRoomK: { value: 1 },                // 1=壁と屋根のある部屋として照らす 0=模様替えの箱庭
  uRoomIn: { value: 0 },               // カメラが家の中にいる度合い
  uWinN: { value: 0 },
  uWinP: { value: Array.from({ length: 18 }, () => new THREE.Vector4()) }, // 窓の中心と広さ
  uWinD: { value: Array.from({ length: 18 }, () => new THREE.Vector3()) }, // 窓から部屋へ向かう向き
  uBounce: { value: [v3(), v3()] },    // 床で跳ねた日ざし(1 階・2 階)
  uLitN: { value: 0 },
  uLitP: { value: Array.from({ length: 14 }, () => new THREE.Vector4()) }, // 灯りの位置と届く距離
  uLitC: { value: Array.from({ length: 14 }, () => v3()) },
};

// ---- 時刻ごとのパレット ------------------------------------------------------
// 参考画像の「セージ色のスタジオ背景」「夕方の琥珀色」「青い薄明」を基準にしている
const KEYS = [
  // h,   top,       mid,       hor,       sun,       sunI, glow,      sky,       gnd,       hemI, fog,   mist, lamp, stars, expo
  [0.0,  '#0c1734', '#1b2f57', '#3a5276', '#9db8ff', 1.00, '#26406e', '#5674b8', '#2b3a4a', 0.95, 0.0065, 0.55, 1.0, 1.0, 1.32],
  [4.4,  '#14224a', '#324b78', '#6c7c9c', '#9db8ff', 0.75, '#405684', '#6b86c0', '#36424e', 0.95, 0.0080, 0.80, 1.0, 0.7, 1.28],
  [5.6,  '#4f6f9c', '#a9a9bd', '#f0c0a4', '#ffb98a', 0.60, '#e59a6c', '#93a5cc', '#6a5c55', 1.05, 0.0095, 1.10, 0.55, 0.1, 1.15],
  [7.0,  '#6fa0bd', '#aecbc6', '#f3dfbd', '#ffd8a0', 3.60, '#efb36c', '#a9c6d6', '#8a7f62', 1.25, 0.0050, 1.05, 0.0, 0.0, 1.02],
  [9.5,  '#6cabc4', '#a5cfcf', '#dbe7d6', '#fff0d2', 5.00, '#d8c190', '#b4d4e0', '#93936c', 1.45, 0.0038, 0.36, 0.0, 0.0, 0.86],
  [13.0, '#5fa5c6', '#9ccdd2', '#d3e6dc', '#fff6e2', 5.40, '#c4c4a0', '#b8d8e6', '#98a078', 1.50, 0.0032, 0.22, 0.0, 0.0, 0.82],
  [15.5, '#5f9fbd', '#9cc9c8', '#dbe3cc', '#ffe6b8', 5.30, '#c99f62', '#aecfdc', '#9a9268', 1.40, 0.0036, 0.36, 0.0, 0.0, 0.90],
  [17.2, '#5b8fae', '#a6c1b9', '#f0cf9f', '#ffc27a', 5.00, '#dd8f45', '#a2bad0', '#97805a', 1.22, 0.0044, 0.62, 0.18, 0.0, 1.02],
  [18.4, '#4c6f97', '#b59aa0', '#f6ad78', '#ff9a58', 2.60, '#f58448', '#8c99bd', '#7a6355', 1.12, 0.0055, 0.78, 0.75, 0.0, 1.12],
  [19.3, '#2b4474', '#6d6f9c', '#dd9a8e', '#ff9a70', 0.15, '#b86a62', '#7284b8', '#4f4c5a', 1.08, 0.0080, 0.80, 1.0, 0.25, 1.24],
  [20.6, '#12224a', '#2a4270', '#54698c', '#9db8ff', 0.80, '#2f4a78', '#5f7cc0', '#303f50', 0.98, 0.0068, 0.60, 1.0, 0.9, 1.32],
  [24.0, '#0c1734', '#1b2f57', '#3a5276', '#9db8ff', 1.00, '#26406e', '#5674b8', '#2b3a4a', 0.95, 0.0065, 0.55, 1.0, 1.0, 1.32],
].map(k => k.map(v => (typeof v === 'string' ? new THREE.Color(v) : v)));

const tmpA = new THREE.Color();
const mixCol = (a, b, t) => tmpA.copy(a).lerp(b, t);

/** 太陽と月の向き。朝は南東、夕は西北西に傾く。 */
export function lightDir(h, out) {
  const day = h > 5.2 && h < 19.35;
  const t = day ? (h - 5.2) / 14.15 : ((h < 12 ? h + 24 : h) - 19.35) / 9.85;
  const az = day ? THREE.MathUtils.lerp(0.35, 3.72, t) : THREE.MathUtils.lerp(4.0, 5.4, t);
  const el = day ? 0.12 + Math.sin(t * Math.PI) ** 0.85 * 0.86 : 0.5 + Math.sin(t * Math.PI) * 0.35;
  out.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
  return day;
}

export class Environment {
  constructor(scene, shadowSize, shadowHalf, follow) {
    this.hour = 16.9;
    this.exposure = 1;
    this.follow = follow;
    this.sunVisible = true;
    this.lastShadowDir = v3();
    this.lastCenter = v3(1e9);

    this.sun = new THREE.DirectionalLight(0xffffff, 1);
    this.sun.castShadow = true;
    const s = this.sun.shadow;
    s.mapSize.set(shadowSize, shadowSize);
    s.camera.left = s.camera.bottom = -shadowHalf;
    s.camera.right = s.camera.top = shadowHalf;
    s.camera.near = 1;
    s.camera.far = 190;
    s.radius = follow ? 1.6 : 1.9;
    s.bias = -0.0006;
    s.normalBias = follow ? 0.07 : 0.065;
    s.camera.updateProjectionMatrix();
    U.uShadowTexel.value = 1 / shadowSize;

    this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
    for (const l of [this.sun, this.sun.target, this.hemi]) { l.layers.enableAll(); scene.add(l); }
    this.far = { half: shadowHalf, bias: s.bias, normalBias: s.normalBias }; this.room = null;
    this.apply();
  }

  /** 家の中では影の範囲をしぼり、窓辺の影や小物の影をくっきりさせる。c: 家の中心(null で屋外に戻す) */
  indoor(c) {
    if (c === this.room) return; this.room = c; const s = this.sun.shadow, q = s.camera, h = c ? 11 : this.far.half;
    q.left = q.bottom = -h; q.right = q.top = h; q.near = c ? 66 : 1; q.far = c ? 118 : 190; s.bias = c ? -0.0005 : this.far.bias; s.normalBias = c ? 0.012 : this.far.normalBias; q.updateProjectionMatrix(); this.lastCenter.set(1e9, 0, 0);
  }

  /** @returns 影の描き直しが必要なら true */
  update(playerPos) {
    this.apply();
    const c = v3(-1, 0, 0);
    if (this.follow) {
      const g = 4; // 影の範囲は 4m 刻みで動かし、ちらつきを防ぐ
      c.set(Math.round(playerPos.x / g) * g, 0, Math.round(playerPos.z / g) * g);
    }
    if (this.room) c.copy(this.room);
    const dir = U.uSunDir.value;
    if (dir.distanceToSquared(this.lastShadowDir) > 1.2e-6 || c.distanceToSquared(this.lastCenter) > 0.01) {
      this.lastShadowDir.copy(dir);
      this.lastCenter.copy(c);
      this.sun.target.position.copy(c);
      this.sun.position.copy(c).addScaledVector(dir, 95);
      this.sun.updateMatrixWorld();
      this.sun.target.updateMatrixWorld();
      return true;
    }
    return false;
  }

  apply() {
    const h = (((this.show ?? this.hour) % 24) + 24) % 24; // show: 模様替えのあいだだけ、昼の光で見せる
    let i = 0;
    while (i < KEYS.length - 2 && KEYS[i + 1][0] <= h) i++;
    const a = KEYS[i], b = KEYS[i + 1];
    let t = (h - a[0]) / (b[0] - a[0]);
    t = t * t * (3 - 2 * t);
    const num = j => a[j] + (b[j] - a[j]) * t;
    const col = (j, u, k = 1) => { const c = mixCol(a[j], b[j], t); u.value.set(c.r * k, c.g * k, c.b * k); };

    lightDir(h, U.uSunDir.value);
    // 太陽と月の入れ替わりでは光をいったん絞る
    const gap = Math.min(Math.abs(h - 19.35), Math.abs(h - 5.2));
    const fade = THREE.MathUtils.smoothstep(gap, 0.0, 0.45);
    const sunI = num(5) * fade;

    col(1, U.uSkyTop); col(2, U.uSkyMid); col(3, U.uSkyHor);
    col(6, U.uSunGlow, 0.35 + 0.65 * fade);
    const sc = mixCol(a[4], b[4], t).clone();
    this.sun.color.copy(sc);
    this.sun.intensity = sunI;
    U.uSunCol.value.set(sc.r, sc.g, sc.b).multiplyScalar(sunI / Math.PI);

    const hemI = num(9);
    this.hemi.color.copy(mixCol(a[7], b[7], t));
    this.hemi.groundColor.copy(mixCol(a[8], b[8], t));
    this.hemi.intensity = hemI * 1.25;
    const k = this.hemi.intensity / Math.PI;
    U.uHemiSky.value.set(this.hemi.color.r, this.hemi.color.g, this.hemi.color.b).multiplyScalar(k);
    U.uHemiGnd.value.set(this.hemi.groundColor.r, this.hemi.groundColor.g, this.hemi.groundColor.b).multiplyScalar(k);

    U.uFog.value = num(10);
    U.uMist.value = num(11);
    U.uLamp.value = num(12);
    U.uStars.value = num(13);
    this.exposure = num(14);

    // 水中の散乱光: 空の明るさと太陽の両方で光る
    const hs = U.uHemiSky.value, sn = U.uSunCol.value, up = Math.max(U.uSunDir.value.y, 0.15);
    U.uWaterCol.value.set(
      0.018 * (hs.x * 1.1 + sn.x * up * 0.9),
      0.185 * (hs.y * 1.1 + sn.y * up * 0.9),
      0.40 * (hs.z * 1.1 + sn.z * up * 0.9));
  }
}
