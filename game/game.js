// The Last Cart - first playable. World, movement, cart physics, gathering, drawing.
{
const $ = id => document.getElementById(id);
const ROAD_END = 9340, CAVE_X = 99999, MAP_W = 9400, MAP_H = 900, KINDS = ['mushroom', 'wood', 'stone', 'cloth', 'vine', 'oil', 'flower', 'powder', 'berry', 'bone'], FIRE_WOOD = 3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), G2 = (dx, dy) => Math.hypot(dx, dy / CAM_Y);

// ---------- world layout: positions are map pixels ----------
// one road, all the way: out of the house, through the camp country to the big camp, and on into the Black Forest where it meets the forest road
const ROAD = catmull([[250, 452], [400, 482], [560, 430], [800, 400], [1020, 470], [1250, 560], [1480, 520], [1700, 400], [1900, 400], [2010, 430], [2130, 418], [2230, 362], [2330, 302], [2440, 264], [2560, 250], [2720, 258], [2900, 300], [3080, 370], [3260, 430], [3440, 460], [3620, 470], [3760, 470]], 10), GATE = [2560, 250];
// the only way off it: a short path to a glade with dead trees, mushrooms and a vine bush
const SPUR = catmull([[1484, 500], [1502, 420], [1492, 340], [1476, 290]], 8), GLADE = [1465, 244];
const CAVES = [];
// cave mouths: where each one is above, and where it comes out below
const MOUTHS = [], SAND_X = 9700, SAND_W = 1100, inSand = b => b.x > SAND_X - 100, inCave = b => false; // the cave is closed off for now
// abandoned camps: a cold fire you can light, then craft at. tent = where a shelter fits
const CAMPS = [{ x: 1425, y: 672, r: 34, safe: 150, cartAt: [1430, 590, 0] }, { x: 2015, y: 425, r: 126, safe: 255, tent: [2070, 340], cartAt: [2072, 398, -0.12] }, { x: 8250, y: 640, r: 96, safe: 250, tent: [8306, 556], cartAt: [8176, 596, 0] }, { x: 6815, y: 345, r: 92, safe: 240, tent: [6870, 268], cartAt: [6742, 320, 0] }].map(c => ({ ...c, lit: false, glow: 0 }));
const CAMP_INFO = [['The old camp', 'Cold ashes under the pines'], ['The hollow', 'Where the cart stood waiting'], ['The landing', 'Still water and a rotten pier'], ['Farm end', 'The last fence, then open grass']], CAMP_STAGE = [1, 1, 2, 2], TRAVEL_R = 8 * 35;
const CAMP = [2010, 430], START = [340, 487];
// ---------- the opening, east of the camp level: the house, the flight on foot, the dark forest, the open road ----------
const HOME = { x: 150, y: 450, x0: 65, x1: 235, y0: 390, y1: 510 }, inHome = (b, m = 0) => b.x > HOME.x0 - m && b.x < HOME.x1 + m && b.y > HOME.y0 - m && b.y < HOME.y1 + m;
const ROAD2 = catmull([[3760, 470], [3900, 470], [4060, 400], [4200, 300], [4360, 330], [4480, 470], [4600, 590], [4760, 600], [4900, 500], [5020, 380], [5180, 360], [5330, 430], [5460, 450]], 10);
const ROAD3 = catmull([[5460, 450], [5560, 478], [5700, 500], [5900, 520], [6150, 505], [6380, 462], [6460, 450]], 10);
// a point some way along a path (k from 0 to 1), `off` to the right of the way it runs; also gives the heading there
const along = (P, k, off = 0) => { const i = clamp(Math.round(k * (P.length - 1)), 1, P.length - 2), dx = P[i + 1][0] - P[i - 1][0], dy = P[i + 1][1] - P[i - 1][1], d = Math.hypot(dx, dy) || 1; return [Math.round(P[i][0] - dy / d * off), Math.round(P[i][1] + dx / d * off), Math.atan2(dy / CAM_Y, dx)]; };
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, woods = x => sm(3690, 3900, x) * (1 - sm(5360, 5520, x)), darkAt = x => x > SAND_X - 100 ? 0 : x > ROAD_END + 120 ? 1 : sm(2420, 3400, x) * (1 - sm(5300, 5600, x)); // how dark it is under the trees, 0 to 1: it closes in slowly past the big camp
// the wolf den: an opening in the middle of the dark forest. denIn = how far inside its edge a point is
const DEN = { x0: 4660, x1: 4840, y: 575, r: 205 }, denIn = (x, y) => DEN.r - Math.hypot(x - clamp(x, DEN.x0, DEN.x1), y - DEN.y);
const PACK = (() => { const o = [], q = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); }; [[4530, 560], [4660, 430], [4790, 720], [4920, 520]].forEach(([x, gap], i) => { for (let j = 0; j < 7; j++) { const y = 398 + j * 64 + (q(i, j) - 0.5) * 22; if (Math.abs(y - gap) < 72) continue; o.push([Math.round(x + (q(j, i + 9) - 0.5) * 44), Math.round(y), (q(i + 3, j) < 0.5 ? 1 : -1) * (1.3 + q(i, j + 5) * 0.5)]); } }); return o; })(); // asleep in four ragged rows across the clearing, each with one gap, and no two gaps in line: the cart has to weave
const NAPS = [], sandIn = (x, y) => denIn(x, y) - 34; // pale sand where wolves lie, so their dark fur stands out
// walls are solid lines; the front door is one that can be broken
let cellar = false; const CEL = { x0: HOME.x - 52, x1: HOME.x + 62, y0: 424, y1: 492 }, LADDER = [HOME.x + 50, 436];
const HATCH = [HOME.x - 51, 452], DOOR = [HOME.x0, 425, HOME.x0, 475], WALLS = [[HOME.x0, 390, HOME.x1, 390], [HOME.x0, 510, HOME.x1, 510], [HOME.x0, 390, HOME.x0, 425], [HOME.x0, 475, HOME.x0, 510], [HOME.x1, 390, HOME.x1, 432], [HOME.x1, 468, HOME.x1, 510], DOOR];
// farms along the open road, built to his size: x, y, width, depth, look (0 = burnt down, 1-5 houses, 20+ sheds, 'barn'), smoking chimney
const COTS = [[5690, 295, 160, 100, 1, 1], [5890, 290, 100, 120, 'barn', 0], [5556, 322, 72, 50, 21, 0], [6090, 295, 150, 96, 3, 1], [6352, 310, 160, 100, 0, 0]];
const YARDS = [[5700, 400, 70], [5820, 398, 60], [5890, 400, 46], [6090, 400, 60], [6190, 398, 44], [6250, 400, 36]], GATES = [5700, 6214], GATE2 = [6214, 441], GWALL = [6174, 441, 6254, 441], SGATES = [5870, 6270], FWALL = [];
// ways on foot: in at each gate, up the side of the first house, round behind the burnt one
const LANES = [[[5700, 404], [5700, 440], [5700, 476]], [[5797, 404], [5797, 360], [5797, 322]], [[6214, 404], [6214, 320], [6214, 240]], [[6214, 236], [6262, 232], [6334, 233]]];
const YARD = [['wood', 5604, 364], ['hay', 5846, 366], ['hay', 5946, 370], ['well', 5982, 404], ['hay', 6008, 372], ['wood', 6022, 352], ['dead', 6414, 300], ['dead', 6436, 392], ['hay', 5905, 640]];
const GARDENS = [[5946, 386, 0, 0], [5640, 578, 160, 60], [5900, 604, 200, 56], [6190, 588, 150, 56], [5520, 232, 80, 40], [5990, 196, 110, 40]]; // dug rows: x, y (top left), size
const SHADE = [[5540, 262, 1], [5975, 296, 3], [6000, 345, 7], [5800, 222, 7], [6478, 292, 0], [6486, 392, 7], [5600, 650, 7], [5850, 700, 3], [6100, 706, 8], [6380, 640, 5]]; // single trees left standing round the farms
const SMOKE = [[HOME.x - 19, HOME.y - 54, 0], ...COTS.filter(c => c[5]).map(c => [c[0] + c[2] * 0.225 + 10, c[1] - c[3] * 0.275 - 4, 0]), ...BURNT_PILES.filter((p, i) => i < 5).map(p => [6352 + p[0], 310 + p[1] - p[2] * 0.35, 1]), [6352 + 160 * 0.225 + 6, 310 - 100 * 0.275 - 16, 1]];
// ---------- the outback, past the farms: wide grass the cart can cross anywhere, a river, and a lake to fish in ----------
const ROAD4 = catmull([[6460, 450], [6640, 440], [6860, 474], [7120, 520], [7400, 496], [7680, 430], [7960, 412], [8200, 452], [8440, 470]], 10); // a cart track through the grass, down to the river
const RIVER = catmull([[8610, -60], [8570, 110], [8620, 250], [8548, 390], [8520, 520], [8600, 620], [8690, 700]], 10), RIVER_W = 40, LAKE = { x: 8790, y: 985, rx: 640, ry: 330 }, BRIDGE = [8470, 470];
const segD = (x, y, s) => { const dx = s[2] - s[0], dy = s[3] - s[1], t = clamp(((x - s[0]) * dx + (y - s[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(x - s[0] - dx * t, y - s[1] - dy * t); };
// how far out in the water a point is, in pixels; below zero is dry land
let PIER = null; const POOL = [SAND_X + 965, 450, 105, 290], wet = (x, y) => { if (x < 8130) return -999; if (x > SAND_X - 100) return (1 - Math.hypot((x - POOL[0]) / POOL[2], (y - POOL[1]) / POOL[3])) * 34; /* the test ground has a pool of its own */ let d = 1e9; for (let i = 1; i < RIVER.length; i++) d = Math.min(d, segD(x, y, [...RIVER[i - 1], ...RIVER[i]])); return Math.max(RIVER_W - d, (1 - Math.hypot((x - LAKE.x) / LAKE.rx, (y - LAKE.y) / LAKE.ry)) * LAKE.ry); };
// walkable ground = these shapes joined: [x1,y1,x2,y2,halfWidth]
const WALK = [];
for (let x = 6880; x <= 8500; x += 135) WALK.push([x, 450, x + 135, 450, 362]); // the outback is open from tree line to tree line
for (let x = 5600; x < 6360; x += 95) WALK.push([x, 296, x + 95, 296, 104], [x, 186, x + 95, 186, 84]); // the farmsteads are open ground, all the way round behind the houses
const HWALL = COTS.filter(c => c[4]).flatMap(c => { const x0 = c[0] - c[2] / 2 + 5, x1 = c[0] + c[2] / 2 - 5, y0 = c[1] - c[3] / 2 + 4, y1 = c[1] + c[3] / 2 + 42; return [[x0, y0, x1, y0], [x0, y1, x1, y1], [x0, y0, x0, y1], [x1, y0, x1, y1]]; }); // so the houses themselves must be solid
for (let i = 1; i < ROAD.length; i++) WALK.push([...ROAD[i - 1], ...ROAD[i], 88]);
for (let x = SAND_X + 60; x < SAND_X + SAND_W - 60; x += 140) WALK.push([x, 450, x + 140, 450, 420]); // the sand test: open ground all the way across
for (const T of [SPUR, ...CAVES]) for (let i = 1; i < T.length; i++) WALK.push([...T[i - 1], ...T[i], T[0][0] > ROAD_END ? 34 : 30]);
for (const [x, y, w] of [[GLADE[0], GLADE[1], 82]]) WALK.push([x, y, x + 1, y, w]);
for (const L of LANES) for (let i = 1; i < L.length; i++) WALK.push([...L[i - 1], ...L[i], 19]);
WALK.push([5625, 400, 5935, 400, 24], [6030, 400, 6270, 400, 24]); // the yards
for (let x = 5540; x < 6420; x += 95) WALK.push([x, 425, x + 95, 425, 46], [x, 520, x + 95, 520, 60], [x, 625, x + 95, 625, 84]); // all of the farm country is open ground: only the fences, the houses and the trees stop him
WALK.push([6360, 300, 6900, 330, 130], [6400, 610, 6900, 600, 100]); // and it runs straight on into the outback, north and south of the road
WALK.push([6214, 500, 6214, 236, 38], [6214, 236, 6340, 226, 60], [6340, 226, 6620, 250, 120], [6620, 250, 6900, 330, 150]); // the cart gate beside the second house: up past it, round behind the burnt one, and out to the right into the open country
for (const [P, w] of [[ROAD2, 108], [ROAD3, 54], [ROAD4, 60]]) for (let i = 1; i < P.length; i++) WALK.push([...P[i - 1], ...P[i], w]);
WALK.push([DEN.x0, DEN.y, DEN.x1, DEN.y, DEN.r]);
WALK.push([HOME.x - 60, 450, HOME.x + 60, 450, 140]);
WALK.push([CAMP[0], CAMP[1], CAMP[0] + 6, CAMP[1], 246], [1415, 660, 1435, 665, 92]);
const nearSeg = (x, y, s) => { const dx = s[2] - s[0], dy = s[3] - s[1], t = clamp(((x - s[0]) * dx + (y - s[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1), px2 = s[0] + dx * t, py2 = s[1] + dy * t; return [Math.hypot(x - px2, y - py2), px2, py2]; };
function room(x, y) { let best = -1e9, at = null; for (const s of WALK) { if (Math.abs(x - s[0]) > 420) continue; const n = nearSeg(x, y, s); if (s[4] - n[0] > best) { best = s[4] - n[0]; at = n; } } return [best, at]; }
const ROADSEG = []; for (const P of [ROAD, ROAD2, ROAD3, ROAD4]) for (let i = 1; i < P.length; i++) ROADSEG.push([...P[i - 1], ...P[i]]);
const roadDist = (x, y) => { let d = 1e9; for (const s of ROADSEG) if (Math.abs(x - s[0]) < 260) d = Math.min(d, nearSeg(x, y, s)[0]); return d; };

// solid things: kind, x, y, radius
const FOREST = ROAD2.slice(4), STONES = [[0.14, 34], [0.21, -34], [0.28, 32], [0.35, -34], [0.42, 34], [0.765, 34], [0.83, -34]].map(([k, o]) => along(ROAD2, k, o));
// worked land in the east of the outback, before the river: two potato fields with a pair of scarecrows each, and a small berry patch where one of the scarecrows is not one
const FIELDS = [[7540, 255, 300, 150, 0], [7790, 630, 300, 150, 0], [7960, 250, 150, 110, 1]], CROWS = [[7460, 222], [7625, 292], [7708, 598], [7872, 664]], inField = (x, y, m = 0) => FIELDS.some(f => Math.abs(x - f[0]) < f[2] / 2 + m && Math.abs(y - f[1]) < f[3] / 2 + m), SACKPOSE = [7992, 262];
const SOLID = [...STONES.map(([x, y]) => ['rock', x, y, 13]), ['none', -500, -500, 1], ...CROWS.map(([x, y]) => ['none', x, y, 6]),
  ['sign', 2196, 446, 4],
  ...MOUTHS.flatMap(m => [['mouth', m.x, m.y, 24], ['none', m.x - 30, m.y, 18], ['none', m.x + 30, m.y, 18], ['wayout', m.X, m.Y, 10]]),
  ['rock', 6990, 300, 15], ['rock', 7480, 640, 17], ['rock', 7830, 250, 14], ['rock', 8120, 690, 16], ['rock', 8418, 330, 15], ['rock', 8392, 742, 13], // out in the grass
  ['rock', 420, 560, 17], ['rock', 655, 345, 15], ['rock', 905, 520, 20], ['rock', 1150, 455, 14], ['rock', 1322, 612, 16], ['rock', 1640, 372, 14], ['rock', 820, 318, 12],
  ['bush', 300, 425, 16], ['bush', 1010, 395, 18], ['bush', 1330, 455, 16], ['bush', 1640, 520, 18], ['log', 720, 480, 12], ['stump', 500, 372, 9],
  ['rock', 1745, 505, 15], ['wheel', 1395, 722, 2], ['rags', 1478, 646, 2], ['log', 1930, 528, 12],
  ['lair', 4748, 388, 24], ['none', 4716, 392, 18], ['none', 4780, 392, 18], ['rock', 4530, 712, 17], ['rock', 4632, 402, 14], ['stump', 4662, 752, 10], // round the wolf den
  ['hchest', HOME.x + 12, 496, 13], ['table', HOME.x - 45, 490, 17], ['hbed', HOME.x + 58, 494, 11], ['none', HOME.x + 46, 494, 10], ['none', HOME.x + 70, 494, 10], ['stool', HOME.x - 20, 486, 5], ...[[0.12, -54], [0.2, 52], [0.42, -50], [0.8, -52]].map(([k, o]) => ['rock', ...along(ROAD2, k, o).slice(0, 2), 15]), ['rags', 6580, 376, 2], ['wheel', 6640, 388, 2]].map(([kind, x, y, r]) => ({ kind, x, y, r }));
for (const c of CAMPS) SOLID.push({ kind: 'fire', x: c.x, y: c.y, r: 11, camp: c });
// things to gather or search; items = what is still in there
const YIELD = { berry: ['berry', 'berry'], flower: ['flower'], mushroom: ['mushroom'], branches: ['wood'], stones: ['stone', 'stone'], tree: ['wood', 'wood', 'wood'], vine: ['vine', 'vine', 'vine'], bigtree: ['fell'] };
// what grows in the outback: plenty of it, scattered, and nothing in the way of the cart for long
const OUTRES = [], OUTGRASS = [], OUTCAMP = [8250, 640];
{ const q = rng(2031), clear = (x, y, m) => roadDist(x, y) > 52 && G2(x - BRIDGE[0], y - BRIDGE[1]) > 110 && wet(x, y) < -30 && room(x, y)[0] > 34 && !inField(x, y, 26) && G2(x - OUTCAMP[0], y - OUTCAMP[1]) > 170 && G2(x - CAMPS[3].x, y - CAMPS[3].y) > 170 && !OUTRES.some(o => G2(o[1] - x, o[2] - y) < m) && !SOLID.some(o => G2(o.x - x, o.y - y) < o.r + 30);
  const put = (kind, n, x0, x1, m) => { for (let i = 0, tries = 0; i < n && tries < 600; tries++) { const x = Math.round(x0 + q() * (x1 - x0)), y = Math.round(130 + q() * 640); if (!clear(x, y, m)) continue; OUTRES.push([kind, x, y]); i++; } };
  put('bigtree', 7, 6900, 8400, 120); put('tree', 24, 6760, 8440, 64); put('vine', 8, 6800, 8420, 70); put('mushroom', 14, 6760, 8440, 60); put('flower', 12, 6760, 8440, 60); put('branches', 10, 6760, 8440, 60); put('stones', 5, 6800, 8300, 70);
  for (const k of [0.32, 0.46, 0.6, 0.74, 0.86]) { const i = Math.round(k * (RIVER.length - 1)), [x, y] = RIVER[i]; if (Math.abs(y - BRIDGE[1]) > 90) OUTRES.push(['stones', Math.round(x - 78 - q() * 20), Math.round(y + (q() - 0.5) * 30)]); } // the river leaves stones on its bank
  // tall grass in wide swathes: several patches run together
  for (let i = 0, tries = 0; i < 17 && tries < 500; tries++) { const x = 6700 + q() * 1700, y = 150 + q() * 600; if (roadDist(x, y) < 95 || wet(x, y) > -70 || G2(x - OUTCAMP[0], y - OUTCAMP[1]) < 210 || G2(x - CAMPS[3].x, y - CAMPS[3].y) < 210 || OUTGRASS.some(g => G2(g[0] - x, g[1] - y) < 150)) continue; i++; const a = q() * TAU, n = 2 + (q() * 3 | 0); for (let k = 0; k < n; k++) { const gx = Math.round(x + Math.cos(a) * (k - (n - 1) / 2) * 58 + (q() - 0.5) * 16), gy = Math.round(y + Math.sin(a) * (k - (n - 1) / 2) * 44 + (q() - 0.5) * 12); if (roadDist(gx, gy) > 70 && room(gx, gy)[0] > 44 && !inField(gx, gy, 64)) OUTGRASS.push([gx, gy]); } }
  for (let i = 0, tries = 0; i < 13 && tries < 400; tries++) { const x = Math.round(6720 + q() * 1640), y = Math.round(140 + q() * 620); if (!clear(x, y, 86) || OUTGRASS.some(g => G2(g[0] - x, g[1] - y) < 60)) continue; i++; SHADE.push([x, y, [12, 15, 16, 14, 17, 9, 6, 13, 10, 8, 11][i % 11]]); OUTRES.push(['none', x, y]); } // a few trees standing alone
  for (let i = OUTRES.length - 1; i >= 0; i--) if (OUTRES[i][0] === 'none') OUTRES.splice(i, 1); }
const RES = [['flower', 318, 512], ['flower', 760, 398], ['flower', 1236, 520], ['flower', 1880, 470], ['flower', 2540, 372], ['flower', 5630, 470], ['flower', 6010, 560], ['flower', 6420, 520], ['mushroom', 372, 405], ['mushroom', 1300, 625], ['mushroom', 1745, 335],
  ['branches', 290, 555], ['branches', 760, 340], ['branches', 1060, 540], ['branches', 1420, 478], ['branches', 1800, 470],
  ['tree', 512, 528], ['tree', 940, 395], ['tree', 1235, 490], ['tree', 1680, 465], ['tree', 1935, 522],
  ['stones', 645, 460], ['stones', 1130, 600], ['stones', 1850, 345],
  ['pack', 1462, 722, ['cloth', 'cloth', 'cloth']], // bags are rare: this one at the small camp, and one in the cave
  ['vine', 710, 330], ['vine', 1250, 636], ['vine', 1800, 318],
  ['bigtree', 1386, 484], ['bigtree', 1932, 312],
  ['stones', 3150, 482], ['mushroom', 3330, 506], ['branches', 2760, 320], ['branches', 3010, 290], ...[['stones', 0.08, -50], ['stones', 0.78, 50], ['branches', 0.06, 55], ['branches', 0.33, -55], ['branches', 0.82, 52], ['tree', 0.4, 58], ['tree', 0.74, -58], ['mushroom', 0.27, -50]].map(([k, t, o]) => [k, ...along(ROAD2, t, o).slice(0, 2)]),
  ['crate', 5792, 330, ['wood', 'cloth']], // by the side of the first farmhouse
  ['drop', 1444, 640, ['cloth']], ['drop', 1500, 668, ['cloth']], // the small camp: scraps of an old tent
  ['tree', 1534, 412], ['tree', 1413, 228], ['bigtree', 1494, 204], ['tree', 1529, 262], ['mushroom', 1425, 284], ['mushroom', 1512, 300], ['mushroom', 1453, 204], ['vine', 1397, 262], // the spur and its glade
  ...[[7905, 214], [7948, 210], [7990, 216], [8024, 222], [7902, 252], [7942, 256], [8026, 258], [7908, 290], [7950, 292], [7994, 296]].map(([x, y]) => ['berry', x, y]),
  ...OUTRES, ['pack', 6612, 392, ['cloth', 'vine']], // the bundle in the old camp at the edge of the outback: the bow is in it
  ['stones', HOME.x1 + 30, 492], // right outside the back door: something to throw
].map(([kind, x, y, items], id) => ({ id, kind, x, y, items: [...(items || YIELD[kind])], search: !!items && kind !== 'drop', shake: 0 }));
const DOORSTONES = RES.find(q => q.kind === 'stones' && q.x === HOME.x1 + 30); DOORSTONES.items = ['stone', 'stone', 'stone']; // a small heap by the door: the first thing he is shown

// two rows of trees round the last camp: wood to fetch, and more room for every one that goes
{ const q = rng(41); for (const [d, n] of [[190, 19], [236, 24]]) for (let i = 0; i < n; i++) { const a = (i + (d > 200 ? 0.5 : 0) + (q() - 0.5) * 0.3) / n * TAU, D = d + (q() - 0.5) * 14, x = Math.round(CAMP[0] + 3 + Math.cos(a) * D), y = Math.round(CAMP[1] + Math.sin(a) * D * CAM_Y);
  if (roadDist(x, y) < 76 || RES.some(r => G2(r.x - x, r.y - y) < (r.kind === 'bigtree' ? 41 : 34)) || SOLID.some(s => G2(s.x - x, s.y - y) < s.r + 30) || G2(2070 - x, 340 - y) < 66) continue;
  RES.push({ id: RES.length, kind: 'bigtree', x, y, items: ['fell'], search: false, shake: 0 }); } }
for (const r of RES) if (r.id > 62) r.id += 2; /* two things that were in this list are gone. The rest keep the numbers they had, because the number picks how each one looks */
// single things worth the walk
const FINDS = [{ id: 'oil', x: 6292, y: 238 }, { id: 'dig1', dig: true, x: 5776, y: 176 }], findable = f => !gear.found.includes(f.id) && !(f.id === 'lantern' && gear.lantern);
// tall trees of the dark forest. We look down past their tops: the foot is on the ground, the crown is up near us
const TALL = []; { const q = rng(909), free = (x, y, m) => !RES.some(r => G2(r.x - x, r.y - y) < 26) && !SOLID.some(s => G2(s.x - x, s.y - y) < s.r + 24) && !TALL.some(t => G2(t.x - x, t.y - y) < m);
  for (let i = 0; i < 900; i++) { const k = 0.025 + q() * 0.94, o = (q() < 0.5 ? -1 : 1) * (72 + q() * 130), [x, y] = along(ROAD2, k, o), d = roadDist(x, y), gap = d < 122 ? 62 : 104; if (d < 70 || denIn(x, y) > -14 || woods(x) < 0.75 || !free(x, y, gap)) continue; TALL.push({ x, y, v: q() * 4 | 0, foot: d < 122, up: 0.44 + q() * 0.16 }); }
  for (const k of [0.1, 0.175, 0.3, 0.385, 0.74, 0.86]) { const [x, y] = along(ROAD2, k, (q() < 0.5 ? -1 : 1) * 30); TALL.push({ x, y, v: 4 + (q() * 2 | 0), foot: false, up: 0.7 }); } // boughs that reach right over the road
  for (const t of TALL) if (t.foot) SOLID.push({ kind: 'trunk', x: t.x, y: t.y, r: 8, t }); }
// twigs on the forest road: they snap under a foot or a wheel
const TWIGS = []; { const q = rng(515); for (let i = 0; i < 210; i++) { const [x, y] = along(ROAD2, 0.03 + q() * 0.93, (q() - 0.5) * 92); if (denIn(x, y) > 20 && q() < 0.85) continue; TWIGS.push({ x: x + q() * 8, y: y + q() * 8, v: q() * 5 | 0, broke: false }); } }
const BASE_SOLID = SOLID.length;
// tall grass: crouch in it and nothing sees you
const GRASS = [[430, 400], [570, 352], [810, 474], [990, 532], [1080, 416], [1080, 580], [1280, 490], [1640, 452], [1510, 586], [1690, 330], [1890, 482], [1760, 478],
  ...[[0.4, -60], [0.84, -60], [0.87, 60]].map(([k, o]) => along(ROAD2, k, o)), ...OUTGRASS, [SAND_X + 400, 560], [SAND_X + 500, 190], [SAND_X + 700, 330]].map(([x, y]) => ({ x, y, r: 35 })); // all beside the road, never on it
// each patch is some ninety little clumps, set in rows from back to front, and every clump bends by itself
{ const i = GRASS.findIndex(g => PACK.some(p => G2(p[0] - g.x, p[1] - g.y) < 50)); if (i >= 0) GRASS.splice(i, 1); } // no wolf lies in the tall grass
GRASS.forEach((g, k) => { const r = rng(300 + k), rows = new Map(); for (let i = 0; i < 95; i++) { const a = i * 2.39996, d = Math.sqrt((i + 0.5) / 95) * 38, t = { x: g.x + Math.cos(a) * d + (r() - 0.5) * 4, y: g.y + Math.sin(a) * d * 0.8 + (r() - 0.5) * 3, v: i % 6, b: 0, bv: 0, p: r() * 6 }, j = Math.round((t.y - g.y) / 7); if (!rows.has(j)) rows.set(j, []); rows.get(j).push(t); } g.rows = [...rows].sort((a, b) => a[0] - b[0]).map(([j, t]) => ({ y: g.y + j * 7, t })); });
// the hole that breaks a wheel
const holeAt = (P, X, off) => { const [x, y] = along(P, P.findIndex(p => p[0] >= X) / (P.length - 1), off); return { x, y, r: 13 }; }; // a little to one side: a cart kept in the middle drops a wheel in, one steered round it does not
const HOLE = holeAt(ROAD, 2185, -20), HOLES = [HOLE, holeAt(ROAD3, 5830, -23), holeAt(ROAD4, 7230, 23), holeAt(ROAD4, 7600, -23)];
// the corrupted, each near a stretch of road it will not stray far from
// kind only changes how they look for now: 0 crowned, 1 hooded and overgrown, 2 long and pale
const FOES = [[1150, 505, 0, { job: 'scrape' }], [1800, 408, 1, { job: 'haul' }],].map(([x, y, kind, o]) => ({ hx: x, hy: y, x, y, kind, ...o })); /* each has something it does: the first scrapes at a tree, the sack man hauls its sack back and forth */ // and under the ground
// the forest's cast: wolves (kind 3) asleep in their den, and one standing in the way out
const cast = (p, kind, o) => FOES.push({ hx: p[0], hy: p[1], x: p[0], y: p[1], x0: p[0], y0: p[1], kind, ...o });
if (!/camp/.test(location.hash)) [[452, 366, 0, 476, 438], [530, 548, 2, 486, 474, [564, 470]]].forEach(p => cast(p, p[2], { rush: true, post: 0, to: [p[3], p[4]], to2: p[5] })); // the two that come out of the trees when he leaves the house
if (!/camp/.test(location.hash)) [[4, 380, 2, 50, 440, 0], [0, 520, 0, 52, 468, 0], [60, 300, 1, 128, 374, Math.PI / 2]].forEach(p => cast(p, p[2], { keep: true, post: p[5], face: p[5], to: [p[3], p[4]], hx: p[3], hy: p[4] })); // and three more that come round the far side and tear at the house itself: they stay at it, and going back means meeting them
// two of the pack are left out: the second lay half on the road at the way in and was too hard to pass, the fifth lay under the bushes in the corner. A few more are shifted clear of rocks and leaves
const PACK0 = FOES.length, NOWOLF = [1, 4], SHIFT = { 3: [4572, 712], 9: [4640, 760], 18: [4888, 750] };
PACK.forEach(([x, y, a], i) => { if (!NOWOLF.includes(i)) cast(SHIFT[i] || [x, y], 3, { sleepy: true, post: a }); });
const GONE_FOE = FOES.length; /* one that stood here in the list is gone: a game saved before then has one entry more, at this place */
cast(SACKPOSE, 1, { pose: true, pose0: true, post: Math.PI / 2 }); // stands in the berries with its arms out, like the others
cast(along(ROAD2, 0.9, 0), 0, { post: along(ROAD2, 0.9)[2], wayOut: true });

// ---------- state ----------
const hero = { x: START[0] + 95, y: START[1] + 18, r: 8, vx: 0, vy: 0, want: 0, turn: 0, dir: 0, walk: 0, stride: 0, go: [1, 0], stepLen: 14, duty: 0.37, run: 0, lean: 0, drag: 0, reach: 0,
  hp: 100, lives: 3, inv: 0, crouch: false, low: 0, hidden: false, dodge: 0, dodgeWait: 0, dvx: 0, dvy: 0, kx: 0, ky: 0, charge: -1, atk: null, arm: { a: 0.3, z: 22, up: 1, out: 0, both: 0, edge: 1 }, armed: 0, fall: 0, down: 0, hurt: 0,
  crawl: false, crawlT: 0, press: -1, wind: 1, tired: false, rest: 0, twist: 0, side: 1, since: 9, next: false, logs: 0, hoist: [0, 0], aim: null, toss: 0 };
const cart = { x: START[0], y: START[1], th: 0.05, held: false, load: { mushroom: 0, wood: 0, stone: 0, cloth: 0, vine: 0, oil: 0, flower: 0, powder: 0, berry: 0, bone: 0 }, fill: 0, vf: 0, roll: 0,
  v: 0, om: 0, side: 1, jam: 0, pitch: -0.23, pv: 0, rock: 0, rv: 0, wl: 0, wr: 0, swing: [0, 0], sv: [0, 0], sway: 0, swv: 0, dist: 0, lastV: 0, hp: 100, dead: false, hit: 0, lamp: true, glow: 1, broke: 0, crack: 0, inHole: false, found: true, up: { sides: false, wheels: false, armour: false } };
let lastCamp = -1, stop = 0, shake = 0, slashes = [], bursts = [];
const bag = { mushroom: 0, wood: 0, stone: 0, cloth: 0, vine: 0, oil: 0, flower: 0, powder: 0, berry: 0, bone: 0 }, gear = { bagMax: 15, cut: [], skull: 0, mask: false, axe: false, stew: 0, fed: 0, tent: false, ghillie: false, sharp: false, med: 0, picked: false, lantern: false, tools: false, pot: false, shovel: false, rod: false, stock: false, xbow: false, bow: false, bolts: 0, fish: 0, meat: 0, ghillieHp: 2, kit: [], found: [] };
gear.tentAt = 1; const tentCamp = () => CAMPS[gear.tentAt ?? 1] || CAMPS[1];
const GEAR0 = { ...gear }, UP0 = { sides: false, wheels: false, armour: false };
// the big things: they stand on the ground or ride on the cart, and the chest keeps what is in it either way
const kit = { bench: null, chest: null, box: { mushroom: 0, wood: 0, stone: 0, cloth: 0, vine: 0, oil: 0, flower: 0, powder: 0, berry: 0, bone: 0 } }, BIG = { bench: { name: 'Workbench', space: 8, r: 18 }, chest: { name: 'Storage chest', space: 6, r: 13 } }, BOX_MAX = 40;
let begun = false, menu = null, picked = null, job = null, sparks = [], tentT = 0;
let dust = [];
let arrived = false, playing = false, busy = 0, busyRes = null, pops = [], time = 0, said = {}, hintT = 0;
const count = o => KINDS.reduce((n, k) => n + o[k], 0);
// the bag has slots, and things of one kind pile up in a slot, 25 to a pile
const STACK = 25, slots = o => KINDS.reduce((n, k) => n + Math.ceil(o[k] / STACK), 0), bagRoom = k => (gear.bagMax - slots(bag)) * STACK + (k ? (STACK - bag[k] % STACK) % STACK : 0), bagFull = ks => !(ks && ks.length ? ks : KINDS).some(k => bagRoom(k) > 0);
const cartMax = () => cart.up.sides ? 160 : 100, laden = () => count(cart.load) + Object.keys(BIG).reduce((n, k) => n + (kit[k]?.cart ? BIG[k].space : 0), 0), cartRoom = () => cartMax() - laden();
const CAMPTEST = location.hash === '#camp'; // the camp level by itself, for testing
const lightAt = {};
let shutA = 0; const SHUT = (() => { let b = ROAD[0]; for (const p of ROAD) if (Math.abs(p[0] - 2610) < Math.abs(b[0] - 2610)) b = p; return [b[0], b[1]]; })();
let stage = 1, spawn = [HOME.x + 130, 456], scene = null, roofA = 1, puffs = [], chosen = [];
const esc = { phase: CAMPTEST ? 'done' : 'shot', t: 0, door: 1, hold: 0 };
const BASE = CAMPS[1], EXIT = [BASE.x + 150, BASE.y + 6], leftBehind = () => ['bench', 'chest'].filter(k => kit[k] && !kit[k].cart), baseKit = () => { kit.bench = { x: BASE.x + 66, y: BASE.y + 62, cart: false }; kit.chest = { x: BASE.x - 30, y: BASE.y - 66, cart: false }; };
if (!CAMPTEST) { hero.x = HOME.x + 2; hero.y = 468; const [x, y, th] = BASE.cartAt; Object.assign(cart, { x, y, th, found: false }); baseKit(); }
const hitch = () => { const h = HITCH - (cart.back || 0); return [cart.x + Math.cos(cart.th) * h, cart.y + Math.sin(cart.th) * h * CAM_Y]; }; // on easy ground he walks between the handles, with them at his sides; he only steps out in front when it is heavy going

// ---------- pictures ----------
const horseR = new Raster(230, 230, 115, 160);
// the animals of the outback (kinds 4-6). The hollow stag walks the tree line and crosses the fields; the grass stalker lies in the tall grass; the wader stands in the shallows
const BEAST = { 4: { hp: 150, r: 12, reach: 62, wind: 0.6, dmg: 30, arc: 1, mark: 96 }, 5: { hp: 60, r: 9, reach: 42, wind: 0.24, dmg: 20, arc: 0.9, mark: 40 }, 6: { hp: 70, r: 8, reach: 60, wind: 0.22, dmg: 28, arc: 0.8, mark: 84 }, 7: { hp: 260, r: 9, reach: 46, wind: 0.8, dmg: 999, arc: 0.3, mark: 112 } };
if (!/camp/.test(location.hash)) {
  cast([6900, 170], 4, { path: [[6900, 170], [7300, 150], [7720, 196], [7500, 420], [7100, 330]] }); cast([7300, 740], 4, { path: [[7300, 740], [7700, 700], [8000, 600], [7800, 380], [8050, 180], [7600, 560]] });
  const lair = []; for (const g of OUTGRASS) if (g[0] > 6950 && G2(g[0] - OUTCAMP[0], g[1] - OUTCAMP[1]) > 300 && roadDist(g[0], g[1]) > 110 && !lair.some(l => G2(l[0] - g[0], l[1] - g[1]) < 330) && lair.length < 4) lair.push(g); // the grass stalker is not in the game: the user took it out (its drawing stays in rig.js)
  const wade = (x, y, dx, dy) => { for (let i = 0; i < 400 && wet(x, y) < 7; i++) { x += dx; y += dy; } return [x, y]; }; { const p = wade(8380, 300, 1, 0); if (wet(p[0], p[1]) >= 7) cast(p, 6, {}); }
  { let sx = 8418, sy = 600; while (wet(sx, sy) < 0 && sy < 880) sy++; const L = Math.min(150, 884 - sy), ux = 0.1, uy = Math.sqrt(1 - ux * ux); sy -= 9; PIER = [sx, sy, sx + ux * L, sy + uy * L]; WALK.push([...PIER, 12]); WALK.push([PIER[2] - ux * 18 - uy * 9, PIER[3] - uy * 18 + ux * 9, PIER[2] - ux * 18 + uy * 9, PIER[3] - uy * 18 - ux * 9, 19]);
    RES.push({ id: RES.length, kind: 'crate', x: sx + 30, y: sy - 6, items: ['vine', 'vine', 'cloth', 'oil'], search: true, shake: 0 });
    for (const [al, s] of [[56, -62], [100, 66]]) cast([sx + ux * al - uy * s, sy + uy * al + ux * s], 6, {}); } // the two that guard it stand in the water either side
}
for (const [kind, x, y] of [['tree', 430, 330], ['tree', 520, 640], ['branches', 350, 520], ['mushroom', 372, 250], ['stones', 610, 450], ['flower', 650, 700]]) RES.push({ id: RES.length, kind, x: SAND_X + x, y, items: [...YIELD[kind]], search: false, shake: 0 }); /* the test ground's own things, last in the list so saves keep their places */
const BASE_RES = RES.length; for (const r of RES) r.full = [...r.items]; // everything up to here is the world itself; what comes after is dropped or felled
if (!/camp/.test(location.hash)) cast([5760, 480], 7, { path: [[5760, 480], [6060, 505], [6330, 480], [6360, 330], [6120, 300], [5900, 330], [5700, 404]] }); /* the stilt walker: the only thing on two legs at the farm, and last in the list so older saves keep their places */
cast([SAND_X + 470, 365], 0, { job: 'scrape', test: true }); cast([SAND_X + 690, 600], 1, { job: 'haul', test: true }); cast([SAND_X + 770, 800], 3, { sleepy: true, post: 2.6, test: true }); cast([SAND_X + 900, 330], 6, { test: true }); /* the test ground: a scraper in the trees, the sack man in the field, a wolf asleep, a wader in the pool */
const FLOCKS = /camp/.test(location.hash) ? [] : [[6040, 512, 0.4], [6105, 398, 2.6], [SAND_X + 720, 210, 0.4]].map(([x, y, th]) => ({ x, y, th, state: 'sit', t: 0, call: 0, birds: [[-4, -5], [9, 4], [-15, 8], [17, -9], [-22, -6], [3, 13], [26, 6]].map(([ox, oy], i) => ({ ox, oy, x: x + ox, y: y + oy, z: 0, a: i * 0.9, rad: 24 + (i * 13) % 30, w: (i % 2 ? -1 : 1) * (1.9 + (i % 3) * 0.35), dir: (i * 2.3) % TAU, ph: i * 1.7 })) }));
const flockHome = F => { F.state = 'sit'; F.t = 0; for (const b of F.birds) { b.x = F.x + b.ox; b.y = F.y + b.oy; b.z = 0; } };
const crowPic = (() => { const one = (fn, w, h, ox, oy, p) => { const R0 = new Raster(w, h, ox, oy); fn(R0, { walk: 0, stride: 0, rouse: 0, wind: 0, strike: 0, ...p }); const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(R0.cv, 0, 0); return { cv, ox, oy }; }, sit = [], fly = []; for (let i = 0; i < 8; i++) { const th = i * TAU / 8; sit.push([0, 1].map(peck => one(drawCrow, 44, 40, 22, 28, { th, peck }))); fly.push([0, 1, 2, 3].map(j => one(drawCrow, 56, 48, 28, 30, { th, up: 1, flap: j * TAU / 4 }))); } return { sit, fly, body: one(drawCarcass, 70, 50, 35, 32, { th: 0.4 }) }; })();
const pic = {}, cartR = Object.assign(new Raster(180, 180, 90, 90), { lamp: [0, 0] }), heroR = new Raster(120, 120, 60, 78), foeR = FOES.map(f => f.kind === 7 ? new Raster(300, 330, 150, 262) : f.kind > 3 ? new Raster(236, 216, 118, 152) : new Raster(170, 160, 85, 110)), DRAWFOE = { 3: drawWolf, 4: drawStag, 5: drawStalker, 6: drawWader, 7: drawStilt };

let ground, gctx;
function bakeGround() {
  const cell = 8, gw = Math.ceil(MAP_W / cell) + 2, gh = Math.ceil(MAP_H / cell) + 2, dRoad = new Float32Array(gw * gh), dWalk = new Float32Array(gw * gh), dWet = new Float32Array(gw * gh);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const x = i * cell, y = j * cell; let t = 1e9; for (const T of [SPUR, ...LANES.map(p => catmull(p, 6))]) if (Math.abs(x - T[0][0]) < 420) for (let k = 1; k < T.length; k++) t = Math.min(t, nearSeg(x, y, [...T[k - 1], ...T[k]])[0]); dRoad[j * gw + i] = Math.min(roadDist(x, y) - 34, t - 13, ...CAMPS.map(c => Math.hypot(x - c.x, y - c.y) - c.r), Math.hypot(x - HOME.x, y - HOME.y) - 128, 62 - denIn(x, y), ...(x > 5490 ? YARDS.map(q => Math.hypot(x - q[0], (y - q[1]) * 1.5) - q[2]) : [])); dWalk[j * gw + i] = room(x, y)[0]; dWet[j * gw + i] = wet(x, y); }
  const grid = (g, x, y) => { const fx = x / cell, fy = y / cell, i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, k = j * gw + i; return (g[k] * (1 - u) + g[k + 1] * u) * (1 - v) + (g[k + gw] * (1 - u) + g[k + gw + 1] * u) * v; };
  const r = rng(3), NS = 256, lat = new Float32Array(NS * NS).map(() => r());
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v), L = (a, b) => lat[(b & 255) * NS + (a & 255)]; return (L(i, j) * (1 - su) + L(i + 1, j) * su) * (1 - sv) + (L(i, j + 1) * (1 - su) + L(i + 1, j + 1) * su) * sv; };
  newScene(MAP_W, MAP_H);
  const GR = ['#3a413a', '#3e463c', '#434b40', '#484f44'].map(hx), DT = Dt.map(hx), LF = ['#2f2d27', '#37332a', '#3f392c', '#484030', '#3b3f31'].map(hx), SN = ['#6d6049', '#83755a', '#988a6b', '#a99b7b', '#b8ab8c'].map(hx), DN = ['#3b362f', '#4a443a', '#585145', '#655d50', '#71695b'].map(hx), CV = ['#0b0c0e', '#26292c', '#34383b', '#41464a', '#50565a', '#666d70'].map(hx), OB = ['#454835', '#4d5039', '#55573d', '#5f6043'].map(hx), WT = ['#3c5052', '#2f4247', '#27383e', '#202f36', '#586c69'].map(hx), SH = ['#3f3c34', '#504c41', '#605b4d', '#6f6959'].map(hx);
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    const n = noise(x / 46, y / 40) * 0.65 + noise(x / 13, y / 11) * 0.35, b = bay(x, y) * 0.045, d = grid(dRoad, x, y) + (noise(x / 9 + 50, y / 8) - 0.5) * 16;
    let c; const wd = woods(x), op = sm(5420, 5680, x) * (x < ROAD_END + 60 ? 1 : 0);
    if (x > ROAD_END + 60) { // under the ground: a worn floor, the face of the rock behind it, and black above
      const e = grid(dWalk, x, y) + (noise(x / 7, y / 7) - 0.5) * 12, low = grid(dWalk, x, Math.min(MAP_H - 1, y + 26)) + (noise(x / 7, y / 7 + 30) - 0.5) * 10;
      if (e > 0) { const t = n * 0.8 + clamp(e / 60, 0, 0.3) + b; c = CV[t < 0.36 ? 1 : t < 0.6 ? 2 : t < 0.86 ? 3 : 4]; if (e < 5) c = CV[0]; }
      else if (low > 0) { const t = noise(x / 5, y / 19) + b; c = CV[t < 0.3 ? 1 : t < 0.55 ? 3 : t < 0.8 ? 4 : 5]; if (low < 4) c = CV[5]; }
      else c = CV[0];
    } else if (wd > 0.02 && wd > 0.45 + (noise(x / 38, y / 34) - 0.5) * 1.1 + (noise(x / 9, y / 9) - 0.5) * 0.4) { // forest floor: old leaves everywhere, and a track that is only a little barer
      const e = grid(dRoad, x, y) + 10 + (noise(x / 17 + 9, y / 14) - 0.5) * 46 + (noise(x / 5, y / 5 + 70) - 0.5) * 16, t = n * 0.8 + noise(x / 3.1, y / 2.7) * 0.15 + b - 0.02;
      c = e < 0 ? DT[t < 0.4 ? 0 : t < 0.62 ? 1 : 2] : LF[t < 0.32 ? 0 : t < 0.5 ? 1 : t < 0.68 ? 2 : t < 0.8 ? 3 : 4];
    } else if (d < 0) { const t = clamp(-d / 30, 0, 1) * 0.5 + n * 0.62 + b; c = d > -3 ? DT[0] : DT[t < 0.36 ? 0 : t < 0.62 ? 1 : t < 0.84 ? 2 : 3]; }
    else { const w = x > 5490 ? 0.3 : clamp(grid(dWalk, x, y) / 60, -0.6, 0.25); c = GR[clamp(Math.floor((n + w * 0.6 + b) * 4.2), 0, 3)]; }
    if ((x > 4400 && x < 5100) || (x > 850 && x < 1210 && y > 690)) { const e = sandIn(x, y) + (noise(x / 21 + 5, y / 17) - 0.5) * 44 + (noise(x / 6, y / 5 + 20) - 0.5) * 14; if (e > 0) { const rip = Math.sin(y * 0.5 + noise(x / 26, y / 20) * 9) * 0.06, t = n * 0.85 + clamp(e / 90, 0, 0.22) + b + rip - 0.06; c = (x > 4400 ? DN : SN)[e < 5 ? 0 : t < 0.36 ? 0 : t < 0.5 ? 1 : t < 0.68 ? 2 : t < 0.84 ? 3 : 4]; } } // the den floor is trodden grey earth, not clean sand // blown thin at the edges, faint ripples
    if (x > 6440 && d >= 0 && sm(6470, 6800, x + (noise(x / 33, y / 29) - 0.5) * 220) > noise(x / 3.3, y / 3.1)) { const bl = noise(x / 1.3 + 7, y / 3.9), t = n + b + (noise(x / 90 + 3, y / 70) - 0.5) * 0.7 + (bl > 0.8 ? 0.2 : bl < 0.17 ? -0.2 : 0); c = OB[clamp(Math.floor(t * 4.2), 0, 3)]; } // drier, yellower grass out here
    if (x > 8130) { const w = grid(dWet, x, y) + (noise(x / 11, y / 9) - 0.5) * 7; // the river and the lake, and the gravel they lie in
      if (w > 0) { const t = clamp(w / 46, 0, 1) + (noise(x / 27, y / 6) - 0.5) * 0.3; c = w < 2.5 ? WT[4] : WT[t < 0.14 ? 0 : t < 0.42 ? 1 : t < 0.78 ? 2 : 3]; }
      else if (w > -24 + (noise(x / 19, y / 17) - 0.5) * 22) { const t = n * 0.9 + b + clamp(-w / 60, 0, 0.3); c = w > -3.5 ? SH[0] : SH[t < 0.34 ? 0 : t < 0.56 ? 1 : t < 0.8 ? 2 : 3]; } }
    if (op > 0) c = [c[0] * (1 + 0.3 * op) + 12 * op, c[1] * (1 + 0.28 * op) + 10 * op, c[2] * (1 + 0.24 * op) + 8 * op];
    const i = (y * MAP_W + x) * 4; S.d[i] = c[0]; S.d[i + 1] = c[1]; S.d[i + 2] = c[2]; S.d[i + 3] = 255;
  }
  // a few grass tufts and pebbles, kept sparse
  for (let i = 0; i < 2600; i++) { const x = r() * MAP_W | 0, y = r() * MAP_H | 0, d = grid(dRoad, x, y); if (x > ROAD_END) continue; if (woods(x) > 0.5) continue; if (d > 6) { px(x, y, G[4], 1, 2); px(x + 2, y + 1, G[3], 1, 1); if (r() < 0.4) px(x - 1, y - 1, G[4]); } else if (d < -6 && r() < 0.35) { px(x, y, Gy[2], 2, 1); px(x, y - 1, Gy[3], 1, 1); } }
  ground = document.createElement('canvas'); ground.width = MAP_W; ground.height = MAP_H; gctx = ground.getContext('2d'); gctx.putImageData(new ImageData(S.d, MAP_W, MAP_H), 0, 0); paintPlaces(gctx);
}
// what is built on the ground: the floor and walls of the house, the fences and fields along the open road
function paintPlaces(g) {
  const H = HOME, box = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  { // the wolf den: holes dug under the bank, and years of what the pack dragged home. Bones, skulls, rib cages, dark stains, claw marks
    const q = rng(909), PALE = ['#8f8a76', '#aaa48d', '#c2bca3'], sh = '#26221d', ell = (c, x, y, rx, ry, a = 1) => { g.globalAlpha = a; g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); g.globalAlpha = 1; };
    const line = (c, x0, y0, x1, y1, w = 1) => { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0))); for (let i = 0; i <= n; i++) box(c, Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), w, w); };
    const spot = m => { for (let i = 0; i < 60; i++) { const x = 4470 + q() * 570, y = 385 + q() * 395; if (sandIn(x, y) > m && !PACK.some(p => G2(p[0] - x, p[1] - y) < 34)) return [x | 0, y | 0]; } return [4650, 540]; };
    for (let i = 0; i < 34; i++) { const [x, y] = spot(4); ell(i % 3 ? '#2b2620' : '#33271f', x, y, 7 + q() * 17, 3 + q() * 8, 0.28); } // trodden, stained ground
    for (const [x, y, s] of [[4652, 424, 1], [4842, 420, 1.15], [5002, 548, 0.9], [4500, 566, 0.85]]) { // the holes they dug: a mound of thrown-out earth, a dark lip, and black inside
      ell('#7b7362', x, y + 7 * s, 34 * s, 15 * s, 0.9); ell('#5a5346', x + 3, y + 9 * s, 26 * s, 9 * s, 0.6); ell('#2c2822', x, y, 25 * s, 12 * s); ell('#050506', x, y + 1, 21 * s, 9 * s); ell('#15130f', x + 2, y + 5 * s, 15 * s, 3.5 * s);
      for (let i = 0; i < 7; i++) { const a = x - 20 * s + q() * 40 * s; line('#1c1712', a, y - 11 * s - q() * 3, a + (q() - 0.5) * 9, y - 3 * s + q() * 5 * s); } for (let i = 0; i < 26; i++) box(q() < 0.5 ? '#8a8270' : '#3d372e', x - 38 * s + q() * 76 * s, y + 8 * s + q() * 16 * s, 1 + (q() * 2 | 0), 1); }
    const bone = (x, y, a, l) => { const dx = Math.cos(a) * l, dy = Math.sin(a) * l * 0.8; line(sh, x, y + 1, x + dx, y + dy + 1); line(PALE[1], x, y, x + dx, y + dy); box(PALE[2], Math.round(x) - 1, Math.round(y) - 1, 2, 2); box(PALE[2], Math.round(x + dx), Math.round(y + dy), 2, 2); };
    const skull = (x, y, d) => { box(sh, x, y + 1, 6, 4); box(PALE[2], x, y, 5, 4); box(PALE[1], x + (d > 0 ? 5 : -3), y + 1, 3, 3); box(PALE[0], x + (d > 0 ? 7 : -3), y + 3, 1, 1); box('#0c0c0c', x + (d > 0 ? 3 : 1), y + 1, 1, 2); box(PALE[0], x + 1, y + 4, 3, 1); };
    for (let i = 0; i < 4; i++) { const [x, y] = spot(22), d = q() < 0.5 ? 1 : -1, n = 6 + (q() * 3 | 0); ell('#2a1d19', x + d * 8, y + 2, 20, 9, 0.5); // what is left of something big: a spine, the ribs standing up from it, the skull a little way off
      line(PALE[1], x, y, x + d * n * 3.4, y - 2, 2); for (let k = 0; k < n; k++) { const rx = x + d * (2 + k * 3.3), h2 = 5 + Math.sin(k / (n - 1) * Math.PI) * 4; line(sh, rx + 1, y + 1, rx + 1 - d, y + h2 + 1); line(PALE[k % 2 ? 2 : 1], rx, y, rx - d, y + h2); line(PALE[0], rx, y - 1, rx - d * 2, y - h2 * 0.6); } skull(x + d * (n * 3.4 + 5) | 0, y - 5, d); bone(x - d * 6, y + 6, q() * TAU, 7); bone(x + d * 4, y + 12, q() * TAU, 6); }
    for (let i = 0; i < 7; i++) { const [x, y] = spot(8); skull(x, y, q() < 0.5 ? 1 : -1); } for (let i = 0; i < 60; i++) { const [x, y] = spot(2); bone(x, y, q() * TAU, 3 + q() * 6); }
    for (let i = 0; i < 12; i++) { const [x, y] = spot(6), a = q() * TAU, l = 7 + q() * 6; for (let k = -1; k <= 1; k++) line('#2a251f', x + k * 3 * Math.sin(a), y - k * 3 * Math.cos(a), x + k * 3 * Math.sin(a) + Math.cos(a) * l, y - k * 3 * Math.cos(a) + Math.sin(a) * l * 0.8); } // claw marks raked in the earth
  }
  { // the bridge over the river: the near end still stands, the middle is gone
    const [bx, by] = BRIDGE; for (const [x0, x1] of [[bx - 34, bx + 26], [bx + 104, bx + 140]]) { for (let x = x0; x < x1; x += 6) { const rag = x > x1 - 14 && x0 < bx ? ((x * 7) % 9) : x < x0 + 12 && x0 > bx ? ((x * 5) % 8) : 0; box(Bn[(x / 6 | 0) % 2 ? 3 : 4], x, by - 13 + rag, 6, 26 - rag * 2); box(Bn[1], x, by - 13 + rag, 1, 26 - rag * 2); } box(Bn[5], x0, by - 13, x1 - x0 - 12, 1); box(Bn[0], x0, by + 13, x1 - x0 - 10, 2); }
    for (const [x, y] of [[bx - 34, by - 16], [bx - 34, by + 12], [bx + 18, by - 16], [bx + 18, by + 12], [bx + 52, by - 9], [bx + 78, by + 8], [bx + 110, by - 16], [bx + 110, by + 12]]) { box(Bn[0], x - 1, y - 7, 6, 12); box(Bn[2], x, y - 6, 4, 10); box(Bn[5], x, y - 6, 1, 9); } }
  /* GARRETT'S HOUSE. One room: a bed in the corner by the hearth, his kits on their stands, the table where the letter lies, the chest and the trap bench along the near wall, and a hatch in the floor */
  { const hq = rng(4477), T3 = [Bn[2], Bn[3], '#5b4330'];
    for (let y = H.y0; y < H.y1; y += 6) { const row = (y - H.y0) / 6 | 0; box(T3[row % 2], H.x0, y, 170, 6); let x = H.x0 - ((row * 23) % 31); while (x < H.x1) { const w = 26 + (hq() * 22 | 0), x0 = Math.max(x, H.x0), x1 = Math.min(x + w, H.x1); if (x1 > x0) { if (hq() < 0.3) box(T3[2], x0, y, x1 - x0, 6); if (hq() < 0.5) box('rgba(255,220,160,.05)', x0 + 1, y + 2, x1 - x0 - 2, 1); box(Bn[1], x0, y, 1, 6); if (x1 - x0 > 8) { box(Bn[0], x0 + 2, y + 2, 1, 1); box(Bn[0], x1 - 3, y + 3, 1, 1); } } x += w; } box(Bn[1], H.x0, y, 170, 1); }
    { const gr = g.createLinearGradient(H.x0, H.y - 8, H.x0, H.y + 8); gr.addColorStop(0, 'rgba(20,14,8,0)'); gr.addColorStop(0.5, 'rgba(20,14,8,.16)'); gr.addColorStop(1, 'rgba(20,14,8,0)'); g.fillStyle = gr; g.fillRect(H.x0, H.y - 8, 170, 16); } /* the boards are worn dark from door to door */
    /* the back wall: upright boards, a beam along the foot, and what hangs on it */
    box(Bn[4], H.x0, H.y0, 170, 14); for (let x = H.x0 + 5; x < H.x1; x += 11) { box(Bn[3], x, H.y0, 1, 14); if ((x * 7) % 5 < 2) box(Bn[5], x + 3, H.y0 + 2 + (x % 7), 1, 3); } box(Bn[2], H.x0, H.y0 + 12, 170, 2); box(Bn[1], H.x0, H.y0 + 14, 170, 2); box('rgba(10,7,4,.28)', H.x0, H.y0 + 16, 170, 3);
    { const x = H.x + 1, y = H.y0 + 1; box('#b7ab8a', x, y, 17, 11); box('#988c6c', x, y + 10, 17, 1); g.strokeStyle = '#6a5a44'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + 2, y + 8.5); g.lineTo(x + 6, y + 5.5); g.lineTo(x + 9, y + 6.5); g.lineTo(x + 14, y + 2.5); g.stroke(); box('#8a3a2c', x + 13, y + 2, 2, 2); box(Gy[5], x + 8, y, 1, 1); box('#6f7f5a', x + 2, y + 2, 4, 2); } /* the map, with the road marked and a red cross at the river */
    for (const [dx, c, h] of [[50, '#6f7f4a', 7], [53, '#8a7a42', 6], [56, '#6f7f4a', 8], [104, '#7a4a32', 7], [107, '#8a5a3a', 6]]) { box(Bn[1], H.x0 + dx, H.y0 + 1, 1, 2); box(c, H.x0 + dx - 1, H.y0 + 3, 3, h); } /* herbs and onions hung up to dry */
    /* the hearth: field stone, an iron hood, and the fire that must not go out */
    box(Gy[0], H.x - 39, H.y0 - 1, 38, 19); box(Gy[1], H.x - 38, H.y0 - 1, 36, 18); for (const [dx, dy, w] of [[-37, 1, 7], [-29, 0, 9], [-19, 1, 6], [-12, 0, 9], [-36, 13, 6], [-9, 12, 6]]) { box(Gy[2], H.x + dx, H.y0 + dy, w, 4); box(Gy[3], H.x + dx, H.y0 + dy, w, 1); }
    box('#120d0a', H.x - 32, H.y0 + 5, 24, 12); box('#2a1710', H.x - 30, H.y0 + 12, 20, 5); for (const [dx, c, w, h] of [[-28, '#8a3a16', 6, 3], [-24, '#c8641e', 5, 4], [-20, '#e89a32', 4, 5], [-17, '#c8641e', 4, 3], [-22, AMBER, 2, 2], [-14, '#8a3a16', 3, 2]]) box(c, H.x + dx, H.y0 + 17 - h, w, h); box(Gy[3], H.x - 39, H.y0 - 1, 38, 2); box(Bn[1], H.x - 41, H.y0 + 3, 42, 2); box(Bn[5], H.x - 41, H.y0 + 2, 42, 1); /* a plank mantel */
    box('#2e231c', H.x - 41, H.y0 + 18, 42, 11); box('#3d2e24', H.x - 39, H.y0 + 18, 38, 9); for (let i = 0; i < 4; i++) box('#2e231c', H.x - 31 + i * 10, H.y0 + 18, 1, 9); /* the hearth stone */
    { const gr = g.createRadialGradient(H.x - 20, H.y0 + 24, 2, H.x - 20, H.y0 + 24, 58); gr.addColorStop(0, 'rgba(255,170,80,.30)'); gr.addColorStop(0.45, 'rgba(255,150,70,.11)'); gr.addColorStop(1, 'rgba(255,150,70,0)'); g.fillStyle = gr; g.fillRect(H.x0, H.y0 + 16, 170, 80); }
    box(Gy[1], H.x - 9, H.y0 + 20, 7, 6); box(Gy[3], H.x - 9, H.y0 + 20, 7, 1); box(Gy[4], H.x - 7, H.y0 + 18, 3, 2); /* the kettle on the stone */
    for (let i = 0; i < 4; i++) { const y = H.y0 + 17 + i * 4; box(Bn[4], H.x + 3, y, 12, 3); box(Bn[6], H.x + 3, y, 2, 3); box('#c9a574', H.x + 13, y, 2, 3); box(Bn[1], H.x + 3, y + 3, 12, 1); } box(Gy[4], H.x + 16, H.y0 + 26, 2, 7); box(Gy[5], H.x + 15, H.y0 + 24, 4, 3); /* firewood, and the hatchet he splits it with */
    /* a woven rug, faded, with a fringe at each end */
    { const x = H.x - 34, y = H.y - 2, w = 68, h = 36; box('rgba(10,7,4,.25)', x + 1, y + 2, w, h); box('#5e2f28', x, y, w, h); box('#6f3a30', x + 2, y + 2, w - 4, h - 4); box('#3b3a2c', x + 4, y + 4, w - 8, h - 8); box('#6f3a30', x + 6, y + 6, w - 12, h - 12); for (let i = 0; i < 6; i++) { const cx2 = x + 12 + i * 9; box('#a58f56', cx2, y + h / 2 - 1, 2, 2); box('#3b3a2c', cx2 - 2, y + h / 2 - 3, 6, 1); box('#3b3a2c', cx2 - 2, y + h / 2 + 2, 6, 1); } for (let i = 0; i < h; i += 2) { box('#a59a7a', x - 2, y + i, 2, 1); box('#a59a7a', x + w, y + i + 1, 2, 1); } for (let i = 0; i < 40; i++) box('rgba(20,14,8,.18)', x + 3 + (hq() * (w - 6) | 0), y + 3 + (hq() * (h - 6) | 0), 2, 1); }
    /* the hatch: four boards cut across the grain, and an iron ring let into them */
    { const [x, y] = HATCH; box(Bn[1], x - 11, y - 8, 22, 16); for (let i = 0; i < 4; i++) { box(i % 2 ? Bn[2] : '#5b4330', x - 10 + i * 5, y - 7, 5, 14); box(Bn[1], x - 10 + i * 5, y - 7, 1, 14); } box(Gy[1], x - 10, y - 4, 20, 1); box(Gy[1], x - 10, y + 3, 20, 1); g.strokeStyle = Gy[4]; g.lineWidth = 1; g.beginPath(); g.ellipse(x + 5, y + 0.5, 2.5, 2, 0, 0, 7); g.stroke(); box(Gy[5], x + 4, y - 2, 2, 1); }
    /* a mat inside the front door, and his other boots on it */
    { const x = H.x0 + 5, y = H.y - 12; box('#4a4232', x, y, 13, 24); box('#5c523e', x + 1, y + 1, 11, 22); for (let i = 2; i < 22; i += 3) box('#4a4232', x + 1, y + i, 11, 1); for (const dy of [3, 9]) { box('#241a12', x + 3, y + dy, 7, 4); box('#3a2a1c', x + 3, y + dy, 5, 3); box('#241a12', x + 8, y + dy + 1, 3, 3); } }
    { const x = H.x + 74, y = H.y + 24; box('rgba(10,7,4,.3)', x - 7, y + 3, 15, 5); box(Bn[1], x - 7, y - 6, 14, 12); box(Bn[3], x - 6, y - 6, 12, 10); box(Bn[5], x - 6, y - 6, 12, 1); box('#efe6c6', x - 3, y - 8, 3, 4); box(AMBER, x - 2, y - 10, 1, 2); box(Gy[4], x + 2, y - 4, 3, 2); } /* a small table by the bed: a candle and his tin cup */
    { const x = H.x0 + 9, y = H.y + 30; box(Bn[1], x, y, 4, 26); for (let i = 0; i < 3; i++) { box(Bn[4], x, y + 1 + i * 9, 7, 2); box(['#6f8f6a', '#a58f56', '#8a5c44'][i], x + 1, y - 2 + i * 9, 2, 3); box(['#b9a36a', '#6a7f8f', '#c8c0a8'][i], x + 4, y - 1 + i * 9, 2, 2); } } /* a shelf of jars by the door */
    { const x = H.x1 - 15, y = H.y0 + 20; for (const [dx, dy, c] of [[0, 0, '#6b5d45'], [4, 5, '#7a6a4e'], [-3, 7, '#5e523e']]) { box('rgba(10,7,4,.3)', x + dx + 1, y + dy + 6, 10, 3); box(c, x + dx, y + dy, 10, 8); box('#8a7a5c', x + dx + 1, y + dy, 7, 2); box('#3a3226', x + dx + 4, y + dy - 1, 2, 2); } } /* sacks of meal in the corner */
  }
  box(Bn[1], H.x0 - 5, H.y0 - 8, 180, 9); box(Bn[2], H.x0 - 5, H.y0 - 8, 180, 2); for (const x of [H.x0 - 5, H.x1 - 3]) { const g2 = x < H.x ? 25 : 18; box(Bn[1], x, H.y0 - 8, 8, 68 - g2); box(Bn[1], x, H.y + g2, 8, 70 - g2); box(Bn[2], x, H.y0 - 8, 2, 68 - g2); box(Bn[2], x, H.y + g2, 2, 70 - g2); }
  // the forest road: leaves, needles, twigs and roots
  const q = rng(1212), LEAF2 = ['#6b5636', '#7a6238', '#58492f', '#4d5238', '#80552f', '#3a3227'];
  for (let i = 0; i < 9000; i++) { const x = 3740 + q() * 1720 | 0, y = q() * MAP_H | 0; if (woods(x) < q() || (sandIn(x, y) > -4 && q() < 0.9)) continue; box(LEAF2[q() * 6 | 0], x, y, 1 + (q() * 2 | 0), 1); if (q() < 0.4) box(LEAF2[q() * 6 | 0], x + 1, y + 1, 1, 1); }
  const stick = (x, y, a, l, c) => { for (let t = 0; t < l; t++) { const X = Math.round(x + Math.cos(a) * t), Y = Math.round(y + Math.sin(a) * t); box('rgba(10,9,8,.5)', X, Y + 1, 1, 1); box(c, X, Y, 1, 1); } };
  for (let i = 0; i < 1500; i++) { const [x, y] = i < 700 ? along(ROAD2, q(), (q() - 0.5) * 120) : [3760 + q() * 1680, q() * MAP_H], a = q() * TAU, l = 5 + q() * 11, c = Bn[2 + (q() * 4 | 0)]; if (sandIn(x, y) > -8 && q() < 0.93) continue; stick(x + q() * 14, y + q() * 14, a, l, c); if (q() < 0.5) stick(x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.5, a + (q() < 0.5 ? 0.8 : -0.8), l * 0.45, c); }
  for (const t of TALL) if (t.foot) for (let i = 0; i < 6; i++) { let a = i / 6 * TAU + q(), x = t.x, y = t.y; for (let k = 0; k < 24 + q() * 12; k++) { a += (q() - 0.5) * 0.4; x += Math.cos(a); y += Math.sin(a) * CAM_Y; const w = k < 14 ? 3 : 2; box(Bn[0], x, y + 1, w, w); box(k < 18 ? Bn[2] : Bn[1], x, y, w, w - 1); } }
  // the den: a hollow pressed into the leaves under every wolf, and old bones
  for (const [x, y] of []) for (let j = -17; j < 18; j++) for (let i = -34; i < 35; i++) { const e = (i / 34) ** 2 + (j / 17) ** 2 + Math.sin(i * 0.21 + x) * 0.09 + Math.sin(j * 0.4 + y) * 0.08 + (q() - 0.5) * 0.2; if (e < 1) box(e > 0.8 ? '#b9ad8e' : e > 0.62 ? '#77694f' : q() < 0.12 ? '#7d6f54' : '#6a5d46', x + i, y + j + 3, 1, 1); }
  for (const [x, y, a] of [[4700, 418, 0.5], [4792, 424, 2.4], [4815, 409, 0.1], [4662, 470, 1.9], [4826, 520, 0.9], [4676, 612, 2.8], [4808, 690, 0.4], [4560, 660, 1.2], [4950, 520, 2.1], [4770, 640, 1.4]]) { const c = Math.cos(a), n = Math.sin(a) * CAM_Y; for (let k = -6; k < 7; k++) { box('rgba(10,9,8,.55)', Math.round(x + c * k), Math.round(y + n * k) + 1, 2, 1); box(Math.abs(k) > 4 ? '#e0dac4' : '#c9c2a9', Math.round(x + c * k), Math.round(y + n * k), Math.abs(k) > 4 ? 3 : 1, Math.abs(k) > 4 ? 2 : 1); } }
  // dug rows with something still growing in them
  for (const [x, y, w, h] of GARDENS) for (let j = 0; j < h; j += 6) { const o = Math.round(Math.sin(j * 0.7 + x) * 2); box(Dt[0], x + o, y + j, w, 4); box(Dt[1], x + o, y + j, w, 2); for (let i = 3; i < w - 2; i += 6) if (q() < 0.55) { box(G[3], x + o + i, y + j - 2, 2, 3); box(G[5], x + o + i, y + j - 2, 1, 1); } }

}
// fences along both sides of the open road, waist-high to him, with a gap at each gate. Each stretch between two posts is its own small picture, so he can stand in front of it or behind it
const FSPAN = [], GPOST = [null, null];
function buildFences() {
  const span = (a, b, broken) => { const x0 = Math.min(a[0], b[0]) - 4, y0 = Math.min(a[1], b[1]) - 20, cv = document.createElement('canvas'); cv.width = Math.abs(b[0] - a[0]) + 8; cv.height = Math.abs(b[1] - a[1]) + 24; const c = cv.getContext('2d'), box = (col, x, y, w, h) => { c.fillStyle = col; c.fillRect(Math.round(x - x0), Math.round(y - y0), w, h); }, n = Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])));
    for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, y = a[1] + (b[1] - a[1]) * k / n; box('rgba(15,14,12,.4)', x, y + 1, 1, 2); if (broken) { if (k < n * 0.45) box(Bn[3], x, y - 13 + k * 0.9, 1, 2); continue; } for (const h of [7, 14]) { box(Bn[4], x, y - h, 1, 1); box(Bn[2], x, y - h + 1, 1, 1); box(Bn[0], x, y - h + 2, 1, 1); } }
    for (const q of [a, b]) { box(Bn[0], q[0] - 2, q[1] - 18, 5, 19); box(Bn[2], q[0] - 1, q[1] - 17, 3, 17); box(Bn[5], q[0] - 1, q[1] - 17, 1, 16); box(Bn[5], q[0] - 1, q[1] - 17, 3, 1); }
    return { cv, ox: a[0] - x0, oy: a[1] - y0, x: a[0], y: a[1], sy: Math.max(a[1], b[1]) - 1 }; };
  { const mk = open => { const cv = document.createElement('canvas'); cv.width = 92; cv.height = 64; const c = cv.getContext('2d'), box = (col, x, y, w, h) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h); }, post = x => { box(Bn[0], x - 3, 18, 7, 27); box(Bn[2], x - 2, 19, 5, 25); box(Bn[5], x - 2, 19, 1, 24); box(Bn[5], x - 2, 19, 5, 1); box('rgba(15,14,12,.4)', x - 2, 45, 12, 2); };
      if (open) { for (let k = 0; k < 34; k++) { const x = 10 + k * 0.35, y = 40 - k; box('rgba(15,14,12,.35)', x + 4, y + 6, 2, 1); for (const h of [4, 10, 16]) { box(Bn[4], x, y - h, 2, 1); box(Bn[1], x, y - h + 1, 2, 1); } } for (const k of [0, 16, 33]) { const x = 10 + k * 0.35, y = 40 - k; box(Bn[1], x, y - 18, 2, 19); box(Bn[4], x, y - 18, 1, 18); } }
      else { for (let x = 9; x < 84; x++) { box('rgba(15,14,12,.4)', x, 45, 1, 2); for (const h of [8, 15, 22]) { box(Bn[4], x, 44 - h, 1, 1); box(Bn[2], x, 45 - h, 1, 1); box(Bn[0], x, 46 - h, 1, 1); } const d = 23 + (x - 9) / 75 * 14; box(Bn[3], x, 44 - 36 + d - 1, 1, 2); } for (const x of [9, 46, 82]) { box(Bn[1], x, 20, 3, 25); box(Bn[4], x, 20, 1, 24); } box(Gy[4], 78, 30, 3, 3); }
      post(8); post(84); return { cv, ox: 46, oy: 44, x: GATE2[0], y: GATE2[1], sy: GATE2[1] }; }; pic.gate = [mk(false), mk(true)]; }
  for (const off of [-63, 63]) { let last = null; for (let k = 0.05; k <= 0.995; k += 0.002) { const [x, y] = along(ROAD3, k, off); if ((off < 0 ? GATES : SGATES).some(g => Math.abs(x - g) < 37)) { if (off < 0 && Math.abs(x - GATE2[0]) < 37) { if (!GPOST[0]) GPOST[0] = last ? [...last] : [x, y]; GPOST[1] = null; } last = null; continue; } if (off < 0 && GPOST[0] && !GPOST[1]) { GPOST[1] = [x, y]; GWALL[0] = GPOST[0][0]; GWALL[1] = GPOST[0][1]; GWALL[2] = x; GWALL[3] = y; GATE2[1] = (GPOST[0][1] + y) / 2; } if (last && Math.hypot(x - last[0], y - last[1]) < 26) continue; if (last) { const broken = false; FSPAN.push(span(last, [x, y], broken)); if (!broken) FWALL.push([...last, x, y]); } last = [x, y]; } }
}
const HWALLG = [...HWALL, GWALL];
// the cart gate: two tall capped posts, and a framed, braced gate hung on iron hinges from the left one. It swings toward the road as he drags it
function gateDraw(list, cx, cy) {
  if (!GPOST[1]) return; const [P0, P1] = GPOST, a0 = Math.atan2(P1[1] - P0[1], P1[0] - P0[0]), L = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]) - 5, th = a0 + (gear.gate ? 1 : gear.gateA || 0) * 1.15, shut = !(gear.gate || gear.gateA > 0.02), hx = P0[0] + 2, hy = P0[1], co = Math.cos(th), si = Math.sin(th), box = (col, x, y, w, h) => { vc.fillStyle = col; vc.fillRect(Math.round(x) - cx, Math.round(y) - cy, w, h); };
  const post = ([x, y]) => { box('rgba(15,14,12,.4)', x - 2, y + 1, 13, 2); box(Bn[0], x - 4, y - 30, 8, 31); box(Bn[2], x - 3, y - 29, 6, 29); box(Bn[5], x - 3, y - 29, 1, 28); box(Bn[1], x + 2, y - 29, 1, 29); box(Bn[0], x - 5, y - 33, 10, 4); box(Bn[4], x - 4, y - 32, 8, 2); box(Bn[5], x - 4, y - 32, 8, 1); };
  list.push([P0[1] - 2, () => post(P0)]); list.push([P1[1] - 2, () => { post(P1); box(Gy[1], P1[0] - 6, P1[1] - 17, 3, 4); box(Gy[4], P1[0] - 6, P1[1] - 17, 2, 1); }]);
  list.push([Math.max(hy, hy + si * L) - 1, () => {
    for (let k = 0; k <= L; k += 0.5) { const x = hx + k * co, y = hy + k * si, stile = k < 3 || k > L - 3 || Math.abs(k - L / 2) < 1.5; box('rgba(15,14,12,.3)', x + 3, y + 2, 1, 1);
      if (stile) { box(Bn[1], x, y - 26, 1, 25); if (k % 1 === 0 && (k < 1 || (k > L / 2 - 1 && k < L / 2) || (k > L - 3 && k < L - 2))) box(Bn[4], x, y - 26, 1, 24); continue; }
      for (const h of [25, 15, 5]) { box(Bn[5], x, y - h, 1, 1); box(Bn[3], x, y - h + 1, 1, 2); box(Bn[0], x, y - h + 3, 1, 1); }
      const half = k < L / 2, t = half ? k / (L / 2) : (k - L / 2) / (L / 2), d = half ? 5 + t * 18 : 23 - t * 18; box(Bn[2], x, y - d - 1, 1, 2); box(Bn[4], x, y - d - 1, 1, 1); }
    for (const h of [22, 7]) for (let k = -3; k < 8; k++) { box(Gy[1], hx + k * co, hy + k * si - h, 1, 2); box(Gy[4], hx + k * co, hy + k * si - h, 1, 1); }
    if (shut) { for (let k = L - 7; k < L + 3; k++) { box(Gy[1], hx + k * co, hy + k * si - 17, 1, 2); box(Gy[4], hx + k * co, hy + k * si - 17, 1, 1); } } }]);
}
const inRubble = b => stage === 2 && COTS.some(c => !c[4] && Math.abs(b.x - c[0]) < c[2] / 2 + 14 && Math.abs(b.y - c[1] - 8) < c[3] / 2 + 18); // the burnt house is only heaps on the ground: he walks over them, and the cart crawls
const CROWN = [[46, 1.18, 0.82, 0], [42, 0.86, 1.08, 0], [50, 1.08, 0.86, 1], [38, 1, 1, 0], [44, 1.05, 0.9, 0.7], [40, 0.92, 1, 0], [20, 1.2, 0.82, 0], [26, 0.86, 1.05, 0], [22, 1, 0.9, 1]], DEEP = [1, 11, 10], EDGE = [7, 17, 16], kindOf = v => ((v >= 6 && v < 9) || v >= 15 ? EDGE : DEEP)[v % 3]; // three kinds of tree in all: round, two-headed, narrow; each large in the woods and small at the edges
const trees = [], buckets = [], leafR = t => [56, 60, 64, 57, 60, 63, 24, 27, 30, ...CROWN.map(c => c[0] * (c[3] ? 1.12 : 1))][t.v];
function placeTrees() {
  const r = rng(77), was = [[5130, 272, 5130, 246, 24], [5130, 246, 5122, 212, 24], [5122, 212, 5140, 186, 24], [5140, 186, 5176, 176, 24], [5176, 176, 5210, 152, 24], [5210, 152, 5234, 124, 24], [5345, 0, 5346, 0, 172]], open = (x, y) => Math.max(room(x, y)[0], ...was.map(s => s[4] - nearSeg(x, y, s)[0])); /* a clearing that is no longer there. The forest is still planted round it first, so that every other tree in the game stands where it always stood, and then the gap is planted over */
  for (let y = -30; y < MAP_H + 60; y += 54) for (let x = -30; x < ROAD_END + 60; x += 58) {
    const X = x + (r() - 0.5) * 34 + ((y / 54 | 0) % 2) * 28, Y = y + (r() - 0.5) * 26, q = open(X, Y);
    if (X > 5510 && Y > 120 && Y < 760) continue; // open fields along the last road
    if (X > 8130 && wet(X, Y) > -46) continue; // and none standing in the river
    if (q < -40) trees.push({ x: X, y: Y, v: DEEP[r() * DEEP.length | 0] }); else if (q < -22 && r() < 0.7) trees.push({ x: X, y: Y, v: EDGE[r() * EDGE.length | 0] });
  }
  for (const [x, y, v] of SHADE) trees.push({ x, y, v: kindOf(v) });
  // seal the edge: anywhere just outside the open ground that no tree covers gets one, so what looks open is open
  for (let y = 0; y < MAP_H; y += 9) for (let x = 0; x < ROAD_END; x += 9) { const q = open(x, y); if (q > -30 || q < -62 || x > 5490 || trees.some(t => Math.hypot(t.x - x, t.y - y) < leafR(t) * 0.9)) continue; trees.push({ x, y, v: EDGE[r() * EDGE.length | 0] }); }
  { const r2 = rng(78), bare = (x, y, m) => !trees.some(t => Math.hypot(t.x - x, t.y - y) < (m || leafR(t) * 0.9)); // the gap, planted the same way: trees on the same rows, then the edge sealed
    for (let y = -30; y < 400; y += 54) for (let x = 4958; x < 5620; x += 58) { const X = x + (r2() - 0.5) * 34 + ((y / 54 | 0) % 2) * 28, Y = y + (r2() - 0.5) * 26; if (open(X, Y) >= -40 && room(X, Y)[0] < -40 && bare(X, Y, 40)) trees.push({ x: X, y: Y, v: DEEP[r2() * DEEP.length | 0] }); }
    for (let y = 0; y < 400; y += 9) for (let x = 4995; x < 5490; x += 9) { const q = room(x, y)[0]; if (open(x, y) > -30 && q <= -30 && q >= -62 && bare(x, y)) trees.push({ x, y, v: EDGE[r2() * EDGE.length | 0] }); } }
  trees.sort((a, b) => a.y - b.y); buckets.length = 0; for (const t of trees) for (let i = Math.floor((t.x - 90) / 100); i <= Math.floor((t.x + 90) / 100); i++) (buckets[i + 2] ??= []).push(t);
}

const steps = [
  bakeGround, placeTrees,
  () => { for (let i = 0; i < 3; i++) pic['tree' + i] = bake(170, 170, 85, 85, (x, y) => canopy(x, y, 56 + i * 4, 200 + i)); },
  () => { for (let i = 3; i < 6; i++) pic['tree' + i] = bake(170, 170, 85, 85, (x, y) => canopy(x, y, 48 + i * 3, 200 + i)); },
  () => { for (let i = 6; i < 9; i++) pic['tree' + i] = bake(90, 90, 45, 45, (x, y) => canopy(x, y, 24 + (i - 6) * 3, 200 + i)); },
  () => { CROWN.forEach(([rad, sx, sy, lob], k) => { const i = 9 + k, big = rad > 30; pic['tree' + i] = bake(big ? 170 : 90, big ? 170 : 90, big ? 85 : 45, big ? 85 : 45, (x, y) => canopy(x, y, rad, 230 + i, true, sx, sy, lob)); }); }, // more kinds of crown, so no two neighbours match
  () => {
    SOLID.forEach((s, i) => { s.pic = bake(140, 110, 70, 60, (x, y) => { ({ rock: () => rock(x, y, s.r * 1.12, 900 + i, i % 2 === 0), bush: () => canopy(x, y, s.r * 1.15, 700 + i), log: () => fallenLog(x, y, 78, 16, 0.3, 31), stump: () => stump(x, y), fire: () => coldRing(x, y), wheel: () => brokenWheel(x, y), rags: () => rags(x, y), hchest: () => chest(x, y), hbed: () => houseBed(x, y), table: () => workbench(x, y), traps: () => trapBench(x, y), barrel: () => barrel(x, y), stool: () => stool(x, y), bed: () => bedroll(x, y), none: () => 0, trunk: () => 0, sign: () => signpost(x, y), grave: () => grave(x, y, i), hut: () => cottage(x, y - 6, 78, 50, 2), wreck: () => cartWreck(x, y), mouth: () => caveMouth(x, y, 0), lair: () => lair(x, y), wayout: () => caveMouth(x, y, 1) })[s.kind]?.(); }); });
    pic.flower = [1, 2, 3].map(k => bake(44, 40, 20, 18, (x, y) => flowers(x, y, k))); pic.berry = [1, 2, 3, 4, 5].map(k => bake(48, 44, 24, 28, (x, y) => berryBush(x, y, k, k === 5))); pic.field = FIELDS.map((f, i) => bake(f[2] + 16, f[3] + 16, f[2] / 2 + 8, f[3] / 2 + 8, (x, y) => field(x, y, f[2], f[3], i + 1, f[4]))); pic.crow = [1, 2, 3].map(k => bake(84, 86, 42, 74, (x, y) => scarecrow(x, y, k, k === 3))); pic.mushroom = [1, 2, 3].map(k => bake(44, 40, 20, 18, (x, y) => mushrooms(x, y, k, Rd))); pic.branches = [1, 2, 3].map(k => bake(50, 44, 25, 22, (x, y) => branches(x, y, k * 7)));
    pic.shut = [3, 8, 14, 21].map(k => bake(64, 60, 32, 36, (x, y) => bush(x, y, 15 + k % 5, k * 7))); pic.tree = [1, 2, 3, 4].map(k => bake(90, 90, 45, 58, (x, y) => deadTree(x, y, k * 11))); pic.stump = bake(36, 34, 18, 17, (x, y) => stump(x, y)); pic.ring = bake(60, 50, 30, 25, fireRing); pic.shelter = bake(110, 90, 55, 45, shelter); pic.bench = bake(70, 60, 35, 30, workbench); pic.chest = bake(50, 46, 25, 24, chest); pic.tuft = [1, 2, 3, 4, 5, 6].map(k => [-3, -2, -1, 0, 1, 2, 3].map(b => bake(50, 42, 25, 36, (x, y) => grassTuft(x, y, k * 13, b)))); pic.bed = bake(96, 70, 48, 35, (x, y) => shadow(x, y, 42, 29, 0.62)); pic.vine = [bake(80, 70, 40, 40, (x, y) => vineBush(x, y, true))]; pic.bare = bake(80, 70, 40, 40, (x, y) => vineBush(x, y, false)); pic.hole = bake(56, 44, 28, 22, roadHole); pic.shard = bake(40, 32, 20, 16, wheelShard); pic.wreck = bake(110, 84, 55, 42, cartWreck); pic.cold = lightArt(22, [34, 92, 98]); pic.stones = [1, 2].map(k => bake(34, 32, 17, 15, (x, y) => stones(x, y, k)));
    for (const [k, f] of [['pack', oldPack], ['canvas', fallenCanvas], ['crate', crate]]) pic[k] = [0, 1].map(d => bake(80, 60, 40, 30, (x, y) => f(x, y, d)));
    pic.prey = { deer: [0, 1, 2, 3, 4].map(f => [1, -1].map(d => bake(64, 56, 32, 46, (x, y) => deerArt(x, y, f, d)))), rabbit: [0, 1, 2, 3, 4].map(f => [1, -1].map(d => bake(28, 28, 14, 21, (x, y) => rabbitArt(x, y, f, d)))) }; pic.dig = [0, 1, 2, 3].map(k => bake(64, 48, 32, 24, (x, y) => digSpot(x, y, k))); pic.flame = [0, 1, 2, 3].map(flameArt); pic.item = Object.fromEntries(Object.keys(ITEM).map(k => [k, itemArt(k)]));
    pic.lamp = lightArt(215, [180, 134, 78]); pic.pool = lightArt(150, [255, 196, 120]); pic.hand = lightArt(92, [170, 128, 78]); pic.ember = lightArt(9, [110, 70, 20]); pic.trunk = [7, 8, 9, 10, 11].map((k, i) => trunkRing(k, i)); pic.crown = [74, 82, 90, 78, 66, 72].map((k, i) => tallCrown(k, 60 + i)); pic.twig = [0, 1, 2, 3, 4].map(k => [0, 1].map(b => bake(34, 30, 17, 15, (x, y) => looseTwig(x, y, k, b)))); pic.shroom = bake(44, 40, 20, 18, (x, y) => mushrooms(x, y, 4, ['#1d4a4a', '#3f8a86', '#a5e0d4'])); pic.glow = lightArt(74, [58, 130, 124]); pic.day = lightArt(70, [120, 128, 118]); pic.sky = lightArt(240, [84, 96, 100]); buildFences(); pic.roof = bake(250, 218, 125, 109, (x, y) => cottage(x, y, 190, 148, 9, 1, -0.2)); pic.cot = COTS.map(([, , w, h, k]) => bake(w + 60, h + 110, (w + 60) >> 1, (h >> 1) + 30, (x, y) => k === 'barn' ? barn(x, y, w, h) : k ? cottage(x, y, w, h, k, 3.2) : burntHouse(x, y, w, h))); pic.yard = { well: bake(50, 56, 25, 34, well), hay: bake(50, 46, 25, 28, haystack), wood: bake(56, 40, 28, 24, woodpile), dead: pic.tree[1] }; pic.halo = lightArt(44, [255, 178, 84]); pic.core = lightArt(15, [255, 226, 160]); pic.fire = lightArt(200, [165, 112, 60]); pic.self = lightArt(80, [48, 46, 42]);
  },
];

// ---------- view ----------
const view = $('view'), vc = view.getContext('2d', { alpha: false }), lightCv = document.createElement('canvas'), lc = lightCv.getContext('2d');
let VW = 0, VH = 0, SUB = 1, subMax = 3, slow = 0, vig; // SUB = screen steps per art pixel, so movement is finer than the art
function resize() {
  const dpr = devicePixelRatio || 1, w = innerWidth * dpr, h = innerHeight * dpr, n = Math.max(1, Math.round(Math.min(w, h) / 290)), k = n > 3 ? n + n % 2 : n;
  SUB = Math.min(subMax, k <= 3 ? k : 2); VW = Math.ceil(w / k); VH = Math.ceil(h / k); view.width = VW * SUB; view.height = VH * SUB; lightCv.width = VW + 1; lightCv.height = VH + 1;
  view.style.width = VW * k / dpr + 'px'; view.style.height = VH * k / dpr + 'px'; vc.imageSmoothingEnabled = false;
  vig = lc.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.45, VW / 2, VH / 2, Math.hypot(VW, VH) * 0.58); vig.addColorStop(0, 'rgba(20,28,32,0)'); vig.addColorStop(1, 'rgba(20,28,32,.34)');
}
addEventListener('resize', resize); resize();

// ---------- input ----------
const keys = {}, stick = { far: false, id: null, ox: 0, oy: 0, x: 0, y: 0 }, stageEl = $('stage'), stickEl = $('stick');
addEventListener('pointerdown', e => { if (tut && tut.t > 0.7 && (!tut.note || e.target.closest?.('#tut button'))) tut.tap = true; }, true); addEventListener('keydown', e => { if (tut && tut.note && tut.t > 0.7 && (e.key === 'Enter' || e.key === 'Escape' || e.key === ' ')) tut.tap = true; }, true);
stageEl.addEventListener('pointerdown', e => {
    if (!playing || scene || stick.id !== null || menu || e.target.closest('button')) return;
  stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY; stick.x = stick.y = 0; stick.far = false; stickEl.classList.remove('run'); try { stageEl.setPointerCapture(e.pointerId); } catch {}
  stickEl.hidden = false; stickEl.style.left = e.clientX + 'px'; stickEl.style.top = e.clientY + 'px'; stickEl.firstElementChild.style.transform = '';
});
stageEl.addEventListener('pointermove', e => {
  if (e.pointerId !== stick.id) return; let dx = e.clientX - stick.ox, dy = e.clientY - stick.oy; const d = Math.hypot(dx, dy), m = 46; stick.far = false; stick.x = d > m ? dx / d : dx / m; stick.y = d > m ? dy / d : dy / m; { const q = Math.min(1, 78 / (d || 1)); dx *= q; dy *= q; }
  stickEl.firstElementChild.style.transform = `translate(${dx}px,${dy}px)`;
});
const lift = e => { if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; stick.far = false; stickEl.hidden = true; } };
stageEl.addEventListener('pointerup', lift); stageEl.addEventListener('pointercancel', lift); addEventListener('pointerup', lift); addEventListener('pointercancel', lift); // and anywhere else the finger may come up
stageEl.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  if (!playing) return; const k = (e.key || '').toLowerCase(); if (menu) { if (k === 'escape') closeMenu(); return; } if (k.startsWith('arrow') || k === ' ') e.preventDefault(); if (e.repeat) return;
  keys[k] = 1; if (k === 'e') { gateHeld = true; doAct(); } if (k === ' ' || k === 'j') chargeUp(); if (k === 'k') doDodge(); if (k === 'g') doJump(); if (k === 'c') crouchDown(); if (k === 'l') doLamp(); if (k === 't') { if (using() === 'trip') placeTrip(); else aimStart(true); } if (k === 'q' || k === 'f') doCart(); if (k === 'x') eat(); if (k === 'i') openMenu('items'); if (k === 'm') openMenu('craft');
});
addEventListener('keyup', e => { const k = (e.key || '').toLowerCase(); keys[k] = 0; if (k === 'e') gateHeld = false; if (k === ' ' || k === 'j') swing(); if (k === 'c') crouchUp(); if (k === 't') aimEnd(true); });
addEventListener('blur', () => { for (const k in keys) keys[k] = 0; gateHeld = false; reversing = false; if (hero.charge >= 0) hero.charge = -1; if (hero.aim) hero.aim = null; if (hero.press >= 0) crouchUp(); });
let reversing = false; const revB = $('rev');
revB.addEventListener('pointerdown', e => { e.stopPropagation(); if (!playing || scene || !cart.held) return; reversing = true; try { revB.setPointerCapture(e.pointerId); } catch {} });
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) revB.addEventListener(t, () => { reversing = false; });
revB.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); reversing = true; } }); revB.addEventListener('keyup', () => { reversing = false; });
addEventListener('blur', () => { reversing = false; });
const crossHold = () => cross && cross.some(w => w.stops && !w.done && (w.phase !== 'go' || w.u < 0.74));
let intro = null;
function wish() { if (crossHold()) return [0, 0]; if (intro && (stage !== 1 || esc.phase !== 'pick' || G2(hero.x - HOME.x, hero.y - HOME.y) > 260)) intro = null; if (intro) { if (intro.t !== undefined) return [0, 0]; const dx = HOME.x - 12 - hero.x, dy = (486 - hero.y) / CAM_Y, d = Math.hypot(dx, dy); if (d < 7) { intro.t = 0; return [0, 0]; } return [dx / d * 0.55, dy / d * 0.55]; }
  if (menu || hero.down || nap || scene || (esc.phase === 'bolt' && team)) return [0, 0];
  let x = stick.x + (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0), y = stick.y + (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
  const m = Math.hypot(x, y); if (m < 0.18) return [0, 0]; return m > 1 ? [x / m, y / m] : [x, y];
}
$('act').addEventListener('pointerdown', e => { e.stopPropagation(); gateHeld = true; doAct(); }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) $('act').addEventListener(ev, () => { gateHeld = false; }); $('cartb').addEventListener('pointerdown', e => { e.stopPropagation(); doCart(); });
$('act').addEventListener('click', e => { if (e.detail === 0) doAct(); }); $('cartb').addEventListener('click', e => { if (e.detail === 0) doCart(); });

{ const b = $('toss'); let from = null; b.addEventListener('pointerdown', e => { e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch {} if (using() === 'trip') { placeTrip(); return; } if (using() === 'stew' || using() === 'med') { eat(); return; } from = [e.clientX, e.clientY, e.pointerId]; aimStart(false); });
  b.addEventListener('pointermove', e => { if (from && e.pointerId === from[2]) aimDrag(e.clientX - from[0], e.clientY - from[1]); }); b.addEventListener('pointerup', () => { from = null; aimEnd(true); }); b.addEventListener('pointercancel', () => { from = null; aimEnd(false); });
  b.addEventListener('click', e => { if (e.detail === 0) { if (using() === 'trip') placeTrip(); else if (using() === 'stew' || using() === 'med') eat(); else { aimStart(false); aimEnd(true); } } }); }
for (const [id, down, up] of [['hitb', () => chargeUp(), () => swing()], ['dodge', () => { keys.run = 1; }, () => { keys.run = 0; }], ['jump', () => doJump()], ['cancelb', () => fishStop()], ['crouch', () => crouchDown(), () => crouchUp()], ['lamp', () => doLamp()]]) {
  const b = $(id); b.addEventListener('pointerdown', e => { e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch {} down(); }); if (up) for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, up);
  b.addEventListener('click', e => { if (e.detail === 0) { down(); up?.(); } });
}

// ---------- actions ----------
const say = (t, s = 3.2) => { $('hint').textContent = t; hintT = s; };
// the game says little: a line where a new stretch of the journey begins, and the few things that cannot be shown any other way
const QUIET = new Set('park clear flask strong crouch lampout kill2 lure bush timber hurt counter wolfkill beastkill kill under stir sneak treehit spur boulders burnt old foe gather walk ranpast woke guard smallcamp sand cave prey'.split(' '));
const once = (k, t, s) => { if (!said[k]) { said[k] = 1; if (!QUIET.has(k)) say(t, s); } };
// the first lessons stop the world and show one thing at a time; a touch on the stick or a tap carries on
const NOTE = [HOME.x - 45, 490], PEGS = [[HOME.x + 24, 394], [HOME.x + 62, 394], [HOME.x - 62, 394]], LOOKCOL = { undefined: ['#39462f', '#4d5c3e'], rust: ['#553526', '#7f553d'], night: ['#1e2832', '#3a4b58'] };
const DUMMY = {}, dummy = k => DUMMY[k] || (DUMMY[k] = (() => { const R = new Raster(120, 120, 60, 78); drawHero(R, { th: Math.PI / 2, walk: 0, stride: 0, dummy: true, look: HERO_LOOKS[k] }); return R; })());
function readNote() { const e = $('tut'); tut = { t: 0, note: true }; e.className = 'note'; e.replaceChildren(el('p', '', 'Garrett Thorne,'), el('p', '', 'Leave at once. Tonight, not in the morning. The forest is not the same any more. The old roads are closing and things walk under the trees that were men once.'), el('p', '', 'Take the cart. Keep to the road and keep a fire. I will wait at the river as long as I can.'), el('p', 'sig', 'Osric'), (() => { const b = el('button', '', 'Close'); b.type = 'button'; return b; })()); e.hidden = false; $('hint').textContent = ''; hintT = 0; stick.id = null; stick.x = stick.y = 0; stickEl.hidden = true; hero.x = HOME.x - 14; hero.y = 491; hero.want = hero.dir = Math.PI; hero.reading = true; hero.vx = hero.vy = 0; gear.read = true; }
let tut = null, gateT = 0, gateAt = null, gateHeld = false; const TUT = { stones: ['pick', 'Pick up stones'], slot: ['pick', 'Select the stones'], throw: ['throw', 'Distract the enemy'], behind: ['attack', 'Sneak up. Hold Attack, then release.'] };
function teach(k) { if (said['t_' + k] || CAMPTEST || stage !== 1) return; said['t_' + k] = 1; const [g, h, p] = TUT[k], e = $('tut'); tut = { t: 0 }; e.replaceChildren(glyph(g, '#f0c75e'), el('h2', '', h)); e.hidden = false; $('hint').textContent = ''; hintT = 0; stick.id = null; stick.x = stick.y = 0; stickEl.hidden = true; for (const k in keys) keys[k] = 0; }
function tutTick(raw) { tut.t += raw; if (tut.t > 0.7 && (tut.tap || (!tut.note && Math.hypot(...wish()) > 0.3))) { if (tut.note) { hero.reading = false; hero.x += 12; hero.y -= 14; if (tut.first) say('Pick a kit from the stands, take three things from the chest, then leave by the back door.', 9); } tut = null; $('tut').hidden = true; $('tut').className = ''; } }
function target() {
  if (hero.down || nap || scene) return null; if (cellar) return G2(LADDER[0] - hero.x, LADDER[1] - hero.y) < 24 ? { kind: 'climb' } : null; if (cart.held) return null; if (inHome(hero, 0) && !intro && G2(HATCH[0] - hero.x, HATCH[1] - hero.y) < 14) return { kind: 'hatch' }; let best = null, bd = 42;
  if (stage === 2 && !gear.gate && !hero.carry && !hero.logs && G2(hero.x - GATE2[0], hero.y - GATE2[1]) < 62) return { kind: 'gate' };
  for (const r of RES) if (r.items.length && !r.fell && r.kind !== 'tree' && !(r.kind === 'bigtree' && r.items[0] === 'fell') && (r.kind === 'log' ? hero.logs < 2 : !hero.logs)) { const d = G2(r.x - hero.x, r.y - hero.y) + (r.items[0] === 'stump' ? 14 : 0); if (d < bd) { bd = d; best = r; } }
  const co = Math.cos(cart.th), si = Math.sin(cart.th), dx = hero.x - cart.x, dy = (hero.y - cart.y) / CAM_Y, u = Math.abs(dx * co + dy * si) - 31, v = Math.abs(-dx * si + dy * co) - 27, broken = !cart.dead && cart.broke && Math.hypot(Math.max(0, u), Math.max(0, v)) < 40;
  if (hero.carry) return !cart.dead && Math.hypot(Math.max(0, u), Math.max(0, v)) < 42 ? { kind: 'load' } : null;
  if (broken && ownWood() >= wheelCost()) return { kind: 'wheel' };
  if (!cart.dead && bagFull() && cartRoom() > 0 && Math.hypot(Math.max(0, u), Math.max(0, v)) < 36) return { kind: 'load' };
  if (best) return { kind: 'gather', res: best };
  if (stage === 1 && esc.phase === 'pick' && !esc.out && G2(HOME.x1 - hero.x, HOME.y - hero.y) < 30) return { kind: 'leave' };
  if (stage === 1 && inHome(hero, 4)) { if (G2(NOTE[0] + 20 - hero.x, NOTE[1] - hero.y) < 40) return { kind: 'note' }; for (let i = 0; i < PEGS.length; i++) if (G2(PEGS[i][0] - hero.x, PEGS[i][1] + 24 - hero.y) < 18) return { kind: 'wear', i }; }
  if (!gear.picked && !CAMPTEST && G2(HOME.x + 12 - hero.x, 496 - hero.y) < 40) return { kind: 'pick' };
  for (const f of FINDS) if (findable(f) && G2(f.x - hero.x, f.y - hero.y) < 50) return { kind: 'find', find: f };
  for (const p of PREY) if (p.dead && !p.taken && ranged(p, hero) < 40) return { kind: 'game', prey: p };
  if (!hero.logs) for (const m of MOUTHS) { if (G2(m.X - hero.x, m.Y + 14 - hero.y) < 56) return { kind: 'up', to: [m.x, m.y + 52] }; }
  for (const c of CAMPS) if (G2(c.x - hero.x, c.y - hero.y) < 46) return { kind: c.lit ? 'craft' : 'light', camp: c };
  if (gear.tent && tentT >= 1 && G2(tentCamp().tent[0] - hero.x, tentCamp().tent[1] - hero.y) < 66) return { kind: 'sleep', camp: tentCamp() };
  if (stage === 2 && G2(BRIDGE[0] - hero.x, BRIDGE[1] - hero.y) < 34) return { kind: 'cross' };
  { const at = fishSpot(); if (at) return { kind: 'fish', at }; }
  if (broken) return { kind: 'wheel' };
  if (!cart.dead && (count(bag) || hero.logs) && Math.hypot(Math.max(0, u), Math.max(0, v)) < 36) return { kind: 'load' };
  return null;
}
const canGrab = () => { if (cart.dead || hero.down || team) return false; const co = Math.cos(cart.th), si = Math.sin(cart.th); return G2(cart.x + co * 66 - hero.x, cart.y + si * 66 * CAM_Y - hero.y) < 34; };
function doAct() {
  if (fish) { fishTap(); return; }
  if (playing && hero.atk && target()?.res?.items[0] === 'fell') { hero.next = true; return; }
  if (!playing || scene || busy > 0 || menu || nap || hero.atk || hero.dodge > 0) return; const t = target(); if (!t) { if (cart.held) say('Let go of the cart to use your hands.', 2); return; }
  if (t.res?.items[0] === 'stump') { if (!gear.axe) { say('You need an axe to clear a stump.', 3); return; } hero.crouch = hero.crawl = false; busyRes = t.res; busy = 0.9; t.res.shake = 0.8; faceTo(t.res.x - hero.x, t.res.y - hero.y); return; }
  if (gear.axe && (t.res?.kind === 'bigtree' || t.res?.kind === 'tree' || t.res?.items[0] === 'stump')) gear.pri = 'axe'; // he takes the axe in hand to chop
  if (t.res?.kind === 'bigtree') { if (!gear.axe) { say('This tree is too thick to break by hand. You need an axe. One can be made at a workbench.', 4.5); return; } hero.crouch = hero.crawl = false; faceTo(t.res.x - hero.x, t.res.y - hero.y); hero.turn = hero.want; strike(false); return; }
  if (t.res?.kind === 'log') { hero.crouch = hero.crawl = false; busyRes = t.res; busy = 0.42; faceTo(t.res.x - hero.x, t.res.y - hero.y); return; }
  if (t.kind === 'gather') { if (bagFull(t.res.items.filter(k => KINDS.includes(k)))) { say(cart.found && !cart.dead ? 'Your bag is full. Load it into the cart.' : 'Your bag is full.'); return; } busyRes = t.res; busy = t.res.search ? 0.8 : t.res.kind === 'tree' ? 0.45 : 0.3; t.res.shake = 0.3; faceTo(t.res.x - hero.x, t.res.y - hero.y); return; }
  if (hero.carry) { const k = hero.carry; if (cartRoom() < BIG[k].space) { say(`The cart needs ${BIG[k].space} free spaces for it.`, 3); return; } kit[k] = { cart: true }; hero.carry = null; furnish(); cart.pv += 0.9; cart.rv += 0.6; noise(cart.x, cart.y, 110); say(`The ${BIG[k].name.toLowerCase()} is on the cart.`, 2.5); return; }
  if (t.kind === 'sleep') { sleep(t.camp); return; }
  if (t.kind === 'down' || t.kind === 'up') { nap = { t: 0, c: null, done: false, to: t.to }; return; }
  if (t.kind === 'game') { const p = t.prey; p.taken = true; faceTo(p.x - hero.x, p.y - hero.y); hero.reach = 1; const n = p.kind === 'deer' ? 3 : 1; gear.meat += n; if (p.kind === 'deer') drop('cloth', p.x, p.y); pops.push({ kind: 'meat', x: p.x, y: p.y - 6, tx: hero.x, ty: hero.y - 24, t: 0 }); say(`${n === 1 ? 'Meat' : 'Three cuts of meat, and a hide'}. You have ${gear.meat} to roast at a camp fire.`, 4.5); return; }
  if (t.kind === 'fish') { if (!gear.rod) { say('Still water, and something moving under it. With a fishing rod you could fish here.', 4.5); return; } startFish(t.at); return; }
  if (t.kind === 'gate') { gateT = 1; gateAt = [hero.x, hero.y]; faceTo(GATE2[0] - hero.x, GATE2[1] - hero.y); return; }
  if (t.kind === 'cross') { if (!(cart.dead || ranged(hero, cart) < 170)) { say('Not without the cart.', 3); return; } nap = { t: 0, c: null, done: false, travel: 'end' }; say('The bridge is down, and the river runs deep and fast.', 3); return; }
  if (t.kind === 'find' && t.find.dig) { faceTo(t.find.x - hero.x, t.find.y - hero.y); if (!gear.shovel) { say('The earth here has been turned, and not long ago. Something is buried. You would need a shovel.', 5); return; } hero.crouch = hero.crawl = false; busy = 1.5; busyRes = { dig: t.find }; noise(hero.x, hero.y, 90); return; }
  if (t.kind === 'find') { gear.found = [...gear.found, t.find.id]; faceTo(t.find.x - hero.x, t.find.y - hero.y); hero.reach = 1; if (t.find.id === 'lantern') { gear.lantern = true; say('A miner\'s lantern, with oil still in it. Now you carry your own light.', 5); } else if (t.find.id === 'oil') { if (bagRoom('oil') > 0) bag.oil++; else drop('oil', t.find.x, t.find.y); say('A flask of lamp oil, left behind the ruin. Oil burns: with a rag, a fire can turn it into a fire flask.', 6); } else { gear.med += 2; const more = gear.bagMax < 20; gear.bagMax = Math.max(gear.bagMax, 20); say(more ? 'A miner\'s pack and two bandages. You can carry 20 things now.' : 'Two bandages, still clean.', 5); } return; }
  if (t.kind === 'hatch') { cellar = true; hero.x = LADDER[0] - 12; hero.y = LADDER[1] + 12; hero.vx = hero.vy = 0; hero.want = hero.turn = hero.dir = Math.PI; hero.crouch = hero.crawl = false; once('cellar', 'The cellar. He emptied it weeks ago.', 4); return; } if (t.kind === 'climb') { cellar = false; hero.x = HATCH[0] - 16; hero.y = HATCH[1] + 4; hero.vx = hero.vy = 0; return; }
  if (t.kind === 'leave') { esc.out = true; hero.x = HOME.x1 + 26; hero.y = HOME.y; hero.want = hero.turn = 0; return; }
  if (t.kind === 'note') { readNote(); return; } if (t.kind === 'wear') { faceTo(PEGS[t.i][0] - hero.x, PEGS[t.i][1] - hero.y); openMenu('kit'); menu.kit = t.i; drawMenu(); return; }
  if (t.kind === 'pick') { faceTo(HOME.x + 12 - hero.x, 496 - hero.y); chosen = []; openMenu('start'); return; }
  if (t.kind === 'wheel') { const n = ownWood(); if (n < wheelCost()) { say(`Mending the wheel takes ${wheelCost()} wood, and you have ${n}. Look for branches or a dead tree.`, 4.5); return; } faceTo(cart.x - hero.x, cart.y - hero.y); busy = 1.8; busyRes = { wheel: true }; return; }
  if (t.kind === 'craft') { faceTo(t.camp.x - hero.x, t.camp.y - hero.y); if (!kit.bench) { openMenu('craft'); return; } nap = { t: 0, c: t.camp, done: false, fire: true }; hero.vx = hero.vy = 0; hero.crouch = hero.crawl = false; $('hint').textContent = ''; return; }
  if (t.kind === 'light') {
    const n = have('wood', t.camp); if (n < FIRE_WOOD) { say(`The ashes are cold. A fire needs ${FIRE_WOOD} wood, and you have ${n}.`); return; }
    faceTo(t.camp.x - hero.x, t.camp.y - hero.y); busy = 1.3; busyRes = t.camp; return;
  }
  if (hero.logs) { // onto the cart, where a log is worth three wood
    let put = 0; while (hero.logs && cartRoom() >= LOG_WOOD) { cart.load.wood += LOG_WOOD; hero.logs--; pops.push({ kind: 'wood', x: hero.x, y: hero.y - 24, tx: cart.x, ty: cart.y - 16, t: -0.1 * put++ }); }
    if (put) { cart.pv += 0.6 * put; cart.rv += 0.4 * put; noise(cart.x, cart.y, 110); say(`Loaded ${put === 1 ? 'a log' : 'both logs'}. That is ${put * LOG_WOOD} wood.`, 2.6); } else say('There is no room for a log on the cart.', 2.6); return;
  }
  let n = 0, i = 0; for (const k of KINDS) while (bag[k] && cartRoom() > 0) { bag[k]--; cart.load[k]++; n++; pops.push({ kind: k, x: hero.x, y: hero.y - 20, tx: cart.x, ty: cart.y - 16, t: -0.07 * i++ }); }
  if (n) { cart.pv += 0.5; cart.rv += 0.35; }
  say(n ? (cartRoom() < 1 ? 'The cart is packed full.' : 'Loaded ' + n + (n === 1 ? ' thing.' : ' things.')) : 'The cart is packed full.', 2);
}
function doCart() {
  if (!playing || scene || nap || busy > 0 || menu || hero.down || hero.atk) return;
  if (cart.held) { cart.held = false; reversing = false; once('park', 'The cart stays where you leave it. Narrow trails are for walking only.', 4.5); }
  else if (canGrab() && hero.carry) say('Your hands are full. Press Load to put it on the cart.', 3);
  else if (canGrab() && hero.logs) say('Your hands are full. Load the logs, or put them down.', 3);
  else if (canGrab() && cart.broke) { cart.pv += 0.5; cart.rv -= cart.broke * 0.6; say(`It will not move with a broken wheel. Stand by the cart with ${wheelCost()} wood to mend it.`, 4); }
  else if (canGrab() && !hero.under) { cart.held = true; hero.crouch = hero.crawl = false; hero.charge = -1; const [x, y] = hitch(); hero.slide = [hero.x - x, hero.y - y]; hero.x = x; hero.y = y; hero.want = cart.th; cart.v = cart.om = 0; once('pull', 'Walk to pull. Hold Reverse to back up, and use the stick to steer.', 4.5); }
}
const WORD = { bone: ['great bone', 'great bones'], berry: ['berry', 'berries'], powder: ['gunpowder', 'gunpowder'], mushroom: ['mushroom', 'mushrooms'], wood: ['wood', 'wood'], stone: ['stone', 'stones'], cloth: ['cloth', 'cloth'], vine: ['vine', 'vines'], oil: ['oil', 'oil'], flower: ['flower', 'flowers'] };
function finishGather() {
  const r = busyRes; busyRes = null; if (!r) return; const bowHere = r.kind === 'pack' && r.x === 6612 && !gear.bow; if (bowHere) { gear.bow = true; gear.bolts += 5; }
  if (r.dig) { gear.found = [...gear.found, r.dig.id]; for (let i = 0; i < 16; i++) dust.push({ x: r.dig.x, y: r.dig.y, vx: (Math.random() - 0.5) * 90, vy: (Math.random() - 0.9) * 60, t: 0, n: 1 + (i & 1), c: [Bn[2], Bn[3], Bn[4]][i % 3] }); gear.med++; gear.bolts += 4; if (bagRoom('oil') > 0) bag.oil++; else drop('oil', r.dig.x, r.dig.y); say('A hand down in the earth, a tin box: lamp oil, a bandage, and four iron-tipped bolts for a crossbow.', 6.5); return; } if (r.wheel) { const c = wheelCost(); if (!cart.broke || ownWood() < c) return; spend({ wood: c }); cart.broke = cart.crack = 0; cart.inHole = true; cart.rv += 2; for (let i = 0; i < 8; i++) splinter(cart.x, cart.y + 14); noise(hero.x, hero.y, 120); say('The wheel is whole again. Mind the hole.', 3.5); return; } if (r.kind === 'bigtree') { r.items = []; noise(r.x, r.y, 170); for (let i = 0; i < 12; i++) splinter(r.x, r.y + 6); if (bagRoom('wood') > 0) { bag.wood++; pops.push({ kind: 'wood', x: r.x, y: r.y - 6, tx: hero.x, ty: hero.y - 24, t: 0 }); } else drop('wood', r.x, r.y); once('clear', 'The ground is clear. There is room to build here now.', 3.5); return; } if (r.kind === 'log') { if (!r.items.length || hero.logs > 1) return; r.items = []; hero.hoist[hero.logs++] = 0; hero.charge = -1; noise(hero.x, hero.y, 60); once(hero.logs > 1 ? 'log2' : 'log1', hero.logs > 1 ? 'One on each shoulder. You cannot run like this.' : 'You can carry one more on the other shoulder.', 4); return; } noise(hero.x, hero.y, 'lit' in r ? 60 : r.kind === 'tree' ? 210 : 40); if ('lit' in r) { lightFire(r); return; } if (!r.items.length) return;
  if (r.search && !r.rolled) { r.rolled = true; if (Math.random() < (gear.lucky ? 0.4 : 0.15)) { r.items.push('powder'); say('Under the rest, a twist of gunpowder, still dry.', 4); } if (gear.lucky && Math.random() < 0.4) r.items.push(['oil', 'cloth', 'vine'][Math.random() * 3 | 0]); } // rare: about one search in seven
  const want = r.kind === 'tree' && !gear.axe ? 1 : r.items.length, got = [], sum = {}, fits = k => bagRoom(k) - got.filter(q => q === k).length > 0; while (got.length < want && r.items.length) { const i = r.kind === 'tree' ? (fits(r.items[0]) ? 0 : -1) : r.items.findIndex(fits); if (i < 0) break; got.push(r.items.splice(i, 1)[0]); } // whatever fits is taken, not only what lies on top
  if (!got.length) { (cart.found && !cart.dead ? once('bagfull', 'Your bag is full. Walk up to the cart and press Load.', 4) : once('bagfull0', 'Your bag is full.', 3)); return; }
  got.forEach((k, i) => { bag[k]++; sum[k] = (sum[k] || 0) + 1; pops.push({ kind: k, x: r.x, y: r.y - 8, tx: hero.x, ty: hero.y - 24, t: -0.12 * i }); });
  if (bowHere) { say('In the bundle: a small hunting bow and five arrows. It is in your hands now: hold Shoot and aim. The small slots at the bottom change what you hold.', 8); return; }
  if (r.search) say('Found ' + Object.entries(sum).map(([k, c]) => c + ' ' + WORD[k][c > 1 ? 1 : 0]).join(' and ') + (r.items.length ? '. The rest did not fit in your bag.' : '.'));
  else if (bagFull()) (cart.found && !cart.dead ? once('bagfull', 'Your bag is full. Walk up to the cart and press Load.', 4) : once('bagfull0', 'Your bag is full.', 3));
}

// ---------- fire and crafting ----------
// at a camp you can use what is in your bag, and in the cart if you brought it along
const cartHere = c => !cart.dead && (G2(cart.x - c.x, cart.y - c.y) < c.safe + 40 || (kit.bench && !kit.bench.cart && !kit.bench.held && G2(cart.x - kit.bench.x, cart.y - kit.bench.y) < 5 * 35)); // what is on the cart can be used at the bench when the cart stands within five metres of it
const campNow = () => CAMPS.find(c => c.lit && G2(c.x - hero.x, c.y - hero.y) < c.safe) || null, byFire = c => c && G2(c.x - hero.x, c.y - hero.y) < 80;
const benchAt = c => !!c && !!kit.bench && !kit.bench.cart && G2(kit.bench.x - c.x, kit.bench.y - c.y) < c.safe;
const chestNear = () => !!kit.chest && (kit.chest.cart ? nearCart() : beside('chest')); // close enough to put a hand in it
const chestUse = c => !!kit.chest && (kit.chest.cart ? !cart.dead && (!c || cartHere(c)) : c ? G2(kit.chest.x - c.x, kit.chest.y - c.y) < c.safe : beside('chest'));
const stores = c => [bag, ...(!cart.dead && (!c || cartHere(c)) ? [cart.load] : []), ...(chestUse(c) ? [kit.box] : [])];
const LOG_WOOD = 3, ownWood = () => stores().reduce((n, b) => n + b.wood, 0) + hero.logs * LOG_WOOD;
const have = (k, c) => (c ? stores(c) : [bag]).reduce((n, b) => n + b[k], 0) + (k === 'wood' ? hero.logs * LOG_WOOD : 0);
function spend(cost, c) { // the bag first, then the cart, then a log off his shoulder; what is left of the log goes in the bag or on the ground
  for (const [k, n] of Object.entries(cost)) { let left = n; for (const from of stores(c)) { const a = Math.min(left, from[k]); from[k] -= a; left -= a; }
    if (k === 'wood') { while (left > 0 && hero.logs) { hero.logs--; left -= LOG_WOOD; } for (; left < 0; left++) if (bagRoom('wood') > 0) bag.wood++; else drop('wood', hero.x, hero.y); } }
}
function lightFire(c) {
  if (have('wood', c) < FIRE_WOOD) return; spend({ wood: FIRE_WOOD }, c); c.lit = true; lastCamp = CAMPS.indexOf(c);
  for (let i = 0; i < 22; i++) spark(c, 1.6); say('The fire is lit. You are safe near it, and you will wake here if you fall.', 5.5); saveGame('The fire is lit and your journey is saved. You will wake here if you fall.');
}
const spark = (c, k = 1) => sparks.push({ x: c.x + (Math.random() - 0.5) * 12, y: c.y + (Math.random() - 0.5) * 8, vx: (Math.random() - 0.5) * 22 * k, vy: -(14 + Math.random() * 22) * k, t: 0 });
// at: 'fire' = any lit fire, 'bench' = the workbench set up at a camp. cart = shown with the cart, not among the other things to make
const RECIPES = [
  { id: 'bench', at: 'fire', name: 'Workbench', text: 'Make better tools and improve the cart. It can ride along on the cart.', cost: { wood: 8, stone: 2 }, owned: () => !!kit.bench, block: () => clearSpot('bench', hero) ? '' : 'Step onto more open ground first.', make: () => { closeMenu(); if (!setDown('bench')) { kit.bench = { x: hero.x + 26, y: hero.y + 8, cart: false }; furnish(); } say('Your workbench stands ready. Pack it on the cart before you move on.', 5); } },
  { id: 'axe', at: 'fire', name: 'Stone axe', text: 'Hits harder, and fells trees.', cost: { wood: 2, stone: 2, cloth: 1 }, owned: () => gear.axe, make: () => { gear.axe = true; } },
  { id: 'wobbler', at: 'fire', name: 'Wobbler', text: 'A carved lure with a bigger hook. A pull with the rod takes more than half of a walker.', cost: { wood: 1, bone: 1, cloth: 1 }, show: () => gear.rod, owned: () => gear.wob, make: () => { gear.wob = true; if (!gear.spoon) gear.lure = 1; say('A wobbler, tied on. Change what is on the line under Items.', 5); } },
  { id: 'trip', many: true, have: () => gear.trip || 0, at: 'bench', name: 'Tripwire charge', text: 'Gunpowder, two stakes and a line. Set the charge, walk, tie off the other end. Whatever crosses the line sets it off.', cost: { powder: 1, cloth: 1, wood: 2 }, make: () => { gear.trip = (gear.trip || 0) + 1; } },
  { id: 'flask', many: true, have: () => gear.flask || 0, at: 'bench', name: 'Fire flask', text: 'Oil and a rag. Thrown at something that hunts you, it bursts into flame.', cost: { oil: 1, cloth: 1 }, show: () => stores().some(b => b.oil > 0) || gear.flask > 0, make: () => { gear.flask = (gear.flask || 0) + 1; once('flask', 'You throw a fire flask instead of a stone when something is coming for you.', 6); } },
  { id: 'xbow', at: 'bench', name: 'Stock crossbow', text: 'The old rifle stock, a bent bough and a twisted vine. Pick its slot, hold Shoot and aim.', cost: { wood: 2, vine: 2 }, show: () => gear.stock, owned: () => gear.xbow, make: () => { gear.xbow = true; gear.bolts += 3; say('A crossbow on a rifle stock, and three bolts to go with it. Hold Shoot and aim at something that walks.', 6); } },
  { id: 'bolts', many: true, have: () => gear.bolts, at: 'bench', name: 'Arrows and bolts', text: 'Four of them, whittled from a stick. They fit the bow and the crossbow.', cost: { wood: 1 }, show: () => gear.xbow || gear.bow, make: () => { gear.bolts += 4; } },
  { id: 'rod', at: 'fire', name: 'Fishing rod', text: 'A long stick, a line of twisted vine. Fish where the water is deep.', cost: { wood: 2, vine: 1 }, owned: () => gear.rod, make: () => { gear.rod = true; } },
  { id: 'berries', many: true, have: () => gear.stew, at: 'fire', name: 'Handful of berries', text: 'Sweet and sharp. A small meal.', cost: { berry: 3 }, show: () => stores().some(b => b.berry > 0), make: () => { gear.stew++; } },
  { id: 'bandage', many: true, have: () => gear.med, at: 'fire', name: 'Herb bandage', text: 'Crushed flowers bound in a strip of cloth. Heals your wounds.', cost: { flower: 2, cloth: 1 }, make: () => { gear.med++; } },
  { id: 'stew', many: true, have: () => gear.stew, at: 'fire', name: 'Mushroom stew', text: 'Heals you, and you move faster for a minute.', cost: { mushroom: 3 }, make: () => { gear.stew++; } },
  { id: 'tent', at: 'bench', name: 'Tent', text: 'Sleep in it and wake fully healed.', cost: { wood: 6, cloth: 3 }, owned: () => gear.tent, block: c => tentBlock(c), make: c => { closeMenu(); raiseTent(c); } },
  { id: 'pitch', at: 'fire', name: 'Pitch the tent here', text: 'Take it down where it stands and put it up at this fire.', cost: {}, show: () => gear.tent && !!campNow()?.tent && tentCamp() !== campNow(), block: c => tentBlock(c), make: c => { closeMenu(); raiseTent(c); } },
  { id: 'grill', many: true, have: () => gear.fish, unit: 'raw', at: 'fire', name: 'Grilled fish', text: 'A meal: it heals you, and you move faster for a minute.', cost: {}, show: () => gear.rod || gear.fish > 0, block: () => gear.fish > 0 ? '' : 'You have no fish. Find still water.', make: () => { gear.fish--; gear.stew++; } },
  { id: 'roast', many: true, have: () => gear.meat, unit: 'raw', at: 'fire', name: 'Roast meat', text: 'A meal: it heals you, and you move faster for a minute.', cost: {}, show: () => gear.bow || gear.xbow || gear.meat > 0, block: () => gear.meat > 0 ? '' : 'You have no meat. Hunt in the open country.', make: () => { gear.meat--; gear.stew++; } },
  { id: 'grease', many: true, have: () => Math.ceil(Math.max(0, cart.grease || 0) / 60), unit: 'min', at: 'fire', name: 'Wheel grease', text: 'Oil worked into the hubs. The cart rolls at half the noise for a few minutes of hauling.', cost: { oil: 1 }, show: () => !cart.dead, make: () => { cart.grease = 240; say('The wheels turn without a sound.', 3); } },
  { id: 'rattle', many: true, have: () => gear.rattle || 0, at: 'bench', name: 'Wind-up rattle', text: 'A tin, a pebble and a wound cord. Throw it: a few breaths later it clatters, and the walkers go to see.', cost: { wood: 1, vine: 1 }, make: () => { gear.rattle = (gear.rattle || 0) + 1; } },
  { id: 'sharp', at: 'bench', name: 'Sharp axe', text: 'Hits harder still, and fells a tree in 3 blows.', cost: { wood: 1, stone: 3 }, owned: () => gear.sharp, block: () => gear.axe ? '' : 'You need the stone axe first.', make: () => { gear.sharp = true; } },
  { id: 'chest', at: 'bench', name: 'Storage chest', text: `Holds ${BOX_MAX} things and takes ${BIG.chest.space} spaces on the cart.`, cost: { wood: 6, vine: 2 }, owned: () => !!kit.chest, block: () => clearSpot('chest', hero) ? '' : 'Step onto more open ground first.', make: () => { closeMenu(); if (!setDown('chest')) { kit.chest = { x: hero.x - 24, y: hero.y + 8, cart: false }; furnish(); } say('A storage chest. What you put in it stays in it, even on the cart.', 5); } },
  { id: 'bag', at: 'bench', name: 'Bigger bag', text: '22 slots instead of 15.', cost: { cloth: 3, wood: 1 }, owned: () => gear.bagMax > 15, make: () => { gear.bagMax = 22; } },
  { id: 'mask', at: 'bench', name: 'Skull cloak', text: 'A stag skull and antlers over an oiled hood. The stag-headed ones take you for one of their own, unless you run or strike.', cost: { cloth: 2, oil: 1 }, show: () => gear.skull > 0 || gear.mask, owned: () => gear.mask, block: () => gear.skull > 0 ? '' : 'You need a stag skull.', make: () => { gear.skull--; gear.mask = true; } },
  { id: 'ghillie', at: 'bench', name: 'Ghillie suit', text: 'Harder to see. Crouch still and you vanish anywhere. It takes two blows, then it is rags.', cost: { vine: 4, cloth: 1 }, owned: () => gear.ghillie, make: () => { gear.ghillie = true; gear.ghillieHp = 2; } },
  { id: 'newcart', at: 'bench', cart: true, name: 'New cart', text: 'Build another one from scratch.', cost: { wood: 8, cloth: 3, stone: 2 }, show: () => cart.dead, make: c => { closeMenu(); const [x, y, th] = c.cartAt; Object.assign(cart, { x, y, th, hp: 100, dead: false, broke: 0, crack: 0, inHole: false, held: false, v: 0, om: 0, pitch: -0.23 }); Object.assign(cart.up, UP0); for (const k of KINDS) cart.load[k] = 0; cart.fill = 0; for (let i = 0; i < 14; i++) splinter(x, y); say('A new cart. Look after this one.', 4); } },
  { id: 'mend', at: 'bench', cart: true, name: 'Mend the cart', text: 'Good as new.', cost: { wood: 2 }, show: () => !cart.dead && cart.hp < 100, make: () => { cart.hp = 100; } },
  { id: 'wheelfix', at: 'fire', cart: true, name: 'Mend the cracked wheel', text: 'Bind the split rim before the next hole breaks it.', cost: { wood: 1 }, show: () => !cart.dead && !!cart.crack, make: () => { cart.crack = 0; } },
  { id: 'sides', at: 'bench', cart: true, name: 'High sides', text: 'Room for 160 things instead of 100.', cost: { wood: 10, vine: 2 }, show: () => !cart.dead, owned: () => cart.up.sides, make: () => { cart.up.sides = true; } },
  { id: 'wheels', at: 'bench', cart: true, name: 'Strong wheels', text: 'Holes no longer break them, and rough ground slows you less.', cost: { wood: 6, stone: 3 }, show: () => !cart.dead, owned: () => cart.up.wheels, make: () => { cart.up.wheels = true; cart.broke = cart.crack = 0; } },
  { id: 'armour', at: 'bench', cart: true, name: 'Stone plates', text: 'Monsters do half the damage to the cart.', cost: { wood: 6, stone: 3 }, show: () => !cart.dead, owned: () => cart.up.armour, make: () => { cart.up.armour = true; } },
];
// why this cannot be made right now, or nothing if it can
const whyNot = r => { const c = campNow(); return !c ? (r.at === 'fire' ? 'Made at a lit camp fire.' : 'Made at a workbench, at a camp with a lit fire.') : r.at === 'bench' && !benchAt(c) ? (kit.bench ? 'Set up your workbench at this camp first.' : 'Needs a workbench.') : r.cart && !cart.dead && !cartHere(c) ? 'Bring the cart to the camp first.' : r.block?.(c) || ''; };
// what he has put up stands in the world like any rock: the tent, the workbench, the chest
function furnish() {
  SOLID.length = BASE_SOLID; if (gear.tent) { const [x, y] = tentCamp().tent; SOLID.push({ kind: 'shelter', x, y, r: 34, pic: pic.shelter }); }
  for (const k in BIG) if (kit[k] && !kit[k].cart) SOLID.push({ kind: k, x: kit[k].x, y: kit[k].y, r: BIG[k].r, pic: pic[k] });
}
// open ground close by for something big, looking first where he faces
function clearSpot(k, by) {
  const R = BIG[k].r, face = by === hero ? hero.dir : 0; for (const d of by === hero ? [38, 50, 64, 80, 100] : [62, 78, 96, 116]) for (let i = 0; i < 16; i++) {
    const a = face + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * TAU / 16, x = by.x + Math.cos(a) * d, y = by.y + Math.sin(a) * d * CAM_Y, [ox, oy] = pushOut(x, y, R + 3), b = { x, y, r: R + 2 };
    if (ox || oy || room(x, y)[0] < R || G2(hero.x - x, hero.y - y) < R + hero.r + 3 || RES.some(r => r.items.length && G2(r.x - x, r.y - y) < R + 14) || CAMPS.some(c => G2(c.x - x, c.y - y) < R + 30 || (c.tent && G2(c.tent[0] - x, c.tent[1] - y) < R + 40))) continue;
    if (by === hero) { clearCart(b); if (Math.hypot(b.x - x, b.y - y) > 0.5) continue; } return [x, y];
  } return null;
}
const beside = k => kit[k] && !kit[k].cart && G2(kit[k].x - hero.x, kit[k].y - hero.y) < 100; // standing by it, near enough to lift it
function setDown(k) { // off the cart, or freshly built
  const p = clearSpot(k, hero); if (!p) { say(`There is no clear ground here for the ${BIG[k].name.toLowerCase()}.`, 3.5); return false; }
  kit[k] = { x: p[0], y: p[1], cart: false }; furnish(); faceTo(p[0] - hero.x, p[1] - hero.y); cart.pv -= 0.4; noise(p[0], p[1], 100); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; dust.push({ x: p[0] + Math.cos(a) * BIG[k].r, y: p[1] + Math.sin(a) * BIG[k].r * 0.7, vx: Math.cos(a) * 18, vy: Math.sin(a) * 11, t: 0, n: 2 }); } return true;
}
const packWhy = k => cart.dead ? 'You have no cart.' : !beside(k) ? 'Walk up to it first.' : G2(cart.x - kit[k].x, cart.y - kit[k].y) > 190 ? 'Bring the cart closer.' : cartRoom() < BIG[k].space ? `The cart needs ${BIG[k].space} free spaces.` : '';
// the big things are lifted by hand: Pick up, walk it over slowly, Load
let floatK = null, fireBy = null;
// standing by one of the long sides of the cart, where the load can be reached
const bySide = () => { if (cart.dead || !cart.found || hero.under) return false; const co = Math.cos(cart.th), si = Math.sin(cart.th), dx = hero.x - cart.x, dy = (hero.y - cart.y) / CAM_Y, u = dx * co + dy * si, v = -dx * si + dy * co; return Math.abs(u) < 36 && Math.abs(v) > 24 && Math.abs(v) < 58; };
function pickBig(k) {
  if (!playing || !k || !kit[k] || kit[k].cart || busy > 0 || hero.atk || hero.carry || hero.logs || cart.held || hero.down || nap) return; faceTo(kit[k].x - hero.x, kit[k].y - hero.y);
  hero.carry = k; hero.lift = 0; kit[k] = { x: -9999, y: -9999, cart: false, held: true }; furnish(); hero.crouch = hero.crawl = false; hero.charge = -1; hero.aim = null; noise(hero.x, hero.y, 80); once('carry', 'It is heavy. Carry it to the cart and press Load. Crouch puts it down.', 6);
}
function putBig(force) {
  const k = hero.carry; if (!k) return; if (force) { const p = clearSpot(k, hero) || [hero.x + 30, hero.y]; kit[k] = { x: p[0], y: p[1], cart: false }; furnish(); hero.carry = null; return; }
  if (setDown(k)) hero.carry = null; else kit[k] = { x: -9999, y: -9999, cart: false, held: true };
}
tap($('fa'), () => { const k = floatK; if (!k || !playing || menu) return; if (k === 'cargo') { faceTo(cart.x - hero.x, cart.y - hero.y); openMenu('items'); return; } if (k === 'fire') { if (fireBy) faceTo(fireBy.x - hero.x, fireBy.y - hero.y); openMenu('craft'); return; } faceTo(kit[k].x - hero.x, kit[k].y - hero.y); openMenu(k === 'bench' ? 'craft' : 'items'); }); tap($('fb'), () => { if (floatK === 'fire') { if (playing && !menu) openMenu('travel'); return; } if (floatK !== 'cargo') pickBig(floatK); });
tap($('sandb'), () => { if (begun && playing) return; restore(JSON.parse(fresh)); said = {}; gear.picked = gear.freed = true; kit.bench = { cart: true }; kit.chest = { cart: true }; cart.load.wood = 30; cart.load.oil = 2; cart.load.vine = 4; gear.axe = true; gear.rattle = 3; bag.stone = 5; gear.bait = 3; begin(); toSand(); cart.hp = 55; });
// start screen: jump straight to any part of the journey, with a working kit, to try it out
const SECTIONS = [['house', 'The house'], ['camp1', 'Small camp'], ['camp2', 'Big camp and the cart'], ['forest', 'Black Forest'], ['den', 'Wolf den'], ['farm', 'Farms'], ['outback', 'Outback'], ['river', 'River and lake']];
function toSection(id) {
  if (begun && playing) return; restore(JSON.parse(fresh)); said = {}; if (id === 'house') { begin(); return; }
  Object.assign(gear, { picked: true, freed: true, axe: true, steel: true, bow: true, trip: 3, bolts: 12, rod: true, shovel: true, lantern: true, stew: 2, med: 2 }); bag.stone = 3; kit.bench = { cart: true }; kit.chest = { cart: true }; cart.load.wood = 20; cart.load.cloth = 6; cart.load.vine = 6; cart.load.oil = 3; begin();
  if (id === 'camp1' || id === 'camp2') { unhitch(); for (const f of rushers()) { f.hp = 0; f.gone = true; } const c = CAMPS[id === 'camp1' ? 0 : 1]; hero.x = c.x + (id === 'camp1' ? -60 : 70); hero.y = c.y + 40; if (id === 'camp2') { cart.found = true; kit.bench = { cart: true }; kit.chest = { cart: true }; } }
  else { toForest(); const at = { den: 4420, farm: 5500, outback: 6560, river: 8100 }[id]; if (at) { const P = [...ROAD2, ...ROAD3, ...ROAD4], i = P.findIndex(p => p[0] >= at), a = P[i - 4], b = P[i]; let c = [a[0], a[1], Math.atan2((b[1] - a[1]) / CAM_Y, b[0] - a[0])]; if (id === 'river') c = CAMPS[2].cartAt; Object.assign(cart, { x: c[0], y: c[1], th: c[2] }); hero.x = c[0] + Math.cos(c[2]) * 96 + 10; hero.y = c[1] + Math.sin(c[2]) * 96 * CAM_Y + 30; } }
  spawn = [hero.x, hero.y]; hero.vx = hero.vy = 0; furnish(); aimX = camX = hero.x; aimY = camY = hero.y;
}
{ const box = $('lvls'); for (const [id, name] of SECTIONS) { const b = document.createElement('button'); b.textContent = name; tap(b, () => toSection(id)); box.append(b); } }
function packUp(k) { if (packWhy(k)) return; kit[k] = { cart: true }; furnish(); cart.pv += 0.9; cart.rv += 0.6; noise(cart.x, cart.y, 110); }
function raiseTent(c) {
  gear.tent = true; gear.tentAt = CAMPS.indexOf(c); furnish(); tentT = 0; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; dust.push({ x: c.tent[0] + Math.cos(a) * 34, y: c.tent[1] + Math.sin(a) * 24, vx: Math.cos(a) * 22, vy: Math.sin(a) * 14, t: 0, n: 2 }); }
  say('The tent is up. Sleep in it and you wake fully healed.', 6);
}
// ---------- saving ----------
// One save, kept on this device and, when the page can, with the player's account. It is written when a fire is first lit and each time he sleeps in a tent.
// Losing a life is written straight into it, so leaving the page never wins a life back.
const SAVE = 'last-cart-save'; let run = newRun(), nap = null, saved = null, store = null, storeAsked = false, writing = null, queued = null;
function newRun() { return Math.random().toString(36).slice(2); } // tells one journey from another
const readLocal = () => { try { return JSON.parse(localStorage.getItem(SAVE)); } catch { return null; } };
const valid = s => s && typeof s.at === 'number' && (s.game === null || s.game?.v === 23);
async function openStore() { // the newest save wins, wherever it was kept
  const local = readLocal(); if (valid(local)) saved = local;
  try {
    const c = window.claude; if (!c?.use) return; const [db, user] = await Promise.all([c.use('db'), c.use('user')]); const id = await user?.id(); if (!db || !id) return;
    const doc = db.collection('data/users/' + id).doc('save'), s = await doc.get(); store = doc;
    if (s.exists) { const d = s.data(), far = { at: d.at, game: d.game ? JSON.parse(d.game) : null }; if (!begun && valid(far) && (!saved || far.at > saved.at)) saved = far; }
  } catch (e) { console.warn('save store', e); }
}
async function write(s) { // true once at least one place really has it
  let ok = false; try { localStorage.setItem(SAVE, JSON.stringify(s)); ok = true; } catch {}
  if (store) { queued = s; writing ??= (async () => { let good = true; while (queued) { const q = queued; queued = null; try { await store.set({ at: q.at, game: q.game ? JSON.stringify(q.game) : '' }); good = true; } catch (e) { console.warn('save', e); good = false; } } writing = null; return good; })(); ok = await writing || ok; }
  return ok;
}
async function saveGame(done) {
  const g = JSON.parse(JSON.stringify(snap())); g.cart[3] = false; g.playing = false; saved = { at: Date.now(), game: g }; const ok = await write(saved); say(ok ? done : 'Your journey could not be saved. It will be lost if you close the page.', 5.5); return ok;
}
function saveLives() { if (saved?.game?.run !== run) return; if (hero.lives <= 0) saved = { at: Date.now(), game: null }; else saved = { at: Date.now(), game: { ...saved.game, lives: hero.lives } }; write(saved); }
function sleep(c) { if (cart.held) return; nap = { t: 0, c, done: false }; hero.crouch = hero.crawl = false; hero.charge = -1; hero.vx = hero.vy = 0; hero.armed = 0; faceTo(c.tent[0] - hero.x, c.tent[1] - hero.y); $('hint').textContent = ''; }
$('rest').onpointerdown = () => { restPressed = true; }; let restPressed = false;
$('rest').onclick = e => { const c = menu && campNow(), ok = restPressed || e.detail === 0; restPressed = false; if (!c || !byFire(c) || job || !ok) return; closeMenu(); nap = { t: 0, c, done: false, fire: true }; hero.vx = hero.vy = 0; hero.crouch = hero.crawl = false; $('hint').textContent = ''; };
function napTick(dt) { // the screen closes, the night passes, and he is standing outside again
  if (!nap) return; nap.t += dt; if (!nap.done && nap.t > 0.9) {
    nap.done = true; if (nap.go !== undefined) { travelTo(nap.go); return; } if (nap.travel) { nap.travel === 'forest' ? toForest() : nap.travel === 'sand' ? toSand() : nap.travel === 'end' ? show('The road goes on', 'This is as far as the journey goes for now. Thank you for playing.', 'Start again', () => { restore(JSON.parse(fresh)); said = {}; begin(); }) : toCamp(); return; } if (nap.to) { [hero.x, hero.y] = nap.to; hero.enter = null; hero.crouch = hero.crawl = false; hero.press = -1; hero.want = hero.turn = hero.dir = Math.PI / 2; hero.vx = hero.vy = 0; aimX = camX = hero.x; aimY = camY = hero.y; if (inCave(hero)) once('cave', 'It is black down here. Follow the pale mushrooms.', 5); return; } lastCamp = CAMPS.indexOf(nap.c); if (nap.fire) { saveGame('You rested by the fire. Your journey is saved.'); return; } hero.hp = 100; hero.x = nap.c.tent[0] - 8; hero.y = nap.c.tent[1] + 50; const [ox, oy] = pushOut(hero.x, hero.y, hero.r + 2); hero.x += ox; hero.y += oy; hero.want = hero.turn = Math.PI / 2; aimX = camX = hero.x; aimY = camY = hero.y;
    for (const f of FOES) if (alive(f)) { const hp = f.hp; wakeFoe(f); f.hp = hp; f.x = f.hx; f.y = f.hy; } saveGame('You slept well. Your wounds are healed, and your journey is saved.');
  } if (nap.t > 2.2) nap = null;
}
const napDark = () => !nap ? 0 : clamp(nap.t < 0.9 ? nap.t / 0.7 : (2.2 - nap.t) / 0.8, 0, nap.fire ? 0.7 : 1);
function eat() { if (!playing || scene || menu || nap || hero.down) return; const u = using(), k = u === 'med' ? 'med' : u === 'stew' ? 'stew' : gear.stew ? 'stew' : 'med'; if (!gear[k]) return;
  if (k === 'stew') { if (gear.fed > 0 && hero.hp >= 100) { say('You are fed and whole. Save it.', 2.5); return; } gear.stew--; gear.fed = 60; hero.hp = Math.min(100, hero.hp + 60); say('Warm food. Your wounds ease, and you feel stronger.'); } else { if (hero.hp >= 100) { say('You are not hurt.', 2); return; } gear.med--; hero.hp = Math.min(100, hero.hp + 60); say('You bind your wounds.'); } }
$('eat').addEventListener('click', eat);
const icon = k => { const c = document.createElement('canvas'), p = (pic.item[k] || pic.item[{ grill: 'fish', roast: 'meat', pitch: 'tent', bandage: 'med', mask: 'skull', berries: 'berry' }[k]] || pic.item.wood).cv; c.width = p.width; c.height = p.height; c.getContext('2d').drawImage(p, 0, 0); return c; };
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
// ---------- the menu ----------
// one full screen for everything: things, crafting, the cart, and what the buttons do. The world waits while it is open.
const TABS = [['items', 'Items'], ['craft', 'Craft'], ['cart', 'Cart'], ['travel', 'Travel'], ['help', 'Buttons']];
function openMenu(tab = 'items') {
  if (!playing || scene || nap || busy > 0 || hero.down) return; menu = { tab }; picked = null; hero.aim = null; hero.charge = -1; crouchUp(); stick.id = null; stick.x = stick.y = 0; stick.far = false; stickEl.hidden = true; reversing = false; for (const k in keys) keys[k] = 0;
  $('menu').hidden = false; $('stage').classList.add('inmenu'); $('slots').hidden = true; slotSig = ''; drawMenu(); $('close').focus({ preventScroll: true });
}
function closeMenu() { if (!menu) return; menu = null; job = null; $('menu').hidden = true; $('stage').classList.remove('inmenu'); document.activeElement?.blur?.(); }
function drawMenu() {
  const { tab } = menu, body = $('body'), top = body.scrollTop, c = campNow();
  if (tab === 'kit') { $('tabs').replaceChildren(el('b', '', 'On the stand')); $('rest').hidden = true; $('bar').hidden = false; body.className = 'kit'; body.replaceChildren(); if (menu.kit !== undefined) drawKit(body); return; }
  if (tab === 'start') { $('tabs').replaceChildren(el('b', '', 'Take three things')); $('rest').hidden = true; $('bar').hidden = false; body.className = 'start'; body.replaceChildren(); drawStart(body); return; } $('tabs').replaceChildren(...TABS.filter(t => t[0] !== 'travel' || byFire(c)).map(([id, name]) => { const b = el('button', id === tab ? 'on' : '', name); b.dataset.tab = id; b.setAttribute('aria-pressed', id === tab); tap(b, () => { if (job) return; menu.tab = id; picked = null; drawMenu(); body.scrollTop = 0; }); return b; }));
  $('rest').hidden = !byFire(c); $('bar').hidden = tab !== 'items'; body.className = tab; body.replaceChildren(); ({ items: drawItems, craft: drawCraft, cart: drawCartTab, travel: drawTravel, help: drawHelp })[tab](body, c); body.scrollTop = top;
}
const note = t => el('p', 'note', t);
// items: tap one, choose how many, tap where it goes
const PLACES = { bag: { name: 'Bag', to: 'To bag', box: () => bag, room: k => bagRoom(k), max: () => gear.bagMax, used: () => slots(bag), near: () => true },
  cart: { name: 'Cart', to: 'To cart', box: () => cart.load, room: cartRoom, max: cartMax, used: laden, near: () => nearCart(), far: () => cart.dead ? 'You have no cart.' : 'Walk up to the cart to reach what is on it.' },
  chest: { name: 'Chest', to: 'To chest', box: () => kit.box, room: () => BOX_MAX - count(kit.box), max: () => BOX_MAX, near: chestNear, far: () => kit.chest ? 'Walk up to the chest to open it.' : 'Make a storage chest at a workbench.' } };
let amount = 1;
function drawItems(body) {
  for (const id in PLACES) {
    const p = PLACES[id], near = p.near(), col = el('section', near ? '' : 'far'), head = el('h3', '', p.name), box = p.box(), tiles = el('div', 'tiles'); if (id !== 'chest' || kit.chest) head.append(el('small', '', `${(p.used || (() => count(box)))()}/${p.max()}`)); col.append(head);
    for (const k of KINDS) if (box[k] && !(id === 'cart' && cart.dead)) { const b = el('button', 'tile' + (picked?.from === id && picked.k === k ? ' on' : '')); b.dataset.i = `${id}-${k}`; b.disabled = !near; b.append(icon(k), el('b', '', String(box[k])), el('span', '', WORD[k][box[k] > 1 ? 1 : 0])); tap(b, () => { picked = { from: id, k }; amount = Math.min(amount, PLACES[id].box()[k]) || 1; drawMenu(); }); tiles.append(b); }
    if (id === 'cart' && !cart.dead) for (const k in BIG) if (kit[k]?.cart) { const t = el('div', 'tile big'); t.append(icon(k), el('b', '', String(BIG[k].space)), el('span', '', BIG[k].name)); tiles.append(t); }
    if (tiles.children.length) col.append(tiles); if (!near) col.append(note(p.far())); else if (!tiles.children.length) col.append(note('Empty.')); body.append(col);
  }
  if (gear.rod) { const col = el('section', ''), tiles = el('div', 'tiles'); col.append(el('h3', '', 'On the rod')); LURES.forEach(([k, name, pct], i) => { const b = el('button', 'tile' + ((gear.lure || 0) === i ? ' on' : '')); b.dataset.i = 'lure-' + k; b.disabled = !lureHas(i); b.append(icon(k), el('b', '', Math.round(pct * 100) + '%'), el('span', '', lureHas(i) ? name : i === 1 ? 'Craft it' : 'Fish it up')); tap(b, () => { gear.lure = i; drawMenu(); }); tiles.append(b); }); col.append(tiles); body.append(col); }
  const bar = $('bar'); bar.replaceChildren(); const btn = (t, d, fn, off, on) => { const b = el('button', 'make' + (on ? ' on' : ''), t); b.dataset.go = d; b.disabled = !!off; tap(b, fn); return b; };
  if (picked && !PLACES[picked.from].box()[picked.k]) picked = null;
  if (!picked) { const n = count(bag); bar.append(note(n || (nearCart() && count(cart.load)) ? 'Tap something to move it or drop it.' : 'Nothing to move here.')); if (n && nearCart()) bar.append(btn('Whole bag to cart', 'load', () => { for (const k of KINDS) shift2('bag', 'cart', k, bag[k]); drawMenu(); }, cartRoom() < 1)); return; }
  const { from, k } = picked, n = PLACES[from].box()[k]; amount = Math.min(amount, n); bar.append(icon(k), el('span', 'what', `${amount} of ${n} ${WORD[k][n > 1 ? 1 : 0]}`)); const amt = el('div', 'amt'); for (const a of new Set([1, 5, n])) if (a === n ? n > 1 : a < n) amt.append(btn(a === n ? 'All' : String(a), 'n' + (a === n ? 'all' : a), () => { amount = a; drawMenu(); }, false, amount === a)); bar.append(amt);
  for (const id in PLACES) if (id !== from && PLACES[id].near() && (id !== 'chest' || kit.chest)) bar.append(btn(PLACES[id].to, id, () => { shift2(from, id, k, amount); drawMenu(); }, PLACES[id].room(k) < 1)); bar.append(btn('Drop', 'drop', () => { putDown(from, k, amount); }));
}
// his ready-made kits, one to a stand in the house: clothes, three things, and one habit of mind
const KITS = [{ id: 'angler', name: 'The Angler', look: 'angler', blurb: 'His own green cloak over a waxed fishing vest: four pockets, a patch of lures, and a dark maroon scarf. Garrett wore it for long quiet evenings by the water. The evenings have teeth now, but the vest still fits.',
  gear: [['club', 'Great stick', 'A stout stick with a heavy end. One full swing lays a walker out cold. With nylon thread it would make a second rod.'], ['bait', 'Bait can', 'Fat worms for the sack man, crickets for the pale one. Throw it and off they go to look. The worms were not consulted.'], ['rod', 'Fishing rod', 'For fish, mostly. Cast the hook at something on land and pull: it comes away with a piece of them. Nobody said angling was kind.']],
  perk: ['Declines good luck', 'He does not believe in luck, so he checks every pocket twice. Searching turns up rare things far more often.'],
  on: () => { gear.club = true; gear.bait = 6; gear.rod = true; gear.lucky = true; gear.pri = 'rod'; gear.sec = 'club'; gear.slot = 'club'; }, off: () => { gear.club = false; gear.bait = 0; gear.rod = !!(gear.kit || []).includes('rod'); gear.lucky = false; } },
  { id: 'rust', name: 'The Craftsman', look: 'rust', blurb: 'Rust-brown canvas with burn holes in both cuffs. This is Garrett when a problem needs a fuse, a spring or a bad idea. The eyebrows grew back.',
  gear: [['axe', 'Steel axe', 'A proper axe with a steel head. Fells trees, and settles most arguments on the first swing.'], ['wire', 'Wire and rope', 'A coil of each. Four lengths of cord for lines, snares and whatever else needs tying to something it should not be tied to.'], ['stock', 'Rifle stock', 'The rifle is long gone. The stock is waiting for a bough and a cord to become a crossbow at the workbench.']],
  perk: ['Makes do', 'Nothing is wasted on his bench. Weapons, explosives and traps take less material to build.'],
  on: () => { gear.was = { axe: gear.axe, steel: gear.steel, stock: gear.stock }; gear.axe = true; gear.steel = true; gear.stock = true; gear.thrift = true; if (!gear.cord) { bag.vine += 4; gear.cord = true; } gear.pri = 'axe'; }, off: () => { const w = gear.was || {}; const own = k => (gear.kit || []).includes(k); gear.axe = !!w.axe || own('axe'); gear.steel = !!w.steel || own('axe'); gear.stock = !!w.stock || own('stock') || gear.xbow; gear.thrift = false; if (bag.vine >= 4) { bag.vine -= 4; gear.cord = false; } gear.was = null; } },
  { id: 'stealth', name: 'The Shadow', look: 'stealth', blurb: 'Wool dyed nearly black, nothing that rattles, nothing that shines. Garrett made it for the nights he did not want to be asked where he was going. He carries almost nothing in it, and that is the point.',
  gear: [['stone', 'Four stones', 'To throw where you are not. Something to make them look the other way is the only weapon this outfit carries.']],
  perk: ['Felt-bound boots', 'Soles wrapped in felt. Running makes no more sound than walking: nothing hears him run past.'],
  on: () => { gear.soft = true; bag.stone = (bag.stone || 0) + 4; gear.slot = 'stone'; }, off: () => { gear.soft = false; bag.stone = Math.max(0, (bag.stone || 0) - 4); } }];
// the tinkerer's habit: every part of a weapon, explosive or trap that takes two or more takes one less, and a recipe of single parts drops its last one
const tentBlock = c => !c.tent ? 'No room for it at this camp.' : !cart.dead && Math.hypot(cart.x - c.tent[0], cart.y - c.tent[1]) < 72 ? 'The cart is standing in the way.' : ['bench', 'chest'].some(k => kit[k] && !kit[k].cart && G2(kit[k].x - c.tent[0], kit[k].y - c.tent[1]) < 56) ? 'Something is standing in the way.' : '';
const THRIFT = ['axe', 'sharp', 'trip', 'flask', 'xbow', 'bolts'], costOf = r => { if (!gear.thrift || !THRIFT.includes(r.id)) return r.cost; const e = Object.entries(r.cost), big = e.some(([, n]) => n > 1); return Object.fromEntries(big ? e.map(([k, n]) => [k, n > 1 ? n - 1 : n]) : e.length > 1 ? e.slice(0, -1) : e); };
function wearKit(i) { const K = KITS[i]; if (!K) return; const old = KITS.find(k => k && k.id === gear.kitId); if (old) { old.off(); gear.kitId = null; gear.look = undefined; } if (old !== K) { gear.kitId = K.id; gear.look = K.look; K.on(); } slotSig = ''; }
function drawKit(body) { const K = KITS[menu.kit], bar = $('bar'); if (!K) { body.append(el('p', 'note', 'A bare stand. Whatever Garrett meant to hang here, he never got round to it. There is a lot of that going about.')); bar.replaceChildren(note('Nothing to take.')); return; }
  const on = gear.kitId === K.id, src = dummy(K.look), pc = document.createElement('canvas'), info = el('div', 'kitinfo'), rows = el('div', 'kitrows'); pc.className = 'kitpic'; pc.width = 60; pc.height = 84; pc.getContext('2d').drawImage(src.cv, src.ox - 30, src.oy - 74, 60, 84, 0, 0, 60, 84);
  info.append(el('h2', '', K.name), el('p', '', K.blurb)); for (const [id, name, text] of K.gear) { const row = el('div', 'recipe'), mid = el('div', 'mid'); mid.append(el('h4', '', name), el('p', '', text)); row.append(icon(id), mid); rows.append(row); }
  { const row = el('div', 'recipe perk'), mid = el('div', 'mid'); mid.append(el('h4', '', 'Habit: ' + K.perk[0]), el('p', '', K.perk[1])); row.append(mid); rows.append(row); } info.append(rows); body.append(pc, info);
  const b = el('button', 'make', on ? 'Hang it back' : 'Wear this kit'); tap(b, () => { wearKit(menu.kit); closeMenu(); say(on ? 'Back on its stand.' : K.name + '. It still fits.', 3); }); bar.replaceChildren(note(on ? 'You are wearing this.' : 'Clothes, gear and habit, all at once.'), b); }
// the chest at home: ten things, and he can carry three of them out
const KIT = [['axe', 'Axe', 'Hits harder, and fells trees.'], ['med', 'Bandages', 'Heal your wounds, twice.'], ['food', 'Food', 'Three meals. Each heals you and quickens you.'], ['lantern', 'Hand lantern', 'A small light of your own in the dark.'], ['pouch', 'Pouch of stones', 'Five stones to throw.'], ['tools', 'Tools', 'A workbench costs half as much.'], ['pot', 'Cooking pot', 'Stew takes 2 mushrooms instead of 3.'], ['stock', 'Rifle stock', 'No barrel, no lock. A workbench turns it into a crossbow.'], ['shovel', 'Shovel', 'Dig where the earth has been turned.'], ['rod', 'Fishing rod', 'Fish where the water lies still.'], ['trap', 'Trap kit', 'No use in this test yet.'], ['rope', 'Rope', 'No use in this test yet.']];
function drawStart(body) {
  const g = el('div', 'grid'); for (const [id, name, text] of KIT) { const on = chosen.includes(id), b = el('button', 'recipe pickme' + (on ? ' on' : '')), mid = el('div', 'mid'); b.dataset.k = id; b.setAttribute('aria-pressed', on); mid.append(el('h4', '', name), el('p', '', text)); b.append(icon(id), mid); tap(b, () => { if (on) chosen = chosen.filter(k => k !== id); else if (chosen.length < 3) chosen.push(id); drawMenu(); }); g.append(b); } body.append(g);
  const bar = $('bar'), b = el('button', 'make', 'Take these'); bar.replaceChildren(note(chosen.length < 3 ? `Choose ${3 - chosen.length} more. You cannot come back for the rest.` : 'That is all you can carry.')); b.dataset.go = 'take'; b.disabled = chosen.length !== 3; tap(b, () => { takeKit(chosen); closeMenu(); }); bar.append(b);
}
function takeKit(ids) { gear.picked = true; gear.kit = [...ids]; for (const id of ids) ({ axe: () => { gear.axe = true; gear.steel = true; }, med: () => { gear.med = 2; }, food: () => { gear.stew += 3; }, lantern: () => { gear.lantern = true; }, pouch: () => { bag.stone += 5; }, tools: () => { gear.tools = true; }, pot: () => { gear.pot = true; }, shovel: () => { gear.shovel = true; }, rod: () => { gear.rod = true; }, stock: () => { gear.stock = true; } })[id]?.(); tune(); say('Ready. Out the back door: the horse and cart are waiting.', 5); }
const tune = () => { RECIPES.find(r => r.id === 'stew').cost = { mushroom: gear.pot ? 2 : 3 }; RECIPES.find(r => r.id === 'bench').cost = gear.tools ? { wood: 4, stone: 1 } : { wood: 8, stone: 2 }; };
function shift2(from, to, k, n) { const a = PLACES[from], b = PLACES[to]; n = Math.min(n, a.box()[k], b.room(k)); if (n < 1 || !a.near() || !b.near()) return; a.box()[k] -= n; b.box()[k] += n; if (from === 'cart' || to === 'cart') { cart.pv += 0.3; cart.rv += 0.2; } noise(hero.x, hero.y, 50); }
// ---------- putting things down ----------
// everything taken off the cart or out of the bag lies on the ground in piles of up to five, and can be picked up and moved again
const PILE = 5;
function layPiles(kind, n, fromCart) {
  const src = fromCart ? cart : hero, co = Math.cos(cart.th), si = Math.sin(cart.th), spots = [];
  if (fromCart) { for (const v of [46, 64, 82]) for (const s of [-1, 1]) for (let u = -40; u <= 40; u += 20) spots.push([u, v * s]); for (const u of [-66, -86]) for (const v of [-24, 0, 24]) spots.push([u, v]); }
  else for (const d of [26, 44]) for (let i = 0; i < 10; i++) spots.push([Math.cos(i / 10 * TAU) * d, Math.sin(i / 10 * TAU) * d]);
  const at = spots.map(([u, v]) => fromCart ? [cart.x + u * co - v * si, cart.y + (u * si + v * co) * CAM_Y] : [hero.x + u, hero.y + v * CAM_Y]).filter(([x, y]) => { const [ox, oy] = pushOut(x, y, 8); return Math.hypot(ox, oy) < 1; });
  while (n > 0) {
    let r = RES.find(r => r.kind === 'drop' && r.items[0] === kind && r.items.length < PILE && G2(r.x - src.x, r.y - src.y) < 95);
    if (!r) { let best = -1e9, p = [hero.x, hero.y + 6]; for (const q of at) { let m = 22; for (const o of RES) if (o.items.length) m = Math.min(m, G2(o.x - q[0], o.y - q[1])); const b = { x: q[0], y: q[1], r: 6 }; clearCart(b); if (Math.hypot(b.x - q[0], b.y - q[1]) > 1) continue; const v = m * 4 - G2(q[0] - hero.x, q[1] - hero.y) * 0.25; if (v > best) { best = v; p = q; } } r = { id: RES.length, kind: 'drop', x: p[0], y: p[1], items: [], search: false, shake: 0 }; RES.push(r); }
    const k = Math.min(n, PILE - r.items.length); n -= k; for (let i = 0; i < k; i++) { r.items.push(kind); pops.push({ kind, x: src.x, y: src.y - 18, tx: r.x, ty: r.y, t: -0.05 * i }); }
  }
}
function putDown(from, k, n) { const p = PLACES[from], box = p.box(); n = Math.min(n, box[k]); if (n < 1 || !menu || !p.near()) return; box[k] -= n; layPiles(k, n, from === 'cart' || (from === 'chest' && !!kit.chest?.cart)); noise(hero.x, hero.y, 60); if (from === 'cart') { cart.pv -= 0.3; cart.rv += 0.25; } drawMenu(); }
// a press counts only if it both began and ended on the button, so the tap that opened a panel never presses something in it
function tap(b, fn) { let on = false; b.onpointerdown = () => { on = true; }; b.onclick = e => { const ok = on || e.detail === 0; on = false; if (ok) fn(); }; }
function recipeRow(r, c) {
  const row = el('div', 'recipe'), mid = el('div', 'mid'), cost = el('div', 'cost'), own = r.owned?.(), stop = own ? '' : whyNot(r), ok = !own && !stop && Object.entries(costOf(r)).every(([k, n]) => have(k, c) >= n);
  mid.append(el('h4', '', r.name + (r.have?.() ? ` (${r.have()} ${r.unit || 'ready'})` : '')), el('p', '', r.text)); if (stop && c && (r.at === 'fire' || benchAt(c))) mid.append(el('p', 'stop', stop));
  if (!own) for (const [k, n] of Object.entries(costOf(r))) { const h = have(k, c), s = el('span', h >= n ? '' : 'short'); s.append(icon(k), `${h}/${n}`); s.setAttribute('aria-label', `${WORD[k][1]}: have ${h}, need ${n}`); cost.append(s); }
  if (!own) mid.append(cost); row.append(icon(r.id), mid); if (own) { row.classList.add('own'); row.append(el('span', 'done', 'Done')); return row; }
  const b = el('button', 'make', 'Make'); b.disabled = !ok; b.dataset.id = r.id; b.setAttribute('aria-label', 'Make ' + r.name); tap(b, () => { if (job || !menu) return; job = { r, t: 0, b, n: 1 }; b.classList.add('working'); }); row.append(b);
  if (r.many) { const m = el('button', 'make', '×5'); m.disabled = !ok; m.dataset.many = r.id; m.setAttribute('aria-label', 'Make five ' + r.name); tap(m, () => { if (job || !menu) return; job = { r, t: 0, b, n: 5 }; b.classList.add('working'); }); const two = el('div', 'two'); two.append(b, m); row.append(two); } return row;
}
// the bench or the chest: lift it onto the cart, or set it down where he stands
function bigRow(k) {
  const row = el('div', 'recipe'), mid = el('div', 'mid'), on = kit[k].cart; if (!on) { mid.append(el('h4', '', BIG[k].name), el('p', '', kit[k].held ? 'In your arms. Take it to the cart and press Load.' : `Walk up to it and press Pick up, then carry it to the cart. It takes ${BIG[k].space} spaces.`)); row.append(icon(k), mid); return row; }
  const why = on ? (cart.dead ? '' : nearCart() ? (clearSpot(k, hero) ? '' : 'No clear ground here to set it down.') : 'Walk up to the cart to take it off.') : packWhy(k);
  mid.append(el('h4', '', BIG[k].name), el('p', '', on ? 'Riding on the cart.' : `Takes ${BIG[k].space} spaces on the cart.`)); if (why) mid.append(el('p', 'stop', why)); const b = el('button', 'make', on ? 'Set down' : 'Put on cart'); b.dataset.big = k; b.disabled = !!why;
  tap(b, () => { if (job) return; if (on) { closeMenu(); if (setDown(k)) say(k === 'bench' && !campNow() ? 'The workbench can be used at a camp with a lit fire.' : `The ${BIG[k].name.toLowerCase()} is set down.`, 3); } else { packUp(k); drawMenu(); } }); row.append(icon(k), mid, b); return row;
}
function drawCraft(body, c) {
  const list = f => { const d = el('div', 'grid'); d.append(...RECIPES.filter(r => (!r.cart || (r.id === 'newcart' && cart.dead)) && f(r)).sort((a, b) => (b.id === 'newcart') - (a.id === 'newcart')).map(r => recipeRow(r, c))); return d; };
  body.append(note(!c ? 'You can make things at a camp with a lit fire. Here you can see what they need.' : 'Uses your bag' + (cartHere(c) ? ', the cart' : '') + (chestUse(c) ? ', the chest' : '') + '.' + (cartHere(c) || cart.dead ? '' : ' Bring the cart to the camp to use its load too.')));
  body.append(el('h3', '', 'At the fire'), list(r => r.at === 'fire' && r.id !== 'bench' && (!r.show || r.show()))); if (!kit.bench) { const d = list(r => r.id === 'bench'); body.append(d); } body.append(el('h3', '', 'At the workbench')); if (kit.bench) { const d = el('div', 'grid'); d.append(bigRow('bench')); body.append(d); } if (c && !benchAt(c)) body.append(note(kit.bench ? 'Set the workbench down at this camp to use it.' : 'Build a workbench first.')); body.append(list(r => r.at === 'bench'));
}
function drawCartTab(body, c) {
  if (!cart.dead) {
    const top = el('div', 'cartbox'), cv = document.createElement('canvas'), info = el('div', 'mid'); cv.width = 150; cv.height = 116; cv.id = 'cartpic'; info.append(el('h4', '', cart.broke ? 'A wheel is broken' : cart.crack ? 'A wheel is cracked' : cart.hp < 35 ? 'Badly damaged' : cart.hp < 100 ? 'Damaged' : 'In good shape'), el('p', '', `Condition ${Math.ceil(cart.hp)} of 100`), el('p', '', `Load ${laden()} of ${cartMax()}`)); top.append(cv, info); body.append(top); cartPic();
  } else body.append(note('Your cart was destroyed. You can build a new one at a workbench, at a camp with a lit fire.'));
  const big = Object.keys(BIG).filter(k => kit[k]), d = el('div', 'grid'), u = el('div', 'grid'); if (big.length) { d.append(...big.map(bigRow)); body.append(el('h3', '', 'Bring along'), d); } u.append(...RECIPES.filter(r => r.cart && (!r.show || r.show())).map(r => recipeRow(r, c))); body.append(el('h3', '', cart.dead ? 'Build' : 'Improve the cart')); if (!cart.dead && !benchAt(c)) body.append(note('Needs a workbench at a camp with a lit fire.')); body.append(u);
}
function cartPic() { const cv = $('cartpic'); if (!cv) return; const x = cv.getContext('2d'); x.clearRect(0, 0, 150, 116); x.drawImage(cartR.show().cv, -15, -30); }
// something is after him: chasing, striking, reeling from a blow it knows the source of, or a wolf standing guard over him
const onHisTrail = () => FOES.some(f => alive(f) && ranged(f, hero) < 700 && (f.state === 'chase' || f.state === 'attack' || (f.state === 'stagger' && !f.unseen) || (f.state === 'look' && f.guard)));
function drawTravel(body, c) {
  const here = CAMPS.indexOf(c), cartOk = !cart.dead && cart.found && G2(cart.x - c.x, cart.y - c.y) < TRAVEL_R, lit = CAMPS.filter(k => k.lit).length, chased = onHisTrail();
  body.append(el('p', 'tnote' + (cartOk && lit > 1 && !chased ? '' : ' warn'), chased ? 'Something is hunting you. Lose it before you travel.' : !cartOk ? 'Bring the cart within eight metres of this fire to travel.' : lit < 2 ? 'Light another fire somewhere and you can travel between them.' : 'The fires you have lit remember you. The cart goes with you.'));
  const row = el('div', 'camps'); [0, 1, 3, 2].forEach(i => { const k = CAMPS[i], open = k.lit, b = el('button', 'camp' + (i === here ? ' here' : '') + (open ? '' : ' cold')); b.dataset.camp = i; b.disabled = !open || i === here || !cartOk || chased; const pic = campArt(i); b.append(pic, el('b', '', open ? CAMP_INFO[i][0] : 'Unlit fire'), el('span', '', i === here ? 'You are here' : open ? CAMP_INFO[i][1] : 'Light it to travel here')); tap(b, () => { if (job || !k.lit || i === here) return; if (onHisTrail()) { drawMenu(); return; } closeMenu(); nap = { t: 0, c: k, done: false, go: i }; hero.vx = hero.vy = 0; hero.crouch = hero.crawl = false; $('hint').textContent = ''; }); row.append(b); }); body.append(row);
}
function loose(keep) { /* whatever is in mid-air or half done is dropped when he is moved somewhere else: a set charge goes back in the bag */
  if (!keep) { gear.trip = (gear.trip || 0) + traps.length + (tripA ? 1 : 0); traps = []; tripA = null; BAITS = []; burns = []; }
  cellar = false; FLOCKS.forEach(flockHome); hook = null; fish = null; cross = null; rocks = []; busy = 0; busyRes = null; scene = null; reversing = false; gateHeld = false;
  Object.assign(hero, { aim: null, charge: -1, atk: null, next: 0, dodge: 0, dodgeWait: 0, jump: 0, jumpWait: 0, land: 0, air: 0, press: -1, toss: 0, kx: 0, ky: 0, vx: 0, vy: 0, hurt: 0, slide: null }); cart.holeT = 0; }
function travelTo(i) { const c = CAMPS[i]; stage = CAMP_STAGE[i]; esc.phase = 'done'; team = null; const [x, y, th] = c.cartAt; if (cart.dead) cart.held = false; else Object.assign(cart, { x, y, th, held: false, v: 0, om: 0, inHole: false, found: true }); hero.crouch = hero.crawl = false; /* a wreck stays where it broke */ hero.x = c.x + 34; hero.y = c.y + 30; hero.want = hero.turn = hero.dir = away(hero, c); loose();
  for (const f of FOES) if (alive(f) && (f.state === 'chase' || f.state === 'attack' || f.state === 'look' || f.state === 'lure')) { f.state = 'calm'; f.sus = 0; f.alert = 0; f.goal = null; f.x = f.hx; f.y = f.hy; }
  lastCamp = i; spawn = [hero.x, hero.y]; aimX = camX = hero.x; aimY = camY = hero.y; furnish(); for (let k = 0; k < 16; k++) spark(c, 1.4); saveGame(`${CAMP_INFO[i][0]}. Your journey is saved.`); }
// a small painting of each camp for the travel cards: drawn once, 128 x 72
const campPics = []; function campArt(i) { const out = document.createElement('canvas'); out.width = 128; out.height = 72; if (!campPics[i]) campPics[i] = paintCamp(i); out.getContext('2d').drawImage(campPics[i], 0, 0); return out; }
function paintCamp(i) {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 72; const c = cv.getContext('2d'), q = rng(900 + i * 17), P = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x | 0, y | 0, w, h); };
  const band = (y0, y1, cols) => { for (let y = y0; y < y1; y++) { const k = (y - y0) / (y1 - y0) * (cols.length - 1), a = Math.floor(k), fr = k - a; for (let x = 0; x < 128; x++) P(x, y, 1, 1, cols[Math.min(cols.length - 1, a + ((x * 7 + y * 13) % 8 / 8 < fr ? 1 : 0))]); } };
  const pine = (x, base, hgt, col, wid = 0.36) => { for (let j = 0; j < hgt; j++) { const w = Math.max(1, (j * wid + (j % 4) * 0.8) | 0); P(x - w, base - hgt + j, w * 2 + 1, 1, col); } P(x, base, 1, 2, col); };
  const round = (x, y, rx, ry, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); };
  const fire = (x, y) => { const gl = c.createRadialGradient(x, y - 2, 1, x, y - 2, 34); gl.addColorStop(0, 'rgba(255,190,96,0.5)'); gl.addColorStop(0.4, 'rgba(230,140,60,0.18)'); gl.addColorStop(1, 'rgba(230,140,60,0)'); c.fillStyle = gl; c.fillRect(x - 36, y - 38, 72, 72); for (const [dx, col] of [[-5, '#5b5e60'], [-3, '#74777a'], [3, '#6a6d70'], [5, '#55585a'], [-1, '#808385'], [1, '#63666a']]) P(x + dx, y + (Math.abs(dx) > 3 ? 0 : 1), 2, 2, col); P(x - 2, y - 3, 4, 3, '#d8642c'); P(x - 1, y - 6, 3, 4, '#f0a43c'); P(x, y - 8, 1, 3, '#ffd98a'); P(x - 2, y - 5, 1, 2, '#f0a43c'); P(x + 2, y - 4, 1, 1, '#ffd98a'); P(x + 3, y - 11, 1, 1, '#f0a43c'); P(x - 3, y - 14, 1, 1, '#d8642c'); };
  const tent = (x, y, w, hgt, tone) => { for (let j = 0; j < hgt; j++) { const half = (j / hgt * w) | 0; P(x - half, y - hgt + j, half, 1, tone[0]); P(x, y - hgt + j, half + 1, 1, tone[1]); } for (let j = 5; j < hgt; j++) P(x - (j > hgt - 3 ? 2 : 1), y - hgt + j, j > hgt - 6 ? 3 : 2, 1, '#14110e'); P(x, y - hgt - 2, 1, 3, '#3a2f22'); };
  const grass = (y0, y1, cols, n) => { for (let k = 0; k < n; k++) { const x = q() * 128, y = y0 + q() * (y1 - y0); P(x, y, 1, 2, cols[k % cols.length]); } };
  if (i === 0) { // the old camp: a torn tent and one fire, small under black pines
    band(0, 40, ['#141b20', '#1b252a', '#243033', '#2c3a3a']); for (let x = 0; x < 128; x += 5) pine(x + (q() * 3 | 0), 40 + (q() * 3 | 0), 16 + q() * 10, '#1a2428'); for (const x of [8, 22, 104, 118, 92]) pine(x, 47, 34 + q() * 8, '#10171a', 0.3); pine(-2, 52, 50, '#0b1012', 0.3); pine(127, 52, 48, '#0b1012', 0.3);
    band(40, 72, ['#27302a', '#2c342c', '#30362c', '#282c25']); round(64, 58, 40, 9, '#3a372e'); round(60, 59, 28, 6, '#423d32'); grass(44, 72, ['#3c4a38', '#465540', '#2a3328'], 90);
    tent(44, 57, 15, 17, ['#6f664f', '#8f8468']); P(38, 47, 2, 4, '#27221b'); P(49, 50, 3, 1, '#5d553f'); P(51, 44, 1, 5, '#14110e'); P(30, 56, 3, 1, '#4a3a2a'); P(57, 56, 4, 1, '#4a3a2a'); fire(74, 59); P(84, 60, 6, 2, '#4a3a2a'); P(85, 59, 5, 1, '#6e5a3e');
  } else if (i === 1) { // the hollow: great trunks, the tent, and the cart with its lamp
    band(0, 34, ['#0f1517', '#162023', '#1e2b2c']); for (let x = 0; x < 128; x += 6) pine(x + 2, 36, 14 + q() * 8, '#162022'); band(34, 72, ['#2a2f27', '#33352b', '#3a382d', '#2c2c25']); round(66, 56, 48, 12, '#454032'); round(62, 57, 30, 7, '#4f4838');
    for (const [x, w] of [[6, 13], [118, 15], [30, 7], [98, 8]]) { P(x - w / 2, 0, w, 50 - (w < 10 ? 8 : 0), '#1b1611'); P(x - w / 2 + 1, 0, 2, 50 - (w < 10 ? 8 : 0), '#2f271e'); P(x + w / 2 - 2, 0, 2, 48 - (w < 10 ? 8 : 0), '#120e0a'); if (w > 10) { P(x - w / 2 - 3, 46, w + 6, 3, '#1b1611'); P(x - w / 2 - 5, 49, w + 10, 2, '#1b1611'); } }
    for (let k = 0; k < 46; k++) round(q() * 128, q() * 13, 7 + q() * 7, 4 + q() * 3, ['#101816', '#16211c', '#1c2a22'][k % 3]);
    tent(40, 54, 14, 16, ['#5f5a48', '#807a60']); fire(62, 60);
    P(80, 46, 26, 10, '#3b2f22'); P(81, 45, 24, 9, '#7b6445'); P(82, 46, 22, 2, '#94805c'); for (const x of [87, 93, 99]) P(x, 45, 1, 9, '#5d4a33'); P(81, 45, 24, 1, '#a08a62'); P(106, 50, 12, 1, '#6e5a3e'); P(106, 53, 12, 1, '#5d4a33'); round(86, 57, 5, 5, '#2b2620'); round(86, 57, 3.4, 3.4, '#6e685c'); round(86, 57, 1.2, 1.2, '#2b2620'); round(101, 57, 5, 5, '#2b2620'); round(101, 57, 3.4, 3.4, '#6e685c'); round(101, 57, 1.2, 1.2, '#2b2620');
    { const gl = c.createRadialGradient(79, 49, 1, 79, 49, 16); gl.addColorStop(0, 'rgba(255,214,130,0.75)'); gl.addColorStop(1, 'rgba(255,190,96,0)'); c.fillStyle = gl; c.fillRect(62, 32, 34, 34); P(78, 47, 3, 4, '#ffe2a0'); P(78, 46, 3, 1, '#3a2f22'); P(79, 44, 1, 2, '#3a2f22'); } grass(46, 72, ['#3c4a38', '#465540'], 60);
  } else if (i === 2) { // the landing: the pier walking out into water with no far side, and what stands in it
    band(0, 22, ['#1a2228', '#25313a', '#34444c', '#4a5c60']); band(22, 26, ['#56696a', '#4a5d62']); band(26, 72, ['#3a4d56', '#2f414b', '#273741', '#1f2d37', '#182530']);
    for (let k = 0; k < 70; k++) { const y = 27 + q() * 44, w = 3 + q() * (y - 20) * 0.3; P(q() * 128, y, w, 1, y < 40 ? '#4a5f66' : k % 3 ? '#31434d' : '#3f535c'); }
    for (let x = 96; x < 128; x++) { const hgt = 3 + Math.sin(x * 0.4) * 1.5 + (x - 96) * 0.2; P(x, 24 - hgt, 1, hgt + 1, '#222c30'); } for (let x = 102; x < 128; x += 4) pine(x, 22 - (x - 96) * 0.2, 7 + q() * 5, '#1a2327', 0.3); // the bend, away up to the right
    c.fillStyle = '#343a2c'; c.beginPath(); c.moveTo(0, 46); c.quadraticCurveTo(22, 50, 30, 60); c.quadraticCurveTo(36, 68, 30, 72); c.lineTo(0, 72); c.fill(); c.fillStyle = '#4a4636'; c.beginPath(); c.moveTo(0, 50); c.quadraticCurveTo(17, 54, 25, 62); c.quadraticCurveTo(29, 69, 24, 72); c.lineTo(0, 72); c.fill();
    for (let k = 0; k < 20; k++) { const t = k / 19, x = 20 + t * 52, y = 60 - t * 19, w = 9 - t * 4; P(x + 2, y + 3, 4, w * 0.6 + 2, 'rgba(8,12,16,0.35)'); P(x, y - w / 2, 3, w, ['#6e685c', '#7c7567', '#625c52'][k % 3]); P(x, y - w / 2, 3, 1, '#8a8272'); if (k === 7 || k === 13) P(x, y - w / 2, 3, w, '#273741'); } // planks, two of them gone
    for (const t of [0.2, 0.5, 0.8, 1]) { const x = 20 + t * 52, y = 60 - t * 19, w = 9 - t * 4; P(x, y - w / 2 - 5 + t * 2, 2, 6 - t * 2, '#1c1b1a'); P(x, y + w / 2 - 1, 2, 7 - t * 3, '#1c1b1a'); P(x, y - w / 2 - 5 + t * 2, 1, 1, '#6e685c'); }
    { const x = 97, y = 50; P(x, y - 20, 2, 9, '#0d0f12'); round(x + 1, y - 21, 2.6, 2.2, '#0d0f12'); P(x + 3, y - 21, 9, 1, '#c9c2a8'); P(x + 3, y - 22, 5, 1, '#0d0f12'); P(x + 1, y - 22, 1, 1, '#e8c65a'); round(x - 3, y - 9, 6.5, 4.5, '#0d0f12'); P(x - 10, y - 9, 5, 3, '#0d0f12'); P(x - 2, y - 5, 1, 9, '#15181b'); P(x + 1, y - 5, 1, 9, '#15181b'); P(x - 5, y + 4, 9, 1, '#4a5f66'); P(x - 7, y + 6, 13, 1, '#3f535c'); } // one of the tall ones, waiting
    for (let k = 0; k < 16; k++) { const x = 2 + q() * 30, y = 50 + q() * 20, hgt = 5 + q() * 6; P(x, y - hgt, 1, hgt, ['#4c5840', '#5a6648', '#3f4a36'][k % 3]); if (k % 3 === 0) P(x, y - hgt - 2, 1, 3, '#4a3a2a'); } fire(12, 60);
  } else { // the farms: the house with one roof still whole, the barn behind, and the corn nobody cut
    band(0, 30, ['#20262a', '#2c3436', '#3c4442', '#50554c']); for (let x = 0; x < 128; x += 5) pine(x + 1, 31, 6 + q() * 5, '#232b2b', 0.4); band(30, 72, ['#4f4f3c', '#56533c', '#4c4a37', '#3f3f31', '#33352b']);
    for (let k = 0; k < 9; k++) { c.strokeStyle = k % 2 ? '#6a6344' : '#3f3d2e'; c.lineWidth = 1; c.beginPath(); c.moveTo(64 + (k - 4) * 3, 31); c.lineTo(64 + (k - 4) * 26, 72); c.stroke(); } // furrows running away to the trees
    P(84, 17, 34, 20, '#2a231c'); P(85, 18, 32, 19, '#3d332a'); for (let x = 86; x < 117; x += 4) P(x, 18, 1, 19, '#2f2720'); c.fillStyle = '#1d1814'; c.beginPath(); c.moveTo(81, 19); c.lineTo(101, 6); c.lineTo(121, 19); c.fill(); c.fillStyle = '#2b241d'; c.beginPath(); c.moveTo(84, 18); c.lineTo(101, 8); c.lineTo(101, 18); c.fill(); P(96, 25, 10, 12, '#14100d'); P(100, 12, 3, 4, '#14100d');
    P(30, 24, 40, 19, '#4a4234'); P(31, 25, 38, 18, '#6e6452'); P(31, 25, 38, 2, '#585040'); for (let y = 29; y < 43; y += 4) P(31, y, 38, 1, '#5f5646'); c.fillStyle = '#231d18'; c.beginPath(); c.moveTo(26, 26); c.lineTo(50, 9); c.lineTo(74, 26); c.fill(); c.fillStyle = '#352c24'; c.beginPath(); c.moveTo(30, 25); c.lineTo(50, 11); c.lineTo(50, 25); c.fill(); for (let k = 0; k < 6; k++) P(33 + k * 3, 23 - k * 2, 14 - k, 1, '#40362c'); P(58, 6, 4, 9, '#3a332c'); P(57, 5, 6, 2, '#4a4238'); P(59, 1, 1, 3, 'rgba(160,160,150,0.35)'); P(60, -1, 1, 3, 'rgba(160,160,150,0.2)');
    P(47, 32, 7, 11, '#1b1612'); P(48, 33, 5, 10, '#2b231c'); P(36, 30, 6, 6, '#1b1612'); P(37, 31, 4, 4, '#e8b45a'); P(39, 31, 1, 4, '#1b1612'); P(37, 33, 4, 1, '#1b1612'); P(59, 30, 6, 6, '#1b1612'); P(60, 31, 4, 4, '#262a2c'); { const gl = c.createRadialGradient(39, 33, 1, 39, 33, 12); gl.addColorStop(0, 'rgba(240,180,90,0.4)'); gl.addColorStop(1, 'rgba(240,180,90,0)'); c.fillStyle = gl; c.fillRect(26, 20, 26, 26); }
    for (let x = 0; x < 128; x += 9) { P(x + 2, 50 + (x % 2), 2, 9, '#2b241d'); P(x + 2, 50 + (x % 2), 1, 9, '#4a3f31'); } P(0, 52, 128, 1, '#3a3027'); P(0, 56, 128, 1, '#2f2720'); P(40, 52, 14, 1, '#4f4f3c'); P(40, 56, 14, 1, '#4c4a37');
    { const x = 14, y = 47; P(x, y - 20, 1, 21, '#2b241d'); P(x - 7, y - 15, 15, 1, '#2b241d'); P(x - 5, y - 15, 11, 7, '#5d553f'); P(x - 7, y - 14, 3, 4, '#5d553f'); P(x + 5, y - 14, 3, 4, '#5d553f'); round(x + 0.5, y - 18.5, 2.6, 2.6, '#8f8468'); P(x - 3, y - 22, 8, 1, '#2b241d'); P(x - 1, y - 24, 4, 2, '#2b241d'); P(x + 8, y - 16, 2, 1, '#0d0f12'); P(x + 9, y - 17, 2, 1, '#0d0f12'); }
    for (let k = 0; k < 120; k++) { const x = q() * 128, y = 60 + q() * 12, hgt = 4 + q() * 7; P(x, y - hgt, 1, hgt, ['#7c7448', '#6a6340', '#8f8554', '#57523a'][k % 4]); if (k % 5 === 0) P(x - 1, y - hgt, 2, 2, '#a3965c'); } fire(104, 62);
  }
  const vg = c.createRadialGradient(64, 36, 30, 64, 36, 84); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(4,6,8,0.6)'); c.fillStyle = vg; c.fillRect(0, 0, 128, 72); return cv;
}
function drawHelp(body) {
  body.append(note('Drag anywhere on the left to walk: a little for a slow step, all the way for a full walk. Hold Run to run.')); const d = el('div', 'grid keysgrid');
  for (const [id, g, name, text] of [['act', 'pick', 'Use', 'Changes with what you stand by: pick up, load, light a fire, work.'], ['cartb', 'pull', 'Pull', 'Take the cart handles, or let go.'], ['hitb', 'attack', 'Attack', 'Tap to strike. Hold for a heavy blow.'], ['dodge', 'dodge', 'Run', 'Hold to run. It is loud, and it tires you.'], ['jump', 'jump', 'Jump', 'A small hop: over a tripwire, over a dry twig.'], ['crouch', 'crouch', 'Crouch', 'Tap to sneak. Hold to crawl. Tap twice fast to dive and roll, without a sound. In tall grass you are hidden.'], ['toss', 'throw', 'Throw', 'With a stone in your bag. Tap, or hold and drag to aim.'], ['lamp', 'lamp', 'Lantern', 'Stand at the back of the cart.'], ['rev', 'back', 'Reverse', 'Hold to push the cart backwards.']]) { const row = el('div', 'recipe'), i = el('i', 'dot'), mid = el('div', 'mid'); i.style.setProperty('--c', COL[id]); i.append(glyph(g, COL[id])); mid.append(el('h4', '', name), el('p', '', text)); row.append(i, mid); d.append(row); }
  body.append(d);
  try { const l = JSON.parse(localStorage.getItem(OOPS) || '[]'); if (l.length) { body.append(el('h3', '', 'Something went wrong earlier')); const p = note('The game carried on, but please pass these lines on so it can be fixed:'); body.append(p); for (const t of l) { const q = el('p', 'stop', t); q.style.cssText = 'font-size:11px;user-select:text;word-break:break-word'; body.append(q); } } } catch {}
}
function craftTick(dt) {
  if (!job) return; job.t += dt / 0.7; job.b.style.setProperty('--p', Math.min(1, job.t)); if (job.t < 1) return;
  const { r, n } = job, c = campNow(); job = null; if (!c || whyNot(r) || r.owned?.() || !Object.entries(costOf(r)).every(([k, n]) => have(k, c) >= n)) { drawMenu(); return; }
  spend(costOf(r), c); for (let i = 0; i < 8; i++) spark(c, 1.2); r.make(c); if (menu) { drawMenu(); drawRig(); cartPic(); const nb = $('body').querySelector(`[data-id=${r.id}]:not(:disabled)`); (nb || $('close')).focus({ preventScroll: true }); if (n > 1 && nb) { job = { r, t: 0, b: nb, n: n - 1 }; nb.classList.add('working'); } }
}
tap($('close'), closeMenu); { const q = $('quit'); let sure = 0; tap(q, () => { if (performance.now() - sure > 4000) { sure = performance.now(); q.textContent = 'Sure? Tap again'; setTimeout(() => { q.textContent = 'Main menu'; }, 4000); return; } quitting = true; playing = false; try { localStorage.removeItem(RESUME); } catch {} location.reload(); }); } // back to the start screen: what was saved at a fire stays, the rest of this walk is given up
 $('menu').addEventListener('pointerdown', e => e.stopPropagation());
for (const [id, t] of [['bag', 'items'], ['load', 'cart'], ['menub', 'craft']]) { const b = $(id); tap(b, () => openMenu(t)); b.addEventListener('pointerdown', e => e.stopPropagation()); }

// ---------- sand: a small test area. Clean and open, only gentle rises and hollows ----------
const sandN = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); }, sandNz = (u, v) => { const i = Math.floor(u), j = Math.floor(v), f = u - i, h = v - j, a = sandN(i, j), b = sandN(i + 1, j), d = sandN(i, j + 1), e = sandN(i + 1, j + 1), sf = f * f * (3 - 2 * f), sh = h * h * (3 - 2 * h); return a + (b - a) * sf + (d - a) * sh + (a - b - d + e) * sf * sh; };
const sandH = (px, py) => sandNz(px / 90, py / 60) * 9 + sandNz(px / 31 + 7, py / 24) * 3.2 + sandNz(px / 11, py / 9 + 3) * 0.8;
let sandCv = null, sandCx = null;
const TESTPAL = [['#20231c', '#2a2e23', '#33382a', '#3c4230'], ['#4a4130', '#5b5038', '#6b5f42', '#7a6d4b'], ['#2b3226', '#364030', '#414d39', '#4c5a42'], ['#1c2c35', '#243844', '#2d4654', '#3b5562']].map(P => P.map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)))); /* forest floor, stubble field, wet bank, water */
function bakeSand() {
  const W = SAND_W, H = MAP_H, PAL = ['#3b3b3d', '#4d4c4b', '#615f5a', '#77746a', '#8b8778', '#9f9a86', '#b3ab92', '#c6bc9d', '#d6c9a6'].map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))), B4 = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  const HF = new Float32Array(W * H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) HF[j * W + i] = sandH(i, j); const hh = (i, j) => HF[clamp(j, 0, H - 1) * W + clamp(i, 0, W - 1)];
  sandCv = document.createElement('canvas'); sandCv.width = W; sandCv.height = H; sandCx = sandCv.getContext('2d'); const img = sandCx.createImageData(W, H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const gx = (hh(i + 1, j) - hh(i - 1, j)) / 2, gy = (hh(i, j + 1) - hh(i, j - 1)) / 2; let s = 0.6 - gx * 0.5 - gy * 0.3 + Math.sin(i * 0.55 + sandNz(i / 40, j / 14) * 11 + j * 0.22) * 0.03 * (0.3 + sandNz(i / 70, j / 50)) + (sandNz(i / 5, j / 5) - 0.5) * 0.05; s = Math.max(0.4, s) + (1 - j / H) * 0.04;
    let c = PAL[clamp(Math.round(clamp(s * 9, 0, 7.99) + (B4[j & 3][i & 3] / 16 - 0.5) * 0.9), 0, 8)]; const o = (j * W + i) * 4;
    { const zx = i + (sandNz(i / 27, j / 21) - 0.5) * 54 + (sandNz(i / 6, j / 6) - 0.5) * 10, di = B4[j & 3][i & 3] / 16 - 0.5, n1 = sandNz(i / 31 + 7, j / 26), n2 = sandNz(i / 7 + 3, j / 6);
      if (zx > 300) { const pw = wet(SAND_X + i, j) + (n2 - 0.5) * 3, P = pw > 0 ? TESTPAL[3] : zx > 800 ? TESTPAL[2] : zx > 560 ? TESTPAL[1] : TESTPAL[0], k = pw > 0 ? clamp(Math.round(3.6 - pw * 0.16 + di * 0.9), 0, 3) : clamp(Math.round(n1 * 2.6 + n2 * 1.3 + di * 0.9 - (pw > -5 ? 1 : 0)), 0, 3); c = P[k]; if (zx > 560 && zx <= 800 && pw <= 0 && (j + (i >> 4) * 5) % 13 < 2 && n2 > 0.35) c = TESTPAL[1][0]; } } img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
  }
  sandCx.putImageData(img, 0, 0); const q = rng(5); sandCx.fillStyle = 'rgba(214,201,166,.4)'; for (let k = 0; k < 500; k++) sandCx.fillRect(q() * 290 | 0, q() * H | 0, 2 + (q() * 5 | 0), 1);
  for (let k = 0; k < 900; k++) { const x = 318 + q() * 225 | 0, y = q() * H | 0; sandCx.fillStyle = ['#4a4a2c', '#5a4a2a', '#3a4428', '#6a5a34'][q() * 4 | 0]; sandCx.fillRect(x, y, 1 + (q() * 2 | 0), 1); } /* leaf litter */
  for (let k = 0; k < 260; k++) { const x = 820 + q() * 270 | 0, y = q() * H | 0, w0 = wet(SAND_X + x, y); if (w0 > -9 && w0 < 1) { sandCx.fillStyle = q() < 0.5 ? '#5c6b45' : '#74805a'; sandCx.fillRect(x, y - 4 - (q() * 4 | 0), 1, 5 + (q() * 4 | 0)); } } /* reeds round the pool */ // grains lying on the wind
}
// what is pressed into the sand stays there: a groove with a pale lip thrown up on each side
function sandMark(x0, y0, x1, y1, bx, by) { // bx, by: where the stretch before this one began, so its groove is not buried under the new lip
  if (!sandCx || x1 > SAND_X + 292) return; const line = (ax, ay, cx, cy) => { const n = Math.max(1, Math.ceil(Math.hypot(cx - ax, cy - ay))), P = []; for (let k = 0; k <= n; k++) P.push([Math.round(ax + (cx - ax) * k / n - SAND_X), Math.round(ay + (cy - ay) * k / n)]); return P; }, N = line(x0, y0, x1, y1), G = [...line(bx, by, x0, y0), ...N];
  sandCx.fillStyle = '#cfc4a4'; for (const [a, b] of N) sandCx.fillRect(a - 2, b - 2, 5, 6); sandCx.fillStyle = '#615f5a'; for (const [a, b] of G) sandCx.fillRect(a - 1, b - 1, 3, 4); sandCx.fillStyle = '#45433f'; for (const [a, b] of G) sandCx.fillRect(a - 1, b - 1, 3, 2);
}
const wheelsAt = () => [-1, 1].map(s => [cart.x - Math.sin(cart.th) * 24 * s, cart.y + Math.cos(cart.th) * 24 * s * CAM_Y]);
// the sand holds the wheels: always heavy, and heavier the more the cart carries
const sandDrag = full => !inSand(cart) || cart.x > SAND_X + 300 ? 1 : (cart.up.wheels ? 0.58 : 0.46) * (1 - 0.25 * full) * (1 + 0.2 * (cart.sandRun || 0)); // a long straight pull slowly gets it rolling: up to a fifth faster
function sandTick(dt) {
  if (!sandCv) bakeSand();
  if (!cart.dead) { const w = wheelsAt(), far = cart.ruts ? Math.hypot(w[0][0] - cart.ruts[0][0], w[0][1] - cart.ruts[0][1]) + Math.hypot(w[1][0] - cart.ruts[1][0], w[1][1] - cart.ruts[1][1]) : 99; if (far > 60) cart.ruts = cart.ruts0 = w; else if (far > 1.2) { w.forEach((p, i) => sandMark(...cart.ruts[i], ...p, ...cart.ruts0[i])); cart.ruts0 = cart.ruts; cart.ruts = w; }
    if (cart.held && Math.abs(cart.v) > 10 && Math.random() < dt * 16) { const p = w[Math.random() * 2 | 0]; dust.push({ x: p[0], y: p[1] + 2, vx: -Math.cos(cart.th) * cart.v * 0.3 + (Math.random() - 0.5) * 16, vy: -6 - Math.random() * 10, t: 0, n: 1 + (Math.random() * 2 | 0), c: '#b3ab92' }); } }
  once('sand', 'Sand. The wheels sink in and the cart drags like a dead weight. The more it carries, the worse.', 8);
  if (hero.x < SAND_X + 30) hero.x = SAND_X + 30;
}
function toSand() {
  if (!sandCv) bakeSand(); { const inHand = cart.held; loose(); cart.held = inHand; } stage = 3; esc.phase = 'done'; team = null; for (const f of rushers()) { f.hp = 0; f.gone = true; } lastCamp = -1; const held = cart.held && !cart.dead; Object.assign(cart, { x: SAND_X + 130, y: 470, th: 0, held, v: held ? cart.v : 0, om: 0, pitch: held ? 0 : -0.23, inHole: false, found: true, ruts: null }); reversing = false;
  hero.x = cart.x + 78; hero.y = cart.y + 8; hero.want = hero.turn = hero.dir = Math.PI; if (held) { [hero.x, hero.y] = hitch(); hero.slide = [0, 0]; hero.want = hero.turn = hero.dir = 0; } spawn = [hero.x, hero.y]; hero.vx = hero.vy = 0; hero.crouch = hero.crawl = false; RES.length = Math.min(RES.length, BASE_RES); rocks = []; furnish(); aimX = camX = hero.x; aimY = camY = hero.y;
  for (const f of FOES) if (f.test) { wakeFoe(f); f.hp = BEAST[f.kind]?.hp ?? 90; f.x = f.hx; f.y = f.hy; f.gone = false; if (f.sleepy) { f.state = 'sleep'; f.sleep = 1; f.wake = 0; f.dir = f.turn = f.want = f.post; } } for (const q of SNAPS) q.b = false; prints = []; RATTLES = [];
  say('The test ground: sand, woods, a field and a pool. Sound is on here.', 6);
}
// ---------- movement ----------
function faceTo(dx, dy) { hero.want = Math.atan2(dy / CAM_Y, dx); }
const D16 = TAU / 16, D32 = TAU / 32, // creatures turn through 16 drawn directions, he through 32
  ease = (dt, rate) => 1 - Math.exp(-dt * rate);
// how far a circle must move to be clear of trees, forest edge and solid things
const LOG = [-30, -20, -10, 0, 10, 20, 30]; // a log is long, so it is solid along its length
function freeSpot(x, y, r) { for (let d = 8; d < 420; d += 8) for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, X = x + Math.cos(a) * d, Y = y + Math.sin(a) * d * CAM_Y, [ox, oy] = pushOut(X, Y, r + 2); if (Math.hypot(ox, oy) < 0.5 && room(X, Y)[0] > -1e8 && !(stage < 3 && typeof wet === 'function' && wet(X, Y) > -2)) return [X, Y]; } return null; }
let cellarPic = null;
function drawCellar(cx, cy) { /* an empty store room under the floor: dressed stone, bare shelves, a ladder up to the hatch */
  if (!cellarPic) { const W = CEL.x1 - CEL.x0 + 28, Hh = CEL.y1 - CEL.y0 + 44, c = document.createElement('canvas'); c.width = W; c.height = Hh; const k = c.getContext('2d'), q = rng(9191), b = (col, x, y, w, h) => { k.fillStyle = col; k.fillRect(x, y, w, h); }, X0 = 14, Y0 = 30, w = CEL.x1 - CEL.x0, h = CEL.y1 - CEL.y0;
    b('#15130f', 0, 0, W, Hh); b('#3a3832', X0, Y0, w, h); for (let y = 0; y < h; y += 9) { let x = -((y * 5) % 13); while (x < w) { const ww = 11 + (q() * 9 | 0), x0 = Math.max(0, x), x1 = Math.min(w, x + ww); if (x1 > x0) { b(['#3a3832', '#403e37', '#34322c'][q() * 3 | 0], X0 + x0, Y0 + y, x1 - x0, Math.min(9, h - y)); b('#26241f', X0 + x0, Y0 + y, 1, Math.min(9, h - y)); if (q() < 0.25) b('#4a4840', X0 + x0 + 2, Y0 + y + 2, 2, 1); } x += ww; } b('#26241f', X0, Y0 + y, w, 1); }
    b('#2a2823', X0, 4, w, 26); for (let y = 4; y < 30; y += 6) { b('#1c1a16', X0, y, w, 1); for (let x = ((y / 6 | 0) % 2) * 8; x < w; x += 16) b('#1c1a16', X0 + x, y, 1, 6); } b('#1c1a16', X0, 28, w, 2); b('rgba(0,0,0,.35)', X0, Y0, w, 4);
    for (const x of [4, 62]) { b('#3a2c1e', X0 + x, 9, 44, 2); b('#4e3c28', X0 + x, 8, 44, 1); b('#3a2c1e', X0 + x, 19, 44, 2); b('#4e3c28', X0 + x, 18, 44, 1); b('#2a2016', X0 + x, 6, 2, 22); b('#2a2016', X0 + x + 42, 6, 2, 22); } b('#55524a', X0 + 12, 15, 4, 3); b('#6a665c', X0 + 12, 15, 4, 1); /* bare shelves, and one jar he forgot */
    k.strokeStyle = 'rgba(200,200,190,.22)'; k.lineWidth = 1; k.beginPath(); for (const a of [0.2, 0.6, 1.0, 1.4]) { k.moveTo(X0, 4); k.lineTo(X0 + Math.cos(a) * 16, 4 + Math.sin(a) * 16); } for (const rr of [6, 11]) k.arc(X0, 4, rr, 0.1, 1.5); k.stroke(); /* a cobweb in the corner */
    b('#0e0c0a', 0, 0, X0, Hh); b('#0e0c0a', X0 + w, 0, 14, Hh); b('#0e0c0a', 0, Y0 + h, W, 14); b('#23211c', X0 - 2, 2, 2, Y0 + h); b('#23211c', X0 + w, 2, 2, Y0 + h); b('#23211c', X0 - 2, Y0 + h, w + 4, 3); b('#23211c', X0 - 2, 2, w + 4, 2);
    for (const [x, y, s] of [[12, h - 9, 11], [30, h - 6, 8]]) { b('rgba(0,0,0,.35)', X0 + x - s + 2, Y0 + y - 2, s * 2, 6); b('#4a3a28', X0 + x - s, Y0 + y - s * 1.3, s * 2, s * 1.6); b('#5e4a32', X0 + x - s, Y0 + y - s * 1.3, s * 2, 2); b('#33281c', X0 + x - s, Y0 + y - s * 0.6, s * 2, 1); b('#33281c', X0 + x - s, Y0 + y - s * 1.3, 1, s * 1.6); b('#33281c', X0 + x + s - 1, Y0 + y - s * 1.3, 1, s * 1.6); } /* two empty crates */
    { const lx = LADDER[0] - CEL.x0 + X0, ly = LADDER[1] - CEL.y0 + Y0; const gr = k.createRadialGradient(lx, ly - 6, 2, lx, ly, 34); gr.addColorStop(0, 'rgba(255,190,110,.28)'); gr.addColorStop(1, 'rgba(255,190,110,0)'); k.fillStyle = gr; k.fillRect(X0, Y0 - 26, w, 70); b('#3a2c1e', lx - 6, ly - 36, 2, 40); b('#3a2c1e', lx + 4, ly - 36, 2, 40); for (let i = 0; i < 7; i++) { b('#5e4a32', lx - 6, ly - 33 + i * 6, 12, 2); b('#2a2016', lx - 6, ly - 31 + i * 6, 12, 1); } b('#d9b070', lx - 7, ly - 40, 14, 3); } /* the ladder, and the light from the room above */
    cellarPic = { cv: c, ox: X0, oy: Y0 }; }
  vc.fillStyle = '#0a0908'; vc.fillRect(0, 0, VW, VH); vc.drawImage(cellarPic.cv, Math.round(CEL.x0 - cellarPic.ox - cx), Math.round(CEL.y0 - cellarPic.oy - cy));
}
function pushOut(x, y, r, over) {
  if (cellar) { let nx = clamp(x, CEL.x0 + r, CEL.x1 - r), ny = clamp(y, CEL.y0 + 4, CEL.y1 - 3); for (const [sx, sy, sr] of [[CEL.x0 + 12, CEL.y1 - 9, 11], [CEL.x0 + 30, CEL.y1 - 6, 8]]) { const dx = nx - sx, dy = (ny - sy) / CAM_Y, d = Math.hypot(dx, dy) || 1; if (d < r + sr) { nx += dx / d * (r + sr - d); ny += dy / d * (r + sr - d) * CAM_Y; } } return [nx - x, ny - y]; } /* under the house there is only the cellar */
  let ox = 0, oy = 0; const [q0, at] = room(x, y), q = q0 + (x > ROAD_END ? 0 : 45 * (1 - sm(5470, 5580, x)) + 28 * sm(5470, 5580, x)); // the trees are the real edge; this only catches what slips past them
  if (q < r && at && at[0] > 0.01) { const p = Math.min(r - q, at[0]); ox += (at[1] - x) / at[0] * p; oy += (at[2] - y) / at[0] * p; }
  const hit = (sx, sy, sr) => { const dx = x + ox - sx, dy = (y + oy - sy) / CAM_Y, d = Math.hypot(dx, dy), p = r + sr - d; if (p > 0) { const k = d || 1; ox += (d ? dx / k : 1) * p; oy += dy / k * p * CAM_Y; } };
  if (x + ox < 22) ox = 22 - x; else if (x + ox > SAND_X + SAND_W - 22) ox = SAND_X + SAND_W - 22 - x; if (y + oy < 22) oy = 22 - y; else if (y + oy > MAP_H - 22) oy = MAP_H - 22 - y;
  if (PIER && x > 8140 && wet(x + ox, y + oy) > -2) { const dx = PIER[2] - PIER[0], dy = PIER[3] - PIER[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, t = (x + ox - PIER[0]) * ux + (y + oy - PIER[1]) * uy, s = -(x + ox - PIER[0]) * uy + (y + oy - PIER[1]) * ux, hw = t > L - 38 ? 21 : 10; if (t > -12 && t < L + 10 && Math.abs(s) < hw + 12) { const t2 = Math.min(t, L - 4), s2 = clamp(s, -hw, hw); ox += (t2 - t) * ux - (s2 - s) * uy; oy += (t2 - t) * uy + (s2 - s) * ux; } }
  else if (x > 8140) { const X = x + ox, Y = y + oy, w = wet(X, Y) + r * 0.55; if (w > 0) { const gx = wet(X + 3, Y) - wet(X - 3, Y), gy = wet(X, Y + 3) - wet(X, Y - 3), g = Math.hypot(gx, gy) || 1; ox -= gx / g * w; oy -= gy / g * w; } } // the water's edge
  for (const t of buckets[Math.floor(x / 100) + 2] || []) if (!t.cut && Math.abs(t.y - y) < 90) hit(t.x, t.y, leafR(t) * 0.74);
  for (const w of WALLS) if (Math.abs(x - HOME.x) < 140) { const [d, wx, wy] = nearSeg(x + ox, y + oy, w), p = r + 6 - d; if (p > 0 && d > 0.01) { ox += (x + ox - wx) / d * p; oy += (y + oy - wy) / d * p; } }
  if (x > 5450 && x < 6500) for (const w of (gear.gate || over ? HWALL : HWALLG)) if (Math.abs(x - w[0]) < 200) { const [d, wx, wy] = nearSeg(x + ox, y + oy, w), p = r + 5 - d; if (p > 0 && d > 0.01) { ox += (x + ox - wx) / d * p; oy += (y + oy - wy) / d * p; } }
  if (x > 5450 && x < 6500 && !over) for (const w of FWALL) if (Math.abs(x - w[0]) < 70) { const [d, wx, wy] = nearSeg(x + ox, y + oy, w), p = Math.min(r, 14) + 2 - d; if (p > 0 && d > 0.01) { ox += (x + ox - wx) / d * p; oy += (y + oy - wy) / d * p; } } // the fences are real, and as thin as they look
  for (const s of SOLID) if (Math.abs(s.x - x) < 90) { if (s.kind === 'log') for (const k of LOG) hit(s.x + k * 0.955, s.y + k * 0.296, 10); else hit(s.x, s.y, s.r); } for (const s of RES) if (((s.kind === 'tree' && s.items.length) || s.kind === 'crate' || (s.kind === 'bigtree' && (s.items.length || s.fell))) && Math.abs(s.x - x) < 90) hit(s.x, s.y, s.kind === 'crate' ? 11 : s.kind === 'bigtree' ? 11 : s.items.length ? 9 : 8);
  return [ox, oy];
}
// turn the body towards hero.want, stepping through the 16 drawn directions
function turnBody(dt, rate) {
  const d = wrap(hero.want - hero.turn); hero.turn = wrap(hero.turn + d * ease(dt, rate));
  if (cart.held) hero.dir = hero.turn; else if (Math.abs(wrap(hero.turn - hero.dir)) > D32 * 0.6 || hero.dir % D32) hero.dir = Math.round(hero.turn / D32) * D32; // holds a direction until clearly past it
}
// the cart bed is a solid box for anyone on foot
function clearCart(b) {
  if (team && b !== hero) return; // the bolting cart does not carry them off with it
  if (b === hero) hero.under = false;
  if (cart.dead) return; const co = Math.cos(cart.th), si = Math.sin(cart.th), dx = b.x - cart.x, dy = (b.y - cart.y) / CAM_Y, u = dx * co + dy * si, v = -dx * si + dy * co, a = 31 + b.r, c = 27 + b.r;
  if (b === hero) { // low down he fits in at either end, between the wheels, whichever way the cart stands. The lane starts a little way out and narrows, so he is drawn in rather than stopped at the edge
    const au = Math.abs(u), av = Math.abs(v), lane = hero.crouch && !cart.held && !hero.carry && !hero.logs && au < 56 && av < 26, inside = au < 31 && av < 17; hero.lane = false;
    if (lane || (hero.wasUnder && inside)) { if (au < 44) { hero.crouch = hero.crawl = true; const lim = 12 + 12 * sm(31, 44, au), nv = clamp(v, -lim, lim); if (nv !== v) { b.x = cart.x + u * co - nv * si; b.y = cart.y + (u * si + nv * co) * CAM_Y; } hero.lane = true; }
      hero.under = au < 29; if (au < 44) return; } }

  if (Math.abs(u) < a && Math.abs(v) < c) { let nu = u, nv = v; if (a - Math.abs(u) < c - Math.abs(v)) nu = Math.sign(u || 1) * a; else nv = Math.sign(v || 1) * c; b.x = cart.x + nu * co - nv * si; b.y = cart.y + (nu * si + nv * co) * CAM_Y; }
}
function walkFree(dt) {
  if (hero.enter) { // on his belly into the dark; the cut comes once he is gone
    const e = hero.enter, dx = e.m.x - hero.x, dy = (e.m.y - 22 - hero.y) / CAM_Y, d = Math.hypot(dx, dy), bx = hero.x, by = hero.y; e.t += dt; hero.crouch = hero.crawl = true; hero.want = Math.atan2(dy, dx); hero.turn = hero.want; hero.dir = Math.round(hero.want / D32) * D32;
    if (d > 2) { hero.x += dx / d * 27 * dt; hero.y += dy / d * 27 * dt * CAM_Y; } hero.vx = hero.vy = 0; stepLegs(dt, hero.x - bx, (hero.y - by) / CAM_Y, false); if ((hero.y < e.m.y - 17 || e.t > 3.5) && !nap) nap = { t: 0.35, c: null, done: false, to: [e.m.X, e.m.Y + 46] }; return;
  }
  let [wx, wy] = busy > 0 || fish ? [0, 0] : wish(); const mag = Math.hypot(wx, wy), aiming = hero.atk || hero.charge > 0.15 || (hero.aim && !hero.aim.key);
  if (mag) { const a = Math.round(Math.atan2(wy, wx) / D32) * D32; wx = Math.cos(a) * mag; wy = Math.sin(a) * mag; if (!aiming && hero.dodge <= 0) hero.want = a; } // he walks exactly the way he is drawn; once he has thrown himself into a roll he cannot change its direction
  if (stage === 1 && !inCave(hero) && !nap) for (const m of MOUTHS) { const d = G2(m.x - hero.x, m.y + 24 - hero.y); if (d < 26 && hero.crawlT > 0.6 && wy < -0.2 && !hero.logs && !hero.carry) { hero.enter = { m, t: 0 }; hero.aim = null; } else if (d < 58 && !hero.crawl && !(m.told > time)) { m.told = time + 8; say('The way in is low. Hold Crouch until you are crawling, then crawl in.', 5); } }
  hero.running = !!mag && !hero.crouch && !aiming && hero.dodge <= 0 && !hero.tired && hero.logs < 2 && !hero.carry && (!!keys.run || !!keys.shift);
  const top = (hero.crouch ? (hero.crawl ? 28 : 53) : hero.running ? 151 : 85) * (gear.fed > 0 ? 1.15 : 1) * [1, 0.92, 0.82][hero.logs] * (hero.carry === 'chest' ? 0.42 : hero.carry ? 0.5 : 1) * (inSand(hero) ? 0.86 : 1) * (hero.atk ? 0.3 : hero.charge > 0.15 || hero.aim ? 0.55 : 1), k = ease(dt, hero.running ? 5 : hero.run > 0.3 ? 7 : mag ? 11 : 14); hero.vx += (wx * top - hero.vx) * k; hero.vy += (wy * top - hero.vy) * k;
  if (hero.jump > 0) { hero.vx = hero.jvx; hero.vy = hero.jvy; hero.stride *= 0.9; }
  if (hero.dodge > 0) { const u = 1 - hero.dodge / DIVE, q = u < 0.5 ? 235 : 235 - 175 * sm(0.5, 1, u); hero.vx = hero.dvx * q; hero.vy = hero.dvy * q; hero.stride *= 0.6; }
  const bx = hero.x, by = hero.y; hero.x += (hero.vx + hero.kx) * dt; hero.y += (hero.vy + hero.ky) * CAM_Y * dt; hero.kx *= Math.exp(-dt * 9); hero.ky *= Math.exp(-dt * 9);
  for (let i = 0; i < 2; i++) {
    const [ox, oy] = pushOut(hero.x, hero.y, hero.r); hero.x += ox; hero.y += oy;
    if (Math.hypot(ox, oy) > 7 && !scene) { if ((hero.wedged = (hero.wedged || 0) + dt) > 0.5) { hero.wedged = 0; const p = freeSpot(hero.x, hero.y, hero.r); if (p) { hero.x = p[0]; hero.y = p[1]; hero.vx = hero.vy = 0; } } } else hero.wedged = 0; /* wedged somewhere he should never have got to: set him on the nearest open ground */
clearCart(hero);
  }
  turnBody(dt, 16); stepLegs(dt, hero.x - bx, (hero.y - by) / CAM_Y, false);
  const sp2 = Math.hypot(hero.vx, hero.vy); hero.lean += ((hero.running ? 4 + 3.2 * hero.run + (1 - sp2 / top) * 3.5 : sp2 / 85 * 3.4 - hero.run * 5) - hero.lean) * ease(dt, 9); // leans into the run, back against it when he stops
}
// feet step the way he is really moving and match the ground covered, so they never slide
// The stride grows with speed, so going faster means longer steps, not a flurry of short ones.
function stepLegs(dt, mx, my, back, b = hero, long = 0) { // mx, my = ground moved this frame
  const moved = Math.hypot(mx, my), sp = moved / dt, s = Math.max(clamp(sp / 32, 0, 1), b === hero && cart.held && !back && sp > 1 ? 0.75 * (hero.haul || 0) : 0); b.stride += (s - b.stride) * ease(dt, 11);
  if (sp > 4) { const a = Math.atan2(my, mx) - b.dir, k = ease(dt, 22); b.go[0] += (Math.cos(a) - b.go[0]) * k; b.go[1] += (Math.sin(a) - b.go[1]) * k; }
  if (b === hero) { hero.run += ((hero.running && sp > 95 ? 1 : 0) - hero.run) * ease(dt, 7); hero.duty = 0.42 - 0.095 * hero.run; }
  const len = back ? 8.5 : long ? long * clamp(0.5 + sp / 160, 0.5, 1) : 9.5 + 6.5 * clamp(sp / 90, 0, 1) - hero.low * 1.5 + 2 * hero.run; b.stepLen += (len - b.stepLen) * ease(dt, 9);
  const was = Math.floor(b.walk / Math.PI); b.walk += moved * Math.PI * (b.duty || 0.5) / (b.stepLen * Math.max(0.45, b.stride));
  b.drag += ((back ? 0 : clamp(sp / 100, 0, 1)) - b.drag) * ease(dt, 7);
  if (b === hero && Math.floor(b.walk / Math.PI) !== was && sp > 60 && !hero.crouch) footfall(Math.floor(b.walk / Math.PI) % 2 ? 1 : -1);
}
// a foot takes his weight: a puff of road dust, more when he runs
function footfall(s) {
  if (stage === 3 && !hero.jump) snd('step', hero.x, hero.y, { s: surfAt(hero.x, hero.y), v: hero.crawl ? 0.25 : hero.crouch ? 0.4 : hero.run > 0.5 ? (gear.soft ? 0.5 : 1.25) : 0.8, gap: 0.09 });
  const f = footAt(hero, s), co = Math.cos(hero.dir), si = Math.sin(hero.dir), x = hero.x + f.f * co - f.r * si, y = hero.y + (f.f * si + f.r * co) * CAM_Y, road = roadDist(x, y) < 40; if (inSand(hero) && sandCx && x < SAND_X + 292) { const a = Math.round(x - SAND_X), b = Math.round(y); sandCx.fillStyle = '#55524c'; sandCx.fillRect(a - 1, b - 1, 3, 2); sandCx.fillStyle = '#cfc4a4'; sandCx.fillRect(a - 1, b + 1, 3, 1); }
  for (let i = 0, n = hero.run > 0.5 ? 6 : 2; i < n; i++) dust.push({ x: x + (Math.random() - 0.5) * 5, y: y + (Math.random() - 0.3) * 3, vx: -hero.vx * 0.12 * hero.run + (Math.random() - 0.5) * 26 * (0.5 + hero.run), vy: (Math.random() - 0.65) * 12 * (0.5 + hero.run), t: hero.run > 0.5 ? 0 : 0.35, n: hero.run > 0.5 && i < 2 ? 2 : 1, g: !road });
}
const ease01 = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, rollOf = k => k < 0.25 ? 0.07 + 0.09 * k / 0.25 : 0.16 + 0.84 * ease01(0.12 + (k - 0.25) / 0.75 * 0.88) / 1; // how much of full speed the cart has, from the first shove (0) to rolling free (1)
function pullCart(dt) {
  const [wx, wy] = busy > 0 ? [0, 0] : wish(), stickMag = Math.hypot(wx, wy), back = reversing || keys.r, mag = back ? 1 : stickMag, full = Math.min(1, (laden() + (kit.chest?.cart ? count(kit.box) / 2 : 0)) / cartMax()), rough = roadDist(cart.x, cart.y) > 44 && Math.hypot(cart.x - CAMP[0], cart.y - CAMP[1]) > 135, top = (gear.fed > 0 ? 97 : 79) * (1 - 0.2 * full) * (rough && !inSand(cart) ? (cart.up.wheels ? 0.86 : 0.66) : 1) * sandDrag(full) * (inRubble(cart) ? 0.28 : 1);
  let goV = 0, goW = 0;
  { const straight = cart.held && !back && mag > 0.5 && Math.abs(cart.om) < 0.3 && cart.v > 8; cart.sandRun = !inSand(cart) || Math.abs(cart.v) < 5 ? 0 : clamp((cart.sandRun || 0) + (straight ? dt / 7 : -dt * (Math.abs(cart.om) > 0.55 ? 1.2 : 0.15)), 0, 1); } // seven seconds to full; a sharp turn bleeds it off, a stop loses it all
  if (back) { // pushing it backwards: straight unless the stick points to one side
    const s = stickMag ? Math.sin(wrap(Math.atan2(wy, wx) - cart.th)) * stickMag : 0; goV = -0.6 * top; goW = s * top * 0.62 / HITCH; cart.jam = 0;
  } else if (mag) {
    const diff = wrap(Math.atan2(wy, wx) - cart.th), c = Math.cos(diff);
    if (c > -0.3) { cart.jam = 0; cart.jn = 0; cart.side = Math.sign(diff) || 1; } // pulling back swings the cart round one way and sticks with it
    goV = c < 0 && cart.jam < 0 ? -30 * mag : Math.max(0, c) * top * mag; goW = (c < 0 ? (Math.abs(diff) > 2.2 || cart.jam < 0 ? cart.side : Math.sign(diff)) * (0.86 + 0.14 * (1 + c)) : Math.sin(diff)) * top * mag / HITCH;
  }
  // only the cart he finds, only where he finds it: anywhere else (another level, a new cart, after travelling) it counts as free already
  if (!gear.freed && (stage !== 1 || Math.hypot(cart.x - WRECK[0], cart.y - WRECK[1]) > 45)) gear.freed = true;
  let wedged = 0; if (!gear.freed && !back && goV > 0) { // the first time, it is wedged among the roots: it gives a little, shudders, then comes free with a jolt
    wedged = 1; cart.free = (cart.free || 0) + dt * mag; goV = 4 + 5 * Math.max(0, Math.sin(time * 9)) * (0.4 + cart.free * 0.5); goW *= 0.12; if (Math.random() < dt * 8) dust.push({ x: cart.x + (Math.random() - 0.5) * 40, y: cart.y + 8, vx: (Math.random() - 0.5) * 20, vy: -6, t: 0.3, n: 1, g: true });
    if (cart.free > 1.7) { gear.freed = true; wedged = 0; cart.v = top * 1.9; cart.mom = 0.5; shake = Math.max(shake, 3.5); for (let i = 0; i < 14; i++) dust.push({ x: cart.x + (Math.random() - 0.5) * 50, y: cart.y + 6, vx: (Math.random() - 0.5) * 50, vy: -Math.random() * 16, t: 0, n: 2, g: true }); } }
  // getting it going: every start from standing is a heave. For a moment it only creeps, in jerks, one per push; then it rolls, and builds to full speed over a few seconds
  { const heave = 0.85 + 0.5 * full, build = 2.5 + 1.3 * full, pulling = goV > 0 && !back && !wedged, k0 = cart.mom || 0, was = clamp(cart.v / (top + 1), 0, 1);
    if (pulling) { cart.mom = Math.min(1, k0 + dt * mag * (k0 < 0.25 ? 0.25 / heave : 0.75 / build)); if (k0 > 0.45 && was < rollOf(k0) * mag * 0.3) cart.mom = Math.max(0.25, k0 - dt * 1.5); goV = Math.min(goV, top * rollOf(cart.mom) * (cart.mom < 0.3 ? 0.55 + 0.75 * Math.max(0, Math.sin(time * 7.5)) : 1)); goW *= 0.55 + 0.45 * cart.mom; }
    else cart.mom = Math.max(0, k0 - dt * (back ? 4 : was > 0.3 ? 0.8 : 2.2)); }
  const strain = mag && !back ? 1 - ease01((cart.mom || 0) * 1.05 - 0.05) : 0;
  const tough = clamp(wedged + (rough ? 0.75 : 0) + (inRubble(cart) || inSand(cart) ? 1 : 0) + Math.max(0, full - 0.5) + strain * 0.85, 0, 1); cart.back = (cart.back ?? 12) + ((back ? 12 : 12 * (1 - tough)) - (cart.back ?? 12)) * ease(dt, 3);
  // weight: a loaded cart takes longer to get going and rolls on a little further
  cart.v += (goV - cart.v) * ease(dt, back ? (1.5 + 2.6 * clamp(-cart.v / 22, 0, 1)) - 1 * full : goV > cart.v ? 7 - 2.5 * full : 6.5 - 3 * full); cart.om += (goW - cart.om) * ease(dt, mag ? 8 - 2.5 * full : 9 - 3 * full);
  if (!mag && Math.abs(cart.v) < 0.6) cart.v = 0; if (!mag && Math.abs(cart.om) < 0.008) cart.om = 0;
  const bx = cart.x, by = cart.y, bt = cart.th, hx0 = hero.x, hy0 = hero.y;
  cart.th = wrap(cart.th + cart.om * dt); cart.x += Math.cos(cart.th) * cart.v * dt; cart.y += Math.sin(cart.th) * cart.v * CAM_Y * dt;
  // ease the whole rig clear of anything it touches
  for (let i = 0; i < 4; i++) {
    for (const u of [-14, 14]) {
      const co = Math.cos(cart.th), si = Math.sin(cart.th), [ox, oy] = pushOut(cart.x + co * u, cart.y + si * u * CAM_Y, 25); if (!ox && !oy) continue;
      cart.x += ox * 0.6; cart.y += oy * 0.6; cart.th = wrap(cart.th + (-ox * si + oy / CAM_Y * co) * Math.sign(u) * 0.006);
    }
    for (const [u, r] of [[44, 12], [60, 12], [HITCH, hero.r]]) { // handles and the man between them are solid too
      const co = Math.cos(cart.th), si = Math.sin(cart.th), [ox, oy] = pushOut(cart.x + co * u, cart.y + si * u * CAM_Y, r); if (!ox && !oy) continue;
      const gy = oy / CAM_Y, f = ox * co + gy * si; cart.th = wrap(cart.th + (-ox * si + gy * co) / u); cart.x += co * f; cart.y += si * f * CAM_Y;
    }
  }
  // speed can never exceed the ground really covered, so it does not push against walls
  const co = Math.cos(cart.th), si = Math.sin(cart.th), did = ((cart.x - bx) * co + (cart.y - by) / CAM_Y * si) / dt, spun = wrap(cart.th - bt) / dt;
  if (cart.v > did + 3) cart.v = Math.max(0, did + 3); if (cart.v < did - 3) cart.v = Math.min(0, did - 3);
  // swing blocked by something: back up a little and swing the other way
  if (cart.jam < 0) cart.jam = Math.min(0, cart.jam + dt); else if (mag && !back && goV === 0 && Math.abs(spun) < Math.abs(goW) * 0.3) { cart.jam += dt; if (cart.jam > 0.35) { cart.jam = -0.8; cart.side = -cart.side; cart.jn = (cart.jn || 0) + 1; } } else cart.jam = 0; if (Math.abs(spun) < Math.abs(cart.om) * 0.6) cart.om *= 0.8;
  [hero.x, hero.y] = hitch(); hero.vx = hero.vy = 0;
  // he leans into the pull and turns his body towards where he steps
  // (walking backwards he faces away from where he steps)
  const off = clamp(Math.atan2(did < -4 ? -spun * HITCH : spun * HITCH, Math.max(Math.abs(did), 26)), -1.1, 1.1); hero.want = wrap(cart.th + off * 0.75); turnBody(dt, 13);
  hero.running = false; hero.lean += ((back ? -4.6 : mag ? 2.5 + Math.max(strain * 8.5, tough * 2.8) + full * 0.6 : 0.3) - hero.lean) * ease(dt, 6); hero.brace = (hero.brace || 0) + ((back ? 1 : 0) - (hero.brace || 0)) * ease(dt, 6); hero.haul = (hero.haul || 0) + ((mag && !back ? 0.25 + 0.75 * strain : 0) - (hero.haul || 0)) * ease(dt, 6); stepLegs(dt, hero.x - hx0, (hero.y - hy0) / CAM_Y, did < -4);
  rollWheels(dt, did, spun, rough);
}
// a wheel that drops into the hole loses a third of itself at once, and the cart is stuck until it is mended
// if there is no wood left anywhere, he makes do with what he has: the cart can never be lost to a hole
const wheelCost = () => Math.min(2, ownWood() + RES.reduce((n, r) => n + ((r.x > 2500) !== (cart.x > 2500) || r.x > ROAD_END ? [] : r.items).filter(i => i === 'wood' || i === 'log').length, 0));
function checkHole(v) {
  if (cart.broke) return; const si = Math.sin(cart.th), co = Math.cos(cart.th); let hit = 0; for (const HOLE of HOLES) if (HOLE.r && Math.abs(HOLE.x - cart.x) < 60) for (const s of [-1, 1]) if (G2(cart.x - si * s * 25 - HOLE.x, cart.y + co * s * 25 * CAM_Y - HOLE.y) < HOLE.r) hit = s;
  if (hit && !cart.inHole && Math.abs(v) > 4) { if (time < (cart.holeT || 0)) { cart.inHole = true; return; } cart.holeT = time + 1.2; } // rocking on the edge is not a second hole
  if (hit && !cart.inHole && Math.abs(v) > 4 && !cart.up.wheels && !cart.crack) { // the first one only cracks it: it still rolls, with a wobble
    cart.crack = hit; cart.v *= 0.4; cart.mom = Math.min(cart.mom || 0, 0.3); cart.rv -= hit * 3.6; cart.pv += 0.9; shake = Math.max(shake, 4.5); stop = 0.07; noise(cart.x, cart.y, 130); const x = cart.x - si * hit * 27, y = cart.y + co * hit * 27 * CAM_Y; for (let i = 0; i < 9; i++) splinter(x, y); say('A wheel has cracked. It still rolls, but the next hole will break it.', 5.5); cart.inHole = true; return; }
  if (hit && cart.crack) hit = cart.crack; // the next one finishes the wheel that was already cracked
  if (hit && !cart.inHole && Math.abs(v) > 4 && cart.up.wheels) { cart.rv -= hit * 2.4; cart.pv += 0.6; shake = Math.max(shake, 2.5); once('strong', 'The strong wheel rolls straight through the hole.', 3); } else if (hit && !cart.inHole && Math.abs(v) > 4) { cart.broke = hit; cart.crack = 0; cart.held = false; reversing = false; cart.v = cart.om = 0; cart.rv -= hit * 5; cart.pv += 1.2; shake = 7; stop = 0.12; noise(cart.x, cart.y, 190); hero.vx = hero.vy = 0; const x = cart.x - si * hit * 27, y = cart.y + co * hit * 27 * CAM_Y; for (let i = 0; i < 22; i++) splinter(x, y); say(wheelCost() ? `The wheel is broken. You need ${wheelCost()} wood to mend it before the cart can move.` : 'The wheel is broken. It must be mended before the cart can move.', 6); }
  cart.inHole = !!hit;
}
function rollWheels(dt, v, om, rough) {
  checkHole(Math.abs(v) + Math.abs(om) * 25);
  cart.wl += (v + om * 25) * dt / AXLE; cart.wr += (v - om * 25) * dt / AXLE; const c = Math.cos(cart.th), s = Math.sin(cart.th), run = Math.abs(v) + Math.abs(om) * 25; cart.dist += run * dt;
  if (cart.crack && !cart.broke) { const tw = (cart.crack < 0 ? cart.wl : cart.wr) / TAU, n0 = Math.floor(tw); if (n0 !== cart.knock) { if (cart.knock !== undefined && run > 6) { cart.rv -= cart.crack * 1.1 * clamp(run / 50, 0.3, 1); cart.pv += 0.12; } cart.knock = n0; } }
  // small knocks from the road
  const n = Math.sin(cart.dist * 0.31) * Math.sin(cart.dist * 0.113 + 2), k = clamp(run / 80, 0, 1) * (rough ? 1.9 : 1); cart.rv += (n * 9 * k - om * v * 0.012) * dt; cart.pv += Math.sin(cart.dist * 0.19 + 1) * 1.6 * k * dt;
  cart.roll += run * dt; if (cart.roll > 1.5) { cart.roll = 0; gctx.fillStyle = 'rgba(28,24,20,.15)'; for (const w of [-25, 25]) gctx.fillRect(Math.round(cart.x - s * w), Math.round(cart.y + c * w * CAM_Y), 2, 2); }
  cart.puff = (cart.puff || 0) + run * dt; if (cart.puff > 13) { cart.puff = 0; const w = Math.random() < 0.5 ? -25 : 25; dust.push({ x: cart.x - s * w - c * 9, y: cart.y + (c * w - s * 9) * CAM_Y, vx: -c * v * 0.12 + (Math.random() - 0.5) * 9, vy: -s * v * 0.1 - 5, t: 0, n: 1 + (Math.random() * 2 | 0), g: rough }); }
}
// springs: the handles drop when let go, the body rocks, the lantern swings, the load shifts
function settle(dt) {
  const goal = cart.held ? 0 : -0.23, acc = clamp((cart.v - cart.lastV) / dt, -400, 400); cart.lastV = cart.v;
  for (let i = 0; i < 2; i++) {
    const h = dt / 2; cart.pv += ((goal - cart.pitch) * (cart.held ? 150 : 95) - cart.pv * (cart.held ? 17 : 8)) * h; cart.pitch += cart.pv * h; if (!cart.held && cart.pitch < -0.25) { cart.pitch = -0.25; cart.pv *= -0.3; }
    cart.rv += ((-cart.broke * 0.19 - cart.rock) * 170 - cart.rv * 11) * h; cart.rock += cart.rv * h;
    const c = Math.cos(cart.th), s = Math.sin(cart.th), lat = cart.v * cart.om, ax = -(c * acc - s * lat) * 0.55, ay = -(s * acc + c * lat) * 0.55;
    [ax, ay].forEach((a, k) => { cart.sv[k] += (a - cart.swing[k] * 62 - cart.sv[k] * 2.6) * h; cart.swing[k] = clamp(cart.swing[k] + cart.sv[k] * h, -7, 7); });
    cart.swv += (-lat * 0.5 - cart.sway * 80 - cart.swv * 7) * h; cart.sway += cart.swv * h;
  }
  for (const d of dust) { d.t += dt * 1.7; d.x += d.vx * dt; d.y += d.vy * dt; } dust = dust.filter(d => d.t < 1);
}
function move(dt) {
  if (cart.held) pullCart(dt); else { cart.v = cart.om = 0; walkFree(dt); }
  hero.reach += ((busy > 0 || nap?.fire ? 1 : 0) - hero.reach) * ease(dt, 14); settle(dt); fight(dt);
}

// ---------- fighting and hiding ----------
const ranged = (a, b) => G2(a.x - b.x, a.y - b.y), away = (a, b) => Math.atan2((b.y - a.y) / CAM_Y, b.x - a.x);
const alive = f => !f.gone && f.hp > 0, safeAt = (x, y) => CAMPS.some(c => c.lit && G2(x - c.x, y - c.y) < c.safe);
function chargeUp() { if (!playing || scene || nap || menu || cart.held || hero.down || busy > 0 || hero.dodge > 0) return; if (hook && !(hook.back > 0)) { pullHook(); return; } hero.aim = null; hero.charge = 0; hero.armed = 3; }
// let go of the button: a quick blow, or a heavy one if it was held
function swing() {
  if (hero.charge < 0) return; const heavy = hero.charge > 0.42; if (!playing || scene || menu || cart.held || hero.down) { hero.charge = -1; return; }
  hero.charge = -1; if (hero.atk) { hero.next = true; return; } strike(heavy); // a tap during one blow becomes the next
}
// first blow cuts right to left, the next comes back left to right
function strike(heavy) {
  if (!hero.atk && !hero.down && !cart.held) snd(rodOn() && !clubNext ? 'lash' : 'whoosh', hero.x, hero.y, { heavy: heavy || clubNext });
  if (hero.carry) { say('Your hands are full. Crouch puts it down.', 2.5); return; } dropLogs();
  const wasLow = heavy && hero.crouch; hero.crouch = hero.crawl = false; aimAtFoe(); hero.side = hero.since < 0.75 ? -hero.side : 1; hero.next = false; hero.armed = 3; const unaware = new Set(FOES.filter(f => alive(f) && f.state !== 'chase' && f.state !== 'attack' && f.state !== 'stagger' && f.sus < 1)); noise(hero.x, hero.y, 90);
  hero.atk = { t: 0, club: clubNext, heavy, low: wasLow, unaware, side: hero.side, from: hero.arm.a, z: hero.arm.z, on: heavy ? 0.15 : 0.09, off: heavy ? 0.27 : 0.19, dur: heavy ? 0.56 : 0.36, last: null, bite: 0, step: false, done: new Set() };
}
function aimAtFoe() { let best = null, bd = 85; for (const f of FOES) if (alive(f) && ranged(f, hero) < bd) { bd = ranged(f, hero); best = f; } if (best) { hero.want = away(hero, best); hero.turn = hero.want; return; } bd = 50; for (const r of RES) if ((r.kind === 'tree' && r.items.length || r.kind === 'bigtree' && r.items[0] === 'fell' && !r.fell) && ranged(r, hero) < bd) { bd = ranged(r, hero); best = r; } if (best) { hero.want = away(hero, best); hero.turn = hero.want; } }
const JUMP = 0.6;
function doJump() { /* a small hop: over a wire, over a dry twig */
  if (!playing || scene || nap || menu || cart.held || hero.down || hero.jump > 0 || hero.jumpWait > 0 || hero.dodge > 0 || hero.crawl || hero.carry || hero.logs || hero.enter || busy > 0 || fish) return;
  const [x, y] = wish(), m = Math.hypot(x, y), v = Math.hypot(hero.vx, hero.vy), sp = m > 0.2 ? clamp(Math.max(v, 105), 105, 165) : 0, a = m > 0.2 ? Math.atan2(y, x) : hero.dir;
  hero.jump = JUMP; hero.jumpWait = JUMP + 0.25; hero.jvx = Math.cos(a) * sp; hero.jvy = Math.sin(a) * sp; hero.crouch = false; hero.press = -1; hero.charge = -1; noise(hero.x, hero.y, 35);
  for (let i = 0; i < 3; i++) dust.push({ x: hero.x, y: hero.y, vx: (Math.random() - 0.5) * 26, vy: (Math.random() - 0.5) * 12, t: 0, n: 1 }); }
function doDodge() {
  if (!playing || scene || nap || menu || cart.held || hero.down || hero.dodge > 0 || hero.dodgeWait > 0 || hero.jump > 0) return; if (hero.carry || hero.under) return; const [x, y] = wish(), m = Math.hypot(x, y), a = m ? Math.atan2(y, x) : hero.dir; busy = 0; busyRes = null; // the dive goes where the stick points, or straight ahead
  dropLogs(); hero.dodge = DIVE; hero.dodgeWait = DIVE + 0.45; hero.dvx = Math.cos(a); hero.dvy = Math.sin(a); hero.inv = Math.max(hero.inv, 0.4); hero.atk = null; hero.next = false; hero.charge = -1; hero.want = hero.turn = a; if (hero.diveEnd === undefined || hero.diveEnd === null) hero.diveEnd = hero.crouch; hero.crouch = true; hero.crawl = false; hero.press = -1; // he comes out of the roll low and quiet
  for (let i = 0; i < 6; i++) dust.push({ x: hero.x, y: hero.y, vx: -hero.dvx * 30 + (Math.random() - 0.5) * 30, vy: -hero.dvy * 20 + (Math.random() - 0.5) * 16, t: 0, n: 2 });
}
// tap to crouch or stand, hold to go down on hands and knees; tap again to come back up a step
const DIVE = 0.66; // a long flat dive, then a short roll
function crouchDown() { if (!playing || scene || nap || menu || cart.held || hero.down) return; { const now = performance.now(), fast = now - (hero.tapAt || 0) < 450; hero.tapAt = fast ? 0 : now; if (!fast) hero.stance0 = hero.crouch; else hero.diveEnd = !!hero.stance0; if (fast && !hero.carry && !hero.logs && hero.dodge <= 0 && hero.dodgeWait <= 0 && !hero.under) { doDodge(); return; } } if (hero.carry) { putBig(); return; } if (hero.logs) { dropLogs(); return; } hero.press = 0; hero.fresh = !hero.crouch; if (hero.fresh) { hero.crouch = true; hero.crawl = false; hero.atk = null; hero.charge = -1; once('crouch', 'You move quietly now. In tall grass, nothing can see you. Hold the button to crawl, tap it twice fast to dive and roll.', 6); } }
function crouchUp() { if (hero.press < 0) return; const held = hero.press > 0.35; hero.press = -1; if (held || hero.fresh || !hero.crouch) return; if (hero.crawl) hero.crawl = false; else hero.crouch = false; }
const nearCart = () => !cart.dead && !hero.down && (cart.held || boxGap(hero) < 40);
const lampGap = () => { const c = Math.cos(cart.th), s2 = Math.sin(cart.th), dx = hero.x - cart.x, dy = (hero.y - cart.y) / CAM_Y; return dx * c + dy * s2 > -28 ? 1e9 : Math.hypot(dx + c * 42, dy + s2 * 42); }; // it hangs at the back, so that is where he has to stand
const nearLamp = () => !cart.dead && !scene && !hero.down && !cart.held && lampGap() < 40;
function doLamp() { if (!playing || scene || nap || menu) return; if (!nearLamp()) { if (nearCart()) say('The lantern hangs at the back of the cart. Walk round to it.', 3); return; } cart.lamp = !cart.lamp; if (cart.lamp) say('The lantern is lit.', 2); else once('lampout', 'The lantern is out. They will have a harder time finding you and the cart.', 4.5); }
// a sound at a place: anything close enough turns to look, and comes if it was loud
// sound lives only in the test area for now: everywhere else snd() does nothing
const TZ = x => x < SAND_X - 100 ? -1 : x < SAND_X + 300 ? 0 : x < SAND_X + 560 ? 1 : x < SAND_X + 820 ? 2 : 3, SURF = ['sand', 'leaf', 'field', 'field'], surfAt = (x, y) => wet(x, y) > 2 ? 'water' : SURF[TZ(x)] || 'field';
const snd = (name, x = hero.x, y = hero.y, o) => { if (stage === 3 && typeof SFX !== 'undefined') SFX.play(name, x, y, o); };
let prints = []; const freshPrint = f => { let best = null; for (const p of prints) if (!p.foe && !p.soft) { const age = time - p.t; if (age > 1.5 && age < 14 && G2(p.x - f.x, p.y - f.y) < 30 && Math.abs(wrap(Math.atan2((p.y - f.y) / CAM_Y, p.x - f.x) - f.dir)) < 1.4 && (!best || p.t > best.t)) best = p; } return best; },
  nextPrint = f => { let best = null; for (const p of prints) if (!p.foe && !p.soft && p.t > f.trkT + 0.01 && time - p.t < 16 && G2(p.x - f.x, p.y - f.y) < 80 && (!best || p.t < best.t)) best = p; if (!best) return false; let far = best; for (const p of prints) if (!p.foe && !p.soft && p.t > best.t && p.t - best.t < 1.2 && G2(p.x - f.x, p.y - f.y) < 80) far = p.t > far.t ? p : far; f.goal = [far.x, far.y]; f.trkT = far.t; return true; }; /* tracks: his last a while, and a walker that crosses fresh ones follows them toward him */
let nrings = [], nringT = {}; const nring = (x, y, r) => { if (r < 20 || cellar) return; const k = r < 60 ? 's' : r < 125 ? 'm' : 'x' + (x | 0); if (time - (nringT[k] ?? -9) < (r < 125 ? 0.6 : 0.2)) return; nringT[k] = time; nrings.push({ x, y, r, t: 0 }); }; /* every sound draws a faint ring on the ground, as wide as it carries */
function noise(x, y, r, loud = 0) { nring(x, y, r); if (G2(x - hero.x, y - hero.y) > 45) for (const F of FLOCKS) if (F.state === 'sit' && G2(x - F.x, y - F.y) < 75) { F.state = 'scatter'; F.t = 6; } /* a stone among them sends them up, but they have not seen him */ for (const f of FOES) if (alive(f)) { const d = G2(f.x - x, f.y - y), keen = f.alert > 0; if (f.state === 'sleep') { if (loud && d < r * 0.45) f.wake = 1; } else if (f.state !== 'lure' && d < r * (keen ? 1.25 : 1)) f.sus = Math.min(0.95, Math.max(f.sus, keen ? 0.42 : 0.35) + (d < r * 0.4 ? 0.4 : keen ? 0.22 : 0.12) + loud), f.heard = [x, y], startle(f, x, y); } } // after a stone has landed near one, it hears a little further for a while, but while it looks at the stone it hears nothing else; a sleeping wolf only wakes to a tree crashing down close by
const splinter = (x, y) => dust.push({ x: x + (Math.random() - 0.5) * 40, y: y - 10 + (Math.random() - 0.5) * 26, vx: (Math.random() - 0.5) * 70, vy: (Math.random() - 0.7) * 50, t: 0, n: 2, c: Bn[3 + (Math.random() * 3 | 0)] });
function drop(kind, x, y) { const a = Math.random() * TAU, d = 14 + Math.random() * 26; let X = x + Math.cos(a) * d, Y = y + Math.sin(a) * d * 0.8; const [ox, oy] = pushOut(X, Y, 8); X += ox; Y += oy; RES.push({ id: RES.length, kind: 'drop', x: X, y: Y, items: [kind], search: false, shake: 0 }); pops.push({ kind, x, y: y - 14, tx: X, ty: Y, t: 0 }); }
// ---------- throwing stones ----------
// Hold the button and drag to aim; a plain tap throws straight ahead. On a keyboard, holding T throws further.
const METRE = 35, LURE = 5 * METRE, LURE_TIME = 4, ALERT_TIME = 6, FAR = 320; let rocks = [];
// the tripwire charge: a thick stake with the charge bound to it, a thin stake, and a line between. He sets the first where he stands, walks, and ties off the second: no turning it by hand
let traps = [], tripA = null; const TRIP_MAX = 5 * METRE;
function placeTrip() {
  if (!playing || scene || nap || menu || cart.held || hero.down || hero.carry || hero.logs || busy > 0) return; const x = hero.x + Math.cos(hero.dir) * 12, y = hero.y + Math.sin(hero.dir) * 12 * CAM_Y;
  if (!tripA) { if (!(gear.trip > 0)) return; gear.trip--; tripA = { x, y }; hero.crouch = true; noise(hero.x, hero.y, 40); say('Charge set. Walk the line out and tie it off.', 3); return; }
  const d = G2(x - tripA.x, y - tripA.y); if (d < 28) { say('Too close. Walk the line out further.', 2.5); return; } if (d > TRIP_MAX) { say('The line will not reach that far.', 2.5); return; }
  traps.push({ x0: tripA.x, y0: tripA.y, x1: x, y1: y, t: 0 }); tripA = null; hero.crouch = true; noise(hero.x, hero.y, 40); say('The line is taut. Mind it yourself: jump over it.', 3.5);
}
const SCRIPTED = ['hold', 'march', 'pound'];
function tripTick(dt) {
  for (const k of traps) { k.t += dt; if (k.t < 0.8 || k.boom) continue; const hit = b => nearSeg(b.x, b.y, [k.x0, k.y0, k.x1, k.y1])[0] < (b.r || 8) + 3;
    if (!k.clear && nearSeg(hero.x, hero.y, [k.x0, k.y0, k.x1, k.y1])[0] > 20) k.clear = true; /* it is live for him too, once he has stepped away from tying it off */
    if (FOES.some(f => alive(f) && f.state !== 'sleep' && hit(f)) || PREY.some(p => !p.dead && hit(p)) || (k.clear && !(hero.jump > 0) && !hero.down && !nap && nearSeg(hero.x, hero.y, [k.x0, k.y0, k.x1, k.y1])[0] < 8)) { k.boom = true; const X = k.x0, Y = k.y0; burns.push({ x: X, y: Y, t: 0 }); shake = Math.max(shake, 11); stop = 0.07; noise(X, Y, 420, 1);
      for (let i = 0; i < 40; i++) dust.push({ x: X, y: Y - 4, vx: (Math.random() - 0.5) * 300, vy: (Math.random() - 0.7) * 200, t: 0, n: 1 + (i & 1), c: ['#f2a94a', '#e2705a', '#ffe9a8', '#6b6253'][i % 4] });
      for (const f of FOES) if (alive(f) && !SCRIPTED.includes(f.state) && G2(f.x - X, f.y - Y) < 100) { if (f.state === 'sleep') f.wake = 1; f.hp -= 150; f.flash = 0.14; f.sus = 1; f.lost = 0; f.seen = [hero.x, hero.y]; f.angry = true; const a = Math.atan2(f.y - Y, f.x - X); f.kx = Math.cos(a) * 420; f.ky = Math.sin(a) * 420;
        if (f.hp <= 0) { f.hp = 0; f.state = 'dead'; f.t = 0; if (f.kind < 3) drop('cloth', f.x, f.y); skullDrop(f); } else { f.state = 'stagger'; f.t = 1.1; f.wind = 0; } }
      for (const p of PREY) if (!p.dead && G2(p.x - X, p.y - Y) < 90) { p.dead = true; p.dieT = 0; }
      if (G2(hero.x - X, hero.y - Y) < 74) hurtHero({ x: X, y: Y }, 30); } }
  traps = traps.filter(k => !k.boom);
}
function tripDraw(list, cx, cy) {
  const stake = (x, y, fat) => { vc.fillStyle = 'rgba(0,0,0,.3)'; vc.fillRect(x - 2, y, 6, 2); vc.fillStyle = Bn[2]; vc.fillRect(x - 1, y - 11, 3, 12); vc.fillStyle = Bn[4]; vc.fillRect(x - 1, y - 11, 1, 12); if (fat) { vc.fillStyle = '#3a2f22'; vc.fillRect(x - 4, y - 9, 9, 7); vc.fillStyle = '#6b4a2a'; vc.fillRect(x - 3, y - 8, 7, 5); vc.fillStyle = '#8a6a2a'; vc.fillRect(x - 3, y - 8, 2, 5); vc.fillStyle = '#b7ae96'; vc.fillRect(x - 4, y - 6, 9, 1); vc.fillStyle = '#c0553f'; vc.fillRect(x + 1, y - 11, 2, 2); } };
  const line = (x0, y0, x1, y1, a) => { vc.strokeStyle = `rgba(190,182,160,${a})`; vc.lineWidth = 1; vc.beginPath(); vc.moveTo(x0 + 0.5, y0 - 5.5); vc.lineTo(x1 + 0.5, y1 - 5.5); vc.stroke(); };
  for (const k of traps) { const a = [Math.round(k.x0 - cx), Math.round(k.y0 - cy)], b = [Math.round(k.x1 - cx), Math.round(k.y1 - cy)]; list.push([Math.min(k.y0, k.y1) - 2, () => line(...a, ...b, 0.5)]); list.push([k.y0, () => stake(...a, true)]); list.push([k.y1, () => stake(...b, false)]); }
  if (tripA) { const a = [Math.round(tripA.x - cx), Math.round(tripA.y - cy)], d = G2(hero.x - tripA.x, hero.y - tripA.y); list.push([tripA.y, () => stake(...a, true)]); list.push([Math.min(tripA.y, hero.y) - 2, () => line(...a, Math.round(hero.x - cx), Math.round(hero.y - cy) - 6, d > TRIP_MAX ? 0.15 : 0.5)]); }
}
let burns = []; const hunted = () => FOES.some(f => alive(f) && (f.state === 'chase' || f.state === 'attack') && ranged(f, hero) < 320), flaskNow = () => using() === 'flask';
// the crossbow: aim at something that walks and it shoots a bolt instead of throwing; then it must be drawn again
// the small row of slots at the bottom of the screen: what is in his hands. The one chosen decides what the round button beside Attack does
const loudRun = () => hero.running && !gear.soft; /* felt-bound boots: his running is not heard */
const PRI = ['axe', 'rod'], SEC = ['xbow', 'bow', 'club'], owns = k => k === 'xbow' ? !!gear.xbow : k === 'bow' ? !!gear.bow && !gear.xbow : !!gear[k];
const pri = () => PRI.includes(gear.pri) && owns(gear.pri) ? gear.pri : PRI.find(owns) || '', sec = () => SEC.includes(gear.sec) && owns(gear.sec) ? gear.sec : SEC.find(owns) || '';
const itemList = () => [bag.stone > 0 && ['stone', bag.stone], gear.flask > 0 && ['flask', gear.flask], (gear.trip > 0 || tripA) && ['trip', gear.trip || 0], gear.bait > 0 && ['bait', gear.bait], gear.rattle > 0 && ['rattle', gear.rattle], gear.fish > 0 && ['fish', gear.fish], gear.meat > 0 && ['meat', gear.meat], gear.stew > 0 && ['stew', gear.stew], gear.med > 0 && ['med', gear.med]].filter(Boolean);
const slotList = () => { const s = sec(); return [...(s ? [[s, shooter(s) ? gear.bolts : '']] : []), ...(pri() === 'rod' ? [['rod', '']] : []), ...itemList()]; }; /* what the R button can use: the secondary weapon first, then the bag */
const using = () => { const l = slotList(); return (l.find(e => e[0] === gear.slot) || l[0] || [''])[0]; }, shooter = k => k === 'bow' || k === 'xbow', clubOn = () => !!(hero.atk && hero.atk.club), axeOn = () => pri() === 'axe' && !clubOn(), rodOn = () => pri() === 'rod' && !clubOn(); let clubNext = false; /* the great stick hangs in his left hand: R takes it in both and swings it */
function clubStrike() { if (hero.atk || hero.down || cart.held) return; clubNext = true; strike(true); clubNext = false; }
const bolted = () => shooter(using()) && gear.bolts > 0 && !(hero.reload > 0), TOSS = ['bait', 'fish', 'meat', 'rattle'], ammo = () => { const u = using(); return u === 'stone' || u === 'flask' || bolted() || TOSS.includes(u) || u === 'club' || (u === 'rod' && !hook && !fish); };
let slotSig = '', slotHad = false;
function drawSlots(show) { const box = $('slots'), P = show ? pri() : '', S = show ? sec() : '', all = show ? itemList() : [], l = show ? slotList() : [], shot = l.some(e => shooter(e[0])); if (shot && !slotHad) gear.slot = l.find(e => shooter(e[0]))[0]; slotHad = shot; const u = using(), showS = stage === 1 && said.t_slot && !said.slotOk, CAP = 6; let items = all; if (all.length > CAP) { items = all.slice(0, CAP); const me = all.find(e => e[0] === u); if (me && !items.includes(me)) items[CAP - 1] = me; } /* more than fits: the rest stays in the bag */
  const sig = P + '/' + S + '/' + items.map(e => e.join(':')).join(',') + '|' + u + (showS ? '!' : '') + (all.length > CAP ? '+' : ''); if (sig === slotSig) return; slotSig = sig; box.hidden = !(P || S || items.length);
  const mk = (k, n, cls, name, tap) => { const b = el('button', cls); b.setAttribute('aria-label', name); b.append(icon(k), el('b', '', String(n))); b.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); tap(); hero.aim = null; }); return b; }, next = (L, k) => { const o = L.filter(owns); return o[(o.indexOf(k) + 1) % o.length]; };
  box.replaceChildren(...[P && mk(P, '', 'pri' + (P === 'rod' && u === 'rod' ? ' on' : ''), 'Right hand: ' + SLOTNAME[P], () => { if (P === 'rod' && using() !== 'rod') gear.slot = 'rod'; else { gear.pri = next(PRI, P); if (gear.pri === 'rod') gear.slot = 'rod'; } hero.armed = 3; }) /* the rod is both: Attack lashes with it, and a tap here makes R cast it */, S && mk(S, shooter(S) ? gear.bolts : '', 'sec' + (u === S ? ' on' : ''), 'Left hand: ' + SLOTNAME[S], () => { if (using() === S) gear.sec = next(SEC, S); gear.slot = sec(); }),
    ...items.map(([k, n]) => mk(k, n, (k === u ? 'on' : '') + (showS && k === 'stone' ? ' show' : ''), SLOTNAME[k], () => { if (k === 'stone' && said.t_slot) said.slotOk = 1; gear.slot = k; }))].filter(Boolean)); }
const SLOTNAME = { rod: 'Fishing rod', fish: 'Raw fish', meat: 'Raw meat', club: 'Great stick', bait: 'Bait can', stone: 'Stones', flask: 'Fire flasks', axe: 'Axe', trip: 'Tripwire charge', bow: 'Bow', xbow: 'Crossbow', stew: 'Food', med: 'Bandages' };
function boltAim(m) { let best = null, far = 350; const co = Math.cos(m.a), si = Math.sin(m.a); for (const f of [...FOES.filter(alive), ...PREY.filter(p => !p.dead)]) { const dx = f.x - hero.x, dy = (f.y - hero.y) / CAM_Y, u = dx * co + dy * si, v = Math.abs(dy * co - dx * si); if (u > 12 && u < far && v < (f.prey ? 15 : 24) + u * 0.05) { far = u; best = f; } } return best; }
const lurable = f => alive(f) && !f.pose && (f.state === 'calm' || f.state === 'look' || f.state === 'wreck' || f.state === 'lure');
function aimStart(key) { if (!playing || scene || nap || menu || cart.held || hero.down || hero.atk || busy > 0 || hero.dodge > 0 || hero.logs || !ammo()) return; hero.charge = -1; hero.aim = { a: hero.dir, d: 200, key, t: 0 }; }
function aimDrag(dx, dy) { if (!hero.aim) return; const d = Math.hypot(dx, dy); if (d < 14) return; hero.aim.a = Math.atan2(dy / CAM_Y, dx); hero.aim.d = clamp(d * 4.2, 60, FAR); }
const aimSpot = () => [hero.x + Math.cos(hero.aim.a) * hero.aim.d, hero.y + Math.sin(hero.aim.a) * hero.aim.d * CAM_Y];
function aimEnd(go) {
  const m = hero.aim; if (!m) return; const [x, y] = aimSpot(); hero.aim = null; if (!go || !ammo() || !playing || menu || hero.down) return; const mark = bolted() && m.cand && m.candT >= 1 ? m.cand : null;
  if (bolted()) { snd('shoot'); gear.bolts--; hero.reload = gear.xbow ? 1.4 : 0.9; hero.want = hero.turn = m.a; hero.toss = 1; hero.armed = 0; const d = mark ? Math.max(20, ranged(mark, hero)) : 330, x1 = mark ? mark.x : hero.x + Math.cos(m.a) * d, y1 = mark ? mark.y : hero.y + Math.sin(m.a) * d * CAM_Y; rocks.push({ x0: hero.x, y0: hero.y, x1, y1, t: 0, dur: Math.max(0.05, d / 950), up: 0, bolt: true, foe: mark || null, a: m.a }); noise(hero.x, hero.y, 50); if (!gear.bolts) say('That was the last one. A stick makes four more at the workbench.', 4); for (const p of PREY) if (!p.dead && p !== mark && ranged(p, hero) < 110) p.scare = true; return; }
  const u = using(); if (u === 'club') { clubStrike(); return; }
  if (u === 'rod') { const d = Math.min(m.d, 190), X = hero.x + Math.cos(m.a) * d, Y = hero.y + Math.sin(m.a) * d * CAM_Y; hero.want = hero.turn = m.a; if (wet(X, Y) > 10) { startFish([X, Y]); return; } // on water it is fishing; on land the hook goes looking for something to bite
    const f = boltAim(m), hitF = f && !f.prey && ranged(f, hero) < 185 ? f : null, d2 = hitF ? ranged(hitF, hero) : Math.min(d, 175); hero.toss = 1; hero.armed = 0; rocks.push({ x0: hero.x, y0: hero.y, x1: hitF ? hitF.x : hero.x + Math.cos(m.a) * d2, y1: hitF ? hitF.y : hero.y + Math.sin(m.a) * d2 * CAM_Y, t: 0, dur: Math.max(0.12, d2 / 520), up: 10, hook: true, foe: hitF, a: m.a }); return; }
  if (TOSS.includes(u)) { if (u === 'bait') gear.bait--; else gear[u]--; hero.want = hero.turn = m.a; hero.toss = 1; hero.armed = 0; rocks.push({ x0: hero.x, y0: hero.y, x1: clamp(x, 20, MAP_W - 20), y1: clamp(y, 20, MAP_H - 20), t: 0, dur: 0.32 + m.d / 560, up: 14 + m.d * 0.22, food: u }); slotSig = ''; return; }
  const fire = flaskNow(); if (!fire && !bag.stone) return;
  if (fire) gear.flask--; else bag.stone--; hero.want = hero.turn = m.a; hero.toss = 1; hero.armed = 0; rocks.push({ x0: hero.x, y0: hero.y, x1: clamp(x, 20, MAP_W - 20), y1: clamp(y, 20, MAP_H - 20), t: 0, dur: 0.32 + m.d / 560, up: 14 + m.d * 0.22, fire });
}
// ---------- game to hunt: rabbits and deer. They graze, stand still a while, and run from anything they notice ----------
const PREY = []; { const q = rng(515), mk = (kind, n) => { for (let i = 0, t = 0; i < n && t < 600; t++) { const x = 6780 + q() * 1620, y = 140 + q() * 620; if (roadDist(x, y) < 60 || wet(x, y) > -60 || room(x, y)[0] < 50 || G2(x - OUTCAMP[0], y - OUTCAMP[1]) < 250 || PREY.some(p => G2(p.x - x, p.y - y) < 120)) continue; i++; PREY.push({ prey: true, kind, x, y, dir: q() < 0.5 ? -1 : 1, state: 'still', t: q() * 4, a: 0, vx: 0, vy: 0, dead: false, taken: false, hop: q() * 6, scare: false }); } }; mk('rabbit', 15); }
// small life, only for the feel of the place: crows that lift off the road, frogs that jump into the water, moths over the grass, lights adrift in the black forest
const LIFE = []; { const q = rng(4242);
  for (const [x, y] of [[640, 330], [905, 505], [1210, 430], [1560, 500], [1880, 380], [2500, 440], [2900, 500], [5590, 300], [5720, 420], [5960, 250], [6240, 420], [6560, 420], [6800, 520], [7150, 300], [7420, 610], [7700, 330], [7990, 520], [8300, 400]]) for (let i = 0; i < 1 + (q() * 3 | 0); i++) LIFE.push({ k: 'crow', hx: x + q() * 44 - 22, hy: y + q() * 30 - 15, f: q() < 0.5 ? 1 : -1, ph: q() * 9 });
  for (let i = 0, t = 0; i < 16 && t < 600; t++) { const x = 8300 + q() * 520, y = 100 + q() * 720, w = wet(x, y); if (w > -12 && w < -3) { LIFE.push({ k: 'frog', hx: x, hy: y, f: 1, ph: q() * 9 }); i++; } }
  for (const g of OUTGRASS) if (q() < 0.5) for (let i = 0; i < 2; i++) LIFE.push({ k: 'moth', hx: g[0] + q() * 50 - 25, hy: g[1] + q() * 30 - 15, f: 1, ph: q() * 9 });
  for (let i = 0; i < 46; i++) LIFE.push({ k: 'glow', hx: 3900 + q() * 1500, hy: 120 + q() * 660, f: 1, ph: q() * 9 });
  for (let i = 0, t = 0; i < 30 && t < 400; t++) { const x = 2850 + q() * 1050, y = 150 + q() * 560; if (room(x, y)[0] > -40) { LIFE.push({ k: 'glow', hx: x, hy: y, f: 1, ph: q() * 9 }); i++; } } // fireflies in the dark forest before it
  for (const c of LIFE) Object.assign(c, { x: c.hx, y: c.hy, z: 0, s: 'sit', t: 0 }); }
// the black forest empties as he comes up to it: rabbits bolt out along the road past him, birds break from the trees, and far in under the first trees something's eyes catch the light
const FLEE = []; let fleeQ = null;
function fleeTick(dt) {
  if (stage === 1 && !gear.fled && !CAMPTEST && hero.x > 2540 && hero.x < 2900) { gear.fled = true; fleeQ = { t: 0, n: 0 }; }
  if (fleeQ) { fleeQ.t += dt; while (fleeQ.n < 13 && fleeQ.t > fleeQ.n * 0.28) { const i = fleeQ.n++, ry = hero.y + (Math.random() - 0.5) * 200;
      if (i < 8) FLEE.push({ mouse: true, x: hero.x + VW * 0.55 + Math.random() * 70, y: hero.y + (Math.random() - 0.5) * 150, th: Math.PI + (Math.random() - 0.5) * 0.7, t: Math.random() * 3, v: 105 + Math.random() * 60 });
      if (i % 2 && i !== 3 && i !== 7) FLEE.push({ x: hero.x + VW * 0.55 + Math.random() * 40, y: ry, th: Math.PI + (Math.random() - 0.5) * 0.5, t: Math.random() * 3, v: 150 + Math.random() * 50, R: new Raster(56, 56, 28, 38) });
      else LIFE.push({ k: 'crow', s: 'fly', t: 0.4, a: Math.PI + (Math.random() - 0.5) * 0.9, x: hero.x + VW * 0.5 + Math.random() * 60, y: ry, z: 14 + Math.random() * 20, hx: -9999, hy: -9999, f: -1, ph: 0 }); }
    if (fleeQ.n >= 13) fleeQ = null; }
  for (const p of FLEE) { p.t += dt * 9; p.th += Math.sin(p.t * (p.mouse ? 1.3 : 0.4)) * dt * (p.mouse ? 2.6 : 0.8); if (p.mouse) p.th += wrap(Math.PI - p.th) * dt * 1.5; p.x += Math.cos(p.th) * p.v * dt; p.y += Math.sin(p.th) * p.v * dt * CAM_Y; const [ox, oy] = pushOut(p.x, p.y, 5); p.x += ox; p.y += oy; }
  for (let i = FLEE.length - 1; i >= 0; i--) if (FLEE[i].x < hero.x - VW) FLEE.splice(i, 1);
}
function fleeDraw(list, cx, cy, blit) {
  for (const p of FLEE) { if (p.mouse) { list.push([p.y, () => { const d = Math.cos(p.th) < 0 ? -1 : 1, x = Math.round(p.x - cx), y = Math.round(p.y - cy), s = Math.sin(p.t * 2.2) > 0 ? 1 : 0; vc.fillStyle = 'rgba(0,0,0,.3)'; vc.fillRect(x - 3, y, 6, 1); vc.fillStyle = '#6f675a'; vc.fillRect(x - 3, y - 3, 6, 3); vc.fillStyle = '#8a8172'; vc.fillRect(x - 2, y - 3, 4, 1); vc.fillStyle = '#6f675a'; vc.fillRect(x + d * 3 - (d < 0 ? 1 : 0), y - 2, 2, 2); vc.fillStyle = '#a39686'; vc.fillRect(x + d * 2, y - 4, 1, 1); vc.fillStyle = '#4b4439'; for (let i = 1; i <= 4; i++) vc.fillRect(x - d * (2 + i) - (d < 0 ? 0 : 1), y - 1 - (i > 2 ? s : 0), 1, 1); }]); continue; }
    drawRabbit(p.R, { th: p.th, hop: p.t, go: 1, sit: 0, head: 0 }); list.push([p.y, () => blit(p.R, p.x, p.y)]); }
  if (stage < 3 && hero.x > 2600 && hero.x < 3120) { const a = sm(2600, 2760, hero.x) * (1 - sm(2960, 3110, hero.x)), ex = hero.x + VW * 0.36, ey = (ROAD.find(q => q[0] >= ex) || [0, 440])[1]; if (a > 0.02) list.push([9000, () => { vc.globalCompositeOperation = 'lighter';
    [[0, 0, 0], [26, -34, 1.7], [-18, 30, 3.1]].forEach(([ox, oy, ph]) => { const blink = Math.sin(time * 0.55 + ph) > 0.93 ? 0 : 1, x = Math.round(ex + ox - cx), y = Math.round(ey + oy - cy); if (!blink) return; vc.globalAlpha = a * 0.2; vc.fillStyle = '#9fb7a8'; vc.fillRect(x - 1, y - 1, 9, 4); vc.globalAlpha = a * 0.75; vc.fillStyle = '#d6ecd9'; vc.fillRect(x, y, 2, 2); vc.fillRect(x + 5, y, 2, 2); });
    vc.globalAlpha = 1; vc.globalCompositeOperation = 'source-over'; }]); }
}
function lifeTick(dt) {
  fleeTick(dt);
  for (const c of LIFE) { if (Math.abs(c.hx - hero.x) > 700 && c.s === 'sit') continue; const d = G2(c.x - hero.x, c.y - hero.y); c.t += dt;
    if (c.k === 'crow') { if (c.s === 'sit') { const near = Math.min(d, cart.held ? G2(c.x - cart.x, c.y - cart.y) : 999); if (near < (hero.running ? 120 : hero.crouch ? 34 : 70) || FOES.some(f => alive(f) && Math.abs(f.x - c.x) < 60 && ranged(f, c) < 50)) { c.s = 'fly'; c.t = 0; c.a = away(hero, c) + (Math.random() - 0.5) * 1.2; c.f = Math.cos(c.a) < 0 ? -1 : 1; } else if (Math.sin(c.t * 0.7 + c.ph) > 0.96) c.f = Math.sin(c.t * 3) > 0 ? 1 : -1; }
      else if (c.s === 'fly') { const v = 60 + c.t * 110; c.x += Math.cos(c.a) * v * dt; c.y += Math.sin(c.a) * v * dt * CAM_Y; c.z += (40 + c.t * 50) * dt; if (c.t > 3.2) { c.s = 'away'; c.t = 0; } }
      else if (c.t > 26 && G2(c.hx - hero.x, c.hy - hero.y) > 420) { c.s = 'sit'; c.x = c.hx; c.y = c.hy; c.z = 0; } }
    else if (c.k === 'frog') { if (c.s === 'sit') { if (d < (hero.crouch ? 26 : 52)) { c.s = 'fly'; c.t = 0; let a = 0, best = -99; for (let i = 0; i < 8; i++) { const w = wet(c.x + Math.cos(i * 0.785) * 22, c.y + Math.sin(i * 0.785) * 22); if (w > best) { best = w; a = i * 0.785; } } c.a = a; c.f = Math.cos(a) < 0 ? -1 : 1; } }
      else if (c.s === 'fly') { c.x += Math.cos(c.a) * 62 * dt; c.y += Math.sin(c.a) * 62 * dt; c.z = Math.sin(Math.min(1, c.t / 0.36) * Math.PI) * 9; if (c.t > 0.36) { c.s = 'away'; c.t = 0; c.z = 0; if (wet(c.x, c.y) > 0) { splash(c.x, c.y, 5); wrings.push({ x: c.x, y: c.y, t: 0, life: 1.1, r: 9 }); } } }
      else if (c.t > 20 && G2(c.hx - hero.x, c.hy - hero.y) > 300) { c.s = 'sit'; c.x = c.hx; c.y = c.hy; } }
    else { const sp = c.k === 'moth' ? 1 : 0.35; c.x = c.hx + Math.sin(c.t * 0.9 * sp + c.ph) * 22 + Math.sin(c.t * 2.3 * sp + c.ph * 2) * 8; c.y = c.hy + Math.cos(c.t * 0.7 * sp + c.ph * 1.7) * 12; c.z = 12 + Math.sin(c.t * 1.9 * sp + c.ph) * 6 + (c.k === 'moth' ? Math.sin(c.t * 9 + c.ph) * 2 : 0); } }
}
function lifeDraw(list, cx, cy, blit) {
  fleeDraw(list, cx, cy, blit);
  const P = (x, y, w, h, col) => { vc.fillStyle = col; vc.fillRect(Math.round(x) - cx, Math.round(y) - cy, w, h); };
  for (const c of LIFE) { if (c.s === 'away' || Math.abs(c.x - cx - VW / 2) > VW / 2 + 20 || Math.abs(c.y - c.z - cy - VH / 2) > VH / 2 + 20) continue;
    if (c.k === 'crow') list.push([c.s === 'fly' ? c.y + 400 : c.y, () => { const x = c.x, y = c.y - c.z, f = c.f, a = c.s === 'fly' ? clamp(1.6 - c.t * 0.5, 0, 1) : 1; vc.globalAlpha = a;
      if (c.s === 'fly') { vc.globalAlpha = a * 0.25; P(c.x - 3, c.y, 6, 2, '#000'); vc.globalAlpha = a; const up = Math.sin(c.t * 22) > 0; P(x - 2, y, 5, 2, '#0b0c0e'); P(x + f * 3, y, 1, 1, '#0b0c0e'); P(x - 6, y + (up ? -3 : 1), 4, 1, '#0b0c0e'); P(x + 3, y + (up ? -3 : 1), 4, 1, '#0b0c0e'); P(x - 4, y + (up ? -2 : 0), 3, 1, '#16181b'); P(x + 2, y + (up ? -2 : 0), 3, 1, '#16181b'); }
      else { const peck = Math.sin(c.t * 1.3 + c.ph) > 0.8 ? 1 : 0; vc.globalAlpha = 0.3; P(x - 3, y, 6, 2, '#000'); vc.globalAlpha = 1; P(x - 3, y - 3, 6, 3, '#0b0c0e'); P(x - f * 4 - (f < 0 ? 0 : 1), y - 2, 2, 1, '#0b0c0e'); P(x + f * 2 - (f < 0 ? 1 : 0), y - 5 + peck * 3, 2, 2, '#121417'); P(x + (f > 0 ? 4 : -4), y - 4 + peck * 3, 1, 1, '#4d4a3c'); P(x - 1, y, 1, 1, '#2a2620'); P(x + 1, y, 1, 1, '#2a2620'); } vc.globalAlpha = 1; }]);
    else if (c.k === 'frog') list.push([c.y, () => { const x = c.x, y = c.y - c.z; P(x - 2, y - 2, 4, 2, '#4d5f3a'); P(x - 1, y - 3, 2, 1, '#657a48'); P(x + c.f * 2 - (c.f < 0 ? 1 : 0), y - 3, 1, 1, '#1a1d16'); if (c.s === 'fly') { P(x - c.f * 3, y - 1, 2, 1, '#4d5f3a'); } }]);
    else if (c.k === 'moth') list.push([c.y + 30, () => { const x = c.x, y = c.y - c.z, w = Math.sin(c.t * 16 + c.ph) > 0; vc.globalAlpha = 0.8; P(x, y, 1, 1, '#d9d2b4'); P(x - 1, y - (w ? 1 : 0), 1, 1, '#bdb696'); P(x + 1, y - (w ? 1 : 0), 1, 1, '#bdb696'); vc.globalAlpha = 1; }]);
    else list.push([c.y + 500, () => { const x = c.x, y = c.y - c.z, b = 0.5 + 0.5 * Math.sin(c.t * 1.3 + c.ph * 3); if (b < 0.15) return; vc.globalCompositeOperation = 'lighter'; vc.globalAlpha = b * 0.22; P(x - 2, y - 2, 5, 5, '#9fc27a'); vc.globalAlpha = b * 0.5; P(x - 1, y - 1, 3, 3, '#b7d98c'); vc.globalAlpha = b; P(x, y, 1, 1, '#eaf7c8'); vc.globalAlpha = 1; vc.globalCompositeOperation = 'source-over'; }]); }
}
// two wolves cross the track ahead of him, just before the den. The second one stops in the road, turns its head and looks at him for two seconds, then looks away and runs on.
let cross = null; const crossR = [0, 1, 2].map(() => new Raster(170, 160, 85, 110));
function crossTick(dt) {
  if (!cross) { if (stage !== 2 || gear.crossed || hero.down || hero.x < 3990 || hero.x > 4300 || FOES.some(f => f.kind === 3 && f.state !== 'sleep' && alive(f))) return; gear.crossed = true;
    const X = hero.x, ry = hero.y, mk = (P, wait, stops) => ({ P, u: 0, wait, stops, v: 0, x: P[0][0], y: P[0][1], dir: Math.PI / 2, walk: 0, stride: 0, head: 0, rouse: 0.35, fade: 0, t: 0, phase: 'run', sleep: 0, fall: 0, state: 'x' });
    const [px, py] = ROAD2.find(q => q[0] > X && G2(q[0] - X, q[1] - ry) >= 112) || [X + 112, ry]; // they cross the road itself, a few metres ahead of him
    cross = [mk([[px - 70, py - 250], [px + 14, py - 6], [px + 120, py + 250]], 0.25, false), mk([[px - 95, py - 250], [px, py + 2], [px + 95, py + 250]], 1.15, true), mk([[px - 40, py - 250], [px + 40, py - 16], [px + 170, py + 240]], 0.6, false)]; for (const w of cross) if (!w.stops) w.fast = 1.45; hero.vx = hero.vy = 0; if (cart.held) cart.v *= 0.2; }
  let live = 0; for (const w of cross) { if (w.done) continue; live++; if ((w.wait -= dt) > 0) continue; const [A, B, C] = w.P, u = w.u, bx = 2 * (1 - u) * (B[0] - A[0]) + 2 * u * (C[0] - B[0]), by = 2 * (1 - u) * (B[1] - A[1]) + 2 * u * (C[1] - B[1]), len = Math.hypot(bx, by / CAM_Y) || 1;
    let want = 190 * (w.fast || 1); if (w.stops && w.phase === 'run' && u < 0.5) { const left = (0.5 - u) * len; want = left < 80 ? Math.max(0, 190 * Math.min(1, left / 80) - 6) : 190; if (left < 1.5 || (w.v < 8 && left < 14)) { w.phase = 'look'; w.t = 0; } } // it slows over its last few strides and comes to a stand
    if (w.phase === 'look') { want = 0; w.t += dt; const hold = w.t > 0.25 && w.t < 2.45; w.head += ((hold ? clamp(wrap(away(w, hero) - w.dir), -0.9, 0.9) : 0) - w.head) * ease(dt, hold ? 7 : 6); w.rouse += ((hold ? 1 : 0.35) - w.rouse) * ease(dt, 6); w.stare = hold; { const J = [[0.35, -11, 0], [0.8, -11, -8], [1.2, -6, 9], [1.65, -13, -3], [2.1, -4, 0], [2.5, 0, 0]], cur = J.filter(j => w.t >= j[0]).pop() || [0, 0, 0], n = J.indexOf(cur), since = w.t - cur[0]; w.jb = (w.jb || 0) + (cur[1] - (w.jb || 0)) * ease(dt, 16); w.js = (w.js || 0) + (cur[2] - (w.js || 0)) * ease(dt, 16); w.hop = n >= 0 && since < 0.2 ? Math.sin(since / 0.2 * Math.PI) * 6 : 0; } // startled: small springs back and from side to side, never taking its eyes off him
      if (w.t > 3.1) { w.phase = 'go'; w.head = Math.abs(w.head) < 0.05 ? 0 : w.head; } }
    else w.head *= 1 - ease(dt, 8);
    w.bt = (w.bt || w.wait * 3) + dt * (want > 0 ? 7.4 : 0); const surge = want > 0 ? 0.62 + 0.75 * Math.max(0, Math.sin(w.bt)) : 1; w.hop = want > 0 && w.v > 60 ? Math.max(0, Math.sin(w.bt)) * 7 : (w.hop || 0) * 0.8; w.sway = Math.sin(w.bt * 0.31 + w.P[0][1]) * 13 * Math.min(1, w.v / 120);
    w.v += (want * surge - w.v) * ease(dt, want > w.v ? 5 : 5.5); w.u = Math.min(1, u + w.v * dt / len); const q = w.u; w.x = (1 - q) * (1 - q) * A[0] + 2 * (1 - q) * q * B[0] + q * q * C[0]; w.y = (1 - q) * (1 - q) * A[1] + 2 * (1 - q) * q * B[1] + q * q * C[1]; w.x += -by / len * w.sway; w.y += bx / len * w.sway * CAM_Y; if (w.jb || w.js) { const a = away(hero, w), jb = w.phase === 'look' ? w.jb : (w.jb *= 1 - ease(dt, 6)), js = w.phase === 'look' ? w.js : (w.js *= 1 - ease(dt, 6)); w.x += -Math.cos(a) * jb - Math.sin(a) * js; w.y += (-Math.sin(a) * jb + Math.cos(a) * js) * CAM_Y; }
    if (w.v > 4) w.dir = wrap(w.dir + wrap(Math.atan2(by / CAM_Y, bx) - w.dir) * ease(dt, 10)); w.walk += w.v * dt * 0.105; w.stride += (Math.min(1, w.v / 150) - w.stride) * ease(dt, 8);
    w.fade = Math.min(1, w.fade + dt * 2.5, (1 - w.u) * 9); if (w.u >= 1) w.done = true; }
  if (crossHold()) { const w = cross.find(w => w.stops) || cross[0]; hero.want = away(hero, w); hero.vx = hero.vy = 0; hero.running = false; if (cart.held) { cart.v = 0; cart.om = 0; } }
  if (!live) cross = null;
}
function preyTick(dt) {
  if (hero.x < 6200 || stage !== 2) return; let near = false;
  for (const p of PREY) { if (p.dead) { p.dieT = Math.min(1, (p.dieT || 0) + dt); continue; } const d = ranged(p, hero); if (d > 620) continue; p.t -= dt; if (d < 230) near = true;
    const moving = Math.hypot(hero.vx, hero.vy) > 16, sense = (p.kind === 'deer' ? 1.25 : 1) * (hero.down ? 0 : loudRun() ? 250 : !hero.crouch ? (moving ? 150 : 110) : hero.hidden ? 24 : moving ? (hero.crawl ? 38 : 60) : 32);
    if (p.state !== 'flee' && (d < sense || p.scare || (cart.held && ranged(p, cart) < 170))) { p.state = 'flee'; p.t = 2 + Math.random() * 1.2; p.a = away(hero, p) + (Math.random() - 0.5) * 0.9; } p.scare = false;
    if (p.th === undefined) { p.th = p.a = p.a ?? Math.random() * TAU; p.go = 0; p.sit = 0; p.head = 0; p.jk = Math.random() * 9; }
    let v = 0, rate = 4; if (p.state === 'flee') { v = 172; rate = 7.5; p.jk += dt; p.a += wrap(away(hero, p) - p.a) * ease(dt, d < 120 ? 2.2 : 0.5); if (p.t <= 0) { p.state = 'still'; p.t = 2.5 + Math.random() * 3; } } // it keeps bearing away from him as it goes
    else if (p.state === 'graze') { v = 30; if (p.t <= 0) { p.state = 'still'; p.t = 3 + Math.random() * 4; } }
    else if (p.t <= 0) { p.state = 'graze'; p.t = 1.4 + Math.random() * 2.2; p.a = p.th + (Math.random() - 0.5) * 2.6; }
    if (v) { if (p.x < 6740) p.a = 0; else if (p.x > 8440 || wet(p.x + Math.cos(p.a) * 40, p.y + Math.sin(p.a) * 40) > -30) p.a += Math.PI * 0.6 * Math.min(1, dt * 12); if (p.y < 130) p.a = Math.abs(p.a) > 0.01 ? Math.abs(wrap(p.a)) : 1; else if (p.y > 780) p.a = -Math.abs(wrap(p.a)); }
    const jink = p.state === 'flee' ? Math.sin(p.jk * 5.2) * 0.6 + Math.sin(p.jk * 2.3 + 1) * 0.3 : 0, dth = wrap(p.a + jink - p.th); p.th = wrap(p.th + clamp(dth, -rate * dt, rate * dt)); // it turns as it bounds, and jinks from side to side when it is chased
    const push = Math.max(0, Math.sin(p.hop)), sp = v * (p.state === 'flee' ? 0.5 + 0.75 * push : push * 1.6) * Math.max(0.3, Math.cos(dth)); // each bound carries it forward; it gathers itself between them
    if (v) { p.x += Math.cos(p.th) * sp * dt; p.y += Math.sin(p.th) * sp * dt * CAM_Y; const [ox, oy] = pushOut(p.x, p.y, 5); p.x += ox; p.y += oy; if (Math.hypot(ox, oy) > 0.5) p.a += 1.4 * dt * 8; }
    p.go += ((p.state === 'flee' ? 1 : p.state === 'graze' ? 0.55 : 0) - p.go) * ease(dt, 9); const wary = p.state === 'still' && d < 260 && !hero.hidden; p.sit += ((wary ? 1 : 0) - p.sit) * ease(dt, 4); p.head += ((wary ? clamp(wrap(away(p, hero) - p.th), -1.3, 1.3) : 0) - p.head) * ease(dt, 5); // it sits up and turns its head to listen
    if (p.state === 'still') { const q = ((p.hop % TAU) + TAU) % TAU; p.hop = q < 0.05 || q > TAU - 0.05 ? 0 : p.hop + dt * 9; } else
    p.hop += dt * (p.state === 'flee' ? 15 : 7.5); }
  if (near && !hero.running) once('prey', 'Game. Crouch and come slowly, through the grass if you can. When it stands still, aim with Throw and shoot.', 8);
}
// ---------- fishing: cast, watch the float, and strike when it goes under ----------
let fish = null, wrings = [];
const DEADZ = [[8290, 830, 60], [8640, 800, 70], [8960, 830, 80]]; // stretches of the lake where nothing lives
function fishSpot() { if (hero.x < 8280 || hero.logs || hero.carry || cart.held || hero.crouch) return null; const w = wet(hero.x, hero.y); if (w < -30) return null; const gx = wet(hero.x + 3, hero.y) - wet(hero.x - 3, hero.y), gy = wet(hero.x, hero.y + 3) - wet(hero.x, hero.y - 3), g = Math.hypot(gx, gy) || 1; for (const d of [70, 58, 46]) { const x = hero.x + gx / g * (d - w), y = hero.y + gy / g * (d - w) * CAM_Y; if (wet(x, y) > 14) return [x, y]; } return null; }
const nibbles = w => [0.3 + Math.random() * 0.2, 0.62 + Math.random() * 0.2].filter(() => Math.random() < 0.75).map(k => k * w);
// the old landing stage: tarred posts, two long beams, grey planks worn pale down the middle, a wide head with mooring posts, and a boat that will not float again
let pierCv = null; function pierPic() { if (pierCv) return pierCv;
  const [x0, y0, x1, y1] = PIER, L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L, M = 60, X = Math.floor(Math.min(x0, x1)) - M, Y = Math.floor(Math.min(y0, y1)) - M, cv = document.createElement('canvas'); cv.width = Math.abs(x1 - x0) + 2 * M | 0; cv.height = Math.abs(y1 - y0) + 2 * M | 0; const c = cv.getContext('2d'), q = rng(77), at = (t, s) => [x0 + ux * t - uy * s - X, y0 + uy * t + ux * s - Y], px = (t, s, col, w = 1.3, h = 1.3) => { const [a, b] = at(t, s); c.fillStyle = col; c.fillRect(Math.round(a), Math.round(b), w, h); };
  const PL = ['#4a463f', '#565149', '#625c52', '#6e685c', '#7c7567', '#8a8272'], TAR = ['#1c1b1a', '#2a2826', '#3a3632'], hw = t => t > L - 38 ? 24 : 13;
  for (let t = 14; t < L + 3; t++) for (let s = -hw(t) - 1; s <= hw(t) + 1; s++) { const [a, b] = at(t, s); c.fillStyle = 'rgba(8,12,16,0.42)'; c.fillRect(Math.round(a) + 3, Math.round(b) + 5, 1.3, 1.3); } // its shadow on the water
  const post = (t, s, tall) => { const [a, b] = at(t, s), x = Math.round(a), y = Math.round(b); c.fillStyle = 'rgba(8,12,16,0.4)'; c.fillRect(x - 1, y + 2, 6, 4); c.fillStyle = TAR[0]; c.fillRect(x - 3, y - tall, 6, tall + 3); c.fillStyle = TAR[1]; c.fillRect(x - 2, y - tall, 4, tall + 2); c.fillStyle = TAR[2]; c.fillRect(x - 2, y - tall, 2, tall); c.fillStyle = PL[3]; c.fillRect(x - 2, y - tall - 1, 4, 2); c.fillStyle = PL[1]; c.fillRect(x - 1, y - tall, 2, 1); };
  for (let t = 20; t < L - 40; t += 30) for (const s of [-15, 15]) post(t, s, 3); // the posts under it show at the sides
  for (let t = -8; t < L + 1; t++) { const w = hw(t), k = Math.floor((t + 8) / 5), gap = (t + 8) % 5 === 0, gone = k === 9 || k === 17, tone = (k * 7 + (k % 3)) % 3, over = q() < 0.5 ? 1 : 0, lo = k === 13 ? -w + 4 : -w - (k % 4 === 1 ? 1 : 0), hi = w + (k % 5 === 2 ? 1 : 0);
    for (let s = -w; s <= w; s++) if (Math.abs(s) === w - 2 && t > 2) px(t, s, TAR[1]); // the long beams show through gaps
    if (gone && t < L - 38) { for (const s of [-w + 2, w - 2]) px(t, s, TAR[2]); continue; }
    for (let s = lo; s <= hi; s++) { const worn = Math.abs(s) < 5 ? 1 : 0, edge = s === lo || s === hi; px(t, s, gap ? PL[0] : edge ? PL[1] : PL[2 + tone + worn - (q() < 0.07 ? 1 : 0)]); }
    if (!gap && (t + 8) % 5 === 2) for (const s of [-w + 2, w - 2]) px(t, s, TAR[0], 1, 1); } // nail heads
  for (const s of [-23, 23]) for (const t of [L - 37, L - 1]) post(t, s, 7); post(L - 18, -24, 5); // mooring posts round the head
  { const [a, b] = at(L - 10, 15), x = Math.round(a), y = Math.round(b); c.strokeStyle = '#8f8266'; c.lineWidth = 1.3; for (const rr of [4.5, 3, 1.5]) { c.beginPath(); c.ellipse(x, y, rr, rr * 0.8, 0, 0, 7); c.stroke(); } c.fillStyle = '#5d4a33'; c.fillRect(x - 15, y - 3, 6, 5); c.fillStyle = '#7b6445'; c.fillRect(x - 14, y - 4, 4, 2); c.fillStyle = '#2b2620'; c.fillRect(x - 14, y - 3, 4, 1); } // a coil of rope and a bucket
  { const [a, b] = at(L - 18, -24); c.strokeStyle = '#8f8266'; c.lineWidth = 1; c.beginPath(); c.moveTo(a, b - 3); const [e, f] = at(L - 34, -44); c.quadraticCurveTo(a - 6, b + 6, e, f); c.stroke(); // the painter, down to the boat
    c.save(); c.translate(e - 4, f + 4); c.rotate(Math.atan2(uy, ux) + 0.35); c.fillStyle = 'rgba(8,12,16,0.4)'; c.beginPath(); c.ellipse(2, 3, 22, 9, 0, 0, 7); c.fill(); c.fillStyle = '#3b2f22'; c.beginPath(); c.ellipse(0, 0, 21, 8.5, 0, 0, 7); c.fill(); c.fillStyle = '#5d4a33'; c.beginPath(); c.ellipse(0, 0, 19, 7, 0, 0, 7); c.fill(); c.fillStyle = '#22303a'; c.beginPath(); c.ellipse(1, 0.5, 16, 5, 0, 0, 7); c.fill(); c.fillStyle = '#2d3f4a'; c.beginPath(); c.ellipse(4, 1, 9, 3, 0, 0, 7); c.fill(); c.fillStyle = '#6e5a3e'; for (const bx of [-8, 3]) c.fillRect(bx, -6, 3, 12); c.fillStyle = '#7b6445'; c.fillRect(-20, -1, 4, 2); c.restore(); } // swamped to the gunwales
  for (let i = 0; i < 26; i++) { const s = (i % 2 ? 1 : -1) * (16 + q() * 18), t = -6 + q() * 16, [a, b] = at(t, s), h = 5 + q() * 6 | 0; c.fillStyle = ['#3f4a36', '#4c5840', '#5a6648'][i % 3]; c.fillRect(Math.round(a), Math.round(b) - h, 1, h); if (i % 4 === 0) { c.fillStyle = '#4a3a2a'; c.fillRect(Math.round(a), Math.round(b) - h - 2, 1.5, 3); } } // rushes where it leaves the bank
  return pierCv = { cv, x: X, y: Y }; }
function startFish(at) { const a = Math.atan2((at[1] - hero.y) / CAM_Y, at[0] - hero.x); hero.want = hero.turn = a; hero.vx = hero.vy = 0; hero.charge = -1; hero.aim = null; fish = { dead: DEADZ.some(z => G2(z[0] - at[0], z[1] - at[1]) < z[2]), good: !!PIER && G2(hero.x - PIER[2], hero.y - PIER[3]) < 34, phase: 'cast', t: 0, a, tx: at[0], ty: at[1], bx: hero.x, by: hero.y, z: 22, wait: 0, nib: [], nibT: 0, dip: 0, got: false }; fish.snag = !gear.spoon && !fish.dead && ((gear.casts = (gear.casts || 0) + 1) >= 3 || Math.random() < 0.25); once('fish', 'Watch the float. One small ring: it is only nosing the bait. When the float is dragged under and the line runs in circles, pull up!', 9); }
function splash(x, y, n) { snd('splash', x, y, { v: Math.min(1, 0.4 + n * 0.1), gap: 0.12 }); for (let i = 0; i < n; i++) dust.push({ x, y, vx: (Math.random() - 0.5) * 70, vy: -20 - Math.random() * 60, t: 0, n: 1, c: ['#cfe3dc', '#9fc0bb', '#e9f3ee'][i % 3] }); }
function fishStop() { const f = fish; if (!f || f.phase === 'reel') return; if (f.phase === 'snag') { fish = null; gear.casts = 0; say('You let the line go slack. Whatever it is stays down there.', 3); return; } if (f.phase === 'cast') { fish = null; return; } f.phase = 'reel'; f.t = 0; }
function fishTap() { const f = fish; if (!f || f.phase === 'cast' || f.phase === 'reel') return; if (f.phase === 'snag') { f.tug = (f.tug || 0) + 1; f.dip = 3; splash(f.tx, f.ty, 4); shake = Math.min(3, shake + 1.5); if (f.tug >= 8) { f.got = 'spoon'; f.phase = 'reel'; f.t = 0; splash(f.tx, f.ty, 18); wrings.push({ x: f.tx, y: f.ty, t: 0, life: 0.9, r: 22, bold: true }); } return; } if (f.phase === 'bite') { f.got = true; splash(f.tx, f.ty, 16); wrings.push({ x: f.tx, y: f.ty, t: 0, life: 0.9, r: 20, bold: true }); } else if (f.nibT > 0) say('Too soon! It was only nosing the bait.', 3); else return; f.phase = 'reel'; f.t = 0; }
function fishTick(dt) {
  wrings = wrings.filter(w => (w.t += dt / w.life) < 1);
  if (camX > 8000 && camX < 9400 && Math.random() < dt * 0.45) { const x = LAKE.x + (Math.random() - 0.5) * LAKE.rx * 1.7, y = LAKE.y + (Math.random() - 0.5) * LAKE.ry * 1.6; if (wet(x, y) > 14 && !DEADZ.some(z => G2(z[0] - x, z[1] - y) < z[2])) wrings.push({ x, y, t: 0, life: 1.7, r: 8 + Math.random() * 5 }); } // something rises, out on the lake
  const f = fish; if (!f) return; f.t += dt; if (hero.down || hero.hurt > 0.6 || menu || nap || cart.held || hero.dodge > 0 || hero.atk) { fish = null; return; }
  hero.vx = hero.vy = 0; hero.want = f.a; hero.armed = 0;
  if (f.phase === 'cast') { hero.toss = f.t < 0.34 ? -1 : 0.9; const k = clamp((f.t - 0.34) / 0.55, 0, 1); f.bx = hero.x + (f.tx - hero.x) * k; f.by = hero.y + (f.ty - hero.y) * k; f.z = 24 * (1 - k) + Math.sin(k * Math.PI) * 34;
    if (k >= 1) { f.phase = 'wait'; f.t = 0; f.wait = f.dead ? 7.5 : (2.8 + Math.random() * 4.4) * (f.good ? 0.45 : 1); f.nib = f.dead ? [] : nibbles(f.wait); f.z = 0; splash(f.tx, f.ty, 5); wrings.push({ x: f.tx, y: f.ty, t: 0, life: 1, r: 12 }); } }
  else if (f.phase === 'wait') { hero.toss = 0.5; f.bx = f.tx; f.by = f.ty; f.nibT = Math.max(0, f.nibT - dt); f.dip = f.nibT > 0.18 ? 1 : 0; /* a nibble is one dip */
    if (f.nib.length && f.t > f.nib[0]) { f.nib.shift(); f.nibT = 0.4; wrings.push({ x: f.tx, y: f.ty, t: 0, life: 0.8, r: 7 }, { x: f.tx, y: f.ty, t: -0.35, life: 0.55, r: 5 }); } /* one ring, and a fainter one after it */
    if (f.dead && f.t > f.wait) { say('Nothing stirs. Dead water: try where the rings rise.', 4); f.phase = 'reel'; f.t = 0; }
    else if (f.t > f.wait && f.snag) { f.phase = 'snag'; f.t = 0; f.tug = 0; f.nibT = 0; say('Stuck fast on something. Keep pulling!', 4); wrings.push({ x: f.tx, y: f.ty, t: 0, life: 1, r: 14, bold: true }); }
    else if (f.t > f.wait) { f.phase = 'bite'; f.t = 0; f.nibT = 0; f.dip = 4; splash(f.tx, f.ty, 7); for (const k of [0, 0.22, 0.44]) wrings.push({ x: f.tx, y: f.ty, t: -k, life: 1.25, r: 27, bold: true }); }
}
  else if (f.phase === 'snag') { hero.toss = 0.5 - 0.25 * clamp(f.tug / 8, 0, 1) - (f.dip > 0 ? 0.25 : 0); f.dip = Math.max(0, f.dip - dt * 14); f.tug = Math.max(0, f.tug - dt * 1.1); }
  else if (f.phase === 'bite') { hero.toss = 0.5; f.dip = 4; f.bx = f.tx + Math.cos(f.t * 8) * 6 * Math.min(1, f.t * 5); f.by = f.ty + Math.sin(f.t * 8) * 3.5 * Math.min(1, f.t * 5); if (Math.random() < dt * 9) splash(f.bx, f.by, 2); if (f.t > 1.5) { f.bx = f.tx; f.by = f.ty; f.phase = 'wait'; f.t = 0; f.dip = 0; f.wait = 2.6 + Math.random() * 3.6; f.nib = nibbles(f.wait); say('Too slow. It took the bait and went.', 3); } }
  else { hero.toss = -0.7; const k = clamp(f.t / 0.6, 0, 1); f.dip = 0; f.bx = f.tx + (hero.x - f.tx) * k; f.by = f.ty + (hero.y - f.ty) * k; f.z = Math.sin(k * Math.PI) * (f.got ? 38 : 16) + 22 * k;
    if (k >= 1) { if (f.got === 'spoon') { gear.spoon = true; gear.lure = 2; pops.push({ kind: 'spoon', x: hero.x, y: hero.y - 34, tx: hero.x, ty: hero.y - 24, t: 0 }); say('An old pike spoon with a hook like a claw. It is on your line now.', 6); } else if (f.got) { gear.fish++; pops.push({ kind: 'fish', x: hero.x, y: hero.y - 34, tx: hero.x, ty: hero.y - 24, t: 0 }); say(gear.fish === 1 ? 'A fish! Grill it at a camp fire for a meal.' : `A fish! That makes ${gear.fish}.`, 4); } fish = null; } }
}
function rockTick(dt) {
  if (hero.aim) { const m = hero.aim; if (cart.held || hero.down || hero.dodge > 0 || !ammo()) hero.aim = null; else { if (m.key) { m.t += dt; m.a = hero.dir; m.d = Math.min(FAR, 110 + m.t * 230); } else hero.want = m.a; if (bolted()) { const c = boltAim(m); if (c && c === m.cand) m.candT += dt; else { m.cand = c; m.candT = 0; } } } }
  { const aimed = hero.aim && shooter(using()) ? 1 : 0; hero.raise = (hero.raise || 0) + (((aimed || hero.reload > (gear.xbow ? 1.1 : 0.6)) ? 1 : 0) - (hero.raise || 0)) * ease(dt, 13); hero.pull = aimed && !(hero.reload > 0) ? Math.min(1, (hero.pull || 0) + dt * 3.4) : (hero.pull || 0) * Math.exp(-dt * 30); } // the bow comes up, the string comes back to his cheek; it stays up a moment after the shot
  if (gateT > 0) { // he has hold of the gate: while the button is held, every step back drags it further open
    const back = Math.max(0, Math.hypot(hero.x - GATE2[0], hero.y - GATE2[1]) - Math.hypot(gateAt[0] - GATE2[0], gateAt[1] - GATE2[1])); hero.reach = 1; hero.vx *= 0.45; hero.vy *= 0.45; hero.want = hero.turn = Math.atan2((GATE2[1] - hero.y) / CAM_Y, GATE2[0] - 20 - hero.x); gear.gateA = Math.max(gear.gateA || 0, clamp(back / 34, 0, 1));
    if (gear.gateA >= 1) { gear.gate = true; gateT = 0; noise(hero.x, hero.y, 120); shake = Math.max(shake, 1); } else if (!gateHeld || G2(hero.x - GATE2[0], hero.y - GATE2[1]) > 110) gateT = 0; }
  hero.headYaw = (hero.headYaw || 0) + ((cart.held ? clamp(wrap(hero.dir - cart.th) * 2.6, -0.75, 0.75) : 0) - (hero.headYaw || 0)) * ease(dt, 2.2);
  hero.reload = Math.max(0, (hero.reload || 0) - dt);
  hero.toss += ((hero.aim ? -1 : 0) - hero.toss) * ease(dt, hero.aim ? 14 : 6); if (Math.abs(hero.toss) < 0.02) hero.toss = 0;
  for (const k of rocks) if ((k.t += dt / k.dur) >= 1) land(k); rocks = rocks.filter(k => k.t < 1); burns = burns.filter(b => (b.t += dt) < 3.2);
}
// ---------- the hook on land, and things thrown to be eaten ----------
const LURES = [['hook', 'Plain hook', 0.4], ['wobbler', 'Wobbler', 0.55], ['spoon', 'Pike spoon', 0.7]], lureHas = i => i === 0 || (i === 1 ? gear.wob : gear.spoon); // what sits on the end of his line: how much of a walker a pull takes
let RATTLES = []; function rattleTick(dt) { RATTLES = RATTLES.filter(q => (q.t += dt) < 9); for (const q of RATTLES) if (q.t > 2.5 && q.t < 8 && (q.c = (q.c || 0) - dt) <= 0) { q.c = 0.45; snd('rattle', q.x, q.y); noise(q.x, q.y, 200); for (const f of FOES) if (alive(f) && f.kind < 3 && ['calm', 'look', 'search'].includes(f.state) && G2(f.x - q.x, f.y - q.y) < 230) { f.state = 'lure'; f.goal = [q.x, q.y]; f.t = 6.5; f.sus = 0; f.stuck = 0; f.body = null; } } }
// dry twigs under the black trees: walked on upright they snap, and everything near hears it. Bent low he steps between them
const SNAPS = []; let twigsMade = false; function twigTick() { if (!twigsMade) { twigsMade = true; let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 900 && SNAPS.length < 46; i++) { const x = 3300 + rnd() * 2050, y = 140 + rnd() * (MAP_H - 280); if (room(x, y)[0] > 10 && !CAMPS.some(c => G2(c.x - x, c.y - y) < 130) && !SNAPS.some(q => G2(q.x - x, q.y - y) < 60)) SNAPS.push({ x, y, b: false }); } for (const [x, y] of [[330, 420], [360, 300], [395, 470], [455, 430], [480, 250], [505, 520], [540, 380], [420, 740], [470, 130], [530, 760]]) SNAPS.push({ x: SAND_X + x, y, b: false }); }
  if ((hero.x < 3250 || hero.x > 5400) && stage !== 3 || hero.crouch || hero.jump || hero.down || Math.hypot(hero.vx, hero.vy) < 22) return; for (const q of SNAPS) if (!q.b && G2(q.x - hero.x, q.y - hero.y) < 8) { q.b = true; snd('twig', q.x, q.y); noise(q.x, q.y, 185, 1); shake = Math.max(shake, 1.5); for (let i = 0; i < 4; i++) dust.push({ x: q.x, y: q.y, vx: (Math.random() - 0.5) * 50, vy: (Math.random() - 0.7) * 30, t: 0, n: 1, c: '#8a7c5e' }); once('twig', 'Dry twigs, and the snap carries. Cross them bent low, or step around.', 6); } }
let hook = null, BAITS = []; const headZ = f => f.kind === 7 ? 100 : f.kind === 3 ? 13 : f.kind === 6 ? 46 : f.kind === 4 ? 34 : f.kind === 5 ? 10 : 33; // how high its head is, for the hook
function landHook(k) { const f = k.foe; if (f && alive(f)) { hook = { f, t: 0, back: 0 }; f.flash = 0.06; f.kx += Math.cos(k.a) * 90; f.ky += Math.sin(k.a) * 90; if (f.state === 'sleep') f.wake = 1; f.hp1 = Math.max(f.hp1 || 0, f.hp); f.sus = Math.max(f.sus || 0, 0.7); f.seen = [hero.x, hero.y]; shake = Math.max(shake, 2); for (let i = 0; i < 4; i++) dust.push({ x: f.x, y: f.y - headZ(f), vx: (Math.random() - 0.5) * 50, vy: -Math.random() * 40, t: 0, n: 1, g: true }); say('Hooked. Press Attack to pull.', 2.6); } }
function pullHook() { if (!alive(hook.f)) { hook = null; return; } const f = hook.f, a = away(f, hero); hero.toss = 1; hero.want = hero.turn = away(hero, f); hurtFoe(f, f.kind < 3 ? Math.max(24, (f.hp1 || f.hp) * LURES[gear.lure || 0][2]) : 24, true, 1, false); f.kx = Math.cos(a) * 520; f.ky = Math.sin(a) * 520; f.jolt = 30; f.joltA = a; if (alive(f)) { f.state = 'stagger'; f.t = 1.15; } hook.back = 0.2; stop = 0.2; shake = Math.min(shake, 5); for (let i = 0; i < 22; i++) { const q = a + (Math.random() - 0.5) * 0.9, v = 60 + Math.random() * 110; dust.push({ x: f.x, y: f.y - 18, vx: Math.cos(q) * v, vy: Math.sin(q) * v * 0.8 - 20, t: 0, n: Math.random() < 0.4 ? 3 : 2, c: [Bn[3], Bn[4], '#8f9a86', '#6b2f2a'][Math.random() * 4 | 0] }); } } // it lurches towards him as the barb tears free, then its head snaps back
function hookTick(dt) { BAITS = BAITS.filter(b => (b.t -= dt) > 0); if (!hook) return; const f = hook.f; hook.t += dt; if (hook.back > 0) { if ((hook.back -= dt) <= 0) { if (alive(f)) { const a = away(hero, f); f.kx = Math.cos(a) * 430; f.ky = Math.sin(a) * 430; f.jolt = 24; f.joltA = a; } hook = null; } return; } if (!alive(f) || hero.down || ranged(f, hero) > 250 || hook.t > 7 || using() !== 'rod' || cart.held) hook = null; }
function landFood(k) { const x = k.x1, y = k.y1, kind = k.food; if (kind === 'rattle') { if (wet(x, y) > 6) splash(x, y, 6); else RATTLES.push({ x, y, t: 0 }); return; } if (wet(x, y) > 6) { splash(x, y, 6); if (kind !== 'fish') return; } BAITS.push({ kind, x, y, t: kind === 'bait' ? 12 : 16 }); noise(x, y, 40);
  for (const f of FOES) { if (!alive(f)) continue; const q = G2(f.x - x, f.y - y);
    if (kind === 'bait' && (f.kind === 1 || f.kind === 2) && q < 300 && ['calm', 'look', 'lure', 'chase', 'wreck', 'search'].includes(f.state)) { f.state = 'lure'; f.goal = [x, y]; f.t = 10; f.sus = 0; f.lost = 9; f.stuck = 0; once('baited', 'It smells the bait and goes to it. Not for long.', 4); }
    if (kind === 'meat' && f.kind === 3 && q < 300 && (f.state === 'calm' || f.state === 'look') && f.sus < 0.95) { f.state = 'lure'; f.goal = [x, y]; f.t = 9; f.sus = 0; f.guard = false; f.stuck = 0; once('meated', 'Meat. The wolves that are not yet after you would rather have that.', 4.5); }
    if (kind === 'fish' && f.kind === 6 && q < 92 && ['calm', 'lure', 'chase'].includes(f.state)) { f.state = 'eat'; f.et = 0; f.goal = [x, y]; once('fed', 'It cannot leave a fish alone. Go, while it eats.', 4); } } }
function land(k) {
  if (k.hook) return landHook(k); if (k.food) return landFood(k);
  if (k.bolt && k.foe?.prey) { const p = k.foe; if (!p.dead) { p.dead = true; p.vx = p.vy = 0; for (let i = 0; i < 8; i++) dust.push({ x: p.x, y: p.y - 6, vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.8) * 40, t: 0, n: 1, g: true }); for (const o of PREY) if (!o.dead && ranged(o, p) < 150) o.scare = true; once('kill2', p.kind === 'deer' ? 'The deer goes down. Walk up and take the meat.' : 'Got it. Walk up and take it.', 4); } return; }
  if (k.bolt) { const f = k.foe; if (f && alive(f)) { const unaware = f.state !== 'chase' && f.state !== 'attack' && f.state !== 'stagger' && f.sus < 1; if (f.state === 'sleep') { f.wake = 1; f.state = 'look'; f.t = 2; } hurtFoe(f, gear.xbow ? 45 : 28, true, 1, unaware); } else for (let i = 0; i < 5; i++) dust.push({ x: k.x1, y: k.y1, vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.7) * 26, t: 0, n: 1, g: true }); return; }
  if (k.fire) { // glass breaks, the oil catches: everything close is burned and thrown back, and the whole wood hears it
    burns.push({ x: k.x1, y: k.y1, t: 0 }); shake = Math.max(shake, 7); noise(k.x1, k.y1, 300, 1); for (let i = 0; i < 22; i++) dust.push({ x: k.x1, y: k.y1, vx: (Math.random() - 0.5) * 170, vy: (Math.random() - 0.75) * 110, t: 0, n: 1 + (i & 1), c: ['#f2a94a', '#e2705a', '#ffe9a8'][i % 3] });
    for (const f of FOES) if (alive(f) && !SCRIPTED.includes(f.state) && G2(f.x - k.x1, f.y - k.y1) < 66) { if (f.state === 'sleep') f.wake = 1; f.hp -= 70; f.flash = 0.12; f.sus = 1; f.lost = 0; f.seen = [hero.x, hero.y]; const a = Math.atan2(f.y - k.y1, f.x - k.x1); f.kx = Math.cos(a) * 300; f.ky = Math.sin(a) * 300;
      if (f.hp <= 0) { f.hp = 0; f.state = 'dead'; f.t = 0; if (f.kind < 3) drop('cloth', f.x, f.y); skullDrop(f); } else if (f.state !== 'sleep') { f.state = 'stagger'; f.t = 0.9; f.wind = 0; } }
    return; }
  let x = k.x1, y = k.y1; for (let i = 0; i < 6; i++) { const [ox, oy] = pushOut(x, y, 9); x += ox; y += oy; } RES.push({ id: RES.length, kind: 'drop', x, y, items: ['stone'], search: false, shake: 0 }); // it can be picked up again
  for (let i = 0; i < 9; i++) dust.push({ x: k.x1, y: k.y1, vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.7) * 34, t: 0, n: 1 + (i & 1), g: roadDist(k.x1, k.y1) > 40 }); rings.push({ x: k.x1, y: k.y1, t: 0 }); snd('thud', k.x1, k.y1);
  let n = 0; for (const f of FOES) if (lurable(f) && G2(f.x - k.x1, f.y - k.y1) < LURE) { n++; f.state = 'lure'; f.t = LURE_TIME; f.goal = [x, y]; f.sus = 0.3; f.heard = null; f.stuck = 0; f.alert = LURE_TIME + ALERT_TIME; startle(f, x, y); }
  if (n) once('lure', 'It has turned to the stone. You have four seconds.', 5.5);
}
let rings = [];
// ---------- felling ----------
const treeR = new Map(), CHOPS = 5; // each tree keeps its own drawing, only redrawn when something about it changes
function layLog(x, y, a) { const [ox, oy] = pushOut(x, y, 8); RES.push({ id: RES.length, kind: 'log', x: x + ox, y: y + oy, a, items: ['log'], search: false, shake: 0 }); }
function dropLogs() { for (; hero.logs; hero.logs--) { const s = hero.logs > 1 ? -1 : 1; layLog(hero.x - Math.sin(hero.dir) * 15 * s, hero.y + Math.cos(hero.dir) * 13 * s, hero.dir); noise(hero.x, hero.y, 90); for (let i = 0; i < 4; i++) dust.push({ x: hero.x, y: hero.y, vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 20, t: 0, n: 2 }); } }
// a small dead tree: a blow breaks wood off it, an axe takes all of it at once
const small = t => (t.v >= 6 && t.v < 9) || t.v >= 15, cutKey = t => t.x + '|' + t.y; let cutSeen = null;
function fellBush(t) { t.cut = true; gear.cut = [...gear.cut, cutKey(t)]; cutSeen = gear.cut; noise(t.x, t.y, 170); shake = Math.max(shake, 2); for (let i = 0; i < 14; i++) splinter(t.x + (Math.random() - 0.5) * 26, t.y - 6 - Math.random() * 22); for (let i = 0; i < 3; i++) { if (bagRoom('wood') > 0) { bag.wood++; pops.push({ kind: 'wood', x: t.x, y: t.y - 10, tx: hero.x, ty: hero.y - 24, t: -0.12 * i }); } else drop('wood', t.x, t.y); } once('bush', 'One blow of the axe and it is in pieces.', 3); }
function knock(r) {
  r.shake = 0.3; noise(r.x, r.y, 120); shake = Math.max(shake, 1.2); for (let i = 0; i < 5; i++) splinter(r.x, r.y - 14);
  const room = r.items.length ? bagRoom(r.items[0]) : 0; if (room < 1) { (cart.found && !cart.dead ? once('bagfull', 'Your bag is full. Walk up to the cart and press Load.', 4) : once('bagfull0', 'Your bag is full.', 3)); return; }
  r.hits = (r.hits || 0) + 1; r.items.splice(0, Math.min(room, gear.axe || r.hits > 1 ? r.items.length : 1)).forEach((k, i) => { bag[k]++; pops.push({ kind: k, x: r.x, y: r.y - 8, tx: hero.x, ty: hero.y - 24, t: -0.12 * i }); });
}
function chop(r, n, side) {
  snd('chop', r.x, r.y);
  const a = away(r, hero), x = r.x + Math.cos(a) * 8, y = r.y + Math.sin(a) * 7 - 7; stop = 0.05; shake = Math.max(shake, 2.2); r.shake = 0.25;
  if (!gear.axe) { noise(r.x, r.y, 110); once('needaxe', 'Your staff only marks the bark. You need an axe.', 3.5); return; }
  r.cuts = (r.cuts || 0) + n * (gear.sharp ? 1.7 : 1); r.from = a; noise(r.x, r.y, 190); bursts.push({ x, y, a: a - side * 0.8, t: 0, big: false });
  for (let i = 0; i < 9; i++) { const q = a - side * (0.3 + Math.random()), v = 40 + Math.random() * 70; dust.push({ x, y, vx: Math.cos(q) * v, vy: Math.sin(q) * v * 0.8 - 22, t: 0, n: 2, c: Bn[4 + (Math.random() * 3 | 0)] }); }
  for (let i = 0; i < 5; i++) leafBit(r.x + (Math.random() - 0.5) * 50, r.y - 45 - Math.random() * 25, 8);
  if (r.cuts < CHOPS) return;
  // it goes away from him, and lies where there is open ground and nothing of his to crush
  let best = -1e9, th = a + Math.PI; for (let k = 0; k < 32; k++) { const q = k / 32 * TAU, off = Math.abs(wrap(q - a)); if (off < 1) continue; let v = -Math.abs(wrap(q - a - Math.PI)) * 0.7; for (const d of [30, 60, 90, 120, 145]) { const X = r.x + Math.cos(q) * d, Y = r.y + Math.sin(q) * d * CAM_Y, [ox, oy] = pushOut(X, Y, 9); v -= Math.min(2, Math.hypot(ox, oy) / 12); if (!cart.dead && G2(cart.x - X, cart.y - Y) < 62) v -= 4; for (const c of CAMPS) if (G2(c.x - X, c.y - Y) < 45 || (c.tent && gear.tent && G2(c.tent[0] - X, c.tent[1] - Y) < 60)) v -= 4; } if (v > best) { best = v; th = q; } }
  r.fell = { t: 0, a: 0.04, v: 0, th, down: 0 }; hero.next = false; noise(r.x, r.y, 230); once('timber', 'It is coming down. Stand clear!', 2);
}
const leafBit = (x, y, v) => dust.push({ x, y, vx: (Math.random() - 0.5) * v * 2, vy: (Math.random() - 0.3) * v, t: -Math.random() * 0.6, n: 2, c: G[2 + (Math.random() * 4 | 0)] });
function fellTick(r, dt) {
  const f = r.fell; f.t += dt; if (f.down) { f.down += dt; if (f.a < 1.5 || f.v < 0) { f.v += 9 * dt; f.a = Math.min(1.5, f.a + f.v * dt); if (f.a >= 1.5) f.v = 0; } if (f.down > 0.9) { r.fell = null; treeR.delete(r); } return; }
  f.v += (5.2 * Math.sin(f.a) + 0.12) * dt; f.a += f.v * dt; if (Math.random() < dt * 26 * f.a) { const d = 60 + Math.random() * 80; leafBit(r.x + Math.cos(f.th) * d * Math.sin(f.a), r.y + Math.sin(f.th) * d * Math.sin(f.a) * CAM_Y - Math.cos(f.a) * d * CAM_Z, 14); }
  if (f.a < 1.5) return;
  f.a = 1.5; f.v = -0.7; f.down = 0.001; r.items = ['stump']; shake = 9; stop = 0.05; snd('treefall', r.x, r.y); noise(r.x + Math.cos(f.th) * 70, r.y + Math.sin(f.th) * 62, 430, 0.3); const c = Math.cos(f.th), s = Math.sin(f.th) * CAM_Y; // the crash carries a long way
  for (let i = 0; i < 46; i++) { const d = 10 + Math.random() * 130, w = (Math.random() - 0.5) * 2, X = r.x + c * d - s * w * 14, Y = r.y + s * d + c * w * 12; dust.push({ x: X, y: Y, vx: -s * w * 60 + (Math.random() - 0.5) * 16, vy: c * w * 46 - 6, t: 0, n: 2 + (i & 1) }); if (d > 45) { leafBit(X, Y - 12, 34); leafBit(X, Y - 6, 22); } }
  for (const [d, w] of [[42, -8], [44, 8], [101, -7], [103, 8]]) layLog(r.x + c * d - Math.sin(f.th) * w, r.y + s * d + c * w * CAM_Y, f.th); // four full logs, two and two along where the trunk lay
  const under = b => { const dx = b.x - r.x, dy = (b.y - r.y) / CAM_Y, u = dx * c + dy * Math.sin(f.th), v = -dx * Math.sin(f.th) + dy * c; return u > 12 && u < 140 && Math.abs(v) < 20; }; if (under(hero)) hurtHero(r, 30); for (const q of FOES) if (alive(q) && under(q)) hurtFoe(q, 70, true);
}
const logPics = {}, logPic = a => { const k = ((Math.round(a / (Math.PI / 16)) % 16) + 16) % 16; return logPics[k] ??= drawLog(k * Math.PI / 16); };
const standing = [];
function treePic(r) {
  if (!r.fell && !r.cuts) { const k = r.id % 6; if (!standing[k]) { standing[k] = new Raster(130, 150, 65, 112); drawTree(standing[k], treeParts(k * 7 + 3), {}); } return standing[k]; }
  const f = r.fell, key = f ? (f.down ? 'd' + Math.round(f.a * 60) + '|' + Math.round(clamp(f.down / 0.7, 0, 1) * 9) : Math.round(f.a * 90)) : 'up' + (r.cuts || 0); let e = treeR.get(r); if (!e) treeR.set(r, e = { R: new Raster(130, 150, 65, 112), m: treeParts(r.id % 6 * 7 + 3) });
  if (f && !e.big) { e.big = true; const X = Math.cos(f.th) * 152, Y = Math.sin(f.th) * 134, l = Math.ceil(Math.max(62, 48 - X)), u = Math.ceil(Math.max(100, 48 - Y)); e.R = new Raster(l + Math.ceil(Math.max(62, 48 + X)), u + Math.ceil(Math.max(42, 46 + Y)), l, u); e.key = ''; } // just big enough for the way it falls
  if (e.key !== key) { e.key = key; drawTree(e.R, e.m, { tilt: f ? f.a : 0, th: f ? f.th : 0, cuts: Math.min(CHOPS, Math.round(r.cuts || 0)), from: r.from || 0, bare: f ? clamp(f.down / 0.7, 0, 1) : 0 }); } return e.R;
}
function hurtHero(f, dmg) {
  snd('hurt');
  if (hero.inv > 0 || hero.down) return; hero.lash = null; dropLogs(); const a = away(f, hero); hero.hp -= dmg; hero.inv = 0.45; hero.hurt = 1; shake = 5; stop = 0.06; busy = 0; busyRes = null; hero.charge = -1; hero.atk = null; hero.next = false; hero.crouch = hero.crawl = false; if (menu) closeMenu();
  if (gear.ghillie && --gear.ghillieHp <= 0) { gear.ghillie = false; gear.ghillieHp = 2; for (let i = 0; i < 18; i++) dust.push({ x: hero.x, y: hero.y - 14, vx: (Math.random() - 0.5) * 120, vy: (Math.random() - 0.8) * 90, t: 0, n: 2, g: true }); say('The ghillie suit is torn to pieces. A new one can be made at a workbench.', 5); } else if (gear.ghillie) say('The ghillie suit is torn. One more blow and it is gone.', 4);
  if (!cart.held) { hero.kx = Math.cos(a) * 210; hero.ky = Math.sin(a) * 210; } if (hero.hp <= 0) { hero.hp = 0; hero.down = 0.01; putBig(true); saveLives(); if (cart.held) { cart.held = false; reversing = false; } }
  else if (f.kind <= 2) once('hurt', 'It is fast, and it often swings twice. Keep moving, or strike first.', 4.5);
}
function hurtCart(f) {
  if (cart.dead) return; const s = Math.sin(away(cart, f) - cart.th); cart.hp -= cart.up.armour ? 5 : 10; cart.hit = 1; cart.rv += s * 1.6; cart.pv += 0.7; shake = Math.max(shake, 2.5); for (let i = 0; i < 6; i++) splinter(cart.x, cart.y);
  const full = KINDS.filter(k => cart.load[k]); if (full.length && Math.random() < 0.6) { const k = full[Math.random() * full.length | 0]; cart.load[k]--; drop(k, cart.x, cart.y); }
  if (cart.hp > 0) { once('cart', 'It is tearing at your cart! Drive it off.', 4.5); return; }
  cart.hp = 0; cart.dead = true; cart.held = false; reversing = false; for (let i = 0; i < 26; i++) splinter(cart.x, cart.y); for (const k of KINDS) { for (let i = 0; i < cart.load[k]; i++) if (i % 2 === 0) drop(k, cart.x, cart.y); cart.load[k] = 0; }
  for (const k in BIG) if (kit[k]?.cart) { const p = clearSpot(k, cart) || [cart.x, cart.y + 50]; kit[k] = { x: p[0], y: p[1], cart: false }; } furnish(); // the big things tumble off whole
  say('The cart is destroyed. Save what you can. You can build a new one at a workbench.', 6);
}
function hurtFoe(f, dmg, heavy, side = 1, sneak = false) {
  snd('hit', f.x, f.y, { heavy: heavy || sneak });
  if (sneak) dmg *= 2.4; const turned = !heavy && !sneak && f.kind < 3 && f.stag > 0; if (turned) dmg *= 0.35; f.hp -= dmg; // once it has felt one quick blow it turns the next ones aside
  const big = heavy || sneak || f.hp <= 0; f.flash = 0.06; stop = big ? 0.14 : 0.08; shake = Math.max(shake, big ? 6 : 3.2); f.unseen = hero.hidden && hero.crouch && ranged(f, hero) > 55 && f.state !== 'chase' && f.state !== 'attack'; f.sus = 1; f.lost = 0; f.seen = [hero.x, hero.y];
  // the blow carries it the way the blade was going, its body whips over, and chips fly
  const a = away(hero, f), cut = a - side * 0.9, k = big ? 330 : 170; f.kx = Math.cos(a - side * 0.35) * k; f.ky = Math.sin(a - side * 0.35) * k; f.jolt = big ? 19 : 12; f.joltA = cut;
  const px2 = f.x - Math.cos(a) * 9, py2 = f.y - Math.sin(a) * 8 - 15; bursts.push({ x: px2, y: py2, a: cut, t: 0, big });
  for (let i = 0; i < (big ? 16 : 9); i++) { const v = 40 + Math.random() * (big ? 130 : 90), q = cut + (Math.random() - 0.5) * 1.1; dust.push({ x: px2, y: py2, vx: Math.cos(q) * v, vy: Math.sin(q) * v * 0.8 - 14, t: 0, n: Math.random() < 0.4 ? 3 : 2, c: [Bn[3], Bn[4], G[3], '#8f9a86'][Math.random() * 4 | 0] }); }
  if (heavy || sneak) { f.state = 'stagger'; f.t = 0.7; f.wind = 0; }
  else if (turned) { f.stag = 7; if (f.hp > 0) { f.kx *= 0.25; f.ky *= 0.25; f.target = 'hero'; f.want = f.turn = away(f, hero); if (f.state !== 'attack' || f.at > f.on + 0.13) { startSwing(f); f.on = 0.13; f.combo = false; } once('counter', 'Quick blows no longer stop it: it strikes straight back. Hold Attack for a heavy blow, or get clear.', 6); } } // one flinch is all a quick blow buys
  else { if (f.state !== 'attack') { f.state = 'stagger'; f.t = 0.28; f.wind = 0; } f.stag = 7; }
  if (f.hp <= 0) { f.hp = 0; f.state = 'dead'; f.t = 0; if (f.kind === 3) { once('wolfkill', 'The wolf lies still.', 3); if (!gear.boned || Math.random() < 0.3) { gear.boned = 1; drop('bone', f.x, f.y); } } else if (f.kind > 3) { once('beastkill', 'It lies still at last.', 3); skullDrop(f); } else { skullDrop(f); drop('cloth', f.x, f.y); once('kill', 'It falls still. It was a traveller once, like you.', 5); } }
  else if (sneak) say('It never saw you coming.', 2.2);
}
function fight(dt) {
  hero.inv = Math.max(0, hero.inv - dt); { const was = hero.dodge; hero.dodge = Math.max(0, hero.dodge - dt); if (was > 0 && !hero.dodge) { hero.crouch = !!hero.diveEnd; hero.diveEnd = null; } } hero.dodgeWait = Math.max(0, hero.dodgeWait - dt); { const was = hero.jump || 0; hero.jump = Math.max(0, was - dt); hero.jumpWait = Math.max(0, (hero.jumpWait || 0) - dt); if (hero.landT > 0) { hero.landT += dt / 0.45; if (hero.landT >= 1) hero.landT = 0; } hero.land = hero.landT > 0 ? Math.sin(Math.PI * Math.min(1, hero.landT * 1.15)) ** 1.3 * 0.75 : 0; /* the knees give and come back, no snap */ if (was > 0 && !hero.jump) { hero.landT = 0.001; snd('land'); noise(hero.x, hero.y, 60); for (let i = 0; i < 5; i++) dust.push({ x: hero.x, y: hero.y, vx: (Math.random() - 0.5) * 44, vy: (Math.random() - 0.5) * 18, t: 0, n: 1 + (i & 1) }); } hero.air = hero.jump > 0 ? Math.sin(Math.PI * (1 - hero.jump / JUMP)) ** 0.8 : 0; } hero.hurt = Math.max(0, hero.hurt - dt * 2); cart.hit = Math.max(0, cart.hit - dt * 1.5); hero.armed = Math.max(0, hero.armed - dt);
  if (hero.charge >= 0) { hero.charge += dt; hero.armed = 3; if (hero.charge > 0.15) { const f = FOES.find(f => alive(f) && ranged(f, hero) < 85); if (f) hero.want = away(hero, f); } }
  if (FOES.some(f => alive(f) && (f.state === 'chase' || f.state === 'attack') && ranged(f, hero) < 260)) hero.armed = Math.max(hero.armed, 1);
  if (hero.press >= 0 && (hero.press += dt) > 0.35 && hero.crouch && !hero.crawl) { hero.crawl = true; hero.fresh = true; }
  hero.low += ((hero.dodge > 0 ? (hero.dodge < DIVE * 0.5 && (hero.diveEnd || hero.dodge > DIVE * 0.14) ? 1 : 0) : hero.crouch ? 1 : 0) - hero.low) * ease(dt, hero.dodge > 0 ? 18 : 12); hero.crawlT += ((hero.crouch && hero.crawl ? 1 : 0) - hero.crawlT) * ease(dt, 8); cart.glow += ((cart.lamp && !cart.dead ? 1 : 0) - cart.glow) * ease(dt, 9);
  breathe(dt); hero.inGrass = GRASS.some(g => ranged(g, hero) < g.r); hero.still = Math.hypot(hero.vx, hero.vy) < 6 ? (hero.still || 0) + dt : 0; { const idle = hero.still > 2.5 && !cart.held && !hero.atk && !hero.aim && !fish && !hero.down && !hero.reading && !menu; let want = 0; if (idle) { if ((hero.idT = (hero.idT ?? 3) - dt) <= 0) { hero.idT = 4.5 + Math.random() * 5; hero.idG = 1.9; let near = null, nd = 300; for (const f of FOES) if (alive(f) && f.shown) { const q = ranged(f, hero); if (q < nd) { nd = q; near = f; } } hero.idA = near ? clamp(wrap(away(hero, near) - hero.dir), -1, 1) : (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.4); } if (hero.idG > 0) { hero.idG -= dt; want = hero.idA * sm(0, 0.5, 1.9 - hero.idG) * sm(0, 0.5, hero.idG); } } else { hero.idT = 3; hero.idG = 0; } hero.idYaw = (hero.idYaw || 0) + (want - (hero.idYaw || 0)) * ease(dt, 5); } /* standing about, he looks over a shoulder now and then: at whatever is nearest, if anything is */ hero.hidden = hero.crouch && (hero.inGrass || hero.under || (gear.ghillie && hero.still > 0.7)); if (hero.under) once('under', 'Under the cart. Nothing can see you here unless it saw you crawl in.', 5); hero.wasUnder = hero.under; hero.prone = (hero.prone || 0) + ((hero.lane ? 1 : 0) - (hero.prone || 0)) * ease(dt, 7);
  // the swing
  const A = hero.arm, w = hero.atk; hero.since += dt; A.both += (((w || hero.charge > 0.15 || hero.since < 0.4) ? 1 : 0) - A.both) * ease(dt, 20);
  if (w) {
    const S = w.side, R0 = S * (w.heavy ? 2.35 : 2.05), R1 = -S * (w.heavy ? 2.15 : 1.75); w.bite = Math.max(0, w.bite - dt); w.t += dt * (w.bite > 0 ? 0.3 : 1); A.up *= 1 - ease(dt, 40); A.edge = -S; const was = A.a, lagWas = A.lag || 0;
    if (w.t < w.on) { const k = w.t / w.on, q = 1 - (1 - k) ** 2; A.a = w.from + (R0 - w.from) * q; A.z = w.z + (31 - w.z) * q; A.out = -3 * q; }
    else if (w.t < w.off) { const k = (w.t - w.on) / (w.off - w.on), q = k * k * (3 - 2 * k); A.a = R0 + (R1 - R0) * q; A.z = 31 - 9 * Math.sin(k * Math.PI) - 2 * k; A.out = -3 + 9 * Math.sin(k * Math.PI);
      if (!w.step) { w.step = true; const v = w.heavy ? 190 : 105; hero.kx += Math.cos(hero.want) * v; hero.ky += Math.sin(hero.want) * v; } }
    else { const k = Math.min(1, (w.t - w.off) / 0.14); A.a = R1 - S * 0.22 * Math.sin(k * Math.PI * 0.6); A.z = 29; A.out *= 1 - ease(dt, 12); }
    A.lag = lagWas + (clamp((A.a - was) / Math.max(dt, 1e-3) * 0.045, -0.9, 0.9) - lagWas) * ease(dt, 18);
    if (w.t >= w.on) { if (w.last === null) w.last = R0; if (Math.abs(A.a - w.last) > 0.02) slashes.push({ a0: hero.dir + w.last, a1: hero.dir + A.a, z0: w.lz ?? A.z, z1: A.z, o0: w.lo ?? A.out, o1: A.out, t: 0, h: w.heavy }); w.last = A.a; w.lz = A.z; w.lo = A.out; }
    if (w.t > w.on && w.t < w.off + 0.03 && S * A.a < 1) for (const f of FOES) if (alive(f) && !w.done.has(f) && ranged(f, hero) < (w.heavy ? 58 : 52) + (rodOn() ? 18 : 0) && Math.abs(wrap(away(hero, f) - hero.dir)) < 1.3) { w.done.add(f); w.bite = w.heavy ? 0.1 : 0.06; const tk = w.unaware.has(f) && f.kind < 3 && w.low && Math.abs(wrap(f.dir - hero.dir)) < 1.15, out = (clubOn() && w.heavy && f.kind < 3) || (tk && !axeOn()); if (tk) once('takedown', 'From behind and bent low: it goes down without a sound.', 4); hurtFoe(f, out ? Math.min(12, f.hp - 1) : tk ? f.hp + 5 : (rodOn() ? 15 : clubOn() ? 22 : !axeOn() ? 18 : (gear.sharp ? 38 : 30) + (gear.steel ? 12 : 0)) * (w.heavy ? 2.2 : 1), w.heavy, S, !out && w.unaware.has(f)); if (rodOn() && alive(f)) { const L = hero.lash && hero.lash.f === f && time - hero.lash.t < 2.6 ? hero.lash : (hero.lash = { f, n: 0, t: time }); L.n++; L.t = time; if (L.n >= 3) { L.n = 0; f.state = 'stagger'; f.t = 1.5; f.st = 1.5; f.wind = f.strike = 0; f.jolt = 20; f.joltA = away(hero, f); f.kx += Math.cos(f.joltA) * 160; f.ky += Math.sin(f.joltA) * 160; shake = Math.max(shake, 3); stop = Math.max(stop, 0.05); once('lash', 'Three lashes in a row and it reels. Keep the rhythm.', 4); } } if (out && alive(f)) { f.state = 'ko'; f.t = 14; f.koA = f.koA || 0; f.wind = f.strike = 0; once('ko', 'Out cold. It will not stay that way for long.', 3.5); } }
    if (w.t > w.on && w.t < w.off + 0.03 && S * A.a < 0.4) for (const r of RES) if (r.kind === 'bigtree' && r.items[0] === 'fell' && !r.fell && !w.done.has(r) && ranged(r, hero) < 50 && Math.abs(wrap(away(hero, r) - hero.dir)) < 1) { w.done.add(r); w.bite = 0.07; chop(r, w.heavy ? 2 : 1, S); }
    if (axeOn() && w.t > w.on && w.t < w.off + 0.03 && !w.bush) for (const t of buckets[Math.floor(hero.x / 100) + 2] || []) if (!t.cut && small(t) && G2(t.x - hero.x, t.y - hero.y) < leafR(t) * 0.74 + 30 && Math.abs(wrap(away(hero, t) - hero.dir)) < 1.3) { w.bush = true; w.bite = 0.06; fellBush(t); break; }
    if (w.t > w.on && w.t < w.off + 0.03) for (const r of RES) if (r.kind === 'tree' && r.items.length && !w.done.has(r) && ranged(r, hero) < 54 && Math.abs(wrap(away(hero, r) - hero.dir)) < 1.3) { w.done.add(r); w.bite = 0.05; knock(r); }
    if (hero.next && w.t > w.off + 0.09 && hero.charge < 0) { hero.since = 0; strike(false); } else if (w.t >= w.dur) { if (w.low && !hero.down) hero.crouch = true; hero.atk = null; hero.since = 0; } // a heavy blow struck from a crouch ends back in the crouch
  } else { // rest where the blow ended for a moment, so the next one can come back the other way
    const flow = hero.since < 0.4 && hero.charge < 0.15, goal = hero.charge > 0.15 ? { a: (hero.since < 0.75 ? -hero.side : 1) * 2.45, z: 33, up: 0, out: -4 } : flow ? { a: -hero.side * 1.7, z: 27, up: 0, out: 0 } : { a: 0.5, z: 20, up: 1, out: 0 }, k = ease(dt, hero.charge > 0.15 ? 9 : 12);
    A.a += (goal.a - A.a) * k; A.z += (goal.z - A.z) * k; A.up += (goal.up - A.up) * k; A.out += (goal.out - A.out) * k; if (hero.charge > 0.15) A.edge = hero.since < 0.75 ? hero.side : -1;
  }
  const lean2 = w || hero.charge > 0.15 || hero.since < 0.4 ? A.a * 0.36 : 0; hero.twist += (lean2 - hero.twist) * ease(dt, w ? 45 : 14);
  for (const s2 of slashes) s2.t += dt * 7; slashes = slashes.filter(s2 => s2.t < 1);
  // sounds he makes just by moving
  hero.splash = Math.max(0, (hero.splash || 0) - dt); hero.tick = (hero.tick || 0) + dt; if (hero.tick > 0.35) { hero.tick = 0; if (wet(hero.x, hero.y) > 2 && !hero.crouch && !hero.down && !fish && Math.hypot(hero.vx, hero.vy) > 26) { hero.splash = 1; splash(hero.x, hero.y, 4); noise(hero.x, hero.y, 140); once('wade', 'Wading upright splashes, and the things in the shallows listen for it. Go bent low in water.', 6); } if (!cellar && !hero.jump && !hero.down && hero.dodge <= 0 && Math.hypot(hero.vx, hero.vy) > 22 && !(wet(hero.x, hero.y) > 2)) { hero.ps = -(hero.ps || 1); prints.push({ x: hero.x, y: hero.y, a: hero.dir, s: hero.ps, t: time, soft: hero.crouch || hero.crawl }); if (prints.length > 150) prints.splice(0, prints.length - 150); } if (cart.held) { const v = Math.abs(cart.v) + Math.abs(cart.om) * 30; if (v > 15) { const sq = cart.hp < 70 ? (70 - cart.hp) * 1.4 : 0; if (sq > 14 && !(cart.grease > 0)) once('squeal', 'A wheel has begun to squeal, and it carries. Grease from the fire would quiet it.', 6); noise(cart.x, cart.y, (75 + 45 * laden() / cartMax() + sq) * (cart.grease > 0 ? 0.5 : 1)); if (cart.grease > 0) cart.grease -= 0.35; } } else if (hero.dodge <= 0 && Math.hypot(hero.vx, hero.vy) > 30) noise(hero.x, hero.y, hero.crawl ? 5 : hero.crouch ? 11 : hero.run > 0.5 && !gear.soft ? 110 : 50); }
  if (hero.down) { hero.down += dt; hero.fall += (1 - hero.fall) * ease(dt, 6); hero.vx = hero.vy = 0; if (hero.down > 2.4) fallen(); }
  flockTick(dt); for (const f of FOES) if (Math.abs(f.x - hero.x) < 1000) foeTick(f, dt); else if (alive(f) && ['chase', 'attack', 'look', 'stagger', 'lure'].includes(f.state)) { Object.assign(f, { state: 'calm', t: 1, sus: 0, alert: 0, lost: 0, seen: null, goal: [f.hx, f.hy], kx: 0, ky: 0, wind: 0, strike: 0, flash: 0, guard: false }); } /* too far off to matter: it gives up and goes home, and does not stand frozen in mid-swing */
  if (FX.on && !cellar && Math.sin(time * 0.37) > 0.5 && Math.random() < dt * 7) dust.push({ x: camX + (Math.random() - 0.6) * VW, y: camY + (Math.random() - 0.5) * VH, vx: 120 + Math.random() * 80, vy: (Math.random() - 0.35) * 36, t: 0, n: 1, c: ['#5a6b3a', '#7a6a3a', '#4c5a34', '#8a7440'][Math.random() * 4 | 0] }); /* when the gust that bends the grass comes through, it carries leaves with it */
  if (typeof SFX !== 'undefined') { if (stage === 3) { const v = cart.held ? clamp((Math.abs(cart.v) + Math.abs(cart.om) * 30) / 70, 0, 1) : 0, wetK = sm(SAND_X + 760, SAND_X + 900, hero.x); SFX.frame({ ear: [hero.x, hero.y], rain: wetK, wind: 0.5 + 0.5 * Math.sin(time * 0.37), cart: v, squeal: v * (cart.grease > 0 ? 0 : clamp((75 - cart.hp) / 40, 0, 1)), water: wetK });
      if (cart.held && v > 0.2 && Math.random() < dt * 0.8) snd('creak', cart.x, cart.y); if (wetK > 0.05 && Math.random() < dt * 70 * wetK) dust.push({ x: camX + (Math.random() - 0.5) * VW, y: camY + (Math.random() - 0.5) * VH, vx: -18, vy: 150, t: 0.55, n: 1, c: '#9fb2bd' }); } else SFX.frame(null); }
  rattleTick(dt); twigTick(); tripTick(dt); hookTick(dt); rockTick(dt); fishTick(dt); preyTick(dt); crossTick(dt); lifeTick(dt); for (const r of RES) if (r.fell) fellTick(r, dt); for (let i = 0; i < hero.logs; i++) hero.hoist[i] = Math.min(1, hero.hoist[i] + dt * 2.4); hero.lift = hero.carry ? Math.min(1, (hero.lift || 0) + dt * 2.2) : 0;
}
// six seconds of running, then he has to get his breath back
const RUN_TIME = 6;
function breathe(dt) {
  if (hero.running) { hero.rest = 0; hero.wind = Math.max(0, hero.wind - dt / RUN_TIME); if (hero.wind <= 0) { hero.tired = true; once('tired', 'You are out of breath. Slow down for a moment.', 3.5); } }
  else if ((hero.rest += dt) > 0.5) hero.wind = Math.min(1, hero.wind + dt / (cart.held ? 9 : 6)); if (hero.tired && hero.wind > 0.4) hero.tired = false;
}
function fallen() {
  if (hero.lives <= 0) { show('The road ends here', 'You have fallen for the last time. The forest keeps the rest.', 'Start again', () => { restore(JSON.parse(fresh)); said = {}; begin(); }); return; }
  const c = CAMPS[lastCamp]; show('You fell', `You wake ${c ? 'by the fire' : stage === 1 ? 'where you set out' : 'where you last felt safe'}.${cart.dead ? '' : ' Your cart is still where you left it.'}`, 'Get up', () => {
    hero.x = c ? c.x - 34 : CAMPTEST && stage === 1 ? START[0] + 95 : spawn[0]; hero.y = c ? c.y + 26 : CAMPTEST && stage === 1 ? START[1] + 18 : spawn[1]; Object.assign(hero, { hp: 100, down: 0, fall: 0, inv: 1.5, kx: 0, ky: 0, vx: 0, vy: 0, crouch: false, crawl: false, press: -1, wind: 1, tired: false, slide: null, hurt: 0 }); aimX = camX = hero.x; aimY = camY = hero.y; const held = cart.held; loose(); if (held) cart.held = false;
    for (const f of FOES) if (alive(f)) { f.sus = 0; f.alert = 0; if (!['wreck', 'sleep', 'hold', 'march', 'pound', 'ko', 'eat'].includes(f.state)) { f.state = 'calm'; f.t = 1; f.goal = [f.hx, f.hy]; } } $('over').hidden = true; playing = true; }, 'Main menu', () => { quitting = true; playing = false; try { localStorage.removeItem(RESUME); } catch {} location.reload(); });
}

// ---------- how the corrupted think ----------
function wolfHowl(f) { snd('howl', f.x, f.y, { reach: 900 }); f.howled = true; f.howlT = 1.7; once('howl', 'It howls. The pack will hear.', 2.8); let n = 0; for (const o of FOES) if (o !== f && o.kind === 3 && alive(o) && G2(o.x - f.x, o.y - f.y) < 560 && (o.state === 'sleep' || o.state === 'calm')) { o.callT = 0.9 + 0.5 * n++ + Math.random() * 0.4; o.callAt = [hero.x, hero.y]; o.howled = true; o.circler = n === 2; } }
function wakeFoe(f) { f.wary = false; f.body = null; f.bodies = null; f.spots = null; f.gave = 0; f.trk = 0; f.aw = 0; f.st = 1; f.called = 0; f.prev = null; f.pinAt = null; Object.assign(f, { r: 10, hp: 90, state: 'calm', t: 1 + Math.random() * 2, goal: null, sus: 0, lost: 0, seen: null, heard: null, vx: 0, vy: 0, kx: 0, ky: 0, want: Math.random() * TAU, turn: 0, dir: 0, walk: 0, stride: 0, go: [1, 0], stepLen: 13, drag: 0, rouse: 0, wind: 0, strike: 0, fall: 0, flash: 0, look: 0, cry: 0, gone: false, fade: 1, stuck: 0, veer: 0, alert: 0, wake: 0, fast: false }); f.turn = f.dir = f.want; if (f.kind === 3) { f.hp = 45; f.r = 9; } if (f.kind > 3) { f.hp = BEAST[f.kind].hp; f.r = BEAST[f.kind].r; f.pi = 0; f.look = f.kind === 5 ? 1 : 0; } if (f.post !== undefined) f.want = f.turn = f.dir = f.post; f.sleep = f.sleepy ? 1 : 0; if (f.sleepy) f.state = 'sleep'; if (f.rush) { if (esc.phase === 'done') { f.hx = f.to[0]; f.hy = f.to[1]; } else { f.state = 'hold'; f.hx = f.x0; f.hy = f.y0; f.want = f.turn = f.dir = 0; } } Object.assign(f, { pose: !!f.pose0, guard: false, circler: false, howled: false, callT: 0, angry: false, stalkT: undefined, rushing: false, koA: 0, howlT: 0 }); }
FOES.forEach(wakeFoe);
function blocked(f) { // is something between it and him? only matters when he is crouched
  const seg = (x, y, r) => { const [d] = nearSeg(x, y / CAM_Y, [f.x, f.y / CAM_Y, hero.x, hero.y / CAM_Y]); return d < r * 0.8 && G2(x - hero.x, y - hero.y) < ranged(f, hero); };
  if (SOLID.some(s2 => s2.kind === 'shelter' && seg(s2.x, s2.y, s2.r))) return true; if (!hero.crouch) return false;
  return (!cart.dead && seg(cart.x, cart.y, 26)) || SOLID.some(s2 => (s2.kind === 'rock' || s2.kind === 'bush' || (hero.crawl && (s2.kind === 'log' || s2.kind === 'stump'))) && seg(s2.x, s2.y, s2.r));
}
// now and then a stag skull comes away whole: the hollow stag's, or the one the stag-headed thing wears
function skullDrop(f) { if ((f.kind === 4 || f.kind === 0) && Math.random() < (gear.skull || gear.mask ? 0.15 : 0.35)) { gear.skull++; pops.push({ kind: 'skull', x: f.x, y: f.y - 20, tx: hero.x, ty: hero.y - 24, t: 0 }); say('The stag skull comes away whole. A workbench could make something of it.', 5); } }
// under the skull cloak he passes for one of the stag-headed ones: they turn their heads to him, watch him a moment, and look away. Not if he runs, strikes, or has already hurt them
const passes = f => gear.mask && f.kind === 0 && !f.angry && !hero.running && !hero.atk && f.state !== 'chase' && f.state !== 'attack';
// what he wears matters by where he is: rust-brown disappears in the open country and the farms, night-blue in the deep dark of the forest. Each stands out where the other hides
const cloakHide = () => { if (!gear.look || gear.mask || gear.look === 'angler') return 1; if (gear.look === 'stealth') return darkAt(hero.x) > 0.5 || (stage === 2 && hero.x < 5450) ? 0.6 : 0.9; const deep = darkAt(hero.x) > 0.5 || (stage === 2 && hero.x < 5450); return gear.look === 'rust' ? (deep ? 1.12 : 0.75) : (deep ? 0.72 : 1.15); };
// standing about, they are not quite still: every ten seconds or so one half-turns and looks behind it for a couple of seconds, and now and then one slowly spreads its arms as if stretching
function idleOff(f, dt, go) {
  if (f.kind > 2 || f.state !== 'calm' || go || f.sus > 0.2 || (f.rush && !said.t_behind && stage === 1)) { f.glance = 0; f.stretch = Math.max(0, (f.stretch || 0) - dt * 2); f.stretchA = 0; return 0; }
  if (f.glance > 0) f.glance -= dt; else if ((f.glanceT = (f.glanceT ?? 4 + Math.random() * 8) - dt) <= 0) { f.glanceT = 8 + Math.random() * 5; f.glance = 2; f.gside = Math.random() < 0.5 ? -1 : 1; }
  if (f.stretchA > 0) { f.stretchA -= dt; } else if ((f.stretchT = (f.stretchT ?? 6 + Math.random() * 14) - dt) <= 0) { f.stretchT = 14 + Math.random() * 16; f.stretchA = 3.4; }
  f.stretch = f.stretchA > 0 ? sm(0, 1.1, 3.4 - f.stretchA) * sm(0, 1, f.stretchA) : 0;
  return f.glance > 0 ? f.gside * 1.15 * sm(0, 0.7, 2 - f.glance) * sm(0, 0.7, f.glance) : 0;
}
// hit from somewhere it cannot see: it comes over to where the hurt came from and searches, without knowing he is there
function comeLook(f) { if (!f.unseen) return false; f.unseen = false; if (!hero.hidden) return false; const a = away(hero, f), gap = hero.inGrass ? 34 : 50; f.state = 'look'; f.goal = [hero.x + Math.cos(a) * gap, hero.y + Math.sin(a) * gap * CAM_Y]; f.sus = 0.55; f.alert = 0; f.stuck = 0; f.t = 5; once('unseen', 'It does not know where that came from. Stay down and stay still.', 4.5); return true; }
function sees(f) {
  if (f.flash > 0 || f.state === 'stagger') f.angry = true; if (passes(f)) { const d = ranged(f, hero); if (d < 190 && !hero.down) { if (!(f.eyeCool > 0)) f.eye = 3.2; f.eyeCool = 6; } return 0; }
  if (cellar || hero.down || safeAt(hero.x, hero.y) || inHome(hero, -2) !== inHome(f, -2)) return 0; const d = ranged(f, hero); if (hero.hidden) return d < (f.state === 'chase' && f.lost < 0.6 ? 60 : hero.under ? 0 : !hero.inGrass ? 32 : hero.crawl ? 12 : 17) ? 3 : 0;
  const lit = cart.glow > 0.5 && !cart.dead, reach = (cart.held ? (lit ? 225 : 145) : (hero.crawl ? 62 : hero.crouch ? 100 : 175) + (lit && ranged(hero, cart) < 95 ? 40 : 0)) * (gear.ghillie && !cart.held ? 0.65 : 1) * cloakHide() * (f.state === 'chase' ? 1.35 : f.wary ? 1.22 : 1) * (lit || gear.lantern ? 1 : 1 - 0.4 * darkAt(hero.x)); if (d > reach) return 0; const off = Math.abs(wrap(away(f, hero) - f.dir)); if (off > (f.state === 'chase' ? 1.9 : f.wary ? 1.3 : 1.05) && d > (hero.crawl ? 13 : hero.crouch ? 18 : 34)) return 0; if (blocked(f)) return 0; return d < 70 ? 3.4 : 0.55 + 1.5 * (1 - d / reach);
}
const boxGap = f => { const co = Math.cos(cart.th), si = Math.sin(cart.th), dx = f.x - cart.x, dy = (f.y - cart.y) / CAM_Y; return Math.hypot(Math.max(0, Math.abs(dx * co + dy * si) - 31), Math.max(0, Math.abs(-dx * si + dy * co) - 27)); };
// bits of bark, bone and dust coming off something that is falling apart: how many, how far in front of it, how high up
function crumble(f, n, ahead, up, jar) { if (!f.shown) return; shake = Math.max(shake, jar); const x = f.x + Math.cos(f.dir) * ahead, y = f.y + Math.sin(f.dir) * ahead * CAM_Y - up; for (let i = 0; i < n; i++) dust.push({ x: x + (Math.random() - 0.5) * 18, y: y + (Math.random() - 0.5) * 10, vx: (Math.random() - 0.5) * 80, vy: (Math.random() - 0.65) * 46, t: 0, n: 1 + (Math.random() * 3 | 0), c: f.kind === 3 ? '#3d3a34' : [Bn[2], Bn[4], G[2], '#a39c82'][Math.random() * 4 | 0] }); }
const startle = (f, x, y) => { if (f.kind === 3 || f.snapWait > time || f.state === 'dead') return; f.snapWait = time + 1.5; f.snap = 0.2; f.tic = 1; f.want = Math.atan2((y - f.y) / CAM_Y, x - f.x); };
// THE MURDER: crows on a carcass. They never fight. When they see him they go up screaming, and the stilt walker comes to look.
function flockTick(dt) {
  for (const F of FLOCKS) { if (Math.abs(F.x - hero.x) > 900) { if (F.state !== 'sit') flockHome(F); continue; }
    const d = G2(hero.x - F.x, hero.y - F.y), fed = BAITS.some(b => G2(b.x - F.x, b.y - F.y) < 110), see = hero.down || safeAt(hero.x, hero.y) ? 0 : (hero.crawl ? 24 : hero.hidden ? 30 : hero.crouch ? 50 : loudRun() ? 150 : 100) * (fed ? 0.4 : 1); F.t -= dt;
    if (F.state !== 'sit' && F.state !== 'back' && Math.random() < dt * (F.state === 'alarm' ? 3.2 : 1.6)) snd('caw', F.birds[0].x, F.birds[0].y, { gap: 0.18, reach: 700 }); if (F.state === 'sit') { if (d < see) { snd('flap', F.x, F.y); F.state = 'alarm'; F.t = 10; F.call = 0; once('crows', 'Crows. Now everything near knows where you are.', 5); } }
    else if (F.state === 'alarm') { F.call -= dt; if (F.call <= 0) { F.call = 0.9; noise(hero.x, hero.y, 240); for (const f of FOES) if (f.kind === 7 && alive(f) && Math.abs(f.x - F.x) < 1000) { f.called = 5; if (f.state === 'calm') { f.state = 'chase'; f.cry = 1; f.lost = 0; } } } if (F.t <= 0 || hero.down || d > 560) { F.state = 'back'; } }
    else if (F.state === 'scatter') { if (d < see * 0.8) { F.state = 'alarm'; F.t = 8; F.call = 0; } else if (F.t <= 0) F.state = 'back'; }
    let landed = true; for (const b of F.birds) { if (F.state === 'sit') continue; const bx = b.x, by = b.y; let tx, ty, tz;
      if (F.state === 'back') { tx = F.x + b.ox; ty = F.y + b.oy; const q = G2(tx - b.x, ty - b.y); tz = Math.min(44, q * 0.7); if (q > 2.5 || b.z > 1.5) landed = false; }
      else { const c = F.state === 'alarm' ? hero : F; b.a += b.w * dt; tx = c.x + Math.cos(b.a) * b.rad * 1.5; ty = c.y + Math.sin(b.a) * b.rad * 1.5 * CAM_Y; tz = 42 + Math.sin(b.a * 1.7) * 9; landed = false; }
      const k = ease(dt, F.state === 'back' ? 2.2 : 3); b.x += (tx - b.x) * k; b.y += (ty - b.y) * k; b.z += (tz - b.z) * ease(dt, 3.5); if (G2(b.x - bx, b.y - by) > 0.05) b.dir = Math.atan2((b.y - by) / CAM_Y, b.x - bx); b.ph += dt * 15; }
    if (F.state === 'back' && landed) flockHome(F); }
}
// THE STILT WALKER. It sees over the grass and it kills with one blow: a leg drawn up, then driven straight down through him.
function stiltTick(f, dt) {
  const d = ranged(f, hero), safe = hero.down || safeAt(hero.x, hero.y), below = hero.crawl && d < 24, notice = safe || below ? 0 : hero.crawl ? 60 : hero.crouch ? 120 : loudRun() ? 280 : 200; f.sus = 0; f.st = (f.st ?? 1) - dt; f.called = Math.max(0, (f.called || 0) - dt);
  if (f.state === 'stagger') { if (f.prev === 'spent' || f.prev === 'stagger') { if (f.prev === 'spent') f.st = 0.9; } else f.state = f.prev || 'calm'; } /* only a blow while its leg is stuck in the ground shakes it */
  if (!['calm', 'chase', 'attack', 'stab', 'spent', 'pin', 'stagger'].includes(f.state)) { f.state = 'calm'; f.st = 1; }
  let go = null, top = 0; const ease2 = k => { f.wind *= 1 - ease(dt, k); f.strike *= 1 - ease(dt, k); }, spot = () => [f.x + Math.cos(f.turn) * f.reachD, f.y + Math.sin(f.turn) * f.reachD * CAM_Y];
  if (f.state === 'stagger') { ease2(7); if (f.st <= 0) { f.state = 'chase'; f.lost = 0; } }
  else if (f.state === 'calm') { ease2(6); f.alert = 0; if (d < notice) { f.state = 'chase'; f.cry = 1; f.lost = 0; once('stilt', 'It walks on legs like poles, and it sees over the grass. One of those legs will go straight through you. Do not let it stand over you.', 8); }
    else { const g = f.path[(f.pi || 0) % f.path.length]; if (G2(g[0] - f.x, g[1] - f.y) < 26 || f.stuck > 3) { f.pi = (f.pi || 0) + 1; f.stuck = 0; f.st = 1.5 + Math.random() * 3; } if (f.st <= 0) { go = g; top = 30; } } }
  else if (f.state === 'chase') { ease2(6); f.alert = 1; f.lost = Math.max(0, (f.lost || 0) + (f.called > 0 || (notice && d < notice * 1.5) ? -dt : dt)); if (safe || (d > 460 && !f.called) || f.lost > 4) { f.state = 'calm'; f.st = 2.5; f.alert = 0; } else if (d < 44) { f.state = 'attack'; f.st = 0.85; f.at = [hero.x, hero.y]; f.vx = f.vy = 0; } else { go = [hero.x, hero.y]; top = f.called > 0 ? 112 : 88; } }
  else if (f.state === 'attack') { f.wind = Math.min(1, f.wind + dt * 2.4); f.strike = 0; if (f.st > 0.26) f.at = [hero.x, hero.y]; /* it follows him with the point until the last quarter second */ f.want = Math.atan2((f.at[1] - f.y) / CAM_Y, f.at[0] - f.x); f.reachD = clamp(G2(f.at[0] - f.x, f.at[1] - f.y), 12, 56);
    if (G2(hero.x - f.x, hero.y - f.y) > 84 && f.st > 0.26) { f.state = 'chase'; } else if (f.st <= 0) { f.state = 'stab'; f.st = 0.1; } }
  else if (f.state === 'stab') { f.strike = Math.min(1, f.strike + dt * 10); if (f.st <= 0) { f.strike = 1; f.wind = 0; const p = spot(); shake = Math.max(shake, 9); noise(p[0], p[1], 200); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; dust.push({ x: p[0], y: p[1], vx: Math.cos(a) * 46, vy: Math.sin(a) * 26, t: 0, n: 1 + (i & 1) }); }
      if (!hero.down && !(hero.dodge > 0) && !(hero.jump > 0) && G2(hero.x - p[0], hero.y - p[1]) < 15) { hero.inv = 0; hurtHero(f, 999); hero.kx = hero.ky = hero.vx = hero.vy = 0; hero.down = Math.max(hero.down, 0.75); hero.want = hero.turn = f.turn + Math.PI / 2; f.pinAt = p; stop = 0.16; shake = 13; f.state = 'pin'; f.st = 3.2; } /* through him and into the ground: he does not get up from this */
      else { f.state = 'spent'; f.st = 1.25; once('stiltmiss', 'The leg is stuck fast in the ground. Strike it now, or run.', 4); } } }
  else if (f.state === 'spent') { f.strike = f.st < 0.3 ? Math.max(0, f.st / 0.3) : 1; if (f.st <= 0) { f.state = 'chase'; f.lost = 0; } }
  else if (f.state === 'pin') { f.alert = 0; f.strike = f.st < 0.7 ? Math.max(0, f.st / 0.7) : 1; if (f.st > 0.7 && f.pinAt) { hero.x = f.pinAt[0]; hero.y = f.pinAt[1]; hero.vx = hero.vy = hero.kx = hero.ky = 0; } if (f.st > 0.7) f.strike = 1 + sm(3.0, 2.3, f.st) * 0.25; if (f.st > 2.3 && f.st < 2.9) shake = Math.max(shake, 1.2); /* it leans its weight on the leg, then draws it out */ if (f.st <= 0) { f.state = 'calm'; f.st = 4; } }
  { let nf = 1e9; if (f.x > 5450 && f.x < 6500) for (const w of [...FWALL, GWALL]) if (Math.abs(f.x - w[0]) < 90) nf = Math.min(nf, nearSeg(f.x, f.y, w)[0]); f.over = (f.over || 0) + ((nf < 20 ? 1 : 0) - (f.over || 0)) * ease(dt, nf < 20 ? 8 : 4); top *= 1 - 0.68 * f.over; } /* at a fence it slows, and lifts each leg clean over the rail */
  f.prev = f.state; if (go) f.want = Math.atan2((go[1] - f.y) / CAM_Y, go[0] - f.x);
  f.turn += wrap(f.want - f.turn) * ease(dt, f.state === 'attack' ? 7 : 3.5); f.dir = Math.round(f.turn / D32) * D32; const sp = go && Math.abs(wrap(f.want - f.turn)) < 0.9 ? top : 0; f.vx += (Math.cos(f.turn) * sp - f.vx) * ease(dt, 4); f.vy += (Math.sin(f.turn) * sp - f.vy) * ease(dt, 4);
  const bx = f.x, by = f.y, fixed = ['stab', 'spent', 'pin', 'attack'].includes(f.state); if (!fixed) { f.x += (f.vx + f.kx * 0.3) * dt; f.y += (f.vy + f.ky * 0.3) * CAM_Y * dt; const [ox, oy] = pushOut(f.x, f.y, f.r, true); f.x += ox; f.y += oy; } f.kx *= Math.exp(-dt * 9); f.ky *= Math.exp(-dt * 9);
  const v = Math.hypot(f.x - bx, (f.y - by) / CAM_Y) / Math.max(dt, 1e-3); f.stride += ((v > 5 ? 1 : 0) - f.stride) * ease(dt, 5); f.walk += v * dt * (0.075 + 0.06 * (f.over || 0)); f.rouse += ((f.state === 'calm' ? 0.2 : 1) - f.rouse) * ease(dt, 3); f.stuck = go && v < top * 0.3 ? (f.stuck || 0) + dt : 0;
}
function beastTick(f, dt) {
  const k = f.kind, B = BEAST[k], d = ranged(f, hero), safe = hero.down || safeAt(hero.x, hero.y), hid = hero.hidden, home = G2(f.x - f.hx, f.y - f.hy); f.t -= dt; f.fury = 0; f.sus = 0;
  // how near he may come before it knows: running is heard from far off, crouching and crawling get him close, and the grass hides him from everything but the thing that lives in it
  const notice = safe ? 0 : k === 4 ? (hid ? 26 : hero.crawl ? 60 : hero.crouch ? 95 : loudRun() ? 230 : 165) : k === 5 ? (loudRun() ? 150 : hero.crawl ? 30 : hero.crouch ? 54 : 90) : hero.splash > 0 ? 165 : (hero.crawl ? 30 : hero.crouch ? 46 : 72);
  let go = null, top = 0, turn = 5, low = 0, la = null;
  if (!['stagger', 'calm', 'chase', 'back', 'attack', 'lure', 'eat'].includes(f.state)) { f.state = 'calm'; f.t = 1; }
  if (f.state === 'stagger') { f.wind *= 1 - ease(dt, 12); f.strike *= 1 - ease(dt, 12); if (f.t <= 0) { if (!comeLook(f)) { f.state = 'chase'; f.lost = 0; f.t = 0.3; } } }
  else if (f.state === 'eat') { const g = f.goal, t0 = f.et; f.et += dt; la = f.et < 2.5 ? Math.atan2((g[1] - f.y) / CAM_Y, g[0] - f.x) : null; for (const tt of [0.75, 1.25]) if (t0 < tt && f.et >= tt) { f.strike = 1.2; splash(g[0], g[1], 4); } // two exact pokes with the beak, to be sure of it
    if (f.et > 1.85 && f.et < 2.4) f.strike = 1.25; if (t0 < 2.4 && f.et >= 2.4) { BAITS = BAITS.filter(b => !(b.kind === 'fish' && G2(b.x - g[0], b.y - g[1]) < 8)); splash(g[0], g[1], 3); } if (f.et > 2.4 && f.et < 4.6) f.gulp = Math.sin((f.et - 2.4) * 9); else f.gulp = 0; if (f.et > 6.5) { f.state = 'calm'; f.t = 1.5; f.goal = null; } }
  else if (f.state === 'lure') { const g = f.goal || [f.x, f.y]; la = Math.atan2((g[1] - f.y) / CAM_Y, g[0] - f.x); if (k !== 6) { f.want = la; turn = 3; } if (d < notice) { f.state = 'chase'; f.cry = 1; f.lost = 0; f.t = 0.5; } else if (f.t <= 0 || f.t < LURE_TIME - 3.5) { f.state = 'calm'; f.t = 1.5; f.goal = null; } }
  else if (f.state === 'calm') {
    if (d < notice) { f.state = 'chase'; f.cry = 1; f.lost = 0; f.t = k === 5 ? 0 : 0.5; once('beast' + k, k === 4 ? 'A stag, but nothing lives behind that skull. It is slow, and its antlers reach far. Do not let it walk you down.' : k === 5 ? 'Something was lying in the grass! It bites and springs back. Meet it with a blow as it comes in.' : 'The tall bird in the shallows is no heron. Keep well out of reach of that beak.', 7); }
    else if (k === 4) { const g = f.path[f.pi % f.path.length]; if (G2(g[0] - f.x, g[1] - f.y) < 30 || f.stuck > 2.5) { f.pi++; f.stuck = 0; f.t = 2 + Math.random() * 4; } if (f.t <= 0) { go = g; top = 32; turn = 2.5; } }
    else if (k === 5) { if (home > 16) { go = [f.hx, f.hy]; top = 62; } else low = 1; }
    else { if (home > 10) { go = [f.hx, f.hy]; top = 24; } else if (d < 190 && !hid) la = away(f, hero); else f.want += Math.sin(time * 0.4 + f.hx) * dt * 0.25; }
  } else if (f.state === 'chase') {
    const far = d > (k === 4 ? 330 : k === 5 ? 260 : 150) || (hid && d > 70); f.lost = far ? f.lost + dt : 0; turn = k === 5 ? 11 : 6;
    if (safe || f.lost > 2.2 || (k !== 6 && home > (k === 4 ? 640 : 360))) { f.state = 'calm'; f.t = 1.5; f.cry = 0; }
    else if (d < B.reach * 0.86 && f.t <= 0) { f.state = 'attack'; f.at = 0; f.landed = false; f.want = away(f, hero); }
    else if (k === 6 && G2(hero.x - f.hx, hero.y - f.hy) > 96) f.want = away(f, hero); // it will not leave the water's edge
    else { go = [hero.x, hero.y]; top = k === 4 ? 76 : k === 5 ? 178 : 38; if (d < B.reach * 0.6) { go = null; f.want = away(f, hero); } }
  } else if (f.state === 'back') { const a = away(hero, f) + (f.side || 1) * 0.9; go = [f.x + Math.cos(a) * 60, f.y + Math.sin(a) * 60 * CAM_Y]; top = 150; turn = 10; if (f.t <= 0) { f.state = 'chase'; f.side = -(f.side || 1); } } // the stalker springs away and circles
  else if (f.state === 'attack') { f.at += dt; turn = f.at < B.wind ? 7 : 0.5; if (f.at < B.wind) { f.wind += (1 - f.wind) * ease(dt, 14); f.want = away(f, hero); }
    else { f.wind *= 1 - ease(dt, 22); f.strike += (1 - f.strike) * ease(dt, 30); if (!f.landed) { f.landed = true; if (k === 5) { f.kx += Math.cos(f.dir) * 300; f.ky += Math.sin(f.dir) * 300; } if (ranged(f, hero) < B.reach + 8 && Math.abs(wrap(away(f, hero) - f.dir - (k === 6 ? f.neck || 0 : 0))) < B.arc) hurtHero(f, B.dmg); }
      if (k === 6 && !f.twice && f.at > B.wind + 0.15) { f.twice = true; f.at = B.wind * 0.45; f.landed = false; f.strike = 0.15; } // the wader stabs twice, almost at once
      else if (f.at > B.wind + (k === 4 ? 0.6 : 0.34)) { f.twice = false; f.state = k === 5 ? 'back' : 'chase'; f.t = k === 5 ? 0.9 + Math.random() * 0.5 : k === 4 ? 0.9 : 0.7; } } }
  if (f.state !== 'attack') { f.wind *= 1 - ease(dt, 10); f.strike *= 1 - ease(dt, 9); } f.rouse += ((f.state === 'calm' ? 0 : 1) - f.rouse) * ease(dt, 5); f.look += (low - f.look) * ease(dt, low ? 2.5 : 9);
  if (k === 6) { if (f.state === 'chase' || f.state === 'attack') la = away(f, hero); const rel = la === null ? 0 : wrap(la - f.dir), aim = f.state === 'attack' && f.at >= B.wind; if (!aim) f.neck = (f.neck || 0) + (clamp(rel, -2.1, 2.1) - (f.neck || 0)) * ease(dt, la === null ? 2 : f.state === 'calm' ? 3.5 : 7); // the long neck follows him; the body only comes round, slowly, when the neck cannot reach
    if (Math.abs(rel) > 1.9) f.swing = 1; else if (Math.abs(rel) < 0.5) f.swing = 0; if (go) turn = 2.2; else if (la !== null) { f.want = f.swing ? la : f.dir; turn = 0.75; } }
  const bx = f.x, by = f.y; let gx = 0, gy = 0; if (go) { const a = Math.atan2((go[1] - f.y) / CAM_Y, go[0] - f.x), off = wrap(a - f.dir), kk = Math.max(0.3, Math.cos(off)); gx = Math.cos(f.dir + off * 0.3) * top * kk; gy = Math.sin(f.dir + off * 0.3) * top * kk; f.want = a; } // it walks the way it faces and comes round in a curve
  const e = ease(dt, k === 5 ? 9 : 5); f.vx += (gx - f.vx) * e; f.vy += (gy - f.vy) * e; f.x += (f.vx + f.kx) * dt; f.y += (f.vy + f.ky) * CAM_Y * dt; f.kx *= Math.exp(-dt * 9); f.ky *= Math.exp(-dt * 9);
  if (k === 6) { const h = G2(f.x - f.hx, f.y - f.hy); if (h > 46) { f.x = f.hx + (f.x - f.hx) * 46 / h; f.y = f.hy + (f.y - f.hy) * 46 / h; } } else for (let i = 0; i < 2; i++) { const [ox, oy] = pushOut(f.x, f.y, f.r); f.x += ox; f.y += oy; clearCart(f); }
  if (!(hero.down) && d < 20) { const a = away(hero, f); f.x += Math.cos(a) * (20 - d); f.y += Math.sin(a) * (20 - d) * CAM_Y; }
  for (const c of CAMPS) if (c.lit && ranged(c, f) < c.safe + 10) { const a = away(c, f), m = c.safe + 10 - ranged(c, f); f.x += Math.cos(a) * m; f.y += Math.sin(a) * m * CAM_Y; }
  const sp = Math.hypot(f.x - bx, (f.y - by) / CAM_Y) / Math.max(dt, 1e-4); if (go && sp < top * 0.25) f.stuck = (f.stuck || 0) + dt; else f.stuck = 0; f.walk += sp * dt * (k === 4 ? 0.075 : k === 5 ? 0.11 : 0.12); f.stride += (Math.min(1, sp / (k === 5 ? 90 : 45)) - f.stride) * ease(dt, 8);
  f.turn = f.dir = f.dir + wrap(f.want - f.dir) * ease(dt, turn);
}
function foeTick(f, dt) {
  f.flash = Math.max(0, f.flash - dt); f.jolt = (f.jolt || 0) * Math.exp(-dt * 7); if (f.cry >= 1) snd(f.kind === 3 ? 'snarl' : 'cry', f.x, f.y, { gap: 0.3 }); f.cry = Math.max(0, f.cry - dt); if (f.gone) return;
  if (f.pose && f.state !== 'dead' && f.state !== 'ko') { f.alert = 0; const d = ranged(f, hero); f.stretch = 0; f.dir = f.turn = f.want = f.post; f.vx = f.vy = 0; f.stride = 0; f.rouse = 0; f.look += ((d < 150 ? clamp(wrap(away(f, hero) - f.dir), -1, 1) * 0.6 : 0) - f.look) * ease(dt, 1.2); // it does not move. Its head, a very little
    if (f.hp < 90 || f.flash > 0 || (stage === 2 && !hero.down && (d < (hero.crouch ? 30 : 58) || (busyRes && busyRes.kind === 'berry' && d < 120)))) { f.pose = false; f.stretch = 0; f.state = 'chase'; f.sus = 1; f.seen = [hero.x, hero.y]; f.lost = 0; f.cry = 1; shake = Math.max(shake, 4); } else return; }
  if (f.state === 'ko') { f.t -= dt; f.koA = clamp((f.koA || 0) + (f.t > 1.3 ? dt * 1.1 : -dt * 0.8), 0, 1); f.vx = f.vy = 0; f.stride = 0; f.rouse *= 1 - ease(dt, 4); f.sus = 0; if (f.t <= 0) { f.koA = 0; f.state = 'look'; f.t = 3; f.sus = 0.4; f.goal = null; } return; } // knocked flat by the great stick: down for a while, then it gets up again
  if (f.state === 'dead') { const t0 = f.t, wolf = f.kind >= 3, now = t => t0 < t && f.t >= t; f.t += dt; f.fall = wolf ? sm(0.5, 0.88, f.t) : sm(DIE.tip, DIE.land, f.t);
    if (now(wolf ? 0.26 : DIE.knees)) crumble(f, 5, 0, 0, 1.5); if (now(wolf ? 0.86 : DIE.land)) crumble(f, wolf ? 7 : 18, wolf ? 0 : 14, 0, wolf ? 1.5 : 3.5); if (!wolf) { if (now(DIE.head)) crumble(f, 7, 10, 18, 0); if (now(DIE.arm)) crumble(f, 4, 4, 14, 0); if (now(DIE.head + 0.38)) crumble(f, 4, 24, 0, 1); } if (now(wolf ? 4.5 : 6.5)) crumble(f, 10, wolf ? 0 : 10, 0, 0);
    f.strike *= 1 - ease(dt, 6); f.wind *= 1 - ease(dt, 6); f.rouse *= 1 - ease(dt, 3); f.stride = 0; if (f.t > (f.kind >= 3 ? 4.5 : 6.5)) { f.fade -= dt * 0.7; if (f.fade <= 0) f.gone = true; } return; }
  if (f.kind === 7) return stiltTick(f, dt);
  if (f.kind > 3) return beastTick(f, dt);
  if (f.state === 'hold') return; if (f.kind === 3) { f.wid ??= FOES.indexOf(f); if (f.callT > 0 && (f.callT -= dt) <= 0 && (f.state === 'sleep' || f.state === 'calm')) { f.wake = 0; f.state = 'look'; f.t = 5; f.goal = null; f.guard = true; f.cdir = 1; f.sus = 0.6; f.cry = 1; } f.howlT = Math.max(0, (f.howlT || 0) - dt); f.howlA = (f.howlA || 0) + ((f.howlT > 0.25 ? 1 : 0) - (f.howlA || 0)) * ease(dt, 7); }
  if (f.state !== 'sleep' && f.sleep > 0) f.sleep = Math.max(0, f.sleep - dt * 2.5);
  const script = f.state === 'march' || f.state === 'pound' || f.state === 'sleep' || f.state === 'lure', d = ranged(f, hero), hunting = f.state === 'chase' || f.state === 'attack'; let see = script ? 0 : sees(f), go = null, top = 0, turn = 6;
  if (script) { f.sus = 0; f.heard = null; }
  // running near one is the surest way to be killed: it is on him at once, faster than he is, and its blows come quick and heavy
  f.fury = Math.max(0, (f.fury || 0) - dt); f.stag = Math.max(0, (f.stag || 0) - dt);
  if (f.kind < 3 && !script && loudRun() && !hero.down && d < 190 && f.state !== 'stagger' && !safeAt(hero.x, hero.y) && inHome(hero, -2) === inHome(f, -2)) { f.fury = 5; if (!hunting) { f.state = 'chase'; f.cry = 1; f.sus = 1; f.lost = 0; f.seen = [hero.x, hero.y]; startle(f, hero.x, hero.y); once('ranpast', 'It heard you running. They are quicker than you, and they hit hard when roused. Walk, or crouch.', 6); } }
  if (f.kind < 3) { f.tic = (f.tic || 0) * Math.exp(-dt * 8); if ((f.ticT = (f.ticT ?? Math.random() * 3) - dt) <= 0) { f.ticT = (0.7 + Math.random() * 3.2) * (hunting ? 0.5 : 1); f.tic = Math.random() < 0.5 ? -1 : 1; } f.lz = ((f.lz ?? Math.random()) + dt * 0.3) % 1; f.lurch = Math.round(f.lz < 0.9 ? f.lz / 0.9 * 5 : (1 - f.lz) * 50); f.snap = Math.max(0, (f.snap || 0) - dt); }
  if (see) { f.sus += see * dt; f.seen = [hero.x, hero.y]; f.lost = 0; } else { f.lost += dt; if (!hunting) f.sus = Math.max(0, f.sus - dt * (f.wary ? 0.08 : 0.16)); }
  f.lookA = null; if (f.kind < 3 && !script) { const cur = f.state === 'calm' && f.sus > 0.2 ? (see || f.lost < 0.8 ? 2 : 1) : 0; if (cur === 1 && !f.cockS) f.cockS = Math.random() < 0.5 ? -1 : 1; if (!cur) f.cockS = 0; if (cur && !f.aw) snd('growl', f.x, f.y, { gap: 0.4, vol: 0.8 }); f.aw = cur; if (f.state === 'calm' || f.state === 'search') f.wind += ((cur === 2 ? 0.24 : 0) - f.wind) * ease(dt, 5); } /* 1 = it heard something: it stops with its head cocked. 2 = it half saw him: it stops and stares, arms coming up */
  if (f.kind < 3 && (f.state === 'calm' || f.state === 'search') && !f.body) for (const o of FOES) if (o !== f && o.kind < 3 && !o.gone && (o.state === 'ko' || o.state === 'dead') && !(f.bodies ||= new Set()).has(o) && G2(o.x - f.x, o.y - f.y) < 130 && Math.abs(wrap(Math.atan2((o.y - f.y) / CAM_Y, o.x - f.x) - f.dir)) < 1.15) { f.bodies.add(o); f.body = o; f.bt = 0; f.state = 'look'; f.t = 0; f.goal = [o.x + (f.x < o.x ? -18 : 18), o.y]; f.sus = Math.max(f.sus, 0.5); startle(f, o.x, o.y); break; } /* one of its own lying on the ground: it goes over to it */
  // a lantern left burning draws them to an empty cart
  if (f.state === 'calm' && f.kind < 3 && cart.found && cart.glow > 0.5 && !cart.dead && !cart.held && !safeAt(cart.x, cart.y) && ranged(f, cart) < 170 && Math.abs(wrap(away(f, cart) - f.dir)) < 1.2) { f.sus = Math.min(0.7, f.sus + dt * 0.36); f.heard = [cart.x, cart.y]; }
  if (f.kind === 3 && f.guard && f.state === 'look' && f.sus >= 1 && d > 70 && FOES.filter(o => o.kind === 3 && alive(o) && (o.state === 'chase' || o.state === 'attack')).length >= 2) f.sus = 0.96; // two go in at a time: the rest wait their turn
  if (f.sus >= 1 && !hunting && f.state !== 'stagger') { if (f.kind === 3 && !f.howled) wolfHowl(f); f.state = 'chase'; f.cry = 1; f.sus = 1; startle(f, hero.x, hero.y); f.seen = f.seen || [hero.x, hero.y]; f.lost = 0; if (!f.warned) { f.warned = true; say('It has seen you.', 2.2); } }
  else if (f.heard && !hunting && f.state !== 'stagger' && f.state !== 'wreck' && f.sus > 0.5) { f.state = 'look'; f.t = 0; f.goal = f.heard; f.heard = null; f.body = null; }
  else if (f.kind < 3 && f.state === 'calm' && f.seen && !see && f.sus > 0.45 && f.lost > 0.9 && f.lost < 4) { f.state = 'look'; f.t = 0; f.goal = f.seen; } /* it thought it saw something: it walks to where that was */
  f.alert = Math.max(0, (f.alert || 0) - dt); f.t -= dt; const at = (p, r) => G2(p[0] - f.x, p[1] - f.y) < r;
  if (f.state === 'calm' && f.rush && f.kind === 0 && !said.t_behind && f.sus < 0.2 && !f.goal && esc.phase === 'done') { f.want = f.post; f.t = Math.max(f.t, 1); } // the first one keeps its post, turned a little away from the house
  if (f.state === 'calm') { // stands like a dead tree, now and then shuffles to another spot
    if (f.to2 && !f.goal && f.sus < 0.2) { if (!f.drifted) { if (at(f.to, 40) && (f.driftT = (f.driftT ?? 3.5) - dt) <= 0) { f.drifted = true; f.hx = f.to2[0]; f.hy = f.to2[1]; f.goal = f.to2; } } else if (!at(f.to2, 14) && at(f.to2, 130) && f.t <= 0) f.goal = f.to2; } // one of the two drifts on after the noise, and stops a little ahead of the other and to its right
    if (f.goal) { if (at(f.goal, 10) || f.stuck > 1.2) { f.goal = null; f.t = 2.5 + Math.random() * 4; } else { go = f.goal; top = 25; } }
    else if (f.post !== undefined) { if (!(f.sus > 0.2)) f.want = f.post; if (f.sleepy && f.sus < 0.1 && (f.doze = (f.doze || 0) + dt) > 3) { f.state = 'sleep'; f.wake = f.doze = 0; } }
    else if (f.job === 'scrape' && f.sus < 0.2 && (f.jobT ||= RES.filter(q => q.kind === 'tree' && G2(q.x - f.hx, q.y - f.hy) < 200).sort((a, b) => G2(a.x - f.hx, a.y - f.hy) - G2(b.x - f.hx, b.y - f.hy))[0] || 1) !== 1) { const T = f.jobT, a = Math.atan2((T.y - f.y) / CAM_Y, T.x - f.x);
      if (G2(T.x - f.x, T.y - f.y) > 44) { if (f.t <= 0) { f.goal = [T.x - Math.cos(a) * 33, T.y - Math.sin(a) * 33 * CAM_Y]; f.stuck = 0; } } else { f.want = a; f.strike *= 1 - ease(dt, 6); if ((f.jc = (f.jc || 0) - dt) <= 0) { if (f.jn > 0) { f.jn--; f.jc = 0.5 + Math.random() * 0.2; f.strike = 0.75; snd('scrape', T.x, T.y); f.side = -(f.side || 1); if (f.shown) for (let i = 0; i < 2; i++) dust.push({ x: T.x - Math.cos(a) * 9, y: T.y - 16 - Math.random() * 8, vx: (Math.random() - 0.5) * 30, vy: 12 + Math.random() * 20, t: 0, n: 1, c: Bn[3] }); } else { f.jn = 4 + (Math.random() * 4 | 0); f.jc = 2.5 + Math.random() * 3.5; } } } }
    else if (f.job === 'haul' && f.sus < 0.2) { if (f.t <= 0) { if (!f.haulB) { f.haulB = [f.hx, f.hy]; for (const [ox, oy] of [[150, 40], [-150, -30], [120, -70], [-120, 70], [90, 0], [-90, 0]]) if (room(f.hx + ox, f.hy + oy)[0] > 20) { f.haulB = [f.hx + ox, f.hy + oy]; break; } } f.leg = !f.leg; f.goal = f.leg ? f.haulB : [f.hx, f.hy]; f.stuck = 0; } }
    else if (f.t <= 0) { for (let i = 0; i < 12; i++) { const p = [f.hx + (Math.random() - 0.5) * 230, f.hy + (Math.random() - 0.5) * 90]; if (room(...p)[0] > 20) { f.goal = p; break; } } f.t = 3; }
    if (f.sus > 0.2 && f.heard) f.want = Math.atan2((f.heard[1] - f.y) / CAM_Y, f.heard[0] - f.x);
    if (f.aw) { go = null; if (f.aw === 2 && f.seen) { const a = Math.atan2((f.seen[1] - f.y) / CAM_Y, f.seen[0] - f.x); f.lookA = a; if (f.sus > 0.5) f.want = a; } else f.tic = (f.cockS || 1) * 0.85; }
    else if (f.gave > 0) { f.gave -= dt; if (f.goal && f.seen && f.gave % 2.6 < 0.95) { go = null; f.lookA = Math.atan2((f.seen[1] - f.y) / CAM_Y, f.seen[0] - f.x); } } /* going back, it stops now and then and looks over its shoulder */
    else if (f.kind < 3 && !f.goal?.job && (f.trT = (f.trT || 0) - dt) <= 0) { f.trT = 0.4; const p = freshPrint(f); if (p) { f.state = 'look'; f.t = 0; f.goal = [p.x, p.y]; f.trk = 7; f.trkT = p.t; f.sus = Math.max(f.sus, 0.3); once('track', 'It has found your tracks and follows them. Crouched steps leave none.', 6); } }
  } else if (f.state === 'march') { go = f.goal; top = f.fast ? 108 : 30; turn = 9; if (at(f.goal, 26)) { f.state = 'pound'; f.t = 0.2; }
  } else if (f.state === 'pound') { f.want = f.face ?? 0; f.strike *= 1 - ease(dt, 7); if (f.keep && !cellar && !hero.down && d < (hero.crouch ? 55 : 105)) { f.state = 'chase'; f.sus = 1; f.cry = 1; f.lost = 0; f.seen = [hero.x, hero.y]; } else if (f.t <= 0) { f.t = 0.5 + Math.random() * 0.35; f.strike = 1; if (f.keep) { if (ranged(f, hero) < 420) shake = Math.max(shake, 0.6); for (let i = 0; i < 2; i++) splinter(f.x + Math.cos(f.face) * 12, f.y + Math.sin(f.face) * 10); } else { shake = Math.max(shake, 1); for (let i = 0; i < 3; i++) splinter(HOME.x0, HOME.y + 8); } }
  } else if (f.state === 'sleep') { // neither light nor the noise of the cart wakes it, only being touched: by the cart, or by someone walking into it. Close by, it stirs
    f.sleep = Math.min(1, f.sleep + dt * 0.8); const gap = Math.min(...[-12, 0, 12].map(k => { const b = { x: f.x + Math.cos(f.dir) * k, y: f.y + Math.sin(f.dir) * k * CAM_Y }; return Math.min(cart.dead ? 99 : boxGap(b) - 9, hero.down ? 99 : ranged(b, hero) - (hero.crouch ? 15 : 19)); })), stir = gap < 16 ? 0.5 : 0; if (gap < 3) f.wake = 1; else if (f.wake < 1) f.wake += (stir - f.wake) * ease(dt, 6);
    if (f.kind === 3 && hero.running && !hero.down && gap < 64) f.wake = Math.min(1, f.wake + dt * 2.2); // running past, with or without the cart, wakes them
    if (f.wake >= 1) { f.wake = 0; f.state = 'look'; f.t = 3; f.goal = null; f.sus = 0.7; f.cry = 1; f.want = away(f, hero); once('woke', 'You woke it!', 2.5); if (f.kind === 3) wolfHowl(f); } else if (f.wake > 0.25) once('stir', 'It stirs. Keep your distance.', 3);
  } else if (f.state === 'lure') { // a stone has landed: it goes to see, looks at the spot, and gives up after four seconds
    if (f.t <= 0) { f.state = 'calm'; f.goal = [f.hx, f.hy]; f.stuck = 0; } else if (!at(f.goal, 24) && f.stuck < 1) { go = f.goal; top = 50; } else f.want = Math.atan2((f.goal[1] - f.y) / CAM_Y, f.goal[0] - f.x) + Math.sin(time * 3) * 0.3;
  } else if (f.state === 'look') {
    if (f.kind === 3 && f.guard) { // called up by the howl: it stands four-square where it rose and does not take its eyes off him. One of them walks a slow ring round the fight
      if (hero.down || d > 600 || safeAt(hero.x, hero.y)) { f.guard = false; f.state = 'calm'; f.goal = [f.hx, f.hy]; } else { f.t = 2; f.goal = null; f.want = away(f, hero); turn = 3.2;
        if (f.circler) { const a = away(hero, f) + 0.45 * f.cdir, p = [hero.x + Math.cos(a) * 150, hero.y + Math.sin(a) * 150 * CAM_Y]; if (room(...p)[0] > 18 && !(f.stuck > 0.8)) { go = p; top = 26; turn = 4; } else { f.cdir = -f.cdir; f.stuck = 0; } } } }
    else if (f.body && (!f.goal || at(f.goal, 24) || f.stuck >= 1)) { f.goal = null; f.bt += dt; f.want = Math.atan2((f.body.y - f.y) / CAM_Y, f.body.x - f.x); f.strike += (0.5 - f.strike) * ease(dt, 3); if (f.bt > 2.3) { f.body = null; f.wary = true; f.strike = 0; once('body', 'It found the other one. It knows something is out here now, and it will not forget.', 6); startSearch(f, [f.x, f.y]); } } /* it bends over the one on the ground, then starts to look for who did it */
    else if (f.goal && !at(f.goal, 22) && f.stuck < 1) { go = f.goal; top = 50; f.t = 2.6; if (f.trk > 0) { f.trk -= dt; top = 38; } }
    else if (f.trk > 0 && nextPrint(f)) { f.t = 2.6; }
    else { f.goal = null; f.trk = 0; f.want += Math.sin(time * 2.2) * dt * 2.4; if (f.kind < 3 && cart.found && !cart.dead && !cart.held && boxGap(f) < 90 && !safeAt(cart.x, cart.y)) { f.state = 'wreck'; f.t = 0.5; } else if (f.t <= 0) { f.state = 'calm'; f.goal = [f.hx, f.hy]; } }
  } else if (f.state === 'chase') {
    top = f.kind === 3 ? 126 : f.fury > 0 ? 168 : 93; turn = f.fury > 0 ? 13 : 9; const onCart = f.kind < 3 && cart.held && boxGap(f) < d - 22; f.target = onCart ? 'cart' : 'hero';
    if (hero.down) { f.state = 'look'; f.sus = 0.3; f.goal = null; f.t = 2; }
    else if (onCart && boxGap(f) < 20) { f.want = away(f, cart); startSwing(f); } else if (!onCart && d < 54 && see) { f.want = away(f, hero); startSwing(f); }
    else if (f.lost > 0.4 && f.seen && at(f.seen, 16) || f.lost > 5 || G2(f.x - f.hx, f.y - f.hy) > 460 || safeAt(hero.x, hero.y)) { if (f.kind < 3 && !safeAt(hero.x, hero.y)) startSearch(f); else { f.state = 'look'; f.goal = safeAt(hero.x, hero.y) ? [f.hx, f.hy] : null; f.t = 3; f.sus = 0.55; f.heard = null; } }
    else if (f.kind === 3 && see && d < 240) { // a wolf does not run straight in: it circles low, a few bounds one way, a pause, then it comes
      f.flank ??= f.wid % 2 ? 1 : -1; if ((f.stalkT = (f.stalkT ?? 0.6 + (f.wid % 3) * 0.5) - dt) <= 0) { f.rushing = !f.rushing; f.stalkT = f.rushing ? 1.5 : 1.3 + Math.random() * 1.6; if (!f.rushing && Math.random() < 0.45) f.flank = -f.flank; }
      if (f.rushing) { go = f.seen; top = 150 * (0.75 + 0.4 * Math.abs(Math.sin(time * 6.5 + f.wid))); }
      else { const a = away(hero, f) + f.flank * 0.85, R0 = 92 + 16 * Math.sin(time * 0.9 + f.wid * 2); go = [hero.x + Math.cos(a) * R0, hero.y + Math.sin(a) * R0 * CAM_Y]; const beat = (time * 0.75 + f.wid * 0.37) % 1; top = beat < 0.2 ? 14 : 58 + 62 * Math.abs(Math.sin(time * 5 + f.wid * 1.7)); if (room(...go)[0] < 14) { f.flank = -f.flank; go = f.seen; } } }
    else go = onCart ? [cart.x, cart.y] : f.seen;
  } else if (f.state === 'search') { turn = 5; // it lost him: it looks into the nearest tall grass and at the cart, peers about at each, and only then gives it up
    if (hero.down) { f.state = 'calm'; f.goal = [f.hx, f.hy]; }
    else if (f.goal && !at(f.goal, 20) && f.stuck < 1) { go = f.goal; top = 44; if (cart.found && !cart.dead && !cart.held && boxGap(f) < 40 && !safeAt(cart.x, cart.y)) { f.state = 'wreck'; f.t = 0.5; } }
    else if (f.goal) { f.goal = null; f.t = 2; f.stuck = 0; f.peerA = f.turn; }
    else { f.want = (f.peerA ?? f.turn) + Math.sin((2 - f.t) * 3.1) * 1.05; if (f.t <= 0) { const p = f.spots && f.spots.shift(); if (p) f.goal = p; else { f.state = 'calm'; f.goal = [f.hx, f.hy]; f.gave = 8; f.sus = 0.25; } } }
  } else if (f.state === 'wreck') {
    if (cart.dead || cart.held || safeAt(cart.x, cart.y)) { f.state = 'look'; f.goal = null; f.t = 2; } else if (boxGap(f) > 18) { go = [cart.x, cart.y]; top = 55; } else { f.want = away(f, cart); if (f.t <= 0) { f.target = 'cart'; startSwing(f, true); } }
  } else if (f.state === 'attack') {
    // a fast swipe that follows him almost until it lands, and often a second one with the other arm
    const on = f.on; f.at += dt; turn = f.at < on - 0.07 ? 16 : 1; if (f.at < on - 0.05) { f.wind += (1 - f.wind) * ease(dt, 24); f.strike *= 1 - ease(dt, 24); if (f.target === 'hero' && see) f.want = away(f, hero); }
    else if (f.at < on + 0.13) { if (!f.hit) { f.hit = true; const g = f.target === 'cart' ? 60 : clamp((ranged(f, hero) - 24) * 9, 60, 330); f.kx = Math.cos(f.dir) * g; f.ky = Math.sin(f.dir) * g; } f.strike += (1 - f.strike) * ease(dt, 34); f.wind *= 1 - ease(dt, 34);
      if (!f.landed && f.at > on) { if (f.target === 'cart' && boxGap(f) < 34) { f.landed = true; hurtCart(f); } else if (ranged(f, hero) < 46 && Math.abs(wrap(away(f, hero) - f.dir)) < 1.05) { f.landed = true; hurtHero(f, f.kind === 3 ? 18 : f.fury > 0 ? 34 : 24); } } }
    else if (f.combo && f.at > on + 0.16) { f.combo = false; f.side = -f.side; f.at = 0; f.on = 0.24 + Math.random() * 0.1; f.hit = f.landed = false; }
    else { f.strike *= 1 - ease(dt, 8); f.wind *= 1 - ease(dt, 10); if (f.at > on + 0.7) { f.state = f.back ? 'wreck' : 'chase'; f.t = 0.9; } }
  } else if (f.state === 'stagger') { f.wind *= 1 - ease(dt, 12); f.strike *= 1 - ease(dt, 12); if (f.t <= 0) { if (!comeLook(f)) { f.state = 'chase'; f.lost = 0; } } }
  if (f.kind === 3 && f.howlT > 0) { go = null; f.vx *= 1 - ease(dt, 10); f.vy *= 1 - ease(dt, 10); }
  const bx = f.x, by = f.y; let gx = 0, gy = 0; if (go && f.kind < 3 && !hunting && f.state !== 'march') top *= (time * 1.5 + f.hx * 0.013) % 1 < 0.68 ? 1.35 : 0.08; // a few quick steps, then it stops dead
  if (go) { let a = Math.atan2((go[1] - f.y) / CAM_Y, go[0] - f.x) + f.veer; gx = Math.cos(a) * top; gy = Math.sin(a) * top; f.want = a; if (f.kind === 3 && f.state !== 'attack') { const off = wrap(a - f.turn), k = Math.max(0.35, Math.cos(off)); gx = Math.cos(f.turn + off * 0.35) * top * k; gy = Math.sin(f.turn + off * 0.35) * top * k; turn = Math.min(turn, 6.5); } else if (f.kind < 3 && f.state !== 'attack' && f.state !== 'stagger' && !(f.snap > 0)) { const off = wrap(a - f.turn), k = clamp(0.5 + 0.75 * Math.cos(off), f.rouse > 0.7 ? 0.22 : 0.06, 1); gx = Math.cos(f.turn + off * 0.5) * top * k; gy = Math.sin(f.turn + off * 0.5) * top * k; } } /* a walker goes the way its body faces: to turn back it slows, steps round, and only then sets off. */ // a wolf runs the way it is facing and comes round in a curve: it does not slide sideways
  const k = ease(dt, 7); f.vx += (gx - f.vx) * k; f.vy += (gy - f.vy) * k; f.x += (f.vx + f.kx) * dt; f.y += (f.vy + f.ky) * CAM_Y * dt; f.kx *= Math.exp(-dt * 9); f.ky *= Math.exp(-dt * 9);
  for (let i = 0; i < 2; i++) { const [ox, oy] = pushOut(f.x, f.y, f.r); f.x += ox; f.y += oy; clearCart(f); }
  for (const o of [hero, ...FOES]) if (o !== f && !(o === hero && hero.down) && (o === hero || alive(o))) { const q = ranged(o, f), m = o === hero ? 22 : 30; if (q < m) { const a = away(o, f); f.x += Math.cos(a) * (m - q); f.y += Math.sin(a) * (m - q) * CAM_Y; } }
  for (const c of CAMPS) if (c.lit && ranged(c, f) < c.safe + 10) { const a = away(c, f), m = c.safe + 10 - ranged(c, f); f.x += Math.cos(a) * m; f.y += Math.sin(a) * m * CAM_Y; } // firelight keeps it out
  const mx = f.x - bx, my = (f.y - by) / CAM_Y, sp = Math.hypot(mx, my) / dt; if (go && sp < top * 0.35) { f.stuck += dt; if (f.stuck > 0.3 && !f.veer) f.veer = Math.random() < 0.5 ? 1.2 : -1.2; } else { f.stuck = 0; f.veer *= 1 - ease(dt, 1.6); if (Math.abs(f.veer) < 0.1) f.veer = 0; }
  if (f.snap > 0) turn = 45; const q = wrap(f.want + idleOff(f, dt, go) - f.turn), swing = f.kind < 3 && !(f.snap > 0) && f.state !== 'attack' && f.state !== 'stagger' && !f.pose; if (swing) { const W = 2.5 + 3.3 * clamp(f.rouse || 0, 0, 1); f.om = (f.om || 0) + (clamp(q * 5.5, -W, W) - (f.om || 0)) * ease(dt, 8); f.turn = wrap(f.turn + f.om * dt); } else { f.om = 0; f.turn = wrap(f.turn + q * ease(dt, turn)); } /* turning has weight: it winds up, comes round at a steady rate and settles, instead of whipping to the new heading */ const pv = swing ? Math.min(1, Math.abs(f.om) / 2.5) * 16 * dt : 0, pvx = Math.cos(f.turn) * pv, pvy = Math.sin(f.turn) * pv; if (Math.abs(wrap(f.turn - f.dir)) > D32 * 0.6) f.dir = Math.round(f.turn / D32) * D32; if (f.state === 'attack' || f.state === 'stagger') stepLegs(dt, mx * 0.3, my * 0.3, false, f, 20); else stepLegs(dt, mx + pvx, my + pvy, false, f, 20); if (f.kind < 3 && f.shown && sp > 12 && (f.pt = (f.pt || 0) - dt) <= 0) { f.pt = 0.55; f.ps = -(f.ps || 1); prints.push({ x: f.x, y: f.y, a: f.turn, s: f.ps, t: time, foe: true }); snd('step', f.x, f.y, { s: surfAt(f.x, f.y), v: 0.7, gap: 0.05 }); } /* and the feet step it round while it pivots */
  if (f.kind === 3) { const lookAt = f.state !== 'sleep' && f.state !== 'attack' && f.rouse > 0.3 && !hero.down ? clamp(wrap(away(f, hero) - f.dir), -1.25, 1.25) : 0; f.head = (f.head || 0) + (lookAt - (f.head || 0)) * ease(dt, 7); if (Math.abs(f.head) < 0.02 && !lookAt) f.head = 0; } // a wolf keeps its eyes on him while its body goes where it is going
  const r = hunting || f.state === 'attack' || f.state === 'stagger' || f.state === 'wreck' ? 1 : f.guard && f.state === 'look' ? 0.95 : f.state === 'look' || f.state === 'lure' || f.state === 'search' ? 0.6 : f.sus > 0.25 ? 0.45 : 0; f.rouse += (r - f.rouse) * ease(dt, 5); const look0 = f.look || 0; f.look = f.state === 'look' && !go ? Math.sin(time * 1.3) : f.glance > 0 ? f.gside * sm(0, 0.6, 2 - f.glance) * sm(0, 0.6, f.glance) : 0; f.eyeCool = Math.max(0, (f.eyeCool || 0) - dt); if (f.rush && f.kind === 0 && !said.t_behind && f.state === 'calm' && !go && !(f.eye > 0)) f.look = Math.sin(time * 0.7); if (f.eye > 0) { f.eye -= dt; const k = sm(0, 0.5, 3.2 - f.eye) * sm(0, 0.9, f.eye); f.eyeL = (f.eyeL || 0) + (clamp(wrap(away(f, hero) - f.dir), -1.3, 1.3) * k - (f.eyeL || 0)) * ease(dt, 5); f.look = f.eyeL; f.rouse = Math.max(f.rouse, 0.4 * k); } else f.eyeL = 0; if (f.lookA != null) f.look = clamp(wrap(f.lookA - f.dir), -1.25, 1.25); else if (swing && Math.abs(f.look) < 0.05 && Math.abs(q) > 0.3) f.look = clamp(q * 0.9, -1, 1); /* the head goes first, the body follows */ f.look = look0 + (clamp(f.look, -1.1, 1.1) - look0) * ease(dt, 3.5); // the head never snaps: it comes round
}
function startSearch(f, from) { const c = from || f.seen || [f.x, f.y], spots = GRASS.map(q => [q[0], q[1], G2(q[0] - c[0], q[1] - c[1])]).filter(q => q[2] < 170 && G2(q[0] - f.hx, q[1] - f.hy) < 520).sort((a, b) => a[2] - b[2]).slice(0, 2).map(q => { const a = Math.atan2((f.y - q[1]) / CAM_Y, f.x - q[0]); return [q[0] + Math.cos(a) * 22, q[1] + Math.sin(a) * 22 * CAM_Y]; });
  if (cart.found && !cart.dead && !cart.held && G2(cart.x - c[0], cart.y - c[1]) < 220 && !safeAt(cart.x, cart.y)) spots.push([cart.x, cart.y]);
  if (!spots.length) for (let i = 0; i < 6 && spots.length < 2; i++) { const a = Math.random() * TAU, p = [c[0] + Math.cos(a) * 62, c[1] + Math.sin(a) * 46]; if (room(...p)[0] > 16) spots.push(p); }
  f.state = 'search'; f.spots = spots; f.goal = null; f.t = 1.5; f.sus = 0.55; f.heard = null; f.peerA = f.turn; f.stuck = 0; }
function startSwing(f, back = false) { const mad = f.fury > 0 && !back; f.state = 'attack'; f.at = 0; f.on = (0.25 + Math.random() * 0.12) * (mad ? 0.6 : 1); f.side = Math.random() < 0.5 ? -1 : 1; f.combo = !back && f.target === 'hero' && (mad || Math.random() < 0.5); f.hit = f.landed = false; f.back = back; }

function rushers() { return FOES.filter(f => f.rush && alive(f)); }
// ---------- the opening, played live: the horse stands harnessed outside; when he steps out, two of them come out of the trees and it bolts with the cart ----------
const ROADLEN = (() => { const L = [0]; for (let i = 1; i < ROAD.length; i++) L.push(L[i - 1] + Math.hypot(ROAD[i][0] - ROAD[i - 1][0], ROAD[i][1] - ROAD[i - 1][1])); return L; })();
const roadAt = d => { let i = 1; while (i < ROAD.length - 1 && ROADLEN[i] < d) i++; const k = clamp((d - ROADLEN[i - 1]) / (ROADLEN[i] - ROADLEN[i - 1] || 1), 0, 1); return [ROAD[i - 1][0] + (ROAD[i][0] - ROAD[i - 1][0]) * k, ROAD[i - 1][1] + (ROAD[i][1] - ROAD[i - 1][1]) * k]; };
let team = null; // the horse and where it is along the road
function hitchUp() { team = { t: 0, s: 212, v: 0, x: 0, y: 0, th: 0, walk: 0, stride: 0, ear: 0 }; esc.phase = 'pick'; for (const f of FOES) if (f.keep) { f.state = 'hold'; f.x = f.x0; f.y = f.y0; f.hx = f.to[0]; f.hy = f.to[1]; f.vx = f.vy = 0; f.fade = 0; } for (const f of rushers()) { f.state = 'hold'; f.x = f.x0; f.y = f.y0; f.hx = f.to[0]; f.hy = f.to[1]; f.vx = f.vy = 0; f.fade = 0; f.fast = false; f.drifted = false; f.driftT = undefined; } placeTeam(); }
function placeTeam() { const a = roadAt(team.s), b = roadAt(team.s - 96), th = Math.atan2((a[1] - b[1]) / CAM_Y, a[0] - b[0]); Object.assign(team, { x: a[0], y: a[1], th }); Object.assign(cart, { x: b[0], y: b[1], th, om: 0, held: false, found: false }); }
// where the bolting horse lost the cart: just past the big camp, run off the road with its tail in the trees and the handles left pointing back at the road
const WRECK = [2186, 444, -2.5]; let tracked = false;
// the ruts of the wheels and the prints of the hooves, all the way from the house to where the cart lies
function paintTracks() { if (tracked || !gctx) return; tracked = true; const g = gctx, end = ROAD.findIndex(p => p[0] > 2140), L = ROADLEN[end], pts = []; for (let d = 118; d < L; d += 2) pts.push(roadAt(d)); const last = pts[pts.length - 1]; for (let k = 1; k <= 34; k++) { const t = k / 34; pts.push([last[0] + (WRECK[0] - 10 - last[0]) * t, last[1] + (WRECK[1] - 10 - last[1]) * t * t]); }
  const q = rng(88), n = pts.length; for (let i = 1; i < n - 1; i++) { const [x, y] = pts[i], dx = pts[i + 1][0] - pts[i - 1][0], dy = pts[i + 1][1] - pts[i - 1][1], d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d, sw = (Math.sin(i * 0.021) * 7 + Math.sin(i * 0.0071 + 2) * 9) * Math.min(1, (n - i) / 60); // the cart swings from side to side behind a bolting horse
    for (const k of [-1, 1]) { if (q() < 0.1) continue; const X = Math.round(x + nx * (k * 12 + sw)), Y = Math.round(y + ny * (k * 12 + sw) * CAM_Y); g.fillStyle = 'rgba(22,17,12,.5)'; g.fillRect(X, Y, 2, 2); g.fillStyle = 'rgba(196,176,136,.16)'; g.fillRect(X, Y - 1, 2, 1); }
    if (i % 14 === 0 && i < n - 30) for (const [a, b] of [[-4, 0], [4, 3], [-3, 10], [5, 13]]) { if (q() < 0.1) continue; const X = Math.round(x + nx * (a + sw * 0.4) + dx / d * b), Y = Math.round(y + (ny * (a + sw * 0.4) + dy / d * b) * CAM_Y); g.fillStyle = 'rgba(18,14,10,.6)'; g.fillRect(X, Y, 3, 2); g.fillRect(X, Y - 1, 1, 1); g.fillRect(X + 2, Y - 1, 1, 1); } }
  for (let d = L, i = 0; d < L + 520; d += 30, i++) { const [x, y] = roadAt(d), [x2, y2] = roadAt(d + 6), dx = x2 - x, dy = y2 - y, m = Math.hypot(dx, dy) || 1; for (const [a, b] of [[-4, 0], [4, 3], [-3, 10], [5, 13]]) { if (q() < 0.15 + i * 0.04) continue; const X = Math.round(x - dy / m * a + dx / m * b), Y = Math.round(y + (dx / m * a + dy / m * b) * CAM_Y); g.fillStyle = 'rgba(18,14,10,.55)'; g.fillRect(X, Y, 3, 2); g.fillRect(X, Y - 1, 1, 1); g.fillRect(X + 2, Y - 1, 1, 1); } } // the horse ran on alone
}
function unhitch() { paintTracks(); team = null; esc.phase = 'done'; if (!CAMPTEST && stage === 1 && !bag.stone && hero.x < 420 && DOORSTONES.items.length) teach('stones'); for (const f of rushers()) if (f.kind === 0) f.post = Math.PI + 0.95; const [x, y, th] = WRECK; Object.assign(cart, { x, y, th, v: 0, om: 0, found: false, held: false }); for (const f of rushers()) if (f.state === 'hold' || f.state === 'march') { f.x = f.hx; f.y = f.hy; f.fade = 1; f.state = 'calm'; f.goal = null; f.t = 1; } }
function teamTick(dt) {
  const h = team, R = rushers();
  if (intro && esc.phase === 'pick') { if (intro.t !== undefined) { intro.t += dt; hero.want = Math.PI; hero.vx = hero.vy = 0; if (intro.t > 0.25) hero.reading = true; if (intro.t > 0.95) { intro = null; readNote(); tut.first = true; } } else if ((intro.w = (intro.w || 0) + dt) > 5) intro.t = 0; }
  if (esc.phase === 'pick') { h.walk += dt * 1.2; h.stride = 0.05; { const d = G2(hero.x - h.x, hero.y - h.y); if (d < 30 && d > 0.1) { hero.x += (hero.x - h.x) / d * (30 - d); hero.y += (hero.y - h.y) / d * (30 - d) * CAM_Y; } } // he cannot walk through the horse
    if (!CAMPTEST && !esc.out && hero.x > HOME.x1 - 5 && inHome(hero, 12)) hero.x = HOME.x1 - 5; // the back door waits for him to say so
    if (!CAMPTEST && hero.x > HOME.x1 + 24) { esc.phase = 'bolt'; h.t = 0; hero.vx = hero.vy = 0; hero.want = 0; } placeTeam(); return; }
  const t = h.t += dt; h.ear = sm(0, 0.5, t); for (const f of FOES) if (f.keep && f.state === 'hold' && t > 2.2) { f.state = 'march'; f.goal = [f.hx, f.hy]; f.fast = true; f.fade = 0.01; }
  R.forEach(f => { f.fade = Math.min(1, f.fade + dt * 1.4); if (f.state === 'hold') { f.state = 'march'; f.goal = [f.hx, f.hy]; f.fast = true; } else if (f.state === 'pound' || (f.state === 'march' && (G2(f.x - f.hx, f.y - f.hy) < 30 || t > 6))) { f.state = 'calm'; f.goal = null; f.t = 4; f.strike = 0; f.want = 0; } });
  if (t < 1.1) { h.walk += dt * 13; h.stride = 0.35 * sm(0, 0.4, t); } // stamping
  else { 
    h.v = Math.min(280, h.v + 270 * dt); h.s += h.v * dt; h.walk += dt * (6 + h.v / 16); h.stride = Math.min(1, 0.4 + h.v / 200); cart.v = h.v; if (Math.random() < dt * 30) dust.push({ x: cart.x - Math.cos(cart.th) * 20 + (Math.random() - 0.5) * 30, y: cart.y + 10, vx: (Math.random() - 0.5) * 20, vy: -10 - Math.random() * 14, t: 0, n: 2, c: Dt[2 + (Math.random() * 2 | 0)] }); }
  placeTeam(); for (const f of R) if (f.state === 'calm') { f.want = away(f, h); f.t = Math.max(f.t, 1.5); f.goal = null; } // they stand and watch it go
  if ((h.x - hero.x > 520 && t > 6.2) || t > 12) unhitch();
}
function openingTick(dt) {
  if (stage === 3) { sandTick(dt); return; }
  roofA += ((!inHome(hero, 4) ? 1 : 0) - roofA) * ease(dt, 5);
  for (const m of SMOKE) if (Math.abs(m[0] - camX) < 560 && Math.random() < dt * 9) puffs.push({ x: m[0] + (Math.random() - 0.5) * 3, y: m[1], vx: 4 + Math.random() * 6, vy: -(9 + Math.random() * 6), t: 0, dark: m[2] });
  for (const p of puffs) { p.t += dt / 3.6; p.x += p.vx * dt; p.y += p.vy * dt; p.vy *= 1 - dt * 0.2; } puffs = puffs.filter(p => p.t < 1);
  if (stage === 1) { // the camp country: house, road, small camp, glade, big camp
    if (team) teamTick(dt);
    for (const f of FOES) if (f.keep && alive(f)) { if (f.state !== 'hold') f.fade = Math.min(1, (f.fade || 0) + dt * 1.4); if (f.state === 'hold' && esc.phase === 'done') { f.x = f.hx; f.y = f.hy; f.fade = 1; f.state = 'pound'; f.t = 0.3; } else if (f.state === 'calm' && G2(f.x - f.hx, f.y - f.hy) < 26 && ranged(f, hero) > 130) { f.state = 'pound'; f.t = 0.3; f.sus = 0; } }
    if (esc.phase === 'done' && !team && bag.stone > 0 && said.t_stones && !said.t_slot && !tut) teach('slot');
    if (esc.phase === 'done' && !team && bag.stone > 0 && !said.t_throw && (said.slotOk || !said.t_stones) && !tut && rushers().some(f => alive(f) && f.state === 'calm' && ranged(f, hero) < 330)) teach('throw');
    if (said.t_throw && !said.t_behind && rushers().some(f => alive(f) && f.state === 'lure')) teach('behind');
    for (const f of FOES) if (alive(f) && f.kind < 3 && f.state !== 'hold' && !f.rush && ranged(f, hero) < 300) once('sneak', 'Something stands on the road ahead. Crouch in the tall grass and it cannot see you, or come at it from behind.', 8);
    if (G2(CAMPS[0].x - hero.x, CAMPS[0].y - hero.y) < 120 && !CAMPS[0].lit) once('smallcamp', 'An old camp: cold ashes and what is left of a tent. Three wood lights the fire, and a lit fire saves your journey.', 8);
    if (!said.treehit && RES.some(r => r.kind === 'tree' && r.items.length && Math.abs(r.x - hero.x) < 40 && ranged(r, hero) < 40)) once('treehit', 'A small dead tree. Two blows of your stick break it for its wood: press Attack beside it.', 6);
    if (G2(SPUR[0][0] - hero.x, SPUR[0][1] - hero.y) < 70) once('spur', 'A narrow path leads off north. Dead trees break under a blow: press Attack beside one.', 7);
    if (!team && !cart.found && !cart.dead && ranged(hero, cart) < 150) { cart.found = true; say('Your cart, at an old camp, the lantern still burning. The horse has torn loose and is gone. Light the fire.', 8); }
    if (!CAMPTEST && hero.x > 2100 && !nap) { // the road out: he goes with the cart and everything on it, or not at all
      const left = leftBehind(), lim = !cart.dead && !cart.held && cart.x > 2215 ? cart.x + 70 : 2215, why = cart.dead ? 'Not without a cart. Build one at the workbench.' : !cart.held && hero.x > lim - 15 ? 'Not without the cart. Take the handles.' : left.length && hero.x > 2200 ? `Your ${left.map(k => BIG[k].name.toLowerCase()).join(' and ')} would be left behind. Pick ${left.length > 1 ? 'them' : 'it'} up and load the cart first.` : '';
      if (why) { if (!(esc.told > time)) { esc.told = time + 5; say(why, 5); } if (hero.x > lim) { const d = hero.x - lim; hero.x -= d; if (cart.held) { cart.x -= d; cart.v = Math.min(cart.v, 0); } } }
      else if (hero.x > 2300) once('gate', 'The road runs on under black trees. Nothing in there sleeps for long.', 6);
      if (!why && cart.held && hero.x > SHUT[0] + 150 && cart.x > SHUT[0] + 85) { stage = 2; lastCamp = -1; spawn = [hero.x, hero.y]; shake = Math.max(shake, 3); saveGame('The Black Forest. There is no way back now.'); } // no cut: the forest simply closes behind him
    }
    if (cart.found && BASE.lit && (kit.bench && !kit.bench.cart || kit.chest && !kit.chest.cart)) once('packup', 'A workbench and a chest stand here. Walk up to each one, press Pick up, carry it to the cart and press Load. Then take the cart on along the road east.', 10);
    return; }
  shutA = stage === 2 ? Math.min(1, shutA + dt / 1.7) : 0; // the thorns grow across the road behind him
  if (stage === 2 && hero.x < SHUT[0] + 34 && hero.x > 2300 && !nap) { hero.x = SHUT[0] + 34; once('noback', 'The thorns have closed the road behind you. There is only forward.', 4); }
  if (stage === 2 && !cart.dead && cart.x < SHUT[0] + 62 && cart.x > 2300) { cart.x = SHUT[0] + 62; cart.v = Math.max(cart.v, 0); }
  if (stage === 2) once('dark', 'The Black Forest. Your lantern is the only light, and things can see it too: the Lamp button puts it out. Keep moving.', 9);
  if (cart.held) { for (const p of STONES) if (G2(p[0] - cart.x, p[1] - cart.y) < 190) once('boulders', 'Boulders lie in the road. Steer round them.', 5); if (cart.x > 4400 && spawn[0] < 4300) spawn = along(ROAD2, 0.36, 30).slice(0, 2); if (cart.x > 5010 && spawn[0] < 4900) spawn = along(ROAD2, 0.745, 30).slice(0, 2); }
  if (stage === 2 && denIn(hero.x, hero.y) > -45) once('den', 'A wolf den, and the pack is asleep. Steer between them, and do not touch a single one.', 7);
  { const f = FOES.find(o => o.wayOut); if (f && alive(f) && f.state === 'calm' && ranged(f, hero) < 330) once('guard', 'One of them stands in the way out, looking the other way. Throw a stone, or strike from behind.', 7); }
  if (hero.x > 5560) once('open', 'Open sky. The road runs on between the houses.', 5); if (hero.x > 6130) once('burnt', 'This one burned not long ago.', 4);
  if (stage === 2 && hero.x > 6620) once('outback', 'Open country. Tall grass to hide in, wood and food for the taking, and the cart can go anywhere.', 7); if (stage === 2 && hero.x > 8080) once('river', 'A river, and still water to the south of it. The bank is gentle enough to bring the cart right down. A good place to camp.', 8);
}
// out of the house and through the trees, he comes on foot into the camp country; the cart waits at the base camp at its far end
function toCamp() {
  for (const f of FOES) if (f.kind < 3 && f.x > 2300 && f.x < 4000) { f.hp = 0; f.gone = true; } // the ones from the house do not follow
  stage = 1; esc.phase = 'done'; const [x, y, th] = BASE.cartAt; Object.assign(cart, { x, y, th, held: false, v: 0, om: 0, pitch: -0.23, broke: 0, crack: 0, inHole: false, found: false }); reversing = false; if (!kit.bench && !kit.chest) baseKit(); furnish();
  hero.x = START[0] + 60; hero.y = START[1] + 6; hero.want = hero.turn = hero.dir = 0; hero.vx = hero.vy = 0; hero.crouch = hero.crawl = false; RES.length = Math.min(RES.length, BASE_RES); rocks = []; aimX = camX = hero.x; aimY = camY = hero.y;
  saveGame('You got away. Follow the road east; there may be a camp.');
}
// from the base camp, cart and all, to the edge of the Black Forest
function toForest() {
  const inHand = cart.held; loose(); cart.held = inHand; stage = 2; esc.phase = 'done'; team = null; for (const f of rushers()) { f.hp = 0; f.gone = true; } lastCamp = -1; const p = along(ROAD2, 0.075, 8), held = cart.held && !cart.dead; Object.assign(cart, { x: p[0], y: p[1], th: p[2], held, v: held ? cart.v : 0, om: 0, pitch: held ? 0 : -0.23, inHole: false, found: true }); reversing = false;
  hero.x = p[0] + 82; hero.y = p[1] + 26; if (held) { [hero.x, hero.y] = hitch(); hero.slide = [0, 0]; hero.want = hero.turn = hero.dir = cart.th; } spawn = [hero.x, hero.y]; if (!held) hero.want = hero.turn = hero.dir = 0; hero.vx = hero.vy = 0; RES.length = Math.min(RES.length, BASE_RES); rocks = []; furnish(); aimX = camX = hero.x; aimY = camY = hero.y;
  saveGame('The Black Forest. Keep the lantern close, and the cart moving.');
}
function update(dt) {
  if (menu) { craftTick(dt); return; }
  time += dt; if (busy > 0 && (busy -= dt) <= 0) finishGather(); napTick(dt); move(dt); if (hero.x > 5450 && hero.x < 6500) for (const c of COTS) if (c[4] && c[4] !== 'barn' && Math.abs(hero.x - c[0]) < c[2] / 2 + 6 && hero.y > c[1] && hero.y < c[1] + c[3] / 2 + 49) hero.y = c[1] + c[3] / 2 + 49; /* he stops at the front wall */ openingTick(dt);
  if (woods(hero.x) > 0) { const si = Math.sin(cart.th) * 25, co = Math.cos(cart.th) * 25 * CAM_Y, feet = [(Math.hypot(hero.vx, hero.vy) > 12 && !(hero.jump > 0)) || cart.held && Math.abs(cart.v) > 5 ? [hero.x, hero.y] : null, ...(cart.held && Math.abs(cart.v) > 5 ? [[cart.x - si, cart.y + co], [cart.x + si, cart.y - co]] : [])];
    for (const t of TWIGS) if (!t.broke && Math.abs(t.x - hero.x) < 110) for (const p of feet) if (p && G2(p[0] - t.x, p[1] - t.y) < 9) { t.broke = true; for (let i = 0; i < 5; i++) dust.push({ x: t.x, y: t.y, vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.8) * 34, t: 0, n: i < 2 ? 2 : 1, c: Bn[3 + (Math.random() * 3 | 0)] }); break; } }
  hero.tuck = (hero.tuck || 0) + (0 - (hero.tuck || 0)) * ease(dt, cart.held ? 4 : 14); // standing, he is between the handles with his arms at his sides; pulling, he leans out ahead and they trail a little behind him
  if (hero.slide) { hero.slide = hero.slide.map(v => v * Math.exp(-dt * 11)); if (Math.hypot(...hero.slide) < 0.6) hero.slide = null; }
  // the cover swells with a small overshoot and settles
  const goal = laden() / cartMax(); cart.vf += ((goal - cart.fill) * 70 - cart.vf * 9) * dt; cart.fill += cart.vf * dt; if (Math.abs(goal - cart.fill) < 0.004 && Math.abs(cart.vf) < 0.02) { cart.fill = goal; cart.vf = 0; }
  for (const r of RES) r.shake = Math.max(0, r.shake - dt); for (const p of pops) p.t += dt * 2.6; pops = pops.filter(p => p.t < 1);
  if (hintT > 0 && (hintT -= dt) <= 0) $('hint').textContent = '';
  craftTick(dt); gear.fed = Math.max(0, gear.fed - dt); tentT = gear.tent ? Math.min(1, tentT + dt * 2.2) : 0;
  for (const c of CAMPS) { c.glow += ((c.lit ? 1 : 0) - c.glow) * ease(dt, 2.2); if (c.lit && Math.random() < dt * 3) spark(c); }
  for (const p of sparks) { p.t += dt * 1.1; p.x += p.vx * dt; p.y += p.vy * dt; } sparks = sparks.filter(p => p.t < 1);
  if (G2(hero.x - CAMPS[0].x, hero.y - CAMPS[0].y) < 120 && !CAMPS[0].lit) once('old', 'An old camp. Search what was left behind.', 5);
  for (const f of FOES) if (alive(f) && f.kind < 3 && !f.rush && f.state === 'calm' && ranged(f, hero) < 250) once('foe', 'Something is standing there. Stay out of its sight, or fight it.', 5);
  if (!arrived && stage === 1 && cart.found && Math.hypot(cart.x - CAMP[0], cart.y - CAMP[1]) < 112) { arrived = true; if (!CAMPS[1].lit && CAMPTEST) say(`Another empty camp. The ashes are cold. Light the fire with ${FIRE_WOOD} wood.`, 6); }
  const t = target();
  if (t && t.kind === 'gather' && t.res.kind !== 'bigtree') once('gather', 'Press the button to gather.', 3);
  stageEl.classList.toggle('fishing', !!fish); label($('cancelb'), fish && fish.phase !== 'reel' ? 'Cancel' : '');
  label($('act'), fish ? (fish.phase === 'bite' ? 'Pull up!' : fish.phase === 'snag' ? 'Pull!' : fish.phase === 'wait' ? 'Wait' : '') : t ? ({ load: 'Load', sleep: 'Sleep', wheel: 'Fix wheel', light: 'Light fire', craft: kit.bench ? 'Rest' : 'Craft', pick: 'Open', find: t.find?.dig ? 'Dig' : 'Take', fish: fish ? (fish.phase === 'bite' ? 'Strike!' : fish.phase === 'snag' ? 'Pull!' : 'Reel in') : 'Fish', cross: 'Cross', gate: gateT > 0 ? 'Pull back' : 'Hold', leave: 'Leave house', hatch: 'Go down', climb: 'Climb up', note: 'Read', wear: 'Look', game: 'Take', down: 'Enter', up: 'Leave', }[t.kind] || (t.res.items[0] === 'stump' ? 'Clear' : t.res.search ? 'Search' : t.res.kind === 'tree' || t.res.kind === 'bigtree' ? 'Chop' : t.res.kind === 'log' ? 'Pick up' : t.res.kind === 'vine' ? 'Cut' : 'Pick')) : ''); label($('cartb'), cart.held ? 'Let go' : canGrab() && !scene ? 'Pull' : ''); $('cartb').classList.toggle('on', cart.held); label(revB, cart.held ? 'Reverse' : ''); const free = !cart.held && !hero.down && !nap && !scene; label($('hitb'), free ? 'Attack' : ''); label($('jump'), free && !hero.crawl && !hero.logs && !hero.carry ? 'Jump' : ''); label($('dodge'), free && !hero.crouch && !hero.logs && !hero.carry ? 'Run' : ''); $('dodge').classList.toggle('on', hero.running); label($('crouch'), free ? (hero.logs || hero.carry ? 'Put down' : hero.hidden ? 'Hidden' : hero.crawl ? 'Rise' : hero.crouch ? 'Stand' : 'Crouch') : ''); $('crouch').classList.toggle('on', hero.crouch); { const u = using(), use = u === 'trip' ? (tripA ? 'Tie off' : 'Set charge') : u === 'stew' ? 'Eat' : u === 'med' ? 'Bandage' : ammo() ? (shooter(u) ? 'Shoot' : u === 'rod' ? 'Cast' : u === 'club' ? 'Swing' : 'Throw') : ''; label($('toss'), free && !menu && !hero.logs && !hero.carry ? use : ''); drawSlots(free && !menu); } $('toss').classList.toggle('on', !!hero.aim); label($('lamp'), playing && !nap && !menu && nearLamp() ? (cart.lamp ? 'Lamp out' : 'Light lamp') : ''); $('lamp').classList.toggle('on', cart.lamp); revB.classList.toggle('on', !!(reversing || keys.r));
  floatK = !cart.held && !hero.logs && !hero.carry && !hero.down && !nap && !menu && !scene && busy <= 0 ? Object.keys(BIG).find(k => kit[k] && !kit[k].cart && !kit[k].held && G2(kit[k].x - hero.x, kit[k].y - hero.y) < BIG[k].r + 34) || (bySide() ? 'cargo' : (fireBy = CAMPS.find(c => c.lit && G2(c.x - hero.x, c.y - hero.y) < 58)) ? 'fire' : null) : null;
  $('stage').classList.toggle('inmenu', !!menu && !$('menu').hidden); if (menu) $('act').hidden = true; const fl = $('float'); fl.hidden = !floatK || !!menu; $('fb').hidden = floatK === 'cargo'; { const tb = floatK === 'fire' ? 'Travel' : 'Pick up'; if ($('fb').textContent !== tb) $('fb').textContent = tb; } if (floatK) { const o = floatK === 'cargo' ? { x: cart.x, y: cart.y - 14 } : floatK === 'fire' ? { x: fireBy.x, y: fireBy.y - 8 } : kit[floatK]; fl.style.left = (o.x - camX + VW / 2) / VW * 100 + '%'; fl.style.top = (o.y - 16 - camY + VH / 2) / VH * 100 + '%'; const a = floatK === 'cargo' ? 'Cargo' : floatK === 'bench' || floatK === 'fire' ? 'Craft' : 'Open'; if ($('fa').textContent !== a) $('fa').textContent = a; }
  chip($('bag'), 'bag', slots(bag), gear.bagMax); chip($('load'), 'newcart', laden(), cartMax());
  label($('eat'), gear.fed > 0 ? `Fed ${Math.ceil(gear.fed)}s` : ''); $('eat').disabled = true;
  const hp = '' + Math.ceil(hero.hp); if ($('life').dataset.t !== hp) { $('life').dataset.t = hp; $('hpbar').style.width = hero.hp + '%'; $('life').setAttribute('aria-label', `Health ${Math.ceil(hero.hp)} of 100`) }
  const cs = !cart.found ? 'n' : cart.dead ? 'x' : Math.ceil(cart.hp) + (cart.hit > 0 ? '!' : ''); if ($('load').dataset.c !== cs) { $('load').dataset.c = cs; $('load').hidden = cart.dead || !cart.found; $('cartbar').parentElement.hidden = cart.hp >= 100; $('cartbar').style.width = cart.hp + '%'; $('load').classList.toggle('struck', cart.hit > 0); }
}
// every button has its own colour and picture; the word under it goes away once it has been used a few times
const COL = { act: '#c9aa6c', cartb: '#b98d62', hitb: '#b9654f', rev: '#b98d62', dodge: '#8e9fa3', jump: '#a3a08a', crouch: '#93a17a', toss: '#9db4ba', cancelb: '#a39a8a', lamp: '#c9995a' };
// each button is a worn eight-sided plate: dark wood, a dull rim in its own colour, a hairline inside and four nail heads
const plate = (col, on) => { const P = '14,2 86,2 98,14 98,86 86,98 14,98 2,86 2,14', Q = '17,8 83,8 92,17 92,83 83,92 17,92 8,83 8,17', c = col.replace('#', '%23'); return `url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><polygon points='${P}' fill='%231c1812' fill-opacity='${on ? 0.78 : 0.5}' stroke='${c}' stroke-opacity='${on ? 0.95 : 0.62}' stroke-width='4'/><polygon points='${Q}' fill='${c}' fill-opacity='${on ? 0.22 : 0}' stroke='%230c0b08' stroke-opacity='.5' stroke-width='2'/>${[[20, 20], [80, 20], [20, 80], [80, 80]].map(([x, y]) => `<rect x='${x - 2}' y='${y - 2}' width='4' height='4' fill='${c}' fill-opacity='.55'/>`).join('')}</svg>")`; };
const GLYPH = { attack: [[2, 13, 12, 3], [3, 8, 8, 13]], rkey: [[5, 3, 5, 13], [5, 3, 10, 3], [10, 3, 11.5, 5.5], [11.5, 5.5, 10, 8], [10, 8, 5, 8], [8, 8, 11.5, 13]], jump: [[2, 13, 5, 6], [5, 6, 8, 3], [8, 3, 11, 6], [11, 6, 14, 13], [5, 13, 11, 13]], dodge: [[3, 3, 7, 8], [7, 8, 3, 13], [9, 3, 13, 8], [13, 8, 9, 13]], crouch: [[3, 4, 8, 9], [8, 9, 13, 4], [3, 13, 13, 13]], rise: [[3, 9, 8, 4], [8, 4, 13, 9], [3, 13, 13, 13]], hidden: [[2, 8, 8, 4], [8, 4, 14, 8], [14, 8, 8, 12], [8, 12, 2, 8], [3, 13, 13, 3]], throw: [[10, 2, 12, 2], [9, 3, 13, 3], [9, 4, 13, 4], [9, 5, 13, 5], [10, 6, 12, 6], [2, 14, 5, 11], [3, 8, 5, 6], [8, 13, 10, 11]], lamp: [[5, 5, 11, 5], [5, 5, 5, 13], [11, 5, 11, 13], [5, 13, 11, 13], [8, 8, 8, 10], [6, 3, 10, 3]], pull: [[2, 5, 9, 5], [2, 5, 2, 9], [2, 9, 9, 9], [9, 5, 9, 9], [9, 7, 14, 7], [5, 12, 6, 12]], letgo: [[2, 5, 8, 5], [2, 5, 2, 9], [2, 9, 8, 9], [8, 5, 8, 9], [11, 5, 14, 9], [14, 5, 11, 9], [5, 12, 6, 12]], back: [[13, 8, 3, 8], [3, 8, 7, 4], [3, 8, 7, 12]],
  pick: [[8, 11, 8, 3], [8, 3, 4, 7], [8, 3, 12, 7], [3, 14, 13, 14]], down: [[8, 2, 8, 10], [8, 10, 4, 6], [8, 10, 12, 6], [3, 14, 13, 14]], search: [[4, 3, 9, 3], [9, 3, 11, 6], [11, 6, 9, 10], [9, 10, 4, 10], [4, 10, 2, 6], [2, 6, 4, 3], [10, 10, 14, 14]], chop: [[4, 14, 10, 4], [7, 2, 13, 7], [8, 4, 13, 9], [13, 7, 13, 9]], fire: [[8, 2, 4, 8], [4, 8, 5, 13], [5, 13, 11, 13], [11, 13, 12, 8], [12, 8, 8, 2], [8, 9, 8, 12]], work: [[3, 14, 9, 7], [5, 4, 12, 9], [6, 3, 13, 8]], open: [[3, 5, 13, 5], [3, 5, 3, 13], [13, 5, 13, 13], [3, 13, 13, 13], [3, 9, 13, 9], [8, 9, 8, 10]], sleep: [[8, 3, 2, 13], [8, 3, 14, 13], [2, 13, 14, 13], [8, 9, 8, 13]], wheel: [[5, 2, 11, 2], [11, 2, 14, 6], [14, 6, 14, 10], [14, 10, 11, 14], [11, 14, 5, 14], [5, 14, 2, 10], [2, 10, 2, 6], [2, 6, 5, 2], [8, 3, 8, 13], [3, 8, 13, 8]] };
const LOOK = { Attack: 'attack', Jump: 'jump', 'Pull up!': 'rise', 'Pull!': 'rise', Wait: 'hidden', Cancel: 'down', Dodge: 'dodge', Run: 'dodge', Crouch: 'crouch', Stand: 'rise', Rise: 'rise', Hidden: 'hidden', 'Put down': 'down', Throw: 'throw', Shoot: 'throw', 'Set charge': 'down', Hold: 'down', 'Pull back': 'down', 'Tie off': 'down', Eat: 'pick', Bandage: 'pick', Dig: 'pick', Fish: 'pick', 'Pull!': 'down', 'Reel in': 'pick', 'Strike!': 'attack', Cross: 'pick', 'Lamp out': 'lamp', 'Light lamp': 'lamp', Pull: 'pull', 'Let go': 'letgo', Reverse: 'back', Load: 'down', Sleep: 'sleep', Rest: 'sleep', 'Fix wheel': 'wheel', 'Light fire': 'fire', Craft: 'work', Work: 'work', Open: 'open', Read: 'pick', Wear: 'pick', Look: 'search', Clear: 'chop', Chop: 'chop', Search: 'search', Pick: 'pick', Take: 'pick', Enter: 'down', Leave: 'pick', 'Leave house': 'open', 'Set out': 'pick', 'Pick up': 'pick', Cut: 'pick' };
function glyph(name, col) { // small pixel drawing: every line is walked dot by dot
  const c = document.createElement('canvas'); c.width = c.height = 18; const x = c.getContext('2d'), dots = []; for (const [a, b, d, e] of GLYPH[name]) { const n = Math.max(Math.abs(d - a), Math.abs(e - b), 1); for (let i = 0; i <= n; i++) dots.push([Math.round(a + (d - a) * i / n), Math.round(b + (e - b) * i / n)]); }
  x.fillStyle = 'rgba(22,16,10,.75)'; for (const [a, b] of dots) x.fillRect(a, b, 4, 4); { const h = v => parseInt(v, 16), m = /^#(..)(..)(..)$/.exec(col || ''); x.fillStyle = m ? `rgb(${[1, 2, 3].map(i => Math.round(h(m[i]) * 0.5 + [228, 217, 189][i - 1] * 0.5)).join()})` : col; } for (const [a, b] of dots) x.fillRect(a + 1, b + 1, 2, 2); return c;
}
for (const id in COL) { const b = $(id); b.style.setProperty('--c', COL[id]); b.style.setProperty('--plate', plate(COL[id], 0)); b.style.setProperty('--plateOn', plate(COL[id], 1)); let used = 0; b.addEventListener('pointerdown', () => { if (++used > 3 && id !== 'act') b.classList.add('known'); }); }
const label = (b, t) => { if (b.id === 'toss' && t) LOOK[t] = 'rkey'; if (b.dataset.t === t) return; b.dataset.t = t; b.hidden = !t; b.replaceChildren(); if (!t) return; if (b.id === 'eat') b.append(icon('stew'), t); else { b.setAttribute('aria-label', t); b.append(glyph(LOOK[t], COL[b.id]), el('span', 'cap', t)); } };
const chip = (b, i, n, m) => { const t = n + '/' + m; if (b.dataset.t === t) return; b.dataset.t = t; const q = b.querySelector('b'); if (!b.querySelector('canvas')) b.prepend(icon(i)); q.textContent = t; b.classList.toggle('full', n >= m); b.setAttribute('aria-label', `${i === 'bag' ? 'Bag' : 'Cart'}, ${n} of ${m}. Open`); };

// ---------- drawing ----------
const SHROOMS = [];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1;
let cover = 0; // how far he has sunk into the grass, 0 to 1
let camX = hero.x, camY = hero.y, aimX = 0, aimY = 0;
let tick = 0;
const HEAP = [[[0, 0]], [[-5, 0], [5, 1]], [[0, -4], [-6, 1], [6, 2]], [[-5, -4], [5, -3], [-6, 3], [6, 3]], [[-6, -5], [5, -5], [0, 0], [-7, 4], [7, 4]]]; // how a pile of one to five is laid out
function drawRig() {
  cart.lampOn = cart.lamp; if (!cart.dead) drawCart(cartR, cart); const s0 = hero.slide || [0, 0], lock = cart.held ? hitch() : [hero.x, hero.y], sl = [s0[0] + lock[0] - hero.x, s0[1] + lock[1] - hero.y], dx = hero.x + sl[0] - cart.x, dy = hero.y + sl[1] - cart.y; let hands = null;
  const S2 = sec(), shootNow = shooter(S2) && !cart.held && !hero.carry && !hero.logs && busy <= 0 && !fish && !nap && !hero.down && hero.crawlT < 0.3 && !(hero.dodge > 0) ? S2 : null;
  if (cart.held) hands = [-1, 1].map(s => { const g = cartPoint(cart, GRIP[0], s * GRIP[1], GRIP[2]); return [g[0] - dx, g[1] - dy / CAM_Y, GRIP[2]]; });
  drawHero(heroR, { th: cart.held ? cart.th : hero.dir, walk: hero.walk, stride: hero.stride, run: hero.run, duty: hero.duty, go: hero.go, stepLen: hero.stepLen, pack: gear.bagMax > 15, lean: cart.held ? (hero.lean > 1.2 ? Math.min(hero.lean, 11) : hero.lean > 0 ? 1.2 : Math.max(-4.2, 1.2 + hero.lean * 1.3)) : hero.lean + (hero.readA || 0) * 7, brace: cart.held ? hero.brace || 0 : 0, haul: cart.held ? hero.haul || 0 : 0, look: HERO_LOOKS[gear.look], drag: cart.held ? 0.15 : hero.drag, reach: hero.reach, hands, low: Math.min(1, hero.low + (hero.land || 0) * 0.5 + (hero.jump > 0 ? Math.max(0, 0.16 - hero.jump) * 1.2 : 0)), air: hero.air || 0, prone: hero.prone || 0, dive: hero.dodge > 0 ? 1 - hero.dodge / DIVE : 0, crawl: hero.crawlT, head: cart.held ? hero.headYaw || 0 : hero.idYaw || 0, twist: cart.held ? (hero.headYaw || 0) * 0.38 : hero.twist + (shootNow === 'bow' ? 0.95 : shootNow ? 0.3 : 0) * (hero.raise || 0), pant: hero.tired ? Math.sin(time * 9) * 1.1 : 0, fall: 0, flop: hero.down ? clamp(hero.down / 1.5, 0.01, 1) : 0, axe: !fish && (axeOn() || clubOn()), crude: !gear.steel, club: clubOn(), clubL: sec() === 'club' && !clubOn() && !fish && !cart.held && !hero.carry && !hero.logs && !nap && !hero.down, axeHold: axeOn() && !fish && !cart.held && !hero.down, ghillie: gear.ghillie, skull: gear.mask, logs: hero.hoist.slice(0, hero.logs), carry: hero.carry, lift: hero.lift || 0, toss: fish || (shootNow && hero.raise > 0.1) ? 0 : hero.toss, rodW: rodOn() || !!fish, rodOut: !!fish, rod: rodOn() && !fish && !cart.held && !hero.carry && !hero.logs && !nap && !hero.down, shoot: shootNow ? { kind: shootNow, aim: hero.raise || 0, pull: hero.pull || 0, loaded: gear.bolts > 0 && !(hero.reload > 0.25) } : null, arm: fish ? { a: 0, z: 27, up: hero.fishU || 0, out: 0, edge: 1, lag: 0 } : !(shootNow && hero.raise > 0.1) && !hero.logs && !hero.carry && !hero.toss && hero.armed > 0 && !cart.held && busy <= 0 && hero.crawlT < 0.3 ? { ...hero.arm, a: hero.arm.a - hero.twist } : null });
  if (!cart.dead && Math.abs(dx) < 140 && Math.abs(dy) < 140) hideBehind(heroR, cartR, dx, dy, cart.held ? 7 : 0.5); // his hands are on the handles: the handles must never flicker in front of them
  // drawing a creature is the dearest thing on screen, so a still one keeps its picture and several share the work between frames
  tick++; const many = FOES.reduce((n, f) => n + (f.shown ? 1 : 0), 0);
  FOES.forEach((f, i) => { const was = f.shown; f.shown = !f.gone && Math.abs(f.x - camX) < VW / 2 + 90 && Math.abs(f.y - camY) < VH / 2 + 110; if (!f.shown) return; const byCart = !cart.dead && Math.abs(f.x - cart.x) < 170 && Math.abs(f.y - cart.y) < 170, key = [f.dir, f.walk, f.stride, f.rouse, f.wind, f.strike, f.fall, f.look, f.pose ? 1 : 0, f.stretch || 0, f.neck || 0, f.head || 0, f.jolt || 0, f.sleep || 0, f.tic || 0, f.lurch || 0, f.howlA || 0, f.koA || 0, f.gulp || 0, f.state === 'dead' ? Math.min(f.t, 3.2) : -1, flank(f), f.over || 0, f.reachD || 0].map(v => v.toFixed(2)).join() + (f.flash > 0) + (byCart ? [f.x, f.y, cart.x, cart.y, cart.th].map(v => v.toFixed(1)).join() : '');
    if (was && f.key !== undefined && (key === f.key || (many > 1 && !(f.flash > 0) && (tick + i) % Math.min(3, many)))) return; f.key = key; (DRAWFOE[f.kind] || drawFoe)(foeR[i], { die: f.state === 'dead' ? Math.min(f.t, 3.2) : f.state === 'ko' ? f.koA * 1.25 : undefined, tic: f.tic || 0, lurch: f.lurch || 0, breath: flank(f), sleep: f.sleep || 0, kind: f.kind, gulp: f.gulp || 0, howl: f.howlA || 0, jolt: f.jolt > 0.3 ? [Math.cos(f.joltA - f.dir) * f.jolt, Math.sin(f.joltA - f.dir) * f.jolt] : null, th: f.dir, walk: f.walk, stride: f.stride, go: f.go, stepLen: f.stepLen, rouse: f.rouse, wind: f.wind, strike: f.strike, reach: f.reachD || 40, over: f.over || 0, side: f.side, fall: f.state === 'dead' ? 0 : f.fall, look: f.look, tpose: !!f.pose, coat: !!f.pose, stretch: f.stretch || 0, neck: f.neck || 0, head: f.head || 0, flash: f.flash > 0 }); if (!cart.dead && Math.abs(f.x - cart.x) < 170 && Math.abs(f.y - cart.y) < 170) hideBehind(foeR[i], cartR, f.x - cart.x, f.y - cart.y); });
}
function restPic(g, rows) { const cv = document.createElement('canvas'); cv.width = 140; cv.height = 120; const c = cv.getContext('2d'); for (const row of rows) for (const t of row.t) { const p = pic.tuft[t.v][3]; c.drawImage(p.cv, Math.round(t.x - g.x) + 70 - p.ox, Math.round(t.y - g.y) + 76 - p.oy); } return { cv, ox: 70, oy: 76 }; }
// a clump leans away from whoever pushes through it, shakes while they move, and springs back after they have gone
function swayTuft(t, by, dt) {
  let goal = 0, kick = 0; for (const b of by) { const dx = t.x - b.x, dy = (t.y - b.y) / CAM_Y, d = Math.hypot(dx, dy); if (d < 25) { const k = 1 - d / 25; goal += (Math.abs(dx) < 2 ? (t.v % 2 ? 1 : -1) : Math.sign(dx)) * (1.2 + 2.6 * k); const sp = Math.hypot(b.vx || 0, b.vy || 0); if (sp > 8) kick += Math.sin(time * 23 + t.p * 5) * sp * k * 0.9; } }
  t.bv += ((goal - t.b) * 95 - t.bv * 7 + kick) * dt; t.b = clamp(t.b + t.bv * dt, -4, 4);
}
// a sleeper's flank rises and falls, in a few steps so its picture is not redrawn all the time; faster when it stirs
const flank = f => f.state === 'sleep' ? Math.round(2 * Math.sin(time * (f.wake > 0.25 ? 4.5 : 1.5) + f.hx)) / 2 : 0;
// a wolf's eyes: two small embers fixed to its skull. One goes out as that side of the head turns away, and they close for a blink only now and then
function wolfEyes(f, m, dt, cx, cy, R, blit) {
  f.blink = (f.blink ?? 2 + Math.random() * 5) - dt; if (f.blink < -0.17) f.blink = 5 + Math.random() * 7; const shut = f.blink < 0 || f.state === 'dead'; f.eyes2 ??= [0, 0];
  (m.look || []).forEach(([x, y, turned], i) => {
    const px = m.px[Math.round(y + m.oy) * m.w + Math.round(x + m.ox)], goal = (f.sleep || 0) > 0.3 || f.fall > 0.3 || !px ? 0 : f.stare ? Math.max(turned, 0.8) : turned; f.eyes2[i] += (goal - f.eyes2[i]) * ease(dt, 12); const a = f.eyes2[i] * f.fade; if (a < 0.04) return;
    const fy = f.y - (f.hop || 0), X = R(f.x) - cx + x, Y = R(fy) - cy + y; if (shut) { vc.globalAlpha = a * 0.6; vc.fillStyle = '#5a4420'; vc.fillRect(X - 0.8, Y, 1.6, 0.6); vc.globalAlpha = 1; return; }
    vc.globalCompositeOperation = 'lighter'; vc.globalAlpha = a * (0.55 + 0.35 * f.rouse); blit(pic.ember, R(f.x) + x, R(fy) + y); vc.globalCompositeOperation = 'source-over'; vc.globalAlpha = a; vc.fillStyle = '#d98a2a'; vc.fillRect(X - 0.9, Y - 0.9, 1.8, 1.8); vc.fillStyle = '#ffe3a0'; vc.fillRect(X - 0.5, Y - 0.5, 1, 1); vc.globalAlpha = 1; });
}
function draw(dt) {
  // the camera looks a little ahead and glides
  const lead = cart.held ? [Math.cos(cart.th) * (24 + cart.v * (cart.v < 0 ? 1.3 : 0.35)), Math.sin(cart.th) * (10 + cart.v * (cart.v < 0 ? 0.8 : 0.25))] : [hero.vx * 0.22, hero.vy * 0.18], bx = cart.held ? (hero.x + cart.x) / 2 : hero.x, by = cart.held ? (hero.y + cart.y) / 2 - 4 : hero.y - 10;
  if (hero.aim) { const [x, y] = aimSpot(); lead[0] += (x - hero.x) * 0.45; lead[1] += (y - hero.y) * 0.4; }
  if (fish) { lead[0] += (fish.tx - hero.x) * 0.8; lead[1] += (fish.ty - hero.y) * 0.9; } // look towards where the stone will land
  aimX += (bx + lead[0] - aimX) * ease(dt, 6); aimY += (by + lead[1] - (stage === 1 || stage === 3 ? 0 : sm(5480, 5700, hero.x) * (1 - sm(6480, 6900, hero.x)) * VH * 0.06) - aimY) * ease(dt, 6); camX += (aimX - camX) * ease(dt, 9); camY += (aimY - camY) * ease(dt, 9);
  if (team && esc.phase === 'bolt') { const k = sm(0, 1.2, team.t) * (1 - sm(3.6, 5.5, team.t)); aimX += 120 * k * ease(dt, 6); } // the eye is drawn up the road after the horse
  shake = Math.max(0, shake - dt * 16); const jx = shake * Math.sin(time * 71) * calm, jy = shake * Math.cos(time * 57) * 0.7 * calm;
  const R = v => Math.round(v * SUB) / SUB, cave = inCave(hero), sand = inSand(hero), cx = R(clamp(camX + jx - VW / 2, sand ? SAND_X : cave ? CAVE_X - 40 : 0, (sand ? SAND_X + SAND_W : cave ? MAP_W : ROAD_END) - VW)), cy = R(clamp(camY + jy - VH / 2, 0, Math.max(0, MAP_H - VH)));
  vc.setTransform(SUB, 0, 0, SUB, 0, 0); vc.imageSmoothingEnabled = false; vc.fillStyle = '#1b201d'; vc.fillRect(0, 0, VW, VH); { const gx = Math.floor(cx), gy = Math.floor(cy), gw = Math.min(VW + 1, MAP_W - gx), gh = Math.min(VH + 1, MAP_H - gy); if (sand) { if (sandCv) vc.drawImage(sandCv, gx - SAND_X, gy, VW + 1, Math.min(VH + 1, MAP_H - gy), gx - cx, gy - cy, VW + 1, Math.min(VH + 1, MAP_H - gy)); } else vc.drawImage(ground, gx, gy, gw, gh, gx - cx, gy - cy, gw, gh); }
  const blit = (p, x, y) => { const X = R(x) - p.ox - cx, Y = R(y) - p.oy - cy; if (X < VW && Y < VH && X > -p.cv.width && Y > -p.cv.height) vc.drawImage(p.cv, X, Y); };
  const list = SOLID.filter(s => s.kind !== 'none' && s.kind !== 'trunk' && Math.abs(s.x - cx - VW / 2) < VW / 2 + 80).map(s => [s.kind === 'fire' || s.kind === 'wheel' || s.kind === 'rags' ? s.y - 16 : s.kind === 'log' ? s.y + clamp(hero.x - s.x, -38, 38) * 0.31 - 3 : s.kind === 'shelter' ? s.y : s.y - 4, () => {
    if (s.kind !== 'shelter' || tentT >= 1) { blit(s.camp?.lit ? pic.ring : s.pic, s.x, s.y); if (s.camp?.lit) blit(pic.flame[(time * 7 | 0) % 4], s.x, s.y); return; }
    const k = 1 - (1 - tentT) ** 3, p = s.pic, w = p.cv.width * (0.7 + 0.3 * k), h = p.cv.height * k; vc.drawImage(p.cv, R(s.x - w / 2) - cx, R(s.y - h / 2) - cy, w, h); // the tent goes up
  }]);
  for (const r of RES) { const j = r.shake > 0 ? Math.round(Math.sin(r.shake * 60) * 1.4) : 0; if (r.kind === 'log') { if (r.items.length) list.push([r.y - 18, () => blit(logPic(r.a), r.x, r.y)]); } else if (r.kind === 'bigtree') { if (Math.abs(r.x - cx - VW / 2) > VW / 2 + 200 || Math.abs(r.y - cy - VH / 2) > VH / 2 + 200) continue; if (r.items[0] === 'fell' || r.fell) { const f = r.fell, over = !f && hero.y < r.y && Math.abs(hero.x - r.x) < 44 && r.y - hero.y < 105; r.a = (r.a ?? 1) + clamp((over ? 0.35 : 1) - (r.a ?? 1), -dt * 4, dt * 4); list.push([r.y - 5 + (f ? Math.max(0, Math.sin(f.th)) * 120 * Math.sin(f.a) * (f.down ? 0 : 1) : 0), () => { vc.globalAlpha = f ? clamp(1.9 - f.down * 2.1, 0, 1) : r.a; blit(treePic(r), r.x + j, r.y); vc.globalAlpha = 1; }]); } else if (r.items.length) list.push([r.y - 8, () => blit(pic.stump, r.x + j, r.y)]); } else if (r.kind === 'drop') { if (r.items.length) list.push([r.y - 18, () => { vc.fillStyle = 'rgba(0,0,0,.35)'; const n = Math.min(PILE, r.items.length), w = n > 1 ? 23 : 11; vc.fillRect(R(r.x) - cx - (w >> 1), R(r.y) - cy + 3, w, n > 3 ? 7 : n > 1 ? 5 : 3); for (const [a, b] of HEAP[n - 1]) blit(pic.item[r.items[0]], r.x + a, r.y + b); }]); } else if (r.kind === 'berry') list.push([r.y - 2, () => blit(pic.berry[r.items.length ? r.id % 4 : 4], r.x + j, r.y)]); else if (r.search) list.push([r.kind === 'crate' ? r.y - 4 : r.y - 18, () => blit(pic[r.kind][r.items.length ? 0 : 1], r.x + j, r.y)]); else if (r.items.length) list.push([r.y - (r.kind === 'tree' ? 5 : r.kind === 'vine' ? 4 : 18), () => blit(pic[r.kind][r.id % pic[r.kind].length], r.x + j, r.y)]); else if (r.kind === 'tree') list.push([r.y - 8, () => blit(pic.stump, r.x, r.y)]); }
  if (Math.abs(HOME.x - cx - VW / 2) < VW / 2 + 150) { // the house: the wall nearest us, the front door while it holds, and the roof when he is not under it
    const X = HOME.x0 - cx, Y = HOME.y1 - cy; list.push([HOME.y1 - 3, () => { vc.fillStyle = Bn[1]; vc.fillRect(X - 5, Y - 4, 180, 9); vc.fillStyle = Bn[3]; vc.fillRect(X - 5, Y - 4, 180, 2); }]);
    hero.readA = (hero.readA || 0) + ((hero.reading ? 1 : 0) - (hero.readA || 0)) * 0.12; list.push([Math.min(NOTE[1] + 2, hero.x > NOTE[0] && Math.abs(hero.y - NOTE[1]) < 14 ? hero.y - 0.5 : 1e9), () => { const x = Math.round(NOTE[0] - 1 - cx), y = Math.round(NOTE[1] - 17 - cy); vc.fillStyle = 'rgba(20,14,8,.45)'; vc.fillRect(x + 1, y + 1, 14, 10); vc.fillStyle = gear.read ? '#b9b095' : '#efe6c6'; vc.fillRect(x, y, 13, 9); vc.fillStyle = gear.read ? '#a39a80' : '#cfc5a2'; vc.fillRect(x + 10, y, 3, 2); vc.fillStyle = '#5d5644'; vc.fillRect(x + 2, y + 2, 7, 1); vc.fillRect(x + 2, y + 4, 9, 1); vc.fillRect(x + 2, y + 6, 5, 1); if (!gear.read) { vc.fillStyle = `rgba(255,226,140,${0.14 + 0.12 * Math.sin(time * 4)})`; vc.fillRect(x - 3, y - 3, 19, 15); } if (!gear.read) { vc.fillStyle = `rgba(240,199,94,${0.5 + 0.4 * Math.sin(time * 4)})`; vc.fillRect(x + 3, y - 9 - Math.round(Math.sin(time * 4)), 2, 5); vc.fillRect(x + 2, y - 5 - Math.round(Math.sin(time * 4)), 4, 1); } }]);
    PEGS.forEach(([X, Y0], i) => { const Y = Y0 + 20, K = KITS[i], k = K ? (gear.kitId === K.id ? undefined : K.look) : null; list.push([Y, () => { const x = Math.round(X - cx), y = Math.round(Y - cy); vc.fillStyle = 'rgba(0,0,0,.3)'; vc.beginPath(); vc.ellipse(x, y + 2, 11, 5, 0, 0, TAU); vc.fill(); vc.fillStyle = Bn[2]; vc.beginPath(); vc.ellipse(x, y + 1, 8, 3.5, 0, 0, TAU); vc.fill(); vc.fillStyle = Bn[4]; vc.beginPath(); vc.ellipse(x, y, 7, 3, 0, 0, TAU); vc.fill(); vc.fillStyle = Bn[2]; vc.fillRect(x - 2, y - 24, 4, 24); vc.fillStyle = Bn[4]; vc.fillRect(x - 2, y - 24, 2, 24); if (k !== null) { const p = dummy(k), w = Math.round(p.cv.width * 0.9), h = Math.round(p.cv.height * 0.9); vc.drawImage(p.cv, x - Math.round(p.ox * 0.9), y - 1 - Math.round(p.oy * 0.9), w, h); } else { vc.fillStyle = Bn[2]; vc.fillRect(x - 8, y - 21, 16, 3); vc.fillStyle = Bn[4]; vc.fillRect(x - 8, y - 21, 16, 1); vc.fillStyle = Bn[3]; vc.beginPath(); vc.ellipse(x, y - 27, 3.5, 4, 0, 0, TAU); vc.fill(); } }]); }); // three stands: an outfit on a wooden dummy, or the bare dummy waiting for one
    if (WALLS.includes(DOOR)) list.push([HOME.y + 20, () => { const j = esc.phase === 'pound' ? Math.round(Math.sin(time * 40) * shake * 0.4) : 0; vc.fillStyle = Bn[4]; vc.fillRect(X - 4 + j, HOME.y - 25 - cy, 6, 50); vc.fillStyle = Bn[6]; vc.fillRect(X - 4 + j, HOME.y - 25 - cy, 2, 50); vc.fillStyle = Gy[2]; vc.fillRect(X - 5 + j, HOME.y - 3 - cy, 8, 5); }]);
    if (roofA > 0.02) list.push([HOME.y1 + 4, () => { vc.globalAlpha = roofA; blit(pic.roof, HOME.x, HOME.y - 4); vc.globalAlpha = 1; }]);
  }
  if (prints.length) { prints = prints.filter(p => time - p.t < (p.foe ? 15 : 21) && time >= p.t); list.push([-9e5, () => { for (const p of prints) { const life = p.foe ? 15 : 21, k = 1 - (time - p.t) / life, x = p.x - Math.sin(p.a) * 3 * p.s - cx, y = p.y + Math.cos(p.a) * 3 * p.s * CAM_Y - cy; if (x < -4 || y < -4 || x > VW + 4 || y > VH + 4) continue; vc.globalAlpha = (p.soft ? 0.12 : p.foe ? 0.2 : 0.3) * Math.min(1, k * 2.2); vc.fillStyle = '#120d08'; const wide = Math.abs(Math.cos(p.a)) > 0.7; vc.fillRect(R(x) - (wide ? 1 : 0), R(y), wide ? (p.foe ? 4 : 3) : 2, wide ? 2 : (p.foe ? 3 : 2)); } vc.globalAlpha = 1; }]); } /* footprints: his own, and theirs, so a patrol can be read off the ground */
  if (RATTLES.length) for (const q of RATTLES) list.push([q.y, () => { const on = q.t > 2.5 && q.t < 8, j = on ? Math.round(Math.sin(time * 60)) : 0, x = R(q.x - cx) + j, y = R(q.y - cy); vc.fillStyle = 'rgba(0,0,0,.3)'; vc.fillRect(x - 3, y + 1, 7, 2); vc.fillStyle = Gy[2]; vc.fillRect(x - 3, y - 4, 6, 5); vc.fillStyle = Gy[4]; vc.fillRect(x - 3, y - 4, 6, 1); vc.fillStyle = Gy[5]; vc.fillRect(x - 2, y - 3, 1, 3); vc.fillStyle = Bn[3]; vc.fillRect(x + 3, y - 2, 2, 1); }]);
  for (const q of SNAPS) if (Math.abs(q.x - camX) < VW / 2 + 12) list.push([-8e5, () => { const x = R(q.x - cx), y = R(q.y - cy), c = q.b ? '#3a3025' : '#b3a37c', d2 = q.b ? '#2c241b' : '#7d6f52'; vc.fillStyle = d2; vc.fillRect(x - 6, y + 1, 9, 1); vc.fillRect(x - 1, y - 3, 1, 7); vc.fillStyle = c; if (q.b) { vc.fillRect(x - 6, y, 4, 1); vc.fillRect(x, y + 1, 4, 1); vc.fillRect(x - 2, y - 3, 1, 2); vc.fillRect(x + 1, y + 2, 1, 2); } else { vc.fillRect(x - 6, y, 10, 1); vc.fillRect(x - 2, y - 4, 1, 8); vc.fillRect(x + 2, y - 2, 4, 1); vc.fillRect(x - 5, y + 2, 3, 1); } }]);
  if (cx + VW > 8130) list.push([-1e6, () => { // light on the water, and the rings that spread on it
    for (let i = 0; i < 90; i++) { const h = (i * 0.61803) % 1, h2 = (i * 0.37137 + 0.2) % 1, lake = i % 3 > 0; let x, y; if (lake) { x = LAKE.x + (h * 2 - 1) * LAKE.rx + Math.sin(time * 0.3 + i) * 6; y = LAKE.y + (h2 * 2 - 1) * LAKE.ry; } else { const k = (h + time * 0.03 * (0.6 + h2)) % 1, p = RIVER[Math.min(RIVER.length - 1, Math.floor(k * (RIVER.length - 1)))]; x = p[0] + (h2 * 2 - 1) * (RIVER_W - 8); y = p[1] + h * 9; }
      if (x < cx - 4 || x > cx + VW + 4 || y < cy - 4 || y > cy + VH + 4 || wet(x, y) < 7) continue; const tw = Math.sin(time * (1.2 + h2 * 1.5) + i * 1.7); if (tw < 0.1) continue; vc.globalAlpha = tw * 0.5; vc.fillStyle = '#a9c8c2'; vc.fillRect(R(x) - cx, R(y) - cy, lake ? 4 : 2, 1); }
    vc.fillStyle = '#c4dcd5'; for (const w of wrings) if (w.t > 0) { const rad = 2 + w.r * w.t, n = Math.ceil(rad * 3.4); vc.globalAlpha = (1 - w.t) * (w.bold ? 0.9 : 0.5); for (let i = 0; i < n; i++) { const a = i / n * TAU; vc.fillRect(R(w.x + Math.cos(a) * rad) - cx, R(w.y + Math.sin(a) * rad * 0.55) - cy, 1, w.bold && w.t < 0.6 ? 2 : 1); } }
    vc.globalAlpha = 1; }]);
  lifeDraw(list, cx, cy, blit); tripDraw(list, cx, cy);
  for (const b of BAITS) list.push([b.y - 2, () => { vc.globalAlpha = Math.min(1, b.t); const p = pic.item[b.kind]; vc.drawImage(p.cv, R(b.x) - cx - 6, R(b.y) - cy - 7, 12, 12); vc.globalAlpha = 1; }]);
  if (PIER && Math.abs(PIER[0] - cx - VW / 2) < VW + 80) list.push([-1e9 + 2, () => { const P = pierPic(); vc.drawImage(P.cv, R(P.x) - cx, R(P.y) - cy); }]);
  if (shutA > 0 && Math.abs(SHUT[0] - cx - VW / 2) < VW / 2 + 80) { const [sx, sy] = SHUT; // brambles and thorn vines reaching in from both sides until they meet
    for (let i = 0; i < 9; i++) { const side = i % 2 ? 1 : -1, rank = i >> 1, at = 0.08 + (4 - rank) * 0.15, k = clamp((shutA - at) / 0.3, 0, 1); if (k <= 0) continue; const e = 1 - (1 - k) * (1 - k), y1 = sy + side * (rank * 17 + 6), y0 = sy + side * 110, bx = sx + ((i * 37) % 23) - 11, by = y0 + (y1 - y0) * e, P = pic.shut[i % pic.shut.length]; list.push([by + 12, () => { vc.globalAlpha = Math.min(1, k * 2); blit(P, bx, by); vc.globalAlpha = 1; }]); }
    list.push([sy + 200, () => { for (let v = 0; v < 10; v++) { const side = v % 2 ? 1 : -1, len = clamp(shutA * 1.5 - v * 0.04, 0, 1) * (70 + (v * 13) % 30); let x = sx - 20 + v * 4.4, y = sy + side * 96; for (let s = 0; s < len; s += 1.5) { x += Math.sin(s * 0.16 + v * 2.1) * 0.8; y -= side * 1.5; vc.fillStyle = (s | 0) % 9 < 2 ? G[1] : (v % 3 ? '#1d2a1c' : '#2a2418'); vc.fillRect(R(x) - cx, R(y) - cy, 2, 2); if ((s | 0) % 12 === 0) { vc.fillStyle = '#3a3526'; vc.fillRect(R(x + (s % 24 < 12 ? 2 : -2)) - cx, R(y - 1) - cy, 1, 1); } } } }]); }
  for (const F of FLOCKS) if (Math.abs(F.x - cx - VW / 2) < VW) { list.push([F.y - 6, () => blit(crowPic.body, F.x, F.y)]); F.birds.forEach((b, i) => { const up = F.state !== 'sit' && b.z > 1, d8 = ((Math.round((up ? b.dir : b.dir + F.th) / (TAU / 8)) % 8) + 8) % 8, peck = !up && Math.sin(time * 1.3 + i * 2.1) > 0.82 && Math.sin(time * 9 + i) > 0 ? 1 : 0; if (up) list.push([b.y - 1e5, () => { vc.fillStyle = 'rgba(12,14,10,.22)'; vc.fillRect(R(b.x) - cx - 4, R(b.y) - cy - 1, 8, 3); }]); list.push([up ? b.y + 1e5 : b.y, () => blit(up ? crowPic.fly[d8][(b.ph / (TAU / 4) | 0) & 3] : crowPic.sit[d8][peck], b.x, b.y - (up ? b.z : 0))]); }); }
  if (cx > 6800 && cx < 8300) { FIELDS.forEach((f, i) => list.push([-9000 + i, () => blit(pic.field[i], f[0], f[1])])); CROWS.forEach((c, i) => list.push([c[1], () => blit(pic.crow[i % 2 ? 2 : i >> 1], c[0], c[1])])); }
  for (const p of PREY) if (!p.taken && Math.abs(p.x - cx - VW / 2) < VW / 2 + 40 && Math.abs(p.y - cy - VH / 2) < VH / 2 + 50) { p.R ??= new Raster(56, 56, 28, 38); drawRabbit(p.R, { th: p.th ?? 0, hop: p.hop || 0, go: p.go || 0, sit: p.sit || 0, head: p.head || 0, die: p.dead ? p.dieT ?? 1 : undefined }); list.push([p.y, () => blit(p.R, p.x, p.y)]); }
  if (fish) list.push([Math.max(hero.y, fish.by) + 3, () => { const f = fish, co = Math.cos(f.a), si = Math.sin(f.a) * CAM_Y, back = f.phase === 'cast' && f.t < 0.34, pull = f.phase === 'reel', uT = back ? 1 : pull ? 0.88 : f.phase === 'bite' ? 0.12 : 0.36 + Math.sin(time * 2) * 0.012, u = hero.fishU = (hero.fishU ?? 0.4) + (uT - (hero.fishU ?? 0.4)) * (back || pull ? 0.3 : 0.14), F = 13 + 38 * (1 - u), tx = hero.x + co * F - Math.sin(f.a) * 2, ty = hero.y + si * F + Math.cos(f.a) * 2 * CAM_Y - (27 + 38 * u * 0.8) * 0.5;
    const line = (x0, y0, x1, y1, col, sag = 0) => { const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) || 1; vc.fillStyle = col; for (let k = 0; k <= n; k++) { const q = k / n; vc.fillRect(R(x0 + (x1 - x0) * q) - cx, R(y0 + (y1 - y0) * q + Math.sin(q * Math.PI) * sag) - cy, 1, 1); } };
    const bx = f.bx, by = f.by - f.z + (f.z ? 0 : f.dip); line(tx, ty, bx, by - 2, 'rgba(226,222,204,.75)', f.phase === 'wait' ? 7 : f.phase === 'cast' ? 4 : 0);
    if (pull && f.got) blit(pic.item[f.got === 'spoon' ? 'spoon' : 'fish'], bx, by); else if (f.dip < 4) { vc.fillStyle = Rd[1]; vc.fillRect(R(bx) - 1 - cx, R(by) - 3 - cy, 3, 2); vc.fillStyle = CREAM; vc.fillRect(R(bx) - 1 - cx, R(by) - 1 - cy, 3, 2); } else { vc.fillStyle = Rd[1]; vc.fillRect(R(bx) - cx, R(by) - 1 - cy, 2, 1); } }]);
  if (stage === 1 && said.t_stones && !said.t_throw && DOORSTONES.items.length && !bag.stone) { const X = R(DOORSTONES.x) - cx, Y = R(DOORSTONES.y) - cy, k = 0.5 + 0.5 * Math.sin(time * 4); list.push([DOORSTONES.y + 40, () => { vc.strokeStyle = `rgba(240,199,94,${0.45 + 0.4 * k})`; vc.lineWidth = 1.5; vc.beginPath(); vc.ellipse(X, Y + 1, 15 + 3 * k, 9 + 2 * k, 0, 0, TAU); vc.stroke(); vc.fillStyle = `rgba(240,199,94,${0.7 + 0.3 * k})`; const ay = Y - 22 - 3 * k; vc.beginPath(); vc.moveTo(X - 4, ay); vc.lineTo(X + 4, ay); vc.lineTo(X, ay + 6); vc.fill(); }]); } // the heap he is being shown
  if (stage === 2 && pic.gate && Math.abs(GATE2[0] - cx - VW / 2) < VW / 2 + 60) gateDraw(list, cx, cy);
  COTS.forEach((c, i) => { if (Math.abs(c[0] - cx - VW / 2) < VW / 2 + 110) list.push([c[4] ? c[1] + c[3] / 2 + 36 : c[1] - 90, () => blit(pic.cot[i], c[0], c[1])]); }); if (cx > 4900 && cx < ROAD_END) for (const q of FSPAN) if (Math.abs(q.x - cx - VW / 2) < VW / 2 + 40) list.push([q.sy, () => blit(q, q.x, q.y)]);
  if (woods(cx) > 0 || woods(cx + VW) > 0) {
    for (const t of TWIGS) if (Math.abs(t.x - cx - VW / 2) < VW / 2 + 20) list.push([-1e8, () => blit(pic.twig[t.v][t.broke ? 1 : 0], t.x, t.y)]);
    const see = woods(hero.x); for (const t of TALL) { if (Math.abs(t.x - cx - VW / 2) > VW / 2 + 60) continue; const ox = t.x - cx - VW / 2, oy = t.y - cy - VH / 2; t.dx = ox * t.up; t.dy = oy * t.up - 26; if (t.foot && see > 0) list.push([t.y, () => { vc.globalAlpha = see; const n = 2 + Math.ceil(Math.hypot(t.dx, t.dy) / 7); for (let i = 0; i <= n; i++) { const q = i / n; blit(pic.trunk[Math.min(4, q * 5 | 0)], t.x + t.dx * q, t.y - 3 + t.dy * q); } vc.globalAlpha = 1; }]); }
  }
  if (cave) for (const g of SHROOMS) list.push([g[1] - 6, () => blit(pic.shroom, g[0], g[1])]);
  for (const f of FINDS) if (f.dig) { if (Math.abs(f.x - cx - VW / 2) < VW) list.push([f.y - 40, () => blit(pic.dig[findable(f) ? busyRes?.dig === f ? 1 + (busy < 0.75) : 0 : 3], f.x, f.y)]); } else if (findable(f) && Math.abs(f.x - cx - VW / 2) < VW) list.push([f.y - 6, () => f.id === 'miner' ? blit(pic.chest, f.x, f.y) : blit(pic.item[f.id], f.x, f.y)]);
  for (const [k, x, y] of YARD) if (Math.abs(x - cx - VW / 2) < VW / 2 + 60) list.push([y, () => blit(pic.yard[k], x, y)]);
  drawRig(); const s0 = hero.slide || [0, 0], lock = cart.held ? hitch() : [hero.x, hero.y], sl = [s0[0] + lock[0] - hero.x, s0[1] + lock[1] - hero.y], near = Math.hypot(hero.x - cart.x, hero.y - cart.y) < 105, hx = R(hero.x + sl[0]), hy = R(hero.y + sl[1]);
  // next to the cart the depth buffer has already settled who is in front, so he is drawn straight after it
  for (const r of RES) if (r.kind === 'vine' && !r.items.length) list.push([r.y - 4, () => blit(pic.bare, r.x, r.y)]);
  for (const H of HOLES) if (H.r && Math.abs(H.x - camX) < VW) list.push([-1e9, () => blit(pic.hole, H.x, H.y)]); if (cart.broke && !cart.dead) list.push([cart.y - 60, () => blit(pic.shard, cart.x - Math.sin(cart.th) * cart.broke * 40 - Math.cos(cart.th) * 20, cart.y + (Math.cos(cart.th) * cart.broke * 40 - Math.sin(cart.th) * 20) * CAM_Y)]);
  const by2 = cart.y + 8, seen = hero.inv > 0 && !hero.down && hero.dodge <= 0 && (time * 14 | 0) % 2 ? 0.45 : 1 - 0.25 * cover; cover += ((hero.hidden && hero.inGrass ? 1 : 0) - cover) * ease(dt, 8);
  list.push(cart.dead ? [cart.y - 20, () => blit(pic.wreck, cart.x, cart.y)] : [by2, () => blit(cartR, cart.x, cart.y)]);
  const heroIdx = list.length; list.push([(hero.under || hero.lane) && !cart.dead ? by2 - 0.001 : near && !cart.dead ? Math.max(hero.y, by2 + 0.001 + hero.y * 1e-6) : hero.y + (hero.enter ? 70 : 0), () => { const m = hero.enter?.m; if (m) { vc.save(); vc.beginPath(); vc.rect(0, m.y + 5 - cy, VW, VH); vc.clip(); vc.globalAlpha = 0.5 + 0.5 * sm(m.y - 4, m.y + 24, hero.y); blit(heroR, hx, hy); vc.restore(); vc.globalAlpha = 1; return; } vc.globalAlpha = seen; const jz = Math.round((hero.air || 0) * 10); if (FX.on) FX.rim(vc, heroR, hx - cx, hy - jz - cy); blit(heroR, hx, hy - jz); vc.globalAlpha = 1; }]);
  if (team && Math.abs(team.x - cx - VW / 2) < VW / 2 + 130) { const h = team; drawHorse(horseR, { th: h.th, walk: h.walk, stride: h.stride, ear: h.ear, harness: true, t: time }); list.push([Math.max(h.y, cart.y + 8.002), () => blit(horseR, h.x, h.y)]); }
  if (cross) cross.forEach((w, i) => { if (w.done || w.wait > 0) return; drawWolf(crossR[i], { th: w.dir, walk: w.walk, stride: w.stride, rouse: w.rouse, wind: 0, strike: 0, fall: 0, sleep: 0, head: w.head }); list.push([w.y, () => { vc.globalAlpha = clamp(w.fade, 0, 1); blit(crossR[i], w.x, w.y - (w.hop || 0)); vc.globalAlpha = 1; }]); });
  FOES.forEach((f, i) => { if (f.shown) list.push([!cart.dead && G2(f.x - cart.x, f.y - cart.y) < 105 ? Math.max(f.y, by2 + 0.001 + f.y * 1e-6) : f.kind === 7 && (f.state === 'pin' || f.state === 'stab') ? Math.max(f.y, hero.y + 2) : f.y - f.fall * 10, () => { vc.globalAlpha = clamp(f.fade, 0, 1); if (FX.on && f.state !== 'dead') FX.rim(vc, foeR[i], R(f.x) - cx, R(f.y) - cy); blit(foeR[i], f.x + (stop > 0 && f.jolt > 8 ? (performance.now() / 28 & 1 ? 1.5 : -1.5) : 0), f.y); vc.globalAlpha = 1; }]); });
  for (const g of GRASS) {
    if (Math.abs(g.x - cx - VW / 2) > VW / 2 + 60 || Math.abs(g.y - cy - VH / 2) > VH / 2 + 70) continue;
    const by = [hero, ...FOES.filter(f => f.shown && f.fall < 0.5)].filter(b => ranged(b, g) < 62); list.push([g.y - 60, () => blit(pic.bed, g.x, g.y + 2)]);
    if (by.length || FX.on) g.awake = true; const gust = FX.on ? 0.5 + 0.5 * Math.sin(time * 0.37) : 0;
    if (g.awake) { let m = 0; for (const row of g.rows) { for (const t of row.t) { swayTuft(t, by, dt); m = Math.max(m, Math.abs(t.b), Math.abs(t.bv) * 0.1); } list.push([row.y + 2, () => { for (const t of row.t) blit(pic.tuft[t.v][clamp(Math.round(t.b + gust * 1.3 * Math.sin(time * 1.6 + t.x * 0.035 + t.y * 0.02)), -3, 3) + 3], t.x, t.y); }]); } if (!by.length && m < 0.5) g.awake = false; }
    else { // at rest: ready-made pictures, one for the whole patch, or row by row when the cart is close
      g.still ??= g.rows.map(row => restPic(g, [row])); g.whole ??= restPic(g, g.rows);
      if (cart.dead || ranged(cart, g) > 120) list.push([g.y, () => blit(g.whole, g.x, g.y)]); else g.rows.forEach((row, i) => list.push([row.y + 2, () => blit(g.still[i], g.x, g.y)]));
    }
  }
  if (cutSeen !== gear.cut) { cutSeen = gear.cut || (gear.cut = []); const s = new Set(cutSeen); for (const t of trees) t.cut = s.has(cutKey(t)); }
  for (const t of trees) { // a tree covers what stands behind it, and is covered by whoever stands in front. Leaves thin out over people.
    if (t.cut) { if (Math.abs(t.x - cx - VW / 2) < VW / 2 + 30) list.push([t.y - 6, () => blit(pic.stump, t.x, t.y)]); continue; }
    if (Math.abs(t.x - cx - VW / 2) > VW / 2 + 90 || Math.abs(t.y - cy - VH / 2) > VH / 2 + 90) continue; const key = t.y + leafR(t) * 0.35;
    const over = key > hero.y && Math.hypot(t.x - hero.x, t.y - hero.y + 16) < (t.v > 5 ? 44 : 78), foe = !over && FOES.some(f => f.shown && key > f.y && Math.hypot(t.x - f.x, t.y - f.y + 28) < (t.v > 5 ? 52 : 88)), to = over ? 0.3 : foe ? 0.42 : 1; t.a ??= 1; t.a += clamp(to - t.a, -dt * 4, dt * 4);
    list.push([key, () => { vc.globalAlpha = t.a; blit(pic['tree' + t.v], t.x, t.y); vc.globalAlpha = 1; }]);
  }
  if (FX.on) { // cast shadows go on the ground, under everything that stands on it
    { // weather and light change slowly: each eases towards what this place calls for, over many seconds
      const want = { forest: cave || sand ? 0 : darkAt(camX), dawn: cave ? 0 : sand ? 0.3 : sm(5250, 5900, camX) * (1 - 0.7 * sm(6500, 7400, camX)), camp: cave || sand || camX > 4000 ? 0 : (1 - darkAt(camX)) * roofA }, e = FX.env, jump = !e.set || Math.abs(camX - (e.lastX ?? camX)) > 500; e.set = true; e.lastX = camX;
      for (const k in want) e[k] = jump ? want[k] : e[k] + (want[k] - e[k]) * ease(dt, k === 'camp' && want[k] < e[k] && roofA < 0.5 ? 2.5 : 0.22); }
    FX.env.cave = cave ? 1 : 0; FX.env.hero = hero.down ? null : [hx, hy, hero.dir, hero.low]; FX.env.houses = COTS; FX.env.trees = trees; FX.env.leafR = leafR; FX.env.lights = [...(!cart.dead && cart.glow > 0.5 ? [[cart.x + cartR.lamp[0], cart.y + cartR.lamp[1] + 14, 190]] : []), ...CAMPS.filter(c => c.lit).map(c => [c.x, c.y + 4, 230])]; FX.env.fires = CAMPS.filter(c => c.lit); FX.begin(vc); const near = (x, y, m = 160) => Math.abs(x - cx - VW / 2) < VW / 2 + m && Math.abs(y - cy - VH / 2) < VH / 2 + m;
    for (const t of TALL) if (t.foot !== false && near(t.x, t.y, 200)) FX.strip(R(t.x) - cx, R(t.y) - cy, 7, 150, t.x, t.y);
    COTS.forEach(c => { if (c[4] && near(c[0], c[1], 260)) FX.foot(c[0] - cx, c[1] + c[3] / 2 + (c[4] ? 50 : 6) - cy, c[2] / 2 + 8, 7); }); for (const t of TALL) if (t.foot !== false && near(t.x, t.y, 60)) FX.foot(R(t.x) - cx, R(t.y) - cy + 2, 13, 6);
    for (const t of trees) if (!t.cut && near(t.x, t.y, 200)) FX.blob(R(t.x) - cx, R(t.y) - cy, leafR(t) * 0.8, leafR(t) * 0.5, 55, t.x, t.y);
    for (const s of SOLID) if (s.kind === 'rock' && s.pic && near(s.x, s.y)) FX.cast(s.pic, R(s.x) - cx, R(s.y) - cy, s.x, s.y, 8);
    for (const r of RES) if (r.kind === 'bigtree' && !r.fell && r.items[0] !== 'fell' && near(r.x, r.y)) FX.strip(R(r.x) - cx, R(r.y) - cy, 9, 150, r.x, r.y);
    COTS.forEach(c => { if (c[4] && near(c[0], c[1], 260)) FX.box(c[0] - cx, c[1] - cy + 14, c[2] + 6, c[3] + 26, c[4] ? 48 : 14, c[0], c[1]); }); if (cx > 4900 && cx < ROAD_END) for (const q of FSPAN) if (near(q.x, q.y, 60)) FX.cast(q, q.x - cx, q.y - cy, q.x, q.y);
    for (const [k, x, y] of YARD) if (near(x, y)) FX.cast(pic.yard[k], x - cx, y - cy, x, y, 8);
    if (!cart.dead) FX.cast(cartR, R(cart.x) - cx, R(cart.y) - cy, cart.x, cart.y, 20, true); FX.cast(heroR, hx - cx, hy - cy, hero.x, hero.y);
    FOES.forEach((f, i) => { if (f.shown && f.fade > 0.5) FX.cast(foeR[i], R(f.x) - cx, R(f.y) - cy, f.x, f.y); }); FX.end(vc); }
  if (window.__dbg) { vc.fillStyle = 'rgba(255,40,40,.42)'; for (let Y = Math.floor(cy / 6) * 6; Y < cy + VH; Y += 6) for (let X = Math.floor(cx / 6) * 6; X < cx + VW; X += 6) { const [ox, oy] = pushOut(X, Y, 9); if (Math.hypot(ox, oy) > 0.6) vc.fillRect(X - cx, Y - cy, 5, 5); } }
  if (cellar) { const he = list[heroIdx]; list.length = 0; list.push([-1e9, () => drawCellar(cx, cy)], he); } list.sort((a, b) => a[0] - b[0]); for (const l of list) l[1]();
  for (const d of dust) { vc.globalAlpha = (1 - d.t) * 0.55; vc.fillStyle = d.c || (d.g ? G[4] : '#83765f'); const s = d.n + (d.t > 0.4 ? 1 : 0); vc.fillRect(R(d.x) - cx, R(d.y) - cy, s, s); } vc.globalAlpha = 1;
  vc.globalAlpha = 1;
  if (!cellar) for (const p of puffs) { const s2 = 3 + Math.round(p.t * 8); vc.globalAlpha = (p.t < 0.1 ? p.t / 0.1 : 1 - p.t) * (p.dark ? 0.62 : 0.55); vc.fillStyle = p.dark ? '#75726b' : '#c4c4ba'; vc.fillRect(R(p.x) - cx - (s2 >> 1), R(p.y) - cy - (s2 >> 1), s2, s2); } vc.globalAlpha = 1;
  // light layer: soft grey dusk, warm pools; under the forest roof it is night, and the eyes adjust a little when the lantern is out
  const opW = sand ? 1 : sm(5380, 5800, hero.x) * (hero.x > ROAD_END + 120 ? 0 : 1), jumpL = lightAt.x === undefined || Math.abs(hero.x - lightAt.x) > 500; lightAt.x = hero.x; lightAt.dk = jumpL ? darkAt(hero.x) : lightAt.dk + (darkAt(hero.x) - lightAt.dk) * ease(dt, 0.3); lightAt.op = jumpL ? opW : lightAt.op + (opW - lightAt.op) * ease(dt, 0.3);
  const dk = lightAt.dk, adapt = cart.dead || ranged(hero, cart) > 320 ? 1 : 1 - cart.glow, op = lightAt.op, mix = (a, b) => Math.round(a + (b - a) * dk + (240 - a) * op);
  lc.globalCompositeOperation = 'source-over'; lc.fillStyle = dk < 0.01 && !op ? '#b9bfbc' : `rgb(${mix(185, 28 + 18 * adapt)},${mix(191, 34 + 20 * adapt)},${mix(188, 42 + 26 * adapt)})`; lc.fillRect(0, 0, VW + 1, VH + 1); lc.globalAlpha = 1 - 0.8 * op; lc.fillStyle = vig; lc.fillRect(0, 0, VW + 1, VH + 1); lc.globalAlpha = 1; lc.globalCompositeOperation = 'lighter';
  const lx = Math.floor(cx), ly = Math.floor(cy), lamp = [cart.x + cartR.lamp[0], cart.y + cartR.lamp[1]], L = (p, x, y) => lc.drawImage(p.cv, Math.round(x) - p.ox - lx, Math.round(y) - p.oy - ly);
  if (FX.on) FX.light(lc, lx, ly, VW, VH, time, woods);
  for (const b of burns) { lc.globalAlpha = Math.min(1, (3.2 - b.t) * 1.5); L(pic.pool, b.x, b.y); lc.globalAlpha = 1; }
  if (!cellar && !cart.dead && cart.glow > 0.02) { lc.globalAlpha = cart.glow * (1 - 0.5 * dk); L(pic.lamp, lamp[0], lamp[1] + 8); if (dk > 0.02) { lc.globalAlpha = cart.glow * dk; L(pic.pool, lamp[0], lamp[1] + 8); } lc.globalAlpha = 1; } if (denIn(hero.x, hero.y) > -420) for (const x of [DEN.x0, DEN.x1]) L(pic.sky, x, DEN.y); if (gear.lantern && dk > 0.05 && !hero.down) { lc.globalAlpha = dk; L(pic.hand, hero.x, hero.y - 8); lc.globalAlpha = 1; } for (const c of CAMPS) if (c.glow > 0.01) { lc.globalAlpha = c.glow * (0.93 + 0.07 * Math.sin(time * 9) * Math.sin(time * 5.3)); L(pic.fire, c.x, c.y); lc.globalAlpha = 1; } L(pic.self, hero.x, hero.y - 8); if (cave) { for (const g of SHROOMS) L(pic.glow, g[0], g[1]); for (const m of MOUTHS) L(pic.day, m.X, m.Y + 16); } for (const f of FOES) if (f.shown) { lc.globalAlpha = 0.8 * f.fade * (1 - 0.85 * dk); L(pic.self, f.x, f.y - 26); lc.globalAlpha = 1; } if (cross) for (const w of cross) if (!w.done && !(w.wait > 0)) { lc.globalAlpha = 0.95 * clamp(w.fade, 0, 1); L(pic.self, w.x, w.y - 18); L(pic.self, w.x, w.y - 18); lc.globalAlpha = 1; }
  vc.globalCompositeOperation = 'multiply'; vc.drawImage(lightCv, lx - cx, ly - cy); vc.globalCompositeOperation = 'source-over'; if (FX.on) FX.over(vc, cx, cy, VW, VH, time);
  for (const c of CAMPS) if (c.glow > 0.01) { vc.globalCompositeOperation = 'lighter'; vc.globalAlpha = c.glow * (0.21 + 0.03 * Math.sin(time * 9) * Math.sin(time * 5.3)); blit(pic.fire, c.x, c.y); vc.globalAlpha = 1; vc.globalCompositeOperation = 'source-over'; } // firelight on everything near
  if (!cellar && !cart.dead && cart.glow > 0.02) { // lantern light on everything round it, and a bright halo at the flame
    const w = 0.93 + 0.05 * Math.sin(time * 8.3) * Math.sin(time * 5.1) + 0.02 * Math.sin(time * 21); vc.globalCompositeOperation = 'lighter'; vc.globalAlpha = cart.glow * 0.19 * w * (1 - 0.45 * dk); blit(pic.lamp, lamp[0], lamp[1] + 8); vc.globalAlpha = cart.glow * 0.4 * w; blit(pic.halo, lamp[0], lamp[1]); if (cartR.lampSeen) { vc.globalAlpha = cart.glow * 0.68 * w; blit(pic.core, lamp[0], lamp[1]); } vc.globalAlpha = 1; vc.globalCompositeOperation = 'source-over';
  }
  // the crowns of the tall trees, between us and him: they slide by faster than the ground, and thin out right above him
  if (dk > 0 && !cave) for (const t of TALL) { if (t.dx === undefined || Math.abs(t.x - cx - VW / 2) > VW / 2 + 60) continue; const p = pic.crown[t.v], X = t.x + t.dx, Y = t.y + t.dy; if (Math.abs(X - cx - VW / 2) > VW / 2 + p.r * 1.2 || Math.abs(Y - cy - VH / 2) > VH / 2 + p.r * 1.2) continue; const d = Math.min(...(cross ? cross.filter(w => !w.done && !(w.wait > 0)).map(w => Math.hypot(X - w.x, Y - w.y + 10) * 0.8) : []), Math.hypot(X - hero.x, Y - hero.y + 14), cart.held ? Math.hypot(X - cart.x, Y - cart.y + 8) : 1e9); vc.globalAlpha = dk * (0.08 + 0.86 * sm(p.r * 0.7, p.r * 1.3, d) * (t.v > 3 ? 0.55 : 0.2 + 0.8 * sm(44, 104, roadDist(X, Y)))) * (1 - 0.92 * sm(-20, 50, denIn(X, Y))); blit(p, X, Y); } vc.globalAlpha = 1;
  for (const p of sparks) { vc.fillStyle = p.t < 0.4 ? AMBER : p.t < 0.75 ? '#e89a32' : '#c8641e'; vc.fillRect(R(p.x) - cx, R(p.y) - cy, 1, 1); }
  if (cartR.lampSeen && !cart.dead && cart.lamp) { vc.fillStyle = '#ffe9a8'; vc.fillRect(R(cart.x) + Math.floor(cartR.lamp[0]) - cx - 1, R(cart.y) + Math.floor(cartR.lamp[1]) - cy - 1, 3, 3); }
  for (const b of burns) for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.4, d = i ? 15 : 0, q = Math.min(1, (3.2 - b.t) * 1.5); vc.globalAlpha = q; blit(pic.flame[((time * 8 | 0) + i) % 4], b.x + Math.cos(a) * d, b.y + Math.sin(a) * d * 0.7); vc.globalAlpha = 1; }
  if (hook && alive(hook.f)) { const f = hook.f, x0 = hero.x + Math.cos(hero.dir) * 10, y0 = hero.y - 26, x1 = f.x, y1 = f.y - headZ(f), n = Math.max(6, Math.hypot(x1 - x0, y1 - y0) / 2 | 0); vc.fillStyle = '#d9d3bd'; for (let i = 0; i <= n; i++) { const t = i / n; vc.fillRect(R(x0 + (x1 - x0) * t) - cx, R(y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * (hook.back > 0 ? 0 : 5)) - cy, 1, 1); } }
  for (const k of rocks) { if (k.bolt) { const x = k.x0 + (k.x1 - k.x0) * k.t, y = k.y0 + (k.y1 - k.y0) * k.t - 15; for (let i = 0; i < 9; i++) { vc.fillStyle = i > 6 ? Gy[5] : i < 2 ? CREAM : Bn[5]; vc.fillRect(R(x + Math.cos(k.a) * (i - 8)) - cx, R(y + Math.sin(k.a) * (i - 8) * CAM_Y) - cy, 1, 1); } continue; } const x = k.x0 + (k.x1 - k.x0) * k.t, y = k.y0 + (k.y1 - k.y0) * k.t, z = 26 * (1 - k.t) + Math.sin(k.t * Math.PI) * k.up; vc.fillStyle = 'rgba(0,0,0,.35)'; vc.fillRect(R(x) - cx - 2, R(y) - cy, 5, 2); const X = R(x) - cx, Y = R(y - z) - cy; vc.fillStyle = OUT; vc.fillRect(X - 3, Y - 2, 6, 5); vc.fillRect(X - 2, Y - 3, 4, 7); vc.fillStyle = Gy[3]; vc.fillRect(X - 2, Y - 2, 4, 4); vc.fillStyle = Gy[5]; vc.fillRect(X - 2, Y - 2, 2, 2); }
  const ring = (x, y, r, gap, col, a) => { vc.fillStyle = col; vc.globalAlpha = a; const n = Math.ceil(r * 6.3 / 2); for (let i = 0; i < n; i++) { if (gap && i % gap >= gap / 2) continue; const q = i / n * TAU + (gap ? time * 0.12 : 0); vc.fillRect(R(x + Math.cos(q) * r) - cx, R(y + Math.sin(q) * r * CAM_Y) - cy, 1.5, 1.5); } vc.globalAlpha = 1; };
  nrings = nrings.filter(q => (q.t += dt * (q.r < 125 ? 1.9 : 1.3)) < 1); for (const q of nrings) ring(q.x, q.y, q.r * (1 - (1 - q.t) ** 2.6), 0, CREAM, (q.r < 60 ? 0.16 : q.r < 125 ? 0.26 : 0.42) * (1 - q.t) ** 1.3);
  rings = rings.filter(q => (q.t += dt * 1.3) < 1); for (const q of rings) ring(q.x, q.y, LURE * (1 - (1 - q.t) ** 3), 0, CREAM, 0.55 * (1 - q.t));
  if (hero.aim && bolted()) { const m = hero.aim, f = m.cand, lock = f && m.candT >= 1, d = lock ? ranged(f, hero) : 330, x1 = lock ? f.x : hero.x + Math.cos(m.a) * d, y1 = lock ? f.y : hero.y + Math.sin(m.a) * d * CAM_Y, n = Math.max(6, d / 9 | 0); // bow and crossbow: a straight sight line, and a red ring under what he has held it on for a second
    vc.fillStyle = lock ? '#d8442e' : CREAM; for (let i = 2; i < n; i++) { const t = i / n; vc.globalAlpha = lock ? 0.9 : 0.55 * (1 - t * 0.6); vc.fillRect(R(hero.x + (x1 - hero.x) * t) - cx, R(hero.y - 15 * (1 - t) - (lock ? 12 * t : 15 * t) + (y1 - hero.y) * t) - cy, 2, 1); } vc.globalAlpha = 1;
    if (f) { if (lock) { ring(f.x, f.y + 1, 9, 0, '#d8442e', 1); ring(f.x, f.y + 1, 10, 0, '#7a1f14', 0.7); } else ring(f.x, f.y + 1, 9 + (1 - m.candT) * 7, 0, '#d8442e', 0.2 + m.candT * 0.4); } }
  else if (hero.aim && using() === 'rod') { const m = hero.aim, d = Math.min(m.d, 190), X = hero.x + Math.cos(m.a) * d, Y = hero.y + Math.sin(m.a) * d * CAM_Y, water = wet(X, Y) > 10, f = water ? null : boltAim(m), on = f && !f.prey && ranged(f, hero) < 185, col = water ? '#bfe0e6' : on ? '#d8442e' : CREAM; vc.fillStyle = col; if (on) { const hy = f.y - headZ(f), n = Math.max(4, ranged(f, hero) / 5 | 0); for (let i = 2; i <= n; i++) vc.fillRect(R(hero.x + (f.x - hero.x) * i / n) - cx, R(hero.y - 20 + (hy - hero.y + 20) * i / n) - cy, 1, 1); ring(f.x, hy, 5, 0, col, 1); vc.fillRect(R(f.x) - cx, R(hy) - cy, 1, 1); } else { for (let i = 14; i < d; i += 5) vc.fillRect(R(hero.x + Math.cos(m.a) * i) - cx, R(hero.y - 14 + Math.sin(m.a) * i * CAM_Y + 14 * i / d) - cy, 1, 1); ring(X, Y, water ? 7 : 5, 0, col, 1); } }
  else if (hero.aim && !bolted()) { const [x, y] = aimSpot(), hit = FOES.some(f => lurable(f) && G2(f.x - x, f.y - y) < LURE), col = hit ? AMBER : CREAM; ring(x, y, LURE, 10, col, hit ? 0.85 : 0.45); ring(x, y, 7, 0, col, 1); vc.fillStyle = col; vc.fillRect(R(x) - cx - 1, R(y) - cy - 1, 3, 3); for (let i = 1; i < 14; i++) { const t = i / 14, z = 26 * (1 - t) + Math.sin(t * Math.PI) * (14 + hero.aim.d * 0.22); vc.globalAlpha = 0.6; vc.fillRect(R(hero.x + (x - hero.x) * t) - cx, R(hero.y + (y - hero.y) * t - z) - cy, 2, 2); } vc.globalAlpha = 1; }
  // blows, cold eyes, and what each of them is thinking
  for (const s2 of slashes) { // the cut hangs in the air: bright outer edge, thinning from the inside
    const n = Math.max(1, Math.ceil(Math.abs(s2.a1 - s2.a0) / 0.02)), wide = (s2.h ? 15 : 11) * (1 - s2.t); for (let i = 0; i < n; i++) { const q = i / n, far = Math.round((s2.h ? 41 : 37) + s2.o0 + (s2.o1 - s2.o0) * q), near2 = far - wide, z = s2.z0 + (s2.z1 - s2.z0) * q, a = s2.a0 + (s2.a1 - s2.a0) * q, ca = Math.cos(a), sa = Math.sin(a) * CAM_Y; for (let d = near2; d <= far; d++) { const e = (d - near2) / (far - near2 + 0.01); vc.globalAlpha = (1 - s2.t) * (e > 0.75 ? 0.85 : 0.38 * e); vc.fillStyle = e > 0.75 ? CREAM : '#b9c4b4'; vc.fillRect(R(hero.x + ca * d) - cx, R(hero.y - z * 0.5 + sa * d) - cy, 1, 1); } } } vc.globalAlpha = 1;
  bursts = bursts.filter(q => (q.t += dt * 7) < 1); for (const q of bursts) { vc.fillStyle = q.t < 0.35 ? '#fff6da' : AMBER; for (let i = 0; i < 7; i++) { const a = q.a + (i - 3) * 0.42 + (i % 2) * 0.12, l0 = 2 + q.t * (q.big ? 22 : 15), l1 = l0 + (1 - q.t) * (i === 3 ? 20 : 11) * (q.big ? 1.3 : 1); for (let d = l0; d < l1; d++) vc.fillRect(R(q.x + Math.cos(a) * d) - cx, R(q.y + Math.sin(a) * d * CAM_Y) - cy, d < l0 + 3 ? 2 : 1, d < l0 + 3 ? 2 : 1); } }
  if (hero.wind < 0.995 && !hero.down) { const X = R(hero.x) - cx - 11, Y = R(hero.y) - cy - 47; vc.fillStyle = OUT; vc.fillRect(X - 1, Y - 1, 24, 4); vc.fillStyle = '#3b3f38'; vc.fillRect(X, Y, 22, 2); vc.fillStyle = hero.tired ? '#c0584a' : '#c9d3b2'; vc.fillRect(X, Y, Math.round(22 * hero.wind), 2); } // breath left
  if (cross) cross.forEach((w, j) => { if (!w.done && !(w.wait > 0)) wolfEyes(w, crossR[j], dt, cx, cy, R, blit); });
  FOES.forEach((f, i) => {
    if (!f.shown || f.fall > 0.5) return; const X = R(f.x) - cx, Y = R(f.y) - cy;
    if (f.kind === 3) wolfEyes(f, foeR[i], dt, cx, cy, R, blit); else if (foeR[i].eyes.length) { vc.globalCompositeOperation = 'lighter'; vc.globalAlpha = 0.25 + 0.6 * f.rouse; const e = foeR[i].eyes[0]; blit(pic.cold, f.x + e[0], f.y + e[1]); vc.globalAlpha = 1; vc.globalCompositeOperation = 'source-over'; vc.fillStyle = f.rouse > 0.3 ? '#a9f1f2' : '#4b8f95'; for (const [x, y] of foeR[i].eyes) vc.fillRect(X + x, Y + y, f.rouse > 0.3 ? 2 : 1, f.rouse > 0.3 ? 2 : 1); }
    const calmish = f.state !== 'chase' && f.state !== 'attack' && f.state !== 'stagger' && f.state !== 'wreck', mark = f.state === 'dead' ? '' : f.cry > 0 || (calmish && f.alert > 0) ? '!' : f.state !== 'chase' && f.state !== 'attack' && f.state !== 'stagger' && f.state !== 'wreck' && (f.sus > 0.12 || f.alert > 0 || (f.state === 'look' && f.goal) || (f.state === 'sleep' && f.wake > 0.25)) ? '?' : ''; if (!mark) return;
    const rows = mark === '!' ? ['11', '11', '11', '11', '11', '00', '11', '11'] : ['01110', '11011', '00011', '00110', '01100', '01100', '00000', '01100'], w = rows[0].length, x0 = X - (w >> 1), y0 = Y - (f.kind === 3 ? 46 : f.kind > 3 ? BEAST[f.kind].mark : 74), full = 8 - Math.round(clamp(f.sus, 0, 1) * 8);
    vc.fillStyle = OUT; vc.fillRect(x0 - 2, y0 - 2, w + 4, 12); rows.forEach((row, j) => { vc.fillStyle = mark === '!' ? '#e0573f' : j >= full ? AMBER : f.alert > 0 ? '#d0603c' : '#8b8672'; for (let k = 0; k < w; k++) if (row[k] === '1') vc.fillRect(x0 + k, y0 + j, 1, 1); });
  });
  if (hero.hurt > 0 || hero.down) { const a = Math.max(hero.hurt * 0.5, hero.down ? Math.min(0.75, hero.down * 0.5) : 0), g = vc.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.3, VW / 2, VH / 2, Math.hypot(VW, VH) * 0.55); g.addColorStop(0, `rgba(60,16,14,${a * 0.3})`); g.addColorStop(1, `rgba(60,16,14,${a})`); vc.fillStyle = g; vc.fillRect(0, 0, VW, VH); }
  if (nap) { vc.fillStyle = `rgba(9,11,10,${napDark()})`; vc.fillRect(0, 0, VW, VH); }
  if (scene) { vc.fillStyle = '#0a0c0b'; const h = Math.round(VH * 0.11); vc.fillRect(0, 0, VW, h); vc.fillRect(0, VH - h, VW, h); }
  for (const p of pops) if (p.t > 0) { const q = p.t, x = p.x + (p.tx - p.x) * q, y = p.y + (p.ty - p.y) * q - Math.sin(q * Math.PI) * 18; blit(pic.item[p.kind], x, y); }
}

// ---------- start, finish, loop ----------
function show(title, msg, btn, fn, btn2, fn2) { $('sandb').hidden = $('cr').hidden = title !== 'The Last Cart'; $('card').classList.toggle('solo', title !== 'The Last Cart'); $('alt').hidden = !btn2; $('alt').textContent = btn2 || ''; $('alt').onclick = fn2 || null; $('card').querySelector('h1').textContent = title; $('msg').textContent = msg; $('go').textContent = btn; $('go').disabled = false; $('go').onclick = fn; $('over').hidden = false; playing = false; reversing = false; stick.id = null; stick.x = stick.y = 0; stickEl.hidden = true; for (const k in keys) keys[k] = 0; $('go').focus({ preventScroll: true }); }
function begin() { begun = true; $('over').hidden = true; $('hud').hidden = false; playing = true; stageEl.focus?.(); if (CAMPTEST) once('walk', matchMedia('(pointer:coarse)').matches ? 'Drag anywhere to walk. Hold Run to run. Go to the cart handles and press Pull.' : 'WASD to walk. E gather, Q pull, R reverse, Shift run, Space attack, K dodge, C crouch (hold to crawl), T throw a stone (hold for further), L lantern, X eat, I items, M menu.', 8); else if (esc.phase !== 'done') { hitchUp(); roofA = 0; esc.out = false; if (gear.read) say('Pick a kit from the stands, take three things from the chest, then leave by the back door.', 9); else { hero.x = HOME.x + 44; hero.y = 436; intro = {}; } } }
let last = 0;
function frame(t) {
  const raw = (t - last) / 1000 || 0, dt = Math.min(0.05, raw); last = t;
  // if the phone cannot keep up, draw the screen with less fine detail rather than stutter
  if (raw < 1 && playing) { slow = Math.max(0, slow + (raw > 0.024 ? Math.min(raw, 0.2) : -raw * 2)); if (slow > 0.9 && SUB > 1) { subMax = SUB - 1; slow = 0; resize(); } }
  requestAnimationFrame(frame);
  try { if (tut) tutTick(raw); else if (stop > 0) stop -= raw; else if (playing && dt > 0) update(dt); } catch (e) { oops(e, 'update'); }
  try { draw(dt); } catch (e) { oops(e, 'draw'); } }
// what went wrong, kept so it can be read from the menu and sent on: the game itself carries on
const OOPS = 'last-cart-oops'; let oopsN = 0;
function oops(e, where) { if (oopsN++ > 20) return; const t = `${where}: ${e && e.message} @ ${String(e && e.stack || '').split('\n').slice(1, 4).map(s => s.trim().replace(/^at /, '').replace(/\(?[^ ()]*\/([^/]+\.js)/, '($1')).join(' < ')} [stage ${stage}, x ${Math.round(hero.x)}, y ${Math.round(hero.y)}]`; console.error(e); try { const l = JSON.parse(localStorage.getItem(OOPS) || '[]'); if (!l.includes(t)) { l.push(t); localStorage.setItem(OOPS, JSON.stringify(l.slice(-6))); } } catch {} }
const snap = () => ({ v: 23, carry: hero.carry || null, stage, spawn, found: cart.found, esc: esc.phase, run, hero: [hero.x, hero.y], hp: hero.hp, lives: hero.lives, lastCamp, cart: [cart.x, cart.y, cart.th, cart.held], cartHp: cart.hp, cartDead: cart.dead, lamp: cart.lamp, broke: cart.broke, crack: cart.crack, up: cart.up, kit, load: cart.load, bag, gear: { ...gear, trip: (gear.trip || 0) + traps.length + (tripA ? 1 : 0) }, items: RES.slice(0, BASE_RES).map(r => r.items), drops: RES.slice(BASE_RES).filter(r => r.items.length).map(r => [r.items[0], r.x, r.y, r.a || 0, r.items.length]), logs: hero.logs, lit: CAMPS.map(c => c.lit), foes: FOES.map(f => [f.x, f.y, f.hp]), arrived, playing });
function restore(d) {
  run = d.run || newRun(); nap = null; stage = d.stage ?? 1; spawn = d.spawn || spawn; cart.found = d.found !== false; esc.phase = d.esc || 'done'; esc.t = esc.hold = 0; scene = null; puffs = []; chosen = []; WALLS.length = 6; WALLS.push(DOOR); team = null; if (esc.phase !== 'done') esc.phase = 'shot';
  [hero.x, hero.y] = d.hero; Object.assign(hero, { hp: d.hp, lives: 3, down: 0, fall: 0, inv: 0, hurt: 0, crouch: false, crawl: false, press: -1, wind: 1, tired: false, next: false, atk: null, charge: -1, kx: 0, ky: 0, vx: 0, vy: 0, slide: null }); lastCamp = d.lastCamp;
  [cart.x, cart.y, cart.th, cart.held] = d.cart; Object.assign(cart, { hp: d.cartHp, dead: d.cartDead, lamp: d.lamp !== false, broke: d.broke || 0, crack: d.crack || 0, free: 0, inHole: true, v: 0, om: 0, pitch: d.cart[3] ? 0 : -0.23 }); Object.assign(cart.load, d.load); Object.assign(bag, d.bag); for (const k in gear) if (!(k in GEAR0)) delete gear[k]; Object.assign(gear, GEAR0, d.gear); Object.assign(cart.up, UP0, d.up); Object.assign(kit, { bench: d.kit?.bench ? { ...d.kit.bench } : null, chest: d.kit?.chest ? { ...d.kit.chest } : null }); for (const k of KINDS) kit.box[k] = d.kit?.box[k] || 0; tune();
  RES.length = BASE_RES; if (d.items.length === BASE_RES + 2) d.items.splice(63, 2); /* a save from when two more things lay in the forest */ RES.forEach((r, i) => { r.items = [...(d.items[i] || YIELD[r.kind] || r.full || [])]; }); if (!('vine' in d.bag)) { bag.vine = cart.load.vine = 0; gear.ghillie = false; } rocks = []; traps = []; tripA = null; BAITS = []; burns = []; loose(true); rings = []; fish = null; wrings = []; slashes = []; bursts = []; menu = null; gateT = 0; for (const t of TWIGS) t.broke = false; for (const p of PREY) { p.dead = p.taken = false; p.state = 'still'; } hero.aim = null; hero.toss = 0; hero.logs = d.logs || 0; hero.carry = d.carry || null; hero.lift = hero.carry ? 1 : 0; hero.hoist = [1, 1]; treeR.clear(); for (const r of RES) { r.fell = null; r.cuts = 0; } for (const [k, x, y, a, n] of d.drops) if (!RES.some((r, i) => i < BASE_RES && r.kind === 'crate' && r.x === x && r.y === y)) RES.push({ id: RES.length, kind: k === 'log' ? 'log' : 'drop', x, y, a, items: Array(n || 1).fill(k), search: false, shake: 0 });
  d.lit.forEach((l, i) => { CAMPS[i].lit = l; CAMPS[i].glow = l ? 1 : 0; }); if (d.foes.length === FOES.length + 3) d.foes = d.foes.filter((_, i) => !NOWOLF.includes(i - PACK0)); else if (d.foes.length === FOES.length + 2) d.foes = d.foes.filter((_, i) => i !== PACK0 + 3); if (d.foes.length === FOES.length + 1) d.foes = d.foes.filter((_, i) => i !== GONE_FOE); /* saves from when there were more wolves */ FOES.forEach((f, i) => { let [x, y, hp] = d.foes[i] || [f.hx, f.hy, BEAST[f.kind]?.hp ?? 90]; wakeFoe(f); f.x = x; f.y = y; if (f.sleepy && hp > 0) { f.x = f.hx; f.y = f.hy; } f.hp = hp; if (hp <= 0) f.gone = true; }); arrived = d.arrived; if (gear.tent) tentT = 1; furnish();
  busy = 0; busyRes = null; pops = []; dust = []; cart.fill = laden() / cartMax(); aimX = camX = hero.x; aimY = camY = hero.y; hook = null; cross = null;
}
const fresh = JSON.stringify({ ...snap(), run: '' });
// a reload in the middle of play (a new version arriving, the phone dropping the page) must not cost anything: where he stands is written down every few seconds
let quitting = false; const RESUME = 'last-cart-resume', keep = () => { if (quitting) return; try { if (playing && begun && !hero.down && hero.hp > 0 && stage !== 3) localStorage.setItem(RESUME, JSON.stringify({ at: Date.now(), game: snap() })); else if (begun) localStorage.removeItem(RESUME); } catch {} };
setInterval(keep, 4000); addEventListener('pagehide', keep); document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); });
function start(d) {
  if (!(d && d.v === 23 && d.playing)) { try { const k = JSON.parse(localStorage.getItem(RESUME)); if (k && k.game?.v === 23 && k.game.playing && Date.now() - k.at < 30 * 60e3) d = k.game; } catch {} }
  if (d && d.v === 23 && d.playing) { $('card').querySelector('h1').textContent = 'One moment'; $('msg').textContent = 'The game is loading again. You will be put back exactly where you were.'; }
  if (!(d && d.v === 23)) d = null; // the saved state is put back only once the world is built
  let i = 0; const next = () => { if (i < steps.length) { steps[i++](); $('go').textContent = 'Growing the forest ' + Math.round(i / steps.length * 100) + '%'; setTimeout(next, 0); return; }
    if (d) restore(d); if (d && esc.phase === 'done' && !/camp/.test(location.hash)) paintTracks(); aimX = camX = hero.x; aimY = camY = hero.y; furnish(); if (gear.tent) tentT = 1; requestAnimationFrame(frame);
    if (d && d.playing) { openStore(); begin(); return; }
    // look for a save, but never keep anyone waiting long for it
    const text = $('msg').textContent; let shown = 0; const title = () => { const g = saved?.game; if (g) show('The Last Cart', `Your journey is saved ${g.lastCamp >= 0 ? 'at ' + CAMP_INFO[g.lastCamp][0].replace(/^The /, 'the ') : 'on the road'}.`, 'Continue', () => { restore(JSON.parse(JSON.stringify(g))); begin(); }, 'Start over', () => show('Start over?', 'Your saved journey stays until the new one is saved at a fire.', 'Start over', () => { restore(JSON.parse(fresh)); said = {}; begin(); }, 'Go back', title)); else show('The Last Cart', text, 'Set out', begin); shown = g ? 2 : 1; };
    $('go').textContent = 'Looking for your journey…'; const wait = setTimeout(title, 6000); openStore().then(() => { clearTimeout(wait); if (!shown || (shown === 1 && saved?.game && !playing && !begun)) title(); });
  }; setTimeout(next, 30);
}
try { window.claude?.hot?.snapshot(snap); } catch {}
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data);
window.__game = { restore, strike, fishL: () => fish, wet, drawNow: () => draw(1 / 60), placeTrip, doJump, trapsL: () => traps, step: (n, dt = 1 / 60) => { for (let i = 0; i < n; i++) { if (!playing || menu) break; update(dt); } }, ROAD4, hurtFoe, lastCampL: () => lastCamp, playingL: () => playing, HOLES, trees, leafR, wish, travelTo, campArt, fishAt: at => startFish(at), aimHold: (a, d) => { hero.aim = { a, d, key: null, t: 0 }; hero.want = hero.turn = hero.dir = a; }, saidL: () => said, doorstones: () => [DOORSTONES.x, DOORSTONES.y, DOORSTONES.items.length], road2At: X => (ROAD2.find(q => q[0] >= X) || [0, 470])[1], crossL: () => cross, esc, pier: () => PIER, aimEnd, castAt: (a, d) => { hero.aim = { a, d, key: null, t: 0 }; aimEnd(true); }, hookNow: () => hook && [hook.f.kind, hook.t], baits: () => BAITS, toSection, unhitch, RESL: () => RES, bagL: () => bag, pushOut, room, leafR, PREY, fishState: () => fish && [fish.phase, fish.tug, +fish.t.toFixed(2)], wet, clearCart, ground: () => ground, get trees() { return trees; }, GRASS, toSand, SAND_X, GATE, rigs: () => [cartR, heroR], pickBig, putBig, kit, EXIT, toForest, CAMPS, target, burns: () => burns, land, aimStart, aimEnd, COTS, LANES, FSPAN, DEN, PACK, denIn, HOLES, STONES, TALL, TWIGS, MOUTHS, FINDS, woods, gear, nap: () => nap, dbg: () => ({ nrings, prints, RATTLES, SNAPS, RECIPES, pic, stage, wet }), WALLS, esc, along, ROAD2, ROAD3, SPUR, GLADE, HOME, toCamp, stage: () => stage, scene: () => scene, spawn: () => spawn, darkAt, kit, furnish, laden, cartMax, clearSpot, openMenu, closeMenu, hero, cart, bag, RES, SOLID, stick, snap, room, hitch, CAMP, CAMPS, ROAD, gear, have, FOES, GRASS, HOLE, trees, pushOut, foeTick, noise, sees, rocks: () => rocks, hurtHero, hurtCart, cartR, heroR, foeR, sub: () => SUB, dust: () => dust };
}
