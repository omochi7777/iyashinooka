// 畑の成長処理が別々に拡大する「株」と「実」を、同じ根元を基準に組み立てる。
import { rng } from '../rand.js';
import { vec, up, leaf, stem, ring } from './form.js';
import { carrotRoot, carrotTops, pumpkin, tomato } from './produce.js';
import { bloom } from './meadow.js';

const green='#547d3c', lime='#96a548';
const axis = y => [.022*Math.sin(y*14),y,.014*Math.cos(y*11)];
const point = (p,a,d,h)=>[p[0]+d*Math.cos(a),p[1]+h,p[2]+d*Math.sin(a)];
const toothed = t=>Math.sin(Math.PI*t**.79)**.85*(.82+.18*Math.cos(t*9*Math.PI));

function tomatoBush(k) {
  const r = rng(224);
  k.cyl(.016,-.062,-.027,.013,.011,.879,'#a67742','oak',{seg:9,b:.0015});
  ring(k,.016,.776,-.027,.0114,.0011,'#7a512c','oak',10);
  const pts=Array.from({length:12},(_,i)=>[...axis(-.035+.074*i),.013-i*.00084]);
  stem(k,pts,green,'petal',{n:22,sides:7,tip:lime});
  for(const y of [.192,.448,.646]) {
    for (const dy of [0,.0054])ring(k,.007,y+dy,-.007,.036,.0032,'#dec595','linen',16);
    stem(k,[[.025,y+.004,.023,.003],[.043,y-.007,.029,.003],[.034,y-.044,.047,.002]],
      '#e0c495','linen',{n:6,sides:5});
  }
  for(let j=0;j<14;j++) {
    const a=j*2.398+.24, b=.119+j*.048, d=.196-.073*b+.027*r();
    const base=axis(b), h=r.range(-.058,.01)+Math.max(0,b-.54)*.42;
    const branch=t=>point(base,a,d*t,h*t+.053*Math.sin(t*2.64));
    stem(k,[0,.27,.58,1].map(t=>[...branch(t),.0054-.0038*t]),green,'petal',{n:6,sides:4,tip:lime});
    for(let i=0;i<5;i++) {
      const t=i===4?.933:.28+i*.137, dir=i===4?0:i%2?1:-1;
      const L=r.range(.066,.106)*(1.12-t*.13);
      leaf(k,branch(t),a+dir*(1.25-t*.45),L,h*.57-r()*.037,.026,L*.38,
        r.pick(['#2c593a','#346335','#466c27']),r.pick(['#65923c','#779c4c','#97ae48']),
        {n:10,round:true,shape:toothed,drift:r.range(-.017,.017),cup:.26,twist:r.range(-.45,.48)});
    }
  }
  const flower={petals:5,core:'#db7c21',base:'#ffa729',tip:'#ffe15a'};
  for(let i=0;i<5;i++){
    const y=.544+i*.042,a=i*2.4, start=axis(y), end=point(start,a,.094,.035);
    stem(k,[[...start,.0033],[...point(start,a,.059,.046),.0028],[...end,.0014]],'#688c3e','petal',{n:5,sides:4});
    k.at(...end,0,()=>bloom(k,vec(),vec(Math.cos(a),.18,Math.sin(a)).normalize(),'gold',r,true,flower),.38);
  }
}

function tomatoBunches(k) {
  const r=rng(50);
  for(let j=0;j<4;j++) {
    const angle=j*2.42+1.31, y=.223+j*.132, origin=axis(y+.081);
    const joint=point(origin,angle,.093,.024);
    stem(k,[[...origin,.0056],[...point(origin,angle,.05,.03),.0045],[...joint,.0038]],green,'petal',{n:4,sides:5});
    for(const e of [-1,1]){
      const a=angle+e*.373, s=r.range(.73,.86)-j*.023;
      const [x,h,z]=point(origin,a,.157,e*.021-.084);
      const tip=[x+s*.013,h+s*.066,z];
      stem(k,[[...joint,.0034],[...point(origin,a,.134,.019),.0031],[...tip,.0028]],green,'petal',{n:5,sides:5});
      k.at(x,h,z,0,()=>tomato(k,89+j*4+e,true,j===3&&e===1?'#df852d':j===3?'#da5725':'#ca2d21'),s);
    }
  }
}

function squashPlant(k) {
  const r=rng(35);
  // 放射状の葉を三日月形に開けて、実と葉の面が突き抜けないようにする。
  for(let i=0;i<9;i++) {
    const a=1.945+i*.492+.06*r(), y=.151+.073*r();
    const start=[-.056,-.016,-.048], o=point(start,a,.10,y+.016);
    stem(k,[[...start,.0085],[...point(start,a,.056,y*.62),.0075],[...o,.005]],green,'petal',{n:5,sides:5,tip:lime});
    const mid=leaf(k,o,a,.158,-y*.36,.036,.081,'#355b3e',r.pick(['#699749','#81a145','#74904a']),
      {n:15,across:6,twist:r.range(-.33,.38),ripple:.105,vein:.23,cup:.18,
        shape:t=>Math.sin(Math.PI*t**.62)**.65*(.80+.19*Math.cos(t*6.8*Math.PI-.5))});
    stem(k,[0,.22,.45,.71,.95].map(t=>[...mid(t).addScaledVector(up,.0015).toArray(),.0027-.0025*t]),
      '#a5b761','petal',{n:6,sides:3});
    if(i%3===2) {
      const curl=[];
      for(let t=0;t<=1.001;t+=.05) {
        const q=point(o,a+.83,t*.10,.07*t);
        curl.push([q[0]+.018*Math.cos(13*t),q[1]+.018*Math.sin(13*t),q[2],.0025-.0016*t]);
      }
      stem(k,curl,lime,'petal',{n:17,sides:4});
    }
  }
  stem(k,[[-.04,-.01,-.024,.012],[-.085,.01,-.14,.011],[.107,.015,-.22,.007],[.199,.019,-.087,.002]],
    '#72923a','petal',{n:13,sides:5});
}

export const crops = {
  tomato: [tomatoBush,tomatoBunches],
  carrot: [k=>carrotTops(k,21,true),k=>k.at(0,.044,0,0,()=>carrotRoot(k,true),1.12)],
  pumpkin: [squashPlant,k=>k.at(.079,.089,.078,.1,()=>pumpkin(k,31,true),1.23)],
};

