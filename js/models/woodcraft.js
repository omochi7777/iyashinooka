// 工程ごとに同じ部品を組む。完成時と家具のカタログでは一度に焼き込む。
import * as T from '../../vendor/three/three.module.min.js';
import { archPlate } from '../kit.js';
import { bead, ring, stem, TAU, shade } from './form.js';

const gold='#edac42', brass='#b47232', milk='#fff5dc', ink='#1e2129', teal='#197774';
const sides=[-1,1], round={round:true}, front=[Math.PI/2,0,0];
function star(k,x,y,z,r,color,mat='wood'){
  const s=new T.Shape();
  for(let j=0;j<10;j++){
    const a=j*TAU/10, d=r*(j%2?.46:1);
    s[j?'lineTo':'moveTo'](Math.sin(a)*d,Math.cos(a)*d);
  }
  k.add(new T.ExtrudeGeometry(s,{depth:.002,bevelEnabled:false}),x,y,z,color,mat);
}

function wagon(k,[wheel,trim],part){
  if(part==null||part===0){
    k.box(0,.046,0,.386,.026,.126,'#ae5830');
    k.box(0,.064,0,.39,.012,.127,trim);
    for(const s of sides){
      k.beam([s*.13,.043,-.086],[s*.13,.043,.086],.017,.017,brass,'wood',round);
      for(const z of sides){
        k.cyl(s*.13,.031,z*.072,.043,.043,.024,wheel,'wood',{r:front,b:.004,seg:20});
        ring(k,s*.13,.043,z*.084,.032,.0024,gold,'wood',20,[0,0,0]);
        bead(k,[s*.13,.043,z*.085],[.012,.012,.006],gold,'metal');
      }
    }
    for(let i=-3;i<=3;i++)bead(k,[i*.024,.056,.064],.0028,i%2?milk:gold,'wood');
    ring(k,-.198,.062,0,.013,.003,brass,'metal',14,[0,0,0]);
    k.tube([[-.204,.06,0],[-.225,.018,.02],[-.21,.006,.044],[-.196,.006,.058]],.003,'#b64024','cloth');
    bead(k,[-.19,.009,.058],.011,wheel,'wood');
  }
  if(part==null||part===1){
    for(const s of sides)for(const z of sides){
      const a=s*.074+z*.009;
      stem(k,[[a+s*.018,.078,z*.025,.01],[a,.106,z*.028,.012],[a*.91,.15,z*.023,.021]],ink,'wood');
      bead(k,[a+s*.018-.007,.082,z*.026],[.02,.007,.011],ink,'wood');
    }
    bead(k,[0,.149,0],[.109,.047,.048],ink,'wood',null,16);
    bead(k,[-.085,.169,0],[.052,.071,.046],'#262632','wood',[0,0,.52],14);
    for(let i=0;i<4;i++)stem(k,[[.065,.158,.005*i,.024],[.122,.137+.006*i,0,.032-i*.002],[.16,.173+i*.007,0,.017],[.207-i*.014,.184+i*.011,0,.001]],i%2?ink:'#33303a','wood');
    bead(k,[-.12,.212,0],[.045,.04,.04],ink,'wood',null,14);
    stem(k,[[-.126,.208,0,.032],[-.16,.203,0,.019],[-.188,.208,0,.009]],ink,'wood');
    bead(k,[-.188,.208,0],.009,'#110f15','glaze');
    for(const z of sides){
      const q=z*.024;
      stem(k,[[-.111,.23,q,.021],[-.107,.25,q,.014],[-.114,.28,q*1.5,.0005]],ink,'wood');
      bead(k,[-.14,.22,.034*z],.0065,'#ffb922','glow');
      k.tube([[-.131,.176,0],[-.107,.168,.043*z],[-.07,.194,.035*z],[-.06,.203,0]],.006,wheel,'wood');
    }
    star(k,-.093,.161,.046,.015,gold);
  }
  if(part==null||part===2){
    // 三匹のお化け。すそを波打たせ、少しずつ背丈を変える。
    for(let i=0;i<3;i++)k.at(-.041+i*.058,.186-i*.007,0,-.45+i*.31,()=>{
      k.cyl(0,0,0,.027,.019,.052,milk,'clay',{b:.002});
      bead(k,[0,.051,0],[.019,.022,.019],milk,'clay',null,12);
      for(const s of sides){
        bead(k,[s*.008,.049,.017],[.0036,.005,.003],ink,'wood');
        bead(k,[s*.021,.024,0],[.006,.013,.006],milk,'clay',[0,0,s*.5]);
      }
      for(let j=0;j<8;j++)bead(k,[.02*Math.sin(j*TAU/8),.002,.02*Math.cos(j*TAU/8)],.008,milk,'clay',null,6);
    },1.19-i*.15);
  }
}

