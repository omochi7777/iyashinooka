// 作業の音。粒の衝突や気泡ごとに強さ・時刻・共鳴を変え、録音なしで作る。
// 持続音だけを初回に合成して再利用。音の粒ごとにノードやタイマーは作らない。
import { rng, clamp } from './rand.js';

const RATE = 24000, TAU = 2 * Math.PI;
const cutoff = f => 1 - Math.exp(-TAU * f / RATE);

class Clip {
  constructor(r, seconds) {
    this.r = r;
    this.samples = new Float32Array(Math.ceil(seconds * RATE));
  }

  // 弾かれた一つの振動モード。立ち上がりは短く、後半は指数的に減衰。
  ping(at, duration, f, amp, end = f, attack = .001) {
    const data = this.samples, start = Math.round(at * RATE);
    const len = Math.round(duration * RATE), rise = 1 / (attack * RATE);
    const fall = Math.exp(-6 / len), df = TAU * (end - f) / (RATE * len);
    let phase = 0, freq = f * TAU / RATE;
    for (let j = 0; j < len && start+j < data.length; j++) {
      data[start+j] += Math.sin(phase) * amp * Math.min(1, j * rise);
      phase += freq;
      freq += df;
      amp *= fall;
    }
  }

  // 粉のこすれや空気の音。上下の帯域と、立ち上がり・余韻を指定。
  brush(at, duration, low, high, amp, attack = .005, release = duration * .8) {
    const data = this.samples, start = Math.round(at * RATE), r = this.r;
    const len = Math.round(duration * RATE), rise = 1 / (attack * RATE), tail = 1 / (release * RATE);
    const a = cutoff(high), b = cutoff(low), c = cutoff(1.35 * high);
    let top = 0, bottom = 0, y = 0;
    for (let j = 0; j < len && start+j < data.length; j++) {
      top += a * (r()*2 - 1 - top);
      bottom += b * (top - bottom);
      y += c * (top - bottom - y);
      data[start+j] += y * amp * Math.min(1, j * rise, (len-j)*tail);
    }
  }

  bubble(t, f, a) {
    // 水滴の下に閉じ込められた泡。小さな泡ほど早く消える。
    const d = this.r.range(19, 34) / f;
    this.ping(t, d, f, a, f*this.r.range(1.17,1.79));
    this.brush(t, d*.64, f*.52, f*2.1, a*.53, .0006);
  }

  // 箱や器の固有音。短い音も、その表面に当たってから数ミリ秒だけ響く。
  resonate(f, ms, level) {
    const d=this.samples, r=Math.exp(-1000/(ms*RATE));
    const c=2*r*Math.cos(TAU*f/RATE), k=(1-r*r)*.5;
    let a=0,b=0,last=0,prev=0;
    for (let j=0;j<d.length;j++) {
      const y=k*(d[j]-prev)+c*a-r*r*b;
      prev=last;last=d[j];
      b=a;a=y;
      d[j]+=level*y;
    }
  }

  render(context, rms, seam = 0) {
    const x = this.samples, n = x.length - Math.round(seam * RATE);
    const b = context.createBuffer(1, n, RATE), d = b.getChannelData(0);
    let dc=0, energy=0;
    for (let i=0;i<x.length;i++) {
      dc += .009*(x[i]-dc);
      x[i] -= dc;
      if (i>=n) {
        const t=(i-n)/(x.length-n);
        x[i-n] = x[i-n]*t + x[i]*(1-t);
      }
    }
    for(let i=0;i<n;i++) energy += x[i]*x[i];
    const gain = rms / Math.sqrt(energy/n + 1e-10);
    for(let i=0;i<n;i++) {
      const v=x[i]*gain;
      const release=seam?1:Math.min(1,(n-i)/180);
      d[i] = release*v / Math.sqrt(1+v*v*17);
    }
    return b;
  }
}

