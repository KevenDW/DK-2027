(() => {
'use strict';

const M = window.DK_MEDIA;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const root = document.documentElement;
const clamp = v => Math.max(0, Math.min(1, v));
const smooth = v => v * v * (3 - 2 * v);
const lerp = (a, b, t) => a + (b - a) * t;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

/* ═════════════════════ synthesized previews (until the real tracks arrive) ═════════════════════ */
const E8 = [0, 2, 4, 6, 8, 10, 12, 14];
const PRESETS = {
  pop:          { bpm: 112, kick: [0, 4, 8, 12], clap: [4, 12], hat: [2, 6, 10, 14], bass: E8, roots: [33, 29, 36, 31] },
  brasilidades: { bpm: 104, kick: [0, 8], perc: [3, 6, 10, 14], rim: [2, 5, 7, 10, 13, 15], hat16: true, bass: [0, 6, 8, 14], roots: [38, 33, 36, 31] },
  house:        { bpm: 124, kick: [0, 4, 8, 12], clap: [4, 12], open: [2, 6, 10, 14], hat16: true, bass: [2, 6, 10, 14], roots: [36, 36, 34, 31], octave: true },
  funk:         { bpm: 130, kick: [0, 3, 6, 10, 12], snare: [4, 12], hat: E8, perc: [7, 14, 15], bass: [0, 3, 6, 10], roots: [33, 33, 31, 29] },
  hiphop:       { bpm: 88,  kick: [0, 7, 10], snare: [4, 12], hat: [...E8, 15], bass: [0, 7, 10], swing: .14, roots: [31, 34, 29, 27] },
  reggaeton:    { bpm: 96,  kick: [0, 4, 8, 12], snare: [3, 6, 11, 14], hat: E8, bass: [0, 3, 8, 11], roots: [33, 29, 36, 31] }
};
const midi = m => 440 * Math.pow(2, (m - 69) / 12);

class Synth {
  constructor(ctx, noise, out, preset) {
    this.ctx = ctx; this.noise = noise; this.out = out;
    this.g = PRESETS[preset] || PRESETS.pop;
    this.timer = 0; this.step = 0; this.bar = 0; this.next = 0;
  }
  start() {
    if (this.timer) return;
    this.step = 0; this.bar = 0;
    this.next = this.ctx.currentTime + .06;
    this.timer = setInterval(() => this.schedule(), 25);
    this.schedule();
  }
  stop() { clearInterval(this.timer); this.timer = 0; }
  schedule() {
    const g = this.g, stepDur = 60 / g.bpm / 4;
    while (this.next < this.ctx.currentTime + .12) {
      const s = this.step, t = this.next + (g.swing && s % 2 ? g.swing * stepDur : 0);
      const rootF = midi(g.roots[this.bar % 4]);
      if (g.kick?.includes(s)) this.kick(t);
      if (g.snare?.includes(s)) this.snare(t);
      if (g.clap?.includes(s)) this.clap(t);
      if (g.rim?.includes(s)) this.rim(t);
      if (g.perc?.includes(s)) this.perc(t, s % 4 === 3);
      if (g.hat?.includes(s)) this.hat(t, .16);
      else if (g.hat16) this.hat(t, .06);
      if (g.open?.includes(s)) this.hat(t, .14, true);
      if (g.bass?.includes(s)) this.bass(t, rootF * (g.octave && s === 14 ? 2 : 1), stepDur * 1.6);
      this.next += stepDur;
      this.step = (s + 1) % 16;
      if (this.step === 0) this.bar++;
    }
  }
  env(node, t, peak, decay) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(peak, t);
    g.gain.exponentialRampToValueAtTime(.001, t + decay);
    node.connect(g).connect(this.out);
  }
  noiseSrc(t, dur) {
    const n = this.ctx.createBufferSource();
    n.buffer = this.noise;
    n.start(t, Math.random() * .5, dur);
    return n;
  }
  filter(type, freq, q = 1) {
    const f = this.ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    return f;
  }
  kick(t) {
    const o = this.ctx.createOscillator();
    o.frequency.setValueAtTime(155, t);
    o.frequency.exponentialRampToValueAtTime(44, t + .13);
    this.env(o, t, 1, .42);
    o.start(t); o.stop(t + .45);
  }
  snare(t) {
    const n = this.noiseSrc(t, .2), f = this.filter('highpass', 1300);
    n.connect(f); this.env(f, t, .42, .18);
    const o = this.ctx.createOscillator();
    o.type = 'triangle'; o.frequency.value = 190;
    this.env(o, t, .28, .09);
    o.start(t); o.stop(t + .1);
  }
  clap(t) {
    for (const d of [0, .011, .022]) {
      const n = this.noiseSrc(t + d, .2), f = this.filter('bandpass', 1500, 1.2);
      n.connect(f); this.env(f, t + d, .5, d === .022 ? .2 : .02);
    }
  }
  rim(t) {
    const n = this.noiseSrc(t, .05), f = this.filter('bandpass', 2600, 5);
    n.connect(f); this.env(f, t, .5, .035);
  }
  hat(t, v, open = false) {
    const d = open ? .19 : .04;
    const n = this.noiseSrc(t, d + .02), f = this.filter('highpass', 7800);
    n.connect(f); this.env(f, t, v, d);
  }
  perc(t, low) {
    const o = this.ctx.createOscillator(), f0 = low ? 120 : 230;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f0 * .62, t + .16);
    this.env(o, t, .32, .2);
    o.start(t); o.stop(t + .22);
  }
  bass(t, f, dur) {
    const o = this.ctx.createOscillator(), sub = this.ctx.createOscillator();
    const lp = this.filter('lowpass', 480, 7);
    lp.frequency.setValueAtTime(900, t);
    lp.frequency.exponentialRampToValueAtTime(260, t + dur);
    o.type = 'sawtooth'; o.frequency.value = f; sub.frequency.value = f;
    o.connect(lp); this.env(lp, t, .16, dur);
    this.env(sub, t, .22, dur);
    o.start(t); o.stop(t + dur + .02);
    sub.start(t); sub.stop(t + dur + .02);
  }
}

