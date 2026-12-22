'use strict';
/* Comet Cove Kart — canvas renderer.
   Layered paint: meadow, sand, dirt shortcut, curbs, asphalt, markings,
   pads, boxes, jam, skids, karts, particles, then screen-space vignette.
   The minimap and HUD live in the DOM shell; this file owns the world. */
window.CC = window.CC || {};

CC.render = (function () {
  var T = CC.TRACK;

  function pathFrom(pts, close) {
    return function (ctx) {
      ctx.beginPath();
      pts.forEach(function (p, i) { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
      if (close) ctx.closePath();
    };
  }
  var centrePath = pathFrom(T.pts, true);

  function strokeLoop(ctx, width, style, dash, dashOffset) {
    ctx.save();
    ctx.lineWidth = width; ctx.strokeStyle = style;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (dash) { ctx.setLineDash(dash); ctx.lineDashOffset = dashOffset || 0; }
    centrePath(ctx); ctx.stroke();
    ctx.restore();
  }

  function drawMeadow(ctx, view) {
    ctx.fillStyle = '#58a83c';
    ctx.fillRect(view.x0, view.y0, view.w, view.h);
    /* Mown stripes + deterministic grass tufts, clipped to the view. */
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.055)';
    var stripe = 180;
    for (var x = Math.floor(view.x0 / stripe) * stripe; x < view.x0 + view.w; x += stripe * 2) {
      ctx.fillRect(x, view.y0, stripe, view.h);
    }
    ctx.fillStyle = 'rgba(30,90,25,0.35)';
    for (var i = 0; i < 260; i++) {
      var gx = ((i * 733) % 2600), gy = ((i * 389) % 1720);
      if (gx < view.x0 - 20 || gx > view.x0 + view.w + 20 || gy < view.y0 - 20 || gy > view.y0 + view.h + 20) continue;
      ctx.fillRect(gx, gy, 3, 9); ctx.fillRect(gx + 5, gy + 2, 3, 7);
    }
    ctx.restore();
    /* The cove itself, glittering in the south-east corner. */
    ctx.save();
    var grad = ctx.createRadialGradient(2520, 1660, 60, 2520, 1660, 620);
    grad.addColorStop(0, '#7fd4e8'); grad.addColorStop(0.7, '#3fa7d6'); grad.addColorStop(1, 'rgba(63,167,214,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(2520, 1660, 620, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3;
    for (var w = 0; w < 5; w++) {
      ctx.beginPath();
      ctx.arc(2520, 1660, 210 + w * 78, Math.PI * 0.9, Math.PI * 1.55);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSandAndShortcut(ctx) {
    T.SAND.forEach(function (s) {
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.rot);
      ctx.fillStyle = '#ecd28a';
      ctx.beginPath(); ctx.ellipse(0, 0, s.rx, s.ry, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(190,150,70,0.5)';
      for (var i = 0; i < 14; i++) {
        ctx.beginPath();
        ctx.arc(((i * 67) % (s.rx * 2)) - s.rx, ((i * 41) % (s.ry * 2)) - s.ry, 4 + (i % 4), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
    /* Dirt shortcut with wheel ruts and a hand-painted sign. */
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath();
    T.SHORTCUT.forEach(function (p, i) { if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); });
    ctx.lineWidth = T.SHORTCUT_W; ctx.strokeStyle = '#b07a45'; ctx.stroke();
    ctx.lineWidth = T.SHORTCUT_W - 18; ctx.strokeStyle = '#c68d52'; ctx.stroke();
    ctx.setLineDash([26, 30]); ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(90,55,25,0.55)';
    ctx.beginPath();
    T.SHORTCUT.forEach(function (p, i) { if (i === 0) ctx.moveTo(p[0] - 20, p[1]); else ctx.lineTo(p[0] - 20, p[1]); });
    ctx.stroke();
    ctx.beginPath();
    T.SHORTCUT.forEach(function (p, i) { if (i === 0) ctx.moveTo(p[0] + 20, p[1]); else ctx.lineTo(p[0] + 20, p[1]); });
    ctx.stroke();
    ctx.setLineDash([]);
    T.BOULDERS.forEach(function (r) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath(); ctx.ellipse(r.x + 6, r.y + 9, r.r, r.r * 0.72, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8d9299';
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#aeb4bb';
      ctx.beginPath(); ctx.arc(r.x - r.r * 0.3, r.y - r.r * 0.32, r.r * 0.55, 0, Math.PI * 2); ctx.fill();
    });
    /* Shortcut signpost */
    ctx.translate(2115, 1215); ctx.rotate(0.5);
    ctx.fillStyle = '#6b4423'; ctx.fillRect(-4, -6, 8, 44);
    ctx.fillStyle = '#f7e8c3'; roundRect(ctx, -52, -42, 104, 38, 7); ctx.fill();
    ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 3; roundRect(ctx, -52, -42, 104, 38, 7); ctx.stroke();
    ctx.fillStyle = '#6b4423'; ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.fillText('DIRT CUT →', 0, -17);
    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawTrack(ctx, time) {
    strokeLoop(ctx, T.WIDTH + 34, '#e8e3d5');                 // apron
    /* Red/white curbs painted segment by segment: a dashed thick stroke
       collapses into slivers on curves, alternating arcs stay crisp. */
    ctx.save();
    ctx.lineWidth = T.WIDTH + 26; ctx.lineJoin = 'round'; ctx.lineCap = 'butt';
    var seg = 11;
    for (var ci = 0; ci < T.pts.length; ci += seg) {
      ctx.strokeStyle = (ci / seg) % 2 ? '#ffffff' : '#d63a2f';
      ctx.beginPath();
      for (var cj = 0; cj <= seg; cj++) {
        var cp = T.pts[(ci + cj) % T.pts.length];
        if (cj === 0) ctx.moveTo(cp.x, cp.y); else ctx.lineTo(cp.x, cp.y);
      }
      ctx.stroke();
    }
    ctx.restore();
    strokeLoop(ctx, T.WIDTH, '#3c4148');                      // asphalt
    strokeLoop(ctx, T.WIDTH - 10, '#454b54');
    strokeLoop(ctx, 5, 'rgba(255,255,255,0.75)', [34, 40], -time * 0); // centre dashes
    /* Start/finish checker band + gantry posts. */
    var p = T.pts[0];
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(p.ty, p.tx));
    var half = T.WIDTH / 2, cell = T.WIDTH / 8;
    for (var r = 0; r < 2; r++) {
      for (var c = 0; c < 8; c++) {
        ctx.fillStyle = (r + c) % 2 ? '#14161a' : '#ffffff';
        ctx.fillRect(-cell / 1.4 + r * cell / 1.4, -half + c * cell, cell / 1.4, cell);
      }
    }
    ctx.fillStyle = '#243447';
    ctx.fillRect(-8, -half - 46, 16, 46); ctx.fillRect(-8, half, 16, 46);
    ctx.restore();
    /* Grid slots */
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 3;
    for (var g = 0; g < 8; g++) {
      var row = Math.floor(g / 2), col = g % 2;
      var back = 46 + row * 62;
      var gp = T.pts[(T.pts.length - Math.round(back / 9)) % T.pts.length];
      var off = (col === 0 ? -0.42 : 0.42) * (T.WIDTH / 2 - 30);
      ctx.save();
      ctx.translate(gp.x + gp.nx * off, gp.y + gp.ny * off);
      ctx.rotate(Math.atan2(gp.ty, gp.tx));
      ctx.strokeRect(-26, -19, 52, 38);
      ctx.restore();
    }
    ctx.restore();
    /* Boost pads: orange chevrons that pulse. */
    T.BOOSTS.forEach(function (b, bi) {
      var bp = T.at(b.f, b.lane);
      ctx.save(); ctx.translate(bp.x, bp.y); ctx.rotate(bp.angle);
      var pulse = 0.75 + 0.25 * Math.sin(time * 6 + bi * 2);
      ctx.globalAlpha = pulse;
      for (var i = 0; i < 3; i++) {
        ctx.fillStyle = i === 1 ? '#ffd23f' : '#ff8c1a';
        ctx.beginPath();
        var ox = -30 + i * 26;
        ctx.moveTo(ox, -34); ctx.lineTo(ox + 22, 0); ctx.lineTo(ox, 34);
        ctx.lineTo(ox + 10, 0); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    });
  }

  function drawDecor(ctx, view) {
    T.decor.forEach(function (d) {
      if (d.x < view.x0 - 90 || d.x > view.x0 + view.w + 90 || d.y < view.y0 - 90 || d.y > view.y0 + view.h + 90) return;
      ctx.save(); ctx.translate(d.x, d.y); ctx.scale(d.s, d.s);
      if (d.kind === 'pine') {
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.beginPath(); ctx.ellipse(7, 12, 30, 13, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#6b4423'; ctx.fillRect(-4, 4, 8, 18);
        ['#1e6b34', '#278544', '#33a355'].forEach(function (col, i) {
          ctx.fillStyle = col;
          ctx.beginPath();
          var w = 34 - i * 8, top = -52 + i * 20;
          ctx.moveTo(0, top); ctx.lineTo(w, top + 38); ctx.lineTo(-w, top + 38);
          ctx.closePath(); ctx.fill();
        });
      } else if (d.kind === 'round') {
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.beginPath(); ctx.ellipse(8, 14, 32, 14, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#6b4423'; ctx.fillRect(-4, 2, 8, 20);
        ctx.fillStyle = d.hue > 0.5 ? '#2f9448' : '#3fae5a';
        [[0, -22, 30], [-20, -8, 21], [20, -8, 21]].forEach(function (c) {
          ctx.beginPath(); ctx.arc(c[0], c[1], c[2], 0, Math.PI * 2); ctx.fill();
        });
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.beginPath(); ctx.arc(-10, -32, 12, 0, Math.PI * 2); ctx.fill();
      } else if (d.kind === 'rock') {
        ctx.fillStyle = '#9aa0a6';
        ctx.beginPath(); ctx.ellipse(0, 0, 20, 14, 0.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#bcc2c9';
        ctx.beginPath(); ctx.ellipse(-5, -5, 11, 7, 0.4, 0, Math.PI * 2); ctx.fill();
      } else {
        var cols = ['#ffd23f', '#f15bb5', '#ffffff', '#ff8c1a'];
        for (var i = 0; i < 6; i++) {
          ctx.fillStyle = cols[i % 4];
          ctx.beginPath();
          ctx.arc(Math.cos(i * 1.7) * 16, Math.sin(i * 2.3) * 11, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    });
  }

  function drawBoxes(ctx, race, time) {
    race.boxes.forEach(function (box) {
      if (!box.active) return;
      var bob = Math.sin(time * 3.2 + box.phase) * 4;
      ctx.save(); ctx.translate(box.x, box.y + bob);
      ctx.rotate(Math.sin(time * 2 + box.phase) * 0.16);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.ellipse(3, 20 - bob, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
      var grad = ctx.createLinearGradient(-19, -19, 19, 19);
      grad.addColorStop(0, '#ffe873'); grad.addColorStop(0.55, '#ffb703'); grad.addColorStop(1, '#fb8500');
      ctx.fillStyle = grad;
      roundRect(ctx, -19, -19, 38, 38, 8); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.5; roundRect(ctx, -19, -19, 38, 38, 8); ctx.stroke();
      ctx.fillStyle = '#7a3b00'; ctx.font = '900 27px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('?', 0, 2);
      ctx.restore();
    });
    race.jams.forEach(function (j) {
      ctx.save(); ctx.translate(j.x, j.y);
      ctx.fillStyle = 'rgba(90,25,110,0.88)';
      ctx.beginPath(); ctx.ellipse(0, 0, 30, 21, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(160,70,190,0.85)';
      ctx.beginPath(); ctx.ellipse(-8, -5, 16, 9, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e9c6ff';
      [[-14, 4], [6, -9], [15, 6]].forEach(function (b) {
        ctx.beginPath(); ctx.arc(b[0], b[1], 3.4, 0, Math.PI * 2); ctx.fill();
      });
      ctx.restore();
    });
  }

  function drawKart(ctx, k, time) {
    ctx.save(); ctx.translate(k.x, k.y);
    /* shadow */
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(4, 8, 27, 17, k.angle, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(k.angle);
    /* wheels (front pair follows steering) */
    ctx.fillStyle = '#191c20';
    [[15, -17, k.steerVis * 0.45], [15, 17, k.steerVis * 0.45], [-16, -18, 0], [-16, 18, 0]].forEach(function (w) {
      ctx.save(); ctx.translate(w[0], w[1]); ctx.rotate(w[2]);
      roundRect(ctx, -9, -5.5, 18, 11, 4); ctx.fill();
      ctx.fillStyle = '#c8ccd2'; ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#191c20';
      ctx.restore();
    });
    /* chassis + nose */
    ctx.fillStyle = k.body;
    roundRect(ctx, -24, -15, 46, 30, 10); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(18, -13); ctx.lineTo(34, -5); ctx.lineTo(34, 5); ctx.lineTo(18, 13);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = k.trim;
    roundRect(ctx, -24, -15, 46, 7, 4); ctx.fill();
    roundRect(ctx, -24, 8, 46, 7, 4); ctx.fill();
    ctx.fillRect(24, -4, 10, 8);
    /* rear spoiler */
    ctx.fillStyle = '#22262d';
    roundRect(ctx, -30, -20, 9, 40, 3); ctx.fill();
    ctx.fillStyle = k.trim; ctx.fillRect(-30, -20, 9, 6); ctx.fillRect(-30, 14, 9, 6);
    /* seat + driver */
    ctx.fillStyle = '#2b2f36';
    roundRect(ctx, -13, -11, 22, 22, 7); ctx.fill();
    ctx.fillStyle = k.body;
    ctx.beginPath(); ctx.arc(-2, 0, 10.5, 0, Math.PI * 2); ctx.fill();   // race suit
    ctx.fillStyle = k.helmet;
    ctx.beginPath(); ctx.arc(1, 0, 9.5, 0, Math.PI * 2); ctx.fill();    // helmet
    ctx.fillStyle = 'rgba(20,30,45,0.9)';
    ctx.beginPath(); ctx.ellipse(6.5, 0, 4.6, 7, 0, 0, Math.PI * 2); ctx.fill(); // visor
    ctx.fillStyle = k.body; ctx.fillRect(-8, -2.5, 9, 5);               // helmet stripe
    /* steering wheel */
    ctx.strokeStyle = '#14161a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(13, 0, 6.5, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();

    /* number roundel + name plate (screen-aligned for legibility) */
    ctx.save(); ctx.translate(k.x, k.y);
    if (k.shield > 0) {
      ctx.strokeStyle = 'rgba(120,210,255,0.9)'; ctx.lineWidth = 3.5;
      ctx.fillStyle = 'rgba(120,210,255,0.16)';
      ctx.beginPath(); ctx.arc(0, 0, 40 + Math.sin(time * 5 + k.i) * 2.5, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath(); ctx.arc(-14, -17, 6, 0, Math.PI * 2); ctx.fill();
    }
    if (k.isPlayer) {
      var bobY = -46 + Math.sin(time * 4) * 3;
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath();
      ctx.moveTo(0, bobY + 13); ctx.lineTo(-9, bobY); ctx.lineTo(9, bobY);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#7a4d00'; ctx.lineWidth = 1.6; ctx.stroke();
    }
    ctx.font = '700 13px system-ui, sans-serif'; ctx.textAlign = 'center';
    var label = k.place + ' · ' + k.name;
    var w = ctx.measureText(label).width + 14;
    ctx.fillStyle = k.isPlayer ? 'rgba(180,30,20,0.88)' : 'rgba(18,24,34,0.72)';
    roundRect(ctx, -w / 2, -40, w, 19, 9); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, -30);
    ctx.restore();
  }

  function drawFx(ctx, race) {
    race.skids.forEach(function (s) {
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.a);
      ctx.fillStyle = 'rgba(15,15,18,' + Math.max(0, 0.4 - s.t * 0.025) + ')';
      ctx.fillRect(-7, -14, 14, 5); ctx.fillRect(-7, 9, 14, 5);
      ctx.restore();
    });
    race.fx.forEach(function (f) {
      if (f.t < 0) return;
      ctx.save();
      if (f.kind === 'smoke' || f.kind === 'dust') {
        var r = 7 + f.t * 26;
        ctx.fillStyle = f.kind === 'smoke'
          ? 'rgba(235,238,242,' + Math.max(0, 0.5 - f.t * 0.45) + ')'
          : 'rgba(190,150,95,' + Math.max(0, 0.55 - f.t * 0.5) + ')';
        ctx.beginPath();
        ctx.arc(f.x + (f.vx || 0) * f.t, f.y + (f.vy || 0) * f.t, r, 0, Math.PI * 2);
        ctx.fill();
      } else if (f.kind === 'flame') {
        var fr = Math.max(2, 15 - f.t * 22);
        ctx.fillStyle = f.t < 0.14 ? '#ffd23f' : f.t < 0.3 ? '#ff8c1a' : 'rgba(230,59,46,0.75)';
        ctx.beginPath(); ctx.arc(f.x, f.y, fr, 0, Math.PI * 2); ctx.fill();
      } else if (f.kind === 'burst' || f.kind === 'boostring') {
        ctx.strokeStyle = f.color || '#ffd23f';
        ctx.globalAlpha = Math.max(0, 1 - f.t * 1.6);
        ctx.lineWidth = 4.5;
        ctx.beginPath(); ctx.arc(f.x, f.y, 12 + f.t * 74, 0, Math.PI * 2); ctx.stroke();
      } else if (f.kind === 'star') {
        var a = f.a + f.t * 7;
        var sx = f.x + Math.cos(a) * 24, sy = f.y + Math.sin(a) * 9;
        ctx.fillStyle = '#ffd23f';
        ctx.translate(sx, sy); ctx.rotate(a);
        ctx.beginPath();
        for (var i = 0; i < 10; i++) {
          var rr = i % 2 ? 3.6 : 8.5, aa = i / 10 * Math.PI * 2;
          if (i === 0) ctx.moveTo(Math.cos(aa) * rr, Math.sin(aa) * rr);
          else ctx.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr);
        }
        ctx.closePath(); ctx.fill();
      } else if (f.kind === 'confetti') {
        ctx.translate(f.x + (f.vx || 0) * f.t, f.y + (f.vy || 0) * f.t);
        ctx.rotate((f.a || 0) + f.t * 6);
        ctx.fillStyle = f.color;
        ctx.globalAlpha = Math.max(0, 1 - f.t * 0.55);
        ctx.fillRect(-5, -3, 10, 6);
      }
      ctx.restore();
    });
  }

  function draw(ctx, race, W, H, time) {
    var zoom = race.camZoom;
    var shakeX = race.shake ? (Math.random() - 0.5) * race.shake : 0;
    var shakeY = race.shake ? (Math.random() - 0.5) * race.shake : 0;
    ctx.save();
    ctx.translate(W / 2 + shakeX, H / 2 + shakeY);
    ctx.scale(zoom, zoom);
    ctx.translate(-race.camX, -race.camY);
    var view = { x0: race.camX - W / zoom / 2 - 60, y0: race.camY - H / zoom / 2 - 60, w: W / zoom + 120, h: H / zoom + 120 };
    drawMeadow(ctx, view);
    drawSandAndShortcut(ctx);
    drawTrack(ctx, time);
    drawDecor(ctx, view);
    drawBoxes(ctx, race, time);
    /* karts sorted so southern ones overlap northern ones naturally */
    race.karts.slice().sort(function (a, b) { return a.y - b.y; })
      .forEach(function (k) { drawKart(ctx, k, time); });
    drawFx(ctx, race);
    ctx.restore();

    /* speed lines while boosting */
    var p = race.player;
    if (p.boost > 0 && race.state === 'racing') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 3;
      for (var i = 0; i < 14; i++) {
        var ang = (i / 14) * Math.PI * 2 + (time * 2 % 0.4);
        var r0 = Math.min(W, H) * 0.42, r1 = r0 + 70 + (i % 3) * 26;
        ctx.beginPath();
        ctx.moveTo(W / 2 + Math.cos(ang) * r0, H / 2 + Math.sin(ang) * r0);
        ctx.lineTo(W / 2 + Math.cos(ang) * r1, H / 2 + Math.sin(ang) * r1);
        ctx.stroke();
      }
      ctx.restore();
    }
    /* soft vignette */
    var vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,20,10,0.28)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  }

  function drawMinimap(ctx, race, w, h) {
    ctx.clearRect(0, 0, w, h);
    var b = T.bounds;
    var sx = w / (b.maxX - b.minX), sy = h / (b.maxY - b.minY);
    var s = Math.min(sx, sy) * 0.94;
    var ox = (w - (b.maxX - b.minX) * s) / 2, oy = (h - (b.maxY - b.minY) * s) / 2;
    function map(x, y) { return [ox + (x - b.minX) * s, oy + (y - b.minY) * s]; }
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.beginPath();
    T.pts.forEach(function (p, i) {
      var m = map(p.x, p.y);
      if (i === 0) ctx.moveTo(m[0], m[1]); else ctx.lineTo(m[0], m[1]);
    });
    ctx.closePath();
    ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.stroke();
    ctx.lineWidth = 5.5; ctx.strokeStyle = '#3c4148'; ctx.stroke();
    /* shortcut hint */
    ctx.beginPath();
    T.SHORTCUT.forEach(function (p, i) {
      var m = map(p[0], p[1]);
      if (i === 0) ctx.moveTo(m[0], m[1]); else ctx.lineTo(m[0], m[1]);
    });
    ctx.setLineDash([3, 3]); ctx.lineWidth = 3; ctx.strokeStyle = '#c68d52'; ctx.stroke();
    ctx.setLineDash([]);
    /* start tick */
    var st = map(T.pts[0].x, T.pts[0].y);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(st[0] - 2, st[1] - 6, 4, 12);
    race.karts.forEach(function (k) {
      var m = map(k.x, k.y);
      ctx.beginPath(); ctx.arc(m[0], m[1], k.isPlayer ? 6 : 4.4, 0, Math.PI * 2);
      ctx.fillStyle = k.body; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = k.isPlayer ? '#ffd23f' : '#ffffff'; ctx.stroke();
    });
    ctx.restore();
  }

  return { draw: draw, drawMinimap: drawMinimap };
})();
