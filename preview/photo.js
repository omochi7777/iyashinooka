// 小さな模型を撮影するための仕上げ。HDR のまま接触影、ピント、光のにじみを合成。
import * as T from '../vendor/three/three.module.min.js';

const head = `
  varying vec2 vUv;
  uniform sampler2D src, depth, soft;
  uniform vec2 px, clip;
  uniform float focus, lens, scale, aperture, exposure;
  float zAt(vec2 q) {
    return clip.x*clip.y / (clip.y-texture2D(depth,q).x*(clip.y-clip.x));
  }
  float noise(vec2 p) { return fract(52.982*fract(dot(vec2(0.06711056,0.00583715),p))); }
  vec3 point(vec2 q, float z) { return vec3((q-0.5)*vec2(px.y/px.x,1.0)*z*lens,-z); }
  vec2 spin(vec2 d) { return mat2(-0.737369,0.67549,-0.67549,-0.737369)*d; }
`;
const relief = `
  void main() {
    vec2 q = vUv;
    float z = zAt(q);
    vec3 rgb = texture2D(src,q).rgb;
    vec3 p = point(q,z), N = normalize(cross(dFdx(p),dFdy(p)));
    float o = 0.0;
    float rnd = noise(gl_FragCoord.xy);
    vec2 d = vec2(cos(rnd*6.28), sin(rnd*6.28));
    if (z < clip.y*0.92) {
      float r = min(0.18, scale * 0.074 / (lens*z));
      for(int i=0;i<24;i++){
        float f = (float(i)+rnd+0.2)/24.;
        vec2 t = q + d * (r*f*f + px.y*2.) * vec2(px.x/px.y,1.);
        vec3 v = point(t,zAt(t)) - p;
        float l = length(v);
        float w = 1.0-smoothstep(0.018,0.086,l/scale);
        o += w * max(0.0,dot(v,N)/max(1e-6,l)-0.045-0.00038*scale/max(1e-6,l));
        d = spin(d);
      }
    }
    gl_FragColor = vec4(rgb,clamp(1.0-o/16.,0.33,1.0));
  }
`;
const radiance = `
  void main(){
    vec2 d=px*4.;
    vec3 s = vec3(0.);
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++) {
      vec3 c = texture2D(src,vUv+d*vec2(i,j)).rgb;
      s += max(c-vec3(0.92),0.)/(1.+0.15*max(c.r,max(c.g,c.b)));
    }
    gl_FragColor=vec4(s/9.,1.);
  }
`;
const expose = `
  float blur(float z) { return clamp((z-focus)/z * aperture * focus/scale, -1.,1.); }
  vec3 film(vec3 c) {
    c *= exposure;
    c = max(vec3(0.),(c - vec3(0.004)));
    vec3 f = (c*(1.85*c+0.36))/(c*(1.68*c+1.07)+0.156);
    float l = dot(f,vec3(.23,.69,.08));
    f = mix(vec3(l),f,0.985);
    f = mix(f*vec3(.92,.991,1.018)+vec3(.007,.009,.012), f*vec3(1.035,1.,.938), smoothstep(.05,.68,l));
    return clamp(f,0.,1.);
  }
  void main(){
    float z = zAt(vUv);
    float f = blur(z), rnd = noise(gl_FragCoord.xy);
    vec4 pixel = texture2D(src,vUv);
    float ao = pixel.a, sum = 1.;
    for(int x=-2;x<=2;x++) for(int y=-2;y<=2;y++) {
      vec2 q = vUv+vec2(x,y)*px*1.16;
      float d = abs(zAt(q)-z)/scale;
      float w = exp(-d*360.0 - float(x*x+y*y)*.2);
      ao += texture2D(src,q).a*w; sum += w;
    }
    vec3 c = pixel.rgb * mix(vec3(.22,.13,.09),vec3(1.),ao/sum);
    vec2 dir=vec2(cos(rnd*6.28),sin(rnd*6.28)), bloomDir = dir;
    vec3 glow = vec3(0.);
    vec2 dp = vec2(px.x/px.y,1.);
    for (int j=0;j<16;j++){
      float s = float(j)/16.;
      glow += texture2D(soft,vUv+bloomDir*dp*(.003+.098*s*s)).rgb;
      bloomDir = spin(bloomDir);
    }
    if (abs(f) > 0.048) {
      float r = max(0.,(abs(f)-0.045))*0.016;
      vec3 m = c; float count = 1.;
      for(int i=0;i<32;i++){
        vec2 q = vUv + dir * dp * sqrt((float(i)+rnd)/32.)*r;
        float zn = zAt(q), ff = blur(zn);
        float k = f<0.? 1.0 : smoothstep(-.01,.16,ff);
        vec4 s = texture2D(src,q);
        m+=s.rgb*mix(vec3(.22,.13,.09),vec3(1.),s.a)*k; count+=k;
        dir=spin(dir);
      }
      c = mix(c,m/count,smoothstep(.05,.20,abs(f)));
    }
    c += glow/16.*.34;
    vec2 q = vUv-0.5;
    c *= 1.02 - 0.48*dot(q,q);
    c = pow(film(c),vec3(1./2.2));
    c += (rnd-0.5)*0.019;
    gl_FragColor=vec4(c,1.);
  }
`;

export class Photo {
  constructor(renderer) {
    this.r = renderer;
    const type = renderer.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType;
    this.raw = new T.WebGLRenderTarget(4, 4, { type, samples: 4, depthTexture: new T.DepthTexture(4, 4, T.UnsignedIntType) });
    this.lit = new T.WebGLRenderTarget(4, 4, { type, depthBuffer: false });
    this.bright = new T.WebGLRenderTarget(4, 4, { type, depthBuffer: false });
    const u = this.u = {
      src: {value:null}, depth: {value:this.raw.depthTexture}, soft: {value:null},
      px: {value:new T.Vector2()}, clip: {value:new T.Vector2()}, focus: {value:1}, lens: {value:1},
      scale: {value:1}, aperture: {value:1}, exposure: {value:1},
    };
    const pass = fragmentShader => new T.ShaderMaterial({
      uniforms:u, depthTest:false, depthWrite:false,
      vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: head + fragmentShader,
    });
    this.ao = pass(relief); this.bloom = pass(radiance); this.develop = pass(expose);
    this.cam = new T.OrthographicCamera(-1,1,1,-1,0,1);
    this.quad = new T.Mesh(new T.PlaneGeometry(2,2), this.ao);
    this.quad.frustumCulled = false;
  }

  resize(w,h) {
    this.raw.setSize(w,h);
    this.lit.setSize(w,h);
    this.bright.setSize(Math.ceil(w / 5),Math.ceil(h / 5));
    this.u.px.value.set(1/w,1/h);
  }

  shoot(scene, camera, focus, scale, aperture, exposure) {
    const r = this.r, u = this.u;
    u.clip.value.set(camera.near,camera.far);
    u.focus.value = focus; u.lens.value = 2 / camera.projectionMatrix.elements[5];
    u.scale.value = scale; u.aperture.value = aperture; u.exposure.value = exposure;
    r.setRenderTarget(this.raw); r.render(scene,camera);
    const blit = (mat, src, dst) => {
      this.quad.material = mat;
      u.src.value = src.texture;
      r.setRenderTarget(dst);
      r.render(this.quad,this.cam);
    };
    blit(this.ao,this.raw,this.lit);
    blit(this.bloom,this.lit,this.bright);
    u.soft.value = this.bright.texture;
    blit(this.develop,this.lit,null);
  }
}

