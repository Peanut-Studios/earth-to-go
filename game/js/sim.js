// The rules: a fixed-step simulation of one run. Pure: no DOM, runs in Node, same seed + same inputs = same run.
import { TYPES, GROUPS, STEP, ROUND, LAST_ORDERS, START_R, growOf, speedOf, beamOf, altOf, FOCUS, BOOST, CHAIN, EAT_MARGIN, keepUp, underdog, RESPAWN, SPECIAL_AT, SPECIALS, RIVALS, HUNGER, ARMY, CLEAN, PATIENCE, PITCH, townById } from './data.js';
import { buildTown, placeCar } from './world.js';
import { makeRng } from './rng.js';
import { think } from './ai.js';

const CELL = 8;
export const IDLE = 0, LIFT = 1, FALL = 2, GONE = 3;

export class Sim {
  constructor({ town = 'valley', seed = 1, mode = 'rush', hunger = null, autoSpecials = false } = {}) {
    this.town = townById(town); this.seed = seed; this.mode = mode; this.rng = makeRng(seed * 31 + 7); this.hunger = HUNGER[hunger || this.town.hunger]; this.autoSpecials = autoSpecials;
    const w = buildTown(this.town, seed); Object.assign(this, { items: w.items, paint: w.paint, roads: w.roads, half: w.half, total: w.total, spawns: w.spawns });
    this.edge = this.half - 6; this.time = 0; this.left = ROUND; this.over = false; this.events = []; this.eaten = 0; this.moving = this.items.filter((it) => it.walk || it.drive); this.falling = []; this.shells = []; this.tanks = []; this.armyTimer = ARMY.first; this.offer = null; this.tickets = []; this.ticketTimer = 1.5; this.ticketId = 0;
    this.n = Math.ceil((this.half * 2) / CELL) + 2; this.grid = Array.from({ length: this.n * this.n }, () => []); for (const it of this.items) this.insert(it);
    const home = this.rng.pick(this.spawns), dist = (s) => Math.hypot(s[0] - home[0], s[1] - home[1]), spots = [home, home, ...this.spawns.filter((s) => s !== home).sort((a, b) => dist(a) - dist(b)).slice(0, 4)], cast = this.rng.pickDistinct(RIVALS, 5);
    this.ufos = [this.makeUfo(0, spots[0], { name: 'You', player: true })];
    if (mode === 'rush') for (let k = 0; k < 5; k++) this.ufos.push(this.makeUfo(k + 1, spots[(k + 1) % spots.length], { ...cast[k] }));
    this.me = this.ufos[0]; this.rank();
  }

  makeUfo(id, [x, z], o) {
    const j = id * 1.3; x += Math.cos(j) * 5 + 3; z += Math.sin(j) * 5 + 3; if (id === 1) { x -= 11; z -= 5; } // the first rival shares your meadow, in plain sight
    return { id, name: o.name, player: !!o.player, color: o.color, trim: o.trim, nerve: o.nerve ?? 0.5, x, z, px: x, pz: z, vx: 0, vz: 0, y: altOf(START_R), py: altOf(START_R), R: START_R, pR: START_R, best: START_R, input: { x: 0, z: 0, focus: false, boost: false }, focus: 0, pfocus: 0, boosting: false, fizz: 0.5, chain: 0, chainT: 0, bestChain: 0, holding: [], specials: {}, picks: 0, alive: true, blocked: null, wall: null, wait: 0, safe: 2, caught: 0, catcher: -1, shield: 0, shieldT: 0, tally: {}, bites: 0, kills: 0, deaths: 0, hits: 0, ticketsDone: 0, bump: 0, ai: { t: this.rng.next() * 0.5, goal: null, mode: 'eat', x, z }, place: 1 };
  }

