'use strict';
/* Comet Cove Kart — race director: countdown, laps, places, collisions,
   item effects, finish order, and the deterministic screenshot setups. */
window.CC = window.CC || {};

CC.LAPS = 3;

CC.newRace = function () {
  var race = {
    state: 'title',            // title | countdown | racing | paused | finished
    time: 0, countT: 0, countShown: 4, banner: '', bannerT: 0,
    karts: [], boxes: CC.makeItemBoxes(), jams: [], fx: [], skids: [],
    finishOrder: [], camX: 0, camY: 0, camZoom: 1, shake: 0, shot: null,
    message: ''
  };
  /* Grid order shuffles the rivals; the player starts 5th and must earn it. */
  var order = [1, 2, 3, 4, 0, 5, 6, 7];
  race.karts = CC.RACERS.map(function (_, i) { return CC.makeKart(i, order.indexOf(i)); });
  race.player = race.karts[0];
  race.camX = race.player.x; race.camY = race.player.y;

  race.say = function (text, secs) { race.banner = text; race.bannerT = secs || 2.2; };

  race.startCountdown = function () {
    race.state = 'countdown'; race.countT = 3.6; race.countShown = 4;
    race.time = 0; race.finishOrder = [];
    race.karts.forEach(function (k) { k.lapStart = 0; });
  };

  race.useItem = function (k) {
    if (!k.item || k.spin > 0 || k.finished) return;
    var item = k.item; k.item = null;
    if (item === 'chilli') {
      k.boost = Math.max(k.boost, 1.5);
      race.fx.push({ kind: 'burst', x: k.x, y: k.y, t: 0, color: '#e63b2e' });
      if (k.isPlayer) { CC.audio.boost(); race.say('Chilli Comet!', 1.4); }
    } else if (item === 'bubble') {
      k.shield = 9;
      if (k.isPlayer) { CC.audio.shield(); race.say('Bubble Aegis up', 1.4); }
    } else if (item === 'jam') {
      var bx = k.x - Math.cos(k.angle) * 40, by = k.y - Math.sin(k.angle) * 40;
      race.jams.push({ x: bx, y: by, owner: k.i, age: 0, arm: 1.2 });
      if (race.jams.length > 14) race.jams.shift();
      if (k.isPlayer) { CC.audio.jam(); race.say('Bramble Jam dropped', 1.4); }
    } else if (item === 'magnet') {
      k.magnet = 2.4; k.boost = Math.max(k.boost, 1.1);
      race.fx.push({ kind: 'burst', x: k.x, y: k.y, t: 0, color: '#f2a007' });
      if (k.isPlayer) { CC.audio.boost(); race.say('Magnet Star surge!', 1.4); }
    }
  };

  race.spinKart = function (k, cause) {
    if (k.spin > 0 || k.finished) return;
    if (k.shield > 0) {
      k.shield = 0;
      race.fx.push({ kind: 'burst', x: k.x, y: k.y, t: 0, color: '#3fa7d6' });
      if (k.isPlayer) race.say('Bubble saved you!', 1.6);
      return;
    }
    k.spin = 0.95; k.spinDir = (k.i % 2 === 0) ? 1 : -1;
    k.boost = 0; k.magnet = 0;
    for (var s = 0; s < 7; s++) {
      race.fx.push({ kind: 'star', x: k.x, y: k.y - 14, t: -s * 0.07, a: s / 7 * Math.PI * 2 });
    }
    if (k.isPlayer) { CC.audio.spin(); race.shake = 7; race.say(cause === 'jam' ? 'Jam slick! One spin…' : 'Spun out!', 1.6); }
  };

  function updateProgress(k) {
    var n = CC.TRACK.pts.length;
    var surf = CC.TRACK.surfaceAt(k.x, k.y, k.idx);
    k.surface = surf.kind;
    k.offroad = surf.kind === 'grass' || surf.kind === 'sand' || surf.kind === 'dirt';
    var delta = surf.idx - k.idx;
    if (delta > n / 2) delta -= n;
    if (delta < -n / 2) delta += n;
    /* Ignore wild jumps (shortcut re-entry is gradual; teleports never). */
    if (Math.abs(delta) < 120) k.progress += delta;
    k.idx = surf.idx;
    var lapNow = Math.floor(k.progress / n) + 1;
    if (lapNow > k.lap && race.state === 'racing') {
      k.lastLap = race.time - k.lapStart; k.lapStart = race.time;
      if (!k.bestLap || k.lastLap < k.bestLap) k.bestLap = k.lastLap;
      k.lap = lapNow;
      if (k.isPlayer && !k.finished) {
        if (lapNow === CC.LAPS) { race.say('Final lap!', 2); CC.audio.lap(); }
        else if (lapNow < CC.LAPS) { race.say('Lap ' + lapNow + ' / ' + CC.LAPS, 1.8); CC.audio.lap(); }
      }
      if (lapNow > CC.LAPS && !k.finished) {
        k.finished = true; k.finishTime = race.time;
        race.finishOrder.push(k);
        if (k.isPlayer) {
          race.state = 'finished'; CC.audio.finish(); CC.audio.engineOff();
          race.say(k.place === 1 ? 'You win the Cove Cup!' : 'Finished ' + ordinal(k.place), 4);
          for (var c = 0; c < 90; c++) {
            race.fx.push({ kind: 'confetti', x: k.x + (Math.random() - 0.5) * 520, y: k.y - 260 - Math.random() * 200, t: -Math.random() * 0.8, vx: (Math.random() - 0.5) * 60, vy: 90 + Math.random() * 90, color: ['#e63b2e', '#ffd23f', '#2e9be6', '#37b24d', '#f15bb5'][c % 5], a: Math.random() * 6 });
          }
        }
      }
    }
  }
  function ordinal(n) { return n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'); }
  race.ordinal = ordinal;

  function updatePlaces() {
    var sorted = race.karts.slice().sort(function (a, b) {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    sorted.forEach(function (k, i) { k.place = i + 1; });
    race.standings = sorted;
  }

  function collide() {
    var ks = race.karts;
    for (var i = 0; i < ks.length; i++) {
      for (var j = i + 1; j < ks.length; j++) {
        var a = ks[i], b = ks[j];
        var dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        if (d > 0.01 && d < 40) {
          var push = (40 - d) / 2, ux = dx / d, uy = dy / d;
          a.x -= ux * push; a.y -= uy * push;
          b.x += ux * push; b.y += uy * push;
          var rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
          if (rel < 0) {
            var impulse = -rel * 0.62;
            a.vx -= ux * impulse; a.vy -= uy * impulse;
            b.vx += ux * impulse; b.vy += uy * impulse;
            if ((a.isPlayer || b.isPlayer) && Math.abs(rel) > 130) { CC.audio.bump(); race.shake = Math.max(race.shake, 4); }
            /* A boosting kart shoves a rival into a single spin. */
            if (a.boost > 0 && b.spin <= 0 && a.bumpCool <= 0) { race.spinKart(b, 'shove'); a.bumpCool = 1.2; }
            if (b.boost > 0 && a.spin <= 0 && b.bumpCool <= 0) { race.spinKart(a, 'shove'); b.bumpCool = 1.2; }
          }
        }
      }
      /* Boulders on the shortcut are solid. */
      CC.TRACK.BOULDERS.forEach(function (rock) {
        var k = ks[i], dx = k.x - rock.x, dy = k.y - rock.y, d = Math.hypot(dx, dy);
        if (d > 0.01 && d < rock.r + 17) {
          k.x = rock.x + dx / d * (rock.r + 17);
          k.y = rock.y + dy / d * (rock.r + 17);
          var vn = k.vx * dx / d + k.vy * dy / d;
          if (vn < 0) { k.vx -= 1.5 * vn * dx / d; k.vy -= 1.5 * vn * dy / d; }
          if (k.isPlayer) CC.audio.bump();
        }
      });
    }
  }

  function pickups(dt) {
    race.boxes.forEach(function (box) {
      if (!box.active) { box.respawn -= dt; if (box.respawn <= 0) box.active = true; return; }
      for (var i = 0; i < race.karts.length; i++) {
        var k = race.karts[i];
        if (k.item || k.finished) continue;
        if (Math.hypot(k.x - box.x, k.y - box.y) < 34) {
          box.active = false; box.respawn = 4.5;
          k.item = CC.drawItem(k.place);
          k.aiItemTimer = 1.2 + Math.random() * 2.6;
          race.fx.push({ kind: 'burst', x: box.x, y: box.y, t: 0, color: '#ffd23f' });
          if (k.isPlayer) { CC.audio.pickup(); race.say(CC.ITEMS[k.item].name + ' — ' + CC.ITEMS[k.item].hint, 2.4); }
          break;
        }
      }
    });
    /* Boost pads */
    CC.TRACK.BOOSTS.forEach(function (b) {
      var p = CC.TRACK.at(b.f, b.lane);
      race.karts.forEach(function (k) {
        if (Math.hypot(k.x - p.x, k.y - p.y) < 52 && k.boost < 0.55) {
          k.boost = 0.95;
          race.fx.push({ kind: 'burst', x: p.x, y: p.y, t: 0, color: '#ff8c1a' });
          if (k.isPlayer) CC.audio.boost();
        }
      });
    });
    /* Jam slicks */
    race.jams = race.jams.filter(function (j) { j.age += dt; if (j.arm > 0) j.arm -= dt; return j.age < 26; });
    race.jams.forEach(function (j) {
      race.karts.forEach(function (k) {
        if (j.arm > 0 && k.i === j.owner) return;
        if (Math.hypot(k.x - j.x, k.y - j.y) < 30) race.spinKart(k, 'jam');
      });
    });
  }

  race.update = function (dt, input) {
    if (race.bannerT > 0) race.bannerT -= dt;
    race.fx = race.fx.filter(function (f) { f.t += dt; return f.t < 1.6; });
    race.skids.forEach(function (s) { s.t += dt; });
    race.skids = race.skids.filter(function (s) { return s.t < 14; });
    if (race.shake > 0) race.shake = Math.max(0, race.shake - dt * 22);

    if (race.state === 'countdown') {
      race.countT -= dt;
      var shown = Math.ceil(race.countT - 0.6);
      if (shown !== race.countShown && shown >= 0) {
        race.countShown = shown;
        CC.audio.countBeep(shown === 0);
      }
      if (race.countT <= 0.6) { race.state = 'racing'; race.say('GO!', 1.1); }
      updatePlaces();
      return;
    }
    if (race.state !== 'racing' && race.state !== 'finished') { updatePlaces(); return; }

    if (race.state === 'racing') race.time += dt;
    race.karts.forEach(function (k) {
      var control;
      if (k.finished) {
        control = CC.aiControl(k, race, dt); control.throttle *= 0.55;
      } else if (k.isPlayer) {
        control = input;
      } else {
        control = CC.aiControl(k, race, dt);
      }
      CC.stepKart(k, control, dt, race);
      updateProgress(k);
    });
    collide();
    pickups(dt);
    updatePlaces();

    var p = race.player;
    var lookX = p.x + p.vx * 0.42, lookY = p.y + p.vy * 0.42;
    race.camX += (lookX - race.camX) * Math.min(1, dt * 4.2);
    race.camY += (lookY - race.camY) * Math.min(1, dt * 4.2);
    var targetZoom = p.boost > 0 ? 0.94 : 1.02;
    race.camZoom += (targetZoom - race.camZoom) * Math.min(1, dt * 2);
    CC.audio.engine(Math.hypot(p.vx, p.vy) / 560, p.boost > 0);
  };

  /* ---- deterministic screenshot setups (?shot=grid|race|item|finish) ---- */
  race.setupShot = function (shot) {
    race.shot = shot;
    race.state = 'racing';
    var n = CC.TRACK.pts.length;
    function place(k, frac, lane, speed, lap) {
      var p = CC.TRACK.at(frac, lane);
      k.x = p.x; k.y = p.y; k.angle = p.angle;
      k.vx = Math.cos(p.angle) * speed; k.vy = Math.sin(p.angle) * speed;
      k.idx = p.idx; k.lap = lap;
      k.progress = (lap - 1) * n + frac * n;
      k.surface = 'asphalt';
    }
    if (shot === 'grid') {
      race.state = 'countdown'; race.countT = 2.6; race.countShown = 2; race.time = 0;
      var order = [1, 2, 3, 4, 0, 5, 6, 7];
      race.karts.forEach(function (k) {
        var fresh = CC.makeKart(k.i, order.indexOf(k.i));
        k.x = fresh.x; k.y = fresh.y; k.angle = fresh.angle; k.idx = fresh.idx;
        k.progress = fresh.progress; k.lap = 1; k.vx = 0; k.vy = 0;
      });
      race.camX = race.player.x + 335; race.camY = race.player.y - 30; race.camZoom = 0.86;
    } else if (shot === 'race') {
      race.time = 24.6;
      place(race.karts[1], 0.368, -0.45, 405, 2);
      place(race.karts[2], 0.362, 0.4, 398, 2);
      place(race.player, 0.356, -0.05, 412, 2);
      place(race.karts[3], 0.350, 0.55, 390, 2);
      place(race.karts[4], 0.345, -0.6, 384, 2);
      place(race.karts[5], 0.338, 0.15, 378, 2);
      place(race.karts[6], 0.330, -0.3, 370, 2);
      place(race.karts[7], 0.322, 0.5, 362, 2);
      race.player.item = 'chilli'; race.player.drifting = true; race.player.driftCharge = 0.9;
      race.player.angle += 0.34;
      race.karts[3].item = 'bubble'; race.karts[3].shield = 6;
      for (var s = 0; s < 26; s++) {
        var back = s * 13, a = race.player.angle;
        race.skids.push({ x: race.player.x - Math.cos(a) * back, y: race.player.y - Math.sin(a) * back + s * 1.6, a: a, t: s * 0.12 });
        if (s % 3 === 0) race.fx.push({ kind: 'smoke', x: race.player.x - Math.cos(a) * back, y: race.player.y - Math.sin(a) * back, t: s * 0.05, vx: 0, vy: 0 });
      }
      race.say('Lap 2 / 3 — Chilli Comet ready', 9);
      race.camX = race.player.x + 90; race.camY = race.player.y; race.camZoom = 1.0;
    } else if (shot === 'item') {
      race.time = 41.3;
      place(race.karts[1], 0.688, 0.45, 300, 3);
      place(race.player, 0.680, -0.25, 540, 3);
      place(race.karts[2], 0.672, 0.55, 360, 3);
      place(race.karts[3], 0.660, -0.55, 380, 3);
      place(race.karts[4], 0.652, 0.1, 372, 3);
      place(race.karts[5], 0.644, -0.35, 366, 3);
      place(race.karts[6], 0.636, 0.6, 358, 3);
      place(race.karts[7], 0.628, -0.1, 350, 3);
      race.player.boost = 1.2; race.player.shield = 7;
      var rival = race.karts[1];
      rival.spin = 0.55; rival.spinDir = 1; rival.angle += 2.4;
      var jamP = CC.TRACK.at(0.686, 0.42);
      race.jams.push({ x: jamP.x, y: jamP.y, owner: 0, age: 3, arm: 0 });
      for (var f = 0; f < 11; f++) {
        race.fx.push({ kind: 'flame', x: race.player.x - Math.cos(race.player.angle) * (26 + f * 17), y: race.player.y - Math.sin(race.player.angle) * (26 + f * 17), t: f * 0.055, vx: 0, vy: 0 });
        if (f % 2 === 0) race.fx.push({ kind: 'star', x: rival.x, y: rival.y - 16, t: f * 0.06, a: f / 8 * Math.PI * 2 });
      }
      race.say('Final lap — jam slick spins Pippa!', 9);
      race.camX = race.player.x + 110; race.camY = race.player.y - 20; race.camZoom = 1.0;
    } else if (shot === 'finish') {
      race.time = 52.4;
      place(race.player, 0.004, -0.15, 430, 3);
      race.player.progress = 3 * n + 8; race.player.lap = 4;
      race.player.finished = true; race.player.finishTime = 52.4;
      race.player.bestLap = 16.9; race.player.lastLap = 17.4;
      place(race.karts[1], 0.986, 0.4, 405, 3);
      place(race.karts[2], 0.978, -0.5, 398, 3);
      place(race.karts[3], 0.968, 0.15, 390, 3);
      place(race.karts[4], 0.958, -0.25, 384, 3);
      place(race.karts[5], 0.948, 0.55, 378, 3);
      place(race.karts[6], 0.938, -0.6, 370, 3);
      place(race.karts[7], 0.928, 0.05, 362, 3);
      race.finishOrder = [race.player];
      race.state = 'finished';
      race.say('You win the Cove Cup!', 9);
      for (var c = 0; c < 70; c++) {
        race.fx.push({ kind: 'confetti', x: race.player.x + ((c * 97) % 640) - 320, y: race.player.y - 240 + ((c * 61) % 300), t: (c % 10) * 0.09, vx: 0, vy: 60, color: ['#e63b2e', '#ffd23f', '#2e9be6', '#37b24d', '#f15bb5'][c % 5], a: c * 0.7 });
      }
      race.camX = race.player.x + 60; race.camY = race.player.y; race.camZoom = 0.95;
    }
    updatePlaces();
    if (shot === 'finish') race.player.place = 1;
  };

  updatePlaces();
  return race;
};

CC.fmtTime = function (t) {
  if (!t && t !== 0) return '--:--.-';
  var m = Math.floor(t / 60), s = t - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
};
