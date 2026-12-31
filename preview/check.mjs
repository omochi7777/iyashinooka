// node preview/check.mjs
// ブラウザなしで、試作の村に登録された模型と見本帳の模型を組み立てる。
import assert from 'node:assert/strict';
import * as T from '../vendor/three/three.module.min.js';
import { Kit } from '../js/kit.js';
import { makeMaterials } from '../js/materials.js';
import { CATALOG } from '../js/furniture.js';
import { CROPS, FISH, DISHES, Goods } from '../js/goods.js';
import { sampleModels } from '../js/models/sample.js';
import { tuft } from '../js/models/meadow.js';
import { appleTree } from '../js/models/tree.js';
import { willowBasket } from '../js/models/basket.js';
import { vase } from '../js/models/tea.js';
import { nextPair, villageWalk, neighbors } from '../js/residents.js';
import { loadWalkers, stroll } from '../js/models/walkers.js';
import { rng } from '../js/rand.js';
import { installCollection } from '../js/models/collection.js';
import { displayPieces } from '../js/models/cabinet.js';
import { caps, flowerIds, inkIds, inks, combinations, icon } from '../js/botany.js';
import * as workshop from '../js/models/study.js';
import { woodcraft } from '../js/models/woodcraft.js';
import { tools as woodTools, bundle } from '../js/models/lumber.js';
import { Woodshop } from '../js/woodshop.js';

globalThis.matchMedia = () => ({matches:false});
const scene=new T.Scene(), mats=makeMaterials();
const models=sampleModels(scene,{height:()=>0,stamp(){}},mats);
await installCollection(mats);
const materials=new Set(Object.values(mats));
let meshes=0;

function checkMesh(g, name) {
  const count=g.attributes.position.count;
  assert(count>0 && g.index.count%3===0 && g.index.count>0,name);
  assert(g.index.array.every(i=>i>=0 && i<count), name+' の頂点番号');
  for (const key of ['position','normal','uv','color']) {
    const a=g.attributes[key];
    assert.equal(a.count,count,name+' の '+key);
    assert(a.array.every(Number.isFinite),name+' の '+key);
  }
  for (const a of g.morphAttributes.position??[]) {
    assert.equal(a.count,count,name+' の変形');
    assert(a.array.every(Number.isFinite),name+' の変形');
  }
  meshes++;
}

function checkGroup(group) {
  group.traverse(o=>{
    if (!o.isMesh) return;
    assert(materials.has(o.material),o.name+' の素材');
    checkMesh(o.geometry,o.name);
  });
  const bounds=new T.Box3().setFromObject(group);
  assert(!bounds.isEmpty(),group.name);
  return bounds;
}

function make(id,build) {
  const k=new Kit(42);
  build(k);
  return checkGroup(k.build(mats,id));
}

// 木工。作業台で組み立てた部品を合わせると、家に置く完成品と同じ大きさになる。
for(const [id,build] of Object.entries({...woodTools,bundle}))make(id,build);
for(const [id,d] of Object.entries(woodcraft)){
  assert.equal(CATALOG[id],d);
  const colors=d.colors.map(pair=>pair[1]);
  const whole=make(id,k=>d.build(k,colors)),parts=new T.Box3();
  for(let i=0;i<3;i++)parts.union(make(id+i,k=>d.build(k,colors,i)));
  assert(parts.equals(whole),id+' の組み立て');
  const size=whole.getSize(new T.Vector3());
  assert(size.x<d.size[0]+.01&&size.z<d.size[1]+.01&&size.y<d.size[2]+.01,id+' の置き場所');
  if(d.seats)assert(Math.abs(d.seats[0][1]-whole.max.y)<.005);
}
// 古い記録、再生中の切り株と、収納・設置の往復。
{
  const items=new Map(),trees=Array.from({length:3},()=>({crown:new T.Group(),shoot:new T.Group()}));
  const w=Object.assign(Object.create(Woodshop.prototype),{trees,c:{home:{items},dirty(){}}});
  w.restore();
  assert.equal(w.available('ghostWagon'),0);
  assert(trees.every(t=>t.crown.visible&&!t.shoot.visible));
  w.restore({made:{ghostWagon:1,cabinLight:-1},left:[6,0,3]});
  w.grow(3);
  assert.equal(w.available('cabinLight'),0);
  assert(trees[0].shoot.visible&&!trees[0].crown.visible&&trees[2].crown.visible);
  items.set(1,{k:'ghostWagon'});
  w.restore(JSON.parse(JSON.stringify(w.save())));
  assert.equal(w.available('ghostWagon'),0);
  items.clear();
  assert.equal(w.available('ghostWagon'),1);
  w.grow(3);
  assert(trees.every(t=>t.crown.visible&&!t.shoot.visible));
}

