// 試作版だけで使う移動メニュー。通常の当たり判定と視点のまま見比べる。
import { portraits } from './portraits.js';
import { neighbors } from '../residents.js';
import { vec } from './form.js';

const stops = [
  // 名前・見本・時刻・視点の足もと・注視点・室内かどうか
  ['りんごの木','赤い実と日なたの野の花',9.55,treeView,[-7.6,2.42,14.9]],
  ['池のほとり','花柄のベンチとクローバー',9.8,[-1.80,1,9.87],[-2.6,1.13,11.5]],
  ['ひなた畑','鈴なりのトマトとにんじん',14.2,[-.66,1,-17.09],[.52,1.49,-17.66]],
  ['畑の奥','かぼちゃの葉と巻きひげ',15,[3.39,1,-18.02],[3.95,1.25,-16.98]],
  ['石橋の浅瀬','流れに揺れるヤマメ',10.2,[-15.88,1,3.77],[-15.88,-.13,2.48]],
  ['台所','見本の材料でお料理体験',10.5,[.90,.14,-.895],[.66,.99,-1.75],true],
  ['窓辺のテーブル','花びんとティーカップ',9.3,[.18,.14,1.15],[1.32,.956,.4],true],
  ['二階の寝室','つぎはぎの引き出しと灯り',19.66,[-1.25,2.36,.69],[-1.68,2.969,1.82],true],
  ['いちごの畝','白い花と赤く熟した実',13.1,[-.80,1,-16.17],[.154,1.332,-16.64]],
  ['畑の番人','麦わら帽子のかかし',13.3,[2.776,1,-16.54],[2.741,2.223,-18.706]],
  ['池の小径','赤いきのこと橙色のきのこ',9.92,[-.134,.5,13.183],[.78,.779,12.01]],
  ['木の実の丘','橙色の葉と小さな赤い実',9.55,[-6.91,.5,17.62],[-9.64,2.31,20.87]],
  ['パンの香り','焼きたてのパンとジャムのびん',9.8,[1.93,.14,-.878],[2.32,1.12,-1.735],true],
  ['夕日のベッド','パッチワークとうさぎのぬいぐるみ',17.82,[-1.42,2.36,-.871],[-2.246,3.05,.628],true],
  ['窓辺のコーヒー','手挽きのミルと花柄のポット',10.2,[1.86,.14,1.32],[2.70,.952,1.32],true],
  ['星の飾り棚','絵本の小物と小さな人形',18.4,[.12,2.36,.316],[.196,3.255,1.87],true],
  ['花のバルコニー','花を摘んで、次の種まき',9.62,[.87,2.36,2.58],[1.42,3.59,3.41],true],
  ['二階の書斎','花の栞とキノコの実験',15.55,[1.28,2.36,.02],[2.58,3.105,.14],true],
  ['リボンの木','川辺の白樺を切って木材を集める',10.6,[-25.27,.6,-1.56],[-26.7,1.52,-1.29]],
  ['森の木工所','木の小屋で手作りの家具を作る',10.6,[-26.54,1,-4.51],[-27.92,2.01,-5.51]],
];

// 縦長の画面では、樹冠が両側で切れないよう一歩下がる。
function treeView() {
  return matchMedia('(max-aspect-ratio: 3/5)').matches ? [-4.10,1,19.13] : [-4.7,1,18.4];
}

export function startingPoint() {
  const [x,,z]=treeView();
  return {x,z,yaw:.69,pitch:.095};
}