/* ═════════════════════ player: six tracks, beat-matched cuts ═════════════════════ */
const ORDER = Object.keys(M.tracks);
const player = {
  ctx: null, master: null, analyser: null, data: null, noise: null,
  on: false, current: 'starboy', voices: {}, buffers: new Map(), loading: new Map(), seq: 0,

  init() {
    if (this.ctx) return true;
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return false;
    const ctx = this.ctx = new C();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12; comp.ratio.value = 3;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = .5;
    this.data = new Uint8Array(this.analyser.frequencyBinCount);
    this.master.connect(this.analyser).connect(comp).connect(ctx.destination);
    const len = ctx.sampleRate;
    this.noise = ctx.createBuffer(1, len, len);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    for (const key of ORDER) this.voices[key] = this.makeVoice(key);
    return true;
  },

  makeVoice(key) {
    const t = M.tracks[key];
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    gain.connect(this.master);
    const v = { key, t, gain, kind: t.src ? 'buffer' : 'synth', synth: null, src: null, when: 0, offset: 0, pos: null, loopStart: 0, loopEnd: 0, stopT: 0 };
    if (v.kind === 'synth') v.synth = new Synth(this.ctx, this.noise, gain, t.preview);
    return v;
  },

  toSynth(v) {
    v.kind = 'synth';
    v.synth = new Synth(this.ctx, this.noise, v.gain, v.t.preview);
    syncPlayerUI();
  },

  // fetch + decode once; keeps only the current track and its neighbours in memory
  load(key) {
    const v = this.voices[key];
    if (v.kind !== 'buffer') return Promise.resolve(null);
    if (this.buffers.has(key)) return Promise.resolve(this.buffers.get(key));
    if (this.loading.has(key)) return this.loading.get(key);
    const p = fetch(v.t.src)
      .then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(ab => new Promise((res, rej) => this.ctx.decodeAudioData(ab, res, rej)))
      .then(buf => {
        const P = 60 / v.t.bpm;
        const beats = Math.max(16, Math.floor((buf.duration - v.t.first - .05) / P / 16) * 16);
        v.loopStart = v.t.first;
        v.loopEnd = Math.min(buf.duration, v.t.first + beats * P);
        this.buffers.set(key, buf);
        this.loading.delete(key);
        return buf;
      })
      .catch(() => { this.loading.delete(key); this.toSynth(v); return null; });
    this.loading.set(key, p);
    return p;
  },
  prefetch() {
    const i = ORDER.indexOf(this.current);
    const keep = new Set([ORDER[i - 1], this.current, ORDER[i + 1]].filter(Boolean));
    keep.forEach(k => this.load(k));
    for (const k of [...this.buffers.keys()]) if (!keep.has(k) && !this.voices[k].src) this.buffers.delete(k);
  },

  // where the playhead of v is at context time t (follows the beat-aligned loop)
  posAt(v, t) {
    let p = v.offset + (t - v.when);
    if (p > v.loopEnd) p = v.loopStart + (p - v.loopStart) % (v.loopEnd - v.loopStart);
    return p;
  },
  // first grid beat at or after position s
  beatAfter(v, s) {
    const P = 60 / v.t.bpm;
    return s <= v.t.first ? v.t.first : v.t.first + Math.ceil((s - v.t.first) / P - 1e-3) * P;
  },
  // context time of A's next beat at/after t
  nextBeatTime(v, t) {
    const p = this.posAt(v, t);
    return t + (this.beatAfter(v, p) - p);
  },

  startSrc(v, when, offset) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.buffers.get(v.key);
    s.loop = true; s.loopStart = v.loopStart; s.loopEnd = v.loopEnd;
    s.connect(v.gain);
    s.start(when, Math.min(offset, v.loopEnd - .01));
    v.src = s; v.when = when; v.offset = offset;
  },
  stopSrc(v, at) {
    if (!v.src) return;
    const t = Math.max(at, this.ctx.currentTime);
    v.pos = this.posAt(v, t);          // resume from here next time
    try { v.src.stop(t); } catch (e) {}
    v.src = null;
  },
  sounding(v) { return v.kind === 'buffer' ? !!v.src : !!v.synth?.timer; },

  fadeOut(v, at, dur) {
    if (!this.sounding(v)) return;
    const g = v.gain.gain, now = this.ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.setValueAtTime(g.value, Math.max(now, at));
    g.linearRampToValueAtTime(0, Math.max(now, at) + dur);
    if (v.kind === 'buffer') this.stopSrc(v, at + dur + .03);
    else { clearTimeout(v.stopT); v.stopT = setTimeout(() => v.synth.stop(), (at - now + dur) * 1000 + 60); }
  },

  fadeIn(v, when, dur) {
    const g = v.gain.gain, now = this.ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setValueAtTime(0, now);
    g.setValueAtTime(0, when);
    g.linearRampToValueAtTime(1, when + Math.max(.01, dur));
  },

  // plain start (first play, unmute, or when the outgoing track has no grid)
  play(v, when, fade) {
    if (v.kind === 'synth') { clearTimeout(v.stopT); v.synth.start(); this.fadeIn(v, when, fade); return; }
    if (v.src) this.stopSrc(v, this.ctx.currentTime);
    this.startSrc(v, when, v.pos ?? 0);
    this.fadeIn(v, when, fade);
  },

  // beat-matched cut: B's next beat lands exactly on A's next beat, A dies within fadeBeats
  transition(A, B) {
    const now = this.ctx.currentTime, lead = .08;
    for (const v of Object.values(this.voices)) if (v !== A && v !== B) this.fadeOut(v, now, .12);
    if (A.kind !== 'buffer' || !A.src || B.kind !== 'buffer') {
      this.fadeOut(A, now, .35);
      this.play(B, now + lead, .3);
      return;
    }
    if (B.src) this.stopSrc(B, now);
    const s0 = B.pos ?? 0;                     // where B starts (cue or where it stopped)
    const pre = this.beatAfter(B, s0) - s0;    // pickup before B's first beat (e.g. a vocal)
    const tb = this.nextBeatTime(A, now + lead + pre);
    const when = tb - pre;
    this.startSrc(B, when, s0);
    this.fadeIn(B, when, pre > .05 ? Math.min(pre, .2) : .012);
    this.fadeOut(A, tb, (M.fadeBeats || 1) * 60 / A.t.bpm);
  },

  async switchTo(key) {
    if (!M.tracks[key] || key === this.current) return;
    const prev = this.voices[this.current];
    this.current = key;
    syncPlayerUI();
    if (!this.ctx) return;
    this.prefetch();
    if (!this.on) return;
    const seq = ++this.seq;
    await this.load(key);
    if (seq !== this.seq || !this.on) return;
    this.transition(prev, this.voices[key]);
  },

  async setOn(on) {
    if (on && !this.init()) return;
    if (!this.ctx) return;
    this.on = on;
    syncPlayerUI();
    const now = this.ctx.currentTime, g = this.master.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    if (on) {
      this.ctx.resume();
      g.linearRampToValueAtTime(1, now + .3);
      this.prefetch();
      const seq = ++this.seq, key = this.current;
      await this.load(key);
      if (seq !== this.seq || !this.on || key !== this.current) return;
      const v = this.voices[key];
      if (!this.sounding(v)) this.play(v, this.ctx.currentTime + .05, .35);
    } else {
      g.linearRampToValueAtTime(0, now + .3);
      for (const v of Object.values(this.voices)) this.fadeOut(v, now, .3);
    }
  },

  // beat clock of the track that is playing: { beat index, seconds since that beat, period }
  beatClock() {
    if (!this.on || !this.ctx) return null;
    const v = this.voices[this.current];
    if (!v || v.kind !== 'buffer' || !v.src) return null;
    const t = this.ctx.currentTime - (this.ctx.outputLatency || this.ctx.baseLatency || 0); // what is heard now
    if (t < v.when) return null;
    const P = 60 / v.t.bpm, p = this.posAt(v, t) - v.t.first;
    if (p < 0) return null;
    const n = Math.floor(p / P);
    return { n, since: p - n * P, P };
  },

  // low-band energy 0..1 (synth previews), or -1 when silent
  level() {
    if (!this.on || !this.ctx) return -1;
    this.analyser.getByteFrequencyData(this.data);
    let s = 0;
    for (let i = 1; i < 7; i++) s += this.data[i];
    return s / (6 * 255);
  },

  isPreview(key = this.current) {
    const v = this.voices[key];
    return v ? v.kind === 'synth' : !M.tracks[key].src;
  },
  bpm(key = this.current) {
    const t = M.tracks[key];
    return t.bpm || (PRESETS[t.preview] || PRESETS.pop).bpm;
  }
};

