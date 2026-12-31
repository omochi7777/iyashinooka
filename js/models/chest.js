// つぎはぎの引き出し。座標・色スロット・物を載せる天板の高さを CATALOG.chest と共有。
import { rng } from '../rand.js';
import { TAU, shade, tint, bead, ring, spun, stem } from './form.js';

const bronze='#9c6333', glint='#d8a354', recess='#4d3327', milk='#ffebbc';
const forward = [Math.PI/2,0,0];

// 引き手にも使う小さな座金
function washer(k,x,y,z,r) {
  bead(k,[x,y,z],[r,r,.0035],bronze,'brass',null,14);
  ring(k,x,y,z+.0034,r*.81,.0017,glint,'brass',17,[0,0,0]);
}
function knob(k,x,y,z,c) {
  washer(k,x,y,z,.021);
  k.cyl(x,y,z,.0065,.008,.017,bronze,'brass',{r:forward,b:.0014,seg:9});
  bead(k,[x,y,z+.023],[.015,.015,.0135],c,'enamel',null,15);
  bead(k,[x,y,z+.0365],[.003,.003,.0012],glint,'brass');
}
function handle(k,x,y,z,scale) {
  k.at(x,y,z,0,()=>{
    for (const e of [-1,1]) {
      washer(k,e*.047,0,0,.013);
      bead(k,[e*.047,0,.006],[.007,.007,.009],glint,'brass');
    }
    stem(k,[[-.047,.001,.011,.0043],[-.047,-.011,.02,.0043],[-.037,-.024,.025,.005],
      [0,-.027,.028,.0065],[.037,-.024,.025,.005],[.047,-.011,.02,.0043],[.047,.001,.011,.0043]],
      glint,'brass',{n:26,sides:8});
    for (const e of [-1,1]) ring(k,e*.026,-.0254,.026,.006,.0012,bronze,'brass',12,[0,Math.PI/2,0]);
  },scale);
}

// 小さな植物標本の札
function label(k,x,y,z) {
  k.box(x,y-.021,z+.001,.104,.042,.006,bronze,'brass',{b:.002});
  k.box(x,y-.016,z+.005,.081,.032,.003,recess,'oak',{b:.001});
  k.box(x,y-.013,z+.007,.076,.026,.0015,'#f3dba5','linen',{b:.0006});
  for (const e of [-1,1]) {
    bead(k,[x+e*.046,y,z+.005],[.003,.003,.001],glint,'brass');
    k.box(x,y+e*.0185-.001,z+.004,.097,.002,.003,glint,'brass',{b:.0008});
  }
  const ink='#75543a';
  if(x>-.11) {
    for(let i=0;i<2;i++) {
      const e=i*2-1;
      stem(k,[[x,y-.009,z+.0082,.00068],[x+.016*e,y+.003,z+.0082,.00058]],ink,'oak',{n:2,sides:4});
      bead(k,[x+.012*e,y,z+.0083],[.006,.0022,.00064],ink,'oak',[0,0,-e*.03],7);
      bead(k,[x+.008*e,y,z+.0083],[.0021,.004,.00064],ink,'oak',[0,0,-e*.41],6);
    }
    if(x>.1) {
      for (let j=-1;j<2;j++) bead(k,[x+j*.011,y+.005-.002*Math.abs(j),z+.0085],[.0034,.0037,.00083],
        '#a84224','paint',null,8);
    } else {
      for(let j=0;j<6;j++) {
        const a=j*TAU/6+.4;
        bead(k,[x+.005*Math.cos(a),y+.002+.005*Math.sin(a),z+.0085],[.0034,.0019,.0008],ink,'oak',[0,0,a],6);
      }
      bead(k,[x,y+.002,z+.0085],[.003,.003,.0008],'#bd5a2f','paint');
    }
    return;
  }
  stem(k,[[x-.018,y-.003,z+.0082,.00065],[x+.017,y+.002,z+.0082,.00062]],ink,'oak',{n:2,sides:4});
  for(let j=0;j<7;j++){
    const e=j%2?1:-1, dx=j*.0047-.017;
    bead(k,[x+dx,y+.146*dx+.003*e,z+.0083],[.0047,.00165,.00055],ink,'oak',[0,0,e*.8],7);
  }
}

// かすれた白と山吹で小さな蔓花を描く
function garland(k,x,y,z,dir,cream) {
  const p=(u,v=0)=>[x+dir*.10*u,y+.023*Math.sin(u*4-.7)+v,z];
  const vine='#d1c071';
  stem(k,[0,.19,.42,.69,1].map(t=>[...p(t),.0014-t*.00081]),vine,'paint',{n:13,sides:4});
  for(let i=0;i<10;i++) {
    const t=.15+i*.084, e=i%2?1:-1;
    bead(k,p(t,e*.008),[.0105,.0036,.00092],i%3?vine:'#98ad6f','paint',
      [0,0,dir*(e*.91+.55*Math.cos(t*4-.7))],7);
  }
  for(const [t,r] of [[.21,.011],[.74,.008]]) {
    const [X,Y,Z]=p(t,t<.5?-.011:.007);
    for(let j=0;j<7;j++) {
      const a=j*TAU/7;
      bead(k,[X+r*Math.cos(a),Y+r*Math.sin(a),Z+.0014],[r*.79,r*.39,.001],cream,'paint',[0,0,a],7);
    }
    bead(k,[X,Y,Z+.002],[r*.57,r*.57,.0014],'#edb438','paint',null,8);
  }
}

