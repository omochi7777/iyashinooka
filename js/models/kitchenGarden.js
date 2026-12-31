// 実をつける株と収穫した一個で形を共有する。座標は Field.pose の縮尺に合わせる。
import { rng, smooth, noise3 } from '../rand.js';
import { TAU, vec, up, bead, tint, shade, stem, leaf, surface, put } from './form.js';
import { bloom } from './meadow.js';

const point=(p,a,d,h)=>[p[0]+Math.cos(a)*d,p[1]+h,p[2]+Math.sin(a)*d];
const green='#417039', pale='#a9bb57';
const rib=(k,mid,r,c)=>stem(k,[0,.24,.56,.87].map(t=>
  [...mid(t).addScaledVector(up,r*.31).toArray(),r*(1-t)]),c,'petal',{n:7,sides:4});

// 下半分だけを少し尖らせ、種を果肉の曲面に沿ってずらしながら並べる。
export function strawberry(k,simple=false,color='#cf2020'){
  const berry=(a,v,offset=0)=>{
    const t=(v-.5)*(Math.PI-.001), f=Math.sin(t), d=Math.cos(t);
    const r=.034*d**.83*(1+.36*f)*(1+.025*Math.cos(a*5+f))+offset;
    return vec(Math.sin(a)*r,.042*f-.004-.009*smooth(.77,1,f)+.0009*Math.sin(a*3)*d,Math.cos(a)*r);
  };
  put(k,surface(simple?22:42,simple?15:31,(u,v)=>{
    const p=berry(u*TAU,v),s=noise3(p.x*65,p.y*55,p.z*65);
    const c=tint(shade(color,.65),color,smooth(.06,.55,v));
    c.lerp(tint('#ff743e','#ffeeb6',.62),.31*smooth(.63,.98,v));
    return [p,c.multiplyScalar(.85+.27*s)];
  },{loop:true}),'skin');
  const rows=simple?5:7;
  for(let j=0;j<rows;j++){
    const t=.14+.64*j/(rows-1), n=Math.floor(berry(0,t).z*(simple?352:425));
    for(let i=0;i<n;i++){
      const a=TAU*(i+(j%2)*.5)/n, p=berry(a,t);
      const slope=berry(0,t+.01).sub(berry(0,t-.01));
      const rot=[Math.atan2(slope.z,slope.y),a,.11*Math.sin(a*2)];
      if(!simple) bead(k,p.toArray(),[.00188,.00248,.00094],'#9a2014','skin',rot,6);
      bead(k,berry(a,t,.00068).toArray(),[.00112,.00167,.00085],'#ffd684','skin',rot,6);
    }
  }
  for(let i=0;i<7;i++)
    leaf(k,[0,.0305,0],i*2.4,.030,-.009+.004*Math.cos(i*5),.005,.008,'#375c23','#7d9b37',
      {n:6,twist:.38*Math.sin(i),ripple:.2,cup:.4});
  stem(k,[[0,.027,0,.004],[-.002,.037,.002,.002],[.002,.047,.005,.0019]],green,'petal',{n:5});
}

function strawberryBush(k){
  const r=rng(214);
  for(let i=0;i<10;i++){
    const a=i*2.4,d=.04+(i%4)*.023;
    const p=point([0,0,0],a,d,.187-.83*d+.016*r());
    stem(k,[[0,-.018,0,.005], [...point([0,0,0],a,d*.39,p[1]*.71),.0038],[...p,.0026]],
      green,'petal',{n:6,sides:5,tip:pale});
    for(const side of [-1,0,1]){
      const l=(side?.079:.095)*r.range(.9,1.12), dir=a+side*1.12;
      const mid=leaf(k,p,dir,l,(.082-d)*.51,.016,l*.411,'#23593d',r.pick(['#5a8c43','#6da242','#8cb74d']),
        {n:16,across:4,cup:.26,twist:r.range(-.46,.42),round:true,
          shape:t=>Math.sin(Math.PI*t**1.28)**.64*(.914+.086*Math.cos(15*Math.PI*t))});
      rib(k,mid,.00136,'#9eb658');
    }
  }
  for(let i=0;i<5;i++){
    const a=i*2.4+.42,p=point([0,0,0],a,r.range(.082,.154),r.range(.135,.206));
    stem(k,[[0,0,0,.003],[...point([0,0,0],a,.042,.118),.0024],[...p,.0014]],green,'petal',{n:7,sides:4});
    k.at(...p,0,()=>bloom(k,vec(),vec(Math.cos(a),.71,Math.sin(a)).normalize(),'daisy',r,true,
       {petals:6,core:'#f0a424',base:'#ffe391',tip:'#fff9e9'}),.52);
  }
}

function berries(k){
  for(let i=0;i<6;i++){
    const a=i*2.4+.24,p=point([0,0,0],a,.133+.009*(i%3),.052+.019*(i%3)),s=i===4?.67:.868;
    stem(k,[[0,0,0,.004],[...point([0,0,0],a,.061,.119),.0026],
      [...point(p,a,-.033,.062),.0024],[p[0],p[1]+.042*s,p[2]+.003,.0017]],green,'petal',{n:11,sides:5});
    k.at(...p,0,()=>strawberry(k,true,i===4?'#eda46c':i===3?'#f1462a':'#ca171c'),s);
  }
}

