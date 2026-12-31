// 「手づくりミニチュア」らしい質感のシェーダー。
// three.js 標準マテリアルに、素材の細かなムラ・逆光の透け・水中の光・霧を足している。
import * as THREE from '../vendor/three/three.module.min.js';
import { U, MAP_SIZE } from './env.js';

/** どのシェーダーからも使う共通関数 */
export const COMMON = /* glsl */`
uniform vec4 uWalkerLamp, uWalkerFeet[2];
uniform float uTime, uFog, uMist, uLamp, uStars, uShadowTexel;
uniform vec3 uSunDir, uSunCol, uHemiSky, uHemiGnd, uSkyTop, uSkyMid, uSkyHor, uSunGlow, uWaterCol;
uniform sampler2D uMapA, uMapB, uLampMap, uNoise, uWave, uShadowMap;
uniform highp sampler3D uCaustic;
uniform mat4 uShadowMat;
#define SAT(x) clamp(x, 0.0, 1.0)
uniform mat4 uRoomM; uniform float uRoomK, uRoomIn;

// 家の座標での位置と、壁の内側かどうか(0〜1)
vec3 roomP(vec3 wp) { return (uRoomM * vec4(wp, 1.0)).xyz; }
float roomIn(vec3 l) {
  float e = min(min(3.05 - abs(l.x), 2.15 - abs(l.z)), min(l.y - 0.03, 4.36 + (2.2 - abs(l.z)) * 1.02 - l.y));
  return smoothstep(0.0, 0.09, e);
}
#define UNPACK_F (255.0 / 256.0)

vec2 mapUV(vec2 p) { return p / ${MAP_SIZE.toFixed(1)} + 0.5; }

vec3 skyColor(vec3 d) {
  float y = max(d.y, 0.0);
  vec3 c = mix(uSkyHor, uSkyMid, smoothstep(0.0, 0.30, y));
  c = mix(c, uSkyTop, smoothstep(0.16, 0.95, y));
  float s = max(dot(d, uSunDir), 0.0);
  return c + uSunGlow * (pow(s, 5.0) * 0.30 + pow(s, 40.0) * 0.45);
}

// 遠くは空の色に溶け、低い場所と太陽の方向はほんのり明るくかすむ
vec3 applyAir(vec3 col, vec3 wp, vec3 cam) {
  vec3 d = wp - cam;
  float dist = length(d); d /= max(dist, 1e-4);
  float low = exp(-max(min(wp.y, cam.y), 0.0) * 0.22);
  float f = (1.0 - exp(-pow(dist * uFog * (0.75 + 0.55 * low * uMist), 1.35))) * uRoomK; // 箱庭のときは、かすませない
  vec3 flat_ = normalize(vec3(d.x, max(d.y, 0.0) * 0.6 + 0.015, d.z));
  return mix(col, skyColor(flat_), f);
}

float caustic(vec2 p, float t) { return texture(uCaustic, vec3(p, t)).r * (255.0 / 52.0); }

// 光が水に入るときの集光模様。わずかに色分解させて虹色の縁をつける
vec3 causticRGB(vec3 wp) {
  vec2 q = wp.xz + uSunDir.xz / max(uSunDir.y, 0.35) * wp.y;
  vec2 a = q * 0.30, b = q.yx * 0.197 + 0.37;
  float t = uTime * 0.075;
  vec3 c1 = vec3(caustic(a, t), caustic(a + 0.0045, t), caustic(a + 0.009, t));
  float c2 = caustic(b, t * 0.8 + 0.5);
  return pow(c1, vec3(1.55)) * (0.40 + 0.60 * c2) * (1.0 - 0.45 * uStars);
}

// 水中にある物の見え方: 深いほど赤が失われ、水の色が満ちてくる
vec3 underwater(vec3 col, vec3 wp, vec3 cam) {
  if (wp.y >= 0.0) return col;
  vec3 V = normalize(cam - wp);
  float up = sqrt(1.0 - (1.0 - V.y * V.y) / 1.77); // 屈折後の角度
  float path = -wp.y / max(up, 0.2) - wp.y * 0.6;
  vec3 T = exp(-vec3(0.88, 0.250, 0.130) * path);
  return col * T + uWaterCol * (1.0 - T);
}

// three.js の影マップ(RGBA に詰めた深度)を自前で読む
float shadowDepth(vec2 uv) {
  return dot(texture2D(uShadowMap, uv), vec4(UNPACK_F, UNPACK_F / 256.0, UNPACK_F / 65536.0, 1.0 / 16777216.0));
}
float sunVisibility(vec3 wp) {
  vec3 c = (uShadowMat * vec4(wp, 1.0)).xyz;
  if (c.x < 0.0 || c.y < 0.0 || c.x > 1.0 || c.y > 1.0 || c.z > 1.0) return 1.0;
  return step(c.z - 0.0012, shadowDepth(c.xy));
}
`;

