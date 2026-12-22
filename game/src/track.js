'use strict';
/* Comet Cove Kart — track definition.
   A closed Catmull-Rom loop sampled into a dense centreline. Everything
   spatial (surface tests, racing line, minimap, start grid) derives from
   that one sampled loop so the rules can never disagree with the paint. */
window.CC = window.CC || {};

CC.TRACK = (function () {
  /* Start/finish sits mid-way along the southern straight so the grid
     lines up on flat asphalt with the first item row in sight ahead. */
  var CONTROL = [
    [1120, 1540], [1720, 1480], [2140, 1240], [2260, 860],
    [1960, 590], [1510, 740], [1160, 540], [1210, 240], [810, 140],
    [450, 290], [300, 690], [560, 1000], [350, 1290], [520, 1480]
  ];
  var SAMPLES = 560;
  var WIDTH = 168;               // asphalt width in world px
  var pts = [];                  // centreline samples {x,y,tx,ty,nx,ny}

  function catmull(p0, p1, p2, p3, t) {
    var t2 = t * t, t3 = t2 * t;
    return [
      0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
      0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
    ];
  }
  (function build() {
    var n = CONTROL.length, per = Math.floor(SAMPLES / n), i, j;
    for (i = 0; i < n; i++) {
      for (j = 0; j < per; j++) {
        var p = catmull(CONTROL[(i + n - 1) % n], CONTROL[i], CONTROL[(i + 1) % n], CONTROL[(i + 2) % n], j / per);
        pts.push({ x: p[0], y: p[1], tx: 1, ty: 0, nx: 0, ny: 1 });
      }
    }
    for (i = 0; i < pts.length; i++) {
      var a = pts[(i + pts.length - 2) % pts.length], b = pts[(i + 2) % pts.length];
      var dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
      pts[i].tx = dx / len; pts[i].ty = dy / len;
      pts[i].nx = -pts[i].ty; pts[i].ny = pts[i].tx;
    }
  })();

  /* The cove shortcut: a dirt chord that cuts the eastern hairpin bulge.
     Shorter, but dirt grip is poor and two boulders pinch the line. */
  var SHORTCUT = [[2065, 1175], [1995, 930], [1935, 665]];
  var SHORTCUT_W = 96;
  var BOULDERS = [{ x: 2018, y: 1010, r: 30 }, { x: 1962, y: 790, r: 26 }];

  /* Sand traps sit just outside three corners: greedy lines pay for it. */
  var SAND = [
    { x: 2340, y: 700, rx: 150, ry: 105, rot: 0.5 },
    { x: 1330, y: 120, rx: 170, ry: 95, rot: -0.25 },
    { x: 205, y: 1010, rx: 130, ry: 165, rot: 0.3 },
    { x: 1560, y: 905, rx: 140, ry: 85, rot: 0.15 }
  ];

  /* Boost pads and item-box rows, addressed by centreline fraction. */
  var BOOSTS = [{ f: 0.205, lane: -0.35 }, { f: 0.52, lane: 0.3 }, { f: 0.845, lane: 0 }];
  var ITEM_ROWS = [0.055, 0.375, 0.675];

  function at(frac, lane) {
    var idx = ((Math.round(frac * pts.length) % pts.length) + pts.length) % pts.length;
    var p = pts[idx], off = (lane || 0) * (WIDTH / 2 - 26);
    return { x: p.x + p.nx * off, y: p.y + p.ny * off, angle: Math.atan2(p.ty, p.tx), idx: idx };
  }
  function nearest(x, y, hint) {
    /* Local search around a hint index, full search when no hint. */
    var best = -1, bestD = Infinity, i, d;
    if (hint == null) {
      for (i = 0; i < pts.length; i++) {
        d = (pts[i].x - x) * (pts[i].x - x) + (pts[i].y - y) * (pts[i].y - y);
        if (d < bestD) { bestD = d; best = i; }
      }
    } else {
      for (var k = -70; k <= 70; k++) {
        i = ((hint + k) % pts.length + pts.length) % pts.length;
        d = (pts[i].x - x) * (pts[i].x - x) + (pts[i].y - y) * (pts[i].y - y);
        if (d < bestD) { bestD = d; best = i; }
      }
    }
    return { idx: best, dist: Math.sqrt(bestD) };
  }
  function distToSegment(x, y, ax, ay, bx, by) {
    var vx = bx - ax, vy = by - ay, wx = x - ax, wy = y - ay;
    var t = Math.max(0, Math.min(1, (wx * vx + wy * vy) / (vx * vx + vy * vy || 1)));
    return Math.hypot(x - (ax + vx * t), y - (ay + vy * t));
  }
  function surfaceAt(x, y, hint) {
    var near = nearest(x, y, hint);
    if (near.dist <= WIDTH / 2) return { kind: 'asphalt', idx: near.idx, dist: near.dist };
    var i;
    for (i = 0; i < SHORTCUT.length - 1; i++) {
      if (distToSegment(x, y, SHORTCUT[i][0], SHORTCUT[i][1], SHORTCUT[i + 1][0], SHORTCUT[i + 1][1]) <= SHORTCUT_W / 2) {
        return { kind: 'dirt', idx: near.idx, dist: near.dist };
      }
    }
    for (i = 0; i < SAND.length; i++) {
      var s = SAND[i], dx = x - s.x, dy = y - s.y;
      var c = Math.cos(-s.rot), sn = Math.sin(-s.rot);
      var lx = dx * c - dy * sn, ly = dx * sn + dy * c;
      if ((lx * lx) / (s.rx * s.rx) + (ly * ly) / (s.ry * s.ry) <= 1) return { kind: 'sand', idx: near.idx, dist: near.dist };
    }
    if (near.dist <= WIDTH / 2 + 22) return { kind: 'curb', idx: near.idx, dist: near.dist };
    return { kind: 'grass', idx: near.idx, dist: near.dist };
  }

  /* Deterministic scenery: a seeded scatter kept clear of the asphalt. */
  function mulberry(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  var decor = [];
  (function scatter() {
    var rnd = mulberry(20261223), tries = 0;
    while (decor.length < 150 && tries < 4000) {
      tries++;
      var x = 60 + rnd() * 2480, y = 40 + rnd() * 1620;
      if (nearest(x, y).dist < WIDTH / 2 + 70) continue;
      var onShortcut = false;
      for (var i = 0; i < SHORTCUT.length - 1; i++) {
        if (distToSegment(x, y, SHORTCUT[i][0], SHORTCUT[i][1], SHORTCUT[i + 1][0], SHORTCUT[i + 1][1]) < 95) onShortcut = true;
      }
      if (onShortcut) continue;
      var roll = rnd();
      decor.push({ x: x, y: y, kind: roll < 0.55 ? 'pine' : roll < 0.8 ? 'round' : roll < 0.93 ? 'rock' : 'flower', s: 0.75 + rnd() * 0.8, hue: rnd() });
    }
  })();

  var bounds = { minX: 0, minY: 0, maxX: 2600, maxY: 1720 };
  return {
    pts: pts, WIDTH: WIDTH, SHORTCUT: SHORTCUT, SHORTCUT_W: SHORTCUT_W,
    BOULDERS: BOULDERS, SAND: SAND, BOOSTS: BOOSTS, ITEM_ROWS: ITEM_ROWS,
    decor: decor, bounds: bounds, at: at, nearest: nearest, surfaceAt: surfaceAt
  };
})();
