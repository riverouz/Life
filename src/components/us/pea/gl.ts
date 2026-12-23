/**
 * Draws the two of them as real, soft, lit bodies. One small WebGL picture is shared by every
 * place they show up: each frame they are all drawn into it, then copied to their own canvas.
 *
 * Units are the ones the characters were designed in: feet at 0, 130 to the top of the head,
 * x to the right, y up, z towards you. Everything on a body (eyes, brows, hair, mouth) is placed
 * on the body at rest and then goes through the same `deform`, so it bends and squashes with it.
 */

export type RGB = [number, number, number];
export type V3 = [number, number, number];
const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as RGB;
export const INK = hex("#1b2445");
export const SKIN = {
  bride: { base: hex("#ffc62f"), shade: hex("#ee9a00"), hair: hex("#f3a200"), brow: hex("#c47a00"), blush: hex("#ff7a62") },
  groom: { base: hex("#4a84fb"), shade: hex("#1f4cc4"), hair: hex("#2857cf"), brow: hex("#17389a"), blush: hex("#ff7f93") },
} as const;

// ------------------------------------------------------------------ shaders
const DEFORM = `
uniform vec4 u_a; // width, height, belly, scale
uniform vec4 u_b; // roll, pitch, hip turn, head turn
uniform vec4 u_c; // jiggle x, jiggle z, cheek puff, chin
uniform vec3 u_pokeAt; uniform vec3 u_poke;
uniform vec4 u_root; // x, y, z, lean
uniform vec4 u_view; // centre x, centre y, 2/width, 2/height
uniform float u_cam;
vec3 deform(vec3 p) {
  float t = clamp(p.y / 130., 0., 1.35);
  vec3 q = p - u_pokeAt;
  p += u_poke * exp(-dot(q, q) / 420.);
  vec2 ck = vec2(abs(p.x) - 29., p.y - 71.);
  p.z += step(0., p.z) * u_c.z * exp(-dot(ck, ck) / 110.);
  p.x += sign(p.x) * step(0., p.z) * u_c.z * .5 * exp(-dot(ck, ck) / 130.);
  float by = (p.y - 44.) / 30.; // squared by hand: many phones answer pow() of a negative number with nothing at all
  p.xz *= u_a.x * (1. + u_a.z * exp(-by * by));
  float yaw = mix(u_b.z, u_b.w, smoothstep(.12, .62, t));
  float cy = cos(yaw), sy = sin(yaw);
  p.xz = vec2(p.x * cy + p.z * sy, p.z * cy - p.x * sy);
  p.y *= u_a.y;
  p.xz += u_c.xy * t * t;
  float H = 130. * u_a.y, r = u_b.x * t, c = u_b.y * t;
  float over = p.y - H * t;
  vec3 s = vec3(H * u_b.x * t * t * .5 + over * sin(r), H * t * (1. - (r * r + c * c) / 6.) + over, H * u_b.y * t * t * .5 + over * sin(c));
  vec3 o = vec3(p.x * cos(r), -p.x * sin(r) - p.z * sin(c), p.z * cos(c));
  return s + o;
}
vec3 toWorld(vec3 p) {
  p *= u_a.w;
  float c = cos(u_root.w), s = sin(u_root.w);
  return vec3(p.x * c + p.y * s, p.y * c - p.x * s, p.z) + u_root.xyz;
}
vec4 project(vec3 w) {
  float c = cos(u_cam), s = sin(u_cam);
  vec3 v = vec3(w.x, w.y * c - w.z * s, w.z * c + w.y * s);
  float f = 1. / (1. - v.z / 1100.);
  vec2 xy = (v.xy - u_view.xy) * f * u_view.zw;
  return vec4(xy, -v.z / 700., 1.);
}`;

