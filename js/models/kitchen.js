// 木の引き戸、陶器の流し、鋳物のコンロ。天板と席の高さは設置用の面に合わせる。
import { shade, tint, ring, bead, stem, spun, vec, TAU, surface, put } from './form.js';
import { patch } from '../kit.js';
import { star } from './textiles.js';

const brass='#b67936',gold='#e0af5f',milk='#fff2d7',iron='#282931',sea='#24595a',red='#c34a29';
const front=[0,0,0];
const block=(k,x,y,z,w,h,d,c,m='paint',b=.006)=>k.box(x,y,z,w,h,d,c,m,{b,j:.025});
const wire=(k,coords,w,c=brass)=>stem(k,coords.map(q=>[...q,w]),c,'brass',{n:coords.length*3,sides:10});
function handle(k,x,y,z,w){
  for(const s of [-1,1]){
    bead(k,[x+w*s,y,z],[.017,.017,.004],brass,'brass');
    ring(k,x+w*s,y,z+.003,.013,.002,gold,'brass',14,front);
  }
  wire(k,[[x-w,y,z],[x-w,y,z+.021],[x-w*.78,y,z+.029],[x+w*.78,y,z+.029],[x+w,y,z+.021],[x+w,y,z]],.005,gold);
}
function base(k,w,d,h,c,wood,sink=false){
  const z=d*.5-.048;
  for(const x of [-1,1])for(const s of [-1,1])
    k.cyl(x*(w*.5-.065),0,s*(d*.5-.075),.036,.048,.102,shade(c,.71),'paint');
  block(k,0,.069,0,w-.046,.068,d-.067,c);
  block(k,0,.121,sink?-.073:-.012,w-.024,h-(sink?.38:.175),d-(sink?.174:.052),shade(c,.78));
  for(const s of [-1,1]){
    block(k,s*(w*.5-.04),.107,-.013,.054,h-.163,d-.032,c);
    if(sink){
      block(k,s*.353,.5,-.012,.156,.245,d-.063,c);
      block(k,s*.349,.121,z,.122,.613,.023,c);
      block(k,s*.349,.151,z+.013,.084,.549,.014,shade(c,.78));
      block(k,s*.349,.156,z+.016,.071,.538,.016,c);
      block(k,s*.35,h-.056,0,.2,.056,d,wood,'oak',.009);
    }else{
      const dx=(w-.132)*.25,doorW=dx*2-.009,dh=h-.354;
      block(k,s*dx,.132,z,doorW,dh,.026,c);
      block(k,s*dx,.163,z+.011,doorW-.064,dh-.062,.014,shade(c,.64));
      block(k,s*dx,.174,z+.016,doorW-.083,dh-.084,.018,tint(c,milk,.032));
      ring(k,s*.054,.064+dh,z+.027,.016,.003,brass,'brass',18,front);
      bead(k,[s*.054,.064+dh,z+.037],.014,milk,'enamel',null,14);
      block(k,s*dx,h-.206,z,doorW,.13,.028,c);
      block(k,s*dx,h-.195,z+.014,doorW-.027,.108,.012,shade(c,1.16));
      handle(k,s*dx,h-.138,z+.021,.067);
      for(const dy of [.169,dh+.047]){
        block(k,s*(dx*2-.003),dy,z+.015,.025,.038,.007,brass,'brass');
        bead(k,[s*(dx*2-.003),dy+.019,z+.019],.004,gold,'brass');
      }
    }
  }
  if(!sink){
    block(k,0,h-.072,0,w-.014,.028,d-.018,shade(wood,.73),'oak');
    block(k,0,h-.052,0,w,.052,d,wood,'oak',.012);
    for(const a of [-1,1])block(k,0,h-.001,a*d*.18,w-.024,.0013,.002,shade(wood,.53),'oak',0);
  }
}
function sink(k,[c,wood,linen]){
  base(k,.9,.56,.8,c,wood,true);
  block(k,0,.744,-.22,.507,.056,.132,wood,'oak');
  // 一続きの口縁から排水口へ向かう、角の丸いほうろうのくぼみ
  const rows=[[0,.57],[.83,.57],[.96,.577],[.998,.61],[1,.766],[1,.794],[.985,.801],[.91,.801],
    [.882,.794],[.874,.77],[.862,.663],[.832,.642],[.777,.627],[.64,.62],[0,.612]];
  const rounded=f=>Math.sign(f)*Math.abs(f)**.24;
  put(k,surface(72,rows.length-1,(u,v,i,j)=>{
    const [r,y]=rows[j],a=TAU*u;
    return [vec(.257*r*rounded(Math.sin(a)),y,.076+.211*r*rounded(Math.cos(a))),shade('#fff7df',j>9?.76:.99)];
  },{loop:true}),'enamel');
  k.cyl(0,.612,.062,.033,.033,.003,iron,'brass',{seg:22});
  ring(k,0,.615,.062,.031,.004,brass);
  for(let i=-2;i<=2;i++)block(k,i*.009,.615,.062,.004,.002,.05,gold,'brass',0);
  for(const s of [-1,1])k.at(.119*s,.8,-.16,0,()=>{
    spun(k,[[0,0],[.032,0],[.031,.01],[.018,.021],[.013,.061],[0,.063]],'brass',brass,15);
    for(const a of [0,Math.PI/2])k.at(0,.059,0,a,()=>{
      wire(k,[[-.04,0,0],[.04,0,0]],.0055,gold);
      for(const e of [-1,1])bead(k,[e*.034,0,0],[.018,.009,.009],milk,'enamel');
    });
    bead(k,[0,.069,0],.011,s<0?red:sea,'enamel');
  });
  wire(k,[[0,.799,-.16],[0,.955,-.145],[0,1.036,-.109],[0,1.075,-.04],[0,1.058,.038],[0,.998,.056]],.015,brass);
  for(const [y,z,r] of [[.8,-.159,.029],[.942,-.145,.02],[.978,.056,.022]]){
    k.cyl(0,y,z,r,r*.9,.026,gold,'brass',{seg:18,b:.002});
    ring(k,0,y+.01,z,r,.0023,brass);
  }
  for(const s of [-1,1]){
    put(k,patch(42,28,(i,j)=>j===2||j===4?sea:j===7&&i%5===1?red:linen,
      (u,v)=>[s*(.014+.26*u-.01*Math.sin(v*3.14)),.135+.458*v+.006*Math.sin(u*27),
        .222+.024*Math.sin(u*35+.44*v)+.027*Math.abs(u-.5)]),'linen');
  }
  wire(k,[[-.285,.546,.264],[.285,.546,.264]],.006,gold);
}

