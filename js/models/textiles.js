// 綿のふくらみ、刺し子、古い木のベッドと食卓。
import { patch } from '../kit.js';
import { soft } from '../furniture.js';
import { smooth, rng } from '../rand.js';
import { vec, bead, stem, shade, tint, put, surface, spun, ring, TAU } from './form.js';

const cream='#ffedcb', ink='#27201f', gold='#db9c41', pine='#215151';
const pow=(x,p)=>Math.sign(x)*Math.abs(x)**p;

// 小さく縫いつけた八芒星。表を +Z に向ける
export function star(k,x,y,z,d,c,mat='linen'){
  const g=surface(16,1,(u,t,i)=>{
    const a=u*TAU,r=d*(i%2?.36:i%4?.76:1)*(.0001+t);
    return [vec(x+r*Math.sin(a),y+r*Math.cos(a),z+.091*d*(1-t)),shade(c,i%4?1:.81)];
  },{loop:true});
  put(k,g,mat);
}
function cord(k,fn,n,d,c,mat='linen'){
  stem(k,Array.from({length:n+1},(_,j)=>[...fn(j/n),d]),c,mat,{n,sides:5});
}

function quilt(k,red,teal,yellow) {
  const palette=[red,teal,yellow,'#ecd9ad',shade(teal,.62),tint(teal,cream,.52),
    tint(red,cream,.39),shade(red,.64),shade(yellow,.79)];
  const r=rng(690);
  const count=9,rows=7,sub=12,tiles=[];
  for(let j=0;j<rows;j++)for(let i=0;i<count;i++){
    let base;
    do {base=r.pick(palette);} while(base===tiles.at(-1)?.base||base===tiles.at(-count)?.base);
    tiles.push({base,kind:Math.floor(r()*6),light:tint(base,cream,.59)});
  }
  // 均等なマスのうち、両端はマットレスの側面に沿って垂らす
  function at(u,v,lift=0){
    const a=2*u-1, side=Math.abs(a);
    const bend=smooth(.59,.84,side);
    const edge=Math.max(0,side-.62);
    const dx=side*.765-.77*edge*smooth(.60,.75,side)+.032*bend;
    const puff=(Math.abs(Math.sin(u*count*Math.PI)*Math.sin(v*rows*Math.PI)))**.66;
    const h=.027*puff+.002*Math.sin(153*u+v*4)+.0018*Math.cos(126*v+u*5)+lift;
    const x=Math.sign(a)*(dx+bend*(h+.007*Math.sin(17*v)));
    const y=.522-.83*edge*smooth(.62,.801,side)+h*(1-bend);
    return [x,y,.876-v*1.22+.006*Math.sin(u*11)+.004*Math.cos(u*26)];
  }
  const swatch=(i,j)=>{
    const tile=tiles[Math.floor(j/sub)*count+Math.floor(i/sub)],x=i%sub,y=j%sub;
    const {base,kind,light}=tile;
    if(kind===1)return [base,tint(base,cream,.26),light][(x>>1&1)+(y>>1&1)];
    if(kind===2&&((x+2*y)%6===2))return tint(base,cream,.23);
    if(kind===3&&x%4===1&&y%4===1)return light;
    return x===0||y===0?shade(base,.85):base;
  };
  put(k,patch(count*sub,rows*sub,swatch,(u,v)=>at(u,v)),'linen');
  // 縫い目は布の上に沿わせる。飾り糸と四隅のパイピング
  for(const along of [true,false]){
    const n=along?count:rows,m=along?rows:count;
    const p=(a,t,h)=>along?at(a,t,h):at(t,a,h);
    for(let i=0;i<=n;i++){
      if(!i||i===n)cord(k,t=>p(i/n,t,0),90,.008,tint(teal,cream,.41));
      else put(k,patch(2,m*18,(_,j)=>j%3?cream:null,
        (u,v)=>p((i-.029+.015*u)/n,v,.004)),'linen');
    }
  }
  for(let j=0;j<rows;j++)for(let i=2;i<=6;i++){
    if(tiles[j*count+i].kind!==4)continue;
    const g=surface(16,4,(u,v,q)=>{
      const a=u*TAU,b=(q%2?.142:q%4?.25:.35)*v;
      return [vec(...at((i+.5+Math.cos(a)*b)/count,(j+.5+Math.sin(a)*b)/rows,.0024)),cream];
    },{loop:true});
    put(k,g,'linen');
  }
  k.add(soft(.984,.061,.189,{p:4}),0,.503,-.346,cream,'linen');
  for(const z of [-.285,-.294]) cord(k,t=>[(t-.5)*.918,.5645-.011*(2*t-1)**4,z],25,.0023,teal);
}
function bed(k,[wood,red,teal,yellow,cushion]){
  for(const s of [-1,1]){
    k.box(.46*s,.169,0,.069,.141,1.866,wood,'oak');
    const z=.919*s,h=s<0?.91:.613;
    for(const e of [-1,1])k.at(e*.486,0,z,0,()=>{
      spun(k,[[0,0],[.036,0],[.039,.017],[.026,.062],[.04,.114],[.04,h-.111],[.044,h-.099],
        [.041,h-.081],[.026,h-.066],[.025,h-.038],[0,h-.027]],'oak',wood,14);
      ring(k,0,h-.079,0,.036,.003,gold);
      bead(k,[0,h-.019,0],.043,wood,'oak',null,16);
    });
    for(let i=-3;i<=3;i++){
      k.box(.13*i,.184,z,.128,h-.277-.006*i*i,.057,shade(wood,.84+.13*Math.cos(i*4)),'oak',{b:.009});
    }
    for(const y of [.185,h-.156]){
      k.box(0,y,z,.926,.081,.079,wood,'oak',{b:.012});
      k.box(0,y+.064,z,.93,.022,.084,tint(wood,cream,.14),'oak',{b:.007});
    }
    for(const sign of [-1,1])bead(k,[sign*.4,h-.117,z+.04*s],.0078,gold,'brass');
  }
  k.add(soft(.961,.238,1.787,{p:7,puff:.09}),0,.261,0,'#ecdaba','linen');
  quilt(k,red,teal,yellow);
  for(const e of [-1,1])k.at(.216*e,.486,-.669,-.09*e,()=>{
    const c=e<0?cushion:cream;
    k.add(soft(.421,.183,.39,{p:3.4,puff:.52,n:13}),0,0,0,c,'linen',{r:[.49,0,0]});
    cord(k,t=>{
      const a=t*TAU,z=.195*pow(Math.cos(a),.59);
      return [.21*pow(Math.sin(a),.59),.091-.47*z,.883*z];
    },64,.0047,e>0?cushion:cream);
  });
}

