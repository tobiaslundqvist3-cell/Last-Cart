// The Last Cart - the hero and the cart. They are small solid models drawn straight to pixels
// every frame, so they can face any direction, with a depth buffer deciding what is in front.
// World axes: X right, Y down the screen along the ground, z up. All sizes are in map pixels.
const HITCH = 75; // ground distance from the axle to the person pulling
const AXLE = 16;  // axle height, and wheel radius
const shade32 = h => { const c = hx(h); return (255 << 24 | c[2] << 16 | c[1] << 8 | c[0]) >>> 0; };
const ramp32 = (...cols) => Uint32Array.from(cols.map(shade32));
const INK = shade32(OUT);
const LX = -0.5, LY = -0.5, LD = 0.707; // light from the upper left of the screen, towards the viewer

class Raster {
  constructor(w, h, ox, oy) {
    Object.assign(this, { w, h, ox, oy }); this.cv = document.createElement('canvas'); this.cv.width = w; this.cv.height = h; this.c = this.cv.getContext('2d');
    this.im = this.c.createImageData(w, h); this.px = new Uint32Array(this.im.data.buffer); this.z = new Float32Array(w * h); this.id = new Uint8Array(w * h);
  }
  clear() { this.px.fill(0); this.z.fill(-1e6); this.id.fill(0); }
  // world point -> [screen x, screen y, nearness]
  at(X, Y, z) { return [this.ox + X, this.oy + Y * CAM_Y - z * CAM_Z, Y * 0.5 + z * 0.88]; }
  dot(x, y, d, col, id) { x |= 0; y |= 0; if (x < 1 || y < 1 || x >= this.w - 1 || y >= this.h - 1) return; const i = y * this.w + x; if (d >= this.z[i]) { this.z[i] = d; this.px[i] = col; this.id[i] = id; } }
  tri(a, b, c, sa, sb, sc, ramp, id, dith) {
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (Math.abs(area) < 1e-4) return;
    const x0 = Math.max(1, Math.ceil(Math.min(a[0], b[0], c[0]) - 0.5)), x1 = Math.min(this.w - 2, Math.floor(Math.max(a[0], b[0], c[0]) - 0.5)), y0 = Math.max(1, Math.ceil(Math.min(a[1], b[1], c[1]) - 0.5)), y1 = Math.min(this.h - 2, Math.floor(Math.max(a[1], b[1], c[1]) - 0.5));
    const k = 1 / area, n = ramp.length, e = -0.002;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const X = x + 0.5, Y = y + 0.5, u = ((b[0] - X) * (c[1] - Y) - (b[1] - Y) * (c[0] - X)) * k, v = ((c[0] - X) * (a[1] - Y) - (c[1] - Y) * (a[0] - X)) * k, w = 1 - u - v;
      if (u < e || v < e || w < e) continue;
      const d = u * a[2] + v * b[2] + w * c[2], i = y * this.w + x; if (d < this.z[i]) continue;
      let s = (u * sa + v * sb + w * sc) * n; if (dith) s += BAYER[(y & 3) * 4 + (x & 3)] * dith;
      this.z[i] = d; this.id[i] = id; this.px[i] = ramp[s < 0 ? 0 : s >= n ? n - 1 : s | 0];
    }
  }
  quad(a, b, c, d, ramp, id, s = 0.5, dith = 0) { this.tri(a, b, c, s, s, s, ramp, id, dith); this.tri(a, c, d, s, s, s, ramp, id, dith); }
  // rounded bar between two points: limbs, shafts, bedroll
  limb(a, b, ra, rb, ramp, id) {
    const m = Math.max(ra, rb) + 1, dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy, n = ramp.length;
    const x0 = Math.max(1, Math.floor(Math.min(a[0], b[0]) - m)), x1 = Math.min(this.w - 2, Math.ceil(Math.max(a[0], b[0]) + m)), y0 = Math.max(1, Math.floor(Math.min(a[1], b[1]) - m)), y1 = Math.min(this.h - 2, Math.ceil(Math.max(a[1], b[1]) + m));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const X = x + 0.5 - a[0], Y = y + 0.5 - a[1], t = l2 < 0.01 ? (a[2] > b[2] ? 0 : 1) : Math.max(0, Math.min(1, (X * dx + Y * dy) / l2)), r = ra + (rb - ra) * t, qx = X - dx * t, qy = Y - dy * t, q = qx * qx + qy * qy;
      if (q > r * r) continue; const h = Math.sqrt(r * r - q), d = a[2] + (b[2] - a[2]) * t + h, i = y * this.w + x; if (d < this.z[i]) continue;
      const s = (0.12 + 0.88 * Math.max(0, (qx * LX + qy * LY + h * LD) / r)) * n; this.z[i] = d; this.id[i] = id; this.px[i] = ramp[s >= n ? n - 1 : s | 0];
    }
  }
  // thin line drawn on top of a surface; every(k) may skip or recolour steps
  line(a, b, col, id, bias = 1, w = 1, dash = 0) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) * 1.4));
    for (let i = 0; i <= n; i++) { const t = i / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, d = a[2] + (b[2] - a[2]) * t + bias; if (dash && ((x + y) & 3) < dash) continue; for (let j = 0; j < w; j++) for (let k = 0; k < w; k++) this.dot(x + j - (w >> 1), y + k - (w >> 1), d, col, id); }
  }
  // curved sheet from f(i/n, j/m) -> world [X, Y, z]; mod(u, v) nudges the shading, inner = ramp for its far side
  sheet(f, n, m, ramp, id, { mod, inner = ramp, flip = 1, amb = 0.14 } = {}) {
    const P = [], N = [];
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) P.push(this.at(...f(i / n, j / m)));
    const W = n + 1, V = (i, j) => P[j * W + i];
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
      const a = V(Math.max(0, i - 1), j), b = V(Math.min(n, i + 1), j), c = V(i, Math.max(0, j - 1)), d = V(i, Math.min(m, j + 1)), ux = b[0] - a[0], uy = b[1] - a[1], ud = b[2] - a[2], vx = d[0] - c[0], vy = d[1] - c[1], vd = d[2] - c[2];
      const nx = (uy * vd - ud * vy) * flip, ny = (ud * vx - ux * vd) * flip, nd = (ux * vy - uy * vx) * flip, l = Math.hypot(nx, ny, nd) || 1;
      N.push(amb + (1 - amb) * Math.max(0, (nx * LX + ny * LY + nd * LD) / l) + (mod ? mod(i / n, j / m) : 0));
    }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
      const a = V(i, j), b = V(i + 1, j), c = V(i + 1, j + 1), d = V(i, j + 1), front = ((c[0] - a[0]) * (d[1] - b[1]) - (c[1] - a[1]) * (d[0] - b[0])) * flip > 0, r = front ? ramp : inner, k = j * W + i;
      const s = front ? [N[k], N[k + 1], N[k + W + 1], N[k + W]] : [0.4, 0.4, 0.4, 0.4]; this.tri(a, b, c, s[0], s[1], s[2], r, id, 0); this.tri(a, c, d, s[0], s[2], s[3], r, id, 0);
    }
  }
  // dark outline round the shape, softer lines where one part overlaps another, then the ground shadow
  finish(shade) {
    const { w, h, px, z, id } = this;
    const dim = (c, k) => (255 << 24 | ((c >> 16 & 255) * k) << 16 | ((c >> 8 & 255) * k) << 8 | (c & 255) * k) >>> 0;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (!id[i]) { let d = -1e6; if (id[i - 1] && z[i - 1] > d) d = z[i - 1]; if (id[i + 1] && z[i + 1] > d) d = z[i + 1]; if (id[i - w] && z[i - w] > d) d = z[i - w]; if (id[i + w] && z[i + w] > d) d = z[i + w]; if (d > -1e6) { px[i] = INK; this.edge.push(i, d); } else if (shade && shade(x + 0.5 - this.ox, y + 0.5 - this.oy, BAYER[(y & 3) * 4 + (x & 3)])) px[i] = 0x73000000; continue; }
      const me = id[i], q = z[i] + 1.5, l = id[i - 1], r = id[i + 1], u = id[i - w], b = id[i + w];
      if ((l && l !== me && z[i - 1] > q) || (r && r !== me && z[i + 1] > q) || (u && u !== me && z[i - w] > q) || (b && b !== me && z[i + w] > q)) px[i] = dim(px[i], 0.52);
    }
    for (let e = 0; e < this.edge.length; e += 2) z[this.edge[e]] = this.edge[e + 1];
  }
  begin() { this.clear(); this.edge = []; }
  show() { this.c.putImageData(this.im, 0, 0); return this; }
}

// ---------- the cart ----------
const WOODR = ramp32(Bn[1], Bn[2], Bn[3], Bn[4], Bn[5]), PLANK = ramp32(Bn[1], Bn[2], Bn[3]), RAIL = ramp32(Bn[2], Bn[3], Bn[4], Bn[5]), IRON = ramp32(Gy[0], Gy[1], Gy[2], Gy[3], Gy[4]), CLOTH = ramp32('#2b2822', Cl[0], '#4a4538', Cl[1], '#625b49', Cl[2], '#8d8468', Cl[3], '#aaa184');
const c32 = { b0: shade32(Bn[0]), b1: shade32(Bn[1]), b2: shade32(Bn[2]), b3: shade32(Bn[3]), b4: shade32(Bn[4]), b5: shade32(Bn[5]), b6: shade32(Bn[6]), g0: shade32(Gy[0]), g1: shade32(Gy[1]), g2: shade32(Gy[2]), g3: shade32(Gy[3]), g5: shade32(Gy[5]), glow: shade32('#e89a32'), hot: shade32(AMBER), cream: shade32(Hl[2]) };
// a point on the cart body (u forward, v to its right, z up), after it tips on the axle and rocks sideways
function cartPoint(p, u, v, z) {
  const cp = Math.cos(p.pitch), sp = Math.sin(p.pitch), h = z - AXLE, u2 = u * cp - h * sp, z2 = AXLE + u * sp + h * cp + (p.lift || 0) + v * p.rock, co = Math.cos(p.th), si = Math.sin(p.th);
  return [u2 * co - v * si, u2 * si + v * co, z2];
}
const clothGrid = { fill: -1, g: [] };
const GRIP = [59, 11.3, 17.8];
// p: th heading, pitch, rock, lift, fill 0-1, wl/wr wheel turn in radians, swing [X,Y] lantern swing, sway cloth
function drawCart(R, p) {
  R.begin();
  const add = p.up || {}, L = 31, V = 22, Z0 = 6, Z1 = add.sides ? 32 : 24, co = Math.cos(p.th), si = Math.sin(p.th), fill = Math.max(0, p.fill), cp = Math.cos(p.pitch), sp = Math.sin(p.pitch), up = p.lift || 0;
  const Wp = (u, v, z) => R.at(u * co - v * si, u * si + v * co, z), B = (u, v, z) => { const h = z - AXLE; return Wp(u * cp - h * sp, v, AXLE + u * sp + h * cp + up + v * p.rock); };
  // how lit a flat side is, from the direction it faces
  const side = (nu, nv) => { const X = nu * co - nv * si, Y = nu * si + nv * co; return 0.5 + 0.24 * (-X * 0.8 + Y * 0.45); };
  // wheels: iron tyre with bolts, wooden rim with joints, spokes, all turning
  for (const s of [-1, 1]) {
    const turn = s < 0 ? p.wl : p.wr, va = s * (V + 1.5), vb = s * (V + (add.wheels ? 7.2 : 5.5)), n = 32, gone = p.broke === s, crk = !gone && p.crack === s, warp = crk ? 2.4 : 0, sink = gone ? 5 : 0, pt = (a, r, v) => Wp(Math.cos(a) * r, v + (warp ? warp * Math.cos(a + turn) * r / 16 : 0), AXLE - sink + Math.sin(a) * r), lost = a => gone && Math.cos(a + Math.PI / 2 - 0.35) > 0.46; // a third of a broken wheel is missing, low and to the front
    for (let i = 0; i < n; i++) {
      if (lost(i / n * TAU - turn)) continue; const a = i / n * TAU - turn, b = (i + 1.04) / n * TAU - turn, up = Math.sin(a), bolt = i % 8 === 0;
      if (crk && i > 4 && i < 9) { if (i !== 6 && i !== 7) for (const v of [va, vb]) R.quad(pt(a, i === 5 ? 15 : 12.6, v), pt(b, i === 5 ? 12.6 : 15, v), pt(b, 10.2, v), pt(a, 10.2, v), WOODR, 1, 1); continue; }
      R.quad(pt(a, AXLE, va), pt(b, AXLE, va), pt(b, AXLE, vb), pt(a, AXLE, vb), IRON, 1, bolt ? 0.95 : 0.3 + 0.28 * Math.max(-0.6, up));
      for (const v of [va, vb]) { const lit = v === vb ? side(0, s) : 0.35; R.quad(pt(a, 16, v), pt(b, 16, v), pt(b, 13.6, v), pt(a, 13.6, v), IRON, 1, 0.2 + lit * 0.5); if (crk && (i === 14 || i === 23)) { R.quad(pt(a, 13.6, v), pt(b, 13.6, v), pt(b, 10.6, v), pt(a, 10.6, v), IRON, 1, 0); continue; } R.quad(pt(a, 13.6, v), pt(b, 13.6, v), pt(b, 10.6, v), pt(a, 10.6, v), add.wheels && i % 4 < 2 ? IRON : WOODR, 1, i % 8 === 4 && !add.wheels ? 0.1 : 0.25 + lit * 0.7); }
    }
    const back = s * (V + 3); for (let i = 0; i < n; i++) if (!lost(i / n * TAU) && !(crk && ((i + turn / TAU * n) % n + n) % n > 4.5 && ((i + turn / TAU * n) % n + n) % n < 8.5)) R.tri(pt(i / n * TAU, 11, back), pt((i + 1) / n * TAU, 11, back), pt(0, 0, back), 0, 0, 0, ramp32.dark, 1, 0);
    const sp8 = add.wheels ? 12 : 8; for (let k = 0; k < sp8; k++) { const a = k / sp8 * TAU - turn; R.line(pt(a, 1, vb), pt(a, lost(a) || (crk && (k === 1 || k === 2)) ? 5 + k % 3 * 1.5 : 11.5, vb), k % 2 ? c32.b4 : c32.b5, 1, 0.6, 1); }
    R.limb(Wp(0, s * (V + 4), AXLE - sink), Wp(0, s * (V + (add.wheels ? 9 : 7.5)), AXLE - sink), add.wheels ? 4.2 : 3, add.wheels ? 3.2 : 2.3, IRON, 1);
  }
  // body
  const D = 0.5; // small dither so a turning side changes tone gradually
  for (const [nu, nv] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const q = (t, z) => nu ? B(nu * L, t * V, z) : B(t * L, nv * V, z), s = side(nu, nv);
    for (const [a, b, k] of [[Z0, 11.6, -0.12], [12.4, 17.6, 0], [18.4, add.sides ? 24 : Z1, 0.1], ...(add.sides ? [[24.8, Z1, 0.16]] : [])]) R.quad(q(-1, a), q(1, a), q(1, b), q(-1, b), PLANK, 2, s + k, D);
    for (const z of add.sides ? [11.4, 17.4, 23.8] : [11.4, 17.4]) R.quad(q(-1, z), q(1, z), q(1, z + 1.2), q(-1, z + 1.2), ramp32.dark2, 2, 0);
    if (add.armour) { // grey plates lashed over the boards, with short stakes between them
      const o = (t, z, k = 0.9) => nu ? B(nu * (L + k), t * V, z) : B(t * L, nv * (V + k), z), m = nu ? 2 : 3;
      for (let i = 0; i < m; i++) { const a = -0.94 + i * 1.88 / m, b = a + 1.88 / m - 0.12; R.quad(o(a, 8), o(b, 8), o(b, Z1 - 2.5), o(a, Z1 - 2.5), IRON, 8 + i % 2, s + 0.08 + (i % 2) * 0.08, D); for (const t of [a + 0.07, b - 0.07]) for (const z of [10, Z1 - 5]) { const e = o(t, z, 1.4); R.dot(e[0], e[1], e[2] + 1, c32.g5, 8 + i % 2); } }
      for (const t of nu ? [-0.62, 0.62] : [-0.9, -0.31, 0.31, 0.9]) if (nu <= 0) R.limb(o(t, Z1 - 4), o(t, Z1 + 1, 7), 1.7, 0.5, WOODR, 3);
    }
  }
  R.quad(B(-L, -V, 7), B(L, -V, 7), B(L, V, 7), B(-L, V, 7), ramp32.dark, 2, 0);
  for (const s of [-1, 1]) { R.limb(B(L - 2, s * 15, 14), B(63, s * 11, 18), 1.9, 1.7, RAIL, 3); R.limb(B(54, s * 11.8, 17.3), B(64, s * 11, 18.1), 2.1, 2.1, WOODR.subarray(0, 3), 3); }
  // rails, with a lit top
  for (const [nu, nv] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const q = (t, w, z) => nu ? B(nu * (L - 1.5) + nu * w, t * (V + 0.4), z) : B(t * (L + 0.4), nv * (V - 1.5) + nv * w, z);
    R.quad(q(-1, -2, Z1 + 1.5), q(1, -2, Z1 + 1.5), q(1, 2, Z1 + 1.5), q(-1, 2, Z1 + 1.5), RAIL, 2, 0.62); R.quad(q(-1, 2, Z1 - 1), q(1, 2, Z1 - 1), q(1, 2, Z1 + 1.5), q(-1, 2, Z1 + 1.5), RAIL, 2, 0.3); R.quad(q(-1, -2, Z1 - 3), q(1, -2, Z1 - 3), q(1, -2, Z1 + 1.5), q(-1, -2, Z1 + 1.5), RAIL, 2, 0.1);
    R.line(q(-0.9, 0, Z1 + 1.5), q(0.9, 0, Z1 + 1.5), c32.b5, 2, 0.2);
  }
  // cloth cover: sags when empty, swells and spills over the rails when packed
  const over = Math.max(0, fill - 0.55) / 0.45, iu = L - 2.5 + over * 4, iv = V - 2.5 + over * 4, sway = p.sway || 0;
  const edge = (u, v) => (1 - Math.pow(Math.min(1, Math.abs(u) / iu), 5 + over * 9)) * (1 - Math.pow(Math.min(1, Math.abs(v) / iv), 4 + over * 9)), g = (u, v, a, b, r) => Math.exp(-((u - a) ** 2 + (v - b) ** 2) / (r * r));
  const zc = (u, v) => {
    const load = 0.5 + over * 0.22 + 0.55 * g(u, v, -16, -8, 9) + 0.85 * g(u, v, 2, -4, 9) + 0.4 * g(u, v, 1, 12, 7) + 0.5 * g(u, v, 20, -7, 8) + 0.5 * g(u, v, -17, 11, 8) + 0.4 * g(u, v, 20, 11, 8), rope = 1 - 0.2 * (Math.exp(-((u + 9) ** 2) / 4) + Math.exp(-((u - 12) ** 2) / 4));
    return Z1 + 0.4 + edge(u, v) * (-13 * Math.max(0, 1 - fill) ** 3 + 30 * Math.pow(fill, 1.25) * load * rope + sway * v * 0.1);
  };
  const N = 26, M = 18, pts = [], sh = [];
  if (clothGrid.fill !== fill + Z1) { // the bulging shape only changes while loading
    clothGrid.fill = fill + Z1; clothGrid.g = []; const swayless = (u, v) => zc(u, v) - edge(u, v) * sway * v * 0.1;
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const u = (i / N * 2 - 1) * iu, v = (j / M * 2 - 1) * iv, z = swayless(u, v); clothGrid.g.push([u, v, z, (swayless(u + 1, v) - swayless(u - 1, v)) / 2, (swayless(u, v + 1) - swayless(u, v - 1)) / 2, edge(u, v) * v * 0.1, Math.min(0, z - Z1) * 0.028 + (fill < 0.3 ? Math.sin(u * 0.7 + Math.sin(v * 0.3) * 1.5) * 0.05 : 0)]); }
  }
  for (const [u, v, z, zu, zv, e, extra] of clothGrid.g) {
    const sx = zu * co - zv * si, sy = zu * si + zv * co; pts.push(B(u, v, z + sway * e));
    sh.push(0.64 + (sx * 0.27 + sy * 0.24) / Math.sqrt(sx * sx + sy * sy + 1) + extra - 0.0032 * (u * co - v * si + u * si + v * co));
  }
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, d = a + N + 1, e = d + 1; R.tri(pts[a], pts[b], pts[e], sh[a], sh[b], sh[e], CLOTH, 4, 0.35); R.tri(pts[a], pts[e], pts[d], sh[a], sh[e], sh[d], CLOTH, 4, 0.35); }
  for (const u of [-9, 12]) { // ropes hitched to the rails
    const e = Math.max(V + 0.6, iv); let a = null; for (let v = -e; v <= e + 0.01; v += e / 12) { const b = B(u, v, Math.abs(v) >= iv ? Z1 + 2 : zc(u, v) + 0.8); if (a) { R.line([a[0], a[1] + 1, a[2]], [b[0], b[1] + 1, b[2]], c32.b1, 4, 1.2); R.line(a, b, c32.b6, 4, 1.6, 1); } a = b; }
    for (const s of [-1, 1]) R.line(B(u, s * (V + 0.6), Z1 + 1), B(u, s * (V + 0.6), 17), c32.b6, 2, 0.8);
  }
  for (const u of [-L + 1, L - 1]) for (const v of [-V + 1, V - 1]) { const z = Z1 + 2.4, k = 2.8; R.quad(B(u - k, v - k, z), B(u + k, v - k, z), B(u + k, v + k, z), B(u - k, v + k, z), IRON, 5, 0.7); for (const [a, b, c, d] of [[-k, -k, k, -k], [k, -k, k, k], [k, k, -k, k], [-k, k, -k, -k]]) R.quad(B(u + a, v + b, z), B(u + c, v + d, z), B(u + c, v + d, z - 6), B(u + a, v + b, z - 6), IRON, 5, 0.45); const q = B(u, v, z); R.dot(q[0] - 1, q[1] - 1, q[2] + 1, c32.g5, 5); }
  // lantern: hangs from an arm at the back and swings
  const arm = cartPoint(p, -L - 9, 0, Z1 + 3), sw = p.swing || [0, 0], hang = [arm[0] + sw[0], arm[1] + sw[1], arm[2] - 13]; R.limb(B(-L, 0, Z1 - 1), R.at(...arm), 1.2, 1, IRON, 6);
  const a = R.at(...arm), l = R.at(...hang); R.line(a, l, c32.g2, 6, 2); const lx = l[0], ly = l[1], ld = l[2] + 7;
  for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const q = x * x / 19 + y * y / 19; if (q > 1.05) continue; R.dot(lx + x, ly + y, ld, y < -2 || y > 2 ? c32.g1 : Math.abs(x) > 2 ? c32.g0 : p.lampOn === false ? (x + y < -1 ? c32.g2 : c32.g0) : x * x + y * y < 4 ? c32.hot : c32.glow, 7); }
  R.limb([lx, ly - 4, ld], [lx, ly - 4, ld], 2.4, 2.4, IRON, 7);
  // shadow: the bed's footprint, softened
  R.finish((x, y, b) => { const X = x - 4, Y = (y - 3) / CAM_Y, u = Math.abs(X * co + Y * si) - 26, v = Math.abs(-X * si + Y * co) - 21, d = Math.hypot(Math.max(0, u), Math.max(0, v)); return d < 6 + b * 7; });
  R.lamp = [lx - R.ox, ly - R.oy]; R.lampSeen = R.id[(ly | 0) * R.w + (lx | 0)] === 7; return R.show();
}
ramp32.dark = ramp32(Bn[0]); ramp32.dark2 = ramp32(Bn[1]);

