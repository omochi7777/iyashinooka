// 料理の手元と壁の道具。持ち手、刃先、液面の基準は cook.js とそろえる。
import * as T from '../../vendor/three/three.module.min.js';
import { rng, noise3 } from '../rand.js';
import { TAU, vec, stem, spun, bead, put, shade, tint, ring, surface } from './form.js';
import { star } from './textiles.js';

const ink='#1e3540',blue='#2e5874',cream='#ffefd2',sea='#267576',red='#b7422a',
  wood='#8f4726', honey='#cb8543', bronze='#ac692d',gold='#e4a54b',steel='#acb8bb',iron='#24252c';
const front=[0,0,0], side=[0,Math.PI/2,0];
const pipe=(k,points,w,c,m='brass',n=points.length*3)=>stem(k,points.map(p=>[...p,w]),c,m,{n,sides:9});
const boardPart=(k,x,y,z,w,h,d,c,b=.002)=>k.box(x,y,z,w,h,d,c,'oak',{b,j:.018});

function board(k,y=.8){
  // にじんだ焼き印、ふちの溝、木を寄せた縞
  const rand=rng(532),w=.519,d=.302,h=.02;
  boardPart(k,0,y,0,w,h,d,'#c9874d',.009);
  const bands=['#a76538','#dfb672','#c68745','#e1ac67','#ebb872','#dba55d','#dfab66','#f1c884','#b8713d'];
  for(let i=0;i<bands.length;i++){
    boardPart(k,(i-4)*.056,y+.014,0,.056,.0067,.29,bands[i],.0011);
  }
  for(const s of [-1,1]){
    boardPart(k,s*.219,y+.018,0,.005,.003,.283,'#ae6c3c',.0007);
    boardPart(k,s*.207,y+.018,0,.004,.003,.283,'#f7ca87',.0005);
    for(const j of [-1,1])bead(k,[s*.235,y+.021,j*.121],[.005,.001,.005],bronze,'oak');
  }
  const pts=[];
  for(let j=0;j<=72;j++){
    const a=j/72*TAU, f=x=>Math.sign(x)*Math.abs(x)**.22;
    pts.push([.191*f(Math.sin(a)),y+.0208,.125*f(Math.cos(a))]);
  }
  pipe(k,pts,.0013,'#bc7c44','oak',72);
  for(let i=0;i<32;i++){
    const p=rand.range(-.145,.14),a=rand.range(-.1,.1);
    k.box(p,y+.02064,rand.range(-.052,.052),.00047,.00019,rand.range(.041,.128),'#c5874b','oak',{b:0,r:[0,a,0]});
  }
  ring(k,-.261,y+.009,0,.028,.0034,bronze);
  for(const e of [-1,1])bead(k,[-.255,y+.008,.027*e],[.008,.005,.005],gold,'brass');
}

function knife(k) {
  const path=new T.Shape();
  path.moveTo(-.029,.079);path.lineTo(-.029,-.031);
  path.bezierCurveTo(-.028,-.096,-.018,-.121,.015,-.145);
  path.quadraticCurveTo(.023,-.143,.023,-.108);path.lineTo(.022,.072);
  path.lineTo(.018,.099);path.lineTo(-.002,.099);path.lineTo(-.004,.077);path.closePath();
  const g=new T.ExtrudeGeometry(path,{depth:.003,bevelThickness:.0014,bevelSize:.0012,bevelSegments:2,curveSegments:10});
  g.translate(0,0,-.0015);g.rotateZ(Math.PI/2);g.rotateY(Math.PI/2);
  k.add(g,0,0,0,(x,y,z)=>tint('#7f929c','#e7e6d7',.66+.31*Math.sin(43*z+9*y)),'brass',{j:0});
  for(const s of [-1,1]){
    pipe(k,[[s*.0025,-.025,.07],[s*.0025,-.025,-.037],[s*.0025,-.02,-.079],[s*.0025,-.009,-.112],[s*.0025,.013,-.141]],.0017,'#fffce5');
    for(let i=0;i<6;i++)bead(k,[.0028*s,.002,-.089+.026*i],[.0007,.008,.004],shade(steel,1.1),'brass');
  }
  k.box(0,-.007,.149,.025,.031,.12,wood,'oak',{b:.01});
  for(const z of [.092,.101,.201])k.box(0,-.008,z,.026,.032,.007,gold,'brass',{b:.003});
  for(const z of [.117,.151,.187])bead(k,[0,.008,z],[.0032,.0015,.0032],gold,'brass');
}

