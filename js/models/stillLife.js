// 食卓や寝室で手に取れるサイズの器と灯り
import { patch } from '../kit.js';
import { rng, noise3, smooth } from '../rand.js';
import { TAU, stem, tint, shade, spun, surface, put, vec, bead, ring, leaf } from './form.js';
import { star } from './textiles.js';
import { strawberry } from './kitchenGarden.js';

const gold='#e9ac48', copper='#a75b2b', ivory='#fff0cd', pine='#205051', coal='#2c1b17';
const wave=x=>Math.sin(TAU*x);
function fruit(k,[c,plate]){
  spun(k,[[0,0],[.059,0],[.06,.006],[.047,.012],[.021,.023],[.014,.047],[.022,.059],
    [.017,.074],[.032,.093],[.087,.109],[.118,.124],[.127,.146],[.12,.151],[.109,.14],[.066,.122],[0,.118]],
    'enamel',plate,30);
  for(const [y,r] of [[.01,.054],[.058,.022],[.147,.124]])ring(k,0,y,0,r,.002,gold);
  for(let j=0;j<6;j++)k.at(0,0,0,TAU*j/6,()=>{
    const color=j%3?c:'#f0981b';
    bead(k,[0,.161,.07],[.037,.036,.039],color,'skin',null,13);
    stem(k,[[0,.19,.07,.0025],[.006,.204,.071,.002]],coal,'oak');
    leaf(k,[.002,.198,.07],.32,.029,.004,.005,.01,pine,'#799d37');
  });
  for(let i=0;i<3;i++)k.at(0,0,0,i*TAU/3,()=>k.at(0,.186,.025,0,()=>strawberry(k,true,c),.91));
}
function bread(k,[board]){
  k.box(-.028,0,0,.34,.019,.216,board,'oak',{b:.009});
  k.box(.147,.001,0,.099,.017,.065,board,'oak',{b:.008});
  ring(k,.171,.017,0,.012,.002,coal,'oak',18);
  const shape=(a,t)=>{
    const x=.145*Math.sin(t),d=Math.max(.00001,Math.cos(t))**.65,
      groove=(x+.028*Math.sin(a))*12;
    const slice=smooth(.28,.83,Math.cos(a))*Math.exp(-((wave(groove)/.37)**2))*smooth(.12,.056,Math.abs(x));
    const y=.059+d*(.059-.006*slice)*Math.cos(a),z=Math.sin(a)*.083*d;
    return [vec(x-.037,Math.max(.018,y),z),slice];
  };
  put(k,surface(62,82,(u,v)=>{
    const [p,f]=shape(TAU*u,(v-.5)*Math.PI*.99999);
    const n=noise3(71*p.x,36*p.y,58*p.z);
    const c=tint('#b06326','#81310d',smooth(.06,.125,p.y)*.64);
    return [p,tint(c,'#ffd783',f*.93+.13*n).multiplyScalar(.69+n*.68)];
  },{loop:true,flip:false}),'earthen');
  const r=rng(87);
  for(let i=0;i<49;i++){
    const [p,f]=shape(r.range(-1.36,1.36),r.range(-1.2,1.2));
    if(f<.3)bead(k,p.toArray(),[.0029,.0012,.0014],'#ffdb91','earthen',[.27,r()*4,0],6);
  }
}
function jar(k,x,r,h,c,cap,fabric=false,design=0){
  k.at(x,0,0,0,()=>{
    spun(k,[[0,0],[.79*r,0],[r,.045*h],[r,.725*h],[.93*r,.786*h],[.77*r,.81*h],[.76*r,.93*h],[0,.93*h]],'glassBead',c,22);
    spun(k,[[0,0],[.82*r,0],[r*1.03,.041*h],[r*1.03,.729*h],[.94*r,.794*h],[.785*r,.825*h],[.79*r,.925*h]],'clear','#ffefda',24);
    k.cyl(0,.885*h,0,.865*r,.865*r,h*.113,cap,fabric?'linen':'oak',{b:.003,seg:21});
    ring(k,0,.86*h,0,r*.819,.0027,gold);
    if(fabric){
      const pal=[ivory,tint(ivory,cap,.48),cap];
      put(k,patch(64,12,(i,j)=>pal[(i>>1&1)+(j>>1&1)],(u,v)=>{
        const a=u*TAU,R=r*(.801+.377*v+.088*v*wave(10*u));
        return [Math.sin(a)*R,h*(1-v*.252+.022*v*wave(7*u)),Math.cos(a)*R];
      }),'linen');
      ring(k,0,.918*h,0,.944*r,.002,ivory,'linen');
    }
    const y=.437*h;
    bead(k,[0,y,r],[.641*r,.204*h,.083*r],gold,'oak',null,18);
    bead(k,[0,y,r*1.025],[.595*r,.186*h,.08*r],ivory,'linen',null,17);
    k.at(0,y,r*1.111,0,()=>{
      if(fabric||design===1){
        for(const s of [-1,1]){
          bead(k,[s*.146,-.083,0],[.171,.192,.042],c,'paint',null,11);
          bead(k,[s*.112,.162,0],[.17,.078,.032],pine,'paint',[0,0,s*.56],8);
        }
      } else if(design===0){
        stem(k,[[-.138,-.36,0,.023],[.048,.147,0,.022],[.128,.35,0,.009]],pine,'paint');
        for(let j=0;j<5;j++){
          const sign=j%2?1:-1;
          bead(k,[(j-2)*.038+.114*sign,-.17+j*.115,0],[.149,.053,.025],c,'paint',[0,0,sign*.57],9);
        }
      } else star(k,0,0,0,.391,c,'paint');
    },r);
  });
}
function teapot(k,[c]){
  spun(k,[[0,0],[.043,0],[.046,.006],[.046,.013],[.06,.024],[.071,.054],[.069,.079],
    [.057,.103],[.046,.115],[.045,.124],[0,.124]],'enamel',c,30);
  stem(k,[[.042,.098,0,.007],[.087,.107,0,.008],[.105,.079,0,.0085],[.094,.047,0,.007],[.051,.027,0,.008]],c,'enamel',{n:20,sides:9});
  stem(k,[[-.053,.043,0,.023],[-.086,.067,0,.016],[-.097,.097,0,.009],[-.118,.112,0,.012]],c,'enamel',{n:15,sides:11});
  spun(k,[[0,.124],[.05,.124],[.05,.13],[.041,.135],[.028,.141],[0,.144]],'enamel',c,22);
  bead(k,[0,.151,0],[.013,.012,.013],gold,'brass',null,14);
  for(const [r,y] of [[.05,.126],[.045,.009],[.059,.101]])ring(k,0,y,0,r,.0018,gold);
  for(let i=0;i<10;i++)k.at(0,0,0,i*TAU/10,()=>star(k,0,.062,.071,i%2?.009:.017,ivory,'enamel'));
}
function succulents(k,[clay,plant]){
  spun(k,[[0,0],[.051,0],[.057,.008],[.086,.052],[.087,.063],[.078,.066],[.075,.057],[0,.044]],'earthen',clay,26);
  for(const y of [.05,.056])ring(k,0,y,0,.086,.0016,ivory,'earthen');
  bead(k,[0,.052,0],[.076,.014,.076],coal,'earthen',null,16);
  for(let i=0;i<4;i++)k.at(0,0,0,i*TAU/3,()=>k.at(0,.063,i===3?0:.048,0,()=>{
    for(let j=0;j<18;j++){
      const t=j/18,d=.043-.037*t,a=j*2.4;
      k.at(0,0,0,a,()=>bead(k,[0,.009+.026*t,d*.62],[.012-.007*t,.008,.034-.016*t],
        tint(shade(plant,.51+.74*t),i%2?'#d3d477':'#edf9cd',t*.44),'skin',[-.22-1.08*t,0,0],8));
    }
  },i%2?.762:1));
}

