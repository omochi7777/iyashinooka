// 村の道を散歩する二組。暦は村の時計とベッドで進み、時刻スライダーや見本撮影とは独立。
import * as T from '../vendor/three/three.module.min.js';
import {U} from './env.js';
import {clamp,lerp,smooth} from './rand.js';
import {BRIDGE} from './layout.js';
import {stroll} from './models/walkers.js';

const {PI,sin,cos,hypot,atan2}=Math;
export const neighbors={
  wolf:{name:'黒い狼とお化けたち',models:['NightWolf','Longstep','Soot','Pip'],scale:.84,yaw:PI/2,stride:1.01,speed:.76,
    action:'黒い狼にあいさつ',lines:['狼がしっぽを振ると、背中の三人もぺこり。','「まだ眠くないよ」いちばん小さなお化けが、あくびをひとつ。','「足もと、照らしてあげる」角灯がゆらりと揺れた。']},
  reed:{name:'黒髪の旅人',models:['Reed'],scale:.97,yaw:.655,stride:.79,speed:.71,
    action:'旅人に話しかける',lines:['「今日は、風車の丘まで歩こうと思って。」','「池に映った雲、さっきまで魚のかたちだったよ。」','「あの窓の明かり、ここから見るのが好きなの。」']},
  cat:{name:'三毛猫',models:['Calico'],scale:1.19,yaw:PI/2,stride:.392,speed:.66,
    action:'三毛猫にあいさつ',lines:['「にゃあ」しっぽの先が、くるんと丸まった。','あしあとが、道の途中で花のほうへ曲がってる。','目を細めて、ごろごろと喉を鳴らした。']},
  mist:{name:'白い森番の親子',models:['Mist','Dew'],scale:.83,yaw:-.21,stride:1,speed:.64,
    action:'森番に話しかける',lines:['「露のつぶ、数えてたら朝になっちゃった。」','「あの子、まだ風に乗る練習中なの。」','「しーっ。木の実が眠るところだよ。」']},
  scout:{name:'青い探索ロボット',models:['Scout'],scale:1.46,yaw:-.45,stride:.252,speed:.79,
    action:'ロボットにあいさつ',lines:['「キョウ ノ ハッケン。アナタ ノ アシオト。」','「ハナビラ ガ イチマイ。アンテナ ニ ノリマシタ。」','「ホシ ヲ カゾエテ イマス。……マタ フエタ。」']},
  hare:{name:'三つ星のうさぎ',models:['A01'],scale:.73,yaw:0,stride:.57,speed:.69,
    action:'うさぎに話しかける',lines:['「おはよう。耳の先、朝日でぽかぽかだよ。」','「この道、きのうより花がひとつ多い気がする。」','「胸の星、空のどこにあったと思う？」']},
  quilt:{name:'市松模様の森の子',models:['A03'],scale:.81,yaw:0,stride:.51,speed:.72,
    action:'森の子に話しかける',lines:['「石橋の向こうまで、かけっこしてきたよ。」','「木漏れ日って、ぼくの服とちょっと似てるね。」','「おやすみの前に、もうひとまわりだけ。」']}
};
const ids=Object.keys(neighbors);
export function nextPair(last,random=Math.random){
  const pick=arr=>arr[Math.floor(random()*arr.length)];
  const pool=ids.filter(id=>!last?.pair.includes(id));
  const first=(!last||last.absent>=2||pool.includes('wolf')&&random()<.42)?'wolf':pick(pool);
  const pair=[first,pick(pool.filter(id=>id!==first))];
  return {day:(last?.day||0)+1,pair,absent:pair.includes('wolf')?0:last.absent+1};
}

// 池の南から西へ。石橋では欄干の中央を通り、街灯、桟橋と畑の木柵を避ける。
export function villageWalk(){
  const points=[[4,13.18],[-4,12.84],[-11.5,12.47],[-16.4,10.58],
    [-18.43,7.03],[-18.6,5.7],[-18.6,-.49],[-19,-1.55],[-21.03,-3.87],
    [-19.02,-10],[-15.5,-16],[-11.75,-20.95],[-7,-17],[-1,-12],
    [2.25,-11.38],[3.45,-11.46],[4.57,-11.45],[5.55,-11.11],[6.75,-9.5],
    [10.19,-8.36],[12.95,-7.33],[14.88,-6.85],[16.18,-4.36],
    [17.42,.4],[17.46,4.33],[16.7,6.59],[15.96,8.47],[14.17,10.45],
    [12.07,12.31],[9.57,12.96],[6.61,12.87],[5.82,12.89]];
  const curve=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)),true);
  curve.arcLengthDivisions=1200;
  const length=curve.getLength();
  return {length,at:d=>curve.getPointAt(((d%length)+length)%length/length)};
}