function ladle(k){
  spun(k,[[0,-.009],[.019,-.008],[.033,.006],[.04,.023],[.039,.028],[.035,.029],
    [.034,.024],[.027,.01],[.019,.004],[0,.002]],'enamel',cream,28);
  ring(k,0,.026,0,.039,.0026,sea,'enamel');
  stem(k,[[.027,.016,.008,.008],[.042,.051,.011,.007],[.074,.182,.019,.007],
    [.096,.29,.022,.006]],bronze,'brass',{n:15,sides:10});
  k.at(.074,.18,.019,0,()=>{
    k.m.multiply(new T.Matrix4().makeRotationZ(-.225));
    grip(k,.158,.014,wood);
  });
}
function spoon(k){
  put(k,surface(24,10,(u,t)=>{
    const a=u*TAU,r=Math.sin(t*Math.PI/2);
    return [vec(.017*r*Math.sin(a),.008*r*r,.025*r*Math.cos(a)),tint(honey,wood,t*.6)];
  },{loop:true,flip:true}),'linen');
  stem(k,[[0,.006,.021,.0035],[0,.012,.056,.0047],[0,.016,.112,.0064],[0,.017,.134,.0035]],wood,'oak',{n:14,end:true});
  for(const z of [.103,.123])ring(k,0,.016,z,.0064,.0014,gold,'brass',14,front);
}
function grip(k,h,r,c){
  spun(k,[[0,0],[.78*r,0],[r,.007],[r,.02],[.83*r,h*.6],[r,h-.018],[r,h-.006],[.79*r,h],[0,h]],'oak',c,15);
  for(const y of [.009,.014,h-.013])ring(k,0,y,0,r,.0016,y===.014?ink:gold,'brass',17);
  ring(k,0,h+.008,0,.011,.0024,bronze,'brass',16,front);
}
function whisk(k){
  for(let i=0;i<7;i++)k.at(0,0,0,TAU*i/14,()=>{
    const a=.036+.003*Math.cos(i*2.4);
    pipe(k,[[0,.15,0],[a,.053,0],[a*.81,.017,0],[0,.003+.001*i,0],[-a*.81,.017,0],[-a,.053,0],[0,.15,0]],.00165,steel,'brass',25);
  });
  k.cyl(0,.139,0,.012,.011,.027,bronze,'brass');
  k.at(0,.152,0,0,()=>grip(k,.128,.014,honey));
}

function motif(k,R,y,c,n=12){
  for(let i=0;i<n;i++)k.at(0,y,0,i*TAU/n,()=>{
    for(let j=0;j<7;j++){
      const a=TAU*j/7;
      bead(k,[.009*Math.cos(a),.009*Math.sin(a),R],[.0081,.0031,.0019],c,'enamel',[0,0,a],8);
    }
    bead(k,[0,0,R+.0014],[.004,.004,.002],gold,'enamel');
    for(const s of [-1,1])k.at(0,0,0,s*.156,()=>bead(k,[0,0,R],[.012,.004,.0015],c,'enamel',[0,0,.72*s],7));
  });
}
function mixbowl(k){
  spun(k,[[0,.80],[.063,.80],[.069,.806],[.067,.815],[.088,.821],[.123,.85],[.141,.895],[.147,.907],
    [.148,.917],[.144,.923],[.137,.921],[.136,.91],[.13,.882],[.116,.858],[.072,.826],[0,.816]],
    'enamel',(p,a,t,j)=>j>=9?cream:j===7||j===8?sea:tint('#ad351c','#e4753a',.5+.37*Math.cos(a*20)),60);
  for(const [y,d] of [[.881,.136],[.89,.139],[.919,.145]])ring(k,0,y,0,d,.0019,cream,'enamel');
  ring(k,0,.912,0,.147,.0019,gold);
  for(const s of [-1,1])pipe(k,[[.139*s,.893,-.037],[.166*s,.9,-.03],[.172*s,.899,0],[.166*s,.9,.03],[.139*s,.893,.037]],.008,sea,'enamel');
}
function batter(k){
  const r=rng(637);
  const at=(a,d)=>vec(.132*d*Math.sin(a),.005*d*d+.0021*d*Math.sin(3*a-d*10),.132*d*Math.cos(a));
  put(k,surface(62,31,(u,v)=>{
    const p=at(u*TAU,v);
    return [p,tint('#edbb66','#fff2bc',.44+.28*Math.sin(3*u*TAU-v*10)+.14*noise3(p.x*105,p.y*63,p.z*95))];
  },{loop:true,flip:true}),'broth');
  for(let i=0;i<62;i++){
    const p=at(r()*TAU,.38+.59*r()),d=.001+.002*r();
    bead(k,p.toArray(),[d,.45*d,d],i%3?'#fff8d0':'#e0994b','broth',null,7);
  }
}