// 一回転は画面のハンドルと同じ 2π / 6.2 秒。粗い豆が砕ける間に細かい歯がかすれる。
function mill(s, length) {
  const r=s.r, period=TAU/6.2;
  s.brush(0,length,106,675,.34,.003,.003);
  for(let t=0;t<length;t+=period/17) {
    const phase=t*6.2, force=(.73+.15*Math.sin(phase)+.31*Math.sin(phase*2-.4))*r.range(.7,1.19);
    s.brush(t,.085,388,r.range(980,1600),force,.011);
    s.brush(t,.06,171,620,1.53*force,.003);
    s.ping(t,.047,r.range(189,312),force*.148,180);
    const grains=Math.floor(r.range(3,8));
    for(let i=0;i<grains;i++) {
      const a=t+r()*.059, f=r.range(638,1730);
      s.brush(a,r.range(.009,.036),f*.4,3380,force*r.range(.1,.46),.0008);
      s.ping(a,.024,f*.75,force*r.range(.17,.33),f*.42);
    }
  }
  for(let t=.05;t<length;t+=period) {
    s.brush(t,.23,375,1014,.61,.064);
    s.ping(t,.13,364,.51,355);
    s.ping(t+.016,.117,1060,.31,1041);
    s.ping(t+.384,.12,843,.081,1168,.018);
    wood(s,t+.435,308,.202);
    wood(s,t+.881,386,.18);
    s.ping(t+.894,.102,1222,.31);
  }
  s.resonate(348,3.8,2.1);
  s.resonate(826,2.1,1.3);
}

// 注ぎながら当たり所が変わる水流と、広い鍋の底から湧く泡。
function pour(s,length) {
  const r=s.r;
  s.brush(0,length,720,2580,.37,.003,.003);
  s.brush(0,length,125,794,.68,.003,.003);
  for(let t=0;t<length;t+=r.range(.046,.24)) {
    s.brush(t,r.range(.1,.3),382,r.range(1550,3120),r.range(.14,.43),.042);
    s.ping(t,.138,r.range(385,495),.12,526,.01);
  }
  for(let t=0;t<length;t+=r.range(.001,.012))
    s.bubble(t,r.range(530,2120),r.range(.045,.41));
  for(let t=.038;t<length;t+=r.range(.056,.21))
    s.bubble(t,r.range(362,572),r.range(.18,.45));
  s.resonate(774,3,2.9);
  s.resonate(1270,1.54,1.06);
}
function simmer(s,length) {
  const r=s.r;
  s.brush(0,length,97,580,.49,.005,.005);
  s.brush(0,length,500,1920,.20,.005,.005);
  for(let t=.008;t<length;t+=r.range(.039,.161)) {
    const f=r.range(190,564), a=r.range(.17,.64);
    s.bubble(t,f,a);
    s.brush(t,.075,213,1130,a,.003);
    for(let j=0;j<7;j++) s.bubble(t+r()*.136,r.range(390,1430),a*r.range(.13,.62));
  }
  s.resonate(219,4.3,.82);
}

function crackle(s,length,flame) {
  const r=s.r;
  if(flame){
    s.brush(0,length,53,410,1.08,.009,.009);
    s.brush(0,length,302,1070,.32,.009,.009);
    for(let t=0;t<length;t+=r.range(.18,.69))
      s.brush(t,r.range(.28,.85),71,560,r.range(.29,1.12),.19);
  } else {
    s.brush(0,length,1200,4150,.20,.005,.005);
    s.brush(0,length,372,1460,.24,.005,.005);
  }
  for(let t=.011;t<length;t+=flame?r.range(.052,.4):r.range(.002,.035)) {
    const bright=r.range(870,2500), a=flame?r.range(.15,1.28):r.range(.04,.66);
    s.brush(t,r.range(.004,.021),bright*.48,bright*2.7,a,.00045);
    s.ping(t,.016,bright*.62,a*.51,bright*.39,.0004);
    if (flame) {
      s.ping(t,.052,bright*.21,a*.48,156);
      for(let j=0;j<7;j++) s.brush(t+r()*.12,r.range(.007,.032),532,2380,a*r.range(.1,.61),.001);
    } else s.brush(t,.044,1900,6000,a*.48,.005);
  }
}

// 作る関数、秒数、平均振幅、定位
const BEDS = {
  grind: [mill, TAU/6.2*3, .018,-.32],
  pour: [pour, 4.6, .017, .04],
  bubble: [simmer, 4.3, .017,0],
  sizzle: [(s,d)=>crackle(s,d,false), 3.9, .012,0],
  fire: [(s,d)=>crackle(s,d,true), 6.17, .008,0],
};

// 素材ごとの響き。弾む時間の短い木、少し長い陶器や金具。
function wood(s,t,f,a) {
  s.ping(t,.137,f,a,f*.94);
  s.ping(t,.087,f*2.68,a*.51);
  s.ping(t,.052,f*4.83,a*.31);
  s.brush(t,.055,184,2490,a*1.35,.001);
}
function china(s,t,f,a) {
  s.ping(t,.36,f,a);
  s.ping(t,.264,f*1.62,a*.37);
  s.ping(t,.097,f*2.39,a*.21);
  s.brush(t,.026,890,3800,a*1.62,.001);
}