// 部屋の明かり。窓は空の色で光る面、灯りは点として足し合わせる(壁の内側だけで計算する)
const ROOM = /* glsl */`
uniform int uWinN, uLitN; uniform vec4 uWinP[18]; uniform vec3 uWinD[18]; uniform vec3 uBounce[2]; uniform vec4 uLitP[14]; uniform vec3 uLitC[14];
vec3 roomSky(vec3 l, vec3 n) {
  bool up = l.y > 2.3; float w = 0.0;
  for (int i = 0; i < 18; i++) { if (i >= uWinN) break; vec4 W = uWinP[i]; if ((W.y > 2.3) != up) continue;
    vec3 d = W.xyz - l; float r2 = dot(d, d) + 0.16; d *= inversesqrt(r2); w += W.w * SAT(dot(n, d) * 0.72 + 0.28) * SAT(-dot(d, uWinD[i]) * 0.9 + 0.1) / r2; }
  vec3 b = up ? uBounce[1] : uBounce[0];
  return uHemiSky * vec3(1.10, 1.0, 0.93) * (w * 0.80 + (up ? 0.30 : 0.27)) + b * (0.80 - 0.45 * n.y);
}
vec3 roomLamps(vec3 l, vec3 n, vec3 v, float gloss, out float near, out vec3 spec) {
  vec3 s = vec3(0.0); near = 0.0; spec = vec3(0.0); bool up = l.y > 2.3;
  for (int i = 0; i < 14; i++) { if (i >= uLitN) break; vec4 P = uLitP[i]; vec3 d = P.xyz - l; float r2 = dot(d, d), k = r2 / (P.w * P.w);
    if (r2 < 0.16) near = max(near, uLitC[i].r * smoothstep(0.16, 0.05, r2));
    if (k > 1.0 || (P.y > 2.3) != up) continue; d *= inversesqrt(r2 + 1e-5); float a = (1.0 - k) * (1.0 - k) / (r2 + 0.10), nl = dot(n, d);
    s += uLitC[i] * a * SAT(nl * 0.70 + 0.30); spec += uLitC[i] * a * pow(SAT(dot(reflect(-v, n), d)), 40.0) * gloss * step(0.0, nl); }
  return s;
}
`;

const TRI = /* glsl */`
vec4 tri(vec3 p, vec3 n, float s) {
  vec3 w = pow(abs(n), vec3(4.0)); w /= (w.x + w.y + w.z);
  return texture2D(uNoise, p.zy * s) * w.x + texture2D(uNoise, p.xz * s) * w.y + texture2D(uNoise, p.xy * s) * w.z;
}
vec3 bumpFrom(vec3 n, vec3 vp, float h, float k) {
  vec3 sx = dFdx(vp), sy = dFdy(vp);
  vec3 r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1);
  vec2 dh = clamp(vec2(dFdx(h), dFdy(h)) * k, -0.02, 0.02);
  vec3 g = abs(det) * n - sign(det) * (dh.x * r1 + dh.y * r2);
  float l = dot(g, g);
  return l > 1e-20 ? g * inversesqrt(l) : n; // 糸のように細い面では傾きが求まらない
}
`;

