// ヤマメ。釣りと図鑑に合わせ、鼻先を +Z、全長をおよそ 1 にそろえる。
import * as T from '../../vendor/three/three.module.min.js';
import { rng, clamp, smooth, lerp } from '../rand.js';
import { TAU, vec, shade, tint, stem, bead, put, surface } from './form.js';

// 尾柄から鼻までの各断面 [z, 半幅, 半高, 中心の高さ]
const rings = [
  [-.368,.016,.038,.010],[-.333,.022,.045,.008],[-.27,.029,.054,.004],[-.202,.043,.073,.005],
  [-.106,.066,.104,.01],[.005,.083,.128,.012],[.13,.093,.136,.009],[.225,.091,.128,.004],
  [.292,.079,.113,.004],[.361,.066,.091,.007],[.425,.044,.058,.005],[.459,.025,.034,.003],
  [.473,.012,.018,.004],[.478,.0003,.0008,.006],
];

function section(z) {
  let i=0;
  while(i<rings.length-2 && z>rings[i+1][0])i++;
  const a=rings[i], b=rings[i+1], p=rings[Math.max(0,i-1)], q=rings[Math.min(rings.length-1,i+2)];
  const h=b[0]-a[0], t=clamp((z-a[0])/h);
  const interp=j=>lerp(a[j],b[j],t*t*(3-2*t))+t*(1-t)*h*
    ((1-t)*(b[j]-p[j])/(b[0]-p[0])-t*(q[j]-a[j])/(q[0]-a[0]));
  return [interp(1),interp(2),interp(3)];
}
function sidePoint(s,z,y,lift=.0012) {
  const [w,h,cy]=section(z);
  return vec(s*(w*Math.sqrt(clamp(1-((y-cy)/h)**2)) + lift),y,z);
}

function body(k) {
  const g=surface(56,92,(u,v)=>{
    const a=u*TAU, z=lerp(-.368,.478,1-(1-v)**1.35), [w,h,cy]=section(z);
    const n=Math.cos(a), y=h*n+cy;
    const scale=smooth(.25,.395,z);
    const c=tint('#faebc9','#c6d7b5',smooth(-.94,-.4,n));
    c.lerp(new T.Color('#68a39b'),smooth(-.27,.53,n));
    c.lerp(new T.Color('#275b5c'),smooth(.39,.98,n));
    const pink = (1-smooth(.015,.319,Math.abs(n+.052)))*smooth(-.36,-.22,z)*(1-smooth(.23,.33,z));
    c.lerp(new T.Color('#ff8a72'),pink*.82);
    c.lerp(new T.Color('#57928a'),scale*smooth(-.35,.56,n)*.36);
    if(n < -.53) c.lerp(new T.Color('#fff4da'),.33);
    c.lerp(new T.Color('#f29369'),.52*Math.exp(-(((z-.283)/.052)**2+((y+.02)/.049)**2)));
    const value=(Math.sin(97*z+43*y)+Math.sin(133*y-61*z))*.021;
    return [vec(w*Math.sin(a),y,z),c.multiplyScalar(1+value)];
  },{loop:true,flip:true});
  put(k,g,'trout');
  bead(k,[0,.01,-.367],[.0165,.0385,.008],'#81a097','trout');
}

