// The Last Cart - art. Every picture in the game is drawn here, in code, seen from above.
// Each *Art function returns { cv, ox, oy }: a small canvas plus the pixel that sits on the
// object's ground point. To use a painted asset later, return an image in the same shape.

const TAU = Math.PI * 2;
function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------- palette ----------
const G = ['#282e2a', '#323933', '#3e463d', '#4b5447', '#5a6352', '#6c755f', '#828a72'];   // foliage: greyed, low colour
const Bn = ['#201a17', '#332a24', '#493b31', '#5f4e3f', '#776350', '#917b62', '#ab957a'];  // wood
const Gy = ['#1d2023', '#30353a', '#474d52', '#656b6e', '#868b8a', '#a9adaa'];             // stone, iron
const Cl = ['#3a362c', '#555040', '#746c57', '#958d73'];                                   // canvas cloth
const Cv = ['#2b2822', '#4a4538', '#aaa184', '#625b49', '#8d8468'];                        // extra cloth tones for the cart cover
const Dt = ['#3d3732', '#4c443c', '#5b5248', '#6b6156'];                                   // road dirt
const Sk = ['#35403b', '#56635a', '#7c8877'], Rag = ['#1c1a17', '#2a2722', '#3a362e'];         // corrupted skin and rags
const Rd = ['#54302b', '#7d443b', '#9c5d50'];
const Hc = ['#262a1f', '#3b422e', '#50583d', '#67704d', '#7f8660'];                        // hero cloak: worn olive green
const Hs = ['#8a5c44', '#b98561', '#d9a982'], Ht = ['#1f262d', '#2f3a44', '#45535e'], Hl = ['#504d3c', '#756f56', '#958d6e']; // skin, trousers, linen
const CREAM = '#d8cfb0', OUT = '#0c0f0e', AMBER = '#f7d070';
const PAL = [].concat(G, Bn, Gy, Cl, Cv, Rd, ['#4a4538', CREAM, '#efe6c8', OUT, '#c8641e', '#e89a32', AMBER], Hc, Hs, Ht, Hl).map(h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
const NBASE = PAL.length - Hc.length - Hs.length - Ht.length - Hl.length; // the last entries belong to the hero only
const OUTRGB = [12, 15, 14];
const qCache = new Map();
function nearest(r, g, b, all) {
  r = Math.max(0, Math.min(255, r)) | 0; g = Math.max(0, Math.min(255, g)) | 0; b = Math.max(0, Math.min(255, b)) | 0;
  const key = (r >> 2) << 12 | (g >> 2) << 6 | (b >> 2) | (all ? 1 << 20 : 0), N = all ? PAL.length : NBASE;
  let hit = qCache.get(key);
  if (hit === undefined) { let bd = 1e9; for (let i = 0; i < N; i++) { const p = PAL[i], d = (p[0] - r) ** 2 * 0.9 + (p[1] - g) ** 2 * 1.2 + (p[2] - b) ** 2 * 0.8; if (d < bd) { bd = d; hit = i; } } qCache.set(key, hit); }
  return PAL[hit];
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16 - 0.47);
const bay = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];

// ---------- scene buffer ----------
let S = null;
function newScene(w, h) { S = { w, h, d: new Uint8ClampedArray(w * h * 4) }; }
function put(x, y, rgb) { if (x < 0 || y < 0 || x >= S.w || y >= S.h) return; const i = (y * S.w + x) * 4; S.d[i] = rgb[0]; S.d[i + 1] = rgb[1]; S.d[i + 2] = rgb[2]; S.d[i + 3] = 255; }
const hx = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
function px(x, y, h, w = 1, hh = 1) { const c = hx(h); for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) put((x | 0) + i, (y | 0) + j, c); }
// soft dithered ground shadow
function shadow(cx, cy, rx, ry, k = 0.55) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    if (x < 0 || y < 0 || x >= S.w || y >= S.h) continue;
    const q = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2; if (q > 1) continue;
    if (q > 0.6 && bay(x, y) + 0.5 < (q - 0.6) / 0.4) continue;
    const i = (y * S.w + x) * 4;
    if (!S.d[i + 3]) { S.d[i + 3] = (1 - k) * 255; continue; }
    if (S.d[i + 3] === 255) { S.d[i] *= k; S.d[i + 1] *= k; S.d[i + 2] *= k; }
  }
}
// draw with the canvas API into a small layer, then snap it to hard palette pixels
const far3 = (c, d, i) => (c[0] - d[i]) ** 2 + (c[1] - d[i + 1]) ** 2 + (c[2] - d[i + 2]) ** 2;
function sprite(x0, y0, w, h, draw, opt = {}) {
  const outline = opt.outline !== false, dither = opt.dither === undefined ? 10 : opt.dither;
  x0 = Math.floor(x0); y0 = Math.floor(y0); w = Math.ceil(w); h = Math.ceil(h);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d', { willReadFrequently: true }); c.translate(-x0, -y0); c.lineCap = 'round'; c.lineJoin = 'round';
  draw(c);
  const d = c.getImageData(0, 0, w, h).data, mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4; if (d[i + 3] < 120) continue;
    mask[y * w + x] = 1; const o = bay(x0 + x, y0 + y) * dither;
    put(x0 + x, y0 + y, opt.pal ? opt.pal.reduce((a, b) => far3(b, d, i) < far3(a, d, i) ? b : a) : nearest(d[i] + o, d[i + 1] + o, d[i + 2] + o, !!opt.rim));
  }
  if (opt.rim) for (let y = 1; y < h; y++) for (let x = 1; x < w; x++) {
    if (!mask[y * w + x] || (mask[(y - 1) * w + x] && mask[y * w + x - 1])) continue;
    const X = x0 + x, Y = y0 + y; if (X < 0 || Y < 0 || X >= S.w || Y >= S.h) continue;
    const i = (Y * S.w + X) * 4; for (let k = 0; k < 3; k++) S.d[i + k] = Math.min(255, S.d[i + k] * opt.rim + 6);
  }
  if (outline) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (mask[y * w + x]) continue;
    if ((x > 0 && mask[y * w + x - 1]) || (x < w - 1 && mask[y * w + x + 1]) || (y > 0 && mask[(y - 1) * w + x]) || (y < h - 1 && mask[(y + 1) * w + x])) put(x0 + x, y0 + y, OUTRGB);
  }
}
// canvas helpers
function ell(c, x, y, rx, ry, fill, rot = 0) { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.fillStyle = fill; c.fill(); }
function ln(c, pts, col, w) { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.strokeStyle = col; c.lineWidth = w; c.stroke(); }
function poly(c, pts, fill) { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } }
function rect(c, x, y, w, h, fill) { c.fillStyle = fill; c.fillRect(x, y, w, h); }
function blob(c, x, y, rx, ry, rnd, fill, wob = 0.2, n = 9) {
  const p = []; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, k = 1 + (rnd() - 0.5) * 2 * wob; p.push([x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k]); }
  const m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; c.beginPath(); const s = m(p[n - 1], p[0]); c.moveTo(s[0], s[1]);
  for (let i = 0; i < n; i++) { const q = m(p[i], p[(i + 1) % n]); c.quadraticCurveTo(p[i][0], p[i][1], q[0], q[1]); } c.closePath(); c.fillStyle = fill; c.fill();
}
function lg(c, x0, y0, x1, y1, stops) { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; }
function rg(c, x, y, r, stops) { const g = c.createRadialGradient(x, y, 0, x, y, r); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; }
function catmull(pts, per = 12) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let j = 0; j < per; j++) { const t = j / per, t2 = t * t, t3 = t2 * t; out.push([0, 1].map(k => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3))); }
  }
  out.push(pts[pts.length - 1]); return out;
}

// ---------- foliage ----------
function rosette(c, x, y, r, rnd, cols) {
  const n = 5 + Math.floor(rnd() * 2), a0 = rnd() * TAU;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * TAU + (rnd() - 0.5) * 0.3, l = r * (0.85 + rnd() * 0.3);
    const cx = x + Math.cos(a) * l * 0.55, cy = y + Math.sin(a) * l * 0.55;
    ell(c, cx, cy, l * 0.52, l * 0.27, cols[Math.floor(rnd() * cols.length)], a);
    ln(c, [[x + Math.cos(a) * l * 0.15, y + Math.sin(a) * l * 0.15], [x + Math.cos(a) * l * 0.7, y + Math.sin(a) * l * 0.7]], cols[0], 0.6);
  }
  ell(c, x, y, r * 0.14, r * 0.14, G[0]);
}
function canopy(x, y, r, seed, withShadow = true, sx = 1, sy = 1, lob = 0) { // sx, sy stretch the crown; lob splits it into two heads
  const rnd = rng(seed);
  if (withShadow) shadow(x + r * 0.15, y + r * 0.3, r * 1.05 * (sx + lob * 0.25), r * 0.98 * sy, 0.45);
  sprite(x - r * 1.35, y - r * 1.35, r * 2.7, r * 2.7, c => {
    if (lob) for (const k of [-1, 1]) blob(c, x + k * r * 0.3 * lob, y - k * r * 0.06, r * 0.74 * sx, r * 0.8 * sy, rnd, G[0], 0.16, 11); else blob(c, x, y, r * 0.97 * sx, r * 0.92 * sy, rnd, G[0], 0.16, 13);
    { const m = Math.round(26 + r / 2); for (let i = 0; i < m; i++) { const a = rnd() * TAU, d = (i < m * 0.55 ? 0.78 + rnd() * 0.24 : Math.sqrt(rnd()) * 0.8) * r * (lob ? 0.74 : 1), px = x + Math.cos(a) * d * sx * 0.97 + (lob ? (i % 2 ? 1 : -1) * r * 0.3 * lob : 0), py = y + Math.sin(a) * d * 0.92 * sy; rosette(c, px, py, Math.max(5, r * 0.26 * (0.8 + rnd() * 0.4)), rnd, [G[0], G[1], G[1], '#2d342e']); } } // the dark under-layer is leaves too: its edge is ragged with them and its face is not one flat shape
    const lx = x - r * 0.28, ly = y - r * 0.32, items = [], n = Math.round(24 + r / 2.4);
    for (let i = 0; i < n; i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * r * (lob ? 0.62 : 0.84), px2 = x + Math.cos(a) * d * sx + (lob ? (i % 2 ? 1 : -1) * r * 0.3 * lob : 0), py2 = y + Math.sin(a) * d * 0.94 * sy - (lob ? (i % 2 ? 1 : -1) * r * 0.06 : 0); items.push({ px2, py2, t: 1 - Math.hypot(px2 - lx, py2 - ly) / (r * 1.45) + (rnd() - 0.5) * 0.22, rr: Math.max(5, r * 0.3 * (0.8 + rnd() * 0.45)) }); }
    items.sort((a, b) => a.t - b.t);
    for (const it of items) {
      const k = Math.max(0, Math.min(3.99, it.t * 4.6)), i = Math.floor(k);
      ell(c, it.px2 + 1, it.py2 + 2, it.rr * 0.9, it.rr * 0.85, G[0]);
      rosette(c, it.px2, it.py2, it.rr, rnd, [G[i + 1], G[i + 2], G[Math.min(6, i + 2 + (rnd() < 0.3 ? 1 : 0))]]);
    }
    if (seed % 3 === 0) for (let i = 0, m = 4 + Math.round(r / 9); i < m; i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * r * 0.7, fx = Math.round(x + Math.cos(a) * d * sx), fy = Math.round(y + Math.sin(a) * d * 0.9 * sy), col = i % 3 ? '#cfc6a6' : '#b98f8a'; rect(c, fx - 1, fy, 3, 1, col); rect(c, fx, fy - 1, 1, 3, col); rect(c, fx, fy, 1, 1, '#8a6f3a'); } // here and there a tree is in flower
  }, { dither: 12 });
}
function bush(x, y, r, seed) { shadow(x + 2, y + r * 0.5, r * 1.1, r * 0.5, 0.5); canopy(x, y - r * 0.2, r, seed, false); }
// ---------- stone, logs, trees ----------
function rockPaint(c, x, y, r, rnd, moss) {
  const n = 8, outer = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU + (rnd() - 0.5) * 0.3, k = r * (0.84 + rnd() * 0.3), s = Math.sin(a); outer.push([x + Math.cos(a) * k, y + s * k * (s > 0.2 ? 0.78 : 0.9)]); }
  const peak = [x - r * 0.1, y - r * 0.3];
  const inner = outer.map(o => [o[0] + (peak[0] - o[0]) * 0.48 + (rnd() - 0.5) * r * 0.14, o[1] + (peak[1] - o[1]) * 0.48 - r * 0.06]);
  const facet = (pts, base, k) => {
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length - x, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length - y, m = Math.hypot(cx, cy) || 1;
    const v = base + k * ((cx * -0.62 + cy * -0.78) / m) + (rnd() - 0.5) * 0.08, col = Gy[Math.max(0, Math.min(5, Math.round(v * 5)))];
    poly(c, pts, col); c.strokeStyle = col; c.lineWidth = 0.6; c.stroke();
  };
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; facet([outer[i], outer[j], inner[j], inner[i]], 0.36, 0.3); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; facet([inner[i], inner[j], peak], 0.66, 0.22); }
  if (moss) { c.save(); poly(c, outer); c.clip(); for (let i = 0; i < 3; i++) blob(c, x - r * 0.3 + rnd() * r * 0.7, y - r * 0.6 + rnd() * r * 0.3, r * (0.22 + rnd() * 0.2), r * 0.16, rnd, i ? G[3] : G[4], 0.3, 8); c.restore(); }
}
function rock(x, y, r, seed, moss = true) {
  shadow(x + r * 0.2, y + r * 0.35, r * 1.15, r * 0.55, 0.5);
  sprite(x - r * 1.4, y - r * 1.3, r * 2.8, r * 2.4, c => rockPaint(c, x, y, r, rng(seed), moss), { dither: 8 });
}
function fallenLog(x, y, len, th, ang, seed) {
  const rnd = rng(seed), ca = Math.cos(ang), sa = Math.sin(ang);
  for (let t = -0.5; t <= 0.5; t += 0.1) shadow(x + ca * len * t + 3, y + sa * len * t + th * 0.45, th * 0.75, th * 0.5, 0.82);
  sprite(x - len * 0.6, y - len * 0.42, len * 1.2, len * 0.84, c => {
    c.translate(x, y); c.rotate(ang);
    poly(c, [[-len / 2 + 4, -th / 2], [len / 2 - 3, -th / 2], [len / 2, 0], [len / 2 - 3, th / 2], [-len / 2 + 2, th / 2], [-len / 2 - 3, th * 0.15], [-len / 2 + 3, 0], [-len / 2 - 4, -th * 0.2]]);
    c.fillStyle = lg(c, 0, -th / 2, 0, th / 2, [[0, Bn[4]], [0.35, Bn[3]], [0.7, Bn[2]], [1, Bn[1]]]); c.fill();
    c.save(); c.clip();
    for (let i = 0; i < 26; i++) { const lx = -len / 2 + rnd() * len, ly = -th / 2 + rnd() * th; ln(c, [[lx, ly], [lx + 6 + rnd() * 12, ly]], rnd() < 0.6 ? Bn[1] : Bn[4], 0.8); }
    for (let i = 0; i < 5; i++) blob(c, -len * 0.38 + rnd() * len * 0.76, -th * 0.3, 5 + rnd() * 7, th * 0.26, rnd, i % 2 ? G[3] : G[4], 0.3, 8);
    c.restore();
    ell(c, len / 2 - 2, 0, th * 0.24, th * 0.46, Bn[5]); ell(c, len / 2 - 2, 0, th * 0.1, th * 0.22, Bn[3]);
  }, { dither: 10 });
}
function deadTree(x, y, seed) {
  const rnd = rng(seed); shadow(x + 6, y + 2, 20, 10, 0.55);
  sprite(x - 34, y - 48, 68, 64, c => {
    for (const a of [0.3, 1.5, 2.7, 4.2]) ln(c, [[x, y - 1], [x + Math.cos(a) * 11, y + Math.sin(a) * 6]], Bn[2], 3);
    poly(c, [[x - 6, y + 1], [x - 5, y - 15], [x + 5, y - 15], [x + 6, y + 1]], Bn[2]); rect(c, x - 5, y - 15, 3, 15, Bn[4]); rect(c, x + 2, y - 15, 3, 15, Bn[1]);
    rect(c, x - 6, y - 8, 12, 3, Rd[1]); rect(c, x - 6, y - 8, 5, 1, Rd[2]); rect(c, x + 5, y - 6, 2, 5, Rd[1]);
    const n = 7;
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + 0.35 + (rnd() - 0.5) * 0.4, l = 17 + rnd() * 8, m = [x + Math.cos(a) * l * 0.5, y - 18 + Math.sin(a) * l * 0.42], e = [x + Math.cos(a + 0.2) * l, y - 20 + Math.sin(a + 0.2) * l * 0.8];
      ln(c, [[x, y - 17], m, e], Bn[2], 2.8); ln(c, [[x, y - 18], m], Bn[4], 1.1);
      ln(c, [m, [x + Math.cos(a - 0.45) * l * 0.85, y - 20 + Math.sin(a - 0.45) * l * 0.7]], Bn[2], 1.6);
    }
    ell(c, x, y - 17, 5, 4, Bn[3]); ell(c, x - 1, y - 18, 3, 2.2, Bn[4]);
  }, { dither: 0 });
}