// 油性ペンキの剥げ。角に偏らせて、広い面は塗り色を残す。
function wear(k,r,x,y,z,w,h) {
  for(let i=0;i<30;i++){
    const e=r.sign(), len=r.range(.002,.016);
    const x0=x+e*(w*.5-.014-r()**2*w*.40),y0=y+r.sign()*(h*.5-.009-r()**3*.019);
    bead(k,[x0,y0,z],[len*.55,r.range(.0004,.0017),.00045],r.pick(['#955d34','#bc8751','#704637','#d7a46c']),'paint',[0,0,r.range(-.22,.22)],5);
  }
}
function drawer(k,r,x,y,w,h,c,style) {
  const cy=y+h*.5, inset=.197+r.range(-.002,.002);
  k.box(x,y-.001,.183,w+.004,h+.003,.023,shade(c,.63),'oak',{b:.005,j:0});
  k.box(x,y,inset,w,h,.022,c,'paint',{b:.005,j:.025,ao:[-h*.5,-h*.3,.25]});
  const z=inset+.011;
  const border=tint(c,'#dab485',.32);
  for(const e of [-1,1]){
    k.box(x,cy+e*(h*.5-.012)-.002,z+.0004,w-.023,.004,.0026,border,'paint',{b:.0012});
    k.box(x+e*(w*.5-.013),y+.012,z+.0004,.004,h-.024,.0026,border,'paint',{b:.0012});
  }
  wear(k,r,x,cy,z+.00017,w,h);
  if(style==='herb') {
    label(k,x,cy+.031,z);
    handle(k,x,cy-.016,z,.91);
  } else if(style==='flower') {
    knob(k,x,cy,z,milk);
    for (const e of [-1,1]) garland(k,x+e*.049,cy,z+.0013,e,milk);
  } else if (style==='pair') {
    for(const e of [-1,1])knob(k,x+e*w*.29,cy,z,glint);
    washer(k,x,cy,z,.016);
    bead(k,[x,cy+.002,z+.004],[.004,.005,.001],recess,'oak');
    k.box(x,cy-.008,z+.004,.004,.011,.002,recess,'oak',{b:.0008});
  } else if(style==='plain') knob(k,x,cy,z,milk);
  else handle(k,x,cy+.009,z,1.26);
}

function foot(k,c) {
  spun(k,[[0,0],[.028,0],[.033,.005],[.032,.014],[.024,.019],[.023,.024],[.032,.033],
    [.039,.049],[.038,.056],[.03,.063],[.032,.073],[.04,.081],[.04,.092],[0,.092]],'oak',c,16);
  ring(k,0,.023,0,.023,.0022,bronze,'brass',16);
}

export function chest(k, colors=['#85583e','#b64c37','#518882','#d39a42']) {
  const r=rng(152), [body,red,green,yellow]=colors;
  const frame=tint(body,'#60391d',.25), dark=shade(frame,.67);
  const base=tint(green,body,.14);
  for (const x of [-.351,.351]) for (const z of [-.147,.147]) k.at(x,0,z,0,()=>foot(k,dark));
  k.box(0,.088,-.008,.799,.583,.358,shade(frame,.46),'oak',{b:.012});
  for(const [w,h,y,d,c] of [[.83,.025,.073,.413,dark],[.841,.015,.097,.414,body],[.814,.025,.111,.389,base],
    [.819,.028,.644,.399,base],[.842,.014,.668,.410,body],[.837,.006,.68,.409,dark]]){
    k.box(0,y,0,w,h,d,c,'oak',{b:.005});
  }
  for (const e of [-1,1]) {
    k.box(e*.386,.115,.178,.04,.56,.043,base,'paint',{b:.004});
    k.box(e*.386,.132,.20,.009,.515,.006,tint(base,milk,.21),'paint',{b:.002});
    k.box(e*.397,.132,-.016,.019,.531,.343,base,'paint',{b:.004});
    k.box(e*.396,.124,-.184,.031,.548,.031,dark,'oak',{b:.004});
    for (let i=0;i<4;i++) k.box(e*.409,.16,-.128+i*.08,.012,.472,.0785,shade(base,.88),'paint',{b:.003});
    for (const a of [-1,1]){
      k.box(e*.414,.143,a*.151-.009,.014,.503,.028,base,'paint',{b:.004});
      k.box(e*.414,.14+(a+1)*.238,-.009,.014,.032,.278,base,'paint',{b:.004});
    }
  }
  for(let i=0;i<6;i++)k.box((i-2.5)*.128,.133,-.191,.126,.519,.015,dark,'oak',{b:.003});
  // 天板の上端はぴったり 72cm
  for(let i=0;i<4;i++){
    const z=(i-1.5)*.106;
    k.box(0,.686,z,.86,.034,.1057,tint(body,'#d2985e',.31+.07*(i%2)),'oak',{b:.005,j:.041});
    for (const x of [-.387,.387])bead(k,[x,.72,z],[.004,.00056,.004],dark,'oak',null,8);
  }
  const avail=.733;
  const row=(y,h,cols)=>{
    let start=-avail/2;
    for(const [f,c,style] of cols) {
      const w=avail*f;
      drawer(k,r,start+w*.5,y,w-.008,h,c,style);
      start+=w;
    }
  };
  row(.139,.176,[[.535,green,'flower'],[.465,tint(red,body,.19),'handle']]);
  row(.325,.154,[[.31,tint(yellow,body,.14),'plain'],[.69,tint(red,milk,.62),'pair']]);
  row(.489,.151,[[.31,red,'herb'],[.362,tint(green,milk,.055),'herb'],[.328,yellow,'herb']]);
}