// ---------- the hero ----------
let HERO_LOOK = {};
const HOOD = ramp32(Hc[1], Hc[1], Hc[2], Hc[3], Hc[3], Hc[4]), CLOAK = ramp32(Hc[0], Hc[1], Hc[1], Hc[2], Hc[3], Hc[4]), CIN = ramp32(Hc[0]), JERKIN = ramp32(Bn[0], Bn[1], Bn[2], Bn[3]), LEATH = ramp32(Bn[1], Bn[2], Bn[3], Bn[4]), TROUS = ramp32('#2b231c', '#3f3428', '#54462f', '#655539'), BOOT = ramp32('#100d0b', '#191411', '#241d18', '#322923'), CUFF = ramp32('#2c231c', '#43362b', '#57483a'), TBARK = ramp32(Bn[0], Bn[1], Bn[2], Bn[3], Bn[4]), CUT = ramp32(Bn[4], Bn[5], Bn[6]), VINE = ramp32('#2b3320', '#3f4a2b', '#55613a', '#6b7548', '#7f8555'), HOOD2 = ramp32('#2b3126', '#363d2d', '#454c34', '#555b3c', '#666a46'), CLOAK2 = ramp32('#232820', '#2b3126', '#363d2d', '#454c34', '#555b3c'), SKIN = ramp32(Hs[0], Hs[1], Hs[1], Hs[2]), LINEN = ramp32(Hl[0], Hl[1], Hl[1], Hl[2]), SCARF = ramp32(Rd[0], Rd[0], Rd[1], Rd[2]), ROLL = ramp32('#1d150f', '#2b1f16', '#3c2c1e', '#4e3a27'), DARKL = ramp32('#150f0b', '#22180f', '#322315', '#43301d'), STRAP = ramp32('#231910', '#34261a', '#473424', '#5a432e'), BUCKLE = ramp32('#6a5a3c', '#9a8556', '#c2aa70'), VOID = ramp32('#120e0c');
// p: th the way he faces, walk phase (radians), stride 0-1, lean forward, hands [[X,Y,z] left, right] or null, reach 0-1, drag cloak trailing
// body coordinates (forward, right, up) to world, tipping over sideways as `fall` goes 0 to 1
function bodyFrame(p) {
  const co = Math.cos(p.th), si = Math.sin(p.th), a = (p.fall || 0) * 1.5, cf = Math.cos(a), sf = Math.sin(a);
  // the dive: he tips forward until he lies flat in the air, flies, then tucks through one forward roll and comes up on his feet
  const u = p.dive || 0; if (u > 0 && u < 1) { const e = (a0, b0) => { const t = Math.min(1, Math.max(0, (u - a0) / (b0 - a0))); return t * t * (3 - 2 * t); }, phi = e(0, 0.2) * 1.2 + e(0.18, 0.56) * 0.55 + e(0.5, 0.97) * (TAU - 1.75), c = Math.cos(phi), n = Math.sin(phi), hz = 22 - 8 * e(0, 0.2) + 12 * Math.sin(Math.min(1, u / 0.56) * Math.PI) - 5 * e(0.5, 0.7) + 13 * e(0.82, 1), sq = 1 - 0.42 * e(0.46, 0.66) + 0.42 * e(0.84, 1); // a round arc through the air, then tucked up small while he rolls // sq: tucked up small while he rolls
    return (f, s, z) => { const dz = (z - 22) * sq, F = f * c + dz * n, Z = Math.max(1.5, dz * c - f * n + hz); return [F * co - s * si, F * si + s * co, Z]; }; }
  if (p.flop > 0) { // dying: down onto his knees, a beat, then he goes over forward like a sack and lies on his face
    const e = (a0, b0) => { const t = Math.min(1, Math.max(0, (p.flop - a0) / (b0 - a0))); return t * t * (3 - 2 * t); }, k = e(0, 0.3), q = e(0.5, 0.82), phi = q * q * 1.5 + 0.12 * k * (1 - q), c = Math.cos(phi), n = Math.sin(phi);
    return (f, s, z) => { const zz = z < 20 ? z * (1 - 0.55 * k) : z - 11 * k, ff = f - (z < 20 ? (20 - z) * 0.5 * k : 0), F = ff * c + zz * n, Z = Math.max(1.2, zz * c - ff * n); return [F * co - s * si, F * si + s * co, Z]; }; }
  return (f, s, z) => { const s2 = s * cf + z * sf - (p.tall || 22) * sf, z2 = z * cf - s * sf + 6 * sf; return [f * co - s2 * si, f * si + s2 * co, z2]; };
}
// One foot in the walk: swings through the air for half the cycle, then stays planted while the body passes over it.
// go = [forward, sideways] is the way he is really moving relative to his body, so [-1, 0] steps backwards.
// Each foot is planted for the first part of its cycle (`duty`) and matches the ground exactly; then it peels off, swings through and comes down again.
// walk advances 2 PI per two steps. run 0-1 kicks the heel up behind and leaves a moment with both feet off the ground.
function footAt(p, s) {
  const ph = p.walk / TAU + (s > 0 ? 0.5 : 0), u = ph - Math.floor(ph), d = p.duty || 0.5, run = p.run || 0, A = p.stepLen * p.stride, go = p.go; let k, lift = 0, heel = 0, toe = 0;
  if (u < d) { const q = u / d; k = 1 - 2 * q; toe = Math.max(0, 1 - q / 0.16) * 2.2 * p.stride; heel = Math.max(0, (q - 0.62) / 0.38) ** 1.6 * 4.5 * p.stride; } // heel lands, foot flattens, heel peels away
  else { const v = (u - d) / (1 - d), m = -0.45 * 2 * (1 - d) / d; k = -1 + 2 * v * v * (3 - 2 * v) + m * (v * (1 - v) * (1 - v) + v * v * (v - 1)); const hv = p.heavy || 0; lift = Math.sin(Math.PI * Math.pow(v, 0.72)) * (5 - 1.5 * hv + (6.5 - 2.6 * hv) * run) * p.stride; heel = (4.5 + (5 - 1.8 * hv) * run) * (1 - v) ** 1.5 * p.stride; toe = 2.4 * v ** 3 * p.stride; }
  return { f: go[0] * A * k + (p.brace || 0) * 6.5, r: s * (5 + (p.brace || 0) * 1.2) + go[1] * A * k, lift, heel, toe };
}
// height of the body through a step: it sinks as the leading foot takes the weight, then rises over that leg (or, running, leaves the ground)
function bodyBob(p, late = 0) {
  const x = p.walk / Math.PI - late, q = x - Math.floor(x), run = p.run || 0, d2 = Math.min(1, 2 * (p.duty || 0.5)), w = 1.7 * Math.sin(TAU * (q - 0.42)) - 0.5, c = q < d2 ? -5 * Math.sin(Math.PI * Math.pow(q / d2, 0.8)) : 5.5 * Math.sin(Math.PI * (q - d2) / Math.max(0.01, 1 - d2));
  const hv = p.heavy || 0; return (w * (1 - run) * (1 - 0.3 * hv) + (c * (1 - 0.42 * hv) + 3.5 - 1.6 * hv) * run) * p.stride - hv * (0.9 + 0.8 * run) * p.stride;
}
// one cut log between two points: the same one whether it lies on the ground or on his shoulder
const LOG_HALF = 23;
function logBar(R, a, b, id) {
  const at = k => a.map((v, j) => v + (b[j] - v) * k); R.limb(a, b, 5.4, 5, TBARK, id);
  for (const k of [0.2, 0.42, 0.68, 0.86]) { const c = at(k), e = at(k + 0.08); R.line([c[0] - 1, c[1] - 1 + (k * 10 & 1) * 3, c[2]], [e[0] - 1, e[1] - 1 + (k * 10 & 1) * 3, e[2]], c32.b1, id, 6); }
  for (const [e, o] of [[a, at(-0.03)], [b, at(1.03)]]) { R.limb([o[0], o[1], e[2] + 0.6], [o[0], o[1], e[2] + 0.6], 4.3, 4.3, CUT, 19); R.dot(o[0], o[1], e[2] + 6, c32.b3, 19); }
}
function drawLog(th) {
  const R = new Raster(76, 70, 38, 38), c = Math.cos(th), s = Math.sin(th); R.begin(); logBar(R, R.at(-c * LOG_HALF, -s * LOG_HALF, 5), R.at(c * LOG_HALF, s * LOG_HALF, 5), 1);
  R.finish((x, y, b) => { const X = x - 2, Y = (y - 1) / CAM_Y, u = Math.max(-LOG_HALF, Math.min(LOG_HALF, X * c + Y * s)); return Math.hypot(X - u * c, Y - u * s) < 7 + b * 3; }); return R.show();
}
HERO_LOOK = { HOOD, CLOAK, CIN, JERKIN, LEATH, TROUS, BOOT, CUFF, LINEN, SCARF, ROLL };
// other clothes, for later in the game: pass one as p.look
const HOOD_BACK = { arch: -0.6, brimW: 1.5, brim: 2, hoodF: 9.8, hoodS: 12.6 }; /* Garrett is a grown, lean man: narrower and longer in the body, a small hood with a rounded opening, and round from behind */
const HERO_LOOKS = {
  rust: { HOOD: ramp32('#3f271b', '#3f271b', '#553526', '#6b4531', '#6b4531', '#7f553d'), CLOAK: ramp32('#2a1a13', '#3f271b', '#3f271b', '#553526', '#6b4531', '#7f553d'), CIN: ramp32('#2a1a13'), SCARF: ramp32('#5b5646', '#7f7964', '#a09a82', '#bdb79e'), TROUS: ramp32('#22271f', '#30372b', '#404938', '#505a46'), COAT: ramp32('#17150f', '#24211a', '#322e25', '#403b30'), JERKIN: ramp32('#17150f', '#24211a', '#322e25', '#403b30'), coat: true, len: 0.62 },
  night: { HOOD: ramp32('#1e2832', '#1e2832', '#2b3945', '#3a4b58', '#3a4b58', '#4a5d6a'), CLOAK: ramp32('#141b22', '#1e2832', '#1e2832', '#2b3945', '#3a4b58', '#4a5d6a'), CIN: ramp32('#141b22'), SCARF: ramp32('#4f483c', '#6f6655', '#8e8470', '#a89e88'), TROUS: ramp32('#2a2019', '#3b2d22', '#4d3b2c', '#5e4936'), CUFF: ramp32('#5b5646', '#7f7964', '#a09a82'), ROLL: ramp32('#3a2a1e', '#54402e', '#6b5440'), collar: 1.75, len: 1.1 } };
