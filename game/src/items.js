'use strict';
/* Comet Cove Kart — original item set.
   Chilli Comet (boost), Bubble Aegis (shield), Bramble Jam (dropped slick),
   Magnet Star (pulls you onto the racing line with a surge). A jam hit or a
   hard rival shove spins a kart exactly once, then it recovers. */
window.CC = window.CC || {};

CC.ITEMS = {
  chilli: { name: 'Chilli Comet', icon: '🌶', color: '#e63b2e', hint: 'Space: fiery boost' },
  bubble: { name: 'Bubble Aegis', icon: '🫧', color: '#3fa7d6', hint: 'Space: protective bubble' },
  jam:    { name: 'Bramble Jam',  icon: '🫐', color: '#7b2d8b', hint: 'Space: drop a slick jam' },
  magnet: { name: 'Magnet Star',  icon: '🧲', color: '#f2a007', hint: 'Space: surge to the line' }
};
CC.ITEM_KEYS = ['chilli', 'bubble', 'jam', 'magnet'];

/* Comeback-weighted draw: trailing racers see stronger tools more often. */
CC.drawItem = function (place, rng) {
  var r = (rng || Math.random)();
  if (place <= 2) return r < 0.4 ? 'jam' : r < 0.7 ? 'bubble' : r < 0.9 ? 'chilli' : 'magnet';
  if (place <= 5) return r < 0.34 ? 'chilli' : r < 0.58 ? 'magnet' : r < 0.8 ? 'bubble' : 'jam';
  return r < 0.42 ? 'magnet' : r < 0.78 ? 'chilli' : r < 0.92 ? 'bubble' : 'jam';
};

/* Item boxes: rows across the asphalt that respawn a few seconds after use. */
CC.makeItemBoxes = function () {
  var boxes = [];
  CC.TRACK.ITEM_ROWS.forEach(function (f) {
    [-0.8, -0.4, 0, 0.4, 0.8].forEach(function (lane) {
      var p = CC.TRACK.at(f, lane);
      boxes.push({ x: p.x, y: p.y, active: true, respawn: 0, phase: boxes.length * 0.7 });
    });
  });
  return boxes;
};
