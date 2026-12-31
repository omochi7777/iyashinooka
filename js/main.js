// こもれび村: 起動と毎フレームの流れ
import * as THREE from '../vendor/three/three.module.min.js';
import { U, Environment } from './env.js';
import { makeNoise, makeWaves, makeCaustics } from './textures.js';
import { makeMaterials } from './materials.js';
import { Terrain, Meadow } from './terrain.js';
import { World } from './world.js';
import { buildVillage } from './village.js';
import { makeSky, makeClouds, makeFarIslands } from './sky.js';
import { Water } from './water.js';
import { Life, makeSigns } from './life.js';
import { loadWalkers } from './models/walkers.js';
import { Residents } from './residents.js';
import { installCollection } from './models/collection.js';
import { Post } from './post.js';
import { Player } from './player.js';
import { Sound } from './audio.js';
import { SPAWN } from './layout.js';
import { Slow } from './slow.js';
import { CROPS, FISH, DISHES } from './goods.js';
import { smooth, clamp } from './rand.js';

const $ = id => document.getElementById(id);
// 試作の村は通常版と記録・設定・再開位置を分け、外部のセーブには接続しない。
const edition = document.documentElement.dataset.models || new URLSearchParams(location.search).get('models');
const sample = edition === 'sample';
const prefix = sample ? 'komorebi.sample.' : 'komorebi.';
const store = { get(k) { try { return localStorage.getItem(prefix + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(prefix + k, v); } catch { /* 保存できない環境でも遊べる */ } } };
const touch = matchMedia('(pointer: coarse)').matches;

// 画質。スマホは「軽い」、PC は GPU 名から選ぶ。設定からいつでも変えられる
const QUALITY = {
  low:  { dpr: 1.35, msaa: 4, dof: false, ao: 0,  volSteps: 8,  lightDiv: 4, bloomLevels: 5, shadow: 2048, half: 27, follow: true,  shadowEvery: 8, refl: 0.40, grass: 9500,  tile: 19, blades: 4, flowers: 1300, leaves: 0.42, motes: 160, detail: false },
  mid:  { dpr: 1.5,  msaa: 4, dof: true,  ao: 8,  volSteps: 12, lightDiv: 2, bloomLevels: 5, shadow: 4096, half: 53, follow: false, shadowEvery: 4, refl: 0.50, grass: 24000, tile: 27, blades: 5, flowers: 3200, leaves: 0.7,  motes: 300, detail: true },
  high: { dpr: 2,    msaa: 4, dof: true,  ao: 14, volSteps: 20, lightDiv: 2, bloomLevels: 6, shadow: 4096, half: 53, follow: false, shadowEvery: 2, refl: 0.65, grass: 46000, tile: 35, blades: 6, flowers: 6000, leaves: 1.0,  motes: 480, detail: true },
};

const tick = () => new Promise(r => setTimeout(r, 0));
const load = async (p, text) => { $('bar').style.setProperty('--p', p); $('loading').textContent = text; await tick(); };

async function boot(saved = {}) {
  const canvas = $('view');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false }); }
  catch { $('loading').textContent = 'この端末では 3D 表示(WebGL2)が使えないため、村を開けませんでした。別のブラウザでお試しください。'; $('bar').hidden = true; return; }
  const gl = renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'), gpu = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
  const auto = touch ? 'low' : /RTX|Radeon (RX|Pro)|Apple M\d|GeForce|Arc/i.test(gpu) ? 'high' : 'mid';
  const forced = QUALITY[location.hash.slice(1)] ? location.hash.slice(1) : null; // 例: #high
  const qName = forced || (QUALITY[store.get('quality')] ? store.get('quality') : auto), q = QUALITY[qName];

  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.autoClear = true;
  renderer.setClearColor(0x000000, 0); renderer.info.autoReset = false;

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(66, 1, 0.07, 900);
  camera.layers.enableAll();

  await load(0.08, '水と光の模様を織っています');
  U.uNoise.value = makeNoise(); await tick(); U.uWave.value = makeWaves(); await tick(); U.uCaustic.value = makeCaustics(128, touch ? 16 : 24);
  await load(0.25, '島の土をこねています');
  const terrain = new Terrain(), world = new World(terrain), mats = makeMaterials();
  world.preview = sample;
  const collection = installCollection(mats), walkers = loadWalkers();
  if (edition !== 'classic') {
    const { sampleModels } = await import('./models/sample.js');
    world.models = sampleModels(scene, terrain, mats);
  }
  await load(0.38, '家を建てています');
  const vil = buildVillage(scene, world, mats, q);
  await load(0.62, '雲を浮かべています');
  const clouds = makeClouds(scene, mats); vil.cloud = clouds.rain; makeFarIslands(scene, mats); makeSky(scene);
  await load(0.70, '生きものを呼んでいます');
  const life = new Life(scene, world, mats, vil, q);
  terrain.finish(scene);
  world.models?.bakeSunlight(renderer,scene);
  const meadow = new Meadow(scene, { count: q.grass, tile: q.tile, blades: q.blades, flowers: q.flowers, makeLayers: world.models?.meadow });
  const water = new Water(scene, { reflScale: q.refl, detail: q.detail });
  await load(0.80, '看板を書いています');
  try { await Promise.race([document.fonts.load('500 40px "Kiwi Maru"', 'こもれび村ひだまり食堂赤い屋根風車丘石橋荷車家南浜あかやね商店ひなた畑焚き火コーヒー'), new Promise(r => setTimeout(r, 2500))]); } catch { /* 代替書体で描く */ }
  makeSigns(scene, vil.signs);

  const env = new Environment(scene, q.shadow, q.half, q.follow), post = new Post(renderer, q);
  const player = new Player(world, canvas, stickUI()), sound = new Sound();
  env.hour = saved.hour ?? (sample ? world.models.hour : env.hour);
  player.spawn(saved.x !== undefined ? saved : (sample ? world.models.spawn : SPAWN));
  await load(0.85, '家具をならべています');
  await collection;
  world.fire = vil.fire; const slow = new Slow({ scene, world, mats, vil, player, sound, water, post, store, clock: env, view: { camera, renderer, env, resize: () => resize() } });
  slow.residents = new Residents(slow, await walkers);
  if(!sample && saved.x===undefined && slow.residents.calendar.day===1 && world.free(2.6,15.97,terrain.height(2.6,15.97)))
    player.spawn({x:2.6,z:15.97,yaw:.19,pitch:-.184});
  slow.goods.shoot(renderer, scene, env, [...Object.keys(CROPS), ...Object.keys(FISH), ...Object.keys(DISHES), 'cup']); slow.load();

  // ---- 画面サイズと、重いときの自動調整 ----
  let scale = 1, W = 0, H = 0;
  const resize = () => {
    const w = innerWidth || 1, h = innerHeight || 1, pr = Math.min(devicePixelRatio || 1, q.dpr) * scale;
    camera.aspect = w / h; camera.fov = w < h ? 76 : 64; camera.updateProjectionMatrix();
    renderer.setPixelRatio(1); renderer.setSize(Math.max(1, Math.round(w * pr)), Math.max(1, Math.round(h * pr)), false);
    W = renderer.domElement.width; H = renderer.domElement.height; post.setSize(W, H); water.setSize(W, H);
  };
  addEventListener('resize', resize); resize();

  await load(0.9, '朝露をのせています');
  // シェーダーを先にコンパイルしておき、歩き出しの引っかかりをなくす
  env.update(player.pos); renderer.shadowMap.needsUpdate = true;
  try { await Promise.race([renderer.compileAsync(scene, camera), new Promise(r => setTimeout(r, 15000))]); } catch { /* 初回描画時にコンパイルされる */ }

  // ---- 進行 ----
  const st = { started: false, intro: 0, flow: store.get('flow') !== '0', target: null, place: '', t: 0, frame: 0, paused: false, saver: 0 };
  life.onDrop = (x, z) => sound.drop(x, z, player);
  player.onStep = (k, v) => { sound.footstep(k, v); if (k === 'water') water.ripple(player.pos.x, player.pos.z, 0.9); };

  const goal = { p: new THREE.Vector3(), q: new THREE.Quaternion() }, tour = { p: new THREE.Vector3(), q: new THREE.Quaternion() }, look = new THREE.Matrix4();
  const tourCam = t => { const a = Math.sin(t * 0.05) * 0.38 + 0.12; tour.p.set(Math.sin(a) * 21 - 1.5, 4.6 + Math.sin(t * 0.09) * 0.7, Math.cos(a) * 19.5 + 1); look.lookAt(tour.p, new THREE.Vector3(-1.5, 2.2, -8), camera.up); tour.q.setFromRotationMatrix(look); };

  const step = dt => {
    const h0 = env.hour; st.t += dt; st.frame++; U.uTime.value = st.t;
    if (st.target !== null) { // 選んだ時刻へ、必ず未来方向になめらかに進む
      const d = ((st.target - env.hour) % 24 + 24) % 24; if (d < 0.015 || d > 23.985) { env.hour = st.target; st.target = null; } else env.hour = (env.hour + Math.min(d, Math.max(0.12, d * 1.1, 0) * dt * 1.6 + 0.12 * dt)) % 24;
    } else if (st.flow && st.started) env.hour = (env.hour + dt / 75) % 24;
    // 朝6時が一日の境目。時刻スライダーや見本めぐりでは日付を送らない。
    if (st.started && !slow.home.nap && h0 < 6 && env.hour >= 6 && env.hour-h0 < 12) slow.residents.nextDay();
    let dh = (env.hour - h0 + 24) % 24; if (dh > 12) dh = 0; if (!st.flow && st.target === null) dh = dt / 75; // 時間を止めていても、畑は育つ
    clouds.update(st.t);
    player.update(dt, camera);
    if (st.intro < 1) {
      goal.p.copy(camera.position); goal.q.copy(camera.quaternion); tourCam(st.t);
      if (st.started) st.intro = Math.min(1, st.intro + dt / (player.calm ? 0.4 : 3.2));
      const k = smooth(0, 1, st.intro); camera.position.lerpVectors(tour.p, goal.p, k); camera.quaternion.slerpQuaternions(tour.q, goal.q, k);
    }
    if (slow.deco.on) slow.deco.view(dt); camera.updateMatrixWorld();
    world.models?.update(st.t, player.pos);
    life.update(dt, st.t, player, water); if (st.started) slow.update(dt, st.t, camera, dh);
    const e = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
    meadow.update(st.intro < 1 ? camera.position : player.pos, e.y);
    env.indoor(slow.home.inside ? slow.home.center : null); const moved = env.update(player.pos); if (moved || st.frame % q.shadowEvery === 0 || st.frame < 3) renderer.shadowMap.needsUpdate = true; // 描いたあと three が false に戻す
  };
  const draw = dt => {
    renderer.info.reset();
    if (!slow.deco.on) water.renderReflection(renderer, scene, camera, env.sun.shadow); // 箱庭には水面がない
    U.uShadowMap.value = env.sun.shadow.map?.texture || null; U.uShadowMat.value = env.sun.shadow.matrix;
    renderer.setRenderTarget(post.scene); renderer.render(scene, camera);
    post.render(camera, env.exposure * slow.home.expo, dt);
  };

  step(0.016); draw(0.016); step(0.016); draw(0.016);
  await load(1, 'できました');

  let last = performance.now(), acc = 0, cnt = 0, uiT = 0;
  const loop = now => {
    requestAnimationFrame(loop);
    const raw = (now - last) / 1000; last = now; if (st.paused) return;
    const dt = Math.min(raw, 0.05); step(dt); draw(dt);
    // 40 フレームごとに様子を見て、重ければ解像度、ボケ、草の量の順に下げる
    if (raw < 1.5) { acc += raw; cnt++; }
    if (cnt >= 40 || (acc > 3 && cnt > 5)) {
      const ms = acc / cnt * 1000; acc = cnt = 0;
      if (ms > 25 && scale > 0.55) { scale = Math.max(0.55, scale * (ms > 45 ? 0.75 : 0.88)); resize(); }
      else if (ms > 34 && st.saver < 2) { st.saver++; if (st.saver === 1) { post.dofOn = false; $('blur').checked = false; } else for (const m of meadow.layers) m.geometry.instanceCount = Math.floor(m.geometry.instanceCount * 0.5); }
      else if (ms < 11 && scale < 1) { scale = Math.min(1, scale * 1.06); resize(); }
    }
    if ((uiT += dt) > 0.2) { uiT = 0; ui.refresh(); sound.update(player, env.hour, U.uLamp.value); }
  };

  const ui = buildUI({ st, env, player, sound, post, world, q, qName, store, slow });
  if (sample) world.models.tour({slow, player, st, env});
  requestAnimationFrame(loop);
  document.body.classList.add('ready');
  if (saved.started) ui.start(true);

  if (!sample) window.claude?.hot?.snapshot?.(() => ({ x: player.pos.x, y: player.pos.y, z: player.pos.z, yaw: player.yaw, pitch: player.pitch, hour: env.hour, started: st.started }));
  window.komorebi = { slow, st, env, player, camera, scene, renderer, post, water, step, draw, U, q, THREE }; // 開発・確認用
}

