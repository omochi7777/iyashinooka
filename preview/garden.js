import { appleTree } from '../js/models/tree.js';
import { gardenBench } from '../js/models/bench.js';
import * as T from '../vendor/three/three.module.min.js';
import { Kit, blob } from '../js/kit.js';
import { rng, lerp, noise3, smooth } from '../js/rand.js';
import { TAU, vec, tint, put, surface, bead } from '../js/models/form.js';
import { tuft } from '../js/models/meadow.js';

// 地面と株で同じ関数を参照し、足元が浮かないようにする
function height(x,z) {
  return 0.04 * Math.sin(3*x + z) + 0.05 * Math.sin(2*z - x) +
    0.065 * (noise3(x * 4, 0.3, z*4) - 0.5);
}
function hill(k) {
  const g = surface(128,58,(u,t) => {
    const a = -TAU*u, r = .001 + t*(2.47 + .068*Math.sin(a*5)+.052*Math.sin(a*3+1.7));
    const x = Math.cos(a)*r, z = Math.sin(a)*r*.80, y = height(x,z)-.087*smooth(.95,1,t);
    const n = noise3(x*3,0.1,z*3);
    const color = tint('#314d32','#9ca85b', n).multiplyScalar(0.54+noise3(x*26, 3, z*26)*.73);
    return [vec(x,y,z),color];
  }, { flip:true, loop:true });
  put(k,g,'earthen');
  const base = surface(128,10,(u,t,i,j)=>{
    const a = TAU*u, r = 2.47 + .068*Math.sin(a*5)+.052*Math.sin(a*3+1.7);
    const h = height(Math.cos(a)*r,Math.sin(a)*r*.8);
    const rad = r - .08*(1-smooth(.0,.32,t)) + .032*Math.sin(t*Math.PI);
    const y = lerp(-.383,h-.087,t);
    const n = noise3(Math.cos(a)*19,t*2.8,Math.sin(a)*25);
    const c = (j>7 || j===7 && n > 0.53) ? tint('#354e27','#818647',n) : tint('#4c3726','#a66843',n);
    return [vec(Math.cos(a)*rad, y, Math.sin(a)*rad*.8),c];
  },{loop:true,flip:true});
  put(k,base,'earthen');
}

function boundary(x,z) { const a=Math.atan2(z/.8,x); return Math.hypot(x,z/.8)<2.39+.068*Math.sin(a*5)+.052*Math.sin(a*3+1.7); }
function path(x,z) { return Math.abs(x + .52 - .44*Math.cos(z*2.45)); }
function patch(group,mats) {
  const rand = rng(2345);
  const kinds = new Map();
  function plant(kind,x,z,size, simple=false) {
    const seed = 13+Math.floor(rand()*4), key = kind + seed + (simple ? '-' : '');
    if (!kinds.has(key)) kinds.set(key,{kind,seed,simple,list:[]});
    const scale = vec(size,size*rand.range(.83,1.15),size);
    const rot = new T.Quaternion().setFromAxisAngle(vec(0,1,0),['gold','blush','daisy'].includes(kind)?rand.range(-1.18,.86):rand()*TAU);
    kinds.get(key).list.push(new T.Matrix4().compose(vec(x,height(x,z)-.004,z),rot,scale));
  }
  for (let i=0;i<6000;i++) {
    const x = rand.range(-2.45,2.45), z = rand.range(-2.0,2.0);
    if (!boundary(x,z) || path(x,z) < 0.23 + rand()*0.19) continue;
    const f = noise3(x*1.8,2,z*2.3);
    const s = rand.range(0.31,0.92) * (0.58 + f * 0.89);
    plant('grass',x,z,s,true);
    if (i%3 === 0) plant('grass',x+.02,z-.012,s*1.34);
    if (rand()<.138) plant('clover',x,z,rand.range(.63,1.26),i%3===0);
    if (f>.58 && rand()<.07) plant('oat',x,z,rand.range(.63,1.13));
  }
  const groups = [
    ['daisy',.48,1.03,9], ['daisy',.79,1.19,6], ['daisy',1.64,.05,9], ['gold',1.12,.93,6],
    ['lavender',1.23,.70,6], ['lavender',.38,.68,3], ['gold',.15,1.4,4],
    ['daisy',-1.4,.58,9], ['gold',-1.7,.88,8], ['lavender',-1.88,.42,7],
    ['blush',-2.01,-.04,7], ['daisy',-1.7,-.94,6], ['daisy',.3,-1.32,9],
    ['gold',.14,-.45,6], ['blush',1.91,-.42,6], ['daisy',-1.5,1.22,4], ['gold',-.05,.71,3],
  ];
  for (const [kind,x,z,n] of groups) for (let i=0;i<n;i++) {
    const a = i*2.4 + rand()*0.5, q = .32*Math.sqrt((i+.15)/n);
    const ax=x+q*Math.sin(a), az=z+q*Math.cos(a);
    if (boundary(ax,az) && path(ax,az)>.28) plant(kind,ax,az,rand.range(.64,1.29));
  }
  for (const {kind,seed,simple,list} of kinds.values()) {
    const mesh = new T.InstancedMesh(tuft(kind,seed,simple),mats.petal,list.length);
    list.forEach((v,i)=>mesh.setMatrixAt(i,v));
    mesh.castShadow = mesh.receiveShadow = true; mesh.name = kind; group.add(mesh);
  }
}