// bake a drawing into its own transparent canvas; (ox,oy) is the ground point
function bake(w, h, ox, oy, fn) {
  newScene(w, h); const extra = fn(ox, oy) || {};
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  cv.getContext('2d').putImageData(new ImageData(S.d, w, h), 0, 0);
  return { cv, ox, oy, ...extra };
}

// ---------- things seen from above ----------
// mushrooms: round caps, stems hidden beneath
// a clump of small wild flowers on thin stems
// a ploughed field seen from above: dark turned earth in long ridges, a green row of plants on every ridge
function field(x, y, w, h, seed, crop) {
  const rnd = rng(seed * 31 + 5), x0 = Math.round(x - w / 2), y0 = Math.round(y - h / 2);
  sprite(x0 - 6, y0 - 6, w + 12, h + 12, c => {
    rect(c, x0, y0, w, h, '#372e25'); for (let i = 0; i < w; i += 5) { if (rnd() < 0.5) rect(c, x0 + i, y0 - 1 - (rnd() * 2 | 0), 4, 2, '#372e25'); if (rnd() < 0.5) rect(c, x0 + i, y0 + h, 4, 1 + (rnd() * 2 | 0), '#372e25'); } for (let j = 0; j < h; j += 5) { if (rnd() < 0.5) rect(c, x0 - 1 - (rnd() * 2 | 0), y0 + j, 2, 4, '#372e25'); if (rnd() < 0.5) rect(c, x0 + w, y0 + j, 1 + (rnd() * 2 | 0), 4, '#372e25'); }
    for (let ry = y0 + 4; ry < y0 + h - 5; ry += 10) { rect(c, x0 + 3, ry + 5, w - 6, 3, '#28211a'); rect(c, x0 + 3, ry, w - 6, 2, '#4b4034'); rect(c, x0 + 3, ry + 2, w - 6, 3, '#40362b');
      for (let px = x0 + 7 + rnd() * 4; px < x0 + w - 6; px += 9 + rnd() * 4) { if (rnd() < 0.12) continue; const X = Math.round(px), big = rnd() < 0.5;
        if (crop) { rect(c, X - 1, ry - 1, 3, 3, '#33452c'); rect(c, X - 2, ry, 5, 1, '#465c38'); rect(c, X, ry - 2, 1, 1, '#61794a'); }
        else { rect(c, X - 2, ry, 5, 2, '#2f4029'); rect(c, X - 1, ry - 1, 3, 2, '#42573a'); rect(c, X - 3, ry + 1, 2, 1, '#42573a'); rect(c, X + 2, ry + 1, 2, 1, '#42573a'); if (big) { rect(c, X, ry - 2, 1, 1, '#6f8a52'); rect(c, X + 1, ry - 1, 1, 1, '#d8d2b0'); } } } }
  }, { dither: 0, outline: false });
}
// a berry bush heavy with fruit: dark glossy leaves, clusters of deep red and blue-black berries, each with a point of light on it
function berryBush(x, y, seed, bare) {
  const rnd = rng(seed * 13 + 1); shadow(x + 2, y + 5, 14, 6, 0.5);
  sprite(x - 20, y - 22, 40, 32, c => {
    blob(c, x, y - 4, 13, 10, rnd, '#1d2a1f', 0.3, 12); blob(c, x - 1, y - 6, 10, 7, rnd, '#2b3d2a', 0.3, 10);
    for (let i = 0; i < 16; i++) { const a = rnd() * TAU, r = rnd() * 10, lx = x + Math.cos(a) * r, ly = y - 5 + Math.sin(a) * r * 0.7; poly(c, [[lx, ly], [lx + 3, ly - 2], [lx + 5, ly], [lx + 2, ly + 2]], rnd() < 0.5 ? '#3a5236' : '#4a6541'); rect(c, Math.round(lx + 2), Math.round(ly - 1), 1, 1, '#6a8656'); }
    if (bare) return;
    for (let i = 0; i < 9; i++) { const a = rnd() * TAU, r = 2 + rnd() * 9, bx = Math.round(x + Math.cos(a) * r), by = Math.round(y - 4 + Math.sin(a) * r * 0.7), blue = (seed + i) % 3 === 0, d = blue ? '#1c1f3a' : '#5a1620', m = blue ? '#34396b' : '#a3232f', l = blue ? '#8f97d6' : '#f0a39a';
      for (const [ox, oy] of [[0, 0], [2, 1], [-1, 2]]) { rect(c, bx + ox - 1, by + oy - 1, 3, 3, d); rect(c, bx + ox - 1, by + oy - 1, 2, 2, m); rect(c, bx + ox - 1, by + oy - 1, 1, 1, l); } }
  }, { dither: 0 });
}
// old bones, never two heaps alike: 0 a rib cage, 1 a great thigh bone and small bones, 2 a long skull with its jaw, 3 a spine and a hip, 4 scattered ribs and knuckles, 5 the one great bone worth carrying off
function bones(x, y, k) {
  const rnd = rng(k * 23 + 7), B = ['#4f4a3c', '#8d8670', '#b9b196', '#d6cfb4', '#e9e3cb'];
  const bone = (c, x0, y0, x1, y1, w) => { ln(c, [[x0, y0 + 1], [x1, y1 + 1]], B[0], w + 1); ln(c, [[x0, y0], [x1, y1]], B[2], w); ln(c, [[x0, y0 - 1], [x1, y1 - 1]], B[3], 1); for (const [px, py] of [[x0, y0], [x1, y1]]) { ell(c, px, py, w * 0.9 + 0.6, w * 0.8 + 0.4, B[2]); rect(c, Math.round(px) - 1, Math.round(py) - 1, 1, 1, B[4]); } };
  shadow(x + 1, y + 4, k === 5 ? 16 : 20, 6, 0.4);
  sprite(x - 34, y - 34, 68, 52, c => {
    if (k === 0) { ln(c, [[x - 18, y + 2], [x + 18, y - 2]], B[1], 3); ln(c, [[x - 18, y + 1], [x + 18, y - 3]], B[3], 1); for (let i = 0; i < 7; i++) { const bx = x - 15 + i * 5, h = 12 - Math.abs(i - 3) * 1.6, by = y + 1 - i * 0.6; ln(c, [[bx, by], [bx - 3, by - h * 0.6], [bx + 1, by - h], [bx + 5, by - h * 0.55]], B[0], 3); ln(c, [[bx, by], [bx - 3, by - h * 0.6], [bx + 1, by - h], [bx + 5, by - h * 0.55]], i % 3 === 1 ? B[2] : B[3], 1.6); if (i % 2) ln(c, [[bx + 1, by + 2], [bx + 4, by + 6]], B[2], 1.6); } }
    else if (k === 1) { bone(c, x - 20, y + 3, x + 14, y - 6, 3); ell(c, x + 16, y - 9, 3.4, 3, B[3]); ell(c, x + 18, y - 5, 3, 2.6, B[2]); bone(c, x - 6, y + 9, x + 8, y + 7, 1.6); bone(c, x + 6, y - 14, x + 2, y - 22, 1.4); for (let i = 0; i < 5; i++) { const px = x - 14 + rnd() * 30, py = y + 4 + rnd() * 8; rect(c, px | 0, py | 0, 3, 2, B[2]); rect(c, px | 0, py | 0, 2, 1, B[4]); } }
    else if (k === 2) { poly(c, [[x - 16, y - 2], [x - 8, y - 9], [x + 4, y - 9], [x + 16, y - 4], [x + 19, y + 1], [x + 12, y + 3], [x - 2, y + 4], [x - 14, y + 4]], B[0]); poly(c, [[x - 15, y - 2], [x - 8, y - 8], [x + 4, y - 8], [x + 15, y - 4], [x + 17, y], [x + 11, y + 1], [x - 2, y + 2], [x - 13, y + 2]], B[2]); poly(c, [[x - 10, y - 6], [x - 4, y - 7], [x + 4, y - 7], [x + 2, y - 4], [x - 8, y - 3]], B[3]); ell(c, x - 6, y - 2, 3, 2.4, '#1b1814'); ell(c, x + 14, y - 1, 1.6, 1.2, '#1b1814'); for (let i = 0; i < 6; i++) rect(c, x + 1 + i * 3, y + 1, 2, 3, i % 2 ? B[4] : B[3]); ln(c, [[x - 12, y + 8], [x + 2, y + 10], [x + 14, y + 7]], B[0], 3); ln(c, [[x - 12, y + 7], [x + 2, y + 9], [x + 14, y + 6]], B[2], 1.6); for (let i = 0; i < 4; i++) rect(c, x - 2 + i * 4, y + 5, 2, 2, B[4]); }
    else if (k === 3) { for (let i = 0; i < 9; i++) { const px = x - 20 + i * 4.4, py = y + 2 - Math.sin(i * 0.55) * 5; rect(c, Math.round(px) - 2, Math.round(py) - 1, 5, 4, B[0]); rect(c, Math.round(px) - 1, Math.round(py) - 2, 3, 4, i % 2 ? B[2] : B[3]); rect(c, Math.round(px), Math.round(py) - 4, 1, 2, B[3]); } poly(c, [[x + 14, y - 12], [x + 24, y - 8], [x + 26, y + 2], [x + 18, y + 6], [x + 12, y + 1], [x + 16, y - 3]], B[0]); poly(c, [[x + 15, y - 11], [x + 23, y - 7], [x + 24, y + 1], [x + 18, y + 4], [x + 14, y + 1], [x + 18, y - 3]], B[2]); ell(c, x + 20, y - 2, 2.4, 2.8, '#1b1814'); rect(c, x + 16, y - 10, 5, 1, B[4]); }
    else if (k === 4) { for (let i = 0; i < 4; i++) { const px = x - 18 + i * 10 + rnd() * 4, py = y - 4 + rnd() * 10, a = rnd() * 3; ln(c, [[px, py], [px + Math.cos(a) * 6, py + Math.sin(a) * 4 - 3], [px + Math.cos(a) * 12, py + Math.sin(a) * 8]], B[0], 3); ln(c, [[px, py], [px + Math.cos(a) * 6, py + Math.sin(a) * 4 - 3], [px + Math.cos(a) * 12, py + Math.sin(a) * 8]], B[3], 1.4); } for (let i = 0; i < 7; i++) { const px = x - 20 + rnd() * 40, py = y - 2 + rnd() * 12; rect(c, px | 0, py | 0, 3, 2, B[1]); rect(c, px | 0, py | 0, 2, 1, B[4]); } bone(c, x + 4, y - 10, x + 16, y - 14, 1.5); }
    else { bone(c, x - 22, y + 4, x + 18, y - 8, 4); ell(c, x + 20, y - 12, 4.6, 4, B[3]); ell(c, x + 23, y - 6, 4, 3.4, B[2]); ell(c, x - 24, y + 2, 4, 3.6, B[3]); ell(c, x - 22, y + 8, 3.6, 3, B[2]); ln(c, [[x - 14, y + 1], [x + 10, y - 7]], B[4], 1); ln(c, [[x - 4, y + 2], [x - 1, y - 1]], B[0], 1); }
  }, { dither: 0 });
}
// the way into the burrow: a dark hollow under the bushes, trodden earth spilling out of it, bent boughs making the arch
function burrowMouth(x, y) {
  const rnd = rng(77), W = ['#15120f', '#2a231b', '#4b3f30', '#75634b', '#9c8768'];
  sprite(x - 60, y - 66, 120, 96, c => {
    ell(c, x, y + 12, 44, 15, '#4a4034'); ell(c, x + 2, y + 13, 34, 10, '#5d5142'); ell(c, x - 2, y + 12, 20, 6, '#6c5f4d'); for (let i = 0; i < 16; i++) rect(c, (x - 34 + rnd() * 68) | 0, (y + 4 + rnd() * 18) | 0, 2, 1, rnd() < 0.5 ? '#80715c' : '#352d24');
    ell(c, x, y - 8, 31, 22, W[1]); ell(c, x, y - 6, 27, 18, W[0]); ell(c, x, y - 2, 21, 13, '#070606'); ell(c, x, y + 2, 14, 7, '#000000');
    for (const s of [-1, 1]) { ln(c, [[x + s * 37, y + 10], [x + s * 35, y - 14], [x + s * 22, y - 33], [x, y - 39]], W[0], 8); ln(c, [[x + s * 37, y + 9], [x + s * 35, y - 14], [x + s * 22, y - 33], [x, y - 40]], W[3], 4); ln(c, [[x + s * 36, y - 2], [x + s * 33, y - 16], [x + s * 20, y - 34], [x + s * 4, y - 40]], W[4], 1.4);
      ln(c, [[x + s * 30, y - 20], [x + s * 46, y - 36]], W[2], 3); ln(c, [[x + s * 15, y - 35], [x + s * 23, y - 52]], W[2], 2.4); ln(c, [[x + s * 40, y + 6], [x + s * 50, y - 8]], W[2], 2.4); ln(c, [[x + s * 31, y - 4], [x + s * 26, y - 20], [x + s * 12, y - 30]], W[2], 2); }
    for (let i = 0; i < 12; i++) { const lx = x - 44 + rnd() * 88, ly = y - 56 + rnd() * 22; poly(c, [[lx, ly], [lx + 5, ly - 3], [lx + 9, ly], [lx + 4, ly + 4]], rnd() < 0.5 ? '#2c4034' : '#3d5440'); }
    for (let i = 0; i < 6; i++) ln(c, [[x - 20 + i * 8, y - 28 - rnd() * 5], [x - 23 + i * 9, y - 12 + rnd() * 6]], W[2], 1.4);
  }, { dither: 0, outline: false });
}
// a traveller who got this far: slumped against the wall in his coat, pack beside him
function deadMan(x, y) {
  const C = ['#2a2620', '#3d3830', '#544d41', '#6b6353'], Bo = ['#8d8873', '#b9b39d', '#d8d2bb'];
  sprite(x - 32, y - 34, 64, 52, c => {
    ell(c, x, y + 8, 24, 7, '#1a1510');
    ln(c, [[x - 4, y + 2], [x - 16, y + 9], [x - 25, y + 8]], Bo[0], 2); ln(c, [[x + 3, y + 3], [x + 6, y + 11], [x + 16, y + 12]], Bo[0], 2); rect(c, x - 29, y + 6, 5, 3, '#2b231b'); rect(c, x + 15, y + 10, 5, 3, '#2b231b');
    poly(c, [[x - 9, y - 16], [x + 8, y - 17], [x + 11, y + 2], [x + 2, y + 6], [x - 10, y + 3]], C[1]); poly(c, [[x - 9, y - 16], [x - 3, y - 16], [x - 5, y + 4], [x - 10, y + 3]], C[2]); poly(c, [[x + 3, y - 17], [x + 8, y - 17], [x + 11, y + 2], [x + 6, y + 4]], C[0]);
    for (let i = 0; i < 4; i++) rect(c, x - 2, y - 12 + i * 3, 4, 1, Bo[1]); rect(c, x, y - 14, 1, 14, Bo[0]); rect(c, x - 3, y - 15, 2, 12, C[3]); rect(c, x + 2, y - 15, 2, 12, C[3]);
    ln(c, [[x - 9, y - 13], [x - 15, y - 4], [x - 13, y + 4]], C[2], 3); ln(c, [[x + 8, y - 13], [x + 15, y - 5], [x + 12, y + 2]], C[0], 3); rect(c, x - 15, y + 3, 4, 2, Bo[1]); rect(c, x + 11, y + 1, 4, 2, Bo[1]);
    ell(c, x + 1, y - 22, 5, 5, Bo[1]); ell(c, x + 2, y - 23, 4, 3, Bo[2]); rect(c, x - 2, y - 22, 2, 2, '#15120f'); rect(c, x + 2, y - 22, 2, 2, '#15120f'); rect(c, x - 1, y - 18, 5, 1, Bo[0]); rect(c, x, y - 17, 3, 1, '#15120f');
    poly(c, [[x - 6, y - 24], [x + 7, y - 26], [x + 9, y - 22], [x + 5, y - 27], [x - 3, y - 27]], C[0]);
    poly(c, [[x + 15, y - 8], [x + 26, y - 9], [x + 28, y + 4], [x + 16, y + 5]], '#3a2c1e'); rect(c, x + 17, y - 5, 9, 1, '#5a452e'); rect(c, x + 20, y - 10, 3, 2, '#5a452e'); rect(c, x + 21, y - 2, 2, 2, '#8a7a4a');
  }, { dither: 0, outline: false });
}
// a low roof of branches grown into each other, seen from above: dark crossing boughs with gaps between, a few leaves caught in them
function branchArch(x, y, seed) {
  const rnd = rng(seed * 41 + 9), W = ['#14110e', '#231d17', '#352b21', '#473a2c'];
  sprite(x - 32, y - 30, 64, 44, c => {
    for (let i = 0; i < 9; i++) { const s = i % 2 ? 1 : -1, y0 = y - 24 + rnd() * 30, x0 = x + s * (22 + rnd() * 8), x1 = x - s * (14 + rnd() * 14), y1 = y0 + (rnd() - 0.5) * 22, mx = (x0 + x1) / 2 + (rnd() - 0.5) * 10, my = (y0 + y1) / 2 - 3 - rnd() * 5, w = 1.6 + rnd() * 1.8; ln(c, [[x0, y0 + 1], [mx, my + 1], [x1, y1 + 1]], W[0], w + 1); ln(c, [[x0, y0], [mx, my], [x1, y1]], W[1 + (i % 2)], w); ln(c, [[x0, y0 - 1], [mx, my - 1]], W[3], 1); if (rnd() < 0.7) { ln(c, [[mx, my], [mx + (rnd() - 0.5) * 16, my - 5 - rnd() * 7]], W[1], 1.2); } }
    for (let i = 0; i < 7; i++) { const lx = x - 24 + rnd() * 48, ly = y - 24 + rnd() * 30; poly(c, [[lx, ly], [lx + 3, ly - 2], [lx + 6, ly], [lx + 3, ly + 2]], rnd() < 0.5 ? '#1c2a22' : '#263629'); }
  }, { dither: 0, outline: false });
}
// a scarecrow: a sack for a head with a rope at the neck, a slouch hat, a ragged coat on a crossed pole, arms straight out and straw at the cuffs
function scarecrow(x, y, seed, back) {
  const rnd = rng(seed * 17 + 2), C = ['#24231d', '#34332b', '#45443a', '#57554a'], S = ['#6e5c30', '#8f7a41', '#b39a55', '#cdb56c'], K = ['#4a3f2e', '#5c4f3a', '#7d6c4e', '#9a8762', '#b09c74']; shadow(x + 4, y + 3, 16, 6, 0.5);
  sprite(x - 38, y - 70, 76, 78, c => {
    rect(c, x - 2, y - 44, 4, 46, Bn[1]); rect(c, x - 2, y - 44, 2, 46, Bn[3]); rect(c, x - 1, y - 20, 1, 9, Bn[4]); rect(c, x - 28, y - 46, 57, 4, Bn[1]); rect(c, x - 28, y - 46, 57, 2, Bn[3]); rect(c, x - 3, y, 6, 2, '#2a241c');
    for (let i = 0; i < 6; i++) ln(c, [[x - 6 + i * 2.4, y - 14], [x - 8 + i * 3.2 + rnd() * 2, y - 5 + rnd() * 4]], S[1 + i % 3], 1);
    poly(c, [[x - 11, y - 48], [x + 11, y - 48], [x + 13, y - 30], [x + 14, y - 15], [x + 9, y - 11], [x + 6, y - 16], [x + 2, y - 10], [x - 3, y - 15], [x - 7, y - 9], [x - 11, y - 14], [x - 14, y - 16], [x - 13, y - 30]], C[1]);
    poly(c, [[x - 10, y - 47], [x - 1, y - 47], [x - 2, y - 17], [x - 12, y - 18], [x - 12, y - 30]], C[2]); poly(c, [[x - 9, y - 46], [x - 5, y - 46], [x - 7, y - 24], [x - 11, y - 25]], C[3]); rect(c, x + 8, y - 44, 4, 28, C[0]);
    ln(c, [[x, y - 47], [x + 1, y - 14]], C[0], 1); for (let i = 0; i < 3; i++) { rect(c, x + 2, y - 42 + i * 8, 2, 2, '#8a8068'); rect(c, x + 2, y - 42 + i * 8, 1, 1, '#b1a686'); }
    rect(c, x - 9, y - 28, 6, 6, '#5d4a3a'); rect(c, x - 9, y - 28, 6, 1, '#7a6350'); for (let i = 0; i < 3; i++) { rect(c, x - 10, y - 27 + i * 2, 1, 1, '#c9c0a2'); rect(c, x - 3, y - 27 + i * 2, 1, 1, '#c9c0a2'); }
    rect(c, x + 4, y - 24, 5, 4, '#3d4a44'); rect(c, x + 4, y - 20, 5, 1, '#c9c0a2');
    rect(c, x - 13, y - 33, 27, 2, '#5e4f36'); rect(c, x - 13, y - 33, 27, 1, '#84704c'); ln(c, [[x + 3, y - 32], [x + 5, y - 25]], '#84704c', 1); ln(c, [[x + 3, y - 32], [x + 1, y - 26]], '#5e4f36', 1);
    for (const s of [-1, 1]) { poly(c, [[x + s * 10, y - 49], [x + s * 27, y - 48], [x + s * 27, y - 41], [x + s * 24, y - 39], [x + s * 20, y - 41], [x + s * 16, y - 38], [x + s * 10, y - 38]], C[1]); rect(c, x + (s > 0 ? 11 : -26), y - 48, 15, 2, s < 0 ? C[3] : C[2]); rect(c, x + (s > 0 ? 17 : -19), y - 44, 3, 3, '#5d4a3a');
      rect(c, x + (s > 0 ? 24 : -26), y - 47, 2, 6, '#84704c'); for (let i = 0; i < 6; i++) ln(c, [[x + s * 27, y - 47 + i], [x + s * (31 + rnd() * 5), y - 49 + i * 2.2 + rnd() * 3]], S[i % 4], 1); }
    for (let i = 0; i < 7; i++) ln(c, [[x - 6 + i * 2, y - 49], [x - 8 + i * 2.6 + rnd() * 2, y - 45 + rnd() * 2]], S[1 + i % 3], 1);
    ell(c, x + 1, y - 57, 9, 8.5, K[0]); ell(c, x, y - 58, 8, 7.5, K[2]); ell(c, x - 2, y - 60, 5, 4, K[3]); rect(c, x - 4, y - 63, 4, 2, K[4]); ln(c, [[x + 4, y - 64], [x + 6, y - 52]], K[1], 1); ln(c, [[x - 6, y - 55], [x - 3, y - 51]], K[1], 1);
    rect(c, x - 7, y - 50, 15, 2, '#5e4f36'); rect(c, x - 7, y - 50, 15, 1, '#84704c'); for (let i = 0; i < 4; i++) rect(c, x - 6 + i * 4, y - 48, 2, 2 + (rnd() * 2 | 0), K[2]);
    rect(c, x - 5, y - 59, 3, 3, '#14110d'); rect(c, x + 2, y - 59, 3, 3, '#14110d'); rect(c, x - 5, y - 60, 3, 1, K[0]); rect(c, x + 2, y - 60, 3, 1, K[0]); rect(c, x - 1, y - 56, 1, 2, K[0]);
    rect(c, x - 5, y - 53, 10, 1, '#14110d'); for (let i = 0; i < 5; i++) rect(c, x - 5 + i * 2 + (i > 2 ? 1 : 0), y - 54, 1, 3, '#14110d');
    if (back) { rect(c, x - 10, y - 47, 22, 14, C[1]); rect(c, x - 11, y - 31, 23, 14, C[1]); rect(c, x - 10, y - 47, 4, 30, C[2]); rect(c, x + 8, y - 46, 4, 28, C[0]); ln(c, [[x + 1, y - 47], [x, y - 16]], C[0], 1); rect(c, x - 13, y - 33, 27, 2, '#5e4f36'); rect(c, x - 13, y - 33, 27, 1, '#84704c'); rect(c, x - 6, y - 42, 7, 6, '#5d4a3a'); rect(c, x - 6, y - 42, 7, 1, '#7a6350'); rect(c, x + 3, y - 26, 5, 5, '#3d4a44'); rect(c, x - 2, y - 49, 4, 6, Bn[3]);
      ell(c, x + 1, y - 57, 9, 8.5, K[0]); ell(c, x, y - 58, 8, 7.5, K[1]); ell(c, x + 2, y - 60, 5, 4, K[2]); ln(c, [[x, y - 65], [x - 1, y - 51]], K[0], 1); for (let i = 0; i < 5; i++) rect(c, x - 2, y - 63 + i * 3, 4, 1, K[3]); rect(c, x - 7, y - 50, 15, 2, '#5e4f36'); rect(c, x - 7, y - 50, 15, 1, '#84704c'); ln(c, [[x + 2, y - 49], [x + 4, y - 41]], '#84704c', 1); }
    poly(c, [[x - 15, y - 63], [x + 16, y - 62], [x + 9, y - 66], [x + 7, y - 70], [x - 5, y - 70], [x - 8, y - 66]], '#211f1a'); poly(c, [[x - 6, y - 66], [x + 6, y - 66], [x + 5, y - 69], [x - 4, y - 69]], '#34322b'); rect(c, x - 7, y - 66, 15, 2, '#5d2f28'); rect(c, x - 13, y - 63, 9, 1, '#34322b'); rect(c, x + 10, y - 62, 4, 2, '#5a5d49');
    for (let i = 0; i < 4; i++) ln(c, [[x - 8 + i * 5, y - 63], [x - 10 + i * 6 + rnd() * 2, y - 59 + rnd() * 2]], S[1 + i % 3], 1);
  }, { dither: 0 });
}
function flowers(x, y, seed) {
  const rnd = rng(seed * 7 + 3); shadow(x + 1, y + 4, 9, 4, 0.4);
  sprite(x - 16, y - 16, 34, 28, c => {
    for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (rnd() - 0.5) * 1.7, l = 5 + rnd() * 8, bx = x + (rnd() - 0.5) * 9, by = y + 5, tx = Math.round(bx + Math.cos(a) * l), ty = Math.round(by + Math.sin(a) * l); ln(c, [[bx, by], [tx, ty]], G[3], 1); ell(c, bx + (rnd() - 0.5) * 5, by - 2, 2.6, 1.2, G[4], rnd() * 3); const col = ['#d9d0ae', '#c79a94', '#d6b866'][i % 3]; rect(c, tx - 1, ty, 3, 1, col); rect(c, tx, ty - 1, 1, 3, col); rect(c, tx, ty, 1, 1, '#7c6230'); }
  });
}
function mushrooms(x, y, seed, cols) {
  const rnd = rng(seed), caps = [[0, 0, 6.2], [8, 4, 4.4], [-6, 6, 3.6]];
  for (const [dx, dy, r] of caps) shadow(x + dx + 1.5, y + dy + 2.5, r + 1, r, 0.55);
  sprite(x - 16, y - 12, 34, 28, c => {
    for (const [dx, dy, r] of caps) {
      const X = x + dx, Y = y + dy;
      ell(c, X, Y, r, r * 0.94, cols[0]); ell(c, X - 0.4, Y - 0.5, r * 0.84, r * 0.78, cols[1]); ell(c, X - r * 0.28, Y - r * 0.3, r * 0.42, r * 0.36, cols[2]);
    }
  }, { dither: 0 });
  for (const [dx, dy, r] of caps) for (let i = 0; i < Math.round(r); i++) { const a = i / Math.round(r) * TAU + rnd(), d = r * (0.35 + 0.3 * (i % 2)); px(Math.round(x + dx + Math.cos(a) * d), Math.round(y + dy + Math.sin(a) * d * 0.9), CREAM); }
}
function branches(x, y, seed) {
  const rnd = rng(seed); shadow(x + 1, y + 2, 15, 8, 0.6);
  sprite(x - 20, y - 16, 40, 32, c => {
    for (let i = 0; i < 4; i++) {
      const a = -0.35 + rnd() * 0.5, l = 10 + rnd() * 5, oy = (i - 1.5) * 4, dx = Math.cos(a) * l, dy = Math.sin(a) * l * 0.8;
      ln(c, [[x - dx, y + oy - dy], [x + dx, y + oy + dy]], i % 2 ? Bn[4] : Bn[3], 2.6); ln(c, [[x - dx, y + oy - dy - 0.8], [x + dx, y + oy + dy - 0.8]], Bn[5], 0.9);
      ln(c, [[x + dx * 0.3, y + oy + dy * 0.3], [x + dx * 0.55, y + oy + dy * 0.3 - 5]], Bn[3], 1.4);
    }
  }, { dither: 0 });
}
function stump(x, y) {
  shadow(x + 2, y + 2, 12, 9, 0.55);
  sprite(x - 14, y - 13, 28, 26, c => {
    for (const a of [0.5, 1.9, 3.4, 5]) ln(c, [[x, y], [x + Math.cos(a) * 11, y + Math.sin(a) * 9]], Bn[2], 4);
    ell(c, x, y + 1.5, 8.6, 7.6, Bn[2]); ell(c, x, y - 0.5, 8, 7, Bn[5]); ell(c, x, y - 0.5, 5.8, 5, Bn[4]); ell(c, x, y - 0.5, 4.4, 3.7, Bn[5]); ell(c, x, y - 0.5, 2, 1.6, Bn[3]);
  }, { dither: 0 });
}
function woodPile(x, y) { // cut logs lying side by side
  shadow(x + 2, y + 2, 17, 13, 0.55);
  sprite(x - 18, y - 14, 36, 28, c => {
    for (let i = 0; i < 4; i++) { const Y = y - 9 + i * 5.6, X = x - 13 + (i % 2) * 2; rect(c, X, Y - 2.4, 24, 5, Bn[3]); rect(c, X, Y - 2.4, 24, 2, Bn[4]); rect(c, X, Y + 2, 24, 0.8, Bn[1]); ell(c, X, Y, 1.6, 2.5, Bn[6]); ell(c, X + 24, Y, 1.6, 2.5, Bn[5]); }
  }, { dither: 0 });
}
function fireRing(x, y) {
  shadow(x + 1, y + 2, 17, 14, 0.6);
  sprite(x - 18, y - 16, 36, 32, c => {
    ell(c, x, y, 12, 10.5, Bn[0]);
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + 0.3, X = x + Math.cos(a) * 13, Y = y + Math.sin(a) * 11; ell(c, X, Y, 3.4, 3, i % 2 ? Gy[3] : Gy[2]); ell(c, X - 0.7, Y - 0.8, 1.8, 1.4, Gy[4]); }
    for (const a of [0.4, 1.5, 2.6]) { ln(c, [[x - Math.cos(a) * 8, y - Math.sin(a) * 7], [x + Math.cos(a) * 8, y + Math.sin(a) * 7]], Bn[2], 3); ln(c, [[x - Math.cos(a) * 8, y - Math.sin(a) * 7 - 0.8], [x + Math.cos(a) * 8, y + Math.sin(a) * 7 - 0.8]], Bn[4], 0.9); }
  }, { dither: 0 });
}
function flameArt(k) { // fire looked down on: a flickering star, not a tall flame
  return bake(28, 28, 14, 14, (x, y) => {
    const rnd = rng(500 + k);
    sprite(0, 0, 28, 28, c => { for (const [r, col] of [[9, '#c8641e'], [6, '#e89a32'], [3.2, AMBER]]) { const p = []; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, q = r * (i % 2 ? 0.6 : 0.85 + rnd() * 0.4); p.push([x + Math.cos(a) * q, y - 1 + Math.sin(a) * q * 0.95]); } poly(c, p, col); } }, { dither: 0, outline: false });
  });
}
function rags(x, y) { // what is left of a tent: the cloth lying flat and torn, one pole still up, one snapped
  shadow(x + 3, y + 4, 30, 15, 0.4);
  sprite(x - 40, y - 30, 80, 56, c => {
    poly(c, [[x - 30, y - 6], [x - 8, y - 13], [x + 14, y - 9], [x + 30, y - 2], [x + 24, y + 9], [x + 6, y + 6], [x - 4, y + 13], [x - 22, y + 10], [x - 33, y + 3]], Cl[1]);
    poly(c, [[x - 26, y - 5], [x - 8, y - 11], [x + 6, y - 7], [x - 2, y + 3], [x - 20, y + 5]], Cl[2]);
    poly(c, [[x + 8, y - 6], [x + 26, y - 1], [x + 20, y + 6], [x + 9, y + 3]], Cl[0]);
    ln(c, [[x - 8, y - 12], [x - 2, y + 3], [x - 5, y + 12]], Cl[0], 1); ln(c, [[x + 6, y - 7], [x + 9, y + 4]], Cl[3], 1);
    ln(c, [[x + 30, y + 12], [x + 4, y + 16]], Bn[3], 2); ln(c, [[x + 30, y + 11], [x + 4, y + 15]], Bn[5], 0.8);
    ln(c, [[x - 30, y + 2], [x - 34, y - 20]], Bn[2], 2.2); ln(c, [[x - 31, y + 2], [x - 35, y - 20]], Bn[5], 0.8);
    ln(c, [[x - 34, y - 19], [x - 22, y - 6]], Bn[1], 0.8);
  });
}
function shelter(x, y) { // canvas ridge shelter from above
  shadow(x + 5, y + 5, 40, 27, 0.55);
  sprite(x - 42, y - 32, 84, 64, c => {
    poly(c, [[x - 34, y - 22], [x + 32, y - 25], [x + 35, y - 1], [x - 36, y + 1]], Cl[2]);
    poly(c, [[x - 36, y + 1], [x + 35, y - 1], [x + 33, y + 23], [x - 34, y + 24]], Cl[1]);
    poly(c, [[x - 33, y - 21], [x - 6, y - 22], [x - 14, y - 3], [x - 35, y - 1]], Cl[3]);
    ln(c, [[x - 37, y], [x + 36, y - 2]], Bn[3], 2.4); ln(c, [[x - 37, y - 1], [x + 36, y - 3]], Bn[5], 0.9);
    for (const u of [-18, 2, 20]) { ln(c, [[x + u, y], [x + u - 2, y + 22]], Cl[0], 1); ln(c, [[x + u, y - 2], [x + u + 2, y - 22]], Cl[1], 1); }
    for (const [a, b] of [[-34, -22], [32, -25], [33, 23], [-34, 24]]) { ln(c, [[x + a, y + b], [x + a * 1.16, y + b * 1.18]], Bn[5], 1); }
  }, { dither: 4 });
}
function bedroll(x, y) { shadow(x + 1, y + 2, 13, 19, 0.6); sprite(x - 14, y - 20, 28, 40, c => { c.beginPath(); c.roundRect(x - 10, y - 17, 20, 34, 4); c.fillStyle = Rd[0]; c.fill(); c.beginPath(); c.roundRect(x - 9, y - 16, 12, 32, 4); c.fillStyle = Rd[1]; c.fill(); c.beginPath(); c.roundRect(x - 8, y - 15, 16, 8, 3); c.fillStyle = Hl[1]; c.fill(); rect(c, x - 10, y - 4, 20, 1.4, Cl[3]); }, { dither: 0 }); }
// what other travellers left behind; `done` = already searched
function coldRing(x, y) { // dead fire: ash and charred ends, one stone kicked loose
  shadow(x + 1, y + 2, 16, 13, 0.62);
  sprite(x - 24, y - 18, 48, 38, c => {
    ell(c, x, y, 12, 10.5, Gy[0]); ell(c, x + 1, y + 1, 8.5, 7, Gy[2]); ell(c, x - 1, y, 5, 4, Gy[3]);
    for (let i = 0; i < 10; i++) { if (i === 7) continue; const a = i / 10 * TAU + 0.3, X = x + Math.cos(a) * 13, Y = y + Math.sin(a) * 11; ell(c, X, Y, 3.4, 3, i % 2 ? Gy[3] : Gy[2]); ell(c, X - 0.7, Y - 0.8, 1.8, 1.4, Gy[4]); }
    ell(c, x + 19, y - 9, 3.2, 2.8, Gy[2]); ell(c, x + 18.4, y - 9.8, 1.7, 1.3, Gy[4]);
    ln(c, [[x - 7, y + 3], [x + 1, y - 2]], Bn[0], 3); ln(c, [[x + 3, y + 5], [x + 7, y - 1]], Bn[0], 2.6); ln(c, [[x - 7, y + 2.4], [x - 5, y + 1.2]], Bn[3], 1);
  }, { dither: 0 });
}
function oldPack(x, y, done) {
  shadow(x + 2, y + 2, 13, 11, 0.55);
  sprite(x - 16, y - 15, 32, 30, c => {
    c.save(); c.translate(x, y); c.rotate(0.3);
    c.beginPath(); c.roundRect(-9, -8, 18, 17, 4); c.fillStyle = Bn[2]; c.fill();
    if (done) { ell(c, 0, -1, 6.5, 5.5, Bn[0]); poly(c, [[-8, -7], [8, -7], [6, -13], [-6, -12]], Bn[3]); }
    else { c.beginPath(); c.roundRect(-8, -8, 15, 11, 3); c.fillStyle = Bn[3]; c.fill(); rect(c, -7, -7, 11, 1.4, Bn[5]); rect(c, -5, -8, 2, 14, Bn[1]); rect(c, 3, -8, 2, 14, Bn[1]); rect(c, -5, 2, 2, 2, Gy[4]); rect(c, 3, 2, 2, 2, Gy[4]); }
    ln(c, [[-9, 3], [-13, 7], [-9, 10]], Bn[1], 1.8); c.restore();
  }, { dither: 0 });
}
function fallenCanvas(x, y, done) { // a shelter that came down long ago; only its poles stay once the cloth is taken
  if (!done) shadow(x + 3, y + 3, 27, 18, 0.55);
  sprite(x - 34, y - 24, 68, 48, c => {
    ln(c, [[x - 28, y + 12], [x + 20, y - 14]], Bn[2], 2.8); ln(c, [[x - 28, y + 11.2], [x + 20, y - 14.8]], Bn[4], 0.9); ln(c, [[x - 8, y - 18], [x + 26, y + 15]], Bn[2], 2.6); ln(c, [[x - 8, y - 18.8], [x + 26, y + 14.2]], Bn[4], 0.9);
    if (done) return;
    poly(c, [[x - 24, y - 6], [x - 14, y - 16], [x + 2, y - 13], [x + 9, y - 17], [x + 22, y - 8], [x + 19, y + 1], [x + 24, y + 9], [x + 10, y + 12], [x + 4, y + 17], [x - 6, y + 11], [x - 17, y + 15], [x - 19, y + 4]], Cl[1]);
    poly(c, [[x - 22, y - 6], [x - 13, y - 15], [x + 1, y - 12], [x - 3, y - 2], [x - 16, y + 3]], Cl[2]); poly(c, [[x + 3, y - 12], [x + 9, y - 16], [x + 20, y - 8], [x + 8, y - 1]], Cl[2]); poly(c, [[x - 19, y - 7], [x - 12, y - 13], [x - 5, y - 12], [x - 10, y - 5]], Cl[3]);
    ln(c, [[x - 16, y + 4], [x - 2, y], [x + 8, y + 3], [x + 20, y + 1]], Cl[0], 1.3); ln(c, [[x - 2, y], [x + 3, y - 12]], Cl[0], 1.2); ln(c, [[x - 4, y + 9], [x + 2, y + 3]], Cl[0], 1); ell(c, x + 13, y + 6, 3, 2, Bn[0]);
  }, { dither: 4 });
}
function crate(x, y, done) {
  shadow(x + 3, y + 3, 14, 12, 0.55);
  sprite(x - 17, y - 16, 36, 34, c => {
    c.save(); c.translate(x, y); c.rotate(-0.22); rect(c, -11, -10, 22, 20, Bn[2]);
    if (done) { rect(c, -9, -8, 18, 16, Bn[0]); rect(c, -11, -10, 22, 2, Bn[5]); rect(c, -11, -10, 2, 20, Bn[4]); rect(c, 9, -10, 2, 20, Bn[3]); rect(c, -11, 8, 22, 2, Bn[3]); c.rotate(0.5); rect(c, 8, 6, 5, 14, Bn[4]); }
    else { for (let i = 0; i < 4; i++) { rect(c, -11, -10 + i * 5, 22, 4.2, i % 2 ? Bn[3] : Bn[4]); rect(c, -11, -10 + i * 5, 22, 1, Bn[5]); } rect(c, -9, -10, 3, 20, Bn[2]); rect(c, 6, -10, 3, 20, Bn[2]); rect(c, 0, -5, 5, 4, Bn[0]); }
    c.restore();
  }, { dither: 0 });
}
function trapBench(x, y) { // where he builds his traps: jaws half put together, springs, a file, a spool of wire
  shadow(x + 4, y + 5, 23, 14, 0.6);
  sprite(x - 26, y - 20, 54, 42, c => {
    for (const [a, b] of [[-19, 8], [16, 8]]) rect(c, x + a, y + b, 4, 7, Bn[1]);
    rect(c, x - 22, y - 12, 44, 22, Bn[2]); for (let i = 0; i < 4; i++) { rect(c, x - 22, y - 12 + i * 5, 44, 4.4, i % 2 ? Bn[3] : Bn[4]); rect(c, x - 22, y - 12 + i * 5, 44, 1, Bn[5]); } rect(c, x - 22, y + 7.6, 44, 3.4, Bn[1]);
    c.strokeStyle = Gy[4]; c.lineWidth = 1.6; c.beginPath(); c.arc(x - 10, y - 2, 6, Math.PI, 0); c.stroke(); c.strokeStyle = Gy[3]; c.beginPath(); c.arc(x - 10, y - 1, 6, 0, Math.PI); c.stroke();
    for (let i = 0; i < 5; i++) rect(c, x - 15 + i * 2.5, y - 3, 1, 2, Gy[5]); rect(c, x - 12, y - 2, 4, 3, Gy[2]);
    for (let i = 0; i < 4; i++) rect(c, x + 2 + i * 2, y - 9 + (i % 2), 1, 4, Gy[5]); ln(c, [[x + 1, y + 3], [x + 13, y + 1]], Gy[4], 1.4); rect(c, x + 12, y, 5, 2, Bn[6]);
    c.fillStyle = Cl[3]; c.beginPath(); c.arc(x + 15, y - 7, 3.4, 0, 7); c.fill(); c.fillStyle = Bn[1]; c.beginPath(); c.arc(x + 15, y - 7, 1.2, 0, 7); c.fill();
    for (const [a, b] of [[-3, 4], [5, -3], [-18, 5], [8, 5]]) rect(c, x + a, y + b, 2, 1, Gy[5]);
  }, { dither: 0 });
}
function barrel(x, y) { shadow(x + 3, y + 3, 10, 7, 0.6); sprite(x - 11, y - 14, 22, 24, c => { c.fillStyle = Bn[2]; c.beginPath(); c.ellipse(x, y - 2, 8.5, 8, 0, 0, 7); c.fill(); rect(c, x - 8.5, y - 2, 17, 6, Bn[2]); c.fillStyle = Bn[4]; c.beginPath(); c.ellipse(x, y - 4, 8, 6.5, 0, 0, 7); c.fill(); c.strokeStyle = Gy[3]; c.lineWidth = 1.2; c.beginPath(); c.ellipse(x, y - 4, 8, 6.5, 0, 0, 7); c.stroke(); rect(c, x - 1, y - 10, 1, 12, Bn[2]); rect(c, x + 3, y - 9, 1, 10, Bn[3]); rect(c, x - 5, y - 9, 1, 10, Bn[3]); }, { dither: 0 }); }
function stool(x, y) { shadow(x + 2, y + 2, 6, 4, 0.5); sprite(x - 8, y - 9, 16, 16, c => { c.fillStyle = Bn[2]; c.beginPath(); c.ellipse(x, y - 1, 5.5, 4.6, 0, 0, 7); c.fill(); c.fillStyle = Bn[5]; c.beginPath(); c.ellipse(x, y - 2.5, 5, 4, 0, 0, 7); c.fill(); rect(c, x - 3, y - 3, 6, 1, Bn[4]); }, { dither: 0 }); }
function workbench(x, y) { // a thick table from above: planks, a vice, a hammer and shavings
  shadow(x + 4, y + 5, 25, 16, 0.6);
  sprite(x - 28, y - 22, 58, 46, c => {
    for (const [a, b] of [[-21, 9], [18, 9]]) rect(c, x + a, y + b, 4, 7, Bn[1]);
    rect(c, x - 24, y - 13, 48, 24, Bn[2]); for (let i = 0; i < 4; i++) { rect(c, x - 24, y - 13 + i * 5.4, 48, 4.7, i % 2 ? Bn[4] : Bn[3]); rect(c, x - 24, y - 13 + i * 5.4, 48, 1, Bn[5]); } rect(c, x - 24, y + 8.4, 48, 3.6, Bn[1]);
    rect(c, x - 23, y - 12, 7, 9, Gy[2]); rect(c, x - 23, y - 12, 7, 2, Gy[4]); rect(c, x - 21, y - 3, 2, 5, Gy[3]);
    ln(c, [[x - 6, y + 3], [x + 6, y - 5]], Bn[6], 2); poly(c, [[x + 3, y - 10], [x + 7, y - 11], [x + 11, y - 5], [x + 8, y - 2]], Gy[3]); ln(c, [[x + 5, y - 10], [x + 9, y - 4]], Gy[5], 1);
    rect(c, x + 13, y + 1, 7, 4, Cl[2]); rect(c, x + 13, y + 1, 7, 1, Cl[3]); for (const [a, b] of [[-12, 4], [-9, -1], [12, -8], [17, -6]]) rect(c, x + a, y + b, 2, 1, Bn[6]);
  }, { dither: 0 });
}
function chest(x, y) { // a banded storage chest
  shadow(x + 3, y + 4, 17, 12, 0.6);
  sprite(x - 19, y - 17, 40, 36, c => {
    rect(c, x - 14, y - 11, 28, 21, Bn[2]); for (let i = 0; i < 3; i++) { rect(c, x - 14, y - 11 + i * 4.6, 28, 4, i % 2 ? Bn[3] : Bn[4]); rect(c, x - 14, y - 11 + i * 4.6, 28, 1, Bn[5]); } rect(c, x - 14, y + 3, 28, 8, Bn[2]); rect(c, x - 14, y + 3, 28, 1, Bn[0]);
    for (const a of [-10, 7]) { rect(c, x + a, y - 11, 3, 22, Gy[2]); rect(c, x + a, y - 11, 1, 22, Gy[4]); } rect(c, x - 2, y + 1, 4, 5, Gy[3]); rect(c, x - 1, y + 3, 1, 2, Bn[0]);
  }, { dither: 0 });
}
function brokenWheel(x, y) {
  shadow(x + 1, y + 2, 17, 14, 0.62);
  sprite(x - 20, y - 18, 40, 36, c => {
    c.beginPath(); c.ellipse(x, y, 15, 13.2, 0, 0.5, 5.3); c.strokeStyle = Gy[1]; c.lineWidth = 4.6; c.stroke(); c.strokeStyle = Bn[3]; c.lineWidth = 2.6; c.stroke();
    for (const a of [0.9, 1.7, 2.5, 3.3, 4.1, 4.9]) ln(c, [[x, y], [x + Math.cos(a) * (a === 2.5 ? 7 : 13), y + Math.sin(a) * (a === 2.5 ? 6 : 11)]], Bn[4], 1.8);
    ell(c, x, y, 3.4, 3, Gy[2]); ell(c, x - 0.5, y - 0.6, 1.6, 1.3, Gy[4]); ln(c, [[x + 14, y + 1], [x + 18, y + 7]], Bn[3], 2.2);
  }, { dither: 0 });
}
function stones(x, y, seed) {
  const rnd = rng(seed), l = [[-4, -2, 4.6], [5, 0, 3.8], [0, 5, 3.4]]; for (const [a, b, q] of l) shadow(x + a + 1, y + b + 2, q + 1.4, q, 0.55);
  sprite(x - 14, y - 12, 28, 26, c => { for (const [a, b, q] of l) { const w = 0.85 + rnd() * 0.2; ell(c, x + a, y + b, q, q * 0.85 * w, Gy[2]); ell(c, x + a - 0.6, y + b - 0.8, q * 0.75, q * 0.55, Gy[3]); ell(c, x + a - 1.2, y + b - 1.3, q * 0.38, q * 0.28, Gy[4]); } }, { dither: 0 });
}
// tall grass to hide in: rows of blades, each row its own picture so he can stand among them
function grassRow(x, y, seed, w) {
  const rnd = rng(seed); shadow(x, y + 1, w + 2, 5, 0.75);
  sprite(x - 38, y - 28, 76, 38, c => {
    for (let i = 0; i < w * 1.5; i++) { const a = (rnd() + rnd() - 1) * w, b = (rnd() - 0.5) * 7, h = (7 + rnd() * 10) * (1 - 0.45 * Math.abs(a) / w), l = (rnd() - 0.5) * 9 + a * 0.4; ln(c, [[x + a, y + b], [x + a + l * 0.35, y + b - h * 0.65], [x + a + l, y + b - h]], G[2 + (rnd() * 3 | 0)], 1.6); }
    for (let i = 0; i < w * 0.3; i++) { const a = (rnd() - 0.5) * w * 1.4, h = 9 + rnd() * 9, l = (rnd() - 0.5) * 7 + a * 0.3; ln(c, [[x + a, y], [x + a + l * 0.4, y - h * 0.6], [x + a + l, y - h]], rnd() < 0.3 ? Dt[4] ?? G[5] : G[5], 1); }
  }, { dither: 0 });
}
// one small clump of tall grass, bent sideways by `bend` (-3 to 3). A patch is made of many of these, each moving on its own.
function grassTuft(x, y, seed, bend) {
  const rnd = rng(seed);
  sprite(x - 24, y - 34, 48, 38, c => {
    for (let i = 0; i < 7; i++) {
      const a = (rnd() - 0.5) * 11, b = (rnd() - 0.5) * 4, h = 17 + rnd() * 12, l = (rnd() - 0.5) * 9 + bend * (3.4 + rnd() * 2), drop = Math.abs(bend) * 1.7, col = 1 + (i > 1) + (rnd() * 2.6 | 0), X = x + a, Y = y + b, m = [X + l * 0.35, Y - h * 0.58], e = [X + l, Y - h + drop];
      ln(c, [[X, Y], m, e], G[col], i < 2 ? 2.4 : 1.6); if (i > 3) { const q = rnd() < 0.5 ? -1 : 1; ln(c, [m, [m[0] + q * 4 + bend, m[1] - 3]], G[col + 1], 1.3); } // a leaf off the stem
    }
    const h = 20 + rnd() * 8, l = (rnd() - 0.5) * 6 + bend * 4.4; ln(c, [[x, y], [x + l * 0.35, y - h * 0.6], [x + l, y - h]], rnd() < 0.4 ? '#7d7a5c' : G[5], 1);
  }, { dither: 0, outline: false });
}
// trailing vine: long pale runners hanging over a dark mound, small dull flowers. Stripped, only the twigs are left.
const Vn = ['#1a211b', '#263128', '#34412f', '#465237', '#5b6844'], VPAL = [...Vn, '#4d4433', '#5c5240', '#3f3a2c', '#4a2a27', '#6e3d36', ...Bn, OUT].map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
function vineBush(x, y, full) {
  const rnd = rng(full ? 41 : 42); shadow(x + 3, y + 5, 25, 14, 0.6);
  sprite(x - 34, y - 34, 68, 58, c => {
    if (full) { blob(c, x, y - 5, 19, 13, rnd, Vn[0], 0.3, 13); blob(c, x - 3, y - 9, 12, 8, rnd, Vn[1], 0.32, 11); }
    if (!full) { for (let i = 0; i < 9; i++) { const a = -Math.PI * (0.08 + 0.84 * i / 8), l = 15 + rnd() * 6; ln(c, [[x, y + 2], [x + Math.cos(a) * l * 0.5, y - 4 + Math.sin(a) * l * 0.6], [x + Math.cos(a + 0.25) * l, y - 4 + Math.sin(a + 0.25) * l * 0.9]], i % 2 ? Bn[3] : Bn[2], 2); } return; }
    for (let i = 0; i < 16; i++) { // a tangle of thin woody creepers crawling out over the mound and along the ground, each one wandering its own way, with small ragged leaves
      let a = i / 16 * TAU + rnd() * 0.5, X = x + (rnd() - 0.5) * 10, Y = y - 8 + (rnd() - 0.5) * 8; const n = 7 + Math.floor(rnd() * 6), pts = [[X, Y]], top = Math.sin(a) < 0;
      for (let k = 0; k < n; k++) { a += (rnd() - 0.5) * 1.1; X += Math.cos(a) * 3.4; Y += Math.sin(a) * 2 + (k > n * 0.5 ? 0.9 : -0.2); pts.push([X, Y]); }
      ln(c, pts.map(p => [p[0], p[1] + 1]), Vn[0], 2.2); ln(c, pts, i % 3 ? '#4d4433' : '#5c5240', 1);
      for (let k = 1; k < pts.length; k++) { if (rnd() < 0.25) continue; const [px, py] = pts[k], q = rnd() < 0.5 ? -1 : 1, s = 1.6 + rnd() * 1.8, t = rnd() * TAU, lit = top && k < n * 0.6 ? 1 : 0, col = Vn[2 + lit + (rnd() < 0.3 ? 1 : 0) - (rnd() < 0.25 ? 1 : 0)]; poly(c, [[px, py], [px + Math.cos(t) * s * 1.6, py + Math.sin(t) * s - q], [px + Math.cos(t) * s * 2.6, py + Math.sin(t) * s * 1.5], [px + Math.cos(t) * s * 1.2, py + Math.sin(t) * s * 1.2 + q]], col); if (lit && rnd() < 0.3) rect(c, Math.round(px + Math.cos(t) * s * 1.4), Math.round(py + Math.sin(t) * s), 1, 1, Vn[4]); }
      if (rnd() < 0.35) { const [px, py] = pts[pts.length - 1]; ln(c, [[px, py], [px + (rnd() - 0.5) * 3, py + 4 + rnd() * 4]], '#3f3a2c', 1); } // a tendril hangs loose
    }
    for (let i = 0; i < 5; i++) { const bx = Math.round(x + (rnd() - 0.5) * 30), by = Math.round(y - 6 + (rnd() - 0.5) * 18); rect(c, bx, by, 2, 2, '#4a2a27'); rect(c, bx, by, 1, 1, '#6e3d36'); } // a few dark berries
  }, { dither: 0, pal: VPAL });
}
// a washed-out hole in the road, with splinters of someone else's wheel in it
function roadHole(x, y) {
  sprite(x - 24, y - 18, 48, 36, c => {
    const rnd = rng(9); blob(c, x, y, 18, 12, rnd, Dt[1], 0.2, 12); blob(c, x, y + 1, 15, 9.5, rnd, Dt[0], 0.16, 11); blob(c, x, y + 1.5, 12.5, 7.5, rnd, '#15110f', 0.12, 10);
    ln(c, [[x - 13, y - 7], [x - 6, y - 11], [x + 4, y - 10.5]], Dt[3], 1.6); ln(c, [[x - 9, y + 4], [x + 2, y + 1]], Bn[3], 2.2); ln(c, [[x - 9, y + 3.4], [x + 2, y + 0.4]], Bn[5], 0.8); ln(c, [[x + 5, y + 5], [x + 10, y - 1]], Bn[2], 2);
    for (const [a, b] of [[-20, 3], [17, 8], [19, -6], [-15, 11]]) ell(c, x + a, y + b, 1.8, 1.3, Dt[3]);
  }, { dither: 0, outline: false });
}
function wheelShard(x, y) {
  shadow(x + 1, y + 2, 12, 6, 0.6);
  sprite(x - 16, y - 12, 32, 24, c => { c.strokeStyle = Gy[1]; c.lineWidth = 5; c.beginPath(); c.ellipse(x, y + 8, 13, 12, 0, -2.6, -0.6); c.stroke(); c.strokeStyle = Bn[4]; c.lineWidth = 2.6; c.beginPath(); c.ellipse(x, y + 9, 11, 10, 0, -2.6, -0.6); c.stroke(); ln(c, [[x - 1, y - 1], [x + 2, y + 6]], Bn[5], 1.8); }, { dither: 0 });
}
function cartWreck(x, y) {
  shadow(x + 2, y + 2, 42, 24, 0.6);
  sprite(x - 50, y - 36, 100, 72, c => {
    const plank = (a, b, l, r, col) => { c.save(); c.translate(x + a, y + b); c.rotate(r); rect(c, -l / 2, -3, l, 6, col); rect(c, -l / 2, -3, l, 1.4, Bn[5]); rect(c, l / 2 - 2, -3, 2, 6, Bn[1]); c.restore(); };
    poly(c, [[x - 26, y - 14], [x + 4, y - 19], [x + 20, y - 8], [x + 14, y + 12], [x - 12, y + 16], [x - 30, y + 5]], Bn[1]); plank(-12, -10, 40, 0.1, Bn[3]); plank(-8, 2, 44, -0.16, Bn[2]); plank(2, 11, 36, 0.24, Bn[3]); plank(27, -7, 34, 0.9, Bn[4]); plank(-31, 9, 24, -1.1, Bn[3]); plank(30, 15, 26, -0.4, Bn[2]);
    poly(c, [[x - 18, y - 8], [x - 2, y - 13], [x + 9, y - 4], [x + 4, y + 6], [x - 9, y + 4], [x - 16, y + 8]], Cl[1]); poly(c, [[x - 16, y - 7], [x - 3, y - 12], [x + 2, y - 4], [x - 9, y]], Cl[2]);
  }, { dither: 0 }); brokenWheel(x + 26, y - 18);
}
const ITEM = {
  club: (c, x, y) => { ln(c, [[x - 7, y + 7], [x + 1, y - 1]], Bn[2], 2.4); ln(c, [[x - 7, y + 6], [x + 1, y - 2]], Bn[4], 1.2); ln(c, [[x + 1, y - 1], [x + 6, y - 6]], Bn[2], 5); ln(c, [[x + 1, y - 2], [x + 6, y - 7]], Bn[4], 3); rect(c, x + 5, y - 8, 2, 2, Bn[5]); rect(c, x + 2, y - 3, 1, 1, Bn[1]); },
  bait: (c, x, y) => { rect(c, x - 5, y - 4, 10, 10, Gy[1]); rect(c, x - 4, y - 3, 8, 8, Gy[3]); rect(c, x - 4, y - 3, 2, 8, Gy[4]); rect(c, x - 5, y - 5, 10, 2, Gy[4]); rect(c, x - 4, y, 8, 2, '#7a3a2a'); ln(c, [[x - 2, y - 5], [x - 1, y - 8], [x + 2, y - 7]], '#c98a7a', 1.4); ln(c, [[x + 2, y - 5], [x + 4, y - 7]], '#b5766a', 1.2); },
  vine: (c, x, y) => { for (const [a, b, k] of [[-4, 0, 2], [0, 1, 3], [4, -1, 2]]) { ln(c, [[x, y - 5], [x + a * 1.3, y - 1], [x + a, y + 5]], Vn[k], 1.6); ell(c, x + a * 1.2 + 1, y + b, 1.7, 1.2, Vn[4]); ell(c, x + a - 1, y + b + 3, 1.6, 1.1, Vn[3]); } },
  ghillie: (c, x, y) => { poly(c, [[x, y - 7], [x + 4, y - 3], [x + 6, y + 5], [x - 6, y + 5], [x - 4, y - 3]], Vn[1]); for (let i = -5; i <= 5; i += 2) ln(c, [[x + i * 0.5, y - 4 + Math.abs(i) * 0.6], [x + i, y + 6 - (i & 2)]], Vn[2 + (i & 2) / 2], 1.3); ell(c, x, y - 2, 1.8, 2, OUT); },
  skull: (c, x, y) => { for (const q of [-1, 1]) { ln(c, [[x + q * 2, y - 2], [x + q * 5, y - 6], [x + q * 4, y - 9]], '#aeb29b', 1.4); ln(c, [[x + q * 5, y - 6], [x + q * 8, y - 7]], '#aeb29b', 1.2); } ell(c, x, y, 4, 3.4, '#cfcfb6'); rect(c, x - 2, y + 2, 4, 5, '#cfcfb6'); rect(c, x - 1, y + 6, 2, 2, '#aeb29b'); rect(c, x - 3, y - 1, 2, 2, '#1c1f1a'); rect(c, x + 1, y - 1, 2, 2, '#1c1f1a'); },
  flower: (c, x, y) => { ln(c, [[x - 1, y + 7], [x - 3, y - 2]], G[4], 1.2); ln(c, [[x, y + 7], [x + 4, y - 4]], G[4], 1.2); for (const [fx, fy, col] of [[x - 3, y - 3, '#d9d0ae'], [x + 4, y - 5, '#c79a94']]) { rect(c, fx - 2, fy, 5, 1, col); rect(c, fx, fy - 2, 1, 5, col); rect(c, fx - 1, fy - 1, 3, 3, col); rect(c, fx, fy, 1, 1, '#7c6230'); } },
  mushroom: (c, x, y) => { ell(c, x, y, 4.6, 4.3, Rd[1]); ell(c, x - 1, y - 1, 2.2, 2, Rd[2]); rect(c, x + 1, y + 1, 1, 1, CREAM); rect(c, x - 2, y + 1, 1, 1, CREAM); rect(c, x, y - 3, 1, 1, CREAM); },
  wood: (c, x, y) => { ln(c, [[x - 4, y + 2.5], [x + 4, y - 2.5]], Bn[4], 4); ln(c, [[x - 4, y + 1.5], [x + 3.5, y - 3.5]], Bn[6], 1); ell(c, x + 4, y - 2.5, 1.6, 2, Bn[6]); },
  stone: (c, x, y) => { poly(c, [[x - 5, y + 1], [x - 2, y - 4], [x + 3, y - 4], [x + 5, y], [x + 3, y + 4], [x - 3, y + 4]], Gy[2]); poly(c, [[x - 3, y], [x - 1, y - 3], [x + 2, y - 3], [x + 1, y]], Gy[4]); },
  cloth: (c, x, y) => { rect(c, x - 5, y - 4, 10, 8, Cl[2]); rect(c, x - 5, y - 4, 10, 2, Cl[3]); rect(c, x - 5, y, 10, 1, Cl[0]); rect(c, x + 2, y + 1, 3, 3, Cl[1]); },
  stew: (c, x, y) => { ell(c, x, y, 5.4, 5, Bn[3]); ell(c, x, y, 4, 3.6, Bn[1]); ell(c, x - 1, y - 1, 1.8, 1.5, Rd[2]); ell(c, x + 2, y + 1, 1.5, 1.2, Rd[1]); rect(c, x - 2, y + 2, 1, 1, CREAM); },
  axe: (c, x, y) => { ln(c, [[x - 6, y + 7], [x - 4, y + 3], [x - 1, y - 1], [x + 3, y - 6]], Bn[2], 2); ln(c, [[x - 6, y + 6], [x - 4, y + 3], [x - 1, y - 1], [x + 2, y - 6]], Bn[4], 1); poly(c, [[x, y - 7], [x + 4, y - 8], [x + 8, y - 4], [x + 8, y + 3], [x + 5, y + 4], [x + 4, y - 1], [x + 1, y - 3]], '#41484d'); poly(c, [[x + 1, y - 6], [x + 4, y - 7], [x + 6, y - 4], [x + 3, y - 3]], '#586067'); ln(c, [[x + 8, y - 4], [x + 8, y + 3]], '#f6f8f9', 1); ln(c, [[x + 7, y - 5], [x + 4, y - 8]], '#dfe5e8', 1); rect(c, x + 5, y + 3, 2, 1, '#3f454a'); },
  bag: (c, x, y) => { c.beginPath(); c.roundRect(x - 5, y - 4, 10, 9, 2); c.fillStyle = Bn[3]; c.fill(); rect(c, x - 5, y - 4, 10, 4, Bn[4]); rect(c, x - 3, y - 4, 1, 7, Bn[1]); rect(c, x + 2, y - 4, 1, 7, Bn[1]); rect(c, x - 2, y - 6, 4, 2, Bn[2]); },
  newcart: (c, x, y) => { rect(c, x - 6, y - 4, 10, 7, Bn[4]); rect(c, x - 6, y - 4, 10, 1, Bn[6]); rect(c, x - 5, y - 2, 8, 3, Cl[2]); rect(c, x + 4, y - 2, 3, 1, Bn[5]); rect(c, x + 4, y + 1, 3, 1, Bn[5]); ell(c, x - 1, y + 3.5, 3.2, 2.8, Gy[1]); ell(c, x - 1, y + 3.5, 1.8, 1.5, Bn[5]); },
  mend: (c, x, y) => { ln(c, [[x - 4, y + 5], [x + 2, y - 2]], Bn[5], 2.2); poly(c, [[x - 2, y - 5], [x + 1, y - 6], [x + 6, y - 1], [x + 4, y + 2]], Gy[3]); ln(c, [[x, y - 5], [x + 5, y - 1]], Gy[5], 1); },
  bench: (c, x, y) => { rect(c, x - 6, y - 3, 12, 4, Bn[4]); rect(c, x - 6, y - 3, 12, 1, Bn[6]); rect(c, x - 5, y + 1, 2, 5, Bn[2]); rect(c, x + 3, y + 1, 2, 5, Bn[2]); ln(c, [[x - 1, y - 3], [x + 2, y - 6]], Gy[4], 1.6); },
  chest: (c, x, y) => { rect(c, x - 6, y - 4, 12, 9, Bn[3]); rect(c, x - 6, y - 4, 12, 3, Bn[5]); rect(c, x - 6, y - 1, 12, 1, Bn[0]); rect(c, x - 1, y - 2, 2, 3, Gy[4]); rect(c, x - 5, y - 4, 1, 9, Gy[3]); rect(c, x + 4, y - 4, 1, 9, Gy[3]); },
  sharp: (c, x, y) => { ln(c, [[x - 5, y + 6], [x + 1, y - 3]], Bn[4], 2); poly(c, [[x - 4, y - 5], [x + 2, y - 7], [x + 7, y + 1], [x + 3, y + 2]], Gy[4]); ln(c, [[x + 2, y - 7], [x + 7, y + 1]], CREAM, 1.4); },
  sides: (c, x, y) => { for (let i = 0; i < 3; i++) { rect(c, x - 6, y - 5 + i * 4, 12, 3, Bn[3 + (i === 0)]); rect(c, x - 6, y - 5 + i * 4, 12, 1, Bn[5 + (i === 0)]); } rect(c, x - 5, y - 5, 2, 11, Bn[1]); rect(c, x + 3, y - 5, 2, 11, Bn[1]); },
  wheels: (c, x, y) => { ell(c, x, y, 6.4, 6.4, Gy[3]); ell(c, x, y, 4.6, 4.6, Bn[4]); ell(c, x, y, 3.4, 3.4, Bn[0]); ln(c, [[x - 4, y], [x + 4, y]], Bn[5], 1.3); ln(c, [[x, y - 4], [x, y + 4]], Bn[5], 1.3); rect(c, x - 1, y - 1, 2, 2, Gy[5]); },
  armour: (c, x, y) => { poly(c, [[x - 6, y - 5], [x, y - 7], [x + 6, y - 5], [x + 5, y + 2], [x, y + 7], [x - 5, y + 2]], Gy[2]); poly(c, [[x - 4, y - 4], [x, y - 5], [x, y + 5], [x - 3, y + 1]], Gy[4]); },
  tent: (c, x, y) => { poly(c, [[x, y - 5], [x + 6, y + 4], [x - 6, y + 4]], Cl[2]); poly(c, [[x, y - 5], [x - 6, y + 4], [x - 2, y + 4]], Cl[3]); poly(c, [[x, y - 1], [x + 2, y + 4], [x - 2, y + 4]], Bn[0]); },
};
Object.assign(ITEM, { food: ITEM.stew,
  med: (c, x, y) => { rect(c, x - 6, y - 4, 12, 9, CREAM); rect(c, x - 6, y + 3, 12, 2, Cl[2]); rect(c, x - 1, y - 3, 2, 6, Rd[1]); rect(c, x - 3, y - 1, 6, 2, Rd[1]); },
  powder: (c, x, y) => { ell(c, x, y + 2, 6, 5, '#2a2219'); ell(c, x, y + 2, 5, 4, '#5b4a34'); rect(c, x - 2, y - 5, 4, 3, '#5b4a34'); rect(c, x - 3, y - 3, 6, 1, '#b7ae96'); rect(c, x - 2, y + 1, 3, 2, '#1c1a17'); rect(c, x + 1, y + 3, 1, 1, '#1c1a17'); },
  bone: (c, x, y) => { ln(c, [[x - 5, y + 4], [x + 4, y - 3]], '#4f4a3c', 4); ln(c, [[x - 5, y + 3], [x + 4, y - 4]], '#b9b196', 2.4); ell(c, x + 4, y - 6, 2.4, 2.2, '#d6cfb4'); ell(c, x + 6, y - 3, 2.2, 2, '#b9b196'); ell(c, x - 6, y + 2, 2.2, 2, '#d6cfb4'); ell(c, x - 4, y + 5, 2.2, 2, '#b9b196'); },
  berry: (c, x, y) => { for (const [ox, oy, b] of [[-3, -1, 0], [2, -2, 1], [0, 3, 0], [4, 2, 0]]) { rect(c, x + ox - 2, y + oy - 2, 5, 5, b ? '#1c1f3a' : '#5a1620'); rect(c, x + ox - 2, y + oy - 2, 4, 4, b ? '#34396b' : '#a3232f'); rect(c, x + ox - 2, y + oy - 2, 2, 1, b ? '#8f97d6' : '#f0a39a'); } rect(c, x, y - 6, 2, 3, '#4a6541'); },
  trip: (c, x, y) => { rect(c, x - 5, y - 6, 2, 12, Bn[3]); rect(c, x + 4, y - 4, 2, 10, Bn[3]); ln(c, [[x - 4, y - 2], [x + 4, y - 1]], '#b7ae96', 1); rect(c, x - 7, y - 3, 6, 6, '#3a2f22'); rect(c, x - 6, y - 2, 4, 4, '#8a6a2a'); rect(c, x - 4, y - 7, 1, 2, '#c0553f'); },
  flask: (c, x, y) => { rect(c, x - 3, y - 1, 7, 7, '#2a2219'); rect(c, x - 2, y, 5, 5, '#8a6a2a'); rect(c, x - 2, y, 1, 4, '#d0a84c'); rect(c, x - 1, y - 3, 3, 2, Gy[3]); rect(c, x, y - 5, 2, 2, '#d8d2bc'); rect(c, x + 1, y - 7, 2, 2, '#e2705a'); rect(c, x + 1, y - 6, 1, 1, '#ffe9a8'); },
  oil: (c, x, y) => { rect(c, x - 3, y - 2, 7, 8, '#2a2219'); rect(c, x - 2, y - 1, 5, 6, '#8a6a2a'); rect(c, x - 2, y - 1, 1, 5, '#d0a84c'); rect(c, x - 1, y - 5, 3, 3, Gy[3]); rect(c, x - 1, y - 6, 3, 1, Bn[4]); },
  lantern: (c, x, y) => { rect(c, x - 3, y - 3, 6, 8, Gy[1]); rect(c, x - 2, y - 2, 4, 6, '#e89a32'); rect(c, x - 1, y - 1, 2, 3, AMBER); rect(c, x - 4, y + 5, 8, 1, Gy[3]); rect(c, x - 2, y - 5, 4, 2, Gy[3]); ln(c, [[x - 2, y - 6], [x, y - 8], [x + 2, y - 6]], Gy[4], 1); },
  pouch: (c, x, y) => { ell(c, x, y + 1, 5.5, 5, Bn[3]); ell(c, x - 1, y, 3, 2.6, Bn[4]); rect(c, x - 3, y - 5, 6, 2, Bn[2]); ell(c, x + 4, y + 4, 2, 1.7, Gy[3]); ell(c, x - 5, y + 5, 1.6, 1.4, Gy[4]); },
  tools: (c, x, y) => { ln(c, [[x - 5, y + 5], [x + 2, y - 2]], Bn[5], 2); rect(c, x, y - 6, 6, 4, Gy[3]); rect(c, x, y - 6, 6, 1, Gy[5]); ln(c, [[x + 5, y + 6], [x - 3, y - 3]], Gy[4], 1.5); },
  pot: (c, x, y) => { ell(c, x, y + 1, 6, 5, Gy[1]); ell(c, x, y - 1, 6, 3, Gy[3]); ell(c, x, y - 1, 4.4, 1.8, Gy[0]); rect(c, x - 8, y - 1, 2, 2, Gy[2]); rect(c, x + 6, y - 1, 2, 2, Gy[2]); },
  bow: (c, x, y) => { c.beginPath(); c.arc(x - 3, y, 7, -1.2, 1.2); c.strokeStyle = Bn[5]; c.lineWidth = 2; c.stroke(); ln(c, [[x - 0.5, y - 6.5], [x - 0.5, y + 6.5]], CREAM, 1); ln(c, [[x - 5, y], [x + 6, y]], Bn[6], 1); },
  trap: (c, x, y) => { c.beginPath(); c.arc(x, y, 5, 0, TAU); c.strokeStyle = Gy[3]; c.lineWidth = 2; c.stroke(); for (let i = -4; i <= 4; i += 2) rect(c, x + i, y - 1, 1, 3, Gy[5]); rect(c, x - 1, y - 1, 2, 2, Bn[1]); },
  shovel: (c, x, y) => { ln(c, [[x + 6, y - 7], [x - 1, y + 1]], Bn[5], 2); ln(c, [[x + 4, y - 8], [x + 8, y - 5]], Bn[4], 2); poly(c, [[x - 1, y - 1], [x + 2, y + 2], [x - 3, y + 7], [x - 7, y + 4]], Gy[3]); poly(c, [[x - 1, y], [x, y + 2], [x - 4, y + 5], [x - 5, y + 4]], Gy[5]); },
  rod: (c, x, y) => { ln(c, [[x - 7, y + 7], [x + 6, y - 7]], Bn[5], 1.6); ln(c, [[x - 7, y + 7], [x - 4, y + 4]], Bn[3], 2.4); ln(c, [[x + 6, y - 7], [x + 5, y + 3]], CREAM, 0.8); rect(c, x + 4, y + 3, 2, 2, Rd[1]); ell(c, x - 3, y + 2, 1.8, 1.8, Gy[4]); },
  hook: (c, x, y) => { ln(c, [[x + 1, y - 7], [x + 1, y + 3], [x - 1, y + 5], [x - 4, y + 4], [x - 5, y + 1]], Gy[5], 1.4); ln(c, [[x - 5, y + 1], [x - 3, y]], Gy[6], 1); c.strokeStyle = Gy[4]; c.lineWidth = 1; c.beginPath(); c.arc(x + 1, y - 8, 1.5, 0, 7); c.stroke(); },
  wobbler: (c, x, y) => { c.fillStyle = Bn[4]; c.beginPath(); c.ellipse(x, y - 2, 6.5, 3, -0.3, 0, 7); c.fill(); c.fillStyle = Bn[6]; c.beginPath(); c.ellipse(x - 0.5, y - 3, 5, 1.4, -0.3, 0, 7); c.fill(); c.fillStyle = '#8a3a30'; c.fillRect(x + 2, y - 5, 2, 2); c.fillStyle = Gy[7]; c.fillRect(x + 4, y - 5, 1, 1); ln(c, [[x - 6, y], [x - 8, y + 4], [x - 6, y + 7], [x - 3, y + 6], [x - 3, y + 4]], Gy[5], 1.3); ln(c, [[x, y + 1], [x, y + 5], [x + 2, y + 6], [x + 3, y + 4]], Gy[5], 1.2); },
  spoon: (c, x, y) => { c.fillStyle = Gy[5]; c.beginPath(); c.ellipse(x + 1, y - 3, 3.6, 6, 0.5, 0, 7); c.fill(); c.fillStyle = Gy[7]; c.beginPath(); c.ellipse(x, y - 4, 1.6, 4, 0.5, 0, 7); c.fill(); c.fillStyle = '#8a3a30'; c.fillRect(x + 3, y - 8, 2, 2); ln(c, [[x - 2, y + 2], [x - 3, y + 6], [x - 6, y + 8], [x - 9, y + 6], [x - 9, y + 2]], Gy[4], 1.8); ln(c, [[x - 9, y + 2], [x - 6, y + 1]], Gy[6], 1.2); ln(c, [[x - 3, y + 6], [x, y + 8], [x + 2, y + 6]], Gy[4], 1.5); },
  wire: (c, x, y) => { for (const [rr, col] of [[6, Bn[3]], [4.6, Bn[5]], [3.2, Bn[4]]]) { c.strokeStyle = col; c.lineWidth = 1.3; c.beginPath(); c.ellipse(x - 2, y + 1, rr, rr * 0.8, 0, 0, 7); c.stroke(); } for (const rr of [3.6, 2.4]) { c.strokeStyle = rr > 3 ? Gy[4] : Gy[5]; c.lineWidth = 1; c.beginPath(); c.ellipse(x + 4, y - 3, rr, rr * 0.85, 0, 0, 7); c.stroke(); } ln(c, [[x + 6, y - 1], [x + 8, y + 3]], Gy[4], 1); },
  stock: (c, x, y) => { poly(c, [[x - 8, y - 1], [x - 7, y - 4], [x - 2, y - 3], [x + 7, y - 2], [x + 7, y + 1], [x + 1, y + 2], [x - 3, y + 5], [x - 8, y + 5]], Bn[3]); poly(c, [[x - 7, y - 3], [x - 2, y - 2], [x + 6, y - 1], [x + 6, y], [x - 6, y - 1]], Bn[5]); rect(c, x + 3, y - 3, 4, 1, Gy[3]); rect(c, x - 1, y + 2, 2, 2, Gy[2]); },
  xbow: (c, x, y) => { ln(c, [[x - 7, y + 5], [x + 5, y - 4]], Bn[4], 3); ln(c, [[x - 7, y + 5], [x - 4, y + 3]], Bn[3], 4); c.beginPath(); c.arc(x - 1, y + 1, 9, -1.75, 0.2); c.strokeStyle = Bn[6]; c.lineWidth = 1.6; c.stroke(); ln(c, [[x - 3, y - 8], [x - 2, y + 1], [x + 8, y + 3]], CREAM, 0.8); },
  bolts: (c, x, y) => { for (const o of [-4, 0, 4]) { ln(c, [[x + o - 3, y + 6], [x + o + 3, y - 5]], Bn[5], 1.2); rect(c, Math.round(x + o + 2), y - 7, 2, 2, Gy[5]); rect(c, Math.round(x + o - 4), y + 5, 2, 2, CREAM); } },
  fish: (c, x, y) => { ell(c, x - 1, y, 6, 3.4, Gy[3]); ell(c, x - 1, y - 1, 5, 2, Gy[5]); poly(c, [[x + 4, y], [x + 8, y - 4], [x + 8, y + 4]], Gy[3]); rect(c, x - 5, y - 1, 1, 1, OUT); },
  meat: (c, x, y) => { ell(c, x - 1, y, 6, 4.4, '#8a3f34'); ell(c, x - 2, y - 1, 4, 2.4, '#b25a48'); rect(c, x + 4, y - 1, 5, 2, CREAM); rect(c, x + 8, y - 2, 2, 4, CREAM); },
  rope: (c, x, y) => { for (const q of [5.5, 3.2]) { c.beginPath(); c.arc(x, y, q, 0, TAU); c.strokeStyle = q > 4 ? Cl[3] : Cl[2]; c.lineWidth = 2; c.stroke(); } ln(c, [[x + 4, y + 3], [x + 7, y + 6]], Cl[3], 2); },
});
// a small house seen from high up and a little to the south: thatch on both sides of the ridge, a chimney, and the front wall under the eaves
function cottage(x, y, w, h, seed, k = 1, chim = 0.45) { // k = 2: wall, door and window big enough for him
  const q = rng(seed * 31 + 5), t = rng(seed * 7 + 91), hw = w / 2, hh = h / 2; shadow(x + 7, y + hh * 0.5 + 8, hw + 6, hh * 0.62, 0.5);
  const wh = 15 * k, wt = y + hh - 3, wb = wt + wh, x0 = x - hw + 3, x1 = x + hw - 3; sprite(x - hw - 8, y - hh - 16, w + 16, h + 25 + wh, c => {
    const d = x - hw + 14 + q() * (w - 44 - 8 * k), dw = 9 * k, dh = 12.5 * k;
    // the front wall: upright boards of uneven width and colour, with grain, knots and nail heads; darker under the eaves and where the rain splashes up; a stone footing
    rect(c, x0, wt, w - 6, wh, Bn[3]);
    for (let i = x0; i < x1;) { const bw = Math.min(x1 - i, 4 + (t() * 4 | 0)), u = t(); rect(c, i, wt, bw, wh, u < 0.28 ? Bn[2] : u < 0.8 ? Bn[3] : '#69574a'); rect(c, i, wt, 1, wh, Bn[1]);
      if (bw > 4 && t() < 0.75) { const g = i + 2 + (t() * (bw - 3) | 0), a = wt + 3 + t() * wh * 0.4; rect(c, g, a, 1, 3 + t() * wh * 0.4, t() < 0.5 ? Bn[4] : Bn[2]); }
      if (t() < 0.3) { const ky = wt + 5 + t() * (wh - 11), kx = i + 1 + (bw > 3 ? 1 : 0); rect(c, kx, ky, 2, 2, Bn[1]); rect(c, kx, ky - 1, 2, 1, Bn[4]); }
      if (k > 1) { rect(c, i + (bw >> 1), wt + 4, 1, 1, Bn[1]); rect(c, i + (bw >> 1), wb - 7, 1, 1, Bn[1]); } i += bw; }
    c.globalAlpha = 0.45; rect(c, x0, wt, w - 6, 3 * k, Bn[0]); c.globalAlpha = 0.25; rect(c, x0, wt + 3 * k, w - 6, k, Bn[0]); rect(c, x0, wb - 3 * k, w - 6, 3 * k, Bn[0]); c.globalAlpha = 1;
    for (const e of [x0, x1 - 2 * k]) { rect(c, e, wt, 2 * k, wh, Bn[2]); rect(c, e, wt, 1, wh, Bn[4]); rect(c, e + 2 * k - 1, wt, 1, wh, Bn[1]); } // corner posts
    for (let i = x0 - 1; i < x1 + 1;) { const sw = 4 + (t() * 4 | 0); rect(c, i, wb - 2 * k + 1, sw - 1, 2 * k - 1, t() < 0.5 ? Gy[2] : Gy[3]); rect(c, i, wb - 2 * k + 1, sw - 1, 1, Gy[4]); i += sw; } rect(c, x0 - 1, wb - 1, w - 4, 1, Gy[1]);
    // the door: a frame, planks, two rails and a latch, with a worn stone step
    rect(c, d - 2, wb - dh - 2, dw + 4, dh + 2, Bn[1]); rect(c, d - 1, wb - dh - 1, dw + 2, 1, Bn[4]); rect(c, d, wb - dh, dw, dh, Bn[2]);
    if (k > 1) { for (let i = 0; i < 3; i++) { rect(c, d + i * dw / 3, wb - dh, dw / 3 - 1, dh, i === 1 ? '#54453a' : Bn[2]); rect(c, d + i * dw / 3 + 1, wb - dh + 3, 1, dh - 8, Bn[3]); } for (const f of [0.74, 0.26]) { rect(c, d, wb - dh * f, dw, 2, Bn[1]); rect(c, d, wb - dh * f, dw, 1, Bn[3]); } rect(c, d + dw - 4, wb - dh * 0.5, 2, 3, Gy[4]); rect(c, d + dw - 4, wb - dh * 0.5 + 3, 2, 1, Gy[1]); rect(c, d - 3, wb - 2, dw + 6, 3, Gy[3]); rect(c, d - 3, wb - 2, dw + 6, 1, Gy[5]); }
    // the window: set in the middle of the wall's height, clear of the door and the corners, with a frame, a sill and shutters
    const ww = 8 * k, wv = 6 * k, sh = k > 1 ? 4 : 0, lo = x0 + 2 * k + 3 + sh, hi = x1 - 2 * k - 3 - sh - ww, right = d + dw / 2 < x; let wx = right ? d + dw + 16 * k + sh : d - 16 * k - sh - ww; wx = Math.round(Math.max(lo, Math.min(hi, wx))); if (wx < d + dw + sh + 6 && wx + ww > d - sh - 6) wx = right ? hi : lo; const room = hi >= lo && !(wx < d + dw + sh + 4 && wx + ww > d - sh - 4);
    const wy = Math.round(wt + (wh - wv) / 2 - k), lit = seed % 2; if (room) { rect(c, wx - 1, wy - 1, ww + 2, wv + 2, Bn[1]); rect(c, wx, wy, ww, wv, Bn[4]); rect(c, wx + 1, wy + 1, ww - 2, wv - 2, lit ? '#e89a32' : Gy[0]); }
    if (k > 1 && room) { rect(c, wx + ww / 2 - 0.5, wy + 1, 1, wv - 2, Bn[1]); rect(c, wx + 1, wy + wv / 2 - 0.5, ww - 2, 1, Bn[1]); if (lit) { rect(c, wx + 2, wy + 2, 3, 3, AMBER); rect(c, wx + ww / 2 + 2, wy + 2, 3, 2, '#f0b04a'); } else { rect(c, wx + 2, wy + 2, 2, 1, Gy[2]); rect(c, wx + ww / 2 + 2, wy + wv / 2 + 1, 3, 1, Gy[1]); }
      rect(c, wx - 2, wy + wv + 1, ww + 4, 2, Bn[5]); rect(c, wx - 2, wy + wv + 3, ww + 4, 1, Bn[0]);
      for (const sx of [wx - 1 - sh, wx + ww + 1]) { rect(c, sx, wy - 1, sh, wv + 2, Bn[2]); rect(c, sx, wy - 1, sh, 1, Bn[4]); rect(c, sx + 1, wy, 1, wv, Bn[1]); rect(c, sx, wy + 2, sh, 1, Bn[1]); rect(c, sx, wy + wv - 2, sh, 1, Bn[1]); } }
    poly(c, [[x - hw, y - hh], [x + hw, y - hh], [x + hw + 2, y - 2], [x - hw - 2, y - 2]], Cl[0]); poly(c, [[x - hw - 3, y - 2], [x + hw + 3, y - 2], [x + hw + 3, y + hh], [x - hw - 3, y + hh]], Cl[1]);
    for (let i = 0; i < w * h / 26; i++) { const a = x - hw + q() * w, b = y - hh + q() * h, s = b > y - 2; ln(c, [[a, b], [a + (q() - 0.5) * 2, b + 4 + q() * 4]], s ? (q() < 0.5 ? Cl[2] : Cl[0]) : (q() < 0.5 ? Cl[1] : '#2d2a23'), 1); }
    for (let b = y + 7; b < y + hh - 2; b += 9) ln(c, [[x - hw - 3, b], [x + hw + 3, b]], Cl[0], 1); rect(c, x - hw - 3, y + hh - 2, w + 6, 2, '#2d2a23');
    ln(c, [[x - hw - 1, y - 2], [x + hw + 1, y - 2]], Bn[1], 3); ln(c, [[x - hw - 1, y - 3], [x + hw + 1, y - 3]], Bn[4], 1);
    if (seed >= 20) return;
    // the chimney: a stone stack standing up out of the thatch. We see its top, with the black flue, and the face that looks south; it throws a shadow down the roof
    const s = 10 * k, cx = Math.round(x + hw * chim), cy = Math.round(y - hh * 0.55), fh = 8 * k;
    c.globalAlpha = 0.4; poly(c, [[cx + 2, cy + s + fh], [cx + s, cy + s + fh], [cx + s + 5 * k, cy + s + fh + 7 * k], [cx + 7 * k, cy + s + fh + 7 * k]], '#000'); c.globalAlpha = 1;
    rect(c, cx, cy + s - 1, s, fh + 1, Gy[1]); rect(c, cx, cy + s - 1, 1, fh + 1, Gy[2]); rect(c, cx + s - 2, cy + s - 1, 2, fh + 1, Gy[0]);
    for (let j = 0, b = cy + s + 1; b < cy + s + fh - 1; b += 3, j++) { rect(c, cx + 1, b + 2, s - 3, 1, Gy[0]); for (let i = cx + 2 + (j % 2) * 3; i < cx + s - 3; i += 6) { rect(c, i, b, 1, 2, Gy[0]); rect(c, i + 1, b, 2, 1, Gy[2]); } }
    rect(c, cx - 1, cy + s + fh - 1, s + 2, 2, Bn[0]); // where it goes into the thatch
    rect(c, cx - 1, cy - 1, s + 2, s + 1, Gy[2]); rect(c, cx - 1, cy - 1, s + 2, 1, Gy[4]); rect(c, cx - 1, cy - 1, 1, s + 1, Gy[3]); rect(c, cx - 1, cy + s - 1, s + 2, 1, Gy[3]); rect(c, cx - 1, cy + s, s + 2, 1, Gy[0]);
    for (let i = 0; i < 4; i++) { rect(c, cx + 1 + i * (s - 2) / 4, cy, 1, 2, Gy[1]); rect(c, cx + 2 + i * (s - 3) / 4, cy + s - 3, 1, 2, Gy[1]); } rect(c, cx, cy + (s >> 1), 2, 1, Gy[1]); rect(c, cx + s - 2, cy + (s >> 1) - 2, 2, 1, Gy[1]);
    const o = 2 * k; rect(c, cx + o, cy + o, s - 2 * o, s - 2 * o - 1, '#08090a'); rect(c, cx + o, cy + o, s - 2 * o, k + 1, Gy[1]); rect(c, cx + o, cy + o + k + 1, s - 2 * o, 1, '#14161a'); rect(c, cx + s - o - 1, cy + o, 1, s - 2 * o - 1, '#14161a');
  }, { dither: 5 });
}
// a barn stands end-on: the ridge runs away from us, with big doors in the near wall
function barn(x, y, w, h) {
  const q = rng(441), hw = w / 2, hh = h / 2, s = w / 60; shadow(x + 8, y + hh * 0.5 + 8, hw + 6, hh * 0.7, 0.5);
  sprite(x - hw - 8, y - hh - 14, w + 16, h + 30 + 16 * s, c => {
    poly(c, [[x - hw + 3, y + hh - 10 * s], [x, y + hh - 22 * s], [x + hw - 3, y + hh - 10 * s], [x + hw - 3, y + hh + 16 * s], [x - hw + 3, y + hh + 16 * s]], Bn[2]); for (let i = x - hw + 7; i < x + hw - 4; i += 5) rect(c, i, y + hh - 14 * s, 1, 30 * s, Bn[1]);
    const dw = 12 * s, dt = y + hh - 5 * s, db = y + hh + 16 * s; rect(c, x - dw - 1, dt - 1, dw * 2 + 2, db - dt + 1, Bn[1]); for (const o of [-dw, 1]) { rect(c, x + o, dt, dw - 1, db - dt, Bn[3]); ln(c, [[x + o, db - 1], [x + o + dw - 1, dt]], Bn[4], 1.4); ln(c, [[x + o, dt], [x + o + dw - 1, db - 1]], Bn[4], 1.4); } rect(c, x - 3, (dt + db) / 2, 2, 2, Gy[4]); rect(c, x + 2, (dt + db) / 2, 2, 2, Gy[4]);
    rect(c, x - 4 * s, y + hh - 16 * s, 8 * s, 6 * s, Bn[0]); // the loft door
    poly(c, [[x - hw - 3, y - hh + 8], [x, y - hh - 6], [x, y + hh - 24 * s], [x - hw - 3, y + hh - 8 * s]], Cl[1]); poly(c, [[x + hw + 3, y - hh + 8], [x, y - hh - 6], [x, y + hh - 24 * s], [x + hw + 3, y + hh - 8 * s]], Cl[0]);
    for (let i = 0; i < w * h / 24; i++) { const d = q() < 0.5 ? -1 : 1, u = q() * hw, b = y - hh - 4 + u * 0.42 + q() * (h - 20 * s); ln(c, [[x + d * u, b], [x + d * (u + 5), b + 2.4]], d < 0 ? (q() < 0.5 ? Cl[2] : Cl[0]) : (q() < 0.5 ? Cl[1] : '#2d2a23'), 1); }
    ln(c, [[x, y - hh - 6], [x, y + hh - 24 * s]], Bn[1], 3); ln(c, [[x - 1, y - hh - 6], [x - 1, y + hh - 24 * s - 1]], Bn[4], 1); ln(c, [[x - hw - 3, y + hh - 8 * s], [x, y + hh - 24 * s], [x + hw + 3, y + hh - 8 * s]], Bn[4], 2);
  }, { dither: 5 });
}
function well(x, y) { shadow(x + 3, y + 5, 14, 8, 0.55); sprite(x - 16, y - 28, 32, 42, c => { ell(c, x, y + 3, 11, 9, Gy[1]); ell(c, x, y, 11, 8, Gy[3]); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; ell(c, x + Math.cos(a) * 9, y + Math.sin(a) * 6.4, 2.4, 1.8, Gy[i % 2 ? 4 : 3]); } ell(c, x, y, 7, 4.6, '#0d1114'); rect(c, x - 11, y - 20, 2, 21, Bn[3]); rect(c, x + 9, y - 20, 2, 21, Bn[3]); poly(c, [[x - 14, y - 16], [x - 11, y - 25], [x + 11, y - 25], [x + 14, y - 16]], Cl[1]); rect(c, x - 11, y - 25, 22, 1, Bn[4]); rect(c, x - 1, y - 16, 1, 13, Cl[3]); rect(c, x - 3, y - 4, 5, 4, Bn[4]); }); }
function haystack(x, y) { const q = rng(x * 3 + 8); shadow(x + 3, y + 4, 17, 9, 0.55); sprite(x - 20, y - 22, 40, 36, c => { blob(c, x, y - 2, 15, 12, q, '#5d5233', 0.1, 10); blob(c, x - 2, y - 6, 11, 9, q, '#75683f', 0.12, 9); for (let i = 0; i < 46; i++) { const a = q() * TAU, d = Math.sqrt(q()) * 13, X = x + Math.cos(a) * d, Y = y - 3 + Math.sin(a) * d * 0.8; ln(c, [[X, Y], [X + (q() - 0.5) * 4, Y + 3]], q() < 0.5 ? '#8d7d4c' : '#4d442c', 1); } }, { dither: 6 }); }
function woodpile(x, y) { shadow(x + 2, y + 5, 21, 7, 0.55); sprite(x - 24, y - 18, 48, 30, c => { rect(c, x - 19, y - 10, 38, 7, Bn[2]); for (let i = 0; i < 9; i++) rect(c, x - 19 + i * 4.2, y - 10, 1, 7, Bn[1]); for (let j = 0; j < 2; j++) for (let i = 0; i < 7; i++) { const X = x - 16 + i * 5.3 + (j % 2) * 2, Y = y + 4 - j * 5; ell(c, X, Y, 3, 3, Bn[2]); ell(c, X, Y, 2.1, 2.1, Bn[5]); ell(c, X, Y, 0.8, 0.8, Bn[3]); } }); }
// what a fire leaves: a black floor, wall stumps, fallen beams, the chimney still standing
const BURNT_PILES = [[-50, -24, 22], [-8, -30, 17], [36, -6, 24], [-30, 16, 26], [16, 24, 19], [54, 28, 15], [-64, 6, 13]]; // heaps, from the middle of the house: x, y, size
function burntHouse(x, y, w, h) {
  const q = rng(77), hw = w / 2, hh = h / 2, CH = ['#0b0a09', '#151312', '#201d1b', '#2c2826', '#3d3936', '#55514c', '#726d66']; // charcoal up to pale ash
  sprite(x - hw - 14, y - hh - 30, w + 28, h + 56, c => {
    // the scorched ground: no clean floor left, only soot and ash spreading past where the walls stood
    for (let i = 0; i < 46; i++) { const a = x + (q() - 0.5) * (w + 10), b = y + (q() - 0.5) * (h + 8); ell(c, a, b, 7 + q() * 12, 4 + q() * 6, i % 3 ? '#33302a' : '#2b2824'); }
    for (let i = 0; i < 40; i++) { const a = x + (q() - 0.5) * w * 0.95, b = y + (q() - 0.5) * h * 0.9; ell(c, a, b, 3 + q() * 8, 2 + q() * 4, q() < 0.6 ? '#3f3b35' : CH[1]); }
    for (let i = 0; i < 90; i++) rect(c, x + (q() - 0.5) * w, y + (q() - 0.5) * h, 1 + (q() * 2 | 0), 1, q() < 0.4 ? CH[6] : CH[5]);
    // what is left of the footing: a broken line of cracked stones
    const stone = (a, b) => { const sw = 5 + q() * 4; rect(c, a, b, sw, 4, q() < 0.5 ? Gy[1] : CH[3]); rect(c, a, b, sw, 1, q() < 0.6 ? Gy[2] : CH[4]); rect(c, a, b + 4, sw, 1, CH[0]); };
    for (let a = -hw; a < hw; a += 9) { if (q() < 0.62) stone(x + a, y - hh + (q() * 3 | 0)); if (q() < 0.5) stone(x + a, y + hh - 4 + (q() * 3 | 0)); } for (let b = -hh + 8; b < hh - 6; b += 8) { if (q() < 0.55) stone(x - hw, y + b); if (q() < 0.55) stone(x + hw - 7, y + b); }
    // charred posts still standing, snapped off and leaning
    for (const [a, b, ph, lean] of [[-hw + 3, hh - 4, 21, 2], [hw - 8, hh - 6, 13, -2], [-hw + 2, -hh + 4, 15, 1], [hw * 0.15, hh - 3, 9, 0], [hw - 7, -hh + 6, 18, -1]]) { c.globalAlpha = 0.35; poly(c, [[x + a + 2, y + b], [x + a + 6, y + b], [x + a + 6 + ph * 0.6, y + b + ph * 0.3], [x + a + 2 + ph * 0.6, y + b + ph * 0.3]], '#000'); c.globalAlpha = 1;
      poly(c, [[x + a, y + b], [x + a + 5, y + b], [x + a + 5 + lean, y + b - ph + 3], [x + a + 3 + lean, y + b - ph], [x + a + 1 + lean, y + b - ph + 4]], CH[0]); ln(c, [[x + a + 1, y + b - 1], [x + a + 1 + lean, y + b - ph + 5]], CH[3], 1); for (let j = 4; j < ph - 3; j += 4) rect(c, x + a + 1 + lean * j / ph, y + b - j, 3, 1, CH[2]); }
    // the heaps: roof, walls and everything that was inside, fallen in and burnt through. Black timber ends stick out of grey ash
    const beam = (a, b, e, f, wd) => { ln(c, [[a, b + 1], [e, f + 1]], CH[0], wd + 1); ln(c, [[a, b], [e, f]], CH[1], wd); ln(c, [[a, b - 1], [e, f - 1]], CH[3], 1); const n = Math.hypot(e - a, f - b); for (let j = 3; j < n - 2; j += 4) { const u = j / n; rect(c, a + (e - a) * u, b + (f - b) * u - 1, 1, wd, CH[0]); } };
    for (const [px, py, r] of [...BURNT_PILES].sort((m, n) => m[1] - n[1])) { const X = x + px, Y = y + py;
      c.globalAlpha = 0.4; ell(c, X + 3, Y + r * 0.28, r * 1.05, r * 0.5, '#000'); c.globalAlpha = 1;
      for (let i = 0; i < 4; i++) { const a = q() * TAU, l = r * (0.9 + q() * 0.7); beam(X + Math.cos(a) * r * 0.2, Y + Math.sin(a) * r * 0.1, X + Math.cos(a) * l, Y + Math.sin(a) * l * 0.5 - q() * 5, 2 + (q() * 2 | 0)); }
      blob(c, X, Y, r * 0.95, r * 0.5, q, CH[1], 0.16, 12); blob(c, X - 1, Y - r * 0.16, r * 0.76, r * 0.4, q, CH[3], 0.18, 11); blob(c, X - 2, Y - r * 0.3, r * 0.54, r * 0.28, q, CH[4], 0.2, 9); blob(c, X - r * 0.12, Y - r * 0.4, r * 0.3, r * 0.15, q, CH[5], 0.2, 7);
      for (let i = 0; i < r * 1.6; i++) { const a = q() * TAU, dd = Math.sqrt(q()) * r * 0.85, u = X + Math.cos(a) * dd, v = Y - r * 0.12 + Math.sin(a) * dd * 0.45; rect(c, u, v, 1 + (q() * 2 | 0), 1, q() < 0.3 ? CH[6] : q() < 0.6 ? CH[0] : CH[5]); }
      for (let i = 0; i < 3; i++) { const a = -0.4 - q() * 2.3, l = r * (0.5 + q() * 0.55); beam(X + (q() - 0.5) * r * 0.8, Y - r * 0.1, X + (q() - 0.5) * r * 0.8 + Math.cos(a) * l, Y - r * 0.1 + Math.sin(a) * l * 0.75, 2); } // timbers lying across the top and jutting up out of it
      for (let i = 0; i < 2 + r / 9; i++) { const u = X + (q() - 0.5) * r * 1.2, v = Y + (q() - 0.6) * r * 0.5; rect(c, u, v, 1, 1, '#c8641e'); if (q() < 0.4) rect(c, u + 1, v, 1, 1, '#7a3414'); } }
    // the chimney still stands, cracked and black with soot, its top broken away
    const cx = Math.round(x + hw * 0.45), cy = Math.round(y - hh * 0.55); c.globalAlpha = 0.4; poly(c, [[cx + 2, cy + 22], [cx + 15, cy + 22], [cx + 27, cy + 34], [cx + 14, cy + 34]], '#000'); c.globalAlpha = 1;
    poly(c, [[cx - 2, cy + 22], [cx - 2, cy - 12], [cx + 2, cy - 17], [cx + 5, cy - 11], [cx + 9, cy - 14], [cx + 14, cy - 6], [cx + 14, cy + 22]], Gy[1]); rect(c, cx - 2, cy - 10, 1, 32, Gy[2]); rect(c, cx + 12, cy - 5, 2, 27, Gy[0]);
    for (let j = 0, b = cy - 9; b < cy + 20; b += 4, j++) { rect(c, cx - 1, b + 3, 14, 1, Gy[0]); for (let i = cx + (j % 2) * 3; i < cx + 11; i += 6) { rect(c, i, b, 1, 3, Gy[0]); rect(c, i + 1, b, 2, 1, Gy[2]); } }
    c.globalAlpha = 0.6; poly(c, [[cx - 1, cy - 11], [cx + 13, cy - 6], [cx + 12, cy + 6], [cx + 6, cy + 12], [cx + 1, cy + 4]], CH[0]); c.globalAlpha = 1; ln(c, [[cx + 8, cy - 9], [cx + 6, cy + 2], [cx + 9, cy + 10], [cx + 7, cy + 20]], CH[0], 1); rect(c, cx + 1, cy + 14, 8, 8, CH[0]); rect(c, cx + 2, cy + 20, 6, 2, '#5a2a12'); // soot, a crack, and the hearth open at the bottom with a little glow left in it
  }, { dither: 4 });
}
// ---------- the tall forest: a slice of trunk (stacked into a leaning trunk) and a crown seen from just above it ----------
function trunkRing(r, i) { return bake(30, 30, 15, 15, (x, y) => sprite(x - r - 1, y - r - 1, r * 2 + 2, r * 2 + 2, c => { ell(c, x, y, r, r * 0.92, Bn[0]); ell(c, x - 1, y - 1, r * 0.8, r * 0.76, Bn[1]); ell(c, x - r * 0.35, y - r * 0.2, r * 0.36, r * 0.55, Bn[2]); rect(c, x + (i % 3) - 1, y - 2, 1, 4, Bn[0]); }, { outline: false, dither: 6 })); }
function tallCrown(r, seed) {
  const s = Math.ceil(r * 2.5), h = s >> 1, p = bake(s, s, h, h, (x, y) => { const q = rng(seed * 17);
    sprite(0, 0, s, s, c => { const tips = [], n = 8; // boughs reach out from the top, with leaves at their ends and gaps to look through between them
      for (let i = 0; i < n; i++) { const a = i / n * TAU + (q() - 0.5) * 0.5, l = r * (0.72 + q() * 0.3); ln(c, [[x, y], [x + Math.cos(a + 0.1) * l * 0.5, y + Math.sin(a + 0.1) * l * 0.5], [x + Math.cos(a) * l, y + Math.sin(a) * l]], Bn[2], 3); for (const [k, w] of [[0.38, 0.2], [0.68, 0.24], [0.98, 0.2]]) tips.push([x + Math.cos(a + (q() - 0.5) * 0.3) * l * k, y + Math.sin(a + (q() - 0.5) * 0.3) * l * k, r * w * (0.85 + q() * 0.3), k]); }
      tips.push([x, y, r * 0.22, 0]); tips.sort((a, b) => b[3] - a[3]);
      for (const [X, Y, R, k] of tips) { ell(c, X + 2, Y + 3, R * 0.95, R * 0.9, G[0]); const lit = (x - X + y - Y) / r > 0.1 ? 1 : 0, b = 2 + lit + (k < 0.5 ? 1 : 0); for (let i = 0; i < 4; i++) { const a = q() * TAU, d = R * 0.5; rosette(c, X + Math.cos(a) * d, Y + Math.sin(a) * d, R * 0.62, q, [G[b - 1], G[b], G[Math.min(6, b + 1)]]); } }
    }, { dither: 10 }); });
  const c = p.cv.getContext('2d'); c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(11,18,21,.6)'; c.fillRect(0, 0, s, s); p.r = r; return p;
}
function looseTwig(x, y, k, broke) {
  const q = rng(k * 7 + 3), a = q() * TAU, l = 8 + q() * 4, u = [Math.cos(a), Math.sin(a) * 0.8], v = [-u[1], u[0]], col = Bn[3 + k % 3]; shadow(x + 1, y + 2, 9, 4, 0.75);
  sprite(x - 15, y - 13, 30, 26, c => { const o = broke ? 3 : 0, b = broke ? 0.5 : 0; ln(c, [[x - u[0] * l, y - u[1] * l], [x - u[0] * o + v[0] * o * b, y - u[1] * o + v[1] * o * b]], col, 1.8); ln(c, [[x + u[0] * o - v[0] * o, y + u[1] * o - v[1] * o], [x + u[0] * l - v[0] * o * 2, y + u[1] * l - v[1] * o * 2]], col, 1.6); ln(c, [[x - u[0] * l * 0.5, y - u[1] * l * 0.5], [x - u[0] * l * 0.2 + v[0] * 5, y - u[1] * l * 0.2 + v[1] * 5]], col, 1.2); if (!broke) ln(c, [[x + u[0] * l * 0.4, y + u[1] * l * 0.4], [x + u[0] * l * 0.8 - v[0] * 4, y + u[1] * l * 0.8 - v[1] * 4]], col, 1.1); }, { dither: 4 });
}
// ---------- along the side paths ----------
function signpost(x, y) { shadow(x + 3, y + 2, 8, 4, 0.6); sprite(x - 16, y - 32, 34, 38, c => { rect(c, x - 2, y - 28, 4, 30, Bn[2]); rect(c, x - 2, y - 28, 1, 30, Bn[4]); poly(c, [[x - 10, y - 27], [x + 9, y - 27], [x + 14, y - 23], [x + 9, y - 19], [x - 10, y - 19]], Bn[3]); rect(c, x - 9, y - 26, 17, 1, Bn[5]); rect(c, x - 6, y - 23, 12, 1, Bn[1]); }); }
function grave(x, y, i) { shadow(x + 2, y + 8, 12, 9, 0.6); sprite(x - 14, y - 22, 28, 44, c => { ell(c, x, y + 9, 9, 10, Dt[0]); ell(c, x - 1, y + 7, 7, 8, Dt[1]); const t = (i % 3 - 1) * 1.6; ln(c, [[x, y + 2], [x + t, y - 18]], Bn[3], 3); ln(c, [[x - 7 + t, y - 12 + t * 0.6], [x + 7 + t, y - 12 - t * 0.6]], Bn[4], 2.6); }); }
// a black opening in a bank of rock; out = 1 is the same opening from below, with daylight in it
function caveMouth(x, y, out) {
  if (!out) { shadow(x + 4, y + 14, 58, 20, 0.5); for (const [a, b, k, q] of [[-26, -18, 26, 1], [24, -20, 28, 2], [0, -30, 26, 3], [-42, 2, 19, 4], [42, 0, 20, 5]]) rock(x + a, y + b, k, 640 + q, true); }
  if (!out) { sprite(x - 27, y - 6, 54, 30, c => { ell(c, x, y + 8, 23, 12, Gy[0]); rect(c, x - 23, y + 8, 46, 11, Gy[0]); ell(c, x, y + 11, 18, 8, '#07080a'); rect(c, x - 18, y + 11, 36, 8, '#07080a'); rect(c, x - 21, y + 4, 4, 15, Bn[3]); rect(c, x + 17, y + 4, 4, 15, Bn[2]); rect(c, x - 24, y, 48, 5, Bn[4]); rect(c, x - 24, y + 4, 48, 1, Bn[1]); }, { dither: 4 }); return; } // only high enough to crawl under
  sprite(x - 26, y - 24, 52, 46, c => { ell(c, x, y - 2, 21, 20, Gy[0]); rect(c, x - 21, y - 2, 42, 19, Gy[0]); ell(c, x, y, 17, 17, out ? '#8f9c8c' : '#07080a'); rect(c, x - 17, y, 34, 17, out ? '#8f9c8c' : '#07080a'); if (out) { ell(c, x, y + 3, 11, 12, '#b4bfab'); rect(c, x - 11, y + 4, 22, 13, '#b4bfab'); } rect(c, x - 20, y - 6, 4, 23, Bn[3]); rect(c, x + 16, y - 6, 4, 23, Bn[2]); rect(c, x - 22, y - 10, 44, 5, Bn[4]); rect(c, x - 22, y - 6, 44, 1, Bn[1]); }, { dither: 4 });
}
// where the pack crawls in: boulders leaning on each other over a low black hollow
function lair(x, y) {
  shadow(x + 4, y + 14, 60, 20, 0.5); for (const [a, b, k, q] of [[-28, -14, 25, 21], [25, -16, 27, 22], [-2, -28, 29, 23], [-46, 3, 16, 24], [46, 2, 17, 25]]) rock(x + a, y + b, k, 640 + q, true);
  sprite(x - 28, y - 18, 56, 40, c => { ell(c, x, y + 1, 21, 13, Gy[0]); ell(c, x + 1, y + 3, 18, 11, '#07080a'); for (let i = 0; i < 7; i++) ln(c, [[x - 16 + i * 5.5, y - 9], [x - 18 + i * 6 + (i % 3) * 2, y - 1 + (i * 5) % 6]], Bn[i % 2 ? 2 : 3], 1.4); }, { dither: 4 });
}
function itemArt(kind) { return bake(16, 16, 8, 8, (x, y) => sprite(0, 0, 16, 16, c => ITEM[kind](c, x, y), { dither: 0, pal: kind === 'vine' || kind === 'ghillie' ? VPAL : null })); }

