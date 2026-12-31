// ひと皿ごとに、食器と「ひとくち」ずつの小さな模型を作る。
// Goods.dish が模型を保存し、Slow.nibble が配列の先頭から片づける。
import * as T from '../../vendor/three/three.module.min.js';
import { Kit, geom } from '../kit.js';
import { rng, noise3, smooth } from '../rand.js';
import { FISH } from '../goods.js';
import { TAU, vec, tint, shade, stem, leaf, spun, ring, bead, put, surface } from './form.js';
import { strawberry } from './kitchenGarden.js';
import { fishModels } from './fish.js';

const milk='#fff2d5', honey='#e4a13c', ink='#235450', blue='#326680', rose='#b32f1b';
const five=fn=>Array.from({length:5},(_,i)=>k=>fn(k,i));

// 絵付けしたリムと小さな高台。内側はスープが減ったときの半径に合わせる。
function vessel(k,c,deep=false) {
  const shape=deep ? [
    [0,.003],[.034,.003],[.037,0],[.046,0],[.048,.008],[.056,.013],[.081,.024],[.097,.044],
    [.104,.062],[.11,.081],[.111,.089],[.109,.093],[.106,.094],[.103,.091],[.0975,.07],
    [.086,.052],[.073,.035],[.066,.028],[.051,.022],[.032,.02],[0,.02],
  ] : [
    [0,.004],[.062,.004],[.066,0],[.075,0],[.079,.004],[.086,.006],[.129,.016],[.14,.019],
    [.142,.022],[.141,.025],[.137,.026],[.128,.024],[.102,.014],[.09,.012],[.071,.012],[0,.012],
  ];
  const edge=deep?10:8;
  spun(k,shape,'enamel',(p,a,t,j)=>{
    if(j<(deep?edge-1:edge-2))return deep?shade(c,.74+.23*t+.038*Math.cos(18*a)):tint(milk,c,.13);
    if(j===edge||j===edge+1)return c;
    return j>edge+1 && p.y<.017?shade(milk,.92):milk;
  },56);
  if(deep){
    for(const [r,y] of [[.108,.076],[.107,.073],[.093,.039]])ring(k,0,y,0,r,.0012,milk,'enamel',48);
    for(let i=0;i<24;i++)k.at(0,0,0,i*TAU/24,()=>{
      const leafColor=i%6===0?honey:milk;
      bead(k,[0,.056,.102],[.0032,.008,.0011],leafColor,'enamel',[.36,0,i%2?.59:-.59],7);
    });
  }else{
    for(const [r,y] of [[.134,.02555],[.104,.0148]])
      ring(k,0,y,0,r,.00127,c,'enamel',48);
    for(let i=0;i<18;i++)k.at(0,0,0,i*TAU/18,()=>{
      for(const e of [-1,1])
        bead(k,[.004*e,.0206,.118],[.0022,.0008,.0058],c,'enamel',[-.38,.68*e,0],7);
      bead(k,[.017,.0207,.117],[.002,.001,.002],i%2?rose:honey,'enamel',null,6);
    });
  }
}

function sprig(k,x,y,z,a,size=1){
  k.at(x,y,z,a,()=>{
    stem(k,[[0,-.002,0,.0011],[0,0,.008,.0007],[0,.003,.018,.0004]],'#51813a','petal',{n:4,sides:4});
    for(const [b,l,r] of [[.22,.016,.004],[1.39,.018,.007],[2.76,.017,.005]])
      leaf(k,[0,0,.008],b,l,r,.003,.006,'#35732e','#91b634',
        {round:true,n:6,across:4,twist:.19,ripple:.21,cup:.34});
  },size);
}

// 表面の油滴や泡も液面と一緒に下がる
function broth(k,c){
  const r=rng(518);
  put(k,surface(48,9,(u,v)=>{
    const a=TAU*u,d=.099*Math.max(.0001,1-v);
    const x=d*Math.cos(a),z=-d*Math.sin(a);
    const col=tint(c,milk,.18*noise3(x*38,z*38,2));
    return [vec(x,.0013*(1-v)**22,z),shade(col,.81+.24*smooth(0,.2,v))];
  },{loop:true}),'broth');
  for(let j=0;j<24;j++){
    const a=j*2.4,d=r.range(.065,.094),s=r.range(.001,.0033);
    bead(k,[Math.cos(a)*d,.00062,Math.sin(a)*d],[s,.00077,s],
      tint(c,milk,r.range(.29,.71)),'broth',null,6);
  }
}