// 素材ごとの色ムラと凹凸。 det: 高さ, diffuseColor / rough を変更する
const DETAIL = {
  wood: `
    vec4 g1 = texture2D(uNoise, vUv2 * vec2(0.22, 0.95));
    vec4 g2 = texture2D(uNoise, vUv2 * vec2(0.6, 2.7) + 0.31);
    float ln = g1.g * 0.65 + g2.g * 0.35;
    diffuseColor.rgb *= 0.62 + 0.72 * ln;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.10, 0.96, 0.80), g1.r * 0.7);
    det = ln * 0.012; drough = 0.2 * (0.5 - ln);`,
  plaster: `
    vec4 g1 = tri(vWPos, wn, 0.13), g2 = tri(vWPos, wn, 0.71);
    diffuseColor.rgb *= 0.80 + 0.26 * g1.r + 0.14 * g2.a;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.86, 0.82, 0.74), smoothstep(0.52, 0.74, g1.r) * 0.6);
    det = g2.r * 0.02 + g2.a * 0.006;`,
  stone: `
    vec4 g1 = tri(vWPos, wn, 0.29), g2 = tri(vWPos, wn, 1.1);
    diffuseColor.rgb *= 0.66 + 0.42 * g1.r + 0.24 * g2.a;
    float moss = smoothstep(0.55, 0.95, wn.y) * smoothstep(0.42, 0.62, g1.r);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.22, 0.06), moss * uMoss);
    det = g1.r * 0.05 + g2.r * 0.02 + g2.a * 0.006;`,
  tile: `
    vec4 g1 = tri(vWPos, wn, 0.33), g2 = tri(vWPos, wn, 1.7);
    diffuseColor.rgb *= 0.72 + 0.36 * g1.r + 0.16 * g2.a;
    det = g2.r * 0.012 + g2.a * 0.003; drough = (g1.r - 0.5) * 0.3;`,
  clay: `
    vec4 g1 = tri(vWPos, wn, 0.4), g2 = tri(vWPos, wn, 1.9);
    diffuseColor.rgb *= 0.88 + 0.16 * g1.r + 0.05 * g2.a;
    det = g1.r * 0.02 + g2.r * 0.006;`,
  felt: `
    vec4 g1 = tri(vWPos, wn, 0.5), g2 = tri(vWPos, wn, 2.3);
    diffuseColor.rgb *= 0.58 + 0.36 * g1.r + 0.52 * g2.a;
    det = g2.a * 0.012 + g1.r * 0.03;
    fuzz = 0.55;`,
  metal: `
    vec4 g1 = tri(vWPos, wn, 0.6);
    diffuseColor.rgb *= 0.8 + 0.4 * g1.r; drough = (g1.r - 0.5) * 0.4; det = g1.a * 0.002;`,
  none: ``,
};

/**
 * 標準マテリアルに村の光を組み込む
 * @param opts.detail 素材 / opts.transl 逆光の透け / opts.glow 夜の発光 / opts.glass 窓ガラス
 */