// ---------- camera: ground plane squashed a little, height squashed a lot ----------
const CAM_Y = 0.88, CAM_Z = 0.5;

// stepped, dithered pool of light (added into the light layer)
function lightArt(r, rgb) {
  const n = r * 2, cv = document.createElement('canvas'); cv.width = cv.height = n; const c = cv.getContext('2d'), im = c.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const d = Math.hypot(x - r, (y - r) * 1.12) / r; if (d >= 1) continue;
    const v = Math.max(0, Math.floor(Math.pow(1 - d, 1.4) * 9 + bay(x, y) * 0.8 + 0.4) / 9), i = (y * n + x) * 4;
    im.data[i] = rgb[0] * v; im.data[i + 1] = rgb[1] * v; im.data[i + 2] = rgb[2] * v; im.data[i + 3] = 255;
  }
  c.putImageData(im, 0, 0); return { cv, ox: r, oy: r };
}

// turned earth where something is buried. k: 0 untouched, 1 and 2 being dug, 3 an open hole with the spoil beside it
function digSpot(x, y, k) {
  const q = rng(77);
  sprite(x - 32, y - 24, 64, 48, c => {
    if (k < 3) { ell(c, x, y, 17 - k * 2, 9 - k, Bn[1]); ell(c, x - 1, y - 1, 14 - k * 2, 7 - k, Bn[2]); for (let i = 0; i < 16; i++) { const a = q() * TAU, d = q() * 13; rect(c, Math.round(x + Math.cos(a) * d), Math.round(y - 1 + Math.sin(a) * d * 0.5), 2, 1, q() < 0.5 ? Bn[3] : Bn[0]); } ln(c, [[x - 8, y - 2], [x + 7, y - 3]], Bn[0], 1); ln(c, [[x - 5, y + 2], [x + 9, y + 1]], Bn[0], 1); }
    if (k > 0) { const w = [0, 7, 10, 12][k], h = [0, 4, 5, 6][k]; ell(c, x - 2, y, w + 2, h + 1.5, Bn[0]); ell(c, x - 2, y + 0.5, w, h, '#0d0c0a'); ell(c, x + 15, y + 3, 5 + k * 2.2, 2.5 + k * 1.2, Bn[2]); ell(c, x + 14, y + 2, 3 + k * 1.8, 1.6 + k * 0.9, Bn[3]); for (let i = 0; i < 4 + k * 4; i++) { const a = q() * TAU, d = 14 + q() * 10; rect(c, Math.round(x + Math.cos(a) * d), Math.round(y + Math.sin(a) * d * 0.5), 2, 1, q() < 0.5 ? Bn[2] : Bn[3]); } }
    if (k === 3) rect(c, x - 5, y, 5, 3, Gy[2]);
  }, { outline: false });
}