function bulb(k,lite=false){
  put(k,surface(lite?22:38,22,(u,v)=>{
    const a=TAU*u, b=(v-.5)*(Math.PI-.0001), f=Math.sin(b), d=Math.cos(b);
    const rad=.073*d**.76*(1+.13*f+.024*Math.cos(5*a+f));
    const y=.061*f-.024*(1-smooth(-1,-.82,f))-.013*smooth(.86,1,f);
    const col=tint('#f8e2ba','#fff6e4',v*1.5);
    col.lerp(tint('#db8c9b','#bb6388',.48),.77*smooth(.60,.89,v+.048*Math.sin(a*3)));
    col.lerp(tint('#dfefaf','#aebf5a',.42),smooth(.86,.97,v));
    return [vec(rad*Math.sin(a),y,rad*Math.cos(a)),col.multiplyScalar(.976+.047*Math.sin(a*12+3*v))];
  },{loop:true}),'skin');
  stem(k,[[0,-.064,0,.014],[.005,-.093,.001,.006],[-.005,-.109,0,.002],[-.016,-.118,.003,.0003]],'#eac894','skin',{n:9});
}

function turnipGreens(k){
  const r=rng(228);
  for(let i=0;i<11;i++){
    const a=2.399*i,w=i/11,h=.10+.115*w,l=.131-w*.106;
    const p=point([0,.048,0],a,l*.38,h*.38);
    stem(k,[[0,.039,0,.0085],[...point([0,.048,0],a,l*.16,h*.25),.006],[...p,.004]],'#dcdb96','petal',{n:4,tip:pale});
    const mid=leaf(k,p,a,l,h*.70-.029,.034,.036,green,r.pick(['#7caa3d','#9ab847','#638f38']),
      {n:20,across:4,round:true,ripple:.23,twist:r.range(-.62,.62),drift:r.range(-.033,.037),
        shape:t=>Math.sin(Math.PI*t**1.45)**.61*(.81+.19*Math.sin(11*Math.PI*t))});
    rib(k,mid,.0046,'#b9d179');
  }
}
export function turnip(k){bulb(k);turnipGreens(k);}

export function potato(k,lite=false){
  const r=rng(310);
  const at=(a,v)=>{
    const b=(v-.5)*(Math.PI-.0001), d=Math.cos(b), t=Math.sin(b);
    const p=vec(.083*Math.sin(a)*d,.055*t,.059*Math.cos(a)*d);
    p.multiplyScalar(.85+.32*noise3(p.x*12,p.y*21,p.z*16));
    p.y+=.011*Math.sin(p.x*28+.33)*d;
    return p;
  };
  put(k,surface(lite?20:36,lite?12:24,(u,v)=>{
    const p=at(u*TAU,v);
    const c=tint('#b27537','#f1be72',noise3(21*p.x,37*p.y,22*p.z));
    return [p,c.multiplyScalar(.88+.27*noise3(125*p.x,135*p.y,120*p.z))];
  },{loop:true}),'earthen');
  for(let i=0;i<(lite?8:36);i++){
    const a=i*2.4, t=r.range(.15,.84),p=at(a,t),s=i<8?.0043:.0015;
    bead(k,p.toArray(),[s*1.3,s*.83,s*.55],i<8?'#976032':'#ac7946','earthen',[(.5-t)*Math.PI,a,.21],6);
    if(i<8) bead(k,at(a,t+.014).toArray(),[s*1.14,s*.47,s*.45],'#f0c881','earthen',[(.5-t)*Math.PI,a,.21],6);
  }
}

function potatoBush(k){
  const r=rng(102);
  for(let j=0;j<4;j++){
    const a=j*2.4,h=.256+.06*r(),d=j===3?.023:.089;
    const axis=t=>point([0,-.017,0],a,d*t,h*t);
    stem(k,[0,.44,.79,1].map(t=>[...axis(t),.008-.005*t]),green,'petal',{n:7,tip:pale});
    for(let i=0;i<6;i++){
      const b=a+i*2.4,p=axis(.34+i*.112),l=.095-.007*i;
      const f=t=>point(p,b,l*t,.029*t+.017*Math.sin(t*3.1));
      stem(k,[[...p,.0035],[...f(.55),.0025],[...f(1),.0014]],green,'petal',{n:6,sides:4});
      for(const sign of [-1,0,1])leaf(k,f(sign?.48:.91),b+sign*1.14,sign?.065:.079,-.019,.016,.026,
        '#2e562e',r.pick(['#64983d','#86ab43','#749352']),{n:8,round:true,cup:.34,twist:r.range(-.6,.6),ripple:.15});
    }
    for(let i=0;i<3;i++){
      const p=point(axis(1),i*2.094,.023,.016*r());
      stem(k,[[...axis(.91),.002],[...p,.0013]],pale,'petal',{n:2,sides:4});
      k.at(...p,0,()=>bloom(k,vec(),vec(Math.cos(i*2.1),.9,Math.sin(i*2.1)).normalize(),'blush',r,true,
        {petals:5,base:'#b381d1',tip:'#f3dcff',core:'#ed9f18'}),.38);
    }
  }
}

export const kitchenCrops={
  turnip:[k=>{
    stem(k,[[0,-.012,0,.014],[0,.044,0,.009]],'#c7d077');
    turnipGreens(k);
  },k=>bulb(k,true)],
  strawberry:[strawberryBush,berries],
  potato:[potatoBush,k=>{
    for(const [x,z,a] of [[.018,.09,.24],[-.08,-.058,1.85],[.076,-.05,-.27]])
      k.at(x,-.029,z,a,()=>potato(k,true),.8);
  }],
};

