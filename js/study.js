import * as T from '../vendor/three/three.module.min.js';
import {clamp, smooth} from './rand.js';
import {FLOOR} from './rooms.js';
import {flowers,caps,materials,flowerIds,inkIds,inks,combinations,icon} from './botany.js';
import * as art from './models/study.js';
import {StudyPages} from './studyPages.js';

const V=(...p)=>new T.Vector3(...p);
const {sin,cos,PI}=Math;
const cooldown=3;
const valid=(n,limit)=>Number.isFinite(n)?clamp(n,0,limit):0;
const initial=()=>flowerIds.map(id=>({id,g:1,wet:false}));

// 手すりの鉢、かごの材料、インク見本と栞。模様替えの履歴とは分けて残す。
export class Study {
  constructor(c) {
    this.c=c;
    this.pages=new StudyPages(this);
    for(const id of Object.keys(materials))c.goods.icons[id]=icon(id);
    this.plants=new Map();
    this.beds=initial().map((_,i)=>this.box(i));
    this.patches=[];
    for(const q of c.world.mushrooms||[]){
      // 同じ色の小さな群れは、ひとつの採集場所として扱う。
      if(this.patches.some(p=>p.id===q.id&&Math.hypot(q.x-p.x,q.z-p.z)<1.45))continue;
      const index=this.patches.push(q)-1;
      c.world.spots.push({...q,tx:q.x,tz:q.z,r:1.65,bias:.08,
        label:()=>!c.home.inside&&!c.hands.item&&!this.wait[index]&&caps[q.id].name+'を少し採る',
        act:()=>this.gather(q,index)});
    }
    this.restore();
  }
  save(){
    const pots=this.beds.map(({id,g,wet})=>({id,g,wet}));
    return {pots,wait:this.wait,colors:this.colors,marks:this.marks,current:this.current};
  }
  restore(data){
    this.wait={};
    for(let i=0;i<this.patches.length;i++){
      const hours=valid(data?.wait?.[i],cooldown);
      if(hours)this.wait[i]=hours;
    }
    this.colors=['plain',...inkIds.slice(1).filter(id=>data?.colors?.includes?.(id))];
    this.marks={};
    for(const key of combinations){
      const n=data?.marks?.[key];
      if(Number.isSafeInteger(n)&&n>0)this.marks[key]=n;
    }
    this.current=Object.hasOwn(this.marks,data?.current)?data.current:'';
    initial().forEach((d,i)=>{
      const p=data?.pots?.[i],b=this.beds[i];
      if(p&&(p.id===null||flowerIds.includes(p.id)))Object.assign(d,{id:p.id,g:p.id?valid(p.g,1):0,wet:!!p.id&&p.wet===true});
      Object.assign(b,d);this.dress(b);
    });
  }
  box(i){
    const {home,world,mats}=this.c;
    const x=.43+i*.982,y=FLOOR[1]+.835,z=3.415;
    const base=art.model(mats,'window-box',k=>art.planter(k,i));
    base.position.set(x,y,z);home.g.add(base);
    const p=home.w(x,FLOOR[1],z),b={base,soil:base.getObjectByName('window-box:soil'),pos:home.w(x,y+.235,z),i};
    world.spots.push({x:p.x,y:p.y,z:p.z,tx:p.x,tz:p.z,r:1.31,bias:-.14,
      label:()=>!home.inside&&!this.c.hands.item&&this.label(b),act:()=>this.tend(b)});
    return b;
  }
  dress(b){
    if(b.plant)b.base.remove(b.plant);
    b.plant=b.buds=null;b.soil.material=b.wet?this.c.mats.soilWet:this.c.mats.soil;
    if(!b.id)return;
    if(!this.plants.has(b.id)){
      const heads=[];
      const plant=art.model(this.c.mats,'shoots',k=>art.stems(k,heads,b.id));
      const petals=art.model(this.c.mats,'blossom',k=>art.bouquet(k,b.id));
      const buds=new T.Group();buds.name='buds';
      for(const p of heads){
        const head=petals.clone();
        head.position.set(p.x,p.y,p.z);
        head.rotation.set(-.56+.24*sin(p.angle),.51*cos(p.angle),.32*sin(p.angle),'YXZ');
        buds.add(head);
      }
      plant.add(buds);
      this.plants.set(b.id,plant);
    }
    b.plant=this.plants.get(b.id).clone();
    b.plant.position.y=.23;b.base.add(b.plant);b.buds=b.plant.getObjectByName('buds');
    this.pose(b);
  }
  pose(b){
    const s=.14+.86*smooth(0,.84,b.g);
    b.plant.scale.set(s,.08+.92*smooth(0,.9,b.g),s);
    b.buds.visible=b.g>.58;
    b.buds.children.forEach((h,j)=>h.scale.setScalar(.09+.91*smooth(.58+j*.026,.84+j*.026,b.g)));
  }
  grow(hours){
    if(!(hours>0))return;
    for(const key of Object.keys(this.wait)){
      this.wait[key]-=hours;
      if(this.wait[key]<=0)delete this.wait[key];
    }
    for(const b of this.beds)if(b.id&&b.g<1){
      b.g=Math.min(1,b.g+hours*(b.wet?1:.32)/flowers[b.id].hours);
      this.pose(b);
      if(b.g>=1)this.c.dirty();
    }
  }
  label(b){
    if(!b.id)return '花の種をまく';
    const name=flowers[b.id].name;
    if(b.g>=1)return name+'を摘む';
    if(!b.wet)return name+'に水をやる';
    return {text:name+'　'+(b.g<.3?'芽が出たよ':b.g<.65?'葉を広げています':'もうすぐ開花')};
  }
  collect(id,n,p){
    const c=this.c;
    c.inv[id]=c.have(id)+n;c.dirty();c.sound.fx('pick');
    c.toast(id,materials[id].name+'  ×'+n);
    c.bits.burst(p,16,.61,.009,[materials[id].petal||materials[id].color,'#ffe5a0'],{floor:p.y-.12,life:.92,g:1.46});
    if(!c.tips.study){c.tips.study=1;c.say('赤い屋根の家の2階へ。書きもの机で花を栞に、キノコをインクにできます');}
  }
  gather(q,index){
    if(this.wait[index])return;
    this.wait[index]=cooldown;
    this.collect(q.id,1,V(q.x,q.y+q.h,q.z));
  }
  tend(b){
    const c=this.c;
    if(!b.id)return this.pages.seed(b);
    if(b.g>=1){
      this.collect(b.id,2,b.pos.clone().add(V(0,.24,0)));
      b.id=null;b.g=0;b.wet=false;this.dress(b);return;
    }
    if(b.wet||c.hands.busy)return;
    c.sound.fx('water');
    c.hands.swing('can',2.3,.58,()=>{b.wet=true;b.soil.material=c.mats.soilWet;c.dirty();c.say('土がしっとり。花が咲くのが早くなります');},t=>{
      if(t<.2||t>.79)return;
      const from=c.hands.tool.g.localToWorld(V(0,.105,-.31));
      for(let j=0;j<3;j++){
        const vel=b.pos.clone().add(V(c.bits.r.range(-.26,.26),0,c.bits.r.range(-.09,.09))).sub(from);
        vel.y+=.48;c.bits.one(from,vel.multiplyScalar(2.5),.007,'#b4efef',.41,6,b.pos.y);
      }
    });
  }
  sow(b,id){
    if(b.id)return;
    b.id=id;b.g=0;b.wet=false;
    this.dress(b);const c=this.c;c.dirty();c.sound.fx('sow');
    c.bits.burst(b.pos.clone().add(V(0,.08,0)),16,.39,.009,['#e6cf9a','#b57642'],{floor:b.pos.y});
    c.say(flowers[id].name+'の種をまきました。じょうろで水をあげましょう');
  }
  gardenView(){
    // 模様替えでは外の手すりを非表示にする。遠景では小さな花弁の描画を省く。
    const {home,player}=this.c;
    const distance=home.center.distanceToSquared(player.pos);
    for(const b of this.beds){
      b.base.visible=!home.editing&&distance<38*38;
      if(b.plant)b.plant.visible=distance<23*23;
    }
  }
  action(it){
    return {label:'書きもの机を使う',fn:()=>this.pages.menu(it)};
  }
  // 隣の椅子に座った場合も机の天板に手が届く。
  deskAtSeat(seat){
    if(!seat?.home||!seat.table)return;
    const h=this.c.home;
    for(const it of h.items.values())if(it.k==='desk'){
      const p=h.pose(it),v=h.w(p.x,p.y+.72,p.z);
      if(v.distanceTo(seat.table)<.75)return it;
    }
  }
  begin(it,id,color,source){
    const c=this.c,h=c.home,p=h.pose(it);
    if(c.mode||h.items.get(it.i)!==it||(!c.have(id)&&!c.world.preview))return;
    this.desk=it;this.lab=Object.hasOwn(caps,id);this.id=id;this.color=color;this.f=it.f;
    this.step='ready';this.progress=0;this.held=false;this.t=0;
    this.oldPitch=c.player.tpitch;
    this.practice=!c.have(id);this.light=source==='moon'?'#99dbff':'#ffcd4b';
    this.group=new T.Group();this.group.name='study';
    this.group.position.set(p.x,p.y+.72,p.z);this.group.rotation.y=p.r;
    h.g.add(this.group);
    h.tuck(it.f,[...h.kids(it.i),...h.inTheWay(it.f,[p],[it])]);
    const make=(name,fn,parent=this.group)=>{
      const g=art.model(c.mats,name,fn);parent.add(g);return g;
    };
    const ink=inks[color][1];
    make('writing-mat',k=>art.writingTable(k,this.lab));
    if(this.lab){
      make('star-vessel',k=>art.apparatus(k,id,this.light));
      this.liquid=make('ink',k=>art.elixir(k,ink));
      this.liquid.position.y=.051;this.liquid.visible=false;
      this.lens=make('orb',k=>{
        k.ball(0,0,0,.023,this.light,'glow');
        k.add(new T.TorusGeometry(.031,.002,6,32),0,0,0,'#ecc15c','metal');
      });
      this.lens.position.set(0,.355,0);
    }else{
      make('book',art.pressBase);
      this.lid=make('press',art.pressLid);this.lid.position.set(-.116,.058,0);
      this.lid.rotation.z=2.965;
      this.mark=make('bookmark',k=>art.bookmark(k,ink));this.mark.position.y=.044;
      this.sprig=make('specimen',k=>art.pressedFlower(k,id),this.mark);
      this.sprig.position.y=.063;this.sprig.rotation.y=.27;
    }
    const pitch=this.lab ? .53 : 1.04,reach=Math.max(this.lab ? .54 : .53,Math.min(.84,(this.lab ? .21 : .18)/c.hands.hw));
    const target=this.lab ? .174 : .061;
    const eye=this.group.localToWorld(V(0,target+reach*sin(pitch),reach*cos(pitch)+.01));
    this.taskLight=h.local(this.group.localToWorld(V(-.22,.52,.18)));
    c.player.goto({x:eye.x,y:eye.y,z:eye.z,yaw:h.f.ry+p.r,pitch:-pitch,free:.16});
    c.enter(this);c.sound.fx(this.lab?'lift':'page');
    document.getElementById('say').classList.remove('on');
  }
  actions(){
    const c=this.c;
    if(this.step==='done')return [
      {label:this.lab?'栞を作る':'手帳で見る',fn:()=>{
        const it=this.desk;c.exit(true);
        if(this.lab)this.pages.design(it,this.color);else c.showBook();
      }},
      {label:'机を離れる',fn:()=>c.exit(true)}
    ];
    const cancel={label:'やめる',fn:()=>c.exit(false)};
    if(this.step==='ready')return [{label:this.lab?'光を落とす':'花を置く',fn:()=>{
      this.step='placing';this.t=0;c.sound.fx(this.lab?'drip':'page');
    }},cancel];
    if(this.step==='placing')return [null,cancel];
    return [{label:this.lab?'長押しで光を混ぜる':'長押しで花を押す',p:this.progress,
      hold:v=>{this.held=v;if(v)c.sound.fx(this.lab?'stir':'put');}},cancel];
  }
  finish(){
    const c=this.c;
    this.step='done';this.held=false;this.t=0;
    // 中断やページの再読み込みでは減らさない。完成したときだけ材料と成果を同時に記録。
    if(!this.practice)c.take({[this.id]:1});
    if(this.lab){
      if(!this.colors.includes(this.color))this.colors.push(this.color);
      c.say('「'+inks[this.color][0]+'」のインク　'+inks[this.color][2]);
    }else{
      const key=this.id+'-'+this.color;
      this.marks[key]=(this.marks[key]||0)+1;this.current=key;
      c.say(flowers[this.id].name+'の栞を、手帳にはさみました');
    }
    c.dirty();c.sound.fx('done');
    c.bits.burst(this.group.localToWorld(V(0,.15,0)),22,.27,.0042,['#ffce53','#fff4ca',inks[this.color][1]],{g:.21,life:1.55});
  }
  update(dt,time){
    this.t+=dt;
    const c=this.c;
    if(this.step==='placing'&&this.t>=.83){this.step='working';c.sound.fx(this.lab?'plop':'put');}
    if(this.step==='working'&&this.held){
      const old=this.progress;this.progress=Math.min(1,old+dt/(this.lab?2.65:2.1));
      if(this.lab&&Math.floor(this.progress*6)>Math.floor(old*6))c.sound.fx('nib',.72);
      if(!this.lab&&old<.44&&this.progress>=.44)c.sound.fx('latch');
      if(this.progress>=1)this.finish();
    }
    const done=this.step==='done',p=this.progress,placed=this.step==='ready'?0:this.step==='placing'?smooth(0,.8,this.t):1;
    if(this.lab){
      const b=this.lens;
      b.position.y=.36+.01*sin(time*3)-.277*placed;
      b.scale.setScalar(1-placed*.61);
      b.rotation.y=time;
      b.visible=placed<.99;
      this.liquid.visible=placed>.7;
      this.liquid.scale.set(.62+p*.38,.12+.88*p,.62+p*.38);
      this.liquid.rotation.y+=dt*(this.held?4.5:.56);
      if(placed>.8&&(this.held||done)&&Math.random()<dt*14){
        const a=time*11;
        c.bits.one(this.group.localToWorld(V(.047*cos(a),.07+p*.086,.047*sin(a))),V(0,.106,0),.004,this.light,1.4,.011);
      }
    }else{
      this.sprig.position.y=.007+.056*(1-placed);this.sprig.rotation.y=.27*(1-placed);
      this.sprig.scale.y=1+.88*(1-placed);
      this.lid.rotation.z=2.965*(1-smooth(0,.46,p)+smooth(.72,1,p));
      if(done){
        const rise=smooth(0,.84,this.t);
        this.mark.rotation.x=.47*rise;this.mark.rotation.y=.06*sin(time*1.9)*rise;
        this.mark.position.y=.044+rise*(.09+.004*sin(time*2.2));
      }
    }
  }
  stop(){
    this.group.removeFromParent();this.group.traverse(m=>m.geometry?.dispose());
    this.group=this.taskLight=this.lens=this.liquid=this.sprig=this.mark=this.lid=null;
    this.c.home.tuck(this.f,[]);this.c.player.leave();
    this.c.player.tpitch=this.oldPitch;
    this.step='';this.held=false;
  }
}
