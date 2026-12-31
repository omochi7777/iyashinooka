// バルコニーの花と書斎の道具。手元に出す道具だけ、作業中に組み立てる。
import * as T from '../../vendor/three/three.module.min.js';
import {Kit,lathe} from '../kit.js';
import {leaf,bead,stem,tint,TAU} from './form.js';
import {flowers,caps} from '../botany.js';

const {sin,cos,PI}=Math;
const gold='#e9b358',brass='#a0642c',cream='#fff1cc',pine='#134549',walnut='#6c3424';
const dot=(k,x,y,z,s,c,mat='clay')=>bead(k,[x,y,z],s,c,mat,null,7);
const ring=(k,x,y,z,r,b,c=gold,mat='metal')=>k.add(new T.TorusGeometry(r,b,6,36),x,y,z,c,mat,{r:[PI/2,0,0]});
function star(k,x,y,z,s,c=gold,mat='metal'){
  for(const a of [0,PI/2]) k.at(x,y,z,a,()=>k.box(0,0,0,.28*s,.0016,1.9*s,c,mat,{b:.0006}));
  dot(k,x,y+.001,z,[.39*s,.001,.39*s],c,mat);
}
export function model(mats,name,build){
  const k=new Kit(93);
  build(k);
  const g=k.build(mats,name);
  for(const m of g.children){
    m.layers.disable(1);
    if(/clear|glow/.test(m.name))m.castShadow=false;
  }
  return g;
}
function bloom(k,id,r,flat=false){
  const f=flowers[id],p=id==='poppy',d=id==='daisy';
  for(let i=0;i<f.count;i++){
    const a=TAU*i/f.count+.12;
    leaf(k,[0,0,0],a,r*(1+.09*sin(12*a)),flat?.0003:r*(p?.37:.13),flat?.0007:r*.1,
      r*(d?.18:p?.54:.46),f.base,f.petal,{mat:'cloth',round:true,across:p?4:2,n:6,
      cup:flat?.02:.26,ripple:flat?0:.09,twist:flat?0:.19*sin(a),
      shape:t=>Math.pow(sin(PI*t),.5)*(.68+.51*t)});
  }
  const h=flat?.0014:r*.15;
  dot(k,0,h,0,[r*.32,h*1.24,r*.32],f.heart);
  for(let i=0;i<9;i++){
    const a=i*TAU/9;
    dot(k,cos(a)*r*.263,h*1.63,sin(a)*r*.263,[r*.052,h*.43,r*.052],p?'#ffc65a':cream);
  }
}
export function planter(k,i){
  const color=[pine,'#99422c','#276173'][i];
  for(const s of [-1,1]){
    k.box(s*.27,-.096,0,.044,.16,.094,'#644632','metal',{b:.007});
    k.box(s*.27,-.011,0,.05,.034,.334,brass,'metal',{b:.006});
  }
  k.box(0,.014,0,.826,.19,.298,color,'wood');
  k.box(0,.029,0,.844,.016,.31,gold,'metal',{b:.004});
  k.box(0,.178,0,.858,.048,.332,'#c38345','wood',{b:.01});
  k.box(0,.202,0,.868,.019,.34,cream,'clay',{b:.005});
  k.box(0,.216,0,.796,.016,.274,'#58301d','soil',{b:.008});
  for(let j=0;j<48;j++)dot(k,k.r.range(-.38,.38),.23,k.r.range(-.12,.12),k.r.range(.004,.014),j%3?'#714832':'#a5744e','stone');
  for(const s of [-1,1])k.at(0,.106,s*.152,s<0?PI:0,()=>{
    for(let j=-7;j<=7;j++){
      if(j%4===0){
        for(let v=0;v<6;v++){
          const a=TAU*v/6;
          dot(k,j*.05+cos(a)*.023,sin(a)*.023,0,[.011,.011,.004],cream);
        }
        dot(k,j*.05,0,.003,[.014,.014,.005],gold,'metal');
      }else{
        k.box(j*.05,-.012,0,.023,.024,.007,j%2?'#89b99a':gold,'clay',{r:[0,0,.785],b:.003});
      }
    }
  });
}
// 茎は土から伸び、花だけはつぼみの位置で開く。
export function stems(k,heads,id){
  const blue=id==='forget';
  for(let j=0;j<7;j++){
    const x=(j-3)*.108,z=(j%2?.064:-.055)+.018*cos(j*4),h=.18+.054*(1+sin(j*1.94))+(blue?-.025:0);
    const dx=x*.19+.035*cos(j*5);
    stem(k,[[x,0,z,.006],[x-.02,h*.51,z+.016,.004],[x+dx,h,z,.003]],'#508041','clay',{n:6});
    for(let l=0;l<8;l++){
      const a=l*2.4+j;
      leaf(k,[x-.013,h*l*.074,z],a,.114-.007*l,.046+.019*sin(l*2),.032,l<4?.034:.021,
        '#205339',l%2?'#99b638':'#6da744',{mat:'cloth',twist:.27,n:5});
    }
    heads.push({x:x+dx,y:h,z,angle:j*2.4});
  }
}
export function bouquet(k,id){
  const r=id==='forget' ? .035 : id==='daisy' ? .057 : .07;
  bloom(k,id,r);
  if(id==='forget')for(let j=0;j<3;j++)k.at(.045*cos(j*2.1),-.009,.045*sin(j*2.1),j,()=>{
    stem(k,[[0,0,0,.002],[-.045*cos(j*2.1+j),-.016,-.045*sin(j*2.1+j),.002]],'#568c38','clay');
    bloom(k,id,.026);
  });
}