HERO_LOOKS.angler = { vest: true, NECK: ramp32('#2a1614', '#3a1f1b', '#4a2823', '#5b322b'), SCARF: ramp32('#2a1614', '#3a1f1b', '#4a2823', '#5b322b') }; /* the angler: his own green, a fisherman's vest over it, and a red neckerchief */
HERO_LOOKS.stealth = { HOOD: ramp32('#0d1118', '#0d1118', '#141a24', '#1c2431', '#1c2431', '#263040'), CLOAK: ramp32('#080b10', '#0d1118', '#0d1118', '#141a24', '#1c2431', '#263040'), CIN: ramp32('#06080c'), SCARF: ramp32('#1d222b', '#2a313c', '#38404d', '#47505e'), TROUS: ramp32('#0f1116', '#171a21', '#20242d', '#2a2f3a'), JERKIN: ramp32('#0c0e12', '#13161c', '#1b1f27', '#242933'), LEATH: ramp32('#101216', '#181b21', '#21252d', '#2b3039'), LINEN: ramp32('#15181e', '#1e2229', '#1e2229', '#2a2f38'), CUFF: ramp32('#1a1d24', '#262a33', '#333843'), BOOT: ramp32('#3d3a34', '#55514a', '#6e6a60', '#86827a'), ROLL: ramp32('#14161b', '#1e2128', '#2a2e37'), collar: 1.5, len: 0.95, wraps: true }; /* PREVIEW: the stealth kit. Darker than night, and boots bound in felt */
const CH = [Bn[0], Bn[1], Bn[2], Bn[3], Bn[4], Bn[5]].map(c => ramp32(c)), CHI = [Gy[2], Gy[3], Gy[4]].map(c => ramp32(c));
const XBW = ramp32('#1f1812', '#2f251b', '#403225', '#52402e'), BSTR = ramp32('#8f8a74', '#cfc9ad'), BOWW = ramp32('#1d150e', '#2e2217', '#413121', '#54402b'), RODW = ramp32('#4a3a28', '#6b5539', '#8a6f4a', '#a3865a'), ROD_CORK = ramp32('#6a5236', '#8c6f4a', '#ad8d62', '#c4a57a'), ROD_BRASS = ramp32('#4a3c1c', '#7a6430', '#a58a46', '#c8aa5c'), ROD_FLOAT = ramp32('#7a241c', '#b5382a', '#d9503a'), VEST = ramp32('#25251a', '#323222', '#40402b', '#4e4d34', '#5b593d'), VEST_TRIM = ramp32('#1f1812', '#2f251b', '#403225'), VEST_POCK = ramp32('#2c2b1e', '#3a3927', '#4a4832', '#59563b'), VEST_WOOL = ramp32('#8f8a74', '#b5af96', '#d3cdb4'), VEST_TEAL = ramp32('#2f5a5a', '#478080', '#62a3a0');
// under the stag skull he wears a long black cloak, like the thing he is passing for
const SKULL_LOOK = { HOOD: ramp32('#0e0f10', '#0e0f10', '#17181a', '#212326', '#212326', '#2e3034'), CLOAK: ramp32('#08090a', '#0e0f10', '#0e0f10', '#17181a', '#212326', '#2e3034'), CIN: ramp32('#060707'), SCARF: ramp32('#1c1513', '#1c1513', '#2a1f1c', '#3a2a26'), LINEN: ramp32('#141516', '#1d1f21', '#1d1f21', '#2a2c2f'), LEATH: ramp32('#101112', '#18191b', '#212326', '#2b2d30'), TROUS: ramp32('#131211', '#1c1a18', '#262320', '#302c28'), len: 1.22 };
function drawHero(R, p) {
  p = { go: [1, 0], stepLen: 12, heavy: 1, ...p }; const lk = { head: 0.7, tall: 1.2, wide: 0.82, hdrop: 5, arch: -0.4, hoodBack: HOOD_BACK, ...(p.skull ? SKULL_LOOK : null), ...p.look }, { HOOD, CLOAK, CIN, JERKIN, LEATH, TROUS, BOOT, CUFF, LINEN, SCARF, ROLL } = { ...HERO_LOOK, ...lk }; // p.look: other colours and a few other cuts of the same clothes
  R.begin();
  const co = Math.cos(p.th), si = Math.sin(p.th), W0 = bodyFrame(p), zt = lk.tall || 1, sw = lk.wide || 1, hs = lk.head || 1, W = zt === 1 && sw === 1 ? W0 : (f, s, z) => W0(f * sw, s * sw, z * zt), A = (f, s, z) => R.at(...W(f, s, z)), S1 = -Math.cos(p.walk) * p.stride; // look.tall / wide stretch the whole figure, look.head shrinks head and hood
  const low = p.low || 0, crawl = p.crawl || 0, run = p.run || 0, steady = p.hands ? 0.3 * (1 - 0.7 * (p.brace || 0)) : 1, hop = bodyBob(p) * (1 - 0.75 * crawl) * steady, late = (bodyBob(p, 0.09) * (1 - 0.75 * crawl) * steady - hop), bob = hop - 4 - (p.reach || 0) * 6 - low * 4.5 - crawl * 3 - (p.prone || 0) * 3.5 - (p.brace || 0) * 2.6 - (p.haul || 0) * 3 + (p.pant || 0), lean = p.lean || 0, up = z => z + bob * Math.min(1, z / 24), ln2 = z => lean * Math.max(0, (z - 18) / 30);
  // shoulders turn against the hips, and the weight rides over whichever foot is down
  const turn = p.hands ? 0 : 0.1 + 0.1 * run, side = -Math.sin(p.walk) * p.stride * 1.5 * (1 - 0.5 * run) * (p.hands ? 0 : 1), // with the handles in his hands his shoulders and arms are held still: only the legs work
  tw = (s, z) => -S1 * s * turn * Math.min(1, (z - 24) / 16) * p.go[0], twist = p.twist || 0, fold = low * 0.72 + crawl * 0.7, hipz = up(20), fcos = Math.cos(fold), fsin = Math.sin(fold);
  const pose = (f, s, z) => { // where a point of the upright body ends up: chest turned by twist, whole trunk folded forward at the hips when he crouches or crawls
    if (twist) { const a = twist * Math.min(1, Math.max(0, (z - 22) / 14)), c = Math.cos(a), n = Math.sin(a), f0 = f; f = f * c - s * n; s = f0 * n + s * c; }
    f += ln2(z) + tw(s, z); s += side; let y = up(z); if (!fold) return [f, s, y]; const k = Math.min(1, Math.max(crawl, Math.min(1, Math.max(0, (z - 14) / 8)))), dz = y - hipz, F = f * fcos + dz * fsin, Z = hipz + dz * fcos - f * fsin; return [f + (F - f) * k, s, Math.max(2, y + (Z - y) * k)]; };
  const T = (f, s, z) => A(...pose(f, s, z)), TW = (f, s, z) => W(...pose(f, s, z));
  // legs and boots
  for (const s of [-1, 1]) {
    const foot0 = footAt(p, s), { f, lift, heel, toe } = foot0, r = foot0.r + s * low * 2.5, H = [ln2(22) + tw(s * 4, 22), s * 4 + side, up(22)], dv = p.dive > 0.6 && p.dive < 1 ? (s > 0 ? Math.max(0, 1 - (p.dive - 0.6) / 0.22) : Math.max(0, 1 - (p.dive - 0.6) / 0.38)) : 0, F = [f - heel * 0.25 + (p.dive > 0.6 && p.dive < 1 ? (s > 0 ? 4 : -3) * Math.sin(Math.min(1, (p.dive - 0.6) / 0.4) * Math.PI) : 0), r, 4.5 + lift + heel + dv * (s > 0 ? 5 : 9)], df = F[0] - H[0], dz = F[2] - H[2], d = Math.hypot(df, dz) || 1, bend = Math.sqrt(Math.max(0, 84 - d * d / 4));
    const mixv = (a, b) => a.map((v, i) => v + (b[i] - v) * crawl), K = mixv([(H[0] + F[0]) / 2 - dz / d * bend, (H[1] + F[1]) / 2 + s * (0.6 + low * 3), (H[2] + F[2]) / 2 + df / d * bend], [f - 7, s * 9, 4 + lift * 0.6]), G = mixv(F, [f - 15, s * 7.5, 3.4 + lift * 0.4]); // two equal bones, knee always forward; crawling, he goes on his knees
    const hip = A(...H), foot = A(...G), knee = A(...K);
    if (!p.dummy) { const fat = 1 + 0.28 * crawl, on = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t); R.limb(hip, knee, 3.9 * fat, 3.4 * fat, TROUS, 1); R.limb(knee, foot, 3.4 * fat, 2.7 * fat, TROUS, 1); R.limb(on(knee, foot, 0.5), foot, 3.4 + 0.5 * crawl, 2.9 + 0.4 * crawl, BOOT, 2); R.limb(on(knee, foot, 0.42), on(knee, foot, 0.54), 3.9 + 0.5 * crawl, 3.9 + 0.5 * crawl, CUFF, 2); // tall dark boots with a turned-down top
    R.limb(A(...mixv([f - 1.5 - heel * 0.2, r, 3 + lift + heel], [f - 15, s * 7.5, 3.2 + lift * 0.4])), A(...mixv([f + 4, r + s * 0.3, 2.1 + lift + toe], [f - 19, s * 8, 2.2])), 2.9, 2.2, BOOT, 2); }
  }
  // body, belt, satchel
  const ring = (z0, z1, rf0, rs0, rf1, rs1, ramp, id) => R.sheet((a, t) => { const q = a * TAU; return TW(Math.cos(q) * (rf0 + (rf1 - rf0) * t), Math.sin(q) * (rs0 + (rs1 - rs0) * t), z0 + (z1 - z0) * t); }, 16, 3, ramp, id, { flip: -1 });
  ring(15, 42, 7.5, 9, 7, 9.5, JERKIN, 3); if (lk.coat) ring(9 + low * 6, 23, 10, 12.5, 7.8, 9.6, lk.COAT || JERKIN, 3); ring(21, 24.5, 8, 9.6, 8, 9.6, LEATH, 4); { const b = T(8.4, 0, 23); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) R.dot(b[0] - 1 + i, b[1] - 1 + j, b[2] + 0.8, c32.g5, 4); }
  R.limb(T(3, 9, 21), T(-3, 9.5, 21), 3.4, 3.4, LEATH, 5);
  // a point d along the weapon: arm.a is where it points, arm.z how high, arm.out how far the arms reach, arm.up 1 = carried upright
  const haft = (d, dz, da = 0) => { const { a, z, up: u, out = 0 } = p.arm, l = 13 + out + d * (1 - u); return [Math.cos(a + da) * l, Math.sin(a + da) * l + 2, z + d * u * 0.8 + dz]; };
  // a log for each shoulder: it swings up from the ground in front of him and settles there
  const logAt = (s, t, k) => { const q = t * t * (3 - 2 * t), a = [15, k * 21, 5], b = [1 + k * 23, s * 14.5, 45], m = Math.sin(q * Math.PI) * 9; return T(a[0] + (b[0] - a[0]) * q + m, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q); };
  (p.logs || []).forEach((t, i) => { const s = i ? -1 : 1, a = logAt(s, t, -1), b = logAt(s, t, 1); logBar(R, a, b, 17 + i); });
  // the workbench rides on a shoulder like a log; the chest is held out in front in both arms
  const lq = (p.lift || 0) ** 2 * (3 - 2 * (p.lift || 0)), boxZ = 9 + 19 * lq;
  if (p.carry === 'bench') { for (const o of [0, 5.5]) { const a = logAt(1, p.lift, -1), b = logAt(1, p.lift, 1); a[0] += o * Math.sin(p.th) * -1; b[0] += o * Math.sin(p.th) * -1; a[1] += o * Math.cos(p.th) * 0.88; b[1] += o * Math.cos(p.th) * 0.88; const m = k => a.map((v, i) => v + (b[i] - v) * k); R.limb(a, b, 3.6, 3.6, WOODR.subarray(1), 17); for (const k of [0.08, 0.92]) { const q = m(k); R.limb([q[0], q[1] - 3, q[2] + 1], [q[0], q[1] - 10, q[2] + 1], 1.6, 1.4, WOODR.subarray(2), 18); } } }
  if (p.carry === 'chest') { // the same banded chest that stands on the ground: a plank lid in three boards, dark sides, two iron straps over it and a lock on the front
    const f0 = 10.5, f1 = 25, w = 13.5, z0 = boxZ - 5, z1 = boxZ + 5.5, box = (fa, fb, sa, sb, za, zb, top, side, id) => { R.quad(T(fa, sa, zb), T(fb, sa, zb), T(fb, sb, zb), T(fa, sb, zb), top, id, 0.5); for (const [a, b] of [[[fa, sa], [fb, sa]], [[fb, sa], [fb, sb]], [[fb, sb], [fa, sb]], [[fa, sb], [fa, sa]]]) R.quad(T(a[0], a[1], zb), T(b[0], b[1], zb), T(b[0], b[1], za), T(a[0], a[1], za), side, id, 0.5); };
    for (let i = 0; i < 3; i++) { const fa = f0 + (f1 - f0) * i / 3, fb = f0 + (f1 - f0) * (i + 1) / 3; box(fa, fb, -w, w, z0, z1, i % 2 ? CH[3] : CH[4], CH[2], 17); R.quad(T(fa, -w, z1 + 0.05), T(fa + 0.9, -w, z1 + 0.05), T(fa + 0.9, w, z1 + 0.05), T(fa, w, z1 + 0.05), CH[5], 17, 0.5); }
    for (const k of [-9, 7]) { box(f0 - 0.4, f1 + 0.4, k, k + 3, z0, z1 + 0.4, CHI[0], CHI[0], 18); R.quad(T(f0 - 0.4, k, z1 + 0.5), T(f1 + 0.4, k, z1 + 0.5), T(f1 + 0.4, k + 1, z1 + 0.5), T(f0 - 0.4, k + 1, z1 + 0.5), CHI[2], 18, 0.5); }
    box(f1, f1 + 1.2, -2, 2, z0 + 3, z1 - 1.5, CHI[1], CHI[1], 19); R.quad(T(f0, -w, z0 + 0.1), T(f1, -w, z0 + 0.1), T(f1, w, z0 + 0.1), T(f0, w, z0 + 0.1), CH[0], 17, 0.5); }
  // a bow or a crossbow: carried low at his side, raised and drawn when he aims. shoot = { kind, aim 0-1 raised, pull 0-1 drawn, loaded }
  let SH = null; if (p.shoot && !p.hands && !p.carry) { const q = p.shoot.aim, pl = p.shoot.pull * q, mx = (a, b) => a.map((v, i) => v + (b[i] - v) * q), un = (f, s, z) => { const a = -twist * Math.min(1, Math.max(0, (z - 22) / 14)), c = Math.cos(a), n = Math.sin(a); return [f * c - s * n, f * n + s * c, z]; }, TT = (f, s, z) => T(...un(f, s, z)), sw2 = -S1 * p.go[0] * 3 * (1 - q);
    if (p.shoot.kind === 'bow') { /* a medium bow with recurved tips: the grip leads, the limbs sweep back to the string and the ears curl forward again */ const LB = 12.5, nrm = v => { const l = Math.hypot(...v); return v.map(c => c / l); }, grip = mx([8 - sw2 * 2, -16, 23], [21, -3.5, 40]), ax = nrm(mx([0.94, 0.04, 0.34], [-0.29, -0.47, 0.83])), bk = nrm(mx([0, -0.95, -0.3], [1, 0.1, 0.05])), at = (u, v) => grip.map((c, i) => c + ax[i] * u * LB + bk[i] * v * LB), nock = mx(at(0, -0.26), [21 - 3.2 - 15 * p.shoot.pull, 1.5, 41.5]), bend2 = pl * 0.1;
      SH = { kind: 'bow', q, left: un(...grip), right: q > 0.05 ? un(...nock) : null, draw: () => { for (const s of [1, -1]) { const m1 = at(s * 0.42, -0.07 - bend2 * 0.5), m2 = at(s * 0.82, -0.3 - bend2), ear = at(s * (1.02 - bend2 * 0.6), -0.2 - bend2 * 1.6); R.limb(TT(...grip), TT(...m1), 1.7, 1.45, BOWW, 15); R.limb(TT(...m1), TT(...m2), 1.45, 1, BOWW, 15); R.limb(TT(...m2), TT(...ear), 1, 0.6, BOWW.subarray(1), 15); R.limb(TT(...ear), TT(...nock), 0.4, 0.4, BSTR, 15); } R.limb(TT(...at(-0.13, 0)), TT(...at(0.13, 0)), 1.9, 1.9, XBW, 15); /* a leather-wrapped grip */
        if (p.shoot.loaded && q > 0.25) { const tip = [nock[0] + 23, nock[1] + (grip[1] - nock[1]) * 1.1, nock[2] + (grip[2] - nock[2]) * 1.1 + 0.6]; R.limb(TT(...nock), TT(...tip), 0.6, 0.6, WOODR.subarray(2), 16); R.limb(TT(tip[0] - 1.5, tip[1], tip[2]), TT(...tip), 1.1, 0.5, IRON.subarray(1), 16); R.limb(TT(nock[0] + 1, nock[1], nock[2]), TT(nock[0] + 3.5, nock[1], nock[2]), 1.1, 1.1, BSTR, 16); } } }; }
    else { const butt = mx([1 - sw2 * 2, -10.5, 24], [5, -5.5, 40.5]), nose = mx([25 - sw2 * 2, -9.3, 15.5], [33, -0.5, 40]), d = nose.map((v, i) => v - butt[i]), at = t => butt.map((v, i) => v + d[i] * t), c = at(0.86), span = 9.5, back = p.shoot.loaded ? 0.5 : 0.8;
      SH = { kind: 'xbow', q, left: un(...at(0.3)), right: null, draw: () => { R.limb(TT(...butt), TT(...at(0.34)), 2.9, 2.1, XBW, 15); R.limb(TT(...at(0.34)), TT(...nose), 1.9, 1.6, XBW.subarray(1), 15); // the old rifle stock, and the bow lashed across it
        for (const k of [-1, 1]) { const tip = [c[0] - 3.6, c[1] + k * span, c[2] + 0.4], mid = [c[0] - 0.4, c[1] + k * span * 0.55, c[2] + 0.4]; R.limb(TT(...c), TT(...mid), 1.7, 1.3, XBW.subarray(1), 16); R.limb(TT(...mid), TT(...tip), 1.3, 0.8, XBW.subarray(1), 16); const sb = at(back); R.limb(TT(tip[0], tip[1], tip[2] + 1.6), TT(sb[0], sb[1], sb[2] + 3.4), 0.5, 0.5, BSTR, 16); }
        R.limb(TT(...c), TT(c[0] + 0.6, c[1], c[2] + 1), 1.5, 1.5, BSTR, 16); if (p.shoot.loaded) { const a = at(0.5), b = at(1.06); R.limb(TT(a[0], a[1], a[2] + 1.6), TT(b[0], b[1], b[2] + 1.6), 0.6, 0.6, WOODR.subarray(2), 17); R.limb(TT(b[0] - 1, b[1], b[2] + 1.6), TT(b[0], b[1], b[2] + 1.6), 1, 0.5, IRON.subarray(1), 17); } } }; } }
  // arms: linen sleeve, leather bracer, hand
  let axeAt = null, rodAt = null, stickAt = null;
  for (const s of [-1, 1]) {
    const sh = TW(1, s * 10, 38), sw = -S1 * s * p.go[0], fw = Math.max(0, sw), bk = Math.max(0, -sw), mix = (a, b) => a + (b - a) * run;
    let hand = TW(mix(3 + sw * 10, 5 + sw * 13), s * mix(13.5, 12.5 - 4 * fw), mix(19 + fw * 3.5 + bk * 1.5, 25 + fw * 9 - bk * 2)); const r = p.reach || 0;
    if (r) { const g = TW(15, s * 5, 14); hand = hand.map((v, i) => v + (g[i] - v) * r); } if (low > 0.01 && !(p.arm && s > 0)) { const o = footAt(p, -s), a = W(14 + sw * 5, s * 10.5, 11 - fw * 2), c = W(o.f + 21, s * 9.5, 2.5 + o.lift * 0.8); hand = hand.map((v, i) => { v += (a[i] - v) * Math.min(1, low); return v + (c[i] - v) * crawl; }); } // hands low and ready, or on the ground
    if (p.arm && s > 0) hand = TW(...haft(0, 0)); if (p.arm && s < 0 && p.arm.both) { const g = TW(...haft(-7, 0)), q = p.arm.both; hand = hand.map((v, i) => v + (g[i] - v) * q); } if (p.toss && s > 0) { const q = p.toss, g = q < 0 ? TW(-9, 15, 50) : TW(17, 7, 40), k = Math.min(1, Math.abs(q)); hand = hand.map((v, i) => v + (g[i] - v) * k); if (q < 0) { const o = R.at(...hand); R.limb([o[0], o[1] - 3, o[2] + 3], [o[0], o[1] - 3, o[2] + 3], 2.6, 2.6, IRON.subarray(1), 20); } } if (p.dive > 0 && p.dive < 1) { const u = p.dive, q = Math.min(1, u / 0.14) * (1 - Math.min(1, Math.max(0, (u - 0.5) / 0.14))), g2 = TW(12.5, s * 6.5, 45 + (s > 0 ? 2 : 0)); hand = hand.map((v, i) => v + (g2[i] - v) * q); } if (SH) { const g = s < 0 ? SH.left : SH.right; if (g) hand = hand.map((v, i) => v + (TW(...g)[i] - v) * (s < 0 ? 1 : SH.q)); } if (p.carry === 'chest') hand = TW(18, s * 14.2, boxZ - 2.5); if (p.carry === 'bench' && s > 0) { const g = TW(8, 13, 44); hand = hand.map((v, i) => v + (g[i] - v) * lq); } if (p.hands) hand = p.hands[(s + 1) / 2]; const lt = p.logs?.[s > 0 ? 0 : 1]; if (lt !== undefined) { const q = Math.min(1, lt * 1.6), g = TW(lt < 0.5 ? 15 : 12, s * (9 + 8 * q), 8 + 32 * q * q); hand = hand.map((v, i) => v + (g[i] - v) * Math.min(1, lt * 6)); }
    if (p.flop > 0) { const q = Math.min(1, p.flop / 0.3), g = TW(1 + 3 * Math.max(0, p.flop - 0.5), s * (15 + 9 * Math.min(1, Math.max(0, (p.flop - 0.45) / 0.4))), 22 + 6 * q); hand = hand.map((v, i) => v + (g[i] - v) * q); }
    if (s < 0 && p.clubL && !SH && !p.flop && !p.hands && !p.carry && lt === undefined && !(p.dive > 0) && crawl < 0.3 && !r) { const g = TW(5 + sw * 6, -13, 22); hand = hand.map((v, i) => v + (g[i] - v) * 0.8); stickAt = [...hand]; }
    if (s > 0 && p.rod && !p.arm && !(SH && SH.q > 0.1) && !p.flop && !p.hands && !p.carry && !p.toss && lt === undefined && !(p.dive > 0) && crawl < 0.3 && !r) { const g = TW(7 - sw * 6, 13, 24); hand = hand.map((v, i) => v + (g[i] - v) * 0.8); rodAt = [...hand]; } /* the rod rides in his right hand, butt under the forearm, tip ahead and up */
    if (s > 0 && p.axeHold && !p.flop && !p.arm && !p.hands && !(SH && SH.kind === 'bow' && SH.q > 0.1) && !p.carry && !p.toss && lt === undefined && !(p.dive > 0) && crawl < 0.3 && !r) {
      const k = Math.max(run, Math.min(1, low)), g = TW(-6, 14.5, 24 - 7 * Math.min(1, low));
      hand = hand.map((v, i) => v + (g[i] - v) * k); axeAt = { hand: [...hand], k };
    }
    const mid = [0, 1, 2].map(i => (sh[i] + hand[i]) / 2), eb = p.dive > 0 && p.dive < 0.6 ? 0.9 : crawl > 0.3 ? 0.4 : p.hands || p.reach || (p.arm && s > 0) ? 0 : run, o = W(-2.5 - 4.5 * eb, s * (2.5 + eb), 0), el = [mid[0] + o[0], mid[1] + o[1], mid[2] - (p.hands ? 1 : 0) - 3.5 * eb]; // elbows tucked and bent when he runs
    const a = R.at(...sh), e = R.at(...el), h = R.at(...hand); R.limb(a, e, 3.4, 3, LINEN, 6); R.limb(e, h, 2.9, 2.4, LEATH, 7); { const m = (k, d = 0) => [0, 1, 2].map(i => e[i] + (h[i] - e[i]) * k + (i === 2 ? d : 0)); R.limb(m(0.62), m(0.78), 2.7, 2.6, DARKL, 7); R.limb(m(0.98), m(1.08), 2.5, 2.4, p.dummy ? WOODR : SKIN, 8); R.limb(m(1.2, -0.5), m(1.34, -1), 2, 1.6, p.dummy ? WOODR : SKIN.subarray(0, 3), 8); }
  }
  if (SH) SH.draw();
  // the axe carried, not swung: at his side when he walks, trailed low behind him when he runs or creeps
  if (axeAt) {
    const k = axeAt.k, dir = [0.86 - 1.72 * k, 0.1 * k, -0.5 + 0.28 * k], O = TW(0, 0, 0);
    const pt = (d, dz = 0, dl = 0) => { const q = TW(dir[0] * d, dir[1] * d + dl, dir[2] * d + dz); return R.at(...axeAt.hand.map((v, i) => v + q[i] - O[i])); };
    if (p.crude) { R.limb(pt(-6), pt(15), 1.5, 1.8, WOODR.subarray(1), 15); R.limb(pt(14, 0.6), pt(13, -2.6), 2.2, 3, IRON.subarray(1), 16); R.limb(pt(13.5, 1), pt(15.5, 1), 2, 2, IRON, 16); } else {
    const E = t => pt(17.6 - 9 * t, -6.6 - Math.sin(t * Math.PI) * 1.1, 0.6), N = t => pt(16 - 2.2 * t, -0.6, 0.3);
    R.limb(pt(-9, -1, 3), pt(-3, 0, 0.3), 1.3, 1.5, WOODR.subarray(1), 15); R.limb(pt(-3, 0, 0.3), pt(4, 0.3, -1.1), 1.5, 1.5, WOODR.subarray(1), 15); R.limb(pt(4, 0.3, -1.1), pt(11, 0.2, -0.9), 1.5, 1.5, WOODR.subarray(1), 15); R.limb(pt(11, 0.2, -0.9), pt(16.4, -0.4, 0), 1.5, 1.7, WOODR.subarray(1), 15); R.limb(pt(-9.4, -1.2, 3.4), pt(-9.4, -1.2, 3.4), 1.8, 1.8, WOODR, 15);
    for (let i = 0; i <= 7; i++) R.limb(N(i / 7), E(i / 7), 1.4, 1, AXSTEEL, 16); for (let i = 0; i < 7; i++) R.limb(E(i / 7), E((i + 1) / 7), 1.1, 1.1, AXEDGE, 18); R.limb(pt(13.2, 0.4), pt(16.2, 0.4), 2, 2, AXSTEEL, 16); }
  }
  // a fishing rod in the left hand: not long, carried pointing ahead and up
  /* THE FISHING ROD: a cork grip with a brass reel under it, three tapering lengths with a ring on each, the line run through them and the float hooked back by the reel */
  const rodModel = (P, flo) => { R.limb(P(-7, 0), P(-5.5, 0), 1.5, 1.7, XBW, 15); R.limb(P(-5.5, 0), P(2.5, 0), 1.7, 1.5, ROD_CORK, 15); R.limb(P(2.5, 0), P(3.4, 0), 1.7, 1.7, IRON.subarray(1), 16); R.limb(P(3.4, 0), P(14, 0), 1.25, 1, RODW.subarray(1), 15); R.limb(P(14, 0), P(14.8, 0), 1.25, 1.25, XBW, 16); R.limb(P(14.8, 0), P(26, 0), 0.95, 0.7, RODW.subarray(1), 15); R.limb(P(26, 0), P(26.6, 0), 0.95, 0.95, XBW, 16); R.limb(P(26.6, 0), P(38, 0), 0.65, 0.35, RODW.subarray(2), 15);
    R.limb(P(0.4, -2.6), P(1.6, -2.6), 2.3, 2.3, ROD_BRASS, 16); R.limb(P(1, -2.6), P(1, -1), 0.7, 0.7, IRON, 16); R.limb(P(1, -4.4), P(2.4, -5), 0.5, 0.5, IRON.subarray(1), 17); for (const d of [9, 20, 31, 38]) R.limb(P(d, -1.1), P(d + 0.3, -1.1), 0.55, 0.55, IRON.subarray(2), 17);
    let q = P(2, -2.2); for (const d of [9, 20, 31, 38]) { const n = P(d, -1.3); R.limb(q, n, 0.3, 0.3, BSTR, 16); q = n; } if (!flo) return; const f = flo(); R.limb(q, f, 0.3, 0.3, BSTR, 16); R.limb(f, [f[0], f[1], f[2]], 1.1, 1.1, ROD_FLOAT, 18); };
  const stickModel = P => { R.limb(P(-11, 0), P(-2, 0.3), 1.3, 1.45, WOODR.subarray(1), 15); R.limb(P(-2, 0.3), P(9, 1), 1.45, 1.7, WOODR.subarray(1), 15); R.limb(P(9, 1), P(18, 0.6), 1.7, 2.1, WOODR.subarray(1), 15); R.limb(P(18, 0.6), P(25, 1.1), 2.1, 2.5, WOODR.subarray(1), 15); R.limb(P(25, 1.1), P(26.5, 1.1), 2.4, 1.9, WOODR, 15); R.limb(P(12, 2), P(13.5, 3.2), 0.9, 0.5, WOODR, 16); };
  if (stickAt) { const O = TW(0, 0, 0), pt = (d, dz = 0) => { const q = TW(0.8 * d, -0.04 * d, -0.52 * d + dz); return R.at(...stickAt.map((v, i) => v + q[i] - O[i])); }; stickModel((d, dz) => pt(d - 5, dz)); } /* carried low in the left hand, the heavy end forward and down */
  if (rodAt) { const O = TW(0, 0, 0), pt = (d, dz = 0) => { const q = TW(0.86 * d, 0.03 * d, 0.5 * d + dz + (d > 16 ? (d - 16) * (d - 16) * -0.011 : 0)); return R.at(...rodAt.map((v, i) => v + q[i] - O[i])); }; rodModel(pt, () => { const q = pt(38, -1.3), sw3 = Math.sin(p.walk * 2) * p.stride * 1.5; return [q[0] + sw3, q[1] + 5, q[2]]; }); }
  // weapon in the right hand: arm.a is where it points (0 ahead, positive to his right), arm.z how high, arm.up 1 = carried upright
  if (p.arm && !p.hands) {
    const at = (d, dz) => T(...haft(d, dz)); 
    if (p.axe && !p.crude && !p.club) { const e = 0.34 * (p.arm.edge || 1), u = p.arm.up, A = (d, dz, da) => T(...haft(d, dz, da)), B = (d, w) => { const q = haft(d, 1, e * w * 0.8); q[0] += 8 * u * w; return T(...q); }, E = t => B(24.6 - 10 * t, 1 + 0.14 * Math.sin(t * Math.PI)), N = t => B(24 - 2.2 * t, 0.1);
      R.limb(A(-12, -1.5, -0.16), A(-5, 0, 0.02), 1.3, 1.5, WOODR.subarray(1), 15); R.limb(A(-5, 0, 0.02), A(4, 1, 0.07), 1.5, 1.5, WOODR.subarray(1), 15); R.limb(A(4, 1, 0.07), A(14, 1.3, 0.05), 1.5, 1.5, WOODR.subarray(1), 15); R.limb(A(14, 1.3, 0.05), A(24.4, 0.8, 0), 1.5, 1.7, WOODR.subarray(1), 15);
      for (let i = 0; i <= 7; i++) R.limb(N(i / 7), E(i / 7), 1.4, 1, AXSTEEL, 16); for (let i = 0; i < 7; i++) R.limb(E(i / 7), E((i + 1) / 7), 1.1, 1.1, AXEDGE, 18); R.limb(at(21, 1), at(24.2, 1), 2, 2, AXSTEEL, 16); }
    if (p.rodW) { const lag = p.arm.lag || 0, P = (d, dz = 0) => T(...haft(d, 1 + dz, -lag * (Math.max(0, d - 3) / 35) ** 2)); rodModel(P, p.rodOut ? null : () => { const q = T(...haft(38 - Math.abs(lag) * 5, 0, -lag * 1.5)); return [q[0], q[1] + 4 * (1 - Math.min(1, Math.abs(lag) * 2)), q[2]]; }); } /* swung, the rod whips: the tip trails the hand and the float streams out behind it */
    if (p.club) stickModel(at); /* the great stick: a plain length of wood, only thicker toward the end */
    if (p.axe && p.crude && !p.club) { R.limb(at(-10, 0), at(24, 1), 1.5, 1.8, WOODR.subarray(1), 15); const e = 0.2 * (p.arm.edge || 1), q = haft(22, 1), o = haft(19, 1, e), u = p.arm.up; q[0] += 0; o[0] += 3.5 * u; R.limb(T(...q), T(...o), 2.3, 3.1, IRON.subarray(1), 16); const o2 = haft(17, 1, e * 1.25); o2[0] += 4.5 * u; R.limb(T(...o2), T(...o2), 1.7, 1.7, IRON.subarray(2), 16); R.limb(at(21, 1), at(24, 1), 2.1, 2.1, IRON, 16); }
  }
  // cloak: short over the arms, long and ragged at the back, trailing as he moves
  const drag = p.drag || 0, flap = t => Math.sin(p.walk * 2 + 1) * p.stride * (1.6 - 0.7 * run) * t * t * (p.hands ? 0 : 1); // running, the cloak streams out behind him and holds there: it does not swing and bounce with every step
  R.sheet((a, t) => {
    const q = Math.PI + (a - 0.5) * 2 * (Math.PI - (p.vest || lk.vest ? 1.25 : 0.22) - 0.55 * t), back = Math.max(0, -Math.cos(q)), rag = (Math.sin(a * 41) + Math.sin(a * 23 + 1)) * 1.7 * t * t, len = (13 + 14 * Math.pow(back, 0.8)) * (lk.len || 1) * (1 - 0.24 * run * back), w = Math.pow(t, 0.55), wave = 1 + Math.sin(a * 34) * 0.05 * t;
    return TW(Math.cos(q) * (4 + (8.5 - 1.5 * run) * w) * wave - back * t * t * (drag * 5 + run * 7) + flap(t) * back, Math.sin(q) * (4 + 12 * w - 2.5 * back * t * 0.6) * wave, 45 - len * t - 3 * t * t * (1 - back) + rag + (p.air || 0) * t * t * (2.5 + 3.5 * back) + late * t * (0.7 - 0.4 * run) + run * back * t * t * (7 + (p.hands ? 0 : 0.7) * Math.sin(p.walk * 2 - 0.6 + a * 5)));
  }, 40, 9, p.ghillie && !p.skull ? CLOAK2 : CLOAK, 9, { flip: -1, inner: CIN, mod: (a, t) => Math.sin(a * 34) * 0.09 * t });
  if (!p.skull && !p.dummy) { const big = p.pack ? 1 : 0, w = 4.2 + big * 1.4, rr = 5.4 + big * 1.2; R.limb(T(-10.8, -w, 30), T(-10.8, w, 30), rr, rr, DARKL, 14); R.limb(T(-11.4, -w, 25), T(-11.4, w, 25), rr - 0.6, rr - 0.6, DARKL, 14); // a dark leather rucksack, worn low under the roll
    R.limb(T(-12.6, -w - 0.6, 33.1), T(-12.6, w + 0.6, 33.1), rr - 1.6, rr - 1.6, DARKL.subarray(1), 15); for (const k of [-2.4, 2.4]) { R.limb(T(-16.2 - big, k, 34), T(-17 - big, k, 26.5), 0.9, 0.9, LEATH.subarray(1), 16); R.limb(T(-17.1 - big, k, 28.9), T(-17.1 - big, k, 28.5), 1, 1, BUCKLE, 17); } // the flap, two straps and their buckles
    for (const k of [-1, 1]) { R.limb(T(-13.6, k * 5.6, 38), T(-11, k * 6.4, 41.6), 1.7, 1.6, STRAP, 16); R.limb(T(-11, k * 6.4, 41.6), T(-8.6, k * 7, 43.4), 1.6, 1.4, STRAP, 16); R.limb(T(8.6, k * 10.4, 36.4), T(9.6, k * 12, 32.6), 1, 0.9, STRAP, 16); } // the straps: plain dark leather, seen leaving the bag at the back and only just at the front; nothing over the shoulder, where the scarf lies
    for (const k of [-1, 1]) R.limb(T(-10.5, k * (w + rr - 1.4), 26.5), T(-10.5, k * (w + rr - 1.4), 24), 2.6, 2.4, LEATH, 15); if (big) R.limb(T(-16.5, -3, 23), T(-16.5, 3, 23), 2.6, 2.6, LEATH.subarray(1), 15); } // side pouches; the larger bag carries one more behind
  // bedroll across the back
  if (!p.skull && !p.dummy) { const a = T(-11.8, -10.5, 37), b = T(-11.8, 10.5, 37); R.limb(a, b, 3.7, 3.7, ROLL, 10); for (const k of [-10.5, 10.5]) R.limb(T(-11.8, k, 37), T(-11.8, k * 1.02, 37), 2.2, 2.2, ROLL.subarray(0, 2), 12); for (const k of [-5.5, 5.5]) { R.limb(T(-11.8, k - 0.5, 37), T(-11.8, k + 0.5, 37), 4.1, 4.1, LEATH.subarray(1), 12); R.limb(T(-14.6, k, 40), T(-14.7, k, 40), 0.9, 0.9, BUCKLE, 13); } }
  // scarf
  if (p.vest || lk.vest) { /* a fisherman's vest in place of the scarf. Waxed canvas, open down the front, four pockets with brass snaps, a wool patch of lures on the left breast, a leather collar */
    const vr = q => [8.9 + 0.5 * Math.abs(Math.sin(q)), 10.6], VP = (q, z, o = 0) => T(Math.cos(q) * (vr(q)[0] + o) + 0.5, Math.sin(q) * (vr(q)[1] + o), z), gap = 0.2;
    R.sheet((a2, t) => { const q = gap + a2 * (TAU - 2 * gap); return TW(Math.cos(q) * (8.9 + 0.5 * Math.abs(Math.sin(q))) + 0.5, Math.sin(q) * 10.6, 22.5 + 19.5 * t - (t < 0.1 ? Math.abs(Math.sin(q * 6)) * 0.8 : 0)); }, 28, 5, VEST, 10, { flip: -1 });
    R.sheet((a2, t) => { const q = gap + a2 * (TAU - 2 * gap); return TW(Math.cos(q) * (5.5 + 2.6 * t) + 0.5, Math.sin(q) * (6 + 4.2 * t), 44.2 - 2.6 * t * t); }, 24, 4, VEST, 10, { flip: -1 }); R.sheet((a2, t) => { const q = gap + a2 * (TAU - 2 * gap); return TW(Math.cos(q) * (8 + 0.4 * t) + 0.5, Math.sin(q) * (10.1 + 0.4 * t), 41.8 - 1.6 * t); }, 24, 2, SCARF, 10, { flip: -1 }); /* the yoke over the shoulders, bound in leather */
    for (const s of [-1, 1]) { R.limb(VP(s * gap, 23), VP(s * gap, 41), 0.75, 0.75, VEST_TRIM, 11); /* the bound front edges */
      const lo = [VP(s * 0.5, 30.5, 0.5), VP(s * 0.98, 30.5, 0.5), VP(s * 0.98, 24.8, 0.5), VP(s * 0.5, 24.8, 0.5)]; R.quad(...lo, VEST_POCK[2], 12, 0.5); R.limb(lo[0], lo[1], 0.8, 0.8, VEST_TRIM, 13); R.limb(lo[3], lo[2], 0.45, 0.45, VEST_POCK.subarray(0, 2), 13); R.limb(VP(s * 0.74, 29.6, 0.9), VP(s * 0.74, 29.6, 0.9), 0.7, 0.7, ROD_BRASS.subarray(2), 14);
      const hi = [VP(s * 0.48, 38.6, 0.5), VP(s * 0.88, 38.6, 0.5), VP(s * 0.88, 34.2, 0.5), VP(s * 0.48, 34.2, 0.5)]; if (s > 0) { R.quad(...hi, VEST_POCK[2], 12, 0.5); R.limb(hi[0], hi[1], 0.8, 0.8, VEST_TRIM, 13); R.limb(VP(s * 0.68, 37.8, 0.9), VP(s * 0.68, 37.8, 0.9), 0.7, 0.7, ROD_BRASS.subarray(2), 14); }
      else { R.quad(...hi, VEST_WOOL[1], 12, 0.5); R.limb(hi[0], hi[1], 0.5, 0.5, VEST_WOOL, 13); for (const [dq, z, c] of [[0.56, 37.4, ROD_FLOAT], [0.68, 36.2, ROD_BRASS.subarray(2)], [0.8, 37.2, VEST_TEAL], [0.62, 35.2, VEST_TEAL], [0.78, 35.4, ROD_FLOAT]]) R.limb(VP(s * dq, z, 0.9), VP(s * dq, z - 0.6, 0.9), 0.55, 0.45, c, 14); } /* the lures hooked into the wool */
      R.limb(VP(s * 1.25, 33, 0.4), VP(s * 1.25, 31.6, 0.7), 0.9, 0.9, ROD_BRASS.subarray(1), 13); R.limb(VP(s * 1.25, 34.5, 0.3), VP(s * 1.25, 33, 0.4), 0.6, 0.6, VEST_TRIM, 13); } /* a brass ring at each side for whatever needs hanging */
    if (lk.NECK) R.sheet((a2, b) => { const q = a2 * TAU, r = b * TAU, k = 2.6 * Math.cos(r); return TW(1 + Math.cos(q) * (7.6 + k), Math.sin(q) * (8.2 + k), 41.6 - Math.cos(q) * 2.4 + 2.6 * Math.sin(r)); }, 18, 8, lk.NECK, 11, { flip: -1 }); /* a scarf of his own over the vest */
    else R.sheet((a2, b) => { const q = a2 * TAU, r = b * TAU, k = 1.5 * Math.cos(r); return TW(0.8 + Math.cos(q) * (7.4 + k), Math.sin(q) * (8 + k), 41.8 - Math.cos(q) * 1.8 + 1.7 * Math.sin(r)); }, 18, 6, VEST_TRIM, 11, { flip: -1 }); }
  else R.sheet((a, b) => { const q = a * TAU, r = b * TAU, k = 2.9 * (lk.collar || 1) * Math.cos(r); return TW(1 + Math.cos(q) * (8 + k), Math.sin(q) * (8.6 + k), 41.5 - Math.cos(q) * 2.5 + 2.9 * Math.sin(r)); }, 18, 8, SCARF, 11, { flip: -1 });
  if (!(p.vest || lk.vest)) R.limb(T(9.5, 3, 40), T(9.5 - drag - run * 3, 4.5 + run * 4 + S1 * run, 29 + late + run * 3), 2.3, 1.8, SCARF, 11); else if (lk.NECK) { const e = T(9.5 - drag - run * 3, 4.5 + run * 4 + S1 * run, 30 + late + run * 3), m = T(9.5 - (drag + run * 3) * 0.75, 3 + (1.5 + run * 4 + S1 * run) * 0.75, 40 - (10 - late - run * 3) * 0.75); R.limb(T(9.5, 3, 40), e, 2.2, 1.8, lk.NECK, 11); R.limb(m, e, 2.1, 1.9, SCARF, 12); } /* the scarf's hanging end, finished in red */
  else { R.sheet((a2, b) => { const q = a2 * TAU, r = b * TAU, k = 1.2 * Math.cos(r); return TW(1.4 + Math.cos(q) * (6.3 + k), Math.sin(q) * (6.8 + k), 43.6 - Math.cos(q) * 2 + 1.2 * Math.sin(r)); }, 16, 5, SCARF, 12, { flip: -1 }); R.limb(T(8.6, 1.5, 42), T(9.4 - drag - run * 2, 3 + run * 2, 37.5 + late), 1.5, 0.9, SCARF, 12); } /* the bit of red he keeps: a neckerchief knotted at the throat */
  // hood: pulled well forward and down, so from above the brim covers the face
  const nod = lean * 0.12 + (p.reach || 0) * 2, hz = 53 - (1 - hs) * (lk.hdrop ?? 9.5) - nod + late * 0.45, tilt = -0.02, ct = Math.cos(tilt), st = Math.sin(tilt);
  const hc = pose(2, 0, hz), hf = fold * 0.42, hcs = Math.cos(hf), hsn = Math.sin(hf), hy = p.head || 0, hyc = Math.cos(hy), hyn = Math.sin(hy), HP = (f, s, z) => { f -= 2; z -= hz; if (hy) { const f0 = f; f = f0 * hyc - s * hyn; s = f0 * hyn + s * hyc; } return [hc[0] + f * hcs + z * hsn, hc[1] + s, Math.max(2, hc[2] + z * hcs - f * hsn)]; }, HW = (...q) => W(...HP(...q)), HA = (...q) => A(...HP(...q));
  const bkv = lk.hoodBack ? Math.min(1, Math.max(0, (-Math.sin(p.th) - 0.55) / 0.35)) : 0, HB = lk.hoodBack || {}, hv = (k, d) => { const v = lk[k] ?? d; return bkv ? v + ((HB[k] ?? v) - v) * bkv : v; }, hoodF = hv('hoodF', 12.6), hoodS = hv('hoodS', 11.3), brimW = hv('brimW', 6), brimK = hv('brim', 4.5), archK = hv('arch', 0.5); /* seen from behind the hood can be given another shape (rounder), without changing how it looks from the front or the side */
  const hood = (a, t) => { const q = a * TAU, w0 = 0.8 - 0.22 * Math.cos(q), w = w0 + t * (Math.PI - w0), k = Math.cos(w), r = Math.sin(w), s = Math.sin(q) * r, o = Math.cos(q) * r, f = k * ct - o * st, z = k * st + o * ct, tip = Math.max(0, -f) ** 2 * Math.exp(-s * s * 3) * 1.1; const brim = Math.max(0, f) ** 2 * Math.max(0, z + 0.35) * Math.exp(-s * s * brimW) * brimK; return HW(1.5 * hs + (f * hoodF - tip + brim) * hs, s * hoodS * hs, hz + (z * 13 - tip * 0.9 - brim * archK) * hs); };
  R.sheet(hood, 32, 14, p.ghillie ? HOOD2 : HOOD, 12, { flip: 1, inner: VOID, amb: 0.08, mod: (a, t) => { const m = Math.min(a, 1 - a); return (t < 0.11 ? 0.22 : t < 0.24 ? -0.12 : 0) - (m < 0.03 && t < 0.75 ? 0.2 : 0) + Math.sin(m * 30 + t * 7) * 0.09 * Math.min(1, m * 8); } });
  R.limb(HA(2 * hs, 0, hz), HA(2.5 * hs, 0, hz), 9 * hs, 9 * hs, VOID, 13);
  if (p.ghillie) { // strips of vine sewn all over: they hang down whichever way he bends, and swing as he moves
    const hang = (a, b, n) => { const P = R.at(...a), l = 5 + (n * 7 % 5), q = Math.sin(p.walk + n) * p.stride * 1.6; R.limb([P[0], P[1], P[2] + 1.6], [P[0] + b + q, P[1] + l * 0.75, P[2] + 1.6], 1.5, 0.7, VINE.subarray(n % 2), 9); leaf(P, b + q * 0.5, n); };
    // a leaf: a short fat dab, lighter or darker by turns, so the whole back reads as foliage
    const leaf = (P, b, n) => { const k = n * 2.399, dx = Math.cos(k) * 2.6, dy = Math.sin(k) * 1.6 + 1.2; R.limb([P[0] + b * 0.4, P[1] + 1, P[2] + 2.2], [P[0] + b * 0.4 + dx, P[1] + 1 + dy, P[2] + 2.2], 2.1, 1.1, VINE.subarray(n % 3), 9); };
    for (let i = 0; i < 34; i++) { const a = (i * 0.618 + 0.1) % 1, t = 0.16 + 0.7 * ((i * 0.37) % 1); hang(hood(a, t), (i % 3 - 1) * 1.4, i); }
    for (let i = 0; i < 70; i++) { const q = Math.PI + ((i * 0.618) % 1 - 0.5) * (i % 3 ? 3.4 : 5.2), t = 0.12 + 0.86 * ((i * 0.29) % 1), w = Math.pow(t, 0.55), back = Math.max(0, -Math.cos(q)); hang(TW(Math.cos(q) * (5 + 8.5 * w) - back * t * t * drag * 4, Math.sin(q) * (5 + 12 * w), 45 - (13 + 13 * back) * t), (i % 3 - 1) * 1.6, i + 5); }
    for (let i = 0; i < 26; i++) { const P = R.at(...TW(-12.5 - (i % 3) * 1.6, -14 + 28 * ((i * 0.618) % 1), 27 + 13 * ((i * 0.37) % 1))); P[2] += 5; leaf(P, (i % 3 - 1) * 1.5, i + 2); if (i % 2) leaf([P[0] + 1.5, P[1] - 1.5, P[2]], 0, i + 9); } // over the bedroll and the pack as well
  }
  // a little of the lower face, only when he comes towards us
  const toward = Math.abs(Math.atan2(Math.sin(p.th - Math.PI / 2), Math.cos(p.th - Math.PI / 2)));
  if (p.skull) { R.limb(HA(2.5, 0, hz + 12), HA(8, 0, hz + 10.2), 3.5, 2.9, BONE, 13); R.limb(HA(8, 0, hz + 10), HA(14, 0, hz + 6.6), 2.6, 1.7, BONE, 13); for (const k of [-1, 1]) { R.limb(HA(7.4, k * 2.3, hz + 11.6), HA(7.6, k * 2.3, hz + 11.6), 1.1, 1.1, VOID, 14); const P = [HA(1.5, k * 3, hz + 13), HA(-1.5, k * 7.5, hz + 18), HA(-4, k * 10.5, hz + 23), HA(-5, k * 11, hz + 27)]; for (let i = 1; i < P.length; i++) R.limb(P[i - 1], P[i], 1.5 - i * 0.2, 1.3 - i * 0.2, BONE, 13); R.limb(P[1], HA(3.5, k * 10, hz + 21), 1.1, 0.7, BONE, 13); R.limb(P[2], HA(-9, k * 8.5, hz + 25), 1, 0.6, BONE, 13); } }
  if (toward < 0.3 && low < 0.3 && !p.dummy) { const c = T(11, 0, hz - 9); for (let j = 0; j < 3; j++) for (let i = -3; i <= 3; i++) if (Math.abs(i) + j < 5) R.dot(c[0] + i, c[1] + j, c[2] + 2, j === 0 ? SKIN[0] : j === 2 || Math.abs(i) > 2 ? SKIN[0] : SKIN[1], 13); }
  R.finish((x, y, b) => { const q = ((x - 2) / 14) ** 2 + ((y - 1) / 8.5) ** 2; return q < 0.85 + b * 0.35; });
  return R.show();
}
// ---------- the corrupted: a traveller the forest has grown into ----------
const FSKIN = ramp32(Sk[0], Sk[1], Sk[1], Sk[2], '#96a08c'), FRAG = ramp32(Rag[0], Rag[0], Rag[1], Rag[2]), FMOSS = ramp32(G[0], G[1], G[2], G[3], G[4]), BARK = ramp32(Bn[0], Bn[1], Bn[2], Bn[3]), COLD = shade32('#8fe3e6'), COLD2 = shade32('#3f7f86');
const FRAG1 = ramp32('#1a1d17', '#262a20', '#343828', '#454a34'), FRAG2 = ramp32('#1d1d20', '#2c2d30', '#3f4042', '#525250'), FPALE = ramp32('#4a4a42', '#77776a', '#98978a', '#b9b7a6');
const BONE = ramp32('#4b5249', '#7f8674', '#aeb29b', '#cfcfb6', '#dedcc4');
// Tall and starved, still on two legs, still in what is left of a travelling cloak; arms too long, branches for a crown.
// p: th, walk, stride, go, stepLen; rouse 0 standing dead still, head hanging - 1 hunting; wind 0-1 arm drawn back; strike 0-1 arm thrown forward; look; fall; flash
// Dying takes about two seconds: knees, then the head bows and drops off, an arm follows, and the rest topples and breaks up.
// Each part is carried by the trunk until its moment comes; after that it falls, bounces and rolls by itself. All in body space: forward, side, height.
const DIE = { knees: 0.4, head: 0.85, arm: 1.05, tip: 1.2, land: 1.6 }, part01 = (a, b, t) => { const q = Math.max(0, Math.min(1, (t - a) / (b - a))); return q * q * (3 - 2 * q); };
function hop(h, t) { const g = 430; let q = Math.sqrt(2 * h / g); if (t < q) return h - g * t * t / 2; t -= q; for (let k = 0; k < 3; k++) { q *= 0.42; if (t < 2 * q) return g * q * t - g * t * t / 2; t -= 2 * q; } return 0; }
function breakUp(die, m, zk, kind) {
  const hip = 32 * zk, pitch = t => 0.12 * part01(0, DIE.knees, t) + 0.42 * part01(DIE.knees, DIE.head, t) + 0.98 * Math.max(0, Math.min(1, (t - DIE.tip) / (DIE.land - DIE.tip))) ** 2;
  const trunk = (t, f, s, z) => {
    const kn = Math.min(1, t / DIE.knees) ** 2, tip = Math.max(0, Math.min(1, (t - DIE.tip) / (DIE.land - DIE.tip))) ** 2, a = pitch(t), dz = z - hip, pz = (hip + (19 - hip) * kn) * (1 - tip) + 7 * tip + hop(3, Math.max(0, t - DIE.knees)) * kn * (1 - tip) * 0.6;
    let F = f * Math.cos(a) + dz * Math.sin(a), S = s + m * dz * 0.12 * part01(DIE.knees, DIE.head, t); const y = m * 0.4 * tip, Z = pz + dz * Math.cos(a) - f * Math.sin(a); [F, S] = [F * Math.cos(y) - S * Math.sin(y), F * Math.sin(y) + S * Math.cos(y)];
    if (t > DIE.land && dz > 11 * zk) { const e = 1 - Math.exp(-6 * (t - DIE.land)); F += 6 * e; S += m * 5 * e; } return [F, S, Math.max(1.5, Z)]; };
  // when it comes loose, the point it turns about, how far it travels, final lean, final turn, height it rests at
  const loose = { head: [DIE.head, [3, 0, 61 * zk], [21, m * 11], TAU - [1.0, 0.7, 1.25][kind], m * 0.7, 6.5], armA: [DIE.arm, [1, -m * 14, 36 * zk], [5, -m * 15], 1.5, -m * 0.9, 2.5], armB: [DIE.land - 0.03, [1, m * 14, 36 * zk], [-3, m * 13], 1.62, m * 1.3, 2.5], log: [DIE.land - 0.05, [-9, -3, 56 * zk], [-9, -m * 17], 2.3, -m * 0.8, 3.5] };
  return (part, f, s, z) => {
    const q = loose[part]; if (!q || die < q[0]) return trunk(die, f, s, z);
    const [t0, c, go, lean, yaw, rest] = q, t = die - t0, e = 1 - Math.exp(-3.2 * t), at = trunk(t0, ...c), a0 = pitch(t0), a = a0 + (lean - a0) * e, y = yaw * e, df = f - c[0], ds = s - c[1], dz = z - c[2], F = df * Math.cos(a) + dz * Math.sin(a), Z = dz * Math.cos(a) - df * Math.sin(a);
    return [at[0] + go[0] * e + F * Math.cos(y) - ds * Math.sin(y), at[1] + go[1] * e + F * Math.sin(y) + ds * Math.cos(y), Math.max(1, rest + hop(Math.max(0, at[2] - rest), t) + Z)]; };
}
// thin legs that never straighten: two equal bones from a low hip, knees pushed forward and out, feet picked up high
function creepLegs(R, p, T, A, o) {
  const L = 18.5, hz = 32 - o.sink;
  for (const s of [-1, 1]) {
    const { f, r, lift } = footAt(p, s), up = lift * 1.7, F = [f, r + s * 1.5, 3 + up], dz = F[2] - hz, d = Math.min(2 * L - 0.5, Math.hypot(f, dz)), bend = Math.sqrt(L * L - d * d / 4), K = [f / 2 - dz / d * bend, s * 4.5 + (F[1] - s * 4.5) / 2 + s * (1.5 + bend * 0.5), (hz + F[2]) / 2 + f / d * bend];
    const hip = T(0, s * 4.5, 32), knee = A(...K), foot = A(...F);
    R.limb(hip, knee, 3.6 * o.fat, 2.4 * o.fat, o.rag, 1); R.limb(knee, knee, 2.9 * o.fat, 2.9 * o.fat, o.skin, 1); R.limb(knee, foot, 2.3 * o.fat, 1.6 * o.fat, o.skin, 1);
    R.limb(foot, A(f + 7, r + s * 3, 2 + up * 0.8), 2.1 * o.fat, 1.2 * o.fat, o.skin, 1); R.limb(foot, A(f - 3, r + s * 6, 1.5 + up * 0.5), 1.1, 0.6, BARK, 1);
  }
}
const lurchWalk = w => w + 0.3 * Math.sin(2 * w) + 0.2 * Math.sin(w); // each step snaps forward and then hangs, and one leg is quicker than the other
function drawOldFoe(R, p) { // the first creatures, kept for reference
  let part = ''; p = { ...p, walk: lurchWalk(p.walk) }; R.begin(); const kind = p.kind || 0, wide = [1, 1.3, 0.82][kind], fat = [1, 1.35, 0.85][kind], rag = [FRAG, FRAG1, FRAG2][kind], skin = [FSKIN, BARK, FPALE][kind], jolt = p.jolt || [0, 0], W0 = bodyFrame({ ...p, tall: 46 }), zk = [1.3, 1.14, 1.5][kind], die = p.die ?? -1, mir = p.side || 1, brk = die < 0 ? null : breakUp(die, mir, zk, kind), W = (f, s, z) => brk ? W0(...brk(part, f, s, z * zk)) : W0(f, s, z * zk), rs = p.rouse, sink = die >= 0 ? 0 : 3 + 4 * p.stride + 3 * rs, S1 = -Math.cos(p.walk) * p.stride, C1 = Math.abs(Math.sin(p.walk)) * p.stride, bob = C1 * 2 - sink, bend = [0, 5, -1][kind] + (p.lurch || 0) + rs * 3 + p.strike * 10 - p.wind * 6, roll = S1 * 5;
  const M = (f, s, z) => { const k = Math.max(0, (z - 26) / 36); return W(f + (bend + jolt[0]) * k, s * wide + (roll + jolt[1]) * k, z + bob - Math.abs(bend) * 0.25 * k); }, T = (f, s, z) => R.at(...M(f, s, z)), A = (f, s, z) => R.at(...W(f, s, z));
  // long thin legs, torn trousers, bare feet turning to root
  if (brk) { // the knees hit the ground, the feet slide back; when the trunk goes over, the legs come away from it
    const k = Math.min(1, die / DIE.knees) ** 2, e = 1 - Math.exp(-5 * Math.max(0, die - DIE.land + 0.05)), mix = (a, b, q) => a.map((v, i) => v + (b[i] - v) * q);
    for (const s of [-1, 1]) {
      const { f, r } = footAt(p, s), H = mix(brk('', 0, s * 4.5, 32 * zk), [s * mir * 3 - 3, s * 13, 3.5], e), K = mix(mix([f * 0.5 + 2.5, r + s, 18 * zk], [8, s * 6.5, 3.5], k), [s * mir * 7 - 6, s * 23, 3], e), F = mix(mix([f, r + s * 1.5, 3], [-9, s * 7, 2.5], k), [s * mir * 4 - 17, s * 19, 2], e), hip = R.at(...W0(...H)), knee = R.at(...W0(...K)), foot = R.at(...W0(...F));
      R.limb(hip, knee, 3.8 * fat, 2.9 * fat, rag, 1); R.limb(knee, foot, 2.5 * fat, 1.9 * fat, skin, 1); R.limb(foot, R.at(...W0(F[0] - 5 * k + 6 * (1 - k), F[1] + s * 2.5, 2)), 2.3 * fat, 1.5 * fat, skin, 1);
    }
  } else creepLegs(R, p, T, A, { fat, rag, skin, sink });
  // starved body: narrow waist, wide shoulders, ribs
  R.limb(T(0, 0, 31), T(0, 0, 40), 6 * fat, 5.6 * fat, rag, 2); R.limb(T(1, -4, 48), T(1, 4, 48), 7.2 * fat, 7.2 * fat, skin, 2); R.limb(T(0, -10, 52), T(0, 10, 52), 4.6 * fat, 4.6 * fat, kind === 2 ? skin : rag, 2);
  if (kind !== 1) for (let i = 0; i < 4; i++) for (const s of [-1, 1]) R.line(T(8, s * 1, 51 - i * 3.4), T(5, s * 6.5, 49 - i * 3.4), i % 2 ? c32.b0 : FSKIN[0], 2, 4, 1);
  // what is left of the cloak: hangs from the shoulders in strips, open in front
  const drift = Math.sin(p.walk * 1 + 1) * p.stride * 2;
  R.sheet((a, t) => {
    const q = Math.PI + (a - 0.5) * 2 * (Math.PI - 0.75 - 0.35 * t), back = Math.max(0, -Math.cos(q)), strip = Math.pow(Math.abs(Math.sin(a * 24)), 0.6) * [11, 6, 15][kind] + Math.sin(a * 57) * 3, w = Math.pow(t, 0.5), len = [20, 27, 13][kind] + [14, 9, 26][kind] * back - strip * t;
    return M(Math.cos(q) * (4 + 6 * w) - back * t * (2 + p.stride * 5) + drift * t * back, Math.sin(q) * (5 + 10 * w - 3 * t), 56 - len * t);
  }, 48, 8, rag, 3, { flip: -1, inner: VOID, amb: 0.1, mod: (a, t) => Math.sin(a * 48) * 0.13 * t });
  R.limb(T(-3, 9, 54), T(1, 12, 53), 4.6, 3.8, FMOSS, 4); R.limb(T(-5, 3, 55), T(-4, 6, 56), 3.2, 3, FMOSS.subarray(1), 4); for (const [f, s, z, q] of [[-3, 13, 53, 2], [1, 14, 51, 1.6]]) R.limb(T(f, s, z), T(f, s, z + 1), q, q, LEATH, 5);
  if (kind === 1) { // a hump of moss and fungus, with a broken trunk leaning out of it
    R.limb(T(-7, -4, 50), T(-7, 5, 51), 8, 7, FMOSS, 4); R.limb(T(-10, 0, 45), T(-10, 2, 45), 6, 6, FMOSS.subarray(1), 4);
    part = 'log'; R.limb(T(-9, -3, 54), T(-17, -8, 70), 3.4, 2.5, BARK.subarray(1), 5); R.limb(T(-15, -7, 66), T(-13, -14, 76), 1.4, 0.7, BARK.subarray(1), 5); R.limb(T(-17, -8, 70), T(-22, -5, 77), 1.8, 0.8, BARK.subarray(1), 5); part = '';
    for (const [f, s, z, q] of [[-10, 7, 54, 2.6], [-6, 9, 55, 2], [-13, 5, 49, 2.2], [-3, -9, 55, 2]]) { R.limb(T(f, s, z), T(f, s, z + 3), 1, 1, BONE, 5); R.limb(T(f, s, z + 3), T(f, s, z + 3.4), q, q, LEATH.subarray(1), 5); }
  }
  // arms down to the knees: left pale skin, right gone to bark, long fingers on both
  for (const s of [-1, 1]) {
    part = s === mir ? 'armB' : 'armA'; const main = s === (p.side || 1), w = main ? p.wind : p.wind * 0.4, k = main ? p.strike : p.strike * 0.2, sh = [0, s * 12, 51], rest = [2 + rs * 15 - S1 * s * 5, s * (15 - rs * 1), [22, 19, 15][kind] + rs * [21, 15, 25][kind] + s * rs * 4 + (s < 0 ? Math.abs(p.tic || 0) * 8 : 0)], back = [-9, s * 21, 68], hit = [32, s * -6, 24], hand = rest.map((v, i) => (v + (back[i] - v) * w) * (1 - k) + hit[i] * k), el = [(sh[0] + hand[0]) / 2 - 4, (sh[1] + hand[1]) / 2 + s * 4, (sh[2] + hand[2]) / 2 + 1];
    const ramp = kind === 1 || (s > 0 && !kind) ? BARK.subarray(1) : skin, q = (s > 0 ? 1.2 : 0.95) * [1, 1.55, 0.9][kind], reach = [8, 6, 12][kind]; R.limb(T(...sh), T(...el), 3 * q, 2.3 * q, ramp, 6); R.limb(T(...el), T(...hand), 2.3 * q, 1.9 * q, ramp, 6);
    const dx = hand[0] - el[0], dy = hand[1] - el[1], dz = hand[2] - el[2], l = Math.hypot(dx, dy, dz) || 1, open = 4 + 4 * Math.max(rs, p.wind); for (const o of [-1, -0.35, 0.35, 1]) R.limb(T(...hand), T(hand[0] + dx / l * reach + (s * o < 0 ? 1 : 0), hand[1] + dy / l * reach + o * open * 0.8, hand[2] + dz / l * 7 - 1), 1.2 * fat, 0.5 * fat, kind === 1 || (s > 0 && !kind) ? WOODR.subarray(1) : BONE, 7);
  }
  // branches: a crown out of the skull, a few through the shoulders
  part = 'head'; const hang = 1 - rs, hf = 3 + hang * 4, hz = 63 - hang * 5 - Math.abs(p.tic || 0) * 2.5, turn = (p.look || 0) * 3 + (p.tic || 0) * 6;
  if (kind === 0) for (const s of [-1, 1]) for (const [a, b, c] of CROWN) { const g = ([f, r2, z]) => T(hf + f - hang * z * 0.1, turn + s * r2, hz + z); R.limb(g(a), g(b), c, c * 0.55, WOODR.subarray(0, 4), 5); }
  part = 'log'; if (kind === 0) R.limb(T(-3, 10, 54), T(-10, 19, 68), 1.7, 0.8, WOODR.subarray(0, 4), 5); if (kind === 0) R.limb(T(-7, 15, 62), T(-15, 15, 70), 1.1, 0.6, WOODR.subarray(0, 4), 5);
  part = 'head';
  // skull: pale face turned up to the light, black sockets, cold eyes, a mouth split too wide
  if (die < DIE.head) R.limb(T(1, 0, 54), T(hf - 1, turn * 0.6, hz - 5), 3 * fat, 3 * fat, skin, 8); const jaw = p.wind * 3 + p.strike * 3;
  if (kind === 1) { // no face left: a rotten hood with roots hanging out of it
    R.limb(T(hf - 3, turn, hz + 1), T(hf + 1, turn, hz), 8.8, 8.2, rag, 9); R.limb(T(hf - 5, turn, hz + 5), T(hf - 10, turn, hz + 3), 5, 1.6, rag, 9);
    for (const [o, l] of [[-4, 9], [-2, 13 + jaw], [0, 11], [2, 14 + jaw], [4, 8]]) R.limb(T(hf + 5, turn + o, hz - 4), T(hf + 7 + Math.sin(p.walk + o) * p.stride, turn + o * 1.3, hz - 4 - l), 1.5, 0.6, WOODR.subarray(0, 4), 9);
  } else if (kind === 2) { // a long split mask of pale wood, and thin branches falling past it like wet hair
    R.limb(T(hf - 1, turn, hz + 5), T(hf + 2, turn, hz - 3), 6, 5.4, BONE, 9); R.limb(T(hf + 2, turn, hz - 4), T(hf + 5, turn, hz - 13 - jaw), 5, 2.4, BONE, 9);
    for (const s of [-1, 1]) for (const [f, o, l, w] of [[0, 5, 15, 9], [-4, 6, 22, 13], [-7, 3, 25, 7], [3, 4, 9, 9]]) { const m = T(hf + f - 1, turn + s * w * 0.8, hz + 9 - o * 0.2); R.limb(T(hf - 1 + f * 0.4, turn + s * 2, hz + 9), m, 1.5, 1.2, WOODR.subarray(0, 4), 5); R.limb(m, T(hf + f - 2, turn + s * (w + 1 + Math.sin(p.walk + f) * p.stride), hz + 8 - l), 1.2, 0.5, WOODR.subarray(0, 4), 5); }
  } else { R.limb(T(hf - 1, turn, hz + 1), T(hf + 1, turn, hz), 7.2, 6.9, BONE, 9); R.limb(T(hf + 5, turn, hz - 6 - jaw), T(hf + 5, turn, hz - 5), 4, 4.6, BONE, 9); }
  const mark = (f, s, z, col, w, h, id) => { const e = T(hf + f, turn + s, hz + z), x = Math.floor(e[0] - w / 2 + 0.5), y = Math.floor(e[1] - h / 2 + 0.5); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (R.id[(y + j) * R.w + x + i] >= 9) R.dot(x + i, y + j, e[2] + (id === 10 ? 4.2 : 3), col, id); return e; }; const eyes = [];
  const cry = Math.max(p.wind, p.strike); if (kind === 1) for (let i = -4; i <= 4; i++) mark(5.5, i, 0.5, INK, 1, 7 - Math.abs(i), 9);
  if (kind === 2) { for (let i = 0; i < 9; i++) mark(5 + i * 0.3, Math.sin(i * 2) * 0.6, 6 - i * 2.2, INK, 1, 2, 9); if (!brk) for (const s of [-1, 1]) R.dot(...(e => [e[0] | 0, e[1] | 0, e[2] + 3])(T(7, s * 2, 46)), rs > 0.3 ? COLD : COLD2, 2); }
  if (kind === 0) for (let i = -2; i <= 2; i++) mark(8.2, i * 1.5, -5.5 - cry * 1.5, INK, 1, 2 + Math.round(cry * 2), 9);
  for (const s of [-1, 1]) { if (kind !== 1) mark(4.6, s * 3.5, 1.2, INK, kind ? 3 : 5, kind ? 6 : 5, 9); if (p.fall > 0.6 || die > 1.35) continue; const e = mark(5, s * 3.5, 1, rs > 0.3 ? COLD : COLD2, rs > 0.3 ? 2 : 1, rs > 0.3 ? 2 : 1, 10); eyes.push([Math.floor(e[0]), Math.floor(e[1])]); }
  if (kind === 0) R.line(T(hf - 3, turn + 2, hz + 8), T(hf + 4, turn + 5, hz + 5), BONE[0], 9, 2, 1);
  R.eyes = eyes.filter(([x, y]) => R.id[y * R.w + x] === 10).map(([x, y]) => [x - R.ox, y - R.oy]);
  const low = brk ? part01(DIE.tip, DIE.land + 0.2, die) : 0, sx = 2 + Math.cos(p.th) * 12 * low, sy = 1 + Math.sin(p.th) * 9 * low; R.finish((x, y, b) => ((x - sx) / (17 + 12 * low)) ** 2 + ((y - sy) / (10 + 9 * low)) ** 2 < 0.85 + b * 0.35);
  if (p.flash) for (let i = 0; i < R.px.length; i++) if (R.id[i]) R.px[i] = c32.cream; return R.show();
}
const CROWN = [[[-1, 4, 5], [-4, 10, 15], 1.9], [[-4, 10, 15], [-3, 9, 27], 1.4], [[-4, 10, 15], [-9, 18, 20], 1.3], [[-3, 9, 21], [2, 14, 28], 1], [[-3, 2, 6], [-9, 5, 17], 1.4], [[-7, 14, 18], [-6, 19, 27], 0.9]];
// ---------- wolves ----------
const MANE = ramp32('#07080a', '#0e1014', '#171a21', '#232833', '#363d4a', '#56606f', '#7a8593'), FUR = ramp32('#0f1114', '#1c1f24', '#2b2f36', '#3e444c', '#59616a', '#737c84'), MUZZLE = ramp32('#1f1f20', '#3a3937', '#57544e', '#777268', '#938d80'), EARIN = ramp32('#17161a', '#242126', '#302b2f');
const RIB = ramp32('#07080a', '#0d0f13', '#161a20'), WOLF = ramp32('#0b0d10', '#14171c', '#1f242b', '#2d333b', '#414952', '#5b646d');
const GPALE = ramp32('#3a3c38', '#66685f', '#8d8e82', '#b3b2a3', '#c9c7b6'), GBLACK = ramp32('#0e0e10', '#17171a', '#222226', '#303034'), GANT = ramp32('#3a352b', '#5d5646', '#857c66', '#a89f86'), GFLESH = ramp32('#34352f', '#55574b', '#74755f', '#8f8e78');
const GSACK = ramp32('#3a3226', '#5c4f3a', '#7d6c4e', '#9a8762'), GAPRON = ramp32('#2a2822', '#454136', '#5f5a48', '#787360'), ROPE = ramp32('#3b3122', '#5e4f36', '#84704c'), RUST = ramp32('#2a1c16', '#4a2d20', '#6b3f2a', '#7e5a40');
// The three corrupted ones. p.kind 0 = the Stag Widow, 1 = the Sack Man, 2 = the Hollow
// arms spread slowly out and up, one a little more than the other, fingers wide: something that has forgotten what arms are for
function stretchArm(hand, el, sh, s, q, w) { if (!q) return; q *= s < 0 ? 1 : 0.8; const g = [2 + Math.sin(w + s) * 1.5, s * 27, sh[2] + (s < 0 ? 9 : 3)], e = [0, s * 19, sh[2] + 4]; for (let i = 0; i < 3; i++) { hand[i] += (g[i] - hand[i]) * q; el[i] += (e[i] - el[i]) * q; } }
function drawFoe(R, p) {
  p = { go: [1, 0], stepLen: 16, rouse: 0, wind: 0, strike: 0, tic: 0, lurch: 0, look: 0, ...p }; p.walk = lurchWalk(p.walk); R.begin(); let part = '';
  const k = [1, 2, 0][p.kind || 0], zk = [1.42, 1.5, 1.25][k] * (p.tpose ? 1.3 : 1), W0 = bodyFrame({ ...p, tall: 46 }), die = p.die ?? -1, mir = p.side || 1, brk = die < 0 ? null : breakUp(die, mir, zk, p.kind || 0), jolt = p.jolt || [0, 0], eyes = [], W = (f, s, z) => brk ? W0(...brk(part, f, s, z * zk)) : W0(f, s, z * zk), sink = brk || p.tpose ? 0 : 3 + 4 * p.stride, S1 = -Math.cos(p.walk) * p.stride, C1 = Math.abs(Math.sin(p.walk)) * p.stride, bend = ([17, 1, 5][k] + p.lurch + p.strike * 8 - p.wind * 5) * (brk ? 0.35 : p.tpose ? 0 : 1), roll = S1 * 5, bob = C1 * 2 - sink, tic = p.tic, rs = p.rouse;
  const M = (f, s, z) => { const q = Math.max(0, (z - 26) / 36); return W(f + (bend * (k ? 1 : 1 + q * 0.7) + jolt[0]) * q, s + (roll + jolt[1]) * q, z + bob - Math.abs(bend) * (k ? 0.25 : 0.5) * q * q); }, T = (f, s, z) => R.at(...M(f, s, z)), A = (f, s, z) => R.at(...W(f, s, z));
  const skin = [GPALE, GANT, GFLESH][k], rag = [FRAG2, GBLACK, FRAG1][k], spot = (f, s, z, col, w, h, id = 12) => { if (id === 13 && (p.fall > 0.6 || die > 1.35)) return; const e = T(f, s, z); if (id === 13) eyes.push([Math.floor(e[0]), Math.floor(e[1])]); const x = Math.floor(e[0] - w / 2 + 0.5), y = Math.floor(e[1] - h / 2 + 0.5); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (R.id[(y + j) * R.w + x + i] >= 9) R.dot(x + i, y + j, e[2] + 4, col, id); };
  const fat = [0.8, 0.85, 1.05][k], lrag = k === 0 ? skin : rag;
  if (brk) { // the knees hit the ground, the feet slide back; when the trunk goes over, the legs come away from it
    const kn = Math.min(1, die / DIE.knees) ** 2, e = 1 - Math.exp(-5 * Math.max(0, die - DIE.land + 0.05)), mix = (a, b, q) => a.map((v, i) => v + (b[i] - v) * q);
    for (const s of [-1, 1]) { const { f, r } = footAt(p, s), H = mix(brk('', 0, s * 4.5, 32 * zk), [s * mir * 3 - 3, s * 13, 3.5], e), K = mix(mix([f * 0.5 + 2.5, r + s, 18 * zk], [8, s * 6.5, 3.5], kn), [s * mir * 7 - 6, s * 23, 3], e), F = mix(mix([f, r + s * 1.5, 3], [-9, s * 7, 2.5], kn), [s * mir * 4 - 17, s * 19, 2], e), hip = R.at(...W0(...H)), knee = R.at(...W0(...K)), foot = R.at(...W0(...F));
      R.limb(hip, knee, 3.6 * fat, 2.6 * fat, lrag, 1); R.limb(knee, foot, 2.3 * fat, 1.7 * fat, skin, 1); R.limb(foot, R.at(...W0(F[0] - 5 * kn + 6 * (1 - kn), F[1] + s * 2.5, 2)), 2.1 * fat, 1.3 * fat, skin, 1); }
  } else creepLegs(R, p, T, A, { fat, rag: lrag, skin, sink });
  const fingers = (el, hand, n, len, open, ramp) => { const d = hand.map((v, i) => v - el[i]), l = Math.hypot(...d) || 1; for (let i = 0; i < n; i++) { const o = n > 1 ? i / (n - 1) * 2 - 1 : 0; R.limb(T(...hand), T(hand[0] + d[0] / l * len, hand[1] + d[1] / l * len + o * open, hand[2] + d[2] / l * len), 1.1, 0.4, ramp, 7); } };
  if (k === 0) { // THE HOLLOW: bent double, hands on the ground, a smooth head with a hole for a face
    R.limb(T(0, -4, 30), T(0, 4, 30), 5, 5, FRAG2, 2); R.limb(T(0, 0, 31), T(0, 0, 42), 4.6, 4, skin, 2); R.limb(T(0, -3.5, 48), T(0, 3.5, 48), 6, 6, skin, 2); R.limb(T(0, -9, 52), T(0, 9, 52), 3.6, 3.6, skin, 2);
    for (let i = 0; i < 8; i++) R.limb(T(-5.2, 0, 33 + i * 2.7), T(-5.4, 0, 33.5 + i * 2.7), 1.7, 1.7, BONE.subarray(1), 3); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) R.line(T(-3, s * 2, 52 - i * 3), T(2, s * 7.5, 49 - i * 3), GPALE[0], 2, 4, 1);
    for (const s of [-1, 1]) { part = s === mir ? 'armB' : 'armA'; const sh = [0, s * 10, 52], reach = Math.max(0, S1 * s) * 9, hand = [13 + reach + p.strike * 14 + (s < 0 ? tic * 3 : 0), s * 13, (4 + Math.max(0, -S1 * s) * 5 + p.strike * 18 + rs * 3) / zk], el = [-4 + reach * 0.4, s * 17, 27 / zk + hand[2] * 0.5 + 10]; stretchArm(hand, el, sh, s, p.stretch, p.walk); if (p.tpose) { hand[0] = 0; hand[1] = s * 29; hand[2] = 50; el[0] = 0; el[1] = s * 20; el[2] = 51; } R.limb(T(...sh), T(...el), 2.5, 1.9, skin, 6); R.limb(T(...el), T(...hand), 1.9, 1.5, skin, 6); fingers([hand[0] - 4, hand[1], hand[2] + 0.5], hand, 4, 11, 5, BONE); }
    part = 'head'; const turn = p.look * 3 + tic * 7 - 3, hf = 9, hz = 56 - Math.abs(tic) * 2; R.limb(T(0, 0, 53), T(hf - 3, turn * 0.6, hz), 2.2, 2.2, skin, 8); R.limb(T(hf - 4, turn, hz + 3), T(hf + 3, turn, hz + 1), 6.2, 6.6, GPALE.subarray(1), 9); R.limb(T(hf + 3, turn, hz + 1), T(hf + 7, turn, hz - 5), 5, 3.4, GPALE.subarray(1), 9);
    for (let i = -2; i <= 2; i++) spot(hf + 8.5, turn + i * 1.1, hz - 1.5 - p.strike * 1.5, INK, 1, 7 - 2 * Math.abs(i) + Math.round(p.strike * 2)); spot(hf + 8.6, turn, hz - 1.5, rs > 0.3 ? COLD : COLD2, 1, rs > 0.3 ? 2 : 1, 13); // the hole, and something far down in it
  } else if (k === 1) { // THE STAG WIDOW: a deer skull and antlers over a long black shroud, hands folded up like a mantis
    R.limb(T(0, 0, 31), T(0, 0, 42), 5, 4.4, rag, 2); R.limb(T(1, -3.5, 48), T(1, 3.5, 48), 6, 6, rag, 2); R.limb(T(0, -10, 52), T(0, 10, 52), 3.8, 3.8, rag, 2);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) R.line(T(7, s * 0.8, 51 - i * 3), T(4.5, s * 6, 49.5 - i * 3), BONE[2], 2, 5, 1); R.line(T(7.5, 0, 52), T(7.5, 0, 38), BONE[1], 2, 5, 1);
    const drift = Math.sin(p.walk + 1) * p.stride * 2; R.sheet((a, t) => { const q = Math.PI + (a - 0.5) * 2 * (Math.PI - 0.6 - 0.3 * t), back = Math.max(0, -Math.cos(q)), strip = Math.pow(Math.abs(Math.sin(a * 22)), 0.6) * 9 + Math.sin(a * 57) * 3, w = Math.pow(t, 0.5), len = 34 + 14 * back - strip * t; return M(Math.cos(q) * (4 + 7 * w) - back * t * (3 + p.stride * 6) + drift * t * back, Math.sin(q) * (5 + 11 * w - 3 * t), 56 - len * t); }, 48, 9, rag, 3, { flip: -1, inner: VOID, amb: 0.1, mod: (a, t) => Math.sin(a * 44) * 0.14 * t });
    for (const s of [-1, 1]) { part = s === mir ? 'armB' : 'armA'; const sh = [0, s * 11, 52], w = p.wind, st = p.strike, hand = [9 + st * 22 - w * 6 + (s < 0 ? tic * 2 : 0), s * (4.5 + w * 8), 47 - st * 14 + w * 8 + Math.sin(p.walk * 2 + s) * p.stride], el = [4 + st * 8, s * 14.5, 37 - (s < 0 ? Math.abs(tic) * 3 : 0)]; stretchArm(hand, el, sh, s, p.stretch, p.walk); if (p.tpose) { hand[0] = 0; hand[1] = s * 29; hand[2] = 50; el[0] = 0; el[1] = s * 20; el[2] = 51; } R.limb(T(...sh), T(...el), 2.3, 1.7, skin, 6); R.limb(T(...el), T(...hand), 1.7, 1.3, skin, 6); fingers([hand[0] - 1, hand[1], hand[2] + 5 - st * 5], hand, 4, 9, 2.5, BONE); }
    part = 'head'; const turn = p.look * 3 + tic * 6, hz = 63 - Math.abs(tic) * 2, g = (f, s, z) => T(4 + f, turn + s, hz + z); R.limb(T(1, 0, 54), g(-1, 0, -3), 2.4, 2.2, BONE.subarray(1), 8);
    R.limb(g(-2, 0, 1), g(2, 0, 0), 4.8, 4.3, BONE.subarray(1), 9); R.limb(g(3, 0, -1), g(13, 0, -8 - p.strike * 2), 3.5, 1.9, BONE.subarray(1), 9); R.limb(g(11, 0, -10 - p.strike * 4 - p.wind * 3), g(4, 0, -6), 1.3, 1.6, BONE, 9); // long muzzle, and a jaw that hangs
    for (const s of [-1, 1]) { const P = [[-1, 3, 3], [-4, 8, 12], [-3, 14, 20], [1, 17, 27]]; for (let i = 1; i < P.length; i++) R.limb(g(P[i - 1][0], s * P[i - 1][1], P[i - 1][2]), g(P[i][0], s * P[i][1], P[i][2]), 1.9 - i * 0.35, 1.5 - i * 0.35, GANT, 11); for (const [a, b] of [[[-4, 8, 12], [3, 9, 19]], [[-3, 14, 20], [4, 13, 26]], [[-3.5, 11, 16], [-8, 14, 22]], [[1, 17, 27], [-3, 20, 31]]]) R.limb(g(a[0], s * a[1], a[2]), g(b[0], s * b[1], b[2]), 1.2, 0.5, GANT, 11); spot(4 + 3.5, turn + s * 3.2, hz + 0.5, INK, 3, 4); spot(4 + 3.8, turn + s * 3.2, hz + 0.3, rs > 0.3 ? COLD : COLD2, 1, rs > 0.3 ? 2 : 1, 13); }
  } else { // THE SACK MAN: a sack tied over the head, the cut rope still trailing, one arm too long with a hook on it
    R.limb(T(1.5, 0, 32), T(2, 0, 43), 6.6, 6.2, GAPRON, 2); R.limb(T(1, -4, 48), T(1, 4, 48), 6.8, 6.8, skin, 2); R.limb(T(0, -10.5, 52), T(0, 10.5, 52), 4.2, 4.2, skin, 2); for (const [f, s, z, q] of p.tpose && p.coat ? [] : [[7.5, -2, 38, 2.4], [8, 2.5, 43, 1.8], [7, 1, 34, 1.5]]) R.limb(T(f - 1.5, s, z), T(f - 1.5, s + 1, z - 1), q, q, FRAG1, 3);
    if (!(p.tpose && p.coat)) R.sheet((a, t) => { const q = a * TAU; return M(Math.cos(q) * (6 + 3 * t), Math.sin(q) * (6.5 + 3.5 * t), 33 - (10 + Math.sin(a * 40) * 3 + Math.sin(a * 13) * 2) * t); }, 24, 4, rag, 3, { flip: -1, inner: VOID });
    part = 'head'; const tilt = p.tpose ? p.look * 3 : 6 + p.look * 3 + tic * 6, hf = p.tpose ? 1 : 4, hz = 60 - Math.abs(tic) * 2; R.limb(T(1, 1, 54), T(2.5, tilt * 0.5, 56.5), 3.6, 3.6, ROPE, 8); R.limb(T(hf - 1, tilt, hz + 2.5), T(hf + 1.5, tilt + 1, hz), 7.4, 6.8, GSACK, 9); for (const s of [-1, 1]) R.limb(T(hf - 1, tilt + s * 5.5, hz + 7), T(hf - 3, tilt + s * 9.5, hz + 10.5), 2.2, 0.7, GSACK, 9);
    spot(hf + 6.5, tilt - 2.6, hz + 1.5, INK, 3, 3); spot(hf + 6.5, tilt + 3.4, hz + 0.6, INK, 2, 2); spot(hf + 6.6, tilt - 2.6, hz + 1.5, rs > 0.3 ? COLD : COLD2, 1, 1, 13); spot(hf + 6.6, tilt + 3.4, hz + 0.6, rs > 0.3 ? COLD : COLD2, 1, 1, 13); for (let i = -2; i <= 2; i++) { spot(hf + 6.8, tilt + 0.6 + i * 1.3, hz - 3.6 - (i % 2 ? 0.5 : 0) - p.strike, INK, 1, 1 + Math.round(p.strike * 2)); if (i % 2) spot(hf + 6.8, tilt + 0.6 + i * 1.3, hz - 2.6, GSACK[0], 1, 3); }
    part = 'log'; const sway = Math.sin(p.walk) * p.stride * 3; let prev = T(-3, 1, 55); for (const q of [M(-8, 2, 34), W(-15, 3 + sway, 4 / zk), W(-27, 1 - sway, 2 / zk), W(-36, 3 + sway * 0.5, 1.5 / zk)]) { const n = R.at(...q); R.limb(prev, n, 1.3, 1.2, ROPE, 5); prev = n; }
    for (const s of [-1, 1]) { part = s === mir ? 'armB' : 'armA'; const long = s > 0, sh = [0, s * 12, 52], st = long ? p.strike : 0, w = long ? p.wind : 0, hand = long ? [6 - S1 * 4 + st * 24 - w * 8, 16 - st * 8, 9 + st * 22 + w * 34] : [5 + S1 * 4 + tic * 3, -13, 30 + Math.abs(tic) * 7], el = [(sh[0] + hand[0]) / 2 - 5, (sh[1] + hand[1]) / 2 + s * 4, (sh[2] + hand[2]) / 2 + (long ? 3 : 0)]; stretchArm(hand, el, sh, s, p.stretch, p.walk); if (p.tpose) { hand[0] = 0; hand[1] = s * 29; hand[2] = 50; el[0] = 0; el[1] = s * 20; el[2] = 51; } R.limb(T(...sh), T(...el), 3.1, 2.4, skin, 6); R.limb(T(...el), T(...hand), 2.4, long ? 2.2 : 1.8, skin, 6);
      if (!long) { fingers(el, hand, 4, 5, 3, skin.subarray(1)); continue; } const H = (f, s2, z) => T(hand[0] + f, hand[1] + s2, hand[2] + z); R.limb(H(-2, 0, 1), H(9, 0.5, -3), 1.3, 1.3, WOODR.subarray(1), 15); let a = H(9, 0.5, -3); for (const q of [[15, -1, -1], [19, -5, 0], [19, -10, -1], [16, -14, -2]]) { const b = H(...q); R.limb(a, b, 1.5, 1.1, RUST.subarray(1), 16); a = b; } }
    if (p.tpose && p.coat) { part = 'body'; R.limb(T(0, 0, 15), T(0, 0, 40), 10.5, 8.4, SCOAT, 7); R.limb(T(0, -4, 14), T(0, 4, 14), 9.5, 9.5, SCOAT.subarray(1), 7); R.limb(T(0, -5, 47), T(0, 5, 47), 7.4, 7.4, SCOAT, 7); R.limb(T(0, -8, 33.5), T(0, 8, 33.5), 1.6, 1.6, ROPE, 8); for (const s2 of [-1, 1]) { R.limb(T(0, s2 * 9, 52), T(0, s2 * 25, 50.6), 4.2, 3.5, SCOAT, 7); R.limb(T(5, s2 * 5, 14), T(6, s2 * 7, 8), 3.4, 1, SCOAT, 7); R.limb(T(-5, s2 * 5, 14), T(-6, s2 * 6, 7), 3.4, 1, SCOAT, 7); }
      part = 'head'; const hx = hf - 3.5, hy = tilt; R.limb(T(hx, hy - 7.5, hz + 7), T(hx, hy + 7.5, hz + 7), 4.8, 4.8, SHAT, 10); R.limb(T(hx - 1, hy - 1, hz + 8), T(hx - 1, hy + 1, hz + 12), 4.6, 3.8, SHAT.subarray(1), 11); R.limb(T(hx - 1, hy - 1.5, hz + 9), T(hx - 1, hy + 1.5, hz + 9), 4.7, 4.7, SBAND, 11); }
  }
  part = ''; R.eyes = eyes.filter(([x, y]) => R.id[y * R.w + x] === 13).map(([x, y]) => [x - R.ox, y - R.oy]);
  const low = brk ? part01(DIE.tip, DIE.land + 0.2, die) : 0, sx = 2 + Math.cos(p.th) * (12 * low + (k ? 0 : 8)), sy = 1 + Math.sin(p.th) * (9 * low + (k ? 0 : 6)); R.finish((x, y, b) => ((x - sx) / ((k ? 16 : 22) + 12 * low)) ** 2 + ((y - sy) / ((k ? 10 : 13) + 9 * low)) ** 2 < 0.85 + b * 0.35);
  if (p.flash) for (let i = 0; i < R.px.length; i++) if (R.id[i]) R.px[i] = c32.cream; return R.show();
}
// p: th, walk, stride, rouse 0-1 (head up), strike 0-1 (the lunge), wind, sleep 0-1 (curled on the ground), fall, flash
function drawWolf(R, p) {
  R.begin(); const co = Math.cos(p.th), si = Math.sin(p.th), lie = Math.max(p.sleep || 0, p.fall || 0), up = 1 - lie, lunge = p.strike * 5 - p.wind * 3, bob = Math.abs(Math.sin(p.walk)) * p.stride * 1.2;
  const die = p.die ?? -1, front = part01(0, 0.28, die), hind = part01(0.2, 0.55, die), roll = part01(0.5, 0.88, die) * 1.35 * (co < 0 ? -1 : 1), kick = die > 0.8 ? Math.sin(die * 24) * Math.exp(-(die - 0.8) * 2.4) * 4 : 0, nap = p.sleep || 0, zb = 5.5 + 13.5 * up + bob + nap * (1 + (p.breath || 0) * 0.55);
  const W = (f, s, z) => { if (die >= 0) { const u = Math.max(0, Math.min(1, (f + 10) / 20)), dz = z - zb, sink = (zb - 5.5) * (front * u + hind * (1 - u)), s0 = s; s = s0 * Math.cos(roll) - dz * Math.sin(roll); z = Math.max(1.2, zb - sink + s0 * Math.sin(roll) + dz * Math.cos(roll)); f += front * 6; }
    if (nap > 0.01) { const k = 0.074 * nap, a = f * k, F = Math.sin(a) / k - s * Math.sin(a); s = (1 - Math.cos(a)) / k + s * Math.cos(a) - 9 * nap; f = F; } return R.at(f * co - s * si, f * si + s * co, z); };
  for (const [f0, s, ph] of [[9, 5.6, 0], [9, -5.6, Math.PI], [-15, 4.8, Math.PI], [-15, -4.8, 0]]) { // opposite corners step together
    const a = p.walk + ph, sw = Math.sin(a) * p.stride * 6 * up, lift = Math.max(0, Math.cos(a)) * p.stride * 3.5 * up;
    const hip = W(f0 + lunge * 0.5, s, zb), knee = W(f0 + sw * 0.4 + (f0 < 0 ? -2 : 1) + lie * (f0 > 0 ? 5 : -4), (s + lie * 2 * Math.sign(s)) * (1 - nap) + (8 + s * 0.3) * nap, zb * 0.5 + lift), foot = W(f0 + sw + lie * (f0 > 0 ? 9 : -2) + (f0 > 0 ? front : -hind) * 5 + kick * (s > 0 ? 1 : -0.7), s * (1 + lie * 0.6) * (1 - nap) + (11 + s * 0.3) * nap, 1 + lift);
    R.limb(hip, knee, f0 > 0 ? 4.7 : 4.9, 2.9, WOLF, 3); R.limb(knee, foot, 2.6, 1.9, WOLF, 3); R.limb(foot, W(f0 + sw + lie * (f0 > 0 ? 9 : -2) + (f0 > 0 ? front : -hind) * 5 + kick * (s > 0 ? 1 : -0.7) + 2.6, s * (1 + lie * 0.6) * (1 - nap) + (11 + s * 0.3) * nap, 1 + lift), 1.9, 1.5, WOLF, 3);
  }
  const hw = (p.howl || 0) * up, hd0 = [24 + lunge - lie * 5 + nap * 7 - hw * 9, lie * 6.5 - nap * 4, zb + 2 + p.rouse * 2.5 - lie * 2 - p.strike * 2 - front * 5 + hw * 9], hy = (p.head || 0) * up, nc = Math.cos(hy * 0.55), ns = Math.sin(hy * 0.55), ch = Math.cos(hy), sh = Math.sin(hy); // the head turns on the neck: the neck takes half of it, the skull the rest
  const hd = [9 + (hd0[0] - 9) * nc - hd0[1] * ns, (hd0[0] - 9) * ns + hd0[1] * nc, hd0[2]], H = (df, ds, dz) => W(hd[0] + df * (1 - 0.45 * hw) * ch - ds * sh, hd[1] + df * (1 - 0.45 * hw) * sh + ds * ch, hd[2] + dz * (1 - hw) + df * hw * 0.95);
  R.limb(W(-15, 0, zb + 0.8), W(-13, 0, zb + 0.8), 6.8, 6.8, WOLF, 4); R.limb(W(-14, 0, zb + 0.5), W(-4, 0, zb + 0.5), 5.6, 4.9, WOLF, 4); R.limb(W(-4, 0, zb + 0.5), W(8 + lunge * 0.5, 0, zb + 1.6 + p.rouse), 4.9, 9.4, WOLF, 4);
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) R.limb(W(-0.5 - i * 2.6, s * (5.9 - i * 0.35), zb + 2.6), W(-1.8 - i * 2.6, s * (6.1 - i * 0.35), zb - 2.6), 0.75, 0.6, RIB, 4); // a few ribs show on the lean flank
  if (nap > 0.3) { R.limb(W(-9, 9, zb - 1.5), W(9, 9, zb - 1), 6.5, 7, WOLF, 4); } // curled up, there is no gap in the middle
  for (const s of [-1, 1]) R.limb(W(7 + lunge * 0.4, s * 4.8, zb + 3.6), W(9 + lunge * 0.4, s * 6.2, zb - 4), 5.8, 4.3, WOLF, 4);
  R.limb(W(9 + lunge * 0.5, 0, zb + 3), W(hd[0] - 4, hd[1] * 0.6, hd[2]), 7.6, 5.4, MANE, 5);
  const puff = 1 + 0.25 * p.rouse - 0.3 * lie, N = [hd[0] - 6, hd[1] * 0.7, hd[2] - 0.5], B = [6 + lunge * 0.4, 0, zb + 2]; // the mane: heavy locks round the neck and over the shoulders, standing out more when it is roused
  for (let r = 0; r < 3; r++) { const q = r / 2, c = N.map((v, k) => v + (B[k] - v) * q), wide = (6.4 + 2.8 * q) * puff, n = 6;
    for (let i = 0; i < n; i++) { const a = (i / (n - 1) - 0.5) * (4.4 - 1.2 * q) + (r % 2 ? 0.3 : 0), long = (i * 5 + r * 3) % 3, u = Math.sin(a), v = Math.cos(a), out = wide + (0.9 + long * 0.5) * puff, flow = Math.sin(p.walk * 1 + r + i) * p.stride * 0.8, tip = W(c[0] - 3.6 - long * 0.9, c[1] + u * out + flow, c[2] + v * out * 0.8), mid = W(c[0] - 1, c[1] + u * wide * 0.8, c[2] + v * wide * 0.7);
      R.limb(mid, tip, 3.9, 2.5, (i + r) % 3 ? MANE : FUR, 5); } }
  for (let i = 0; i < 6; i++) { const f = 2 - i * 3.4, k = 1 - i / 7; R.limb(W(f, 0, zb + 4.6 * k + 1.2), W(f - 2.9, 0, zb + 5.2 * k + 1.5 + p.rouse * 1.4 * k), 2.9 * k + 0.9, 2, MANE, 4); for (const s of [-1, 1]) R.limb(W(f - 1.5, s * 2.6, zb + 3.4 * k + 1), W(f - 4.2, s * (3.6 + (i % 2) * 0.8), zb + 2.6 * k + 0.6), 2.4 * k + 0.8, 1.8, i % 2 ? MANE : FUR, 4); } // a thick coat along the spine, lying back in heavy locks all the way to the tail
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) R.limb(W(-12 - i * 1.5, s * (4.6 + i * 0.5), zb + 2.5 - i * 1.6), W(-15.5 - i, s * (5.4 + i * 0.4), zb + 0.8 - i * 2), 2.6, 2, i % 2 ? FUR : MANE, 4); // shaggy haunches
  R.limb(H(-2, 0, 0.5), H(2, 0, 0.3), 5.7, 4.8, FUR, 9); R.limb(H(2, 0, -0.4), H(10, 0, -2.4), 3.8, 2.3, FUR, 9); R.limb(H(4.5, 0, -2.4), H(9.4, 0, -3.6), 2.7, 1.8, MUZZLE, 9);
  R.limb(H(11, 0, -1.6), H(11.4, 0, -1.7), 1.2, 1.1, VOID, 11); // pale muzzle, black nose
  for (const s of [-1, 1]) R.limb(H(-1.5, s * 3.6, 4), H(-(4 - p.rouse * 2), s * 6.4, 11 - lie * 4 - p.rouse * 2), 2.4, 0.6, FUR, 10), R.limb(H(-0.4, s * 3.9, 4.6), H(-(2.6 - p.rouse * 2), s * 5.9, 9 - lie * 3.5 - p.rouse * 2), 1.4, 0.4, EARIN, 10);
  const tl = lie ? [-9 - 21 * nap, 9 - 6 * nap, 3 + 2 * nap] : [-29, Math.sin(p.walk) * 2 * p.stride, zb - 4 + p.rouse * 5], mid = W(-22 + (lie - nap) * 9, tl[1] * 0.5, (zb + tl[2]) / 2 + 1); R.limb(W(-18, 0, zb + 1), mid, 2.9, 4.4, WOLF, 4); R.limb(mid, W(...tl), 4.4, 1.9, MANE, 4);
  // where each eye sits on the skull, just behind the muzzle, and how much that side of the head is turned to us; the glow itself is drawn in game.js, over the dark
  R.look = [-1, 1].map(s => { const e = H(4.1, s * 2.9, 2.7), n = (0.55 * Math.sin(p.th + hy) + s * 0.78 * Math.cos(p.th + hy)) * 0.5 + 0.3; return [e[0] - R.ox, e[1] - R.oy, Math.max(0, Math.min(1, (n - 0.04) / 0.14))]; }); R.eyes = [];
  R.finish((x, y, b) => { const X = x - 1, Y = (y - 1) / CAM_Y, u = X * co + Y * si, v = -X * si + Y * co; return (u / (23 - 3 * nap)) ** 2 + (v / (9.5 + 7 * nap)) ** 2 < 0.85 + b * 0.35; });
  if (p.flash) for (let i = 0; i < R.px.length; i++) if (R.id[i]) R.px[i] = c32.cream; return R.show();
}
// remove the parts of the hero hidden behind the cart; (dx,dy) is his place relative to the cart
function hideBehind(H, C, dx, dy, m = 0.5) {
  const sx = Math.round(dx), sy = Math.round(dy), dd = dy / CAM_Y * 0.5; let cut = false;
  for (let y = 0; y < H.h; y++) { const Y = y - H.oy + sy + C.oy; if (Y < 0 || Y >= C.h) continue; for (let x = 0; x < H.w; x++) { const X = x - H.ox + sx + C.ox; if (X < 0 || X >= C.w) continue; const i = y * H.w + x, d = C.z[Y * C.w + X]; if (H.px[i] && d > -1e5 && d > (H.z[i] > -1e5 ? H.z[i] : (y - H.oy) / CAM_Y * 0.5) + dd + m) { H.px[i] = 0; cut = true; } } }
  if (cut) H.show();
}