/* ═════════════════════ player UI ═════════════════════ */
const playerEl = $('#player');
const soundBtn = $('#sound');
let shownTrack = '';
function syncPlayerUI() {
  const t = M.tracks[player.current];
  document.body.classList.toggle('playing', player.on);
  soundBtn.setAttribute('aria-pressed', String(player.on));
  soundBtn.setAttribute('aria-label', player.on ? 'Desligar o som' : 'Ligar o som');
  $('.np-state').textContent = player.on ? 'Tocando agora' : 'Som desligado';
  $('.np-preview').hidden = !player.isPreview();
  if (shownTrack !== player.current) {
    shownTrack = player.current;
    $('.np-title').textContent = t.title;
    $('.np-artist').textContent = t.artist;
    $('.np-artist').hidden = !t.artist;
    if (!reduced.matches) {
      playerEl.classList.remove('flip');
      void playerEl.offsetWidth;
      playerEl.classList.add('flip');
    }
  }
}
soundBtn.addEventListener('click', () => player.setOn(!player.on));

/* ═════════════════════ gate ═════════════════════ */
function enterSite(withSound) {
  if (withSound && player.init()) player.setOn(true);
  const gate = $('#gate');
  gate.classList.add('out');
  document.body.classList.remove('gated');
  document.body.classList.add('entered');
  setTimeout(() => { gate.hidden = true; }, 900);
  $('.mark').focus({ preventScroll: true });
  startIntro();
  dirty = true;
}

