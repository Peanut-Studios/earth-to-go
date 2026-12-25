// Starts everything and runs the clock: fixed rule steps, blended drawing, and a watch on how smoothly it runs.
import { STEP, TOWNS, SAUCERS, TYPES, GROUPS } from './data.js';
import { Sim } from './sim.js';
import { Scene } from './scene.js';
import { Ui } from './ui.js';
import { Input } from './input.js';
import { Audio } from './audio.js';
import { load, store, allStars } from './save.js';

const query = new URLSearchParams(location.search), manual = query.has('manual'), seed0 = +query.get('seed') || 0;
const canvas = document.getElementById('view');

class App {
  constructor() { this.save = load(); this.audio = new Audio(this.save); this.scene = new Scene(canvas); this.scene.noShake = !this.save.shake; this.input = new Input(canvas); this.ui = new Ui(this); this.state = 'load'; this.acc = 0; this.last = 0; this.paused = false; this.frames = { hz: 60, list: [], drawn: 0, turn: 0, late: 0, level: 0, t: 0, fps: 0, share: 1 }; }
  async boot() {
    await Promise.all([this.scene.load(), document.fonts.load('20px Swanky'), document.fonts.load('20px Josefin')]); this.size(); addEventListener('resize', () => this.size());
    addEventListener('keydown', (e) => this.key(e)); addEventListener('blur', () => { if (this.state === 'play' && !manual) this.pause(); }); document.addEventListener('visibilitychange', () => { this.last = 0; if (document.hidden) { if (this.state === 'play') this.pause(); this.audio.sleep(true); } else this.audio.sleep(false); });
    this.menu(); document.body.dataset.ready = '1'; if (!manual) requestAnimationFrame((t) => this.frame(t));
  }
  size() { this.scene.resize(innerWidth, innerHeight, devicePixelRatio || 1); this.redraw = true; this.stillDrawn = 0; }

  // ---------- going from screen to screen ----------
  menu() { // behind the menu a quiet town plays by itself
    this.state = 'menu'; this.paused = false; this.ui.close(); this.ui.menu(); this.ui.screen('menu'); this.audio.tempo(false); this.audio.duck(false); this.preview();
  }
  preview() { const sim = new Sim({ town: this.save.town, seed: seed0 || 11, mode: 'solo', autoSpecials: true }); sim.me.R = sim.me.pR = 1.7; const [x, z] = sim.spawns[1] || sim.spawns[0]; Object.assign(sim.me, { x: x + 9, px: x + 9, z: z + 4, pz: z + 4, y: 4, py: 4 }); sim.demo = true; this.sim = sim; this.scene.menu = 1; this.scene.setSim(sim, this.save.saucer); this.scene.wanted = []; this.redraw = true; }
  start() {
    const s = this.save; this.audio.start(); this.audio.play('confirmation_002', { gain: 0.6 }); s.runs++; store(s); const seed = seed0 || 1 + Math.floor(Math.random() * 1e6);
    this.sim = new Sim({ town: s.town, seed, mode: s.mode, hunger: s.hunger === 'auto' ? null : s.hunger }); this.scene.menu = 0; this.scene.setSim(this.sim, s.saucer); this.ui.close(); this.ui.begin(this.sim); this.ui.screen('play'); this.state = 'play'; this.paused = false; this.acc = 0; this.input.clear(); this.audio.tempo(false); this.audio.duck(false); this.aimedAt = -99; this.ui.lost = new Set();
    this.ui.call(TOWNS.find((t) => t.id === s.town).name, s.mode === 'solo' ? 'No rivals, no clock. Eat the whole town.' : 'Be the biggest saucer when the kitchen closes');
  }
  pause() { if (this.state !== 'play' || this.paused || this.sim.offer || this.sim.over) return; this.paused = true; this.ui.pause(); this.audio.duck(true); }
  resume() { this.paused = false; this.ui.close(); this.audio.duck(false); this.last = 0; this.input.clear(); }
  act(name, d) {
    const s = this.save, tap = () => this.audio.play('click_002', { gain: 0.5 });
    if (name === 'play' || name === 'again') this.start(); else if (name === 'menu') { tap(); this.menu(); } else if (name === 'pause') this.pause(); else if (name === 'resume') { tap(); this.resume(); } else if (name === 'bill') { this.resume(); this.sim.finish(); this.flush(); } else if (name === 'special') { if (this.sim.offer) { this.sim.choose(+d.i); this.ui.close(); this.audio.duck(false); this.audio.play('metalPot2', { gain: 0.6 }); this.last = 0; } } else if (name === 'town') { const t = TOWNS.find((q) => q.id === d.id); if (allStars(s) < t.stars) { this.audio.play('error_004', { gain: 0.4 }); return; } tap(); if (s.town !== d.id) { s.town = d.id; store(s); this.ui.menu(); this.preview(); } } else if (name === 'saucer') { const c = SAUCERS.find((q) => q.id === d.id); if (allStars(s) < c.stars) { this.audio.play('error_004', { gain: 0.4 }); return; } tap(); s.saucer = d.id; store(s); this.ui.menu(); this.preview(); } else if (name === 'mode' || name === 'hunger') { tap(); s[name] = name === 'hunger' && d.id === TOWNS.find((q) => q.id === s.town).hunger ? 'auto' : d.id; store(s); this.ui.menu(); } else if (name === 'opt') { s[d.id] = !s[d.id]; store(s); this.audio.apply(); this.scene.noShake = !s.shake; tap(); for (const e of document.querySelectorAll(`[data-act=opt][data-id=${d.id}]`)) { e.classList.toggle('on', s[d.id]); e.setAttribute('aria-pressed', s[d.id]); } }
  }
  key(e) { if (e.repeat) return; if (this.sim?.offer && /^(Digit|Numpad)[123]$/.test(e.code)) this.act('special', { i: +e.code.slice(-1) - 1 }); else if (e.code === 'Escape' || e.code === 'KeyP') { if (this.paused) this.resume(); else this.pause(); } }