// ---------- a tree that can be felled: a tall trunk with a leafy crown, solid, so it can tip over in any direction ----------
const LEAF = [ramp32(G[0], G[1], G[2], G[3]), ramp32(G[0], G[1], G[2], G[3], G[4]), ramp32(G[1], G[2], G[3], G[4], G[5])];
const TREE_LEN = 138;
function treeParts(seed) {
  const r = rng(seed), leaves = [], boughs = [];
  for (let i = 0; i < 7; i++) { const a = i * 2.4 + r(), z = 58 + i * 9, l = 26 - i * 1.6; boughs.push([z, Math.cos(a) * l, Math.sin(a) * l, z + 13]); }
  for (let i = 0; i < 88; i++) { const a = i * 2.39996 + r() * 0.5, h = (i + 0.5) / 88, w = Math.sin(Math.PI * Math.pow(0.1 + 0.88 * h, 0.75)) * 33, k = 0.55 + 0.45 * r(); leaves.push([Math.cos(a) * w * k, Math.sin(a) * w * k, 62 + h * 84 + (r() - 0.5) * 8, 5.5 + r() * 4.5, h > 0.66 ? 2 : h > 0.3 ? 1 : 0, r()]); }
  return { leaves, boughs };
}
// tilt 0 = standing, about 1.5 = on the ground; th = which way it goes; cuts = blows so far, from angle `from`; bare = leaves gone, 0 to 1
function drawTree(R, m, { tilt = 0, th = 0, cuts = 0, from = 0, bare = 0 }) {
  R.begin(); const c = Math.cos(th), s = Math.sin(th), ct = Math.cos(tilt), st = Math.sin(tilt), P = (x, y, z) => { const a = x * c + y * s, b = -x * s + y * c, h = z - 7, a2 = a * ct + h * st; return R.at(a2 * c - b * s, a2 * s + b * c, Math.max(3, 7 - a * st + h * ct)); };
  R.limb(R.at(0, 0, 1), R.at(0, 0, 8), 9.5, 7.8, TBARK, 1); for (const a of [0.4, 1.7, 2.9, 4.3, 5.4]) R.limb(R.at(0, 0, 4), R.at(Math.cos(a) * 14, Math.sin(a) * 14, 0), 4, 2, TBARK, 1);
  R.limb(P(0, 0, 8), P(0, 0, 70), 7.4, 5.8, TBARK, 1); R.limb(P(0, 0, 70), P(0, 0, 134), 5.8, 2, TBARK, 1);
  for (let i = 0; i < 16; i++) { const z = 12 + i * 4.6, a = i * 2.1, q = [Math.cos(a) * 4, Math.sin(a) * 4], u = P(q[0], q[1], z), v = P(q[0], q[1], z + 7); R.line(u, v, i % 3 ? c32.b1 : c32.b4, 1, 7); }
  if (cuts) for (let i = 0; i < 3 + cuts; i++) { const a = from + (i / (2 + cuts) - 0.5) * 1.5, l = 7.2, q = R.at(Math.cos(a) * l, Math.sin(a) * l, 14); R.limb([q[0], q[1], q[2] + 4], [q[0], q[1], q[2] + 4], 1.3 + cuts * 0.42, 1.3 + cuts * 0.42, CUT, 2); }
  for (const [z, x, y, z2] of m.boughs) R.limb(P(0, 0, z), P(x, y, z2), 2.6, 1.3, TBARK, 3);
  // a dark mass inside, then rosettes of pointed leaves over it, like the rest of the forest
  m.leaves.forEach(([x, y, z, r, k, q], i) => {
    if (q < bare) return; const p = P(x * 0.82, y * 0.82, z), id = 4 + i % 23; R.limb(p, p, r + 1, r + 1, LEAF[0].subarray(0, 2), 3);
    const o = P(x, y, z), n = 5 + i % 2, lit = 0.12 + 0.24 * k + 0.16 * q - x * 0.004;
    for (let j = 0; j < n; j++) { const a = i * 1.3 + j / n * TAU, l = 8.5 + q * 4.5, dx = Math.cos(a), dy = Math.sin(a) * 0.85, w = l * 0.27, mid = [o[0] + dx * l * 0.5, o[1] + dy * l * 0.5], d = o[2] + r + 2, tip = [o[0] + dx * l, o[1] + dy * l, d - 2], e = lit - (dx + dy) * 0.13;
      for (const s2 of [-1, 1]) R.tri([o[0], o[1], d], [mid[0] - dy * w * s2, mid[1] + dx * w * s2, d], tip, e + s2 * 0.08, e + s2 * 0.08, e + s2 * 0.08, LEAF[2], id, 0); }
  });
  const L = 105 * st; R.finish((x, y, b) => { const Y = y / CAM_Y, u = x * c + Y * s, v = -x * s + Y * c; if (tilt < 0.02) return ((x - 8) / 34) ** 2 + ((y - 4) / 19) ** 2 < 0.8 + b * 0.4; const t = Math.max(0, Math.min(L, u)); return ((u - t) / 34) ** 2 + (v / (12 + 20 * t / 105)) ** 2 < 0.8 + b * 0.4; }); return R.show();
}