function grounds(s) {
  // 小引き出しを払う二度の音、紙の上へ落ちる粉。
  wood(s,0,330,.27);
  wood(s,.092,404,.21);
  s.brush(.041,.29,500,2160,.52,.093);
  for(let i=0;i<64;i++) s.brush(s.r.range(.105,.31),.017,1350,s.r.range(2600,4440),s.r.range(.08,.32),.002);
  s.brush(.24,.16,790,3360,.11,.012);
  s.resonate(564,2.6,1.5);
}
function kettleDown(s) {
  wood(s,.003,189,.64);
  s.ping(.022,.16,361,.22);
  china(s,.006,828,.21);
  china(s,.024,1534,.062);
  s.brush(.014,.19,139,684,.42);
}
function fillCup(s,milk) {
  const r=s.r, base=milk?314:425;
  s.brush(.022,.60,244,milk?1170:1870,.48,.044,.2);
  for(let t=.038;t<.576;t+=r.range(.003,.021)) {
    const f=base*(1+1.56*t*t);
    s.ping(t,.098,f*r.range(.93,1.07),.079,f*1.12,.005);
    s.bubble(t,r.range(f,f*2.9),r.range(.067,.33));
  }
  if(milk) {
    s.brush(.258,.39,1522,4050,.14,.12);
    for(let i=0;i<48;i++)s.brush(r.range(.27,.646),.021,1170,3820,.14,.001);
  }
  s.bubble(.632,base*1.5,.22);
  china(s,.685,milk?1177:1348,.095);
}
function sip(s) {
  s.brush(.015,.27,435,1470,.57,.064,.12);
  s.brush(.066,.28,1300,3020,.17,.14,.083);
  for(let i=0;i<25;i++)s.bubble(s.r.range(.071,.307),s.r.range(451,1510),s.r.range(.075,.217));
  s.brush(.392,.157,94,480,.38,.024);
  s.ping(.42,.139,249,.142,135,.019);
  s.brush(.52,.22,364,1280,.105,.084);
  s.resonate(533,2.88,1.32);
}
function chop(s) {
  const r=s.r;
  // 刃先、皮の裂ける音、まな板の順に少しずらす
  s.brush(0,.046,640,3320,.7,.002);
  for(let i=0;i<11;i++)s.brush(r.range(.002,.036),.012,r.range(450,1470),4210,r.range(.16,.58),.0008);
  const strike=r.range(.012,.024);
  wood(s,strike,r.range(157,203),.98);
  s.ping(strike+.004,.105,1966,.081,1916);
  wood(s,r.range(.045,.071),r.range(317,492),r.range(.12,.33));
  s.brush(.072,.068,620,2205,.17,.009);
  s.resonate(249,5.5,1.8);
}
function stir(s) {
  const r=s.r;
  s.brush(0,.27,136,721,.63,.094,.123);
  s.brush(.037,.17,476,1540,.35,.071);
  for(let i=0;i<8;i++)s.bubble(r.range(.06,.216),r.range(229,890),r.range(.044,.216));
  if(r()<.72) {
    wood(s,.133,r.range(320,398),.25);
    china(s,.135,r.range(919,1226),.092);
  }
  s.resonate(669,3,.98);
}
function whisk(s) {
  // 陶器の内側を細いワイヤーがなぞり、泡が小さくはじける。
  const r=s.r;
  s.brush(0,.345,197,890,.44,.093,.21);
  for(let i=0;i<7;i++) {
    const t=r.range(.068,.201);
    s.brush(t,.085,870,3060,.103,.037);
    s.bubble(t,r.range(376,840),r.range(.026,.117));
  }
  if(r()<.73) {
    china(s,.089,r.range(974,1067),.091);
    s.ping(.119,.193,2126,.039);
  }
  s.resonate(482,1.9,.83);
}
function sizzle(s) {
  s.brush(0,.21,311,1058,.66,.009);
  s.brush(.003,.58,1150,4400,.41,.028,.5);
  for(let i=0;i<59;i++)s.brush(.01+s.r()**2*.46,s.r.range(.01,.043),790,3710,s.r.range(.11,.52),.001);
}
function munch(s) {
  for(let i=0;i<3;i++) {
    const t=.493+i*.158+s.r()*.024;
    s.brush(t,.105,235,1030,.94,.019);
    for(let j=0;j<9;j++)s.brush(t+s.r()*.058,.017,655,2740,s.r.range(.26,.89),.001);
    s.ping(t,.078,s.r.range(193,236),.29,143);
  }
}