const PLACE = `
uniform vec3 u_pos, u_scl, u_rot;
uniform vec3 u_lobe; // is a lobe, bend x, bend z
mat3 euler(vec3 r) {
  vec3 c = cos(r), s = sin(r);
  mat3 X = mat3(1., 0., 0., 0., c.x, s.x, 0., -s.x, c.x);
  mat3 Y = mat3(c.y, 0., -s.y, 0., 1., 0., s.y, 0., c.y);
  mat3 Z = mat3(c.z, s.z, 0., -s.z, c.z, 0., 0., 0., 1.);
  return Z * Y * X;
}
vec3 place(vec3 p) {
  p *= u_scl;
  float t = u_lobe.x > .5 ? p.y / max(u_scl.y, .001) : 0.;
  p.x += u_lobe.y * t * t * u_scl.y; p.z += u_lobe.z * t * t * u_scl.y;
  return euler(u_rot) * p + u_pos;
}`;

const SURF_V = `#version 300 es
precision highp float;
layout(location=0) in vec3 a_p; layout(location=1) in vec3 a_n;
out vec3 v_n, v_rest, v_loc, v_w;
${DEFORM}${PLACE}
vec3 at(vec3 p) { return toWorld(deform(place(p))); }
void main() {
  vec3 n = normalize(a_n);
  vec3 t = normalize(abs(n.y) < .9 ? cross(vec3(0., 1., 0.), n) : cross(vec3(1., 0., 0.), n));
  vec3 b = cross(n, t);
  vec3 w = at(a_p);
  float e = .02 * max(.05, length(a_p) > 3. ? 40. : 1.);
  vec3 dt = at(a_p + t * e) - w, db = at(a_p + b * e) - w;
  vec3 face = cross(dt, db);
  v_n = dot(face, face) > 1e-14 ? normalize(face) : vec3(0., 0., 1.);
  v_rest = place(a_p); v_loc = a_p; v_w = w;
  gl_Position = project(w);
}`;

const LIGHT = `
uniform vec3 u_base, u_shade; uniform vec4 u_mat; // gloss, night, alpha, stripes
vec3 lit(vec3 n, vec3 base, vec3 shade, float gloss, float wy) {
  vec3 L = normalize(vec3(-.42, .8, .62));
  float d = dot(n, L) * .5 + .5;
  vec3 c = mix(shade * .84, base, smoothstep(.16, .66, d));
  c = mix(c, min(base * 1.12 + .07, 1.), smoothstep(.72, 1., d) * .65);
  float up = n.y * .5 + .5;
  float rim = pow(1. - clamp(n.z, 0., 1.), 2.6);
  c += mix(shade * .35, vec3(.52, .6, .7), up) * rim * mix(.42, .7, u_mat.y);
  float s = max(dot(n, normalize(L + vec3(0., 0., 1.))), 0.);
  c += vec3(1.) * (pow(s, 70.) * min(gloss, .4) + pow(s, 12.) * .09);
  c *= mix(.86, 1., smoothstep(-2., 34., wy));
  return mix(c, c * vec3(.93, .90, .99), u_mat.y);
}`;