// ---------- the horse: dark brown, faint dapples, a pale mane and tail ----------
const HORSE = ramp32('#1c140f', '#2e2018', '#442f21', '#5a412d', '#6a4e37'), DAPPLE = ramp32('#3a2a1e', '#54402e', '#6b5440'), HMANE = ramp32('#5f5746', '#8a8068', '#b1a686', '#d2c8a8'), HMUZ = ramp32('#0f0b09', '#1c1411', '#2b1f19', '#3a2a21'), HOOF = ramp32('#0c0a09', '#1a1614', '#2a2420');
function drawHorse(R, p) {
  p = { stride: 0, walk: 0, ...p }; R.begin(); const co = Math.cos(p.th), si = Math.sin(p.th), zb = 44 + Math.abs(Math.sin(p.walk)) * p.stride * 0.8, K = 1.15, L = (a, b, ra, rb, ...q) => R.limb(a, b, ra * K, rb * K, ...q), W = (f, s, z) => R.at((f * co - s * si) * K, (f * si + s * co) * K, z * K), nod = Math.sin(p.walk * 2) * p.stride * 1.6;
  for (const [f0, s, ph] of [[19, 5.6, 0], [-22, -5.8, 0.5], [19, -5.6, Math.PI], [-22, 5.8, Math.PI + 0.5]]) { const a = p.walk + ph, fore = f0 > 0, sw = Math.sin(a) * p.stride * 10, lift = Math.max(0, Math.cos(a)) * p.stride * 7;
    const hip = W(f0, s, zb - 3), knee = W(f0 + sw * 0.45 + (fore ? lift * 0.9 : -4 - lift * 0.2), s, 23 + lift * 0.9), fet = W(f0 + sw + (fore ? -lift * 0.3 : lift * 0.5), s, 5 + lift), hoof = W(f0 + sw + (fore ? -lift * 0.3 : lift * 0.5) + 1.6, s, 1.6 + lift * 0.9);
    L(hip, knee, fore ? 5 : 6.2, 3.2, HORSE, 3); L(knee, fet, 2.9, 2.4, HORSE, 3); L(fet, hoof, 2.9, 3.3, HOOF, 3); }
  L(W(-23, 0, zb + 1.5), W(-13, 0, zb + 1), 11.8, 12.2, HORSE.subarray(1), 4); L(W(-13, 0, zb + 1), W(9, 0, zb), 12.2, 11.6, HORSE.subarray(1), 4); L(W(9, 0, zb), W(21, 0, zb + 2), 11.6, 10.6, HORSE.subarray(1), 4);
  L(W(-21, 4.5, zb + 4.5), W(-15, 5, zb + 4), 8.8, 8.2, HPATCH, 4); L(W(11, 5, zb + 4), W(15, 5.5, zb + 5), 7.6, 6.6, HPATCH, 4); L(W(-4, -5.5, zb + 3), W(1, -6, zb + 2), 7.4, 6.8, HPATCH, 4); // clean pale patches on a smooth coat: the quarters, one shoulder, one flank
  const nk = t => [21 + 15 * t, 0, zb + 5 + (21 + nod) * t], n0 = W(...nk(0)), n1 = W(...nk(1)); L(n0, n1, 9.5, 6.2, HORSE.subarray(1), 5);
  // head: broad brow, long face narrowing to a soft dark muzzle; cheek, a pale blaze, nostrils, a dark eye with a light in it, ears that turn
  const hz = zb + 26 + nod, H = (f, s, z) => W(36 + f, s, hz + z * 1 + f * -0.0), hdz = f => -f * 0.72 + nod * 0.4 * f / 14;
  L(H(-2, 0, 1), H(3, 0, -1.5), 6.4, 5.8, HORSE.subarray(1), 6); L(H(3, 0, hdz(3) + 0.5), H(11, 0, hdz(11)), 5.4, 3.9, HORSE.subarray(1), 6); L(H(11, 0, hdz(11)), H(14.5, 0, hdz(14.5) - 0.3), 3.9, 3.5, HMUZ, 6); L(H(13, 0, hdz(13) - 2.6), H(14.2, 0, hdz(14.2) - 2.8), 2.5, 2.2, HMUZ, 6);
  for (const s of [-1, 1]) { L(H(0.5, s * 3.4, -3.4), H(3, s * 3.2, -4.6), 3.6, 2.8, HORSE.subarray(1), 6); // the cheek
    const ear = p.ear || 0; L(H(-2.6, s * 3, 5), H(-3.6 - ear * 2, s * (4.6 + ear), 11.5), 1.9, 0.5, HORSE.subarray(1), 6); L(H(-2.4, s * 3.2, 6), H(-3 - ear * 2, s * (4.4 + ear), 10), 0.9, 0.3, HMUZ, 6);
    const e = H(3.2, s * 5.1, -0.2); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) R.dot(e[0] + i, e[1] + j, e[2] + 4, INK, 6); R.dot(e[0] + (co > 0 ? 1 : 0), e[1], e[2] + 5, HMANE[3], 6); R.dot(e[0], e[1] - 1, e[2] + 4, HORSE[0], 6); R.dot(e[0] + 1, e[1] - 1, e[2] + 4, HORSE[0], 6);
    const n = H(14.6, s * 2.3, hdz(14.6) + 1); R.dot(n[0], n[1], n[2] + 5, INK, 6); R.dot(n[0], n[1] + 1, n[2] + 5, INK, 6); }
  for (let i = 0; i < 7; i++) { const f = 1.5 + i * 1.7, w = i < 2 ? 1.9 : i < 5 ? 1.3 : 0.9; L(H(f, 0, hdz(f) + (i < 1 ? 4.6 : 4.2 - i * 0.22)), H(f + 1, 0, hdz(f + 1) + 4.2 - (i + 1) * 0.22), w, w, HMANE.subarray(1), 7); } // the blaze down the face
  for (let i = 0; i <= 11; i++) { const t = i / 11, c = nk(t), top = W(c[0] - 4.5 + t * 1.5, 0, c[2] + 7 - t * 1.5), wv = Math.sin(p.walk * 2 + (p.t || 0) * 2.2 + i * 0.9) * (0.9 + p.stride * 1.8), len = 9 + 4 * Math.sin(i * 1.7) + (1 - t) * 3;
    for (const sd of [-1, 1]) { const mid = W(c[0] - 6.5 + t - p.stride * 2, sd * 6.4, c[2] + 2.5 + wv * 0.4), tip = W(c[0] - 8.5 + t - p.stride * 4 + wv * 0.5, sd * (7.6 + wv * 0.5), c[2] + 2 - len + wv); L(top, mid, 2.9, 2.5, sd > 0 ? HMANE : HMANE.subarray(1), 7); L(mid, tip, 2.5, 0.9, HMANE, 7); }
    L(top, top, 2.9, 2.9, HMANE.subarray(1), 7); }
  L(W(34, 0, hz + 7), W(39, 2.2, hz + 2.5), 2.8, 1, HMANE.subarray(1), 7); L(W(34, -1, hz + 6.8), W(38.5, -3, hz + 2), 2.4, 0.8, HMANE, 7); L(W(33.5, 0, hz + 7.2), W(37, 0, hz + 4.6), 2.6, 1.4, HMANE.subarray(1), 7);
  { const SD = HSADDLE; L(W(-2.5, 0, zb + 0.5), W(-1, 0, zb + 0.5), 12.5, 12.5, SD, 8); L(W(-8, 0, zb + 8.6), W(3, 0, zb + 8.2), 6.6, 6.2, SD, 8); L(W(-9.5, 0, zb + 12.5), W(-8.5, 0, zb + 13.5), 4.2, 3.6, SD, 8); L(W(3.5, 0, zb + 12), W(4.5, 0, zb + 13.2), 3, 2.4, SD, 8);
    for (const sd of [-1, 1]) { L(W(-2.5, sd * 9.6, zb + 5), W(-2, sd * 11.4, zb - 3), 4.6, 3.6, SD, 8); L(W(-2, sd * 12.2, zb - 3), W(-2, sd * 12.4, zb - 10), 0.8, 0.8, SD, 8); L(W(-2, sd * 12.4, zb - 11), W(0, sd * 12.4, zb - 11), 1.5, 1.5, IRON, 8);
      L(H(1, sd * 5.7, -1.2), H(9.2, sd * 4.4, hdz(9.2) - 0.6), 0.8, 0.8, SD, 7); L(H(10, sd * 4.2, hdz(10) - 1.4), H(10, sd * 4.2, hdz(10) - 1.4), 1.2, 1.2, IRON, 7); L(H(10, sd * 4.2, hdz(10) - 1.4), W(26, sd * 6.5, zb + 14), 0.7, 0.7, SD, 7); L(W(26, sd * 6.5, zb + 14), W(4, sd * 3.5, zb + 13.5), 0.7, 0.7, SD, 7); }
    L(H(9, 0, hdz(9)), H(9.9, 0, hdz(9.9)), 5, 4.8, SD, 7); L(H(0.2, 0, 0.2), H(1, 0, -0.2), 6.8, 6.7, SD, 7); }
  { const tt = p.walk * 2 + (p.t || 0) * 2.4, run = p.stride; L(W(-31, 0, zb + 8), W(-34, 0, zb + 6), 2.8, 2.6, HMANE, 7);
    for (let i = 0; i < 6; i++) { const sd = (i - 2.5) / 2.5, ph = i * 1.3, w1 = Math.sin(tt + ph) * (0.8 + run * 2), w2 = Math.sin(tt * 0.8 + ph + 1) * (1.4 + run * 3), a0 = W(-34, sd * 1.2, zb + 6), a1 = W(-38 - run * 5, sd * 2.6 + w1, zb - 3 + run * 4), a2 = W(-40 - run * 9, sd * 3.4 + w2, zb - 15 + run * 8 - Math.abs(sd) * 2), a3 = W(-40.5 - run * 12, sd * 2.6 + w2 * 1.3, zb - 26 + run * 12 + Math.abs(sd) * 3);
      L(a0, a1, 2.2, 2.4, i % 2 ? HMANE : HMANE.subarray(1), 7); L(a1, a2, 2.4, 1.9, i % 2 ? HMANE : HMANE.subarray(1), 7); L(a2, a3, 1.9, 0.6, HMANE, 7); } }
  if (p.harness) { L(W(20, 0, zb - 6), W(25, 0, zb + 13), 11.4, 9, LEATH, 8); L(W(21.5, 0, zb - 5), W(26, 0, zb + 12), 10.8, 8.4, HORSE.subarray(1), 8); for (const s of [-1, 1]) { L(W(22, s * 11.4, zb + 2), W(-34, s * 12, zb - 22), 1, 1, LEATH, 9); L(W(22, s * 11.4, zb + 2), W(22, s * 11.4, zb + 2), 1.8, 1.8, IRON, 9); } L(W(3, 0, zb), W(5, 0, zb), 12.4, 12.4, LEATH, 8); }
  R.finish((x, y, b) => { const X = x - 3, Y = (y - 2) / CAM_Y, u = X * co + Y * si, v = -X * si + Y * co; return (u / 47) ** 2 + (v / 17) ** 2 < 0.85 + b * 0.3; }); return R.show();
}
const SCOAT = ramp32('#1b1a15', '#24231d', '#34332b', '#45443a', '#57554a'), SHAT = ramp32('#100f0b', '#191813', '#24221c', '#34322b'), SBAND = ramp32('#3a1d19', '#5d2f28', '#6d3a32');
const AXSTEEL = ramp32('#1c2023', '#2d3236', '#41484d', '#586067', '#727b82'), AXEDGE = ramp32('#aab3b8', '#dfe5e8', '#f6f8f9');
const HPATCH = ramp32('#7d6a4c', '#9c8662', '#b8a179', '#cdb78d', '#d8c49b');
const HSADDLE = ramp32('#0b0705', '#140d09', '#1e140e', '#291c14', '#33241a');
// ---------- the animals of the outback: the hollow stag, the grass stalker, the wader ----------
const B_BOAR = ramp32('#0d0c0b', '#1a1714', '#28231d', '#383127', '#4b4233', '#5f5542'), B_BRIS = ramp32('#060606', '#0f0e0d', '#1b1917', '#2b2824'), B_TUSK = ramp32('#6b6652', '#a39d83', '#cfc9ad', '#e6e0c6'), B_SNOUT = ramp32('#1a1413', '#2c2220', '#40322e', '#57443d');
const B_HIDE = ramp32('#14130f', '#24221b', '#353226', '#474332', '#5a553f'), B_RIB = ramp32('#0b0a08', '#16150f', '#201f17'), B_ANT = ramp32('#1d1811', '#33291c', '#4b3d29', '#65543a', '#7d6a4b'), B_MOSS = ramp32('#1d2a1c', '#2c3d27', '#3f5435', '#567044');
const B_SAND = ramp32('#3b3524', '#5a5137', '#7a6f4b', '#978a5f', '#b0a374', '#c4b888'), B_STRIPE = ramp32('#1f1b12', '#332c1c', '#473e28'), B_BELLY = ramp32('#8f8562', '#b3a981', '#cfc6a0');
const B_FEATH = ramp32('#050607', '#0b0d0f', '#131619', '#1c2024', '#272c31'), B_LEG = ramp32('#1d1a11', '#34301e', '#4d472e', '#655d3e'), B_BEAK = ramp32('#4a4738', '#7d7862', '#aba68c', '#c9c3a6');
const B_EYE = shade32('#d8e6c8'), B_DARK = shade32('#050505');
const bset = (R, p, K, rt = [0.05, 0.6]) => { p = { stride: 0, walk: 0, rouse: 0, wind: 0, strike: 0, ...p }; R.begin(); R.eyes = []; R.look = []; const co = Math.cos(p.th), si = Math.sin(p.th), roll = p.die === undefined || !rt ? 0 : part01(rt[0], rt[1], p.die) * 1.42 * (co < 0 ? -1 : 1), cr = Math.cos(roll), sr = Math.sin(roll), lift = Math.abs(sr) * 5;
  return { p, co, si, W: (f, s, z) => { if (roll) { const s0 = s; s = s0 * cr + z * sr * 0.8; z = Math.max(0.8, z * cr - s0 * sr + lift); } return R.at((f * co - s * si) * K, (f * si + s * co) * K, z * K); }, L: (a, b, ra, rb, ...q) => R.limb(a, b, ra * K, rb * K, ...q) }; };
