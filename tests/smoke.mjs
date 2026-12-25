// Browser smoke test: real clicks through menu, a whole round flown by the bot, pause, specials, bill and menu again.
// Fails on any script error and saves screenshots. The test drives the game clock (?manual), so slow software graphics are fine.
// Run: node tests/smoke.mjs [dir]   (dir defaults to game/; verify.sh passes build/web)
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { serve } from '../tools/serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const OUT = 'build/screens'; fs.mkdirSync(OUT, { recursive: true });
const server = await serve(process.argv[2] || 'game'), url = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }); page.setDefaultTimeout(90000);
const errors = [], failures = [], check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures.push(what); };
const listen = (p) => { p.on('pageerror', (e) => errors.push(String(e.stack || e))); p.on('console', (m) => { if (m.type() === 'error' || /shader|WebGLProgram/i.test(m.text())) errors.push(m.text()); }); p.on('requestfailed', (r) => { if (!/ERR_ABORTED/.test(r.failure()?.errorText || '')) errors.push(`request failed: ${r.url()}`); }); }; listen(page);
const pw = (fn, arg) => page.evaluate(fn, arg), shot = async (n) => { await pw(() => { for (let i = 0; i < 13; i++) window.__pw.draw(0.03); }); await page.waitForTimeout(500); await page.screenshot({ path: `${OUT}/${n}.png` }); };
try {
  await page.goto(`${url}?manual&seed=4242`); await page.waitForSelector('body[data-ready="1"]'); await shot('1-menu');
  check(await page.locator('.town').count() === 4 && await page.locator('.town.shut').count() === 3, 'the menu shows four towns, one open at first');
  await page.waitForTimeout(400); await page.click('#play'); check(await pw(() => window.__pw.state) === 'play', 'Order up! starts a round');
  // Steering with the real mouse and keys.
  const at = await pw(() => window.__pw.sim.me.x); await page.mouse.move(1150, 330); await pw(() => window.__pw.advance(0.8)); const right = await pw(() => window.__pw.sim.me.x); check(right > at + 1, 'the saucer flies towards the mouse');
  await page.keyboard.down('a'); await pw(() => window.__pw.advance(1)); await page.keyboard.up('a'); check(await pw(() => window.__pw.sim.me.x) < right - 1, 'the A key flies left'); await page.mouse.move(640, 360);
  await page.keyboard.down('Space'); await pw(() => window.__pw.advance(0.5)); check(await pw(() => window.__pw.sim.me.focus) > 0.8, 'Space focuses the beam'); await page.keyboard.up('Space');
  await shot('2-start'); await page.keyboard.press('Escape'); check(await page.isVisible('#modal.on [data-act=resume]'), 'Esc pauses'); await page.screenshot({ path: `${OUT}/3-pause.png` }); await page.click('[data-act=resume]'); check(!(await page.isVisible('#modal.on')), 'Back to work carries on');
  // The bot flies the rest; every special is picked by clicking its card.
  await pw(() => window.__pw.bot('starving')); let picks = 0, shots = 0;
  for (let i = 0; i < 400; i++) { const s = await pw(() => { const w = window.__pw; w.advance(5); return { over: w.sim.over, offer: !!w.sim.offer, t: w.sim.time }; }); if (s.offer) { if (!picks) { await shot('4-specials'); const at = await pw(() => window.__pw.app.stillDrawn = 99); await page.setViewportSize({ width: 1200, height: 700 }); await page.waitForTimeout(200); check(at === 99 && await pw(() => window.__pw.app.redraw === true && window.__pw.app.stillDrawn === 0), 'resizing the window with the specials open draws the town again'); await page.setViewportSize({ width: 1280, height: 720 }); await page.waitForTimeout(200); } await page.click(`.special[data-i="${picks % 3}"]`); picks++; await page.waitForTimeout(50); } if (s.t > 60 * (shots + 1) && shots < 2) { shots++; await shot(`${4 + shots}-town`); } if (s.over) break; }
  check(picks >= 1, `specials were picked by clicking (${picks})`); await page.waitForTimeout(1500); await page.screenshot({ path: `${OUT}/7-bill.png` });
  const r = await pw(() => window.__pw.app.result); console.log(`smoke: ${r.size.toFixed(1)} m, place ${r.place}, ${r.bites} bites, ${r.tickets} tickets`);
  check(await pw(() => window.__pw.state) === 'over' && await page.isVisible('.bill [data-act=again]'), 'the round ends with a bill'); check(r.size > 3 && r.bites > 50, 'the bot ate its way up in the browser');
  check(await page.locator('#goals li').count() === 3, 'the three star goals show during a round'); const lvl = await pw(() => JSON.stringify([window.__pw.app.save.hunger, window.__pw.app.save.town, window.__pw.app.save.mode])); const bx = await page.locator('.bill [data-act=menu]').boundingBox(); await page.waitForTimeout(400); await page.mouse.dblclick(bx.x + bx.width / 2, bx.y + bx.height / 2); await page.waitForTimeout(400); check(await pw(() => window.__pw.state) === 'menu' && lvl === await pw(() => JSON.stringify([window.__pw.app.save.hunger, window.__pw.app.save.town, window.__pw.app.save.mode])), 'a double click on the way out changes nothing on the menu'); const best = await pw(() => JSON.parse(localStorage.getItem('earth-to-go.v1')).best.valley); check(Math.abs(best - r.size) < 1e-6, 'the best size is saved');
  // Every other town draws, and a phone gets its buttons.
  await pw(() => { const k = 'earth-to-go.v1', s = JSON.parse(localStorage.getItem(k)); s.stars = { valley: [true, true, true], port: [true, true, true] }; localStorage.setItem(k, JSON.stringify(s)); }); await page.reload(); await page.waitForSelector('body[data-ready="1"]');
  for (const t of ['port', 'falls', 'chrome']) { await page.waitForTimeout(400); await page.click(`.town[data-id=${t}]`); await page.click('#play'); await page.waitForTimeout(400); await pw(() => { window.__pw.advance(1); window.__pw.draw(); }); check(await pw(() => window.__pw.app.scene.shown) > 20, `${t} draws`); await page.keyboard.press('Escape'); await page.click('.sheet [data-act=menu]'); }
  // All You Can Eat counts up, and the bill can be asked for.
  await page.waitForTimeout(400); await page.click('[data-act=mode][data-id=solo]'); await page.click('#play'); await pw(async () => { await window.__pw.bot('starving'); for (let i = 0; i < 20; i++) { window.__pw.advance(1); if (window.__pw.sim.offer) window.__pw.app.act('special', { i: 0 }); } window.__pw.draw(); }); check(/^0:(19|20)$/.test(await page.textContent('#time')) && /% eaten/.test(await page.textContent('#clockNote')), 'All You Can Eat counts up and shows how much is eaten');
  await page.keyboard.press('Escape'); await page.click('[data-act=bill]'); check(await pw(() => window.__pw.state) === 'over' && await pw(() => window.__pw.app.save.solo.chrome > 0), 'asking for the bill ends it and saves the share');
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }), phone = await ctx.newPage(); phone.setDefaultTimeout(90000); listen(phone); await phone.goto(`${url}?manual&seed=4242`); await phone.waitForSelector('body[data-ready="1"]'); await phone.waitForTimeout(400); await phone.tap('#play'); await phone.evaluate(() => { window.__pw.advance(2); window.__pw.draw(); }); check(await phone.isVisible('#btnFocus') && await phone.isVisible('#btnBoost'), 'a phone shows the Focus and Boost buttons'); await phone.screenshot({ path: `${OUT}/8-phone.png` });
} catch (e) { failures.push(String(e)); console.log(`FAIL ${e}`); }
check(errors.length === 0, `no script errors${errors.length ? `: ${errors.slice(0, 4).join(' | ')}` : ''}`);
await browser.close(); server.close();
if (failures.length) { console.log('SMOKE FAIL'); process.exit(1); }
console.log(`SMOKE PASS (screenshots in ${OUT}/)`);