  // ---------- derived numbers ----------
  level(u, id) { return u.specials[id] || 0; }
  beam(u) { return beamOf(u.R) * (1 + 0.15 * this.level(u, 'plate')) * (1 - (1 - FOCUS.beam) * u.focus); }
  cap(u) { return u.R * (1 + 0.12 * this.level(u, 'belly')) * (1 + (FOCUS.cap - 1) * u.focus); }
  speed(u) { return speedOf(u.R) * (1 + 0.12 * this.level(u, 'wheels')) * (1 - (1 - FOCUS.speed) * u.focus) * (u.boosting ? BOOST.speed : 1); }
  chainBonus(u) { return 1 + Math.min(u.chain, CHAIN.max) * CHAIN.step; }
  get lastOrders() { return !this.solo && this.left <= LAST_ORDERS; }
  get solo() { return this.mode === 'solo'; }
  get share() { return Math.min(1, this.eaten / this.total / CLEAN); } // of the town, 1 is licked clean
  patience(t) { return PATIENCE[t.have * 2 >= t.want ? 1 : 0]; }
  emit(type, o) { this.events.push({ type, ...o }); }

  // ---------- grid ----------
  cellOf(x, z) { const i = Math.max(0, Math.min(this.n - 1, Math.floor((x + this.half) / CELL) + 1)), j = Math.max(0, Math.min(this.n - 1, Math.floor((z + this.half) / CELL) + 1)); return j * this.n + i; }
  insert(it) { it.cell = this.cellOf(it.x, it.z); this.grid[it.cell].push(it); }
  remove(it) { const c = this.grid[it.cell], k = c.indexOf(it); if (k >= 0) { c[k] = c[c.length - 1]; c.pop(); } }
  rehome(it) { const c = this.cellOf(it.x, it.z); if (c !== it.cell) { this.remove(it); it.cell = c; this.grid[c].push(it); } }
  near(x, z, r, fn) {
    const lo = (v) => Math.max(0, Math.floor((v - r + this.half) / CELL) + 1), hi = (v) => Math.min(this.n - 1, Math.floor((v + r + this.half) / CELL) + 1);
    for (let j = lo(z), j1 = hi(z), i0 = lo(x), i1 = hi(x); j <= j1; j++) for (let i = i0; i <= i1; i++) { const c = this.grid[j * this.n + i]; for (let k = c.length - 1; k >= 0; k--) fn(c[k]); }
  }

  // ---------- one step ----------
  step() {
    if (this.over || this.offer) return;
    this.time += STEP; this.left = this.solo ? ROUND : Math.max(0, ROUND - this.time);
    if (!this.said && this.lastOrders) { this.said = true; this.emit('last'); }
    for (const u of this.ufos) { u.px = u.x; u.pz = u.z; u.py = u.y; u.pR = u.R; u.pfocus = u.focus; if (!u.player && u.alive) think(this, u, STEP); }
    for (const u of this.ufos) this.fly(u);
    this.walk(); for (const u of this.ufos) if (u.alive) this.suck(u);
    this.fall(); if (this.ufos.length > 1) this.bites(); if (!this.solo) this.army(); if ((this.tick = (this.tick || 0) + 1) % 15 === 0) this.rank(); this.orders();
    for (const u of this.ufos) this.special(u);
    if (this.left <= 0 || this.eaten >= this.total * (this.solo ? CLEAN : 0.995)) this.finish();
  }
  finish() { this.over = true; this.rank(); this.emit('over'); }
  rank() { const s = [...this.ufos].sort((a, b) => b.R - a.R || a.id - b.id); s.forEach((u, i) => { u.place = i + 1; }); this.order = s; }