const BODY_F = `#version 300 es
precision highp float;
in vec3 v_n, v_rest, v_loc, v_w; out vec4 o;
${LIGHT}
uniform vec4 u_m1; // half width, up, down, curve
uniform vec4 u_m2; // boxiness, teeth, tongue, x
uniform vec4 u_f; // blush, eye socket, mouth y, tilt
uniform vec3 u_ink, u_blush;
void main() {
  vec3 n = normalize(v_n);
  vec3 p = v_rest;
  float front = smoothstep(0., 8., p.z);
  vec3 base = u_base, shade = u_shade;
  vec2 ck = vec2(abs(p.x) - 30., p.y - 71.) / vec2(8.6, 6.8);
  float bl = smoothstep(1.25, .35, length(ck)) * front * u_f.x;
  base = mix(base, u_blush, bl * .72); shade = mix(shade, u_blush * .82, bl * .6);
  vec3 c = lit(n, base, shade, .34, v_w.y);
  vec2 ey = vec2(abs(p.x) - 16.5, p.y - 88.) / vec2(11., 13.);
  c = mix(c, shade * .8, smoothstep(1.42, .86, length(ey)) * front * .42 * u_f.y);

  vec2 q = vec2(p.x - u_m2.w, p.y - u_f.z);
  q.y -= q.x * u_f.w;
  float w = max(u_m1.x, .5), x = q.x / w, ax = min(abs(x), 1.);
  float env = pow(max(1. - pow(max(ax, 1e-4), u_m2.x), 1e-5), 1. / u_m2.x);
  float mid = u_m1.w * (x * x - .5);
  float rise = 2. * u_m1.w * x / w, slope = 1. / sqrt(1. + rise * rise);
  // A closed mouth is a line: it keeps its thickness where the smile runs steep.
  float U = mid + mix(u_m1.y, min(u_m1.y, 2.2) / slope, step(u_m1.y, 2.3)) * env, D = mid - mix(u_m1.z, min(u_m1.z, 2.4) / slope, step(u_m1.z, 2.5)) * env;
  float dd = min(U - q.y, q.y - D) * slope;
  dd = min(dd, (w - abs(q.x)) + .6);
  float aa = max(fwidth(dd), .02);
  float inside = smoothstep(-aa * .5, aa * .5, dd) * front;
  if (inside > 0.) {
    float open = u_m1.y + u_m1.z;
    vec3 m = u_ink;
    float deep = smoothstep(1.6, 2.6, dd);
    m = mix(m, vec3(.33, .07, .16), deep * smoothstep(7., 14., open) * .85);
    float tl = length(vec2(q.x / (w * .74), (q.y - (mid - u_m1.z * .98)) / max(u_m1.z * .55, .1)));
    m = mix(m, vec3(1., .43, .44) * (1.02 - .22 * tl), smoothstep(1. + aa * .2, 1. - aa * .2, tl) * deep * u_m2.z);
    float topT = smoothstep(aa, -aa, (U - q.y) - 2. - u_m2.y * open * .5);
    float full = step(.75, u_m2.y);
    float tooth = max(topT, full) * smoothstep(1.7, 2.3, dd) * step(.02, u_m2.y);
    vec3 tc = vec3(1., .99, .96);
    float gap = abs(fract(q.x / 7.6 + .5) - .5) * 7.6;
    tc = mix(tc, u_ink, full * smoothstep(1.3, .8, gap));
    tc = mix(tc, u_ink, full * smoothstep(1.2, .7, abs(q.y - mid)) * .0);
    m = mix(m, tc, tooth);
    c = mix(c, m, inside);
  }
  o = vec4(c, 1.) * u_mat.z;
}`;

const EYE_F = `#version 300 es
precision highp float;
in vec3 v_n, v_rest, v_loc, v_w; out vec4 o;
${LIGHT}
uniform vec4 u_e1; // upper lid, lower lid, curve, slant
uniform vec4 u_e2; // gaze x, gaze y, pupil, heart
uniform vec3 u_ink; uniform float u_side;
float heart(vec2 p) { p.y += .12; p.x = abs(p.x); p.y -= p.x * .55; return length(p * vec2(1., 1.12)) - .60; }
void main() {
  vec3 n = normalize(v_n);
  vec2 q = v_loc.xy; q.y *= 1.18;
  float bow = 1. - q.x * q.x;
  float slant = u_e1.w * q.x * u_side;
  float m = u_e1.z * (.62 * bow - .30) + slant * .62 * smoothstep(.4, 0., u_e1.x);
  float top = mix(m, 1.42, u_e1.x) + slant * .55 * smoothstep(1.15, .5, u_e1.x) * smoothstep(0., .4, u_e1.x);
  float bot = mix(m, -1.42 + .1 * u_e1.z, u_e1.y);
  float aa = max(fwidth(q.y), .004);
  float ball = smoothstep(-aa, aa, top - q.y) * smoothstep(-aa, aa, q.y - bot);

  vec3 L = normalize(vec3(-.42, .8, .62));
  vec3 w = mix(vec3(.80, .85, .95), vec3(1.), smoothstep(.1, .7, dot(n, L) * .5 + .5));
  w = mix(w, w * vec3(.84, .88, 1.), u_mat.y);
  w *= mix(.70, 1., smoothstep(0., .5, top - q.y));
  vec2 g = q - u_e2.xy * vec2(.40, .46);
  float pr = u_e2.z, d = length(g) - pr, pa = max(fwidth(d), .004);
  vec3 iris = mix(u_ink, u_ink * 1.2 + vec3(.05, .11, .26), smoothstep(.12, -.9, g.y / pr) * .8);
  vec3 e = mix(w, iris, smoothstep(pa, -pa, d) * (1. - u_e2.w));
  float hd = heart(g / 1.12) ;
  e = mix(e, mix(vec3(1., .30, .30), vec3(1., .5, .46), smoothstep(-.3, .7, g.y)), smoothstep(pa * 1.4, -pa * 1.4, hd) * u_e2.w);
  float c1 = length(q - u_e2.xy * vec2(.33, .38) - vec2(-.20, .30)) - pr * .36;
  float c2 = length(q - u_e2.xy * vec2(.33, .38) - vec2(.21, -.24)) - pr * .16;
  e = mix(e, vec3(1.), smoothstep(pa, -pa, c1) + .75 * smoothstep(pa, -pa, c2));

  vec3 lid = lit(n, u_base, u_shade, .2, 90.);
  lid *= mix(1., .9, smoothstep(.0, .35, q.y - top) * 0. + smoothstep(.22, 0., abs(q.y - top)) * step(top, q.y) * .6);
  vec3 c = mix(lid, e, ball);
  float gap = max(top - bot, 0.);
  // The line where the lids meet, and a lighter one along the upper lid while it is part way down.
  float half_ = mix(.17, .075, smoothstep(.05, .5, gap));
  float ends = smoothstep(1.02, .82, abs(q.x));
  float line = smoothstep(half_ + aa, half_ - aa, abs(q.y - mix(m, top, smoothstep(.0, .3, gap)))) * ends;
  line *= 1. - smoothstep(.75, 1.05, u_e1.x);
  c = mix(c, u_ink, line);
  o = vec4(c, 1.) * u_mat.z;
}`;

