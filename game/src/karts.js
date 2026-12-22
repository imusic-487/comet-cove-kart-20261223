'use strict';
/* Comet Cove Kart — racers, driving physics and rival AI.
   Physics is a simple bicycle-flavoured model: velocity is split into
   forward/lateral parts, lateral grip bleeds sideways slide, and holding
   drift loosens that grip while charging a mini-boost. */
window.CC = window.CC || {};

CC.RACERS = [
  { name: 'You',    body: '#e63b2e', trim: '#ffd23f', helmet: '#ffffff', skill: 1.00 },
  { name: 'Pippa',  body: '#2e9be6', trim: '#ffffff', helmet: '#ffd23f', skill: 0.965 },
  { name: 'Bram',   body: '#37b24d', trim: '#eaffea', helmet: '#e63b2e', skill: 0.945 },
  { name: 'Noor',   body: '#f2a007', trim: '#5b3a00', helmet: '#2e9be6', skill: 0.93 },
  { name: 'Tilda',  body: '#9b5de5', trim: '#ffe5ff', helmet: '#00c2a8', skill: 0.915 },
  { name: 'Oskar',  body: '#00c2a8', trim: '#ffffff', helmet: '#f15bb5', skill: 0.90 },
  { name: 'Mabel',  body: '#f15bb5', trim: '#ffffff', helmet: '#37b24d', skill: 0.885 },
  { name: 'Rune',   body: '#4361ee', trim: '#ffd23f', helmet: '#ffffff', skill: 0.87 }
];

CC.makeKart = function (i, gridSlot) {
  var def = CC.RACERS[i];
  /* Two-by-four starting grid just behind the start/finish line. */
  var row = Math.floor(gridSlot / 2), col = gridSlot % 2;
  var back = 46 + row * 62, lane = col === 0 ? -0.42 : 0.42;
  var start = CC.TRACK.at(0, 0);
  var p = CC.TRACK.pts[(CC.TRACK.pts.length - Math.round(back / 9)) % CC.TRACK.pts.length];
  var off = lane * (CC.TRACK.WIDTH / 2 - 30);
  return {
    i: i, name: def.name, body: def.body, trim: def.trim, helmet: def.helmet,
    skill: def.skill, isPlayer: i === 0,
    x: p.x + p.nx * off, y: p.y + p.ny * off,
    angle: Math.atan2(start.ty || p.ty, start.tx || p.tx),
    vx: 0, vy: 0, steerVis: 0,
    idx: CC.TRACK.nearest(p.x, p.y).idx, progress: -back / 9,
    lap: 1, place: gridSlot + 1, finished: false, finishTime: 0,
    item: null, boost: 0, shield: 0, magnet: 0, spin: 0, spinDir: 1,
    driftCharge: 0, drifting: false, offroad: false, surface: 'asphalt',
    laneBias: (i % 3 - 1) * 0.34, aiItemTimer: 2 + i * 0.7, wobble: i * 1.37,
    lapStart: 0, lastLap: 0, bestLap: 0, bumpCool: 0
  };
};

var SURFACE = {
  asphalt: { grip: 9.5, drag: 0.55, top: 1.0 },
  curb:    { grip: 8.0, drag: 0.85, top: 0.92 },
  dirt:    { grip: 4.6, drag: 1.15, top: 0.86 },
  grass:   { grip: 3.4, drag: 2.1,  top: 0.55 },
  sand:    { grip: 2.6, drag: 3.0,  top: 0.42 }
};

