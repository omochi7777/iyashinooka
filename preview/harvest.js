// ひなた畑の収穫かご。実は畑・手持ちと共用。
import * as T from '../vendor/three/three.module.min.js';
import { Kit, patch } from '../js/kit.js';
import { pumpkin, carrot, tomato } from '../js/models/produce.js';
import { potato, turnip, strawberry } from '../js/models/kitchenGarden.js';
import { willowBasket } from '../js/models/basket.js';
import { vec, shade, leaf, stem, TAU, put, surface } from '../js/models/form.js';
import { bloom } from '../js/models/meadow.js';
import { rng } from '../js/rand.js';

function towel(k) {
  const line = [
    [.092,.077],[.143,.098],[.18,.136],[.194,.168],[.211,.181],[.227,.157],[.216,.12],[.211,.082],[.212,.05],
  ];
  const rail = new T.CatmullRomCurve3(line.map(([z,y])=>vec(0,y,z)));
  const at=(u,v)=>{
    const a=(u-.5)*.83+.356, q=rail.getPointAt(v), f=.003*Math.sin(a*30+v*.6)+.001*Math.cos(a*58);
    return [(q.z*1.43+f)*Math.sin(a),q.y+.006*Math.sin(21*a+v*.51)+.015*(u-.5)*v, (q.z+f)*Math.cos(a)];
  };
  const c = ['#fff2d5','#eeaa8a','#c54b34'];
  const swatch = (i,j)=> j===37 || j===1 || i===1 || i===34 ? '#c9432c' :
    c[(Math.floor(i/3)%2)+(Math.floor(j/3)%2)];
  put(k,patch(36,40,swatch,at),'linen');
  for (let i=0;i<32;i++){
    const p=at((i+.5)/32,1);
    stem(k,[[...p,.00095],[p[0]+.001,p[1]-.006-k.r()*.005,p[2]+.001,.00072]],'#efceaa','linen',{n:1,sides:4});
  }
}

function daisies(k) {
  const r=rng(14);
  for(const [x,y,z,s] of [[.16,.215,-.034,.58],[.181,.262,-.048,.74],[.218,.213,-.051,.61]]){
    k.at(x,y,z,0,()=>{
      const axis=vec(.25,r.range(.48,.94),.74).normalize();
      stem(k,[[-.09,-.23,.04,.004],[0,0,0,.003]],'#55713a','petal',{n:3,sides:5});
      leaf(k,[-.042,-.084,.02],.7,.123,.058,.038,.026,'#3a6041','#88a24f');
      bloom(k,vec(),axis,'daisy',r);
    },s);
  }
}

export function harvestView(mats) {
  const group=new T.Group();
  function piece(fn, at, rot, scale=1) {
    const k=new Kit(81); fn(k);
    const g=k.build(mats,'harvest');
    g.position.set(...at); g.rotation.set(...rot,'YXZ'); g.scale.setScalar(scale);
    group.add(g);
  }
  piece(k=>{liner(k);willowBasket(k); towel(k); daisies(k);},[0,0,0],[0,0,0]);
  piece(k=>pumpkin(k),[-.094,.173,-.038],[-.13,.31,.01],1.025);
  piece(k=>carrot(k,94),[.109,.237,-.076],[.17,-.06,-.44],.97);
  piece(k=>carrot(k,31),[.175,.208,.009],[.26,-.22,-.65],.94);
  piece(k=>tomato(k,21),[.018,.181,.115],[.25,-.27,-.12],1.04);
  piece(k=>tomato(k,92),[.126,.162,.088],[.18,.5,-.5],.91);
  piece(k=>tomato(k,413),[-.093,.165,.134],[.31,.41,-.24],.79);
  piece(k=>tomato(k,8),[-.198,.155,.093],[.55,.29,.36],.76);
  piece(k=>carrot(k,54),[-.207,.048,.229],[1.139,-2.885,-1.151],1.03);
  piece(turnip,[.304,.064,.132],[.21,.38,-.44],.89);
  piece(potato,[.19,.041,.229],[.012,.24,.09],.93);
  piece(strawberry,[.094,.036,.278],[1.08,.56,.16],1.02);
  piece(strawberry,[.138,.037,.304],[1.6,-.76,-.24],.84);
  piece(k=>tomato(k,25,false,'#de8126'),[.217,.14,-.014],[.34,.04,.51],.86);
  piece(k=>tomato(k,13),[.164,.159,-.105],[.47,.12,.16],.85);
  piece(k=>tomato(k,9,false,'#ee8a29'),[.042,.158,-.124],[.31,2.8,.05],.84);
  piece(k=>tomato(k,84),[.043,.128,.052],[.28,.26,.17],.89);
  piece(slab,[0,0,0],[0,.15,0]);
  return { group,size:.83, width:1.21, narrow:1.096, height:.76, target:[-.014,.148,.051], floor:-.044,contact:[0,0,.497,.393],
    sky:['#557f79','#afac83','#71906e'],shift:-.115,pitch:.36,yaw:-.135,fov:24,aperture:.55,
    sun:[-1.54,1.46,1.28],
    illuminate(dusk,s) {
      if (!dusk) { s.hemi.intensity=.51; s.rim.intensity=1.42; s.scene.environmentIntensity=.27;s.exposure=.87; s.key.intensity=3.7; }
    },
  };
}