function closedBook(k,x,z,a,c,y=0){
  k.at(x,y,z,a,()=>{
    k.box(0,0,0,.207,.052,.273,c,'cloth',{b:.007});
    k.box(.009,.008,0,.2,.037,.265,'#ead09e','clay',{b:.002});
    k.box(-.092,.001,0,.029,.053,.272,c,'cloth',{b:.01});
    for(const s of [-1,1])k.box(-.092,0,s*.101,.03,.055,.009,gold,'metal',{b:.003});
    for(const s of [-1,1]){
      k.box(s*.069,.052,0,.002,.001,.224,gold,'metal');
      k.box(0,.052,s*.112,.14,.001,.002,gold,'metal');
    }
    ring(k,0,.053,0,.043,.0015);
    star(k,0,.054,0,.032);
  });
}
function vial(k,x,y,z,c){
  k.cyl(x,y,z,.027,.031,.059,c,'glaze',{seg:10,b:.005});
  k.cyl(x,y+.051,z,.03,.018,.014,c,'glaze');
  k.cyl(x,y+.064,z,.015,.015,.022,brass);
  k.cyl(x,y+.064,z,.02,.019,.006,gold,'metal');
  dot(k,x,y+.03,z+.029,[.014,.016,.002],cream);
  dot(k,x,y+.03,z+.031,[.006,.006,.001],gold,'metal');
}
export function writingTable(k,lab){
  // 缶のランプ、金の飾り罫、織り目のある敷き布
  k.box(0,.001,0,.806,.005,.542,'#19494e','cloth',{b:.002});
  for(const s of [-1,1]){
    k.box(0,.006,s*.252,.779,.001,.0024,gold,'cloth');
    k.box(s*.386,.006,0,.0024,.001,.506,gold,'cloth');
    for(let i=-23;i<=23;i++)k.box(i*.016,.006,s*.243,.007,.001,.0018,cream,'cloth');
    for(let i=-3;i<=3;i++)star(k,i*.058,.007,s*.215,.004+(3-Math.abs(i))*.001);
  }
  for(const side of [-1,1])for(let i=0;i<42;i++){
    const x=side*k.r.range(.151,.365),z=k.r.range(-.228,.231);
    if(i%5)dot(k,x,.007,z,[.0016,.0009,.0016],cream);else star(k,x,.007,z,.007);
  }
  closedBook(k,-.458,.04,.12,'#ac4732',.006);
  closedBook(k,-.449,.04,-.03,'#325868',.06);
  k.at(-.302,.106,-.193,0,()=>{
    k.cyl(0,-.1,0,.068,.063,.025,walnut);
    k.cyl(0,-.079,0,.061,.039,.029,gold,'metal');
    k.cyl(0,-.054,0,.042,.034,.114,'#ffce7d','glow',{seg:24});
    for(const a of [0,PI/2,PI,PI*1.5])k.at(0,0,0,a,()=>k.cyl(0,-.056,.041,.003,.003,.129,brass,'metal'));
    k.cyl(0,.059,0,.066,.019,.049,'#ba7436','metal');
    ring(k,0,.063,0,.065,.004);
    dot(k,0,.114,0,.014,gold,'metal');
  });
  k.at(.282,.007,-.168,-.155,()=>{
    k.box(0,0,0,.272,.021,.097,walnut);
    for(let i=0;i<3;i++)vial(k,(i-1)*.082,.02,0,['#b83437','#277f7e','#d99628'][i]);
  });
  // 木軸のペンと差し込み式のペン先
  k.at(.198,.013,.043,-.27,()=>{
    k.beam([0,.002,-.112],[0,.002,.088],.014,.013,'#b66032','wood',{round:true});
    k.box(0,-.005,.088,.014,.014,.034,brass,'metal');
    k.beam([0,.002,.105],[0,.002,.134],.014,.002,gold,'metal',{round:true});
  });
  k.at(.297,.018,.082,-1.11,()=>{
    ring(k,0,0,0,.066,.006);
    k.cyl(0,-.003,0,.065,.065,.006,'#dfedf1','clear',{seg:28});
    k.beam([.061,0,0],[.163,0,0],.016,.016,walnut,'wood',{round:true});
    for(const x of [.07,.157])dot(k,x,0,0,[.009,.011,.011],gold,'metal');
  });
  for(let j=0;j<3;j++) k.at(.162+j*.049,.012,.153+.03*sin(j*4),j,()=>{
    if(lab)star(k,0,0,0,.012);else bloom(k,['poppy','forget','daisy','forget'][j],.021,true);
  });
}
export function pressBase(k){
  k.box(0,.008,0,.235,.023,.365,walnut);
  k.box(0,.03,0,.23,.009,.36,'#c98951');
  k.box(0,.039,0,.211,.004,.345,cream,'cloth');
  for(const z of [-.131,.131])k.cyl(-.116,.011,z,.013,.013,.057,gold,'metal',{r:[PI/2,0,0]});
}
// 左の蝶番を原点にした押し花器
export function pressLid(k){
  k.box(.116,0,0,.23,.022,.365,'#813d2a');
  k.box(.116,.021,0,.206,.004,.335,'#873528','cloth');
  for(const s of [-1,1]){
    k.box(.116,.026,s*.15,.18,.002,.003,gold,'metal');
    k.box(.116+s*.09,.026,0,.003,.002,.301,gold,'metal');
    for(const z of [.151,-.151])dot(k,.116+s*.09,.029,z,.007,gold,'metal');
  }
  for(let i=0;i<8;i++)k.at(.116,.026,0,i*PI/4,()=>dot(k,0,.002,.036,[.013,.002,.032],i%2?cream:gold));
  dot(k,.116,.03,0,[.018,.004,.018],brass,'metal');
  // 内張りは藍の布。開くと金の小枝が見える。
  k.box(.116,-.003,0,.208,.003,.342,'#213e50','cloth');
  for(const side of [-1,1]){
    k.box(.116+side*.091,-.004,0,.002,.001,.317,gold,'metal');
    k.box(.116,-.004,side*.158,.184,.001,.002,gold,'metal');
    for(let j=0;j<5;j++){
      const z=.078-j*.034;
      k.beam([.116,-.004,z],[.116+side*.052,-.004,z-.026],.002,.002,gold,'metal');
      bead(k,[.116+side*.05,-.005,z-.025],[.017,.0013,.006],j%2?cream:gold,'cloth',[0,.53*side,0],10);
    }
  }
  k.box(.116,-.005,0,.003,.001,.232,gold,'metal');
  for(const z of [-.118,.118])ring(k,.116,-.005,z,.012,.002);
}
export function bookmark(k,color){
  k.box(0,0,0,.127,.004,.294,color,'cloth',{b:.002});
  k.box(0,.004,-.012,.118,.001,.259,cream,'cloth');
  k.box(0,.005,-.006,.107,.001,.202,color,'cloth');
  for(const s of [-1,1]){
    k.box(.05*s,.006,-.006,.001,.0009,.194,gold,'metal');
    k.box(0,.006,s*.097-.006,.101,.001,.001,gold,'metal');
  }
  for(let i=-2;i<=2;i++)star(k,.022*i,.005,.132,.007);
  for(const [x,z,r] of [[-.037,.074,.005],[.039,.049,.007],[.038,-.083,.004],[-.044,-.027,.004]])star(k,x,.006,z,r);
  ring(k,0,.007,-.123,.008,.0023);
  k.tube([[0,.008,-.122],[-.013,.009,-.151],[-.009,.008,-.184],[.011,.007,-.172],[.005,.009,-.123]],.0035,color,'cloth');
  k.box(0,.009,-.148,.017,.005,.007,gold,'metal');
}
export function pressedFlower(k,id){
  stem(k,[[.004,0,.078,.002],[-.008,.0007,.026,.0019],[.002,.001,-.031,.0015]],'#9fbc58','cloth');
  for(const s of [-1,1]){
    for(const j of [0,1])leaf(k,[-.006,.001,.066-.039*j],s<0?-2.39:-.86,.053-j*.013,.001,.001,.009,'#638e43','#c3d674',{mat:'cloth',cup:.06});
  }
  k.at(.002,.004,-.038,.55,()=>bloom(k,id,id==='forget'?.024:.041,true));
  for(const s of [-1,1])k.at(.023*s,.004,id==='forget'?-.013:.012,s,()=>bloom(k,id,id==='forget'?.016:.011,true));
}
export function apparatus(k,id,light){
  const color=caps[id].color;
  // 木座に浮かぶガラスの丸瓶と、光を集める真鍮の環
  k.cyl(0,.008,0,.142,.133,.025,walnut,'wood',{seg:48});
  k.cyl(0,.032,0,.121,.093,.022,brass,'metal',{seg:40});
  ring(k,0,.035,0,.121,.004);
  ring(k,0,.053,0,.089,.006);
  for(let j=0;j<24;j++)k.at(0,.024,0,j*TAU/24,()=>{
    dot(k,0,0,.137,j%3?.0025:.0049,j%3?cream:gold,'metal');
  });
  k.add(lathe([[0,.049],[.065,.05],[.093,.068],[.111,.107],[.113,.145],[.093,.186],[.041,.231],[.032,.247],[.032,.294],[.043,.3],[.043,.312],[.028,.313],[.027,.257]],48),0,0,0,'#b5f8fd','clear',{j:0});
  ring(k,0,.279,0,.033,.006);
  ring(k,0,.256,0,.033,.003);
  for(const s of [-1,1])k.beam([s*.129,.028,-.045],[s*.183,.173,-.065],.009,.009,brass,'metal',{round:true});
  k.add(new T.TorusGeometry(.185,.005,8,72),0,.172,-.064,gold,'metal');
  for(let j=0;j<13;j++){
    const a=(j-6)*.285;dot(k,.185*sin(a),.172+.185*cos(a),-.064,j%3?.006:.011,j%3?cream:light,'glow');
  }
  k.at(-.206,.009,.07,0,()=>{
    k.cyl(0,0,0,.069,.072,.014,cream,'glaze');
    ring(k,0,.014,0,.069,.0027);
    for(const s of [-1,1])k.at(s*.025,.014,0,s,()=>{
      const h=s>0?.097:.063;
      k.cyl(0,0,0,.013,.008,h*.7,cream,'clay');
      k.add(lathe([[0,.65],[.54,.63],[.56,.68],[.46,.89],[.26,.99],[0,1.03]],22),0,0,0,color,'clay',{s:[h,h,h]});
      for(let j=0;j<6;j++)dot(k,cos(j*2.4)*h*.295,h*.976,sin(j*2.4)*h*.295,h*.068,cream);
    });
  });
}
export function elixir(k,color){
  k.add(lathe([[0,0],[.061,0],[.09,.018],[.105,.054],[.106,.09],[.095,.107],[.09,.104],[0,.104]],48),0,0,0,
    (x,y)=>tint(color,'#fffec6',Math.pow(y/.108,5)*.1).multiplyScalar(.45+y*3.9),'shroom',{j:0});
  for(let i=0;i<28;i++){
    const a=i*2.4,r=.019+.063*k.r();
    const h=.02+.08*k.r();
    dot(k,sin(a)*r,h,cos(a)*r,k.r.range(.0015,.0045),'#ffeb98','glow');
  }
  for(let j=0;j<4;j++)star(k,cos(j*1.56)*.06,.105,sin(j*1.56)*.06,.008,cream,'glow');
}
