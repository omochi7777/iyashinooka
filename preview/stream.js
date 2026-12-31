import * as T from '../vendor/three/three.module.min.js';
import { Kit, blob } from '../js/kit.js';
import { fishModels } from '../js/models/fish.js';
import { bendFish } from '../js/models/yamame.js';
import { stem, leaf, TAU, tint } from '../js/models/form.js';
import { rng, smooth } from '../js/rand.js';
import { makeCaustics } from '../js/textures.js';

function swims(fish) {
  const bend=bendFish(fish);
  return t=>{
    const phase=t*4.28;
    bend(fish,t);
    fish.position.set(.021*Math.cos(t*.76),.013*Math.sin(t*1.21),.008*Math.cos(phase));
    fish.rotation.set(.056,(fish.name==='karei'?1:-1)*TAU*.25+.044*Math.sin(phase),.045+.034*Math.cos(t*1.3),'YXZ');
  };
}

function waterMaterials(mats,time,night) {
  const caustic=makeCaustics(96,18), out={};
  for(const name of ['earthen','petal','trout','fin','glassBead']) {
    const base=mats[name], mat=out[name]=base.clone();
    const amount=name==='trout'||name==='glassBead'? .21 : .56;
    mat.customProgramCacheKey=()=> 'stream-'+name;
    mat.onBeforeCompile = sh=>{
      base.onBeforeCompile(sh);
      sh.uniforms.uPool={value:caustic}; sh.uniforms.uClock=time; sh.uniforms.uNight=night;
      sh.fragmentShader = 'uniform highp sampler3D uPool; uniform float uClock, uNight;\n' + sh.fragmentShader
        .replace('#include <opaque_fragment>',`
        vec3 wp = cameraPosition - (vec4(vViewPosition,0.)*viewMatrix).xyz;
        vec2 q = wp.xz+vec2(.38,-.4)*wp.y;
        float ca = texture(uPool, vec3(q*.93,uClock*.063)).r * 4.7;
        float cb = texture(uPool, vec3(q.yx*.66+.3,uClock*.049)).r * 4.2;
        outgoingLight *= 1.+(ca*cb-.66)*${amount.toFixed(2)}*(.79-.6*uNight);
        outgoingLight += vec3(.001,.005,.009)*(.5+.33*normal.y);
        outgoingLight = mix(outgoingLight,vec3(.025,.245,.251),smoothstep(.26,1.6,length(vViewPosition)-length(cameraPosition))*.54);
        #include <opaque_fragment>`);
    };
  }
  return out;
}

function banks(mats) {
  const k=new Kit(48), r=rng(77);
  for(let i=0;i<200;i++) {
    const x=r.range(-1.6,1.6), z=r.range(-1.55,1.25), s=r.range(.043,.224);
    const c=r.pick(['#557071','#36747a','#52867d','#83a199','#84928c','#aab6a0']);
    const rock = blob(s,2,.24,i);
    k.add(rock,x,-.515+Math.abs(x)*.053,z,(u,v)=>tint('#193d43',c,smooth(-s*.45,s*.74,v)),
      'earthen',{s:[r.range(.96,1.68),r.range(.45,.93),1],r:[r.range(-.24,.24),i,0]});
  }
  for(const [x,z,h] of [[-.78,-.14,.37],[.813,-.22,.42],[.51,-.92,.64],[.66,.28,.25],[-.59,.34,.245],[-.48,-.71,.34],[-1.17,-.9,.79],[.94,.57,.84]]) {
    for(let j=0;j<18;j++){
      const a=j*2.4, H=h*r.range(.62,1.42), span=r.range(.08,.25);
      leaf(k,[x+r.range(-.09,.09),-.48,z+r.range(-.07,.07)],a,span,H,.017,H*r.range(.038,.091),
        '#145052',r.pick(['#4d9c78','#78af60','#7baf7f','#3d9899']),
        {n:13,twist:r.range(-.8,.8),ripple:.31,bend:.51,drift:r.range(-.16,.16)});
    }
  }
  for(const [x,z,h] of [[.72,-.37,.66],[-.77,-.26,.51],[-.36,-.86,.47],[1.04,.13,.75],[.42,-.71,.32]]){
    const path=t=>[x+.12*Math.sin(t*2.9+x),-.46+h*t,z+.092*t];
    stem(k,[0,.32,.56,.82,1].map(t=>[...path(t),.007-.005*t]),'#4b9169','petal',{n:18});
    for(let j=0;j<18;j++){
      const t=.14+j*.048;
      leaf(k,path(t),j*2.4,.119*(1-.68*t),.08-.043*t,.017,.027-.01*t,'#408766','#a0c968',{n:7,cup:.27,twist:.43,round:true});
    }
  }
  return k.build(mats,'stream-bed');
}

