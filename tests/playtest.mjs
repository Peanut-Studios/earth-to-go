// Automated playtest. Run: node tests/playtest.mjs
// Rule checks on the pure simulation, then the bot flies whole rounds in every town.
// Exit code 0 = pass, 1 = fail. Update the bot when the mechanic changes; never delete checks to make it pass.
import { TOWNS, TYPES, GROUPS, STEP, SAUCERS, SPECIALS, EAT_MARGIN } from '../game/js/data.js';
import { Sim } from '../game/js/sim.js';
import { Bot } from '../game/js/bot.js';

const failures = []; const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures.push(what); };
// A quiet solo round with only the things a check needs, all placed by hand.
function bare(type, dx = 0, dz = 0) { const s = new Sim({ town: 'valley', seed: 3, mode: 'solo', autoSpecials: true }); for (const it of s.items) it.state = 3; for (const c of s.grid) c.length = 0; s.armyTimer = 1e9; s.me.x = s.me.px = 0; s.me.z = s.me.pz = 0; const it = s.items.find((i) => i.type === type); Object.assign(it, { state: 0, x: dx, z: dz, walk: null, drive: null }); s.moving = []; s.insert(it); return { s, it }; }
const run = (s, sec, each) => { for (let i = Math.round(sec / STEP); i > 0 && !s.over; i--) { each?.(s); s.step(); } };

function rules() {
  { const { s, it } = bare('flowerRed'); const R = s.me.R; run(s, 1); check(it.state === 3 && s.me.R > R && s.me.tally.flower === 1, 'a flower under the beam goes up and the saucer grows'); }
  { const { s, it } = bare('barn', 0, 12); it.x = 0; it.z = 0; s.me.x = s.me.px = 0; s.me.z = s.me.pz = 14; run(s, 2, (q) => { q.me.input.z = -1; }); check(it.state === 0 && s.me.R === 0.5 && s.me.z > it.wz, 'a barn is far too big for a new saucer and blocks its way'); }
  { const a = bare('flowerRed'), b = bare('cow'); b.s.me.R = 0.8; let ta = 0, tb = 0; run(a.s, 3, (s) => { if (a.it.state !== 3) ta = s.time; }); run(b.s, 3, (s) => { if (b.it.state !== 3) tb = s.time; }); check(b.it.state === 3 && tb > ta * 2, `heavy things take longer to lift (flower ${ta.toFixed(2)} s, cow ${tb.toFixed(2)} s)`); }
  { const { s, it } = bare('cow'); s.me.R = it.need * 0.85; run(s, 2); const no = it.state; run(s, 3, (q) => { q.me.input.focus = true; }); check(no === 0 && it.state === 3, 'focusing lifts something a bit too big, the plain beam does not'); }
  { const { s, it } = bare('cow'); s.me.R = 0.8; run(s, 0.3); const up = it.state; run(s, 1.2, (q) => { q.me.input.x = 1; q.me.input.boost = true; }); check(up === 1 && it.state !== 3, 'rushing off drops a meal that was on its way up'); }
  { const { s } = bare('flowerRed', 60, 60); const far = (b) => { const q = bare('flowerRed', 60, 60).s; q.me.fizz = 1; run(q, 1.5, (k) => { k.me.input.x = 1; k.me.input.boost = b; }); return q; }; const a = far(false), b = far(true); check(b.me.x > a.me.x * 1.4 && b.me.fizz < 0.6, 'boost is faster and burns fizz'); void s; }
  { const s = new Sim({ town: 'valley', seed: 4, autoSpecials: true }); const [a, b] = s.ufos; a.R = 2; b.R = 2 / (EAT_MARGIN + 0.1); b.x = a.x; b.z = a.z; a.safe = b.safe = 0; let got = false; run(s, 3, (q) => { b.x = a.x; b.z = a.z; if (q.events.some((e) => e.type === 'gulp' && e.u === 1 && e.by === 0)) got = true; }); check(got && a.kills === 1 && b.deaths === 1, 'a clearly bigger saucer swallows a smaller one'); }
  { const s = new Sim({ town: 'valley', seed: 4, mode: 'solo', autoSpecials: true }); const t = { id: 99, group: 'flower', want: 3, have: 0, at: 0 }; s.tickets = [t]; const R = s.me.R; for (let k = 0; k < 3; k++) s.fill({ group: 'flower' }); check(s.me.ticketsDone === 1 && s.me.R > R * 1.05 && s.me.fizz === 1, 'filling an order ticket pays growth and fizz'); }
  { const s = new Sim({ town: 'valley', seed: 4, mode: 'solo', autoSpecials: true }); s.me.R = 3; s.me.safe = 0; s.shells.push({ x0: 0, z0: 0, x: s.me.x, z: s.me.z, t: 0, f: 0.05, r: 3, at: 0 }); const R = s.me.R; run(s, 0.2); check(s.me.hits === 1 && s.me.R < R, 'an army shell knocks some size off'); }
  { const s = new Sim({ town: 'valley', seed: 4, mode: 'solo' }); s.me.R = 1.05; s.step(); const T = s.time; s.step(); check(s.offer?.length === 3 && s.time === T, 'reaching a size offers three specials and stops the clock'); s.choose(1); check(!s.offer && Object.keys(s.me.specials).length === 1, 'picking one carries on'); }
  { const sum = (seed) => { const s = new Sim({ town: 'port', seed }), b = new Bot('hungry'); run(s, 25, (q) => b.act(q)); return s.ufos.map((u) => u.R.toFixed(6) + u.x.toFixed(4)).join(); }; check(sum(8) === sum(8), 'the same seed plays out the same'); check(sum(8) !== sum(9), 'another seed plays out differently'); }
}
function content() {
  check(Object.values(TYPES).every((t) => t.need > 0 && GROUPS[t.group]), `${Object.keys(TYPES).length} things to eat all have a size and a name`);
  for (const t of TOWNS) { const s = new Sim({ town: t.id, seed: 2 }), L = s.items.map((i) => i.need).sort((a, b) => a - b), gaps = L.slice(1).reduce((m, v, i) => Math.max(m, v / L[i]), 1), start = s.items.filter((i) => i.need < 0.5 && Math.hypot(i.x - s.me.x, i.z - s.me.z) < 16).length; check(L[0] < 0.2 && gaps < 1.5 && start >= 25 && s.spawns.length >= 6, `${t.name}: ${L.length} things, ${start} small bites near the start, no gap in sizes over x${gaps.toFixed(2)}`); }
  check(TOWNS[0].stars === 0 && TOWNS.every((t, i) => t.stars <= i * 3) && SAUCERS.every((c) => c.stars <= TOWNS.length * 3), 'every town and saucer can be unlocked with the stars before it'); check(new Set(SPECIALS.map((s) => s.id)).size === 10, 'ten different specials');
}
function round(town, seed, level, mode = 'rush') { const s = new Sim({ town, seed, mode }), b = level && new Bot(level); let bad = false; while (!s.over) { b ? b.act(s) : s.offer && s.choose(0); s.step(); s.events.length = 0; for (const u of s.ufos) if (!Number.isFinite(u.x + u.z + u.R + u.fizz) || Math.abs(u.x) > s.half || Math.abs(u.z) > s.half) bad = true; } return { ...s.result(), bad, time: s.time, sim: s }; }