function ground(world,x,z){
  const y=world.terrain.height(x,z);
  if(Math.abs(x-BRIDGE.x)>1.1||Math.abs(z-BRIDGE.z)>3.5)return y;
  return world.ground(x,z,3).h;
}

function location({x,z}){
  if(z>10)return x< -10?'焚き火のひろばの北':x>6?'池の南東の小径':'りんごの木と池のあいだ';
  if(x< -17&&z> -2)return '石橋のあたり';
  if(z< -14)return '青い風車の丘';
  if(x< -15)return '木の小屋の東';
  if(z< -8)return x<4?'ひなた畑の前':'赤い屋根の家の前';
  return x>13?'ひだまり食堂の西':'しずくの池の北';
}

const lampPos=new T.Vector3();
class Walker {
  constructor(c,load,id,start,route){
    this.c=c;this.route=route;this.id=id;this.spec=neighbors[id];
    this.d=start;this.steps=0;this.speed=0;this.wait=0;this.hello=0;this.turn=0;this.offset=0;
    this.restIn=7+Math.random()*8;this.near=false;this.reply=0;
    this.root=new T.Group();this.root.name='walk:'+id;
    this.group=new T.Group();this.group.scale.setScalar(this.spec.scale);
    this.group.rotation.y=this.spec.yaw;
    this.actors=this.spec.models.map(load);
    for(const actor of this.actors)this.group.add(actor.mesh);
    this.root.add(this.group);
    this.spot={r:id==='wolf'?2.9:2.55,bias:.1,label:()=>!c.home.inside&&this.spec.action,act:()=>this.greet()};
    c.scene.add(this.root);c.world.spots.push(this.spot);
  }
  remove(){
    this.root.removeFromParent();
    const spots=this.c.world.spots,i=spots.indexOf(this.spot);
    if(i>=0)spots.splice(i,1);
  }
  greet(){
    const h=this.c.clock.hour;
    const part=h<6||h>=18?2:h<12?0:1;
    this.c.say(this.spec.lines[(part+this.reply++)%3]);
    this.wait=4.45;this.hello=2.4;
  }
  update(dt,t,gap){
    const {spec,id,root,route,c}=this,P=c.player.pos;
    const pos=route.at(this.d),ahead=route.at(this.d+.4),behind=route.at(this.d-.4);
    const yaw=atan2(ahead.x-behind.x,ahead.z-behind.z),fx=sin(yaw),fz=cos(yaw);
    const dx=P.x-pos.x,dz=P.z-pos.z,dist=hypot(dx,dz),side=fz*dx-fx*dz,front=fx*dx+fz*dz;
    const outdoor=!c.home.inside&&!c.mode&&!c.player.seat;
    if(dist>3.85)this.near=false;
    if(outdoor&&dist<2.45&&!this.near&&front>-.75){
      this.near=true;this.wait=Math.max(this.wait,2.5);
    }
    if(c.residents?.preview && c.residents.walkers[0]===this && !this.posed && this.d>=7.22){
      this.posed=true;this.wait=3.45;
    }
    this.wait=Math.max(0,this.wait-dt);this.hello=Math.max(0,this.hello-dt);
    if(this.restIn<=0){this.wait=1.7+Math.random()*2.2;this.restIn=9+Math.random()*10;}
    const maxSpeed=this.wait>0?0:spec.speed*smooth(4,9,gap);
    this.speed=lerp(this.speed,maxSpeed,1-Math.exp(-6*dt));
    const moved=dt*this.speed;
    this.d=(this.d+moved)%route.length;this.restIn-=moved;
    this.steps+=moved/(spec.scale*spec.stride);
    const walk=this.speed/spec.speed;
    // 前に人が立っていたら、道が開いている側を通る。畑仕事や釣りの当たり判定は増やさない。
    if(front>0&&dist<3.25&&Math.abs(side)<.94&&!this.pass)this.pass=side>0?-1:1;
    if(dist>3.5)this.pass=0;
    const off=(this.pass||0)*.78*smooth(3.4,1.2,dist);
    const canPass=off&&[.5,1].every(f=>{
      const x=pos.x+fz*off*f,z=pos.z-fx*off*f,h=ground(c.world,x,z);
      return h>.025&&c.world.free(x,z,h,.47);
    });
    this.offset=lerp(this.offset,canPass?off:0,1-Math.exp(-3.5*dt));
    if(this.offset && !c.world.free(pos.x+fz*this.offset,pos.z-fx*this.offset,
        ground(c.world,pos.x+fz*this.offset,pos.z-fx*this.offset),.42))this.offset=0;
    const x=pos.x+fz*this.offset,z=pos.z-fx*this.offset;
    const h=ground(c.world,x,z);
    const slope=(a,b)=>ground(c.world,x+a*fx+b*fz,z+a*fz-b*fx);
    const r=id==='wolf' ? .39 : .17;
    const pitch=atan2(slope(-r,0)-slope(r,0),2*r),roll=atan2(slope(0,.18)-slope(0,-.18),.36);
    root.position.set(x,h+.013,z);
    const tilt=id==='mist'?0:id==='reed' ? .42 : 1;
    root.rotation.set(tilt*pitch,yaw,tilt*roll,'YXZ');
    Object.assign(this.spot,{x,y:h,z,tx:x,tz:z});
    const facing=atan2(side,front);
    const look=clamp(facing,-1.3,1.3)*smooth(5,2,dist)*smooth(-1,-.63,front/(dist||1))*(outdoor?1:0);
    this.turn=lerp(this.turn,look,1-Math.exp(-4*dt));
    const hello=smooth(0,.42,this.hello)*smooth(2.4,1.94,this.hello);
    root.visible=dist<54&&!c.deco.on;
    if(!root.visible)return;
    for(const [i,actor] of this.actors.entries()){
      const m=actor.mesh;
      if(id==='wolf'&&i){
        // 長い脚のお化けと小さな兄弟。肩、背中、しっぽの順に弾む。
        const sway=t*2.04+i*1.67;
        m.position.set([0,-.075,.354,.727][i]+.025*sin(sway),[0,1.657,1.25,1.036][i]+
          .048*sin(sway)+.024*walk*cos(4*PI*this.steps-.6*i)+.088*hello*sin(3*t+i),[0,-.036,.094,-.054][i]);
        m.rotation.y=-.62+.1*cos(sway);
      }
      if(id==='mist'){
        const phase=2.1*t+i*2;
        this.group.rotation.y=spec.yaw+this.turn*.77;
        m.position.set(i?-.695:0,(i ? .54 : .79)+.095*sin(phase)+hello*.11,.08*cos(phase)-i*.185);
      }
      stroll(m.name,actor,t+.39*i,this.steps,walk,id==='mist'?this.turn*.28:this.turn,hello);
    }
    if(id==='wolf'){
      lampPos.set(0,-.372,0);
      this.actors[0].b.Lantern.localToWorld(lampPos);
      U.uWalkerLamp.value.set(lampPos.x,lampPos.y,lampPos.z,(.065+U.uLamp.value*1.28)*(1+.043*sin(8*t)+.022*sin(17*t)));
    }
  }
}