function range(k,[c,door]){
  for(const s of [-1,1])for(const a of [-1,1])k.cyl(s*.298,0,a*.211,.033,.046,.079,iron,'brass');
  block(k,0,.06,-.014,.701,.707,.521,c,'enamel',.029);
  block(k,0,.724,-.249,.696,.178,.046,door,'enamel',.019);
  block(k,0,.76,0,.719,.033,.556,iron,'brass',.011);
  for(const s of [-1,1]){
    k.cyl(s*.18,.786,0,.124,.124,.012,'#151d1f','brass',{seg:32});
    ring(k,s*.18,.8,0,.091,.007,brass);
    ring(k,s*.18,.799,0,.12,.006,'#44424a');
    for(let i=0;i<6;i++)k.at(s*.18,0,0,i*TAU/6,()=>block(k,0,.797,.099,.013,.015,.088,'#414140','brass',.003));
  }
  block(k,0,.078,.241,.655,.087,.036,door,'enamel',.014);
  block(k,0,.181,.241,.636,.405,.042,shade(door,.46),'brass',.019);
  block(k,0,.187,.255,.618,.392,.044,door,'enamel',.018);
  block(k,0,.226,.278,.537,.238,.009,brass,'brass',.004);
  block(k,0,.237,.283,.514,.215,.007,'#222129','glassBead',.003);
  for(const h of [.276,.317,.358])block(k,0,h,.287,.457,.003,.002,'#544039','brass',0);
  for(let i=-7;i<=7;i++)block(k,i*.037,.114,.26,.021,.009,.002,iron,'brass',.001);
  handle(k,0,.524,.276,.24);
  for(const i of [-2,-1,1,2]){
    const x=.136*i;
    for(const [rad,d,col] of [[.047,.243,iron],[.041,.25,gold],[.034,.261,Math.abs(i)===1?door:red]])
      bead(k,[x,.676,d],[rad,rad,.022],col,'enamel',null,18);
    block(k,x,.668,.284,.005,.032,.0025,milk,'enamel',0);
    for(let j=-4;j<=4;j++){
      const a=j*.49;
      bead(k,[x+.057*Math.sin(a),.676+.057*Math.cos(a),.247],j?.003:.005,iron,'brass',null,7);
    }
  }
  bead(k,[0,.676,.246],[.052,.052,.012],brass,'brass',null,20);
  bead(k,[0,.676,.252],[.044,.044,.011],milk,'enamel',null,20);
  star(k,0,.676,.264,.033,sea,'brass');
}


