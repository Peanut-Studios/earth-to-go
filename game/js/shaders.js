// GLSL shared by everything in the scene. One look: soft two-colour light worked out per corner, flat colours, no textures.
export const COMMON = /* glsl */`
uniform vec3 uCenter; uniform float uCurve;
// The world is a big ball: things sink away with distance from the saucer. The bigger you are, the more you see of it.
vec3 bend(vec3 p) { vec2 d = p.xz - uCenter.xz; p.y -= dot(d, d) * uCurve; return p; }
`;
export const ITEM_VERT = /* glsl */`
attribute vec4 col; attribute vec4 iA; attribute vec4 iB; attribute vec2 iC;
uniform vec3 uSun, uLight, uShade; uniform vec4 uMe; uniform vec3 uMeCol; uniform float uNight, uTime;
varying vec3 vCol; varying float vY; flat varying float vClip; flat varying float vTall; varying float vDist; varying float vGlow; flat varying float vUp;
${COMMON}
vec3 unpack(float c) { return vec3(floor(c / 65536.0), mod(floor(c / 256.0), 256.0), mod(c, 256.0)) / 255.0; }
void main() {
  float cr = cos(iA.w), sr = sin(iA.w), ct = cos(iB.y), st = sin(iB.y);
  vec3 p = position * iB.x, n = normal;
  p = vec3(p.x, p.y * ct - p.z * st, p.y * st + p.z * ct); n = vec3(n.x, n.y * ct - n.z * st, n.y * st + n.z * ct);
  p = vec3(p.x * cr + p.z * sr, p.y, -p.x * sr + p.z * cr); n = vec3(n.x * cr + n.z * sr, n.y, -n.x * sr + n.z * cr);
  float low = smoothstep(0.0, 1.6, p.y + 0.35);
  p += iA.xyz;
  vec3 c = col.rgb; vGlow = 0.0;
  if (col.a > 2.5 / 255.0) { vec3 warm = mix(vec3(1.0, 0.78, 0.4), vec3(1.0, 0.9, 0.62), fract(iA.x * 0.37 + floor(position.y * iB.x * 0.4) * 0.61)); c = mix(c, warm, uNight); vGlow = 0.25 + 0.75 * uNight; }
  else if (col.a > 1.5 / 255.0) c *= unpack(iC.y) * 1.12; else if (col.a > 0.5 / 255.0) c *= unpack(iC.x) * 1.04;
  c = c * c;
  float d = max(dot(n, uSun), 0.0);
  vec3 lit = c * (mix(uShade, uLight, n.y * 0.5 + 0.5) * 0.62 + uLight * d * 0.62) * (0.8 + 0.2 * low);
  vec3 q = vec3(uMe.x - p.x, 0.0, uMe.z - p.z); float bd = length(q.xz) / uMe.w; float beam = smoothstep(1.0, 0.75, bd);
  lit += uMeCol * c * beam * (0.35 + 0.35 * max(n.y, 0.0)); lit = mix(lit, c * 1.35, vGlow); lit += (0.25 + c) * iB.w;
  vUp = iB.w; vCol = lit; vY = p.y; vClip = iB.z; vec4 mv = viewMatrix * vec4(bend(p), 1.0); vDist = -mv.z; vTall = step(0.5, iC.x < 0.0 ? 0.0 : 1.0); gl_Position = projectionMatrix * mv;
}`;
export const ITEM_FRAG = /* glsl */`
precision highp float;
varying vec3 vCol; varying float vY; flat varying float vClip; flat varying float vTall; varying float vDist; varying float vGlow; flat varying float vUp;
uniform vec3 uFog; uniform vec2 uFogR; uniform vec4 uPeek; // peek: saucer on screen (pixels), radius, distance
void main() {
  if (vY > vClip) discard;
  if (vDist < uPeek.w && vUp <= 0.0) { float r = length(gl_FragCoord.xy - uPeek.xy) / uPeek.z; if (r < 1.0) { vec2 g = mod(floor(gl_FragCoord.xy), 4.0); float b = mod(g.x * 5.0 + g.y * 11.0 + g.x * g.y * 3.0, 16.0) / 16.0; if (b < 0.86 * smoothstep(1.0, 0.55, r)) discard; } }
  vec3 c = mix(vCol, uFog * uFog, smoothstep(uFogR.x, uFogR.y, vDist) * (1.0 - 0.5 * vGlow));
  gl_FragColor = vec4(sqrt(c), 1.0);
}`;
// The same models pressed flat along the light: crisp shadows at every zoom, no shadow map.
export const SHADOW_VERT = /* glsl */`
attribute vec4 iA; attribute vec4 iB; uniform vec3 uSun; varying float vY; flat varying float vClip; varying float vA;
${COMMON}
void main() {
  float cr = cos(iA.w), sr = sin(iA.w), ct = cos(iB.y), st = sin(iB.y); vec3 p = position * iB.x;
  p = vec3(p.x, p.y * ct - p.z * st, p.y * st + p.z * ct); p = vec3(p.x * cr + p.z * sr, p.y, -p.x * sr + p.z * cr) + iA.xyz;
  vY = p.y; vClip = iB.z; p.xz -= uSun.xz / uSun.y * max(p.y, 0.0); p.y = 0.0; gl_Position = projectionMatrix * viewMatrix * vec4(bend(p), 1.0);
}`;
export const SHADOW_FRAG = /* glsl */`
precision mediump float; varying float vY; flat varying float vClip; uniform vec3 uShadow;
void main() { if (vY > vClip) discard; gl_FragColor = vec4(uShadow, 1.0); }`;