const bend = (R, co, si, len, wid, p) => { R.finish((x, y, b) => { const X = x - 1, Y = (y - 1) / CAM_Y, u = X * co + Y * si, v = -X * si + Y * co; return (u / len) ** 2 + (v / wid) ** 2 < 0.85 + b * 0.3; }); if (p && p.flash) for (let i = 0; i < R.px.length; i++) if (R.id[i]) R.px[i] = c32.cream; return R.show(); };
const beye = (R, e, col = B_EYE) => { R.dot(e[0], e[1], e[2] + 6, col, 12); R.dot(e[0] + 1, e[1], e[2] + 6, col, 12); };

// 2. THE HOLLOW STAG: tall, starved, ribs showing; a bare skull for a face and antlers like a dead tree, hung with moss. It stalks, and reaches far.
function drawStag(R, p0) {
  const { p, co, si, W: W0, L } = bset(R, p0, 1.1, [0.55, 1.05]), zb = 35 + Math.abs(Math.sin(p.walk)) * p.stride * 0.8;
  // dying: it throws its head up, the forelegs buckle and it goes down on its knees, then it topples onto its side; the neck goes slack, the legs fold in, one hind leg kicks and is still
  const d = p.die ?? -1, dead = d >= 0, k1 = dead ? part01(0.05, 0.45, d) : 0, lay = dead ? part01(0.55, 1.05, d) : 0, limp = dead ? part01(0.5, 1.2, d) : 0, rear = dead ? Math.sin(Math.min(1, d / 0.4) * Math.PI) : 0, kick = d > 1.1 ? Math.sin((d - 1.1) * 19) * Math.exp(-(d - 1.1) * 3.2) : 0, bump = d > 1 ? Math.abs(Math.sin((d - 1) * 9)) * Math.exp(-(d - 1) * 6) * 2.5 : 0;
  const W = (f, s, z) => W0(f, s, z - k1 * (1 - lay) * 13 * Math.min(1.3, Math.max(0, (f + 19) / 34)) * Math.min(1, Math.max(0, (z - 4) / 14)) + bump);
  for (const [f0, s, ph] of [[14, 4.4, 0], [-16, -4.6, 0.5], [14, -4.4, Math.PI], [-16, 4.6, Math.PI + 0.5]]) { const a = p.walk + ph, fore = f0 > 0, sw = Math.sin(a) * p.stride * 9, lift = Math.max(0, Math.cos(a)) * p.stride * 6, kk = !fore && s > 0 ? kick : 0, kn = W(f0 + sw * 0.45 + (fore ? lift * 0.8 + k1 * 5 + lay * (4 + s * 0.6) : -4 - lay * (6 - s * 0.7) + kk * 3), s, 18 + lift * 0.8 + lay * (4 + s * 0.5)), ft = W(f0 + sw + (fore ? -k1 * 3 - lay * (4 - s * 0.9) : lay * (3 + s * 0.9) + kk * 7), s, 3.5 + lift + lay * (13 + s * 0.9)); L(W(f0, s, zb - 2), kn, fore ? 3.2 : 4, 1.9, B_HIDE, 3); L(kn, ft, 1.8, 1.4, B_HIDE, 3); L(ft, W(f0 + sw + 1.4, s, 1.2 + lift), 1.6, 1.9, B_BRIS, 3); }
  L(W(-19, 0, zb + 1), W(-9, 0, zb), 7, 6.2, B_HIDE, 4); L(W(-9, 0, zb), W(6, 0, zb - 0.5), 6.2, 7.6, B_HIDE, 4); L(W(6, 0, zb - 0.5), W(15, 0, zb + 2), 7.6, 6.8, B_HIDE, 4);
  const B_RIBL = ramp32('#4a4636', '#666049', '#857d60');
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { const f = -6 + i * 2.7; L(W(f + 0.6, s * 1.5, zb + 6.6), W(f, s * 5.2, zb + 5), 0.7, 0.6, B_RIBL, 5); L(W(f, s * 5.2, zb + 5), W(f - 1.4, s * 7.4, zb - 3), 0.6, 0.4, B_RIBL, 5); } // the ribs, standing out pale through the hide
  L(W(-18, 0, zb + 6.6), W(14, 0, zb + 7.6), 1, 1, B_RIB, 5); // and the ridge of the spine
  // moss grown over the shoulders, the rump and along the back, hanging in strands; ragged fur down the flanks, the chest and the haunches
  for (let i = 0; i < 22; i++) { const q = (i * 0.618) % 1, f = i < 9 ? 6 + q * 10 : i < 16 ? -20 + q * 9 : -10 + q * 16, a = ((i * 0.37) % 1 - 0.5) * 2.2, rad = f > 4 ? 7.6 : 6.8, y = Math.sin(a) * rad, z = zb + 0.5 + Math.cos(a) * rad, w = 1.5 + (i % 3) * 0.5; L(W(f, y, z), W(f + 1.5, y, z), w, w, i % 4 ? B_MOSS : B_MOSS.subarray(1), 6); if (i % 2) L(W(f, y * 1.1, z - 1), W(f - 0.8, y * 1.2, z - 6 - (i % 3) * 2), 0.9, 0.3, B_MOSS, 6); }
  for (let i = 0; i < 13; i++) for (const s of [-1, 1]) { const f = -20 + i * 3 + (s > 0 ? 1.2 : 0), long = (i * 5 + (s > 0 ? 2 : 0)) % 4, ribs = f > -7 && f < 12, fl = Math.sin(p.walk + i) * p.stride; if (ribs && long < 2) continue; L(W(f, s * 6, zb - 1), W(f - 1.6, s * (7 + long * 0.3) + fl, zb - 8 - long * 1.6), 1.5, 0.35, i % 3 ? B_HIDE : B_BRIS, 5); }
  for (let i = 0; i < 6; i++) L(W(15 + (i % 2), (i - 2.5) * 2.1, zb - 2), W(14.5, (i - 2.5) * 2.6, zb - 11 - (i % 3) * 2), 1.6, 0.35, i % 2 ? B_HIDE : B_BRIS, 5);
  const nk = t => [15 + (9 + p.strike * 13 - p.wind * 4 - rear * 6 + limp * 7) * t, 0, zb + 4 + ((19 + p.wind * 3 - p.strike * 21 - p.rouse * 2 + rear * 5) * (1 - limp * 0.9) - limp * 5) * t], hd = nk(1); L(W(...nk(0)), W(...hd), 5.4, 3.1, B_HIDE, 5);
  for (let i = 0; i < 5; i++) { const c = nk(0.15 + i * 0.17); L(W(c[0] - 3, 0, c[2] - 1), W(c[0] - 4.5, (i % 2 ? 1 : -1) * 1.5, c[2] - 8 - i), 1.4, 0.3, B_BRIS, 5); } // a ragged mane hanging under the neck
  L(W(hd[0] - 1, 0, hd[2] + 1), W(hd[0] + 4, 0, hd[2] - 1), 3.8, 3.2, BONE, 8); L(W(hd[0] + 4, 0, hd[2] - 1), W(hd[0] + 12, 0, hd[2] - 6), 2.9, 1.5, BONE, 8);
  for (const s of [-1, 1]) { const e = W(hd[0] + 4.6, s * 2.6, hd[2] + 0.4); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) R.dot(e[0] + i, e[1] + j, e[2] + 6, B_DARK, 12); if (d < 0.9) R.dot(e[0] + (co > 0 ? 1 : 0), e[1] + 1, e[2] + 7, B_EYE, 12);
    const A = (a, b, ra, rb) => L(W(hd[0] + a[0], s * a[1], hd[2] + a[2]), W(hd[0] + b[0], s * b[1], hd[2] + b[2]), ra, rb, B_ANT, 9);
    A([0, 2, 3], [-3, 7, 12], 1.7, 1.3); A([-3, 7, 12], [-8, 12, 22], 1.3, 0.9); A([-8, 12, 22], [-10, 15, 31], 0.9, 0.4); A([-3, 7, 12], [3, 11, 18], 1, 0.4); A([-8, 12, 22], [-2, 17, 27], 0.9, 0.35); A([-6, 10, 17], [-13, 8, 22], 0.9, 0.35); A([-9, 13, 26], [-15, 15, 29], 0.7, 0.3);
    for (const [a, d] of [[[-5, 9.4, 15], 9], [[-9, 13.4, 25], 12], [[1, 10, 16], 7], [[-2, 6, 10], 6], [[-5, 15, 25], 8], [[-11, 9, 20], 7]]) { L(W(hd[0] + a[0], s * a[1], hd[2] + a[2]), W(hd[0] + a[0] - 0.5, s * (a[1] + 0.6), hd[2] + a[2] - d), 1.3, 0.4, B_MOSS, 10); L(W(hd[0] + a[0], s * a[1], hd[2] + a[2] + 0.6), W(hd[0] + a[0] + 1.6, s * a[1], hd[2] + a[2] + 0.6), 1.5, 1.5, B_MOSS.subarray(1), 10); } // moss hanging from the tines
    L(W(hd[0] - 1, s * 2.6, hd[2] + 2), W(hd[0] - 5, s * 6.5, hd[2] + 3), 1.6, 0.5, B_HIDE, 7); }
  L(W(-25, 0, zb + 3), W(-27, 0, zb - 2), 1.6, 0.8, B_RIB, 4);
  return bend(R, co, si, 30, 10, p);
}
// 3. THE GRASS STALKER: low, long and the colour of dry grass, with a dark stripe down its back. It lies in the tall grass and waits.
function drawStalker(R, p0) {
  const { p, co, si, W, L } = bset(R, p0, 1.1), low = p.low ?? p.look ?? 0, zb = 12 - low * 5 - p.wind * 2 + Math.abs(Math.sin(p.walk)) * p.stride;
  for (const [f0, s, ph] of [[12, 5, 0], [12, -5, Math.PI], [-16, 4.8, Math.PI], [-16, -4.8, 0]]) { const a = p.walk + ph, sw = Math.sin(a) * p.stride * 7, lift = Math.max(0, Math.cos(a)) * p.stride * 3, kn = W(f0 + sw * 0.4 + (f0 < 0 ? -3 : 2), s * (1 + low * 0.5), zb * 0.55 + lift + 1), ft = W(f0 + sw + (f0 > 0 ? 3 : -1), s * (1 + low * 0.6), 1.2 + lift); L(W(f0, s, zb), kn, f0 > 0 ? 3 : 3.8, 2, B_SAND, 3); L(kn, ft, 1.9, 1.4, B_SAND, 3); L(ft, W(f0 + sw + (f0 > 0 ? 6 : 2), s * (1 + low * 0.6), 1 + lift), 1.7, 1.4, B_SAND, 3); }
  L(W(-19, 0, zb + 0.5), W(-8, 0, zb + 1), 5.6, 5, B_SAND, 4); L(W(-8, 0, zb + 1), W(6, 0, zb + 0.5), 5, 5.2, B_SAND, 4); L(W(6, 0, zb + 0.5), W(15, 0, zb + 2 + p.rouse * 2), 5.2, 6, B_SAND, 4);
  for (let i = 0; i < 12; i++) { const f = -19 + i * 3.1; L(W(f, 0, zb + 5.2 + (i > 9 ? 1.4 : 0)), W(f + 1.6, 0, zb + 5.2 + (i > 9 ? 1.4 : 0)), 1.5, 1.5, B_STRIPE, 6); if (i % 2 === 0 && i > 1 && i < 10) for (const s of [-1, 1]) L(W(f, s * 2, zb + 5), W(f - 1.5, s * 4.6, zb + 1.5), 0.9, 0.4, B_STRIPE, 6); }
  // shaggy fur: long ragged locks hanging down both flanks, a ruff round the neck, tufts at the elbows and along the tail
  for (let i = 0; i < 15; i++) for (const s of [-1, 1]) { const f = -20 + i * 2.5 + (s > 0 ? 0.9 : 0), long = (i * 7 + (s > 0 ? 3 : 0)) % 4, fl = Math.sin(p.walk + i) * p.stride; L(W(f, s * 4.2, zb + 2.5), W(f - 2.2 - long * 0.5, s * (6.6 + long * 0.5) + fl, zb - 3.5 - long * 1.1), 1.7, 0.4, i % 3 ? B_SAND : B_SAND.subarray(0, 4), 5); if (i % 2) L(W(f + 1, s * 2.6, zb + 5), W(f - 2.5, s * 5.4, zb + 3.6 + long * 0.5), 1.3, 0.4, B_SAND.subarray(1), 5); }
  for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 4.6, u = Math.sin(a), v = Math.cos(a); L(W(16, u * 4.2, zb + 2.5 + v * 3.6), W(11.5 - (i % 3), u * 8, zb + 2.5 + v * 7 + p.rouse * 1.5), 1.9, 0.4, i % 2 ? B_SAND : B_BELLY, 5); }
  for (const f0 of [12, -16]) for (const s of [-1, 1]) L(W(f0 - 1, s * 5.2, zb * 0.6), W(f0 - 5, s * 6.4, zb * 0.6 - 3), 1.3, 0.3, B_SAND.subarray(0, 4), 3);
  const hd = [23 + p.strike * 6 - p.wind * 2, 0, zb + 2.5 + p.rouse * 3 - low * 1]; L(W(15, 0, zb + 2.5 + p.rouse * 2), W(hd[0] - 2, 0, hd[2]), 5.4, 4.6, B_SAND, 5);
  L(W(hd[0] - 2, 0, hd[2] + 0.5), W(hd[0] + 3, 0, hd[2]), 5, 4.4, B_SAND, 8); L(W(hd[0] + 3, 0, hd[2] - 0.6), W(hd[0] + 8, 0, hd[2] - 2), 3.2, 2.1, B_BELLY, 8);
  for (const s of [-1, 1]) { L(W(hd[0] - 1, s * 3.4, hd[2] + 3.6), W(hd[0] - 7 - p.rouse, s * 5.4, hd[2] + 9 + p.rouse * 2), 2, 0.4, B_SAND, 9); L(W(hd[0] - 6.4 - p.rouse, s * 5.3, hd[2] + 8.4 + p.rouse * 2), W(hd[0] - 8.6 - p.rouse, s * 5.8, hd[2] + 11 + p.rouse * 2), 0.6, 0.3, B_STRIPE, 9); beye(R, W(hd[0] + 3.2, s * 3, hd[2] + 2.6)); L(W(hd[0] + 1, s * 4.6, hd[2] - 1.5), W(hd[0] - 1, s * 6.4, hd[2] - 3.5), 1.1, 0.3, B_BELLY, 8); }
  { const n = W(hd[0] + 8.6, 0, hd[2] - 1.6); R.dot(n[0], n[1], n[2] + 6, B_DARK, 12); R.dot(n[0], n[1] + 1, n[2] + 6, B_DARK, 12); }
  const sw = Math.sin(p.walk * 0.7) * 3 * (0.4 + p.stride), t1 = W(-28, sw * 0.4, zb - 2), t2 = W(-37, sw, zb - 5 + low * 2), t3 = W(-45, sw * 1.6, zb - 2 + p.rouse * 4); L(W(-21, 0, zb + 1), t1, 2.4, 2, B_SAND, 4); L(t1, t2, 2, 1.6, B_SAND, 4); L(t2, t3, 1.6, 1.3, B_STRIPE, 4); for (let i = 0; i < 7; i++) { const q = i / 6, c = [-24 - q * 19, sw * (0.3 + q * 1.2), zb - 1 - q * 3 + low * 2 * q]; L(W(...c), W(c[0] - 3, c[1] + (i % 2 ? 2.6 : -2.6), c[2] - 2.5), 1.3, 0.3, i > 4 ? B_STRIPE : B_SAND, 4); }
  return bend(R, co, si, 34, 9, p);
}
// 4. THE WADER: a heron as tall as a man, black and ragged, with a beak like a spear. It stands dead still in the shallows.
function drawWader(R, p0) {
  const { p, co, si, W, L } = bset(R, p0, 1.1, null), st = Math.max(-0.5, (p.strike || 0) - p.wind * 0.5);
  // dying: the neck whips straight up and the wings flare; the legs fold under it and it drops; the neck falls forward along the ground and the wings spill open
  const d = p.die ?? -1, dead = d >= 0, up = dead ? Math.sin(Math.min(1, d / 0.32) * Math.PI) : 0, fold = dead ? part01(0.2, 0.7, d) : 0, drop = dead ? part01(0.5, 1.15, d) : 0, spr = dead ? part01(0.35, 1.1, d) : 0, sag = d > 1.1 ? Math.sin((d - 1.1) * 14) * Math.exp(-(d - 1.1) * 4) : 0, zb = 33 - fold * 25, mx = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  for (const [s, ph] of [[3.2, 0], [-3.2, Math.PI]]) { const a = p.walk + ph, sw = Math.sin(a) * p.stride * 8, lift = Math.max(0, Math.cos(a)) * p.stride * 9 + (s < 0 ? (p.tuck || 0) * 16 : 0), kn = W(-3 + sw * 0.4 - 4 * (1 + lift / 16) - fold * 8, s * (1 + fold * 1.3), (16 + lift * 0.5) * (1 - fold * 0.78)), ft = W(-2 + sw, s, 1 + lift); L(W(-2, s, Math.max(3, zb - 5)), kn, 1.5, 1.1, B_LEG, 3); L(kn, ft, 1.1, 0.9, B_LEG, 3); for (const t of [-1, 0, 1]) L(ft, W(-2 + sw + 6, s + t * 2.4, 0.8 + lift), 0.8, 0.5, B_LEG, 3); L(ft, W(-2 + sw - 3, s, 0.8 + lift), 0.8, 0.5, B_LEG, 3); }
  L(W(-12, 0, zb - 1), W(-2, 0, zb + 1), 5.4, 7.6, B_FEATH, 4); L(W(-2, 0, zb + 1), W(6, 0, zb + 4), 7.6, 5.8, B_FEATH, 4);
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const f = 4 - i * 2.4; L(W(f, s * (6.4 - i * 0.2), zb + 3 - i * 0.3), W(f - 5 - i * 0.6 - spr * 6, s * (7 - i * 0.3 + spr * (3.5 + (i % 3) * 2.2) + up * 5 + sag * 1.5), Math.max(1.2, (zb - 7 - i * 1.3) * (1 - spr) + 2 * spr + up * 7 * (1 - spr))), 1.9, 0.5, i % 2 ? B_FEATH : B_FEATH.subarray(0, 4), 5); } // ragged wings, folded, hanging like a cloak
  for (let i = 0; i < 4; i++) L(W(-12 - i, (i - 1.5) * 1.6, zb - 2), W(-19 - i * 1.5, (i - 1.5) * (2.4 + spr * 2), Math.max(1, zb - 12 - i)), 1.6, 0.4, B_FEATH.subarray(0, 3), 4);
  const ny = p.neck || 0, rot = (v, a) => { const c = Math.cos(a), n = Math.sin(a), f = v[0] - 6; return [6 + f * c - v[1] * n, f * n + v[1] * c, v[2]]; }, hd0 = mx([11 + st * 14 - up * 5, 0, zb + 24 - st * 12 + p.rouse * 2 + up * 5 + (p.gulp || 0) * 1.6 + (p.gulp ? 3 : 0)], [28, 4, 2.6], drop), n1 = rot(mx([9, 0, zb + 10], [12, 1, 6], drop), ny * 0.3), n2 = rot(mx([5 + st * 6 - up * 2, 0, zb + 19 - st * 4 + up * 3], [20, 4.5, 3.2], drop), ny * 0.65), hd = rot(hd0, ny), H = (df, ds, dz) => W(...rot([hd0[0] + df, hd0[1] + ds, hd0[2] + dz * (1 - drop * 0.8)], ny)); L(W(6, 0, zb + 4), W(...n1), 3.6, 2.4, B_FEATH, 6); L(W(...n1), W(...n2), 2.4, 2, B_FEATH, 6); L(W(...n2), W(...hd), 2, 2.2, B_FEATH, 6);
  for (let i = 0; i < 5; i++) L(W(8 - i * 0.5, 0, zb + 8 - i * 1.5), W(10 - i * 0.4, (i % 2 ? 1 : -1) * 1.4, Math.max(1, zb - 1 - i * 2.2)), 1.2, 0.3, B_FEATH.subarray(1), 6); // long breast plumes
  L(H(-1, 0, 0), H(3, 0, -0.6), 3, 2.6, B_FEATH, 8); L(H(3, 0, -0.8), H(19, 0, -5.5), 1.7, 0.35, B_BEAK, 9);
  L(H(-1, 0, 2), H(-9, 0, 0.5), 1.1, 0.3, B_FEATH.subarray(0, 3), 8); L(H(-1, 0.8, 1.6), H(-8, 1.6, -1.5), 0.9, 0.3, B_FEATH.subarray(0, 3), 8); // the crest
  if (d < 0.8) for (const s of [-1, 1]) beye(R, H(2, s * 2.2, 0.6), shade32('#e6c86a'));
  return bend(R, co, si, 16, 9, p);
}