export class Residents{
  constructor(c,load){
    this.c=c;this.load=load;this.path=villageWalk();this.walkers=[];
    let calendar;
    try{ calendar=JSON.parse(c.store.get('residents')); }catch{}
    this.calendar=Array.isArray(calendar?.pair)&&calendar.pair.length===2&&new Set(calendar.pair).size===2&&
      calendar.pair.every(k=>ids.includes(k))&&Number.isSafeInteger(calendar.day)&&Number.isInteger(calendar.absent)
      ?calendar:nextPair(null);
    this.place(this.calendar.pair);
  }
  save(){this.c.store.set('residents',JSON.stringify(this.calendar));}
  place(pair,preview=false){
    for(const w of this.walkers)w.remove();
    this.preview=preview;
    this.walkers=pair.map((id,i)=>new Walker(this.c,this.load,id,i?this.path.length*.61:preview?6.1:1.62,this.path));
    this.update(0,0);
  }
  nextDay(){
    this.calendar=nextPair(this.calendar);
    this.save();this.place(this.calendar.pair);
  }
  sample(id){
    const second=this.calendar.pair.find(k=>k!==id);
    this.place([id,second],true);
    this.walkers[0].wait=.65;
    // 縦画面で全身が収まるよう少し引いた見本の視点からも、あいさつできる。
    this.walkers[0].spot.r=4.45;
  }
  info(){
    return this.walkers.map(w=>{
      const pos=w.root.position,dist=pos.distanceTo(this.c.player.pos);
      return [w.id,w.spec.name,location(pos),Math.round(dist)];
    });
  }
  update(dt,t){
    U.uWalkerLamp.value.w=0;
    const [a,b]=this.walkers,length=this.path.length;
    const gap=(b.d-a.d+length)%length;
    a.update(dt,t,gap);b.update(dt,t,length-gap);
    for(const [i,w] of this.walkers.entries()){
      const p=w.root.position,size=w.id==='wolf' ? .82 : w.id==='cat' ? .48 : .39;
      U.uWalkerFeet.value[i].set(p.x,p.z,sin(w.root.rotation.y)*size,cos(w.root.rotation.y)*size);
    }
  }
}