export function village(mat, { detail = 'none', transl = 0, glow = 0, glass = false, moss = 0, vert = '', vertHead = '', frag = '' } = {}) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, { uMoss: { value: moss } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWPos; varying vec3 vWNrm; varying vec2 vUv2; uniform float uTime; ${vertHead}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vert}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp_ = vec4(transformed, 1.0); vec3 wn_ = objectNormal;
        #ifdef USE_INSTANCING
          wp_ = instanceMatrix * wp_; wn_ = mat3(instanceMatrix) * wn_;
        #endif
        vWPos = (modelMatrix * wp_).xyz; vWNrm = mat3(modelMatrix) * wn_; vUv2 = uv;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWPos; varying vec3 vWNrm; varying vec2 vUv2; uniform float uMoss;
        ${COMMON}
        ${ROOM}
        ${TRI}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float det = 0.0, drough = 0.0, fuzz = 0.0; vec3 emis = vec3(0.0);
        vec3 wn = normalize(vWNrm);
        ${DETAIL[detail]}
        ${frag}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + drough, 0.08, 1.0);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float bumpFade = 1.0 / (1.0 + dot(vViewPosition, vViewPosition) * 0.012);
        if (det != 0.0) normal = bumpFrom(normal, -vViewPosition, det * bumpFade, 1.0);`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        {
          vec3 alb = diffuseColor.rgb;
          vec3 sunS = directLight.color * RECIPROCAL_PI;          // 影を考慮した太陽光
          vec3 L = directLight.direction;
          float back = SAT(-dot(geometryNormal, L));
          float through = pow(SAT(-dot(geometryViewDir, L)), 4.0);
          reflectedLight.directDiffuse += alb * sunS * ${transl.toFixed(3)} * (back * 0.7 + through * 1.3);
          // フェルトの毛羽: 輪郭がやわらかく光る
          float rim = pow(1.0 - SAT(dot(geometryNormal, geometryViewDir)), 3.0);
          reflectedLight.indirectDiffuse += (alb * 0.7 + 0.08) * fuzz * rim * (uHemiSky + sunS * 0.8);
          vec4 mA = texture2D(uMapA, mapUV(vWPos.xz));
          vec3 wN = inverseTransformDirection(normal, viewMatrix);
          vec3 rl = roomP(vWPos); float inR = roomIn(rl);
          if (inR > 0.0) {
            vec3 rn = mat3(uRoomM) * wN, rv = mat3(uRoomM) * normalize(cameraPosition - vWPos), sp; float nr;
            reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, alb * roomSky(rl, rn), inR * uRoomK);
            vec3 q = roomLamps(rl, rn, rv, ${mat.isMeshStandardMaterial ? 'SAT(0.9 - roughnessFactor) * 0.5' : '0.0'}, nr, sp);
            reflectedLight.indirectDiffuse += inR * (alb * q / (1.0 + 0.55 * q.r * alb.g) + sp + alb * fuzz * rim * q * 0.5);
            ${glow ? `emis += alb * ${glow.toFixed(3)} * min(nr * 1.6, 1.0) * inR;` : ''}
          } else if (vWPos.y < 0.02) {
            // 水の中: 集光模様
            vec3 c = causticRGB(vWPos);
            float dep = SAT(-vWPos.y * 2.2);
            reflectedLight.directDiffuse *= mix(vec3(1.0), 0.42 + c * 1.25, dep);
            reflectedLight.indirectDiffuse *= mix(vec3(1.0), 0.72 + c * 0.32, dep);
          } else {
            // 水面で跳ね返った光が、岸の建物や橋の裏でゆらめく
            float near_ = step(max(abs(vWPos.x), abs(vWPos.z)), 62.0) * smoothstep(0.02, 0.7, mA.a) * exp(-vWPos.y * 0.42) * (0.62 - 0.38 * wN.y);
            if (near_ > 0.01) {
              vec2 q = vWPos.xz * 0.19 + vWPos.y * vec2(0.17, 0.23);
              float c = caustic(q, uTime * 0.07) * caustic(q.yx * 0.7 + 0.3, uTime * 0.055);
              reflectedLight.indirectDiffuse += alb * uSunCol * max(uSunDir.y, 0.12) * near_ * c * 0.95;
            }
          }
          // 街灯が照らす範囲(夜)
          float lampY = exp(-max(vWPos.y - max(mA.r, 0.0), 0.0) * 0.30);
          vec3 lampL = texture2D(uLampMap, mapUV(vWPos.xz)).rgb * uLamp * lampY * (0.75 + 0.25 * wN.y) * (1.0 - inR);
          reflectedLight.indirectDiffuse += alb * lampL / (1.0 + 1.3 * lampL.r * alb.g); // 白いものが灯りのそばで光りすぎないように
          ${glow ? `emis += alb * mix(${(glow * 0.07).toFixed(3)}, ${glow.toFixed(3)} * (1.0 - inR), uLamp);` : ''}
          ${glass ? `vec3 R = reflect(normalize(vWPos - cameraPosition), wN);
            float Fr = 0.06 + 0.94 * pow(1.0 - SAT(dot(-normalize(vWPos - cameraPosition), wN)), 4.0);
            vec3 inside = vec3(1.0, 0.58, 0.22) * (0.75 + 0.5 * texture2D(uNoise, vUv2 * 0.4).r);
            emis += skyColor(vec3(R.x, abs(R.y), R.z)) * Fr * 0.85 + inside * (0.05 + uLamp * 1.9) * (0.7 + 0.3 * SAT(vUv2.y));` : ''}
        }`)
      .replace('#include <opaque_fragment>', `outgoingLight += emis;\n#include <opaque_fragment>`)
      .replace('#include <fog_fragment>', `
        gl_FragColor.rgb = underwater(gl_FragColor.rgb, vWPos, cameraPosition);
        gl_FragColor.rgb = applyAir(gl_FragColor.rgb, vWPos, cameraPosition);
        if (!(dot(gl_FragColor.rgb, gl_FragColor.rgb) < 1e5)) gl_FragColor.rgb = skyColor(vec3(0.0, 0.2, 1.0));`);
  };
  mat.customProgramCacheKey = () => [detail, transl, glow, glass, vert, frag, moss > 0].join('|');
  return mat;
}