function cabin(k,[roof,door],part){
  if(part==null||part===0){
    k.box(0,0,0,.248,.031,.2,teal);
    k.box(0,.024,0,.236,.01,.193,gold);
    k.box(0,.033,0,.235,.012,.19,'#a85c33');
    k.box(.041,.043,.085,.067,.012,.03,'#eba758');
  }
  if(part==null||part===1){
    for(let i=0;i<6;i++)k.box(0,.044+i*.023,0,.191,.023,.148,i%2?'#f6d99c':'#efca89','wood',{b:.002});
    k.add(archPlate(.055,.098,.011,.002),.041,.052,.075,door,'wood');
    bead(k,[.058,.089,.084],.005,gold,'metal');
    star(k,.041,.125,.081,.011,milk);
    for(const [x,z,a] of [[-.045,.075,0],[.096,0,Math.PI/2],[-.096,0,-Math.PI/2],[0,-.075,Math.PI]])k.at(x,.087,z,a,()=>{
      k.box(0,0,0,.056,.059,.009,'#743628');
      k.box(0,.005,.005,.046,.049,.004,'#ffbc49','glow');
      k.box(0,.006,.008,.004,.047,.004,brass);
      k.box(0,.029,.008,.046,.004,.004,brass);
      k.box(0,-.004,.006,.063,.009,.014,door);
    });
  }
  if(part==null||part===2){
    const gable=new T.Shape();
    gable.moveTo(-.096,.18);gable.lineTo(0,.276);gable.lineTo(.096,.18);
    k.add(new T.ExtrudeGeometry(gable,{depth:.148,bevelEnabled:false}),0,0,-.074,door,'wood');
    k.box(0,.172,.075,.198,.011,.009,door);
    star(k,0,.211,.075,.021,'#ffd15d','glow');
    for(const s of sides){
      k.box(s*.058,.204,0,.173,.019,.195,shade(roof,.7),'wood',{r:[0,0,-s*.785],b:.003});
      for(let i=0;i<4;i++)for(let j=0;j<5;j++)k.box(s*(.02+i*.029),.26-i*.029,(j-2)*.038,.048,.012,.037,shade(roof,.85+.08*((j+i*3)%4)),'wood',{r:[0,0,-s*.73],b:.003});
    }
    k.box(.066,.212,-.039,.035,.079,.038,'#91482d');
    k.box(.066,.284,-.039,.045,.017,.047,'#d57e43');
    for(let j=0;j<3;j++)k.cyl(-.091,.043+j*.022,.081,.028-j*.004,.003,.045,j%2?'#2b8678':'#18595a','wood',{seg:8,b:.001});
  }
}
function stool(k,[seat,petals],part){
  if(part==null||part===0){
    for(const s of sides)for(const z of sides){
      const x=s*.106,v=z*.106;
      k.beam([x*1.38,0,v*1.38],[x,.397,v],.055,.035,'#b46432','wood',{...round,seg:12});
      for(const [h,r,c] of [[.039,.027,seat],[.072,.021,gold],[.31,.032,seat],[.34,.029,gold]])
        bead(k,[x*(1.38-h),h,v*(1.38-h)],[r,r*.62,r],c,'wood',null,12);
      k.beam([x*1.23,.15,v*1.23],[z===s?-x*1.23:x*1.23,.15,z!==s?-v*1.23:v*1.23],.021,.021,'#98522b','wood',round);
    }
    k.cyl(0,.358,0,.165,.197,.047,'#924126','wood',{seg:24});
  }
  if(part==null||part===1){
    k.cyl(0,.39,0,.227,.227,.056,seat,'clay',{seg:36,b:.011});
    ring(k,0,.411,0,.227,.0045,gold,'clay',36);
  }
  if(part==null||part===2){
    ring(k,0,.446,0,.194,.0035,gold,'clay',36);
    for(let j=0;j<8;j++)k.at(0,0,0,j*TAU/8,()=>{
      bead(k,[0,.446,.09],[.027,.003,.054],petals,'clay',null,14);
      bead(k,[0,.449,.067],[.008,.001,.026],'#e87737','clay');
      bead(k,[.061,.446,.146],[.013,.003,.027],milk,'clay',[0,.395,0]);
      bead(k,[0,.446,.173],[.008,.003,.008],gold,'clay');
    });
    k.cyl(0,.446,0,.038,.037,.004,gold,'clay',{seg:20});
  }
}

export const woodcraft={
  ghostWagon:{name:'狼とお化けの引き車',cat:'craft',place:'top',cost:2,note:'黒い狼の背中に、お化けが三匹。',size:[.46,.18,.29],colors:[['車輪','#c84529'],['ふち',teal]],build:wagon},
  cabinLight:{name:'森の小屋のランプ',cat:'craft',place:'top',cost:3,note:'窓と星から、あたたかな光がこぼれます。',size:[.26,.21,.31],colors:[['屋根','#b93425'],['扉',teal]],light:[0,.15,.105,'#ffac4b',.86,1.8],flicker:true,build:cabin},
  flowerStool:{name:'花のスツール',cat:'craft',place:'floor',cost:1,note:'ひと休みできる、花模様の丸いす。',size:[.46,.46,.45],seats:[[0,.45,0]],round:true,colors:[['座面',teal],['花びら',milk]],build:stool},
};