rules(); content();
let wins = 0, n = 0; const sizes = {};
for (const t of TOWNS) { const rs = [1, 2, 3, 4].map((k) => round(t.id, k * 77, 'starving')); wins += rs.filter((r) => r.place === 1).length; n += rs.length; sizes[t.id] = rs.reduce((a, r) => a + r.size, 0) / rs.length; console.log(`     ${t.name}: ${rs.map((r) => `${r.size.toFixed(1)} m #${r.place}`).join(', ')}`); check(rs.every((r) => !r.bad && r.time >= 179.9 && r.time < 180.1), `${t.name}: whole rounds end on time with sane numbers`); }
check(Object.values(sizes).every((v) => v > 8 && v < 60), 'a good player ends big in every town, but not absurd');
check(wins >= 4 && wins <= n - 2, `a good player wins some and loses some (${wins} of ${n})`);
const idle = round('valley', 5, null); check(idle.place > 1 && idle.size < 4, `doing nothing gets nowhere (${idle.size.toFixed(1)} m, #${idle.place})`);
const weak = [1, 2, 3].map((k) => round('valley', k, 'peckish').size), good = [1, 2, 3].map((k) => round('valley', k, 'starving').size), avg = (a) => a.reduce((x, y) => x + y) / a.length; check(avg(good) > avg(weak) * 1.3, `playing well pays (${avg(weak).toFixed(1)} m against ${avg(good).toFixed(1)} m)`);
const solo = round('valley', 6, 'starving', 'solo'); check(solo.share > 0.03 && solo.share < 1, `All You Can Eat works (${(solo.share * 100).toFixed(0)}% eaten)`);
if (failures.length) { console.log(`PLAYTEST FAIL (${failures.length})`); process.exit(1); }
console.log('PLAYTEST PASS');
