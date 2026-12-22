'use strict';
/* Comet Cove Kart — all sound is synthesised with WebAudio.
   No audio files, no network. The context only starts after a user gesture. */
window.CC = window.CC || {};

CC.audio = (function () {
  var ctx = null, engineOsc = null, engineGain = null, muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    var filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 620;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(filter); filter.connect(engineGain); engineGain.connect(ctx.destination);
    engineOsc.start();
    return ctx;
  }
  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!ctx || muted) return;
    var t0 = ctx.currentTime + (delay || 0);
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol || 0.12, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function noise(dur, vol, freq) {
    if (!ctx || muted) return;
    var n = Math.floor(ctx.sampleRate * dur);
    var buf = ctx.createBuffer(1, n, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var src = ctx.createBufferSource(); src.buffer = buf;
    var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 900;
    var g = ctx.createGain(); g.gain.value = vol || 0.15;
    src.connect(f); f.connect(g); g.connect(ctx.destination);
    src.start();
  }
  return {
    unlock: ensure,
    toggleMute: function () { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    isMuted: function () { return muted; },
    engine: function (speedRatio, boosting) {
      if (!ctx || muted || !engineOsc) return;
      var target = 55 + Math.abs(speedRatio) * 165 + (boosting ? 45 : 0);
      engineOsc.frequency.setTargetAtTime(target, ctx.currentTime, 0.06);
      engineGain.gain.setTargetAtTime(0.028 + Math.abs(speedRatio) * 0.03, ctx.currentTime, 0.08);
    },
    engineOff: function () { if (engineGain && ctx) engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1); },
    countBeep: function (go) { tone(go ? 880 : 440, go ? 0.42 : 0.16, 'square', 0.09); },
    pickup: function () { tone(660, 0.1, 'triangle', 0.14); tone(990, 0.16, 'triangle', 0.14, null, 0.08); },
    boost: function () { noise(0.45, 0.16, 1400); tone(220, 0.4, 'sawtooth', 0.06, 660); },
    shield: function () { tone(520, 0.3, 'sine', 0.12, 1040); },
    jam: function () { tone(300, 0.22, 'sine', 0.13, 90); },
    spin: function () { tone(900, 0.55, 'triangle', 0.13, 180); },
    bump: function () { noise(0.12, 0.18, 320); tone(120, 0.14, 'sine', 0.16, 60); },
    drift: function () { noise(0.16, 0.05, 2400); },
    lap: function () { tone(784, 0.14, 'triangle', 0.13); tone(1046, 0.22, 'triangle', 0.13, null, 0.13); },
    finish: function () {
      var notes = [523, 659, 784, 1046, 784, 1046];
      for (var i = 0; i < notes.length; i++) tone(notes[i], 0.26, 'triangle', 0.14, null, i * 0.15);
    }
  };
})();
