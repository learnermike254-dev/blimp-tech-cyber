/* BLIMP TECHNOLOGIES: dino.js
   Tiny canvas "dino runner" for offline.html — vanilla JS, no dependencies.
   Press Space / ArrowUp / tap to jump. Defensive: does nothing if canvas missing. */
(function () {
  'use strict';

  var canvas = document.getElementById('dino-game');
  if (!canvas || !canvas.getContext) { return; }
  var ctx = canvas.getContext('2d');

  var W = canvas.width, H = canvas.height;
  var GROUND = H - 24;
  var dino = { x: 48, y: GROUND - 34, w: 26, h: 34, vy: 0, onGround: true };
  var GRAVITY = 0.7, JUMP = -12.5;
  var cacti = [], particles = [];
  var frame = 0, speed = 5, score = 0, hi = 0, state = 'ready'; // ready | playing | over

  function spawnCactus() {
    var w = 14 + Math.random() * 14;
    cacti.push({ x: W + 10, w: w, h: 26 + Math.random() * 22, scored: false });
  }

  function jump() {
    if (state === 'ready') { state = 'playing'; }
    if (state === 'over') { reset(); state = 'playing'; return; }
    if (dino.onGround) { dino.vy = JUMP; dino.onGround = false; }
  }

  function reset() {
    cacti = []; score = 0; speed = 5; frame = 0;
    dino.y = GROUND - dino.h; dino.vy = 0; dino.onGround = true;
  }

  function drawDino() {
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(dino.x, dino.y, dino.w, dino.h);
    // eye
    ctx.fillStyle = '#071229';
    ctx.fillRect(dino.x + dino.w - 8, dino.y + 6, 4, 4);
    // legs (simple run animation)
    if (dino.onGround && state === 'playing') {
      var t = Math.floor(frame / 6) % 2;
      ctx.fillRect(dino.x + 4 + t * 6, dino.y + dino.h, 6, 8);
      ctx.fillRect(dino.x + 14 - t * 6, dino.y + dino.h, 6, 8);
    }
  }

  function drawCactus(c) {
    ctx.fillStyle = '#34d399';
    ctx.fillRect(c.x, GROUND - c.h, c.w, c.h);
    ctx.fillRect(c.x + 2, GROUND - c.h - 6, c.w - 4, 6); // arm-ish top
  }

  function text(str, x, y, size, color) {
    ctx.fillStyle = color || '#e8eefb';
    ctx.font = '700 ' + size + 'px system-ui, sans-serif';
    ctx.textAlign = x === 'center' ? 'center' : 'left';
    ctx.fillText(str, typeof x === 'number' ? x : W / 2, y);
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    // sky tint + ground
    ctx.fillStyle = 'rgba(125,211,252,.08)';
    ctx.fillRect(0, 0, W, GROUND);
    ctx.strokeStyle = 'rgba(255,255,255,.25)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, GROUND); ctx.lineTo(W, GROUND); ctx.stroke();

    cacti.forEach(drawCactus);
    drawDino();

    if (state === 'ready') {
      text('BLIMP DINO', 'center', GROUND - 70, 22, '#fbbf24');
      text('Press Space or tap to start', 'center', GROUND - 44, 13);
    } else if (state === 'over') {
      ctx.fillStyle = 'rgba(7,18,41,.55)';
      ctx.fillRect(0, 0, W, H);
      text('GAME OVER', 'center', H / 2 - 14, 26, '#f87171');
      text('Score ' + score + '  ·  Best ' + hi + '  —  press Space to retry', 'center', H / 2 + 12, 13);
    } else {
      text(String(score).padStart(5, '0'), W - 16, 26, 16, '#fbbf24');
    }
  }

  function step() {
    frame++;
    if (state === 'playing') {
      speed = Math.min(11, 5 + score / 120);
      score++;
      if (frame % Math.max(40, 90 - speed * 4 | 0) === 0) { spawnCactus(); }

      // physics
      dino.vy += GRAVITY;
      dino.y += dino.vy;
      if (dino.y + dino.h >= GROUND) { dino.y = GROUND - dino.h; dino.vy = 0; dino.onGround = true; }

      // move + collide
      for (var i = cacti.length - 1; i >= 0; i--) {
        var c = cacti[i];
        c.x -= speed;
        if (c.x + c.w < 0) { cacti.splice(i, 1); continue; }
        // cactus occupies [GROUND-c.h, GROUND]; small forgiveness margin
        var hit = dino.x < c.x + c.w - 3 && dino.x + dino.w > c.x + 3 &&
                  dino.y + dino.h > GROUND - c.h + 2;
        if (hit) { state = 'over'; hi = Math.max(hi, Math.floor(score / 10)); }
      }
    }
    draw();
    window.requestAnimationFrame(step);
  }

  function onKey(e) {
    if (e.code === 'Space' || e.code === 'ArrowUp') {
      if (canvas.contains(document.activeElement) || document.activeElement === document.body) {
        e.preventDefault();
        jump();
      }
    }
  }

  canvas.addEventListener('pointerdown', function (e) { e.preventDefault(); jump(); });
  document.addEventListener('keydown', onKey);

  // "Check again" button on the maintenance page
  var retry = document.getElementById('retry-btn');
  if (retry) { retry.addEventListener('click', function () { window.location.reload(); }); }

  draw();
  window.requestAnimationFrame(step);
})();
