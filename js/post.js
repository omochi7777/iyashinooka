// 仕上げ処理: 光の筋 / やわらかな陰 / にじみ / ミニチュア写真のようなボケ / 色調整
import * as THREE from '../vendor/three/three.module.min.js';
import { U } from './env.js';
import { COMMON } from './materials.js';

const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const HEAD = `precision highp float; precision highp sampler3D; varying vec2 vUv;`;

export class Post {
  constructor(renderer, q) {
    this.r = renderer; this.q = q;
    const hf = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    this.scene = hf({ depthBuffer: true, samples: q.msaa });
    this.scene.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.light = [hf(), hf()];
    this.bloom = Array.from({ length: q.bloomLevels }, () => hf());
    this.up = Array.from({ length: q.bloomLevels - 1 }, () => hf());
    this.dof = q.dof ? [hf(), hf()] : null;
    this.focus = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }));
    this.fi = 0;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.qs = new THREE.Scene(); this.qs.add(this.quad);

    this.c = { // 各パス共通
      uDepth: { value: this.scene.depthTexture }, uTex: { value: null }, uTex2: { value: null }, uPx: { value: new THREE.Vector2() },
      uInvProj: { value: new THREE.Matrix4() }, uInvView: { value: new THREE.Matrix4() }, uProj: { value: new THREE.Matrix4() },
      uNF: { value: new THREE.Vector2() }, uCam: { value: new THREE.Vector3() }, uDt: { value: 0.016 }, uFocusTex: { value: null },
    };
    const mk = (frag, u = {}, defines = {}) => new THREE.ShaderMaterial({
      uniforms: { ...U, ...this.c, ...u }, defines, vertexShader: VERT, fragmentShader: HEAD + frag, depthTest: false, depthWrite: false,
    });
    const LIN = `uniform sampler2D uDepth, uTex, uTex2; uniform vec2 uPx, uNF; uniform mat4 uInvProj, uInvView, uProj; uniform vec3 uCam; uniform float uDt;
      float linZ(float d) { return uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)); }
      float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }`;

    // R: 空気中を通る光の筋(影マップを視線方向にたどって積分) G: 物の隙間の陰
    this.mLight = mk(`${COMMON}${LIN}
      vec3 viewPos(vec2 uv) { vec4 p = uInvProj * vec4(uv * 2.0 - 1.0, texture2D(uDepth, uv).r * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
      void main() {
        vec3 vp = viewPos(vUv);
        vec3 wp = (uInvView * vec4(vp, 1.0)).xyz, ray = wp - uCam;
        float len = length(ray); vec3 d = ray / len; float L = min(len, 46.0);
        float jit = ign(gl_FragCoord.xy);
        float acc = 0.0;
        for (int i = 0; i < STEPS; i++) {
          float s = (float(i) + jit) / float(STEPS); 
          float ds = 2.0 * s * L / float(STEPS); s *= s; // 手前ほど細かく刻む
          vec3 q = uCam + d * s * L;
          float dens = exp(-max(q.y, 0.0) * 0.17) * (0.55 + 0.9 * texture2D(uNoise, q.xz * 0.018 + vec2(uTime * 0.004, q.y * 0.05)).r);
          if (uRoomIn > 0.01) dens *= 1.0 + 11.0 * uRoomIn * roomIn(roomP(q)); // 窓からさす光の筋
          acc += sunVisibility(q) * dens * ds;
        }
        float mu = dot(d, uSunDir), g = 0.72;
        float hg = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * mu, 1.5) * 0.0796;
        float vol = acc * (hg + 0.014) * uMist * 0.080 * uRoomK;
        float ao = 1.0;
        #if AO > 0
          vec3 N = normalize(cross(dFdx(vp), dFdy(vp)));
          float R = 0.62, occ = 0.0, rot = jit * 6.283;
          float pr = clamp(R * uProj[1][1] / -vp.z * 0.5, 0.0, 0.16);
          if (len < 70.0) {
            for (int i = 0; i < AO; i++) {
              float a = float(i) * 2.399963 + rot, rr = sqrt((float(i) + 0.5) / float(AO));
              vec2 o = vec2(cos(a) * uProj[0][0] / uProj[1][1], sin(a)) * rr * pr;
              vec3 v = viewPos(vUv + o) - vp; float dd = dot(v, v);
              occ += max(dot(v, N) - 0.018 - 0.0016 * -vp.z, 0.0) / (dd + 0.012) * smoothstep(R * R * 1.6, R * R * 0.2, dd);
            }
            ao = 1.0 - SAT(occ / float(AO) * 0.62) * smoothstep(70.0, 30.0, len);
          }
        #endif
        gl_FragColor = vec4(vol, ao, linZ(texture2D(uDepth, vUv).r), 1.0);
      }`, {}, { STEPS: q.volSteps, AO: q.ao });

    this.mBlur = mk(`${LIN} uniform vec2 uDir;
      void main() {
        vec4 c = texture2D(uTex, vUv); vec2 s = c.rg; float w = 1.0;
        for (int i = -4; i <= 4; i++) { if (i == 0) continue;
          vec4 t = texture2D(uTex, vUv + uDir * float(i) * uPx);
          float k = exp(-float(i * i) * 0.09) * max(0.02, 1.0 - abs(t.b - c.b) / (0.06 * c.b + 0.08));
          s += t.rg * k; w += k; }
        gl_FragColor = vec4(s / w, c.b, 1.0);
      }`, { uDir: { value: new THREE.Vector2() } });

    this.mDown = mk(`${LIN} uniform float uFirst;
      vec3 S(vec2 o) { vec3 c = min(texture2D(uTex, vUv + o * uPx).rgb, vec3(24.0)); return uFirst > 0.5 ? c / (1.0 + max(c.r, max(c.g, c.b)) * 0.12) : c; }
      void main() {
        vec3 c = S(vec2(0.0)) * 0.125 + (S(vec2(-1, -1)) + S(vec2(1, -1)) + S(vec2(-1, 1)) + S(vec2(1, 1))) * 0.125
          + (S(vec2(-2, 0)) + S(vec2(2, 0)) + S(vec2(0, -2)) + S(vec2(0, 2))) * 0.0625 + (S(vec2(-2, -2)) + S(vec2(2, -2)) + S(vec2(-2, 2)) + S(vec2(2, 2))) * 0.03125;
        gl_FragColor = vec4(c, 1.0);
      }`, { uFirst: { value: 0 } });

    this.mUp = mk(`${LIN} uniform float uK;
      void main() {
        vec3 c = texture2D(uTex, vUv).rgb * 4.0;
        for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -1.0 : 1.0, (i & 1) == 0 ? -1.0 : 1.0); c += texture2D(uTex, vUv + o * uPx).rgb;
          vec2 e = i < 2 ? vec2(o.x * o.y, 0.0) : vec2(0.0, o.x * o.y); c += texture2D(uTex, vUv + e * uPx).rgb * 2.0; }
        gl_FragColor = vec4(texture2D(uTex2, vUv).rgb + c / 16.0 * uK, 1.0);
      }`, { uK: { value: 1 } });

    // 視線の先にゆっくりピントが合う(1x1 のテクスチャに距離を覚えておく)
    this.mFocus = mk(`${LIN}
      void main() {
        float z = 1e4, s = 0.0;
        for (int i = 0; i < 9; i++) { vec2 o = vec2(float(i % 3 - 1), float(i / 3 - 1)) * vec2(0.022, 0.034); float d = linZ(texture2D(uDepth, vec2(0.5, 0.47) + o).r); s += 1.0 / clamp(d, 1.7, 60.0); }
        float f = 9.0 / s, prev = texture2D(uTex, vec2(0.5)).r;
        prev = prev > 0.01 ? prev : f;
        gl_FragColor = vec4(1.0 / mix(1.0 / prev, 1.0 / f, 1.0 - exp(-uDt * 3.2)), 0.0, 0.0, 1.0);
      }`);

    const COC = `uniform sampler2D uFocusTex; uniform float uDof, uHold;
      float coc(vec2 uv) { float z = linZ(texture2D(uDepth, uv).r), f = texture2D(uFocusTex, vec2(0.5)).r;
        float c = (1.0 / f - 1.0 / z) * 1.25; c = z > 600.0 ? 0.0 : c > 0.0 ? c + 0.30 * smoothstep(34.0, 130.0, z) : -max(-c * 0.62 - 0.05, 0.0) * (1.0 - uHold * smoothstep(2.2, 1.2, z)); // 手に持つ物はぼかさない
        float edge = smoothstep(0.34, 0.52, abs(uv.y - 0.5)) * 0.14;      // 画面の上下もわずかにぼかす(ティルトシフト)
        return clamp(c + (c < 0.0 ? -edge : edge), -1.0, 1.0) * uDof; }`;
    this.uDof = { value: 1 }; this.uHold = { value: 0 };
    const shade = `uniform sampler2D uLight;
      vec3 litScene(vec2 uv, vec3 c) { vec4 l = texture2D(uLight, uv); return c * mix(vec3(0.20, 0.13, 0.12), vec3(1.0), l.g) + (uSunCol + uSunGlow * 0.15) * l.r; }`;
    this.uLight = { value: null };
    this.mDofA = mk(`${COMMON}${LIN}${COC}${shade} void main() { gl_FragColor = vec4(min(litScene(vUv, texture2D(uTex, vUv).rgb), vec3(14.0)), coc(vUv)); }`, { uDof: this.uDof, uHold: this.uHold, uLight: this.uLight });
    this.mDofB = mk(`${LIN} void main() {
        vec4 c0 = texture2D(uTex, vUv); vec3 s = c0.rgb; float w = 1.0; float rad = 0.0;
        float rot = ign(gl_FragCoord.xy) * 0.6;
        for (int i = 0; i < TAPS; i++) {
          float r = sqrt((float(i) + 0.5) / float(TAPS)), a = float(i) * 2.399963 + rot;
          vec2 o = vec2(cos(a), sin(a)) * r;
          vec4 t = texture2D(uTex, vUv + o * uPx * MAXR);
          // 手前のボケは前に、奥のボケは後ろに。くっきりした物へは滲ませない
          float ct = t.a < 0.0 ? -t.a : min(t.a, abs(c0.a));
          float k = smoothstep(r - 0.16, r + 0.04, ct);
          s += t.rgb * k; w += k; rad += k * step(t.a, 0.0) * -t.a;
        }
        gl_FragColor = vec4(s / w, max(abs(c0.a), min(1.0, rad / float(TAPS) * 2.2)));
      }`, {}, { TAPS: 34, MAXR: '9.0' });

    this.mFinal = mk(`${COMMON}${LIN}${shade}
      uniform sampler2D uBloom, uDofTex; uniform float uExpo, uUseDof, uFade; uniform vec2 uRes;
      vec3 film(vec3 x) { // ハイライトをやさしく丸めるトーンカーブ
        x = mix(vec3(dot(x, vec3(0.2126, 0.7152, 0.0722))), x, 1.06);
        vec3 a = max(x, 0.0) * 0.92;
        return clamp((a * (2.35 * a + 0.05)) / (a * (2.05 * a + 0.72) + 0.16), 0.0, 1.0);
      }
      void main() {
        vec3 c = litScene(vUv, texture2D(uTex, vUv).rgb);
        if (uUseDof > 0.5) { vec4 b = texture2D(uDofTex, vUv); c = mix(c, b.rgb, smoothstep(0.045, 0.24, b.a)); }
        vec3 bl = texture2D(uBloom, vUv).rgb;
        c = mix(c, bl, 0.035) + max(bl - 0.9, 0.0) * 0.075;
        c *= uExpo;
        c = film(c);
        c = mix(c, c * c * (3.0 - 2.0 * c), 0.26); // コントラスト
        // 影はほんのり青緑、光は蜂蜜色に
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = mix(c * vec3(0.965, 1.0, 1.045) + vec3(0.004, 0.008, 0.012), c * vec3(1.035, 1.0, 0.945), smoothstep(0.08, 0.75, l));
        vec2 q = vUv - 0.5; q.x *= mix(1.0, uRes.x / uRes.y, 0.35);
        c *= 1.0 - smoothstep(0.35, 1.05, length(q)) * 0.42;
        c = pow(max(c, 0.0), vec3(1.0 / 2.2));
        c += (ign(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 160.0;
        gl_FragColor = vec4(c * uFade, 1.0);
      }`, { uBloom: { value: null }, uDofTex: { value: null }, uExpo: { value: 1 }, uUseDof: { value: 0 }, uLight: this.uLight, uRes: { value: new THREE.Vector2() }, uFade: { value: 1 } });
    this.dofOn = q.dof;
  }

  setSize(w, h) {
    this.w = w; this.h = h;
    this.scene.setSize(w, h);
    const d = this.q.lightDiv;
    for (const t of this.light) t.setSize(Math.max(1, Math.ceil(w / d)), Math.max(1, Math.ceil(h / d)));
    this.bloom.forEach((t, i) => t.setSize(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1))));
    this.up.forEach((t, i) => t.setSize(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1))));
    if (this.dof) for (const t of this.dof) t.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1));
    this.mFinal.uniforms.uRes.value.set(w, h);
  }

  pass(mat, target, tex, tex2) {
    const c = this.c;
    if (tex) { c.uTex.value = tex.texture; c.uPx.value.set(1 / tex.width, 1 / tex.height); }
    if (tex2) c.uTex2.value = tex2.texture;
    this.quad.material = mat;
    this.r.setRenderTarget(target);
    this.r.render(this.qs, this.cam);
  }

  render(camera, exposure, dt) {
    const c = this.c;
    c.uInvProj.value.copy(camera.projectionMatrixInverse); c.uProj.value.copy(camera.projectionMatrix);
    c.uInvView.value.copy(camera.matrixWorld); c.uCam.value.setFromMatrixPosition(camera.matrixWorld);
    c.uNF.value.set(camera.near, camera.far); c.uDt.value = dt;

    this.pass(this.mLight, this.light[0], this.scene);
    this.mBlur.uniforms.uDir.value.set(1, 0); this.pass(this.mBlur, this.light[1], this.light[0]);
    this.mBlur.uniforms.uDir.value.set(0, 1); this.pass(this.mBlur, this.light[0], this.light[1]);
    this.uLight.value = this.light[0].texture;

    let src = this.scene;
    this.bloom.forEach((t, i) => { this.mDown.uniforms.uFirst.value = i ? 0 : 1; this.pass(this.mDown, t, src); src = t; });
    for (let i = this.up.length - 1; i >= 0; i--) { this.mUp.uniforms.uK.value = 0.92; this.pass(this.mUp, this.up[i], src, this.bloom[i]); src = this.up[i]; }
    const f = this.mFinal.uniforms;
    f.uBloom.value = src.texture;

    f.uUseDof.value = this.dof && this.dofOn ? 1 : 0;
    if (f.uUseDof.value) {
      const a = this.focus[this.fi], b = this.focus[1 - this.fi]; this.fi = 1 - this.fi;
      this.pass(this.mFocus, b, a);
      c.uFocusTex.value = b.texture;
      this.pass(this.mDofA, this.dof[0], this.scene);
      this.pass(this.mDofB, this.dof[1], this.dof[0]);
      f.uDofTex.value = this.dof[1].texture;
    }
    f.uExpo.value = exposure;
    this.pass(this.mFinal, null, this.scene);
  }

  dispose() {
    for (const t of [this.scene, ...this.light, ...this.bloom, ...this.up, ...(this.dof || []), ...this.focus]) t.dispose();
  }
}