  fly(u) {
    if (!u.alive) { u.wait -= STEP; if (u.wait <= 0) this.respawn(u); return; }
    const inp = u.input; let ix = inp.x, iz = inp.z; const m = Math.hypot(ix, iz); if (m > 1) { ix /= m; iz /= m; }
    u.focus += ((inp.focus ? 1 : 0) - u.focus) * Math.min(1, STEP * 9); if (u.focus < 0.001) u.focus = 0;
    u.boosting = inp.boost && !inp.focus && u.fizz > (u.boosting ? 0 : 0.12) && m > 0.1; if (u.boosting) u.fizz = Math.max(0, u.fizz - STEP * BOOST.burn * Math.pow(0.5, this.level(u, 'soda'))); else u.fizz = Math.min(1, u.fizz + STEP * BOOST.trickle);
    const v = this.speed(u), k = 1 - Math.exp(-STEP * (u.boosting ? 9 : 6)); u.vx += (ix * v - u.vx) * k; u.vz += (iz * v - u.vz) * k; u.x += u.vx * STEP; u.z += u.vz * STEP;
    const e = this.edge; if (u.x < -e) { u.x = -e; u.vx = 0; } if (u.x > e) { u.x = e; u.vx = 0; } if (u.z < -e) { u.z = -e; u.vz = 0; } if (u.z > e) { u.z = e; u.vz = 0; }
    // Buildings too big even for a focused beam and taller than the saucer are walls to slide along.
    const cap = this.cap(u) / (1 + (FOCUS.cap - 1) * u.focus) * FOCUS.cap, r = Math.min(u.R * 0.6, 4), top = altOf(u.R) * 0.8; u.wall = null;
    this.near(u.x, u.z, r + 16, (it) => {
      if (!it.solid || it.state !== IDLE || it.need <= cap || it.h < top) return;
      const dx = u.x - it.x, dz = u.z - it.z, ox = it.wx + r - Math.abs(dx), oz = it.wz + r - Math.abs(dz); if (ox <= 0 || oz <= 0) return; if (m > 0.3) u.wall = it;
      if (ox < oz) { u.x += Math.sign(dx || 1) * ox; u.vx *= 0.3; } else { u.z += Math.sign(dz || 1) * oz; u.vz *= 0.3; }
    });
    u.y += (altOf(u.R) - u.y) * Math.min(1, STEP * 4); if (u.safe > 0) u.safe -= STEP; if (u.bump > 0) u.bump -= STEP;
    if (u.chain) { u.chainT -= STEP; if (u.chainT <= 0) { if (u.player && u.chain >= 12) this.emit('chainEnd', { n: u.chain }); u.chain = 0; } }
    if (this.level(u, 'cloche') && !u.shield) { u.shieldT -= STEP; if (u.shieldT <= 0) { u.shield = 1; if (u.player) this.emit('shield'); } }
  }

  respawn(u) {
    let best = null, bd = -1; for (const s of this.spawns) { let d = 1e9; for (const o of this.ufos) if (o !== u && o.alive) d = Math.min(d, Math.hypot(o.x - s[0], o.z - s[1]) - o.R); if (d > bd) { bd = d; best = s; } }
    u.alive = true; u.x = u.px = best[0]; u.z = u.pz = best[1]; u.vx = u.vz = 0; u.safe = RESPAWN.safe; u.caught = 0; u.fizz = Math.max(u.fizz, 0.6); u.y = u.py = altOf(u.R) * 3; this.emit('respawn', { u: u.id });
  }

  walk() {
    const U = this.ufos;
    for (const it of this.moving) {
      if (it.state !== IDLE) continue;
      if (it.drive) {
        if (it.tank) continue; const d = it.drive; d.t += d.v * STEP / PITCH; if (d.t >= 1) { d.t -= 1; d.i += d.dx; d.j += d.dz; this.turn(d); } placeCar(it, this.roads); this.rehome(it); continue;
      }
      const w = it.walk; if (!w) continue; let sx = 0, sz = 0, scare = 0;
      if ((it.id + this.tick) % 6 === 0 || w.run) for (const u of U) { if (!u.alive) continue; const dx = it.x - u.x, dz = it.z - u.z, r = beamOf(u.R) + 2.6 + u.R * 0.5, d2 = dx * dx + dz * dz; if (d2 < r * r) { const d = Math.sqrt(d2) || 1, bell = this.level(u, 'bell') ? -1 : 1; sx += dx / d * bell; sz += dz / d * bell; scare = 1; } }
      const t = TYPES[it.type];
      if (scare) { w.run = 1; const a = Math.atan2(sx, sz) + Math.sin(this.time * 3 + it.id) * 0.5, v = t.walks * 2.1; it.x += Math.sin(a) * v * STEP; it.z += Math.cos(a) * v * STEP; it.ry = a; w.wait = 0.4; w.tx = w.hx; w.tz = w.hz; } else {
        if (w.run) { if ((w.wait -= STEP) <= 0) w.run = 0; }
        if (w.wait > 0) { w.wait -= STEP; continue; }
        const dx = w.tx - it.x, dz = w.tz - it.z, d = Math.hypot(dx, dz); if (d < 0.3) { w.wait = 1 + this.rng.next() * 4; const a = this.rng.next() * 6.28, r = this.rng.next() * w.r; w.tx = w.hx + Math.cos(a) * r; w.tz = w.hz + Math.sin(a) * r; continue; }
        it.x += dx / d * t.walks * 0.7 * STEP; it.z += dz / d * t.walks * 0.7 * STEP; const a = Math.atan2(dx, dz); let q = a - it.ry; q -= Math.round(q / 6.2832) * 6.2832; it.ry += q * Math.min(1, STEP * 7);
      }
      const e = this.half - 2; it.x = Math.max(-e, Math.min(e, it.x)); it.z = Math.max(-e, Math.min(e, it.z)); this.rehome(it);
    }
  }
  // Picks the next street at a crossing: any but the one it came from, or back if it is a dead end.
  turn(d) { const g = this.roads.deg(d.i, d.j), all = [[-1, 0], [1, 0], [0, -1], [0, 1]], ok = all.filter(([x, z], k) => g[k] && !(x === -d.dx && z === -d.dz)); const [x, z] = ok.length ? this.rng.pick(ok) : [-d.dx, -d.dz]; d.dx = x; d.dz = z; }