function carrot(k) {
  spun(k,[[0,-.007],[.015,-.007],[.017,-.005],[.016,.004],[.014,.006],
    [.009,.0061,'#ffa830'],[.006,.0061,'#ef7b10'],[0,.0061,'#ffba45']],
    'skin','#ef6214',30,(p,a)=>{const f=1+.11*Math.sin(a*5);p.x*=f;p.z*=f;});
}
function potato(k,x,y,z,a,roasted=false) {
  k.box(x,y-.013,z,.033,.026,.031,roasted?'#e69d35':'#e7be54','earthen',{r:[.19,a,-.21],b:.009,j:.02});
  if(roasted)k.at(x,y,z,a,()=>{
    for(const j of [-1,1])bead(k,[j*.005,-j*.001,.001],[.0025,.001,.011],'#b96722','skin',[.16,.22,-.18],6);
  });
}
function soupParts(id){
  const stew=id==='stew', pumpkin=id==='potage';
  const c=stew?blue:pumpkin?ink:'#ba5131';
  const bites=five((k,i)=>{
    const a=Math.PI/2-i*TAU/5;
    if(pumpkin){
      // 細いクリームの渦と、焼き目のついたクルトン
      if(i===0){
        const path=[];
        for(let j=0;j<=43;j++){
          const t=j/43, u=10*t+.31, d=.014+.057*t;
          path.push([Math.cos(u)*d,.0708,Math.sin(u)*d,.0003+.0026*Math.sin(t*Math.PI)**.55]);
        }
        stem(k,path,'#fff9dc','skin',{n:55,sides:7});
      }
      if(i===1)sprig(k,0,.0707,-.007,-.53,1.24);
      if(i===2)for(let j=0;j<5;j++){
        const x=.054*Math.cos(j*1.257),z=.054*Math.sin(j*1.257);
        k.box(x,.064,z,.017,.014,.018,'#ad5224','earthen',{r:[.16,j,.24],b:.003});
        k.box(x,.072,z,.014,.006,.014,'#eaae53','earthen',{r:[.16,j,.24],b:.002});
      }
      // 最後の二口にも刻んだ香草を散らす
      if(i>2)for(let j=0;j<10;j++){
        const t=i*2.95+j*2.48,d=.018+.004*j;
        bead(k,[Math.cos(t)*d,.0707,Math.sin(t)*d],[.0034,.0008,.0014],j%3?ink:milk,'skin',[0,t,0],6);
      }
    }else{
      k.at(0,.07,0,a,()=>{
        const z=.052+.009*Math.cos(i*1.78)-.003*i;
        if(stew){
          bead(k,[-.006,.001,z],[.025,.019,.028],i%2?'#fff7dd':'#f3e9c3','skin',[.2,a,.04],15);
          bead(k,[-.009,.018,z],[.009,.002,.01],'#ead896','skin',[.06,.14,.2],9);
          sprig(k,-.007,.02,z,.93,.65);
          leaf(k,[.015,-.001,.032],1.19,.031,.004,.004,.009,'#5c9023','#9fbd45',{n:6,ripple:.32});
        }else{
          k.at(.018,0,z+.003,a,()=>carrot(k));
          potato(k,-.014,.001,z-.013,.31*i);
          sprig(k,-.012,.014,z-.012,a+.7,.73);
        }
        for(let j=0;j<4;j++)
          bead(k,[.004+.008*Math.cos(j*3+i),.0005,.023+.009*Math.sin(j*4+i)],[.001,.00074,.0011],j%2?'#61351f':'#699236','earthen',null,5);
      });
    }
  });
  return {base:k=>vessel(k,c,true),soup:k=>broth(k,stew?'#f7e3b8':pumpkin?'#ed8a0b':'#de9027'),bites};
}


