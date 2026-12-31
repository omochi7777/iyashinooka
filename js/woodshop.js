import * as T from '../vendor/three/three.module.min.js';
import { clamp, smooth } from './rand.js';
import { woodcraft } from './models/woodcraft.js';
import { tools, bundle, top, cutHeight } from './models/lumber.js';

const V=(...p)=>new T.Vector3(...p);
const ids=Object.keys(woodcraft), colors=d=>d.colors.map(q=>q[1]);
const hoursToGrow=6, yieldPerTree=3;
const chips=['#ecba71','#ffdf9a','#af652c'];
const point=(g,...xyz)=>g.localToWorld(V(...xyz));

export class Woodshop {
  constructor(c,{station,trees},{renderer,env}){
    Object.assign(this,{c,station,trees});
    this.restore();
    const spot=(base,label,act,r,bias)=>{
      const {x,y,z}=base.position;
      c.world.spots.push({x,y,z,r,tx:x,tz:z,bias,label:()=>!c.home.inside&&!c.hands.item&&label(),act});
    };
    for(const tree of trees)spot(tree.base,()=>tree.left?
      {text:`白樺の若木　あと約${Math.ceil(tree.left)}時間`}:'白樺を切る',()=>this.cut(tree),1.72,-.26);
    spot(station,()=>'木工をする',()=>this.menu(),2,-.16);
    c.goods.shoot(renderer,c.scene,env,['timber',...ids],id=>{
      const d=woodcraft[id];
      const g=d?c.home.model({k:id,c:colors(d)}).clone():this.logs();
      g.rotation.y=id==='timber'?-.82:id==='ghostWagon'?.21:-.33;
      return {g,up:id==='flowerStool'?.79:.29};
    });
    for(const id of ids)c.deco.icons[id]=c.goods.icons[id];
  }
  logs(){return this.c.goods.build('logs',bundle);}
  save(){return {made:{...this.made},left:this.trees.map(t=>t.left)};}
  restore(data){
    this.made={};
    for(const id of ids){
      const n=data?.made?.[id];
      this.made[id]=Number.isSafeInteger(n)&&n>0?n:0;
    }
    this.trees.forEach((tree,i)=>{
      const h=data?.left?.[i];
      tree.left=Number.isFinite(h)?clamp(h,0,hoursToGrow):0;
      this.showTree(tree);
    });
  }
  // 家具をしまう・元に戻す・部屋を初期化する場合も、所持数は変わらない。
  available(id){
    let n=this.made[id];
    for(const it of this.c.home.items.values())if(it.k===id)n--;
    return Math.max(0,n);
  }
  showTree({left,crown,shoot}){
    crown.visible=!left;
    crown.rotation.z=0;
    crown.scale.setScalar(1);
    shoot.visible=left>0;
    shoot.scale.setScalar(.47+1.65*(1-left/hoursToGrow));
  }
  grow(hours){
    for(const tree of this.trees)if(tree.left>0){
      tree.left=Math.max(0,tree.left-hours);
      this.showTree(tree);
      if(!tree.left)this.c.dirty();
    }
  }
  menu(){
    const c=this.c,n=c.have('timber');
    const stock=document.createElement('div'),icon=document.createElement('img');
    icon.src=c.goods.icons.timber;icon.alt='';
    stock.className='lumber';stock.append(icon,`かごの木材　×${n}`);
    const grid=document.createElement('div'),hint=document.createElement('p');
    grid.className='tiles';
    for(const [id,d] of Object.entries(woodcraft)){
      const need=d.cost-n;
      const subtitle=`木材 ×${d.cost}`+(need>0?`　あと${need}本`:'　作る');
      grid.append(c.tile(id,d.name,[[d.note,'dim'],[subtitle,need>0?'miss':'cost']],()=>this.start(id),need>0));
    }
    hint.textContent='小屋の前の柵を回って、川沿いの青緑のリボンの木へ。白樺1本から木材が3本とれます。';
    c.open('woodshop','森の木工所',[stock,grid,hint]);
  }
  begin(base,phase){
    const c=this.c;
    c.enter(this);
    this.rig=new T.Group();base.add(this.rig);
    this.phase=phase;this.time=0;this.held=false;this.hits=0;
    const cutting=phase==='axe',stool=!cutting&&this.id==='flowerStool';
    const pitch=cutting?-.29:stool?-.84:-.59;
    const dist=Math.max(cutting?1.07:stool?.88:.69,(cutting?.48:stool?.46:.39)/Math.max(.18,c.hands.hw));
    const pos=point(base,cutting?.096:0,(cutting?.799:top+(stool?.204:.126))-Math.sin(pitch)*dist,(cutting?0:.04)+Math.cos(pitch)*dist);
    c.player.goto({...pos,yaw:base.rotation.y,pitch,free:.13});
  }
  tool(name){
    const g=this.c.goods.build('wood-'+name,tools[name]);this.rig.add(g);return g;
  }
  cut(tree){
    if(tree.left||this.c.mode)return;
    this.tree=tree;
    this.begin(tree.base,'axe');
    this.axe=this.tool('axe');
    this.update(0);
  }
  start(id){
    const c=this.c,d=woodcraft[id];
    if(c.mode||c.have('timber')<d.cost)return;
    this.id=id;
    this.begin(this.station,'saw');
    document.body.classList.add('making');
    this.saw=this.tool('saw');
    this.board=this.tool('board');
    this.board.position.set(0,top,.025);this.board.rotation.y=1.22;
    this.mallet=this.tool('mallet');this.mallet.visible=false;
    this.piece=new T.Group();this.rig.add(this.piece);
    this.piece.position.set(0,top,.05);
    this.piece.rotation.y=id==='ghostWagon'?.23:-.3;
    for(let j=0;j<3;j++){
      const part=c.goods.build(`craft-${id}-${j}`,k=>d.build(k,colors(d),j));
      part.visible=false;this.piece.add(part);
    }
    this.update(0);
  }
  actions(){
    const c=this.c;
    if(this.phase==='fall')return [{label:'木材を集めています'}];
    if(this.phase==='done')return [
      {label:'作業を終える',fn:()=>c.exit(true)},
      {label:'もうひとつ作る',fn:()=>{c.exit(true);this.menu();}}];
    const label=this.phase==='axe'?'長押しで斧を振る':this.phase==='saw'?'長押しで板を切る':'長押しで組み立てる';
    return [{label,p:this.progress||0,hold:v=>{this.held=v;}},{label:'やめる',fn:()=>c.exit(false)}];
  }
  stop(){
    this.rig.removeFromParent();
    if(this.tree)this.showTree(this.tree);
    this.tree=null;this.held=false;this.progress=0;
    this.c.player.leave();
    if(this.phase==='fall')this.c.player.tpitch=-.58;
    document.body.classList.remove('making');
  }
  update(dt){
    if(this.held||this.phase==='fall'||this.phase==='done')this.time+=dt;
    switch(this.phase){
      case 'axe':return this.swing();
      case 'fall':return this.fall();
      case 'saw':return this.sawing();
      case 'join':return this.join();
      case 'done':this.piece.rotation.y=(this.id==='ghostWagon'?.23:-.3)+.35*Math.sin(this.time*1.28);
    }
  }
  swing(){
    const {axe,tree,c,rig}=this;
    const u=this.time/.79,q=u%1,drive=smooth(.12,.54,q)-smooth(.61,1,q);
    this.progress=clamp(u/2.54);
    axe.position.set(.452-.345*drive,cutHeight+.316*(1-drive),.283-.211*drive);
    axe.rotation.set(-.11,.19,-.66+.56*drive);
    tree.crown.rotation.z=.024*Math.sin(10*(q-.54))*smooth(.54,.61,q)*(1-smooth(.7,1,q));
    if(u>=this.hits+.54){
      this.hits++;
      c.sound.fx('axe');
      c.bits.burst(point(rig,.134,cutHeight,.076),13,1.08,.021,chips,{floor:tree.base.position.y,life:.64});
      if(this.hits===3){
        this.phase='fall';this.time=0;this.held=false;
        this.stack=this.logs();this.stack.visible=false;rig.add(this.stack);
        this.stack.rotation.y=-.84;
      }
    }
  }
  fall(){
    const {tree,c,rig,time:t}=this;
    this.axe.visible=t<.29;this.axe.position.x=.11+t*1.9;
    tree.crown.rotation.z=Math.min(1.61,.25*t+1.69*t*t);
    tree.crown.scale.setScalar(1-smooth(.76,1.07,t));
    if(t>=.77&&!this.stack.visible){
      this.stack.visible=true;c.sound.fx('timber');
      c.bits.burst(point(rig,-1.17,.82,0),26,1.38,.046,['#adbf4a','#df9c42','#84a739'],{life:.86,g:3});
    }
    this.stack.position.set(-.6*(1-smooth(.78,1.18,t)),cutHeight+.19*Math.sin(Math.PI*smooth(.78,1.18,t)),0);
    this.stack.scale.setScalar(1.42*smooth(.77,1.08,t));
    if(t>=1.52){
      tree.left=hoursToGrow;
      c.inv.timber=c.have('timber')+yieldPerTree;
      c.toast('timber',`木材　×${yieldPerTree}`);c.dirty();c.sound.fx('pick');
      c.exit(true);
      c.say('小屋の前の作業台で木工ができます。白樺は村の6時間で育ちます');
    }
  }
  sawing(){
    const {time:t,c,saw}=this,u=clamp(t/2.1),a=u*8*Math.PI;
    const slide=.105*Math.sin(a);
    this.progress=u;
    saw.rotation.y=1.22-Math.PI/2;
    saw.position.set(.049+.939*slide,top+.052-.049*u,-.113+.343*slide);
    if(u*8>=this.hits&&this.hits<8&&this.held){
      this.hits++;c.sound.fx('saw');
      c.bits.burst(point(this.rig,.181,top+.04,-.07),6,.5,.007,chips,{life:.49,floor:this.station.position.y+top});
    }
    if(u>=1){
      this.phase='join';this.time=this.progress=this.hits=0;
      this.saw.visible=this.board.visible=false;
      this.mallet.visible=true;this.join();
    }
  }
  join(){
    const {c,time:t,id,mallet,piece}=this;
    const u=Math.min(3,t/.75),j=Math.min(2,Math.floor(u)),q=u-j;
    this.progress=clamp(u/3);
    const h=id==='flowerStool'?[.37,.446,.45]:id==='ghostWagon'?[.074,.18,.256]:[.046,.18,.282];
    for(const [i,part] of piece.children.entries()){
      part.visible=i<=j;part.position.y=i===j?.095*(1-smooth(0,.48,q)):0;
    }
    const lift=1-smooth(.18,.58,q)+smooth(.64,1,q);
    mallet.position.set(.052+.117*lift,top+h[j]+.16*lift,.073);
    mallet.rotation.z=-.75*lift;
    if(u>=this.hits+.58&&this.hits<3){
      this.hits++;
      c.sound.fx('peg');
      c.bits.burst(point(this.rig,.052,top+h[j],.08),7,.45,.009,chips,{life:.35,floor:this.station.position.y+top});
    }
    if(u>=3){
      if(c.have('timber')<woodcraft[id].cost){c.exit(false);return;}
      this.phase='done';this.time=0;this.held=false;mallet.visible=false;
      c.take({timber:woodcraft[id].cost});this.made[id]++;c.deco.cat='craft';
      c.sound.fx('done');c.toast(id,woodcraft[id].name+' ができました');
      c.say('家の「もようがえ」→「家具と小物」→「手作り」で飾れます');
    }
  }
}