// ---------- the rabbit: small, drawn from every side, so it can turn and bound away in a curve ----------
const B_RAB = ramp32('#2e281f', '#4a4031', '#685b45', '#85765a', '#a09172', '#b8aa8a'), B_RABP = ramp32('#8a8068', '#b0a78c', '#d0c8ae');
// hop: where it is in one bound (0 gathered on the ground, PI/2 stretched out in the air). go 0-1 how hard it is moving, sit 0-1 up on its haunches listening
function drawRabbit(R, p0) {
  const { p, co, si, W, L } = bset(R, { go: 0, sit: 0, hop: 0, ...p0 }, 1, [0.05, 0.4]), dead = p.die !== undefined, go = dead ? 0 : p.go, sit = dead ? 0 : p.sit * (1 - go), air = Math.max(0, Math.sin(p.hop)) * go, ext = Math.sin(p.hop) * go, zb = 4.6 + air * 5.5 + sit * 1.2, pitch = sit * 5 + Math.cos(p.hop) * go * 1.6;
  for (const s of [-1, 1]) { const hf = W(-6.5 - ext * 5.5 + sit * 3, s * 3.1, 1 + air * 4.5 + Math.max(0, ext) * 1.5), ff = W(5 + ext * 4.5 - sit * 2.5, s * 1.9, 1 + air * 4 + sit * 3.5 + Math.max(0, -ext) * 1); // the long hind feet reach back as it pushes off and swing through under it
    L(W(-4.5, s * 2.6, zb + 0.5), W(-3 - ext * 2, s * 3.4, 2.6 + air * 4), 3.1, 2, B_RAB, 3); L(W(-3 - ext * 2, s * 3.4, 2.6 + air * 4), hf, 1.6, 1.3, B_RAB, 3); L(hf, [hf[0] + co * 2.4, hf[1] + si * 2.4 * CAM_Y, hf[2]], 1.2, 1, B_RAB.subarray(1), 3);
    L(W(3.5, s * 1.9, zb + pitch * 0.6), ff, 1.5, 1.1, B_RAB, 3); }
  L(W(-5.5, 0, zb + 0.6), W(-3.5, 0, zb + 0.8), 4.5, 4.6, B_RAB, 4); L(W(-3.5, 0, zb + 0.8), W(3.5, 0, zb + 0.6 + pitch), 4.4, 3.5, B_RAB, 4); L(W(1, 0, zb - 1.2 + pitch * 0.7), W(4, 0, zb - 1.4 + pitch), 2.6, 2.4, B_RABP, 4);
  L(W(-9.2, 0, zb + 1.6), W(-9.6, 0, zb + 2.2), 2.1, 2, B_RABP, 5); // the scut
  const hy = p.head || 0, hc = Math.cos(hy), hs = Math.sin(hy), hd = [6.2 + ext * 0.8 - sit * 1.5, 0, zb + 2.6 + pitch * 1.25 + sit * 1.5], H = (df, ds, dz) => W(hd[0] + df * hc - ds * hs, df * hs + ds * hc, hd[2] + dz);
  L(H(-1, 0, 0), H(1.6, 0, -0.3), 2.9, 2.5, B_RAB.subarray(1), 8); L(H(1.6, 0, -0.5), H(3.6, 0, -1.1), 2.2, 1.5, B_RAB.subarray(1), 8); L(H(4.2, 0, -1.2), H(4.4, 0, -1.2), 0.9, 0.8, B_RAB, 9);
  const lay = dead ? 1 : go * 0.85; for (const s of [-1, 1]) { L(H(-0.8, s * 1.4, 1.8), H(-2.5 - lay * 4, s * (2.1 + lay * 0.4), 8.5 - lay * 6 + sit * 1.5), 1.25, 0.8, B_RAB.subarray(1), 10); L(H(-0.9, s * 1.4, 2.2), H(-2.2 - lay * 3.4, s * 2, 7.3 - lay * 5 + sit * 1.3), 0.6, 0.4, B_RABP, 10); } // the ears: up when it listens, laid flat along the back when it runs
  if (!dead) for (const s of [-1, 1]) { const e = H(1.5, s * 2, 0.7); R.dot(e[0], e[1], e[2] + 4, B_DARK, 12); }
  return bend(R, co, si, 9, 4.5, p);
}