/* intro: black stage builds up with Starboy's riser, photo is revealed on the drop */
let introState = 'idle', preStart = 0;
const preSegs = $$('.pre-beats i');
const introStage = $('#intro .stage');
function startIntro() {
  if (reduced.matches || scrollY > 40) { document.body.classList.add('dropped'); introState = 'done'; return; }
  introState = 'pre';
  preStart = performance.now();
  document.body.classList.add('pre-intro');
}
function dropIntro() {
  if (introState !== 'pre') return;
  introState = 'done';
  document.body.classList.remove('pre-intro');
  document.body.classList.add('dropped');
  onPulse(true);
  dirty = true;
}
function introFrame(now) {
  let build = 0, beats = 0;
  const v = player.on && player.voices.starboy;
  if (v && v.src && player.current === 'starboy') {
    const t = player.ctx.currentTime - (player.ctx.outputLatency || player.ctx.baseLatency || 0);
    const pos = player.posAt(v, t), drop = v.t.drop || 0;
    build = clamp(pos / drop);
    beats = Math.max(0, Math.floor((pos - v.t.first) / (60 / v.t.bpm)) + 1);
    if (pos >= drop - .01) dropIntro();
  } else if (!player.on) {
    const el = (now - preStart) / 1000;   // no sound: same build-up, shorter
    build = clamp(el / 2.4);
    beats = Math.floor(el / .3);
    if (el >= 2.4) dropIntro();
  }
  if (now - preStart > 9000) dropIntro(); // audio never arrived
  introStage.style.setProperty('--build', build.toFixed(4));
  preSegs.forEach((s, i) => s.classList.toggle('on', i < beats));
}
$('#enter-sound').focus();
$('#enter-sound').addEventListener('click', () => enterSite(true));
$('#enter-quiet').addEventListener('click', () => enterSite(false));