// 三段の厚みをそろえたパンケーキ。薄い焼き色は表面に直接描く。
function griddle(k,i){
  const crust='#bc5c15',golden='#f6b958';
  k.at(i%2?.003:-.002,.012+.0205*i,0,i*.72,()=>{
    const profile=[[0,0],[.064,0],[.071,.002],[.075,.004],[.076,.008],[.076,.014],[.074,.017],[.071,.019]];
    for(let j=0;j<=12;j++)profile.push([.069*(1-j/12),.0205+.001*(j/12)]);
    spun(k,profile,'earthen',(p,a,t,j)=>{
      const n=noise3(137*p.x,137*p.z,i+2);
      if(j<2)return shade(crust,.85);
      if(j<7)return tint(golden,'#ffdf9e',n);
      const d=Math.hypot(p.x,p.z);
      return tint(crust,golden,.4*n+.41*smooth(.062,.071,d));
    },40,(p,a,t)=>{
      const f=1+.022*Math.sin(5*a+i)+.009*Math.cos(a*9);
      p.x*=f;p.z*=f;p.y+=.0009*t*Math.cos(a*7+i)*Math.min(1,Math.hypot(p.x,p.z)*16);
    });
    if(i!==2)return;
    const syrup='#c2650e';
    put(k,surface(56,6,(u,v)=>{
      const a=u*TAU,d=(1-v)*(.056+.009*Math.sin(a*4)-.009*Math.cos(a*3));
      return [vec(d*Math.sin(a),.0216+.0013*v,d*Math.cos(a)),shade(syrup,.95+.12*Math.sin(6*a))];
    },{loop:true}),'broth');
    for(const a of [.1,1.68,3.84,5.59])k.at(0,0,0,a,()=>{
      const y=.006+.011*Math.sin(4*a);
      stem(k,[[0,.022,.038,.002],[0,.022,.065,.004],[0,.018,.076,.0038],[0,y,.077,.0031]],syrup,'broth',
        {n:10,sides:8,end:true});
      bead(k,[0,y,.077],[.0044,.005,.0037],syrup,'broth');
    });
  });
}
function cream(k,x,y,z,d){
  k.at(x,y,z,0,()=>{
    bead(k,[0,.007,0],[.019,.01,.019],'#fff6df','skin',null,11);
    const pts=[];
    for(let j=0;j<33;j++){
      const t=j/32,a=t*TAU*2.35,r=.016*(1-t);
      pts.push([r*Math.cos(a)+.004*t**6,.006+.023*t+.009*t**9,r*Math.sin(a),.01*(1-t**3)+.00017]);
    }
    stem(k,pts,'#fff9e9','skin',{n:49,sides:12,shape:(w,a,t)=>[w*(1+.12*Math.cos(6*a+t*7))]});
  },d);
}
function berry(k,x,y,z,a,s,tilt){
  k.at(x,y,z,a,()=>{
    k.m.multiply(k.m.clone().makeRotationX(tilt));
    strawberry(k,true,'#d31b1d');
  },s);
}
function pancake(){
  const top=k=>{
    cream(k,-.028,.075,-.005,.88);
    cream(k,.021,.075,-.018,.87);
    cream(k,.004,.075,.009,1);
    berry(k,-.029,.096,.022,-.64,.53,-1.3);
    berry(k,.03,.094,.016,1.23,.54,1.05);
    sprig(k,-.006,.095,-.011,2.15,.88);
  };
  const side=k=>{
    for(let i=0;i<3;i++){
      const a=i*.6+.16;
      berry(k,.103*Math.sin(a),.033,.103*Math.cos(a),a+1,.48,1.22);
    }
    sprig(k,.055,.018,.078,.45,1.04);
    for(let j=0;j<3;j++)bead(k,[-.087-.008*j,.013+.0017*j,-.006+.021*j],.005-.0011*j,'#b70d17','broth');
  };
  return {base:k=>vessel(k,blue),bites:[top,...[2,1,0].map(i=>k=>griddle(k,i)),side]};
}

