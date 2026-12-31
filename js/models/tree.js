// 丘のヤマリンゴ。基準高約 3.5 m。根、幹、枝、葉の房、実の順で組み立てる。
import * as T from '../../vendor/three/three.module.min.js';
import { geom, blob } from '../kit.js';
import { rng, clamp } from '../rand.js';
import { vec, up, TAU, bead, tint, shade, stem, leaf, put, spun } from './form.js';

function wood(k, path, seed, sides, base) {
  const a = seed * 17.8;
  stem(k, path, base, 'bark', {
    sides, n: (path.length-1)*3, shape(r, angle, t) {
      const ridge = Math.cos(angle*5 + a + t*3.4) + Math.sin(angle*7 + 2.3*t);
      const col = shade(base,(0.82 + t * 0.27) * (0.98 + 0.16*ridge));
      return [r*(1+0.047*ridge),col];
    },
  });
}

function trunk(k, rand) {
  wood(k, [
    [0,-0.18,0,.325],[-.012,.08,.005,.278],[-.044,.39,.033,.199],
    [.022,.78,.044,.168],[.036,1.12,.013,.187],[-.011,1.38,-.029,.145],
    [.052,1.76,-.07,.127],[.205,2.1,-.102,.093],[.125,2.45,-.088,.059],[.16,2.82,.02,.016],
  ],4,24,'#825337');
  for(let i=0;i<8;i++) {
    const a = i*TAU/8 + rand.range(-.12,.12), x = Math.cos(a), z = Math.sin(a), len=rand.range(.52,.83);
    wood(k,[[-.025,rand.range(.31,.58),.02,.118],[x*.17,.17,z*.171,.132],
      [x*.31,.055,z*.31,.094], [x*len*.72,.022,z*len*.72,.05],
      [x*len,-.055,z*len+.06,.009]],i,9,'#795136');
    if(i%2) wood(k,[[x*.22,.081,z*.22,.053],[x*.38-.13*z,.04,z*.38+.13*x,.042],
      [x*.58-.22*z,-.036,z*.58+.22*x,.013]],i+2,6,'#745038');
  }

  // 縦に細長く残った刃あとと節
  for (let j=0;j<22;j++) {
    const a = j*2.4, x=Math.cos(a), z=Math.sin(a), t=rand.range(.22,.68), end = rand.range(.82,1.24);
    const pt = (y,r) => {
      const R = .17+.018*Math.sin(a*5+y*1.7+3.1)+.08*Math.exp(-y*5);
      return [x*R-.034+.067*(y-.24),y,z*R+.029,r];
    };
    stem(k,[pt(t,.001),pt((t+end)*.5,rand.range(.004,.012)),pt(end,.001)],
      rand.pick(['#543524','#ac7546','#65432d']),'bark',{n:5,sides:4});
  }
  for(const [x,y,z,ry,s] of [[.086,.775,.2,.32,.95],[-.176,.45,.171,-.61,.58],[.196,1.1,.076,1.25,.63]]){
    k.at(x,y,z,ry,()=>{
      for(let j=0;j<4;j++) bead(k,[0,0,.008*j],[.048-.009*j,.087-.017*j,.018-.002*j],
        ['#573722','#ac7449','#7e4d30','#462f20'][j],'bark',[0,0,-.11],13);
    },s);
  }
  for (let i=0;i<56;i++) {
    const a = rand()*TAU, rad=rand.range(.15,.36), size=rand.range(.035,.088);
    const y = .026+(.36-rad)*rand.range(.4,1.2);
    k.add(blob(size,1,.24,i),rad*Math.cos(a),y,rad*Math.sin(a),rand.pick(['#556433','#707533','#6f833a']),'earthen',{s:[1,.6,1]});
  }
}

// 葉脈でゆるく折れる楕円形の葉。面ごとの法線を房の外側に少し寄せて柔らかくする。
function crown(k, center, radius, color, seed, lite) {
  const r = rng(seed), [rx,ry,rz] = radius, [x,y,z] = center;
  const num = Math.floor((rx*rz+ry*rx)* (lite ? 235 : 405)), rows=lite?3:5;
  const pos=[], idx=[], col=[], uv=[], nor=[];
  const core = tint('#254f3c',color,.12);
  k.add(blob(.72,3,.18,seed),x,y,z,(px,py) => tint(core,color,clamp(.2+py*.85)), 'petal',{s:radius,j:.04});
  const top = tint(color,'#e2cb59',.29);
  for(let i=0;i<num;i++) {
    const a = i*2.39996+r()*.38, h = 1-2*(i+.5)/num, rr=Math.sqrt(1-h*h);
    const N = vec(rr*Math.cos(a),h,rr*Math.sin(a));
    const d = (r.range(.76,1.05) + .087*Math.sin(N.x*5+seed)*Math.sin(N.z*4+h*4));
    const pt = vec(x + d*rx*N.x, y + d*ry*h, z + d*rz*N.z);
    const length = r.range(.143,.247) * (lite?1.18:1) * (0.48 + rx*.87);
    const side = vec(-N.z,0,N.x).normalize().applyAxisAngle(N,r.range(-1.15,1.15));
    const front = vec().crossVectors(side,N).multiplyScalar(r.range(-.98,.98)).addScaledVector(N,.86);
    front.y -= .46; front.normalize();
    const normal=vec().crossVectors(side,front).normalize();
    if(normal.y<0) normal.negate();
    const n = normal.multiplyScalar(.44).addScaledVector(N,.76).addScaledVector(up,.27).normalize();
    const br = clamp(.14+.51*(h+.25)+r()*.44+ (d-1)*.36);
    const tip = tint(color,top,br*br).multiplyScalar(r.range(.84,1.2));
    const base = tint(core,color,br).multiplyScalar(.7);
    const width = length*r.range(.21,.35), offset=pos.length/3;
    for(let j=0;j<=rows;j++){
      const t=j/rows, w=Math.max(.009,Math.sin(Math.PI*t)**.68)*width;
      const mid=pt.clone().addScaledVector(front,(t-.5)*length).addScaledVector(n,Math.sin(Math.PI*t)*length*.062);
      for(const e of [-1,0,1]){
        const pt2=mid.clone().addScaledVector(side,e*w).addScaledVector(n,Math.abs(e)*w*.26);
        const norm=n.clone().addScaledVector(side,-e*.36).addScaledVector(front,.20*(t-.45)).normalize();
        const c=base.clone().lerp(tip,t).multiplyScalar(e===0?1.12:.97-.08*e);
        pos.push(pt2.x,pt2.y,pt2.z); nor.push(norm.x,norm.y,norm.z); col.push(c.r,c.g,c.b); uv.push(t,e*.5+.5);
      }
      if(j<rows)for(let m=0;m<2;m++){
        const b=offset+j*3+m;idx.push(b,b+1,b+3,b+1,b+4,b+3);
      }
    }
  }
  const g=geom(pos,nor,uv,idx);
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));
  put(k,g,'petal');
}

