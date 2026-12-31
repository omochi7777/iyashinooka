// 屋外音は、音源の方向と距離を耳の位置で計算してから窓越しの音に変える。
import { clamp, smooth } from './rand.js';
import { coastDist, goldenMask, waterSD } from './layout.js';

const target = (p, x, t, tau = .35) => p.setTargetAtTime(x, t, tau);
const stereo = (c, x) => {
  const p = c.createStereoPanner?.() ?? c.createGain();
  if (p.pan) p.pan.value = clamp(x, -.92, .92);
  return p;
};

// 鳥、虫、水の粒。短く滑らかな音量包絡と、周波数の曲がりで鳴き方を描く。
function call(c, bus, time, len, volume, contour, attack) {
  const o = c.createOscillator(), amp = c.createGain();
  const [f, ...points] = contour;
  o.frequency.setValueAtTime(f, time);
  points.forEach((p, i) => o.frequency.linearRampToValueAtTime(p, time + len * (i+1) / points.length));
  amp.gain.setValueAtTime(0, time);
  amp.gain.linearRampToValueAtTime(volume, time + len * attack);
  amp.gain.exponentialRampToValueAtTime(.00001, time + len);
  o.connect(amp).connect(bus);
  o.start(time);
  o.stop(time + len + .012);
}

// 近くの岸が向いている方を、左右の耳での水際までの距離の差から求める。
function shores(player) {
  const { x, z } = player.pos, dx = Math.cos(player.yaw) * .5, dz = -Math.sin(player.yaw) * .5;
  const a = waterSD(x - dx, z - dz), b = waterSD(x + dx, z + dz);
  return {
    creek: clamp(a.stream - b.stream, -1, 1),
    bank: clamp(a.pond - b.pond, -1, 1),
    sea: clamp(coastDist(x - dx, z - dz) - coastDist(x + dx, z + dz), -1, 1),
  };
}

export class Ambience {
  constructor(sound) {
    this.sound = sound;
    const { c, r, nature, noise } = sound;
    // 葉音も小鳥も水音もここを通す。室内では高い音を先に落とす。
    const outdoors = this.outdoors = c.createBiquadFilter();
    outdoors.type = 'lowpass'; outdoors.Q.value = -.7; outdoors.frequency.value = 14000;
    const level = this.level = c.createGain();
    level.gain.value = 0;
    outdoors.connect(level).connect(nature);
    // 同じ素材でも左右で長さ・位相・帯域を変えて、風と水面に奥行きを持たせる。
    const bed = (freq, q, pan) => {
      const source = c.createBufferSource(), filter = c.createBiquadFilter(), volume = c.createGain();
      source.buffer = noise; source.loop = true;
      source.playbackRate.value = r.range(.78, 1.2);
      filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = q;
      volume.gain.value = 0;
      const side = stereo(c, pan);
      source.connect(filter).connect(volume).connect(side).connect(outdoors);
      source.start(0, noise.duration * r());
      return (v, f = freq, x = pan, tau) => {
        const t = c.currentTime;
        target(volume.gain, v, t, tau);
        target(filter.frequency, f, t, .54);
        if (side.pan) target(side.pan, clamp(x, -.9, .9), t, .26);
      };
    };
    this.air = bed(280, .6, -.28);
    this.grove = bed(720, .82, .46);
    this.leaves = bed(2400, .68, -.36);
    this.creek = bed(1080, .81, 0);
    this.ripples = bed(2440, .86, 0);
    this.swell = bed(170, .77, -.26);
    this.foam = bed(1800, .53, .34);
    this.nextRustle = .8;
    this.nextBird = 1.15;
    this.nextBrook = this.nextInsect = this.nextChime = 0;
  }

