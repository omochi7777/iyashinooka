// ひごが交互に前後を通る浅い楕円のかご。内側も閉じずに見えるよう編む。
import { rng } from '../rand.js';
import { pumpkin, tomato } from './produce.js';
import { TAU, vec, shade, put, surface, stem, tint, leaf, bead } from './form.js';

export function willowBasket(k, { lite=false, color }={}) {
  const r = rng(601), count=lite?24:40, rows=lite?8:12;
  const willow=['#c38a51','#b87842','#c89159','#cc9555','#b67a46'].map(c=>color?tint(c,color,.71):c);
  const point=(a,t,h=0)=>vec(Math.sin(a)*(.227+.064*t+h),.013+.139*t,Math.cos(a)*(.154+.051*t+h));
  k.cyl(0,.003,0,.222,.225,.016,'#865330','wicker',{seg:40,s:[1,1,.68],b:.004});
  for(let j=0;j<count;j++){
    const a=j*TAU/count;
    const p = [0,.44,.72,1].map(t=>[...point(a,t).toArray(),.0049]);
    stem(k,p,r.pick(willow),'wicker',{n:3,sides:6});
  }
  for(let row=0;row<rows;row++){
    const c = r.pick(willow);
    const g=surface(count*(lite?3:4),lite?4:6,(u,v)=>{
      const a=u*TAU, b=v*TAU, t=(.516+row-Math.cos(b)*.53)/rows;
      const wave = .0057*Math.cos(count*.5*a+row*Math.PI);
      const p=point(a,t,wave+Math.sin(b)*.0037);
      p.y+=.0015*Math.sin(a*5+.12*row);
      return [p,shade(c,.93+.124*Math.sin(b)+.09*Math.sin(20*a+row)),u*1.48,v*.038];
    },{loop:true});
    put(k,g,'wicker');
  }
  // 束ねた縁に、細い藤を斜めに巻く
  for (const t of [0,1]) {
    const wrap = (n,offset,width,base,c)=>{
      const pts=[];
      for(let i=0;i<=n;i++){
        const a=i*TAU/n, b=a*84+offset, p=point(a,t,Math.cos(b)*base);
        p.y+=Math.sin(b)*base;
        pts.push([...p.toArray(),width]);
      }
      stem(k,pts,c,'wicker',{n,sides:6});
    };
    wrap(lite?40:96,0,lite?.011:t?.009:.008,0,color||'#9c6037');
    if(lite) continue;
    for(let j=0;j<3;j++)wrap(420,j*TAU/3,.0033,.0085,willow[j]);
  }
  // 持ち手を少し奥へ傾ける
  const handle = t=>vec(.293*Math.cos(t*Math.PI),.115+.316*Math.sin(t*Math.PI),-.021-.084*Math.sin(t*Math.PI));
  const B = vec(0,.084,.316).normalize();
  const strands=lite?2:4, steps=lite?62:142;
  for(let j=0;j<strands;j++) {
    const pts = [];
    for(let i=0;i<=steps;i++){
      const t=i/steps,a=t*TAU*(lite?7:11)+j*TAU/strands;
      const N=vec(Math.cos(t*Math.PI),Math.sin(t*Math.PI),-.26*Math.sin(t*Math.PI)).normalize();
      const p=handle(t).addScaledVector(B,.0063*Math.cos(a)).addScaledVector(N,.0063*Math.sin(a));
      pts.push([...p.toArray(),.0058]);
    }
    stem(k,pts,willow[j],'wicker',{n:steps,sides:lite?5:6});
  }
  if (lite) return;
  for(const s of [-1,1]) {
    for(let i=0;i<8;i++){
      const y=.108+.008*i, pts=[];
      for(let j=0;j<=12;j++) {
        const a=j*TAU/12;
        pts.push([s*(.287+.02*Math.cos(a)),y+.004*j/12,-.025+.017*Math.sin(a),.0034]);
      }
      stem(k,pts,willow[1+i%3],'wicker',{n:12,sides:5});
    }
  }
}

// 室内では幅 42cm の家具枠に収める。食材にも畑と同じ軽い形を使う。
export function marketBasket(k, [color]) {
  k.at(0,0,0,0,()=>{
    willowBasket(k,{lite:true,color});
    bead(k,[0,.084,0],[.257,.074,.169],'#927549','linen',null,14);
    for(let i=0;i<16;i++){
      const a=i*TAU/16;
      leaf(k,[.14*Math.cos(a),.075,.105*Math.sin(a)],a,.11,.092,.02,.04,
        '#356339','#7c9d43',{twist:.62,n:6,ripple:.16});
    }
    k.at(-.105,.183,-.035,0,()=>pumpkin(k,8,true),1.017);
    for (const [x,y,z,s,red] of [[.111,.19,-.062,.96],[.202,.163,.022,.86],[.052,.188,.062,1.05],
      [-.054,.159,.116,.83],[-.16,.139,.106,.72],[.159,.14,.11,.74],[.04,.155,-.129,.78,'#f4a942']]){
      k.at(x,y,z,13*x,()=>tomato(k,Math.floor(y*1000),true,red),s);
    }
  },.589);
}