function dig(s) {
  wood(s,.005,153,.8);
  s.brush(.004,.188,151,745,2,.009);
  s.brush(.059,.227,383,1770,.74,.019);
  for(let i=0;i<26;i++)s.brush(s.r.range(.025,.263),s.r.range(.011,.042),372,2920,s.r.range(.11,.71),.002);
}
function sow(s) {
  s.brush(0,.124,684,1910,.47,.038);
  for(let i=0;i<14;i++){
    const t=s.r.range(.035,.344),f=s.r.range(710,2010);
    s.brush(t,.019,562,3690,.76,.002);
    s.ping(t,.031,f,.21,f*.81);
  }
}
function water(s) {
  // じょうろを傾けるのが 0.46 秒後。土に届くまでの落下時間も含める
  s.brush(.397,.31,120,814,.42,.104);
  china(s,.418,738,.14);
  s.brush(.465,1.44,1238,3220,.255,.162,.159);
  s.brush(.817,1.32,244,1041,.35,.086,.138);
  for(let t=.53;t<2.09;t+=s.r.range(.001,.016)) {
    s.brush(t,.042,722,s.r.range(2016,4098),s.r.range(.056,.33),.002);
    if(t>.82) s.bubble(t,s.r.range(472,1580),s.r.range(.038,.166));
  }
  s.bubble(2.14,635,.26);
}
function plop(s) {
  s.brush(0,.123,211,1122,.68,.003);
  s.bubble(.009,s.r.range(295,424),.72);
  s.bubble(.049,s.r.range(558,739),.41);
  s.brush(.027,.157,655,2727,.21);
}
function splash(s) {
  s.brush(.004,.37,102,767,1.06,.014);
  s.brush(.042,.53,471,2615,.6,.084);
  for(let i=0;i<54;i++) s.bubble(s.r.range(.024,.592),s.r.range(187,1547),s.r.range(.045,.289));
  s.bubble(.648,493,.29);
}

// 秒数、平均振幅、鳴らし方、画面上の左右。得点・お知らせの音は Sound が担当。
const CUES = {
  grounds: [.425,.010,grounds,-.18],
  kettleDown: [.396,.009,kettleDown,.29],
  pourcup: [1.051,.016,s=>fillCup(s,false),.15],
  milk: [1.051,.016,s=>fillCup(s,true),.15],
  sip: [.765,.008,sip],
  chop: [.173,.019,chop],
  axe: [.316,.022,s=>{
    wood(s,.003,s.r.range(117,144),1);
    s.brush(.009,.09,260,2850,.59,.004);
    wood(s,.032,305,.22);
  }],
  timber: [.718,.018,s=>{
    s.brush(0,.64,160,1650,.55,.18);
    wood(s,.021,86,.87);
    for(let j=0;j<6;j++)wood(s,.11+j*.064,s.r.range(171,460),.24-j*.026);
  }],
  saw: [.25,.013,s=>{
    s.brush(.001,.23,340,3250,.6,.05);
    for(let j=0;j<13;j++)s.brush(.012+j*.015,.012,530,2120,.22,.002);
  }],
  peg: [.206,.016,s=>{wood(s,.001,247,.85);wood(s,.021,491,.34);}],
  whisk: [.469,.009,whisk],
  stir: [.506,.009,stir],
  sizzle: [.594,.009,sizzle],
  munch: [1,.012,munch],
  dig: [.307,.021,dig],
  sow: [.394,.013,sow],
  water: [2.26,.016,water,.081],
  plop: [.216,.022,plop],
  nib: [.097,.017,s=>{s.bubble(0,552,.41); s.bubble(.049,724,.22);}],
  bite: [.42,.024,s=>{
    for(let i=0;i<3;i++) {
      s.brush(i*.129,.105,257,1584,.68);
      s.bubble(i*.129,430+i*48,.8);
      s.bubble(i*.129+.029,867+i*65,.37);
    }
  }],
  splash: [.765,.027,splash],
  swish: [.31,.015,s=>{s.brush(0,.267,291,1015,.76,.13); s.brush(.064,.221,712,2865,.48,.078);}],
  drip: [.32,.005,s=>{s.bubble(.043,s.r.range(573,804),.36);s.bubble(.20,s.r.range(659,975),.21);}],
  put: [.24,.015,s=>{wood(s,0,s.r.range(167,230),.71); wood(s,.037,375,.226);}],
  lift: [.139,.012,s=>{s.brush(.002,.102,280,1390,.57,.05); wood(s,.037,419,.19);}],
  page: [.229,.011,s=>{
    s.brush(0,.158,403,2607,.35,.053);
    s.brush(.073,.149,304,1344,.59,.052);
    for(let j=0;j<4;j++)s.brush(.098+j*.013,.022,572,1960,.23,.002);
  }],
  click: [.105,.010,s=>{wood(s,0,674,.46); s.ping(.015,.086,1287,.22);}],
  door: [.5,.015,s=>{
    wood(s,.009,149,.47);
    s.brush(.02,.401,188,804,.47,.092);
    s.ping(.036,.445,329,.24,196,.064);
    s.ping(.067,.327,662,.095,373,.046);
  }],
  latch: [.203,.017,s=>{wood(s,0,392,.42); wood(s,.044,148,.81); s.ping(.026,.119,1410,.21);}],
  match: [.58,.014,s=>{
    s.brush(0,.126,1284,4688,.47,.017);
    s.brush(.078,.346,140,780,.61,.072);
    s.brush(.089,.44,753,2113,.194,.058);
  }],
};

