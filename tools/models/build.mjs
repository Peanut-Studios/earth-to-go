// Packs every model into one small binary: game/assets/models.bin, described by game/js/models.js.
// Colours from textures and materials are baked into the vertices, so the game draws everything with one material.
// Usage: node tools/models/build.mjs
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { LIST } from './list.mjs';
import { CUSTOM } from './custom.mjs';

function png(buf) {
  let o = 8, w, hh, depth, type, idat = [], plte, trns;
  while (o < buf.length) {
    const len = buf.readUInt32BE(o), t = buf.toString('ascii', o + 4, o + 8), d = buf.subarray(o + 8, o + 8 + len);
    if (t === 'IHDR') { w = d.readUInt32BE(0); hh = d.readUInt32BE(4); depth = d[8]; type = d[9]; if (d[12]) throw new Error('interlaced png'); }
    if (t === 'PLTE') plte = d; if (t === 'tRNS') trns = d; if (t === 'IDAT') idat.push(d); if (t === 'IEND') break; o += 12 + len;
  }
  const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type], raw = zlib.inflateSync(Buffer.concat(idat)), bpp = Math.max(1, ch * depth >> 3), stride = Math.ceil(w * ch * depth / 8);
  const px = Buffer.alloc(stride * hh);
  for (let y = 0, i = 0; y < hh; y++) {
    const f = raw[i++];
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? px[y * stride + x - bpp] : 0, b = y ? px[(y - 1) * stride + x] : 0, c = x >= bpp && y ? px[(y - 1) * stride + x - bpp] : 0;
      let p = 0; if (f === 1) p = a; else if (f === 2) p = b; else if (f === 3) p = (a + b) >> 1; else if (f === 4) { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); p = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      px[y * stride + x] = (raw[i++] + p) & 255;
    }
  }
  return (u, v) => {
    u -= Math.floor(u); v -= Math.floor(v); const x = Math.min(w - 1, Math.floor(u * w)), y = Math.min(hh - 1, Math.floor(v * hh));
    if (type === 3) { const bit = x * depth, byte = px[y * stride + (bit >> 3)], k = (byte >> (8 - depth - (bit & 7))) & ((1 << depth) - 1); return [plte[k * 3], plte[k * 3 + 1], plte[k * 3 + 2]]; }
    const s = depth >> 3, i = y * stride + x * ch * s; return ch < 3 ? [px[i], px[i], px[i]] : [px[i], px[i + s], px[i + 2 * s]];
  };
}
const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const trs = (n) => { if (n.matrix) return n.matrix; const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [sx, sy, sz] = n.scale || [1, 1, 1], t = n.translation || [0, 0, 0]; return [(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0, 2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0, 2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, ...t, 1]; };
const ID = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const srgb = (c) => Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055));