// 書斎。実験で見つかる六色と最初の一色のどれでも栞が作れる。
assert.deepEqual(Object.values(caps).flatMap(c=>c.inks),inkIds.slice(1));
assert.equal(new Set(combinations.map(icon)).size,21);
flowerIds.forEach((id,i)=>{
  make('box',k=>workshop.planter(k,i));
  const stems=[];
  make('plant',k=>workshop.stems(k,stems,id));
  assert.equal(stems.length,7);
  make('flower',k=>workshop.bouquet(k,id));
  make('sprig',k=>workshop.pressedFlower(k,id));
});
for(const [id,cap] of Object.entries(caps)){
  make('vessel',k=>workshop.apparatus(k,id,'#ffcd4b'));
  for(const key of cap.inks)make('ink',k=>workshop.elixir(k,inks[key][1]));
}
for(const [,color] of Object.values(inks))make('bookmark',k=>workshop.bookmark(k,color));
for(const lab of [false,true])make('study',k=>workshop.writingTable(k,lab));
make('cover',workshop.pressLid);
make('press',workshop.pressBase);

const art=Object.entries(CATALOG).filter(([id,d])=>d.art||id==='storycase');
assert.equal(art.filter(([,d])=>d.art&&d.cat).length,56);
for(const [id,d] of art) {
  const bounds=make(id,k=>d.build(k,d.colors.map(([,c])=>c)));
  const [w,depth,h]=d.size, size=bounds.getSize(new T.Vector3());
  assert(Math.abs(bounds.min.y)<.001 && Math.abs(bounds.max.y-h)<.003,id+' の高さ');
  assert(size.x<=w+.003 && size.z<=depth+.003,id+' の設置幅');
  if(d.place==='wall')assert(bounds.min.z>=-.001,id+' の壁の位置');
  if(d.mount)assert.equal(CATALOG[d.mount].mount,id);
}
for(const it of displayPieces) {
  const t=CATALOG.storycase.tops[it.t], [w,d,h]=CATALOG[it.k].size;
  const c=Math.abs(Math.cos(it.r)),s=Math.abs(Math.sin(it.r));
  assert(!t.h||h<=t.h,it.k+' の棚の高さ');
  assert(2*Math.abs(it.x-t.x)+w*c+d*s<=t.w && 2*Math.abs(it.z-t.z)+w*s+d*c<=t.d,it.k+' の棚の位置');
}

// 日替わりと歩行。初日と、その後少なくとも3日に一度は狼に会える。
let calendar=null;
const random=rng(235),actors=await loadWalkers(),seen=new Set();
for(let day=1;day<=500;day++){
  const prev=calendar;
  calendar=nextPair(prev,random);
  assert.equal(calendar.day,day);
  assert.equal(new Set(calendar.pair).size,2);
  assert(!calendar.pair.some(id=>prev?.pair.includes(id)));
  assert(calendar.absent<3);
  if(day===1)assert(calendar.pair.includes('wolf'));
  for(const id of calendar.pair)seen.add(id);
}
assert.deepEqual(seen,new Set(Object.keys(neighbors)));
const route=villageWalk();
for(let i=0;i<route.length;i+=.25)
  assert(route.at(i).distanceTo(route.at(i+.25))<.29,'散歩道の連続性');