  suck(u) {
    const B = this.beam(u), cap = this.cap(u), solo = u.player, slurp = (1 + 0.35 * this.level(u, 'slurp')) * (1 + (FOCUS.lift - 1) * u.focus) * (u.boosting ? 0.6 : 1);
    let stop = null; this.near(u.x, u.z, B + 9, (it) => {
      if (solo && it.state === IDLE && it.need > cap && Math.abs(it.x - u.x) < it.wx + B * 0.35 && Math.abs(it.z - u.z) < it.wz + B * 0.35 && (!stop || it.need < stop.need)) stop = it;
      if (it.state === LIFT || it.state === GONE) return; const dx = it.x - u.x, dz = it.z - u.z, d = Math.hypot(dx, dz), reach = B - Math.min(it.need * 0.35, B * 0.3); if (d > reach) { return; }
      if (it.need <= cap) { if (it.state === FALL) this.falling.splice(this.falling.indexOf(it), 1); it.state = LIFT; it.by = u.id; u.holding.push(it); it.lift = Math.max(0, Math.min(0.5, it.y / u.y)); if (u.player && it.need > u.R * 0.55) this.emit('grab', { it }); } else if (it.need <= cap * 1.5) it.wob = 0.25;
    }); if (solo) u.blocked = stop || u.wall;
    for (let k = u.holding.length - 1; k >= 0; k--) {
      const it = u.holding[k], q = it.need / cap, dx = u.x - it.x, dz = u.z - it.z;
      if (Math.hypot(dx, dz) > B * 1.45 + 0.4) { this.drop(it); u.holding.splice(k, 1); continue; }
      it.lift += STEP * slurp / (0.14 + 0.85 * q * q); const pull = 1 - Math.exp(-STEP * (1.5 + 10 * it.lift * it.lift)); it.x += dx * pull; it.z += dz * pull; it.y = u.y * it.lift * it.lift; it.ry += STEP * (1.5 + 5 * it.lift) * (it.id % 2 ? 1 : -1) * (it.need > 3 ? 0.25 : 1);
      if (it.lift >= 1) { u.holding.splice(k, 1); this.eat(u, it); } else this.rehome(it);
    }
  }
  drop(it) { it.state = FALL; it.by = -1; it.vy = 0; it.lift = 0; this.falling.push(it); }
  fall() {
    for (let k = this.falling.length - 1; k >= 0; k--) { const it = this.falling[k]; it.vy -= 26 * STEP; it.y += it.vy * STEP; if (it.y <= 0) { it.y = 0; it.state = IDLE; it.wob = 0.3; if (it.walk) { it.walk.hx = it.x; it.walk.hz = it.z; } if (it.drive) { it.drive = null; } this.falling.splice(k, 1); this.emit('land', { it }); } }
  }