// Vertex classes (stored in the alpha byte): 0 plain, 1 wall and 2 accent take a colour per copy, 3 glows at dusk.
const RAW = new Set(['nature', 'food', 'xmas', 'home', 'race']); // these older kits store screen colours as they are
const PAINT = new Set(['sedan', 'suv', 'van', 'hatchback', 'sports', 'truck', 'delivery']); // cars that come in many colours
const hsv = ([r, g, b]) => { const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m; let h = 0; if (d) h = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, M ? d / M : 0, M / 255]; };
function classify(s, spec) {
  const n = s.pos.length / 3, kit = spec.kit; let hue = -1;
  if (PAINT.has(spec.id)) { const sum = new Map(); for (let i = 0; i < n; i++) { const [h, sa, v] = hsv(s.col.slice(i * 4, i * 4 + 3)); if (sa > 0.45 && v > 0.3) { const k = Math.round(h / 15); sum.set(k, (sum.get(k) || 0) + 1); } } hue = [...sum].sort((a, b) => b[1] - a[1])[0][0] * 15; }
  for (let i = 0; i < n; i++) {
    const c = s.col.slice(i * 4, i * 4 + 3), [h, sa, v] = hsv(c), name = s.mat[i]; let k = s.col[i * 4 + 3] ? 3 : 0;
    if (kit === 'suburb' || kit === 'shop' || kit === 'plant') {
      if (sa < 0.16 && v > 0.62) k = 1; else if (h > 180 && h < 235 && sa > 0.2 && v > 0.6) k = 3; else if (h > 110 && h < 170 && sa > 0.35) k = 2; else if (kit !== 'suburb' && sa < 0.45 && v < 0.62) k = 2;
      if (spec.id.startsWith('lawn') && k === 1) k = 0;
    }
    if (kit === 'nature' && /leaf|grass/.test(name) && h > 130 && h < 200) k = 2;
    if (hue >= 0 && sa > 0.4 && Math.min(Math.abs(h - hue), 360 - Math.abs(h - hue)) < 24) k = 2;
    if (k === 1 || k === 2) { const g = Math.min(255, Math.round(v * 255 * (k === 1 ? 1 : spec.kit === 'nature' ? 1.15 : v < 0.62 ? 1.9 : 1.2))); s.col[i * 4] = s.col[i * 4 + 1] = s.col[i * 4 + 2] = g; }
    s.col[i * 4 + 3] = k;
  }
}
const texCache = new Map();
function load(file, spec) {
  const dir = path.dirname(file), buf = fs.readFileSync(file); let g, bin;
  if (file.endsWith('.glb')) { const jl = buf.readUInt32LE(12); g = JSON.parse(buf.toString('utf8', 20, 20 + jl)); bin = buf.subarray(20 + jl + 8); } else g = JSON.parse(buf);
  const bufs = (g.buffers || []).map((b, i) => (b.uri ? (b.uri.startsWith('data:') ? Buffer.from(b.uri.split(',')[1], 'base64') : fs.readFileSync(path.join(dir, decodeURIComponent(b.uri)))) : bin));
  const acc = (i) => {
    const a = g.accessors[i], v = g.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], [size, rd] = { 5126: [4, 'readFloatLE'], 5123: [2, 'readUInt16LE'], 5125: [4, 'readUInt32LE'], 5121: [1, 'readUInt8'] }[a.componentType];
    const st = v.byteStride || n * size, off = (v.byteOffset || 0) + (a.byteOffset || 0), out = new Float64Array(a.count * n), b = bufs[v.buffer], nm = a.normalized ? (size === 1 ? 255 : 65535) : 1;
    for (let k = 0; k < a.count; k++) for (let j = 0; j < n; j++) out[k * n + j] = b[rd](off + k * st + j * size) / nm; return out;
  };
  const tex = (i) => { const im = g.images[g.textures[i].source]; let key, data; if (im.uri && !im.uri.startsWith('data:')) { key = path.join(dir, decodeURIComponent(im.uri)); if (texCache.has(key)) return texCache.get(key); data = fs.readFileSync(key); } else if (im.uri) data = Buffer.from(im.uri.split(',')[1], 'base64'); else { const v = g.bufferViews[im.bufferView]; data = bufs[v.buffer].subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength); } const t = png(data); if (key) texCache.set(key, t); return t; };
  const s = { pos: [], nor: [], col: [], mat: [] };
  const wpos = (name) => { const t = [0, 0, 0]; let i = g.nodes.findIndex((x) => x.name === name); while (i >= 0) { (g.nodes[i].translation || [0, 0, 0]).forEach((v, k) => { t[k] += v; }); i = g.nodes.findIndex((x) => x.children?.includes(i)); } return t; };
  const visit = (i, m) => {
    const n = g.nodes[i], w = mul(m, trs(n));
    if (n.mesh != null) for (const p of g.meshes[n.mesh].primitives) {
      const M = n.skin != null ? ID : w, P = acc(p.attributes.POSITION), N = p.attributes.NORMAL != null ? acc(p.attributes.NORMAL) : null, mat = g.materials?.[p.material] || {}, pbr = mat.pbrMetallicRoughness || {}, UV = p.attributes.TEXCOORD_0 != null ? acc(p.attributes.TEXCOORD_0) : null;
      const T = pbr.baseColorTexture ? tex(pbr.baseColorTexture.index) : null, f = pbr.baseColorFactor || [1, 1, 1, 1], enc = RAW.has(spec.kit) ? (c) => Math.round(c * 255) : srgb, base = [enc(f[0]), enc(f[1]), enc(f[2])], name = (mat.name || '').toLowerCase();
      const J = p.attributes.JOINTS_0 != null && spec.pose ? acc(p.attributes.JOINTS_0) : null, W = J && acc(p.attributes.WEIGHTS_0), joints = J && g.skins[n.skin].joints.map((q) => g.nodes[q].name);
      const idx = p.indices != null ? acc(p.indices) : Float64Array.from({ length: P.length / 3 }, (_, k) => k), flip = M[0] * (M[5] * M[10] - M[6] * M[9]) - M[4] * (M[1] * M[10] - M[2] * M[9]) + M[8] * (M[1] * M[6] - M[2] * M[5]) < 0;
      for (let k = 0; k < idx.length; k += 3) for (const q of flip ? [0, 2, 1] : [0, 1, 2]) {
        const v = idx[k + q], z = P[v * 3 + 2]; let x = P[v * 3], y = P[v * 3 + 1];
        if (J) { let b = 0; for (let q2 = 1; q2 < 4; q2++) if (W[v * 4 + q2] > W[v * 4 + b]) b = q2; const jn = joints[J[v * 4 + b]]; if (/^arm/.test(jn)) { const c0 = wpos(jn), sg = c0[0] > 0 ? 1 : -1, t = spec.pose * sg, dx = x - c0[0], dy = y - c0[1]; x = c0[0] + dx * Math.cos(t) - dy * Math.sin(t); y = c0[1] + dx * Math.sin(t) + dy * Math.cos(t); } }
        s.pos.push(M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]);
        const a = N ? [N[v * 3], N[v * 3 + 1], N[v * 3 + 2]] : [0, 1, 0]; const nn = [M[0] * a[0] + M[4] * a[1] + M[8] * a[2], M[1] * a[0] + M[5] * a[1] + M[9] * a[2], M[2] * a[0] + M[6] * a[1] + M[10] * a[2]], ln = Math.hypot(...nn) || 1; s.nor.push(nn[0] / ln, nn[1] / ln, nn[2] / ln);
        let c = base; if (T && UV) c = T(UV[v * 2], UV[v * 2 + 1]); s.col.push(c[0], c[1], c[2], 0); s.mat.push(name);
      }
    }
    for (const c of n.children || []) visit(c, w);
  };
  for (const r of g.scenes[g.scene || 0].nodes) visit(r, ID);
  return s;
}