/* ═════════════════════ menu + PDF mode ═════════════════════ */
const menu = $('#menu'), menuBtn = $('#menu-btn');
function setMenu(open) {
  menu.hidden = !open;
  menuBtn.setAttribute('aria-expanded', String(open));
  menuBtn.querySelector('.menu-label').textContent = open ? 'Fechar' : 'Menu';
  document.body.classList.toggle('menu-open', open);
  if (open) $('button', menu).focus(); else menuBtn.focus({ preventScroll: true });
}
menuBtn.addEventListener('click', () => setMenu(menu.hidden));
addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) setMenu(false); });
menu.addEventListener('click', e => { if (e.target === menu) setMenu(false); });

const modeBtn = $('#mode');
function setMode(pdf) {
  document.body.classList.toggle('pdf', pdf);
  $('#pdf').hidden = !pdf;
  modeBtn.textContent = pdf ? 'Versão interativa' : 'Versão PDF';
  scrollTo(0, 0);
  dirty = true;
}
modeBtn.addEventListener('click', () => { setMenu(false); setMode(!document.body.classList.contains('pdf')); });

/* ═════════════════════ split words for scroll reveals ═════════════════════ */
const wordSets = new Map();
$$('[data-words]').forEach(el => {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  const words = [];
  for (const node of nodes) {
    const frag = document.createDocumentFragment();
    for (const part of node.textContent.split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part)) { frag.append(part); continue; }
      const span = document.createElement('span');
      span.className = 'w';
      span.textContent = part;
      frag.append(span);
      words.push(span);
    }
    node.replaceWith(frag);
  }
  wordSets.set(el, words);
});
function revealWords(el, amount) {
  const words = wordSets.get(el);
  const n = Math.round(clamp(amount) * words.length);
  words.forEach((w, i) => w.classList.toggle('on', i < n));
}

/* ═════════════════════ build media from config ═════════════════════ */
function mediaEl(item, cls) {
  if (item.video && !reduced.matches) {
    const v = document.createElement('video');
    Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'metadata', poster: item.poster || '' });
    v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
    v.src = item.video;
    v.className = cls;
    v.setAttribute('aria-label', item.alt || '');
    return v;
  }
  const img = new Image();
  img.src = item.poster;
  img.alt = item.alt || '';
  img.loading = 'lazy';
  img.className = cls;
  return img;
}
const L = M.live;
$('.live-perf').style.setProperty('--poster', `url("${L.performance.poster}")`);
$('.live-crowd').style.setProperty('--poster', `url("${L.crowd.poster}")`);
$('.live-perf').append(mediaEl(L.performance, 'm'));
L.fragments.forEach((f, i) => {
  const tile = document.createElement('div');
  tile.className = 'tile';
  tile.style.setProperty('--i', i);
  tile.append(mediaEl(f, 'm'));
  $('.live-frag').append(tile);
});
$('.live-crowd').append(mediaEl(L.crowd, 'm'));
const liveLayers = [$('.live-perf'), $('.live-frag'), $('.live-crowd')];
const tiles = $$('.live-frag .tile');
const liveWords = $$('.live-words li');

// Open Format stations
const ST = M.stations;
const ANG = [-45, 45, 135, 225];
const dial = $('.dial');
const photos = $('.s2-photos');
const stationBtns = ST.map((s, i) => {
  const img = new Image();
  img.src = s.photo; img.alt = ''; img.loading = 'lazy';
  photos.append(img);
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'station s' + i;
  b.innerHTML = `<span class="sn">${s.n}</span><span class="sg">${s.genre}</span>`;
  b.setAttribute('aria-label', `Estação ${s.n}: ${s.genre}, ${M.tracks[s.track].title}`);
  b.addEventListener('click', () => goStation(i));
  dial.append(b);
  return b;
});
const stationImgs = $$('img', photos);
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const ST_RGB = ST.map(s => [hex(s.color), hex(s.color2)]);
const mixRGB = (a, b, t) => a.map((x, i) => Math.round(lerp(x, b[i], t))).join(',');

