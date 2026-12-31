import { Studio } from './studio.js';
import { groveView, fieldView } from './garden.js';
import { harvestView } from './harvest.js';
import { FISH } from '../js/goods.js';
import { streamView } from './stream.js';
import { deskView, detailView } from './hearth.js';

const $ = id => document.getElementById(id);
const stage = $('stage'), canvas = $('model'), ui = document.body;
const items = [...$('shelf').querySelectorAll('button')];
const scenes = { grove:groveView, meadow:fieldView, harvest:harvestView,
  yamame:streamView, chest:deskView, tea:detailView };
const cache = new Map(), fingers = new Map();
const clamp = (x,a,b) => Math.min(b,Math.max(a,x));
const compact = matchMedia('(pointer: coarse)');
let studio, current, light, fixedLight = false, dirty = true, elapsed = 1.5, frame, previous = 0;
let paused = matchMedia('(prefers-reduced-motion: reduce)').matches;

function flat(message) {
  ui.classList.add('flat');
  $('notice').hidden = false;
  $('notice').textContent = message;
  studio = null;
  cancelAnimationFrame(frame);
}

function resize() {
  if (!studio) return;
  const w=canvas.clientWidth, h=canvas.clientHeight;
  if (!w || !h) return;
  const maxPixels = compact.matches ? 1050000 : 2250000;
  const pixelRatio = Math.min(devicePixelRatio,2, Math.sqrt(maxPixels/(w*h)));
  studio.resize(Math.round(w*pixelRatio),Math.round(h*pixelRatio));
  redraw();
}

function redraw() {
  if (!studio || document.hidden) return;
  dirty = true;
  if (!frame) frame=requestAnimationFrame(draw);
}

function draw(now) {
  frame = 0;
  if (!studio || !studio.view || document.hidden) return;
  const animate = !paused && current!=='harvest';
  if (dirty || (animate && now-previous>31)) {
    if (animate && previous) elapsed += Math.min(.08,(now-previous)/1000);
    dirty = false; previous = now;
    studio.draw(elapsed);
  }
  if (animate) frame=requestAnimationFrame(draw);
}

function lighting(which) {
  light = which;
  $('day').setAttribute('aria-pressed',!light);
  $('dusk').setAttribute('aria-pressed',!!light);
  studio?.illuminate(light);
  redraw();
}

function motion() {
  ui.classList.toggle('paused',paused);
  const still = current==='harvest';
  $('motion').disabled=still;
  $('motion').title = still ? 'この見本は静止しています' : paused ? '動きを再開する' : '動きを止める';
  $('motion').setAttribute('aria-label',$('motion').title);
  previous=0;
  redraw();
}

function focus() {
  if (!studio) return;
  studio.blur=!studio.blur;
  $('focus').setAttribute('aria-pressed',studio.blur);
  $('focus').title=studio.blur?'ぼかしを切る':'背景をぼかす';
  redraw();
}

function expand(on) {
  ui.classList.toggle('expanded',on);
  $('expand').setAttribute('aria-pressed',on);
  $('expand').title=on?'見本帳に戻る':'大きな画面で見る';
  $('expand').setAttribute('aria-label',$('expand').title);
  $('shelf').inert=on;
  document.querySelector('header').inert=on;
  resize();
}

function zoomButtons() {
  $('out').disabled=studio.zoom<=minZoom();
  $('in').disabled=studio.zoom>=maxZoom();
}
const minZoom = () => current==='meadow' ? .76 : current==='yamame' ? .77 : .68;
const maxZoom = () => current==='grove' ? 3.27 : current==='meadow' ? 2.1 : 3.7;

const species=$('species');
for(const id of Object.keys(FISH)){
  species.add(new Option(FISH[id].name,id));
}
species.value='yamame';
species.onchange=()=>{
  const id=species.value;
  const {name,note}=FISH[id];
  cache.get('yamame').chooseFish(id);
  const title=id==='yamame'?'清流のヤマメ':name;
  $('name').textContent=title;
  $('story').textContent=note;
  document.title=title+' ｜ こもれび村　模型の見本帳';
  canvas.setAttribute('aria-label',title+'。矢印キーで回転、＋と−で拡大縮小、0で視点を戻す');
  redraw();
};