// ベッドのぬいぐるみ。小さな黒いボタンの目と毛糸の服
function bunnydoll(k,[cloth,coat]){
  const pink=tint(cloth,'#ee8160',.59);
  spun(k,[[0,.008],[.056,.008],[.064,.018],[.066,.054],[.055,.115],[.035,.151],[0,.158]],
    'linen',coat,23);
  bead(k,[0,.19,0],[.069,.059,.059],cloth,'linen',null,24);
  for(const s of [-1,1]){
    const a=s<0?.19:-.09;
    bead(k,[.03*s,.283,-.007],[.021,.074,.018],cloth,'linen',[.08,0,a],15);
    bead(k,[.03*s,.287,.002],[.012,.061,.012],pink,'linen',[.08,0,a],14);
    bead(k,[.068*s,.082,.006],[.019,.049,.02],cloth,'linen',[-.28,0,s*.23],14);
    bead(k,[.037*s,.028,.049],[.028,.026,.042],cloth,'linen',[.21,.18*s,0],16);
    bead(k,[.027*s,.195,.054],[.0062,.0079,.004],ink,'glassBead',null,12);
    bead(k,[.038*s,.178,.047],[.011,.007,.002],pink,'linen',[0,s*.68,0],12);
    stem(k,[[0,.18,.059,.0014],[.005*s,.174,.058,.0013],[.009*s,.176,.057,.0006]],ink,'linen');
    bead(k,[.016*s,.14,.041],[.018,.011,.012],'#bf4629','linen',[0,0,s*.24],14);
  }
  bead(k,[0,.181,.059],[.005,.0037,.002],ink,'linen');
  bead(k,[0,.14,.05],.01,gold,'brass');
  star(k,0,.084,.064,.022,cream);
  for(let i=0;i<19;i++)k.at(0,0,0,TAU*i/19,()=>k.box(0,.025,.065,.009,.002,.0014,cream,'linen',{b:0}));
}
function roundtable(k,[cloth,border,wood]){
  spun(k,[[0,0],[.23,0],[.236,.026],[.217,.042],[.12,.06],[.075,.123],[.053,.18],
    [.089,.247],[.097,.301],[.063,.378],[.056,.509],[.129,.591],[.383,.604],[.446,.63],[.45,.676],[0,.68]],
    'oak',wood,34);
  ring(k,0,.175,0,.054,.005,gold);
  const at=(u,v)=>{
    const a=TAU*u,swirl=Math.sin(13*a+.46*v)+.51*Math.sin(21*a);
    const r=.439+.019*smooth(.0,.19,v)+v*(.007+.012*swirl);
    return [r*Math.sin(a),.685-.265*v**1.47+.012*v*v*swirl,r*Math.cos(a)];
  };
  k.cyl(0,.67,0,.442,.442,.015,cloth,'linen',{seg:96,b:.002});
  const c=[cloth,tint(cloth,border,.39),border];
  put(k,patch(192,28,(i,j)=>{
    if(j===26||j===12||j===10)return border;
    if(j>=15&&j<=24)return c[((i>>1)&1)+((j-15)>>1&1)];
    return cloth;
  },at),'linen');
  for(let i=0;i<24;i++)k.at(0,0,0,TAU*i/24,()=>{
    const a=at(i/24,.252);
    star(k,0,a[1],Math.hypot(a[0],a[2])+.002,.018,i%2?border:pine);
  });
  cord(k,u=>at(u,1),155,.004,border);
}
function chair(k,[wood,c]){
  for(const e of [-1,1]){
    for(const side of [-1,1]){
      const z=side*.154;
      stem(k,[[e*.181,0,z*1.13,.017],[e*.162,.181,z,.022],[e*.161,.231,z,.015],
        [e*.16,.282,z,.024],[e*.16,.368,z,.023]],wood,'oak',{sides:10,n:14});
    }
    stem(k,[[e*.173,.369,-.163,.023],[e*.17,.621,-.17,.019],[e*.162,.824,-.202,.021]],wood,'oak',{sides:11});
    k.beam([e*.163,.184,-.16],[e*.163,.184,.16],.021,.021,wood,'oak',{round:true});
  }
  k.box(0,.348,0,.408,.051,.396,wood,'oak',{b:.022});
  k.add(soft(.392,.047,.361,{p:4}),0,.393,.014,c,'linen');
  cord(k,t=>[.195*pow(Math.sin(TAU*t),.5),.417,.014+.18*pow(Math.cos(TAU*t),.5)],48,.0029,cream);
  for(let i=-2;i<=2;i++)k.beam([i*.047,.389,-.157],[i*.061,.78,-.19],.018,.018,wood,'oak',{round:true});
  k.box(0,.741,-.19,.405,.108,.047,wood,'oak',{b:.022});
  star(k,0,.796,-.166,.033,gold,'brass');
}
export const textiles={bed,bunnydoll,roundtable,chair};

