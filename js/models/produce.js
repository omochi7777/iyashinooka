// 食材の原点と向きは Goods の収穫・調理・アイコンと同じ。畑にも同じ実を小さくしてつける。
import { rng, lerp, clamp, noise3, smooth } from '../rand.js';
import { TAU, vec, up, bead, tint, shade, stem, leaf, blade, put, surface } from './form.js';

const red = '#c6281e';
export function tomato(k, seed = 8, lite = false, ripe = red) {
  const r = rng(seed), phase = r()*TAU;
  const lobes = (a,v) => Math.cos(a*6 + phase + v*.58) * .8 + .2*Math.cos(a*3+v);
  const color = (e, a, p) => {
    const q = lobes(a,p);
    const sun = .25 * Math.cos(a+.65) + .1 * q;
    return tint(tint('#891317', ripe, .90 + .45*e), '#ff9735',
      smooth(.24,1,e)*.15 + .21*sun + .046*noise3(1.6*Math.sin(a),e*2,Math.cos(a)*1.6));
  };
  const g = surface(lite?30:54,lite?16:26,(u,v) => {
    const a = TAU*u, b = (v-.5)*(Math.PI-.0007), h = Math.sin(b), d = Math.cos(b);
    const q = lobes(a,v), ridge = (q*.026 + .009*Math.cos(3*a+.42))*(1+.93*h*h);
    const rad = .0607*d**.84*(1+ridge+.023*h);
    const y = h*.0507*(1 - (h>0?.33:.15)*Math.exp(-d*d*15) + .055*q*d);
    const p = vec(Math.sin(a)*rad,y,Math.cos(a)*rad);
    return [p,color(h,a,v)];
  },{loop:true});
  put(k,g,'skin');
  // 反りかえった星形のへたと、ちぎった茎の断面
  for (let i=0;i<6;i++) {
    const a = phase+TAU*(i+.19*r())/6, L=r.range(.033,.052);
    const mid=leaf(k,[0,.0365,0],a,L,r.range(.001,.010),.014,L*.214,'#3b6329','#78923c',{
      n:lite?5:10, cup:.26, twist:r.range(-.9,.9), ripple:.12, drift:r.range(-.006,.006),
      shape:t=>.03+Math.sin(Math.PI*t**.61)**1.45,
    });
    if (!lite) stem(k,[0,.24,.52,.73,.94].map(t=>[...mid(t).toArray(),.00135*(1-t)+.00009]),'#688335','petal',{n:7,sides:4});
  }
  stem(k,[[0,.035,0,.008],[.001,.049,-.002,.0045],[.004,.058,-.002,.0041],[.013,.066,0,.0033]],'#466b29','petal',{tip:'#708536',n:lite?5:10,sides:7});
  bead(k,[.013,.066,0],[.0032,.0009,.0032],'#bec072','earthen',[0,0,-.84],8);
  if (!lite) {
    for(let i=0;i<20;i++) {
      const a = r()*TAU, b = r.range(.44,1.24), d=Math.cos(b), h=Math.sin(b), q=lobes(a,.5+b/Math.PI);
      const R=.0607*d**.84*(1+(q*.026+.009*Math.cos(3*a+.42))*(1+.93*h*h)+.023*h);
      const y=h*.0507*(1-.33*Math.exp(-d*d*15)+.055*q*d);
      bead(k,[R*Math.sin(a),y,R*Math.cos(a)],r.range(.00023,.00064),'#ef9342','skin',null,5);
    }
  }
}