function pot(k,inside){
  const c=inside?blue:sea;
  spun(k,[[0,.45],[.137,.45],[.165,.456],[.189,.482],[.201,.514],[.203,.571],[.202,.669],
    [.213,.688],[.215,.702],[.211,.71],[.196,.71],[.191,.698],[.187,.646],[.182,.547],[.16,.497],[0,.469]],
    'enamel',(p,a,t,j)=>j>=10?cream:j===9?ink:j<3?shade(c,.41):c,52);
  for(const [y,d] of [[.527,.202],[.538,.203],[.645,.202],[.662,.203],[.703,.214]])
    ring(k,0,y,0,d,y>.7?.0039:.0022,y>.7?gold:cream,'enamel',50);
  motif(k,.203,.594,cream,14);
  for(const s of [-1,1]){
    if(inside){
      pipe(k,[[.196*s,.638,-.059],[.24*s,.649,-.059],[.267*s,.659,-.046],
        [.267*s,.659,.046],[.24*s,.649,.059],[.196*s,.638,.059]],.012,c,'enamel',22);
      for(const z of [-.059,.059]){
        bead(k,[.209*s,.641,z],[.009,.019,.019],gold,'brass');
        bead(k,[.177*s,.639,z],.008,bronze,'brass');
      }
      for(const z of [-.034,.034])ring(k,.267*s,.659,z,.012,.002,gold,'brass',16,front);
    }else{
      bead(k,[s*.208,.655,0],[.016,.031,.026],bronze,'brass');
      ring(k,s*.22,.671,0,.023,.0055,ink,'brass',19,side);
    }
  }
  if(!inside){
    pipe(k,[[-.214,.669,0],[-.18,.871,0],[0,.982,0],[.18,.871,0],[.214,.669,0]],.0085,iron,'brass',35);
    for(let i=0;i<10;i++)k.add(new T.TorusGeometry(.022,.0055,7,16),0,1.009+i*.049,0,
      i%3?iron:bronze,'brass',{r:[0,i%2?Math.PI/2:0,0],s:[.75,1.35,1]});
  }
}

function pan(k,inside){
  if(!inside){
    for(const s of [-1,1])for(const t of [-1,1])
      pipe(k,[[.33*s,-.05,.264*t],[.301*s,.45,.24*t],[.27*s,.47,.24*t]],.012,iron);
    for(const z of [-.24,.24])pipe(k,[[-.32,.47,z],[.32,.47,z]],.011,iron);
    for(let i=-4;i<=4;i++)pipe(k,[[i*.07,.475,-.26],[i*.07,.475,.26]],.0056,iron);
  }
  const y=inside?-.035:0;
  k.at(0,y,0,0,()=>{
    spun(k,[[0,.485],[.131,.485],[.151,.493],[.177,.546],[.177,.552],[.17,.553],[.163,.54],[.143,.503],[.13,.497],[0,.497]],
      'brass',(p,a,t,j)=>j===4?steel:j<4?copper:j>6?'#373533':iron,50);
    ring(k,0,.546,0,.175,.0035,gold);
    k.at(0,0,0,.814,()=>{
      pipe(k,[[0,.528,.16],[0,.539,.183],[0,.56,.257]],.013,bronze);
      for(const x of [-.013,.013])bead(k,[x,.53,.157],[.005,.005,.005],gold,'brass');
      k.at(0,.547,.211,0,()=>{
        k.m.multiply(new T.Matrix4().makeRotationX(1.32));
        grip(k,.204,.021,wood);
      });
    });
    pipe(k,[[-.115,.531,-.122],[-.13,.542,-.164],[-.16,.542,-.131],[-.122,.531,-.115]],.009,iron);
    for(let i=0;i<36;i++){
      const a=i*2.4,d=.128*Math.sqrt((i+.21)/36);
      bead(k,[d*Math.cos(a),.4974,d*Math.sin(a)],[.009,.0006,.005],'#766041','glassBead',[0,a,0],7);
    }
  });
}
const copper='#af6129';