function crabapple(k,x,y,z,scale,seed,anchor) {
  const r=rng(seed);
  stem(k,[[...anchor,.007],[x,y+.11*scale,z,.0038]],'#5e421d','bark',{n:2,sides:4});
  k.at(x,y,z,r()*TAU,()=>{
    stem(k,[[0,.046,0,.006],[.009,.078,0,.005],[0,.112,0,.004]],'#6d4825','bark',{n:4,sides:4});
    const red=r.pick(['#ca3928','#ce3722','#d4452f','#b83226']);
    spun(k,[[0,-.053],[.028,-.061],[.052,-.057],[.073,-.014],[.076,.026],[.062,.055],[.034,.065],[.012,.053],[0,.048]],
      'skin',(p,a)=>tint(red,'#ffb54a',clamp(.09 + .13*Math.sin(a)+p.y*2.36)),12);
    leaf(k,[.01,.089,0],.4,.119,-.002,.029,.039,'#405a29','#779e48',{n:5});
  },scale);
}

const boughs = [
  // 先端 x,y,z / 房の半径 / 分かれる高さ
  [-1.25,1.96,.06, .64,.46,.59, 1.03],[-.89,2.26,.53, .62,.51,.6, 1.45],
  [-.61,2.35,-.72, .71,.55,.67, 1.34],[1.08,1.82,.53, .60,.40,.60,1.17],
  [1.29,2.14,-.32, .64,.48,.62,1.5],[.45,2.51,.86,.56,.41,.55,1.59],
  [-.36,2.23,.72,.48,.39,.44,1.46],[.17,2.32,-.92,.81,.58,.66,1.46],
  [-.82,2.71,-.23,.75,.65,.66,1.82],[.12,2.61,-.13,.90,.67,.89,1.93],
  [.48,2.94,.12,.66,.56,.65,2.03],[.83,2.68,-.51,.66,.53,.63,2.05],
  [-.26,2.96,.47,.72,.58,.64,2.15],[-.28,3.27,-.11,.77,.54,.65,2.34],
];

export function appleTree(k,{ seed=673, lite=false }={}) {
  const r = rng(seed);
  trunk(k,r);
  boughs.forEach(([x,y,z,rx,ry,rz,b],i)=>{
    const s = b>1.78?.065:.099;
    const split = [b>1.8?.145:.012,b,b>1.4?-.061:.008,s*1.07];
    const joint=[x*.66,b+(y-b)*.54,z*.58,s*.54];
    wood(k,[split,[x*.25,b+(y-b)*.34,z*.29,s*.91],joint,[x,y,z,.015]],i,8,'#72462c');
    for (const side of [-1,1]) {
      const corner=[x+side*rx*.51,y-.12,z-side*rz*.42];
      wood(k,[joint,[x*.83+side*.13,y-.25,z*.9-side*.15,.033],[...corner,.006]],i+2,5,'#66402a');
      if (i<10 && r()>.45) {
        const xx=corner[0], zz=corner[2], yy=y-ry*r.range(.7,1.07);
        crabapple(k,xx,yy-.046,zz,r.range(.92,1.23),i*7+side,corner);
        if(r()>.35) crabapple(k,xx+.112,yy+.01,zz-.034,.83,i+71,corner);
      }
    }
    const c = tint(r.pick(['#538147','#6d9041','#62874d','#72923f']),'#b4b645',clamp((y-2.1)*.52));
    crown(k,[x,y,z],[rx,ry,rz],c,seed+i*711,lite);
  });
  const fruit = [
    [-.63,1.84,1.02], [-.51,1.89,1.11], [-1.21,2.06,1.03],
    [1.14,1.49,.86], [1.31,1.56,.92], [1.66,1.78,.60],
    [.47,2.26,1.29], [.33,2.30,1.30], [.72,2.59,1.28],
    [-.17,2.92,1.04], [-1.58,2.41,.34], [.83,1.84,-1.09],
    [.82,2.94,-.80], [-.03,2.64,-1.49], [-1.22,2.5,-.78],
  ];
  for (const [x,y,z] of fruit) {
    crabapple(k,x,y,z,r.range(.98,1.26),Math.floor((x+z+3)*100),[x*.74,y+.21,z*.77]);
  }
}