function plate(k,c,edge){
  spun(k,[[0,0],[.061,0],[.067,.006],[.067,.009],[.094,.017],[.119,.033],[.118,.037],
    [.112,.038],[.098,.032],[.078,.019],[.066,.016],[0,.016]],'enamel',c,30);
  ring(k,0,.037,0,.115,.0026,edge,'enamel');
  ring(k,0,.018,0,.071,.0016,edge,'enamel');
  for(let i=0;i<16;i++)k.at(0,0,0,i*TAU/16,()=>bead(k,[0,.034,.101],[.003,.0012,.0055],
    i%2?edge:gold,'enamel',[-.41,0,.3],6));
}
function dresser(k,[c,w,china]){
  base(k,.94,.42,.78,c,w);
  for(let i=-4;i<=4;i++)block(k,i*.099,.767,-.185,.098,.845,.035,shade(c,.77+.09*Math.cos(i*5)));
  for(const s of [-1,1]){
    block(k,s*.441,.764,-.091,.044,.875,.234,c);
    block(k,s*.437,.777,.023,.061,.835,.028,shade(c,1.09));
  }
  block(k,0,1.19,-.083,.87,.035,.23,w,'oak');
  block(k,0,1.549,-.073,.905,.071,.263,c);
  block(k,0,1.61,-.078,.94,.05,.263,w,'oak',.011);
  for(let i=-5;i<=5;i++){
    bead(k,[i*.077,1.556,.043],[.051,.046,.013],c,'paint',null,11);
    if(i%2===0)star(k,i*.077,1.543,.057,.014,milk,'enamel');
  }
  const colors=[red,sea,'#d99430','#728b58'];
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.197;
    k.at(x,1.324,-.103,0,()=>{
      const q=k.m.clone();
      k.m.makeRotationX(1.34);
      k.m.premultiply(q);
      plate(k,china,colors[i]);
    },.799);
    star(k,x,1.32,-.084,.038,colors[i],'enamel');
    wire(k,[[x,1.19,-.081],[x,1.132,-.081],[x,1.128,-.056],[x,1.144,-.046]],.0045);
    // 取っ手で吊った色違いのマグ
    const mug=colors[(i+1)%4];
    ring(k,x,1.117,-.067,.027,.005,mug,'enamel',20,[0,.61,0]);
    k.cyl(x,1.019,-.074,.046,.049,.096,mug,'enamel',{seg:22,b:.01});
    ring(k,x,1.024,-.074,.044,.002,milk,'enamel');
    ring(k,x,1.101,-.074,.049,.002,milk,'enamel',22);
    if(i%2)star(k,x,1.069,-.026,.017,milk,'enamel');
    else for(const j of [-1,0,1])bead(k,[x+j*.018,1.067,-.026-j*j*.004],.003,milk,'enamel');
  }
  wire(k,[[-.412,1.268,-.014],[.412,1.268,-.014]],.005);
}
export const kitchen={range,sink,dresser,counter:(k,[c,w])=>base(k,.9,.56,.8,c,w),
  plates(k,[c,edge]){for(let i=0;i<5;i++)k.at(0,.016*i,0,.1*i,()=>plate(k,c,edge));}};