// 渦をほどいて数本の麺を寄せ、一口ごとにソースとバジルも一緒に取る
function pasta(){
  const bites=five((k,i)=>{
    const a=i*TAU/4+.44,d=i===4?0:.05;
    k.at(Math.sin(a)*d,.012,Math.cos(a)*d,a,()=>{
      const r=rng(165+i);
      bead(k,[0,.013,0],[.037,.015,.034],'#df8728','skin',null,16);
      if(i===4)k.m.scale(vec(1,1.49,1));
      // 皿に触れるところから、上のソースへ続く麺のうねり
      for(let j=0;j<7;j++){
        const path=[];
        for(let l=0;l<=36;l++){
          const t=l/36, angle=9.9*t+1.32*j;
          const radius=.044-.0036*j-.006*t+.005*Math.cos(4*angle+j);
          const x=radius*Math.cos(angle),z=radius*Math.sin(angle);
          const h=.004+.0032*j+t*.005+.0015*Math.sin(3*angle);
          path.push([x,h,.94*z,.0037]);
        }
        const pastaColor=r.pick(['#efaf44','#f6cc63','#f99527']);
        stem(k,path,pastaColor,'skin',{n:38,sides:6,tip:'#e76420',end:true});
      }
      // 果肉の残るトマトソース、チーズの薄片
      bead(k,[0,.026,0],[.029,.009,.026],'#c52c0f','skin',null,13);
      for(let j=0;j<6;j++){
        const b=j*2.4;
        k.box(Math.cos(b)*.021,.022+r()*.006,Math.sin(b)*.024,.018,.014,.016,
          r.pick(['#ec4216','#bb240c','#d43a17']),'skin',{r:[.14,b,.4],b:.004});
        k.box(Math.cos(.6+b)*.016,.034,.017*Math.sin(.6+b),.002,.0017,.009,'#fff2bc','earthen',{r:[.29,.26*j,.3],b:.00052});
      }
      sprig(k,0,.036,.002,a,i===4?1.37:.97);
    });
  });
  return {base:k=>vessel(k,ink),bites};
}
function lemon(k,x,y,z){
  k.at(x,y,z,.72,()=>{
    spun(k,[[0,0],[.024,0],[.024,.005],[.023,.006],[.021,.006,milk],[0,.006,milk]],'skin','#edaf17',27);
    for(let i=0;i<9;i++)k.at(0,0,0,i*TAU/9,()=>{
      put(k,surface(5,2,(u,v)=>{
        const a=(.5-u)*.614,d=.003+v*.016;
        return [vec(Math.sin(a)*d,.0065+.0006*Math.sin(v*Math.PI),Math.cos(a)*d),i%2?'#ffd241':'#ffc735'];
      }),'skin');
    });
  });
}
function saute(fishId,pan=false){
  const f=FISH[fishId]||FISH.aji;
  const sides=k=>{
    for(let i=-1;i<2;i++)potato(k,i*.042,.028,-.059,i*.23,true);
    sprig(k,.029,.038,-.046,2.35,1.14);
    for(const x of [-.077,.071])bead(k,[x,.026,-.041],.012,rose,'skin',null,10);
  };
  const fillet=i=>k=>{
    const d=[.028,.035,.034,.025][i];
    k.at(-.0675+i*.045,pan?0:.012,(pan?0:.019)+.004*Math.sin(i*2),.035,()=>{
      // 厚い背から腹へ丸く落ちる切り身。皮の青に焼き筋を重ねる
      const curve=f=>Math.sign(f)*Math.abs(f)**.54;
      put(k,surface(26,24,(u,v)=>{
        const a=u*TAU, h=curve(Math.cos(a));
        const end=1-Math.abs(v*2-1), t=.001+.999*smooth(0,.091,end)**.24;
        const x=.0224*(2*v-1),z=d*t*curve(Math.sin(a))*(1-.16*x*(i-1.5)*38);
        const y=.015+.015*t*h-.002*t*Math.sin(a),s=i*.045+x;
        const meat=tint('#bd632a','#ffdc8b',smooth(-.22,.58,h));
        const line=smooth(.80,1,Math.cos(s*310+z*121));
        const skin=tint(tint(f.back,'#934119',.42),'#5c280f',line*.93);
        const c=pan ? (h<-.4 ? tint('#e89b37','#97401a',line) :
          tint('#ffdbad',tint(f.back,'#b5cecd',.36*line),smooth(.61,.8,h*t))) :
          tint(meat,skin,smooth(.65,.84,h*t));
        const fleck=noise3(s*152,y*48,z*104);
        return [vec(x,y,z),shade(c,.78+.48*fleck)];
      },{loop:true}),'skin');
      if(pan)return;
      if(i===1)lemon(k,.008,.0294,-.002);
      if(i===2)sprig(k,-.012,.0294,0,1.56,1.3);
    });
  };
  return {base:k=>vessel(k,blue),bites:[sides,...[0,1,2,3].map(fillet)]};
}


// 先に食べる側をわずかに細くした、木目のある串
function skewer(k,start,end){
  k.at(0,start,0,0,()=>{
    const h=end-start;
    spun(k,[[0,0],[.005,0],[.0057,.005],[.0045,h*.44],[.0037,h-.023],[0,h]],'oak','#ac6437',12);
    for(let i=0;i<3;i++)ring(k,0,.098+i*.007,0,.005,.0011,i===1?milk:ink,'linen',12);
  });
}
function marshmallow(){
  const bites=[2,1,0].map(i=>k=>k.at(0,-.02+i*.041,0,i*1.43,()=>{
    spun(k,[[0,0],[.014,0],[.021,.001],[.025,.006],[.026,.012],[.026,.019],[.026,.026],
      [.025,.032],[.023,.036],[.018,.038],[0,.0385]],'earthen',(p,a,t)=>{
        const n=noise3(80*p.x,60*p.y,80*p.z+i);
        const heat=n*.68+.32*Math.sin(t*Math.PI);
        return tint(tint('#fff3e1','#e78c36',smooth(.41,.79,heat)),'#863512',smooth(.76,.93,heat));
      },24,(p,a,t)=>{p.x+=.0017*Math.sin(a*3+t*3);p.y+=.0013*Math.cos(a*3+t*6);});
  }));
  return {stick:true,base:k=>skewer(k,-.30,.10),bites};
}

