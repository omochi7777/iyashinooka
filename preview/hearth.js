import * as T from '../vendor/three/three.module.min.js';
import { Kit, patch } from '../js/kit.js';
import { chest } from '../js/models/chest.js';
import { lantern } from '../js/models/lantern.js';
import { kettle, teacup, vase } from '../js/models/tea.js';
import { stem,vec,put,shade,bead,surface,TAU } from '../js/models/form.js';

function light(group, x, y, z) {
  const lamp = new T.PointLight('#ff9a39',.035,.94,1.86);
  const halo = new T.Mesh(new T.PlaneGeometry(.35,.35),new T.ShaderMaterial({
    uniforms: { strength: { value: 1 } }, transparent: true, depthWrite:false, blending: T.AdditiveBlending,
    vertexShader: `varying vec2 p;
      void main(){
        p=uv*2.-1.;
        vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
        gl_Position=projectionMatrix*(center+vec4(position.xy,.02,0.));
      }`,
    fragmentShader: `varying vec2 p; uniform float strength;
      void main(){
        float r=length(p*vec2(1.,.91));
        float a=exp(-9.*r*r)*.37+exp(-35.*r*r)*.72+exp(-122.*r*r);
        gl_FragColor=vec4(vec3(1.,.39,.07)*strength,a);
      }`,
  }));
  halo.renderOrder=9;
  lamp.position.set(x,y,z);
  halo.position.copy(lamp.position);
  group.add(lamp,halo);
  return (t,dusk)=>{
    const flutter=1+.031*Math.sin(t*5.4)+.018*Math.sin(t*11.7+.3)+.012*Math.sin(t*18);
    lamp.intensity=(dusk?.183:.016)*flutter;
    halo.material.uniforms.strength.value=(dusk?1.96:.46)*flutter;
    lamp.position.x=x+.0019*Math.sin(t*3)+.0013*Math.cos(t*7.3);
  };
}

export function deskView(mats) {
  const k = new Kit(120), group = new T.Group();
  chest(k);
  runner(k);
  k.at(-.281,.724,.006,-.11,()=>vase(k));
  k.at(.336,.72,.111,.568,()=>spoon(k));
  k.at(.288,.72,-.052,.078,()=>lantern(k));
  k.at(-.023,.72,.012,-.107,()=>kettle(k));
  k.at(.158,.72,.102,-.17,()=>teacup(k));
  for (const [x,z,a,c] of [[-.181,.108,.15,'#ffd780'],[-.191,.098,-.32,'#f8cc78'],[-.232,.123,.93,'#f9edd5'],[-.366,-.005,.83,'#e77d5b']]) {
    bead(k,[x,.7245,z],[.011,.0018,.005],c,'petal',[.1,a,.09]);
  }
  const parts=k.build(mats,'desk');
  parts.traverse(o=>{ if (o.material===mats.clear) o.castShadow=false; });
  group.add(parts);
  const flame=light(group,.288,.842,-.052);
  const feet = [-.351,.351].flatMap(x=>[-.147,.147].map(z=>[x,z,.071,0]));
  for(const [x,z,r,y] of [...feet,[.288,-.052,.093,.7206],[-.023,.012,.109,.7206],[.158,.102,.089,.7206],[-.281,.006,.074,.725]]) {
    const shadow = new T.Mesh(new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),new T.ShaderMaterial({
      transparent:true, depthWrite:false,
      vertexShader:'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 p;void main(){float a=1.-smoothstep(.33,.97,length(p));gl_FragColor=vec4(.034,.009,.003,a*.78);}',
    }));
    shadow.position.set(x,y,z); shadow.scale.setScalar(r*1.25);shadow.renderOrder=-3;
    group.add(shadow);
  }
  return { group, size:1.33, width:1.37, narrow:1.18, height:1.415, target:[0,.532,0], sky:['#204d48','#99704e','#a1825e'],
    night:['#13233b','#533939','#382931'],sun:[-1.45,1.50,.98],duskDir:[-2.6,1.,1.55],
    pitch:.301, yaw:-.409, aperture:.81, fov:25,shift:-.124,
    animate(t,s){flame(t,s.light);},
    illuminate(dusk,s) {
      if (!dusk) { s.hemi.intensity=.46; s.rim.intensity=1.68; s.scene.environmentIntensity=.29;s.exposure=.86; s.key.intensity=3.61; }
      else { s.hemi.intensity=.45; s.key.intensity=1.28; s.key.color.set('#ffca8f'); s.rim.intensity=1.14; s.scene.environmentIntensity=.15; }
    }
  };
}

export function detailView(mats) {
  return { ...deskView(mats), size:.84, shadow:1.1, width:.966,narrow:.91,height:.603, target:[0,.85,.012],
    yaw:.072,pitch:.298,shift:-.042,aperture:.63,fov:24 };
}


// 左端に掛けた小さな織物。糸の縞とフリンジにも曲面のたわみを反映
function runner(k) {
  const cloth = new T.CatmullRomCurve3([[-.134,.7228],[-.32,.723],[-.405,.723],[-.428,.721],
    [-.438,.709],[-.44,.65],[-.429,.568],[-.436,.52]].map(([x,y])=>vec(x,y,0)));
  const deck=(u,v)=>{
    const p=cloth.getPointAt(u), f=Math.max(u-.565,0)*2.3, z=(v-.5)*.298+.019-u*.021;
    const d=.008*Math.sin(z*126+u*5)+.004*Math.cos(z*56-u*4);
    return [p.x+f*d,p.y+.041*d+.005*f*Math.sin(v*17),z];
  };
  const pattern=(i,j)=>{
    const h=Math.min(47-j,j), w=Math.min(79-i,i);
    if(h===1||w===1) return '#d88842';
    if(h===3||w===3||w===8) return '#a1362b';
    if(w>3&&w<8) return (i+j)%4===0?'#ecbb5c':'#f9e4cb';
    return ['#feeace','#f5b98e','#c7654c'][(Math.floor(i/3)%2)+(Math.floor(j/3)%2)];
  };
  put(k,patch(80,48,pattern,deck),'linen');
  for(let i=0;i<46;i++){
    const [x,y,z]=deck(1,(i+.5)/46);
    stem(k,[[x,y,z,.00145],[x-.001,y-.008,z,.00136],[x-.002+k.r()*.005,y-.016-.012*k.r(),z+.003,.00075]],
      i%4?'#f7ce9c':'#f6e4bf','linen',{n:3,sides:4});
  }
}

function spoon(k){
  const c='#d39e5f';
  stem(k,[[0,.008,.042,.003],[0,.009,.026,.003],[0,.009,-.01,.0021],[0,.005,-.063,.0031],
    [0,.0026,-.074,.004]],c,'brass',{n:18,sides:8});
  bead(k,[0,.003,-.074],[.007,.002,.012],c,'brass');
  put(k,surface(22,12,(u,v)=>{
    const a=TAU*u, t=Math.sin(v*3.1415),outside=v<.5;
    const y=.0015+.008*t*t+(outside?-.0014:.0);
    return [vec(.0165*t*Math.sin(a),y,.049+.024*t*Math.cos(a)),outside?c:shade(c,.83)];
  },{loop:true}),'brass');
}