  // ---------- one rule step and what it sets off ----------
  step() {
    const sim = this.sim; if (this.state === 'menu') { this.drift(sim); sim.step(); sim.events.length = 0; return; }
    if (!this.bot) this.input.read(sim.me.input, this.scene.project(sim.me.x, sim.me.y * 0.5, sim.me.z), this.scene.h); else this.bot(sim); sim.step(); this.flush(); this.hints(sim);
  }
  flush() { const list = this.sim.events.splice(0); for (const e of list) this.event(e); }
  drift(sim) { const t = sim.time * 0.25, u = sim.me; u.R = 1.7; const [x, z] = sim.spawns[1] || sim.spawns[0]; const tx = x + Math.cos(t) * 13, tz = z + Math.sin(t) * 9; u.input.x = (tx - u.x) * 0.1; u.input.z = (tz - u.z) * 0.1; sim.left = 100; sim.time %= 1000; sim.picks = 9; u.picks = 9; }
  event(e) {
    const { sim, audio: a, ui } = this, me = sim.me, mine = e.u === 0; this.scene.event(e);
    if (e.type === 'eat') { if (mine) a.eat(TYPES[e.it.type].kind, e.q, me.chain, e.it.type); else if (e.q > 0.5) a.play('pop', { rate: 0.6, gain: 0.12, gap: 0.1 }); }
    else if (e.type === 'land') { if (Math.hypot(e.it.x - me.x, e.it.z - me.z) < 12 + me.R * 6) a.either('impactSoft_medium', { gain: Math.min(0.7, 0.2 + e.it.need / me.R * 0.4), rate: 0.9, gap: 0.06 }); } else if (e.type === 'chainEnd') a.play('down', { gain: 0.3 });
    else if (e.type === 'ticket') a.play('bookFlip2', { gain: 0.5 }); else if (e.type === 'ticketBit') a.play('ding', { rate: 1 + e.t.have / e.t.want * 0.5, gain: 0.35 }); else if (e.type === 'ticketDone') { a.play('handleCoins2', { gain: 0.9 }); a.play('ding', { rate: 1.5, gain: 0.5 }); a.play('ding', { rate: 2, gain: 0.4, delay: 0.1 }); ui.call('Order up!', `Ticket filled: ${Math.round(e.pay * 100)}% bigger and a full tank of fizz`); }
    else if (e.type === 'offer') { a.play('open_002', { gain: 0.6 }); a.duck(true); ui.offer(sim.offer, me, this.input.touch); }
    else if (e.type === 'caught') { if (mine) { a.play('error_004', { gain: 0.8 }); ui.call('You are on the menu!', `${sim.ufos[e.by].name} has you. Boost away!`); } else if (e.by === 0) a.play('whoosh', { gain: 0.5 }); }
    else if (e.type === 'gulp') { const w = sim.ufos[e.u].name, by = sim.ufos[e.by].name; if (e.by === 0) { a.play('gulp', { gain: 1, rate: 0.7 }); a.play('impactBell_heavy_000', { gain: 0.6 }); ui.call(`You swallowed ${w}!`); } else if (mine) { a.play('gulp', { gain: 1, rate: 0.55 }); a.play('down', { gain: 0.7 }); ui.call(`${by} swallowed you!`, 'Back in a moment, a little smaller'); } }
    else if (e.type === 'last') { a.play('impactBell_heavy_000', { gain: 0.9 }); a.play('impactBell_heavy_001', { gain: 0.9, delay: 0.35 }); a.tempo(true); ui.call('Last orders!', 'Everything is worth half as much again'); }
    else if (e.type === 'ticketLost') { (ui.lost ||= new Set()).add(e.t.id); a.play('close_002', { gain: 0.6 }); ui.tip(e.out ? `No ${GROUPS[e.t.group].many} left in town. That order is off` : `The customer got tired of waiting for ${GROUPS[e.t.group].many}`); }
    else if (e.type === 'aimed') { if (sim.time - (this.aimedAt || -99) > 25 || sim.time < this.aimedAt) { this.aimedAt = sim.time; a.play('down', { gain: 0.5, rate: 0.8 }); ui.call('You are the biggest!', 'Now the army aims at you. Stay out of the red circles'); } }
    else if (e.type === 'army') { ui.call('The army is here', e.u === 0 ? 'You are the biggest, so it aims at you. Stay out of the red circles!' : `It only aims at the biggest saucer: ${sim.ufos[e.u].name}`); a.play('down', { gain: 0.6, rate: 0.7 }); }
    else if (e.type === 'shot') { const d = Math.hypot(e.it.x - me.x, e.it.z - me.z); if (d < 90) a.play('shot', { gain: 0.6 * (1 - d / 110) }); } else if (e.type === 'boom') { const d = Math.hypot(e.s.x - me.x, e.s.z - me.z), r = 30 + me.R * 9; if (d < r) a.play('boom', { gain: 0.9 * (1 - d / r * 0.7), rate: e.s.big ? 0.8 : 1 }); }
    else if (e.type === 'hit') { if (mine) { a.either('impactMetal_medium', { gain: 1 }); a.play('down', { gain: 0.5 }); } } else if (e.type === 'blocked') { if (mine) { a.play('impactBell_heavy_001', { gain: 0.8, rate: 1.4 }); ui.call('Blocked!', 'The silver cloche took it'); } } else if (e.type === 'shield') a.play('ding', { gain: 0.3 }); else if (e.type === 'respawn' && mine) a.play('whoosh', { gain: 0.6 });
    else if (e.type === 'over') this.finish();
  }
  hints(sim) { // a first run gets three short tips, once each
    const s = this.save.tips, t = sim.time, touch = this.input.touch, say = (k, text) => { if (s[k]) return; s[k] = true; store(this.save); this.ui.tip(text); };
    if (t > 1.2) say('fly', touch ? 'Drag to fly. Small things go up by themselves' : 'Move the <b>mouse</b> to fly. Small things go up by themselves'); if (t > 9) say('stay', 'Heavy things need a moment in the beam. Slow down over them'); if (t > 17) say('chain', 'Keep eating without a pause: a long chain makes you grow twice as fast'); if (t > 26) say('focus', touch ? 'Hold <b>Focus</b> to lift something a bit too big for you' : 'Hold <kbd>Space</kbd> or <b>left click</b> to lift something a bit too big for you'); if (t > 36) say('boost', touch ? 'Hold <b>Boost</b> to dash. Eating refills your fizz' : 'Hold <kbd>Shift</kbd> or <b>right click</b> to boost. Eating refills your fizz');
  }
  finish() {
    const r = this.sim.result(), s = this.save, before = allStars(s), old = Array.isArray(s.stars[r.town]) ? s.stars[r.town] : [false, false, false]; let record = false;
    if (r.mode === 'rush') { s.stars[r.town] = r.goals.map((g, i) => g || !!old[i]); if (r.size > (s.best[r.town] || 0)) { record = !!s.best[r.town]; s.best[r.town] = r.size; } } else { if (r.clean ? r.time < (s.clean[r.town] || 1e9) : r.share > (s.solo[r.town] || 0)) record = !!(r.clean ? s.clean[r.town] : s.solo[r.town]); s.solo[r.town] = Math.max(s.solo[r.town] || 0, r.share); if (r.clean) s.clean[r.town] = Math.min(s.clean[r.town] || 1e9, r.time); }
    const now = allStars(s), fresh = TOWNS.filter((t) => t.stars > before && t.stars <= now).map((t) => `New town open: ${t.name}`).concat(SAUCERS.filter((c) => c.stars > before && c.stars <= now).map((c) => `New saucer: ${c.name}`)); store(s); this.state = 'over'; this.audio.beam(false, 1, 0, 0, 0); this.audio.tempo(false); this.audio.play(r.goals.some(Boolean) ? 'handleCoins2' : 'close_002', { gain: 0.9 }); this.ui.bill(r, fresh, record); this.result = r;
  }

