// 水面。映り込み・きらめき・波紋・岸辺の泡。
// 水中の色と水底の光の網は、水中にある物それぞれのシェーダー側(materials.js)で計算している
import * as THREE from '../vendor/three/three.module.min.js';
import { U } from './env.js';
import { COMMON } from './materials.js';

const MAX_RIPPLES = 14;

export class Water {
  constructor(scene, { reflScale = 0.5, detail = true }) {
    this.scale = reflScale;
    this.cam = new THREE.PerspectiveCamera(); this.cam.userData.mirror = true;
    this.mat = new THREE.Matrix4();
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: detail ? 2 : 0 });
    this.rt.texture.generateMipmaps = false;
    this.ripples = Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(0, 0, -99, 0));
    this.next = 0;
    this.u = { ...U, uRefl: { value: this.rt.texture }, uReflMat: { value: this.mat }, uRip: { value: this.ripples } };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, premultipliedAlpha: true, depthWrite: true,
      defines: { NR: MAX_RIPPLES, DETAIL: detail ? 1 : 0 },
      vertexShader: `varying vec3 vP; varying vec4 vR; uniform mat4 uReflMat;
        void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vR = uReflMat * w; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `precision highp float; precision highp sampler3D;
        ${COMMON}
        varying vec3 vP; varying vec4 vR;
        uniform sampler2D uRefl; uniform vec4 uRip[NR];
        vec3 wave(vec2 uv) { vec3 t = texture2D(uWave, uv).xyz; return vec3(t.xy * 2.0 - 1.0, t.z); }
        void main() {
          vec2 p = vP.xz;
          vec3 toC = cameraPosition - vP; float dist = length(toC); vec3 V = toC / dist;
          vec4 A = texture2D(uMapA, mapUV(p)); float sea = texture2D(uMapB, mapUV(p)).a;
          float depth = max(-A.r, 0.0);
          float t = uTime;

          // ---- 波: 池はおだやか、海は少し大きく ----
          float gust = texture2D(uNoise, p * 0.009 + t * vec2(0.004, 0.003)).r;
          vec3 w1 = wave(p * 0.047 + t * vec2(0.0065, 0.0040));
          vec3 w2 = wave(p.yx * 0.111 - t * vec2(0.0100, 0.0075));
          vec3 w3 = wave(p * 0.293 + t * vec2(-0.016, 0.021));
          vec2 n = w1.xy * mix(0.050, 0.150, sea) + w2.xy * mix(0.055, 0.120, sea) + w3.xy * mix(0.035, 0.070, sea);
          n *= mix(0.55, 1.35, smoothstep(0.3, 0.7, gust)) * mix(0.35, 1.0, smoothstep(0.0, 0.5, depth));
          vec2 fine = wave(p * 0.83 + t * vec2(0.035, -0.027)).xy;

          // ---- 波紋 ----
          float ring = 0.0;
          for (int i = 0; i < NR; i++) {
            vec4 r = uRip[i]; float age = t - r.z;
            if (age > 5.0 || age < 0.0) continue;
            vec2 d = p - r.xy; float q = length(d), R = age * 0.62;
            if (q > R + 0.5) continue;
            float env = exp(-pow((q - R) * 4.2, 2.0)) + 0.45 * exp(-pow((q - R * 0.62) * 5.0, 2.0));
            float a = r.w * env * exp(-age * 0.95) * smoothstep(5.0, 3.0, age);
            float s = sin((q - R) * 26.0) * a;
            n += d / max(q, 0.02) * s * 0.34; ring += s;
          }
          float far_ = 1.0 / (1.0 + dist * dist * 0.0009);
          vec3 N = normalize(vec3(-n.x * far_, 1.0, -n.y * far_));
          vec3 Ns = normalize(vec3(-(n.x + fine.x * 0.10) * sqrt(far_), 1.0, -(n.y + fine.y * 0.10) * sqrt(far_)));

          float cosV = mix(SAT(dot(N, V)), 1.0, 0.035 + 0.15 * sea);
          float F = 0.022 + 0.978 * pow(1.0 - cosV, 5.0);

          // ---- 映り込み ----
          vec2 ruv = vR.xy / vR.w;
          vec2 off = n * vec2(0.55, 0.95) * (0.35 + 0.65 * far_) / (1.0 + dist * 0.035);
          vec4 rf = texture2D(uRefl, clamp(ruv + off, 0.002, 0.998));
          #if DETAIL
            // 縦に少し伸ばして、水面らしいにじみを出す
            float st = 0.0035 + 0.006 * sea;
            rf = rf * 0.4 + texture2D(uRefl, clamp(ruv + off * 1.25 + vec2(0.0, st), 0.002, 0.998)) * 0.3
                          + texture2D(uRefl, clamp(ruv + off * 0.75 - vec2(0.0, st), 0.002, 0.998)) * 0.3;
          #endif
          vec3 refl = min(rf.rgb, vec3(6.0));
          float open_ = 1.0 - SAT(rf.a); // 映り込みが空の場所だけ太陽が見える

          // ---- 太陽のきらめき ----
          vec3 H = normalize(V + uSunDir);
          float nh = SAT(dot(Ns, H));
          float rough = mix(420.0, 90.0, smoothstep(5.0, 80.0, dist));
          float spec = pow(nh, rough) * (rough + 8.0) * 0.040;
          float sparkle = pow(SAT(dot(normalize(vec3(-(n.x + fine.x * 0.34), 1.0, -(n.y + fine.y * 0.34))), H)), 900.0) * 46.0;
          sparkle *= smoothstep(60.0, 8.0, dist);
          float Fs = 0.02 + 0.98 * pow(1.0 - SAT(dot(H, V)), 5.0);
          vec3 sun = uSunCol * (spec * 1.2 + sparkle) * (0.10 + 0.90 * Fs) * smoothstep(0.35, 0.95, open_) * smoothstep(0.0, 0.06, uSunDir.y);

          // ---- 水そのものの色: 波の山は光を通して明るい ----
          float crest = SAT((w1.z * 0.55 + w2.z * 0.45 - 0.45) * 2.0);
          vec3 body = uWaterCol * (0.10 + mix(0.34, 0.75, sea) * crest) * smoothstep(0.05, 0.9, depth);

          // ---- 岸辺の泡と、うちよせる薄い水の縁 ----
          float nz = texture2D(uNoise, p * 0.42 + t * 0.012).r, nz2 = texture2D(uNoise, p * 1.3 - t * 0.02).a;
          float lap = sin(depth * mix(30.0, 15.0, sea) - t * 1.15 + nz * 7.0) * 0.5 + 0.5;
          float shore = smoothstep(mix(0.13, 0.42, sea), 0.0, depth);
          float foam = smoothstep(0.62, 0.95, lap * (0.55 + 0.6 * nz)) * shore * mix(0.35, 0.85, sea);
          foam += smoothstep(0.035, 0.0, depth) * 0.45 * smoothstep(0.35, 0.65, nz + nz2 * 0.25);
          foam = SAT(foam) * 0.8;
          vec3 foamC = vec3(0.92, 0.95, 0.93) * (uHemiSky * 1.0 + uSunCol * max(uSunDir.y, 0.2) * 0.9);

          float clearEdge = smoothstep(0.0, 0.03, depth + 0.012);
          float deepA = smoothstep(3.2, 4.8, depth);
          vec3 lampGlow = texture2D(uLampMap, mapUV(p)).rgb * uLamp * 0.05;
          vec3 c = refl * F + body * (1.0 - F) + sun + lampGlow + max(ring, 0.0) * uHemiSky * 0.22;
          float a = F;
          c = mix(c, uWaterCol * (1.0 - F) + refl * F + sun + body, deepA); a = mix(a, 1.0, deepA);
          c = mix(c, foamC, foam); a = mix(a, 1.0, foam);
          c *= clearEdge; a *= clearEdge;

          // 霧(乗算済みアルファなので a で重みづけ)
          vec3 fogged = applyAir(vec3(0.0), vP, cameraPosition);
          float trans = 1.0 - SAT(dot(applyAir(vec3(1.0), vP, cameraPosition) - fogged, vec3(1.0 / 3.0)));
          c = c * (1.0 - trans) + fogged * a;
          gl_FragColor = vec4(c, a);
        }`,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    });
    const g = new THREE.CircleGeometry(700, 64); g.rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false; this.mesh.name = 'water';
    scene.add(this.mesh);
  }

  setSize(w, h) { this.rt.setSize(Math.max(8, Math.floor(w * this.scale)), Math.max(8, Math.floor(h * this.scale))); }

  ripple(x, z, power = 1) {
    this.ripples[this.next].set(x, z, U.uTime.value, power);
    this.next = (this.next + 1) % MAX_RIPPLES;
  }

  /** 水面の下に鏡映しにしたカメラで、映り込みを描く */
  renderReflection(renderer, scene, camera, shadow) {
    const c = this.cam;
    c.projectionMatrix.copy(camera.projectionMatrix);
    c.matrixAutoUpdate = c.matrixWorldAutoUpdate = false;
    // y を反転した視点。左右が裏返らないよう、カメラの上方向も反転させる
    const flip = new THREE.Matrix4().makeScale(1, -1, 1);
    c.matrixWorld.copy(camera.matrixWorld).premultiply(flip).multiply(flip);
    c.matrixWorldInverse.copy(c.matrixWorld).invert();
    c.near = camera.near; c.far = camera.far;

    // 画面座標 → 映り込みテクスチャ座標
    this.mat.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);

    // 水面より下を切り取る斜めの near 面
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.03).applyMatrix4(c.matrixWorldInverse);
    const cp = new THREE.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant), P = c.projectionMatrix, q = new THREE.Vector4();
    q.x = (Math.sign(cp.x) + P.elements[8]) / P.elements[0];
    q.y = (Math.sign(cp.y) + P.elements[9]) / P.elements[5];
    q.z = -1; q.w = (1 + P.elements[10]) / P.elements[14];
    cp.multiplyScalar(2 / cp.dot(q));
    P.elements[2] = cp.x; P.elements[6] = cp.y; P.elements[10] = cp.z + 1; P.elements[14] = cp.w;
    c.projectionMatrixInverse.copy(P).invert();

    // 映すのはレイヤー 1 だけ。ただし影はすべての物から落としたいので、
    // 描画リストを作り終えて影を描く直前にマスクを広げる
    c.layers.set(1);
    const orig = shadow.updateMatrices;
    shadow.updateMatrices = function (l) { c.layers.enableAll(); return orig.call(this, l); };
    this.mesh.visible = false;
    renderer.setRenderTarget(this.rt);
    renderer.clear();
    renderer.render(scene, c);
    this.mesh.visible = true;
    shadow.updateMatrices = orig;
  }
}