const std = (o, v) => village(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, ...o }), v);

/** 建物・小物に使う素材一式。色は頂点カラーで塗り分ける */
export function makeMaterials() {
  return {
    wood: std({ roughness: 0.78 }, { detail: 'wood' }),
    plaster: std({ roughness: 0.94 }, { detail: 'plaster' }),
    stone: std({ roughness: 0.9 }, { detail: 'stone', moss: 0.38 }),
    tile: std({ roughness: 0.62 }, { detail: 'tile' }),
    clay: std({ roughness: 0.55 }, { detail: 'clay' }),
    cloth: std({ roughness: 0.95, side: THREE.DoubleSide }, { detail: 'clay', transl: 0.6 }),
    felt: std({ roughness: 1.0 }, { detail: 'felt', transl: 0.12 }),
    metal: std({ roughness: 0.42, metalness: 0.35 }, { detail: 'metal' }),
    glass: std({ roughness: 0.12 }, { glass: true }),
    glow: std({ roughness: 0.6 }, { glow: 5.5 }),
    shroom: std({ roughness: 0.5 }, { detail: 'clay', glow: 1.6, transl: 0.4 }),
    glaze: std({ roughness: 0.4 }, {}),
    broth: std({ roughness: 0.22 }, {}),
    brew: std({ roughness: 0.22 }, {}), // 鍋の中身。煮えるにつれて色が変わる
    soil: std({ roughness: 1, vertexColors: false, color: '#7a5436' }, { detail: 'stone' }),
    soilWet: std({ roughness: 0.62, vertexColors: false, color: '#432a1a' }, { detail: 'stone' }),
    clear: std({ roughness: 0.08, transparent: true, depthWrite: false }, { frag: 'vec3 vv = normalize(vWPos - cameraPosition); float fr = pow(1.0 - abs(dot(vv, wn)), 2.5); emis += skyColor(reflect(vv, wn)) * (0.02 + 0.55 * fr); diffuseColor.a = 0.07 + 0.6 * fr;' }),
    pane: std({ roughness: 0.08, transparent: true, depthWrite: false }, { frag: 'vec3 vv = normalize(vWPos - cameraPosition); float fr = pow(1.0 - abs(dot(vv, wn)), 3.0); vec3 rf = reflect(vv, wn); emis += skyColor(vec3(rf.x, abs(rf.y), rf.z)) * (0.10 + 0.75 * fr); diffuseColor.a = 0.16 + 0.7 * fr;' }), // 開いた窓のガラス。外からだけ見える
    cloud: std({ roughness: 0.9 }, { detail: 'clay', transl: 0.9, frag: 'emis += diffuseColor.rgb * (uHemiSky * mix(0.40, 0.10, uStars) + uSunCol * 0.10) * (0.72 + 0.28 * wn.y);' }),
  };
}

