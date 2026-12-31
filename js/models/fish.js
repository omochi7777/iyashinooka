// 川・池・海の魚。釣り竿、手持ち、見本帳で同じ形と絵付けを使う。
import { rng, smooth, lerp, noise3 } from '../rand.js';
import { TAU, vec, shade, tint, stem, bead, put, surface } from './form.js';
import { yamame, fan } from './yamame.js';

// 半幅、半高、尾の高さ、切れ込み、背・横腹・腹・ひれ・縁の顔料
const specs={
  funa:   [.103,.172,.306,.083,'#464836','#b69a61','#fff0c9','#ab6633','#ffc36b'],
  ayu:    [.063,.098,.268,.122,'#285044','#96aa78','#ffefcf','#e4a52b','#ffde75'],
  masu:   [.088,.132,.273,.044,'#19535a','#63afa6','#ffefdb','#b25a43','#ffa96e'],
  namazu: [.127,.087,.174,0,'#172635','#405060','#efe1bd','#875f52','#e1ad69'],
  aji:    [.069,.121,.335,.133,'#134161','#5aa8b8','#fff4dc','#e1a128','#ffe18b'],
  karei:  [.038,.191,.204,.009,'#4b3627','#95643d','#ffd897','#bc7936','#ffe097'],
  tai:    [.090,.196,.342,.111,'#a32b24','#fa7860','#ffeacc','#e0412c','#ffa765'],
  nushi:  [.105,.156,.391,.098,'#a54711','#f9991c','#ffe285','#ee6418','#ffe679'],
};
const wave=u=>Math.sin(Math.PI*u);
const band=(x,w)=>Math.exp(-((x/w)**2));

