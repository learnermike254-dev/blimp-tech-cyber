/* BLIMP TECHNOLOGIES: dino.js
   Canvas "dino runner" for offline.html — vanilla JS, no dependencies.
   Space / ArrowUp / tap to jump. Clean vector-style graphics drawn at runtime.
   Defensive: does nothing if the canvas is missing. */
(function () {
  'use strict';

  var canvas = document.getElementById('dino-game');
  if (!canvas || !canvas.getContext) { return; }
  var ctx = canvas.getContext('2d');

  var W = canvas.width, H = canvas.height;
  var GROUND = H - 26;

  var dino = { x: 56, y: GROUND - 40, w: 30, h: 40, vy: 0, onGround: true };
  var GRAVITY = 0.75, JUMP = -12.8;
  var SPEED_START = 5.2, SPEED_MAX = 11.5;

  var obstacles = [], particles = [], clouds = [];
  var frame = 0, speed = SPEED_START, score = 0, best = 0, state = 'ready'; // ready | playing | over
  try { best = parseInt(window.localStorage.getItem('blimp-dino-best') || '0', 10) || 0; } catch (e) { /* private mode */ }

  // Sky decoration: soft clouds drifting slowly
  for (var i = 0; i < 4; i++) {
    clouds.push({ x: Math.random() * W, y: 14 + Math.random() * 46, s: 0.6 + Math.random() * 0.9, v: 0.15 + Math.random() * 0.25 });
  }

  /* ---------- drawing helpers ---------- */

  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawSky() {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0a1830');
    g.addColorStop(0.75, '#0d1f3c');
    g.addColorStop(1, '#10254a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // clouds
    ctx.fillStyle = 'rgba(148,163,184,.16)';
    clouds.forEach(function (c) {
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, 22 * c.s, 8 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x + 14 * c.s, c.y + 3 * c.s, 16 * c.s, 6 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x - 15 * c.s, c.y + 4 * c.s, 14 * c.s, 5 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawGround() {
    // dirt strip
    ctx.fillStyle = '#0b1a33';
    ctx.fillRect(0, GROUND, W, H - GROUND);
    // horizon line
    ctx.strokeStyle = 'rgba(251,191,36,.35)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, GROUND); ctx.lineTo(W, GROUND); ctx.stroke();
    // scrolling pebbles
    ctx.fillStyle = 'rgba(148,163,184,.25)';
    for (var i = 0; i < 14; i++) {
      var px = ((i * 97 + frame * speed * 0.6) % (W + 40)) - 20;
      var py = GROUND + 6 + (i * 13) % (H - GROUND - 10);
      ctx.fillRect(px, py, 3, 2);
    }
  }

  function drawDino() {
    var x = dino.x, y = dino.y;
    ctx.save();

    // tail
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.moveTo(x + 6, y + 20);
    ctx.lineTo(x - 10, y + 12);
    ctx.lineTo(x + 4, y + 27);
    ctx.closePath(); ctx.fill();

    // body
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.ellipse(x + 15, y + 22, 12, 10, -0.15, 0, Math.PI * 2);
    ctx.fill();

    // legs (animated when running, tucked when airborne)
    ctx.fillStyle = '#f59e0b';
    var run = dino.onGround && state === 'playing' ? Math.sin(frame * 0.35) : 0;
    if (dino.onGround) {
      ctx.fillRect(x + 8 + run * 3, y + 30, 6, 10);
      ctx.fillRect(x + 17 - run * 3, y + 30, 6, 10);
    } else {
      ctx.fillRect(x + 9, y + 30, 6, 7);
      ctx.fillRect(x + 17, y + 30, 6, 7);
    }

    // head + snout
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath(); ctx.arc(x + 24, y + 13, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 30, y + 15, 6, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    // jaw line
    ctx.strokeStyle = '#b45309'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x + 27, y + 18); ctx.lineTo(x + 35, y + 17); ctx.stroke();

    // eye
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(x + 26, y + 11, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#071229';
    ctx.beginPath(); ctx.arc(x + 26.8, y + 11, 1.2, 0, Math.PI * 2); ctx.fill();

    // tiny arm
    ctx.strokeStyle = '#d97706'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + 20, y + 24); ctx.lineTo(x + 24, y + 27); ctx.stroke();

    ctx.restore();
  }

  function drawCactus(c) {
    var base = GROUND, x = c.x, h = c.h, w = c.w;
    ctx.save();
    ctx.fillStyle = '#34d399';
    ctx.strokeStyle = '#059669';
    ctx.lineWidth = 1.5;

    // arms first (behind column)
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x - 7, base - h * 0.55, 7, 4, 2) : ctx.rect(x - 7, base - h * 0.55, 7, 4);
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x - 7, base - h * 0.55, 4, h * 0.3, 2) : ctx.rect(x - 7, base - h * 0.55, 4, h * 0.3);
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x + w + 3, base - h * 0.7, 7, 4, 2) : ctx.rect(x + w + 3, base - h * 0.7, 7, 4);
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x + w, base - h * 0.7, 4, h * 0.28, 2) : ctx.rect(x + w, base - h * 0.7, 4, h * 0.28);
    ctx.fill(); ctx.stroke();

    // main column
    rr(x, base - h, w, h, 4);
    ctx.fill(); ctx.stroke();
    // ribs
    ctx.strokeStyle = 'rgba(5,150,105,.5)';
    ctx.beginPath(); ctx.moveTo(x + w / 2, base - h + 3); ctx.lineTo(x + w / 2, base - 3); ctx.stroke();
    ctx.restore();
  }

  function drawBird(b) {
    var y = b.y + Math.sin(frame * 0.15 + b.seed) * 3;
    ctx.save();
    ctx.translate(b.x, y);
    var flap = Math.sin(frame * 0.4 + b.seed) * 5;
    ctx.fillStyle = '#7dd3fc';
    ctx.beginPath(); ctx.ellipse(0, 0, 9, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    // wing
    ctx.beginPath();
    ctx.moveTo(-2, -2);
    ctx.quadraticCurveTo(-6, -8 - flap, -12, -4 - flap);
    ctx.quadraticCurveTo(-6, -2, -2, 0);
    ctx.closePath(); ctx.fill();
    // beak + eye
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath(); ctx.moveTo(8, -1); ctx.lineTo(13, 0); ctx.lineTo(8, 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#071229';
    ctx.beginPath(); ctx.arc(4, -2, 1.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawParticles() {
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.x -= speed * 0.5; p.y -= 0.4; p.life -= 0.03;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      ctx.fillStyle = 'rgba(148,163,184,' + p.life + ')';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawText(str, x, y, size, color, align) {
    ctx.fillStyle = color;
    ctx.font = '700 ' + size + 'px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = align || 'center';
    ctx.fillText(str, x, y);
  }

  function draw() {
    drawSky();
    drawGround();
    obstacles.forEach(function (o) { if (o.type === 'bird') { drawBird(o); } else { drawCactus(o); } });
    drawParticles();
    drawDino();

    if (state === 'ready') {
      drawText('BLIMP DINO', W / 2, GROUND - 66, 20, '#fbbf24');
      drawText('Press Space or tap to start', W / 2, GROUND - 42, 12, '#94a3b8');
    } else if (state === 'over') {
      ctx.fillStyle = 'rgba(7,18,41,.6)';
      ctx.fillRect(0, 0, W, H);
      drawText('GAME OVER', W / 2, H / 2 - 16, 24, '#f87171');
      drawText('Score ' + score + '   Best ' + best, W / 2, H / 2 + 8, 13, '#e8eefb');
      drawText('Press Space to retry', W / 2, H / 2 + 30, 12, '#94a3b8');
    } else {
      drawText(String(score).padStart(5, '0'), W - 14, 24, 15, '#fbbf24', 'right');
    }
  }

  /* ---------- game logic ---------- */

  function spawnObstacle() {
    if (score > 40 && Math.random() < 0.28) {
      // pterodactyl — low (jump over) or high (run under)
      var low = Math.random() < 0.5;
      obstacles.push({ type: 'bird', x: W + 20, y: low ? GROUND - 62 : GROUND - 96, w: 22, h: 14, seed: Math.random() * 6 });
    } else {
      var h = 30 + Math.random() * 24;
      obstacles.push({ type: 'cactus', x: W + 10, w: 12 + Math.random() * 8, h: h });
    }
  }

  function dust() {
    if (particles.length < 12) {
      particles.push({ x: dino.x + dino.w / 2, y: GROUND - 2, r: 1.5 + Math.random() * 2, life: 0.8 });
    }
  }

  function jump() {
    if (state === 'ready') { state = 'playing'; }
    if (state === 'over') { reset(); state = 'playing'; return; }
    if (dino.onGround) {
      dino.vy = JUMP; dino.onGround = false;
      for (var i = 0; i < 4; i++) { dust(); }
    }
  }

  function reset() {
    obstacles = []; particles = []; score = 0; speed = SPEED_START; frame = 0;
    dino.y = GROUND - dino.h; dino.vy = 0; dino.onGround = true;
  }

  function step() {
    frame++;

    // clouds always drift (even on menus — feels alive)
    clouds.forEach(function (c) {
      c.x -= c.v * (state === 'playing' ? 1 + speed * 0.15 : 0.6);
      if (c.x < -50) { c.x = W + 50; c.y = 14 + Math.random() * 46; }
    });

    if (state === 'playing') {
      speed = Math.min(SPEED_MAX, SPEED_START + score / 110);
      score++;
      if (frame % Math.max(38, Math.floor(95 - speed * 4)) === 0) { spawnObstacle(); }
      if (frame % 9 === 0 && dino.onGround) { dust(); }

      // physics
      dino.vy += GRAVITY;
      dino.y += dino.vy;
      if (dino.y + dino.h >= GROUND) { dino.y = GROUND - dino.h; dino.vy = 0; dino.onGround = true; }

      for (var i = obstacles.length - 1; i >= 0; i--) {
        var o = obstacles[i];
        o.x -= speed;
        if (o.x + o.w < -30) { obstacles.splice(i, 1); continue; }
        // collision with small forgiveness margin
        var pad = 4;
        if (dino.x + pad < o.x + o.w - pad && dino.x + dino.w - pad > o.x + pad &&
            dino.y + pad < (o.type === 'bird' ? o.y + o.h : GROUND) && dino.y + dino.h - pad > (o.type === 'bird' ? o.y : GROUND - o.h)) {
          state = 'over';
          best = Math.max(best, Math.floor(score / 10));
          try { window.localStorage.setItem('blimp-dino-best', String(best)); } catch (e) {}
        }
      }
    }

    draw();
    window.requestAnimationFrame(step);
  }

  function onKey(e) {
    if (e.code === 'Space' || e.code === 'ArrowUp') {
      if (document.activeElement === document.body || canvas.contains(document.activeElement)) {
        e.preventDefault();
        jump();
      }
    }
  }

  canvas.addEventListener('pointerdown', function (e) { e.preventDefault(); jump(); });
  document.addEventListener('keydown', onKey);

  var retry = document.getElementById('retry-btn');
  if (retry) { retry.addEventListener('click', function () { window.location.reload(); }); }

  draw();
  window.requestAnimationFrame(step);
})();
