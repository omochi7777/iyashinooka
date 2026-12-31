// 六節でしなる竹竿。巻き糸、真鍮のガイド、小さな木のハンドル。
import { TAU, ring, bead, spun, shade, stem } from './form.js';

const brass='#dda349', sea='#166567', ivory='#fff1c7', red='#e34423', walnut='#843d1c';
const axis=[0,0,Math.PI/2];
function reel(k){
  const y=.207,z=.047;
  k.box(0,y,.022,.016,.064,.021,brass,'brass',{b:.006});
  const disc=(x,r,d,c,mat='brass')=>k.cyl(x+d/2,y,z,r,r,d,c,mat,{r:axis,seg:30,b:.0014});
  disc(0,.027,.029,ivory,'cloth');
  for(let i=-3;i<=3;i++)ring(k,i*.0035,y,z,.027,.00074,'#cfbd90','cloth',20,axis);
  for(const s of [-1,1]){
    disc(.017*s,.039,.007,sea,'enamel');
    ring(k,.021*s,y,z,.037,.0017,brass,'brass',35,axis);
    disc(.022*s,.013,.006,brass);
    disc(.025*s,.008,.004,walnut,'oak');
    for(let i=0;i<8;i++) {
      const a=i*TAU/8;
      bead(k,[s*.0207,y+.024*Math.cos(a),z+.024*Math.sin(a)],[.0012,.0049,.0049],'#14323e','brass');
    }
  }
  k.beam([-.029,y,z],[-.03,y-.023,z+.026],.008,.008,brass,'brass',{round:true});
  bead(k,[-.041,y-.023,z+.026],[.017,.007,.007],walnut,'oak');
}

function rod(k,i) {
  const r=.012-i*.00166, end=r-.00166;
  k.cyl(0,0,0,r,end,.34,i?'#c8893b':walnut,'oak',{b:.0006,seg:12});
  for(const [y,h,d,c] of [[.29,.038,.001,sea],[.292,.004,.0014,ivory],[.316,.003,.0014,red],[.325,.008,.0017,brass]])
    k.cyl(0,y,0,end+d,end+d,h,c,'brass',{b:.0005});
  const rad=.009-i*.0008;
  const z=end+rad+.002;
  ring(k,0,.325,z,rad,.00165,brass,'brass',16);
  if(i) return;
  k.cyl(0,-.48,0,.013,.015,.487,walnut,'oak');
  k.cyl(0,-.13,0,.021,.02,.245,sea,'cloth',{b:.003,seg:16});
  for(let j=0;j<20;j++){
    const a=j*.012-.124;
    ring(k,0,a,0,.0207,.00146,j%4===0?ivory:'#2c7974','cloth',16,[Math.PI*.5+.18,0,0]);
  }
  for(const y of [-.476,-.135,.114,.131,.246])ring(k,0,y,0,y<-.3?.013:y<.13?.02:.013,.0027,brass);
  reel(k);
  stem(k,[[0,.21,.074,.00058],[0,.267,.046,.00058],[0,.325,z,.00058]],ivory,'cloth',{n:7,sides:4});
}
function bobber(k){
  spun(k,[[0,-.061],[.011,-.051],[.032,-.027],[.047,-.004],[.048,.014],[.047,.023],
    [.041,.039],[.027,.054],[.009,.061],[.006,.098],[.008,.113],[0,.115]],'enamel',
    (p,a,t,j)=>j<4?shade(ivory,.92):j===4?sea:j===8||j===9?brass:red,30);
  ring(k,0,.014,0,.048,.0017,brass);
  ring(k,0,.04,0,.041,.002,ivory,'enamel');
}
export const angling={rod,bobber};
