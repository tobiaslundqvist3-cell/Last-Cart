// Preview designs only: animal-based creatures for the outback. Not part of the game yet. Loaded after rig.js.
const B_BOAR = ramp32('#0d0c0b', '#1a1714', '#28231d', '#383127', '#4b4233', '#5f5542'), B_BRIS = ramp32('#060606', '#0f0e0d', '#1b1917', '#2b2824'), B_TUSK = ramp32('#6b6652', '#a39d83', '#cfc9ad', '#e6e0c6'), B_SNOUT = ramp32('#1a1413', '#2c2220', '#40322e', '#57443d');
const B_HIDE = ramp32('#14130f', '#24221b', '#353226', '#474332', '#5a553f'), B_RIB = ramp32('#0b0a08', '#16150f', '#201f17'), B_ANT = ramp32('#1d1811', '#33291c', '#4b3d29', '#65543a', '#7d6a4b'), B_MOSS = ramp32('#1d2a1c', '#2c3d27', '#3f5435', '#567044');
const B_SAND = ramp32('#3b3524', '#5a5137', '#7a6f4b', '#978a5f', '#b0a374', '#c4b888'), B_STRIPE = ramp32('#1f1b12', '#332c1c', '#473e28'), B_BELLY = ramp32('#8f8562', '#b3a981', '#cfc6a0');
const B_FEATH = ramp32('#050607', '#0b0d0f', '#131619', '#1c2024', '#272c31'), B_LEG = ramp32('#1d1a11', '#34301e', '#4d472e', '#655d3e'), B_BEAK = ramp32('#4a4738', '#7d7862', '#aba68c', '#c9c3a6');
const B_EYE = shade32('#d8e6c8'), B_DARK = shade32('#050505');
const bset = (R, p, K) => { p = { stride: 0, walk: 0, rouse: 0, ...p }; R.begin(); const co = Math.cos(p.th), si = Math.sin(p.th); return { p, co, si, W: (f, s, z) => R.at((f * co - s * si) * K, (f * si + s * co) * K, z * K), L: (a, b, ra, rb, ...q) => R.limb(a, b, ra * K, rb * K, ...q) }; };
const bend = (R, co, si, len, wid) => { R.finish((x, y, b) => { const X = x - 1, Y = (y - 1) / CAM_Y, u = X * co + Y * si, v = -X * si + Y * co; return (u / len) ** 2 + (v / wid) ** 2 < 0.85 + b * 0.3; }); return R.show(); };
const beye = (R, e, col = B_EYE) => { R.dot(e[0], e[1], e[2] + 6, col, 12); R.dot(e[0] + 1, e[1], e[2] + 6, col, 12); };