export class Foley {
  constructor(sound) {
    this.sound = sound;
    this.c = sound.c;
    this.r = rng(Date.now() ^ 0xb7a4);
    this.cache = new Map();
    this.active = new Map();
    this.shots = new Set();
    this.last = new Map();
    this.bus = this.c.createGain();
    this.bus.connect(sound.actions);
    if (sound.actionRev) {
      const send = this.c.createGain();
      send.gain.value = .115;
      this.bus.connect(send).connect(sound.actionRev);
    }
  }
  voice(buffer, pan, out = this.bus) {
    const c=this.c, src=c.createBufferSource(), g=c.createGain();
    src.buffer=buffer;
    src.connect(g);
    const p=c.createStereoPanner?.();
    if(p) {
      p.pan.value=pan;
      g.connect(p).connect(out);
    } else g.connect(out);
    src.onended=()=>{
      this.shots.delete(src);
      src.disconnect();g.disconnect();p?.disconnect();
    };
    return {src,g};
  }
  loop(name, v) {
    const def=BEDS[name];
    if (!def) return false;
    const [make,duration,rms,pan]=def;
    let l=this.active.get(name);
    v=this.sound.on?clamp(v):0;
    if (v<.008) {
      if(l) {
        const t=this.c.currentTime;
        l.g.gain.setTargetAtTime(0,t,.025);
        l.src.stop(t+.17);
        this.active.delete(name);
        if(name==='pour'&&this.sound.on&&t-l.start>.14)this.fx('drip');
      }
      return true;
    }
    if(!l) {
      if(!this.cache.has(name)) {
        const clip=new Clip(this.r,duration+.16);
        make(clip,duration+.16);
        this.cache.set(name,clip.render(this.c,rms,.16));
      }
      l=this.voice(this.cache.get(name),pan,name==='fire'?this.sound.nature:this.bus);
      this.active.set(name,l);
      l.start=this.c.currentTime;
      l.g.gain.value=0;
      l.src.loop=true;
      l.src.start(0,this.r()*duration);
      l.value=-1;
    }
    if(Math.abs(v-l.value)>.015) {
      const t=this.c.currentTime;
      l.value=v;
      l.g.gain.setTargetAtTime(v,t,name==='fire' ? .15 : .024);
      if(name==='grind'||name==='bubble')l.src.playbackRate.setTargetAtTime(name==='grind'?Math.max(.45,v):.78+.22*v,t,.028);
    }
    return true;
  }
  stop() {
    for (const name of this.active.keys()) this.loop(name,0);
    for (const src of this.shots) src.stop(this.c.currentTime+.06);
    this.shots.clear();
  }
  fx(name,k=1) {
    const def=CUES[name];
    if(!def) return false;
    if(!this.sound.on||k<=0)return true;
    const [duration,rms,make,pan=0]=def, now=this.c.currentTime;
    if(now-(this.last.get(name)??-1)<.031)return true;
    this.last.set(name,now);
    const clip=new Clip(this.r,duration);
    make(clip);
    const {src,g}=this.voice(clip.render(this.c,rms),pan+this.r.range(-.065,.065));
    g.gain.value=clamp(k,0,1.15)*this.r.range(.9,1.05);
    src.playbackRate.value=this.r.range(.95,1.04);
    this.shots.add(src);
    src.start();
    return true;
  }
}