  // ---------- the clock ----------
  frame(t) {
    requestAnimationFrame((q) => this.frame(q)); if (document.hidden) return; const F = this.frames, dt = this.last ? Math.min(0.25, (t - this.last) / 1000) : 0; this.last = t; if (dt > 0) this.watch(dt);
    const still = this.state === 'over' || this.paused || !!this.sim?.offer, share = this.state === 'play' && !still ? F.share * (this.save.half ? 2 : 1) : Math.max(1, Math.round(F.hz / 30)); // calm screens draw at about 30
    this.owed = (this.owed || 0) + dt; if (++F.turn < share && !this.redraw) return; F.turn = 0; const d = this.owed; this.owed = 0; if (still && !this.redraw && this.stillDrawn > 40) return; this.stillDrawn = still ? (this.stillDrawn || 0) + 1 : 0; this.redraw = false; this.tickAndDraw(d); F.drawn++;
  }
  tickAndDraw(dt) {
    const live = (this.state === 'play' || this.state === 'menu') && !this.paused && !this.sim.offer; if (live) { this.acc = Math.min(this.acc + dt, 0.1); while (this.acc >= STEP) { this.acc -= STEP; this.step(); if (this.sim.offer || this.sim.over) { this.acc = 0; break; } } }
    const k = live ? this.acc / STEP : 1; this.look(); this.scene.draw(k, Math.min(dt, 0.05)); if (this.state === 'play') this.ui.play(k);
    if (live && this.state === 'play') { const m = this.sim.me, B = this.sim.beam(m); let load = 0; for (const it of m.holding) load += it.need / m.R; this.audio.beam(m.alive, m.R, Math.min(1, load * 0.7), m.focus, m.boosting ? 1 : 0, B); } else this.audio.beam(false, 1, 0, 0, 0);
  }
  look() { // which things get a yellow ring: the closest few on each ticket
    if (this.state !== 'play') return; if ((this.lookT = (this.lookT || 0) + 1) % 12) return; const s = this.sim, out = [], r = 14 + s.me.R * 9; for (const t of s.tickets) { const c = []; s.near(s.me.x, s.me.z, r, (it) => { if (it.group === t.group && it.state === 0 && it.need < s.cap(s.me) * 1.3) c.push([Math.hypot(it.x - s.me.x, it.z - s.me.z), it]); }); c.sort((a, b) => a[0] - b[0]); for (const [, it] of c.slice(0, 5)) out.push(it); } this.scene.wanted = out;
  }
  // Learns the screen's refresh rate, and gives up picture detail (then every other frame) if frames keep coming late.
  watch(dt) {
    const F = this.frames; F.list.push(dt); F.t += dt; if (F.list.length < 90) return; const s = [...F.list].sort((a, b) => a - b), mid = s[45], hz = Math.round(1 / mid), want = [30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 165, 180, 240].reduce((a, b) => (Math.abs(b - hz) < Math.abs(a - hz) ? b : a)); if (!F.known || want > F.hz) { F.hz = want; F.known = true; }
    const late = F.list.filter((d) => d > 1.6 / F.hz).length; F.fps = Math.round(F.drawn / F.t); if (this.state === 'play' && !this.paused) { F.late = late > 14 ? F.late + 1 : Math.max(0, F.late - 0.5); if (F.late >= 2) { F.late = 0; if (F.level < 3) { F.level++; this.scene.setScale([1, 0.82, 0.66, 0.52][F.level]); } else if (F.share < 2 && F.hz > 70) F.share = 2; } }
    F.list.length = 0; F.t = 0; F.drawn = 0; if (this.state === 'menu') this.ui.stats(`Screen ${F.hz} Hz, menu drawn at ${F.fps} fps${this.lastPlay ? `, last game at ${this.lastPlay} fps` : ''}. ${this.gpu ||= this.scene.gpu()}`); else if (this.state === 'play' && !this.paused && !this.sim.offer) this.lastPlay = F.fps;
  }
}

const app = new App();
// For the tests: ?manual stops the clock; advance() runs it by hand, bot(level) plays.
window.__pw = { app, get sim() { return app.sim; }, get state() { return app.state; }, advance(sec) { for (let i = Math.round(sec / STEP); i > 0 && !app.sim.over && !app.sim.offer; i--) app.step(); }, draw(dt = 1 / 60) { app.look(); app.scene.wanted ||= []; app.scene.draw(1, dt); if (app.state === 'play' || app.state === 'over') app.ui.play(1); }, async bot(level = 'starving') { const { Bot } = await import('./bot.js'); const b = new Bot(level); app.bot = (s) => b.act(s); app.botPick = b; } };
app.boot();
