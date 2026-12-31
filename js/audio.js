// こもれび村の音。既存の Web Audio と同じく、音色も残響も端末内で生成する。
import { rng, clamp } from './rand.js';
import { Ambience } from './ambience.js';
import { Foley } from './foley.js';

const SCALE = [0, 2, 4, 7, 9]; // 同じ五音を雨粒や料理の合図にも使う
const pitch = i => 293.66 * 2 ** (Math.floor(i / 5) + SCALE[(i % 5 + 5) % 5] / 12);
const volume = .78;

function noiseBuffer(c) {
  const len = Math.round(c.sampleRate * 5.4), b = c.createBuffer(1, len, c.sampleRate);
  const d = b.getChannelData(0), overlap = Math.round(c.sampleRate * .12);
  // 後端に続く分まで生成し、先端に重ねる。ループの境目でも風が途切れない。
  const damp = 1 - Math.exp(-1480 / c.sampleRate);
  let low = 0;
  for (let i = 0; i < len + overlap; i++) {
    const white = Math.random() * 2 - 1;
    low += (white - low) * damp;
    const v = low * 2.5 + white * .14;
    if (i < len) d[i] = v;
    else {
      const j = i - len, phase = (j / overlap) * Math.PI / 2;
      d[j] = d[j] * Math.sin(phase) + v * Math.cos(phase);
    }
  }
  return b;
}

// 屋外は柔らかな長い余韻、木造の家では壁に当たってすぐ返ってくる反射音。
function reverb(c, bus, out, seconds, delay) {
  const conv = c.createConvolver(), level = c.createGain();
  const ir = c.createBuffer(2, Math.round(c.sampleRate * seconds), c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = ir.getChannelData(ch);
    const start = Math.round(c.sampleRate * (delay + ch * .002));
    let prev = 0;
    for (let i = start; i < data.length; i++) {
      const u = (i - start) / (data.length - start);
      prev += ((Math.random() * 2 - 1) - prev) * (.34 - u * .25);
      data[i] = prev * (1-u) ** 4;
    }
  }
  conv.buffer = ir;
  level.gain.value = 0;
  bus.connect(conv).connect(level).connect(out);
  return level.gain;
}

function panTo(c, out, pan) {
  const p = c.createStereoPanner?.() ?? c.createGain();
  if (p.pan) p.pan.value = clamp(pan, -.92, .92);
  p.connect(out);
  return p;
}

export class Sound {
  constructor() {
    this.on = true;
    this.levels = { music:80, nature:80, action:80 };
    this.groups = {};
    this.inside = 0;
    this.r = rng(Date.now() ^ 0x6eca);
    this.left = 1;
    this.nextNote = .58;
    this.step = 4;
    this.remaining = 0;
  }

  // 初期値の80を基準に少しだけ増幅できる。大きく動かしても音が途切れない。
  setLevel(name, value) {
    if (!Object.hasOwn(this.levels,name) || !Number.isFinite(value)) return;
    const v = this.levels[name] = clamp(value,0,100);
    const nodes = this.groups[name];
    if (nodes) for (const node of nodes) node.gain.setTargetAtTime(v/80,this.c.currentTime,.038);
  }

