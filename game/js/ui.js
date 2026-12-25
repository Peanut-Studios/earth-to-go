// The interface: menu, everything over the picture while playing, and the cards. Reads the Sim, never changes the rules.
import { TOWNS, SAUCERS, HUNGER, GROUPS, TYPES, EAT_MARGIN, NAMED, townById } from './data.js';
import { starsOf, allStars } from './save.js';
import { viewSize } from './scene.js';

const $ = (q) => document.querySelector(q), IDS = Object.keys(GROUPS), el = (h) => { const d = document.createElement('div'); d.innerHTML = h; return d.firstElementChild; };
const pic = (g) => { const i = IDS.indexOf(g); return `background-position:${(i % 8) / 7 * 100}% ${Math.floor(i / 8) / 5 * 100}%`; };
const cap = (s) => s[0].toUpperCase() + s.slice(1), clock = (s) => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, '0')}`;
export const size = (m) => (m < 10 ? m.toFixed(1) : m.toFixed(m < 100 ? 1 : 0));
const ICONS = {
  plate: '<circle cx="16" cy="16" r="11"/><circle cx="16" cy="16" r="6"/><path d="M1.5 16h2M28.5 16h2"/>', belly: '<path d="M12 4v7c-6 1-8 5-8 9 0 6 6 9 13 8 7-1 11-6 11-12 0-5-3-8-7-8-2 0-4 1-4 3"/><path d="m11 20 4 3 6-6"/>', straw: '<path d="M8 12h16l-2.5 16h-11zM17 12l3-10 6 1"/><path d="M10 18h12"/>', skate: '<path d="M8 3h8v9l8 3c3 1 4 3 4 6H6c1-6 2-12 2-18z"/><circle cx="10" cy="26" r="2.7"/><circle cx="23" cy="26" r="2.7"/><path d="M13 7h3M13 10h3"/>', soda: '<path d="M12 2h8M13 2v6c-3 3-4 5-4 9v13h14V17c0-4-1-6-4-9V2"/><path d="M9 18h14M9 24h14"/>', gum: '<circle cx="19" cy="13" r="10"/><path d="M9 17c-4 1-6 4-7 8M15 8c1-1 3-2 5-2"/>', tip: '<circle cx="16" cy="16" r="12"/><path d="M20 11c-1-2-8-3-8 1s8 3 8 7-8 3-9 0M16 6v20"/>', cloche: '<path d="M3 24h26M5 24c0-8 5-13 11-13s11 5 11 13M16 11V7"/><circle cx="16" cy="5.5" r="1.6"/><path d="M10 20c1-3 2-4 4-5"/>', crayon: '<path d="m5 27 2-8L21 5l6 6-14 14zM17 9l6 6M7 19l6 6"/>', bell: '<path d="M4 23h24M6 23c0-8 4-12 10-12s10 4 10 12M16 11V8M13 8h6M4 27h24"/>',
};
const icon = (n) => `<svg viewBox="0 0 32 32">${ICONS[n]}</svg>`;
const saucerIcon = (s) => `<svg viewBox="0 0 40 40"><path d="M12 18a8 8 0 0 1 16 0z" fill="#d8f6ff"/><circle cx="20" cy="15.5" r="3.4" fill="#8be06a"/><ellipse cx="20" cy="21" rx="16.5" ry="5.6" fill="${s.color}"/><ellipse cx="20" cy="19.6" rx="10.5" ry="2.7" fill="${s.trim}"/></svg>`;


export class Ui {
  constructor(app) {
    this.app = app; this.hud = {}; this.cache = {}; let d = ''; for (let i = 0; i < 32; i++) { const a = i / 32 * 6.2832, r = i % 2 ? 48 : 94; d += `${i ? 'L' : 'M'}${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`; } $('#burst').setAttribute('d', `${d}Z`);
    document.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b && performance.now() - (this.since || -999) > 350) { /* not the second half of a double click on the screen before */ app.audio.start(); app.act(b.dataset.act, b.dataset); } });
    this.tagEls = []; this.arrowEls = [];
  }
  screen(name) { this.since = performance.now(); document.body.dataset.screen = name; }
  set(key, node, value, fn) { if (this.cache[key] === value) return false; this.cache[key] = value; fn(node, value); return true; }
  text(q, v) { this.set(q, null, v, () => { $(q).textContent = v; }); }

  // ---------- menu ----------
  menu() {
    const s = this.app.save, stars = allStars(s); if (!TOWNS.some((t) => t.id === s.town && stars >= t.stars)) s.town = 'valley'; if (!SAUCERS.some((c) => c.id === s.saucer && stars >= c.stars)) s.saucer = 'hubcap';
    $('#towns').innerHTML = TOWNS.map((t) => { const open = stars >= t.stars, n = starsOf(s, t.id), best = s.mode === 'solo' ? (s.clean[t.id] ? `clean in ${clock(Math.floor(s.clean[t.id]))}` : s.solo[t.id] ? `${Math.floor(s.solo[t.id] * 100)}% eaten` : '') : (s.best[t.id] ? `${size(s.best[t.id])} m` : ''); return `<button class="town ${s.town === t.id ? 'on' : ''} ${open ? '' : 'shut'}" data-act="town" data-id="${t.id}" ${open ? '' : 'aria-disabled="true"'}><b>${t.name}</b><span>${open ? t.blurb : `Opens at ${t.stars} star${t.stars > 1 ? 's' : ''}. You have ${stars}.`}</span><em><span class="stars" aria-label="${n} of 3 stars">${'<u>★</u>'.repeat(n)}${'★'.repeat(3 - n)}</span>${best}</em></button>`; }).join('');
    $('#modes').innerHTML = [['rush', 'Rush Hour'], ['solo', 'All You Can Eat']].map(([id, n]) => `<button class="${s.mode === id ? 'on' : ''}" data-act="mode" data-id="${id}">${n}</button>`).join('');
    $('#hungers').innerHTML = s.mode === 'solo' ? '<button class="on">No rivals, no clock</button>' : Object.entries(HUNGER).map(([id, v]) => `<button class="${(s.hunger === 'auto' ? townById(s.town).hunger : s.hunger) === id ? 'on' : ''}" title="How hard the rivals play" data-act="hunger" data-id="${id}">${v.name}</button>`).join('');
    $('#saucers').innerHTML = SAUCERS.map((c) => `<button class="sauc ${s.saucer === c.id ? 'on' : ''} ${stars >= c.stars ? '' : 'shut'}" data-act="saucer" data-id="${c.id}" title="${c.name}${stars >= c.stars ? '' : ` (${c.stars} stars)`}" aria-label="${c.name}">${saucerIcon(c)}${stars >= c.stars ? '' : `<small>★${c.stars}</small>`}</button>`).join('');
    $('#opts').innerHTML = this.opts();
  }
  opts() { const s = this.app.save; return [['sound', 'Sound'], ['music', 'Music'], ['shake', 'Shake'], ['half', 'Cooler (half frames)']].map(([k, n]) => `<button class="${s[k] ? 'on' : ''}" data-act="opt" data-id="${k}" aria-pressed="${s[k]}">${n}</button>`).join(''); }
  stats(t) { this.text('#stats', t); }

  // ---------- playing ----------
  begin(sim) {
    this.cache = {}; this.sim = sim; for (const q of ['#tickets', '#tags', '#arrows', '#perks', '#call', '#board', '#goals']) $(q).innerHTML = ''; $('#tip').classList.remove('on'); $('#chain').classList.remove('on'); $('#warn').style.opacity = 0; $('#big').style.display = 'none'; this.block = { it: null, t: 0, seen: new Map() };
    this.ticketEls = new Map(); this.tagEls = sim.ufos.slice(1).map((u) => { const d = document.createElement('div'); $('#tags').append(d); return { u, d }; }); this.arrowEls = [0, 1].map(() => { const d = el('<div class="arrow"><i></i><span class="pic"></span></div>'); d.style.display = 'none'; $('#arrows').append(d); return d; });
    this.rivalEls = sim.ufos.length > 1 ? [0, 1].map(() => { const d = el('<div class="rival"><i></i><span></span></div>'); d.style.display = 'none'; $('#arrows').append(d); return d; }) : [];
    $('#board').style.display = sim.ufos.length > 1 ? '' : 'none'; $('#btnPause').style.top = sim.ufos.length > 1 ? '' : '6.4rem'; this.menuOf = this.ladder(sim);
  }
  // The size at which each kind of food opens up, for the "Next on the menu" line.
  ladder(sim) {
    const m = new Map(); for (const it of sim.items) { if (it.extra) continue; const k = NAMED[it.type] ? it.type : it.group, g = m.get(k) || { g: it.group, name: NAMED[it.type] || cap(GROUPS[it.group].many), a: [] }; g.a.push(it.need); m.set(k, g); }
    const all = [...m.values()].filter((x) => x.a.length > 2 || x.name.startsWith('The ')).map((x) => { x.a.sort((p, q) => p - q); return { ...x, need: x.a[Math.floor(x.a.length * 0.3)] }; }).filter((x) => x.need > 0.55 && x.g !== 'landmark' || x.name.startsWith('The ')).sort((p, q) => p.need - q.need); return all.filter((x, i) => !i || x.need > all[i - 1].need * 1.02 || i === all.length - 1);
  }
  play(k) { // every drawn frame
    const sim = this.sim, me = sim.me, sc = this.app.scene, t = clock(sim.solo ? Math.floor(sim.time) : sim.left), late = sim.lastOrders;
    this.text('#time', t); this.set('late', $('#clock'), late, (n, v) => { n.classList.toggle('late', v); if (!sim.solo) $('#clockNote').textContent = v ? 'last orders: +50%' : 'until closing'; }); if (sim.solo) this.text('#clockNote', `${(sim.share * 100).toFixed(1)}% eaten`);
    this.set('size', $('#size'), size(me.R * 2), (n, v) => { n.textContent = v; });
    const nx = this.menuOf.find((x) => x.need > sim.cap(me) / (1 + 0.35 * me.focus) * 1.001), prev = nx ? this.menuOf[this.menuOf.indexOf(nx) - 1]?.need || 0.5 : 1; this.set('next', null, nx?.name || 'all', () => { $('#nextName').textContent = nx ? nx.name : 'Absolutely everything'; $('#nextPic').style.cssText = nx ? pic(nx.g) : 'display:none'; const m = $('#meter'); m.classList.remove('pop'); void m.offsetWidth; m.classList.add('pop'); });
    $('#nextFill').style.transform = `scaleX(${nx ? Math.max(0.02, Math.min(1, (sim.cap(me) / (1 + 0.35 * me.focus) - prev) / (nx.need - prev))).toFixed(3) : 1})`; $('#fizzFill').style.transform = `scaleX(${me.fizz.toFixed(3)})`; this.set('fizzfull', $('#fizz'), me.fizz > 0.98, (n, v) => n.classList.toggle('full', v));
    const ch = me.chain >= 4; this.set('chain', $('#chain'), ch, (n, v) => n.classList.toggle('on', v)); if (ch) { this.set('chainN', $('#chainN'), me.chain, (n, v) => { n.textContent = v; }); this.set('chainB', $('#chainB'), Math.round((sim.chainBonus(me) - 1) * 100), (n, v) => { n.textContent = `+${v}% growth`; }); $('#chainT').style.transform = `scaleX(${Math.max(0, me.chainT / (1.7 * (1 + 0.6 * sim.level(me, 'gum')))).toFixed(3)})`; }
    // Every change on the page makes Firefox redo the whole display, so slow things change together, three times a second, and pointers 30 times.
    const calm = this.calmT !== (this.calmT = Math.floor(sim.time * 3)), brisk = this.briskT !== (this.briskT = Math.floor(sim.time * 30)); if (calm && sim.ufos.length > 1) this.board(sim, sc);
    this.set('perks', $('#perks'), Object.entries(me.specials).map(([i, n]) => `${i}${n}${i === 'cloche' ? me.shield : ''}`).join(), (n) => { n.innerHTML = Object.entries(me.specials).map(([i, c]) => `<span class="perk ${i === 'cloche' && !me.shield ? 'off' : ''}">${icon({ plate: 'plate', belly: 'belly', slurp: 'straw', wheels: 'skate', soda: 'soda', gum: 'gum', tip: 'tip', cloche: 'cloche', menu: 'crayon', bell: 'bell' }[i])}${c > 1 ? `<small>${c}</small>` : ''}</span>`).join(''); });
    if (calm) this.goals(sim); this.tickets(sim, calm); this.tags(sim, sc, k); if (brisk) this.arrows(sim, sc); this.tooBig(sim, sc);
    const danger = me.alive ? me.caught : 0; $('#warn').style.opacity = Math.max(danger, me.bump > 0 ? me.bump : 0).toFixed(2);
  }
  // The ranking. Rows stay put and only the words that changed are written: rebuilding it cost frames in Firefox.
  board(sim, sc) {
    const box = $('#board'); if (this.rows?.sim !== sim) { box.innerHTML = sim.order.map(() => '<li><i></i><span></span><em title="The army is aiming here"></em><b></b></li>').join(''); this.rows = [...box.children].map((n) => ({ n, v: {} })); this.rows.sim = sim; }
    sim.order.forEach((u, k) => { const { n, v } = this.rows[k], [dot, name, aim, num] = n.children, put = (key, val, fn) => { if (v[key] !== val) { v[key] = val; fn(val); } };
      put('c', `${u.player ? 'me' : ''} ${u.alive ? '' : 'out'}`, (x) => { n.className = x; }); put('dot', u.player ? sc.looks[0].color : u.color, (x) => { dot.style.background = x; }); put('name', u.name, (x) => { name.textContent = x; }); put('aim', !!sim.warned && sim.aimed === u, (x) => { aim.style.display = x ? 'block' : 'none'; }); put('num', size(u.R * 2), (x) => { num.textContent = x; }); });
  }
  // The three star goals of this round, with where you stand.
  goals(sim) {
    const me = sim.me, t = sim.town, nth = ['', '1st', '2nd', '3rd', '4th', '5th', '6th'][me.place], G = sim.solo ? [['Eat the whole town', `${(sim.share * 100).toFixed(1)}%`, sim.share >= 1], ...t.par.map((p) => [`In under ${clock(p)}`, '', false, sim.time > p])] : [['Be the biggest', nth, me.place === 1], [`Grow to ${t.size} m`, `${Math.floor(me.R * 2)} m`, me.R * 2 >= t.size], [`Fill ${t.tickets} tickets`, `${me.ticketsDone}`, me.ticketsDone >= t.tickets]];
    this.set('goals', $('#goals'), G.map(([n, v, y, no]) => `<li class="${y ? 'y' : ''} ${no ? 'no' : ''}"><s>★</s>${n}<small>${v}</small></li>`).join(''), (n, v) => { n.innerHTML = v; });
  }
  // Names what stops the beam: close enough to lift with focus, or how big you need to be.
  tooBig(sim, sc) {
    const b = this.block, it = sim.me.alive ? sim.me.blocked : null, now = sim.time; if (it !== b.it) { b.it = it; b.t = now; } const top = sim.cap(sim.me) / (1 + 0.35 * sim.me.focus) * 1.35, hold = it && it.need <= top; let show = false;
    if (it) { const seen = b.seen.get(it.id); show = hold ? now - b.t > 0.12 && sim.me.focus < 0.5 : now - b.t > 0.3 && (seen == null || now - seen < 1.8 || now - seen > 9); if (show && !hold && (seen == null || now - seen > 9)) b.seen.set(it.id, now); }
    const n = $('#big'); if (b.on !== show) { b.on = show; n.style.display = show ? 'block' : 'none'; } if (!show) return;
    this.set('big', n, `${hold ? 'h' : ''}${it.id}${this.app.input.touch}`, () => { n.className = hold ? 'hold' : ''; n.innerHTML = hold ? (this.app.input.touch ? 'Hold Focus to lift it' : 'Hold <kbd>Space</kbd> to lift it') : `Too big! Come back at ${size(Math.ceil(it.need / (top / sim.me.R) * 20) / 10)} m`; });
    const p = sc.project(sim.me.x, 0, sim.me.z + sim.beam(sim.me)); n.style.transform = `translate(${p.x.toFixed(0)}px,${(p.y + 8).toFixed(0)}px) translate(-50%,0)`;
  }
  tickets(sim, calm) {
    for (const t of sim.tickets) { let e = this.ticketEls.get(t.id); if (!e) { const g = GROUPS[t.group]; e = el(`<div class="ticket"><span class="pic" style="${pic(t.group)}"></span><b>${t.want} ${g.many}</b><i>${'<u></u>'.repeat(t.want)}</i><em><b></b></em></div>`); e.have = 0; e.want = t.want; $('#tickets').append(e); this.ticketEls.set(t.id, e); e.bar = e.querySelector('em b'); } const wait = 1 - (sim.time - t.at) / sim.patience(t), px = Math.round(Math.max(0, wait) * 100); if (e.px == null || (calm && Math.abs(e.px - px) >= 2)) { e.px = px; e.bar.style.transform = `scaleX(${px / 100})`; const h = wait * sim.patience(t) < 12; if (h !== e.h) { e.h = h; e.classList.toggle('hurry', h); } } if (e.have !== t.have) { e.have = t.have; e.querySelectorAll('u').forEach((u, i) => u.classList.toggle('y', i < t.have)); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); } }
    for (const [id, e] of this.ticketEls) if (!sim.tickets.some((t) => t.id === id)) { this.ticketEls.delete(id); const paid = !this.lost?.has(id); if (paid) e.querySelectorAll('u').forEach((u) => u.classList.add('y')); e.classList.add('done', paid ? 'paid' : 'left'); setTimeout(() => e.remove(), 800); }
  }
  tags(sim, sc, k) {
    for (const { u, d } of this.tagEls) { const p = u.alive ? sc.project(u.px + (u.x - u.px) * k, u.y + u.R * 0.9, u.pz + (u.z - u.pz) * k) : null, on = p && p.w > 0 && p.x > -60 && p.x < sc.w + 60 && p.y > -30 && p.y < sc.h + 30; if (d.on !== on) { d.on = on; d.style.display = on ? '' : 'none'; } if (!on) continue; const c = sim.me.R > u.R * EAT_MARGIN ? 'eat' : u.R > sim.me.R * EAT_MARGIN ? 'run' : ''; if (d.c !== c) { d.c = c; d.className = c; } if (!d.firstChild) d.textContent = u.name; const at = `translate(${p.x.toFixed(0)}px,${(p.y - 22).toFixed(0)}px) translate(-50%,-100%)`; if (d.at !== at) d.style.transform = d.at = at; }
  }
  // Pointers at the edge of the picture: the nearest food on each ticket, and rivals just out of sight.
  arrows(sim, sc) {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize), me = sc.project(sim.me.x, 0, sim.me.z), px = sc.h / viewSize(sc.R), slim = sc.w < sc.h, l = (slim ? 3 : 5) * rem, r = sc.w - (slim ? 3 : 15.5) * rem, top = (slim ? 17 : 8.5) * rem, bot = sc.h - (slim ? 15 : 11.5) * rem, cx = (l + r) / 2, cy = (top + bot) / 2;
    const taken = [], place = (d, x, z, inset) => { // false when it is in the picture already
      const sx = x - sim.me.x, sz = (z - sim.me.z) * 0.82, X = me.x + sx * px, Y = me.y + sz * px; if (!(X < l - 30 || X > r + (slim ? 20 : 130) || Y < top - 70 || Y > bot + 90)) return false;
      const a = Math.atan2(sz, sx), q = Math.min(Math.abs((r - l) / 2 / (Math.cos(a) || 1e-6)), Math.abs((bot - top) / 2 / (Math.sin(a) || 1e-6))) - inset, ax = cx + Math.cos(a) * q; let ay = Math.max(cy + Math.sin(a) * q, slim ? 0 : ax < 15 * rem ? 21 * rem : ax < 25 * rem ? 13.5 * rem : 0); for (const [X2, Y2] of taken) if (Math.abs(ax - X2) < 3.4 * rem && Math.abs(ay - Y2) < 3.4 * rem) ay = Y2 + 3.5 * rem; taken.push([ax, ay]); const at = `translate(${ax.toFixed(0)}px,${ay.toFixed(0)}px)`, turn = `rotate(${(Math.round(a * 60) / 60).toFixed(3)}rad)`; if (d.at !== at) d.style.transform = d.at = at; if (d.turn !== turn) d.firstElementChild.style.transform = d.turn = turn; return true;
    }, on = (d, v) => { if (d.on !== v) { d.on = v; d.style.display = v ? '' : 'none'; } };
    this.arrowEls.forEach((d, i) => { const t = sim.tickets[i], it = t?.near, show = !!it && it.state === 0 && sim.me.alive && place(d, it.x, it.z, 0); if (show && d.g !== t.group) { d.g = t.group; d.lastElementChild.style.cssText = pic(t.group); } on(d, show); });
    if (!this.rivalEls.length) return; const reach = viewSize(sc.R) * 2.6, near = sim.me.alive ? sim.ufos.filter((u) => !u.player && u.alive).map((u) => [Math.hypot(u.x - sim.me.x, u.z - sim.me.z), u]).filter(([q]) => q < reach).sort((a, b) => a[0] - b[0]) : []; let k = 0;
    for (const [, u] of near) { const d = this.rivalEls[k]; if (!d) break; if (!place(d, u.x, u.z, 3.6 * rem)) continue; k++; on(d, true); const c = `rival ${sim.me.R > u.R * EAT_MARGIN ? 'eat' : u.R > sim.me.R * EAT_MARGIN ? 'run' : ''}`; if (d.c !== c) { d.c = c; d.className = c; } if (d.u !== u) { d.u = u; d.style.background = u.color; } const v = size(u.R * 2); if (d.v !== v) { d.v = v; d.lastElementChild.textContent = v; } } for (; k < 2; k++) on(this.rivalEls[k], false);
  }
  call(big, small = '') { $('#call').innerHTML = `<div>${big}${small ? `<small>${small}</small>` : ''}</div>`; }
  tip(text) { const t = $('#tip'); clearTimeout(this.tipT); if (!text) { t.classList.remove('on'); return; } t.innerHTML = text; t.classList.add('on'); this.tipT = setTimeout(() => t.classList.remove('on'), 6500); }

  // ---------- cards ----------
  card(html, kind) { $('#card').innerHTML = html; $('#modal').className = 'on'; $('#modal').dataset.kind = kind; const f = $('#card [data-focus]'); if (f) f.focus({ preventScroll: true }); }
  close() { $('#modal').className = ''; $('#modal').dataset.kind = ''; }
  offer(list, me, touch) { this.card(`<div class="offer"><h2>Today's specials</h2><p>${size(me.R * 2)} metres wide! Pick one to keep for this run.</p><div class="specials">${list.map((s, i) => `<button class="special" data-act="special" data-i="${i}">${icon(s.icon)}<b>${s.name}</b><span>${s.text}</span><em>${me.specials[s.id] ? `You have ${me.specials[s.id]}` : touch ? 'New' : `Press ${i + 1}`}</em></button>`).join('')}</div></div>`, 'offer'); }
  pause() { this.card(`<div class="sheet"><h2>On a break</h2>${this.app.input.touch ? '<dl><dt><kbd>Drag</kbd></dt><dd>Fly. Small things go up by themselves</dd><dt><kbd>Focus</kbd></dt><dd>Hold to lift bigger things, slower</dd><dt><kbd>Boost</kbd></dt><dd>Hold to dash. Eating refills the fizz</dd></dl>' : '<dl><dt><kbd>Mouse</kbd> <kbd>WASD</kbd></dt><dd>Fly. Small things go up by themselves</dd><dt><kbd>Space</kbd> <kbd>Left click</kbd></dt><dd>Hold to focus the beam: lifts bigger things, slower</dd><dt><kbd>Shift</kbd> <kbd>Right click</kbd></dt><dd>Hold to boost. Eating refills the fizz</dd><dt><kbd>Esc</kbd></dt><dd>Pause</dd></dl>'}<div class="opts">${this.opts()}</div><div class="btns"><button class="ghost" data-act="menu">Leave</button>${this.sim.solo ? '<button class="ghost" data-act="bill">Get the bill</button>' : ''}<button class="big" data-act="resume" data-focus>Back to work</button></div></div>`, 'pause'); }
  bill(r, fresh, record) {
    const t = TOWNS.find((q) => q.id === r.town), solo = r.mode === 'solo', nth = ['', '1st', '2nd', '3rd', '4th', '5th', '6th'][r.place];
    const goals = solo ? [['Eat the whole town', r.clean ? 'clean' : `${(r.share * 100).toFixed(1)}%`], ...t.par.map((p) => [`In under ${clock(p)}`, r.clean ? clock(Math.floor(r.time)) : ''])] : [['Finish as the biggest saucer', nth], [`Grow to ${t.size} metres`, `${size(r.size)} m`], [`Fill ${t.tickets} order tickets`, `${r.tickets}`]];
    const title = solo ? (r.clean ? 'Licked clean!' : r.share >= 0.3 ? 'Well fed!' : 'Just a snack!') : r.place === 1 ? 'Biggest in town!' : `You came ${nth}`;
    const lines = r.tally.slice(0, 9), rest = r.tally.slice(9).reduce((n, x) => n + x.n, 0);
    this.card(`<div class="bill"><div class="till"><h3>Earth To Go</h3><p>${t.name}<br>Table 1, served by you</p><hr>${lines.map((x) => `<div><span>${cap(x.name)}</span><span>x${x.n}</span></div>`).join('')}${rest ? `<div><span>Other nibbles</span><span>x${rest}</span></div>` : ''}<hr><div><span>Longest chain</span><span>${r.chain}</span></div>${solo ? '' : `<div><span>Saucers swallowed</span><span>${r.kills}</span></div>`}${solo ? '' : `<div><span>Shells taken</span><span>${r.hits}</span></div>`}${r.big ? `<div><span>Biggest bite</span><span>${(NAMED[r.big] || '').startsWith('The ') ? NAMED[r.big].slice(4).replace(/^./, (c) => c.toUpperCase()) : cap(GROUPS[TYPES[r.big].group].one)}</span></div>` : ''}<hr><div class="sum"><span>TOTAL</span><span>${solo ? `${(r.share * 100).toFixed(r.share < 0.1 ? 1 : 0)}%` : `${size(r.size)} m`}</span></div></div><aside><h2>${title}</h2><p>${solo ? `${r.bites.toLocaleString('en')} bites in ${clock(Math.floor(r.time))}, and you ended up ${size(r.size)} metres wide.` : `You finished ${size(r.size)} metres wide after ${r.bites} bites.`}${record ? ' A new best!' : ''}</p>${goals.map(([g, v], i) => `<div class="goal ${r.goals[i] ? 'y' : ''}"><s>${solo ? '✔' : '★'}</s>${g}<small>${v}</small></div>`).join('')}${fresh.map((f) => `<div class="new">${f}</div>`).join('')}<div class="btns"><button class="big" data-act="again" data-focus>Second helping</button><button class="ghost" data-act="menu">Menu</button></div></aside></div>`, 'bill');
  }
}
