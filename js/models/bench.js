// 屋外ベンチ。座面と当たり判定は元のベンチと同じ寸法。
import { vec, TAU, bead, stem, shade, tint, put, surface } from './form.js';
import { rng } from '../rand.js';
import { bloom } from './meadow.js';

export function gardenBench(k, color = '#749789') {
  const wood = '#b67b43', dark = '#735039', pin = '#9e6934';
  for (const s of [-1,1]) {
    const x = s*.54;
    k.beam([x,-.07,.16],[x,.386,.10],.067,.078,dark,'oak',{b:.008});
    k.beam([x,-.07,-.18],[x,.915,-.32],.064,.072,shade(color,.82),'paint',{b:.007});
    k.box(x,.313,-.029,.076,.066,.464,wood,'oak',{b:.009});
    k.beam([x,.135,-.2],[x,.135,.13],.047,.053,dark,'oak',{b:.006});
    k.beam([x,.365,.138],[x,.621,.134],.054,.050,color,'paint',{b:.009});
    k.box(x,.602,-.044,.106,.037,.478,wood,'oak',{b:.011,r:[.035,0,0]});
    for(const y of [.24,.345]) bead(k,[x,.008+y,.176],[.009,.009,.003],pin,'brass');
  }
  k.box(0,.139,-.037,1.12,.069,.047,dark,'oak',{b:.008});
  for (let i=0;i<4;i++) {
    const z = (i-1.5)*.104-.013;
    k.box(0,.38,z,1.337,.043,.099,tint(wood,'#d8a25b',i*.12),'oak',{b:.007});
    for (const x of [-.54,.54]) bead(k,[x,.423,z],[.006,.002,.006],pin,'brass');
  }
  k.box(0,.31,.163,1.24,.071,.033,wood,'oak',{b:.006});
  for (let j=0;j<2;j++) {
    const y = .55+j*.135, z = -.226-.018*j;
    k.box(0,y,z,1.30,.118,.043,color,'paint',{b:.009,r:[-.142,0,0]});
    for (let i=0;i<2;i++) {
      k.box(0,y+.011+i*.09,z+.032-.013*i,1.228,.006,.004,shade(color,1.42),'paint',{b:.001});
      const x=i?-.54:.54;
      bead(k,[x,y+.059,z+.023],[.008,.008,.0035],pin,'brass');
    }
  }
  // 弓なりの笠木
  const rail = (t,y) => [t,.841+.064*(1-(t/.64)**2)+y,-.287,.04];
  put(k,surface(8,20,(u,v)=>{
    const [x,y,z] = rail((v-.5)*1.36,0);
    const a = TAU*u;
    return [vec(x,y+.053*Math.sin(a),z+.037*Math.cos(a)),wood,v*1.36,u*.29];
  },{loop:true,flip:true}),'oak');
  for (const x of [-.68,.68]) bead(k,rail(x,0).slice(0,3),[.018,.053,.037],wood,'oak');
  for (const x of [-.54,.54]) bead(k,[x,.925,-.315],[.041,.058,.041],wood,'oak',null,13);
  const r = rng(13);
  for(const sign of [-1,1]){
    stem(k,[[0,.74,-.219,.002],[sign*.087,.72,-.218,.002],[sign*.165,.765,-.224,.0015]],'#e8d491','paint',{n:8,sides:4});
    for (let i=0;i<5;i++) {
      const x=.061+.022*i, y=.72+i*i*.002;
      bead(k,[sign*x,y+(i%2?.012:-.008),-.218],[.014,.006,.003],'#f3d599','paint',[0,0,sign*(i%2?1.32:-.52)],7);
    }
  }
  bloom(k,vec(0,.743,-.215),vec(0,.13,.992),'daisy',r,true);
}