/* ═════════════════════ scroll-driven scenes ═════════════════════ */
const SECTIONS = ['intro', 'open-format', 'live', 'quem', 'trajetoria', 'booking'];
const scenes = SECTIONS.map(id => { const sec = $('#' + id); return { sec, stage: $('.stage', sec) }; });
const SEC_TRACK = ['starboy', null, 'rabetao', 'nsn', 'nsn', 'donjulio'];
const statNums = $$('#trajetoria [data-count]');
const stats = $$('#trajetoria .stat');
const s3wrap = $('.s3-photo-wrap');
const s3paras = $$('.s3-text p');
// Quem é DK?: one photo per stanza, from config
const s3photos = (M.quem || []).map((q, k) => {
  const img = document.createElement('img');
  img.className = 's3-photo' + (k === 0 ? ' on' : '');
  img.src = q.photo; img.alt = q.alt || ''; img.loading = 'lazy'; img.decoding = 'async';
  if (q.pos) img.style.objectPosition = q.pos;
  s3wrap.append(img);
  return img;
});
let s3shown = 0;
// Booking: Spotify embeds. Clicking into one (focus moves into the iframe) mutes the site's own music
const spEmbeds = $$('.sp-embed');
window.addEventListener('blur', () => {
  setTimeout(() => { if (spEmbeds.includes(document.activeElement) && player.on) player.setOn(false); }, 0);
});
const timelineBtns = $$('#timeline button');
const menuBtns = $$('#menu [data-go]');
const progressBar = $('#progress i');
let dirty = true, station = -1, activeSec = 0, wantTrack = 'starboy', wantSince = 0;

// Open Format timing: stations live between OF_A and OF_B of the section's progress
const OF_A = .06, OF_B = .72;
function stationFloat(p) {
  const sp = clamp((p - OF_A) / (OF_B - OF_A)) * (ST.length - 1);
  const i = Math.min(ST.length - 2, Math.floor(sp)), fr = sp - i;
  return i + smooth(clamp((fr - .5) / .5)); // rest for half the window, then rotate
}

function progressOf(sec, H) {
  const r = sec.getBoundingClientRect();
  return { p: clamp(-r.top / Math.max(1, r.height - H)), top: r.top, bottom: r.bottom };
}

function want(key) {
  if (key !== wantTrack) { wantTrack = key; wantSince = performance.now(); }
}