/* control: {throttle:-1..1, steer:-1..1, drift:bool} */
CC.stepKart = function (k, control, dt, race) {
  var surf = SURFACE[k.surface] || SURFACE.asphalt;
  var fx = Math.cos(k.angle), fy = Math.sin(k.angle);
  var fwd = k.vx * fx + k.vy * fy;
  var latX = k.vx - fx * fwd, latY = k.vy - fy * fwd;
  var speed = Math.hypot(k.vx, k.vy);

  if (k.spin > 0) {
    k.spin -= dt;
    k.angle += k.spinDir * (Math.PI * 2 / 0.95) * dt;   // exactly one full turn
    k.vx *= Math.max(0, 1 - 3.2 * dt); k.vy *= Math.max(0, 1 - 3.2 * dt);
    k.drifting = false; k.driftCharge = 0;
    k.x += k.vx * dt; k.y += k.vy * dt;
    return;
  }

  var boosting = k.boost > 0 || k.magnet > 0;
  if (k.boost > 0) k.boost -= dt;
  if (k.magnet > 0) k.magnet -= dt;
  if (k.shield > 0) k.shield -= dt;
  if (k.bumpCool > 0) k.bumpCool -= dt;

  /* Steering bites harder with speed, and drift sharpens the turn. */
  var wantDrift = control.drift && Math.abs(control.steer) > 0.15 && fwd > 150;
  if (wantDrift && !k.drifting) { k.drifting = true; k.driftCharge = 0; }
  if (!wantDrift && k.drifting) {
    k.drifting = false;
    if (k.driftCharge > 0.85) { k.boost = Math.max(k.boost, 0.85); race.fx.push({ kind: 'boostring', x: k.x, y: k.y, t: 0, color: '#ffd23f' }); if (k.isPlayer) CC.audio.boost(); }
    else if (k.driftCharge > 0.45) { k.boost = Math.max(k.boost, 0.45); if (k.isPlayer) CC.audio.boost(); }
    k.driftCharge = 0;
  }
  if (k.drifting) {
    k.driftCharge = Math.min(1.2, k.driftCharge + dt);
    if (k.isPlayer && Math.random() < 0.35) CC.audio.drift();
    race.fx.push({ kind: 'smoke', x: k.x - fx * 16, y: k.y - fy * 16, t: 0, vx: -k.vx * 0.12, vy: -k.vy * 0.12 });
    race.skids.push({ x: k.x - fx * 14, y: k.y - fy * 14, a: k.angle, t: 0 });
    if (race.skids.length > 900) race.skids.splice(0, 200);
  }

  var turnRate = 2.55 * Math.min(1, Math.abs(fwd) / 190) * (k.drifting ? 1.45 : 1);
  if (fwd < -5) turnRate = -turnRate * 0.7;
  k.angle += control.steer * turnRate * dt;
  k.steerVis += (control.steer - k.steerVis) * Math.min(1, dt * 10);
  fx = Math.cos(k.angle); fy = Math.sin(k.angle);
  fwd = k.vx * fx + k.vy * fy;
  latX = k.vx - fx * fwd; latY = k.vy - fy * fwd;

  var topSpeed = 438 * surf.top * (k.isPlayer ? 1 : k.skill);
  if (boosting) topSpeed = Math.max(topSpeed, 585);
  var accel = 335;
  if (control.throttle > 0) {
    var room = Math.max(0, 1 - fwd / (topSpeed * 1.12));
    k.vx += fx * accel * control.throttle * (0.35 + room) * dt;
    k.vy += fy * accel * control.throttle * (0.35 + room) * dt;
  } else if (control.throttle < 0) {
    if (fwd > 25) { k.vx -= fx * 520 * dt; k.vy -= fy * 520 * dt; }
    else { k.vx += fx * 190 * control.throttle * dt; k.vy += fy * 190 * control.throttle * dt; }
  }
  if (boosting) { k.vx += fx * 560 * dt; k.vy += fy * 560 * dt; }

  /* Magnet Star: a gentle hand pulls the kart back to the racing line. */
  if (k.magnet > 0) {
    var c = CC.TRACK.pts[k.idx];
    k.vx += (c.x - k.x) * 2.6 * dt; k.vy += (c.y - k.y) * 2.6 * dt;
  }

  /* Grip bleeds lateral slide; drag bleeds everything. */
  var grip = k.drifting ? surf.grip * 0.34 : surf.grip;
  var latKeep = Math.exp(-grip * dt);
  var dragKeep = Math.exp(-surf.drag * (control.throttle === 0 ? 1.5 : 0.55) * dt);
  fwd = k.vx * fx + k.vy * fy;
  latX = (k.vx - fx * fwd) * latKeep; latY = (k.vy - fy * fwd) * latKeep;
  k.vx = (fx * fwd + latX) * dragKeep;
  k.vy = (fy * fwd + latY) * dragKeep;

  /* Soft cap so boosts feel fast but never uncontrollable. */
  speed = Math.hypot(k.vx, k.vy);
  var cap = boosting ? 610 : 470;
  if (speed > cap) { k.vx *= cap / speed; k.vy *= cap / speed; }

  k.x += k.vx * dt; k.y += k.vy * dt;
  if (boosting && Math.random() < 0.85) {
    race.fx.push({ kind: 'flame', x: k.x - fx * 22, y: k.y - fy * 22, t: 0, vx: -fx * 130, vy: -fy * 130 });
  }
  if (k.offroad && speed > 120 && Math.random() < 0.5) {
    race.fx.push({ kind: 'dust', x: k.x, y: k.y, t: 0, vx: -k.vx * 0.2, vy: -k.vy * 0.2 });
  }
};