// 模様を曲面に沿わせる。平面のまま貼ると、背中側から見たときにはみ出す。
function spot(k,s,z,y,w,h,c,theta=0,lift=.0011,steps=10) {
  const shape=surface(steps,w>.012?3:1,(u,v) => {
    const r=Math.max(.005,v), a=u*TAU, xx=r*w*Math.cos(a), yy=r*h*Math.sin(a);
    const p=sidePoint(s,z+xx*Math.cos(theta)-yy*Math.sin(theta),y+yy*Math.cos(theta)+xx*Math.sin(theta),lift);
    return [p,shade(c,1.12-.22*v+.09*Math.sin(a)*v)];
  },{loop:true,flip:s<0});
  put(k,shape,'fin');
}
function markings(k,s,r) {
  const marks=[[-.279,.012],[-.212,.017],[-.141,.022],[-.063,.022],[.016,.024],[.096,.025],[.176,.022],[.233,.015]];
  for(const [z,w] of marks) {
    const [,h,m]=section(z), y=m+.043*h;
    spot(k,s,z,y,w,h*r.range(.29,.4),'#355a70',r.range(-.12,.20),.0016,16);
  }
  for(let i=0;i<64;i++) {
    const z=r.range(-.315,.29), [,h,m]=section(z);
    const f=r.range(.495,.899), y=m+h*f;
    const size=r.range(.002,.0063);
    spot(k,s,z,y,size*1.12,size*.8,r.pick(['#2b4847','#274444','#315459']),0,.0016,7);
  }
  for(let j=0;j<4;j++) for(let i=0;i<16;i++) {
    const z=-.225+.03*i+.015*(j%2)+r.range(-.003,.003), [,h,m]=section(z);
    const y=m+h*(-.49+j*.32);
    if(r()<.4 || (Math.abs((y-m)/h)<.3 && marks.some(([q,w])=>Math.abs(z-q)<w)))continue;
    spot(k,s,z,y,.0034,.0025,r.pick(['#ffe8a6','#f3f1d9','#e3d09b']),-.18,.0015,6);
  }
}

function face(k,s) {
  const faceLine=(path,c,rad,offset=.0019)=>{
    const pts=path.map(([z,y,w])=>[...sidePoint(s,z,y,offset).toArray(),rad*(w??1)]);
    stem(k,pts,c,'trout',{n:pts.length*3,sides:5});
  };
  // えらぶたの巻き、側線と口
  faceLine([[.303,.069,.3],[.278,.037],[.268,-.007],[.28,-.052],[.318,-.083,.22]],'#5e6b5b',.0023);
  faceLine([[.304,.058,.35],[.284,.032],[.275,-.01],[.288,-.051],[.32,-.078,.3]],'#ffe0aa',.0033);
  faceLine([[.322,-.01,.2],[.31,-.033],[.321,-.05],[.35,-.061,.12]],'#ffad80',.0029);
  faceLine([[.387,-.015,.33],[.405,-.022],[.439,-.017],[.464,-.006],[.475,.002,.48]],'#563e33',.0027,.0018);
  faceLine([[.421,-.026,.22],[.441,-.022],[.459,-.013,.44]],'#f9c995',.0027);
  spot(k,s,.433,.027,.0058,.0038,'#3f5647',.28,.0018,9);
  const z=.363, y=.031, center=sidePoint(s,z,y,0);
  const n=vec(s,.19,.39).normalize(), q=new T.Quaternion().setFromUnitVectors(vec(0,0,1),n);
  const rot=new T.Euler().setFromQuaternion(q,'YXZ').toArray();
  const at=(d,dx=0,dy=0)=>center.clone().addScaledVector(n,d).addScaledVector(vec(-s*.39,0,1),dx).addScaledVector(vec(-.19*s,1,0),dy).toArray();
  bead(k,at(-.004),[.036,.037,.01],'#274f4b','trout',rot,21);
  bead(k,at(.001),[.032,.033,.009],'#e0b562','trout',rot,24);
  bead(k,at(.006),[.0263,.0276,.0082],'#132936','glassBead',rot,24);
  bead(k,at(.011,.002,.002),[.0217,.022,.006],'#10171c','glassBead',rot,18);
  bead(k,at(.016,.009,.012),.0064,'#fffbea','glassBead',null,10);
  bead(k,at(.015,-.007,-.011),.0028,'#9ed7d4','glassBead',null,8);
}

// ヒレは根元から外縁まで連続した扇。この形の上に放射状の条をつくる。
export function fan(k,base,edge,count,tone,warp=0) {
  const shape=surface(count*4,7,(u,t)=>{
    const q=base(u).lerp(edge(u),t);
    const ridge = Math.cos(u*TAU*count);
    q.x+=(Math.sin(Math.PI*t)*warp + .00136*ridge*t);
    const color=tint(tone[0],tone[1],smooth(0,.83,t));
    color.lerp(new T.Color(tone[2]),smooth(.79,1,t));
    return [q,color.multiplyScalar(.98+(.055+.113*t)*ridge)];
  });
  put(k,shape,'fin');
}

