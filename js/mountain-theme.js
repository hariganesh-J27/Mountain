/* MOUNTAIN THEME — site-wide falling snow (see css/mountain-theme.css). */
(() => {
  if (!document.body.classList.contains('theme-mountain')) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const cv = document.createElement('canvas');
  cv.id = 'site-snow';
  cv.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d');
  const hero = document.getElementById('hero-section');
  let w = 0, h = 0, pts = [];

  function size() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    pts = Array.from({ length: Math.round(w * h / 9000) }, () => ({
      x: Math.random() * w, y: Math.random() * h, r: 0.4 + Math.pow(Math.random(), 2) * 1.6,
      v: 0.5 + Math.random() * 1.3, a: 0.15 + Math.random() * 0.45, ph: Math.random() * 6.28
    }));
  }
  size();
  addEventListener('resize', size);

  function frame() {
    requestAnimationFrame(frame);
    // the first page has its own snow; only take over once it has mostly scrolled away
    const inHero = hero && hero.getBoundingClientRect().bottom > h * 0.5;
    cv.style.opacity = inHero ? '0' : '1';
    if (inHero || document.hidden) return;
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = '#dfe6f0'; ctx.lineCap = 'round';
    for (const p of pts) {
      p.y += p.v; p.x += -0.4 * p.v + Math.sin(p.ph + p.y * 0.012) * 0.3;
      if (p.y > h + 8) { p.y = -8; p.x = Math.random() * (w + 200); }
      if (p.x < -10) p.x += w + 20;
      ctx.globalAlpha = p.a; ctx.lineWidth = p.r;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.v, p.y - p.v * 2.5); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  frame();
})();