function candle(k,[wax,dish]){
  spun(k,[[0,0],[.047,0],[.05,.006],[.073,.012],[.079,.023],[.073,.025],[.066,.019],[.046,.012],[0,.012]],'brass',dish,26);
  ring(k,0,.023,0,.076,.0027,gold);
  ring(k,.075,.036,0,.026,.004,dish,'brass',26,[0,0,0]);
  for(const [x,z,h] of [[-.023,0,.106],[.023,.006,.061]])k.at(x,.012,z,0,()=>{
    spun(k,[[0,0],[.021,0],[.022,.004],[.022,h-.005],[.021,h],[.019,h+.002],[.013,h-.004],[0,h-.006]],
      'earthen',wax,22,(p,a,t)=>{p.y+=.003*Math.sin(a*3)*t;});
    for(let i=0;i<6;i++)k.at(0,h,0,i*2.4,()=>{
      const l=.007+.009*Math.abs(Math.cos(i*4));
      bead(k,[0,-l,.021],[.003,l+.002,.0027],tint(wax,ivory,.22),'earthen');
    });
    k.cyl(0,h-.005,0,.0017,.0012,.014,coal,'oak');
    spun(k,[[0,h+.004],[.007,h+.009],[.008,h+.016,'#fffadc'],[.006,h+.023],[0,h+.041,'#fe6c10']],
      'glow','#ffbc4b',14,(p,a,t)=>{p.x+=.005*t*t;});
  });
}
function tablelamp(k,[cloth,c]){
  spun(k,[[0,0],[.058,0],[.062,.009],[.059,.014],[.034,.025],[.028,.034],[.05,.066],
    [.05,.093],[.023,.133],[.014,.16],[.013,.19],[0,.19]],'brass',c,24);
  for(const [y,r] of [[.012,.06],[.032,.031],[.146,.02],[.156,.016]])ring(k,0,y,0,r,.003,copper);
  put(k,patch(64,8,(i,j)=>shade(cloth,(i%2?.91:1)*(j===0||j===7?.84:1)),(u,v)=>{
    const r=.118-.047*v+.0035*Math.cos(32*TAU*u);
    return [r*Math.sin(TAU*u),.172+.166*v,r*Math.cos(TAU*u)];
  }),'linen');
  ring(k,0,.172,0,.118,.0035,gold);
  ring(k,0,.338,0,.071,.0035,gold);
  bead(k,[0,.237,0],.032,ivory,'glow');
  wirePull(k);
}
function wirePull(k){
  stem(k,[[.016,.235,0,.001],[.07,.21,0,.001],[.074,.093,0,.001]],gold,'brass');
  bead(k,[.074,.092,0],.005,gold,'brass');
  star(k,.074,.08,0,.012,gold,'brass');
}
function bookstack(k,colors){
  colors.forEach((c,i)=>k.at(0,.047*i,0,[.11,-.14,.056,-.21][i],()=>{
    const w=.218-i*.009;
    for(const y of [0,.042])k.box(0,y,0,w,.005,.164,c,'paint',{b:.0015});
    k.box(0,.005,0,w-.008,.037,.152,tint(ivory,c,.15),'linen',{b:.003});
    k.box(0,0,.076,w,.047,.021,c,'paint',{b:.009});
    for(const x of [-.39,-.33,.33,.39])k.box(w*x,0,.076,.003,.046,.022,gold,'brass',{b:.001});
    for(const h of [.014,.021,.028,.036])
      k.box(0,h,-.076,w-.017,.0009,.0008,'#c6a477','oak',{b:0});
    star(k,0,.023,.087,.014,gold,'brass');
    if(i<3)k.box(.028,.022,-.088,.016,.002,.044,i===1?pine:'#a73d25','linen',{b:0});
  }));
}
export const stillLife={bread,teapot,fruit,succulents,bookstack,candle,tablelamp,
  jam(k,[berry,green,cloth]){
    jar(k,-.105,.043,.141,berry,cloth,true);
    jar(k,0,.05,.18,green,gold);
    jar(k,.108,.041,.121,berry,cloth,true);
  },
  jars(k,[lid]){['#ab3822','#bd761c','#667439','#734427'].forEach((c,i)=>jar(k,(i-1.5)*.084,.037,.117+(i%2)*.012,c,lid,false,i%3));},
  bigjar(k,[c,lid]){jar(k,0,.086,.29,c,lid,false,1);},
};

