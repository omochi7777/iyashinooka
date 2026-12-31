import * as T from '../vendor/three/three.module.min.js';
import { makeNoise } from '../js/textures.js';
import { finishMaterials } from '../js/models/finish.js';
import { vec, tint } from '../js/models/form.js';
import { Photo } from './photo.js';

function materials(noise, time) {
  const prepare = (mat, { transl, frag }, name) => {
    mat.onBeforeCompile = shader => {
      shader.uniforms.uNoise = { value: noise };
      shader.uniforms.uTime = time;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
          varying vec2 vUv2; varying vec3 grainP; uniform float uTime; `)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vUv2 = uv; grainP = position;
          #ifdef USE_INSTANCING
            vec3 base = instanceMatrix[3].xyz;
            float wave = .14*sin(uTime*1.76+base.x*2.+base.z*1.6)+.04*sin(3.5*uTime+base.z*4.);
            transformed.xz += vec2(.92,.42) * wave * position.y * position.y;
          #endif
          `);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec2 vUv2; varying vec3 grainP; uniform sampler2D uNoise;
          vec4 tri(vec3 p, vec3 n, float scale) {
            vec3 w = n*n; w /= max(0.001,dot(w,vec3(1.)));
            return texture2D(uNoise,p.xy*scale)*w.z+texture2D(uNoise,p.zy*scale)*w.x+texture2D(uNoise,p.xz*scale)*w.y;
          }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
           float drough=0.,det=0.,fuzz=0.;
           vec3 wn = inverseTransformDirection(normalize(vNormal),viewMatrix);
           vec3 vWPos = grainP;
           ${frag}`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
           roughnessFactor = clamp(roughnessFactor+drough,0.12,1.);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          if (det!=0.) {
            vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
            vec3 a1 = cross(py,normal), a2 = cross(normal,px);
            float dv = dot(px,a1);
            vec3 gr = (a1*dFdx(det) + a2*dFdy(det))*sign(dv);
            normal = normalize(normal - .57*gr/max(1.e-12,abs(dv)));
          }`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          float rim = pow(1.-saturate(dot(geometryNormal,geometryViewDir)),2.6);
          float through = saturate(dot(geometryViewDir,-directLight.direction));
          reflectedLight.indirectDiffuse += (diffuseColor.rgb+.095) * rim * (fuzz+.046);
          reflectedLight.directDiffuse += diffuseColor.rgb * directLight.color * RECIPROCAL_PI *
            ${transl.toFixed(3)} * (0.30+0.84*through*through) * saturate(-dot(geometryNormal,directLight.direction));
        `);
    };
    mat.customProgramCacheKey = () => 'studio-' + name;
    return mat;
  };
  const out = finishMaterials(prepare);
  out.clear = new T.MeshPhysicalMaterial({
    vertexColors:true, transparent:true, opacity:0.19, roughness:0.12, clearcoat:1, depthWrite:false,
    specularIntensity:1.7, side:T.DoubleSide,
  });
  out.glow = new T.MeshBasicMaterial({ vertexColors:true, color:new T.Color(4.5,3.3,2.5) });
  return out;
}

// 柔らかい天窓と壁からの反射。外部の画像は使わない。
function softbox(renderer) {
  const w = 256, h = 128, data = new Float32Array(w*h*4);
  for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
    const t = (x+0.5)/w, v = (y+0.5)/h;
    const lamp = (t>0.247 && t<0.374 && Math.abs(t-0.31)>0.004 && v>0.56 && v<0.86 && Math.abs(v-0.71)>0.01) ? 6.8 :
      (t>0.53 && t<0.565 && v>0.5 && v<0.79 ? 3.9 : 0);
    const c = tint('#ac8973','#dfebe0',v).multiplyScalar(0.18+0.45*v);
    data.set([c.r+lamp,c.g+lamp*0.96,c.b+lamp*0.83,1],(x+y*w)*4);
  }
  const map = new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType);
  map.mapping = T.EquirectangularReflectionMapping;
  map.needsUpdate = true;
  const maker = new T.PMREMGenerator(renderer);
  const rt = maker.fromEquirectangular(map);
  maker.dispose(); map.dispose();
  return rt;
}

function backdrop() {
  const uniforms = { top:{value:new T.Color()}, bottom:{value:new T.Color()}, light:{value:new T.Color()} };
  const mat = new T.ShaderMaterial({
    uniforms, depthTest:false, depthWrite:false,
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,.99,1.);}',
    fragmentShader:`varying vec2 vUv;uniform vec3 top,bottom,light;
      void main(){ float d=length((vUv-vec2(.34,.53))*vec2(1.,.78));
        gl_FragColor=vec4(mix(bottom,top,smoothstep(0.,1.,vUv.y))+light*exp(-d*d*6.),1.);
      }`,
  });
  const bg = new T.Mesh(new T.PlaneGeometry(2,2),mat);
  bg.frustumCulled = false;
  bg.renderOrder = -1000;
  return bg;
}

export class Studio {
  constructor(canvas) {
    const r = this.r = new T.WebGLRenderer({ canvas, powerPreference:'high-performance' });
    r.shadowMap.enabled = true;
    r.shadowMap.type = T.PCFSoftShadowMap;
    r.shadowMap.autoUpdate = false;
    r.outputColorSpace = T.LinearSRGBColorSpace;
    this.photo = new Photo(r);
    this.blur = true;
    this.time = { value: 0 };
    this.mats = materials(makeNoise(), this.time);
    this.scene = new T.Scene();
    if (r.extensions.has('EXT_color_buffer_float')) this.scene.environment = softbox(r).texture;
    this.camera = new T.PerspectiveCamera(30,1,.02,150);
    this.key = new T.DirectionalLight();
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048,2048);
    this.rim = new T.DirectionalLight();
    this.hemi = new T.HemisphereLight();
    this.bg = backdrop();
    this.floor = new T.Mesh(new T.PlaneGeometry(200,200).rotateX(-Math.PI/2),
      new T.ShadowMaterial({opacity:.40,color:0x30292b,depthWrite:false}));
    this.floor.receiveShadow = true;
    this.floor.renderOrder = -2;
    this.contact = new T.Mesh(new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),new T.ShaderMaterial({
      transparent:true, depthWrite:false, vertexShader:'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 p;
        void main(){
          float d=length(p);
          float ao=.37*(1.-smoothstep(.49,.87,d))+.53*(1.-smoothstep(.63,.72,d));
          gl_FragColor=vec4(.021,.014,.009,ao);
        }`,
    }));
    this.contact.renderOrder = -1;
    this.scene.add(this.contact);
    this.scene.add(this.bg,this.key,this.key.target,this.rim,this.rim.target,this.hemi,this.floor);
    this.light = 0;
    this.width = this.height = 1;
  }

  resize(w,h) {
    this.width = w; this.height = h;
    this.r.setSize(w,h,false); this.photo.resize(w,h);
    this.camera.aspect = w/h;
    this.camera.updateProjectionMatrix();
  }

  place(view) {
    if (this.view) this.scene.remove(this.view.group);
    this.view = view; this.scene.add(view.group);
    this.floor.position.y = (view.floor ?? 0) - 0.0002;
    this.floor.visible = view.floor !== false;
    this.contact.visible = !!view.contact;
    if (view.contact) {
      const [x,z,rx,rz] = view.contact;
      this.contact.position.set(x,this.floor.position.y+.0001,z);
      this.contact.scale.set(rx*1.5,1,rz*1.5);
    }
    const scale = view.size;
    const shadow = this.key.shadow, half = (view.shadow || scale)*0.82;
    Object.assign(shadow.camera, { left:-half, right:half, top:half, bottom:-half, near:0.1*scale, far:7*scale });
    shadow.bias = -0.00022;
    shadow.normalBias = scale*0.00084;
    shadow.camera.updateProjectionMatrix();
    this.illuminate(this.light);
    this.reset();
  }

  reset() {
    const { yaw=0, pitch=0.3, target } = this.view;
    this.yaw = yaw; this.pitch = pitch; this.zoom = 1;
    this.at = vec(...target);
  }

  illuminate(mode) {
    const v = this.view, s = v.size, dusk = !!mode, ctr = vec(...(v.center || v.target));
    this.light = mode;
    const [top,bottom,light] = dusk ? (v.night || ['#293c57','#68778a','#383644']) : v.sky;
    const u = this.bg.material.uniforms;
    u.top.value.set(top); u.bottom.value.set(bottom); u.light.value.set(light);
    const dir = dusk ? v.duskDir || [-1.5,0.85,-0.65] : v.sun || [-1.25,1.7,1.15];
    this.key.target.position.copy(ctr);
    this.key.position.copy(ctr).addScaledVector(vec(...dir).normalize(),s*3.1);
    this.key.color.set(dusk ? '#ffb367' : '#ffe3b2');
    this.key.intensity = dusk ? 2.35 : 4.52;
    this.rim.target.position.copy(ctr);
    this.rim.position.copy(ctr).addScaledVector(vec(1.5,1.04,-1.9),s);
    this.rim.color.set(dusk ? '#aacaed' : '#fff0cb'); this.rim.intensity = dusk ? 1.12 : 1.26;
    this.hemi.color.set(dusk ? '#90b3e0' : '#e1f1ff');
    this.hemi.groundColor.set(dusk ? '#aa766b' : '#e5b58e'); this.hemi.intensity = dusk ? 0.63 : 0.72;
    this.scene.environmentIntensity = dusk ? 0.28 : 0.48;
    this.exposure = (dusk ? 0.94 : 0.89) * (v.exposure || 1);
    v.illuminate?.(dusk,this);
    this.r.shadowMap.needsUpdate = true;
  }

  span() {
    const v = this.view;
    const aspect = this.camera.aspect;
    const portrait = Math.min(1,Math.max(0,(1.40-aspect)/.57));
    const width = v.width+(v.narrow ? (v.narrow-v.width)*portrait : 0);
    return Math.max(v.height,width/aspect)/this.zoom;
  }

  // 画面の横・縦方向に注視点をずらす。操作量は画面の高さに対する割合。
  pan(x,y) {
    const v = this.view, u = this.span(), a = this.pitch, b = this.yaw;
    this.at.addScaledVector(vec(Math.cos(b),0,-Math.sin(b)),u*x);
    this.at.addScaledVector(vec(-Math.sin(a)*Math.sin(b),Math.cos(a),-Math.sin(a)*Math.cos(b)),u*y);
    const origin = vec(...v.target);
    this.at.sub(origin).clampLength(0,(v.pan || v.height) * .52).add(origin);
  }

  draw(t) {
    const v = this.view, c = this.camera;
    this.time.value = t;
    const f = this.zoom, a = this.pitch, b = this.yaw;
    const span = this.span();
    c.fov = v.fov || 27;
    const d = span/(2*Math.tan(c.fov*Math.PI/360));
    c.near = Math.max(v.size * 0.002,d-v.size*1.8); c.far = d+v.size*6;
    c.position.set(d*Math.cos(a)*Math.sin(b),d*Math.sin(a),d*Math.cos(a)*Math.cos(b)).add(this.at);
    c.lookAt(this.at);
    c.updateProjectionMatrix(); c.updateMatrixWorld();
    v.animate?.(t,this);
    const focus = d + (v.shift || 0)/f;
    this.photo.shoot(this.scene,c,focus,v.size,this.blur ? v.aperture ?? 1.15 : 0,this.exposure);
  }
}