function paint() {
  if (document.body.classList.contains('pdf')) return;
  const W = innerWidth, H = innerHeight;
  const total = root.scrollHeight - H;
  const prog = clamp(scrollY / Math.max(1, total));
  progressBar.style.transform = `scaleX(${prog.toFixed(4)})`;
  $('#timeline').style.setProperty('--story', (100 * prog).toFixed(2) + '%');

  let active = 0, liveNear = false;
  scenes.forEach(({ sec, stage }, i) => {
    const { p, top, bottom } = progressOf(sec, H);
    if (top <= H * .5) active = i;
    const near = !(bottom < -50 || top > H + 50);
    if (i === 2) liveNear = near;
    if (!near) return;
    stage.style.setProperty('--p', p.toFixed(4));

    if (i === 0) {
      stage.style.setProperty('--e', smooth(clamp(p / .6)).toFixed(4));
      stage.style.setProperty('--t', clamp((p - .18) / .26).toFixed(3));
      stage.style.setProperty('--x', smooth(clamp((p - .76) / .24)).toFixed(4));
      revealWords($('.s1-tag'), (p - .24) / .36);
    }

    if (i === 1) {
      stage.style.setProperty('--in', smooth(clamp(p / OF_A)).toFixed(4));
      const u = stationFloat(p);
      const base = Math.min(ST.length - 2, Math.floor(u)), f = u - base;
      stage.style.setProperty('--ang', (lerp(ANG[base], ANG[base + 1], f)).toFixed(2) + 'deg');
      stage.style.setProperty('--sc', mixRGB(ST_RGB[base][0], ST_RGB[base + 1][0], f));
      stage.style.setProperty('--sc2', mixRGB(ST_RGB[base][1], ST_RGB[base + 1][1], f));
      stationImgs.forEach((img, k) => { img.style.opacity = clamp(1 - Math.abs(u - k) * 1.6).toFixed(3); });
      // closing statement: black-out, then two lines hit one after the other
      const c1 = smooth(clamp((p - .78) / .06)), c2 = smooth(clamp((p - .87) / .05));
      stage.style.setProperty('--c', c1.toFixed(4));
      stage.style.setProperty('--c2', c2.toFixed(4));
      setStation(Math.round(u));
    }

    if (i === 2) {
      stage.style.setProperty('--r', smooth(clamp(p / .1)).toFixed(4));
      const perfOut = smooth(clamp((p - .3) / .08));
      const fragIn = smooth(clamp((p - .3) / .08)), fragOut = smooth(clamp((p - .64) / .08));
      const crowdIn = smooth(clamp((p - .64) / .08));
      liveLayers[0].style.opacity = (1 - perfOut).toFixed(3);
      liveLayers[0].style.setProperty('--z', (1.12 - .12 * clamp(p / .36)).toFixed(4));
      liveLayers[1].style.opacity = (fragIn * (1 - fragOut)).toFixed(3);
      tiles.forEach((t, k) => t.style.setProperty('--t', smooth(clamp((p - .3 - k * .035) / .1)).toFixed(4)));
      liveLayers[2].style.opacity = crowdIn.toFixed(3);
      liveLayers[2].style.setProperty('--z', (1 + .14 * clamp((p - .64) / .36)).toFixed(4));
      liveWords.forEach((w, k) => w.classList.toggle('on', p > .07 + k * .2));
      liveLayers.forEach((l, k) => { l.dataset.vis = +l.style.opacity > .02 ? '1' : ''; });
    }

    if (i === 3) {
      stage.style.setProperty('--r', smooth(clamp(p / .14)).toFixed(4));
      stage.style.setProperty('--pan', smooth(clamp(p / .95)).toFixed(4));
      // title lands first, then one paragraph at a time takes the middle of the screen
      stage.style.setProperty('--tt', smooth(clamp((p - .08) / .12)).toFixed(4));
      // photo swaps as each stanza comes in
      let show = 0;
      s3paras.forEach((_, k) => { if (p >= .2 + k * .26 - .02) show = k; });
      show = Math.min(show, s3photos.length - 1);
      if (show !== s3shown && s3photos[show]) {
        s3photos[s3shown]?.classList.remove('on');
        s3photos[show].classList.add('on');
        s3wrap.classList.remove('swap'); void s3wrap.offsetWidth; s3wrap.classList.add('swap');
        s3shown = show;
      }
      s3paras.forEach((el, k) => {
        const a = .2 + k * .26;
        el.style.setProperty('--in', smooth(clamp((p - a) / .07)).toFixed(4));
        el.style.setProperty('--out', (k === s3paras.length - 1 ? 0 : smooth(clamp((p - a - .21) / .05))).toFixed(4));
        revealWords(el, (p - a) / .15);
      });
    }

    if (i === 4) {
      stage.style.setProperty('--z', (1 + .18 * smooth(p)).toFixed(4));
      const a1 = smooth(clamp((p - .02) / .1)), o1 = smooth(clamp((p - .46) / .06)), a2 = smooth(clamp((p - .5) / .1));
      stats[0].style.setProperty('--o', a1.toFixed(3));
      stats[0].style.setProperty('--out', o1.toFixed(3));
      stats[1].style.setProperty('--o', a2.toFixed(3));
      stage.style.setProperty('--m1', (a1 * (1 - o1)).toFixed(3));
      stage.style.setProperty('--m2', a2.toFixed(3));
      statNums[0].textContent = Math.round(10 * smooth(clamp((p - .03) / .3)));
      statNums[1].textContent = Math.round(5 * smooth(clamp((p - .52) / .22)));
    }

    if (i === 5) {
      // Spotify players load only once the visitor gets close to the last scene
      spEmbeds.forEach(f => { if (!f.src) f.src = f.dataset.src; });
      stage.style.setProperty('--z', (1.15 - .15 * smooth(clamp(p / .7))).toFixed(4));
      stage.style.setProperty('--o', clamp((p - .15) / .4).toFixed(3));
    }
  });

  liveVideos(liveNear);
  activeSec = active;
  timelineBtns.forEach((b, i) => {
    b.classList.toggle('active', i === active);
    if (i === active) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
  });
  menuBtns.forEach((b, i) => b.classList.toggle('active', i === active));

  // which track this point of the story asks for
  want(SEC_TRACK[active] || ST[Math.max(0, station)].track);
}

function setStation(k) {
  if (k === station) return;
  station = k;
  const s = ST[k];
  $('.dial-n').textContent = s.n;
  $('.dial-genre').textContent = s.genre;
  $('.dial-track-name').textContent = M.tracks[s.track].title;
  stationBtns.forEach((b, i) => {
    b.classList.toggle('active', i === k);
    b.setAttribute('aria-pressed', String(i === k));
  });
  if (!reduced.matches) {
    dial.classList.remove('kick');
    void dial.offsetWidth;
    dial.classList.add('kick');
  }
}

/* direct access: menu, timeline, dial */
const behavior = () => (reduced.matches ? 'auto' : 'smooth');
const GO = [0, .08, .2, .62, .55, 1];
function go(i) {
  if (document.body.classList.contains('pdf')) setMode(false);
  const sec = scenes[i].sec;
  scrollTo({ top: sec.offsetTop + (sec.offsetHeight - innerHeight) * GO[i], behavior: behavior() });
}
function goStation(k) {
  const sec = scenes[1].sec;
  const p = OF_A + (OF_B - OF_A) * Math.min(1, (k + .2) / (ST.length - 1));
  scrollTo({ top: sec.offsetTop + (sec.offsetHeight - innerHeight) * p, behavior: behavior() });
}
timelineBtns.forEach((b, i) => b.addEventListener('click', () => go(i)));
menuBtns.forEach((b, i) => b.addEventListener('click', () => { setMenu(false); go(i); }));
$('.mark').addEventListener('click', e => {
  e.preventDefault();
  if (!menu.hidden) setMenu(false);
  if (document.body.classList.contains('pdf')) setMode(false);
  scrollTo({ top: 0, behavior: behavior() });
});