/* Rival brains: chase a point ahead on the centreline with a personal lane,
   brake for sharp curvature, take the dirt shortcut sometimes, use items. */
CC.aiControl = function (k, race, dt) {
  var pts = CC.TRACK.pts, n = pts.length;
  var speed = Math.hypot(k.vx, k.vy);
  var look = Math.round(16 + speed * 0.075);
  var targetIdx = (k.idx + look) % n;
  var lane = k.laneBias + Math.sin(race.time * 0.35 + k.wobble) * 0.22;

  /* A couple of rivals gamble on the shortcut when they reach its mouth. */
  var frac = k.idx / n;
  if ((k.i === 2 || k.i === 5) && frac > 0.115 && frac < 0.245) {
    var wp = frac < 0.175 ? CC.TRACK.SHORTCUT[1] : CC.TRACK.SHORTCUT[2];
    return steerToward(k, wp[0], wp[1], 0.92);
  }

  var t = pts[targetIdx];
  var off = lane * (CC.TRACK.WIDTH / 2 - 30);
  var tx = t.x + t.nx * off, ty = t.y + t.ny * off;

  /* Avoid a jam slick or a boulder dead ahead with a lane swerve. */
  race.jams.forEach(function (j) {
    var d = Math.hypot(j.x - k.x, j.y - k.y);
    if (d < 120) { tx += (k.x - j.x) * 0.8; ty += (k.y - j.y) * 0.8; }
  });

  var ahead = pts[(k.idx + 46) % n], here = pts[k.idx];
  var curve = Math.abs(Math.atan2(ahead.ty, ahead.tx) - Math.atan2(here.ty, here.tx));
  if (curve > Math.PI) curve = Math.PI * 2 - curve;
  var throttle = curve > 0.85 && speed > 330 ? 0.25 : 1;

  /* Mild rubber-banding keeps the pack honest but beatable. */
  var player = race.karts[0];
  var gap = (player.progress - k.progress) / n;   // laps ahead of this rival
  var pace = 1 + Math.max(-0.035, Math.min(0.045, gap * 0.09));
  throttle *= pace;

  if (k.item) {
    k.aiItemTimer -= dt;
    if (k.aiItemTimer <= 0) { race.useItem(k); k.aiItemTimer = 2.5 + Math.random() * 3.5; }
  }
  var c = steerToward(k, tx, ty, throttle);
  c.drift = Math.abs(c.steer) > 0.72 && speed > 300 && curve > 0.5;
  return c;
};

function steerToward(k, tx, ty, throttle) {
  var want = Math.atan2(ty - k.y, tx - k.x);
  var diff = want - k.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return { throttle: throttle, steer: Math.max(-1, Math.min(1, diff * 2.4)), drift: false };
}
