// Stages the itch.io cover (630x500) in the real game and saves itch/cover.png. Run after art changes: node tools/cover.mjs
// With "shots" it also plays each town with the bot and saves store screenshots to itch/screenshots.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { serve } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const server = await serve('game'), url = `http://127.0.0.1:${server.address().port}/?manual&seed=5`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'] });
fs.mkdirSync('itch/screenshots', { recursive: true });
const open = async (width, height, save) => { const p = await browser.newPage({ viewport: { width, height } }); p.on('pageerror', (e) => { console.error(e); process.exitCode = 1; }); await p.addInitScript((s) => localStorage.setItem('earth-to-go.v1', JSON.stringify(s)), { stars: { valley: [true, true, true], port: [true, true, false] }, tips: { fly: true, stay: true, chain: true, focus: true, boost: true }, ...save }); await p.goto(url); await p.waitForSelector('body[data-ready]'); return p; };

const page = await open(630, 500, { town: 'valley' });
await page.addStyleTag({ content: `#menu, #hud, #load, #modal { display: none !important; }
  .cv { position: fixed; inset: 0; z-index: 60; } .cv h1 { position: absolute; left: 0; right: 0; top: 22px; text-align: center; font-size: 92px; color: #fff3dc; text-shadow: 7px 6px 0 #d8432f, 11px 9px 0 #123f47; transform: rotate(-3deg); white-space: nowrap; } .cv h1 i { font-style: normal; font-size: 0.6em; color: #ffc23d; vertical-align: 0.22em; }
  .cv p { position: absolute; left: 50%; bottom: 20px; transform: translateX(-50%); background: #d8432f; color: #fff3dc; font: 700 23px/1 Josefin; padding: 13px 24px 8px; border-radius: 30px; box-shadow: 0 0 0 4px #fff3dc; white-space: nowrap; }` });
await page.evaluate(() => {
  const { app } = window.__pw, sim = app.sim, me = sim.me, sc = app.scene; const barn = sim.items.find((i) => i.type === 'barn'); const X = barn.x + 3, Z = barn.z + 17; for (const it of sim.items) if (['tree', 'treeOak', 'treeFat', 'treeDetailed', 'treeFall', 'oakFall', 'treeCone', 'house', 'marquee', 'tent'].some((q) => it.type.startsWith(q)) && Math.hypot(it.x - X, it.z - Z) < 11) it.state = 3;
  Object.assign(me, { x: X, px: X, z: Z, pz: Z, R: 3.1, pR: 3.1, y: 7.6, py: 7.6, vx: 0, vz: 0 }); sc.R = 2.9;
  const up = [['cow', -1.6, 0.9, 1.6, 0.4], ['sedan', 1.5, 0.3, 2.6, 0.5], ['womanA', -0.3, 1.5, 3.4, 0.6], ['pig', 0.4, -0.7, 4.6, 0.65], ['burger', -1.2, 0.2, 4.4, 0.55], ['hay', 1.9, 1.5, 0.9, 0.3], ['chick', 0.8, 1.6, 2.1, 0.4], ['watermelon', -0.4, 1.9, 1.3, 0.3], ['donut', 0.2, 1.4, 5.1, 0.6]];
  for (const [type, x, z, y, lift] of up) { const it = sim.items.find((i) => i.type === type && i.state === 0) || sim.items.find((i) => i.state === 0 && i.type === 'cow'); if (it.type !== type) continue; Object.assign(it, { x: X + x, z: Z + z, y, lift, state: 1, by: 0, ry: x * 2 + 0.5, spin: y * 3, hx: 0 }); }
  sc.time = 9; sc.menu = 0.72; app.sim.ufos.length = 1; sc.draw(1, 0.001); sc.looks[0].face = 0.2; sc.puffs.length = 0; for (let k = 0; k < 6; k++) { sc.R = 1.05; sc.draw(1, 0.016); }
  const d = document.createElement('div'); d.className = 'cv'; d.innerHTML = '<h1>Earth <i>To</i> Go</h1><p>Small UFO. Very big appetite.</p>'; document.body.append(d);
});
await page.waitForTimeout(400); await page.screenshot({ path: 'itch/cover.png' }); console.log('saved itch/cover.png');

if (process.argv[2] === 'shots') for (const [town, at] of [['valley', 14], ['port', 95], ['falls', 60], ['chrome', 130], ['valley', 165]]) {
  const p = await open(1280, 720, { town }); await p.evaluate(() => window.__pw.bot('starving')); await p.click('#play'); await p.evaluate((s) => { const w = window.__pw; let t = 0; while (t < s && !w.sim.over) { w.advance(0.1); t += 0.1; if (w.sim.offer) { w.app.botPick.choose(w.sim); w.app.ui.close(); } w.app.scene.draw(1, 0.1); } for (let i = 0; i < 14; i++) w.draw(0.016); document.querySelector('#call').innerHTML = ''; document.querySelectorAll('.ticket.done').forEach((e) => e.remove()); }, at); await p.waitForTimeout(900); await p.screenshot({ path: `itch/screenshots/${town}-${at}.png` }); await p.close(); console.log(town, at);
}
await browser.close(); server.close();