  start() {
    if (this.c) { this.c.resume?.(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = this.c = new AC(), m = this.master = c.createGain();
    const guard = c.createDynamicsCompressor();
    guard.threshold.value = -10;
    guard.knee.value = 8;
    guard.ratio.value = 5;
    guard.release.value = .18;
    m.gain.value = 0;
    m.connect(guard).connect(c.destination);
    this.noise = noiseBuffer(c);
    this.rev = c.createGain();
    this.field = reverb(c, this.rev, m, 2.18, .046);
    this.room = reverb(c, this.rev, m, .49, .011);
    // 残響にも同じ音量を適用する。焚き火は環境音、料理の合図は操作音。
    const group=(name,target)=>{
      const node=c.createGain();
      node.gain.value=this.levels[name]/80;
      node.connect(target);
      (this.groups[name]??=[]).push(node);
      return node;
    };
    this.actions = group('action',m);
    this.actionRev = group('action',this.rev);
    this.nature = group('nature',m);
    const reflections=c.createGain();
    reflections.gain.value=.24;
    this.nature.connect(reflections).connect(this.rev);
    const box = group('music',m);
    box.connect(this.rev);
    this.music = c.createGain();
    this.music.gain.value = .83;
    this.music.connect(box);
    this.ambience = new Ambience(this);
    this.foley = new Foley(this);
    m.gain.setTargetAtTime(this.on ? volume : 0, c.currentTime, .32);
  }

  setOn(v) {
    this.on = v;
    const c = this.c;
    if (!c) return;
    if (v) {
      c.resume?.();
      this.nextNote = c.currentTime + .65;
      this.remaining = 0;
    } else this.foley.stop();
    const g = this.master.gain, t = c.currentTime;
    const now = g.value;
    g.cancelScheduledValues(t);
    g.setValueAtTime(now, t);
    g.linearRampToValueAtTime(v ? volume : 0, t + (v ? .26 : .056));
  }

  // ばねの立ち上がり、箱の共鳴、すぐ消える硬い倍音で小さなオルゴールを作る。
  bell(i, vol, pan = 0, when = 0, destination) {
    const c = this.c;
    if (!c || !this.on || vol <= 0) return;
    const t = c.currentTime + when, f = pitch(i);
    const p = panTo(c, destination ?? this.actions, pan);
    if (!destination) p.connect(this.actionRev);
    const length = clamp((480/f) ** .22, .79, 1.32);
    this.hit('bandpass', 3380, 1590, .83, vol * .76, .034, when, p);
    for (const [ratio, level, decay, attack] of [
      [1, .83, 3.35, .006], [1.0025, .16, 1.97, .035],
      [2.004, .31, 1.98, .003], [2.755, .12, .49, .003],
      [4.08, .114, .92, .002], [6.19, .22, .54, .002],
    ]) {
      if (f * ratio > 6400) continue;
      const o = c.createOscillator(), a = c.createGain(), end = t + decay * length;
      o.frequency.value = f * ratio;
      a.gain.setValueAtTime(0, t);
      a.gain.linearRampToValueAtTime(level * vol, t + attack);
      a.gain.exponentialRampToValueAtTime(.00001, end);
      o.connect(a).connect(p);
      o.start(t); o.stop(end + .01);
    }
  }

  musicBox(t, night) {
    const r = this.r;
    // 一度に予約するのは次の一音まで。操作中も旋律の続きを待てる。
    if (t + .23 < this.nextNote) return;
    const at = Math.max(t, this.nextNote), when = at - t;
    const prev = this.step;
    if (!this.remaining) {
      this.step = r.pick([2, 3, 4, 5, 7]);
      this.remaining = r.pick([3, 4, 5]);
      this.beat = r.range(.58, .72) + .085 * night;
      this.bell(this.step - r.pick([5, 5, 3]), .018, -.26, when, this.music);
    } else if (this.remaining === 1) {
      this.step = this.step < 4 ? 3 : this.step < 7 ? 5 : 7;
      if (this.step === prev) this.step += this.step <= 3 ? 2 : -2;
    } else {
      this.step += r.pick([-2, -1, -1, 1, 1, 2]);
      if (this.step > 9) this.step -= 3;
      if (this.step < 1) this.step += 3;
    }
    this.bell(this.step, r.range(.022, .033), this.step * .086 - .4, when + .027, this.music);
    this.remaining--;
    this.nextNote = at + (this.remaining ? this.beat * r.pick([.75, 1, 1, 1.5, 2]) : r.range(3.2, 6.7));
  }

  hit(type, f0, f1, q, v, len, when = 0, bus = this.actions) {
    const c = this.c;
    if (!c || !this.on) return;
    const t = c.currentTime + when, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise;
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + Math.min(.012, len * .2));
    g.gain.exponentialRampToValueAtTime(.00001, t + len);
    s.connect(f).connect(g).connect(bus);
    s.start(t, this.r() * Math.max(0, this.noise.duration - len)); s.stop(t + len + .015);
  }

  tone(type, f0, f1, v, len, when = 0, wet = false, bus = this.actions) {
    const c = this.c;
    if (!c || !this.on) return;
    const t = c.currentTime + when, o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + len * .8);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + .006);
    g.gain.exponentialRampToValueAtTime(.00001, t + len);
    o.connect(g).connect(bus);
    if (wet) g.connect(this.actionRev);
    o.start(t); o.stop(t + len + .02);
  }

  fx(n, k = 1) {
    if (!this.c || !this.on || k <= 0 || this.foley.fx(n, k)) return;
    const r = this.r;
    const signal = (notes, interval, amp, delay = 0) => {
      notes.forEach((i, j) => this.bell(i, amp * k * .92 ** j, .12 * (j - 1), delay + j * interval));
      this.nextNote = Math.max(this.nextNote, this.c.currentTime + delay + notes.length * interval + .8);
    };
    switch (n) {
      case 'pick':
        this.hit('bandpass', 680, 1700, .81, .21 * k, .18);
        this.tone('sine', 265, 572, .058 * k, .12, .05);
        signal([4, 7], .12, .038, .145);
        break;
      case 'catch': signal([3, 5, 7, 9], .105, .062); break;
      case 'done': signal([4, 6, 8], .13, .052); break;
      case 'sleep': signal([6, 4, 2, 0], .44, .044); break;
      case 'purr': {
        for (let j = 0; j < 2; j++) {
          const step = .037 + .005 * j;
          for (let i = 1; i < 24; i++) {
            const a = Math.sin(i / 24 * Math.PI) * k, at = i * step + j * .975;
            this.hit('lowpass', r.range(200, 310), 145, 1.7, .192 * a, .071, at);
            this.tone('sine', 105 + 7 * j, 87, .026 * a, .056, at);
          }
        }
        break;
      }
    }
  }

  loop(n, v) {
    if (this.on) this.foley?.loop(n, clamp(v));
  }

  drop(x, z, pl) {
    if (this.on) this.ambience?.drop(x, z, pl);
  }

  bird() {
    if (this.on) this.ambience?.bird();
  }

  // 一歩ごとに着地の丸い音とつま先の擦れをずらし、地面によって変える。
  footstep(kind, k = 1) {
    const c = this.c;
    if (!c || !this.on) return;
    const r = this.r, bus = panTo(c, this.actions, .13 * (this.left *= -1));
    const a = k * r.range(.88, 1.06), f = r.range(.88, 1.14);
    const knock = (hz, v, len, dt = 0) => this.tone('sine', hz * f, .73 * hz * f, a * v, len, dt, false, bus);
    const brush = (start, end, v, len, dt = 0) =>
      this.hit('bandpass', start * f, end * f, .87, a * v, len, dt, bus);
    if (kind === 'water') {
      brush(870, 420, .24, .49);
      brush(3440, 1820, .15, .43, .081);
      for (let i = 0; i < 6; i++) {
        const p = r.range(290, 1130);
        this.tone('sine', p, p * 1.78, a * .021, .079, .033 + r() * .2, false, bus);
      }
    } else if (kind === 'stone') {
      brush(2450, 1330, .24, .115);
      knock(243, .034, .098);
      brush(1160, 670, .14, .16, r.range(.026, .06));
    } else if (kind === 'wood') {
      brush(360, 176, .285, .12);
      knock(159, .042, .18);
      knock(386, .011, .116, .008);
      brush(1760, 880, .089, .105, .046);
    } else {
      brush(245, 167, .15, .156);
      brush(730, 1540, .142, .18, .021);
      brush(2900, 1680, .088, .19, .072);
    }
  }

  update(pl, hour, lamp) {
    if (!this.c || !this.on) return;
    const t = this.c.currentTime, room = this.inside;
    this.field.setTargetAtTime(.44 * (1 - room), t, .26);
    this.room.setTargetAtTime(.61 * room, t, .26);
    this.music.gain.setTargetAtTime(pl.station ? .45 : .9, t, .35);
    this.ambience.update(pl, hour, lamp);
    this.musicBox(t, lamp);
  }
}
