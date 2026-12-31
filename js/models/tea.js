// ほうろうのやかん、カップと花びん。家具の配色スロットは既存のものを使う。
import { rng } from '../rand.js';
import { vec, shade, tint, leaf, ring, bead, spun, stem, TAU } from './form.js';
import { bloom } from './meadow.js';

const milk='#fff3d0', evergreen='#284942', brass='#c68643', gold='#efb450';

function daisy(k, x,y,z, r, col=milk) {
  for(let i=0;i<9;i++){
    const a = i*TAU/9+.17;
    bead(k,[x+r*.54*Math.cos(a),y+r*.54*Math.sin(a),z],[r*.47,r*.18,r*.050],col,'enamel',[0,0,a],8);
  }
  bead(k,[x,y,z+.00036],[r*.31,r*.31,r*.08],'#e4972c','enamel',null,11);
}

function sprig(k,e,c) {
  const at=t=>[.16*e+t*.609*e,.047+t*.026-.011*Math.sin(Math.PI*t)];
  const path=[0,.2,.4,.6,.8,1].map(t=>{
    const [a,y]=at(t), q=.0898;
    return [q*Math.sin(a),y,q*Math.cos(a),.00088-.00054*t];
  });
  stem(k,path,c,'enamel',{n:14,sides:4});
  for(let j=0;j<9;j++) {
    const sign=j%2?1:-1, [a,y]=at(j/10+.094);
    k.at(0,0,0,a,()=>bead(k,[0,y+.0058*sign,.08972],[.008,.0033,.00084],
      j%3?c:milk,'enamel',[0,0,e*(sign*.98+.26)],8));
  }
  k.at(0,0,0,.79*e,()=>daisy(k,0,.073,.08982,.0095));
}

export function kettle(k,colors=['#8fc4b4','#8a5e3c']) {
  const [glaze, grip]=colors, rim=tint(evergreen,glaze,.085), dark='#382724';
  spun(k,[[0,0],[.073,0],[.084,.002],[.09,.008],[.091,.015],[.089,.021],[.089,.075],[.088,.087],
    [.084,.098],[.078,.106],[.069,.114],[.057,.119],[.056,.124],[.053,.126],[0,.126]],
    'enamel',glaze,48);
  ring(k,0,.008,0,.089,.0025,rim,'enamel',48);
  ring(k,0,.021,0,.089,.00085,milk,'enamel',48);
  ring(k,0,.089,0,.0878,.0011,milk,'enamel',48);
  // 正面と背面に同じ野の花
  for (const a of [0,Math.PI]) k.at(0,0,0,a,()=>{
    daisy(k,0,.060,.08992,.0184);
    for (const e of [-1,1]) sprig(k,e,'#598054');
  });
  // ふたの段差、つまみ、蒸気孔
  ring(k,0,.123,0,.056,.003,rim,'enamel',40);
  spun(k,[[0,.124],[.056,.124],[.056,.127],[.053,.131],[.045,.136],[.032,.141],[.011,.144],[0,.144]],
    'enamel',tint(glaze,milk,.18),40);
  ring(k,0,.128,0,.055,.0011,brass,'brass',40);
  ring(k,.032,.14,.001,.0034,.00091,rim,'enamel',14,[.31-Math.PI/2,Math.PI/2,0]);
  bead(k,[.032,.140,.001],[.0033,.0017,.0033],dark,'brass',[0,0,-.31]);
  k.cyl(0,.143,0,.012,.007,.008,brass,'brass',{b:.0014,seg:16});
  bead(k,[0,.157,0],[.016,.012,.016],grip,'oak',null,17);
  ring(k,0,.159,0,.0155,.0009,brass,'brass',22);
  // 注ぎ口を先細りにして、縁は返す
  stem(k,[[-.066,.045,0,.028],[-.095,.054,0,.022],[-.11,.079,0,.0155],[-.122,.104,0,.012],
    [-.137,.119,0,.0135],[-.15,.125,0,.015]],glaze,'enamel',{n:23,sides:24});
  const a=1.151;
  ring(k,-.150,.125,0,.01375,.0023,rim,'enamel',30,[a-Math.PI/2,-Math.PI/2,0]);
  bead(k,[-.1498,.12493,0],[.0136,.0011,.0136],shade(evergreen,.28),'enamel',[0,0,a],21);
  // 折り畳み金具と持ち手の両端
  for (const e of [-1,1]) {
    stem(k,[[.068*e,.101,-.018,.005],[.097*e,.125,-.018,.0055],[.099*e,.155,-.018,.005],
      [.081*e,.182,-.018,.0048],[.051*e,.208,-.018,.0049],[.035*e,.211,-.018,.005]],brass,'brass',{n:22,sides:9});
    bead(k,[.076*e,.106,-.018],[.011,.011,.008],brass,'brass',null,13);
    bead(k,[.076*e,.106,-.011],[.004,.004,.0024],gold,'brass');
    k.beam([e*.044,.21,-.018],[e*.036,.213,-.018],.022,.022,gold,'brass',{round:true,seg:14});
  }
  stem(k,[[-.04,.211,-.018,.01],[-.026,.214,-.018,.011],[0,.216,-.018,.0118],[.026,.214,-.018,.011],
    [.04,.211,-.018,.01]],grip,'oak',{n:16,sides:13});
  for(const e of [-1,1])for(const u of [.029,.034])ring(k,e*u,.217-.126*u,-.018,.0105,.0009,dark,'oak',16,[0,Math.PI/2,0]);
}

