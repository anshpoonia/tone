// GLSL for every scene + the feedback/bloom/post chain.

const HEAD = `#version 300 es
precision highp float;
precision highp sampler2D;
#define PI 3.14159265
in vec2 uv;
out vec4 o;
uniform vec3 pal[4];
vec3 ramp(float t) {
  t = clamp(t, 0.0, 1.0) * 3.0;
  if (t < 1.0) return mix(pal[0], pal[1], t);
  if (t < 2.0) return mix(pal[1], pal[2], t - 1.0);
  return mix(pal[2], pal[3], t - 2.0);
}
float hash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p *= 2.03; a *= 0.5; } return s; }
`;

// ---------- CYMATICS ----------
// Plate displacement field u(x,y) = sum of eigenmodes.
export const FS_FIELD = HEAD + `
uniform vec4 modes[4];   // square: (n, m, amp, sign)  circle: (n, k, amp, rotation)
uniform int plate;
float besselJ(float n, float x) { // J_n(x) = 1/pi * integral_0^pi cos(n t - x sin t) dt
  float s = 0.0;
  for (int i = 0; i < 48; i++) { float t = (float(i) + 0.5) * PI / 48.0; s += cos(n * t - x * sin(t)); }
  return s / 48.0;
}
void main() {
  vec2 p = uv * 2.0 - 1.0;
  float u = 0.0;
  if (plate == 0) {
    for (int i = 0; i < 4; i++) {
      vec4 md = modes[i];
      if (md.z < 0.001) continue;
      float a = cos(md.x * PI * uv.x) * cos(md.y * PI * uv.y);
      float b = cos(md.y * PI * uv.x) * cos(md.x * PI * uv.y);
      u += md.z * (a + md.w * b);
    }
  } else {
    float r = min(length(p), 1.0), th = atan(p.y, p.x);
    for (int i = 0; i < 4; i++) {
      vec4 md = modes[i];
      if (md.z < 0.001) continue;
      u += md.z * besselJ(md.x, md.y * r) * cos(md.x * th + md.w) * 2.2;
    }
  }
  o = vec4(u, 0.0, 0.0, 1.0);
}`;

// Sand physics: kicked by |u| (vibration under the grain), sliding down grad(u^2) -> collects on nodal lines.
export const FS_SAND = HEAD + `
uniform sampler2D state, field;
uniform float time, dt, kick, slide, respawn;
uniform int plate;
float F(vec2 p) { return texture(field, p * 0.5 + 0.5).r; }
void main() {
  vec4 s = texelFetch(state, ivec2(gl_FragCoord.xy), 0);
  vec2 p = s.xy, v = s.zw;
  float e = 1.5 / 256.0;
  float u = F(p);
  vec2 g = vec2(F(p + vec2(e, 0)) - F(p - vec2(e, 0)), F(p + vec2(0, e)) - F(p - vec2(0, e))) / (2.0 * e);
  vec2 seed = gl_FragCoord.xy + fract(time * 17.13) * 311.7;
  float h1 = hash(seed), h2 = hash(seed.yx + 71.3);
  float ang = h1 * 2.0 * PI, mag = sqrt(-2.0 * log(max(h2, 1e-4)));
  vec2 rnd = vec2(cos(ang), sin(ang)) * mag;
  float A = abs(u);
  v = v * 0.84 + rnd * A * kick - u * g * slide;
  p += v * dt;
  if (plate == 0) {
    if (abs(p.x) > 1.0) { p.x = sign(p.x) * (2.0 - abs(p.x)); v.x *= -0.4; }
    if (abs(p.y) > 1.0) { p.y = sign(p.y) * (2.0 - abs(p.y)); v.y *= -0.4; }
    p = clamp(p, -1.0, 1.0);
  } else {
    float r = length(p);
    if (r > 1.0) { vec2 n = p / r; p = n * (2.0 - r); v = reflect(v, n) * 0.4; }
  }
  if (hash(seed * 0.731 + 5.0) < respawn || s.x > 9.0) {
    p = vec2(hash(seed + 1.7), hash(seed + 9.2)) * 2.0 - 1.0;
    if (plate == 1) p *= 0.7;
    v = vec2(0.0);
  }
  o = vec4(p, v);
}`;

