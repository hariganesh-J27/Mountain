/* ==========================================================================
 * Infinite Menu — a plain-JS port of React Bits' <InfiniteMenu /> (reactbits.dev, JS + CSS variant).
 * A sphere of tiles you can drag and spin; the tile in front settles and shows its title, description
 * and an action button. Same shaders and motion as the original, without React.
 *
 * Differences from the original:
 *  - items may give a ready-drawn `canvas` instead of an `image` URL (no image loading, so it also works
 *    when the page is opened straight from a folder);
 *  - `touchAction` lets the page keep vertical scrolling on touch screens ('pan-y');
 *  - `onMovingChange(moving)`, root[data-moving] / root[data-layout] and `step(dir)` for custom overlays and controls.
 *
 * Usage: InfiniteMenu.create(rootElement, { items: [{ canvas | image, title, description, link }], ...props })
 * ========================================================================== */
(function () {
  'use strict';

  const VERTEX = `#version 300 es
in vec2 aCorner;
in vec4 aTile;
uniform vec4 uOrientation;
uniform mat4 uProjection;
uniform float uCamera;
uniform float uRadius;
uniform float uTileRadius;
uniform vec4 uSpin;
uniform float uStretch;
uniform float uShift;
out vec2 vUv;
out float vFront;
out float vItem;

vec3 rotate(vec4 q, vec3 v) {
  vec3 t = 2.0 * cross(q.xyz, v);
  return v + q.w * t + cross(q.xyz, t);
}

void main() {
  vec3 center = normalize(rotate(uOrientation, aTile.xyz));
  vec3 reference = abs(center.y) > 0.999 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  vec3 tangent = normalize(cross(reference, center));
  vec3 bitangent = cross(center, tangent);
  float front = max(center.z, 0.0);
  vec3 offset = (tangent * aCorner.x + bitangent * aCorner.y) * uTileRadius * mix(0.5, 1.0, front);
  vec3 motion = cross(uSpin.xyz, center);
  float sweep = length(motion);
  if (sweep > 0.0001) {
    vec3 direction = motion / sweep;
    float amount = min(0.9, uSpin.w * uStretch * 0.12) * sweep;
    offset += direction * dot(offset, direction) * amount;
  }
  vec3 world = normalize(center * uRadius + offset) * uRadius * (1.0 + 0.003 * center.z);
  gl_Position = uProjection * vec4(world.xy, world.z - uCamera, 1.0);
  gl_Position.y += uShift * gl_Position.w;
  vUv = aCorner;
  vFront = center.z;
  vItem = aTile.w;
}`;

  const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uAtlas;
uniform float uCells;
uniform float uInset;
uniform float uRoundness;
uniform float uGrayscale;
uniform float uDim;
uniform float uReveal;
uniform vec3 uPlaceholder;
uniform vec3 uTone;
in vec2 vUv;
in float vFront;
in float vItem;
out vec4 outColor;

void main() {
  float corner = clamp(uRoundness, 0.0, 1.0);
  vec2 q = abs(vUv) - (1.0 - corner);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - corner;
  float aa = max(fwidth(d), 0.0001);
  float mask = 1.0 - smoothstep(-aa, aa, d);
  float alpha = mask * smoothstep(0.02, 0.4, vFront) * uReveal;
  if (alpha < 0.002) discard;
  vec2 cell = vec2(mod(vItem, uCells), floor(vItem / uCells));
  vec2 local = vec2(vUv.x, -vUv.y) * 0.5 + 0.5;
  vec4 sampled = texture(uAtlas, (cell + uInset + local * (1.0 - 2.0 * uInset)) / uCells);
  vec3 color = mix(uPlaceholder, sampled.rgb, sampled.a);
  float focus = smoothstep(0.93, 0.997, vFront);
  float gray = dot(color, vec3(0.2126, 0.7152, 0.0722));
  color = mix(color, vec3(gray), uGrayscale * (1.0 - focus));
  color = mix(color, uTone, uDim * (1.0 - focus));
  outColor = vec4(color * alpha, alpha);
}`;

  const GRID = 12, RADIUS = 2, FOV = (30 * Math.PI) / 180, FRONT = [0, 0, 1];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const normalize = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const quatMultiply = (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]
  ];
  const quatAxisAngle = (axis, angle) => { const s = Math.sin(angle / 2); return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)]; };
  const quatNormalize = q => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
  const rotate = (q, v) => {
    const t = cross(q, v).map(x => x * 2), u = cross(q, t);
    return [v[0] + q[3] * t[0] + u[0], v[1] + q[3] * t[1] + u[1], v[2] + q[3] * t[2] + u[2]];
  };
  const sphere = count => {
    const golden = Math.PI * (3 - Math.sqrt(5));
    return Array.from({ length: count }, (_, i) => {
      const y = 1 - (2 * (i + 0.5)) / count, ring = Math.sqrt(1 - y * y);
      return [Math.cos(golden * i) * ring, y, Math.sin(golden * i) * ring];
    });
  };
  const luminance = hex => {
    const v = String(hex).replace('#', ''), full = v.length === 3 ? v.replace(/./g, c => c + c) : v.slice(0, 6), n = parseInt(full, 16);
    return Number.isNaN(n) ? 0 : (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
  };
  const compile = (gl, type, source) => {
    const s = gl.createShader(type); if (!s) return null;
    gl.shaderSource(s, source); gl.compileShader(s);
    if (gl.getShaderParameter(s, gl.COMPILE_STATUS)) return s;
    console.warn('InfiniteMenu:', gl.getShaderInfoLog(s)); gl.deleteShader(s); return null;
  };
  const ARROW = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M7 17L17 7M17 7H9M17 7V15" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function create(root, props) {
    const p = Object.assign({
      items: [], count: 160, tileSize: 0.63, roundness: 0.2, zoom: 1.65, pullBack: 1, stretch: 0.6, inertia: 0.6,
      autoplay: 3, grayscale: true, dim: 0.5, intro: true, showInfo: true, theme: 'dark', accentColor: null,
      onActiveChange: null, onItemClick: null, onMovingChange: null, touchAction: 'none'
    }, props || {});
    const settings = {
      count: clamp(Math.round(p.count), 6, 400), tileSize: clamp(p.tileSize, 0.2, 1.2), roundness: clamp(p.roundness, 0, 1),
      zoom: clamp(p.zoom, 0.2, 4), pullBack: clamp(p.pullBack, 0, 3), stretch: clamp(p.stretch, 0, 3), inertia: clamp(p.inertia, 0, 1),
      autoplay: Math.max(0, p.autoplay), grayscale: p.grayscale, dim: clamp(p.dim, 0, 1), intro: p.intro, theme: p.theme === 'light' ? 'light' : 'dark'
    };
    const items = p.items || [];

    // ---- DOM: canvas + info overlay (title, description, action button)
    const ink = settings.theme === 'light' ? '#120f17' : '#ffffff', accent = p.accentColor || ink;
    root.classList.add('infinite-menu');
    root.tabIndex = 0;
    root.setAttribute('role', 'group');
    root.setAttribute('aria-roledescription', 'carousel');
    root.style.setProperty('--infinite-menu-text', ink);
    root.style.setProperty('--infinite-menu-accent', accent);
    root.style.setProperty('--infinite-menu-on-accent', luminance(accent) > 0.5 ? '#120f17' : '#ffffff');
    root.style.setProperty('--infinite-menu-shadow', settings.theme === 'light' ? '0 2px 18px rgba(255,255,255,.7)' : '0 2px 18px rgba(0,0,0,.45)');
    const canvas = document.createElement('canvas');
    canvas.className = 'infinite-menu__canvas';
    canvas.style.touchAction = p.touchAction;
    root.appendChild(canvas);
    let info = null, titleEl = null, descEl = null, actionEl = null;
    if (p.showInfo) {
      info = document.createElement('div');
      info.className = 'infinite-menu__info';
      info.dataset.moving = 'true'; info.dataset.layout = 'side';
      titleEl = document.createElement('h3'); titleEl.className = 'infinite-menu__title';
      descEl = document.createElement('p'); descEl.className = 'infinite-menu__description';
      actionEl = document.createElement('button'); actionEl.type = 'button'; actionEl.className = 'infinite-menu__action'; actionEl.innerHTML = ARROW;
      info.append(titleEl, descEl, actionEl);
      root.appendChild(info);
    }
    let activeIndex = 0;
    const showItem = index => {
      activeIndex = index;
      const it = items.length ? items[index % items.length] : null;
      root.setAttribute('aria-label', (it && it.title) || 'Infinite menu');
      if (!info || !it) return;
      titleEl.textContent = it.title || '';
      descEl.textContent = it.description || '';
      actionEl.setAttribute('aria-label', it.title ? `Open ${it.title}` : 'Open');
      actionEl.style.display = it.link || p.onItemClick ? '' : 'none';
    };
    showItem(0);
    if (actionEl) actionEl.addEventListener('click', () => {
      const it = items[activeIndex % items.length];
      if (!it) return;
      if (p.onItemClick) p.onItemClick(it, activeIndex % items.length);
      else if (it.link) window.open(it.link, it.link.startsWith('http') ? '_blank' : '_self', 'noopener');
    });

    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true });
    if (!gl) return null;
    const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX), fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT), program = gl.createProgram();
    if (!vertex || !fragment || !program) return null;
    gl.attachShader(program, vertex); gl.attachShader(program, fragment); gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.useProgram(program);
    const uniforms = {};
    ['uOrientation', 'uProjection', 'uCamera', 'uRadius', 'uTileRadius', 'uSpin', 'uStretch', 'uShift', 'uAtlas', 'uCells', 'uInset',
      'uRoundness', 'uGrayscale', 'uDim', 'uReveal', 'uPlaceholder', 'uTone'].forEach(n => { uniforms[n] = gl.getUniformLocation(program, n); });

    const corners = [], indices = [];
    for (let y = 0; y <= GRID; y++) for (let x = 0; x <= GRID; x++) corners.push((x / GRID) * 2 - 1, (y / GRID) * 2 - 1);
    for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) { const i = y * (GRID + 1) + x; indices.push(i, i + 1, i + GRID + 1, i + 1, i + GRID + 2, i + GRID + 1); }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const cornerBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, cornerBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(corners), gl.STATIC_DRAW);
    const cornerLoc = gl.getAttribLocation(program, 'aCorner');
    gl.enableVertexAttribArray(cornerLoc); gl.vertexAttribPointer(cornerLoc, 2, gl.FLOAT, false, 0, 0);
    const indexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    const tileBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, tileBuffer);
    const tileLoc = gl.getAttribLocation(program, 'aTile');
    gl.enableVertexAttribArray(tileLoc); gl.vertexAttribPointer(tileLoc, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(tileLoc, 1);
    gl.bindVertexArray(null);

    const atlasTexture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, atlasTexture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
    gl.uniform1i(uniforms.uAtlas, 0);

    const reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false;
    const atlas = { canvas: document.createElement('canvas'), cells: 1, cell: 512, dirty: false };
    const drag = { active: false, id: -1, x: 0, y: 0, dx: 0, dy: 0, moved: 0, start: 0 };
    const state = {
      width: 1, height: 1, tiles: [], assign: [], count: 0, orientation: quatNormalize([0.08, -0.3, 0, 1]), axis: [0, 1, 0],
      speed: settings.intro && !reduce ? 3.2 : 0, camera: 0, target: -1, front: 0, shown: -1, moving: true, reveal: 0,
      hovered: false, focused: false, idle: 0, settle: 0, tilePx: 0, layout: 'side', shift: 0, started: false
    };
    let raf = 0, timer = 0, last = 0, visible = true;

    const layout = () => {
      if (settings.count === state.count) return;
      state.count = settings.count;
      state.tiles = sphere(settings.count);
      const n = Math.max(1, items.length), usage = new Array(n).fill(0);
      state.assign = state.tiles.map(() => -1);
      state.tiles.forEach((tile, i) => {
        const near = state.tiles.map((o, j) => [j === i ? -2 : dot(tile, o), j]).sort((a, b) => b[0] - a[0]).slice(0, 6).map(([, j]) => state.assign[j]);
        let pick = -1;
        for (let k = 0; k < n; k++) { const c = (i + k) % n; if (near.includes(c)) continue; if (pick < 0 || usage[c] < usage[pick]) pick = c; }
        if (pick < 0) pick = i % n;
        state.assign[i] = pick; usage[pick] += 1;
      });
      const data = new Float32Array(settings.count * 4);
      state.tiles.forEach((t, i) => data.set([t[0], t[1], t[2], state.assign[i]], i * 4));
      gl.bindBuffer(gl.ARRAY_BUFFER, tileBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      let first = -1, firstZ = -2;
      state.tiles.forEach((t, i) => { const z = rotate(state.orientation, t)[2]; if (state.assign[i] === 0 && z > firstZ) { firstZ = z; first = i; } });
      state.target = first;
    };
    const uploadAtlas = () => {
      atlas.dirty = false;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, atlasTexture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas.canvas);
      gl.generateMipmap(gl.TEXTURE_2D);
    };
    const loadItems = list => {
      const total = Math.max(1, list.length);
      atlas.cells = Math.ceil(Math.sqrt(total));
      atlas.cell = clamp(Math.floor(4096 / atlas.cells), 64, 512);
      atlas.canvas.width = atlas.canvas.height = atlas.cells * atlas.cell;
      const ctx = atlas.canvas.getContext('2d');
      ctx.clearRect(0, 0, atlas.canvas.width, atlas.canvas.height);
      state.count = 0; layout();
      let pending = list.length;
      if (!pending) state.started = true;
      const place = (index, src, sw, sh) => {
        const size = atlas.cell, scale = Math.max(size / sw, size / sh), w = sw * scale, h = sh * scale;
        const x = (index % atlas.cells) * size, y = Math.floor(index / atlas.cells) * size;
        ctx.save(); ctx.beginPath(); ctx.rect(x, y, size, size); ctx.clip();
        ctx.drawImage(src, x + (size - w) / 2, y + (size - h) / 2, w, h); ctx.restore();
        atlas.dirty = true;
      };
      const done = () => { pending -= 1; if (pending <= 0) state.started = true; wake(); };
      list.forEach((item, index) => {
        if (item && item.canvas) { place(index, item.canvas, item.canvas.width, item.canvas.height); done(); return; }
        const image = new Image();
        image.crossOrigin = 'anonymous'; image.decoding = 'async';
        image.onload = () => { place(index, image, image.naturalWidth, image.naturalHeight); done(); };
        image.onerror = done;
        image.src = (item && item.image) || '';
      });
      uploadAtlas();
    };
    const tileRadius = () => 0.5 * RADIUS * Math.sqrt((4 * Math.PI) / Math.max(1, state.count)) * settings.tileSize;
    const restDistance = () => {
      const span = Math.tan(FOV / 2) * Math.min(1, state.width / state.height);
      return RADIUS + tileRadius() / (0.46 * settings.zoom * span);
    };
    const measure = () => {
      const rest = restDistance(), radius = (tileRadius() / ((rest - RADIUS) * Math.tan(FOV / 2))) * (state.height / 2), rounded = Math.round(radius);
      if (rounded !== state.tilePx) { state.tilePx = rounded; root.style.setProperty('--infinite-menu-tile', `${rounded}px`); }
      const mode = state.width / 2 - radius < 120 ? 'stacked' : 'side';
      if (mode !== state.layout) { state.layout = mode; root.dataset.layout = mode; if (info) info.dataset.layout = mode; }
    };
    const nearest = () => {
      let best = 0, bestZ = -2;
      for (let i = 0; i < state.tiles.length; i++) { const z = rotate(state.orientation, state.tiles[i])[2]; if (z > bestZ) { bestZ = z; best = i; } }
      return best;
    };
    const neighbor = (from, direction) => {
      const origin = rotate(state.orientation, state.tiles[from]);
      let best = -1, bestScore = Infinity;
      for (let i = 0; i < state.tiles.length; i++) {
        if (i === from) continue;
        const c = rotate(state.orientation, state.tiles[i]);
        if (c[2] < 0) continue;
        const dx = c[0] - origin[0], dy = c[1] - origin[1], length = Math.hypot(dx, dy);
        if (length < 0.0001) continue;
        const align = (dx * direction[0] + dy * direction[1]) / length;
        if (align < 0.55) continue;
        const score = length * (2.2 - align);
        if (score < bestScore) { bestScore = score; best = i; }
      }
      return best;
    };
    const goTo = index => { if (index < 0) return; state.target = index; state.speed = 0; state.idle = 0; wake(); };
    const pick = (clientX, clientY) => {
      const rect = canvas.getBoundingClientRect(), aspect = rect.width / rect.height, span = Math.tan(FOV / 2);
      const x = (((clientX - rect.left) / rect.width) * 2 - 1) * aspect, y = 1 - ((clientY - rect.top) / rect.height) * 2 - state.shift;
      const radius = tileRadius();
      let best = -1, bestDistance = Infinity;
      for (let i = 0; i < state.tiles.length; i++) {
        const c = rotate(state.orientation, state.tiles[i]);
        if (c[2] < 0.2) continue;
        const depth = state.camera - c[2] * RADIUS, sx = (c[0] * RADIUS) / (depth * span), sy = (c[1] * RADIUS) / (depth * span);
        const reach = (radius * (0.5 + 0.5 * c[2])) / (depth * span), distance = Math.hypot(sx - x, sy - y);
        if (distance < reach && distance < bestDistance) { bestDistance = distance; best = i; }
      }
      return best;
    };
    const activate = index => {
      if (!items.length) return;
      const itemIndex = (state.assign[index] || 0) % items.length, item = items[itemIndex];
      if (p.onItemClick) p.onItemClick(item, itemIndex);
      else if (item && item.link) window.open(item.link, item.link.startsWith('http') ? '_blank' : '_self', 'noopener');
    };
    const report = () => {
      const index = items.length ? (state.assign[state.front] || 0) % items.length : 0;
      if (!state.moving && index !== state.shown) {
        state.shown = index; showItem(index);
        if (p.onActiveChange) p.onActiveChange(items[index], index);
      }
    };

    const frame = now => {
      raf = 0;
      if (!visible) return;
      const s = settings, dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      layout();
      if (atlas.dirty) uploadAtlas();
      if (state.started) state.reveal = Math.min(1, state.reveal + dt / (reduce ? 0.01 : 0.7));
      const minSide = Math.min(state.width, state.height);
      if (drag.active) {
        if (drag.dx || drag.dy) {
          const length = Math.hypot(drag.dx, drag.dy), angle = (length / minSide) * 2.6, axis = normalize([drag.dy, drag.dx, 0]);
          state.orientation = quatNormalize(quatMultiply(quatAxisAngle(axis, angle), state.orientation));
          const blend = 1 - Math.exp(-dt * 30);
          state.axis = normalize(state.axis.map((v, i) => v + (axis[i] - v) * blend));
          state.speed += (angle / dt - state.speed) * blend;
          drag.dx = 0; drag.dy = 0;
        } else state.speed *= Math.exp(-dt * 14);
      } else {
        if (state.speed > 0.0005) {
          state.orientation = quatNormalize(quatMultiply(quatAxisAngle(state.axis, state.speed * dt), state.orientation));
          state.speed *= Math.exp(-dt * (6 - 5 * s.inertia));
        } else state.speed = 0;
        const goal = state.target >= 0 ? state.target : nearest(), current = rotate(state.orientation, state.tiles[goal]);
        const angle = Math.acos(clamp(dot(current, FRONT), -1, 1)), pull = clamp(1 - state.speed / 1.4, 0, 1);
        if (angle > 0.0002 && pull > 0) {
          const axis = cross(current, FRONT), step = angle * (1 - Math.exp(-dt * (state.target >= 0 ? 6 : 8))) * pull;
          if (Math.hypot(axis[0], axis[1], axis[2]) > 1e-6) state.orientation = quatNormalize(quatMultiply(quatAxisAngle(normalize(axis), step), state.orientation));
        } else if (state.target >= 0 && state.speed === 0) state.target = -1;
        state.front = goal;
      }
      const settledAngle = Math.acos(clamp(rotate(state.orientation, state.tiles[state.front])[2], -1, 1));
      const moving = drag.active || state.speed > 0.08 || settledAngle > 0.01;
      if (moving !== state.moving) {
        state.moving = moving; root.dataset.moving = String(moving);
        if (info) info.dataset.moving = String(moving);
        if (p.onMovingChange) p.onMovingChange(moving);
      }
      state.settle += ((moving ? 0 : 1) - state.settle) * (1 - Math.exp(-dt * (moving ? 10 : 3)));
      if (!moving) report();
      const rest = restDistance(), pullAmount = clamp(drag.active ? 1 : state.speed / 2.2, 0, 1);
      const target = rest + s.pullBack * pullAmount * RADIUS * 1.25 + (1 - state.reveal) * RADIUS * 1.5;
      if (!state.camera) state.camera = target + RADIUS;
      state.camera += (target - state.camera) * (1 - Math.exp(-dt * 4.5));
      if (s.autoplay > 0 && !moving && !state.hovered && !state.focused && !reduce) {
        state.idle += dt;
        if (state.idle >= s.autoplay) { state.idle = 0; goTo(neighbor(state.front, [1, 0])); }
      } else state.idle = 0;
      measure();
      const shiftTarget = state.layout === 'stacked' ? Math.min(0.3, 72 / state.height) : 0;
      state.shift += (shiftTarget - state.shift) * (1 - Math.exp(-dt * 6));
      render();
      const busy = moving || Math.abs(target - state.camera) > 0.001 || Math.abs(shiftTarget - state.shift) > 0.0005 ||
        Math.abs((moving ? 0 : 1) - state.settle) > 0.002 || state.reveal < 1 || atlas.dirty || !state.started;
      if (busy) raf = requestAnimationFrame(frame);
      else {
        last = 0;
        if (s.autoplay > 0 && !state.hovered && !state.focused && !reduce) {
          clearTimeout(timer);
          timer = setTimeout(wake, Math.max(16, (s.autoplay - state.idle) * 1000));
        }
      }
    };
    const render = () => {
      const s = settings, aspect = state.width / state.height, f = 1 / Math.tan(FOV / 2), near = 0.05, far = 50;
      const projection = new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(program);
      const [qx, qy, qz, qw] = state.orientation;
      gl.uniform4f(uniforms.uOrientation, qx, qy, qz, qw);
      gl.uniformMatrix4fv(uniforms.uProjection, false, projection);
      gl.uniform1f(uniforms.uCamera, state.camera); gl.uniform1f(uniforms.uRadius, RADIUS); gl.uniform1f(uniforms.uTileRadius, tileRadius());
      gl.uniform4f(uniforms.uSpin, state.axis[0], state.axis[1], state.axis[2], reduce ? 0 : state.speed);
      gl.uniform1f(uniforms.uStretch, s.stretch); gl.uniform1f(uniforms.uShift, state.shift);
      gl.uniform1f(uniforms.uCells, atlas.cells); gl.uniform1f(uniforms.uInset, 2 / atlas.cell);
      gl.uniform1f(uniforms.uRoundness, s.roundness); gl.uniform1f(uniforms.uGrayscale, s.grayscale ? 1 : 0);
      gl.uniform1f(uniforms.uDim, s.dim * (0.45 + 0.55 * state.settle)); gl.uniform1f(uniforms.uReveal, state.reveal);
      if (s.theme === 'light') { gl.uniform3f(uniforms.uPlaceholder, 0.9, 0.9, 0.91); gl.uniform3f(uniforms.uTone, 1, 1, 1); }
      else { gl.uniform3f(uniforms.uPlaceholder, 0.13, 0.12, 0.15); gl.uniform3f(uniforms.uTone, 0.04, 0.035, 0.05); }
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, atlasTexture);
      gl.bindVertexArray(vao);
      gl.drawElementsInstanced(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0, state.tiles.length);
      gl.bindVertexArray(null);
    };
    const wake = () => { clearTimeout(timer); if (raf || !visible) return; raf = requestAnimationFrame(frame); };

    canvas.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
      Object.assign(drag, { active: true, id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, moved: 0, start: performance.now() });
      state.target = -1; wake();
    });
    canvas.addEventListener('pointermove', e => {
      if (!drag.active || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.x = e.clientX; drag.y = e.clientY; drag.dx += dx; drag.dy += dy; drag.moved += Math.hypot(dx, dy);
      wake();
    });
    const up = e => {
      if (!drag.active || e.pointerId !== drag.id) return;
      drag.active = false;
      if (canvas.releasePointerCapture) canvas.releasePointerCapture(e.pointerId);
      if (e.type === 'pointerup' && drag.moved < 6 && performance.now() - drag.start < 450) {
        const index = pick(e.clientX, e.clientY);
        if (index >= 0 && index === state.front) activate(index);
        else if (index >= 0) goTo(index);
      }
      wake();
    };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    root.addEventListener('keydown', e => {
      const dirs = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
      if (dirs[e.key]) { e.preventDefault(); goTo(neighbor(state.target >= 0 ? state.target : state.front, dirs[e.key])); }
      else if (e.key === 'Enter' && e.target === root) { e.preventDefault(); activate(state.front); }
    });
    root.addEventListener('pointerenter', () => { state.hovered = true; });
    root.addEventListener('pointerleave', () => { state.hovered = false; wake(); });
    root.addEventListener('focusin', () => { state.focused = true; });
    root.addEventListener('focusout', e => { if (root.contains(e.relatedTarget)) return; state.focused = false; wake(); });
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      state.width = Math.max(1, root.clientWidth); state.height = Math.max(1, root.clientHeight);
      canvas.width = Math.round(state.width * dpr); canvas.height = Math.round(state.height * dpr);
      render(); wake();
    };
    new ResizeObserver(resize).observe(root);
    new IntersectionObserver(entries => { visible = entries.some(e => e.isIntersecting); if (visible) { last = 0; wake(); } }).observe(root);
    layout();
    resize();
    loadItems(items);
    root.dataset.moving = 'true'; root.dataset.layout = 'side';
    // step(+1 / -1): turn to the neighbouring tile on the right / left, as the arrow keys do
    return { wake, reload: () => loadItems(items), step: dir => goTo(neighbor(state.target >= 0 ? state.target : state.front, [dir, 0])) };
  }

  window.InfiniteMenu = { create };
})();