const chunks = []; let at = 0; const info = {}; let tris = 0;
function pack(id, s, spec) {
  if (spec.rx) for (const a of [s.pos, s.nor]) for (let i = 0; i < a.length; i += 3) [a[i + 1], a[i + 2]] = [-a[i + 2], a[i + 1]];
  if (spec.sy) for (let i = 1; i < s.pos.length; i += 3) s.pos[i] *= spec.sy;
  const n = s.pos.length / 3, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], s.pos[i * 3 + k]); hi[k] = Math.max(hi[k], s.pos[i * 3 + k]); }
  const d = hi.map((v, k) => v - lo[k]), scale = spec.h ? spec.h / d[1] : spec.l ? spec.l / Math.max(d[0], d[2]) : 1;
  const off = [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2], ext = Math.max(d[0] / 2, d[1], d[2] / 2) * scale, q = ext / 32767, map = new Map(), V = [], I = [];
  for (let i = 0; i < n; i++) {
    const a = [0, 1, 2].map((k) => Math.max(-32767, Math.min(32767, Math.round((s.pos[i * 3 + k] - off[k]) * scale / q)))), b = [0, 1, 2].map((k) => Math.round(s.nor[i * 3 + k] * 127)), c = [0, 1, 2, 3].map((k) => s.col[i * 4 + k]);
    const key = [...a, ...b, ...c].join(); let j = map.get(key); if (j == null) { j = V.length; map.set(key, j); V.push([a, b, c]); } I.push(j);
  }
  const keep = []; for (let i = 0; i < I.length; i += 3) if (I[i] !== I[i + 1] && I[i + 1] !== I[i + 2] && I[i] !== I[i + 2]) keep.push(I[i], I[i + 1], I[i + 2]);
  if (V.length > 65535) throw new Error(`${id} too big`);
  const b = Buffer.alloc(V.length * 16 + keep.length * 2 + (keep.length % 2) * 2);
  V.forEach(([a, m, c], i) => { for (let k = 0; k < 3; k++) { b.writeInt16LE(a[k], i * 16 + k * 2); b.writeInt8(m[k], i * 16 + 8 + k); } for (let k = 0; k < 4; k++) b.writeUInt8(c[k], i * 16 + 12 + k); });
  keep.forEach((v, i) => b.writeUInt16LE(v, V.length * 16 + i * 2));
  info[id] = [at, V.length, keep.length, +q.toPrecision(6), ...d.map((v) => +(v * scale).toFixed(2))]; at += b.length; chunks.push(b); tris += keep.length / 3;
}
for (const m of LIST) { const base = path.join('art_sources/kenney', m.kit, m.file); const s = load(fs.existsSync(`${base}.glb`) ? `${base}.glb` : `${base}.gltf`, m); classify(s, m); pack(m.id, s, m); }
for (const [id, f] of Object.entries(CUSTOM)) { const s = f(); for (let i = 3; i < s.col.length; i += 4) s.col[i] = s.col[i] ? 3 : 0; pack(id, s, {}); }
fs.mkdirSync('game/assets', { recursive: true });
fs.writeFileSync('game/assets/models.bin', Buffer.concat(chunks));
fs.writeFileSync('game/js/models.js', `// Made by tools/models/build.mjs. id: [byte offset, vertices, indices, position scale, width x, height y, depth z] (metres)\nexport const MODELS = {\n${Object.entries(info).map(([k, v]) => `  ${k}: ${JSON.stringify(v)},`).join('\n')}\n};\n`);
console.log(`${Object.keys(info).length} models, ${tris} triangles, ${(at / 1024).toFixed(0)} KB`);
const big = Object.entries(info).sort((a, b) => b[1][2] - a[1][2]).slice(0, 25); console.log(big.map(([k, v]) => `${k}:${v[2] / 3}`).join(' '));