  grow(u, amount) { u.R += amount; if (u.R > u.best) u.best = u.R; }
  eat(u, it) {
    it.state = GONE; this.remove(it); if (!it.extra) this.eaten += it.need; if (it.tank) this.tanks.splice(this.tanks.indexOf(it), 1);
    const q = Math.min(1.35, it.need / u.R); if (q > 0.11) { u.chain++; u.chainT = CHAIN.window * (1 + 0.6 * this.level(u, 'gum')); u.bestChain = Math.max(u.bestChain, u.chain); }
    const small = this.level(u, 'menu') && q < 0.45 ? 2 : 1, g = growOf(u.R) * u.R * q * q * this.chainBonus(u) * small * (this.lastOrders ? 1.5 : 1) * (u.player ? underdog(u.R, this.order[0].R) : this.hunger.grow * keepUp(u.R, this.me.R)) * (it.extra ? 2 : 1);
    this.grow(u, g); u.fizz = Math.min(1, u.fizz + 0.008 + 0.07 * q); u.bites++; u.tally[it.group] = (u.tally[it.group] || 0) + 1; u.big = !u.big || it.need > u.big.need ? it : u.big;
    if (u.player || Math.hypot(u.x - this.me.x, u.z - this.me.z) < 60) this.emit('eat', { u: u.id, it, q, g });
    if (u.player) this.fill(it);
  }

  // ---------- order tickets (player only) ----------
  orders() {
    if (this.tickets.length < 2 && (this.ticketTimer -= STEP) <= 0) { this.newTicket(); this.ticketTimer = 3.5; }
    if (this.tick % 20 === 0) for (const t of [...this.tickets]) {
      t.near = this.nearest(t.group); const out = !t.near && !this.me.holding.some((it) => it.group === t.group);
      if (out && t.have * 2 >= t.want) this.pay(t); // the town ran out: what is on the plate will do
      else if (out || this.time - t.at > this.patience(t)) { this.tickets.splice(this.tickets.indexOf(t), 1); this.emit('ticketLost', { t, out }); }
    }
  }
  nearest(group) { let b = null, bd = 1e9; const cap = this.me.R * 1.5; for (const it of this.items) if (it.group === group && it.state === IDLE && it.need < cap) { const d = (it.x - this.me.x) ** 2 + (it.z - this.me.z) ** 2; if (d < bd) { bd = d; b = it; } } return b; }
  newTicket() {
    const R = this.me.R, S = new Map(); for (const it of this.items) { if (it.state !== IDLE || it.extra || it.need > R * 1.12 || it.need < R * 0.2) continue; const d = Math.hypot(it.x - this.me.x, it.z - this.me.z); let s = S.get(it.group); if (!s) S.set(it.group, s = { n: 0, need: 0, near: 1e9 }); s.n++; s.need += it.need; s.near = Math.min(s.near, d); }
    const used = this.tickets.map((t) => t.group).concat(this.lastGroup), ok = [...S].filter(([g, s]) => s.n >= 3 && !used.includes(g) && g !== 'tankUnit' && s.near < 45 + R * 10); if (!ok.length) return;
    const [group, s] = this.rng.pick(ok), q = s.need / s.n / R; const want = Math.max(2, Math.min(10, Math.floor(s.n * 0.6), Math.round((q > 0.8 ? 3 : q > 0.5 ? 5 : 8) + this.rng.next() * 3))); this.lastGroup = group;
    const t = { id: ++this.ticketId, group, want, have: 0, near: this.nearest(group), at: this.time }; this.tickets.push(t); this.emit('ticket', { t });
  }
  fill(it) {
    const t = this.tickets.find((k) => k.group === it.group); if (!t) return; t.have++; t.at = this.time; if (t.have < t.want) return void this.emit('ticketBit', { t });
    this.pay(t);
  }
  pay(t) {
    const u = this.me, pay = 0.07 * (1 + 0.6 * this.level(u, 'tip')); this.grow(u, u.R * pay); u.fizz = 1; u.ticketsDone++; this.tickets.splice(this.tickets.indexOf(t), 1); this.ticketTimer = Math.max(this.ticketTimer, 1.2); this.emit('ticketDone', { t, pay });
  }

