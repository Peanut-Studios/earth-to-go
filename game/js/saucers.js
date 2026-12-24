// The saucers, made in code. Each is one unit in radius; class 2 (accent) faces take the pilot's colour.
import { Soup } from './soup.js';

const CREAM = '#fff3dc', DARK = '#3a3f52', GLOW = '#fff1a8', ACC = '#ffffff', STEEL = '#b9c6cf';
// Accent faces are painted white here and marked, so the shader multiplies them with the pilot's colour.
function mark(s, from) { for (let i = from; i < s.col.length; i += 4) s.col[i + 3] = 2; }
const acc = (s, fn) => { const k = s.col.length; fn(); mark(s, k); };
const glow = (s, fn) => { const k = s.col.length; fn(); for (let i = k; i < s.col.length; i += 4) s.col[i + 3] = 3; };
const bulbs = (s, n, r, y, size) => glow(s, () => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; s.ball(Math.sin(a) * r, y, Math.cos(a) * r, size, GLOW, 6); } });
const nozzle = (s) => { s.lathe(0, 0, [[0.3, -0.3], [0.44, -0.2]], DARK, 20); glow(s, () => s.lathe(0, 0, [[0.0001, -0.27], [0.3, -0.3]], '#eafff2', 20)); };

const BODY = {
  hubcap(s) { nozzle(s); acc(s, () => s.lathe(0, 0, [[0.44, -0.2], [0.8, -0.08], [1, 0.02]], ACC, 28)); s.lathe(0, 0, [[1, 0.02], [0.97, 0.08]], STEEL, 28); s.lathe(0, 0, [[0.97, 0.08], [0.7, 0.18]], [[CREAM, CREAM, STEEL, STEEL]], 28); acc(s, () => s.lathe(0, 0, [[0.7, 0.18], [0.46, 0.25]], ACC, 28)); bulbs(s, 12, 0.92, 0.0, 0.05); },
  cherry(s) { nozzle(s); s.lathe(0, 0, [[0.44, -0.2], [0.78, -0.1], [0.98, 0.08], [1, 0.14]], ['#d99a52', '#c98743', '#eab56c'], 24); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; s.ball(Math.sin(a) * 0.93, 0.14, Math.cos(a) * 0.93, 0.13, '#f0c07a', 6); } acc(s, () => s.lathe(0, 0, [[0.9, 0.15], [0.46, 0.2]], ACC, 24)); for (let i = 0; i < 4; i++) { const a = i * 0.785; s.bar([Math.sin(a) * 0.86, 0.21, Math.cos(a) * 0.86], [-Math.sin(a) * 0.86, 0.21, -Math.cos(a) * 0.86], 0.1, '#f0c07a'); } bulbs(s, 8, 0.8, -0.1, 0.05); },
  donut(s) { nozzle(s); s.lathe(0, 0, [[0.44, -0.2], [0.8, -0.18], [0.98, -0.04], [1, 0.06]], '#d99a5b', 24); acc(s, () => s.lathe(0, 0, [[1.01, 0.05], [0.95, 0.2], [0.76, 0.3], [0.56, 0.27], [0.44, 0.16]], ACC, 24)); const c = ['#fff3dc', '#7fd8be', '#ffc845', '#e2503f', '#5a78c9']; for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.62 + (i % 5) * 0.07; s.bar([Math.sin(a) * r, 0.31 - Math.abs(r - 0.76) * 0.25, Math.cos(a) * r], [Math.sin(a + 0.09) * r, 0.32 - Math.abs(r - 0.76) * 0.25, Math.cos(a + 0.12) * r], 0.045, c[i % 5]); } bulbs(s, 10, 0.86, -0.13, 0.045); },
  burger(s) { nozzle(s); s.lathe(0, 0, [[0.44, -0.2], [0.86, -0.18], [0.97, -0.06], [0.96, 0]], '#e0a050', 24); s.lathe(0, 0, [[1, 0], [1, 0.08]], '#6d3f27', 24); acc(s, () => { for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; s.box(Math.sin(a) * 0.98, 0.07, Math.cos(a) * 0.98, 0.3, 0.05, 0.16, ACC, { ry: a, rx: (i % 2) * 0.35 }); } }); s.lathe(0, 0, [[0.98, 0.12], [0.98, 0.17]], '#e2503f', 24); s.lathe(0, 0, [[0.97, 0.17], [0.9, 0.34], [0.7, 0.42], [0.44, 0.42]], '#e8a955', 24); for (let i = 0; i < 18; i++) { const a = i * 2.4, r = 0.58 + (i % 4) * 0.09; s.box(Math.sin(a) * r, 0.405 - (r - 0.55) * 0.2, Math.cos(a) * r, 0.05, 0.03, 0.08, CREAM, { ry: a }); } bulbs(s, 8, 0.8, -0.17, 0.045); },
  teacup(s) { nozzle(s); s.lathe(0, 0, [[0.44, -0.2], [0.78, -0.1], [1, 0.06], [1, 0.1], [0.74, 0.0], [0.42, -0.02]], [CREAM, CREAM, CREAM, CREAM, CREAM], 28); acc(s, () => s.lathe(0, 0, [[1.005, 0.055], [1.005, 0.105]], ACC, 28)); s.lathe(0, 0, [[0.36, -0.02], [0.52, 0.12], [0.6, 0.36]], CREAM, 24); acc(s, () => s.lathe(0, 0, [[0.605, 0.34], [0.605, 0.4], [0.5, 0.38]], ACC, 24)); s.ring(0.72, 0.2, 0, 0.13, 0.06, 0.06, CREAM, 10); bulbs(s, 10, 0.9, -0.02, 0.045); },
  gold(s) { nozzle(s); acc(s, () => s.lathe(0, 0, [[0.44, -0.2], [0.82, -0.12], [1, 0], [0.92, 0.12], [0.66, 0.2], [0.46, 0.25]], ACC, 32)); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; s.box(Math.sin(a) * 0.95, -0.02, Math.cos(a) * 0.95, 0.12, 0.14, 0.12, CREAM, { ry: a }); } bulbs(s, 12, 0.8, 0.17, 0.05); },
};
export function saucerBody(id) { const s = new Soup(); (BODY[id] || BODY.hubcap)(s); return s; }
const DOME_Y = { burger: 0.4, teacup: 0.36, donut: 0.18 };
export const domeY = (id) => DOME_Y[id] || 0.22;
// The pilot: a small round alien with big eyes, coloured by its trim.
export function pilot() { const s = new Soup(); acc(s, () => { s.ball(0, 0.2, 0, 0.21, ACC, 12); s.lathe(0, 0, [[0.2, 0], [0.13, 0.1]], ACC, 10); for (const x of [-1, 1]) { s.bar([x * 0.07, 0.36, 0], [x * 0.13, 0.5, 0], 0.03, ACC); s.ball(x * 0.13, 0.52, 0, 0.045, ACC, 6); } }); for (const x of [-1, 1]) { s.ball(x * 0.085, 0.23, 0.165, 0.062, DARK, 8); s.ball(x * 0.07, 0.255, 0.215, 0.02, '#ffffff', 6); } s.box(0, 0.1, 0.19, 0.09, 0.018, 0.02, DARK); return s; }
export function dome() { const s = new Soup(); const p = []; for (let i = 0; i <= 7; i++) { const t = i / 7 * Math.PI / 2; p.push([Math.max(0.0001, Math.cos(t) * 0.46), Math.sin(t) * 0.52]); } s.lathe(0, 0, p, '#d8f6ff', 20); return s; }