const carrotProfile = [
  [0,.002,.002],[.02,.016,.005],[.055,.031,.005],[.095,.037,.0015],[.169,.039,0],
  [.26,.038,-.0012],[.38,.034,-.0028],[.56,.027,-.003],[.71,.019,-.001],
  [.83,.013,.001],[.91,.009,.0018],[.965,.004,.0013],[1,.0001,-.003],
];
function rootPoint(a,t,radius=0) {
  const s = (1-t) * (carrotProfile.length-1);
  const i = Math.min(11,Math.floor(s)), start=carrotProfile[i], end=carrotProfile[i+1];
  const d = lerp(start[0],end[0],s-i), x = lerp(start[2],end[2],s-i);
  const b = lerp(start[1],end[1],s-i);
  const R = b*(1+.024*Math.sin(6*a+d*8)+.045*Math.sin(3*a-d*2)) + radius;
  return vec(x+Math.sin(a)*R,.006-d*.225+.0015*Math.sin(a*2+d*4)*b/.04,Math.cos(a)*R);
}

export function carrotRoot(k, lite = false, skin = null) {
  const r = rng(154);
  put(k,surface(lite?16:28,lite?12:36,(u,v)=>{
    const a = u*TAU, p=rootPoint(a,v);
    const top=clamp((p.y+.215)/.22);
    const c=skin ? shade(skin,.88+.19*top) : tint('#e68025','#f07921',top);
    c.lerp(tint('#9b6223','#dd6822',.35),smooth(.93,1,top)*.77);
    c.multiplyScalar(.93+.09*Math.sin(a*5+v*3)+.17*noise3(p.x*130,v*9,p.z*95));
    return [p,c];
  },{loop:true}),'skin');
  for (let i=0;i<(lite?11:32);i++) {
    const t = .16+.72*r(), a=r()*TAU, l=r.range(.23,.82);
    const w = r.range(.0016,.0042);
    const line=(u,v)=> {
      const e = (u-.5)*2;
      const p = rootPoint(a+l*e,t+.0025*e,.00026);
      p.y += (v-.5)*w*(1-e*e);
      return [p,skin ? shade(skin,.53+.82*v) : tint('#b94d1e','#f7aa51',v)];
    };
    put(k,surface(8,2,line),'skin');
  }
  if(!lite) stem(k,[[-.003,-.218,0,.0018],[-.008,-.23,-.002,.00085],[-.007,-.242,-.001,.00015]],'#d78235','skin',{sides:5});
  bead(k,[.003,.005,0],[.015,.004,.016],'#8b8335','petal');
}

// 人参の細かい切れ込みを、左右交互に生える小さな羽状の葉で表現。
export function carrotTops(k, seed=42, field=false) {
  const r=rng(seed), count=field?9:7;
  for (let i=0;i<count;i++) {
    const a=i*2.4+r.range(-.24,.24), spread=r.range(.4,1.15);
    const h=(.235-spread*.089)*(field?1.87:.93), len=spread*(field?.184:.087);
    const side = vec(-Math.sin(a),0,Math.cos(a)), radial=vec(Math.cos(a),0,Math.sin(a));
    const point=t=>vec(.003, .003+h*t+.044*Math.sin(Math.PI*t)*spread,0).addScaledVector(radial,.004+len*(t*.38+t*t*.62));
    const dark=r.pick(['#44733c','#326b44','#4c7335']), light=r.pick(['#80a44b','#96b850','#aabb5a']);
    const path = [0,.22,.55,.82,1].map(t=>[...point(t).toArray(),.0006+(1-t)*(field?.0042:.0027)]);
    stem(k,path,'#6a922e','petal',{n:8,sides:5,tip:light});
    for(let j=0;j<11;j++) {
      const t=.35+j*.058, s=(j%2)*2-1, size=(.030+.055*(1-t))*(field?1.45:.78);
      const p=point(t);
      const dir = side.clone().multiplyScalar(s*.8).addScaledVector(radial,t*.79).addScaledVector(up,.51-t*.16).normalize();
      const w=vec().crossVectors(dir,radial).normalize(), n=vec().crossVectors(w,dir).normalize();
      const mid = u=>p.clone().addScaledVector(dir,size*u).addScaledVector(n,size*.21*Math.sin(u*3.1));
      blade(k,mid,w,n,size*.235,dark,light,{n:18,twist:r.range(-.71,.71),cup:.28,
        round:true, shape:t=>Math.sin(t*Math.PI)**.6 * (.74-.26*Math.cos(t*8*Math.PI)) });
      if(!field) for (let m=0;m<6;m++) {
        const q=mid(.23+.093*m), f=m%2===0?-1:1;
        const spread = w.clone().multiplyScalar(f*.68).addScaledVector(dir,.72);
        const axis=vec().crossVectors(spread,n).normalize();
        const L=size*(.52-.032*m);
        blade(k, u=>q.clone().addScaledVector(spread,u*L).addScaledVector(n,.22*L*Math.sin(u*2.4)),
          axis,n,L*.174,dark,light,{n:4,round:true,cup:.36,twist:f*.25});
      }
    }
    leaf(k,point(.945).toArray(),a,field?.058:.034,.021,.006,.009,dark,light,{n:7,ripple:.21,round:true});
  }
}

