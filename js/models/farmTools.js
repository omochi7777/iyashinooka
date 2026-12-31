// 畑の道具。持ち上げる位置は fx.js、散水板の中心は field.js と共通。
import { TAU, vec, stem, spun, bead, ring, surface, put, tint, shade } from './form.js';

const sea='#237978',ink='#113f48',cream='#fff0c8',gold='#edb851',bronze='#b56a2b',iron='#384956';
const grain=(p,a)=>shade('#a95b2c',1+.105*Math.cos(17*a+p.y*11)+.084*Math.sin(24*a-p.y*8));
function turn(k,x,y,z,a,fn){
  k.at(x,y,z,0,()=>{k.m.multiply(k.m.clone().makeRotationX(a));fn();});
}
function daisy(k,y,z,r,c){
  for(let j=0;j<7;j++){
    const a=j*TAU/7;
    bead(k,[Math.sin(a)*r*.62,y+Math.cos(a)*r*.62,z],[r*.195,r*.43,.0017],c,'enamel',[0,0,-a],8);
  }
  bead(k,[0,y,z+.001],[r*.29,r*.29,.0023],gold,'brass',null,9);
}

function can(k){
  spun(k,[[0,-.09],[.094,-.09],[.099,-.086],[.1,-.079],[.1,-.07],[.098,.051],
    [.097,.064],[.091,.072],[.065,.079],[.062,.085],[.058,.087],[.055,.083],
    [.055,.073],[.088,.055],[.091,-.065],[0,-.065]],'enamel',
    (p,a,t,j)=>j>10?ink:j>7?cream:j<4?ink:shade(sea,.9+.09*Math.cos(16*a)),52);
  for(const [y,r,w,c] of [[-.083,.098,.003,gold],[-.063,.1,.0016,cream],[.051,.098,.002,cream],
    [.062,.096,.002,cream],[.085,.059,.0028,gold]])ring(k,0,y,0,r,w,c,'enamel',48);
  // 胴をひとまわりする小花と二枚葉
  for(let j=0;j<10;j++)k.at(0,0,0,TAU*j/10,()=>{
    daisy(k,.006,.0993,j%2?.016:.022,j%2?'#ff7950':cream);
    for(const s of [-1,1])bead(k,[s*.01,-.031,.099],[.005,.014,.0016],
      s===1?'#bed475':'#e6dd92','enamel',[0,.102*s,-s*.84],8);
  });
  // 散水板の面から逆にたどって、口金と先細りの管を描く
  turn(k,0,.105,-.31,-1.045,()=>{
    spun(k,[[0,-.279],[.024,-.279],[.023,-.24],[.014,-.048],[.014,-.023],[0,-.021]],'enamel',sea,24);
    for(const [y,r] of [[-.252,.023],[-.242,.023],[-.048,.014]])ring(k,0,y,0,r,.002,gold);
    spun(k,[[.013,-.042],[.017,-.039],[.018,-.033],[.034,-.023],[.042,-.018],[.043,-.01],
      [.041,-.006],[.029,-.003],[0,0]],'brass',(p,a,t)=>t>.7?gold:tint(bronze,gold,.44+.4*Math.sin(a*24)),48);
    ring(k,0,-.008,0,.041,.0024,cream,'enamel');
    for(const [n,r,y] of [[1,0,0],[7,.011,-.001],[14,.02,-.002],[21,.032,-.0035]])
      for(let i=0;i<n;i++)bead(k,[Math.sin(i*TAU/n)*r,y,Math.cos(i*TAU/n)*r],[.0018,.0009,.0018],ink,'metal',null,6);
  });
  stem(k,[[0,.032,-.085,.005],[0,.018,-.12,.004],[0,.013,-.162,.004]],gold,'brass');
  // 可動式の吊り手と挽き木の握り
  for(const s of [-1,1]){
    bead(k,[0,.051,s*.096],[.02,.024,.006],ink,'enamel');
    bead(k,[0,.052,s*.102],.009,gold,'brass');
    stem(k,[[0,.05,s*.103,.007],[0,.12,s*.105,.007],[0,.178,s*.084,.007],[0,.189,s*.042,.007]],
      sea,'enamel',{n:16,sides:9});
  }
  turn(k,0,.189,0,Math.PI/2,()=>{
    spun(k,[[0,-.06],[.012,-.06],[.014,-.056],[.013,-.044],[.016,0],
      [.013,.044],[.014,.056],[.012,.06],[0,.06]],'oak',grain,24);
    for(const s of [-1,1])ring(k,0,.055*s,0,.013,.0024,gold);
  });
}

function hoe(k){
  spun(k,[[0,-.75],[.017,-.75],[.021,-.742],[.02,-.72],[.017,-.61],[.017,-.21],
    [.016,.09],[.017,.4],[.019,.47],[.018,.564],[.016,.57],[0,.57]],'oak',grain,28);
  // 刃の付け根まで包む青緑の帯と、打ち出した鋲
  for(const [y,h] of [[-.71,.17],[.288,.108],[.432,.13]]){
    const socket=y>.42,r=socket?.025:.02;
    k.cyl(0,y,0,r,r,h,socket?iron:sea,socket?'metal':'enamel',{seg:24,b:.002});
    for(const dy of [.006,h-.006])ring(k,0,y+dy,0,r,.0026,gold);
    if(!socket){
      for(let j=0;j<7;j++)k.at(0,0,0,j*TAU/7,()=>bead(k,[0,y+h/2,r],[.004,.013,.0013],cream,'enamel',[0,0,-.55]));
    }else for(const s of [-1,1])bead(k,[s*r,.517,0],[.0035,.006,.006],gold,'brass');
  }
  ring(k,0,.466,.025,.0105,.0018,bronze,'brass',20,[0,0,0]);
  bead(k,[0,.466,.026],[.008,.008,.004],gold,'brass');
  k.box(0,.497,.024,.055,.052,.044,iron,'metal',{b:.008});
  for(const s of [-1,1])bead(k,[s*.026,.521,.025],.006,bronze,'brass');
  // 柄の側から刃先へ広がる一枚の鍛鉄。反りと研いだ縁を同じ面に入れる
  put(k,surface(40,20,(u,t)=>{
    const v=Math.min(1,Math.max(0,(20*t-1)/18));
    const close=t===1||t===0;
    const a=u*TAU, flat=f=>Math.sign(f)*Math.abs(f)**.27;
    const x=flat(Math.sin(a)),y=close?0:flat(Math.cos(a));
    const w=.03+.048*(1-(1-v)**3), edge=v**11;
    const col=tint(iron,'#d9e6e4',edge+.055*(1-y*y));
    return [vec(w*x,.524+.033*v+.012*v*v+.009*x*x+y*(.009-.008*edge),
      .016+v*(.113-.007*x*x)),shade(col,1+.085*Math.sin(x*31))];
  },{loop:true,flip:true}),'metal');
}
export const farmTools={hoe,can};