export function teacup(k,colors=['#fff0c9','#639688','#843b1d']) {
  const [cup,saucer,tea]=colors, rim=tint(saucer,evergreen,.25);
  spun(k,[[0,0],[.045,0],[.048,.002],[.070,.008],[.075,.012],[.076,.015],[.074,.017],[.070,.016],[.048,.009],[.034,.007],[0,.007]],
    'enamel',saucer,40);
  ring(k,0,.016,0,.0747,.0014,milk,'enamel',40);
  ring(k,0,.012,0,.057,.001,brass,'brass',40);
  spun(k,[[0,.007],[.028,.007],[.029,.009],[.029,.014],[.036,.018],[.041,.025],[.044,.035],
    [.045,.052],[.046,.067],[.045,.07],[.042,.07],[.041,.069],[.04,.05],[.036,.032],[0,.022]],
    'enamel',cup,40);
  for (const y of [.067,.060]) ring(k,0,y,0,.0457,y>.063?.0013:.00065,rim,'enamel',40);
  ring(k,0,.011,0,.029,.0011,brass,'brass',30);
  stem(k,[[.041,.056,0,.0056],[.056,.061,0,.0048],[.068,.055,0,.0041],[.068,.038,0,.0048],
    [.054,.028,0,.005],[.038,.029,0,.0044]],cup,'enamel',{n:21,sides:8});
  for(const e of [-1,1]){
    k.at(0,0,0,Math.PI/2*(e+1),()=>{
      daisy(k,0,.042,.045,.0118,tint(milk,saucer,.21));
      for(const j of [-1,1]) k.at(0,0,0,j*.39,()=>bead(k,[0,.04,.04485],[.006,.0025,.0012],rim,'enamel',[0,0,j*.89],7));
    });
  }
  spun(k,[[.041,.053],[.041,.058,tint(tea,'#e4a245',.38)],[.038,.056],[.021,.056],[0,.056]],'glassBead',tea,32);
  for(let i=0;i<7;i++){
    const a=1.15+i*.11, r=.0373;
    ring(k,Math.sin(a)*r,.05649,Math.cos(a)*r,.0009+.0006*k.r(),.00029,gold,'enamel',9);
  }
}