export const GROUND_VERT = /* glsl */`
attribute vec4 col; varying vec3 vCol; varying vec2 vP; varying float vWater; varying float vDist;
${COMMON}
void main() { vCol = col.rgb; vWater = col.a; vP = position.xz; vec4 mv = viewMatrix * vec4(bend(position), 1.0); vDist = -mv.z; gl_Position = projectionMatrix * mv; }`;
export const GROUND_FRAG = /* glsl */`
precision highp float; varying vec3 vCol; varying vec2 vP; varying float vWater; varying float vDist;
uniform vec4 uBeams[6]; uniform vec3 uBeamCol[6]; uniform vec3 uFog, uLight, uShade; uniform vec2 uFogR; uniform float uTime, uPx, uEdge, uNight;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
// Little three-blade tufts, drawn at a size that follows the zoom so grass never looks bare or noisy.
float tuft(vec2 p) { vec2 i = floor(p); float h = hash(i); if (h < 0.45) return 0.0; vec2 f = fract(p) - vec2(0.3 + 0.4 * hash(i + 7.0), 0.6 + 0.2 * hash(i + 3.0)); float y = -f.y / 0.2; if (y < 0.0 || y > 1.0) return 0.0; float a = 0.0; for (int k = -1; k <= 1; k++) { float q = float(k); a = max(a, smoothstep(0.03, 0.012, abs(f.x - q * 0.045 - q * 0.1 * y * y) + 0.02 * y) * step(y, 1.0 - 0.25 * abs(q))); } return a; }
void main() {
  vec3 c = vCol * vCol; float n = noise(vP * 0.09) * 0.6 + noise(vP * 0.7) * 0.4; c *= 0.93 + 0.13 * n;
  bool grass = vCol.g > vCol.r + 0.02 && vCol.g > vCol.b + 0.1, snow = vCol.b > vCol.r + 0.015 && vCol.r > 0.88;
  if (vWater < 0.5 && (grass || snow)) { float l = log2(uPx * 60.0), k = floor(l), m = l - k; float a = tuft(vP / exp2(k)) * (1.0 - m) + tuft(vP / exp2(k + 1.0) + 17.3) * m; c *= 1.0 - a * (grass ? 0.2 : 0.13); if (grass) c *= 0.94 + 0.12 * smoothstep(0.45, 0.55, noise(vP * 0.035 + 9.0)); }
  if (vWater > 0.5) { float w = sin(vP.x * 0.35 + uTime * 0.9 + 3.0 * noise(vP * 0.12 + uTime * 0.05)) * sin(vP.y * 0.5 - uTime * 0.7 + 2.0 * noise(vP * 0.15)); c += vec3(0.10, 0.12, 0.12) * smoothstep(0.72, 0.9, w); }
  c *= mix(uShade, uLight, 0.82) * 1.12;
  float out_ = max(abs(vP.x), abs(vP.y)) - uEdge; c *= 1.0 - 0.28 * smoothstep(-1.0, 3.0, out_);
  for (int i = 0; i < 6; i++) { vec4 b = uBeams[i]; if (b.w <= 0.0) continue; float d = length(vP - b.xy) / b.z; if (d > 1.2) continue; float px = uPx / b.z; float in_ = smoothstep(1.0, 0.985 - px, d); float ring = smoothstep(px * 2.5 + 0.02, 0.0, abs(d - 0.985)); float swirl = 0.5 + 0.5 * sin(d * 13.0 + uTime * 9.0); c = mix(c, uBeamCol[i], b.w * (in_ * (0.16 + 0.12 * swirl * d) + ring * 0.75)); }
  c = mix(c, uFog * uFog, smoothstep(uFogR.x, uFogR.y, vDist)); gl_FragColor = vec4(sqrt(c), 1.0);
}`;