// ---- 草・葉・花 --------------------------------------------------------------
// 数が多いので、光の計算を頂点側で済ませて軽くしている
export const FOLIAGE_LIGHT = /* glsl */`
vec3 foliageLight(vec3 wp, vec3 N, vec3 alb, float transl, float ao) {
  vec3 V = normalize(cameraPosition - wp);
  float sh = sunVisibility(wp + N * 0.07 + uSunDir * 0.06);
  float nl = dot(N, uSunDir);
  float dif = SAT(nl * 0.75 + 0.25);
  float thru = pow(SAT(-dot(V, uSunDir)), 3.0);
  vec3 warm = alb * vec3(1.25, 1.12, 0.55);
  vec3 c = alb * uSunCol * dif * sh;
  c += warm * uSunCol * sh * transl * (SAT(-nl) * 0.45 + thru * 1.15);
  c += alb * mix(uHemiGnd, uHemiSky, N.y * 0.5 + 0.5) * ao;
  float gy = texture2D(uMapA, mapUV(wp.xz)).r;
  c += alb * texture2D(uLampMap, mapUV(wp.xz)).rgb * uLamp * exp(-max(wp.y - max(gy, 0.0), 0.0) * 0.30);
  return c;
}
vec2 windAt(vec2 p) {
  float g = texture2D(uNoise, p * 0.012 - uTime * vec2(0.012, 0.007)).r;
  float a = sin(uTime * 1.7 + p.x * 0.55 + p.y * 0.35) * 0.5 + sin(uTime * 3.1 + p.x * 1.3 - p.y * 0.9) * 0.22;
  return vec2(0.85, 0.45) * ((g - 0.38) * 1.5 + a * 0.32);
}
`;
export const FOLIAGE_FRAG = /* glsl */`
precision highp float; precision highp sampler3D;
${COMMON}
varying vec3 vCol; varying vec3 vW;
void main() {
  vec3 c = applyAir(vCol, vW, cameraPosition);
  gl_FragColor = vec4(c, 1.0);
}`;

/** 葉のかたまり(インスタンス)用 */
export function leafMaterial(sway = 1) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uLeafK: { value: 1 } }, side: THREE.DoubleSide,
    vertexShader: `precision highp sampler3D;
      ${COMMON}${FOLIAGE_LIGHT}
      attribute vec4 aLeaf; // 葉ごとの中心と明るさ
      uniform float uLeafK;  // 遠くでは枚数を減らし、そのぶん 1 枚を大きくする
      varying vec3 vCol; varying vec3 vW;
      void main() {
        vec3 lp = aLeaf.w < 0.0 ? position : aLeaf.xyz + (position - aLeaf.xyz) * uLeafK;
        vec4 wp = modelMatrix * instanceMatrix * vec4(lp, 1.0);
        vec3 N = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        float s = length(instanceMatrix[0].xyz);
        vec2 w = windAt(wp.xz);
        float fl = sin(uTime * 4.0 + aLeaf.x * 37.0 + aLeaf.z * 23.0) * 0.012;
        wp.xz += w * ${sway.toFixed(2)} * 0.05 * s * (0.4 + aLeaf.y) + fl;
        wp.y += fl * 0.8;
        float ao = mix(0.42, 1.05, SAT(N.y * 0.5 + 0.55)) * (0.75 + 0.25 * aLeaf.w);
        vec3 alb = instanceColor * (0.70 + 0.55 * aLeaf.w);
        alb = mix(alb, alb * vec3(1.18, 1.08, 0.72), aLeaf.w * aLeaf.w * 0.6);
        vCol = foliageLight(wp.xyz, N, alb, 0.62, ao);
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: FOLIAGE_FRAG,
  });
}
