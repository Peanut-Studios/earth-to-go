// How a computer-controlled saucer flies. The rivals and the playtest bot use the same brain; only skill and nerve differ.
import { beamOf, EAT_MARGIN } from './data.js';

export function think(sim, u, dt, hunger = sim.hunger) {
  const a = u.ai, inp = u.input; a.t -= dt;
  if (a.t <= 0) { a.t = hunger.think * (0.7 + sim.rng.next() * 0.6); decide(sim, u, hunger); }
  let tx = a.x, tz = a.z; if (a.goal) { if (a.goal.state === 3 || (a.goal.state === 1 && a.goal.by !== u.id)) { a.goal = null; a.t = Math.min(a.t, 0.08); } else { tx = a.goal.x; tz = a.goal.z; } }
  let dx = tx - u.x, dz = tz - u.z; const d = Math.hypot(dx, dz) || 1, B = beamOf(u.R); let k = 1;
  const goal = a.goal; if (a.mode === 'eat' && goal) { const q = a.goal.need / u.R; k = q > 0.45 ? Math.min(1, d / B * 1.6) : Math.min(1, 0.45 + d / B); a.on = a.goal.id === a.last ? (a.on || 0) + dt : 0; a.last = a.goal.id; if (a.on > 3.5) { a.ban = a.goal.id; a.goal = null; a.t = 0; } if (goal.state === 1 && goal.lift > 0.7 && q < 0.6) a.t = Math.min(a.t, 0.05); }
  dx = dx / d * k; dz = dz / d * k;
  if (a.dodge > 0) { a.dodge -= dt; dx = a.dx; dz = a.dz; }
  // Stuck against a building: slide around it for a moment.
  if (a.mode !== 'eat' || d > B) { if (Math.hypot(dx, dz) < 0.2) { const t = sim.rng.next() * 6.28; dx = Math.cos(t); dz = Math.sin(t); } a.still = Math.hypot(u.vx, u.vz) < sim.speed(u) * 0.25 ? (a.still || 0) + dt : 0; if (a.still > 0.35) { a.still = 0; const s = sim.rng.next() < 0.5 ? 1 : -1; a.dodge = 0.7; a.dx = -dz * s; a.dz = dx * s; a.goal = null; } }
  inp.x = dx; inp.z = dz; inp.focus = a.mode === 'eat' && !!a.goal && a.goal.need > sim.cap(u) / (1 + 0.35 * u.focus) * 0.98 && d < B * 0.7; inp.boost = a.boost && u.fizz > 0.15;
}

function decide(sim, u, H) {
  const a = u.ai, B = beamOf(u.R), rnd = sim.rng.next; a.boost = false; a.goal = null; a.mode = 'eat';
  // Danger first: a bigger saucer closing in.
  let fx = 0, fz = 0, danger = 0; for (const o of sim.ufos) { if (o === u || !o.alive || o.R <= u.R * EAT_MARGIN) continue; const dx = u.x - o.x, dz = u.z - o.z, d = Math.hypot(dx, dz) || 1, r = beamOf(o.R) * 1.3 + 5 + u.R * 2; if (d < r) { fx += dx / d * (r - d); fz += dz / d * (r - d); danger = Math.max(danger, 1 - d / r); } }
  if (danger > 0 && u.safe <= 0 && rnd() < 0.55 + H.skill * 0.45) { const d = Math.hypot(fx, fz) || 1; a.mode = 'flee'; a.x = u.x + fx / d * 40 - u.x * 0.1; a.z = u.z + fz / d * 40 - u.z * 0.1; a.boost = danger > 0.35 || u.caught > 0; return; }
  // Shells: step out of the circle.
  for (const s of sim.shells) if (Math.hypot(s.x - u.x, s.z - u.z) < s.r + u.R * 0.4 + 1 && rnd() < H.skill * 0.8) { const dx = u.x - s.x, dz = u.z - s.z, d = Math.hypot(dx, dz) || 1; a.dodge = 0.45; a.dx = dx / d; a.dz = dz / d; a.boost = true; break; }
  // A smaller saucer in reach.
  let prey = null, pd = 1e9; for (const o of sim.ufos) if (o !== u && o.alive && o.safe <= 0 && u.R > o.R * (EAT_MARGIN + 0.05)) { const d = Math.hypot(o.x - u.x, o.z - u.z); if (d < 12 + u.R * 5 && d < pd) { pd = d; prey = o; } }
  if (prey && rnd() < u.nerve * (0.4 + 0.6 * H.skill)) { a.mode = 'hunt'; a.x = prey.x + prey.vx * 0.5; a.z = prey.z + prey.vz * 0.5; a.boost = pd < 6 + u.R * 4 && u.fizz > 0.4; return; }
  // Food: worth against distance.
  // Rivals drift towards the part of town the player is in, so there is always someone to race, eat or run from.
  const P = sim.me, far = !u.player && P.alive ? Math.hypot(P.x - u.x, P.z - u.z) : 0, drawn = far > 14 + P.R * 9 ? (u.id <= 2 ? 0.8 : 0.3) : 0, pull = (x, z) => (drawn ? 1 + drawn * ((x - u.x) * (P.x - u.x) + (z - u.z) * (P.z - u.z)) / far / (Math.hypot(x - u.x, z - u.z) || 1) : 1);
  const cap = u.R * (1 + 0.12 * sim.level(u, 'belly')), reach = cap * (H.skill > 0.6 && sim.time > 8 ? 1.25 : 1); let best = null, bs = 0;
  for (const S of [8 + u.R * 4, 24 + u.R * 7]) { sim.near(u.x, u.z, S, (it) => { if (it.state !== 0 || it.need > reach || it.need < u.R * 0.07 || it.id === a.ban) return; const q = it.need / u.R, d = Math.hypot(it.x - u.x, it.z - u.z), time = Math.max(0, d - B * 0.5) / 5 / Math.sqrt(u.R) + 0.14 + 0.85 * q * q + (it.need > cap ? 1.2 : 0); const s = q * q / time * pull(it.x, it.z) * (1 - (1 - H.skill) * 0.7 * rnd()); if (s > bs) { bs = s; best = it; } }); if (best) break; }
  if (best) { a.goal = best; a.x = best.x; a.z = best.z; a.boost = H.skill > 0.5 && u.fizz > 0.85 && Math.hypot(best.x - u.x, best.z - u.z) > 10 + u.R * 3; return; }
  a.mode = 'roam'; for (let k = 0; k < 60; k++) { const it = sim.items[Math.floor(rnd() * sim.items.length)]; if (it.state !== 0 || it.need > cap || it.need < u.R * 0.1) continue; const s = it.need * pull(it.x, it.z) / (30 + Math.hypot(it.x - u.x, it.z - u.z)); if (s > bs) { bs = s; a.x = it.x; a.z = it.z; } }
  if (!bs) { a.x = -u.x * 0.5; a.z = -u.z * 0.5; }
}
