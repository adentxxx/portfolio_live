"use strict";(self.webpackChunk_N_E=self.webpackChunk_N_E||[]).push([[531],{5531:(e,t,a)=>{a.r(t),a.d(t,{SCATTER_SECONDS:()=>P,createZenEngine:()=>B});let o=`#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`,r=`#version 300 es
precision highp float;
uniform float uTime, uCell, uScale, uNight, uReveal;
uniform vec3 uSun, uMoon; // center, roll angle
uniform vec3 uZenith, uHorizon, uGlow, uCloud, uTint; // light of the hour, from zen-sky.ts
uniform vec3 uStrip; // the browser's strip above the page
uniform float uMelt; // how far down the sky takes its color, device px
uniform vec4 uWell; // the sound button: center and radius, device px; how strong its waves are
uniform vec2 uSize;   // canvas, device px
uniform vec2 uOrigin; // foot of the tree line, device px
uniform vec3 uPalette[80];
uniform int uPaletteSize;
uniform vec4 uFlyers[22]; // x, y, size, kind + phase
uniform float uFlip[22];
uniform vec4 uHares[3]; // x, y, frame, direction (0: out of sight)
uniform vec2 uTip, uFloat; // the fishing line: tip of the rod, float on the water
uniform vec4 uFish; // x, y, angle, direction (0: under water)
uniform vec3 uSplash[2]; // x, y, age: where it left the water and where it fell
uniform float uRustle; // the bush, just after a hare
uniform sampler2D uTreeBack, uTreeWood, uTreeFront, uBush, uFigure, uGround, uGrass, uBirds, uHareSheet, uClouds;
out vec4 outColor;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  return noise(p) * 0.55 + noise(p * 2.1 + 7.3) * 0.3 + noise(p * 4.3 + 1.7) * 0.15;
}
// White noise, one value per dot. It does not repeat across the screen.
float rnd(vec2 c, uint k) {
  uvec3 v = uvec3(uvec2(c), k) * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return float(v.x) / 4294967295.0;
}
// Ordered 8x8 threshold.
float bayer2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float bayer8(vec2 a) {
  return ((bayer2(a * 0.25) * 0.25 + bayer2(a * 0.5)) * 0.25 + bayer2(a)) + 0.0078;
}
// Moonlight: less color, blue cast. The same formula tints the palette in JS.
// \`lit\` is for the figure: the moon falls on it, so it stays warmer.
vec3 night(vec3 c, float lit) {
  float l = dot(c, vec3(0.3, 0.59, 0.11));
  vec3 cold = mix(vec3(l), c, 0.72) * vec3(0.5, 0.58, 0.8) * (1.08 - 0.5 * l) + vec3(0.02, 0.03, 0.055);
  return mix(cold, c * vec3(0.8, 0.79, 0.84), lit * 0.62);
}
// Premultiplied layer: center x, bottom y, size. Empty outside its box.
vec4 layer(sampler2D tex, vec2 p, float cx, float by, vec2 size) {
  vec2 uv = vec2((p.x - cx) / size.x + 0.5, (p.y - by) / size.y + 1.0);
  vec4 c = texture(tex, uv);
  vec2 inside = step(vec2(0.0), uv) * step(uv, vec2(1.0));
  return c * inside.x * inside.y;
}
// How much of the dot is not sky.
float solid = 0.0;
void over(inout vec3 dst, vec4 src, float lit) {
  solid = max(solid, src.a);
  vec3 c = src.rgb * uTint;
  if (uNight > 0.0 && src.a > 0.004) c = mix(c, night(src.rgb / src.a, lit) * src.a, uNight);
  dst = dst * (1.0 - src.a) + c;
}
void over(inout vec3 dst, vec4 src) { over(dst, src, 0.0); }

void main() {
  vec2 cell = floor(gl_FragCoord.xy);
  vec2 px = (cell + 0.5) * uCell;
  vec3 page = uPalette[0];
  float t = uTime;

  // The sky around the sound button is like water: waves run into the button.
  // Their slopes bend what is behind them and catch the light from the upper left.
  float wet = 0.0, shine = 0.0;
  vec2 off = px - uWell.xy;
  float unit = uWell.z / 28.0, far = length(off) / unit;
  if (uWell.w > 0.0 && far < 100.0) {
    vec2 dir = off / max(far * unit, 1.0);
    // Not a perfect circle: water never is.
    far += (noise(dir * 1.7 + 8.0 + t * 0.18) - 0.5) * 7.0;
    wet = uWell.w * smoothstep(92.0, 48.0, far) * smoothstep(3.0, 20.0, px.y / unit);
    float turn = far * 6.2832 / 19.0 + t * 2.9;
    float crest = exp(1.3 * (sin(turn) - 1.0));
    float slope = cos(turn) * crest * 1.6;
    px += dir * slope * wet * unit * 8.0;
    float lit = dot(dir, vec2(0.55, 0.83)) * slope;
    shine = wet * (lit * (lit > 0.0 ? mix(0.15, 0.2, uNight) : 0.16) + (crest - 0.35) * 0.05);
  }
  vec2 p = (px - uOrigin) / uScale;
  // Grain: half noise, half the ordered pattern. It stays where it is,
  // like the tooth of paper: only the picture moves under it.
  float dith = mix(bayer8(cell), rnd(cell, 1u), 0.5);
  float clump = rnd(floor(cell / 2.0), 2u) * 0.5 + rnd(floor((cell + 1.0) / 3.0), 3u) * 0.5;
  // Every dot looks a little aside, so edges crumble instead of being cut.
  float ja = rnd(cell, 4u) * 6.2832, jr = rnd(cell, 5u);
  vec2 jitter = vec2(cos(ja), sin(ja)) * jr * jr * 0.65;
  vec2 clear = p;

  // Sky: clear at the top, the color of the hour at the horizon.
  float up = clamp((-0.117 - p.y) / (uOrigin.y / uScale + -0.117), 0.0, 1.0);
  float haze = smoothstep(0.42, 0.75, fbm(vec2(p.x * 1.5 - t * 0.012, p.y * 4.5)));
  vec2 s = p + jitter * 0.008 - uSun.xy, m = p + jitter * 0.006 - uMoon.xy;
  float d = length(s), md = length(m);
  vec3 col = mix(uZenith, uHorizon, smoothstep(0.85, 0.0, up));
  col = mix(col, uCloud, haze * 0.3);
  col = mix(col, uGlow, exp(-d * d * 6.0) * 0.8 * (1.0 - uNight * uNight));
  col = mix(col, vec3(0.36, 0.42, 0.53), exp(-md * md * 11.0) * 0.75 * uNight);

  vec2 grid = floor(cell / 6.0);
  vec2 at = floor(vec2(hash(grid + 3.1), hash(grid + 9.7)) * 6.0);
  if (uNight > 0.3 && hash(grid) > 0.987 && at == cell - grid * 6.0 && md > 0.13)
    col = mix(col, vec3(0.93, 0.92, 0.84), (0.55 + 0.45 * sin(t * 0.7 + hash(grid + 5.0) * 40.0)) * (1.0 - haze) * (uNight - 0.3) * 1.3);

  // Both roll along the same circle, always on opposite sides of it.
  // A blurred halo with faint beams that have no edges.
  float a = atan(s.y, s.x) + uSun.z;
  col = mix(col, vec3(1.0, 0.86, 0.6), exp(-max(d - 0.105, 0.0) * 13.0) * 0.5);
  float beam = pow(0.5 + 0.5 * sin(a * 12.0), 1.4) * (0.8 + 0.2 * sin(a * 5.0 + t * 0.25));
  col = mix(col, vec3(1.0, 0.82, 0.52), beam * smoothstep(0.32, 0.12, d) * smoothstep(0.09, 0.19, d) * 0.14 * (1.0 - uNight));
  vec3 disc = mix(vec3(1.0, 0.84, 0.52), vec3(0.95, 0.58, 0.22), smoothstep(0.02, 0.11, d));
  float sun = smoothstep(0.124, 0.088, d);
  col = mix(col, disc, sun);
  vec2 face = mat2(cos(uMoon.z), sin(uMoon.z), -sin(uMoon.z), cos(uMoon.z)) * m;
  float crater = smoothstep(0.4, 0.65, noise(face * 26.0 + 4.0));
  col = mix(col, mix(vec3(0.97, 0.95, 0.85), vec3(0.78, 0.77, 0.72), crater * 0.7), smoothstep(0.09, 0.076, md));

  solid = max(sun, smoothstep(0.09, 0.076, md));

  p = clear + jitter * 0.011;
  // Clouds drift across the light and wrap around far off screen.
  vec2 cu = vec2(fract((p.x - t * 0.0035) / 2.8 + 0.5), (p.y + 0.8) / 0.7);
  if (cu.y > 0.0 && cu.y < 1.0) {
    vec4 c = textureLod(uClouds, cu, 0.0);
    vec3 light = mix(uZenith, uCloud, c.a > 0.01 ? smoothstep(0.86, 1.0, c.r / c.a) * 0.6 + 0.4 : 1.0);
    col = mix(col, light, c.a * mix(0.85, 0.6, uNight));
  }

  p = clear + jitter * mix(0.006, 0.0085, smoothstep(-0.1, 0.12, clear.y));
  // Land. Water is the only blue in it: that is how the shader finds the river.
  vec4 land = layer(uGround, vec2(p.x, min(p.y, 0.399)), 0.0, 0.4, vec2(2.6, 0.6));
  float water = smoothstep(0.04, 0.16, land.b - land.r) * step(0.5, land.a);
  if (water > 0.0) {
    // Long glints that run towards the viewer, larger close by.
    float near = 1.0 / (p.y + 0.2);
    vec2 w = vec2((p.x + p.y * 1.6) * near * 1.6 - t * 0.1, near * 15.0 + t * 0.35);
    float glint = smoothstep(0.62, 0.8, noise(w) * 0.65 + noise(w * vec2(2.3, 1.7) + 9.0 - t * 0.2) * 0.35);
    float deep = smoothstep(0.6, 0.85, noise(w * vec2(0.8, 0.6) + 40.0));
    land.rgb = mix(land.rgb, vec3(0.32, 0.56, 0.65), deep * 0.45 * water);
    land.rgb = mix(land.rgb, vec3(0.93, 0.97, 0.96), glint * 0.8 * water);
    // Rings around the float.
    vec2 r = (p - uFloat) * vec2(1.0, 2.6);
    float rl = length(r), age = fract(t * 0.22);
    float ring = smoothstep(0.0035, 0.0, abs(rl - 0.012 - age * 0.05)) * (1.0 - age)
               + smoothstep(0.003, 0.0, abs(rl - 0.012 - fract(age + 0.5) * 0.05)) * (1.0 - fract(age + 0.5));
    // And where the fish broke the water.
    for (int i = 0; i < 2; i++) {
      float old = uSplash[i].z;
      if (old < 0.0 || old > 2.0) continue;
      float sl = length((p - uSplash[i].xy) * vec2(1.0, 2.6));
      ring += (smoothstep(0.005, 0.0, abs(sl - 0.008 - old * 0.04)) + smoothstep(0.004, 0.0, abs(sl - old * 0.022))) * (1.0 - old / 2.0);
    }
    land.rgb = mix(land.rgb, vec3(0.95, 0.98, 0.97), min(ring, 1.0) * water);
  }
  over(col, land);

  // Wind: slow sway that grows with height, plus a small rustle.
  float h = clamp(-p.y / 0.6, 0.0, 1.0);
  float gust = 0.6 + 0.4 * sin(t * 0.23);
  vec2 sway = vec2(sin(t * 0.7 + p.y * 3.0) * 0.0045 * h * h, 0.0) * gust;
  vec2 rustle = (vec2(noise(p * 22.0 + t * 0.55), noise(p * 22.0 + 31.0 - t * 0.5)) - 0.5) * 0.011 * gust;
  vec2 treeSize = vec2(0.6, 0.557);
  over(col, layer(uTreeBack, p + sway + rustle * 0.6, 0.18, 0.014, treeSize));
  over(col, layer(uTreeWood, p + sway * 0.6, 0.18, 0.014, treeSize));
  over(col, layer(uTreeFront, p + sway * 1.3 + rustle, 0.18, 0.014, treeSize));

  // Hares are behind the bush: a jump into it is a jump out of sight. The part
  // that would show through or under the leaves is cut away.
  for (int i = 0; i < 3; i++) {
    vec4 b = uHares[i];
    if (abs(p.x - -0.19) < 0.082 && p.y > -0.045) continue;
    vec2 q = (clear + jitter * 0.0028 - b.xy) / vec2(0.085, 0.068);
    if (b.w == 0.0 || abs(q.x) > 0.5 || q.y > 0.125 || q.y < -0.875) continue;
    over(col, textureLod(uHareSheet, vec2((b.z + 0.5 + q.x * b.w) / 8.0, q.y + 0.875), 0.0), 0.7);
  }
  vec2 shake = vec2(sin(t * 38.0) * 0.004, sin(t * 31.0) * 0.002) * uRustle * smoothstep(0.02, -0.1, p.y);
  over(col, layer(uBush, p + shake + rustle * 0.7 * smoothstep(0.0, -0.08, p.y), -0.19, 0.02, vec2(0.19, 0.131)));

  // Birds, and leaves let go by the tree.
  for (int i = 0; i < 22; i++) {
    vec4 b = uFlyers[i];
    if (b.z <= 0.0) continue;
    vec2 q = (clear + jitter * 0.0022 - b.xy) / b.z;
    if (abs(q.x) > 0.75 || abs(q.y) > 0.5) continue;
    if (b.w >= 0.0) {
      q.x *= uFlip[i];
      vec2 uv = vec2(q.x / 1.5 + 0.5, q.y + 0.5);
      vec4 c = textureLod(uBirds, vec2((floor(b.w) + uv.x) / 8.0, uv.y), 1.0);
      c.rgb += (c.rgb * 0.1 + 0.32 * c.a) * uNight;
      over(col, c);
    } else {
      float an = -b.w;
      q = mat2(cos(an), -sin(an), sin(an), cos(an)) * q;
      over(col, length(q * vec2(1.0, 2.0)) < 0.45 ? vec4(0.72, 0.66, 0.3, 1.0) : vec4(0.0));
    }
  }

  // Breath: the chest rises, the seat stays.
  float breath = sin(t * 0.85);
  vec2 f = clear + jitter * 0.0042;
  f.y /= 1.0 + 0.009 * breath;
  f.x /= 1.0 + 0.012 * breath * smoothstep(0.1, 0.0, abs(p.y + 0.07));
  vec4 fig = layer(uFigure, f, 0.3001, 0.0324, vec2(0.2144, 0.187));
  over(col, fig, 1.0);

  p = clear + jitter * 0.002;
  // The line hangs in a shallow curve and gives a little in the wind.
  float k = (p.y - uTip.y) / (uFloat.y - uTip.y);
  if (k > 0.0 && k < 1.0) {
    float bow = k * k * 0.75 + k * 0.25;
    float x = mix(uTip.x, uFloat.x, bow) + sin(k * 3.1416) * sin(t * 0.6) * 0.004;
    if (abs(p.x - x) < uCell / uScale * 0.62) over(col, vec4(0.33, 0.41, 0.48, 1.0) * vec4(vec3(0.6), 0.6));
  }
  vec2 fl = (p - uFloat) / vec2(0.005, 0.0075);
  if (dot(fl, fl) < 1.0) over(col, vec4(fl.y < 0.0 ? vec3(0.91, 0.2, 0.18) : vec3(1.0, 0.98, 0.94), 1.0), 1.0);
  // The fish turns along its arc; the part under the surface is not drawn.
  if (uFish.w != 0.0 && clear.y < uSplash[0].y + 0.002) {
    vec2 q = clear + jitter * 0.0025 - uFish.xy;
    q.x *= uFish.w;
    q = mat2(cos(uFish.z), -sin(uFish.z), sin(uFish.z), cos(uFish.z)) * q / vec2(0.085, 0.068);
    if (abs(q.x) < 0.5 && abs(q.y) < 0.5) over(col, textureLod(uHareSheet, vec2((7.5 + q.x) / 8.0, q.y + 0.5), 0.0), 0.6);
  }
  for (int i = 0; i < 2; i++) {
    float old = uSplash[i].z;
    if (old < 0.0 || old > 0.6) continue;
    for (int n = 0; n < 7; n++) {
      float side = (float(n) - 3.0) / 3.0;
      vec2 drop = uSplash[i].xy + vec2(side * 0.07 * old, -(0.13 + 0.05 * sin(float(n) * 2.4)) * old + 0.33 * old * old);
      if (drop.y < uSplash[i].y && length(clear + jitter * 0.001 - drop) < 0.0028) over(col, vec4(0.93, 0.97, 0.96, 1.0));
    }
  }
  // Steam over the mug.
  vec2 st = p - vec2(0.331, 0.013);
  float curl = sin(st.y * 130.0 + t * 1.5) * 0.004 * smoothstep(0.0, -0.03, st.y);
  float steam = smoothstep(0.0055, 0.001, abs(st.x - curl)) * smoothstep(-0.05, -0.015, st.y) * step(st.y, 0.0);
  col = mix(col, uCloud, steam * 0.5);

  // Grass and reeds; the tall ones bend more.
  vec2 g = clear + jitter * 0.0048 + vec2(sin(t * 0.9 + p.x * 14.0) * 0.0022 + sin(t * 1.7 + p.x * 40.0) * 0.0008, 0.0);
  over(col, layer(uGrass, g, 0.0, 0.4, vec2(2.6, 0.56)));

  // Higher up the sky evens out to the color of the strip above the page.
  if (uMelt > 0.0) col = mix(uStrip, col, max(smoothstep(0.1, 1.0, px.y / uMelt), solid));

  // Quantize, with grain that is a little stronger in the shadows.
  float dark = 1.0 - dot(col, vec3(0.3, 0.59, 0.11));
  float rough = mix(0.05, 0.085, dark) * mix(1.0, 0.6, uNight);
  vec3 want = col + (dith - 0.5) * 0.105 * mix(1.0, 0.7, uNight) + (clump - 0.5) * rough + shine * mix(1.0, 0.8, uNight);
  vec3 best = page;
  float bestD = 9.0;
  int bestI = 0;
  for (int i = 0; i < uPaletteSize; i++) {
    vec3 e = (want - uPalette[i]) * vec3(0.55, 0.77, 0.4);
    float q = dot(e, e);
    if (q < bestD) { bestD = q; best = uPalette[i]; bestI = i; }
  }

  // First appearance grows from the figure outwards.
  float born = smoothstep(0.0, 0.35, uReveal * 1.9 - length(p - vec2(0.2, -0.1)) * 0.6 - noise(p * 7.0) * 0.4);
  if (born <= dith * 0.995) { best = page; bestI = 0; }
  // The top rows are exactly that color, so the picture has no upper edge.
  if (uMelt > 0.0 && smoothstep(0.02, 0.4, px.y / uMelt) < rnd(cell, 6u) - wet * 1.2) { best = uStrip; bestI = 1; solid = 0.0; }
  // For the grains: 0 is bare page, half is sky, 1 is a thing.
  outColor = vec4(best, bestI == 0 ? 0.0 : solid > 0.5 ? 1.0 : 0.5);
}`,i=`#version 300 es
precision highp float;
uniform sampler2D uDots;
uniform float uCell;
uniform vec2 uSize;
out vec4 outColor;
void main() {
  vec2 px = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
  outColor = vec4(texelFetch(uDots, ivec2(px / uCell), 0).rgb, 1.0);
}`,s=`#version 300 es
precision highp float;
uniform sampler2D uDots;
uniform float uCell, uT, uScale;
uniform vec2 uSize, uFrom;
uniform int uCols;
uniform vec3 uPage;
out vec3 vColor;
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
// Divergence-free, so grains swirl in wisps instead of clumping.
vec2 curl(vec2 p) {
  const float e = 0.05;
  return vec2(noise(p + vec2(0, e)) - noise(p - vec2(0, e)),
              noise(p - vec2(e, 0)) - noise(p + vec2(e, 0))) / (2.0 * e);
}
void main() {
  ivec2 cell = ivec2(gl_VertexID % uCols, gl_VertexID / uCols);
  vec4 dot4 = texelFetch(uDots, cell, 0);
  vColor = dot4.rgb;
  vec2 c = vec2(cell);
  vec2 px = (c + 0.5) * uCell;
  vec2 p = px / uScale;
  float r1 = hash(c + 0.7), r2 = hash(c.yx + 4.2);
  // A soft front runs from the button up and out.
  float wait = distance(px, uFrom) / length(uSize) * 1.5 + noise(p * 6.0) * 0.3 + r1 * 0.25;
  // Bare page dots only hide the site and go at once. The sky pales where it
  // is; the things under it fly.
  float thing = step(0.75, dot4.a), sky = step(0.25, dot4.a) - thing;
  float life = 0.25 + sky * (0.9 + r2 * 0.9) + thing * (1.25 + r2);
  float k = clamp((uT - wait) / life, 0.0, 1.0);
  float e = k * k * (1.6 - 0.6 * k);
  vec2 fly = curl(p * 2.6 + vec2(0.0, uT * 0.12)) * 0.2 + curl(p * 8.0 - uT * 0.1) * 0.05;
  fly += vec2(-0.2 - r2 * 0.28, -0.12 - r1 * 0.26);
  fly.y += 0.1 * sin(k * 3.1416);
  px += fly * e * uScale * (thing + sky * 0.25);
  // Grains pale as they shrink, so the picture melts into the site.
  vColor = mix(vColor, uPage, smoothstep(0.15 - sky * 0.15, 0.95 - sky * 0.4, k) * (0.85 + sky * 0.1));
  float size = uCell * (1.0 - smoothstep(0.3, 1.0, k));
  gl_PointSize = max(size, 0.0);
  vec2 ndc = px / uSize * 2.0 - 1.0;
  gl_Position = k >= 1.0 ? vec4(2.0, 2.0, 2.0, 1.0) : vec4(ndc.x, -ndc.y, 0.0, 1.0);
}`,l=`#version 300 es
precision highp float;
in vec3 vColor;
out vec4 outColor;
void main() { outColor = vec4(vColor, 1.0); }`,n=Math.PI-.32,c=.95-Math.PI,u=e=>[parseInt(e.slice(1,3),16)/255,parseInt(e.slice(3,5),16)/255,parseInt(e.slice(5,7),16)/255],h=e=>e.split(" ").map(u),f=(e,t,a)=>[e[0]+(t[0]-e[0])*a,e[1]+(t[1]-e[1])*a,e[2]+(t[2]-e[2])*a],d=(e,t,a)=>{let o=Math.min(1,Math.max(0,(a-e)/(t-e)));return o*o*(3-2*o)},v={day:u("#f7f7f4"),night:u("#1d1d1d")},p={dawn:u("#7d7f96"),dusk:u("#7a6478")},m={day:u("#a6d3dc"),dawn:u("#c3d3de"),dusk:u("#c7a9b4"),night:u("#1c2536")},g={day:u("#2d2d2d"),night:u("#f7f7f4")},x={day:u("#fdf3dc"),dawn:u("#fbe0cf"),dusk:u("#f0a883"),night:u("#2b374d")},y={day:u("#fdebc4"),dawn:u("#fde0b0"),dusk:u("#f98f55")},b={day:u("#fffcf4"),dawn:u("#fdeee2"),dusk:u("#d9909a"),night:u("#3c475f")},w={day:[1,1,1],dawn:[1.02,.97,.93],dusk:[1.05,.88,.78]},T=u("#a9bf6c"),E=h("#dfd88c #d8d790 #97b45e #6d9c83 #4d7f73 #1f3b33 #2f5a41 #4a7a4a #7ba052 #a3b860 #c5cb78 #ead98a #2e211d #523a2c #7d5a3e #a98256 #d6b27a #3f7a68 #28514b #f6c79c #e9a87a #c98259 #8f5238 #e8332f #a3222a #f29a80 #14141a #fffaf0 #55687a #b98d5e #e6c896 #b5ada0 #e6f3f3 #b4d9e0 #86bccb #5a9ab0 #41798f #8d7fb5 #b9a6d3"),M=h("#14141a #ead98a #d6b27a #a98256 #7d5a3e #f6c79c #e9a87a #c98259 #e8332f #a3222a #3f7a68 #28514b #e8d9b8 #cbb48c #9b8562"),F=h("#fce9c9 #fbdfb2 #ffd685 #f7b566 #f29438 #fbbd6b #f8f3da #c8c5b8 #5c6b87");function S(e,t){let a=t??1-d(-.3,.22,Math.sin(e)),o=Math.sin(e),r=Math.exp(-((Math.max(0,o)/.42)**2))*(1-d(0,-.45,o)),i=Math.cos(e)>0,s=e=>f(e.day,i?e.dusk:e.dawn,r),l=f(f(v.day,v.night,a),i?p.dusk:p.dawn,4*a*(1-a)*.75),n=f(s(x),x.night,a*(1-.45*r)),c=f(f(s(m),m.night,a),i?p.dusk:p.dawn,4*a*(1-a)*.75),u=s(y),h=f(s(b),b.night,a),S=s(w),R=(e,t)=>f([e[0]*S[0],e[1]*S[1],e[2]*S[2]],function([e,t,a],o){let r=.3*e+.59*t+.11*a,i=(e,t,a,i)=>{let s=(r+(e-r)*.72)*t*(1.08-.5*r)+a;return s+(e*i-s)*o*.62};return[i(e,.5,.02,.8),i(t,.58,.03,.79),i(a,.8,.055,.84)]}(e,t),a),k=R(T,0),z=[l,c,f(c,n,.25),f(c,n,.5),f(c,n,.75),n,f(n,u,.35),f(n,u,.7),u,f(c,u,.35),f(c,u,.55),f(c,u,.75),h,f(h,c,.4),k,...F,...E.map(e=>R(e,0)),...M.map(e=>R(e,1))],_=new Float32Array(240);z.forEach((e,t)=>_.set(e,3*t));let P=d(.18,.21,a);return{night:a,page:l,zenith:c,ink:f(g.day,g.night,P),onInk:f(g.night,g.day,P),horizon:n,glow:u,cloud:h,tint:S,palette:_,paletteSize:z.length}}let R=e=>`rgb(${e.map(e=>Math.round(255*Math.min(1,Math.max(0,e)))).join(" ")})`;var k=a(970);let z={uTreeBack:"treeBack",uTreeWood:"treeWood",uTreeFront:"treeFront",uBush:"bush",uFigure:"figure",uGround:"ground",uGrass:"grass",uBirds:"birds",uHareSheet:"hares",uClouds:"clouds"},_=[.3998,-.1392],P=4.2;function C(e,t,a){let o=e.createProgram();for(let[r,i]of[[e.VERTEX_SHADER,t],[e.FRAGMENT_SHADER,a]]){let t=e.createShader(r);if(!t)throw Error("No shader");e.shaderSource(t,i),e.compileShader(t),e.attachShader(o,t),e.deleteShader(t)}if(e.linkProgram(o),!e.getProgramParameter(o,e.LINK_STATUS))throw Error(e.getProgramInfoLog(o)??"Shader link failed");let r=new Map;return{handle:o,at:t=>(r.has(t)||r.set(t,e.getUniformLocation(o,t)),r.get(t)??null)}}async function A(e){let t=new Image;return t.src=(0,k.Z)(`/zen/${e}.webp`),await t.decode(),t}let D=[{cx:-.28,cy:-.3,rx:.34,ry:.05,speed:.17,phase:0,size:.04},{cx:-.36,cy:-.36,rx:.3,ry:.07,speed:-.14,phase:2.1,size:.036},{cx:.2,cy:-.47,rx:.6,ry:.04,speed:.12,phase:4.2,size:.03},{cx:-.42,cy:-.42,rx:.3,ry:.05,speed:.15,phase:1.2,size:.034},{cx:.55,cy:-.36,rx:.3,ry:.06,speed:-.13,phase:5.2,size:.036}],I=22-D.length,N=[{stops:[0,.125,.185],rest:5,period:12,start:2.5},{stops:[0,-.13,-.2,-.26],rest:4,period:15,start:6},{stops:[0,.13],rest:2.2,period:17,start:11.5}],U=[{from:.47,to:.39,y:.108},{from:.515,to:.59,y:.092},{from:.61,to:.54,y:.052}];async function B(e,{still:t,night:a,frameElement:u,stage:h,well:f,onSky:d}){let v,p=e.getContext("webgl2",{alpha:!0,antialias:!1,depth:!1,powerPreference:"low-power"});if(!p)return null;let m=await Promise.all(Object.values(z).map(A));if(p.isContextLost())return null;let g=C(p,o,r),x=C(p,o,i),y=C(p,s,l);p.bindVertexArray(p.createVertexArray()),p.pixelStorei(p.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!0),p.useProgram(g.handle),Object.keys(z).forEach((e,t)=>{p.activeTexture(p.TEXTURE0+t),p.bindTexture(p.TEXTURE_2D,p.createTexture()),p.texImage2D(p.TEXTURE_2D,0,p.RGBA,p.RGBA,p.UNSIGNED_BYTE,m[t]),p.generateMipmap(p.TEXTURE_2D),p.texParameteri(p.TEXTURE_2D,p.TEXTURE_MIN_FILTER,p.LINEAR_MIPMAP_LINEAR),p.texParameteri(p.TEXTURE_2D,p.TEXTURE_WRAP_S,p.CLAMP_TO_EDGE),p.texParameteri(p.TEXTURE_2D,p.TEXTURE_WRAP_T,p.CLAMP_TO_EDGE),p.uniform1i(g.at(e),t)});let b=Object.keys(z).length;p.activeTexture(p.TEXTURE0+b),p.bindTexture(p.TEXTURE_2D,p.createTexture()),p.texParameteri(p.TEXTURE_2D,p.TEXTURE_MIN_FILTER,p.NEAREST),p.texParameteri(p.TEXTURE_2D,p.TEXTURE_MAG_FILTER,p.NEAREST),p.texParameteri(p.TEXTURE_2D,p.TEXTURE_WRAP_S,p.CLAMP_TO_EDGE),p.texParameteri(p.TEXTURE_2D,p.TEXTURE_WRAP_T,p.CLAMP_TO_EDGE);let w=p.createFramebuffer(),T=1,E=2,M=1,F=1,k=1,q=1,G=0,L=[0,0,1],j=!0,X=0,W=0,O=.86,H=.345,V=new Float32Array(88),Z=new Float32Array(22),Y=new Float32Array(12),$=new Float32Array(4),K=new Float32Array(6).fill(-1);function J(){let{clientWidth:t,clientHeight:a}=e;e.width=Math.max(1,Math.round(t*(T=Math.min(window.devicePixelRatio||1,3)))),e.height=Math.max(1,Math.round(a*T));let o=e.getBoundingClientRect(),r=f.getBoundingClientRect();L=[(r.left+r.width/2-o.left)*T,(r.top+r.height/2-o.top)*T,r.width/2*T],G=window.matchMedia("(pointer: coarse)").matches?220*T:0,q=Math.min(e.height,Math.round(h.clientHeight*T));let i=Math.sqrt(e.width*e.height/7e5);E=Math.max(1,Math.round(1.5*T),Math.ceil(i)),M=Math.ceil(e.width/E),F=Math.ceil(e.height/E),k=Math.max(Math.min(q,1.19*e.width),e.width/2.6);let s=window.matchMedia("(max-width: 767px) and (orientation: portrait)").matches;O=s?.9:.86,H=s?.21:.345,W=e.width/2-.58*Math.max(0,.7-e.width/2/k)*k,p.activeTexture(p.TEXTURE0+b),p.texImage2D(p.TEXTURE_2D,0,p.RGBA8,M,F,0,p.RGBA,p.UNSIGNED_BYTE,null);let l=p.getParameter(p.TEXTURE_BINDING_2D);p.bindFramebuffer(p.FRAMEBUFFER,w),p.framebufferTexture2D(p.FRAMEBUFFER,p.COLOR_ATTACHMENT0,p.TEXTURE_2D,l,0)}let Q=t?a?c:.95:a?-.38:n,ee=S(Q),et="",ea="";function eo(e){let t=e*e*(3-2*e),a=ee.page.map((e,a)=>e+(ee.zenith[a]-e)*t),o=R(a);return o!==ea&&(ea=o,d(o)),a}function er(t,a){let o=e.width/2/k,r=(e.width/2-W)/k,i=Math.min(.82*o,.78),s=q*(O-H)/k+-.117;p.uniform3f(g.at(t),r+Math.cos(a)*i,-.117-Math.sin(a)*s,1.5*a)}let ei=0,es=0,el=0,en=0,ec=null,eu=performance.now(),eh=!1,ef=!1,ed=()=>{var a,o,r;let i,s,l;return a=el+6,o=t?1:Math.min(1,el/2.5),p.bindFramebuffer(p.FRAMEBUFFER,w),p.viewport(0,0,M,F),p.useProgram(g.handle),ee=S(i=Q-(t?0:en/90*Math.PI*2),v),!function(){let e=R(ee.page),t=R(ee.ink);if(e+t===et)return;et=e+t;let{style:a}=u;a.setProperty("--surface-page",e),a.setProperty("--text-primary",t),a.setProperty("--surface-inverse",t),a.setProperty("--text-on-inverse",R(ee.onInk))}(),er("uSun",i),er("uMoon",i+Math.PI),p.uniform3fv(g.at("uStrip"),eo(o)),p.uniform1f(g.at("uMelt"),G),p.uniform4f(g.at("uWell"),...L,t?Number(j):X*X*(3-2*X)),p.uniform1f(g.at("uNight"),ee.night),p.uniform3fv(g.at("uZenith"),ee.zenith),p.uniform3fv(g.at("uHorizon"),ee.horizon),p.uniform3fv(g.at("uGlow"),ee.glow),p.uniform3fv(g.at("uCloud"),ee.cloud),p.uniform3fv(g.at("uTint"),ee.tint),p.uniform3fv(g.at("uPalette[0]"),ee.palette),p.uniform1i(g.at("uPaletteSize"),ee.paletteSize),p.uniform1f(g.at("uTime"),a),p.uniform1f(g.at("uReveal"),o),p.uniform1f(g.at("uCell"),E),p.uniform1f(g.at("uScale"),k),p.uniform2f(g.at("uSize"),e.width,e.height),p.uniform2f(g.at("uOrigin"),W,q*O),!function(e,t,a){D.forEach((o,r)=>{let i=e*o.speed+o.phase,s=o.cx+Math.cos(i)*o.rx+.03*Math.sin(2.3*i),l=o.cy+Math.sin(i)*o.ry+.012*Math.sin(.9*e+o.phase),n=1.5*e+o.phase,c=Math.sin(.55*e+1.7*o.phase)>.35?1:Math.floor((1.6*n%1+1)*8)%8;t.set([s,l,o.size*(1+.16*Math.sin(i)),c],4*r),a[r]=-Math.sin(i)*o.speed>=0?1:-1});for(let a=0;a<I;a+=1){let o=D.length+a,r=.618*a%1,i=(e/(11+8*r)+7.3*r)%1,s=-.02+.377*a%1*.45-.3*i+.022*Math.sin(14*i+a),l=-.33+.36*i;t.set([s,l,.0105*(i>.02&&i<.98),-(.3+9*i+a)],4*o)}}(a,V,Z),t&&V.fill(0,4*D.length),l=t?0:(r=el,s=0,N.forEach(({stops:e,rest:t,period:a,start:o},i)=>{let l=e.length-1,n=Math.sign(e[1]),c=.84+(l-1)*.66,u=r<o?-1:(r-o)%a,h=2*c+t,f=Math.min(Math.abs(u-.05),Math.abs(u-h+.22));if(u>=0&&(s=Math.max(s,1-f/.55)),u<0||u>h){Y[4*i+3]=0;return}if(u>=c&&u<=c+t){let a=u-c,o=a<.3?2:[0,1,0,6][Math.floor(a/.8)%4];Y.set([-.19+e[l],.026,o,t-a<.7?-n:n],4*i);return}let d=u>c,v=d?u-c-t:u,p=0,m=e=>(d?l-1-e:e)===0?.62:.44;for(;p<l-1&&v>m(p)+.22;)v-=m(p)+.22,p+=1;let g=Math.min(1,v/m(p)),x=d?l-p:p,y=d?x-1:x+1,b=x*y==0,w=-.19+e[x]+(e[y]-e[x])*g,T=.026+(b?0===x?-.05*(1-g):-.05*g:0)-4*g*(1-g)*(b?.06:.03);Y.set([w,T,1===g?2:g<.3?3:g<.68?4:5,d?-n:n],4*i)}),s),void(t&&Y.set([-.19+.15,.026,0,1]),!t&&function(e,t,a){let o=e-4.5,{from:r,to:i,y:s}=U[Math.max(0,Math.floor(o/9))%U.length],l=o<0?-1:o%9;a.set([r,s,l,i,s,l<0?-1:l-.95]);let n=l/.95;if(n<0||n>1){t[3]=0;return}let c=.38*(1-2*n)/Math.abs(i-r);t.set([r+(i-r)*n,s+.02-4*n*(1-n)*.095,-Math.atan(c),Math.sign(i-r)])}(el,$,K),p.uniform4fv(g.at("uFish"),$),p.uniform3fv(g.at("uSplash[0]"),K),p.uniform4fv(g.at("uHares[0]"),Y),p.uniform1f(g.at("uRustle"),l),p.uniform2f(g.at("uTip"),..._),p.uniform2f(g.at("uFloat"),.497,.02+.0018*Math.sin(1.3*a)),p.uniform4fv(g.at("uFlyers[0]"),V),p.uniform1fv(g.at("uFlip[0]"),Z),p.drawArrays(p.TRIANGLES,0,3),p.bindFramebuffer(p.FRAMEBUFFER,null),p.viewport(0,0,e.width,e.height),p.useProgram(x.handle),p.uniform1i(x.at("uDots"),b),p.uniform1f(x.at("uCell"),E),p.uniform2f(x.at("uSize"),e.width,e.height),p.drawArrays(p.TRIANGLES,0,3))},ev=e=>{ei=requestAnimationFrame(ev);let t=Math.min(.1,(e-eu)/1e3);if(el+=t,eu=e,el>2.5){let e=t/1.2;X=Math.min(1,Math.max(0,X+(j?e:-e)))}if(ec||(en+=t),!(e-es<1e3/30-4)){if(es=e,ec){let e=Math.min(1,(el-ec.at)/.6);v=ec.from+(ec.to-ec.from)*e,ed(),1===e&&ec.done();return}ed()}},ep=new ResizeObserver(()=>{eh||(J(),ed())});return J(),ed(),ep.observe(e),t||(ei=requestAnimationFrame(ev)),{setWaves(e){j=e,t&&ed()},isNight:()=>(v??ee.night)>.5,async scatter(t,a){let{night:o}=ee;o>0&&o<1&&await new Promise(e=>{ec={from:o,to:Math.round(o),at:el,done:e}}),ef||(eh=!0,e.style.width=`${e.clientWidth}px`,cancelAnimationFrame(ei),await new Promise(o=>{let r=performance.now(),i=s=>{var l;let n=(s-r)/1e3;ef||n>=P||p.isContextLost()?o():(l=Math.max(0,n),p.bindFramebuffer(p.FRAMEBUFFER,null),p.viewport(0,0,e.width,e.height),p.clearColor(0,0,0,0),p.clear(p.COLOR_BUFFER_BIT),p.useProgram(y.handle),p.uniform1i(y.at("uDots"),b),p.uniform1f(y.at("uCell"),E),p.uniform1f(y.at("uT"),l),p.uniform1f(y.at("uScale"),k),p.uniform2f(y.at("uSize"),e.width,e.height),p.uniform2f(y.at("uFrom"),t*T,a*T),p.uniform1i(y.at("uCols"),M),p.uniform3fv(y.at("uPage"),ee.page),p.drawArrays(p.POINTS,0,M*F),eo(1-Math.min(1,Math.max(0,(n-.7)/1.1))),ei=requestAnimationFrame(i))};i(r)}))},destroy(){ef=!0,cancelAnimationFrame(ei),ep.disconnect()}}}}}]);