// game: a deer and a rabbit, seen from the same height as everything else. f: 0 standing, 1 grazing (rabbit: upright), 2 and 3 running (rabbit 3: a hop), 4 dead. s: which way it faces
function deerArt(x, y, f, s) {
  const C = ['#463425', '#8d6c46', '#ab895c', '#cfbb96', '#e8dec4'];
  if (f === 4) { shadow(x, y + 1, 15, 5, 0.4); sprite(x - 32, y - 46, 64, 56, c => { ell(c, x, y - 3, 13, 5, C[1]); ell(c, x - s, y - 4, 10, 3, C[2]); ln(c, [[x - s * 8, y - 1], [x - s * 15, y + 3]], C[0], 2); ln(c, [[x + s * 6, y - 1], [x + s * 12, y + 4]], C[0], 2); ell(c, x + s * 15, y - 3, 4, 2.6, C[1]); ln(c, [[x + s * 17, y - 5], [x + s * 21, y - 8], [x + s * 20, y - 11]], C[4], 1); rect(c, x - s * 13 - 1, y - 6, 2, 2, C[4]); }, { outline: false }); return; }
  shadow(x, y + 1, 12, 4, 0.42);
  sprite(x - 32, y - 46, 64, 56, c => {
    const run = f > 1, L = run ? (f === 2 ? [[-9, -7], [-6, -5], [7, 6], [10, 8]] : [[-5, 3], [-3, 2], [4, -3], [6, -2]]) : [[-8, 0], [-5, 0], [5, 0], [8, 0]], by = y - (run && f === 2 ? 15 : 13);
    L.forEach(([o, k], i) => ln(c, [[x + s * o, by + 3], [x + s * (o + k * 0.5), by + 8], [x + s * (o + k), y - (run && f === 2 ? 3 : 0)]], i % 2 ? C[1] : C[0], 1.6));
    ell(c, x, by, 10.5, 5, C[1]); ell(c, x + s, by - 1.4, 8.5, 3, C[2]); ell(c, x, by + 2.6, 7, 1.8, C[3]); rect(c, Math.round(x - s * 11) - 1, by - 4, 2, 3, C[4]);
    const hx = x + s * (f === 1 ? 15 : run ? 15 : 12), hy = f === 1 ? y - 5 : run ? by - 8 : by - 12;
    poly(c, [[x + s * 6, by - 4], [x + s * 10, by + 1], [hx + s, hy + 2], [hx - s * 3, hy]], C[1]); ell(c, hx + s, hy, 3.6, 2.5, C[2]); rect(c, Math.round(hx + s * 4) - 1, hy, 2, 2, C[0]); ln(c, [[hx - s * 2, hy - 2], [hx - s * 4, hy - 4]], C[1], 1.5);
    ln(c, [[hx, hy - 2], [hx - s, hy - 7], [hx - s * 3, hy - 10]], C[4], 1); ln(c, [[hx - s, hy - 6], [hx + s * 2, hy - 9]], C[4], 1); ln(c, [[hx - s * 2, hy - 8], [hx - s * 5, hy - 8]], C[4], 1);
  }, { outline: false });
}
function rabbitArt(x, y, f, s) {
  const C = ['#5b5347', '#877d6c', '#a89e8a', '#e4decb'];
  shadow(x, y + 1, f === 4 ? 6 : 4.5, 2, 0.4);
  sprite(x - 14, y - 21, 28, 28, c => {
    if (f === 4) { ell(c, x, y - 2, 6, 2.4, C[1]); ell(c, x + s * 5, y - 2, 2.4, 1.8, C[1]); ln(c, [[x + s * 6, y - 3], [x + s * 9, y - 2]], C[0], 1.4); rect(c, Math.round(x - s * 6), y - 3, 2, 2, C[3]); return; }
    if (f === 1) { ell(c, x, y - 4, 3.4, 4.2, C[1]); ell(c, x + s * 0.5, y - 4, 2, 2.6, C[2]); ell(c, x + s, y - 9.5, 2.5, 2.3, C[1]); ln(c, [[x + s * 0.5, y - 11], [x, y - 16]], C[1], 1.6); ln(c, [[x + s * 2, y - 11], [x + s * 2.5, y - 16]], C[0], 1.4); rect(c, Math.round(x + s * 2), y - 10, 1, 1, '#14110e'); rect(c, Math.round(x - s * 3) - 1, y - 2, 2, 2, C[3]); return; }
    const long = f >= 2; ell(c, x, y - 3.5, long ? 6 : 4.8, long ? 2.8 : 3.4, C[1]); ell(c, x, y - 4.2, long ? 4.4 : 3.4, 1.8, C[2]); ell(c, x + s * (long ? 6 : 4.5), y - 6, 2.5, 2.2, C[1]);
    ln(c, [[x + s * (long ? 5 : 4), y - 7.5], [x + s * (long ? 1.5 : 3), y - (long ? 10 : 12)]], C[1], 1.6); ln(c, [[x + s * (long ? 6 : 5), y - 7.5], [x + s * (long ? 3 : 4.5), y - (long ? 11 : 12.5)]], C[0], 1.3);
    rect(c, Math.round(x + s * (long ? 7 : 5.5)), y - 7, 1, 1, '#14110e'); rect(c, Math.round(x - s * (long ? 6.5 : 5)) - 1, y - 5, 2, 2, C[3]); if (long) { ln(c, [[x - s * 3, y - 2], [x - s * 7, y]], C[0], 1.4); ln(c, [[x + s * 3, y - 2], [x + s * 6, y]], C[0], 1.2); }
  }, { outline: false });
}
