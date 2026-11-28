/* Фон: густое чёрно-белое поле простых ромашек, которое медленно уходит к горизонту.
   Камера плывёт вперёд над полем; цветы, к которым подносят курсор или палец, отклоняются в стороны.
   Один canvas за всеми страницами. При «уменьшить движение» поле рисуется один раз и стоит.

   Производительность: цветки заранее отрисованы в нескольких размерах (как мип-карты), фон кэшируется,
   у далёких цветков не рисуются стебли, сортировка по глубине — только когда вырос новый цветок.
   На главной поле идёт с частотой экрана, за внутренними страницами (где оно приглушено) — ~20 кадров;
   пока страницу листают, поле замирает, чтобы прокрутка и размытые панели не подтормаживали. */
(() => {
  'use strict';

  /* мир: камера на высоте CAM_H смотрит к горизонту, цветы стоят на земле на глубине z */
  const NEAR = 0.6;
  const FAR = 42;
  const CAM_H = 1;
  const SPEED = 0.9;                // единиц глубины в секунду — поле идёт «потихоньку»
  const SPAWN_MIN_Z = 1.4;          // ближе этого новые цветы не вырастают
  const COUNT_PER_PX = 1 / 230;     // густота: растений на пиксель экрана
  const MAX_ITEMS = 3400;
  const GRASS_SHARE = 0.3;
  const HORIZON = 0.47;             // доля высоты экрана, где проходит горизонт
  const DIM_FRAME_MS = 48;          // частота за внутренними страницами (поле там приглушено)
  const SCROLL_PAUSE_MS = 160;      // пока страницу листают, поле стоит — прокрутка остаётся гладкой
  const TOUCH_SPARE_PX = 140;       // запас по высоте под адресную строку телефона
  const MAX_DT = 50;                // после паузы не «прыгаем» далеко вперёд
  const MAX_DPR = 1.5;              // выше — почти не видно разницы, а рисовать вдвое дольше
  const SKY_STARS = 70;
  const NEAR_FADE = 0.7;            // самые ближние растения растворяются у нижнего края
  const GROW_MS = 900;              // новый цветок проявляется плавно
  const MIN_STEM_PX = 2.5;          // короче — стебель не виден, не рисуем
  const LEAF_MIN_PX = 22;           // листья только у достаточно крупных стеблей

  /* отклонение от курсора (скорости — на кадр при 60 к/с, пересчитываются по времени кадра) */
  const PUSH_RADIUS = 150;
  const PUSH_EASE = 0.16;
  const RETURN_EASE = 0.05;

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = document.createElement('canvas');
  canvas.className = 'sky';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  const ctx = canvas.getContext('2d', { alpha: false });

  let W = 0;
  let H = 0;
  let viewH = 0;
  let scrollingUntil = 0;
  let dpr = 1;
  let focal = 1;
  let horizonY = 0;
  let spread = 1;
  let items = [];
  let stars = [];
  let backdrop = null;
  let kinds = [];
  let weights = [];
  let unsorted = true;
  let last = 0;
  let raf = 0;
  const pointer = { x: 0, y: 0, active: false };

  /* ---------- простые плоские ромашки, каждая в 4 размерах ---------- */
  const LEVELS = [16, 32, 64, 128];
  function paintAt(size, draw) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    g.translate(size / 2, size / 2);
    g.scale(size / 128, size / 128);
    draw(g);
    return c;
  }
  function petals(g, n, len, wid, fill, rot = 0) {
    g.fillStyle = fill;
    for (let i = 0; i < n; i++) {
      g.save();
      g.rotate(rot + (i / n) * Math.PI * 2);
      g.beginPath();
      g.ellipse(0, -len / 2 - 6, wid, len / 2, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  }
  function centre(g, r, fill) {
    g.fillStyle = fill;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.45)';
    g.beginPath();
    g.arc(-r * 0.35, -r * 0.35, r * 0.3, 0, Math.PI * 2);
    g.fill();
  }
  const DESIGNS = [
    [5, (g) => { petals(g, 8, 38, 12.5, '#FFFFFF'); centre(g, 15, '#8E8E8E'); }],          // ромашка
    [4, (g) => { petals(g, 10, 34, 10, '#EFEFEF', 0.2); centre(g, 13, '#767676'); }],      // ромашка помельче
    [3, (g) => { petals(g, 6, 36, 15, '#FFFFFF', 0.3); centre(g, 14, '#A8A8A8'); }],       // пухлая ромашка
    [1, (g) => { petals(g, 5, 24, 11, '#DEDEDE'); centre(g, 9, '#666666'); }],             // бутон
    [1, (g) => { centre(g, 30, '#E6E6E6'); }],                                             // шарик-одуванчик
  ];
  function makeSprites() {
    kinds = DESIGNS.map(([, draw]) => LEVELS.map((size) => paintAt(size, draw)));
    const total = DESIGNS.reduce((n, [w]) => n + w, 0);
    let acc = 0;
    weights = DESIGNS.map(([w]) => { acc += w / total; return acc; });
  }
  const pickKind = () => { const r = Math.random(); return weights.findIndex((w) => r <= w); };
  /** Самый маленький готовый размер, которого хватает на экране (без лишнего масштабирования). */
  function spriteFor(kind, px) {
    const need = px * dpr;
    const set = kinds[kind];
    for (let i = 0; i < LEVELS.length; i++) if (LEVELS[i] >= need) return set[i];
    return set[LEVELS.length - 1];
  }

  /* ---------- поле ---------- */
  /* Глубина — лог-равномерно (поле густое и вдали, и вблизи), x — в пределах видимой ширины на этой глубине. */
  const randomZ = () => SPAWN_MIN_Z * Math.pow(FAR / SPAWN_MIN_Z, Math.random());
  function spawn(z, born) {
    const grass = Math.random() < GRASS_SHARE;
    return {
      grass,
      x: (Math.random() * 2 - 1) * spread * z * 1.08,
      z,
      h: grass ? 0.06 + Math.random() * 0.07 : 0.08 + Math.random() * 0.1,
      size: 0.05 + Math.random() * 0.05,
      kind: pickKind(),
      tone: 0.7 + Math.random() * 0.3,
      seed: Math.random() * Math.PI * 2,
      leaf: Math.random() < 0.5 ? (Math.random() < 0.5 ? -1 : 1) : 0,
      born,
      bend: 0,
    };
  }
  function populate() {
    const n = Math.min(MAX_ITEMS, Math.round(W * H * COUNT_PER_PX));
    items = Array.from({ length: n }, () => spawn(randomZ(), -Infinity));
    stars = Array.from({ length: SKY_STARS }, () => ({ x: Math.random(), y: Math.random() * 0.92, r: 0.6 + Math.random() * 1.1, a: 0.2 + Math.random() * 0.5, ph: Math.random() * 6.3 }));
    unsorted = true;
  }

  /** Небо, дымка и земля не меняются — рисуем их один раз на отдельный холст. */
  function makeBackdrop() {
    const c = document.createElement('canvas');
    c.width = canvas.width;
    c.height = canvas.height;
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sky = g.createLinearGradient(0, 0, 0, horizonY);
    sky.addColorStop(0, '#030303');
    sky.addColorStop(0.7, '#141414');
    sky.addColorStop(1, '#3A3A3A');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, horizonY + 1);
    const ground = g.createLinearGradient(0, horizonY, 0, H);
    ground.addColorStop(0, '#4A4A4A');
    ground.addColorStop(0.1, '#262626');
    ground.addColorStop(1, '#0C0C0C');
    g.fillStyle = ground;
    g.fillRect(0, horizonY, W, H - horizonY);
    const haze = g.createLinearGradient(0, horizonY - 60, 0, horizonY + 40);
    haze.addColorStop(0, 'rgba(120,120,120,0)');
    haze.addColorStop(0.6, 'rgba(160,160,160,.24)');
    haze.addColorStop(1, 'rgba(120,120,120,0)');
    g.fillStyle = haze;
    g.fillRect(0, horizonY - 60, W, 100);
    backdrop = c;
  }

  /* Холст выше экрана на запас под адресную строку: когда она прячется и появляется при прокрутке,
     высота окна меняется, но холст не пересоздаётся (это и давало подтормаживания). */
  function resize() {
    const w = window.innerWidth;
    const h = Math.max(window.innerHeight, document.documentElement.clientHeight);
    if (w === W && h <= H && h >= viewH - TOUCH_SPARE_PX) return;
    const regen = w !== W || Math.abs(h - viewH) > TOUCH_SPARE_PX;
    const touch = window.matchMedia('(pointer: coarse)').matches;
    W = w;
    viewH = h;
    H = h + (touch ? TOUCH_SPARE_PX : 0);
    dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.height = `${H}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    focal = Math.max(viewH, W * 0.75) * 0.9;
    horizonY = viewH * HORIZON;
    spread = W / 2 / focal;
    makeBackdrop();
    if (regen || !items.length) populate();
    draw(performance.now(), 0);
  }

  function paintBackdrop(t, still) {
    ctx.drawImage(backdrop, 0, 0, W, H);
    ctx.fillStyle = '#FFFFFF';
    for (const s of stars) {
      ctx.globalAlpha = s.a * (still ? 1 : 0.65 + 0.35 * Math.sin(t / 900 + s.ph));
      ctx.fillRect(s.x * W, s.y * horizonY, s.r, s.r);
    }
  }

  /** Отклонение: цветок у курсора наклоняется прочь от него, потом медленно выпрямляется. */
  function updateBend(it, headX, headY, scale, frames) {
    let target = 0;
    if (pointer.active) {
      const dx = headX - pointer.x;
      const dy = headY - pointer.y;
      const radius = PUSH_RADIUS + scale * 0.6;
      if (dx < radius && dx > -radius && dy < radius && dy > -radius) {
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < radius) target = (dx < 0 ? -1 : 1) * Math.pow(1 - d / radius, 1.4);
      }
    }
    if (target === 0 && it.bend === 0) return;
    const rate = Math.abs(target) > Math.abs(it.bend) ? PUSH_EASE : RETURN_EASE;
    it.bend += (target - it.bend) * (1 - Math.pow(1 - rate, frames));
    if (Math.abs(it.bend) < 0.002 && target === 0) it.bend = 0;
  }

  function drawLeaf(x, y, len, side) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(side * 1.1);
    ctx.beginPath();
    ctx.ellipse(0, -len / 2, len * 0.3, len / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawItem(it, t, still, frames) {
    const k = focal / it.z;
    const baseX = W / 2 + it.x * k;
    const baseY = horizonY + CAM_H * k;
    const stemPx = it.h * k;
    const headPx = it.size * k;
    const depth = (it.z - NEAR) / (FAR - NEAR);
    const grow = still || it.born === -Infinity ? 1 : Math.min(1, (t - it.born) / GROW_MS);
    const fog = (1 - depth) * Math.min(1, (it.z - NEAR) / NEAR_FADE) * grow;
    if (fog <= 0.02) return;
    if (it.grass && stemPx < MIN_STEM_PX) return;
    if (!still) updateBend(it, baseX, baseY - stemPx, stemPx, frames);
    const sway = still ? 0 : Math.sin(t / 1400 + it.seed + it.z * 0.3) * 0.12;
    const lean = sway + it.bend * 1.1;
    const tipX = baseX + lean * stemPx;
    const tipY = baseY - stemPx * (1 - Math.abs(it.bend) * 0.2);

    if (stemPx >= MIN_STEM_PX) {
      ctx.globalAlpha = fog * it.tone;
      ctx.strokeStyle = it.grass ? '#4E4E4E' : '#6A6A6A';
      ctx.lineWidth = (it.grass ? 0.012 : 0.016) * k;
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.quadraticCurveTo(baseX, baseY - stemPx * 0.55, tipX, tipY);
      if (it.grass) {
        ctx.moveTo(baseX + 0.02 * k, baseY);
        ctx.quadraticCurveTo(baseX + 0.03 * k, baseY - stemPx * 0.4, tipX + (0.05 + lean * 0.5) * k, tipY + stemPx * 0.25);
      }
      ctx.stroke();
      if (it.leaf && !it.grass && stemPx > LEAF_MIN_PX) {
        ctx.fillStyle = '#5A5A5A';
        drawLeaf(baseX + lean * stemPx * 0.2, baseY - stemPx * 0.2, stemPx * 0.5, it.leaf);
      }
    }
    if (it.grass || headPx < 0.6) return;
    ctx.globalAlpha = fog * (0.6 + it.tone * 0.4);
    // слегка сплющенный цветок — будто смотрим на него чуть сверху
    ctx.drawImage(spriteFor(it.kind, headPx * 2), tipX - headPx, tipY - headPx * 0.82, headPx * 2, headPx * 1.64);
  }

  function offscreen(it) {
    const k = focal / it.z;
    const baseX = W / 2 + it.x * k;
    const margin = (it.h + it.size) * k;
    const headTop = horizonY + (CAM_H - it.h - it.size) * k;
    return it.z <= NEAR || headTop > H + 10 || baseX < -margin || baseX > W + margin;
  }

  function draw(t, dt) {
    const still = reduce.matches;
    const frames = dt / (1000 / 60);
    if (!still && dt > 0) {
      const step = SPEED * dt / 1000;
      for (let i = 0; i < items.length; i++) {
        items[i].z -= step;
        if (offscreen(items[i])) { items[i] = spawn(randomZ(), t); unsorted = true; }
      }
    }
    paintBackdrop(t, still);
    if (unsorted) { items.sort((a, b) => b.z - a.z); unsorted = false; }
    for (let i = 0; i < items.length; i++) drawItem(items[i], t, still, frames);
    ctx.globalAlpha = 1;
  }

  function loop(t) {
    raf = requestAnimationFrame(loop);
    if (t < scrollingUntil) { last = t; return; }
    const dimmed = !document.body.classList.contains('is-home');
    if (dimmed && t - last < DIM_FRAME_MS) return;
    const dt = last ? Math.min(MAX_DT, t - last) : 0;
    last = t;
    draw(t, dt);
  }
  function start() {
    cancelAnimationFrame(raf);
    last = 0;
    if (reduce.matches || document.hidden) { draw(performance.now(), 0); return; }
    raf = requestAnimationFrame(loop);
  }

  const track = (ev) => { pointer.x = ev.clientX; pointer.y = ev.clientY; pointer.active = true; };
  window.addEventListener('pointermove', track, { passive: true });
  window.addEventListener('pointerdown', track, { passive: true });
  const release = (ev) => { if (ev.pointerType !== 'mouse') pointer.active = false; };
  window.addEventListener('pointerup', release, { passive: true });
  window.addEventListener('pointercancel', release, { passive: true });
  document.addEventListener('mouseleave', () => { pointer.active = false; });
  window.addEventListener('blur', () => { pointer.active = false; });
  const scrolling = () => { scrollingUntil = performance.now() + SCROLL_PAUSE_MS; };
  window.addEventListener('scroll', scrolling, { passive: true });
  window.addEventListener('wheel', scrolling, { passive: true });
  window.addEventListener('touchmove', scrolling, { passive: true });
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancelAnimationFrame(raf); else start(); });
  if (reduce.addEventListener) reduce.addEventListener('change', start);

  makeSprites();
  resize();
  start();
})();