for(const spec of Object.values(neighbors))for(const id of spec.models){
  const a=actors(id), m=a.mesh,g=m.geometry;
  checkMesh(g,id);
  const attr=g.attributes;
  assert(attr.skinIndex.array.every(i=>i<m.skeleton.bones.length));
  for(let i=0;i<attr.position.count;i++)assert(Math.abs(attr.skinWeight.getX(i)+attr.skinWeight.getY(i)-1)<.001);
  for(let j=0;j<12;j++){
    stroll(id,a,j*.3,j/12,j<10?1:0,Math.sin(j),j>8?1:0);
    m.updateMatrixWorld(true);
    m.skeleton.update();
    assert(m.skeleton.boneMatrices.every(Number.isFinite),id+' の関節');
    const p=new T.Vector3();
    for(let i=0;i<attr.position.count;i+=13){
      m.getVertexPosition(i,p);
      assert(p.length()<3,id+' の歩行');
    }
  }
}
const hits=[];
const world={solid:(...args)=>hits.push(args)};
assert.equal(models.tree(world,-7.6,14.9,1),true);
assert.equal(models.tree(world,0,0,1),false);
assert.equal(hits.length,1);
models.update(2,{x:-15,z:2});
checkGroup(scene);
assert.deepEqual(Object.keys(models.items).sort(),Object.keys(CROPS).sort());
assert.deepEqual(Object.keys(models.fish).sort(),Object.keys(FISH).sort());
for(const id of Object.keys(CROPS))assert(models.plants[id],id);
make('koi',models.koi);
make('bunny',k=>models.bunnyTrim(k,'#f7f1e6'));
make('scarecrow',models.woodland.scarecrow);
make('pine',k=>models.woodland.boughs(k,0,.6,0,5,0,1.4,1.7,0,'#3d7a68'));
make('golden',k=>models.woodland.golden(k,0,2,0,.5,'#e08a2c',25));
make('roots',k=>models.woodland.roots(k,0,0,0,2,.12,'#774625'));
make('cap',k=>models.woodland.toadstool(k,1,.45,'#e0752e',.07,[.044,.069,.054],false));
for(const [id,fn] of Object.entries(models.station))
  for(const indoor of [true,false])make(id,k=>fn(k,indoor));
for(const [id,fn] of Object.entries(models.tools))make(id,fn);
for(const milk of [true,false])make('cup',k=>models.drink(k,milk));
for(const id of ['potato','carrot','tomato','pumpkin','turnip']){
  make('slice-'+id,k=>models.prep.slice(k,id));
  make('simmer-'+id,k=>models.prep.simmer(k,id));
}
make('bobber',models.angling.bobber);
for(let i=0;i<6;i++)make('rod'+i,k=>models.angling.rod(k,i));
make('cake',models.prep.batterCake);
make('roast',models.prep.roast);
for(const id of Object.keys(FISH)){
  make('slice-'+id,k=>models.prep.slice(k,'fish',id));
  make('fillet-'+id,k=>models.prep.fillet(k,id));
}
const goods=new Goods(mats,models);
for(const [id,d] of Object.entries(DISHES)){
  for(const fish of d.need.fish?Object.keys(FISH):['aji']){
    assert(models.meals(id,fish),id);
    const g=goods.dish(id,fish);
    assert(g.userData.bites.length>0,id);
    assert.equal(g.userData.stick,d.way==='stick');
    checkGroup(g);
  }
}
for(const [id,build] of Object.entries(models.furniture)) {
  const spec=CATALOG[id];
  const bounds=make(id,k=>build(k,spec.colors.map(([,c])=>c)));
  const size=bounds.getSize(new T.Vector3());
  if(['chair','bed','sink','range'].includes(id)){
    const k=new Kit(42);
    build(k,spec.colors.map(([,c])=>c));
    const top=spec.tops[0];
    let h=0;
    for(const {p} of Object.values(k.buckets))for(let i=0;i<p.length;i+=3){
      if(Math.abs(p[i]-top.x)<.12&&Math.abs(p[i+2]-top.z)<.12)h=Math.max(h,p[i+1]);
    }
    assert(Math.abs(h-top.y)<.01,id+' の物を置く面の高さ');
  }
  if(['chest','counter','dresser','bookstack','roundtable'].includes(id))
    assert(Math.abs(bounds.max.y-Math.max(...spec.tops.map(t=>t.y)))<.01,id+' の天板の高さ');
  // 突き出すつまみ・注ぎ口と、細く広がる葉の分は許容する。
  assert(size.x<spec.size[0]+.055 && size.z<spec.size[1]+.055,id+' の設置幅');
}
for(const [id,build] of Object.entries({...models.items,...models.fish})){
  assert(CROPS[id]||FISH[id],id);
  make(id,build);
}
for(const [id,parts] of Object.entries(models.plants)){
  assert.equal(parts.length,2,id);
  parts.forEach((build,index)=>make(id+index,build));
}
for(const [name,build] of Object.entries({bench:models.bench,appleTree,willowBasket,vase})) make(name,build);
for(const kind of ['grass','dry','clover','oat','daisy','gold','blush','lavender'])
  for(const simple of [true,false]) checkMesh(tuft(kind,13,simple),kind);

console.log('試作モデルの確認が完了しました。'+meshes+'個のメッシュを検査しました。');