function select(key) {
  const i = Math.max(0,items.findIndex(item=>item.dataset.key===key));
  const item = items[i], d = item.dataset;
  current=d.key;
  fingers.clear();
  for(const other of items) {
    if (other===item) other.setAttribute('aria-current','true');
    else other.removeAttribute('aria-current');
  }
  $('number').textContent = String(i+1).padStart(2,'0');
  $('name').textContent=d.title;
  $('story').textContent=d.story.replace('|','\n');
  $('still').src = item.querySelector('img').src;
  $('still').alt = d.title;
  canvas.setAttribute('aria-label',d.title+'。矢印キーで回転、＋と−で拡大縮小、0で視点を戻す');
  document.title = d.title+' ｜ こもれび村　模型の見本帳';
  if (!studio) return;
  try {
    if (!cache.has(current)) cache.set(current,scenes[current](studio.mats));
    if (!fixedLight) light=Number(current==='tea');
    studio.light=light;
    studio.place(cache.get(current));
    species.hidden=current!=='yamame';
    if(!species.hidden)species.onchange();
    $('day').setAttribute('aria-pressed',!light);
    $('dusk').setAttribute('aria-pressed',!!light);
    zoomButtons();
    motion();
  } catch(error) {
    console.error(error);
    flat('3Dを読み込めなかったため、写真で表示しています。');
  }
}

function choose(item) {
  const key=item.dataset.key;
  if (key===current) { reset(); return; }
  if (location.hash==='#'+key) select(key);
  else location.hash=key;
}

function reset() {
  if (!studio) return;
  studio.reset(); zoomButtons(); redraw();
}
function turn(dx,dy) {
  studio.yaw-=dx;
  const low=current==='yamame' ? -.085 : current==='meadow' ? .105 : .042;
  studio.pitch=clamp(studio.pitch+dy,low,1.34);
  redraw();
}
function zoom(factor, x, y) {
  const old=studio.zoom;
  studio.zoom=clamp(old*factor,minZoom(),maxZoom());
  if (x!==undefined) {
    const q=studio.zoom/old-1, b=canvas.getBoundingClientRect();
    studio.pan(q*(x-b.left-b.width/2)/b.height,q*(.5-(y-b.top)/b.height));
  }
  zoomButtons();
  redraw();
}
const length = (a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
canvas.addEventListener('contextmenu',event=>event.preventDefault());
canvas.addEventListener('pointerdown',e=>{
  if (!studio || fingers.size>=2) return;
  fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove',e=>{
  const start=fingers.get(e.pointerId);
  if (!start || !studio) return;
  const h=canvas.clientHeight, dest={x:e.clientX,y:e.clientY}, dx=dest.x-start.x, dy=dest.y-start.y;
  const other=[...fingers.values()].find(p=>p!==start);
  if (other) {
    const dist=length(start,other);
    if (dist>2) zoom(length(dest,other)/dist,(dest.x+other.x)/2,(dest.y+other.y)/2);
    studio.pan(-dx/(2*h),dy/(2*h));
  } else if (e.shiftKey || (e.buttons & 6)) {
    studio.pan(-dx/h,dy/h); redraw();
  } else turn(dx*4.35/h,dy*2.64/h);
  fingers.set(e.pointerId,dest);
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])
  canvas.addEventListener(event,e=>fingers.delete(e.pointerId));
canvas.addEventListener('wheel',e=>{
  if (!studio) return;
  e.preventDefault();
  zoom(Math.exp(-clamp(e.deltaY*(e.deltaMode===1?.067:e.ctrlKey?.009:.00155),-.42,.42)),e.clientX,e.clientY);
},{ passive:false });
canvas.addEventListener('dblclick',reset);

items.forEach(item=>item.addEventListener('click',()=>choose(item)));
$('day').onclick = ()=>{ fixedLight = true; lighting(0); };
$('dusk').onclick = ()=>{ fixedLight = true; lighting(1); };
$('in').onclick = ()=>zoom(1.22);
$('out').onclick = ()=>zoom(1/1.22);
$('reset').onclick = reset;
$('motion').onclick = ()=>{paused=!paused; motion();};
$('focus').onclick = focus;
$('expand').onclick = ()=>expand(!ui.classList.contains('expanded'));
window.addEventListener('hashchange',()=>select(location.hash.slice(1)));
window.addEventListener('keydown',e=>{
  if(e.target===species)return;
  if(e.ctrlKey || e.metaKey || e.altKey) return;
  if (/^[1-6]$/.test(e.key)) { choose(items[Number(e.key)-1]); return; }
  if(!studio) return;
  const action={
    ArrowLeft:()=>turn(-.18,0), ArrowRight:()=>turn(.18,0),
    ArrowDown:()=>turn(0,-.09), ArrowUp:()=>turn(0,.09),
    '+':()=>zoom(1.14), '=':()=>zoom(1.14), '-':()=>zoom(1/1.14), '0':reset,
    Escape:()=>expand(false), f:focus,
  }[e.key];
  if(action) {e.preventDefault();action();}
});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){ cancelAnimationFrame(frame);frame=0; }
  else {previous=0;redraw();}
});
canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault();flat('3Dの描画を休止しました。ページを開き直すと再開できます。');
});

try { studio=new Studio(canvas); }
catch { flat('この環境では写真でご覧いただけます。'); }
resize();
select(location.hash.slice(1));
new ResizeObserver(resize).observe(stage);
