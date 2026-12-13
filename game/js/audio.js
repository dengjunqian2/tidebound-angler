"use strict";
/* Tidebound Angler — all sound is synthesized with WebAudio. No audio files.
   Ambience: filtered noise water laps + occasional bird/frog chirps.
   SFX: cast whoosh, plop, bite chime, reel clicks, tension creak, splash,
   catch fanfare, coin clink, UI tick. Starts on first user interaction. */

const AudioSys = (() => {
  let ctx = null, master = null, ambGain = null, muted = false, ambTimer = null;
  let waterTone = 0.5; // 0 pond .. 1 coast, shifts ambience filter

  function ensure() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.85;
    master.connect(ctx.destination);
    startAmbience();
    return true;
  }

  function noiseBuffer(seconds) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02; // brown-ish
      d[i] = last * 3.2;
    }
    return buf;
  }

  function startAmbience() {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(4);
    src.loop = true;
    const filt = ctx.createBiquadFilter();
    filt.type = "lowpass";
    filt.frequency.value = 420 + waterTone * 500;
    ambGain = ctx.createGain();
    ambGain.gain.value = 0.05;
    // slow swell, like water lapping the dock
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.13;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.022;
    lfo.connect(lfoGain); lfoGain.connect(ambGain.gain);
    src.connect(filt); filt.connect(ambGain); ambGain.connect(master);
    src.start(); lfo.start();
    scheduleCritter();
  }

  function scheduleCritter() {
    if (ambTimer) clearTimeout(ambTimer);
    ambTimer = setTimeout(() => {
      if (ctx && !muted) (Math.random() < 0.6 ? birdChirp : frogCroak)();
      scheduleCritter();
    }, 3500 + Math.random() * 7000);
  }

  function tone(freq, dur, type, gain, slideTo, delay) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain || 0.15, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  function noiseBurst(dur, filterFreq, gain, type, delay) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + (delay || 0);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(Math.max(0.1, dur));
    const filt = ctx.createBiquadFilter();
    filt.type = type || "bandpass";
    filt.frequency.value = filterFreq;
    filt.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain || 0.2, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filt); filt.connect(g); g.connect(master);
    src.start(t0); src.stop(t0 + dur + 0.05);
  }

  function birdChirp() {
    const base = 2200 + Math.random() * 1600;
    tone(base, 0.12, "sine", 0.035, base * 1.35);
    tone(base * 1.1, 0.1, "sine", 0.03, base * 0.8, 0.16);
  }
  function frogCroak() {
    tone(140 + Math.random() * 60, 0.22, "triangle", 0.05, 90);
    tone(120, 0.18, "triangle", 0.04, 80, 0.3);
  }

  return {
    unlock() { ensure(); },
    setMuted(m) {
      muted = m;
      if (master) master.gain.value = m ? 0 : 0.85;
    },
    isMuted() { return muted; },
    setWater(tone01) { waterTone = Math.max(0, Math.min(1, tone01)); },
    ui() { if (ensure()) tone(880, 0.06, "triangle", 0.05, 660); },
    castWhoosh() { if (ensure()) noiseBurst(0.45, 1400, 0.16, "bandpass"); },
    plop() {
      if (!ensure()) return;
      tone(420, 0.18, "sine", 0.16, 120);
      noiseBurst(0.16, 900, 0.1, "lowpass");
    },
    nibble() { if (ensure()) tone(1200, 0.07, "sine", 0.045, 900); },
    bite() {
      if (!ensure()) return;
      tone(1560, 0.16, "sine", 0.14, 1560);
      tone(2090, 0.22, "sine", 0.12, 2090, 0.1);
      noiseBurst(0.25, 1100, 0.14, "lowpass");
    },
    strike() { if (ensure()) noiseBurst(0.3, 1800, 0.15, "bandpass"); },
    reelClick() { if (ctx && !muted) tone(2400 + Math.random() * 500, 0.025, "square", 0.018); },
    creak(tension01) {
      if (!ctx || muted) return;
      tone(90 + tension01 * 160, 0.14, "sawtooth", 0.012 + tension01 * 0.03, 70 + tension01 * 120);
    },
    splash(big) {
      if (!ensure()) return;
      noiseBurst(big ? 0.6 : 0.35, big ? 700 : 1000, big ? 0.3 : 0.18, "lowpass");
      tone(big ? 300 : 380, 0.25, "sine", 0.1, 110);
    },
    lineBreak() {
      if (!ensure()) return;
      tone(1800, 0.12, "square", 0.08, 300);
      noiseBurst(0.2, 2600, 0.12, "highpass");
    },
    escape() { if (ensure()) tone(520, 0.4, "triangle", 0.09, 240); },
    coin() {
      if (!ensure()) return;
      tone(1975, 0.1, "square", 0.045);
      tone(2637, 0.18, "square", 0.045, null, 0.07);
    },
    fanfare(legendary) {
      if (!ensure()) return;
      const notes = legendary ? [523, 659, 784, 1046, 1318, 1568] : [523, 659, 784, 1046];
      notes.forEach((f, i) => tone(f, 0.34, "triangle", 0.13, null, i * 0.11));
      if (legendary) notes.forEach((f, i) => tone(f / 2, 0.5, "sine", 0.08, null, i * 0.11));
    },
    levelUp() {
      if (!ensure()) return;
      [392, 523, 659, 784].forEach((f, i) => tone(f, 0.3, "triangle", 0.11, null, i * 0.09));
    },
    questDone() {
      if (!ensure()) return;
      tone(784, 0.16, "triangle", 0.1);
      tone(1175, 0.26, "triangle", 0.1, null, 0.12);
    },
  };
})();