// 釣った魚と同じ輪郭のまま炙る。既存のメッシュを串に沿って分け、
// 各区間の頂点だけを残す。アイコンの撮影後は Goods のキャッシュから再使用。
function grilled(fishId){
  let fish;
  const boundaries=[1,.22,.02,-.18,-1], rings=new Map();
  const bite=i=>k=>{
    if(!fish){
      fish=new Kit(5);
      (fishModels[fishId]||fishModels.aji)(fish);
      // 身の輪郭と同じ頂点を使い、ひとくち取った後に見える断面も閉じる
      const {p}=fish.buckets.trout;
      for(let j=0;j<p.length;j+=3){
        const z=p[j+2];
        if(!rings.has(z))rings.set(z,[]);
        rings.get(z).push(j);
      }
      const positions=[...rings.keys()].filter(z=>rings.get(z).length>32);
      for(let j=1;j<=3;j++){
        const goal=boundaries[j];
        if(positions.length)boundaries[j]=positions.reduce((best,z)=>Math.abs(goal-z)<Math.abs(goal-best)?z:best);
      }
    }
    const hi=boundaries[i],lo=boundaries[i+1];
    const pose={r:[-Math.PI/2,Math.PI/2,0],s:[.26,.26,.26],j:0};
    if(i>0&&rings.has(hi)){
      const p=fish.buckets.trout.p,cut=rings.get(hi);
      const pos=[0,0,hi],idx=[];
      for(let j=0;j<cut.length;j++){
        const v=cut[j];
        pos.push(p[v],p[v+1],p[v+2]);
        if(j>0)idx.push(0,j+1,j);
      }
      k.add(geom(pos,null,null,idx),0,.01,0,'#efc38e','earthen',pose);
    }
    for(const [mat,q] of Object.entries(fish.buckets)){
      const index=[],pos=[],norm=[],uv=[],colors=[],ids=new Map();
      const col=new T.Color(),char=new T.Color('#713013'),amber=new T.Color('#d48833');
      const append=i=>{
        if(ids.has(i))return ids.get(i);
        const j=3*i,x=q.p[j],y=q.p[j+1],z=q.p[j+2],n=pos.length/3;
        pos.push(x,y,z);
        norm.push(q.n[j],q.n[j+1],q.n[j+2]);
        uv.push(q.u[2*i],q.u[2*i+1]);
        col.fromArray(q.c,j);
        if(mat!=='glassBead'){
          const line=smooth(.54,1,Math.cos(49*z+21*y))*(1-smooth(.21,.28,z));
          const fleck=noise3(x*29,y*48,z*31);
          col.lerp(amber,.46).lerp(char,line*.74).multiplyScalar(.69+.54*fleck);
        }
        colors.push(col.r,col.g,col.b);
        ids.set(i,n);
        return n;
      };
      for(let j=0;j<q.i.length;j+=3){
        const a=q.i[j],b=q.i[j+1],c=q.i[j+2];
        const z=(q.p[a*3+2]+q.p[b*3+2]+q.p[c*3+2])/3;
        if(z>=lo&&z<hi)index.push(append(a),append(b),append(c));
      }
      if(!index.length)continue;
      const g=geom(pos,norm,uv,index);
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      k.add(g,0,.01,0,null,mat,pose);
    }
  };
  return {stick:true,base:k=>skewer(k,-.28,.17),bites:[0,1,2,3].map(bite)};
}
export function meals(id,fishId){
  switch(id){
    case 'soup':
    case 'stew':
    case 'potage':return soupParts(id);
    case 'pancake':return pancake();
    case 'pasta':return pasta();
    case 'saute':return saute(fishId);
    case 'marshmallow':return marshmallow();
    case 'yakizakana':return grilled(fishId);
  }
}