// ---------- THE STILT WALKER: twice his height on legs like poles. It kills with one of them, straight down ----------
const C_ROBE = ramp32('#0b0a0a', '#151312', '#201d1b', '#2d2926', '#3a3531'), C_RAG = ramp32('#15130f', '#25221b', '#363226', '#484333'), C_PALE = ramp32('#2f2f2a', '#4e4e44', '#74745f', '#98987f', '#b5b59a'), C_ROPE = ramp32('#3a2f1c', '#5a4a2c', '#7a663e');
// wind 0-1: one leg drawn up high over him. strike 0-1: driven down, reach map pixels ahead; above 1 it leans its weight on it. die: seconds since it fell
function drawStilt(R, p0) {
  const { p, co, si, W, L } = bset(R, p0, 1.45, null), st = Math.min(1, p.strike), pr = Math.max(0, p.strike - 1) * 4, wd = Math.max(0, Math.min(1, p.wind)) * (1 - st), up = Math.max(wd, st), rc = (p.reach || 40) / 1.45, d = p.die ?? -1, k = d < 0 ? 0 : Math.min(1, d / 0.9) ** 2, ov = Math.max(0, Math.min(1, p.over || 0)), hz = 54 * (1 - 0.78 * k) + wd * 5 - st * 6 - pr * 5 + ov * 3 + ov * Math.abs(Math.cos(p.walk)) * 2, fw = st * 4 - wd * 4 + k * 10 + pr * 3, mx = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), sway = Math.sin(p.walk * 2) * p.stride;
  for (const [s, ph] of [[2.6, 0], [-2.6, Math.PI]]) { const a = p.walk + ph, hi = Math.max(0, Math.cos(a)) ** 0.7 * ov, sw = Math.sin(a) * p.stride * (12 + ov * 5), lift = Math.max(0, Math.cos(a)) * p.stride * 8 + hi * 20, u = s > 0 ? up : 0;
    let kn = [-5 + sw * 0.5 + hi * 12 - k * 9 * (s > 0 ? 1 : -1), s * (1.4 + k * 7 + hi * 2), (28 + lift * 0.8) * (1 - 0.6 * k)], ft = [1 + sw + (s < 0 ? -up * 5 : 0) + k * 12 * (s > 0 ? 1 : -1), s * (1.8 + k * 9), 1 + lift];
    if (u > 0) { const kn1 = mx([9, s, hz + 12], [rc * 0.62, s * 0.6, hz * 0.6], st), ft1 = mx([rc * 0.7, s * 0.3, hz + 2], [rc, 0, -1.5], st); kn = mx(kn, kn1, u); ft = mx(ft, ft1, u); }
    const hip = W(fw, s, hz), K = W(...kn), F = W(...ft); L(hip, K, 2.4, 1.7, C_PALE.subarray(0, 4), 3); L(K, F, 1.7, 0.6, C_PALE.subarray(0, 4), 3); L(W(kn[0] - 0.4, kn[1], kn[2] + 0.5), W(kn[0] + 0.4, kn[1], kn[2] - 0.5), 1.9, 1.9, C_PALE.subarray(1), 3); } /* legs like poles, knees bending the wrong way */
  L(W(fw - 1, 0, hz - 1), W(fw, 0, hz + 5), 4.4, 3.6, C_RAG, 4); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, long = (i * 7) % 4; L(W(fw + Math.cos(a) * 3.6, Math.sin(a) * 3.6, hz + 1), W(fw + Math.cos(a) * 5 - 1 - st * 3, Math.sin(a) * 5, hz - 6 - long * 2 + k * 4), 1.8, 0.4, i % 2 ? C_RAG : C_ROBE, 4); } /* a few long rags from the waist */
  const lean = st * 7 + k * 12 - wd * 3 + pr * 5, sh = [fw + 3 + lean, 0, hz + 15 - st * 3 - k * 9 - pr * 2], hd = [sh[0] + 3 + st * 4 + k * 4 + pr * 2, 1.5, sh[2] + 7 - st * 5 - k * 5 - pr * 3];
  L(W(fw, 0, hz + 5), W(...sh), 3.6, 4.6, C_PALE.subarray(0, 4), 5); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const q = (i + 1) / 5, c = [fw + (sh[0] - fw) * q, 0, hz + 5 + (sh[2] - hz - 5) * q]; L(W(c[0] + 1, s, c[2]), W(c[0] + 1.8, s * 4.4, c[2] - 0.6), 0.7, 0.5, C_PALE.subarray(2), 6); } /* ribs */
  /* a black hangman's hood and mantle, torn to ribbons that trail down its back, and the rope still round its neck */
  L(W(sh[0] - 2.5, 0, sh[2] - 1), W(sh[0] + 0.5, 0, sh[2] + 1.5), 6.2, 5.6, C_ROBE, 7); for (let i = 0; i < 11; i++) { const a = 1.05 + i / 10 * 4.18, long = 12 + ((i * 5) % 4) * 7 + (i > 3 && i < 7 ? 13 : 0), cx = sh[0] - 2 + Math.cos(a) * 5, cy = Math.sin(a) * 5.6, bk = Math.max(0, -Math.cos(a)), dz = Math.max(3, sh[2] - long + k * 20); L(W(cx, cy, sh[2] + 0.5), W(cx + Math.cos(a) * 2 - bk * (2 + p.stride * 5 + st * 6 - wd * 5) + sway * bk * 2, cy * 1.18 + sway * 1.5 * (i % 2 ? 1 : -1), dz), 2.2, 0.45, i % 3 ? C_ROBE : C_ROBE.subarray(0, 4), 7); }
  L(W(...sh), W(hd[0] - 1, hd[1], hd[2] - 2), 1.6, 1.5, C_PALE.subarray(1), 6); L(W(hd[0] - 2.2, hd[1], hd[2] + 0.4), W(hd[0] + 0.6, hd[1], hd[2] + 0.2), 4.5, 4.2, C_ROBE, 8); L(W(hd[0] - 2.6, hd[1], hd[2] + 3.2), W(hd[0] - 4.2, hd[1], hd[2] + 6.6), 2.6, 0.5, C_ROBE, 8); L(W(hd[0] + 1.6, hd[1], hd[2] - 0.5), W(hd[0] + 2.2, hd[1], hd[2] - 0.8), 3, 2.7, C_PALE.subarray(2), 9); /* a pale face deep in the hood */
  if (d < 0.7) for (const s of [-1, 1]) { const e = W(hd[0] + 5.2, hd[1] + s * 1.3, hd[2] + 0.1); R.dot(e[0], e[1], e[2] + 6, B_DARK, 12); R.dot(e[0], e[1] + 1, e[2] + 6, B_DARK, 12); } L(W(hd[0] + 4.2, hd[1], hd[2] - 2.6), W(hd[0] + 4.4, hd[1], hd[2] - 4.6 - st * 1.5), 0.8, 0.5, B_RIB, 10); /* the jaw hangs */
  L(W(sh[0] + 1.5, -2.6, sh[2] + 3.4), W(sh[0] + 1.5, 2.6, sh[2] + 3.4), 1, 1, C_ROPE, 10); L(W(sh[0] + 3, 1.6, sh[2] + 3), W(sh[0] + 4.5 + sway, 2.2 + sway, sh[2] - 15 + k * 8), 0.8, 0.6, C_ROPE, 10);
  for (const s of [-1, 1]) { const back = wd * 9 - st * 4, el = [sh[0] + 2 - back, s * (7 + wd * 4 + k * 5 + ov * 5), sh[2] - 20 + wd * 5 + k * 12], ha = [sh[0] + 8 - back * 1.8 + st * 5, s * (6 + wd * 7 + k * 8 + ov * 10), Math.max(1.5, sh[2] - 36 + wd * 8 + k * 24)]; L(W(sh[0], s * 4.6, sh[2] - 1), W(...el), 1.6, 1.2, C_PALE.subarray(0, 4), 6); L(W(...el), W(...ha), 1.2, 0.8, C_PALE.subarray(0, 4), 6); for (const t of [-1, 0, 1]) L(W(...ha), W(ha[0] + 3, ha[1] + t * 1.6, Math.max(0.8, ha[2] - 6)), 0.7, 0.2, B_TUSK.subarray(0, 3), 7); } /* arms to its knees, fingers like awls */
  return bend(R, co, si, 10, 7, p);
}
// ---------- CROWS: one bird. up 0 sitting, 1 on the wing; flap is the wing beat, peck 0-1 its head down ----------
function drawCrow(R, p0) {
  const { p, co, si, W, L } = bset(R, p0, 1, null), up = p.up || 0, fl = Math.sin(p.flap || 0), peck = p.peck || 0, zb = 6;
  if (!up) for (const s of [-1.6, 1.6]) { L(W(0, s, zb - 2), W(0.5, s, 1), 0.7, 0.5, B_LEG, 3); L(W(0.5, s, 1), W(3, s, 0.6), 0.6, 0.4, B_LEG, 3); }
  L(W(-5, 0, zb), W(2, 0, zb + 1), 3, 3.6, B_FEATH, 4); L(W(-5, 0, zb), W(-12, 0, zb - 1.5 + up * 1.5), 2.2, 0.7 + up, B_FEATH.subarray(0, 4), 4);
  for (const s of [-1, 1]) { if (!up) { L(W(1, s * 3, zb + 2), W(-5, s * 3.6, zb), 2.6, 0.8, B_FEATH, 5); continue; } const el = W(-1, s * 9, zb + 2 + fl * 4), tip = W(-4, s * 18, zb + 1 + fl * 9); L(W(1, s * 3, zb + 2), el, 2.8, 2.4, B_FEATH, 5); L(el, tip, 2.4, 0.8, B_FEATH, 5); for (let i = 0; i < 4; i++) { const q = 0.35 + i * 0.2, f = -1 - q * 3, sd = s * (4 + q * 14), z = zb + 2 + fl * (1 + q * 8); L(W(f, sd, z), W(f - 5, sd + s, z - 0.6), 1.5, 0.3, B_FEATH.subarray(0, 4), 5); } }
  const hd = [5 + peck * 3, 0, zb + 4 - peck * 6 - up * 2.5]; L(W(2, 0, zb + 1.5), W(hd[0], 0, hd[2]), 2.6, 2.3, B_FEATH, 6); L(W(hd[0] + 1.5, 0, hd[2] - 0.3), W(hd[0] + 6.5, 0, hd[2] - 1.6 - peck * 2), 1.2, 0.3, B_BEAK, 8);
  for (const s of [-1, 1]) beye(R, W(hd[0] + 1, s * 1.7, hd[2] + 0.8));
  return bend(R, co, si, 8, 6, p);
}
function drawCarcass(R, p0) { const { p, co, si, W, L } = bset(R, p0, 1, null); L(W(-13, 0, 2.5), W(9, 2, 3), 3.6, 2.6, B_RIB, 2); L(W(9, 2, 3), W(15, 4, 2.4), 2.2, 2.6, B_RIB, 2); for (let i = 0; i < 6; i++) L(W(-10 + i * 3.6, 0.5, 3.4), W(-10 + i * 3.6, 0.5 + (i % 2 ? 5 : -5), 7.5 - i * 0.3), 0.7, 0.5, B_TUSK, 3); for (const [f, s] of [[-14, 5], [-15, -4], [10, -6]]) L(W(f, s * 0.3, 2), W(f - 5, s * 1.6, 1.2), 1.3, 0.9, B_RIB, 2); return bend(R, co, si, 18, 8, p); }
