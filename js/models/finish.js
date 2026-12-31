// 村と見本台で共用する表面仕上げ。光と影は各シーンのものを使う。
// 木は部品の長辺に沿う UV、ほかは立体の 3 方向から細かい粒を重ねる。
import * as T from '../../vendor/three/three.module.min.js';

const timber = `
  vec2 st = vUv2 * vec2(1.2, 3.4);
  vec4 whirl = texture2D(uNoise, st * 0.41);
  st.y += (whirl.r - 0.5) * 0.046;
  vec4 grain = texture2D(uNoise, st);
  float pores = texture2D(uNoise, st * vec2(2.6, 1.5)).a;
  float v = grain.g * 0.60 + texture2D(uNoise, st * vec2(0.24, 0.46)).g * 0.40;
  diffuseColor.rgb *= (0.46 + 0.83 * v + 0.24 * pores);
  diffuseColor.rgb *= mix(vec3(0.96,0.92,0.87),vec3(1.10,1.08,1.05),whirl.r);
  det = v * 0.00115 + pores * 0.00032;
`;

const powder = `
  vec4 a = tri(vWPos, wn, 1.7), b = tri(vWPos, wn, 5.8);
  diffuseColor.rgb *= (0.838 + 0.15 * a.r + 0.17 * b.a);
  det = a.r * 0.0007 + b.a * 0.00014;
`;

export const finishes = {
  petal: [0.90, 0, 0.36, `
    vec4 velvet = tri(vWPos, wn, 2.7);
    diffuseColor.rgb *= 0.86 + 0.18 * velvet.a + 0.10 * velvet.r;
  `],
  bark: [0.93, 0, 0, timber + `
    diffuseColor.rgb *= 0.70 + 0.68 * grain.r;
    det += whirl.g * 0.012;
  `],
  oak: [0.64, 0, 0, timber],
  paint: [0.73, 0, 0, timber + `
    float wear = smoothstep(0.65, 0.78, grain.a * 0.54 + whirl.r * 0.26 + grain.b * 0.20);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36,0.166,0.067), wear * 0.84);
    drough = (grain.r - 0.5) * 0.42;
  `],
  wicker: [0.86, 0, 0, timber],
  brass: [0.34, 0.55, 0, powder + `
    drough = 0.29 * (a.r - 0.37);
    diffuseColor.rgb *= 0.76 + 0.48 * a.r;
  `],
  enamel: [0.235, 0.035, 0, powder + `
    drough = 0.10 * (a.r - 0.45);
    det *= 0.10;
  `],
  earthen: [0.87, 0, 0, powder + `
    diffuseColor.rgb *= 0.68 + 0.44 * a.r + 0.22 * b.a;
    det += a.g * 0.0016;
  `],
  linen: [0.97, 0, 0.1, `
    vec4 threads = tri(vWPos, wn, 5.3);
    diffuseColor.rgb *= 0.72 + 0.52 * threads.a;
    det = threads.g * 0.00065 + threads.a * 0.00024;
    fuzz = 0.21;
  `],
  skin: [0.45, 0, 0.04, powder + `
    diffuseColor.rgb *= mix(vec3(1.),vec3(1.18,0.9,0.72),smoothstep(0.51,0.78,a.r));
    drough = (a.r - 0.45) * 0.29;
    det *= 0.28;
  `],
  trout: [0.42, 0.045, 0.07, powder],
  fin: [0.53, 0.02, 0.32, powder],
  carafe: [0.12, 0.05, 0, `
    vec3 view = normalize(vWPos - cameraPosition);
    vec3 ref = reflect(view,wn);
    float edge = pow(1.0-abs(dot(view,wn)),2.2);
    float windowLight = pow(max(0.,dot(ref,normalize(vec3(-.45,.41,.78)))),64.);
    emis += vec3(.034,.035,.027)+skyColor(ref)*(.027+.49*edge)+vec3(.92,.86,.7)*windowLight;
    diffuseColor.a=.074+.72*edge+.17*windowLight;
  `],
  glassBead: [0.145, 0.06, 0, ''],
};

export function finishMaterials(make) {
  const mats = {};
  for (const [name, [roughness, metalness, transl, frag]] of Object.entries(finishes)) {
    const side = ['petal','linen','fin'].includes(name) ? T.DoubleSide : T.FrontSide;
    const m = new T.MeshStandardMaterial({ roughness, metalness, vertexColors: true, side });
    if(name==='carafe'){m.transparent=true;m.depthWrite=false;}
    const mat = mats[name] = make(m, { transl, frag }, name);
    // 細い茎が1画素の一部にだけ写るとき、三角形の外で頂点色を補間すると負の色になる。
    // MSAA のサンプルが実際に覆う点で補間し、ぼかしに黒い点が広がるのを防ぐ。
    const prepare = mat.onBeforeCompile;
    mat.onBeforeCompile = (shader, renderer) => {
      prepare.call(mat, shader, renderer);
      for (const type of ['vertex','fragment']) {
        const chunk = 'color_pars_' + type, source = type + 'Shader';
        shader[source] = shader[source].replace('#include <' + chunk + '>',
          T.ShaderChunk[chunk].replaceAll('varying ', 'centroid varying '));
      }
    };
  }
  return mats;
}