export function carrot(k,seed=42) { carrotRoot(k); carrotTops(k,seed); }

export function pumpkin(k, seed=8, lite=false) {
  // 南瓜の縦じわは両極までつながり、溝に入るほど深い朱色になる。
  const r=rng(seed), lobes=10;
  const skin=surface(lobes*(lite?6:10),lite?18:34,(u,v)=>{
    const a=u*TAU, b=(v-.5)*(Math.PI-.0005), lat=Math.sin(b), w=Math.cos(b);
    const crease=(.5+.5*Math.cos(a*lobes+.3*lat))**3, uneven=Math.cos(a*3.0+.91)*.037;
    const rad=.121*w**.84*(1+uneven-.124*crease);
    const y=.094*lat*(1-(lat>0?.38:.21)*Math.exp(-14*w*w)-crease*.078);
    const p=vec(Math.sin(a)*rad,y,Math.cos(a)*rad);
    const base=tint('#e86f19','#993615',.69*crease);
    const sun = .27*lat + .07*Math.sin(a*24)+.15*Math.cos(a*5.0)+.042;
    const c = base.lerp(shade('#ffc951',1.03),clamp(sun,0,.63));
    c.multiplyScalar(.91+.17*noise3(p.x*43,p.y*36,p.z*43));
    return [p,c];
  },{loop:true});
  put(k,skin,'skin');
  stem(k,[[0,.054,0,.022],[.002,.078,0,.015],[-.004,.11,.004,.012],[.005,.132,.009,.011],[.019,.142,.013,.009]],
    '#797134','bark',{sides:15,n:12,shape:(R,a,t)=>[R*(1+.145*Math.cos(5*a)),tint('#596236','#aca250',t).multiplyScalar(.97+.175*Math.cos(a*5))]});
  bead(k,[.019,.142,.013],[.009,.002,.009],'#c2aa6d','bark',[.2,0,-1.1],10);
  for(let i=0;i<5;i++){
    const a=i*TAU/5;
    stem(k,[[0,.073,0,.008],[.028*Math.cos(a),.078,.028*Math.sin(a),.004],[.045*Math.cos(a),.085,.045*Math.sin(a),.0003]],
      '#788442','petal',{n:5,sides:5});
  }
  const turn = [];
  for(let i=0;i<=25;i++){
    const t=i/25, a=t*TAU*2.25;
    turn.push([-.018-.072*t+.016*Math.cos(a),.116+.015*Math.sin(a)-.014*t,.008+.055*t,.0022-.0012*t]);
  }
  stem(k,turn,'#7f8e38','petal',{n:lite?28:45,sides:5});
  if(!lite) {
    const base=[.002,.104,.004];
    const fn=leaf(k,base,2.55,.132,-.013,.034,.044,'#3f683b','#88a64a',{n:16,across:6,twist:.39,ripple:.12,
      shape:t=>Math.sin(Math.PI*t**.64)**.66 * (.86+.135*Math.cos(t*7*Math.PI))});
    stem(k,[.0,.25,.46,.68,.81,.96].map(t=>[...fn(t).addScaledVector(up,.0009).toArray(),.002*(1-t)+.00023]),'#a3ae56','petal',{n:12,sides:4});
  }
}