  // ---------- saucer eats saucer ----------
  bites() {
    for (const b of this.ufos) {
      if (!b.alive) continue; let by = null; if (b.safe <= 0) for (const a of this.ufos) if (a !== b && a.alive && a.R > b.R * EAT_MARGIN && Math.hypot(a.x - b.x, a.z - b.z) < this.beam(a) * 0.95 && (!by || a.R > by.R)) by = a;
      if (!by) { b.caught = Math.max(0, b.caught - STEP * 1.5); if (!b.caught) b.catcher = -1; continue; }
      if (b.catcher !== by.id && b.caught === 0 && (b.player || by.player)) this.emit('caught', { u: b.id, by: by.id }); b.catcher = by.id; b.caught += STEP / 1.15 * (1 + 0.5 * by.focus); const p = STEP * 1.6 * b.caught; b.x += (by.x - b.x) * p; b.z += (by.z - b.z) * p;
      if (b.caught < 1) continue;
      if (b.shield) { b.shield = 0; b.shieldT = 15; b.safe = 2.5; b.caught = 0; this.emit('blocked', { u: b.id }); continue; }
      const q = b.R / by.R; this.grow(by, by.R * 0.16 * q * q * (by.player ? 1 : this.hunger.grow)); by.kills++; by.fizz = 1; b.deaths++; b.alive = false; b.wait = RESPAWN.wait; for (const it of b.holding) this.drop(it); b.holding = []; b.R = Math.max(START_R, b.R * RESPAWN.keep); b.chain = 0; b.boosting = false; b.focus = 0; this.emit('gulp', { u: b.id, by: by.id });
    }
  }

