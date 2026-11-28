/* Фон: чёрно-белое цветочное поле, которое медленно уходит к горизонту.
   Камера плывёт вперёд над полем; цветы, к которым подносят курсор или палец, отклоняются в стороны.
   Один canvas за всеми страницами. При «уменьшить движение» поле рисуется один раз и стоит. */
(() => {
  'use strict';

  /* мир: камера на высоте CAM_H смотрит к горизонту, цветы стоят на земле на глубине z */
  const NEAR = 0.6;
  const FAR = 42;
  const CAM_H = 1;
  const SPEED = 0.9;                // единиц глубины в секунду — поле идёт «потихоньку»
  const COUNT_PER_PX = 1 / 420;     // плотность: сколько растений на пиксель экрана
  const MAX_ITEMS = 1800;
  const GRASS_SHARE = 0.38;
  const HORIZON = 0.47;             // доля высоты экрана, где проходит горизонт
  const FRAME_MS = 33;
  const SKY_STARS = 70;
  const NEAR_FADE = 3;              // ближние растения растворяются, чтобы не заслонять текст

  /* отклонение от курсора */
  const PUSH_RADIUS = 150;          // пикселей вокруг указателя
  const PUSH_EASE = 0.16;           // как быстро цветок отклоняется
  const RETURN_EASE = 0.05;         // как медленно выпрямляется

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = document.createElement('canvas');
  canvas.className = 'sky';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  const ctx = canvas.getContext('2d');

  let W = 0;
  let H = 0;
  let focal = 1;
  let horizonY = 0;
  let spread = 1;
  let items = [];
  let stars = [];
  let sprites = [];
  let last = 0;
  let prevT = 0;
  let raf = 0;
  const pointer = { x: 0, y: 0, active: false };

  /* ---------- спрайты цветков (белые, серые; рисуются один раз) ---------- */
  const SPRITE = 96;
  function sprite(draw) {
    const c = document.createElement('canvas');
    c.width = SPRITE;
    c.height = SPRITE;
    const g = c.getContext('2d');
    g.translate(SPRITE / 2, SPRITE / 2);
    draw(g);
    return c;
  }
  function petals(g, n, len, wid, fill, rot = 0) {
    g.fillStyle = fill;
    for (let i = 0; i < n; i++) {
      g.save();
      g.rotate(rot + (i / n) * Math.PI * 2);
      g.beginPath();
      g.ellipse(0, -len / 2, wid, len / 2, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  }
  function dot(g, x, y, r, fill) { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  function makeSprites() {
    sprites = [
      sprite((g) => { petals(g, 12, 40, 6.5, '#F4F4F4'); dot(g, 0, 0, 9, '#5A5A5A'); dot(g, -2, -2, 4, '#8C8C8C'); }),          // ромашка
      sprite((g) => { petals(g, 6, 34, 13, '#D9D9D9'); petals(g, 6, 24, 9, '#F7F7F7', Math.PI / 6); dot(g, 0, 0, 7, '#3C3C3C'); }), // мак
      sprite((g) => { dot(g, 0, 0, 30, '#BDBDBD'); dot(g, -4, -4, 22, '#E2E2E2'); dot(g, -6, -7, 12, '#FFFFFF'); }),              // шарик-одуванчик
      sprite((g) => { petals(g, 5, 30, 10, '#FFFFFF'); dot(g, 0, 0, 6, '#7A7A7A'); }),                                            // простой цветок
      sprite((g) => { dot(g, -14, 6, 11, '#EDEDED'); dot(g, 12, 8, 9, '#CFCFCF'); dot(g, 0, -12, 12, '#FAFAFA'); dot(g, 2, 4, 5, '#6E6E6E'); }), // полевые
    ];
  }

  /* ---------- поле ---------- */
  function spawn(z) {
    const grass = Math.random() < GRASS_SHARE;
    return {
      grass,
      x: (Math.random() * 2 - 1) * spread * z,
      z,
      h: grass ? 0.14 + Math.random() * 0.2 : 0.24 + Math.random() * 0.34,
      size: 0.045 + Math.random() * 0.06,
      kind: Math.floor(Math.random() * sprites.length),
      tone: 0.55 + Math.random() * 0.45,
      seed: Math.random() * Math.PI * 2,
      bend: 0,
    };
  }
  function populate() {
    const n = Math.min(MAX_ITEMS, Math.round(W * H * COUNT_PER_PX));
    items = Array.from({ length: n }, () => spawn(NEAR + Math.random() * (FAR - NEAR)));
    stars = Array.from({ length: SKY_STARS }, () => ({ x: Math.random(), y: Math.random() * 0.92, r: 0.4 + Math.random() * 0.9, a: 0.2 + Math.random() * 0.5, ph: Math.random() * 6.3 }));
  }

  function resize() {
    const w = window.innerWidth;
    const h = Math.max(window.innerHeight, document.documentElement.clientHeight);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const regen = w !== W || Math.abs(h - H) > 140;
    W = w;
    H = h;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    focal = Math.max(H, W * 0.75) * 0.9;
    horizonY = H * HORIZON;
    spread = (W / 2 / focal) * 1.15;
    if (regen || !items.length) populate();
    draw(performance.now(), 0);
  }

  function paintBackdrop(t, still) {
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
    sky.addColorStop(0, '#030303');
    sky.addColorStop(0.7, '#141414');
    sky.addColorStop(1, '#3A3A3A');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, horizonY + 1);
    for (const s of stars) {
      ctx.globalAlpha = s.a * (still ? 1 : 0.65 + 0.35 * Math.sin(t / 900 + s.ph));
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(s.x * W, s.y * horizonY, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    const ground = ctx.createLinearGradient(0, horizonY, 0, H);
    ground.addColorStop(0, '#3A3A3A');
    ground.addColorStop(0.12, '#1E1E1E');
    ground.addColorStop(1, '#070707');
    ctx.fillStyle = ground;
    ctx.fillRect(0, horizonY, W, H - horizonY);
    const haze = ctx.createLinearGradient(0, horizonY - 60, 0, horizonY + 40);
    haze.addColorStop(0, 'rgba(120,120,120,0)');
    haze.addColorStop(0.6, 'rgba(150,150,150,.22)');
    haze.addColorStop(1, 'rgba(120,120,120,0)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, horizonY - 60, W, 100);
  }

  /** Отклонение: цветок у курсора наклоняется прочь от него, потом медленно выпрямляется. */
  function updateBend(it, headX, headY, scale) {
    let target = 0;
    if (pointer.active) {
      const dx = headX - pointer.x;
      const dy = headY - pointer.y;
      const radius = PUSH_RADIUS + scale * 0.6;
      const d = Math.hypot(dx, dy);
      if (d < radius) target = Math.sign(dx || 1) * Math.pow(1 - d / radius, 1.4);
    }
    it.bend += (target - it.bend) * (Math.abs(target) > Math.abs(it.bend) ? PUSH_EASE : RETURN_EASE);
  }

  function drawItem(it, t, still) {
    const k = focal / it.z;
    const baseX = W / 2 + it.x * k;
    const baseY = horizonY + CAM_H * k;
    const stemPx = it.h * k;
    const headPx = it.size * k;
    if (baseX < -stemPx - headPx || baseX > W + stemPx + headPx) return;
    const depth = (it.z - NEAR) / (FAR - NEAR);
    const fog = Math.pow(1 - depth, 0.85) * Math.min(1, (it.z - NEAR) / NEAR_FADE);
    const sway = still ? 0 : Math.sin(t / 1400 + it.seed + it.z * 0.3) * 0.08;
    if (!still) updateBend(it, baseX, baseY - stemPx, stemPx);
    const lean = sway + it.bend * 0.9;
    const tipX = baseX + lean * stemPx;
    const tipY = baseY - stemPx * (1 - Math.abs(it.bend) * 0.22);

    ctx.globalAlpha = fog * it.tone;
    ctx.strokeStyle = it.grass ? '#5C5C5C' : '#808080';
    ctx.lineWidth = Math.max(0.5, (it.grass ? 0.014 : 0.012) * k);
    ctx.beginPath();
    ctx.moveTo(baseX, baseY);
    ctx.quadraticCurveTo(baseX, baseY - stemPx * 0.55, tipX, tipY);
    if (it.grass) {
      ctx.moveTo(baseX + 0.02 * k, baseY);
      ctx.quadraticCurveTo(baseX + 0.03 * k, baseY - stemPx * 0.4, tipX + (0.08 + lean * 0.5) * k, tipY + stemPx * 0.25);
    }
    ctx.stroke();
    if (it.grass || headPx < 0.8) return;
    ctx.globalAlpha = fog * (0.55 + it.tone * 0.45);
    ctx.drawImage(sprites[it.kind], tipX - headPx, tipY - headPx, headPx * 2, headPx * 2);
  }

  function draw(t, dt) {
    const still = reduce.matches;
    if (!still && dt > 0) {
      const step = SPEED * Math.min(dt, 100) / 1000;
      items.forEach((it, i) => {
        it.z -= step;
        const k = focal / it.z;
        const headTop = horizonY + (CAM_H - it.h) * k - it.size * k;
        if (it.z <= NEAR || headTop > H + 10) items[i] = spawn(FAR - Math.random() * 2);
      });
    }
    paintBackdrop(t, still);
    items.sort((a, b) => b.z - a.z);
    for (const it of items) drawItem(it, t, still);
    ctx.globalAlpha = 1;
  }

  function loop(t) {
    raf = requestAnimationFrame(loop);
    if (t - last < FRAME_MS) return;
    const dt = prevT ? t - prevT : 0;
    prevT = t;
    last = t;
    draw(t, dt);
  }
  function start() {
    cancelAnimationFrame(raf);
    prevT = 0;
    if (reduce.matches || document.hidden) { draw(performance.now(), 0); return; }
    raf = requestAnimationFrame(loop);
  }

  window.addEventListener('pointermove', (ev) => { pointer.x = ev.clientX; pointer.y = ev.clientY; pointer.active = true; }, { passive: true });
  window.addEventListener('pointerdown', (ev) => { pointer.x = ev.clientX; pointer.y = ev.clientY; pointer.active = true; }, { passive: true });
  const release = (ev) => { if (ev.pointerType !== 'mouse') pointer.active = false; };
  window.addEventListener('pointerup', release, { passive: true });
  window.addEventListener('pointercancel', release, { passive: true });
  document.addEventListener('mouseleave', () => { pointer.active = false; });
  window.addEventListener('blur', () => { pointer.active = false; });
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancelAnimationFrame(raf); else start(); });
  if (reduce.addEventListener) reduce.addEventListener('change', start);

  makeSprites();
  resize();
  start();
})();