export const VS_SAND = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D state;
uniform int S;
uniform vec2 scale;
uniform float psize;
out float spd;
void main() {
  ivec2 c = ivec2(gl_VertexID % S, gl_VertexID / S);
  vec4 s = texelFetch(state, c, 0);
  gl_Position = vec4(s.xy * scale, 0.0, 1.0);
  gl_PointSize = psize;
  spd = length(s.zw);
}`;

export const FS_SAND_DRAW = `#version 300 es
precision highp float;
uniform vec3 pal[4];
uniform float gain;
in float spd;
out vec4 o;
vec3 ramp(float t) {
  t = clamp(t, 0.0, 1.0) * 3.0;
  if (t < 1.0) return mix(pal[0], pal[1], t);
  if (t < 2.0) return mix(pal[1], pal[2], t - 1.0);
  return mix(pal[2], pal[3], t - 2.0);
}
void main() {
  float t = clamp(spd * 1.6, 0.0, 1.0);
  o = vec4(ramp(0.55 + 0.45 * t) * gain * (0.6 + 1.2 * t), 1.0);
}`;

// Faint heat-map of the plate's vibration behind the sand.
export const FS_PLATE = HEAD + `
uniform sampler2D field;
uniform vec2 scale;
uniform int plate;
uniform float glow, energy;
void main() {
  vec2 p = (uv * 2.0 - 1.0) / scale;
  float inside = plate == 0 ? step(max(abs(p.x), abs(p.y)), 1.0) : step(length(p), 1.0);
  float edge = plate == 0 ? max(abs(p.x), abs(p.y)) : length(p);
  float u = texture(field, clamp(p * 0.5 + 0.5, 0.0, 1.0)).r;
  vec3 c = ramp(0.25 + 0.3 * abs(u)) * abs(u) * glow * inside;
  c += pal[2] * 0.25 * smoothstep(0.012, 0.0, abs(edge - 1.0)) * (0.5 + energy);
  o = vec4(c, 1.0);
}`;

// ---------- PULSAR: CP 1919 ridgelines with occlusion ----------
export const FS_PULSAR = HEAD + `
uniform sampler2D hist;
uniform float head, frac, energy, onset;
uniform vec2 res;
const int ROWS = 44;
void main() {
  vec2 p = uv * 2.0 - 1.0;
  p.x *= res.x / res.y;
  float th = 2.6 / res.y;
  vec3 col = vec3(0.0);
  float W = min(0.95, res.x / res.y * 0.82);   // plot half-width
  float amp = 0.17 + 0.06 * energy;
  float gap = 1.55 / float(ROWS);
  for (int i = 0; i < ROWS; i++) {           // front (bottom, newest) to back (top, oldest)
    float fi = float(i) + frac;
    float xw = p.x * (1.0 + fi * 0.004);
    if (abs(xw) > W) continue;
    float ax = abs(xw) / W;
    float band = pow(ax, 1.35) * 0.9 + 0.015;  // low frequencies in the middle, mirrored
    float row = mod(head - float(i) + 64.0, 64.0);
    float s = smoothstep(0.52, 1.0, texture(hist, vec2(band, (row + 0.5) / 64.0)).r);
    float win = smoothstep(1.0, 0.25, ax);
    float wob = 0.05 * win * (fbm(vec2(xw * 14.0, row * 0.9)) - 0.5);
    float hgt = (s * s * 1.6 + wob) * win * amp;
    float line = -0.86 + fi * gap + hgt;
    float fade = 1.0 - fi / float(ROWS);
    if (abs(p.y - line) < th * (1.0 + s * 0.8)) {
      col = ramp(0.45 + s * 0.6) * (0.35 + 1.4 * fade) * (1.0 + onset);
      break;
    }
    if (p.y < line) { col = pal[0] * 0.06 * fade; break; }
  }
  o = vec4(col, 1.0);
}`;

// ---------- HORIZON: Schwarzschild-ish null geodesics around a black hole ----------
export const FS_HORIZON = HEAD + `
uniform sampler2D spec;
uniform float time, energy, bass, onset;
uniform vec2 res;
float stars(vec3 d) {
  vec2 q = vec2(atan(d.z, d.x), asin(clamp(d.y, -1.0, 1.0))) * 120.0;
  float h = hash(floor(q));
  return smoothstep(0.985, 1.0, h) * smoothstep(0.5, 0.0, length(fract(q) - 0.5));
}
void main() {
  vec2 p = uv * 2.0 - 1.0;
  p.x *= res.x / res.y;
  float a = time * 0.025;
  vec3 ro = vec3(sin(a) * 13.0, 1.3 + 0.8 * sin(time * 0.04), cos(a) * 13.0);
  vec3 fw = normalize(-ro), rt = normalize(cross(vec3(0, 1, 0), fw)), up = cross(fw, rt);
  vec3 v = normalize(fw * 1.7 + p.x * rt + p.y * up);
  vec3 pos = ro;
  vec3 hv = cross(pos, v);
  float h2 = dot(hv, hv);
  vec3 col = vec3(0.0);
  float alpha = 1.0;
  for (int i = 0; i < 140; i++) {
    float r = length(pos);
    if (r < 1.0) { alpha = 0.0; break; }
    if (r > 40.0) break;
    float dt = clamp(0.04 * r * r, 0.03, 0.7);
    vec3 acc = -1.5 * h2 * pos / pow(r, 5.0);   // photon bending, d2x/dt2 = -3/2 h^2 x / r^5
    vec3 np = pos + v * dt;
    v += acc * dt;
    if (pos.y * np.y < 0.0) {
      vec3 c = mix(pos, np, pos.y / (pos.y - np.y));
      float rr = length(c.xz);
      if (rr > 2.4 && rr < 8.5) {
        float ang = atan(c.z, c.x);
        float om = 2.2 * pow(rr, -1.5);           // Keplerian angular velocity
        float t = (rr - 2.4) / 6.1;
        float s = texture(spec, vec2(0.04 + t * 0.8, 0.5)).r;
        float turb = fbm(vec2((ang + time * om) * 4.0, rr * 3.0 - time * 0.2));
        float dop = 1.0 + 0.75 * dot(normalize(vec3(-c.z, 0.0, c.x)), normalize(-v)); // relativistic beaming-ish
        float e = (0.25 + 1.8 * s * s) * (0.35 + turb) * dop * smoothstep(2.4, 3.0, rr) * smoothstep(8.5, 5.5, rr);
        col += ramp(1.0 - t * 0.8 + s * 0.2) * e * alpha * 1.3;
        alpha *= 0.45;
      }
    }
    pos = np;
  }
  if (alpha > 0.0) col += alpha * (stars(normalize(v)) * 1.5 + pal[0] * 0.04);
  float rp = length(p);
  col += pal[3] * onset * 0.25 * exp(-abs(rp - 0.22) * 30.0);
  o = vec4(col, 1.0);
}`;

// ---------- ESPER: camera through a photo-analysis terminal ----------
export const FS_ESPER = HEAD + `
uniform sampler2D cam;
uniform float hasCam, scanX, time, energy, onset;
uniform vec2 res, camRes, motion;
uniform sampler2D spec;
float L(vec2 q) { return dot(texture(cam, q).rgb, vec3(0.2126, 0.7152, 0.0722)); }
void main() {
  float ra = res.x / res.y, ca = camRes.x / camRes.y;
  vec2 q = uv - 0.5;
  if (ra > ca) q.y *= ca / ra; else q.x *= ra / ca;
  q += 0.5;
  q.y = 1.0 - q.y; q.x = 1.0 - q.x;   // video origin is top-left; mirror like a selfie
  vec2 tx = 1.5 / camRes;
  float l, e;
  if (hasCam > 0.5) {
    l = L(q);
    float gx = L(q + vec2(tx.x, 0)) - L(q - vec2(tx.x, 0));
    float gy = L(q + vec2(0, tx.y)) - L(q - vec2(0, tx.y));
    e = length(vec2(gx, gy)) * 3.0;
  } else {
    float s = texture(spec, vec2(uv.x, 0.5)).r;
    l = fbm(uv * vec2(6.0, 3.0) + time * 0.1) * 0.35 + s * 0.3 * step(fract(uv.y * 60.0 + time), 0.5);
    e = 0.0;
  }
  float post = floor(l * 7.0) / 7.0;
  vec3 col = ramp(post * 0.9) * 0.45 + pal[3] * e * 1.2;
  float d = abs(uv.x - scanX);
  col += pal[3] * exp(-d * 500.0) * 2.0 + pal[2] * exp(-d * 25.0) * 0.25 * (1.0 + energy);
  vec2 g = abs(fract(uv * vec2(24.0, 13.5)) - 0.5);
  col += pal[1] * 0.12 * smoothstep(0.47, 0.5, max(g.x, g.y));
  vec2 m = vec2(motion.x, 1.0 - motion.y);
  vec2 dm = abs(uv - m) * vec2(ra, 1.0);
  float box = step(max(dm.x, dm.y), 0.09) * (1.0 - step(max(dm.x, dm.y), 0.085));
  float cross = (step(dm.x, 0.0015) + step(dm.y, 0.0015)) * step(max(dm.x, dm.y), 0.2);
  col += pal[3] * (box + cross * 0.6) * (0.4 + energy);
  o = vec4(col, 1.0);
}`;

// ---------- Post chain ----------
export const FS_FEEDBACK = HEAD + `
uniform sampler2D scene, prev;
uniform float decay, zoom, rot, warp, time, bass;
uniform vec2 res;
void main() {
  float ra = res.x / res.y;
  vec2 c = uv - 0.5; c.x *= ra;
  float a = rot;
  c = mat2(cos(a), -sin(a), sin(a), cos(a)) * c / zoom;
  c += warp * 0.006 * vec2(fbm(c * 3.0 + time * 0.2) - 0.5, fbm(c * 3.0 - time * 0.17 + 9.0) - 0.5);
  c.x /= ra;
  vec3 pr = texture(prev, c + 0.5).rgb * decay;
  vec3 sc = texture(scene, uv).rgb;
  o = vec4(min(sc + pr, vec3(30.0)), 1.0);
}`;

export const FS_BRIGHT = HEAD + `
uniform sampler2D src;
uniform vec2 texel;
void main() {
  vec3 c = vec3(0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += texture(src, uv + vec2(x, y) * texel).rgb;
  c /= 9.0;
  float l = max(c.r, max(c.g, c.b));
  o = vec4(c * smoothstep(0.35, 1.2, l), 1.0);
}`;

export const FS_BLUR = HEAD + `
uniform sampler2D src;
uniform vec2 dir;
void main() {
  vec3 c = texture(src, uv).rgb * 0.227;
  c += (texture(src, uv + dir * 1.385).rgb + texture(src, uv - dir * 1.385).rgb) * 0.316;
  c += (texture(src, uv + dir * 3.231).rgb + texture(src, uv - dir * 3.231).rgb) * 0.070;
  o = vec4(c, 1.0);
}`;

export const FS_POST = HEAD + `
uniform sampler2D img, bloom;
uniform float time, ca, bloomAmt, grain, glitch, exposure, flash;
uniform vec2 res;
void main() {
  vec2 q = uv;
  if (glitch > 0.01) {
    float row = floor(q.y * 36.0);
    float h = hash(vec2(row, floor(time * 12.0)));
    if (h < glitch * 0.35) q.x += (hash(vec2(row, time)) - 0.5) * glitch * 0.25;
  }
  vec2 d = (q - 0.5) * ca * 0.012;
  vec3 c;
  c.r = texture(img, q + d).r;
  c.g = texture(img, q).g;
  c.b = texture(img, q - d).b;
  vec3 b = texture(bloom, q).rgb;
  c += b * bloomAmt;
  c *= exposure * (1.0 + flash);
  c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);  // ACES-ish filmic tonemap
  c *= 0.93 + 0.07 * sin(uv.y * res.y * 1.5);
  c += (hash(uv * res + fract(time) * 100.0) - 0.5) * grain;
  float vig = smoothstep(1.25, 0.35, length((uv - 0.5) * vec2(res.x / res.y, 1.0)));
  c *= mix(0.55, 1.0, vig);
  o = vec4(pow(clamp(c, 0.0, 1.0), vec3(0.95)), 1.0);
}`;
