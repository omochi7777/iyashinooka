// 既存の森の位置、幹の傾き、影の色を生かす。飾り用の乱数は木ごとに独立させる。
import { rng, smooth } from '../rand.js';
import { TAU, leaf, shade, stem, tint, bead, vec, spun, put, surface, ring } from './form.js';
import { star } from './textiles.js';

function roots(k,x,y,z,h,r,c){
  const rand=rng(Math.round(1354*x+94*z));
  for(let i=0;i<6;i++){
    const a=i*2.4, radius=r*rand.range(2.2,3.32);
    k.at(x,y,z,a,()=>{
      stem(k,[[0,h*rand.range(.12,.3),r*.52,r*.46],[0,r*.79,r*1.16,r*.39],
        [.15*r,.12*r,radius*.77,r*.29],[.47*r,-r*.46,radius,r*.06]],c,'bark',{sides:5,n:6,tip:shade(c,.55)});
    });
  }
}
function limb(k,tx,ty,tz,a,length,y,r){
  const point=(d,h,w)=>[tx+length*d*Math.cos(a),h,tz+length*d*Math.sin(a),w*r];
  stem(k,[point(0,ty-r*5.3,1),point(.25,ty-r*2,.81),point(.74,ty+.06,.6),point(1,y,.24)],'#70472a','bark',{n:9,sides:6});
}

// 一枚ずつ色をずらした大きな葉で、毛糸玉の木の縁にひらひらを出す
function golden(k,x,y,z,R,c,seed){
  const r=rng(Math.floor(seed*100));
  const lower=tint(c,'#ad3115',.53),upper=tint(c,'#ffdd56',.64);
  for(let i=0;i<98;i++){
    const v=2*(i+.5)/98-1,span=Math.sqrt(1-v*v),a=2.399*i+r()*.44;
    const point=[x+.954*R*Math.cos(a)*span,y+.953*R*v,z+.954*R*Math.sin(a)*span];
    const len=R*r.range(.245,.433);
    leaf(k,point,a+r.range(-1.24,1.24),len*(.28+.69*span),len*(v*.76-.49),len*.17,len*.347,
      shade(lower,.76+.21*v),tint(c,upper,r()*.62+.29*v),{n:4,twist:r.range(-.79,.8),drift:len*.23,ripple:.13});
  }
  for(let i=0;i<5;i++)k.at(x,y,z,i*2.4,()=>{
    const h=-R*r.range(.72,1.01),d=.643*R;
    stem(k,[[0,h*.51,d*.91,.007],[.04,h,d,.0028]],'#794930','bark',{n:2,sides:4});
    for(let j=0;j<3;j++)bead(k,[.04+.032*Math.cos(j*2.1),h-.017*j,d+.031*Math.sin(j*2.1)],.039,
      j?'#ba3518':'#f9681b','skin',null,7);
  });
}