function liveVideos(near) {
  liveLayers.forEach(l => {
    $$('video', l).forEach(v => {
      const show = near && l.dataset.vis === '1';
      if (show && v.paused) v.play().catch(() => {});
      else if (!show && !v.paused) v.pause();
    });
  });
}

addEventListener('scroll', () => {
  dirty = true;
  if (introState === 'pre' && scrollY > 40) dropIntro();   // never hold the visitor back
}, { passive: true });
addEventListener('resize', () => { dirty = true; });

/* ═════════════════════ beat-reactive visuals ═════════════════════ */
let pulseCount = 0, glitchUntil = 0, idleQ = -1, env = 0, avg = .2, prevLv = 0, lastHit = 0;
function onPulse(strong) {
  pulseCount++;
  if (reduced.matches) return;
  if (strong || Math.random() < .22) {
    const top = Math.random() * 70;
    root.style.setProperty('--gx', ((Math.random() < .5 ? -1 : 1) * (6 + Math.random() * 12)).toFixed(1));
    root.style.setProperty('--gt', top.toFixed(1) + '%');
    root.style.setProperty('--gb', (top + 8 + Math.random() * 24).toFixed(1) + '%');
    root.style.setProperty('--gon', '1');
    glitchUntil = performance.now() + 80 + Math.random() * 120;
  }
}

/* cursor */
const cursor = $('#cursor');
const cur = { x: innerWidth / 2, y: innerHeight / 2, tx: innerWidth / 2, ty: innerHeight / 2 };
if (matchMedia('(pointer: fine)').matches && !reduced.matches) {
  document.body.classList.add('cursor');
  addEventListener('pointermove', e => {
    cur.tx = e.clientX; cur.ty = e.clientY;
    cursor.classList.toggle('hot', !!e.target.closest('a, button'));
  }, { passive: true });
}

const vinyl = $('.vinyl');
let spin = 0, lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(.1, (now - lastFrame) / 1000);
  lastFrame = now;
  if (dirty) { dirty = false; paint(); }
  if (introState === 'pre') introFrame(now);

  // settle: only move to the track of the state the visitor stopped on
  if (wantTrack !== player.current && now - wantSince > M.settle * 1000) {
    player.switchTo(wantTrack);
  }

  let level;
  const clock = player.beatClock(), lv = clock ? -1 : player.level();
  if (clock) {
    // real track: pulse on its beat grid, accent every bar
    if (clock.n !== idleQ) { idleQ = clock.n; onPulse(clock.n % 4 === 0); }
    level = Math.exp(-clock.since * 7);
  } else if (lv >= 0) {
    avg = avg * .97 + lv * .03;
    const dyn = clamp((lv - avg * .85) * 3.2);
    env = Math.max(dyn, env - dt * 4);
    if (lv - prevLv > .07 && lv > .2 && now - lastHit > 170) { lastHit = now; onPulse(pulseCount % 8 === 0); }
    prevLv = lv;
    level = env;
  } else {
    const period = 60 / player.bpm(), t = now / 1000, q = Math.floor(t / period);
    if (q !== idleQ) { idleQ = q; onPulse(q % 4 === 0); }
    level = Math.exp(-(t - q * period) * 7) * .4;
  }
  if (reduced.matches) level = 0;
  root.style.setProperty('--beat', level.toFixed(3));
  if (glitchUntil && now > glitchUntil) { glitchUntil = 0; root.style.setProperty('--gon', '0'); }

  spin = (spin + dt * (player.on ? 200 : 14)) % 360;
  vinyl.style.setProperty('--spin', spin.toFixed(1) + 'deg');

  if (document.body.classList.contains('cursor')) {
    cur.x += (cur.tx - cur.x) * .22; cur.y += (cur.ty - cur.y) * .22;
    cursor.style.transform = `translate3d(${cur.x}px, ${cur.y}px, 0) scale(${(1 + level * .35).toFixed(3)})`;
  }
  requestAnimationFrame(frame);
}

syncPlayerUI();
requestAnimationFrame(frame);

// debug/test hook
window.DK = { player, go, goStation };
})();