export function vase(k,colors=['#eb8068','#e4b67b'],simple=false) {
  const [c,clay] = colors, r = rng(72);
  // 薄く釉を掛けた、ろくろ目の残る一輪挿し
  const glaze=tint(milk,clay,.25);
  spun(k,[[0,0],[.035,0],[.038,.004],[.037,.012],[.048,.024],[.055,.043],[.057,.066],[.056,.081],
    [.051,.094],[.042,.107],[.032,.117],[.028,.124],[.028,.141],[.033,.145],[.034,.15],
    [.031,.153],[.026,.151],[.024,.145],[.024,.124,shade(clay,.44)],[0,.102,shade(clay,.16)]],
    'earthen',clay,31,(p,a,t)=>{p.x+=.001*Math.sin(t*4); p.z+=.00064*Math.cos(3*a);});
  for(const [w,y,c] of [[.038,.011,clay],[.055,.044,glaze],[.057,.061,clay],[.056,.081,glaze],[.055,.085,glaze],
    [.028,.132,glaze],[.033,.15,glaze]]) ring(k,0,y,0,w,.0018,c,'earthen',28);
  for(let i=0;i<16;i++){
    const a=i*TAU/16;
    k.at(0,0,0,a,()=>{
      bead(k,[0,.065,.057],[.0036,.009,.0017],glaze,'earthen',[0,0,i%2?.55:-.55],7);
    });
  }
  // 松葉色の葉を間に挟んだ大小の野の花
  for(let i=0;i<13;i++){
    const a=i*2.40+.73,q=Math.sqrt((i+1)/13), d=.094*q;
    const h=.359-.117*q*q+r.range(-.019,.018);
    const x=d*Math.cos(a), z=d*Math.sin(a);
    const base=t=>[x*t,.15+(h-.15)*t,z*t];
    stem(k,[[x*.052,.092,z*.05,.0025],[x*.14,.151,z*.14,.0021],[...base(.57),.0016],[x,h,z,.0014]],
      '#58714a','petal',{n:6,sides:5,tip:'#a2b252'});
    for(let j=0;j<3;j++){
      const t=.22+.16*j, span=r.range(.047,.072);
      leaf(k,base(t),a-1+j+r()*.47,span,r.range(-.03,.05),.025,.0142,'#336052',r.pick(['#7c984a','#9baf58','#76a37a']),
        {ripple:.18,twist:.31,n:simple?4:8,across:simple?2:4});
    }
    if(i===1||i===4||i===7) {
      for (let j=0;j<14;j++) {
        const b=j*2.4,q=.005-j*.00019;
        bead(k,[x+q*Math.sin(b)-.002*j,h-.008+j*.0041,z+q*Math.cos(b)],[q,.0078,q],tint('#8460a8','#d5b8ff',j/15),
          'petal',[.55,b,.19],simple?5:7);
      }
      continue;
    }
    const kind=['blush','daisy','gold','daisy'][i%4];
    const paint=kind==='blush'?{petals:8,core:'#f2a637',base:tint(c,'#a83534',.32),tip:tint(c,milk,.19)}:null;
    k.at(x,h,z,0,()=>{
      bloom(k,vec(),vec(x*8,.5+r()*.82,z*7+.42).normalize(),kind,r,simple,paint);
    },r.range(.41,.608));
  }
}



// やかんと並べる両手鍋。紺の釉薬に細い乳白色の線と麦の穂を描く。
export function nabe(k, [c]=['#3d5a86']) {
  const ink=shade(c,.39), rim=tint(c,milk,.24);
  spun(k,[[0,0],[.082,0],[.092,.004],[.102,.014],[.105,.028],[.106,.082],[.107,.099],
    [.110,.101],[.111,.106,ink],[.108,.109,ink],[0,.109,ink]],'enamel',c,40);
  spun(k,[[0,.108],[.103,.108],[.109,.111],[.109,.114],[.104,.118],[.087,.123],
    [.076,.125],[.072,.128],[.067,.130],[.037,.136],[0,.137]],'enamel',tint(c,milk,.045),40);
  ring(k,0,.112,0,.109,.00165,milk,'enamel',40);
  ring(k,0,.129,0,.070,.0017,rim,'enamel',36);
  for (const y of [.027,.034,.088]) ring(k,0,y,0,y>.08?.1066:.105,.0013,milk,'enamel',40);
  spun(k,[[.020,.136],[.021,.139],[.013,.142],[.012,.150],[.022,.155],
      [.024,.161],[.021,.166],[0,.168]],'brass',brass,20);
  ring(k,0,.16,0,.023,.0014,gold,'brass',22);
  for(const e of [-1,1]) {
    stem(k,[[e*.103,.077,-.031,.009],[e*.129,.086,-.030,.008],
      [e*.142,.09,-.021,.008],[e*.142,.09,.022,.008],[e*.129,.086,.030,.008],
      [e*.103,.077,.031,.009]],c,'enamel',{n:19,sides:8});
    for(const z of [-.031,.031])
      bead(k,[.107*e,.077,z],[.003,.005,.005],brass,'brass',null,9);
  }
  for(const side of [0,Math.PI]) k.at(0,0,0,side,()=>{
    daisy(k,0,.061,.10655,.014,milk);
    for (const e of [-1,1]) for (let i=0;i<6;i++){
      const a=(.197+.097*i)*e, y=.055+.004*i;
      k.at(0,0,0,a,()=>bead(k,[0,y,.1061],[.0077,.0029,.00093],
        i%3===1?'#eab659':milk,'enamel',[0,0,e*(i%2?-.40:.92)],8));
    }
  });
}