export function tour({slow, player, st, env}) {
  const $ = id=>document.getElementById(id);
  document.title='こもれび村　模型の試作版';
  document.querySelector('#title p').textContent='左上の「見本めぐり」から、草花や家具のある場所へ。';
  $('start').textContent='試作の村をあるく';
  const style=document.createElement('style');
  style.textContent=`
  #tour {
    position:absolute; top:max(14px,env(safe-area-inset-top)); left:max(14px,env(safe-area-inset-left));
    padding:0 18px; height:48px; border-radius:30px; font-weight:500; color:var(--moss);
    box-shadow:0 3px 12px #392b2140; background:rgb(255 246 224 / .93);
    display:flex; align-items:center; gap:8px;
  }
  #tour svg { width:23px; height:23px; fill:none; stroke:currentColor; stroke-width:1.7; stroke-linejoin:round }
  #tour:hover { background:var(--cream) }
  .deco #hud #tour, .busy #hud #tour {display:none}
  #walks { display:grid; grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin:0 0 18px }
  #walks button { color:#234c48;background:#e1ebd9;border-radius:16px;padding:6px;line-height:1.4;font-size:15px;font-weight:500;display:flex;align-items:center;text-align:left;gap:10px }
  #walks img { width:65px;height:53px;object-fit:cover;border-radius:11px;flex:none }
  #walks button:first-child { grid-column:1/-1;background:#225457;color:#fff0cd }
  #walks button:first-child:after {content:'✦';color:#ffcc68;margin:0 12px 0 auto}
  @media(max-width:520px){
    #walks button {gap:6px;font-size:13px;word-break:auto-phrase}
    #walks img {width:44px;height:44px}
  }
  #walks button:hover {box-shadow:inset 0 0 0 2px #649287}
  #visits { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; margin:3px 0 12px }
  #visits button {
    border-radius:16px; background:#eee5ca; padding:9px 15px; text-align:left; font-weight:500; line-height:1.5;
  }
  #visits button:hover { background:#e3d6af }
  #visits time { float:right; font-size:13px; color:#776849; line-height:1.8; font-variant-numeric:tabular-nums }
  #visits small { display:block; color:#655c47; font-size:14px; font-weight:400; margin-top:2px; }
  @media(max-width:570px) {
    #walks { display:grid; grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin:0 0 18px }
  #walks button { color:#234c48;background:#e1ebd9;border-radius:16px;padding:6px;line-height:1.4;font-size:15px;font-weight:500;display:flex;align-items:center;text-align:left;gap:10px }
  #walks img { width:65px;height:53px;object-fit:cover;border-radius:11px;flex:none }
  #walks button:first-child { grid-column:1/-1;background:#225457;color:#fff0cd }
  #walks button:first-child:after {content:'✦';color:#ffcc68;margin:0 12px 0 auto}
  @media(max-width:520px){
    #walks button {gap:6px;font-size:13px;word-break:auto-phrase}
    #walks img {width:44px;height:44px}
  }
  #walks button:hover {box-shadow:inset 0 0 0 2px #649287}
  #visits { grid-template-columns:1fr; gap:8px }
    #visits button{padding:10px 14px}
    #tour { font-size:14px; padding:0 11px; gap:5px }
    .inside #tour { width:46px; justify-content:center }
    .inside #tour span {display:none}
    #hud nav {gap:6px}
  }
  @media(max-width:430px) { .inside #hud #decoBtn span {display:none} }`;
  document.head.append(style);
  const btn=document.createElement('button');
  btn.id='tour';btn.title='見本めぐり';btn.setAttribute('aria-label','見本めぐり');
  btn.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 5l6-2 8 3 6-2v15l-6 2-8-3-6 2zM8 3v15M16 6v15"/></svg><span>見本めぐり</span>`;
  $('hud').prepend(btn);
  btn.onclick=()=>{
    if(!$('sheet').hidden && slow.kind==='tour') { slow.close(); return; }
    if(slow.mode || slow.deco.on || slow.home.nap || slow.hands.busy) return;
    const grid=document.createElement('div'), note=document.createElement('p');
    grid.id='visits';
    note.textContent='場所を選ぶと、見本がよく見える時刻に移ります。試作版の記録は通常の村と別に保存されます。';
    for(const [title,description,h,where,at,inside] of stops) {
      const item=document.createElement('button'), clock=document.createElement('time'), sub=document.createElement('small');
      sub.textContent=description;
      clock.textContent=Math.floor(h)+':'+String(Math.floor(h*60)%60).padStart(2,'0');
      item.append(clock,title,sub);
      item.onclick=()=>{
        slow.close(); $('hint').classList.add('off');
        player.stand();
        player.air=false; player.vy=0; player.move.set(0,0); player.vel.set(0,0);
        player.blendT=1; player.eyeY=undefined;
        const toWorld = p=>inside ? slow.home.w(...p) : vec(...p);
        const p=toWorld(typeof where === 'function' ? where() : where), d=toWorld(at).sub(p);
        const foot=slow.world.ground(p.x,p.z,p.y).h;
        const pitch=Math.atan2(d.y+p.y-foot-player.eye,Math.hypot(d.x,d.z));
        player.spawn({x:p.x,y:p.y,z:p.z,yaw:Math.atan2(-d.x,-d.z),pitch});
        st.intro=1; st.target=null;
        env.hour=h;
        if(slow.residents.preview)slow.residents.place(slow.residents.calendar.pair);
        if(title==='星の飾り棚' && ![...slow.home.items.values()].some(it=>it.k==='storycase'))
          slow.say('「もようがえ」の「家具と小物」で「絵本の旅」を開くと、星の飾り棚を置けます');
      };
      grid.append(item);
    }
    const visitors=document.createElement('div'), heading=document.createElement('h3');
    heading.textContent='住人のおさんぽ';
    visitors.id='walks';
    for(const [id,spec] of Object.entries(neighbors)){
      const b=document.createElement('button');
      const photo=document.createElement('img');photo.src=portraits[id];photo.alt='';
      b.append(photo,spec.name);
      b.onclick=()=>{
        slow.close(); $('hint').classList.add('off');
        player.stand();player.air=false;player.vy=0;player.move.set(0,0);player.vel.set(0,0);
        player.blendT=1;player.eyeY=undefined;
        const close=id==='cat'||id==='scout';
        const portrait=matchMedia('(max-aspect-ratio: 3/4)').matches;
        const gap=id==='wolf'?(portrait?4.08:2.71):close?1.9:2.36;
        const x=-3.62,z=12.86+gap,h=slow.world.terrain.height(x,z);
        const y=slow.world.terrain.height(-2.7,12.85)+(close ? .365 : id==='wolf' ? .93 : .78);
        player.spawn({x,y:h,z,yaw:-Math.atan2(.59,gap),pitch:Math.atan2(y-h-player.eye,z-12.86)});
        st.intro=1;st.target=null;env.hour=id==='wolf'?17.96:10.33;
        slow.residents.sample(id);
      };
      visitors.append(b);
    }
    note.textContent+=' 住人の見本は、ほかの場所へ移ると今日の二組に戻ります。';
    slow.open('tour','見本めぐり',[heading,visitors,grid,note]);
  };
}