const PLAIN_F = `#version 300 es
precision highp float;
in vec3 v_n, v_rest, v_loc, v_w; out vec4 o;
${LIGHT}
void main() {
  vec3 n = normalize(v_n);
  if (!gl_FrontFacing) n = -n;
  vec3 base = u_base, shade = u_shade;
  if (u_mat.w > .5) { float k = smoothstep(.45, .55, abs(fract(v_loc.z * u_mat.w) - .5) * 2.); base = mix(vec3(1.), base, k); shade = mix(vec3(.82, .8, .78), shade, k); }
  vec3 c = lit(n, base, shade, u_mat.x, u_mat.x > .8 ? 40. : v_w.y);
  if (u_mat.x > .8) { // enamel: a long soft window in the reflection, and a glow on the far side
    float az = atan(n.x, max(n.z, .02)), el = asin(clamp(n.y, -1., 1.));
    vec2 k = vec2((az + .92) / .15, (el - .62) / .42);
    k.y = max(abs(k.y) - .72, 0.) * 3.2; float win = smoothstep(1., .8, length(k));
    c = mix(c, vec3(1.), win * .72);
    c += (1. - c) * smoothstep(.55, .95, n.x) * smoothstep(-.1, .5, n.y) * .22;
  }
  o = vec4(c, 1.) * u_mat.z;
}`;

const TUBE_V = `#version 300 es
precision highp float;
layout(location=0) in vec3 a_p; layout(location=1) in vec3 a_n;
out vec3 v_n, v_rest, v_loc, v_w;
uniform vec3 u_p0, u_p1, u_p2, u_p3; uniform vec4 u_rad; // start, end, bulge, cap
${DEFORM}
vec3 bez(float t) { float s = 1. - t; return s * s * s * u_p0 + 3. * s * s * t * u_p1 + 3. * s * t * t * u_p2 + t * t * t * u_p3; }
vec3 tan_(float t) { float s = 1. - t; return s * s * (u_p1 - u_p0) + 2. * s * t * (u_p2 - u_p1) + t * t * (u_p3 - u_p2); }
void main() {
  float body = min(a_p.z / .82, 1.), cap = max(a_p.z - .82, 0.) / .18 * 1.5708;
  vec3 T = normalize(tan_(clamp(body, .001, .999)) + vec3(0., 0., 1e-4));
  vec3 A = normalize(cross(T, vec3(.0, .1, 1.)) + vec3(1e-4, 0., 0.)), B = cross(T, A);
  float R = mix(u_rad.x, u_rad.y, body) + u_rad.z * smoothstep(.70, .97, body);
  vec3 ring = A * a_p.x + B * a_p.y;
  v_n = normalize(ring * cos(cap) + T * sin(cap));
  vec3 w = bez(body) + ring * R * cos(cap) + T * R * sin(cap) * u_rad.w;
  v_loc = a_p; v_rest = w; v_w = w;
  gl_Position = project(w);
}`;

