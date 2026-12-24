// Saves contact sheets of all packed models to build/sheet-N.png. Usage: node tools/models/sheet.mjs
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { serve } from '../serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const s = await serve('.'); const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1800, height: 1040 } }); p.on('pageerror', (e) => console.log(String(e)));
fs.mkdirSync('build', { recursive: true });
for (let i = 0, n = 1; i < n; i++) { await p.goto(`http://127.0.0.1:${s.address().port}/tools/models/sheet.html?p=${i}`); await p.waitForSelector('body[data-ready]'); n = await p.evaluate(() => window.pages); await p.screenshot({ path: `build/sheet-${i}.png` }); }
await b.close(); s.close();