function shimmer(group,time,night) {
  const veil = new T.Mesh(new T.PlaneGeometry(2,2), new T.ShaderMaterial({
    transparent:true,depthWrite:false,depthTest:true,uniforms:{time,night},
    vertexShader:'varying vec2 p; void main(){p=uv;gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader:`
      varying vec2 p; uniform float time,night;
      void main() {
        float v=(p.x-.26)/(.93+1.0-p.y)-.25*(1.-p.y);
        float w=.56+.19*sin(34.*v+time*.56)+.13*sin(58.*v+time*.43)+.12*sin(89.*v-time*.39);
        float light=w*w*w * smoothstep(.0,.98,p.y)*exp(-3.5*v*v);
        gl_FragColor=vec4(mix(vec3(.93,1.36,1.08),vec3(.25,.67,1.0),night),light*(.42-night*.25));
      }`,
  }));
  veil.frustumCulled=false; veil.renderOrder=-3; group.add(veil);
  const r=rng(261), dots=[];
  for(let i=0;i<540;i++){
    const x=r.range(-1.2,1.2),y=r.range(-.68,.8),z=r.range(-1.2,1.2);
    if(Math.abs(x)<.59&&Math.abs(z)<.39 && y>-.25&&y<.26)continue;
    dots.push(x,y,z);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(dots,3));
  const dust=new T.Points(geo,new T.ShaderMaterial({
    transparent:true, depthWrite:false, blending:T.AdditiveBlending, uniforms:{time},
    vertexShader:`uniform float time; varying float c;
      void main(){ vec3 p=position; p.x+=sin(time*.32+p.y*14.)*.047; p.y+=sin(time*.68+p.z*18.)*.039;
        c=.5+.5*sin(time*.97+position.x*254.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=(2.4+4.*c)/max(gl_Position.w,.45); }`,
    fragmentShader:`varying float c; void main(){float a=length(gl_PointCoord-.5);gl_FragColor=vec4(.75,1.,.88,(1.-smoothstep(.14,.45,a))*c*.49);}`,
  }));
  group.add(dust);
  const glass=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec3 n; void main(){n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 n;void main(){
      vec3 N=normalize(n); float shine=pow(max(dot(N,normalize(vec3(-.4,.67,.59))),0.),34.);
      float rim=pow(max(1.-abs(N.z),0.),1.52);
      gl_FragColor=vec4(vec3(.47,.87,.93)+shine*1.57+rim*.48,.026+.79*rim+.87*shine);
    }`,
  });
  const bubbles=[], ball=new T.SphereGeometry(1,18,12);
  for(const [x,z,h] of [[-.55,.144,.0127],[.55,.08,.011],[-.75,.28,.006],[.17,-.54,.012]]){
    for(let i=0;i<7;i++) {
      const m=new T.Mesh(ball,glass); group.add(m);
      const s=h*r.range(.49,1.61);
      bubbles.push({m,x:x+r.range(-.08,.08),z,phase:r(),s});
    }
  }
  return t=>bubbles.forEach(({m,x,z,s,phase})=>{
    const v=(phase+t*.066)%1;
    m.position.set(x+.021*Math.sin(v*TAU*1.9),v*.98-.39,z+.088*v);
    m.scale.setScalar(s*smooth(0,.12,v)*smooth(1,.81,v));
  });
}

export function streamView(mats) {
  const group=new T.Group(), time={value:0},night={value:0};
  const wet=waterMaterials(mats,time,night), cache=new Map();
  const bubbles=shimmer(group,time,night);
  group.add(banks(wet));
  let current;
  function chooseFish(id){
    if(!cache.has(id)){
      const k=new Kit(7);
      fishModels[id](k);
      const fish=k.build(wet,id);
      cache.set(id,{fish,pose:swims(fish)});
    }
    if(current)group.remove(current.fish);
    current=cache.get(id);
    group.add(current.fish);
    current.pose(time.value);
  }
  chooseFish('yamame');
  return {
    chooseFish, group, size:1.2, width:1.51, narrow:1.155, height:.83, target:[.012,-.049,0], pitch:.15, yaw:-.36,
    shift:-.167, aperture:.78, fov:26, floor:false, sky:['#53b5b5','#14425a','#2b675a'],
    night:['#286781','#112843','#164153'],sun:[-.63,1.17,.47],
    animate(t,s) {
      current.pose(t);bubbles(t);time.value=t;
      s.r.shadowMap.needsUpdate=true;
    },
    illuminate(dusk,s) {
      night.value=Number(dusk);
      s.key.color.set(dusk?'#9dcce8':'#ffedc5');s.key.intensity=dusk?3.13:4.28;
      s.hemi.groundColor.set(dusk?'#5288a4':'#7db4bc');s.hemi.intensity=dusk?.85:.78;
      s.rim.color.set('#b4f5fc');s.rim.intensity=dusk?1.10:1.48;s.scene.environmentIntensity=dusk?.22:.33;s.exposure=dusk?1.02:.81;
    },
  };
}

