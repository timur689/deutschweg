/* Фон: густое чёрно-белое поле мультяшных ромашек, которое медленно уходит к горизонту.
   Камера плывёт вперёд над полем; цветы, к которым подносят курсор или палец, отклоняются в стороны.
   Один canvas за всеми страницами. При «уменьшить движение» поле рисуется один раз и стоит. */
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
  const FRAME_MS = 33;
  const SKY_STARS = 70;
  const NEAR_FADE = 0.7;            // ближние растения растворяются, чтобы не заслонять текст
  const GROW_MS = 900;              // новый цветок проявляется плавно
  const LEAF_MIN_PX = 34;           // листья рисуем только у достаточно крупных стеблей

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
  let weights = [];
  let last = 0;
  let prevT = 0;
  let raf = 0;
  const pointer = { x: 0, y: 0, active: false };

  /* ---------- мультяшные цветки: белые лепестки-капли, тёмный контур, круглая серединка ---------- */
  const SPRITE = 128;
  const INK = '#151515';
  function sprite(draw) {
    const c = document.createElement('canvas');
    c.width = SPRITE;
    c.height = SPRITE;
    const g = c.getContext('2d');
    g.translate(SPRITE / 2, SPRITE / 2);
    g.lineJoin = 'round';
    draw(g);
    return c;
  }
  function roundPetals(g, n, len, wid, fill, rot = 0) {
    g.fillStyle = fill;
    g.strokeStyle = INK;
    g.lineWidth = 4;
    for (let i = 0; i < n; i++) {
      g.save();
      g.rotate(rot + (i / n) * Math.PI * 2);
      g.beginPath();
      g.ellipse(0, -len / 2 - 6, wid, len / 2, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.restore();
    }
  }
  function centre(g, r, fill) {
    g.fillStyle = fill;
    g.strokeStyle = INK;
    g.lineWidth = 4;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,.55)';
    g.beginPath();
    g.arc(-r * 0.35, -r * 0.35, r * 0.32, 0, Math.PI * 2);
    g.fill();
  }
  function makeSprites() {
    const list = [
      [5, sprite((g) => { roundPetals(g, 8, 36, 12, '#FFFFFF'); centre(g, 15, '#9A9A9A'); })],                       // ромашка
      [4, sprite((g) => { roundPetals(g, 10, 32, 9.5, '#F2F2F2', 0.2); centre(g, 13, '#7C7C7C'); })],                  // ромашка помельче
      [3, sprite((g) => { roundPetals(g, 6, 34, 14, '#FFFFFF', 0.3); centre(g, 14, '#B5B5B5'); })],                    // пухлая ромашка
      [1, sprite((g) => { roundPetals(g, 5, 22, 10, '#E2E2E2'); centre(g, 9, '#6A6A6A'); })],                          // бутон
      [1, sprite((g) => { g.fillStyle = '#EDEDED'; g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 30, 0, Math.PI * 2); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(-10, -10, 9, 0, Math.PI * 2); g.fill(); })], // шарик-одуванчик
    ];
    sprites = list.map(([, c]) => c);
    const total = list.reduce((n, [w]) => n + w, 0);
    let acc = 0;
    weights = list.map(([w]) => { acc += w / total; return acc; });
  }
  const pickKind = () => { const r = Math.random(); return weights.findIndex((w) => r <= w); };

  /* ---------- поле ---------- */
  /* Глубина выбирается так, чтобы поле было густым и вдали, и вблизи (лог-равномерно),
     а x — в пределах видимой ширины на этой глубине: цветы не «растекаются» за края экрана. */
  const randomZ = () => SPAWN_MIN_Z * Math.pow(FAR / SPAWN_MIN_Z, Math.random());
  function spawn(z, born) {
    const grass = Math.random() < GRASS_SHARE;
    return {
      grass,
      x: (Math.random() * 2 - 1) * spread * z * 1.08,
      z,
      h: grass ? 0.12 + Math.random() * 0.16 : 0.2 + Math.random() * 0.3,
      size: 0.05 + Math.random() * 0.05,
      kind: pickKind(),
      tone: 0.7 + Math.random() * 0.3,
      seed: Math.random() * Math.PI * 2,
      leaf: Math.random() < 0.55 ? (Math.random() < 0.5 ? -1 : 1) : 0,
      born,
      bend: 0,
    };
  }
  function populate() {
    const n = Math.min(MAX_ITEMS, Math.round(W * H * COUNT_PER_PX));
    items = Array.from({ length: n }, () => spawn(randomZ(), -Infinity));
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
    spread = W / 2 / focal;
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
    ctx.fillStyle = '#FFFFFF';
    for (const s of stars) {
      ctx.globalAlpha = s.a * (still ? 1 : 0.65 + 0.35 * Math.sin(t / 900 + s.ph));
      ctx.beginPath();
      ctx.arc(s.x * W, s.y * horizonY, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    const ground = ctx.createLinearGradient(0, horizonY, 0, H);
    ground.addColorStop(0, '#4A4A4A');
    ground.addColorStop(0.1, '#262626');
    ground.addColorStop(1, '#0C0C0C');
    ctx.fillStyle = ground;
    ctx.fillRect(0, horizonY, W, H - horizonY);
    const haze = ctx.createLinearGradient(0, horizonY - 60, 0, horizonY + 40);
    haze.addColorStop(0, 'rgba(120,120,120,0)');
    haze.addColorStop(0.6, 'rgba(160,160,160,.24)');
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

  function drawLeaf(x, y, len, side) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(side * 0.9);
    ctx.beginPath();
    ctx.ellipse(0, -len / 2, len * 0.28, len / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawItem(it, t, still) {
    const k = focal / it.z;
    const baseX = W / 2 + it.x * k;
    const baseY = horizonY + CAM_H * k;
    const stemPx = it.h * k;
    const headPx = it.size * k;
    const depth = (it.z - NEAR) / (FAR - NEAR);
    const grow = still || it.born === -Infinity ? 1 : Math.min(1, (t - it.born) / GROW_MS);
    const fog = Math.pow(1 - depth, 0.8) * Math.min(1, (it.z - NEAR) / NEAR_FADE) * grow;
    if (fog <= 0.01) return;
    const sway = still ? 0 : Math.sin(t / 1400 + it.seed + it.z * 0.3) * 0.08;
    if (!still) updateBend(it, baseX, baseY - stemPx, stemPx);
    const lean = sway + it.bend * 0.9;
    const tipX = baseX + lean * stemPx;
    const tipY = baseY - stemPx * (1 - Math.abs(it.bend) * 0.22);

    ctx.globalAlpha = fog * it.tone;
    ctx.strokeStyle = it.grass ? '#4E4E4E' : '#6E6E6E';
    ctx.lineWidth = Math.max(0.6, (it.grass ? 0.012 : 0.016) * k);
    ctx.beginPath();
    ctx.moveTo(baseX, baseY);
    ctx.quadraticCurveTo(baseX, baseY - stemPx * 0.55, tipX, tipY);
    if (it.grass) {
      ctx.moveTo(baseX + 0.02 * k, baseY);
      ctx.quadraticCurveTo(baseX + 0.03 * k, baseY - stemPx * 0.4, tipX + (0.07 + lean * 0.5) * k, tipY + stemPx * 0.25);
      ctx.moveTo(baseX - 0.015 * k, baseY);
      ctx.quadraticCurveTo(baseX - 0.03 * k, baseY - stemPx * 0.4, tipX - (0.06 - lean * 0.5) * k, tipY + stemPx * 0.15);
    }
    ctx.stroke();
    if (it.grass || headPx < 0.7) return;
    if (it.leaf && stemPx > LEAF_MIN_PX) {
      ctx.fillStyle = '#5E5E5E';
      drawLeaf(baseX + lean * stemPx * 0.2, baseY - stemPx * 0.35, stemPx * 0.32, it.leaf);
    }
    ctx.globalAlpha = fog * (0.6 + it.tone * 0.4);
    // слегка сплющенный цветок — будто смотрим на него чуть сверху
    ctx.drawImage(sprites[it.kind], tipX - headPx, tipY - headPx * 0.82, headPx * 2, headPx * 1.64);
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
    if (!still && dt > 0) {
      const step = SPEED * Math.min(dt, 100) / 1000;
      for (let i = 0; i < items.length; i++) {
        items[i].z -= step;
        if (offscreen(items[i])) items[i] = spawn(randomZ(), t);
      }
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