function build(k,id){
  const [W,H,L,fork,dark,mid,belly,fin,gilt]=specs[id];
  const cat=id==='namazu', flat=id==='karei', sea=id==='aji', gold=id==='nushi', red=id==='tai';
  const z0=-.356,z1=.479, r=rng(912+id.length);
  // 背が高い魚は肩から膨らみ、ナマズは鼻先まで横幅を保つ
  const profile=z=>{
    const u=(z-z0)/(z1-z0), head=Math.max(.000001,1-u);
    const round=Math.sqrt(head)*(1+u*1.2)*(1-(sea?.29:id==='ayu'?.26:red?.21:.06)*smooth(.68,1,u));
    const h=H*(.24+1.55*u*u*(2.1-u))*round*(1-.25*u);
    const w=W*(.17+1.9*u*u*(1.91-u))*round;
    const m=(red?.027:flat?.013:.008)*wave(u)-.013*smooth(.79,1,u);
    if(cat) return [W*(.16+.99*u**1.55)*(1-smooth(.86,1,u)**2)**.28,
      H*(.52+.48*Math.sin(1.86*u))*(1-smooth(.78,1,u)**2)**.31,m];
    return [w,flat?h*(1.19-.44*u):h,m];
  };
  function side(s,z,n,d=.0013){
    const [w,h,m]=profile(z);
    return vec(s*(w*Math.sqrt(Math.max(0,1-n*n))+d),m+n*h,z);
  }
  put(k,surface(48,86,(u,v)=>{
    const z=lerp(z0,z1-.000001,1-(1-v)**1.42),a=TAU*u,[w,h,m]=profile(z),n=Math.cos(a);
    const p=vec(w*Math.sin(a),m+h*n,z);
    const grain=noise3(61*p.x,68*p.y,62*z);
    let c=tint(belly,mid,smooth(-.74,.26,n));
    c=tint(c,dark,smooth(.3,.98,n)*.91);
    if(flat)c=p.x>0?tint('#fff2cc','#c7a976',Math.abs(n)*.65):tint(dark,mid,grain);
    if(id==='masu')c=tint(c,'#f55065',band(n-.035,.24)*.87*smooth(-.37,-.25,z)*(1-smooth(.25,.4,z)));
    if(id==='ayu')c=tint(c,'#ffbf19',.97*band(n-.06,.43)*band(z-.22,.042));
    if(cat)c=tint(c,dark,.61*smooth(-.79,-.36,n));
    if(!cat&&(!flat||p.x<0))c=tint(c,'#ff734a',.62*band(z-.303,.041)*band(n+.245,.225));
    return [p,c.multiplyScalar(.82+.36*grain+.026*Math.sin(142*z+84*p.y))];
  },{loop:true,flip:true}),'trout');
  const [w0,h0]=profile(z0);
  bead(k,[0,0,z0],[w0,h0,.007],mid,'trout');
  const colors=[dark,fin,gilt];
  fan(k,u=>vec(0,h0*(1.98*u-.99),z0+.012),u=>{
    const f=2*u-1, round=cat||flat;
    return vec(.013*Math.sin(u*6),f*L*.5*(1-.09*f**12),
      -.534+fork*(1-Math.abs(f)**1.12)+(round?.074:.025)*f**10);
  },16,colors,.007);
  // 背びれ、尻びれ、脂びれ。縁の一山ずつをひれの筋に合わせる
  function fringe(sign,start,end,h,count,even=false){
    const root=(u,off=0)=>{
      const z=lerp(start,end,u),[,y,m]=profile(z);
      return vec(0,m+sign*(y+off),z);
    };
    fan(k,u=>root(u,-.009),u=>{
      const f=even?.32+.68*wave(u)**.52:.36+.69*wave(u)**.54+.19*Math.sin(2*Math.PI*u)-.23*u;
      const p=root(u,h*f*(.91+.09*Math.cos(u*TAU*count)));
      p.z-=h*(.4+.37*wave(u));return p;
    },count,colors,.008*sign);
  }
  if(flat){fringe(1,.409,-.309,.059,35,true);fringe(-1,.31,-.316,.056,32,true);}
  else if(cat){fringe(1,.146,.072,.05,5);fringe(-1,.024,-.339,.044,23,true);}
  else{
    if(sea){fringe(1,.213,.041,.093,7);fringe(1,.022,-.278,.043,14);}
    else fringe(1,red?.241:.149,red||gold?-.226:-.13,gold?.101:red?.081:.076,red||gold?18:11);
    if(id==='ayu'||id==='masu')fringe(1,-.211,-.284,.031,4);
    fringe(-1,sea?.035:-.077,sea?-.26:-.208,sea?.038:.065,sea?14:8);
  }
  for(const s of [-1,1]){
    const line=(pts,col,rad,off=.0018)=>stem(k,pts.map(([z,n,f=1])=>
      [...side(s,z,n,off).toArray(),rad*f]),col,'trout',{n:pts.length*3,sides:5});
    const dot=(z,n,d,color,ratio=1,layer=.0014)=>{
      const h=profile(z)[1];
      put(k,surface(d>.01?16:7,d>.01?3:1,(u,v)=>{
        const a=TAU*u,f=d*Math.max(v,.001);
        return [side(s,z+Math.sin(a)*f*ratio,n+Math.cos(a)*f/h,layer),shade(color,1.13-v*.21)];
      },{loop:true}),'fin');
    };
    if(!flat||s<0){
      if(sea){
        const lineZ=z=>.27*smooth(-.16,.15,z)-.04;
        line(Array.from({length:16},(_,i)=>{const z=-.34+i*.039;return [z,lineZ(z)];}),'#ed9e21',.006);
        for(let i=0;i<22;i++){const z=-.328+i*.024;dot(z,lineZ(z),.005,'#fff189',.52,.0078);}
        dot(.237,.396,.017,'#123849');
      } else if(flat||id==='masu'||red){
        for(let i=0;i<(red?19:58);i++){
          const z=r.range(-.297,.248),n=r.range(flat?-.78:.16,.84);
          const d=r.range(.003,flat?.014:.009);
          dot(z,n,d,red?'#82dfe6':flat?r.pick(['#e19845','#ffdc88','#392923']):'#1a3c46');
        }
      } else if(id==='ayu'){
        dot(.215,.091,.032,'#ffc522',.78);
        dot(.228,.126,.012,'#ffeb79',.58,.002);
      }
      // 筆跡の長さをずらした金砂と、池のぬしの菱模様
      for(let j=0;j<5;j++)for(let i=0;i<13;i++){
        if(!gold&&r()<.58) continue;
        const z=-.276+i*.039+(j%2)*.019, n=.65-.228*j+.044*r();
        if(gold){
          const d=.012*(.71+.4*r());
          line([[z-d,n+.054,.42],[z,n-.012],[z+d,n+.054,.42]],(i+j)%3?'#ffc445':'#fff09c',.0038);
        }else dot(z,n,r.range(.0016,.0045),cat?'#7b9691':'#ffe7aa',1.29);
      }
    }
    line([[.302,.59,.2],[.278,.31],[.269,.02],[.283,-.37],[.32,-.66,.2]],dark,.0027);
    line([[.294,.34,.14],[.279,.02],[.292,-.32],[.31,-.51,.3]],gilt,.0031);
    line([[cat?.365:.409,-.084,.25],[.436,-.166],[.457,-.12],[.471,-.045],[.4789,0,.57]],'#4f2c25',.0033);
    // 両眼が片側に寄るカレイ
    const eyes=flat?(s<0?[[.359,.39],[.394,-.04]]:[]):[[cat?.35:.365,cat?.29:.245]];
    for(const [z,n] of eyes){
      const d=flat?.028:cat?.024:sea?.041:.034, p=side(s,z,n,cat?.004:0), rot=[0,s*1.27,cat?s*.41:0];
      const pupil=(off,rad,dep,c,mat)=>bead(k,[p.x+s*d*off,p.y+(cat?.45:0)*d*off,z+d*off*.29],
        [d*rad,d*rad,d*dep],c,mat,rot,17);
      pupil(-.07,1.09,.36,dark,'trout');
      pupil(.08,.97,.32,gold?'#fb6922':'#ffca69','trout');
      pupil(.224,.765,.31,'#132125','glassBead');
      bead(k,[p.x+s*d*.491,p.y+(cat?.52:.305)*d,z+.34*d],d*.178,'#fff9e7','glassBead',null,9);
    }
    const reach=gold?.269:sea?.249:flat?.098:.182;
    fan(k,u=>side(s,.237-.018*u,-.19-.29*u,-.004),
      u=>vec(s*(W+.051+.022*wave(u)),-H*(.32+.57*u)-.039,
        .239-reach*(.77+.28*wave(u))+.023*u),9,colors,.018*s);
    if(!flat&&!cat)fan(k,u=>side(s,.118-.07*u,-.87,-.006),
      u=>vec(.092*s,-H*(.98-.20*u)-.049-.017*wave(u),.057-.107*u),6,colors);
    if(cat||gold){
      const whisker=cat?'#4a3930':'#f39a29';
      stem(k,[[...side(s,.431,-.18).toArray(),.008],[.135*s,-.037,.474,.0057],
        [.18*s,-.078,.398,.0046],[s*(cat?.269:.186),cat?-.09:-.117,cat?.135:.317,.0009]],whisker,'trout',{n:23,tip:gilt});
      stem(k,[[...side(s,.447,-.68).toArray(),.005],[.089*s,-.093,.444,.004],
        [.128*s,-.125,.343,.0008]],gilt,'trout',{n:11});
    }
  }
}
export const fishModels={yamame,...Object.fromEntries(Object.keys(specs).map(id=>[id,k=>build(k,id)]))};


