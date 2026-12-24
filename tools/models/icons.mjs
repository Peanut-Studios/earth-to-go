// Renders one small picture per food group (for order tickets and the bill) to game/assets/icons.webp.
// The order is the order of GROUPS in data.js. Usage: node tools/models/icons.mjs
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { serve } from '../serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const s = await serve('.'); const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1000, height: 800 } }); p.on('pageerror', (e) => console.log(String(e)));
await p.goto(`http://127.0.0.1:${s.address().port}/tools/models/icons.html`); await p.waitForSelector('body[data-ready]');
fs.writeFileSync('game/assets/icons.webp', Buffer.from((await p.evaluate(() => window.out)).split(',')[1], 'base64'));
console.log(await p.evaluate(() => window.info)); await b.close(); s.close();