// 冷たい青緑に黄緑色の新芽と冬越しの松ぼっくり
function boughs(k,x,y,z,h,t,R,H,angle,c){
  for(let i=0;i<9;i++)k.at(x,y,z,angle+i*TAU/9,()=>{
    for(const s of [-1,0,1]){
      const f=.024*Math.sin(i*8+t*17+s*36);
      const base=[.16*R*s,H*(.31+f),R*.605];
      leaf(k,base,Math.PI/2-s*.343,R*(.512-.08*Math.abs(s)),-H*(.342+f*2),-.05*R,R*.105,
        shade(c,.49),tint(c,'#a6c54e',.175+f*4),{n:5,cup:-.46,twist:s*.34});
    }
    if(t<3&&(3*i+t)%5===1){
      k.at(0,0,.851*R,0,()=>{
        bead(k,[0,-.012,0],[.050,.091,.05],'#6d3b1e','bark',null,9);
        for(let j=0;j<18;j++){
          const f=j/17,a=2.4*j,d=.046*Math.sin((f*.8+.1)*Math.PI);
          bead(k,[d*Math.cos(a),.047-f*.14,d*Math.sin(a)],[.024,.026,.015],
            j%3?'#965625':'#ba7639','bark',[.55,Math.PI/2-a,0],5);
        }
      },h*.23);
    }
  });
}
function toadstool(k,h,R,c,lean,sizes,glow){
  const mat=glow?'shroom':'earthen',detail=h>.42,ivory='#fff2cd';
  k.at(0,0,0,0,()=>{
    k.m.multiply(k.m.clone().makeRotationZ(lean));
    spun(k,[[0,0],[.154,0],[.178,.112],[.143,.222],[.096,.364],[.084,.549],[.116,.69],[.114,.739],[0,.756]],
      mat,(p,a,t)=>shade(tint('#dcb982',ivory,.4+Math.sin(Math.PI*t)*.6),.92+.079*Math.cos(8*a+3*t)),detail?18:10);
    const w=R/h,n=detail?48:18;
    const point=(u,b,offset=0)=>{
      const a=u*TAU,f=Math.sin(b),d=w*f*(1+.034*Math.sin(5*a)+.043*Math.sin(3*a+.29))+offset*f;
      return vec(d*Math.sin(a),.71+(.373+offset)*Math.cos(b)+.037*f*Math.sin(a*3)+.012*f*Math.sin(8*a),d*Math.cos(a));
    };
    put(k,surface(n,detail?10:6,(u,t)=>{
      const b=1.742*(1-t)+.00001, p=point(u,b);
      const bottom=tint('#f6c28a',c,smooth(.067,.172,t));
      return [p,tint(bottom,'#ffb434',.15*t).multiplyScalar(.89+.075*Math.sin(31*u+t)+.08*t)];
    },{loop:true}),mat);
    put(k,surface(n,4,(u,v,i)=>{
      const p=point(u,1.742);
      p.x*=v;p.z*=v;
      p.y=.733+(p.y-.733)*v-(i%2?.016:.045)*Math.sin(v*Math.PI);
      return [p,i%2?'#d8a96f':ivory];
    },{loop:true}),mat);
    if(detail)spun(k,[[.167,.47],[.171,.48],[.143,.54],[.102,.56],[.079,.58]],mat,ivory,32,
      (p,a,t)=>{p.y+=Math.sin(9*a)*.021*(1-t);});
    sizes.forEach((d,i)=>{
      const a=i*2.4,b=.13+1.23*Math.sqrt((i+.1)/sizes.length);
      put(k,surface(detail?12:7,detail?3:1,(u,v)=>{
        const rad=v*d,a0=a+rad*Math.cos(u*TAU)/(w*Math.sin(b)),b0=b+rad*Math.sin(u*TAU)/w;
        return [point(a0/TAU,b0,.009+(1-v)*.009),ivory];
      },{loop:true}),mat);
    });
  },h);
}