  // ---------- the army ----------
  army() {
    this.armyTimer -= STEP; if (this.armyTimer <= 0 && this.roads.edges.length) {
      this.armyTimer = ARMY.every * (this.town.stars >= 3 ? 0.8 : 1); if (this.tanks.length < ARMY.max) {
        const lead = this.order[0]; let e = null, be = -1; for (let k = 0; k < 10; k++) { const c = this.rng.pick(this.roads.edges), d = Math.hypot(this.roads.line(c[0]) - lead.x, this.roads.line(c[1]) - lead.z), s = d > 70 && d < 260 ? 500 - d : 0; if (s > be) { be = s; e = c; } }
        const big = this.time > ARMY.bigAt && this.rng.next() < 0.6, type = big ? 'missileTruck' : 'tankUnit', t = TYPES[type];
        const it = { id: this.items.length, type, x: 0, z: 0, y: 0, ry: 0, s: 1, need: t.need, group: t.group, wx: 1, wz: 1, h: t.dy, solid: false, ta: null, tb: '#6f8a4e', walk: null, drive: { i: e[0], j: e[1], dx: e[2], dz: e[3], t: 0.2, v: 7 }, state: IDLE, lift: 0, by: -1, vy: 0, wob: 0, spin: 0, tank: true, extra: true, big, reload: 2 };
        placeCar(it, this.roads); this.items.push(it); this.insert(it); this.moving.push(it); this.tanks.push(it); if (!this.warned) { this.warned = true; this.aimed = lead; this.emit('army', { u: lead.id }); }
      }
    }
    let lead = this.order[0]; for (const u of this.ufos) if (u.alive && (!lead.alive || u.R > lead.R)) lead = u; // only ever the biggest saucer
    if (this.warned && lead !== this.aimed && lead.R > 1) { this.aimed = lead; if (lead.player) this.emit('aimed'); }
    for (const it of this.tanks) {
      if (it.state !== IDLE) continue; const u = lead.alive && lead.R >= 0.9 && Math.hypot(lead.x - it.x, lead.z - it.z) < ARMY.range + lead.R * 3 ? lead : null; it.reload -= STEP;
      const d = it.drive; if (!d) continue; const dist = Math.hypot(lead.x - it.x, lead.z - it.z);
      if (dist > 26) { d.t += d.v * STEP / PITCH; if (d.t >= 1) { d.t -= 1; d.i += d.dx; d.j += d.dz; const g = this.roads.deg(d.i, d.j), all = [[-1, 0], [1, 0], [0, -1], [0, 1]]; let b = null, bd = 1e9; all.forEach(([x, z], k) => { if (!g[k] || (x === -d.dx && z === -d.dz)) return; const q = Math.hypot(this.roads.line(d.i + x) - lead.x, this.roads.line(d.j + z) - lead.z); if (q < bd) { bd = q; b = [x, z]; } }); [d.dx, d.dz] = b || [-d.dx, -d.dz]; } }
      placeCar(it, this.roads); this.rehome(it);
      if (u && it.reload <= 0) { it.reload = ARMY.reload * (0.85 + this.rng.next() * 0.4); const f = ARMY.flight, r = (2.2 + u.R * 0.75) * (it.big ? 1.3 : 1), sp = u.R * 0.6; const s = { x0: it.x, z0: it.z, x: u.x + u.vx * f * 0.85 + (this.rng.next() - 0.5) * sp, z: u.z + u.vz * f * 0.85 + (this.rng.next() - 0.5) * sp, t: 0, f, r, big: it.big, at: u.id }; this.shells.push(s); this.emit('shot', { s, it }); }
    }
    for (let k = this.shells.length - 1; k >= 0; k--) {
      const s = this.shells[k]; s.t += STEP; if (s.t < s.f) continue; this.shells.splice(k, 1); this.emit('boom', { s });
      for (const u of this.ufos) {
        if (!u.alive || u.safe > 0 || Math.hypot(u.x - s.x, u.z - s.z) > s.r + u.R * 0.25) continue;
        if (u.shield) { u.shield = 0; u.shieldT = 15; this.emit('blocked', { u: u.id }); continue; }
        const lose = u.R * (s.big ? ARMY.bigLose : ARMY.lose); u.R = Math.max(START_R, u.R - lose); u.chain = 0; u.bump = 0.5; u.hits++; this.emit('hit', { u: u.id, lose }); this.spill(u);
      }
    }
  }
  spill(u) { // some of what was lost lands around as boxes anyone can eat
    const t = TYPES.takeout; for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283 + this.rng.next(), d = this.beam(u) * (1.3 + this.rng.next() * 0.8), s = Math.max(1, u.R * 1.6); const it = { id: this.items.length, type: 'takeout', x: u.x + Math.cos(a) * d, z: u.z + Math.sin(a) * d, y: u.y, ry: a, s, need: Math.min(u.R * 0.5, t.need * s), group: 'takeout', wx: 0.4 * s, wz: 0.4 * s, h: s, solid: false, ta: null, tb: null, walk: null, drive: null, state: FALL, lift: 0, by: -1, vy: 2, wob: 0, spin: 0, extra: true }; this.items.push(it); this.insert(it); this.falling.push(it); }
  }

  // ---------- specials: pick one of three ----------
  special(u) {
    if (!u.alive || u.picks >= SPECIAL_AT.length || u.R < SPECIAL_AT[u.picks]) return; const ok = SPECIALS.filter((s) => this.level(u, s.id) < s.max), three = this.rng.pickDistinct(ok, 3); u.picks++;
    if (u.player && !this.autoSpecials) { this.offer = three; this.emit('offer'); } else this.give(u, this.rng.pick(three).id);
  }
  give(u, id) { u.specials[id] = (u.specials[id] || 0) + 1; if (id === 'cloche') u.shield = 1; this.emit('special', { u: u.id, id }); }
  choose(k) { if (!this.offer) return; const s = this.offer[k]; if (!s) return; this.offer = null; this.give(this.me, s.id); this.me.safe = Math.max(this.me.safe, 1); }

  // ---------- the bill ----------
  result() {
    const u = this.me, share = this.solo ? this.share : 0, par = this.town.par, clean = share >= 1; const goals = this.mode === 'rush' ? [u.place === 1, u.R * 2 >= this.town.size, u.ticketsDone >= this.town.tickets] : [clean, clean && this.time <= par[0], clean && this.time <= par[1]];
    return { mode: this.mode, town: this.town.id, place: u.place, of: this.ufos.length, size: u.R * 2, share, clean, time: this.time, tickets: u.ticketsDone, chain: u.bestChain, kills: u.kills, hits: u.hits, bites: u.bites, big: u.big?.type, tally: Object.entries(u.tally).map(([g, n]) => ({ g, n, name: n === 1 ? GROUPS[g].one : GROUPS[g].many })).sort((a, b) => b.n - a.n), goals };
  }
}