// まな板・鍋・フライパンの食材。盛り付けたときと同じ型抜きと魚の皮を使う。
function slice(k,id,fishId){
  if(id==='carrot')return k.at(0,0,0,0,()=>carrot(k),1.48);
  if(id==='fish'||id==='pumpkin'){
    const fish=id==='fish';
    k.box(0,0,0,.053,.022,.062,fish?'#f5bc93':'#ff9622','earthen',{b:.008});
    k.box(0,.011,0,.05,.007,.061,fish?FISH[fishId].back:'#427033','skin',{b:.003});
    for(const x of [-.011,0,.011])bead(k,[x,.0145,0],[.0009,.00045,.024],fish?'#ccd7d7':'#8b9a39','skin',[0,-.28,0]);
    return;
  }
  const [edge,mid,core,r]={
    potato:['#bd6d25','#ebad48','#ffe198',.041],
    tomato:['#c62915','#ed3919','#ffa254',.05],
    turnip:['#cf4462','#ffe5d2','#fff6d8',.047]
  }[id];
  spun(k,[[0,-.008],[r*.94,-.008],[r,-.006],[r,.006],[r*.96,.008,mid],
    [r*.78,.0081,mid],[r*.23,.0084,core],[0,.0084,core]],'skin',edge,36,(p,a)=>{
    p.x*=1+.034*Math.cos(5*a);
    if(id==='potato')p.z*=.79;
  });
  if(id==='tomato')for(let i=0;i<4;i++)k.at(0,0,0,i*TAU/4,()=>{
    bead(k,[0,.008,.026],[.014,.0014,.011],'#ba290e','skin');
    for(let j=-1;j<=1;j++)
      bead(k,[j*.007,.0094,.024+j*j*.004],[.0016,.0008,.0032],'#ffce79','skin',[0,.38*j,0]);
  });
}

function simmer(k,id) {
  if(id==='potato')return k.at(0,0,0,0,()=>potato(k,0,.013,0,.31),1.4);
  if(id==='carrot')return k.at(0,.006,0,0,()=>carrot(k),1.57);
  if(id==='turnip'){
    bead(k,[0,0,0],[.03,.024,.022],'#fff1cc','earthen',[.18,.47,-.34],12);
    bead(k,[.01,.018,0],[.014,.005,.013],'#e18e82','skin',[.18,.47,-.34]);
    return;
  }
  k.at(0,.005,0,.4,()=>slice(k,id),id==='tomato'?.66:.82);
}
function soup(k) {
  spun(k,[[.188,.003],[.184,0],[.17,0],[0,0]],'brew','#ffffff',56);
  const r=rng(253);
  for(let i=0;i<45;i++){
    const a=i*2.4,d=r.range(.056,.175),s=r.range(.001,.0048);
    const p=[Math.cos(a)*d,.001,Math.sin(a)*d];
    if(i%4===0)bead(k,p,[.004,.001,.009],'#5d8125','skin',[0,a,0],6);
    else if(i%3)bead(k,p,[s,.0016,s],i%2?'#fff1bb':'#fdb445','broth',null,6);
    else ring(k,...p,s,.00074,'#ffe4a7','broth',10);
  }
  sprig(k,.079,.0007,-.094,1.62,1.28);
}
// 翻す前の面には小さな気泡。裏側に縁から焼き色をつける。
function batterCake(k) {
  const profile=Array.from({length:14},(_,i)=>[.052*i/13,.0004*i/13]);
  profile.push([.057,.002],[.06,.006],[.06,.011],[.057,.015],[.052,.017],[.042,.018],[0,.0185]);
  spun(k,profile,'earthen',(p,a,t,j)=>{
    const n=noise3(p.x*123,p.z*123,12);
    if(j<14)return tint('#a4440d','#ef9d35',n);
    if(j<17)return tint('#f2a140','#ffdf83',n);
    return tint('#ffdf94','#fff0c0',n);
  },42,(p,a)=>{const f=1+.016*Math.cos(5*a)+.011*Math.sin(8*a);p.x*=f;p.z*=f;});
  for(let i=0;i<16;i++){
    const a=i*2.4,d=.011+i*.0022;
    ring(k,Math.sin(a)*d,.01845,Math.cos(a)*d,.001+i%3*.00049,.00063,'#edbc69','earthen',9);
  }
}
function fillet(k,id){ for(const fn of saute(id,true).bites.slice(1))fn(k); }
function roast(k){potato(k,0,.026,0,.31,true);}
export const prep={slice,simmer,soup,fillet,roast,batterCake};