// 1. THE ROOTER: a boar gone wrong. Heavy shoulders, a ridge of black bristles, long pale tusks. It charges in a straight line.
function drawBoar(R, p0) {
  const { p, co, si, W, L } = bset(R, p0, 1.12), zb = 15 + Math.abs(Math.sin(p.walk)) * p.stride;
  for (const [f0, s, ph] of [[10, 6, 0], [10, -6, Math.PI], [-13, 5.4, Math.PI], [-13, -5.4, 0]]) { const a = p.walk + ph, sw = Math.sin(a) * p.stride * 5, lift = Math.max(0, Math.cos(a)) * p.stride * 3; L(W(f0, s, zb), W(f0 + sw * 0.4 + (f0 < 0 ? -1.5 : 0.5), s, zb * 0.5 + lift), 4.6, 3, B_BOAR, 3); L(W(f0 + sw * 0.4 + (f0 < 0 ? -1.5 : 0.5), s, zb * 0.5 + lift), W(f0 + sw, s, 1.4 + lift), 2.6, 2, B_BOAR, 3); L(W(f0 + sw, s, 1.4 + lift), W(f0 + sw + 1.6, s, 1.2 + lift), 2, 1.9, B_BRIS, 3); }
  L(W(-17, 0, zb + 1), W(-6, 0, zb + 3), 8.6, 10.4, B_BOAR, 4); L(W(-6, 0, zb + 3), W(8, 0, zb + 6), 10.4, 11.8, B_BOAR, 4); L(W(8, 0, zb + 6), W(15, 0, zb + 3), 11.8, 8.6, B_BOAR, 4);
  for (let i = 0; i < 13; i++) { const f = -15 + i * 2.4, h = 3 + Math.sin(i / 12 * Math.PI) * 6 + p.rouse * 3, top = zb + 9 + Math.sin(Math.min(1, (i + 2) / 11) * Math.PI * 0.62) * 9; L(W(f, 0, top - 1), W(f - 2.2, (i % 2 ? 1 : -1) * 1.2, top + h), 2, 0.5, B_BRIS, 7); }
  const hz = zb + 1; L(W(15, 0, hz + 2), W(22, 0, hz - 1), 7.6, 6, B_BOAR, 6); L(W(22, 0, hz - 1), W(31, 0, hz - 5), 5.6, 3.3, B_BOAR, 6); L(W(31, 0, hz - 5), W(33, 0, hz - 5.6), 3.4, 3.2, B_SNOUT, 6);
  for (const s of [-1, 1]) { L(W(27, s * 3.6, hz - 5), W(31, s * 6.4, hz - 1), 1.5, 1.1, B_TUSK, 8); L(W(31, s * 6.4, hz - 1), W(30, s * 6.8, hz + 5), 1.1, 0.4, B_TUSK, 8); L(W(17, s * 5, hz + 7), W(14.5, s * 7.6, hz + 12), 2.3, 0.7, B_BOAR, 6); beye(R, W(22.5, s * 4.6, hz + 3.2)); const n = W(33.6, s * 1.4, hz - 5); R.dot(n[0], n[1], n[2] + 6, B_DARK, 12); }
  L(W(-23, 0, zb + 5), W(-27, Math.sin(p.walk) * 2, zb + 1), 1.2, 0.6, B_BRIS, 4);
  return bend(R, co, si, 30, 13);
}
// 2. THE HOLLOW STAG: tall, starved, ribs showing; a bare skull for a face and antlers like a dead tree, hung with moss. It stalks, and reaches far.
function drawStag(R, p0) {
  const { p, co, si, W, L } = bset(R, p0, 1.1), zb = 35 + Math.abs(Math.sin(p.walk)) * p.stride * 0.8;
  for (const [f0, s, ph] of [[14, 4.4, 0], [-16, -4.6, 0.5], [14, -4.4, Math.PI], [-16, 4.6, Math.PI + 0.5]]) { const a = p.walk + ph, fore = f0 > 0, sw = Math.sin(a) * p.stride * 9, lift = Math.max(0, Math.cos(a)) * p.stride * 6, kn = W(f0 + sw * 0.45 + (fore ? lift * 0.8 : -4), s, 18 + lift * 0.8), ft = W(f0 + sw, s, 3.5 + lift); L(W(f0, s, zb - 2), kn, fore ? 3.2 : 4, 1.9, B_HIDE, 3); L(kn, ft, 1.8, 1.4, B_HIDE, 3); L(ft, W(f0 + sw + 1.4, s, 1.2 + lift), 1.6, 1.9, B_BRIS, 3); }
  L(W(-19, 0, zb + 1), W(-9, 0, zb), 7, 6.2, B_HIDE, 4); L(W(-9, 0, zb), W(6, 0, zb - 0.5), 6.2, 7.6, B_HIDE, 4); L(W(6, 0, zb - 0.5), W(15, 0, zb + 2), 7.6, 6.8, B_HIDE, 4);
  const B_RIBL = ramp32('#4a4636', '#666049', '#857d60');
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { const f = -6 + i * 2.7; L(W(f + 0.6, s * 1.5, zb + 6.6), W(f, s * 5.2, zb + 5), 0.7, 0.6, B_RIBL, 5); L(W(f, s * 5.2, zb + 5), W(f - 1.4, s * 7.4, zb - 3), 0.6, 0.4, B_RIBL, 5); } // the ribs, standing out pale through the hide
  L(W(-18, 0, zb + 6.6), W(14, 0, zb + 7.6), 1, 1, B_RIB, 5); // and the ridge of the spine
  // moss grown over the shoulders, the rump and along the back, hanging in strands; ragged fur down the flanks, the chest and the haunches
  for (let i = 0; i < 22; i++) { const q = (i * 0.618) % 1, f = i < 9 ? 6 + q * 10 : i < 16 ? -20 + q * 9 : -10 + q * 16, a = ((i * 0.37) % 1 - 0.5) * 2.2, rad = f > 4 ? 7.6 : 6.8, y = Math.sin(a) * rad, z = zb + 0.5 + Math.cos(a) * rad, w = 1.5 + (i % 3) * 0.5; L(W(f, y, z), W(f + 1.5, y, z), w, w, i % 4 ? B_MOSS : B_MOSS.subarray(1), 6); if (i % 2) L(W(f, y * 1.1, z - 1), W(f - 0.8, y * 1.2, z - 6 - (i % 3) * 2), 0.9, 0.3, B_MOSS, 6); }
  for (let i = 0; i < 13; i++) for (const s of [-1, 1]) { const f = -20 + i * 3 + (s > 0 ? 1.2 : 0), long = (i * 5 + (s > 0 ? 2 : 0)) % 4, ribs = f > -7 && f < 12, fl = Math.sin(p.walk + i) * p.stride; if (ribs && long < 2) continue; L(W(f, s * 6, zb - 1), W(f - 1.6, s * (7 + long * 0.3) + fl, zb - 8 - long * 1.6), 1.5, 0.35, i % 3 ? B_HIDE : B_BRIS, 5); }
  for (let i = 0; i < 6; i++) L(W(15 + (i % 2), (i - 2.5) * 2.1, zb - 2), W(14.5, (i - 2.5) * 2.6, zb - 11 - (i % 3) * 2), 1.6, 0.35, i % 2 ? B_HIDE : B_BRIS, 5);
  const nk = t => [15 + 9 * t, 0, zb + 4 + 19 * t - p.rouse * 2 * t], hd = nk(1); L(W(...nk(0)), W(...hd), 5.4, 3.1, B_HIDE, 5);
  for (let i = 0; i < 5; i++) { const c = nk(0.15 + i * 0.17); L(W(c[0] - 3, 0, c[2] - 1), W(c[0] - 4.5, (i % 2 ? 1 : -1) * 1.5, c[2] - 8 - i), 1.4, 0.3, B_BRIS, 5); } // a ragged mane hanging under the neck
  L(W(hd[0] - 1, 0, hd[2] + 1), W(hd[0] + 4, 0, hd[2] - 1), 3.8, 3.2, BONE, 8); L(W(hd[0] + 4, 0, hd[2] - 1), W(hd[0] + 12, 0, hd[2] - 6), 2.9, 1.5, BONE, 8);
  for (const s of [-1, 1]) { const e = W(hd[0] + 4.6, s * 2.6, hd[2] + 0.4); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) R.dot(e[0] + i, e[1] + j, e[2] + 6, B_DARK, 12); R.dot(e[0] + (co > 0 ? 1 : 0), e[1] + 1, e[2] + 7, B_EYE, 12);
    const A = (a, b, ra, rb) => L(W(hd[0] + a[0], s * a[1], hd[2] + a[2]), W(hd[0] + b[0], s * b[1], hd[2] + b[2]), ra, rb, B_ANT, 9);
    A([0, 2, 3], [-3, 7, 12], 1.7, 1.3); A([-3, 7, 12], [-8, 12, 22], 1.3, 0.9); A([-8, 12, 22], [-10, 15, 31], 0.9, 0.4); A([-3, 7, 12], [3, 11, 18], 1, 0.4); A([-8, 12, 22], [-2, 17, 27], 0.9, 0.35); A([-6, 10, 17], [-13, 8, 22], 0.9, 0.35); A([-9, 13, 26], [-15, 15, 29], 0.7, 0.3);
    for (const [a, d] of [[[-5, 9.4, 15], 9], [[-9, 13.4, 25], 12], [[1, 10, 16], 7], [[-2, 6, 10], 6], [[-5, 15, 25], 8], [[-11, 9, 20], 7]]) { L(W(hd[0] + a[0], s * a[1], hd[2] + a[2]), W(hd[0] + a[0] - 0.5, s * (a[1] + 0.6), hd[2] + a[2] - d), 1.3, 0.4, B_MOSS, 10); L(W(hd[0] + a[0], s * a[1], hd[2] + a[2] + 0.6), W(hd[0] + a[0] + 1.6, s * a[1], hd[2] + a[2] + 0.6), 1.5, 1.5, B_MOSS.subarray(1), 10); } // moss hanging from the tines
    L(W(hd[0] - 1, s * 2.6, hd[2] + 2), W(hd[0] - 5, s * 6.5, hd[2] + 3), 1.6, 0.5, B_HIDE, 7); }
  L(W(-25, 0, zb + 3), W(-27, 0, zb - 2), 1.6, 0.8, B_RIB, 4);
  return bend(R, co, si, 30, 10);
}
// 3. THE GRASS STALKER: low, long and the colour of dry grass, with a dark stripe down its back. It lies in the tall grass and waits.
function drawStalker(R, p0) {
  const { p, co, si, W, L } = bset(R, p0, 1.1), low = p.low || 0, zb = 12 - low * 5 + Math.abs(Math.sin(p.walk)) * p.stride;
  for (const [f0, s, ph] of [[12, 5, 0], [12, -5, Math.PI], [-16, 4.8, Math.PI], [-16, -4.8, 0]]) { const a = p.walk + ph, sw = Math.sin(a) * p.stride * 7, lift = Math.max(0, Math.cos(a)) * p.stride * 3, kn = W(f0 + sw * 0.4 + (f0 < 0 ? -3 : 2), s * (1 + low * 0.5), zb * 0.55 + lift + 1), ft = W(f0 + sw + (f0 > 0 ? 3 : -1), s * (1 + low * 0.6), 1.2 + lift); L(W(f0, s, zb), kn, f0 > 0 ? 3 : 3.8, 2, B_SAND, 3); L(kn, ft, 1.9, 1.4, B_SAND, 3); L(ft, W(f0 + sw + (f0 > 0 ? 6 : 2), s * (1 + low * 0.6), 1 + lift), 1.7, 1.4, B_SAND, 3); }
  L(W(-19, 0, zb + 0.5), W(-8, 0, zb + 1), 5.6, 5, B_SAND, 4); L(W(-8, 0, zb + 1), W(6, 0, zb + 0.5), 5, 5.2, B_SAND, 4); L(W(6, 0, zb + 0.5), W(15, 0, zb + 2 + p.rouse * 2), 5.2, 6, B_SAND, 4);
  for (let i = 0; i < 12; i++) { const f = -19 + i * 3.1; L(W(f, 0, zb + 5.2 + (i > 9 ? 1.4 : 0)), W(f + 1.6, 0, zb + 5.2 + (i > 9 ? 1.4 : 0)), 1.5, 1.5, B_STRIPE, 6); if (i % 2 === 0 && i > 1 && i < 10) for (const s of [-1, 1]) L(W(f, s * 2, zb + 5), W(f - 1.5, s * 4.6, zb + 1.5), 0.9, 0.4, B_STRIPE, 6); }
  // shaggy fur: long ragged locks hanging down both flanks, a ruff round the neck, tufts at the elbows and along the tail
  for (let i = 0; i < 15; i++) for (const s of [-1, 1]) { const f = -20 + i * 2.5 + (s > 0 ? 0.9 : 0), long = (i * 7 + (s > 0 ? 3 : 0)) % 4, fl = Math.sin(p.walk + i) * p.stride; L(W(f, s * 4.2, zb + 2.5), W(f - 2.2 - long * 0.5, s * (6.6 + long * 0.5) + fl, zb - 3.5 - long * 1.1), 1.7, 0.4, i % 3 ? B_SAND : B_SAND.subarray(0, 4), 5); if (i % 2) L(W(f + 1, s * 2.6, zb + 5), W(f - 2.5, s * 5.4, zb + 3.6 + long * 0.5), 1.3, 0.4, B_SAND.subarray(1), 5); }
  for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 4.6, u = Math.sin(a), v = Math.cos(a); L(W(16, u * 4.2, zb + 2.5 + v * 3.6), W(11.5 - (i % 3), u * 8, zb + 2.5 + v * 7 + p.rouse * 1.5), 1.9, 0.4, i % 2 ? B_SAND : B_BELLY, 5); }
  for (const f0 of [12, -16]) for (const s of [-1, 1]) L(W(f0 - 1, s * 5.2, zb * 0.6), W(f0 - 5, s * 6.4, zb * 0.6 - 3), 1.3, 0.3, B_SAND.subarray(0, 4), 3);
  const hd = [23, 0, zb + 2.5 + p.rouse * 3 - low * 1]; L(W(15, 0, zb + 2.5 + p.rouse * 2), W(hd[0] - 2, 0, hd[2]), 5.4, 4.6, B_SAND, 5);
  L(W(hd[0] - 2, 0, hd[2] + 0.5), W(hd[0] + 3, 0, hd[2]), 5, 4.4, B_SAND, 8); L(W(hd[0] + 3, 0, hd[2] - 0.6), W(hd[0] + 8, 0, hd[2] - 2), 3.2, 2.1, B_BELLY, 8);
  for (const s of [-1, 1]) { L(W(hd[0] - 1, s * 3.4, hd[2] + 3.6), W(hd[0] - 7 - p.rouse, s * 5.4, hd[2] + 9 + p.rouse * 2), 2, 0.4, B_SAND, 9); L(W(hd[0] - 6.4 - p.rouse, s * 5.3, hd[2] + 8.4 + p.rouse * 2), W(hd[0] - 8.6 - p.rouse, s * 5.8, hd[2] + 11 + p.rouse * 2), 0.6, 0.3, B_STRIPE, 9); beye(R, W(hd[0] + 3.2, s * 3, hd[2] + 2.6)); L(W(hd[0] + 1, s * 4.6, hd[2] - 1.5), W(hd[0] - 1, s * 6.4, hd[2] - 3.5), 1.1, 0.3, B_BELLY, 8); }
  { const n = W(hd[0] + 8.6, 0, hd[2] - 1.6); R.dot(n[0], n[1], n[2] + 6, B_DARK, 12); R.dot(n[0], n[1] + 1, n[2] + 6, B_DARK, 12); }
  const sw = Math.sin(p.walk * 0.7) * 3 * (0.4 + p.stride), t1 = W(-28, sw * 0.4, zb - 2), t2 = W(-37, sw, zb - 5 + low * 2), t3 = W(-45, sw * 1.6, zb - 2 + p.rouse * 4); L(W(-21, 0, zb + 1), t1, 2.4, 2, B_SAND, 4); L(t1, t2, 2, 1.6, B_SAND, 4); L(t2, t3, 1.6, 1.3, B_STRIPE, 4); for (let i = 0; i < 7; i++) { const q = i / 6, c = [-24 - q * 19, sw * (0.3 + q * 1.2), zb - 1 - q * 3 + low * 2 * q]; L(W(...c), W(c[0] - 3, c[1] + (i % 2 ? 2.6 : -2.6), c[2] - 2.5), 1.3, 0.3, i > 4 ? B_STRIPE : B_SAND, 4); }
  return bend(R, co, si, 34, 9);
}
// 4. THE WADER: a heron as tall as a man, black and ragged, with a beak like a spear. It stands dead still in the shallows.
function drawWader(R, p0) {
  const { p, co, si, W, L } = bset(R, p0, 1.1), zb = 33, st = p.strike || 0;
  for (const [s, ph] of [[3.2, 0], [-3.2, Math.PI]]) { const a = p.walk + ph, sw = Math.sin(a) * p.stride * 8, lift = Math.max(0, Math.cos(a)) * p.stride * 9 + (s < 0 ? (p.tuck || 0) * 16 : 0), kn = W(-3 + sw * 0.4 - 4 * (1 + lift / 16), s, 16 + lift * 0.5), ft = W(-2 + sw, s, 1 + lift); L(W(-2, s, zb - 5), kn, 1.5, 1.1, B_LEG, 3); L(kn, ft, 1.1, 0.9, B_LEG, 3); for (const t of [-1, 0, 1]) L(ft, W(-2 + sw + 6, s + t * 2.4, 0.8 + lift), 0.8, 0.5, B_LEG, 3); L(ft, W(-2 + sw - 3, s, 0.8 + lift), 0.8, 0.5, B_LEG, 3); }
  L(W(-12, 0, zb - 1), W(-2, 0, zb + 1), 5.4, 7.6, B_FEATH, 4); L(W(-2, 0, zb + 1), W(6, 0, zb + 4), 7.6, 5.8, B_FEATH, 4);
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const f = 4 - i * 2.4; L(W(f, s * (6.4 - i * 0.2), zb + 3 - i * 0.3), W(f - 5 - i * 0.6, s * (7 - i * 0.3), zb - 7 - i * 1.3), 1.9, 0.5, i % 2 ? B_FEATH : B_FEATH.subarray(0, 4), 5); } // ragged wings, folded, hanging like a cloak
  for (let i = 0; i < 4; i++) L(W(-12 - i, (i - 1.5) * 1.6, zb - 2), W(-19 - i * 1.5, (i - 1.5) * 2.4, zb - 12 - i), 1.6, 0.4, B_FEATH.subarray(0, 3), 4);
  const n1 = [9, 0, zb + 10], n2 = [5 + st * 6, 0, zb + 19 - st * 4], hd = [11 + st * 14, 0, zb + 24 - st * 12 + p.rouse * 2]; L(W(6, 0, zb + 4), W(...n1), 3.6, 2.4, B_FEATH, 6); L(W(...n1), W(...n2), 2.4, 2, B_FEATH, 6); L(W(...n2), W(...hd), 2, 2.2, B_FEATH, 6);
  for (let i = 0; i < 5; i++) L(W(8 - i * 0.5, 0, zb + 8 - i * 1.5), W(10 - i * 0.4, (i % 2 ? 1 : -1) * 1.4, zb - 1 - i * 2.2), 1.2, 0.3, B_FEATH.subarray(1), 6); // long breast plumes
  L(W(hd[0] - 1, 0, hd[2]), W(hd[0] + 3, 0, hd[2] - 0.6), 3, 2.6, B_FEATH, 8); L(W(hd[0] + 3, 0, hd[2] - 0.8), W(hd[0] + 19, 0, hd[2] - 5.5), 1.7, 0.35, B_BEAK, 9);
  L(W(hd[0] - 1, 0, hd[2] + 2), W(hd[0] - 9, 0, hd[2] + 0.5), 1.1, 0.3, B_FEATH.subarray(0, 3), 8); L(W(hd[0] - 1, 0.8, hd[2] + 1.6), W(hd[0] - 8, 1.6, hd[2] - 1.5), 0.9, 0.3, B_FEATH.subarray(0, 3), 8); // the crest
  for (const s of [-1, 1]) beye(R, W(hd[0] + 2, s * 2.2, hd[2] + 0.6), shade32('#e6c86a'));
  return bend(R, co, si, 16, 9);
}