// 池の群れは一つのジオメトリを共有し、個体ごとの紅白模様は水中のシェーダーでつける。
export function koi(k){
  const white='#fffaf0',peach='#ffce9d';
  put(k,surface(16,26,(u,t)=>{
    const a=u*TAU,d=Math.sqrt(1.000001-t),w=(.13+1.93*t**1.64)*d;
    return [vec(.108*w*Math.sin(a),.111*(w+.12*d)*Math.cos(a),t*.54-.27),white];
  },{loop:true,flip:true}),'clay');
  const fin=(n,base,edge)=>put(k,surface(n*2,3,(u,t)=>{
    const p=base(u).lerp(edge(u),t);
    p.y+=.002*Math.cos(n*TAU*u)*t;
    return [p,shade(peach,1-.21*t+.15*Math.cos(n*TAU*u))];
  }),'clay');
  fin(10,u=>vec(0,(u-.5)*.056,-.259),u=>vec(.014*Math.sin(6*u),(u-.5)*.206,-.405+.067*Math.sin(u*Math.PI)));
  fin(9,u=>vec(0,.075-.042*u,.116-.225*u),u=>vec(0,.141-.062*u,.062-.219*u));
  for(const s of [-1,1]){
    fin(6,u=>vec(s*.045,-.021,.139-.066*u),u=>vec(s*(.111+.034*Math.sin(u*Math.PI)),-.039-.044*u,.094-.118*u));
    bead(k,[.059*s,.028,.198],.019,'#e6a244','clay',null,9);
    bead(k,[.065*s,.034,.203],.014,'#181a20','clay',null,9);
    bead(k,[.071*s,.043,.211],.004,'#ffffff','clay',null,6);
    stem(k,[[s*.021,-.009,.255,.004],[s*.062,-.034,.26,.0025],[s*.085,-.068,.216,.001]],peach,'clay',{n:6,sides:4});
  }
}
