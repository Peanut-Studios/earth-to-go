// Sound. Short samples (Kenney, CC0) are decoded up front and trimmed, so they start the moment something happens.
// Pops, the beam's hum and the music are made in code; the music is rendered once into a loop.
const FILES = ['impactWood_medium', 'impactMetal_medium', 'impactMetal_light', 'impactPlank_medium', 'impactSoft_medium', 'impactGlass_medium', 'impactPlate_medium', 'impactMining', 'impactPunch_heavy', 'impactBell_heavy'].flatMap((n) => [`${n}_000`, `${n}_001`]).concat(['click_002', 'confirmation_002', 'open_002', 'close_002', 'error_004', 'drop_002', 'bookFlip2', 'handleCoins2', 'cloth2', 'metalPot2']);
const KIND = { wood: ['impactWood_medium', 1], metal: ['impactMetal_light', 1], stone: ['impactMining', 1.2], cloth: ['cloth2', 1], building: ['impactPlank_medium', 0.7], plant: ['impactSoft_medium', 1.5], soft: ['impactSoft_medium', 1.2] };
const SCALE = [0, 2, 4, 7, 9]; // major pentatonic: any run of pops sounds like a tune
const note = (m) => 440 * Math.pow(2, (m - 69) / 12);

export class Audio {
  constructor(opts) { this.opts = opts; this.buf = {}; this.last = {}; }
  // Browsers only allow sound after a click or key; call this from one.
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; this.ctx = new C({ latencyHint: 'interactive' });
    const c = this.ctx; this.out = c.createDynamicsCompressor(); this.out.threshold.value = -14; this.out.ratio.value = 5; this.out.attack.value = 0.002; const last = c.createGain(); last.gain.value = 0.72; this.out.connect(last).connect(c.destination); this.sfx = c.createGain(); this.sfx.connect(this.out); this.mus = c.createGain(); this.mus.gain.value = 0; this.mus.connect(this.out); this.apply();
    this.make(); for (const f of FILES) fetch(new URL(`../assets/audio/${f}.ogg`, import.meta.url)).then((r) => r.arrayBuffer()).then((b) => c.decodeAudioData(b)).then((b) => { this.buf[f] = this.trim(b); }).catch(() => {});
    this.hum(); this.music();
  }
  apply() { if (!this.ctx) return; const t = this.ctx.currentTime; this.sfx.gain.setTargetAtTime(this.opts.sound ? 0.9 : 0, t, 0.02); this.mus.gain.setTargetAtTime(this.opts.music ? 0.46 : 0, t, 0.15); }
  trim(b) { const d = b.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < 0.012) i++; i = Math.max(0, i - 30); if (!i) return b; const o = this.ctx.createBuffer(b.numberOfChannels, b.length - i, b.sampleRate); for (let k = 0; k < b.numberOfChannels; k++) o.copyToChannel(b.getChannelData(k).subarray(i), k); return o; }
  synth(name, sec, fn) { const r = this.ctx.sampleRate, n = Math.floor(sec * r), b = this.ctx.createBuffer(1, n, r), d = b.getChannelData(0); let ph = 0; for (let i = 0; i < n; i++) { const t = i / r, [f, a, noise = 0, fold = 0] = fn(t, t / sec); ph += f / r * 6.28318; let v = Math.sin(ph); if (fold) v = Math.sin(v * (1 + fold)); d[i] = (v * (1 - noise) + (Math.random() * 2 - 1) * noise) * a; } this.buf[name] = b; }
  make() {
    this.synth('pop', 0.13, (t) => [330 + 520 * Math.min(1, t / 0.045), Math.min(1, t * 900) * Math.exp(-t * 34)]);
    this.synth('gulp', 0.42, (t, k) => [190 - 90 * k + 60 * Math.sin(t * 42) * (1 - k), Math.min(1, t * 200) * Math.exp(-t * 7) * 0.9, 0, 0.7]);
    this.synth('squeak', 0.17, (t, k) => [780 + 620 * Math.sin(k * 3.1), Math.min(1, t * 300) * (1 - k) * 0.55, 0, 0.5]);
    this.synth('yelp', 0.3, (t, k) => [430 + 260 * Math.sin(k * 3.1) + 24 * Math.sin(t * 70), Math.min(1, t * 120) * (1 - k) * 0.5, 0, 1.4]);
    this.synth('moo', 0.5, (t, k) => [150 + 60 * Math.sin(k * 3.1), Math.min(1, t * 40) * (1 - k) * 0.7, 0, 1.6]);
    this.synth('boom', 0.7, (t) => [95 * Math.exp(-t * 5) + 34, Math.min(1, t * 900) * Math.exp(-t * 6.5), 0.35 * Math.exp(-t * 9)]);
    this.synth('shot', 0.25, (t) => [170 * Math.exp(-t * 13) + 40, Math.exp(-t * 17) * 0.8, 0.5 * Math.exp(-t * 20)]);
    this.synth('whoosh', 0.45, (t, k) => [220 + 500 * k, Math.sin(k * 3.14) * 0.34, 0.75]);
    this.synth('ding', 0.9, (t) => [1318, Math.min(1, t * 900) * Math.exp(-t * 5) * 0.5, 0, 0.25]);
    this.synth('down', 0.6, (t, k) => [420 * Math.pow(0.35, k), Math.min(1, t * 90) * (1 - k) * 0.5, 0, 1]);
  }
  play(name, { gain = 1, rate = 1, gap = 0, delay = 0 } = {}) {
    const c = this.ctx, b = this.buf[name]; if (!c || !b || !this.opts.sound || c.state !== 'running') return; const t = c.currentTime; if (gap && t - (this.last[name] || -9) < gap) return; this.last[name] = t;
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g).connect(this.sfx); s.start(t + delay); this.count = (this.count || 0) + 1;
  }
  either(n, o) { this.play(`${n}_00${Math.random() < 0.5 ? 0 : 1}`, o); }

  eat(kind, q, chain, type) { // q: how big the bite is for this saucer
    const step = Math.min(chain, 24), n = SCALE[step % 5] + 12 * Math.floor(step / 5); this.play('pop', { rate: Math.pow(2, (n - 14) / 12) * (1.15 - Math.min(1, q) * 0.4), gain: 0.32 + 0.4 * Math.min(1, q), gap: 0.028 });
    if (kind === 'animal' && q > 0.15) this.play(type === 'cow' || type === 'elephant' || type === 'cowBig' ? 'moo' : 'squeak', { rate: 0.85 + Math.random() * 0.5, gain: 0.5, gap: 0.09 }); else if (kind === 'human') this.play('yelp', { rate: 0.8 + Math.random() * 0.7, gain: 0.42, gap: 0.12 });
    else if (q > 0.35 && KIND[kind]) { const [f, r] = KIND[kind]; const o = { rate: r * (1.25 - 0.45 * Math.min(1, q)), gain: 0.35 + 0.5 * Math.min(1, q), gap: 0.06 }; if (f === 'cloth2') this.play(f, o); else this.either(f, o); }
    if (q > 0.7) this.play('gulp', { rate: 1.3 - 0.4 * Math.min(1, q), gain: 0.65, gap: 0.12 });
  }

  hum() { const c = this.ctx, o = (this.o1 = c.createOscillator()), p = (this.o2 = c.createOscillator()), v = c.createOscillator(), vg = (this.vg = c.createGain()), g = (this.hg = c.createGain()); o.type = 'sine'; p.type = 'triangle'; o.frequency.value = 220; p.frequency.value = 110; v.frequency.value = 5.6; vg.gain.value = 5; g.gain.value = 0; v.connect(vg); vg.connect(o.frequency); const pg = c.createGain(); pg.gain.value = 0.35; o.connect(g); p.connect(pg).connect(g); g.connect(this.sfx); o.start(); p.start(); v.start(); }
  // Called every frame with the player's state: the saucer sings lower as it grows and higher while it lifts.
  beam(on, R, load, focus, boost) { if (!this.ctx) return; const t = this.ctx.currentTime, f = 300 / Math.pow(Math.max(0.4, R), 0.36) * (1 + 0.32 * load + 0.4 * focus + 0.35 * boost); this.o1.frequency.setTargetAtTime(f, t, 0.07); this.o2.frequency.setTargetAtTime(f / 2, t, 0.07); this.vg.gain.setTargetAtTime(f * 0.018 * (1 + load), t, 0.1); this.hg.gain.setTargetAtTime(on ? 0.022 + 0.04 * load + 0.035 * focus : 0, t, 0.06); }

  // ---------- music: a 16-bar lounge loop with a theremin on top ----------
  async music() {
    const O = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!O) return; const bpm = 118, beat = 60 / bpm, bars = 16, len = bars * 4 * beat, rate = 32000, tail = 1.5, c = new O(2, Math.ceil((len + tail) * rate), rate), out = c.createGain(); out.connect(c.destination);
    const pan = (v) => { const p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); if (p.pan) p.pan.value = v; p.connect(out); return p; }, L = pan(-0.35), M = pan(0), Rr = pan(0.35);
    const tone = (type, f, t, d, g, to, a = 0.005) => { const o = c.createOscillator(), e = c.createGain(); o.type = type; o.frequency.value = f; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(0.0008, t + d); o.connect(e).connect(to); o.start(t); o.stop(t + d + 0.02); return o; };
    const nb = c.createBuffer(1, rate, rate); { const d = nb.getChannelData(0); for (let i = 0; i < rate; i++) d[i] = Math.random() * 2 - 1; } const hiss = (t, d, g, f, to) => { const s = c.createBufferSource(), h = c.createBiquadFilter(), e = c.createGain(); s.buffer = nb; h.type = 'bandpass'; h.frequency.value = f; h.Q.value = 0.8; e.gain.setValueAtTime(g, t); e.gain.exponentialRampToValueAtTime(0.0008, t + d); s.connect(h).connect(e).connect(to); s.start(t, Math.random() * 0.5, d + 0.02); };
    const CH = [[45, 'm'], [50, 'm'], [43, '7'], [48, 'M'], [41, 'M'], [47, 'd'], [40, '7'], [45, 'm'], [45, 'm'], [50, 'm'], [43, '7'], [48, 'M'], [41, 'M'], [38, 'm'], [40, '7'], [40, '7']], Q = { m: [0, 3, 7, 10], M: [0, 4, 7, 11], 7: [0, 4, 7, 10], d: [0, 3, 6, 10] };
    const mel = [[0, 76, 3], [3, 74, 1], [4, 77, 3], [7, 76, 1], [8, 74, 2], [10, 71, 2], [12, 72, 3.5], [16, 72, 3], [19, 74, 1], [20, 74, 2], [22, 77, 2], [24, 76, 1.5], [25.5, 74, 1.5], [27, 71, 1], [28, 69, 3.5], [32, 81, 3], [35, 79, 1], [36, 77, 3], [39, 76, 1], [40, 74, 1], [41, 77, 1], [42, 79, 2], [44, 76, 3.5], [48, 77, 2], [50, 81, 2], [52, 77, 2], [54, 74, 2], [56, 76, 3], [59, 74, 1], [60, 71, 1.5], [61.5, 68, 2.3]];
    CH.forEach(([root, q], b) => { const t = b * 4 * beat, n = Q[q], up = root + 12;
      [[0, 0], [1.5, 7], [2, 12], [3, 7], [3.5, n[1]]].forEach(([p, i]) => { tone('triangle', note(root - 12 + i), t + p * beat, 0.42, 0.34, M, 0.008); tone('sine', note(root - 12 + i), t + p * beat, 0.3, 0.22, M); });
      [[0.5, 0], [1.5, 1], [2.5, 0], [3.5, 1]].forEach(([p, k]) => n.forEach((i, j) => { if ((j + k) % 2) tone('sine', note(up + i + (j === 1 ? 12 : 0)), t + p * beat, 0.75, 0.055, j % 2 ? L : Rr); }));
      if (b % 2) [0, 1, 2, 3].forEach((i) => tone('sine', note(up + 24 + n[(i * 3) % 4]), t + (2 + i * 0.5) * beat, 0.6, 0.03, Rr));
      for (let e = 0; e < 8; e++) { hiss(t + (e * 0.5 + (e % 2 ? 0.08 : 0)) * beat, e % 2 ? 0.05 : 0.09, e % 2 ? 0.05 : 0.08, 7600, Rr); } [1, 3].forEach((p) => hiss(t + p * beat, 0.16, 0.16, 2200, M)); [0, 2, 2.5].forEach((p) => { const o = tone('sine', 120, t + p * beat, 0.16, 0.3, M, 0.002); o.frequency.exponentialRampToValueAtTime(48, t + p * beat + 0.12); });
      [0.75, 1.75, 2.25, 3.25].forEach((p, i) => tone('sine', i % 2 ? 310 : 235, t + p * beat, 0.11, 0.09, L, 0.002)); });
    { const o = c.createOscillator(), v = c.createOscillator(), vg = c.createGain(), g = c.createGain(), o2 = c.createOscillator(), g2 = c.createGain(); v.frequency.value = 5.8; vg.gain.value = 11; v.connect(vg); vg.connect(o.frequency); vg.connect(o2.frequency); g.gain.value = 0; g2.gain.value = 0.18; o2.type = 'triangle'; o.connect(g); o2.connect(g2).connect(g); g.connect(M); o.frequency.value = o2.frequency.value = note(76); for (const [b, n, d] of mel) { const t = b * beat, e = t + d * beat; for (const q of [o, o2]) q.frequency.setTargetAtTime(note(n), t, 0.045); g.gain.setTargetAtTime(0.105, t + 0.02, 0.05); g.gain.setTargetAtTime(0.012, e - 0.12, 0.07); } o.start(0); o2.start(0); v.start(0); o.stop(len); o2.stop(len); v.stop(len); }
    const full = await c.startRendering(); const n = Math.floor(len * rate), loop = this.ctx.createBuffer(2, n, rate); // fold the tail over the start so the loop has no seam
    for (let k = 0; k < 2; k++) { const s = full.getChannelData(k), d = loop.getChannelData(k); d.set(s.subarray(0, n)); for (let i = n; i < s.length; i++) d[i - n] += s[i]; }
    this.tune = this.ctx.createBufferSource(); this.tune.buffer = loop; this.tune.loop = true; this.tune.connect(this.mus); this.tune.start(); if (this.fast) this.tempo(true);
  }
  tempo(fast) { this.fast = fast; if (this.tune) this.tune.playbackRate.setTargetAtTime(fast ? 1.12 : 1, this.ctx.currentTime, 0.4); }
  duck(on) { if (this.ctx && this.opts.music) this.mus.gain.setTargetAtTime(on ? 0.18 : 0.46, this.ctx.currentTime, 0.2); }
  sleep(on) { if (!this.ctx) return; if (on) this.ctx.suspend(); else this.ctx.resume(); }
}