const SPRITE_V = `#version 300 es
precision highp float;
layout(location=0) in vec3 a_p;
out vec2 v_q;
uniform vec3 u_at; uniform vec4 u_size; // half w, half h, turn, flat on the ground
${DEFORM}
void main() {
  v_q = a_p.xy;
  float c = cos(u_size.z), s = sin(u_size.z);
  vec2 k = vec2(a_p.x * u_size.x, a_p.y * u_size.y);
  k = vec2(k.x * c - k.y * s, k.x * s + k.y * c);
  gl_Position = project(u_size.w > .5 ? u_at + vec3(k.x, 0., k.y) : u_at + vec3(k, 0.));
}`;
const SPRITE_F = `#version 300 es
precision highp float;
in vec2 v_q; out vec4 o;
uniform vec4 u_col; uniform float u_kind;
float seg(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)); }
void main() {
  vec2 q = v_q; float d = 0.; vec3 c = u_col.rgb;
  if (u_kind < .5) { float r = length(q); float a = pow(smoothstep(1., .1, r), 1.4) * u_col.a; o = vec4(c * a, a); return; }
  else if (u_kind < 1.5) { vec2 p = q * 1.25; p.y += .18; p.x = abs(p.x); p.y -= p.x * .62; d = length(p * vec2(1., 1.1)) - .82; c += .16 * smoothstep(.0, .9, q.y - q.x * .4); }
  else if (u_kind < 2.5) { float y = q.y; float k = (y + .3) / .66, w = .62 * sqrt(max(0., 1. - k * k)); w = y > -.3 ? .62 * pow(max(0., (1. - y) / 1.3), 1.25) : w; d = abs(q.x) - w; c = mix(c, vec3(1.), smoothstep(.3, .1, length(q - vec2(-.18, -.42))) * .8); }
  else if (u_kind < 3.5) { vec2 p = abs(q); d = pow(p.x + 1e-4, .55) + pow(p.y + 1e-4, .55) - .98; d *= .5; }
  else if (u_kind < 4.5) { d = min(min(seg(q, vec2(-.55, .6), vec2(.55, .6)), seg(q, vec2(.55, .6), vec2(-.55, -.6))), seg(q, vec2(-.55, -.6), vec2(.55, -.6))) - .2; }
  else if (u_kind < 5.5) { d = max(abs(q.x), abs(q.y)) - .92; }
  else if (u_kind < 6.5) { float r = length(q); float a = smoothstep(1., .35, r) * u_col.a; o = vec4(c * a, a); return; }
  else { float y = q.y; float w = .5 + .12 * y; d = max(abs(q.x + .08 * sin(y * 3.)) - w, abs(y) - .96); d = max(d, .45 - (abs(q.x) * 1.5 + (y + .96) * 1.1)); }
  float aa = max(fwidth(d), .004);
  float a = smoothstep(aa, -aa, d) * u_col.a;
  o = vec4(c * a, a);
}`;

// ------------------------------------------------------------------ shapes
type Mesh = { vao: WebGLVertexArrayObject; n: number };
type Grid = { p: number[]; n: number[]; i: number[] };

