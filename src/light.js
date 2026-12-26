// draws the world. everything in it is a rectangle, and every rectangle blocks light, reflects it or gives it off.
// the light is worked out with radiance cascades: short rays from many points, long rays from few, then merged
const PER_BLOCK = 8;   // size of the small picture of the world that rays run through, per block
const PROBES = 4;      // light is measured at this many points per block
const DIRS = 4;        // 4 x 4 directions at the finest level
const REACH = 2.5;     // how far the shortest rays go, in points
const FLOATS = 16;     // numbers per rectangle

const FULL = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }`;

const RECT = `#version 300 es
layout(location=0) in vec4 place;   // centre x, y, width, height in blocks
layout(location=1) in vec4 extra;   // turn, least light, pattern, fade
layout(location=2) in vec4 matter;  // color, 1 if it blocks light
layout(location=3) in vec4 glow;    // light it gives off, flat grey for when there are no graphics
uniform vec4 frame;                 // what is in the picture: centre x, y, width, height in blocks
out vec2 at;
out vec2 world;
flat out vec4 vExtra, vMatter, vGlow;
flat out vec2 size;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  at = c * place.zw;
  vec2 p = (c - .5) * place.zw;
  float s = sin(extra.x), k = cos(extra.x);
  world = place.xy + mat2(k, s, -s, k) * p;
  size = place.zw;
  vExtra = extra; vMatter = matter; vGlow = glow;
  gl_Position = vec4((world - frame.xy) / frame.zw * 2., 0, 1);
}`;

const SMALL = `#version 300 es
precision highp float;
flat in vec4 vExtra, vMatter, vGlow;
layout(location=0) out vec4 matter;
layout(location=1) out vec4 glow;
void main() { matter = vec4(vMatter.rgb, 1); glow = vec4(vGlow.rgb * vExtra.w, 1); }`;

// for every point: the nearest solid point (xy) and the nearest empty one (zw)
const SEED = `#version 300 es
precision highp float;
uniform sampler2D matter;
out vec4 o;
void main() {
  vec2 p = gl_FragCoord.xy;
  bool solid = texelFetch(matter, ivec2(p), 0).a > .5;
  o = solid ? vec4(p, -1e3, -1e3) : vec4(-1e3, -1e3, p);
}`;
const FLOOD = `#version 300 es
precision highp float;
uniform sampler2D prev;
uniform float jump;
out vec4 o;
void main() {
  vec2 p = gl_FragCoord.xy;
  ivec2 size = textureSize(prev, 0);
  float a = 1e9, b = 1e9;
  o = vec4(-1e3);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    ivec2 q = ivec2(p + vec2(x, y) * jump);
    if (q.x < 0 || q.y < 0 || q.x >= size.x || q.y >= size.y) continue;
    vec4 v = texelFetch(prev, q, 0);
    vec2 d = v.xy - p, e = v.zw - p;
    if (v.x > 0. && dot(d, d) < a) { a = dot(d, d); o.xy = v.xy; }
    if (v.z > 0. && dot(e, e) < b) { b = dot(e, e); o.zw = v.zw; }
  }
}`;

const CASCADE = `#version 300 es
precision highp float;
uniform sampler2D matter, glow, near, above, before;
uniform vec2 probes;       // how many points at the finest level
uniform float level, last, scale;
uniform vec3 low, high;    // sky at the horizon and overhead
out vec4 o;
const float TAU = 6.2831853;
vec3 sky(vec2 d) { return d.y < -.02 ? vec3(0) : mix(low, high, smoothstep(0., .8, d.y)); }
void main() {
  float space = exp2(level);
  float tiles = ${DIRS}. * space;
  vec2 grid = probes / space;
  vec2 tile = floor(gl_FragCoord.xy / grid);
  vec2 probe = gl_FragCoord.xy - tile * grid;
  float dir = tile.x + tile.y * tiles;
  float angle = (dir + .5) / (tiles * tiles) * TAU;
  vec2 d = vec2(cos(angle), sin(angle));
  vec2 from = probe * space * scale;
  float four = exp2(2. * level);
  float t = (four - 1.) / 3. * scale * ${REACH.toFixed(1)}, end = (four * 4. - 1.) / 3. * scale * ${(REACH * 1.06).toFixed(2)};
  vec2 size = vec2(textureSize(matter, 0));
  for (int i = 0; i < 40; i++) {
    vec2 p = from + d * t;
    if (p.x < 0. || p.y < 0. || p.x >= size.x || p.y >= size.y) { o = vec4(sky(d), 1); return; }
    vec2 hit = texelFetch(near, ivec2(p), 0).xy;
    float far = hit.x < 0. ? 1e3 : length(hit - p);
    if (far < .8) {
      vec3 c = texelFetch(glow, ivec2(hit), 0).rgb;
      vec3 m = min(texelFetch(matter, ivec2(hit), 0).rgb, 1.);
      c += m * m * texture(before, (p - d * 2.) / size).rgb * .85;
      o = vec4(min(c, 40.), 1); return;
    }
    t += max(far - .5, .6);
    if (t > end) break;
  }
  if (level >= last) { o = vec4(sky(d), 1); return; }
  float up = tiles * 2.;
  vec2 upGrid = grid * .5;
  vec2 q = clamp(probe * .5, vec2(.5), upGrid - .5);
  vec4 sum = vec4(0);
  for (float k = 0.; k < 4.; k++) {
    float n = dir * 4. + k;
    vec2 cell = vec2(mod(n, up), floor(n / up));
    sum += texture(above, (cell * upGrid + q) / (probes * ${DIRS}.));
  }
  o = sum * .25;
}`;

const GATHER = `#version 300 es
precision highp float;
uniform sampler2D fine;
uniform vec2 probes;
out vec4 o;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), g = ivec2(probes);
  vec3 sum = vec3(0);
  for (int y = 0; y < ${DIRS}; y++) for (int x = 0; x < ${DIRS}; x++) sum += texelFetch(fine, p + ivec2(x, y) * g, 0).rgb;
  o = vec4(sum / ${DIRS * DIRS}., 1);
}`;

// light soaks a little way into solid things. starts from the last frame, so a few rounds are enough
const SOAK = `#version 300 es
precision highp float;
uniform sampler2D matter, glow, air, soaked;
uniform float first;
out vec4 o;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), size = textureSize(air, 0) - 1;
  if (texelFetch(matter, ivec2(gl_FragCoord.xy * ${PER_BLOCK / PROBES}.), 0).a < .5) { o = texelFetch(air, p, 0); return; }
  vec3 own = texelFetch(glow, ivec2(gl_FragCoord.xy * ${PER_BLOCK / PROBES}.), 0).rgb;
  if (own.r + own.g > .01) { o = vec4(own * .4, 1); return; }
  if (first > .5) { o = texelFetch(soaked, p, 0); return; }
  vec3 sum = vec3(0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    if (x == 0 && y == 0) continue;
    sum += texelFetch(soaked, clamp(p + ivec2(x, y), ivec2(0), size), 0).rgb * (x == 0 || y == 0 ? 1. : .7);
  }
  o = vec4(sum / 6.8 * .955, 1);
}`;

const LOOK = `
uniform sampler2D light;
uniform vec4 view, frame;
uniform float graphics, px;
float hash(vec2 v) { v = fract(v * vec2(123.34, 456.21)); v += dot(v, v + 45.32); return fract(v.x * v.y); }
vec3 film(vec3 c) { vec2 e = gl_FragCoord.xy * px / frame.zw - .5; c *= 1.15 - dot(e, e) * .9; return pow(clamp((c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14), 0., 1.), vec3(1. / 2.2)); }
vec2 uvOf(vec2 w) { return (w - view.xy) / view.zw + .5; }
// smoother than plain bilinear, so the light has no grid in it
vec3 lightAt(vec2 w) {
  vec2 size = vec2(textureSize(light, 0)), p = uvOf(w) * size - .5, i = floor(p), f = p - i;
  vec2 a = f * f * f / 6., d = (1. - f) * (1. - f) * (1. - f) / 6., b = (4. - 6. * f * f + 3. * f * f * f) / 6., c = 1. - a - b - d;
  vec2 g0 = d + b, g1 = c + a, h0 = (i - .5 + b / g0) / size, h1 = (i + 1.5 + a / g1) / size;
  return (texture(light, h0).rgb * g0.x + texture(light, vec2(h1.x, h0.y)).rgb * g1.x) * g0.y
       + (texture(light, vec2(h0.x, h1.y)).rgb * g0.x + texture(light, h1).rgb * g1.x) * g1.y;
}
bool pretty(vec2 w) { return hash(floor(w) + .5) < graphics * 1.02 - .01; }
`;

const BACK = `#version 300 es
precision highp float;
uniform vec3 top, bottom, haze;
uniform float time;
out vec4 o;
${LOOK}
void main() {
  vec2 w = frame.xy + gl_FragCoord.xy * px - frame.zw * .5;
  if (!pretty(w)) { o = vec4(vec3(.105), 1); return; }
  float h = clamp((w.y + 1.) / 22., 0., 1.);
  vec3 c = mix(bottom, top, pow(h, .7));
  vec2 s = floor(w * 5.);
  float star = step(.9965, hash(s + 7.)) * (.45 + .4 * sin(time * (.6 + hash(s) * 1.6) + s.x));
  c += star * vec3(.30, .33, .45) * smoothstep(.3, 0., bottom.r + bottom.g) * smoothstep(5., 14., w.y);
  vec3 l = lightAt(w);
  c += l * haze;
  c += (hash(gl_FragCoord.xy + fract(time)) - .5) / 200.;
  o = vec4(film(c), 1);
}`;

const FRONT = `#version 300 es
precision highp float;
in vec2 at;
in vec2 world;
flat in vec4 vExtra, vMatter, vGlow;
flat in vec2 size;
uniform float time;
out vec4 o;
${LOOK}
void main() {
  float fade = vExtra.w;
  if (!pretty(world)) { o = vec4(vec3(vGlow.a), 1) * (vGlow.a > 0. ? fade : 0.); return; }
  vec3 base = vMatter.rgb;
  float pattern = vExtra.z;
  vec2 cell = floor(at + .001);
  if (pattern > 0.) {
    base *= 1. + (hash(cell + floor(world - at + .5) * .37) - .5) * .22 * pattern;
    vec2 e = min(fract(at), 1. - fract(at));
    base *= 1. - .2 * pattern * smoothstep(px * 2.2, 0., min(e.x, e.y));
  }
  vec3 l = lightAt(world);
  vec3 c = pow(base, vec3(1.8)) * (l * (vMatter.a > .5 ? 2.1 : 1.3) + vExtra.y) + vGlow.rgb;
  o = vec4(film(c), 1) * fade;
}`;

export function createLight(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' });
  if (!gl) return null;
  gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');

  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const program = (vert, frag) => {
    const id = gl.createProgram();
    gl.attachShader(id, compile(gl.VERTEX_SHADER, vert));
    gl.attachShader(id, compile(gl.FRAGMENT_SHADER, frag));
    gl.linkProgram(id);
    if (!gl.getProgramParameter(id, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(id));
    const at = {};
    for (let i = 0; i < gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS); i++) {
      const u = gl.getActiveUniform(id, i);
      at[u.name] = [gl.getUniformLocation(id, u.name), u.type];
    }
    return { id, at };
  };
  const use = (p, values) => {
    gl.useProgram(p.id);
    let unit = 0;
    for (const name in values) {
      const u = p.at[name], v = values[name];
      if (!u) continue;
      if (u[1] === gl.SAMPLER_2D) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, v);
        gl.uniform1i(u[0], unit++);
      } else if (typeof v === 'number') gl.uniform1f(u[0], v);
      else gl[`uniform${v.length}f`](u[0], ...v);
    }
  };

  const small = program(RECT, SMALL), seed = program(FULL, SEED), flood = program(FULL, FLOOD), cascade = program(FULL, CASCADE);
  const gather = program(FULL, GATHER), soak = program(FULL, SOAK), back = program(FULL, BACK), front = program(RECT, FRONT);

  const empty = gl.createVertexArray();
  const rects = gl.createVertexArray(), buffer = gl.createBuffer();
  gl.bindVertexArray(rects);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  for (let i = 0; i < 4; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribDivisor(i, 1);
  }
  const point = (first) => {
    for (let i = 0; i < 4; i++) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, FLOATS * 4, first * FLOATS * 4 + i * 16);
  };

  const texture = (w, h, smooth) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, smooth ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_MAG_FILTER, smooth ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };
  const target = (...textures) => {
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    textures.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
    gl.drawBuffers(textures.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    return f;
  };

  let room = null; // the textures, made for one size of view
  function build(w, h) {
    if (room) { room.textures.forEach((t) => gl.deleteTexture(t)); room.targets.forEach((f) => gl.deleteFramebuffer(f)); }
    const probes = [w * PROBES, h * PROBES], size = [w * PER_BLOCK, h * PER_BLOCK];
    const t = {
      matter: texture(...size), glow: texture(...size), a: texture(...size), b: texture(...size),
      c0: texture(probes[0] * DIRS, probes[1] * DIRS, true), c1: texture(probes[0] * DIRS, probes[1] * DIRS, true),
      l0: texture(...probes, true), l1: texture(...probes, true), s0: texture(...probes, true), s1: texture(...probes, true),
    };
    const f = { small: target(t.matter, t.glow), a: target(t.a), b: target(t.b), c0: target(t.c0), c1: target(t.c1), l0: target(t.l0), l1: target(t.l1), s0: target(t.s0), s1: target(t.s1) };
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    let levels = 1;
    while ((4 ** levels - 1) / 3 * REACH < Math.hypot(...probes)) levels++;
    room = { w, h, probes, size, t, f, ok, levels, textures: Object.values(t), targets: Object.values(f) };
    for (const l of [f.l0, f.l1, f.s0, f.s1]) { gl.bindFramebuffer(gl.FRAMEBUFFER, l); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
  }
  const pass = (f, w, h) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, h); };
  const cover = () => gl.drawArrays(gl.TRIANGLES, 0, 3);

  let data = new Float32Array(FLOATS * 1024), flip = false, turn = 0;
  return {
    gl,
    get works() { return !room || room.ok; },
    // list: rectangles from back to front. view: { x, y, w, h } in blocks, sky: colors
    draw(list, view, sky, { graphics = 1, time = 0, every = 1 } = {}) {
      // the picture for the rays has to be a whole number of blocks, a multiple of 8 so the levels line up
      const W = Math.ceil((view.w + 2) / 8) * 8, H = Math.ceil((view.h + 2) / 8) * 8;
      if (!room || room.w !== W || room.h !== H) build(W, H);
      const { t, f, size, probes, levels } = room;
      if (list.length * FLOATS > data.length) data = new Float32Array(list.length * FLOATS * 1.5 | 0);
      const solids = list.filter((r) => r.solid !== false), n = solids.length;
      const put = (r, i) => {
        const o = i * FLOATS, c = r.color, g = r.glow || [0, 0, 0];
        data[o] = r.x + r.w / 2; data[o + 1] = r.y + r.h / 2; data[o + 2] = r.w; data[o + 3] = r.h;
        data[o + 4] = r.turn || 0; data[o + 5] = r.least ?? 0.012; data[o + 6] = r.pattern ?? 1; data[o + 7] = r.fade ?? 1;
        data[o + 8] = c[0]; data[o + 9] = c[1]; data[o + 10] = c[2]; data[o + 11] = r.solid === false ? 0 : 1;
        data[o + 12] = g[0]; data[o + 13] = g[1]; data[o + 14] = g[2]; data[o + 15] = r.flat ?? 0.42;
      };
      const wide = [view.x, view.y, W, H], tight = [view.x, view.y, view.w, view.h];
      gl.bindVertexArray(rects);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.disable(gl.BLEND);

      if (every && graphics > 0 && room.ok && (turn++ % every === 0 || !room.soaked)) {
        solids.forEach(put);
        gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n * FLOATS), gl.DYNAMIC_DRAW);
        point(0);
        pass(f.small, ...size);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        use(small, { frame: wide });
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);

        gl.bindVertexArray(empty);
        pass(f.a, ...size);
        use(seed, { matter: t.matter });
        cover();
        let on = 'a';
        for (let jump = 2 ** Math.ceil(Math.log2(Math.max(...size)) - 1); jump >= 1; jump /= 2) {
          const to = on === 'a' ? 'b' : 'a';
          pass(f[to], ...size);
          use(flood, { prev: t[on], jump });
          cover();
          on = to;
        }
        const near = t[on];

        const before = flip ? t.l0 : t.l1, now = flip ? 'l1' : 'l0';
        flip = !flip;
        let to = 0;
        for (let level = levels - 1; level >= 0; level--) {
          pass(f['c' + to], probes[0] * DIRS, probes[1] * DIRS);
          use(cascade, { matter: t.matter, glow: t.glow, near, above: t['c' + (1 - to)], before, probes, level, last: levels - 1, scale: PER_BLOCK / PROBES, low: sky.low, high: sky.high });
          cover();
          to = 1 - to;
        }
        pass(f[now], ...probes);
        use(gather, { fine: t['c' + (1 - to)], probes });
        cover();
        for (let i = 0; i < 7; i++) {
          const next = room.soaked === 's0' ? 's1' : 's0';
          pass(f[next], ...probes);
          use(soak, { matter: t.matter, glow: t.glow, air: t[now], soaked: t[room.soaked || 's1'], first: i ? 0 : 1 });
          cover();
          room.soaked = next;
        }
      }

      pass(null, canvas.width, canvas.height);
      const px = view.w / canvas.width;
      const look = { light: t[room.soaked || 's0'], view: wide, frame: tight, graphics: room.ok && every ? graphics : 0, px, time };
      gl.bindVertexArray(empty);
      use(back, { ...look, top: sky.top, bottom: sky.bottom, haze: sky.haze || [0.3, 0.32, 0.4] });
      cover();
      gl.bindVertexArray(rects);
      list.forEach(put);
      gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, list.length * FLOATS), gl.DYNAMIC_DRAW);
      point(0);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      use(front, look);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, list.length);
    },
  };
}