function liner(k) {
  // かごの底に敷いた亜麻布と、そのまわりの葉
  const r = rng(659);
  put(k,surface(84,12,(u,t)=>{
    const q=t*Math.PI*.9998, a=TAU*u, s=.994+.03*Math.sin(a*14);
    const y=.076 - .051*Math.cos(q)+.007*Math.sin(a*17)*Math.sin(q);
    return [vec(.253*s*Math.sin(a)*Math.sin(q),y,.178*s*Math.cos(a)*Math.sin(q)), '#c69662'];
  },{loop:true}),'linen');
  for(let i=0;i<31;i++){
    const a=TAU*i/31, x=Math.sin(a), z=Math.cos(a);
    const L = r.range(.067,.096);
    leaf(k,[.162*x,.084,.098*z],Math.PI/2-a,L,r.range(.024,.055),r.range(.018,.032),L*.31,
      '#426134',r.pick(['#9aaf53','#859e49','#678746']),{n:10,across:4,twist:.26,ripple:.14,drift:r.range(-.035,.035)});
  }
}

// 手で面取りした楕円の木の板
function slab(k) {
  for (const radius of [.918,.938]) {
    const line=[];
    for (let i=0;i<=128;i++) {
      const a=TAU*i/128;
      line.push([.502*radius*Math.sin(a),.00002,.401*radius*Math.cos(a),.00125]);
    }
    stem(k,line,'#6c452d','oak',{n:128,sides:5});
  }
  const rows = [[.0001,-.044],[.96,-.044],[.976,-.04],[.977,-.034],[.99,-.03],[1,-.019],[1,-.007],[.988,-.002],[.974,0],[.0001,0]];
  rows.pop();
  for(let n=55;n>=0;n--)rows.push([Math.max(.0001,.972*n/56),0]);
  put(k,surface(180,rows.length-1,(u,v,i,j)=>{
    const a =TAU*u, [r,y]=rows[j];
    const x=.502*r*Math.sin(a),z=.401*r*Math.cos(a);
    const X=x*.989+z*.149,Z=z*.989-x*.149;
    const d=(x,z,rx,rz)=>Math.exp(-(((X-x)/rx)**2+((Z-z)/rz)**2)*1.55);
    const ao = 1-.82*d(0,0,.29,.21)-.70*d(-.129,.234,.153,.036)-.79*d(.19,.229,.08,.048)-.57*d(.114,.291,.069,.041)-.76*d(.32,.154,.045,.039);
    return [vec(x,y,z),j===3?'#805338':j>=7?shade('#946244',Math.max(.22,ao)):'#925733',x,z+y*.43];
  },{loop:true}),'oak');
}