/** Turns an outline around the upright axis. `depth` flattens it front to back. */
function lathe(line: [number, number][], seg: number, depth = 1): Grid {
  const p: number[] = [], n: number[] = [], i: number[] = [];
  line.forEach(([r, y], k) => {
    const a = line[Math.max(0, k - 1)], b = line[Math.min(line.length - 1, k + 1)];
    const [dr, dy] = [b[0] - a[0], b[1] - a[1]];
    for (let s = 0; s <= seg; s++) {
      const th = (s / seg) * Math.PI * 2, [x, z] = [Math.sin(th), Math.cos(th)];
      p.push(x * r, y, z * r * depth);
      const v = [x * dy, -dr, (z * dy) / depth], l = Math.hypot(...v) || 1;
      n.push(v[0] / l, v[1] / l, v[2] / l);
      if (k < line.length - 1 && s < seg) {
        const q = k * (seg + 1) + s;
        i.push(q, q + 1, q + seg + 1, q + 1, q + seg + 2, q + seg + 1);
      }
    }
  });
  return { p, n, i };
}
const bez = (a: number, b: number, c: number, d: number, t: number) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d;
export const DEPTH = 0.9;
/** The side of the body as it was drawn: a flat-bottomed egg. */
const OUTLINE: [number, number][] = [
  ...Array.from({ length: 15 }, (_, k): [number, number] => [bez(0, 30, 45, 46, k / 15), bez(10, 10, 22, 54, k / 15)]),
  ...Array.from({ length: 23 }, (_, k): [number, number] => [bez(46, 48, 30, 0, k / 22), bez(54, 104, 130, 130, k / 22)]),
];
/** How wide the body is at a height, for placing things on its skin. */
export function radiusAt(y: number): number {
  for (let k = 1; k < OUTLINE.length; k++) {
    const [a, b] = [OUTLINE[k - 1], OUTLINE[k]];
    if (y >= a[1] && y <= b[1]) return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1] || 1);
  }
  return 0;
}
/** The front of the body at (x, y). */
export const skinZ = (x: number, y: number): number => DEPTH * Math.sqrt(Math.max(0, radiusAt(y) ** 2 - x * x));

const ball = () => lathe(Array.from({ length: 17 }, (_, k): [number, number] => [Math.sin((k / 16) * Math.PI), -Math.cos((k / 16) * Math.PI)]), 24);
/** A leaf or a lock of hair, one unit long, growing up from its root. */
const lobe = () => lathe(Array.from({ length: 17 }, (_, k): [number, number] => { const t = k / 16; return [Math.sin(Math.PI * Math.pow(t, 0.82)) ** 0.8 * (k === 16 ? 0 : 1) + (k === 0 ? 0.12 : 0), t]; }), 18);
/** The same, with a round tip. */
const tuft = () => lathe(Array.from({ length: 17 }, (_, k): [number, number] => { const t = k / 16; return [t < 0.5 ? 0.78 + 0.44 * t : Math.sqrt(Math.max(0, 1 - ((t - 0.5) / 0.5) ** 2)), t]; }), 18);
const tube = (rings: number): Grid => {
  const g: Grid = { p: [], n: [], i: [] }, seg = 14;
  for (let k = 0; k <= rings; k++) for (let s = 0; s <= seg; s++) {
    const th = (s / seg) * Math.PI * 2;
    g.p.push(Math.cos(th), Math.sin(th), k / rings);
    g.n.push(0, 0, 1);
    if (k < rings && s < seg) {
      const q = k * (seg + 1) + s;
      g.i.push(q, q + 1, q + seg + 1, q + 1, q + seg + 2, q + seg + 1);
    }
  }
  return g;
};
const dome = () => lathe([...Array.from({ length: 21 }, (_, k): [number, number] => [96 * Math.cos((k / 20) * Math.PI * 0.5) ** 0.92, 92 * Math.sin((k / 20) * Math.PI * 0.5)])], 48);
const plate = () => lathe([[0, -9], [84, -9], [104, -7], [111, -2], [111, 3], [105, 7], [92, 7], [86, 4], [0, 4]], 48);
const quad = (): Grid => ({ p: [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], n: Array(12).fill(0), i: [0, 1, 2, 0, 2, 3] });

// ------------------------------------------------------------------ the painter
type Prog = { p: WebGLProgram; u: Map<string, WebGLUniformLocation | null> };
export type ProgName = "body" | "eye" | "plain" | "tube" | "sprite";
export type MeshName = "body" | "ball" | "lobe" | "tuft" | "tube" | "dome" | "plate" | "quad";

