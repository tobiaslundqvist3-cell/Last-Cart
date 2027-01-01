// The Last Cart: sound. Nothing is recorded: every sound is built from noise and a few oscillators when it is needed.
// SFX.play(name, x, y, opts) plays one sound at a place in the world; SFX.frame({...}) sets the running sounds (rain, wind, cart, water) once a frame.
const SFX = (() => {
  let ac = null, master = null, nbuf = null, ear = [0, 0], live = false; const loops = {}, last = {};
  const R = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function init() {
    if (ac) return; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ac = new AC();
    master = ac.createGain(); master.gain.value = 0.8; const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; master.connect(comp); comp.connect(ac.destination);
    nbuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // the running sounds: each is noise or a tone through a filter, with its loudness turned up and down from the game
    const loop = (name, type, freq, q) => { const s = ac.createBufferSource(); s.buffer = nbuf; s.loop = true; const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = ac.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(master); s.start(0, Math.random()); loops[name] = { f, g }; };
    loop('rain', 'highpass', 2400, 0.3); loop('rainLow', 'bandpass', 700, 0.5); loop('wind', 'bandpass', 380, 0.9); loop('cart', 'lowpass', 190, 0.8); loop('water', 'bandpass', 520, 1.4);
    { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 1450; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 7; const g = ac.createGain(); g.gain.value = 0; const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 2.2; lg.gain.value = 170; lfo.connect(lg); lg.connect(o.frequency); o.connect(f); f.connect(g); g.connect(master); o.start(); lfo.start(); loops.squeal = { f, g, o, lfo }; }
  }
  const unlock = () => { init(); if (ac && ac.state === 'suspended' && !document.hidden) ac.resume(); };
  addEventListener('pointerdown', unlock, true); addEventListener('keydown', unlock, true); addEventListener('touchend', unlock, true);
  document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend(); else if (live) ac.resume(); });
  const env = (g, t, a, d, peak) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  // a burst of filtered noise
  const nz = (dst, t, dur, type, f0, f1, q, peak, a = 0.004) => { const s = ac.createBufferSource(); s.buffer = nbuf; s.loop = true; const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + a + dur); const g = ac.createGain(); env(g, t, a, dur, peak); s.connect(f); f.connect(g); g.connect(dst); s.start(t, Math.random() * 1.5); s.stop(t + a + dur + 0.05); };
  // a tone that slides from one pitch to another
  const tone = (dst, t, dur, type, f0, f1, peak, a = 0.004) => { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + a + dur); const g = ac.createGain(); env(g, t, a, dur, peak); o.connect(g); g.connect(dst); o.start(t); o.stop(t + a + dur + 0.05); };
  const S = {
    step(d, t, o) { const k = o.s || 'sand', v = o.v || 1;
      if (k === 'sand') { nz(d, t, 0.09, 'lowpass', R(900, 1200), 380, 0.6, 0.32 * v, 0.008); nz(d, t + 0.02, 0.05, 'bandpass', 3000, 3000, 1, 0.06 * v); }
      else if (k === 'leaf') { nz(d, t, 0.06, 'bandpass', R(2200, 3200), 1800, 1.2, 0.3 * v); nz(d, t + R(0.015, 0.04), 0.03, 'highpass', 4200, 4200, 0.7, 0.16 * v); tone(d, t, 0.05, 'sine', 110, 70, 0.12 * v); }
      else if (k === 'field') { nz(d, t, 0.07, 'bandpass', R(1500, 2100), 1200, 0.9, 0.24 * v, 0.006); tone(d, t, 0.05, 'sine', 100, 65, 0.14 * v); }
      else if (k === 'water') { nz(d, t, 0.2, 'bandpass', R(900, 1300), 380, 1.1, 0.4 * v, 0.012); tone(d, t, 0.12, 'sine', R(420, 560), 210, 0.1 * v, 0.01); nz(d, t + 0.05, 0.12, 'highpass', 3600, 3600, 0.5, 0.07 * v, 0.02); }
      else { tone(d, t, 0.05, 'sine', 140, 80, 0.3 * v); nz(d, t, 0.03, 'lowpass', 1500, 800, 0.7, 0.2 * v); } },
    twig(d, t) { for (const [dt, p] of [[0, 1], [R(0.035, 0.06), 0.55]]) { nz(d, t + dt, 0.022, 'highpass', 2200, 2200, 0.8, 0.9 * p, 0.001); tone(d, t + dt, 0.03, 'triangle', R(1500, 2100), 500, 0.5 * p, 0.001); } nz(d, t, 0.05, 'bandpass', 900, 500, 1.5, 0.3); },
    whoosh(d, t, o) { nz(d, t, 0.13, 'bandpass', o.heavy ? 350 : 600, o.heavy ? 1300 : 2100, 1.8, o.heavy ? 0.4 : 0.28, 0.05); },
    lash(d, t) { nz(d, t, 0.09, 'bandpass', 900, 4200, 2.5, 0.3, 0.05); nz(d, t + 0.11, 0.02, 'highpass', 3000, 3000, 0.7, 0.55, 0.001); },
    hit(d, t, o) { const h = o.heavy ? 1 : 0; tone(d, t, 0.11 + 0.07 * h, 'sine', 170 - 40 * h, 48, 0.9); nz(d, t, 0.05 + 0.03 * h, 'lowpass', 1400, 500, 0.8, 0.6 + 0.2 * h, 0.001); nz(d, t + 0.01, 0.04, 'bandpass', 2600, 1600, 2, 0.22); },
    hurt(d, t) { tone(d, t, 0.16, 'sine', 120, 45, 0.9); nz(d, t, 0.14, 'lowpass', 900, 300, 0.8, 0.6, 0.002); tone(d, t + 0.03, 0.18, 'sawtooth', 210, 120, 0.12, 0.02); },
    splash(d, t, o) { const v = o.v || 1; nz(d, t, 0.28, 'bandpass', 1600, 450, 0.9, 0.5 * v, 0.01); nz(d, t + 0.03, 0.22, 'highpass', 3800, 3000, 0.5, 0.16 * v, 0.03); tone(d, t, 0.1, 'sine', 380, 160, 0.16 * v, 0.008); },
    caw(d, t) { const f = R(560, 720), n = Math.random() < 0.5 ? 2 : 1; for (let i = 0; i < n; i++) { const u = t + i * 0.21; const o = ac.createOscillator(), g = ac.createGain(), bp = ac.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 1.12, u); o.frequency.linearRampToValueAtTime(f * 0.82, u + 0.16); bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 2.2; env(g, u, 0.015, 0.16, 0.34); o.connect(bp); bp.connect(g); g.connect(d); o.start(u); o.stop(u + 0.25); nz(d, u, 0.15, 'bandpass', 1700, 1300, 3, 0.22, 0.01); } },
    flap(d, t) { for (let i = 0; i < 3; i++) nz(d, t + i * 0.085, 0.045, 'lowpass', 700, 300, 0.7, 0.28, 0.012); },
    rattle(d, t) { for (let i = 0; i < 5; i++) { const u = t + i * R(0.05, 0.085); nz(d, u, 0.018, 'bandpass', R(2600, 3800), 2600, 7, 0.55, 0.001); tone(d, u, 0.014, 'square', R(1900, 2500), 1700, 0.1, 0.001); } },
    chop(d, t) { tone(d, t, 0.08, 'triangle', 320, 110, 0.7, 0.001); nz(d, t, 0.045, 'bandpass', 1900, 900, 1.4, 0.6, 0.001); nz(d, t + 0.03, 0.09, 'highpass', 3200, 3200, 0.6, 0.1); },
    treefall(d, t) { for (let i = 0; i < 7; i++) nz(d, t + i * R(0.05, 0.11), 0.03, 'highpass', 1800, 1800, 0.8, 0.45, 0.001); nz(d, t + 0.5, 0.9, 'lowpass', 520, 70, 0.7, 0.95, 0.03); tone(d, t + 0.55, 0.5, 'sine', 80, 34, 0.9, 0.01); },
    thud(d, t) { tone(d, t, 0.07, 'sine', 130, 58, 0.6, 0.001); nz(d, t, 0.035, 'lowpass', 1100, 500, 0.8, 0.35, 0.001); },
    shoot(d, t) { tone(d, t, 0.09, 'triangle', 520, 170, 0.4, 0.001); nz(d, t, 0.05, 'highpass', 1900, 1900, 0.7, 0.3, 0.001); nz(d, t + 0.02, 0.14, 'bandpass', 1200, 3000, 2, 0.12, 0.03); },
    throw(d, t) { nz(d, t, 0.12, 'bandpass', 700, 1900, 2, 0.2, 0.05); },
    growl(d, t) { const o = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter(), am = ac.createOscillator(), ag = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(R(78, 96), t); o.frequency.linearRampToValueAtTime(64, t + 0.6); lp.type = 'lowpass'; lp.frequency.value = 420; am.frequency.value = 27; ag.gain.value = 0.5; env(g, t, 0.08, 0.55, 0.42); am.connect(ag); ag.connect(g.gain); o.connect(lp); lp.connect(g); g.connect(d); o.start(t); am.start(t); o.stop(t + 0.75); am.stop(t + 0.75); nz(d, t, 0.5, 'bandpass', 300, 220, 2, 0.14, 0.08); },
    cry(d, t) { const o = ac.createOscillator(), g = ac.createGain(), bp = ac.createBiquadFilter(), am = ac.createOscillator(), ag = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(150, t); o.frequency.linearRampToValueAtTime(R(300, 360), t + 0.16); o.frequency.linearRampToValueAtTime(120, t + 0.55); bp.type = 'bandpass'; bp.frequency.value = 780; bp.Q.value = 2.4; am.frequency.value = 38; ag.gain.value = 0.4; env(g, t, 0.04, 0.55, 0.6); am.connect(ag); ag.connect(g.gain); o.connect(bp); bp.connect(g); g.connect(d); o.start(t); am.start(t); o.stop(t + 0.7); am.stop(t + 0.7); nz(d, t, 0.45, 'bandpass', 1200, 600, 2.5, 0.2, 0.04); },
    snarl(d, t) { S.growl(d, t); nz(d, t + 0.05, 0.3, 'bandpass', 1500, 900, 3, 0.22, 0.03); },
    howl(d, t) { for (const [m, v] of [[1, 0.4], [2, 0.09], [3, 0.03]]) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(290 * m, t); o.frequency.linearRampToValueAtTime(530 * m, t + 0.35); o.frequency.setValueAtTime(530 * m, t + 1.0); o.frequency.linearRampToValueAtTime(400 * m, t + 1.6); env(g, t, 0.15, 1.5, v); o.connect(g); g.connect(d); o.start(t); o.stop(t + 1.8); } },
    boom(d, t) { nz(d, t, 1.0, 'lowpass', 1400, 55, 0.7, 1, 0.003); tone(d, t, 0.6, 'sine', 90, 28, 1, 0.002); nz(d, t + 0.02, 0.25, 'highpass', 2500, 2500, 0.5, 0.25, 0.002); },
    scrape(d, t) { nz(d, t, 0.2, 'bandpass', R(800, 1000), R(1400, 1800), 3.5, 0.24, 0.03); },
    creak(d, t) { tone(d, t, 0.16, 'sawtooth', R(210, 260), R(150, 190), 0.07, 0.03); nz(d, t, 0.12, 'bandpass', 600, 450, 6, 0.1, 0.03); },
    pick(d, t) { nz(d, t, 0.05, 'bandpass', 2400, 1700, 1.5, 0.2, 0.004); tone(d, t, 0.04, 'sine', 180, 120, 0.15); },
    stab(d, t) { tone(d, t, 0.24, 'sine', 95, 36, 1, 0.002); nz(d, t, 0.12, 'lowpass', 1600, 300, 0.8, 0.7, 0.001); },
    land(d, t) { tone(d, t, 0.09, 'sine', 120, 52, 0.55, 0.002); nz(d, t, 0.08, 'lowpass', 900, 350, 0.7, 0.35, 0.003); },
  };
  function play(name, x, y, o = {}) {
    if (!live || !ac || ac.state !== 'running' || !S[name]) return; const now = ac.currentTime, gap = o.gap ?? 0.03; if (now - (last[name] ?? -9) < gap) return; last[name] = now;
    const dx = (x ?? ear[0]) - ear[0], dy = (y ?? ear[1]) - ear[1], dist = Math.hypot(dx, dy), reach = o.reach || 460, vol = clamp(1 - dist / reach, 0, 1) ** 1.6 * (o.vol ?? 1); if (vol < 0.01) return;
    const g = ac.createGain(); g.gain.value = vol; if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = clamp(dx / 300, -0.85, 0.85); g.connect(p); p.connect(master); } else g.connect(master);
    try { S[name](g, now + 0.005, o); } catch (e) { /* a sound that fails must never stop the game */ }
  }
  const set = (p, v, k = 0.25) => p.setTargetAtTime(v, ac.currentTime, k);
  // once a frame: where the listener is, and how loud each running sound should be (0 to 1). null = silence
  function frame(s) {
    live = !!s; if (!ac) return; if (!s) { for (const k in loops) set(loops[k].g.gain, 0, 0.15); return; }
    ear = s.ear || ear; set(loops.rain.g.gain, 0.16 * (s.rain || 0), 0.5); set(loops.rainLow.g.gain, 0.2 * (s.rain || 0), 0.5);
    set(loops.wind.g.gain, 0.05 + 0.2 * (s.wind || 0), 0.6); set(loops.wind.f.frequency, 300 + 380 * (s.wind || 0), 0.6);
    set(loops.cart.g.gain, 0.5 * (s.cart || 0), 0.12); set(loops.cart.f.frequency, 130 + 160 * (s.cart || 0), 0.2);
    set(loops.squeal.g.gain, 0.085 * (s.squeal || 0), 0.1); set(loops.squeal.lfo.frequency, 1 + 5 * (s.cart || 0), 0.2); set(loops.squeal.o.frequency, 1250 + 500 * (s.cart || 0), 0.2);
    set(loops.water.g.gain, 0.12 * (s.water || 0), 0.6);
  }
  return { play, frame, unlock, get ready() { return !!ac && ac.state === 'running'; } };
})();