function scarecrow(k){
  const blue='#277475',dark='#193b45',orange='#d9421d',straw='#dea04a',light='#ffe191',pink='#f58e63';
  const rand=rng(9661);
  k.cyl(0,-.21,0,.04,.033,1.75,'#724228','bark');
  spun(k,[[0,.61],[.26,.597],[.262,.624],[.235,.78],[.191,1.01],[.184,1.153],[.137,1.239],[0,1.287]],
    'linen',blue,40,(p,a,t)=>{p.x*=1.15;p.z*=.79;p.y+=.017*Math.sin(7*a)*(1-t);});
  for(let i=0;i<44;i++){
    const a=i*TAU/44,x=.242*Math.sin(a),z=.158*Math.cos(a);
    stem(k,[[x,.72,z,.01],[1.14*x,.54+rand()*.095,1.16*z,.006]],rand.pick([straw,light]),'wicker',{n:1,sides:4});
    if(i%2===0)bead(k,[x*1.17,.666,z*1.254],[.015,.004,.003],light,'linen',[0,a,.16],6);
  }
  for(const s of [-1,1]){
    const y=1.136+.028*s;
    stem(k,[[s*.088,1.139,0,.091],[s*.31,1.12,0,.081],[s*.508,y,0,.094]],blue,'linen',{n:12,sides:16});
    for(let i=0;i<24;i++){
      const a=TAU*i/24;
      stem(k,[[s*.43,y+.05*Math.cos(a),.054*Math.sin(a),.009],
        [s*(.59+.093*rand()),y+.104*Math.cos(a),.099*Math.sin(a),.004]],
        rand.pick([straw,light,'#c48039']),'wicker',{n:1,sides:4});
    }
    for(let i=0;i<3;i++)ring(k,s*(.463+i*.022),y,0,.091,.009,i===1?light:orange,'linen',25,[0,Math.PI/2,0]);
    k.box(s*.127,.796+s*.051,s>0?.143:.171,.107,.101,.019,s>0?orange:'#dd9132','linen',{r:[.16,s*.335,.085]});
    for(let i=0;i<4;i++)bead(k,[s*(.094+i*.019),.813+s*.051,.172-.0062*i+(s<0?.025:0)],[.002,.007,.003],light,'linen');
  }
  stem(k,[[0,.603,.208,.01],[0,1.12,.147,.007],[0,1.22,.109,.006]],dark,'linen');
  for(let i=0;i<4;i++)bead(k,[0,.78+i*.107,.191-i*.014],.017,light,'brass',null,11);
  bead(k,[0,1.444,0],[.186,.171,.159],'#f8e8bc','linen',null,27);
  for(const s of [-1,1]){
    bead(k,[s*.067,1.452,.149],[.015,.019,.009],'#211f20','glassBead',null,12);
    bead(k,[s*.104,1.409,.128],[.029,.021,.006],pink,'linen',[0,.54*s,0],14);
    const a=s<0?.224:-.107;
    bead(k,[s*.102,1.754,-.02],[.054,.19,.042],'#f8e6c4','linen',[0,0,a],17);
    bead(k,[s*.102,1.768,.004],[.032,.156,.024],pink,'linen',[0,0,a],17);
    stem(k,[[0,1.414,.157,.003],[s*.012,1.396,.153,.003],[s*.026,1.402,.15,.0014]],dark,'linen');
  }
  bead(k,[0,1.418,.158],[.014,.011,.009],'#723623','linen');
  spun(k,[[0,1.544],[.334,1.54],[.344,1.556],[.315,1.565],[.189,1.592],[.16,1.676],[.136,1.7],[0,1.714]],
    'wicker',straw,41,(p,a,t)=>{p.y+=.018*Math.sin(a*3)*(1-t);});
  for(let i=0;i<4;i++){
    const path=[];
    for(let j=0;j<=48;j++){
      const a=j*TAU/48,d=.307-i*.037;
      path.push([d*Math.sin(a),1.567+i*.0075+(.0119-i*.0013)*Math.sin(3*a),d*Math.cos(a),.0038]);
    }
    stem(k,path,i%2?light:straw,'wicker',{n:48,sides:4});
  }
  k.cyl(0,1.585,0,.195,.177,.052,dark,'linen',{seg:30,b:.003});
  star(k,0,1.612,.19,.036,light,'brass');
  for(let i=0;i<4;i++)ring(k,0,1.24+i*.021,0,.13-.009*i,.037,i===1?light:orange,'linen');
  for(const s of [-1,1])bead(k,[s*.066,1.234,.128],[.071,.046,.036],orange,'linen',[.26,0,s*.35],12);
  bead(k,[0,1.232,.155],.037,'#ed752d','linen');
}
export const woodland={roots,limb,golden,boughs,toadstool,scarecrow};


// 村を跳ねるうさぎの毛糸の襟と、鼻先の縫い目
export function bunnyTrim(k,col){
  const c=col==='#fdf6e2'?'#ce7136':col==='#f7f1e6'?'#2b7875':'#bf4128';
  for(let i=0;i<4;i++)k.at(0,.266+i*.009,.036,0,()=>{
    k.m.scale(vec(1,.86,1.14));
    ring(k,0,0,0,.127-i*.004,.012,i===1?'#ffe9b5':c,'linen');
  });
  for(const s of [-1,1]){
    bead(k,[s*.055+.003,.389,.212],.003,'#fffcdf','glassBead');
    stem(k,[[0,.348,.216,.0021],[s*.012,.336,.206,.0016],[s*.024,.34,.206,.0009]],'#764539','linen');
    bead(k,[.032*s,.261,.184],[.036,.024,.021],c,'linen',[0,0,s*.26],12);
  }
  bead(k,[0,.257,.198],.016,'#eaad39','brass');
  star(k,0,.226,.183,.021,'#efac37','brass');
}
