/* ==========================================================================
   Portfolio — behaviour
   Content comes from js/data.js (window.SITE). Libraries: GSAP, ScrollTrigger, Lenis.
   ========================================================================== */
(() => {
  'use strict';

  const D = window.SITE;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const pad = n => String(n).padStart(2, '0');
  const fmtStat = (v, p, suf) => (p ? String(Math.round(v)).padStart(p, '0') : String(Math.round(v))) + (suf || '');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NAME = D.name.toUpperCase();

  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });

  /* ------------------------------------------------------------------ *
   * Fit a single-line element to a target pixel width
   * ------------------------------------------------------------------ */
  function fitText(el, target, min, max) {
    el.style.fontSize = '100px';
    // measure the text itself (a block element would report its container's width)
    const range = document.createRange();
    range.selectNodeContents(el);
    const w = range.getBoundingClientRect().width || 1;
    el.style.fontSize = clamp(100 * target / w, min, max) + 'px';
  }

  /* ------------------------------------------------------------------ *
   * Render static content
   * ------------------------------------------------------------------ */
  /* The contour peak of project i, in a W×H frame: the same shape is used for its card and its sphere tile.
   * Peaks get taller for later projects; the trail switchbacks from the foot to the summit. */
  function projectPeak(i, W, H) {
    const N = 26, r = rng(301 + i * 37), nzA = vnoise(311 + i), nzB = vnoise(331 + i);
    const cx = W * (0.52 + r() * 0.12), peakY = H * (0.34 - 0.045 * i), side = r() < 0.5 ? -1 : 1;
    const top = peakY + H * 0.08, gap = (H - top) / (N - 1), ic = Math.round(N * 0.3), Hm = ic * gap + H * 0.08;
    const sx = k => W * 0.14 * (0.75 + 0.9 * k / N);
    const surf = (x, k) => {
      const amp = Hm * Math.exp(-Math.pow((k - ic) / (N * (k < ic ? 0.17 : 0.5)), 2));
      const dd = (x - cx) / sx(k), sh = Math.exp(-Math.pow((x - cx - side * sx(k) * 1.7) / (sx(k) * 0.8), 2)) * 0.35;
      const ridge = Math.exp(-dd * dd) + sh;
      return top + k * gap - amp * ridge * (1 + 0.16 * (nzA(x / 40 + k * 0.7) - 0.5)) - 4 * (nzB(x / 14 + k * 3.1) - 0.5) * ridge;
    };
    const K = 8, trail = [];
    for (let k = 0; k <= K; k++) {
      const t = k / K, li = (N - 1) - t * (N - 1 - ic), x = k === K ? cx : cx + Math.pow(1 - t, 1.1) * sx(li) * (k % 2 ? 0.8 : -1.25);
      trail.push([x, surf(x, li) - 2]);
    }
    return { N, cx, peakY, side, surf, trail };
  }

  // a 512×512 tile for the project sphere: summit number + title on top, the project's peak and trail below
  function projectTile(i, p) {
    const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d');
    g.fillStyle = '#0d1524'; g.fillRect(0, 0, S, S);
    const W = 600, H = 400, k = S / W, oy = S - H * k, m = projectPeak(i, W, H);
    const glow = g.createRadialGradient(m.cx * k, oy + m.peakY * k + 40, 0, m.cx * k, oy + m.peakY * k + 40, 300);
    glow.addColorStop(0, 'rgba(9,62,120,.6)'); glow.addColorStop(1, 'rgba(9,62,120,0)');
    g.fillStyle = glow; g.fillRect(0, 0, S, S);
    g.save(); g.translate(0, oy); g.scale(k, k);
    const grad = g.createLinearGradient(0, m.peakY - 10, 0, H);
    grad.addColorStop(0, '#eef3fa'); grad.addColorStop(0.35, '#9fbbe0'); grad.addColorStop(0.75, '#3a6aa8'); grad.addColorStop(1, '#14365f');
    for (let n = 0; n < m.N; n++) {
      g.beginPath();
      for (let x = -10; x <= W + 10; x += 8) { const y = m.surf(x, n); x === -10 ? g.moveTo(x, y) : g.lineTo(x, y); }
      g.lineTo(W + 10, H + 40); g.lineTo(-10, H + 40); g.closePath();
      g.fillStyle = '#0d1524'; g.fill();
      g.globalAlpha = 0.35 + 0.65 * n / m.N; g.strokeStyle = grad; g.lineWidth = 1.3; g.stroke(); g.globalAlpha = 1;
    }
    // trail (midpoint-smoothed) and summit flag
    g.beginPath(); g.moveTo(m.trail[0][0], m.trail[0][1]);
    for (let n = 1; n < m.trail.length - 1; n++) {
      const a = m.trail[n], b = m.trail[n + 1];
      g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    }
    const end = m.trail[m.trail.length - 1]; g.lineTo(end[0], end[1]);
    g.strokeStyle = '#d4f53c'; g.lineWidth = 3.4; g.lineCap = 'round'; g.shadowColor = 'rgba(212,245,60,.7)'; g.shadowBlur = 10; g.stroke(); g.shadowBlur = 0;
    g.strokeStyle = '#eef3fa'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(m.cx, m.peakY); g.lineTo(m.cx, m.peakY - 30); g.stroke();
    g.fillStyle = '#d4f53c'; g.beginPath(); g.moveTo(m.cx, m.peakY - 30); g.lineTo(m.cx + 18, m.peakY - 24); g.lineTo(m.cx, m.peakY - 18); g.closePath(); g.fill();
    g.beginPath(); g.arc(m.cx, m.peakY, 4.5, 0, 6.283); g.fill();
    g.restore();
    // text
    g.fillStyle = '#d4f53c'; g.font = '600 19px "JetBrains Mono", monospace';
    g.fillText(`SUMMIT ${pad(i + 1)} · ${(1800 + i * 950).toLocaleString('en-IN')} M`, 34, 52);
    g.fillStyle = '#eef3fa'; g.font = '64px "Bebas Neue", Impact, sans-serif';
    const words = String(p.title).toUpperCase().split(' '), lines = [''];
    words.forEach(w => { const t = (lines[lines.length - 1] + ' ' + w).trim(); if (g.measureText(t).width > S - 68 && lines[lines.length - 1]) lines.push(w); else lines[lines.length - 1] = t; });
    lines.slice(0, 2).forEach((l, n) => g.fillText(l, 34, 118 + n * 60));
    return c;
  }

  function renderStatic() {
    document.title = `${D.name} — ${D.title}`;
    $('#nav-brand').textContent = D.brand || NAME;
    $('#loader-name').textContent = NAME;

    // hero
    $('#intro-eyebrow').textContent = D.intro.hello;
    $('#intro-name').innerHTML = D.intro.heading.map(esc).join('<br>');
    $('#scroll-hint').textContent = D.intro.hint;

    // about
    $('#about-eyebrow').textContent = D.about.eyebrow;
    $('#about-title').textContent = D.about.heading;
    $('#stats').innerHTML = D.about.stats.map(s =>
      `<div class="stat"><b data-v="${s.value}" data-pad="${s.pad}" data-suf="${esc(s.suffix)}">${fmtStat(0, s.pad, s.suffix)}</b><span>${esc(s.label)}</span></div>`).join('');
    $('#ascent-eyebrow').textContent = D.about.story.eyebrow;
    $('#ascent-title').textContent = D.about.story.title;
    $('#alt-camps').innerHTML = storyStops().map(st => `<li><span>${esc(st.name)}</span>${esc(st.short)}</li>`).join('');

    // tech
    const st = D.tech.stages;
    $('#tech-eyebrow').textContent = D.tech.eyebrow;
    $('#tech-title').innerHTML = esc(D.tech.heading).replace(' &amp; ', '<br>&amp; ');   // two lines beside the mountain

    // certificates: one summit badge per certificate (the issuer's symbol in a round patch), opens the PDF in a new tab
    $('#cert-eyebrow').textContent = D.certs.eyebrow;
    $('#cert-title').textContent = D.certs.heading;
    $('#cert-blurb').textContent = D.certs.blurb;
    // each certificate card shows the certificate itself at the top, then the issuer badge, title and a verified mark.
    // The cards sit on one slowly turning 3D ring (see initSummits).
    const certCard = (c, i, clone) => {
      const [org, date] = String(c.issuer).split(' · ');
      const preview = c.preview
        ? `<img class="sc-cert" src="${esc(c.preview)}" alt="" loading="lazy" draggable="false">`
        : `<div class="sc-paper"><span class="sp-org">${esc(org)}</span><span class="sp-small">Certificate of completion</span><b>${esc(c.title)}</b><span class="sp-small">Hari Ganesh J${date ? ` · ${esc(date)}` : ''}</span></div>`;
      return `
      <a class="summit-card" href="${esc(c.file || c.url)}" target="_blank" rel="noopener" ${clone ? 'aria-hidden="true" tabindex="-1"' : `aria-label="${esc(c.title)} — open certificate"`}>
        <div class="sc-photo">${preview}
          <span class="sc-tag mono">Peak ${pad(i + 1)}</span>${date ? `<span class="sc-date mono">${esc(date)}</span>` : ''}
        </div>
        <div class="sc-patch">${c.logo ? `<img src="${esc(c.logo)}" alt="" loading="lazy" draggable="false">` : esc(org.trim().charAt(0))}</div>
        <div class="sc-body">
          <h4>${esc(c.title)}</h4>
          <p>${esc(org)}</p>
          <div class="sc-foot">
            <span class="sc-verified mono">${c.file ? '✓ Verified' : '◌ Listed'}</span>
            <span class="verify mono">${c.file ? 'View certificate' : 'Inspect'} →</span>
          </div>
        </div>
      </a>`;
    };
    $('#ring').innerHTML = D.certs.items.map((c, i) => certCard(c, i, false)).join('');   // one of each, no copies
    const prof = $('#cert-profile');
    prof.textContent = D.certs.profileLabel;
    prof.href = D.certs.profileUrl;

    // projects
    $('#proj-eyebrow').textContent = D.projects.eyebrow;
    $('#proj-title').textContent = D.projects.heading || 'Selected Works';
    const n = D.projects.items.length;
    // contact
    $('#contact-eyebrow').textContent = D.contact.eyebrow;
    $('#contact-title').innerHTML = D.contact.heading.map(l => `<span><em>${esc(l)}</em></span>`).join('');
    $('#contact-blurb').textContent = D.contact.blurb;
    const em = $('#contact-email');
    em.textContent = D.email;
    em.href = `mailto:${D.email}`;
    const ph = $('#contact-phone');
    ph.textContent = D.phone;
    ph.href = `tel:${D.phone.replace(/\s/g, '')}`;
    $('#contact-location').textContent = D.location;

    // footer
    $('#foot-name').textContent = D.name;
    $('#foot-blurb').textContent = D.footer.blurb;
    const rb = $('#resume-btn');
    if (D.resume) { rb.href = D.resume; rb.setAttribute('download', D.resumeName || 'Resume.pdf'); }
    else rb.style.display = 'none';
    $('#legal-1').textContent = `© ${new Date().getFullYear()} ${NAME}. All rights reserved.`;
    $('#legal-2').textContent = `Built with 💛 by ${NAME}.`;
    $('#foot-menu').innerHTML = [['Home', '#hero-section'], ['About', '#about'], ['Tech Stack', '#tech-stack'], ['Projects', '#projects'], ['Contact', '#contact']]
      .map(([l, h]) => `<li><a href="${h}">${l}</a></li>`).join('');
    $('#foot-socials').innerHTML = D.footer.socials.map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a></li>`).join('');
    $('#foot-projects').innerHTML = D.projects.items.map(p => `<li><a href="#projects">${esc(p.title)}</a></li>`).join('');
    $('#foot-word').textContent = (D.footerWord || D.name).toUpperCase();
  }

  /* ------------------------------------------------------------------ *
   * Smooth scrolling (Lenis) wired to ScrollTrigger
   * ------------------------------------------------------------------ */
  let lenis = null;
  function initScroll() {
    if (window.Lenis && !reduce) {
      lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(t => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
      lenis.stop(); // until the loader finishes
    }
    $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
      const id = a.getAttribute('href');
      if (id.length < 2) return;
      const target = $(id);
      if (!target) return;
      e.preventDefault();
      const el = target.closest('.pin-spacer') || target;
      lenis ? lenis.scrollTo(el, { duration: 1.6 }) : el.scrollIntoView({ behavior: 'smooth' });
    }));
  }

  /* ------------------------------------------------------------------ *
   * Tiny UI sounds (WebAudio, no files)
   * ------------------------------------------------------------------ */
  let soundOn = true, actx = null, lastHover = null;
  function tick(freq = 640, dur = 0.05, vol = 0.025) {
    if (!soundOn) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
      o.type = 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(actx.destination);
      o.start(t); o.stop(t + dur);
    } catch (e) { /* audio blocked — ignore */ }
  }
  function initSound() {
    const btn = $('#sound-toggle');
    btn.addEventListener('click', () => {
      soundOn = !soundOn;
      btn.setAttribute('aria-pressed', String(soundOn));
      btn.title = soundOn ? 'Mute UI sounds' : 'Unmute UI sounds';
      if (soundOn) tick(880);
    });
    document.addEventListener('pointerover', e => {
      const el = e.target.closest('a, button');
      if (el && el !== lastHover) { lastHover = el; tick(520 + Math.random() * 120, 0.035, 0.015); }
      else if (!el) lastHover = null;
    });
    document.addEventListener('click', e => { if (e.target.closest('a, button')) tick(780, 0.07, 0.03); });
  }

  /* ------------------------------------------------------------------ *
   * HERO — ScrollExpand opening (port of React Bits' <ScrollExpand />): a rounded frame with "Hello" over it
   * opens to full screen as you scroll; the scene inside it IS the first page (name, mountain, role),
   * which settles into place as the frame finishes opening.
   * ------------------------------------------------------------------ */
  const hero = {
    el: $('#hero-section'), active: true, p: 0,
    stage: $('.hero-stage'), frame: $('#hero-frame'), media: $('#hero-media'), hello: $('#hero-hello'),
    intro: $('#hero-intro'), hint: $('#scroll-hint'), head: $('.intro-head'), side: $('.intro-side')
  };
  // ScrollExpand settings (same meaning as the React props)
  const EXPAND = { startWidth: 42, startHeight: 58, startRadius: 24, endRadius: 0, mediaZoom: 1.35, scrollDistance: 1.2, holdDistance: 0.35 };

  const dust = { mx: 0, my: 0, tx: 0, ty: 0 };
  function sizeCanvas(cv, scale = 1) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2) * scale;
    const w = cv.clientWidth, h = cv.clientHeight;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }
  // pointer parallax for the mountain layers (eases toward the pointer)
  function heroParallax() {
    dust.mx += (dust.tx - dust.mx) * 0.05; dust.my += (dust.ty - dust.my) * 0.05;
    hero.stage.style.setProperty('--mx', dust.mx.toFixed(3));
  }
  window.addEventListener('pointermove', e => {
    dust.tx = (e.clientX / innerWidth - 0.5) * 2;
    dust.ty = (e.clientY / innerHeight - 0.5) * 2;
  }, { passive: true });

  // ---- Mountain intro: the range itself is a photo (assets/mountain.webp); fog and snow are drawn here
  const mtn = { fog: $('#m-fog') };
  function rng(seed) {
    return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function fogPuffs(ctx, n, R, xr, yr, rr, col, ar) {
    for (let i = 0; i < n; i++) {
      const x = xr[0] + R() * (xr[1] - xr[0]), y = yr[0] + Math.pow(R(), 0.7) * (yr[1] - yr[0]), r = rr[0] + R() * (rr[1] - rr[0]);
      const a = ar[0] + R() * (ar[1] - ar[0]);
      ctx.save(); ctx.translate(x, y); ctx.scale(2.2, 1);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = g; ctx.fillRect(-r, -r, r * 2, r * 2); ctx.restore();
    }
  }

  // Cloud bank swallowing the base of the range (drifts slowly via CSS)
  function drawFog() {
    const { ctx, w, h } = sizeCanvas(mtn.fog);
    ctx.clearRect(0, 0, w, h);
    const R = rng(5), m = w < 900;
    fogPuffs(ctx, Math.round(w / 22), R, [0, w], [h * 0.72, h * 1.02], [w * (m ? 0.05 : 0.025), w * (m ? 0.13 : 0.075)], '150,166,194', [0.06, 0.18]);
    fogPuffs(ctx, Math.round(w / 40), R, [0, w], [h * 0.8, h * 1.05], [w * 0.04, w * 0.1], '14,24,44', [0.35, 0.6]);
    fogPuffs(ctx, Math.round(w / 30), R, [0, w], [h * 0.84, h * 1.0], [w * 0.015, w * 0.04], '190,202,222', [0.08, 0.2]);
    const g = ctx.createLinearGradient(0, h * 0.86, 0, h);
    g.addColorStop(0, 'rgba(11,11,12,0)'); g.addColorStop(1, 'rgba(11,11,12,.95)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }

  // Falling snow over the intro (only animated while the intro is on screen)
  const snow = { cv: $('#m-snow'), ctx: null, w: 0, h: 0, pts: [] };
  function initSnow() {
    Object.assign(snow, sizeCanvas(snow.cv));
    snow.pts = Array.from({ length: Math.round(snow.w * snow.h / 6000) }, () => ({
      x: Math.random() * snow.w, y: Math.random() * snow.h, r: 0.4 + Math.pow(Math.random(), 2) * 1.8,
      v: 0.6 + Math.random() * 1.6, a: 0.2 + Math.random() * 0.6, ph: Math.random() * 6.28
    }));
  }
  function drawSnow() {
    const { ctx, w, h, pts } = snow;
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = '#fff'; ctx.lineCap = 'round';
    for (const p of pts) {
      p.y += p.v; p.x += -0.45 * p.v + Math.sin(p.ph + p.y * 0.012) * 0.3;
      if (p.y > h + 8) { p.y = -8; p.x = Math.random() * (w + 200); }
      if (p.x < -10) p.x += w + 20;
      ctx.globalAlpha = p.a; ctx.lineWidth = p.r;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + 0.45 * p.v * 2.5, p.y - p.v * 2.5); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // ---- Typewriter for the role line (starts when the intro fades in, resets when you scroll back up)
  const type = { tw: null, state: 'idle' };
  function startType() {
    if (type.state !== 'idle') return;
    type.state = 'typing';
    const el = $('#intro-type-text'), text = D.intro.typed, o = { n: 0 };
    type.tw = gsap.to(o, {
      n: text.length, duration: Math.max(1.2, text.length * 0.045), ease: 'none', delay: 0.25,
      onUpdate: () => { el.textContent = text.slice(0, Math.round(o.n)); },
      onComplete: () => { type.state = 'done'; }
    });
  }
  function resetType() {
    if (type.state === 'idle') return;
    if (type.tw) type.tw.kill();
    $('#intro-type-text').textContent = '';
    type.state = 'idle';
  }

  function heroRender(p) {
    hero.p = p;
    const c = EXPAND, e = smooth(p, 0, 1);
    // the frame opens from a rounded window to full screen, and the scene inside eases out of its zoom
    const w = c.startWidth + (100 - c.startWidth) * e, hgt = c.startHeight + (100 - c.startHeight) * e;
    const ix = Math.max(0, (100 - w) / 2), iy = Math.max(0, (100 - hgt) / 2), r = c.startRadius + (c.endRadius - c.startRadius) * e;
    hero.frame.style.clipPath = `inset(${iy}% ${ix}% ${iy}% ${ix}% round ${r}px)`;
    hero.media.style.transform = `scale(${c.mediaZoom + (1 - c.mediaZoom) * e})`;
    // "Hello" lifts away, the hint fades as soon as you start
    const out = smooth(p, 0.4, 0.88);
    hero.hello.style.opacity = 1 - out;
    hero.hello.style.transform = `translate3d(0, ${-28 * out}px, 0) scale(${1 + 0.06 * out})`;
    const gone = smooth(p, 0, 0.12);
    hero.hint.style.opacity = 1 - gone;
    hero.hint.style.transform = `translate3d(0, ${8 * gone}px, 0)`;
    // the first page's text arrives as the frame reaches full bleed
    const inn = smooth(p, 0.68, 1);
    [hero.head, hero.side].forEach(el => { el.style.opacity = inn; el.style.transform = `translate3d(0, ${18 * (1 - inn)}px, 0)`; });
    hero.intro.classList.toggle('is-live', inn > 0.6);
    hero.stage.style.setProperty('--hp', e.toFixed(3));            // the mountains rise into place as it opens
    if (inn > 0.25) startType(); else if (inn < 0.02) resetType();
  }

  // role lines sit just under the two-line name, whatever size the name ends up
  function placeRole() {
    const head = $('.intro-head'), side = $('.intro-side');
    side.style.top = (head.offsetTop + head.offsetHeight + Math.max(14, innerHeight * 0.025)) + 'px';
  }

  let heroVeil = null;
  function initHero() {
    drawFog(); initSnow(); placeRole(); if (document.fonts) document.fonts.ready.then(placeRole);
    // the mountain as a dither veil (js/dither-veil.js): the pointer reveals the real photo, clicks send a reveal wave
    if (window.DitherVeil) heroVeil = DitherVeil.mount($('.hero-mountains .m-photo'), {
      src: location.protocol === 'file:' && window.MOUNTAIN_DATA_URI ? window.MOUNTAIN_DATA_URI : null,
      pixelSize: 2, inkColor: '#0e1a2e', paperColor: '#dfe8f5', contrast: 1.15, brightness: 0.04, revealRadius: 200, softness: 0.6, linger: 1
    });
    if (heroVeil) heroVeil.intro();                                // the mountain dithers in inside the resting frame
    heroRender(0);
    hero.stage.addEventListener('click', e => {
      if (e.target.closest('a, button') || !heroVeil) return;
      heroVeil.burst(e.clientX, e.clientY);
    });
    // the frame opens over scrollDistance screens, then holds at full bleed for holdDistance before the page moves on
    ScrollTrigger.create({
      trigger: hero.el, start: 'top top', end: () => '+=' + Math.round(innerHeight * EXPAND.scrollDistance),
      onUpdate: s => heroRender(s.progress), invalidateOnRefresh: true
    });
    ScrollTrigger.create({ trigger: hero.el, start: 'top bottom', end: 'bottom top', onToggle: s => { hero.active = s.isActive; } });
  }

  /* ------------------------------------------------------------------ *
   * ABOUT — the story and learning as one climb up a real peak (school trailhead → two ropes → camps → summit)
   * ------------------------------------------------------------------ */
  const SVGNS = 'http://www.w3.org/2000/svg';
  function vnoise(seed, n = 256) {
    const r = rng(seed), v = Array.from({ length: n }, r);
    return x => { const i = Math.floor(x), f = x - i, a = v[((i % n) + n) % n], b = v[(((i + 1) % n) + n) % n]; return a + (b - a) * f * f * (3 - 2 * f); };
  }
  const smoothPath = pts => {                                   // Catmull-Rom → cubic Béziers
    let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      d += `C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)},${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)},${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
    }
    return d;
  };

  // faint topographic contour lines behind the whole section
  function drawTopo(svg = $('#topo'), sec = $('#about'), seed = 17) {
    const w = sec.clientWidth, h = sec.clientHeight;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const R = rng(seed), centers = seed === 17 ? [[w * 0.12, h * 0.12], [w * 0.88, h * 0.5], [w * 0.2, h * 0.86]] : [[w * 0.92, h * 0.2], [w * 0.06, h * 0.9]];
    let out = '';
    centers.forEach(([cx, cy], ci) => {
      const nz = vnoise(40 + ci);
      for (let k = 1; k <= 14; k++) {
        const r0 = k * Math.min(w, 900) * 0.035, pts = [];
        for (let a = 0; a < 64; a++) {
          const t = a / 64 * 6.2832, rr = r0 * (1 + 0.28 * (nz(Math.cos(t) * 2 + k * 0.15 + 10) - 0.5) + 0.12 * (nz(t * 3 + k) - 0.5));
          pts.push([cx + Math.cos(t) * rr * 1.5, cy + Math.sin(t) * rr]);
        }
        pts.push(pts[0], pts[1]);
        out += `<path d="${smoothPath(pts)}"/>`;
      }
    });
    svg.innerHTML = out;
  }

  // the stops of the climb: trailhead (school), the fork (two degrees at once), then one camp per story item
  function storyStops() {
    const edu = D.about.items.filter(it => it.cat === 'edu'), core = D.about.items.filter(it => it.cat === 'core'), S = D.about.story;
    const stops = [];
    if (edu[0]) stops.push({ kind: 'edu', name: S.start, short: edu[0].title, items: [edu[0]] });
    if (edu.length > 1) stops.push({ kind: 'fork', name: S.fork, short: edu.slice(1).map(it => it.title).join(' + '), items: edu.slice(1) });
    core.forEach((it, i) => stops.push({ kind: 'camp', name: S.camps[i] || 'Camp ' + (i + 1), short: it.title, items: [it] }));
    return stops;
  }

  /* The route, in fractions of the photo (x across, y down). The main rope (lime) runs trailhead → VIT → base camp →
   * up the face to the summit; the second rope (blue) runs trailhead → IIT Madras → base camp, in step with the first. */
  const ROUTE = {
    vit:   [[0.30, 0.82], [0.36, 0.785], [0.42, 0.755], [0.48, 0.72], [0.545, 0.685]],
    iitm:  [[0.30, 0.82], [0.37, 0.835], [0.45, 0.81], [0.51, 0.76], [0.545, 0.685]],
    climb: [[0.545, 0.685], [0.505, 0.63], [0.47, 0.565], [0.51, 0.505], [0.58, 0.46], [0.625, 0.405], [0.585, 0.335], [0.535, 0.26], [0.55, 0.18], [0.575, 0.11], [0.592, 0.048]],
    campAt: [0, 2, 5, 7, 10]                               // which climb points are the camps
  };
  const VBW = 1000, VBH = 623.3, P = ([x, y]) => [x * VBW, y * VBH], PEAKX = 0.592;
  const asc = { el: $('#ascent'), svg: $('#ascent-svg'), stops: [], camp: -1, main: null, rope: null, L: 0, Lr: 0, Lbase: 0, stopL: [], st: null };

  function layoutAscent() {
    asc.stops = storyStops();
    const mainPts = ROUTE.vit.concat(ROUTE.climb.slice(1)).map(P), ropePts = ROUTE.iitm.map(P);
    const dMain = smoothPath(mainPts), dRope = smoothPath(ropePts);
    const camps = ROUTE.campAt.map(k => P(ROUTE.climb[k]));
    const anchors = [P(ROUTE.vit[0]), P(ROUTE.vit[2])].concat(camps);              // where each stop sits on the main rope
    const label = (pt, txt, side, cls = '') => `<g class="camp ${cls}" transform="translate(${pt[0].toFixed(1)},${pt[1].toFixed(1)})">
        <line x1="0" y1="0" x2="0" y2="-24"/><path d="M0,-24 L14,-19 L0,-14Z"/>
        <text x="${side > 0 ? 18 : -18}" y="-13" text-anchor="${side > 0 ? 'start' : 'end'}">${esc(txt.toUpperCase())}</text></g>`;
    // the mountain: stacked contour lines (each one a slice of the surface, filled so it hides the lines behind it)
    const mobile = innerWidth < 900, N = mobile ? 30 : 44, cx = PEAKX * VBW;
    const top = VBH * 0.148, bottom = VBH * 0.98, gap = (bottom - top) / (N - 1);
    const ic = Math.round(N * 0.32), Hm = ic * gap + VBH * 0.1;           // puts the summit where the route ends
    const nzA = vnoise(5), nzB = vnoise(9), sx = i => VBW * 0.16 * (0.75 + 0.9 * i / N);
    const surf = (x, i) => {
      const amp = Hm * Math.exp(-Math.pow((i - ic) / (N * (i < ic ? 0.17 : 0.5)), 2));
      const d = (x - cx) / sx(i), side = Math.exp(-Math.pow((x - cx - sx(i) * 1.7) / (sx(i) * 0.8), 2)) * 0.35;
      const ridge = Math.exp(-d * d) + side;
      return top + i * gap - amp * ridge * (1 + 0.16 * (nzA(x / 55 + i * 0.7) - 0.5)) - 6 * (nzB(x / 18 + i * 3.1) - 0.5) * ridge;
    };
    let lines = '';
    for (let i = 0; i < N; i++) {
      const pts = [];
      for (let x = -40; x <= VBW + 40; x += 6) pts.push(`${x},${surf(x, i).toFixed(1)}`);
      lines += `<path class="ct" style="opacity:${(0.35 + 0.65 * i / N).toFixed(2)}" d="M${pts.join('L')}L${VBW + 40},${VBH + 300}L-40,${VBH + 300}Z"/>`;
    }
    asc.svg.innerHTML = `
      <defs><filter id="trail-glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter>
        <linearGradient id="ct-grad" gradientUnits="userSpaceOnUse" x1="0" y1="${(top - Hm * 0.4).toFixed(1)}" x2="0" y2="${bottom.toFixed(1)}">
          <stop offset="0" stop-color="#eef3fa"/><stop offset=".35" stop-color="#9fbbe0"/><stop offset=".7" stop-color="#3a6aa8"/><stop offset="1" stop-color="#14365f"/>
        </linearGradient></defs>
      <g class="ct-lines">${lines}</g>
      <path class="trail-base" d="${dMain}"/>
      <path class="rope-base" d="${dRope}"/>
      <path id="rope-line" class="rope-line" d="${dRope}" pathLength="1"/>
      <path id="trail-glow" class="trail-line" d="${dMain}" filter="url(#trail-glow)" opacity=".75" pathLength="1"/>
      <path id="trail-line" class="trail-line" d="${dMain}" pathLength="1"/>
      <g id="trail-camps">
        ${label(anchors[0], D.about.story.start, -1, 'edu')}
        <text class="rope-tag rope-tag-vit" x="${P(ROUTE.vit[2])[0] - 14}" y="${P(ROUTE.vit[2])[1] - 12}" text-anchor="end">VIT</text>
        <text class="rope-tag rope-tag-iitm" x="${P(ROUTE.iitm[2])[0] + 10}" y="${P(ROUTE.iitm[2])[1] + 26}">IIT MADRAS</text>
        ${camps.map((pt, i) => label(pt, D.about.story.camps[i] || '', i % 2 ? 1 : -1)).join('')}
      </g>
      <circle id="rope-climber" class="rope-climber" r="5"/>
      <circle id="climber-ring" r="13" class="climber-ring"/>
      <circle id="climber" r="5.5" class="climber"/>`;
    asc.main = $('#trail-line'); asc.rope = $('#rope-line');
    const base = $('.trail-base', asc.svg), rb = $('.rope-base', asc.svg);
    asc.L = base.getTotalLength(); asc.Lr = rb.getTotalLength();
    asc.basePath = base; asc.ropePath = rb;
    // trail length at each stop (nearest sample)
    const samples = [];
    for (let k = 0; k <= 800; k++) { const L = asc.L * k / 800, p = base.getPointAtLength(L); samples.push([L, p.x, p.y]); }
    const nearest = pt => samples.reduce((b, sm) => Math.hypot(sm[1] - pt[0], sm[2] - pt[1]) < Math.hypot(b[1] - pt[0], b[2] - pt[1]) ? sm : b)[0] / asc.L;
    asc.stopL = anchors.slice(0, asc.stops.length).map(nearest);
    asc.stopL[0] = 0; asc.stopL[asc.stopL.length - 1] = 1;
    asc.Lbase = nearest(camps[0]);
    asc.camp = -1;
    ascentRender(asc.st ? asc.st.progress : 0);
  }

  function setCamp(i) {
    if (i === asc.camp) return;
    const first = asc.camp === -1;
    asc.camp = i;
    const stop = asc.stops[i], card = $('#ascent-card');
    const fill = () => {
      const it = stop.items[0];
      if (stop.kind === 'fork') {
        $('#ac-label').textContent = `— ${stop.name} · two ropes, climbed together`;
        $('#ac-title').textContent = stop.items.map(x => x.title).join(' + ');
        $('#ac-sub').textContent = `${(it.sub || '').split(' · ')[0]} · two degrees in parallel`;
        $('#ac-text').innerHTML = stop.items.map((x, k) => `<div class="ac-rope"><i class="rope-key ${k ? 'is-iitm' : 'is-vit'}"></i><div><b>${esc(x.title)}</b><span>${esc(x.text)}</span></div></div>`).join('');
        $('#ac-tags').innerHTML = [...new Set(stop.items.flatMap(x => x.tags))].map(t => `<span class="tag">${esc(t)}</span>`).join('');
      } else {
        $('#ac-label').textContent = `— ${stop.name} · ${it.label}`;
        $('#ac-title').textContent = it.title;
        $('#ac-sub').textContent = it.sub;
        $('#ac-text').innerHTML = `<p>${esc(it.text)}</p>`;
        $('#ac-tags').innerHTML = it.tags.map(t => `<span class="tag">${esc(t)}</span>`).join('');
      }
      $('#alt-camp').textContent = stop.name;
    };
    $$('#alt-camps li').forEach((li, k) => { li.classList.toggle('is-on', k === i); li.classList.toggle('is-done', k < i); });
    // flags: trailhead flag is stop 0, camp flags are stops 2+
    $$('#trail-camps .camp').forEach((c, k) => c.classList.toggle('on', (k === 0 ? 0 : k + 1) <= i));
    asc.svg.classList.toggle('at-fork', stop.kind === 'fork');
    if (first) { fill(); return; }
    gsap.killTweensOf(card);
    gsap.to(card, { opacity: 0, y: -10, duration: 0.18, ease: 'power2.in', onComplete: () => {
      fill(); gsap.fromTo(card, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power3.out' });
    } });
  }

  function ascentRender(p) {
    if (!asc.L) return;
    const e = clamp(p * 1.06);                                 // reach the summit a little before the pin ends
    asc.main.style.strokeDashoffset = 1 - e; $('#trail-glow').style.strokeDashoffset = 1 - e;
    const pt = asc.basePath.getPointAtLength(asc.L * e);
    ['#climber', '#climber-ring'].forEach(id => { const c = $(id); c.setAttribute('cx', pt.x); c.setAttribute('cy', pt.y); });
    // the second rope keeps pace with the main one until both reach base camp
    const fr = clamp(e / asc.Lbase), rp = asc.ropePath.getPointAtLength(asc.Lr * fr), rc = $('#rope-climber');
    asc.rope.style.strokeDashoffset = 1 - fr;
    rc.setAttribute('cx', rp.x); rc.setAttribute('cy', rp.y); rc.style.opacity = e > 0.002 && fr < 1 ? 1 : 0;
    let i = 0;
    asc.stopL.forEach((L, k) => { if (e >= L - 0.01) i = k; });
    setCamp(i);
    const alts = D.about.story.alts, n = asc.stopL.length - 1;
    let alt = alts[0];
    for (let k = 0; k < n; k++) if (e >= asc.stopL[k]) alt = alts[k] + (alts[k + 1] - alts[k]) * clamp((e - asc.stopL[k]) / (asc.stopL[k + 1] - asc.stopL[k]));
    const shown = Math.round(alt / 10) * 10;
    $('#alt-val').textContent = shown >= 1000 ? shown.toLocaleString('en-IN') : shown;
    $('#alt-fill').style.transform = `scaleY(${clamp((alt - alts[0]) / (alts[n] - alts[0]))})`;
  }

  function layoutAbout() { layoutAscent(); drawTopo(); }

  function initAbout() {
    layoutAbout();
    asc.st = ScrollTrigger.create({
      trigger: asc.el, pin: true, start: 'top top', anticipatePin: 1,
      end: () => '+=' + Math.round(innerHeight * Math.max(2, asc.stops.length * 0.7)), invalidateOnRefresh: true,
      onUpdate: s => ascentRender(s.progress)
    });
    gsap.from(['.ascent-head', '.altimeter'], { opacity: 0, y: 30, duration: 0.9, stagger: 0.1, ease: 'power3.out', scrollTrigger: { trigger: asc.el, start: 'top 70%' } });
  }

  /* ------------------------------------------------------------------ *
   * TECH STACK — a real snow peak (photo, sky cut out) divided into altitude bands, one per build stage:
   * Code at the base, up to Telemetry at the summit. Scrolling first raises the peak and draws the band
   * lines bottom-up, then lights each band in turn (lime wash + a light sweep). Hover or click a band name to jump.
   * ------------------------------------------------------------------ */
  const T = D.tech.stages.length;
  const BUILD = 0.14;                                      // share of the scroll spent raising the peak
  const LEVELS = [0, 0.2, 0.38, 0.55, 0.71, 1.2];           // band boundaries as a share of base → summit
  const SP = window.SNOW_PEAK || { aspect: 2.27, peak: [0.52, 0.06], ridge: Array(101).fill(0.5), n: 0, data: '' };
  const PEAK = { x: SP.peak[0], y: SP.peak[1], base: 0.86 };   // summit + where the bands end, as fractions of the frame
  const RIDGE = SP.ridge;                                         // the peak's skyline, 101 samples across
  const bandY = f => PEAK.base - (PEAK.base - PEAK.y) * f;
  const strata = { peak: $('#peak'), stage: $('#tech-stage'), idx: -2, u: 0, build: -1, st: null, groups: [], legend: [], rv: { v: 100 }, on: false };

  /* ---- the peak made of snow: ~11k dots (decoded once). A dot "falls" into place the moment its band is uncovered;
   * dots above the uncovered line stay as a faint ghost of the mountain. The active band's dots glow lime. */
  const snowPeak = { cv: $('#peak-dots'), ctx: null, w: 0, h: 0, dots: null, born: null, seed: null, sprites: null };
  function decodeSnow() {
    const bin = atob(SP.data), n = SP.n, dots = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const o = i * 5;
      dots[i * 3] = (bin.charCodeAt(o) | bin.charCodeAt(o + 1) << 8) / 65535;
      dots[i * 3 + 1] = (bin.charCodeAt(o + 2) | bin.charCodeAt(o + 3) << 8) / 65535;
      dots[i * 3 + 2] = bin.charCodeAt(o + 4);
    }
    snowPeak.dots = dots; snowPeak.born = new Float32Array(n); snowPeak.seed = new Float32Array(n);
    const r = rng(91); for (let i = 0; i < n; i++) snowPeak.seed[i] = r();
  }
  function dotSprite(rgb) {
    const c = document.createElement('canvas'), s = 32; c.width = c.height = s;
    const g = c.getContext('2d'), gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(0.45, `rgba(${rgb},.9)`); gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, s, s); return c;
  }
  function sizeSnow() {
    if (!snowPeak.dots && SP.n) decodeSnow();
    const s = sizeCanvas(snowPeak.cv); snowPeak.ctx = s.ctx; snowPeak.w = s.w; snowPeak.h = s.h;
    if (!snowPeak.sprites) snowPeak.sprites = { white: dotSprite('236,242,250'), lime: dotSprite('212,245,60'), ghost: dotSprite('140,170,215') };
  }
  function drawSnowPeak(time) {
    const { ctx, w, h, dots } = snowPeak;
    if (!ctx || !dots) return;
    ctx.clearRect(0, 0, w, h);
    const n = SP.n, line = strata.rv.v / 100 - 0.03, act = strata.idx;
    const aTop = act >= 0 ? Math.max(0, bandY(LEVELS[act + 1])) : 2, aBot = act >= 0 ? bandY(LEVELS[act]) : -1;
    const k = w / 1000, S = snowPeak.sprites;
    for (let i = 0; i < n; i++) {
      const x = dots[i * 3], y = dots[i * 3 + 1], b = dots[i * 3 + 2], sd = snowPeak.seed[i];
      const r = (0.5 + b * 0.14) * k;
      if (y < line) {                                    // still hidden: a faint ghost of the mountain
        snowPeak.born[i] = 0;
        if (b > 2 && sd < 0.75) { ctx.globalAlpha = 0.1 + b * 0.014; ctx.drawImage(S.ghost, x * w - r, y * h - r, r * 2, r * 2); }
        continue;
      }
      if (!snowPeak.born[i]) snowPeak.born[i] = time + sd * 0.5;  // just uncovered: let it fall in, staggered
      const age = (time - snowPeak.born[i]) / 1.1;
      if (age < 0) continue;
      const q = Math.min(1, age), fall = (1 - q) * (1 - q);
      const px = x * w + Math.sin(sd * 40 + time) * 14 * fall, py = y * h - fall * (60 + sd * 160);
      const tw = 0.82 + 0.18 * Math.sin(time * (1.2 + sd * 2) + sd * 50);
      const inAct = y >= aTop && y <= aBot;
      ctx.globalAlpha = (0.28 + b * 0.075) * q * tw;
      ctx.drawImage(inAct && b > 2 ? S.lime : S.white, px - r, py - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
  }

  function layoutStrata() {
    sizeSnow();
    const bands = $('#peak-bands'), leg = $('#peak-legend');
    if (!bands.children.length) {
      // clip the bands to the mountain's skyline (a CSS mask from the image fails when the page is opened as a local file)
      const poly = RIDGE.map((y, k) => `${k}% ${(y * 100 + 0.4).toFixed(2)}%`).join(',');
      bands.style.clipPath = `polygon(${poly},100% 100%,0% 100%)`;
      bands.innerHTML = D.tech.stages.map((st, i) => {
        const top = Math.max(0, bandY(LEVELS[i + 1])), bot = bandY(LEVELS[i]);
        return `<div class="band" data-i="${i}" style="top:${(top * 100).toFixed(2)}%;height:${((bot - top) * 100).toFixed(2)}%"><i class="band-line"></i></div>`;
      }).join('');
      leg.innerHTML = D.tech.stages.map((st, i) => `
        <button class="legend" data-i="${i}" type="button"><i class="leader"></i><span class="lg-layer">L${pad(i + 1)} · ${esc((st.layer || '').toUpperCase())}</span><b class="lg-name">${esc(st.name)}</b></button>`).join('');
      strata.groups = $$('.band', bands);
      strata.legend = $$('.legend', leg);
      [...strata.groups, ...strata.legend].forEach(el => {
        el.addEventListener('click', () => goStage(+el.dataset.i));
        el.addEventListener('pointerenter', () => { strata.groups[+el.dataset.i].classList.add('peek'); strata.legend[+el.dataset.i].classList.add('peek'); });
        el.addEventListener('pointerleave', () => $$('.peek', strata.stage).forEach(n => n.classList.remove('peek')));
      });
    }
    // place each band name level with its band; the leader runs from the right-hand slope to the name
    // offset* ignore the rise-in transform, so the names line up with where the peak comes to rest
    const pk = strata.peak, sr = { width: strata.stage.clientWidth }, mobile = sr.width < 900;
    const pr = { left: pk.offsetLeft, top: pk.offsetTop, width: pk.offsetWidth, height: pk.offsetHeight };
    const legX = sr.width - (mobile ? 16 : Math.max(150, sr.width * 0.12));
    strata.legend.forEach((el, i) => {
      const yf = i === T - 1 ? (PEAK.y + bandY(LEVELS[i])) / 2 + 0.03 : (bandY(LEVELS[i]) + bandY(LEVELS[i + 1])) / 2;
      let k = Math.round(PEAK.x * 100); while (k < 100 && RIDGE[k] < yf) k++;
      const slope = pr.left + pr.width * (k / 100) + 8, y = pr.top + pr.height * yf;
      el.style.top = y + 'px';
      el.style.left = legX + 'px';
      el.style.setProperty('--lead', Math.max(0, legX - slope - 14) + 'px');
    });
    strata.build = -1; strata.idx = -2; strata.reveal = null;
    techRender(strata.u);
  }

  function goStage(k) {
    if (!strata.st) return;
    const top = strata.st.start + (strata.st.end - strata.st.start) * (BUILD + (k + 0.5) * (1 - BUILD) / T);
    lenis ? lenis.scrollTo(top, { duration: 1.2 }) : window.scrollTo({ top, behavior: 'smooth' });
  }

  // how much of the photo is uncovered, as the % from the top where the visible part starts
  const revealTop = k => k >= T - 1 ? -6 : bandY(LEVELS[k + 1]) * 100;
  function setReveal(pct, instant) {
    if (strata.reveal === pct) return;
    strata.reveal = pct;
    gsap.to(strata.rv, { v: pct, duration: instant ? 0 : 1.1, ease: 'power3.inOut', overwrite: true });
  }
  function techRender(p) {
    strata.u = p;
    const b = clamp(p / BUILD);
    if (b !== strata.build) {
      strata.build = b;
      // the foot of the peak fades in, then the Code band (and only that band) rises into view
      strata.peak.style.setProperty('--rise', smooth(b, 0, 0.35).toFixed(3));
      if (p < BUILD) setReveal(+(100 - (100 - revealTop(0)) * smooth(b, 0.15, 1)).toFixed(2), true);
      strata.stage.classList.toggle('strata-built', b >= 1);
    }
    const act = p < BUILD ? -1 : clamp(Math.floor((p - BUILD) / ((1 - BUILD) / T)), 0, T - 1);
    if (act !== strata.idx) setStage(act);
  }
  function setStage(i) {
    strata.idx = i;
    strata.peak.classList.toggle('has-active', i >= 0);
    strata.peak.classList.toggle('at-summit', i === T - 1);
    const shown = Math.max(i, 0);
    [strata.groups, strata.legend].forEach(list => list.forEach((el, k) => {
      el.classList.toggle('is-active', k === i); el.classList.toggle('is-past', i >= 0 && k < i);
      el.classList.toggle('is-shown', k <= shown);                       // bands above the current stage stay hidden
    }));
    if (i >= 0) setReveal(revealTop(i));
    const k = Math.max(i, 0), st = D.tech.stages[k], panel = $('#tech-panel');
    $('#tech-count').textContent = `${pad(k + 1)} / ${pad(T)}`;
    $('#tech-stage-name').textContent = i < 0 ? 'Scroll ↓ — laying the foundations' : `Layer ${pad(k + 1)} / ${st.name}`;
    gsap.killTweensOf(panel);
    if (i < 0) { gsap.to(panel, { opacity: 0, y: 10, duration: 0.25 }); return; }
    tick(220 + k * 90, 0.14, 0.035);
    gsap.to(panel, { opacity: 0, y: 8, duration: 0.15, onComplete: () => {
      $('#tp-num').textContent = `Layer ${pad(k + 1)} · ${st.layer || ''}`;
      $('#tp-name').textContent = st.name;
      $('#tp-tools').innerHTML = st.tools.map(t => `<span class="tag">${esc(t)}</span>`).join('');
      $('#tp-text').textContent = st.text;
      gsap.to(panel, { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out' });
    } });
  }

  function initTech() {
    strata.st = ScrollTrigger.create({ trigger: '#tech-stack', start: 'top top', end: 'bottom bottom', onUpdate: s => techRender(s.progress) });
    ScrollTrigger.create({ trigger: '#tech-stack', start: 'top bottom', end: 'bottom top', onToggle: s => { strata.on = s.isActive; } });
    layoutStrata();
    gsap.from('.tech-head', { opacity: 0, y: 44, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: '#tech-stack', start: 'top 55%' } });
  }

  /* ------------------------------------------------------------------ *
   * CERTIFICATES — the two looping rows fade up as the section scrolls in
   * ------------------------------------------------------------------ */
  function initSummits() {
    ScrollTrigger.create({ trigger: '#summits', start: 'top 75%', once: true, onEnter: () => $('#summits').classList.add('is-in') });
    const cards = $$('#ring .summit-card'), n = cards.length, box = $('#cert-ring');
    if (!n) return;
    const ring = { angle: 0, target: null, paused: false, visible: false, step: 360 / n };
    const narrow = () => box.clientWidth < 600;
    const radius = () => narrow() ? box.clientWidth * 0.62 : Math.max(260, Math.min(520, box.clientWidth * 0.34));
    const front = () => ((Math.round(-ring.angle / ring.step) % n) + n) % n;
    const go = d => { ring.target = (ring.target ?? ring.angle) + d * -ring.step; };
    $('#ring-prev').addEventListener('click', () => go(-1));
    $('#ring-next').addEventListener('click', () => go(1));
    box.addEventListener('pointerenter', () => { ring.paused = true; });
    box.addEventListener('pointerleave', () => { ring.paused = false; });
    ScrollTrigger.create({ trigger: box, start: 'top bottom', end: 'bottom top', onToggle: s => { ring.visible = s.isActive; } });
    let last = -1;
    const render = () => {
      const R = radius();
      cards.forEach((c, i) => {
        const a = (i * ring.step + ring.angle) * Math.PI / 180, z = Math.cos(a);      // z: 1 = facing you, -1 = at the back
        // cards travel round an ellipse and only turn partly toward the centre, so all of them stay readable
        c.style.transform = `translate(-50%, -50%) translate3d(${(Math.sin(a) * R * 1.15).toFixed(1)}px, 0, ${((z - 1) * R * 0.75).toFixed(1)}px) rotateY(${(Math.sin(a) * 32).toFixed(2)}deg)`;
        // on phones only the front card stays visible; the others fade as they turn away
        c.style.opacity = (narrow() ? Math.pow(Math.max(0, z), 6) : 0.3 + 0.7 * Math.max(0, (z + 0.6) / 1.6)).toFixed(3);
        c.style.filter = z > 0.9 ? 'none' : `brightness(${(0.55 + 0.45 * Math.max(0, z)).toFixed(2)})`;
        c.style.zIndex = Math.round(z * 100) + 100;
        c.style.pointerEvents = z > 0.6 ? 'auto' : 'none';
        c.classList.toggle('is-front', z > 0.92);
      });
      const f = front();
      if (f !== last) { last = f; $('#ring-count').textContent = `${pad(f + 1)} / ${pad(n)}`; }
    };
    gsap.ticker.add((t, dt) => {
      if (!ring.visible) return;
      if (ring.target !== null) {                              // a button press: turn to the next card
        ring.angle += (ring.target - ring.angle) * 0.12;
        if (Math.abs(ring.target - ring.angle) < 0.05) { ring.angle = ring.target; ring.target = null; }
      } else if (!ring.paused && !reduce) {
        if (narrow()) {                                        // phones: rest on each card, then turn to the next
          ring.wait = (ring.wait || 0) + dt;
          if (ring.wait > 3200) { ring.wait = 0; ring.angle = Math.round(ring.angle / ring.step) * ring.step; go(1); }
        } else ring.angle -= Math.min(dt, 50) * 0.006;         // wider screens: slow, continuous turn
      }
      render();
    });
    render();
  }

  /* ------------------------------------------------------------------ *
   * PROJECTS — five summits: case-study cards, each with its own contour peak, that stick and stack as you scroll;
   * the card underneath shrinks back and dims (desktop). On phones they simply fade up one after another.
   * ------------------------------------------------------------------ */
  /* Projects: one full-screen sphere of summit tiles (js/infinite-menu.js). The project in front fills the overlay:
   * summit + title + category on the left, description + stack + key result on the right, a focus frame around the
   * tile and an "Inspect architecture" link underneath. Arrows / ← → keys step between projects. */
  function initProjectSphere() {
    const root = $('#proj-menu');
    if (!window.InfiniteMenu || !root || root.dataset.ready) return;
    root.dataset.ready = '1';
    const list = D.projects.items, n = list.length;
    const show = i => {
      const p = list[i], m = p.mock || {}, [field, date] = String(p.cat).split(' · ');
      $('#pm-summit').textContent = `Summit ${pad(i + 1)} / ${pad(n)} · ${(1800 + i * 950).toLocaleString('en-IN')} m`;
      $('#pm-title').textContent = p.title;
      $('#pm-cat').textContent = [field, date].filter(Boolean).join(' · ');
      $('#pm-desc').textContent = p.desc;
      $('#pm-tags').innerHTML = p.tags.map(t => `<span>${esc(t)}</span>`).join('');
      $('#pm-stat').textContent = m.stat || '';
      $('#pm-stat-label').textContent = m.statLabel || '';
      const open = $('#pm-open');
      open.href = p.live || p.more || '#';
      open.querySelector('span').textContent = p.live ? 'Visit project' : (p.moreLabel || 'Read more');
      $('#pm-count').textContent = `${pad(i + 1)} / ${pad(n)}`;
    };
    show(0);
    const items = list.map((p, i) => ({ canvas: projectTile(i, p), title: p.title, description: p.desc, link: p.live || p.more }));
    const menu = InfiniteMenu.create(root, {
      items, count: 48, tileSize: 0.66, roundness: 0.18, zoom: 1.3, pullBack: 1, stretch: 0.6, inertia: 0.6, autoplay: 4,
      grayscale: true, dim: 0.55, intro: true, showInfo: false, theme: 'dark', accentColor: '#d4f53c',
      touchAction: innerWidth < 900 ? 'pan-y' : 'none',
      onActiveChange: (item, i) => { show(i); tick(360 + i * 60, 0.08, 0.02); },
      onItemClick: (item, i) => { const url = list[i].live || list[i].more; if (url) window.open(url, '_blank', 'noopener'); }
    });
    if (!menu) { root.classList.add('no-gl'); return; }                    // no WebGL2: the overlay still shows project 01
    $('#pm-prev').addEventListener('click', () => menu.step(-1));
    $('#pm-next').addEventListener('click', () => menu.step(1));
  }

  function initProjects() {
    // tiles use the site fonts, so build the sphere once they have loaded
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(initProjectSphere); else initProjectSphere();
    setTimeout(initProjectSphere, 2500);
    gsap.from(['.pm-head > *', '.pm-nav', '.pm-hint'], { opacity: 0, y: 24, duration: 0.9, stagger: 0.08, ease: 'power3.out', scrollTrigger: { trigger: '#projects', start: 'top 70%' } });
  }

  /* ------------------------------------------------------------------ *
   * CONTACT + FOOTER
   * ------------------------------------------------------------------ */
  function initContact() {
    ScrollTrigger.create({ trigger: '#contact', start: 'top 60%', once: true, onEnter: () => $('#contact').classList.add('is-in') });
    if (reduce) $('#contact').classList.add('is-in');
    gsap.from('.contact-title em', {
      yPercent: 110, duration: 1, stagger: 0.12, ease: 'power4.out',
      scrollTrigger: { trigger: '#contact', start: 'top 65%' }
    });
    gsap.from(['.contact-blurb', '.signal', '.contact-card'], {
      opacity: 0, y: 40, duration: 0.9, stagger: 0.12, ease: 'power3.out',
      scrollTrigger: { trigger: '#contact', start: 'top 60%' }
    });

    const copy = $('#copy-email');
    copy.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(D.email); }
      catch (e) {
        const t = document.createElement('textarea'); t.value = D.email; document.body.appendChild(t); t.select();
        try { document.execCommand('copy'); } catch (_) { /* ignore */ } t.remove();
      }
      copy.textContent = 'Copied!';
      setTimeout(() => { copy.textContent = 'Copy Email'; }, 1600);
    });

    const form = $('#contact-form'), note = $('#form-note');
    form.addEventListener('submit', e => {
      e.preventDefault();
      const f = new FormData(form);
      const name = (f.get('name') || '').trim(), email = (f.get('email') || '').trim(), msg = (f.get('message') || '').trim();
      if (!name || !email || !msg) { note.textContent = 'Please fill in all three fields.'; return; }
      if (!/^\S+@\S+\.\S+$/.test(email)) { note.textContent = 'That email address looks off.'; return; }
      const subject = encodeURIComponent(`Portfolio message from ${name}`);
      const body = encodeURIComponent(`${msg}\n\n— ${name} (${email})`);
      window.location.href = `mailto:${D.email}?subject=${subject}&body=${body}`;
      note.textContent = 'Opening your email app…';
      $('#contact').classList.remove('is-signed'); void $('#contact').offsetWidth;
      $('#contact').classList.add('is-signed');              // the beacon sends out a burst
      form.reset();
    });
  }

  function fitFooter() {
    const word = $('#foot-word'), box = $('.foot-giant');
    word.style.letterSpacing = '-0.01em';
    fitText(word, innerWidth * 0.97, 100, innerWidth * 0.4);
    box.style.height = Math.round(parseFloat(word.style.fontSize) * 0.86) + 'px';
  }

  /* ------------------------------------------------------------------ *
   * Loader + intro choreography
   * ------------------------------------------------------------------ */
  function playIntro() {
    const t = gsap.timeline({
      delay: 0.1,
      onComplete: () => { $('#loader').remove(); if (lenis) lenis.start(); }
    });
    gsap.set('#navbar', { y: -24 });
    t.to('.loader-bar', { scaleX: 1, duration: reduce ? 0.2 : 1, ease: 'power2.inOut' })
     .to('#loader', { yPercent: -100, duration: reduce ? 0.2 : 0.9, ease: 'power4.inOut' }, '+=0.1')
     .to('#navbar', { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out' }, '-=0.4')
     .from('#hero-frame', { opacity: 0, scale: 0.92, duration: 1.1, ease: 'power3.out' }, '-=0.6')
     .from('#hero-hello span', { yPercent: 60, opacity: 0, duration: 0.9, ease: 'power4.out' }, '-=0.8')
     .from('#scroll-hint', { opacity: 0, duration: 0.6 }, '-=0.4');
  }

  /* ------------------------------------------------------------------ *
   * Boot
   * ------------------------------------------------------------------ */
  // Count the stats up the first time they scroll into view
  function initStats() {
    $$('.stat b').forEach(el => {
      const end = +el.dataset.v, p = +el.dataset.pad, suf = el.dataset.suf || '', o = { v: 0 };
      gsap.to(o, {
        v: end, duration: 1.6, ease: 'power2.out',
        scrollTrigger: { trigger: el, start: 'top 88%', once: true },
        onUpdate: () => { el.textContent = fmtStat(o.v, p, suf); }
      });
    });
  }

  // Highlight the nav link for the section currently on screen
  const SPY = [['#hero-section', '#hero-section'], ['#about', '#about'], ['#tech-stack', '#tech-stack'],
               ['#certificates', '#tech-stack'], ['#projects', '#projects'], ['#contact', '#contact']];
  const navLinks = $$('.nav-links a');
  let spyFrame = 0, spyCur = '';
  function updateSpy() {
    let cur = '';
    for (const [sel, link] of SPY) {
      const el = $(sel);
      if (!el) continue;
      if ((el.closest('.pin-spacer') || el).getBoundingClientRect().top <= innerHeight * 0.45) cur = link;
    }
    if (cur === spyCur) return;
    spyCur = cur;
    navLinks.forEach(a => a.classList.toggle('is-current', a.getAttribute('href') === cur));
  }

  renderStatic();
  initScroll();
  initSound();
  initHero();
  initAbout();
  initStats();
  initTech();
  initSummits();
  initProjects();
  initContact();
  fitFooter();
  playIntro();

  // main render loop (only paints what is on screen)
  gsap.ticker.add((time, dtMs) => {
    if (hero.active) { heroParallax(); drawSnow(); }
    if (strata.on) drawSnowPeak(time);
    if (++spyFrame % 8 === 0) updateSpy();
    // safety net: a viewport size change that fires no event at all still gets re-measured
    if (spyFrame % 24 === 0 && (innerWidth !== lastW || innerHeight !== lastH)) scheduleRelayout();
  });

  // re-measure once fonts arrive (text widths change)
  const refit = () => {
    fitFooter();
    layoutStrata();
  };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { refit(); layoutAbout(); ScrollTrigger.refresh(); });
  window.addEventListener('load', () => ScrollTrigger.refresh());

  /* Re-layout whenever the viewport size changes, however it changes. The pinned projects section is frozen to
   * pixel sizes by ScrollTrigger, so it must be re-measured after ANY size change — not only after a 'resize'
   * event (DevTools docking, fullscreen and zoom changes don't always fire one). A hidden full-screen probe +
   * ResizeObserver reports the true viewport size; visualViewport and window resize are kept as extra triggers. */
  let rz, lastW = innerWidth, lastH = innerHeight;
  const coarse = matchMedia('(pointer: coarse)');
  function relayout() {
    lastW = innerWidth; lastH = innerHeight;
    drawFog(); initSnow(); placeRole();
    refit();
    layoutAbout();
    ScrollTrigger.refresh();
  }
  function scheduleRelayout() {
    clearTimeout(rz);
    rz = setTimeout(() => {
      const dw = Math.abs(innerWidth - lastW), dh = Math.abs(innerHeight - lastH);
      if (!dw && !dh) return;                                   // nothing actually changed
      if (coarse.matches && !dw && dh < 160) return;            // phone address bar sliding in/out — not a real resize
      relayout();
    }, 200);
  }
  const probe = document.createElement('div');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText = 'position:fixed;inset:0;visibility:hidden;pointer-events:none;z-index:-1';
  document.body.appendChild(probe);
  if ('ResizeObserver' in window) new ResizeObserver(scheduleRelayout).observe(probe);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', scheduleRelayout);
  window.addEventListener('resize', scheduleRelayout);
  window.addEventListener('orientationchange', scheduleRelayout);
})();
