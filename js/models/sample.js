// 本編と見学モードで同じ模型を使う。
import { Kit } from '../kit.js';
import { tint } from './form.js';
import { tour, startingPoint } from './tour.js';
import { village } from '../materials.js';
import { finishMaterials } from './finish.js';
import { gardenBench } from './bench.js';
import { appleTree } from './tree.js';
import { bakeSunlight } from './sunlight.js';
import { wildflowers } from './wildflowers.js';
import { strawberry, potato, turnip, kitchenCrops } from './kitchenGarden.js';
import { crops } from './crops.js';
import { marketBasket } from './basket.js';
import { tomato, carrot, pumpkin } from './produce.js';
import { fishModels, koi } from './fish.js';
import { yamame, bendFish } from './yamame.js';
import { woodland, bunnyTrim } from './woodland.js';
import { stillLife } from './stillLife.js';
import { cafe, coffeeBar, drink, mug } from './cafe.js';
import { angling } from './angling.js';
import { farmTools } from './farmTools.js';
import { meals, prep } from './meals.js';
import { cookware, cookSet, kitchenTools } from './cookware.js';
import { kitchen } from './kitchen.js';
import { textiles } from './textiles.js';
import { chest } from './chest.js';
import { nabe, kettle, vase, teacup } from './tea.js';
import { herbs, sack } from './pantry.js';
import { lantern } from './lantern.js';

export function sampleModels(scene,terrain,mats) {
  Object.assign(mats,finishMaterials(village));
  const k = new Kit(72);
  appleTree(k,{lite:true});
  const tree = k.build(mats,'apple-tree');
  let sunlight;
  const orchard = [[-7.6,14.9,.43],[-.4,-21.6,-.78]];
  return {
    tour, balanceLights, woodland, bunnyTrim, koi,
    hour: 9.55,
    spawn: startingPoint(),
    meals, prep, angling, station: {...cafe,...cookSet,soup:prep.soup}, drink, tools:{...cookware,...farmTools,cup:mug},
    items: {tomato, carrot, pumpkin, strawberry, potato, turnip},
    plants: {...crops,...kitchenCrops},
    fish: fishModels,
    update: school(scene,mats),
    furniture: {coffeebar:coffeeBar,...kitchenTools,...textiles, ...kitchen, ...stillLife, chest, kettle, nabe, lantern, teacup, herbs, sack, basket:marketBasket, vase:(k,c)=>vase(k,c,true)},
    bench: gardenBench,
    bakeSunlight(renderer,scene) { sunlight=bakeSunlight(renderer,scene); },
    meadow: (meadow,options)=>wildflowers(meadow,options,sunlight),
    tree(world,x,z,s) {
      const spot = orchard.find(([a,b])=>x===a && z===b);
      if (!spot) return false;
      const g=tree.clone();
      g.position.set(x,terrain.height(x,z),z);
      g.rotation.y=spot[2];
      g.scale.setScalar(s*.877);
      scene.add(g);
      const r=.13*s+.03;
      terrain.stamp(x,z,r*2.2,.55,.8,.8);
      world.solid(x,z,r+.12);
      return true;
    },
  };
}

// ランタンと隣の小さな灯りが重なる部分だけ明るさを抑え、引き出しの色を残す。
// 部屋の再配置時に毎回、元の家具データから得た光源に適用する。
function balanceLights(lamps) {
  const lanterns=lamps.filter(l=>l.it.k==='lantern');
  for(const light of lamps) {
    const kind=light.it.k;
    const main=kind==='lantern';
    if(!main && kind!=='candle' && kind!=='tablelamp') continue;
    if(!lanterns.some(l=>l.it.f===light.it.f && l.p.distanceToSquared(light.p)<1.8)) continue;
    light.c=tint(light.c,main?'#ffd79a':'#fffaf0',.13);
    light.k*=main?.68:.18;
    light.r*=main?.54:kind==='candle'?.41:.75;
  }
}

// 元の池の鯉は残し、石橋の東で流れに逆らう小さな群れを見せる。
function school(scene,mats) {
  const kit=new Kit(7);
  yamame(kit);
  const prototype=kit.build(mats,'stream-yamame');
  const bend=bendFish(prototype);
  const fish=[[-16.73,2.97,.38],[-15.94,2.39,.46],[-15.48,2.96,.34],[-14.98,2.09,.36]];
  const list=fish.map(([x,z,s],i)=>{
    const g=prototype.clone();
    g.scale.setScalar(s);
    g.traverse(o=>o.layers.disable(1));
    scene.add(g);
    return {x,z,s,g,i};
  });
  return (time,pos)=>{
    const near=Math.hypot(pos.x+15.8,pos.z-2.6)<15;
    for(const {x,z,g,i} of list){
      g.visible=near;
      if (!near) continue;
      const t=time*(.91+.037*i)+i*4.3;
      g.position.set(x+.19*Math.sin(t*.79),-.157+.037*Math.sin(t*1.04),z+.105*Math.cos(.96*t));
      g.rotation.set(.018*Math.sin(1.28*t),1.62+.176*Math.sin(.96*t)+.039*Math.sin(t*4.28),.086*Math.cos(t*.9),'YXZ');
      bend(g,t);
    }
  };
}