  update(player, hour, lamp) {
    const { c, r, inside } = this.sound, t = c.currentTime;
    const { x, z, y } = player.pos, shore = shores(player);
    const d = waterSD(x, z), coast = coastDist(x, z);
    const river = Math.exp(-Math.max(0, d.stream) * .206);
    const pond = Math.exp(-Math.max(0, d.pond) * .175);
    const sea = Math.exp(-Math.max(0, coast) * .117);
    const woods = goldenMask(x, z);
    const night = smooth(.05, .87, lamp);
    const breeze = .5 + .26 * Math.sin(.39*t) + .16 * Math.sin(.89*t) + .08 * Math.sin(1.53*t);
    const wind = .86 + .5 * smooth(1.2, 5, y) - .14 * night;
    const focus = player.station ? .69 : 1;
    target(this.outdoors.frequency, 14300 * .096 ** inside, t, .24);
    target(this.level.gain, (1 - .72 * inside) * focus, t, .38);

    this.air((.021 + breeze * .018) * wind, 200 + 150 * breeze);
    this.grove((.023 + .013 * Math.sin(.51*t + 1.6)) * wind, 460 + 483 * breeze);
    this.leaves((.008 + .023 * breeze ** 2) * (1 + woods), 1830 + 1340 * breeze,
      -.39 + .41 * Math.sin(.31*t));
    if (breeze > .38 && t > this.nextRustle) {
      this.nextRustle = t + r.range(3.1, 7.45) / (1 + .83 * woods);
      const bus = stereo(c, r.range(-.82, .82));
      bus.connect(this.outdoors);
      for (let i = 0; i < 16; i++) {
        const v = (.023 + .045 * woods) * breeze * (1 - .8 * sea);
        this.sound.hit('bandpass', r.range(1850, 4350), r.range(1580, 2410), r.range(.7, 1.3),
          v * Math.sin((i+1) * Math.PI / 17), r.range(.061, .26), .062 * i + r()*.049, bus);
      }
    }
    // 海の低いうねりに少し遅れて、打ち寄せた泡の音が強まる。
    const phase = t * .845 + .81 * Math.sin(.22*t) + .28 * Math.sin(.43*t);
    const wave = .5 + .5 * Math.sin(phase);
    const crest = (.5 + .5 * Math.sin(phase - .63)) ** 2.7;
    this.swell((.021 + .093 * wave) * sea, 150 + wave * 179, .39 * shore.sea - .31);
    this.foam((.019 + .174 * crest) * sea, 860 + 1480 * crest, .39 * shore.sea + .33, .18);
    this.creek((.072 * river + .018 * pond) * (.91 + .09 * Math.sin(2.7*t)),
      915 + 170 * Math.cos(t * 1.1), .64 * shore.creek);
    this.ripples(.057 * river + .011 * pond, 2260 + 530 * Math.sin(.67*t),
      .5 * shore.creek + .22 * shore.bank - .2, .21);

    if (river > .07 && t > this.nextBrook) {
      this.nextBrook = t + r.range(.22, .83);
      const bus = stereo(c, .52 * shore.creek + r.range(-.36, .36));
      bus.connect(this.outdoors);
      for (let j = 0; j < 4; j++) {
        const f = r.range(450, 1550);
        call(c, bus, t + j * r.range(.049, .12), r.range(.038, .095),
          river * r.range(.0035, .011), [f, f * 1.58, f * 1.74], .068);
      }
    }
    const sun = smooth(4.9, 6, hour) * smooth(19.2, 17.6, hour);
    if (sun > .05 && t > this.nextBird) {
      const dawn = smooth(10, 7, hour);
      this.nextBird = t + r.range(4.9, 11) / (1 + .39 * dawn + .34 * woods);
      this.bird(sun * (1 - .53 * sea));
    }
    if (night > .04 && t > this.nextInsect) {
      this.nextInsect = t + r.range(.68, 2.05);
      const bus = stereo(c, r.sign() * r.range(.29, .87));
      bus.connect(this.outdoors);
      const f = r.pick([2880, 3360, 3880]) * r.range(.97, 1.03);
      const level = .0047 * night * (1 - sea * .7);
      const n = r.pick([2, 3, 4]);
      for (let i = 0; i < n; i++) {
        const at = t + i * .245;
        for (let j = 0; j < 4; j++) {
          const a = at + j * .039;
          call(c, bus, a, .041, level * r.range(.57, 1), [f*.99, f, f*.965], .24);
        }
      }
    }
  }

  bird(gain = 1) {
    const { c, r } = this.sound;
    const bus = stereo(c, r.range(-.85, .85));
    bus.connect(this.outdoors);
    const f = r.range(1480, 2390), v = gain * r.range(.009, .017);
    let t = c.currentTime;
    const chirp = (length, pause, pitches, k) => {
      const path = pitches.map(note => f * note);
      call(c, bus, t, length, v * k, path, .23);
      call(c, bus, t, length * .89, v * k * .114, path.map(p => p * 2.008), .17);
      t += length + pause;
    };
    if (r() < .46) {
      chirp(.28, .082, [.94, .88, .96, .975, .969, .99, 1.12], .71);
      chirp(.192, .044, [1, 1.4, 1.39, 1.13, .98], 1);
      chirp(.23, .03, [1.07, 1.42, 1.23, .86], .83);
    } else {
      chirp(.14, .106, [.77, 1.06, 1.16, 1.28], .68);
      chirp(.14, .085, [.8, 1.18, 1.19, 1.33], .96);
      const n = r.pick([2, 4, 6]);
      for (let i = 0; i < n; i++)
        chirp(.101, -.017, [1.27 - i*.02, 1, .83, .88], .8 - .087*i);
    }
  }

  drop(x, z, player) {
    const { c, r } = this.sound, t = c.currentTime;
    const dx = x - player.pos.x, dz = z - player.pos.z, d = Math.hypot(dx, dz);
    if (d > 26) return;
    const pan = (dx * Math.cos(player.yaw) - dz * Math.sin(player.yaw)) / (d + 2);
    const bus = stereo(c, pan);
    bus.connect(this.outdoors);
    const f = r.range(490, 1040), v = .047 / (1 + .24*d) ** 1.42;
    call(c, bus, t, .099, v, [f, f * 1.66, f * 1.84, f * 1.95], .066);
    call(c, bus, t + .038, .068, v * .42, [f*1.43, f*2.08], .095);
    if (d < 16 && t > this.nextChime) {
      this.sound.bell(r.pick([5, 7, 8, 9]), v * .83, pan, .043, this.outdoors);
      this.nextChime = t + r.range(2.4, 4.8);
    }
  }
}
