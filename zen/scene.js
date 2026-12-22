"use strict";(()=>{var ae=`#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`,Fe=`#version 300 es
precision highp float;
uniform float uTime, uCell, uScale, uNight, uReveal, uLand, uGrassy;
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
  float up = clamp((${-.117} - p.y) / (uOrigin.y / uScale + ${-.117}), 0.0, 1.0);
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
  // Nothing shines below the horizon, even while the land is not there yet.
  float above = smoothstep(0.03, 0.0, p.y - ${-.117});
  float sun = smoothstep(0.124, 0.088, d) * above;
  col = mix(col, disc, sun);
  vec2 face = mat2(cos(uMoon.z), sin(uMoon.z), -sin(uMoon.z), cos(uMoon.z)) * m;
  float crater = smoothstep(0.4, 0.65, noise(face * 26.0 + 4.0));
  col = mix(col, mix(vec3(0.97, 0.95, 0.85), vec3(0.78, 0.77, 0.72), crater * 0.7), smoothstep(0.09, 0.076, md) * above);

  solid = max(sun, smoothstep(0.09, 0.076, md) * above);

  p = clear + jitter * 0.011;
  // Clouds drift across the light and wrap around far off screen.
  vec2 cu = vec2(fract((p.x - t * 0.0035) / 2.8 + 0.5), (p.y + 0.8) / 0.7);
  if (uLand > 0.0 && cu.y > 0.0 && cu.y < 1.0) {
    vec4 c = textureLod(uClouds, cu, 0.0);
    vec3 light = mix(uZenith, uCloud, c.a > 0.01 ? smoothstep(0.86, 1.0, c.r / c.a) * 0.6 + 0.4 : 1.0);
    col = mix(col, light, c.a * mix(0.85, 0.6, uNight) * smoothstep(0.0, 0.8, uLand));
  }

  p = clear + jitter * mix(0.006, 0.0085, smoothstep(-0.1, 0.12, clear.y));
  // Land. Water is the only blue in it: that is how the shader finds the river.
  // The land grows from the figure outwards over the sky that is already there.
  float grown = smoothstep(0.0, 0.35, uLand * 1.9 - length(p - vec2(0.2, -0.1)) * 0.6 - noise(p * 7.0) * 0.4);
  vec3 air = col;
  float airy = solid;
  if (uLand > 0.0) {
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
      if (abs(p.x - ${-.19}) < 0.082 && p.y > -0.045) continue;
      vec2 q = (clear + jitter * 0.0028 - b.xy) / vec2(0.085, 0.068);
      if (b.w == 0.0 || abs(q.x) > 0.5 || q.y > 0.125 || q.y < -0.875) continue;
      over(col, textureLod(uHareSheet, vec2((b.z + 0.5 + q.x * b.w) / 8.0, q.y + 0.875), 0.0), 0.7);
    }
    vec2 shake = vec2(sin(t * 38.0) * 0.004, sin(t * 31.0) * 0.002) * uRustle * smoothstep(0.02, -0.1, p.y);
    over(col, layer(uBush, p + shake + rustle * 0.7 * smoothstep(0.0, -0.08, p.y), ${-.19}, 0.02, vec2(0.19, 0.131)));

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
    if (dith < uGrassy) over(col, layer(uGrass, g, 0.0, 0.4, vec2(2.6, 0.56)));
  }
  if (grown <= dith * 0.995) { col = air; solid = airy; }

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
}`,ke=`#version 300 es
precision highp float;
uniform sampler2D uDots;
uniform float uCell;
uniform vec2 uSize;
out vec4 outColor;
void main() {
  vec2 px = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
  outColor = vec4(texelFetch(uDots, ivec2(px / uCell), 0).rgb, 1.0);
}`,Ie=`#version 300 es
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
}`,ze=`#version 300 es
precision highp float;
in vec3 vColor;
out vec4 outColor;
void main() { outColor = vec4(vColor, 1.0); }`;var Ge=90,Ue=Math.PI-.32,Be=-.38,We=.95,Xe=.95-Math.PI,g=t=>[parseInt(t.slice(1,3),16)/255,parseInt(t.slice(3,5),16)/255,parseInt(t.slice(5,7),16)/255],se=t=>t.split(" ").map(g),y=(t,r,i)=>[t[0]+(r[0]-t[0])*i,t[1]+(r[1]-t[1])*i,t[2]+(r[2]-t[2])*i],ie=(t,r,i)=>{let o=Math.min(1,Math.max(0,(i-t)/(r-t)));return o*o*(3-2*o)},Ce={day:g("#f7f7f4"),night:g("#1d1d1d")},$={dawn:g("#7d7f96"),dusk:g("#7a6478")},De={day:g("#a6d3dc"),dawn:g("#c3d3de"),dusk:g("#c7a9b4"),night:g("#1c2536")},K={day:g("#2d2d2d"),night:g("#f7f7f4")},He={day:g("#fdf3dc"),dawn:g("#fbe0cf"),dusk:g("#f0a883"),night:g("#2b374d")},mt={day:g("#fdebc4"),dawn:g("#fde0b0"),dusk:g("#f98f55")},Oe={day:g("#fffcf4"),dawn:g("#fdeee2"),dusk:g("#d9909a"),night:g("#3c475f")},pt={day:[1,1,1],dawn:[1.02,.97,.93],dusk:[1.05,.88,.78]},gt="#dfd88c #d8d790 #97b45e #6d9c83 #4d7f73 #1f3b33 #2f5a41 #4a7a4a #7ba052 #a3b860 #c5cb78 #ead98a #2e211d #523a2c #7d5a3e #a98256 #d6b27a #3f7a68 #28514b #f6c79c #e9a87a #c98259 #8f5238 #e8332f #a3222a #f29a80 #14141a #fffaf0 #55687a #b98d5e #e6c896 #b5ada0 #e6f3f3 #b4d9e0 #86bccb #5a9ab0 #41798f #8d7fb5 #b9a6d3",vt="#14141a #ead98a #d6b27a #a98256 #7d5a3e #f6c79c #e9a87a #c98259 #e8332f #a3222a #3f7a68 #28514b #e8d9b8 #cbb48c #9b8562",yt="#fce9c9 #fbdfb2 #ffd685 #f7b566 #f29438 #fbbd6b #f8f3da #c8c5b8 #5c6b87",bt=g("#a9bf6c"),xt=se(gt),Et=se(vt),wt=se(yt);function Tt([t,r,i],o){let s=t*.3+r*.59+i*.11,f=(u,d,c,e)=>{let m=(s+(u-s)*.72)*d*(1.08-.5*s)+c;return m+(u*e-m)*o*.62};return[f(t,.5,.02,.8),f(r,.58,.03,.79),f(i,.8,.055,.84)]}function St(t){return 1-ie(-.3,.22,Math.sin(t))}function ce(t,r){let i=r??St(t),o=Math.sin(t),s=Math.exp(-((Math.max(0,o)/.42)**2))*(1-ie(0,-.45,o)),f=Math.cos(t)>0,u=p=>y(p.day,f?p.dusk:p.dawn,s),d=y(y(Ce.day,Ce.night,i),f?$.dusk:$.dawn,4*i*(1-i)*.75),c=y(u(He),He.night,i*(1-s*.45)),e=y(y(u(De),De.night,i),f?$.dusk:$.dawn,4*i*(1-i)*.75),m=u(mt),b=y(u(Oe),Oe.night,i),a=u(pt),P=(p,x)=>y([p[0]*a[0],p[1]*a[1],p[2]*a[2]],Tt(p,x),i),X=P(bt,0),T=[d,e,y(e,c,.25),y(e,c,.5),y(e,c,.75),c,y(c,m,.35),y(c,m,.7),m,y(e,m,.35),y(e,m,.55),y(e,m,.75),b,y(b,e,.4),X,...wt,...xt.map(p=>P(p,0)),...Et.map(p=>P(p,1))],F=new Float32Array(240);T.forEach((p,x)=>F.set(p,x*3));let v=ie(.18,.21,i);return{night:i,page:d,zenith:e,ink:y(K.day,K.night,v),onInk:y(K.night,K.day,v),horizon:c,glow:m,cloud:b,tint:a,palette:F,paletteSize:T.length}}var B=t=>`rgb(${t.map(r=>Math.round(Math.min(1,Math.max(0,r))*255)).join(" ")})`;var Ze="portfolio:zen-shown",qe={uTreeBack:"treeBack",uTreeWood:"treeWood",uTreeFront:"treeFront",uBush:"bush",uFigure:"figure",uGround:"ground",uGrass:"grass",uBirds:"birds",uHareSheet:"hares",uClouds:"clouds"};var Ye=.86,Ve=.345,$e={ground:.9,noon:.21},_t=[.3998,-.1392],Ke=[.497,.02],At=30,Je=1.4,Qe=2.2,Mt=.8,Pt=220,Lt=1.2,Nt=4.2,Ft=.6,kt=7e5;async function le(t,r,i){let o=t.getExtension("KHR_parallel_shader_compile"),s=t.createProgram();for(let[u,d]of[[t.VERTEX_SHADER,r],[t.FRAGMENT_SHADER,i]]){let c=t.createShader(u);if(!c)throw new Error("No shader");t.shaderSource(c,d),t.compileShader(c),t.attachShader(s,c),t.deleteShader(c)}for(t.linkProgram(s);o&&!t.isContextLost()&&!t.getProgramParameter(s,o.COMPLETION_STATUS_KHR);)await new Promise(u=>window.setTimeout(u,8));if(!t.getProgramParameter(s,t.LINK_STATUS))throw new Error(t.getProgramInfoLog(s)??"Shader link failed");let f=new Map;return{handle:s,at(u){return f.has(u)||f.set(u,t.getUniformLocation(s,u)),f.get(u)??null}}}var J=[{cx:-.28,cy:-.3,rx:.34,ry:.05,speed:.17,phase:0,size:.04},{cx:-.36,cy:-.36,rx:.3,ry:.07,speed:-.14,phase:2.1,size:.036},{cx:.2,cy:-.47,rx:.6,ry:.04,speed:.12,phase:4.2,size:.03},{cx:-.42,cy:-.42,rx:.3,ry:.05,speed:.15,phase:1.2,size:.034},{cx:.55,cy:-.36,rx:.3,ry:.06,speed:-.13,phase:5.2,size:.036}],It=22-J.length;function zt(t,r,i){J.forEach((o,s)=>{let f=t*o.speed+o.phase,u=o.cx+Math.cos(f)*o.rx+Math.sin(f*2.3)*.03,d=o.cy+Math.sin(f)*o.ry+Math.sin(t*.9+o.phase)*.012,c=t*1.5+o.phase,m=Math.sin(t*.55+o.phase*1.7)>.35?1:Math.floor((c*1.6%1+1)*8)%8;r.set([u,d,o.size*(1+Math.sin(f)*.16),m],s*4),i[s]=-Math.sin(f)*o.speed>=0?1:-1});for(let o=0;o<It;o+=1){let s=J.length+o,f=o*.618%1,u=11+f*8,d=(t/u+f*7.3)%1,c=-.02+o*.377%1*.45-d*.3+Math.sin(d*14+o)*.022,e=-.33+d*.36;r.set([c,e,d>.02&&d<.98?.0105:0,-(.3+d*9+o)],s*4)}}var N={sit:0,listen:1,crouch:2,push:3,fly:4,land:5,look:6},Ct=[{stops:[0,.125,.185],rest:5,period:12,start:2.5},{stops:[0,-.13,-.2,-.26],rest:4,period:15,start:6},{stops:[0,.13],rest:2.2,period:17,start:11.5}],et=.62,tt=.44,W=.22;function Dt(t,r){let i=0;return Ct.forEach(({stops:o,rest:s,period:f,start:u},d)=>{let c=o.length-1,e=Math.sign(o[1]),m=et+W+(c-1)*(tt+W),b=t<u?-1:(t-u)%f,a=m*2+s,P=Math.min(Math.abs(b-.05),Math.abs(b-a+W));if(b>=0&&(i=Math.max(i,1-P/.55)),b<0||b>a){r[d*4+3]=0;return}if(b>=m&&b<=m+s){let L=b-m,j=L<.3?N.crouch:[N.sit,N.listen,N.sit,N.look][Math.floor(L/.8)%4];r.set([-.19+o[c],.026,j,s-L<.7?-e:e],d*4);return}let T=b>m,F=T?b-m-s:b,v=0,p=L=>(T?c-1-L:L)===0?et:tt;for(;v<c-1&&F>p(v)+W;)F-=p(v)+W,v+=1;let x=Math.min(1,F/p(v)),_=T?c-v:v,A=T?_-1:_+1,I=_*A===0,Z=-.19+o[_]+(o[A]-o[_])*x,H=-.05,z=.026+(I?_===0?H*(1-x):H*x:0)-4*x*(1-x)*(I?.06:.03),O=x===1?N.crouch:x<.3?N.push:x<.68?N.fly:N.land;r.set([Z,z,O,T?-e:e],d*4)}),i}var ot=[{from:.47,to:.39,y:.108},{from:.515,to:.59,y:.092},{from:.61,to:.54,y:.052}],nt=9,Ht=4.5,rt=.95,Ot=.075;function Gt(t,r,i){let o=t-Ht,{from:s,to:f,y:u}=ot[Math.max(0,Math.floor(o/nt))%ot.length],d=o<0?-1:o%nt;i.set([s,u,d,f,u,d<0?-1:d-rt]);let c=d/rt;if(c<0||c>1){r[3]=0;return}let e=Ot+.02,m=4*e*(1-2*c)/Math.abs(f-s);r.set([s+(f-s)*c,u+.02-4*c*(1-c)*e,-Math.atan(m),Math.sign(f-s)])}async function at(t,{still:r,styled:i,night:o,frameElement:s,stage:f,well:u,onSky:d}){let c=t.getContext("webgl2",{alpha:!0,antialias:!1,depth:!1,powerPreference:"low-power"});if(!c)return null;let e=c,m=Object.keys(qe),b=(window.portfolioZenLayers??[]).map(n=>n.decode().then(()=>n));for(let n of b)n.catch(()=>{});let[a,P]=await Promise.all([le(e,ae,Fe),le(e,ae,ke)]);if(await i,e.isContextLost())return null;e.bindVertexArray(e.createVertexArray()),e.useProgram(a.handle),m.forEach((n,h)=>{e.uniform1i(a.at(n),h)});function X(n,h){e.activeTexture(e.TEXTURE0+h),e.bindTexture(e.TEXTURE_2D,e.createTexture()),e.pixelStorei(e.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!0),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,e.RGBA,e.UNSIGNED_BYTE,n),e.pixelStorei(e.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),e.generateMipmap(e.TEXTURE_2D),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR_MIPMAP_LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE)}let T=m.length;e.activeTexture(e.TEXTURE0+T),e.bindTexture(e.TEXTURE_2D,e.createTexture()),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE);let F=e.createFramebuffer(),v=1,p=2,x=1,_=1,A=1,I=1,Z=0,H=[0,0,1],q=!0,z=0,O=0,L=Ye,j=Ve,Q=new Float32Array(88),fe=new Float32Array(22),ee=new Float32Array(12),de=new Float32Array(4),me=new Float32Array(6).fill(-1);function pe(){let{clientWidth:n,clientHeight:h}=t;v=Math.min(window.devicePixelRatio||1,3),t.width=Math.max(1,Math.round(n*v)),t.height=Math.max(1,Math.round(h*v));let l=t.getBoundingClientRect(),E=u.getBoundingClientRect();H=[(E.left+E.width/2-l.left)*v,(E.top+E.height/2-l.top)*v,E.width/2*v],Z=window.matchMedia("(pointer: coarse)").matches?Pt*v:0,I=Math.min(t.height,Math.round(f.clientHeight*v));let S=Math.sqrt(t.width*t.height/kt);p=Math.max(1,Math.round(1.5*v),Math.ceil(S)),x=Math.ceil(t.width/p),_=Math.ceil(t.height/p),A=Math.max(Math.min(I,t.width*1.19),t.width/2.6);let R=window.matchMedia("(max-width: 767px) and (orientation: portrait)").matches;L=R?$e.ground:Ye,j=R?$e.noon:Ve,O=t.width/2-Math.max(0,.7-t.width/2/A)*.58*A,e.activeTexture(e.TEXTURE0+T),e.texImage2D(e.TEXTURE_2D,0,e.RGBA8,x,_,0,e.RGBA,e.UNSIGNED_BYTE,null);let D=e.getParameter(e.TEXTURE_BINDING_2D);e.bindFramebuffer(e.FRAMEBUFFER,F),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,D,0)}let ge=o(),ve=r?ge?Xe:We:ge?Be:Ue,Y=null,te=null,oe=!1,ne,w=ce(ve),ye="",be="";function xe(n){let h=n*n*(3-2*n),l=w.page.map((S,R)=>S+(w.zenith[R]-S)*h),E=B(l);return E!==be&&(be=E,d(E)),l}function ct(){let n=B(w.page),h=B(w.ink);if(n+h===ye)return;ye=n+h;let{style:l}=s;l.setProperty("--surface-page",n),l.setProperty("--text-primary",h),l.setProperty("--surface-inverse",h),l.setProperty("--text-on-inverse",B(w.onInk))}function Ee(n,h){let l=t.width/2/A,E=(t.width/2-O)/A,S=Math.min(l*.82,.78),R=I*(L-j)/A+-.117;e.uniform3f(a.at(n),E+Math.cos(h)*S,-.117-Math.sin(h)*R,h*1.5)}function lt(n,h){e.bindFramebuffer(e.FRAMEBUFFER,F),e.viewport(0,0,x,_),e.useProgram(a.handle);let l=ve-(r?0:Te/Ge*Math.PI*2);w=ce(l,ne),ct(),Ee("uSun",l),Ee("uMoon",l+Math.PI),e.uniform3fv(a.at("uStrip"),xe(h)),e.uniform1f(a.at("uMelt"),Z),e.uniform4f(a.at("uWell"),...H,r?Number(q):z*z*(3-2*z)),e.uniform1f(a.at("uNight"),w.night),e.uniform3fv(a.at("uZenith"),w.zenith),e.uniform3fv(a.at("uHorizon"),w.horizon),e.uniform3fv(a.at("uGlow"),w.glow),e.uniform3fv(a.at("uCloud"),w.cloud),e.uniform3fv(a.at("uTint"),w.tint),e.uniform3fv(a.at("uPalette[0]"),w.palette),e.uniform1i(a.at("uPaletteSize"),w.paletteSize),e.uniform1f(a.at("uTime"),n),e.uniform1f(a.at("uReveal"),h);let E=(R,D)=>R===null?0:r?1:Math.min(1,(M-R)/D);e.uniform1f(a.at("uLand"),E(Y,Qe)),e.uniform1f(a.at("uGrassy"),E(te,Mt)),e.uniform1f(a.at("uCell"),p),e.uniform1f(a.at("uScale"),A),e.uniform2f(a.at("uSize"),t.width,t.height),e.uniform2f(a.at("uOrigin"),O,I*L),zt(n,Q,fe),r&&Q.fill(0,J.length*4);let S=r?0:Dt(M,ee);r&&ee.set([-.19+.15,.026,N.sit,1]),r||Gt(M,de,me),e.uniform4fv(a.at("uFish"),de),e.uniform3fv(a.at("uSplash[0]"),me),e.uniform4fv(a.at("uHares[0]"),ee),e.uniform1f(a.at("uRustle"),S),e.uniform2f(a.at("uTip"),..._t),e.uniform2f(a.at("uFloat"),Ke[0],Ke[1]+Math.sin(n*1.3)*.0018),e.uniform4fv(a.at("uFlyers[0]"),Q),e.uniform1fv(a.at("uFlip[0]"),fe),e.drawArrays(e.TRIANGLES,0,3),e.bindFramebuffer(e.FRAMEBUFFER,null),e.viewport(0,0,t.width,t.height),e.useProgram(P.handle),e.uniform1i(P.at("uDots"),T),e.uniform1f(P.at("uCell"),p),e.uniform2f(P.at("uSize"),t.width,t.height),e.drawArrays(e.TRIANGLES,0,3)}function ut(n,h,l,E){e.bindFramebuffer(e.FRAMEBUFFER,null),e.viewport(0,0,t.width,t.height),e.clearColor(0,0,0,0),e.clear(e.COLOR_BUFFER_BIT),e.useProgram(n.handle),e.uniform1i(n.at("uDots"),T),e.uniform1f(n.at("uCell"),p),e.uniform1f(n.at("uT"),h),e.uniform1f(n.at("uScale"),A),e.uniform2f(n.at("uSize"),t.width,t.height),e.uniform2f(n.at("uFrom"),l*v,E*v),e.uniform1i(n.at("uCols"),x),e.uniform3fv(n.at("uPage"),w.page),e.drawArrays(e.POINTS,0,x*_)}let G=0,we=0,M=0,Te=0,k=null,Se=performance.now(),V=!1,U=!1,C=()=>lt(M+6,r?1:Math.min(1,M/Je)),Re=n=>{G=requestAnimationFrame(Re);let h=Math.min(.1,(n-Se)/1e3);if(M+=h,Se=n,!oe&&te!==null&&Y!==null&&M>Y+Qe&&Ae(),oe){let l=h/Lt;z=Math.min(1,Math.max(0,z+(q?l:-l)))}if(k||(Te+=h),!(n-we<1e3/At-4)){if(we=n,k){let l=Math.min(1,(M-k.at)/Ft);ne=k.from+(k.to-k.from)*l,C(),l===1&&k.done();return}C()}},ht=()=>{V||(pe(),C())},_e=new ResizeObserver(ht);pe(),C(),_e.observe(t),r||(G=requestAnimationFrame(Re));function Ae(){oe=!0,document.documentElement.dataset.zenShown="",window.dispatchEvent(new Event(Ze)),Pe().catch(()=>{})}let Me=null,Pe=()=>Me??(Me=le(e,Ie,ze));async function Le(n){let h=m.indexOf(n),l=b[h];if(!l)throw new Error("No picture");await l,!U&&!V&&X(await l,h)}let Ne="uGrass";return Promise.all(m.filter(n=>n!==Ne).map(Le)).then(()=>(Y=Math.max(M,Je*.3),Le(Ne))).then(()=>{te=M}).catch(()=>{}).then(()=>{!r||U||V||(C(),Ae())}),{setWaves(n){q=n,r&&C()},isNight:()=>(ne??w.night)>.5,async scatter(n,h){let{night:l}=w;l>0&&l<1&&await new Promise(S=>{k={from:l,to:Math.round(l),at:M,done:S}});let E=await Pe();U||(V=!0,t.style.width=`${t.clientWidth}px`,cancelAnimationFrame(G),await new Promise(S=>{let R=performance.now(),D=ft=>{let re=(ft-R)/1e3;if(U||re>=Nt||e.isContextLost()){S();return}ut(E,Math.max(0,re),n,h),xe(1-Math.min(1,Math.max(0,(re-.7)/1.1))),G=requestAnimationFrame(D)};D(R)}))},destroy(){U=!0,cancelAnimationFrame(G),_e.disconnect()}}}var Ut=document.documentElement;function Bt(){return new Promise(t=>{let r=()=>{let i=document.querySelector(".zen");i?.querySelector(".zen-stage .zen-sound")?t(i):document.readyState!=="loading"?t(null):window.setTimeout(r,16)};r()})}async function Wt(){let t=await Bt(),r=t?.querySelector("canvas"),i=t?.querySelector(".zen-stage"),o=t?.querySelector(".zen-sound");return!t||!r||!i||!o?null:at(r,{still:window.matchMedia("(prefers-reduced-motion: reduce)").matches,styled:new Promise(s=>requestAnimationFrame(()=>s())),night:()=>getComputedStyle(Ut).colorScheme==="dark",frameElement:t,stage:i,well:o,onSky:s=>{document.body.style.backgroundColor=s}})}var it=t=>{t.target instanceof Element&&t.target.closest(".zen-copy button")&&(st.pressed=!0)},st={engine:Wt().catch(()=>null),pressed:!1,handOver:()=>document.removeEventListener("click",it)};document.addEventListener("click",it);window.portfolioZen=st;})();