function utensils(k,[metal,w]){
  pipe(k,[[-.304,.373,.035],[.304,.373,.035]],.007,metal);
  for(const s of [-1,1]){
    bead(k,[s*.304,.373,.035],.012,bronze,'brass');
    pipe(k,[[s*.269,.373,0],[s*.269,.373,.033]],.007,bronze);
    bead(k,[s*.269,.373,.005],[.021,.021,.004],metal,'brass');
  }
  for(let i=0;i<5;i++)k.at((i-2)*.119,.039,.047,0,()=>{
    ring(k,0,.333,-.011,.013,.003,bronze,'brass',15,side);
    pipe(k,[[0,.32,-.01],[0,.296,-.013],[0,.292,.008],[0,.306,.009]],.0027,metal);
    if(i===2){
      k.at(0,.011,0,0,()=>whisk(k));
      return;
    }
    k.at(0,.159,0,0,()=>grip(k,.133,.011,i<2?w:wood));
    k.cyl(0,.064,0,.007,.006,.104,i<2?w:steel,i<2?'oak':'brass');
    if(i===0)bead(k,[0,.061,0],[.031,.05,.012],w,'oak',[.15,0,0],15);
    if(i===1){
      boardPart(k,0,.014,0,.06,.089,.013,w,.006);
      for(const a of [-1,0,1])bead(k,[.013*a,.055,.006],[.003,.023,.001],shade(w,.35),'oak');
    }
    if(i===3){
      bead(k,[0,.058,0],[.042,.045,.029],steel,'brass',null,17);
      ring(k,0,.056,.012,.041,.0026,gold,'brass',23,front);
    }
    if(i===4){
      bead(k,[0,.059,0],[.057,.057,.014],copper,'brass',null,21);
      ring(k,0,.059,.008,.053,.003,ink,'brass',27,front);
      ring(k,0,.059,.012,.039,.0024,gold,'brass',24,front);
      star(k,0,.059,.014,.019,ink,'enamel');
    }
  });
}
function spoons(k,[clay,w]){
  spun(k,[[0,0],[.049,0],[.055,.008],[.063,.029],[.064,.089],[.055,.115],[.057,.137],
    [.05,.14],[.048,.131],[.05,.086],[.043,.023],[0,.021]],'earthen',(p,a,t,i)=>i<5?clay:sea,30);
  for(const y of [.03,.09])ring(k,0,y,0,.063,.002,sea,'enamel');
  motif(k,.064,.061,sea,6);
  for(let i=0;i<5;i++)k.at(0,0,0,TAU*i/5,()=>{
    pipe(k,[[0,.032,.01],[0,.139,.035],[0,.258-i*.011,.064]],.0068,w,'oak');
    k.at(0,.264-i*.011,.064,.41,()=>{
      if(i===1||i===3)boardPart(k,0,-.025,0,.049,.076,.011,shade(w,.88),.005);
      else bead(k,[0,0,0],[.023,.043,.011],w,'oak',[.23,0,0],12);
    });
  });
}

export const cookware={knife,spoon,whisk,ladle};
export const cookSet={pot,pan,board:k=>board(k),batter,mixbowl};
export const kitchenTools={utensils,spoons};