export function garden(mats) {
  const g = new T.Group(), k = new Kit(921), r = k.r;
  hill(k);
  for(let i=0;i<12;i++){
    const z=(i-5.5)*.312, x=-.52+.415*Math.cos(z*2.45);
    k.add(blob(.24,2,.18,i),x,height(x,z)-.014,z,r.pick(['#bfa689','#b0997d','#a68e72','#cbb8a1']),'earthen',
      {s:[r.range(1.08,1.4),.28,.72],r:[0,r.range(-.48,.48),0]});
  }
  for (let i=0;i<250;i++){
    const z=r.range(-1.7,1.7), x=-.52+.44*Math.cos(z*2.45)+r.sign()*r.range(.15,.42);
    const s = r.range(.009,.047);
    bead(k,[x,height(x,z)+0.005,z],[s,s*.6,s*.8],r.pick(['#c3a578','#b9a280','#736853']),'earthen',[0,i,0],6);
  }
  for(const [x,z,s] of [[1.77,.65,.28],[1.99,.44,.19],[-1.85,-.72,.34],[-1.5,-1.02,.21],[1.25,-1.18,.24]]) {
    k.add(blob(s,3,.19,r()*8),x,height(x,z)+s*.14,z,'#928b73','earthen',{ s:[1,.9,1.14],ao:[-s*.1,s*.77,.57] });
  }
  // 切り出した土の縁にも小石と苔を散らす
  for(let i=0;i<360;i++){
    const a = r()*TAU, R=2.47+.068*Math.sin(a*5)+.052*Math.sin(a*3+1.7);
    const x=Math.cos(a)*R,z=Math.sin(a)*R*.8, s=r.range(.013,.087), y=height(x,z);
    const e = i%6 === 0;
    k.add(blob(s,1,.32,i),x-(e?0:.045)*Math.cos(a),y-(e?r.range(.15,.24):r.range(.048,.115)),z-(e?0:.04)*Math.sin(a),
      e?r.pick(['#8a6a49','#9b785b','#96745b']):r.pick(['#788443','#788740','#647337','#556738']),
      'earthen',{s:[1.24,e?.51:.8,1.02],r:[0,a,0]});
  }
  g.add(k.build(mats,'garden')); patch(g,mats);
  return g;
}

export function fieldView(mats) {
  return { group:garden(mats), size:1.8, shadow:4.9, center:[0,0,0], width:1.30,narrow:.868,height:.85,
    target:[.765,.321,1.12], shift:-.224, pitch:.39, yaw:-.17, floor:-.385, fov:25, aperture:1.22, sun:[-3,4.4,1.4],
    illuminate(dusk,s) {
      if (!dusk) {
        s.hemi.intensity=.50; s.rim.intensity=1.8; s.scene.environmentIntensity=.30; s.exposure=.83;
      }
    },
    sky:['#93aea1','#c7ccac','#84754e'] };
}



export function groveView(mats) {
  const group = garden(mats), k = new Kit(72);
  k.at(.38,height(.38,-.34),-.34,-.12,()=>appleTree(k),.94);
  k.at(-1.25,height(-1.25,-.27)+.007,-.27,.25,()=>gardenBench(k,'#648f83'),.93);
  group.add(k.build(mats,'apple-tree'));
  return {
    group,size:4.5,width:5.9,narrow:5.39,height:5.62,center:[0,1.6,0],target:[.055,1.35,0],
    pitch:.306,yaw:-.43,fov:25,shift:-.46,aperture:.52,contact:[0,0,2.41,1.92],floor:-.384,
    sky:['#68918e','#a5b6a9','#898058'],sun:[-1.48,1.77,.79],
    illuminate(dusk,s) {
      if (!dusk) {
        s.hemi.intensity=.50; s.scene.environmentIntensity=.29; s.exposure=.91;
        s.rim.intensity=1.65;
      }
    },
  };
}