/** スマホ用の移動スティック */
function stickUI() {
  const s = $('stick'), n = s.firstElementChild;
  return { show(x, y) { s.style.left = x + 'px'; s.style.top = y + 'px'; s.classList.add('on'); }, set(x, y) { n.style.transform = `translate(${x}px,${y}px)`; }, hide() { s.classList.remove('on'); n.style.transform = ''; } };
}

function buildUI({ st, env, player, sound, post, world, q, qName, store, slow }) {
  const root = document.body, fmt = h => `${Math.floor(h)}:${String(Math.floor(h % 1 * 60)).padStart(2, '0')}`;
  const start = quick => {
    if (st.started) return; st.started = true; slow.residents.save(); if (quick) st.intro = 1; root.classList.add('playing'); $('title').inert = true; $('hud').inert = false; player.enabled = true; sound.start(); $('view').focus({ preventScroll: true });
    setTimeout(() => $('hint').classList.add('off'), 12000); setTimeout(() => { if (!slow.tips.fire && !slow.mode) slow.say('赤い屋根の家のとなりの畑で、トマトが食べごろです'); }, quick ? 1500 : 13000);
  };
  $('start').onclick = () => start(false);
  const panel = $('panel'), menu = $('menu');
  const toggle = v => { panel.hidden = !v; menu.setAttribute('aria-expanded', v); if (v) { document.exitPointerLock?.(); if (!$('sheet').hidden) slow.close(); } };
  menu.onclick = () => toggle(panel.hidden); $('close').onclick = () => { toggle(false); menu.focus(); };
  $('view').addEventListener('pointerdown', () => toggle(false));
  addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) toggle(false); if (e.code === 'KeyT' && st.started) menu.click(); if (e.code === 'KeyM' && st.started) $('mute').click(); });

  // 時刻
  const range = $('hour');
  range.oninput = () => { st.target = null; env.hour = Number(range.value) % 24; show(); };
  for (const b of document.querySelectorAll('[data-hour]')) b.onclick = () => { st.target = Number(b.dataset.hour); };
  $('flow').checked = st.flow; $('flow').onchange = e => { st.flow = e.target.checked; store.set('flow', st.flow ? '1' : '0'); };
  const show = () => { $('clock').textContent = fmt(env.hour); range.setAttribute('aria-valuetext', fmt(env.hour)); };

  // 音・ボケ・画質
  const mute = $('mute'); sound.on = store.get('sound') !== '0';
  const paint = () => { mute.setAttribute('aria-pressed', sound.on); mute.setAttribute('aria-label', sound.on ? '音を消す' : '音を出す'); }; paint();
  mute.onclick = () => { sound.setOn(!sound.on); store.set('sound', sound.on ? '1' : '0'); paint(); };
  for (const slider of document.querySelectorAll('#audioMix input')) {
    const name=slider.dataset.level, key='volume.'+name;
    slider.value=store.get(key)??String(sound.levels[name]);
    const apply=()=>{
      sound.setLevel(name,slider.valueAsNumber);
      slider.nextElementSibling.value=slider.value;
    };
    apply();
    slider.oninput=apply;
    slider.onchange=()=>store.set(key,slider.value);
  }
  const bl = $('blur'); if (!post.dof) bl.closest('label').hidden = true; post.dofOn = !!post.dof && (store.get('blur') ?? (world.models ? '0' : '1')) === '1'; bl.checked = post.dofOn; bl.onchange = () => { post.dofOn = bl.checked; store.set('blur', bl.checked ? '1' : '0'); };
  for (const r of document.querySelectorAll('[name=quality]')) { r.checked = r.value === qName; r.onchange = () => { slow.flush(); store.set('quality', r.value); try { sessionStorage.setItem(prefix + 'resume', JSON.stringify({ x: player.pos.x, y: player.pos.y, z: player.pos.z, yaw: player.yaw, pitch: player.pitch, hour: env.hour, started: true })); } catch { /* 続きからにならないだけ */ } location.hash = store.get('quality') === r.value ? '' : r.value; location.reload(); }; } // 保存できない環境では # で引き継ぐ

  player.onSit = v => root.classList.toggle('sitting', v);
  let timer;
  const toast = n => { $('place').textContent = n; $('place').classList.add('on'); clearTimeout(timer); timer = setTimeout(() => $('place').classList.remove('on'), 3600); };
  document.addEventListener('visibilitychange', () => { st.paused = document.hidden; if (sound.c) document.hidden ? sound.c.suspend() : sound.c.resume(); });
  return {
    start,
    refresh() {
      if (!range.matches(':active')) range.value = env.hour; show();
      if (!st.started) return;
      let near = '', nd = 1e9; for (const p of world.places) { const d = Math.hypot(p.x - player.pos.x, p.z - player.pos.z) / p.r; if (d < 1 && d < nd) { nd = d; near = p.name; } }
      if (near && near !== st.place) { st.place = near; toast(near); }
    },
  };
}

const begin = d => {
  let s = d && d.x !== undefined ? d : null;
  try { const r = sessionStorage.getItem(prefix + 'resume'); if (r) { s ||= JSON.parse(r); sessionStorage.removeItem(prefix + 'resume'); } } catch { /* 最初から */ }
  boot(s || {}).catch(e => { console.error(e); $('loading').textContent = '村を作る途中で問題が起きました。ページを読み込み直してください。'; });
};
const hot = !sample && window.claude?.hot; hot?.ready ? hot.ready(begin) : begin(hot?.data);