// Flat marks on the ground: 0 dug-out patch, 1 shell target, 2 shock ring, 3 ticket ring.
export const DECAL_VERT = /* glsl */`
attribute vec4 iA; attribute vec4 iB; varying vec2 vU; flat varying vec4 vB;
${COMMON}
void main() { vU = position.xz; vB = iB; vec3 p = vec3(iA.x + position.x * iA.z, 0.0, iA.y + position.z * iA.w); gl_Position = projectionMatrix * viewMatrix * vec4(bend(p), 1.0); }`;
export const DECAL_FRAG = /* glsl */`
precision highp float; varying vec2 vU; flat varying vec4 vB; uniform float uTime;
void main() {
  float r = length(vU), k = vB.x, t = vB.y, w = fwidth(r) * 1.2; vec4 c = vec4(0.0);
  if (k < 0.5) { vec2 q = abs(vU); float e = max(q.x, q.y); c = vec4(mix(vec3(0.42, 0.29, 0.2), vec3(0.55, 0.4, 0.27), smoothstep(0.5, 0.95, e + 0.05 * sin(vU.x * 19.0) * sin(vU.y * 23.0))), (1.0 - smoothstep(0.86, 0.96, e + 0.04 * sin(vU.x * 13.0 + vU.y * 9.0))) * t); }
  else if (k < 1.5) { float ring = smoothstep(w + 0.05, 0.05, abs(r - 0.93)); float fill = step(r, 0.93) * (0.16 + 0.22 * t); float in_ = smoothstep(w + 0.035, 0.03, abs(r - 0.93 * (1.0 - t))); vec2 q = abs(vU); float cross_ = step(min(q.x, q.y), 0.035) * step(max(q.x, q.y), 0.3); c = vec4(1.0, 0.22, 0.13, min(1.0, ring + fill + in_ * 0.9 + cross_)); c.a *= step(r, 1.0); }
  else if (k < 2.5) { float R = 0.2 + 0.78 * t; c = vec4(1.0, 0.93, 0.72, smoothstep(0.16 * (1.0 - t) + w, 0.0, abs(r - R)) * (1.0 - t)); }
  else { float a = atan(vU.x, vU.y) + uTime * 1.6; c = vec4(1.0, 0.8, 0.2, smoothstep(w + 0.07, 0.06, abs(r - 0.88)) * step(0.0, sin(a * 6.0))); }
  if (c.a < 0.01) discard; gl_FragColor = c;
}`;

export const BEAM_VERT = /* glsl */`
uniform vec4 uAt; uniform vec4 uSize; varying float vH; varying float vA; varying float vEdge;
${COMMON}
void main() { float h = position.y, r = mix(uSize.x, uSize.y, 1.0 - h); vec3 p = vec3(uAt.x + position.x * r, h * uAt.y, uAt.z + position.z * r); vH = h; vA = atan(position.x, position.z); vec4 mv = viewMatrix * vec4(bend(p), 1.0); vec3 n = normalize((viewMatrix * vec4(position.x, 0.25, position.z, 0.0)).xyz); vEdge = abs(dot(n, normalize(mv.xyz))); gl_Position = projectionMatrix * mv; }`;
export const BEAM_FRAG = /* glsl */`
precision highp float; varying float vH; varying float vA; varying float vEdge; uniform vec3 uCol; uniform float uTime; uniform vec4 uSize;
void main() { float rings = smoothstep(0.75, 1.0, sin(vH * 16.0 - uTime * 11.0) * 0.5 + 0.5); float rays = 0.5 + 0.5 * sin(vA * 9.0 + uTime * 1.3 + vH * 3.0); float a = (0.13 + 0.1 * rays + 0.2 * rings) * (0.35 + 0.65 * vH) * (1.0 - 0.55 * vEdge) * uSize.z; gl_FragColor = vec4(uCol, a); }`;

export const PUFF_VERT = /* glsl */`
attribute vec4 iA; attribute vec4 iB; varying vec2 vU; flat varying vec4 vC; flat varying float vK;
${COMMON}
void main() { vU = position.xy; vK = iB.w; float s = iA.w; vec4 mv = viewMatrix * vec4(bend(iA.xyz), 1.0); float a = iB.y, c = cos(a), n = sin(a); mv.xy += vec2(position.x * c - position.y * n, position.x * n + position.y * c) * s; float p = iB.x; vC = vec4(vec3(floor(p / 65536.0), mod(floor(p / 256.0), 256.0), mod(p, 256.0)) / 255.0, iB.z); gl_Position = projectionMatrix * mv; }`;
export const PUFF_FRAG = /* glsl */`
precision highp float; varying vec2 vU; flat varying vec4 vC; flat varying float vK;
void main() {
  float a; float r = length(vU);
  if (vK < 0.5) a = smoothstep(1.0, 0.8, r); else if (vK < 1.5) { vec2 q = abs(vU); a = step(pow(q.x, 0.5) + pow(q.y, 0.5), 1.0); } else if (vK < 2.5) a = step(max(abs(vU.x), abs(vU.y)), 0.6);
  else { vec2 q = vec2(abs(vU.x), vU.y); a = step(abs(q.y - q.x * 0.95 + 0.35), 0.3) * step(q.x, 0.8); } // chevron pointing down
  if (a < 0.02) discard; gl_FragColor = vec4(vC.rgb, vC.a * a);
}`;