export class Painter {
  readonly canvas: OffscreenCanvas | HTMLCanvasElement;
  private gl!: WebGL2RenderingContext;
  private progs = {} as Record<ProgName, Prog>;
  private meshes = {} as Record<MeshName, Mesh>;
  private now?: Prog;
  lost = false;
  private checked = false;

  /** True once every shader is built. Throws when this phone can't build them. */
  ready(): boolean {
    if (this.checked) return true;
    const { gl } = this;
    if (gl.isContextLost()) return false;
    const ext = gl.getExtension("KHR_parallel_shader_compile") as { COMPLETION_STATUS_KHR: number } | null;
    const all = Object.values(this.progs);
    if (ext && all.some(({ p }) => !gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR))) return false;
    for (const { p } of all) {
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error((gl.getAttachedShaders(p) ?? []).map((s) => gl.getShaderInfoLog(s)).join("\n") + gl.getProgramInfoLog(p));
    }
    return (this.checked = true);
  }

  constructor() {
    this.canvas = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(512, 512) : document.createElement("canvas");
    const gl = (this.canvas as HTMLCanvasElement).getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, depth: true, powerPreference: "low-power" }) as WebGL2RenderingContext | null;
    if (!gl) throw new Error("no webgl2");
    this.gl = gl;
    this.canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.lost = true; });
    this.canvas.addEventListener("webglcontextrestored", () => { this.build(); this.lost = false; });
    this.build();
  }

  private build() {
    const gl = this.gl;
    // Started all at once and only asked about later, so the phone compiles them side by side.
    const make = (vs: string, fs: string): Prog => {
      const p = gl.createProgram()!;
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, src);
        gl.compileShader(s);
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      return { p, u: new Map() };
    };
    this.checked = false;
    this.progs = { body: make(SURF_V, BODY_F), eye: make(SURF_V, EYE_F), plain: make(SURF_V, PLAIN_F), tube: make(TUBE_V, PLAIN_F), sprite: make(SPRITE_V, SPRITE_F) };
    const mesh = (g: Grid): Mesh => {
      const vao = gl.createVertexArray()!;
      gl.bindVertexArray(vao);
      [g.p, g.n].forEach((data, at) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(at);
        gl.vertexAttribPointer(at, 3, gl.FLOAT, false, 0, 0);
      });
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(g.i), gl.STATIC_DRAW);
      return { vao, n: g.i.length };
    };
    this.meshes = { body: mesh(lathe(OUTLINE, 44, DEPTH)), ball: mesh(ball()), lobe: mesh(lobe()), tuft: mesh(tuft()), tube: mesh(tube(26)), dome: mesh(dome()), plate: mesh(plate()), quad: mesh(quad()) };
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthFunc(gl.LEQUAL);
  }

  /** Makes room for this frame's pictures and wipes it. */
  start(w: number, h: number) {
    const { gl, canvas } = this;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.now = undefined;
  }
  /** One rectangle of the shared picture, counted from its top left. */
  area(x: number, y: number, w: number, h: number) {
    const { gl } = this;
    const b = this.canvas.height - y - h;
    gl.viewport(x, b, w, h);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x, b, w, h);
  }
  use(name: ProgName) {
    const pr = this.progs[name];
    if (pr !== this.now) {
      this.now = pr;
      this.gl.useProgram(pr.p);
    }
  }
  set(name: string, ...v: number[]) {
    const pr = this.now!;
    let at = pr.u.get(name);
    if (at === undefined) pr.u.set(name, (at = this.gl.getUniformLocation(pr.p, name)));
    if (!at) return;
    const { gl } = this;
    if (v.length === 1) gl.uniform1f(at, v[0]);
    else if (v.length === 3) gl.uniform3f(at, v[0], v[1], v[2]);
    else gl.uniform4f(at, v[0], v[1], v[2], v[3]);
  }
  depth(test: boolean, write = test) {
    const { gl } = this;
    if (test) gl.enable(gl.DEPTH_TEST);
    else gl.disable(gl.DEPTH_TEST);
    gl.depthMask(write);
  }
  draw(name: MeshName) {
    const { gl } = this;
    const m = this.meshes[name];
    gl.bindVertexArray(m.vao);
    gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0);
  }
}
