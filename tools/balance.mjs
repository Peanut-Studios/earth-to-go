// Plays many runs with bots and prints growth curves. Usage: node tools/balance.mjs [runs] [bot level] [mode]. All You Can Eat has no clock, so those runs stop at 15 minutes.
import { TOWNS } from '../game/js/data.js';
import { Sim } from '../game/js/sim.js';
import { Bot } from '../game/js/bot.js';
const runs = +process.argv[2] || 3, level = process.argv[3] || 'hungry', mode = process.argv[4] || 'rush';
for (const t of TOWNS) {
  let wins = 0, worst = 0; const rows = []; const t0 = performance.now(); let steps = 0;
  for (let s = 1; s <= runs; s++) {
    const sim = new Sim({ town: t.id, seed: s, mode }), bot = new Bot(level), curve = []; let next = 0;
    while (!sim.over) { bot.act(sim); const a = performance.now(); sim.step(); worst = Math.max(worst, performance.now() - a); steps++; sim.events.length = 0; if (sim.time >= next) { curve.push((sim.me.R * 2).toFixed(1)); next += 20; } if (sim.time > 900) break; }
    const r = sim.result(); if (r.place === 1) wins++; rows.push(`  ${curve.join(' ')} | #${r.place} ${r.size.toFixed(1)}m tickets ${r.tickets} chain ${r.chain} kills ${r.kills} deaths ${sim.me.deaths} hits ${r.hits} eaten ${(sim.eaten / sim.total * 100).toFixed(0)}% rivals ${sim.order.filter((u) => !u.player).map((u) => (u.R * 2).toFixed(0) + (u.deaths ? 'x' + u.deaths : '')).join(',')}`);
  }
  console.log(`${t.id}: wins ${wins}/${runs}, ${((performance.now() - t0) / steps).toFixed(3)} ms a step, worst ${worst.toFixed(1)} ms`); console.log(rows.join('\n'));
}