function fins(k) {
  const copper = ['#9d603d','#f29d52','#ffd68b'];
  const amber = ['#876341','#d79151','#ffc76a'];
  // 尾びれの上下の丸みと切れ込み
  fan(k,u=>vec(0,(u-.5)*.078+.01,-.353),
    u=>vec(.013*Math.sin(u*5),(u-.5)*(.301-.018*(2*u-1)**14)+.012,
      -.447 - .072*Math.sin((u-.5)*Math.PI)**2+.033*Math.exp(-(((u-.5)/.083)**2))+.039*Math.abs(2*u-1)**14),
    16,['#577d6d','#c67e49','#f4b766'],.017);
  fan(k,u=>vec(0,.116-.05*u,.126-.279*u),
    u=>vec(.003,.139+.081*Math.sin(Math.PI*(.16+.83*u))**.65-.045*u,
      .076-.22*u-.015*Math.sin(Math.PI*u)),
    11,['#446862','#779271','#deaa61'],-.009);
  // 脂びれ、尻びれ
  fan(k,u=>vec(0,.071-.02*u,-.233-.066*u),u=>vec(0,.081+.026*Math.sin(Math.PI*u)-.016*u,-.244-.07*u),4,amber);
  fan(k,u=>vec(0,-.083+.031*u,-.071-.128*u),u=>vec(.003,-.148-.017*Math.sin(Math.PI*u)+.061*u,-.135-.111*u),8,amber);
  for (const s of [-1,1]) {
    fan(k,u=>vec(s*.026,-.098+.006*u,.063-u*.056),
      u=>vec(s*(.083+.008*Math.sin(u*Math.PI)),-.164+.044*u,-.007-.062*u-.012*Math.sin(Math.PI*u)),6,copper,.013*s);
    fan(k,u=>sidePoint(s,.244-.026*u,-.036-u*.039,-.008),
      u=>vec(s*(.153+.026*Math.sin(Math.PI*u)),-.061-.076*u,.079+.029*u-.021*Math.sin(u*Math.PI)+.026*(2*u-1)**4),9,copper,.017*s);
  }
}

export function yamame(k) {
  body(k);
  for(const s of [-1,1]) {
    markings(k,s,rng(515+s));
    face(k,s);
  }
  const p=sidePoint(1,.475,.002,.0018);
  stem(k,[[p.x,p.y,p.z,.0019],[p.x*.56,.0018,.4765,.00145],[0,.002,.4779,.00146],
    [-p.x*.56,.0018,.4765,.00145],[-p.x,p.y,p.z,.0019]],'#563e33','trout',{n:10,sides:6});
  fins(k);
}


// 胴の後半をよくしならせる。位相の違う 2 つの差分を重ねて、波が尾へ移るようにする。
export function bendFish(fish) {
  fish.traverse(o=>{
    if (!o.isMesh) return;
    const g=o.geometry, p=g.attributes.position;
    const morph = phase =>{
      const a=new Float32Array(p.count*3);
      for(let i=0;i<p.count;i++) {
        const z=p.getZ(i), k=smooth(.21,-.53,z);
        const t=z*7.8+phase;
        a[i*3] = .085*k*k*Math.sin(t);
        a[i*3+2]=-.041*k*Math.cos(t)*p.getX(i);
      }
      return new T.BufferAttribute(a,3);
    };
    g.morphTargetsRelative=true;
    g.morphAttributes.position=[morph(0),morph(Math.PI*.5)];
    o.updateMorphTargets();
  });
  return (instance,t)=>{
    const phase=t*4.28;
    for (const m of instance.children) {
      m.morphTargetInfluences[0]=Math.cos(phase);
      m.morphTargetInfluences[1]=Math.sin(phase);
    }
  };
}
