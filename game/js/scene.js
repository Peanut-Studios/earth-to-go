// Draws a Sim with three.js. One instanced draw per model, flat shadows, a curved ground, saucers and their beams.
import * as T from 'three';
import { MODELS } from './models.js';
import { TYPES, SAUCERS, ARMY } from './data.js';
import { saucerBody, domeY, pilot, dome } from './saucers.js';
import * as S from './shaders.js';

const STRIDE = 10, FAR = 1e6, FOV = 36;
const hex = (c) => parseInt(c.slice(1), 16), lin = (c, m = 1) => { const n = hex(c); return new T.Vector3((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255).multiplyScalar(m); };
const sq = (v) => v.multiply(v);
const HUMAN_UP = { womanA: 'womanAUp', womanB: 'womanBUp', manA: 'manAUp', manB: 'manBUp' };
export const viewSize = (R) => 5.5 + 13.5 * Math.pow(R, 0.86); // metres of ground from top to bottom of the picture

export class Scene {
  constructor(canvas) {
    this.r = new T.WebGLRenderer({ canvas, antialias: true, stencil: true, powerPreference: 'high-performance' }); this.r.outputColorSpace = T.LinearSRGBColorSpace; this.r.autoClear = true;
    this.scene = new T.Scene(); this.scene.matrixWorldAutoUpdate = false; this.cam = new T.PerspectiveCamera(FOV, 16 / 9, 0.5, 4000); this.canvas = canvas; this.scale = 1; this.maxPixels = 2.3e6; this.time = 0; this.models = {};
    this.u = { uCenter: { value: new T.Vector3() }, uCurve: { value: 1 / 1900 }, uSun: { value: new T.Vector3() }, uLight: { value: new T.Vector3() }, uShade: { value: new T.Vector3() }, uMe: { value: new T.Vector4(0, 0, 0, 1) }, uMeCol: { value: new T.Vector3() }, uNight: { value: 0 }, uTime: { value: 0 }, uFog: { value: new T.Vector3() }, uFogR: { value: new T.Vector2(100, 200) }, uPeek: { value: new T.Vector4(0, 0, 1, 0) }, uShadow: { value: new T.Vector3() }, uBeams: { value: Array.from({ length: 6 }, () => new T.Vector4()) }, uBeamCol: { value: Array.from({ length: 6 }, () => new T.Vector3()) }, uPx: { value: 0.01 }, uEdge: { value: 200 } };
    const mat = (vertexShader, fragmentShader, o = {}) => new T.ShaderMaterial({ uniforms: this.u, vertexShader, fragmentShader, ...o });
    this.mItem = mat(S.ITEM_VERT, S.ITEM_FRAG);
    this.mShadow = mat(S.SHADOW_VERT, S.SHADOW_FRAG, { depthTest: false, depthWrite: false, blending: T.MultiplyBlending, premultipliedAlpha: true, side: T.DoubleSide, stencilWrite: true, stencilFunc: T.NotEqualStencilFunc, stencilRef: 1, stencilZPass: T.ReplaceStencilOp });
    this.mGround = mat(S.GROUND_VERT, S.GROUND_FRAG, { depthTest: false, depthWrite: false, side: T.DoubleSide });
    this.mDecal = mat(S.DECAL_VERT, S.DECAL_FRAG, { depthTest: false, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor });
    this.mPuff = mat(S.PUFF_VERT, S.PUFF_FRAG, { transparent: true, depthWrite: false });
    this.puffs = []; this.scars = []; this.rings = []; this.shake = 0; this.R = 0.5; this.cx = 0; this.cz = 0; this.menu = 0; this.shown = 0;
    this.decals = this.pool(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), 700, this.mDecal, 1); this.puffMesh = this.pool(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 900, this.mPuff, 6);
    this.setBeams();
  }
  pool(corners, n, mat, order) { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(corners, 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const buf = new T.InstancedInterleavedBuffer(new Float32Array(n * 8), 8); buf.setUsage(T.DynamicDrawUsage); g.setAttribute('iA', new T.InterleavedBufferAttribute(buf, 4, 0)); g.setAttribute('iB', new T.InterleavedBufferAttribute(buf, 4, 4)); g.instanceCount = 0; const m = new T.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = order; this.scene.add(m); return { g, buf, m, max: n, n: 0 }; }

  async load() {
    this.bin = await (await fetch(new URL('../assets/models.bin', import.meta.url))).arrayBuffer();
    this.saucers = {}; for (const s of SAUCERS) this.saucers[s.id] = this.soup(saucerBody(s.id)); this.pilotG = this.soup(pilot()); this.domeG = this.soup(dome());
    const ball = new T.IcosahedronGeometry(1, 1); this.shellMesh = null; this.ballG = ball;
  }
  soup(s) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(s.pos), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(s.nor), 3)); g.setAttribute('col', new T.BufferAttribute(new Uint8Array(s.col), 4, true)); return g; }
  geometry(id) {
    if (this.models[id]) return this.models[id]; const [o, v, n, q] = MODELS[id]; const i16 = new Int16Array(this.bin, o, v * 8), raw = new T.InterleavedBuffer(new Int8Array(this.bin, o, v * 16), 16), u8 = new T.InterleavedBuffer(new Uint8Array(this.bin, o, v * 16), 16);
    const pos = new Float32Array(v * 3); for (let k = 0; k < v; k++) { pos[k * 3] = i16[k * 8] * q; pos[k * 3 + 1] = i16[k * 8 + 1] * q; pos[k * 3 + 2] = i16[k * 8 + 2] * q; }
    return (this.models[id] = { position: new T.BufferAttribute(pos, 3), normal: new T.InterleavedBufferAttribute(raw, 3, 8, true), col: new T.InterleavedBufferAttribute(u8, 4, 12, true), index: new T.BufferAttribute(new Uint16Array(this.bin, o + v * 16, n), 1) });
  }
  batch(id, max, base) {
    const src = base || this.geometry(id), g = new T.InstancedBufferGeometry(); if (base) { for (const k of ['position', 'normal', 'col']) g.setAttribute(k, base.getAttribute(k)); } else { g.setAttribute('position', src.position); g.setAttribute('normal', src.normal); g.setAttribute('col', src.col); g.setIndex(src.index); }
    const buf = new T.InstancedInterleavedBuffer(new Float32Array(max * STRIDE), STRIDE); buf.setUsage(T.DynamicDrawUsage); g.setAttribute('iA', new T.InterleavedBufferAttribute(buf, 4, 0)); g.setAttribute('iB', new T.InterleavedBufferAttribute(buf, 4, 4)); g.setAttribute('iC', new T.InterleavedBufferAttribute(buf, 2, 8)); g.instanceCount = 0;
    const m = new T.Mesh(g, this.mItem), sh = new T.Mesh(g, this.mShadow); m.frustumCulled = sh.frustumCulled = false; m.renderOrder = 4; sh.renderOrder = 3; this.town.add(m, sh); return { g, buf, a: buf.array, n: 0, max, m, sh };
  }

  // ---------- a new town ----------
  setSim(sim, saucer) {
    this.sim = sim; const L = sim.town.look; if (this.town) { this.scene.remove(this.town); this.town.traverse((o) => o.geometry?.dispose()); this.models = {}; } this.town = new T.Group(); this.scene.add(this.town);
    this.batches = {}; const count = {}; for (const it of sim.items) count[it.type] = (count[it.type] || 0) + 1; count.takeout = 260; count.tankUnit = count.missileTruck = ARMY.max + 40;
    for (const [id, n] of Object.entries(count)) this.batches[id] = this.batch(id, n + 2); for (const [a, b] of Object.entries(HUMAN_UP)) if (count[a]) this.batches[b] = this.batch(b, count[a]);
    this.tint = new Map(); this.pack = (c) => { if (!c) return 0xffffff; let v = this.tint.get(c); if (v == null) this.tint.set(c, v = hex(c)); return v; };
    const sv = SAUCERS.find((s) => s.id === saucer) || SAUCERS[0], kinds = ['hubcap', 'donut', 'gold', 'teacup', 'cherry', 'burger'];
    this.looks = sim.ufos.map((u) => { const id = u.player ? sv.id : kinds[(u.id * 5 + 1) % 6 === kinds.indexOf(sv.id) ? 0 : (u.id * 5 + 1) % 6], color = u.player ? sv.color : u.color, trim = u.player ? '#8be06a' : u.trim; return { id, color, trim, body: this.batch('body', 1, this.saucers[id]), pilot: this.batch('pilot', 1, this.pilotG), beamCol: u.player ? '#a8ffd9' : u.color, tilt: 0, tiltX: 0, spin: 0 }; });
    this.shells = this.batch('ball', 30, this.ball(this.ballG)); this.ground(sim); this.scars.length = this.puffs.length = this.rings.length = 0;
    const s = new T.Vector3(...L.sun).normalize(); this.u.uSun.value.copy(s); this.u.uLight.value.copy(sq(lin(L.light))).multiplyScalar(1.12); this.u.uShade.value.copy(sq(lin(L.shade))).multiplyScalar(1.15); this.u.uFog.value.copy(lin(L.fog)); this.u.uNight.value = L.night; this.u.uShadow.value.set(0.7, 0.69, 0.8); this.u.uEdge.value = sim.half; this.r.setClearColor(new T.Color(...lin(L.fog).toArray()), 1);
    this.R = sim.me.R; this.cx = sim.me.x; this.cz = sim.me.z; this.lx = this.lz = 0; if (this.w) this.draw(1, 0);
  }
  ball(g) { const n = g.getAttribute('position').count, col = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { col[i * 4] = 70; col[i * 4 + 1] = 66; col[i * 4 + 2] = 82; } g.setAttribute('col', new T.BufferAttribute(col, 4, true)); return g; }

  ground(sim) {
    const pos = [], col = [], idx = [], water = sim.town.look.water, H = sim.half, wet = (c) => (c === water ? 255 : 0);
    const quad = (x0, z0, x1, z1, c) => {
      const lim = Math.max(H, 60) + 420; x0 = Math.max(-lim, x0); z0 = Math.max(-lim, z0); x1 = Math.min(lim, x1); z1 = Math.min(lim, z1); const n = Math.max(1, Math.ceil((x1 - x0) / 15)), m = Math.max(1, Math.ceil((z1 - z0) / 15)), b = pos.length / 3, h = hex(c), w = wet(c);
      for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { pos.push(x0 + (x1 - x0) * i / n, 0, z0 + (z1 - z0) * j / m); col.push(h >> 16, (h >> 8) & 255, h & 255, w); }
      for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const k = b + j * (n + 1) + i; idx.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); }
    };
    const disc = (x, z, r, c) => { const b = pos.length / 3, h = hex(c), n = 28, w = wet(c), put = (px, pz) => { pos.push(px, 0, pz); col.push(h >> 16, (h >> 8) & 255, h & 255, w); }; put(x, z); for (let i = 0; i < n; i++) put(x + Math.cos(i / n * 6.2832) * r, z + Math.sin(i / n * 6.2832) * r); for (let i = 0; i < n; i++) idx.push(b, b + 1 + (i + 1) % n, b + 1 + i); };
    for (const p of sim.paint) if (p[0]) disc(p[1], p[2], p[3], p[5]); else quad(p[1], p[2], p[3], p[4], p[5]);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('col', new T.BufferAttribute(new Uint8Array(col), 4, true)); g.setIndex(new T.BufferAttribute(new Uint32Array(idx), 1)); const m = new T.Mesh(g, this.mGround); m.frustumCulled = false; m.renderOrder = 0; this.town.add(m);
  }
  setBeams() {
    const g = new T.CylinderGeometry(1, 1, 1, 40, 6, true); g.translate(0, 0.5, 0); this.beams = [];
    for (let i = 0; i < 6; i++) { const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { uCenter: this.u.uCenter, uCurve: this.u.uCurve, uTime: this.u.uTime, uAt: { value: new T.Vector4() }, uSize: { value: new T.Vector4() }, uCol: { value: new T.Vector3() } }, vertexShader: S.BEAM_VERT, fragmentShader: S.BEAM_FRAG, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending })); m.frustumCulled = false; m.renderOrder = 5; m.visible = false; this.scene.add(m); this.beams.push(m); }
    this.domes = []; const dm = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: {}, vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }', fragmentShader: 'precision mediump float; varying vec3 vN; varying vec3 vV; void main(){ vec3 n = normalize(vN); float f = pow(1.0 - max(dot(n, normalize(vV)), 0.0), 2.0); float s = smoothstep(0.93, 0.97, dot(n, normalize(vec3(-0.35, 0.6, 0.72)))); gl_FragColor = vec4(mix(vec3(0.72, 0.95, 1.0), vec3(1.0), s), 0.2 + 0.6 * f + 0.7 * s); }' });
    this.domeM = dm;
  }

  // ---------- effects ----------
  puff(x, y, z, o = {}) { if (this.puffs.length > 850) this.puffs.shift(); this.puffs.push({ x, y, z, vx: 0, vy: 0, vz: 0, g: 0, s: 0.3, ds: 0, t: 0, life: 0.6, c: 0xffffff, a: 1, k: 0, r: Math.random() * 6, vr: 0, ...o }); }
  burst(x, y, z, n, size, colors, k = 2) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = (1.5 + Math.random() * 3) * size; this.puff(x, y, z, { vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: (1 + Math.random() * 3) * size, g: 9 * size, s: size * (0.09 + Math.random() * 0.12), life: 0.5 + Math.random() * 0.4, c: hex(colors[i % colors.length]), k, vr: 8 }); } }
  event(e) {
    const sim = this.sim, me = sim.me, near = (x, z) => Math.hypot(x - me.x, z - me.z) < viewSize(this.R) * 1.4;
    if (e.type === 'eat') {
      const u = sim.ufos[e.u], it = e.it, big = it.need; if (big > 2 && !it.tank) this.scar(it); if (!near(u.x, u.z)) return; const s = Math.max(0.25, u.R * 0.55); const c = [this.looks[e.u].beamCol, '#fff6d8', it.tb || '#ffd34d'];
      if (e.q > 0.12) this.burst(u.x, u.y * 0.72, u.z, e.q > 0.6 ? 14 : 5, s * (0.5 + e.q * 0.6), c, e.q > 0.6 ? 1 : 2); this.looks[e.u].gulp = Math.min(1, (this.looks[e.u].gulp || 0) + 0.25 + e.q * 0.5); if (u.player && e.q > 0.75) this.shake = Math.max(this.shake, 0.25);
    } else if (e.type === 'land' && near(e.it.x, e.it.z)) this.dust(e.it.x, e.it.z, Math.max(0.4, e.it.need), 7);
    else if (e.type === 'grab' && e.it.need > 1) this.dust(e.it.x, e.it.z, e.it.need, 10);
    else if (e.type === 'boom') { this.rings.push({ x: e.s.x, z: e.s.z, r: e.s.r * 1.5, t: 0 }); this.dust(e.s.x, e.s.z, e.s.r * 0.6, 14); this.burst(e.s.x, 0.5, e.s.z, 16, e.s.r * 0.5, ['#ffb02e', '#ff5a3c', '#fff0b0'], 2); }
    else if (e.type === 'shot') this.burst(e.it.x, e.it.h, e.it.z, 7, 1.2, ['#fff0b0', '#d9d2c4'], 0);
    else if (e.type === 'hit') { if (sim.ufos[e.u].player) this.shake = 1; this.looks[e.u].flash = 1; }
    else if (e.type === 'gulp') { const u = sim.ufos[e.by]; this.burst(u.x, u.y * 0.8, u.z, 34, Math.max(0.5, u.R * 0.7), [this.looks[e.u].color, '#ffffff', '#ffd34d'], 1); this.rings.push({ x: u.x, z: u.z, r: u.R * 4, t: 0 }); this.shake = Math.max(this.shake, 0.6); }
    else if (e.type === 'ticketDone') { this.burst(me.x, me.y, me.z, 46, Math.max(0.5, me.R * 0.8), ['#ffc845', '#e2503f', '#7fd8be', '#fff3dc'], 1); this.rings.push({ x: me.x, z: me.z, r: me.R * 4.5, t: 0 }); }
  }
  dust(x, z, s, n) { for (let i = 0; i < n; i++) { const a = i / n * 6.28 + Math.random(), v = s * (1.2 + Math.random()); this.puff(x + Math.cos(a) * s * 0.5, 0.1 * s, z + Math.sin(a) * s * 0.5, { vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: s * 0.5, s: s * 0.22, ds: s * 0.35, life: 0.55 + Math.random() * 0.25, c: this.sim.town.id === 'falls' ? 0xf4f9ff : 0xd8c09a, a: 0.7, k: 0 }); } }
  scar(it) { if (TYPES[it.type].water) return; if (this.scars.length > 420) this.scars.shift(); this.scars.push({ x: it.hx ?? it.x, z: it.hz ?? it.z, w: it.wx * 1.04, d: it.wz * 1.04 }); }

  // ---------- sizes ----------
  resize(w, h, dpr) { this.w = w; this.h = h; const want = Math.min(dpr, 2), cap = Math.sqrt(this.maxPixels / (w * h)); this.pr = Math.min(want, cap) * this.scale; this.r.setPixelRatio(this.pr); this.r.setSize(w, h, false); this.cam.aspect = w / h; }
  setScale(s) { this.scale = s; if (this.w) this.resize(this.w, this.h, window.devicePixelRatio || 1); }

  // ---------- one picture ----------
  draw(k, dt) { // k: how far between the last two rule steps
    const sim = this.sim; if (!sim) return; const U = this.u, me = sim.me, mix = (a, b) => a + (b - a) * k; this.time += dt; U.uTime.value = this.time; const ease = (r) => 1 - Math.exp(-dt * r);
    const mx = mix(me.px, me.x), mz = mix(me.pz, me.z), mR = mix(me.pR, me.R); this.R += (mR - this.R) * ease(2.2);
    const V = viewSize(this.R), cam = this.cam, asp = Math.min(1, cam.aspect / 1.5); // on tall screens stand further back
    this.lx += (me.vx * 0.12 - this.lx) * ease(2); this.lz += (me.vz * 0.12 - this.lz) * ease(2);
    let tilt = 0.96, yaw = 0, dist = V / (2 * Math.tan(FOV / 2 * Math.PI / 180)) / Math.max(0.55, asp), tx = mx + this.lx, tz = mz + this.lz, ty = mR * 0.8;
    if (this.menu > 0) { const m = this.menu; tilt = 0.96 - 0.5 * m; yaw = Math.sin(this.time * 0.07) * 0.5 * m + 0.5 * m; dist *= 1 - 0.12 * m; tx = mx - this.lx + dist * 0.17 * m * Math.cos(yaw) * (cam.aspect > 1 ? -1 : 0); tz = mz + dist * 0.17 * m * Math.sin(yaw) * (cam.aspect > 1 ? 1 : 0); ty = me.y * 0.9; }
    if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt * 2.4); const s = this.shake * this.shake * V * 0.012 * (this.noShake ? 0 : 1); tx += Math.sin(this.time * 71) * s; tz += Math.cos(this.time * 83) * s; }
    const ch = Math.cos(tilt) * dist; cam.position.set(tx + Math.sin(yaw) * ch, ty + Math.sin(tilt) * dist, tz + Math.cos(yaw) * ch); cam.lookAt(tx, ty, tz); cam.near = Math.max(0.3, dist * 0.08); cam.far = dist * 3 + 900; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); this.dist = dist;
    U.uCenter.value.set(mx, 0, mz); U.uFogR.value.set(dist * 1.25, dist * (2.4 + this.menu * 1.2) + 40); U.uPx.value = V / this.h * 1.4;
    const vp = this.vp || (this.vp = new T.Matrix4()); vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);

    for (const b of Object.values(this.batches)) b.n = 0;
    // What can be seen: ground area under the picture, a little wider for tall things and long shadows.
    const e = vp.elements, tiny = V / this.h * 2.2, meY = mix(me.py, me.y), ufoY = sim.ufos.map((u) => mix(u.py, u.y)), pad = 3 + V * 0.05, wob = Math.sin(this.time * 38); let shown = 0;
    const put = (b, x, y, z, ry, s, tiltA, clip, glow, ta, tb) => { if (b.n >= b.max) return; const a = b.a, o = b.n++ * STRIDE; a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = ry; a[o + 4] = s; a[o + 5] = tiltA; a[o + 6] = clip; a[o + 7] = glow; a[o + 8] = ta; a[o + 9] = tb; shown++; }; this.put = put;
    const show = (it) => {
      if (it.state === 3) return; const t = TYPES[it.type], size = Math.max(t.dx, t.dy, t.dz) * it.s; if (size < tiny * 1.6) return;
      const x = it.x, z = it.z, w = e[3] * x + e[11] * z + e[15], g = (size + pad + it.h * 0.8) * 2.1 / (V * 0.5) * w * 0.5, cx = e[0] * x + e[8] * z + e[12], cy = e[1] * x + e[9] * z + e[13]; if (cx < -w - g || cx > w + g || cy < -w - g || cy > w + g) return;
      let s = it.s, y = it.y, clip = FAR, tl = 0, glow = it.h < meY * 0.8 || it.z + it.wz < mz ? 1e-4 : 0, /* any glow keeps it solid in the see-through ring */ ry = it.ry, type = it.type; if (size < tiny * 3) s *= (size / tiny - 1.6) / 1.4;
      if (it.state === 1) { const f = it.lift; s *= 1 - 0.62 * f * f * f; clip = ufoY[it.by] - sim.ufos[it.by].R * 0.1; if (it.need < 3) tl = Math.sin(it.spin + this.time * 5) * 0.7 * f; glow = 0.12 * f; type = HUMAN_UP[type] || type; if (it.hx == null) { it.hx = it.x; it.hz = it.z; } } else { if (it.state === 0) it.hx = null; if (it.wob > 0) { it.wob -= dt; tl = wob * 0.09; ry += wob * 0.05; if (it.state === 0) glow = 0.009; } if (it.walk) { if (it.walk.run) { type = HUMAN_UP[type] || type; y += Math.abs(Math.sin(this.time * 13 + it.spin)) * 0.16 * it.h; } else if (it.walk.wait <= 0) y += Math.abs(Math.sin(this.time * 7 + it.spin)) * 0.05 * it.h; } else if (t.water) y += Math.sin(this.time * 1.4 + it.spin) * 0.04 * it.h - 0.02 * it.h; }
      put(this.batches[type], x, y, z, ry, s, tl, clip, glow, this.pack(it.ta), this.pack(it.tb));
    };
    const far = V * (1.05 + 0.45 * cam.aspect / 1.78) + 40; if (this.menu > 0 || far > sim.half) for (const it of sim.items) show(it); else sim.near(mx, mz, far, show); // only the squares of town around the saucer
    // Saucers.
    sim.ufos.forEach((u, i) => {
      const L = this.looks[i], beam = this.beams[i], B = U.uBeams.value[i]; L.body.n = L.pilot.n = 0; const d = L.dome || (L.dome = new T.Mesh(this.domeG, this.domeM)); if (!L.domeIn) { L.domeIn = true; d.frustumCulled = false; d.renderOrder = 7; this.town.add(d); } d.visible = beam.visible = u.alive; B.w = u.alive ? 1 : 0; if (!u.alive) return;
      const x = mix(u.px, u.x), z = mix(u.pz, u.z), R = mix(u.pR, u.R), v = sim.speed(u) || 1; L.gulp = Math.max(0, (L.gulp || 0) - dt * 3.5); L.flash = Math.max(0, (L.flash || 0) - dt * 2.5); const caught = u.caught, bob = Math.sin(this.time * 2.3 + i) * 0.05 * R, y = mix(u.py, u.y) + bob, sc = R * (1 + 0.1 * Math.sin(L.gulp * 3.14)) * (1 - 0.35 * caught);
      const lean = Math.min(0.42, Math.hypot(u.vx, u.vz) / v * 0.3); L.tilt += (lean - L.tilt) * ease(8); if (Math.hypot(u.vx, u.vz) > 0.3) { const a = Math.atan2(u.vx, u.vz); let q = a - (L.face || 0); q -= Math.round(q / 6.2832) * 6.2832; L.face = (L.face || 0) + q * ease(9); } const face = L.face || 0, safe = u.safe > 0 && Math.floor(this.time * 10) % 2 ? 0.45 : 0;
      put(L.body, x, y, z, face, sc, L.tilt, FAR, 1e-4 + L.flash * 0.8 + safe + (caught ? 0.3 * Math.abs(Math.sin(this.time * 20)) : 0), 0xffffff, this.pack(L.color));
      const up = domeY(L.id) * sc, ox = Math.sin(face) * Math.sin(L.tilt) * up, oz = Math.cos(face) * Math.sin(L.tilt) * up, dy = y + Math.cos(L.tilt) * up; put(L.pilot, x + ox, dy - 0.02 * sc, z + oz, face, sc, L.tilt * 0.6, FAR, 1e-4 + safe, 0xffffff, this.pack(L.trim));
      const dx = x - mx, dz = z - mz; d.position.set(x + ox, dy - (dx * dx + dz * dz) * U.uCurve.value, z + oz); d.scale.setScalar(sc); d.updateMatrixWorld();
      const c = lin(L.beamCol), f = mix(u.pfocus, u.focus), Br = sim.beam(u); beam.material.uniforms.uAt.value.set(x, y - R * 0.22, z, 0); beam.material.uniforms.uSize.value.set(R * 0.34, Br, u.boosting ? 0.6 : 1 + f * 0.9, 0); beam.material.uniforms.uCol.value.copy(f > 0.05 && u.player ? c.lerp(lin('#ffe07a'), f) : c); B.set(x, z, Br, u.player ? 1 : 0.8); U.uBeamCol.value[i].copy(lin(u.player && f > 0.3 ? '#ffe9a0' : L.beamCol));
      // The see-through ring covers the saucer and its whole beam.
      if (u.player) { U.uMe.value.set(x, 0, z, Br); U.uMeCol.value.copy(lin(L.beamCol, 0.9)); const p = this.project(x, y, z), g = this.project(x, 0, z), rp = (Math.hypot(p.x - g.x, p.y - g.y) / 2 + R / V * this.h * 1.9) * this.pr; U.uPeek.value.set((p.x + g.x) / 2 * this.pr, (this.h - (p.y + g.y) / 2) * this.pr, rp, Math.max(p.w - R * 1.1, g.w - Br * 1.5)); }
      if (u.boosting) for (let q = 0; q < (dt > 0.012 ? 2 : 1); q++) this.puff(x - u.vx * 0.05 + (Math.random() - 0.5) * R, y - R * 0.1, z - u.vz * 0.05 + (Math.random() - 0.5) * R, { s: R * (0.1 + Math.random() * 0.16), ds: -R * 0.12, vx: -u.vx * 0.15, vz: -u.vz * 0.15, life: 0.5, c: hex(q ? '#fff6e0' : L.color), k: 0, a: 0.85 });
    });
    for (let i = sim.ufos.length; i < 6; i++) { this.beams[i].visible = false; U.uBeams.value[i].w = 0; }
    this.shells.n = 0; for (const s of sim.shells) { const f = Math.min(1, (s.t + k / 60) / s.f), arc = Math.sin(f * Math.PI) * (12 + s.r * 2.4), sz = 0.35 + s.r * 0.12; put(this.shells, s.x0 + (s.x - s.x0) * f, arc + 1, s.z0 + (s.z - s.z0) * f, 0, sz, 0, FAR, 0.15, 0xffffff, 0xffffff); }
    this.marks(k); this.fly(dt);
    const send = (b) => { b.g.instanceCount = b.n; b.m.visible = b.n > 0; if (b.sh) b.sh.visible = b.n > 0; if (b.n) { b.buf.clearUpdateRanges(); b.buf.addUpdateRange(0, b.n * STRIDE); b.buf.needsUpdate = true; } };
    for (const b of Object.values(this.batches)) send(b); for (const L of this.looks) { send(L.body); send(L.pilot); } send(this.shells); this.shown = shown; this.r.render(this.scene, cam);
  }
  marks() { // flat things: scars, targets, rings, ticket rings
    const a = this.decals.buf.array; let n = 0; const add = (x, z, w, d, k, t) => { if (n >= this.decals.max) return; const o = n++ * 8; a[o] = x; a[o + 1] = z; a[o + 2] = w; a[o + 3] = d; a[o + 4] = k; a[o + 5] = t; };
    for (const s of this.scars) add(s.x, s.z, s.w, s.d, 0, 0.9); for (const s of this.sim.shells) add(s.x, s.z, s.r, s.r, 1, s.t / s.f); for (const r of this.rings) add(r.x, r.z, r.r, r.r, 2, r.t);
    if (this.menu < 0.5) for (const it of this.wanted || []) if (it.state === 0) { const r = Math.max(0.5, Math.max(it.wx, it.wz) * 1.35, viewSize(this.R) * 0.018); add(it.x, it.z, r, r, 3, 0); }
    this.commit(this.decals, n);
  }
  commit(p, n) { p.g.instanceCount = n; p.m.visible = n > 0; if (n) { p.buf.clearUpdateRanges(); p.buf.addUpdateRange(0, n * 8); p.buf.needsUpdate = true; } }
  fly(dt) {
    const a = this.puffMesh.buf.array; let n = 0; for (let i = this.rings.length - 1; i >= 0; i--) if ((this.rings[i].t += dt * 1.9) >= 1) this.rings.splice(i, 1);
    let live = 0; for (const p of this.puffs) { p.t += dt; if (p.t >= p.life) continue; this.puffs[live++] = p; p.vy -= p.g * dt; p.x += p.vx * dt; p.y = Math.max(0.05, p.y + p.vy * dt); p.z += p.vz * dt; const f = 1 - p.t / p.life, o = n++ * 8; a[o] = p.x; a[o + 1] = p.y; a[o + 2] = p.z; a[o + 3] = Math.max(0, p.s + p.ds * p.t) * (p.k ? Math.min(1, f * 2) : 1); a[o + 4] = p.c; a[o + 5] = p.r + p.vr * p.t; a[o + 6] = p.a * Math.min(1, f * 2); a[o + 7] = p.k; } this.puffs.length = live;
    if (this.menu < 0.5) { const V = viewSize(this.R); for (const it of this.wanted || []) if (it.state === 0 && n < 890) { const o = n++ * 8, s = Math.max(0.2, V * 0.014); a[o] = it.x; a[o + 1] = it.h + s * 2 + Math.abs(Math.sin(this.time * 4)) * s * 1.2; a[o + 2] = it.z; a[o + 3] = s; a[o + 4] = 0xffc21f; a[o + 5] = 0; a[o + 6] = 1; a[o + 7] = 3; } }
    this.commit(this.puffMesh, n);
  }
  // World point to page pixels (with the curve of the ground).
  project(x, y, z) { const c = this.u.uCenter.value, dx = x - c.x, dz = z - c.z; const v = (this.pv || (this.pv = new T.Vector4())).set(x, y - (dx * dx + dz * dz) * this.u.uCurve.value, z, 1).applyMatrix4(this.vp); return { x: (v.x / v.w * 0.5 + 0.5) * this.w, y: (0.5 - v.y / v.w * 0.5) * this.h, w: v.w }; }
  gpu() { const g = this.r.getContext(); let n = ''; try { const x = g.getExtension('WEBGL_debug_renderer_info'); n = g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER); } catch { n = '?'; } const m = /(NVIDIA GeForce|NVIDIA (?:RTX|Quadro)|AMD Radeon|Intel\(R\) [A-Z][a-z]+)[^,/()]*/.exec(String(n)) || /(NVIDIA|AMD|Radeon|GeForce|Intel|Apple|Mali|Adreno|SwiftShader|llvmpipe)[^,/()]*/i.exec(String(n)); return (m ? m[0] : String(n)).trim().slice(0, 42); }
}
