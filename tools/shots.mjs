// Quick look: plays with the bot and saves pictures to build/look. Usage: node tools/shots.mjs [town] [mode] [seconds,...] [gpu]
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { serve } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const town = process.argv[2] || 'valley', mode = process.argv[3] || 'rush', at = (process.argv[4] || '3,20,60,100,140,175').split(',').map(Number), soft = process.argv[5] !== 'gpu';
fs.mkdirSync('build/look', { recursive: true }); const s = await serve('game');
const b = await chromium.launch({ args: soft ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist', '--enable-gpu'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.on('pageerror', (e) => console.log('ERR', e.stack || e)); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(m.text().slice(0, 600)); });
await p.addInitScript((t) => localStorage.setItem('earth-to-go.v1', JSON.stringify({ town: t.town, mode: t.mode, stars: { valley: [true, true, true], port: [true, true, true] }, tips: { fly: true, stay: true, chain: true, focus: true, boost: true } })), { town, mode });
await p.goto(`http://127.0.0.1:${s.address().port}/?manual&seed=5`); await p.waitForSelector('body[data-ready]'); console.log(await p.evaluate(() => window.__pw.app.scene.gpu()));
await p.evaluate(() => { window.__pw.advance(1); for (let i = 0; i < 40; i++) window.__pw.draw(0.05); }); await p.waitForTimeout(600); await p.screenshot({ path: `build/look/${town}-menu.png` });
await p.evaluate(() => window.__pw.bot('starving')); await p.click('#play'); let t = 0;
for (const q of at) { await p.evaluate((d) => { const w = window.__pw; while (d > 0 && !w.sim.over) { w.advance(Math.min(d, 0.25)); d -= 0.25; if (w.sim.offer) { if (!window.shown) { window.shown = 1; } w.app.botPick.choose(w.sim); w.app.ui.close(); } w.app.scene.draw(1, 0.05); } for (let i = 0; i < 3; i++) w.draw(0.016); for (let i = 0; i < 12; i++) w.app.ui.play(1); }, q - t); t = q; await p.waitForTimeout(250); await p.screenshot({ path: `build/look/${town}-${q}.png` }); console.log(q, await p.evaluate(() => { const w = window.__pw, i = w.app.scene.r.info.render; return `size ${(w.sim.me.R * 2).toFixed(1)} place ${w.sim.me.place} shown ${w.app.scene.shown} calls ${i.calls} tris ${i.triangles}`; })); }
await b.close(); s.close();
