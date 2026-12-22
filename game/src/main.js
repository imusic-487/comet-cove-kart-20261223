'use strict';
/* Comet Cove Kart — entry point: input, HUD wiring, game loop.
   Keyboard and mouse both drive; ?shot=… freezes a deterministic scene
   for screenshots, ?auto=1 lets the player kart drive itself (smoke test). */
(function () {
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var minimap = document.getElementById('minimap');
  var mctx = minimap.getContext('2d');
  var W = canvas.width, H = canvas.height;

  var params = new URLSearchParams(location.search);
  var shot = params.get('shot');
  var auto = params.get('auto') === '1';

  var race = CC.newRace();
  var keys = {};
  var mouse = { down: false, x: 0, y: 0 };
  var started = false;

  var el = {};
  ['hudLap', 'hudPlace', 'hudTime', 'hudSpeed', 'hudItem', 'banner', 'overlay',
   'overlayTitle', 'overlayBody', 'standings', 'driftFill', 'driftWrap', 'countBig']
    .forEach(function (id) { el[id] = document.getElementById(id); });

  function reset(toTitle) {
    race = CC.newRace();
    if (shot) race.setupShot(shot);
    else if (!toTitle) race.startCountdown();
    updateOverlay();
  }

  function updateOverlay() {
    if (shot) { el.overlay.style.display = race.state === 'finished' ? 'flex' : 'none'; if (race.state === 'finished') showResults(); return; }
    if (race.state === 'title') {
      el.overlay.style.display = 'flex';
      el.overlayTitle.textContent = 'Comet Cove Kart';
      el.overlayBody.innerHTML =
        '<p class="tag">Eight racers. Three laps. One very rude dirt shortcut.</p>' +
        '<div class="controls">' +
        '<span><b>W / ↑</b> accelerate</span><span><b>S / ↓</b> brake &amp; reverse</span>' +
        '<span><b>A D / ← →</b> steer</span><span><b>Shift</b> drift (release for a mini-boost)</span>' +
        '<span><b>Space / E / Click</b> use item</span><span><b>P</b> pause</span>' +
        '<span><b>R</b> restart</span><span><b>M</b> mute</span>' +
        '<span><b>Mouse hold</b> steer toward pointer</span></div>' +
        '<p>Grab the <b>?</b> boxes: Chilli Comet boost, Bubble Aegis shield,<br>' +
        'Bramble Jam slick, Magnet Star surge. A jam spins you exactly once.</p>' +
        '<button id="startBtn" type="button">Start race</button>' +
        '<p class="small">or press Enter</p>';
      var btn = document.getElementById('startBtn');
      if (btn) btn.addEventListener('click', begin);
    } else if (race.state === 'paused') {
      el.overlay.style.display = 'flex';
      el.overlayTitle.textContent = 'Paused';
      el.overlayBody.innerHTML = '<p>Press <b>P</b> to resume, <b>R</b> to restart.</p>';
    } else if (race.state === 'finished') {
      el.overlay.style.display = 'flex';
      showResults();
    } else {
      el.overlay.style.display = 'none';
    }
  }

  function showResults() {
    var rows = race.standings.map(function (k) {
      var time = k.finished ? CC.fmtTime(k.finishTime)
        : (k.isPlayer ? CC.fmtTime(race.time) : '+' + Math.max(0, (race.player.progress - k.progress) / 28).toFixed(1) + 's');
      return '<tr class="' + (k.isPlayer ? 'me' : '') + '"><td>' + k.place + '</td>' +
        '<td><span class="dot" style="background:' + k.body + '"></span>' + k.name + '</td>' +
        '<td>' + time + '</td></tr>';
    }).join('');
    el.overlayTitle.textContent = race.player.place === 1 ? 'Cove Cup champion!' : 'Race finished';
    el.overlayBody.innerHTML =
      '<table class="results">' + rows + '</table>' +
      '<p>Your best lap: <b>' + CC.fmtTime(race.player.bestLap || race.time) + '</b></p>' +
      '<button id="againBtn" type="button">Race again</button>' +
      '<p class="small">or press R</p>';
    var btn = document.getElementById('againBtn');
    if (btn) btn.addEventListener('click', function () { CC.audio.unlock(); reset(false); });
  }

  function begin() {
    CC.audio.unlock();
    started = true;
    reset(false);
  }

  window.addEventListener('keydown', function (e) {
    var k = e.key.toLowerCase();
    keys[k] = true;
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].indexOf(k) >= 0) e.preventDefault();
    CC.audio.unlock();
    if (k === 'enter' && race.state === 'title') begin();
    if (k === 'r' && race.state !== 'title') { reset(false); }
    if (k === 'p' || k === 'escape') {
      if (race.state === 'racing') { race.state = 'paused'; CC.audio.engineOff(); updateOverlay(); }
      else if (race.state === 'paused') { race.state = 'racing'; updateOverlay(); }
    }
    if (k === 'm') CC.audio.toggleMute();
    if ((k === ' ' || k === 'e') && race.state === 'racing') race.useItem(race.player);
  });
  window.addEventListener('keyup', function (e) { keys[e.key.toLowerCase()] = false; });

  var downAt = 0;
  canvas.addEventListener('pointerdown', function (e) {
    CC.audio.unlock();
    mouse.down = true; mouse.x = e.offsetX; mouse.y = e.offsetY;
    downAt = performance.now();
  });
  canvas.addEventListener('pointermove', function (e) { mouse.x = e.offsetX; mouse.y = e.offsetY; });
  canvas.addEventListener('pointerup', function () {
    /* A quick click uses the item; a hold steers. */
    if (race.state === 'racing' && performance.now() - downAt < 220) race.useItem(race.player);
    mouse.down = false;
  });

  function readInput() {
    var input = { throttle: 0, steer: 0, drift: false };
    if (keys['w'] || keys['arrowup']) input.throttle += 1;
    if (keys['s'] || keys['arrowdown']) input.throttle -= 1;
    if (keys['a'] || keys['arrowleft']) input.steer -= 1;
    if (keys['d'] || keys['arrowright']) input.steer += 1;
    if (keys['shift']) input.drift = true;
    if (mouse.down && performance.now() - downAt >= 220) {
      /* Steer toward the pointer relative to screen centre. */
      var dx = mouse.x - W / 2, dy = mouse.y - H / 2;
      var want = Math.atan2(dy, dx);
      var diff = want - race.player.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      input.steer = Math.max(-1, Math.min(1, diff * 2.2));
      input.throttle = Math.hypot(dx, dy) > 60 ? 1 : 0.4;
      if (keys['shift']) input.drift = true;
    }
    if (auto && race.state === 'racing') {
      var ai = CC.aiControl(race.player, race, 1 / 60);
      if (race.player.item && Math.random() < 0.01) race.useItem(race.player);
      return ai;
    }
    return input;
  }

  function updateHud() {
    var p = race.player;
    el.hudLap.textContent = 'Lap ' + Math.min(CC.LAPS, Math.max(1, p.lap)) + '/' + CC.LAPS;
    el.hudPlace.textContent = race.ordinal(p.place) + ' / 8';
    el.hudTime.textContent = CC.fmtTime(race.time) +
      (p.lastLap ? '  ·  last ' + CC.fmtTime(p.lastLap) : '');
    el.hudSpeed.textContent = Math.round(Math.hypot(p.vx, p.vy) * 0.36) + ' km/h';
    if (p.item) {
      var item = CC.ITEMS[p.item];
      el.hudItem.innerHTML = '<span class="itemChip" style="background:' + item.color + '">' +
        item.name + '</span><span class="itemHint">Space</span>';
    } else if (p.shield > 0) {
      el.hudItem.innerHTML = '<span class="itemChip" style="background:#3fa7d6">Bubble active</span>';
    } else {
      el.hudItem.innerHTML = '<span class="itemChip empty">No item — grab a ? box</span>';
    }
    el.banner.textContent = race.bannerT > 0 ? race.banner : '';
    el.banner.style.opacity = race.bannerT > 0 ? '1' : '0';
    if (race.state === 'countdown') {
      el.countBig.textContent = race.countShown > 0 ? String(race.countShown) : 'GO!';
      el.countBig.style.display = 'block';
    } else if (race.banner === 'GO!' && race.bannerT > 0) {
      el.countBig.textContent = 'GO!';
      el.countBig.style.display = 'block';
    } else {
      el.countBig.style.display = 'none';
    }
    var charge = p.drifting ? Math.min(1, p.driftCharge / 0.85) : 0;
    el.driftWrap.style.opacity = p.drifting ? '1' : '0';
    el.driftFill.style.width = (charge * 100) + '%';
    el.driftFill.style.background = charge >= 1 ? '#ffd23f' : charge > 0.5 ? '#ff8c1a' : '#3fa7d6';
    el.standings.innerHTML = race.standings.map(function (k) {
      return '<div class="stand' + (k.isPlayer ? ' me' : '') + '">' +
        '<span class="dot" style="background:' + k.body + '"></span>' +
        k.place + ' ' + k.name + '</div>';
    }).join('');
    CC.render.drawMinimap(mctx, race, minimap.width, minimap.height);
  }

  if (shot) { race.setupShot(shot); updateOverlay(); }
  else if (auto) { race.startCountdown(); race.countT = 0.61; updateOverlay(); }
  else updateOverlay();

  var last = performance.now();
  var fixedTime = 12.5;
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (shot) {
      /* Frozen deterministic scene: paint once per frame, never advance. */
      CC.render.draw(ctx, race, W, H, fixedTime);
      updateHud();
      return;
    }
    if (race.state !== 'paused' && race.state !== 'title') {
      var wasFinished = race.state === 'finished';
      race.update(dt, readInput());
      if (!wasFinished && race.state === 'finished') updateOverlay();
    } else if (race.state === 'title') {
      /* Slow attract-mode pan over the cove behind the title card. */
      race.camX = 1300 + Math.cos(now / 9000) * 620;
      race.camY = 860 + Math.sin(now / 9000) * 420;
      race.camZoom = 0.62;
      race.karts.forEach(function (k) { k.place = k.i + 1; });
    }
    CC.render.draw(ctx, race, W, H, now / 1000);
    updateHud();
  }
  requestAnimationFrame(frame);

  /* Exposed for headless smoke tests. */
  window.__cometCove = { race: function () { return race; }, CC: CC };
})();
