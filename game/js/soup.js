// Small geometry kit: boxes, turned shapes and bars with a colour per face. Used by tools/models/custom.mjs and saucers.js.
export class Soup {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.m = null; }
  tri(a, b, c, color, glow = 0) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const len = Math.hypot(...n); if (len < 1e-9) return; n = n.map((x) => x / len);
    const rgb = [parseInt(color.slice(1, 3), 16), parseInt(color.slice(3, 5), 16), parseInt(color.slice(5, 7), 16), glow ? 255 : 0];
    for (const p of [a, b, c]) { this.pos.push(...p); this.nor.push(...n); this.col.push(...rgb); }
  }
  quad(a, b, c, d, color, glow) { this.tri(a, b, c, color, glow); this.tri(a, c, d, color, glow); }
  // Box by centre x/z, bottom y, sizes. rotY and rotX turn it around its own bottom centre.
  box(x, y, z, w, h, d, color, { ry = 0, rx = 0, rz = 0, glow = 0, taper = 1 } = {}) {
    const P = (sx, sy, sz) => {
      const t = sy ? taper : 1; let a = sx * w / 2 * t, b = sy * h, c = sz * d / 2 * t;
      [b, c] = [b * Math.cos(rx) - c * Math.sin(rx), b * Math.sin(rx) + c * Math.cos(rx)];
      [a, b] = [a * Math.cos(rz) - b * Math.sin(rz), a * Math.sin(rz) + b * Math.cos(rz)];
      [a, c] = [a * Math.cos(ry) + c * Math.sin(ry), -a * Math.sin(ry) + c * Math.cos(ry)];
      return [x + a, y + b, z + c];
    };
    const v = [P(-1, 0, 1), P(1, 0, 1), P(1, 1, 1), P(-1, 1, 1), P(-1, 0, -1), P(1, 0, -1), P(1, 1, -1), P(-1, 1, -1)];
    this.quad(v[0], v[1], v[2], v[3], color, glow); this.quad(v[5], v[4], v[7], v[6], color, glow);
    this.quad(v[1], v[5], v[6], v[2], color, glow); this.quad(v[4], v[0], v[3], v[7], color, glow);
    this.quad(v[3], v[2], v[6], v[7], color, glow); this.quad(v[4], v[5], v[1], v[0], color, glow);
    return this;
  }
  // Surface of revolution around the y axis at x, z. profile: [[radius, y], ...] from bottom to top. colors: one per band.
  lathe(x, z, profile, colors, seg = 14, glow = 0) {
    const at = (r, y, i) => { const t = i / seg * Math.PI * 2; return [x + Math.sin(t) * r, y, z + Math.cos(t) * r]; };
    for (let k = 0; k < profile.length - 1; k++) {
      const [r0, y0] = profile[k], [r1, y1] = profile[k + 1]; const c = Array.isArray(colors) ? colors[k % colors.length] : colors;
      for (let i = 0; i < seg; i++) {
        const col = Array.isArray(c) ? c[i % c.length] : c;
        this.quad(at(r0, y0, i), at(r0, y0, i + 1), at(r1, y1, i + 1), at(r1, y1, i), col, glow);
      }
    }
    return this;
  }
  cyl(x, y, z, r0, r1, h, color, seg = 12, glow = 0) { return this.lathe(x, z, [[0.0001, y], [r0, y], [r1, y + h], [0.0001, y + h]], color, seg, glow); }
  ball(x, y, z, r, color, seg = 10, glow = 0, sy = 1) { const p = []; for (let i = 0; i <= 6; i++) { const t = -Math.PI / 2 + i / 6 * Math.PI; p.push([Math.max(0.0001, Math.cos(t) * r), y + Math.sin(t) * r * sy]); } return this.lathe(x, z, p, color, seg, glow); }
  // A straight bar between two points.
  bar(a, b, w, color, glow = 0) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(...d), f = d.map((q) => q / len);
    const up = Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    let s = cross(up, f); const sl = Math.hypot(...s); s = s.map((q) => q / sl * w / 2); const u = cross(f, s);
    const P = (o, i, j) => [o[0] + s[0] * i + u[0] * j, o[1] + s[1] * i + u[1] * j, o[2] + s[2] * i + u[2] * j];
    const A = [P(a, -1, -1), P(a, 1, -1), P(a, 1, 1), P(a, -1, 1)], B = [P(b, -1, -1), P(b, 1, -1), P(b, 1, 1), P(b, -1, 1)];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(A[i], A[j], B[j], B[i], color, glow); }
    this.quad(A[3], A[2], A[1], A[0], color, glow); this.quad(B[0], B[1], B[2], B[3], color, glow);
    return this;
  }
  // Ring in the x/y plane (for wheels).
  ring(x, y, z, R, w, d, color, seg = 24) { for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2, b = (i + 1) / seg * Math.PI * 2; this.bar([x + Math.cos(a) * R, y + Math.sin(a) * R, z], [x + Math.cos(b) * R, y + Math.sin(b) * R, z], w, color); } return this; }
}
