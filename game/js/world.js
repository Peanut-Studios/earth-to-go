// Builds a town from its letter map: every item, the painted ground and the road grid. Pure: runs in Node.
// World: x to the right, z towards the camera, metres. Blocks are PITCH apart; block content is about 50 m wide.
import { TYPES, PITCH, ROAD_HALF, WALK_W } from './data.js';
import { makeRng } from './rng.js';

const ROADY = new Set([...'hsdigkzcrqxytl']);
const HOUSES = [...'ABCDEFGHIJKMNOPQRSTU'].map((c) => `house${c}`), SHOPS = [...'ABCDEFGHIJKLMN'].map((c) => `shop${c}`), LOW_SHOPS = ['shopC', 'shopE', 'shopJ', 'shopK', 'shopN', 'shopA'], SKY = [...'ABCDE'].map((c) => `sky${c}`), PLANTS = [...'ABCDEFGHIJKLMNOPQRST'].map((c) => `plant${c}`);
const PEOPLE = ['womanA', 'womanB', 'manA', 'manB'], CARS = ['sedan', 'suv', 'taxi', 'van', 'hatchback', 'sports', 'sedan', 'hatchback', 'truck'], SNACKS = ['burger', 'donut', 'hotdog', 'fries', 'soda', 'cake', 'watermelon', 'icecream', 'apple', 'pizza', 'cupcake', 'ham', 'banana', 'pineapple', 'ketchup'];
const FLOWERS = ['flowerRed', 'flowerYellow', 'flowerPurple'], TREES = ['tree', 'treeOak', 'treeFat', 'treeDetailed', 'treeSmall', 'treeCone', 'treeFall', 'oakFall'], JUNK = ['tv', 'bathtub', 'washer', 'sofa', 'radio', 'teddy', 'toilet', 'fridge', 'chair', 'stool'];
const PAINTS = ['#e2503f', '#f2b33d', '#3f9fb0', '#7bbf5a', '#f3efe4', '#5a78c9', '#e98ab0', '#5b5f6e'];

export function buildTown(town, seed) {
  const rng = makeRng(seed * 7919 + 13), N = town.map.length, half = N * PITCH / 2, items = [], paint = [], cars = [], look = town.look;
  const R = rng.next, pick = rng.pick, int = rng.int, rnd = (a, b) => a + R() * (b - a), snowy = town.id === 'falls';
  const zone = (i, j) => (i < 0 || j < 0 || i >= N || j >= N ? null : town.map[j][i]);
  const rect = (x0, z0, x1, z1, c) => paint.push([0, x0, z0, x1, z1, c]), disc = (x, z, r, c) => paint.push([1, x, z, r, 0, c]);
  const add = (id, x, z, ry = 0, o = {}) => {
    const t = TYPES[id]; if (!t) throw new Error(`no type ${id}`);
    const s = o.s || 1, side = Math.abs(Math.round(ry / (Math.PI / 2))) % 2 === 1;
    const it = { id: items.length, type: id, x, z, y: 0, ry, s, need: t.need * s, group: t.group, wx: (side ? t.dz : t.dx) * s / 2, wz: (side ? t.dx : t.dz) * s / 2, h: t.dy * s, solid: t.solid, ta: o.ta || null, tb: o.tb || null, walk: o.still ? null : t.walks ? { hx: x, hz: z, r: o.roam || 7, tx: x, tz: z, wait: R() * 4, run: 0 } : null, drive: null, state: 0, lift: 0, by: -1, vy: 0, wob: 0, spin: R() * 6.28 };
    if (!it.tb) it.tb = ['sedan', 'suv', 'van', 'hatchback', 'sports', 'truck', 'delivery'].includes(id) ? pick(PAINTS) : id === 'parasolA' || id === 'parasolB' ? pick(['#e2503f', '#3f9fb0', '#f2b33d', '#e98ab0']) : pick(look.leaf);
    items.push(it); return it;
  };

  // ---------- one block ----------
  const block = (cx, cz) => {
    const occ = [];
    const free = (x, z, a, b, pad) => !occ.some((o) => x + a + pad > o[0] && x - a - pad < o[2] && z + b + pad > o[1] && z - b - pad < o[3]);
    const B = {
      cx, cz, free,
      put(id, x, z, ry = 0, o) { const it = add(id, cx + x, cz + z, ry, o); if (it.need > 0.55 || o?.keep) occ.push([x - it.wx, z - it.wz, x + it.wx, z + it.wz]); return it; },
      keep(x0, z0, x1, z1) { occ.push([x0, z0, x1, z1]); },
      // n random picks from ids at free spots inside the area (default: the whole block)
      scatter(ids, n, { a = 24, x = 0, z = 0, b = a, pad = 0.4, turn = 0, ...o } = {}) {
        for (let k = 0; k < n; k++) {
          const id = Array.isArray(ids) ? pick(ids) : ids, t = TYPES[id];
          for (let q = 0; q < 12; q++) { const px = x + rnd(-a, a), pz = z + rnd(-b, b), w = Math.max(t.dx, t.dz) / 2; if (!free(px, pz, w, w, pad)) continue; B.put(id, px, pz, turn ? int(0, 3) * Math.PI / 2 : R() * 6.28, o); break; }
        }
      },
      clump(ids, n, x, z, r) { for (let k = 0; k < n; k++) { const a = R() * 6.28, d = Math.sqrt(R()) * r; B.put(pick(ids), x + Math.cos(a) * d, z + Math.sin(a) * d, R() * 6.28); } },
      row(id, x0, z0, x1, z1, gap = TYPES[id].dx) { const d = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(d / gap)), ry = Math.atan2(-(z1 - z0), x1 - x0); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; B.put(id, x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, ry); } },
      pen(x0, z0, x1, z1, id = 'fence') { B.row(id, x0, z0, x1, z0, 2.05); B.row(id, x0, z1, x1, z1, 2.05); B.row(id, x0, z0, x0, z1, 2.05); B.row(id, x1, z0, x1, z1, 2.05); },
      build(id, x, z, ry) { return B.put(id, x, z, ry, { ta: pick(town.walls), tb: pick(town.roofs) }); },
      rect: (x0, z0, x1, z1, c) => rect(cx + x0, cz + z0, cx + x1, cz + z1, c), disc: (x, z, r, c) => disc(cx + x, cz + z, r, c),
      picnic(x, z) {
        const c = pick(['#e2503f', '#3f9fb0', '#f2b33d', '#e98ab0']); B.rect(x - 1.7, z - 1.7, x + 1.7, z + 1.7, c); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) B.rect(x - 1.7 + i * 0.85, z - 1.7 + j * 0.85, x - 0.85 + i * 0.85, z - 0.85 + j * 0.85, '#fff6e6');
        for (let k = 0; k < 9; k++) B.put(pick(SNACKS), x + rnd(-1.5, 1.5), z + rnd(-1.5, 1.5), R() * 6.28); B.put(pick(PEOPLE), x + 2.3, z + rnd(-1, 1), -1.5, { roam: 3 }); B.put(pick(PEOPLE), x - 2.3, z + rnd(-1, 1), 1.5, { roam: 3 });
      },
    };
    return B;
  };
  const crowd = (B, n, o) => B.scatter(PEOPLE, n, { pad: 0.2, roam: 12, ...o });
  const kerb = (B, c = look.walk) => B.rect(-25, -25, 25, 25, c);

  const ZONES = {
    // a picnic meadow: small food everywhere, so this is where saucers start
    P(B) {
      B.rect(-31, -31, 31, 31, look.lawn); B.disc(0, 0, 12, look.ground);
      if (snowy) { B.scatter(['present', 'presentRound'], 16, { a: 14 }); B.scatter(['candyCane', 'candyMint'], 14, { a: 16 }); B.scatter(SNACKS, 26, { a: 13 }); B.scatter(['penguin'], 5); B.scatter('snowman', 4); B.scatter(['snowPine', 'snowPineRound'], 9); B.scatter('sled', 3); crowd(B, 5); return; }
      B.put('treeOak', 0, 0); for (const [x, z] of [[-8, -7], [8, -6], [-7, 8], [9, 9]]) B.picnic(x + rnd(-1, 1), z + rnd(-1, 1));
      for (let k = 0; k < 5; k++) B.clump(FLOWERS, 9, rnd(-20, 20), rnd(-20, 20), 3); B.scatter(['bushSmall', 'grassTuft', 'mushroom', 'mushrooms'], 16); B.scatter('bush', 5); B.scatter(['chick', 'bunny'], 7); B.scatter(TREES, 7); B.scatter('bench', 3); B.scatter('beachball', 3);
    },
    '.'(B) { ZONES.p(B); },
    f(B) {
      const kinds = [pick(['corn', 'wheat']), pick(['pumpkin', 'melon']), pick(['carrot', 'turnip'])]; B.rect(-28, -28, 28, 28, look.ground); B.rect(-25, -25, 25, 25, look.soil);
      for (let k = 0; k < 9; k++) { const x = -22 + k * 5.5, id = kinds[Math.floor(k / 3)]; B.rect(x - 1.5, -25, x + 1.5, 25, '#a8713f'); for (let z = -23; z <= 23; z += id === 'corn' ? 2.5 : 3.1) B.put(id, x + rnd(-0.3, 0.3), z + rnd(-0.3, 0.3), R() * 6.28, { tb: id === 'melon' ? '#4b9549' : pick(look.leaf.slice(0, 3)) }); }
      B.put('scarecrow', -8.2, rnd(-10, 10)); B.put('scarecrow', 8.2, rnd(-10, 10)); B.scatter(['bunny', 'chick'], 5); if (R() < 0.6) B.put('tractor', 24, rnd(-15, 15), 0);
    },
    b(B) {
      B.rect(-31, -31, 31, 31, look.ground); B.rect(-22, -20, 20, 14, '#d3b27a'); B.put('barn', -12, -12, 0, { keep: 1 }); B.put('silo', 0, -16); B.put('silo', 6.5, -16); B.put(R() < 0.6 ? 'windmill' : 'waterTower', 17, -14);
      B.pen(-22, 4, -4, 20); B.keep(-22, 4, -4, 20); for (let k = 0; k < 7; k++) B.put('pig', rnd(-20, -6), rnd(6, 18), R() * 6, { roam: 5 }); B.put('bathtub', -13, 10);
      for (let k = 0; k < 6; k++) B.put('hay', 5 + (k % 3) * 1.8, 2 + Math.floor(k / 3) * 1.3); B.put('tractor', 14, 3, 0.4); B.put('cart', 9, 9, 1); B.scatter('chick', 11, { x: 6, z: 8, a: 9 }); B.scatter(['crate', 'barrel', 'bucket', 'hay'], 14); B.put('dog', 0, 0); B.scatter('hayRoll', 4); crowd(B, 2); B.scatter(TREES, 4); B.scatter(FLOWERS, 12); B.scatter('treeSmall', 3);
    },
    p(B) {
      B.rect(-31, -31, 31, 31, look.lawn); B.pen(-22, -20, 22, 20); B.keep(-23, -21, 23, -19); B.scatter('cow', 9, { a: 19, b: 17, roam: 9 }); B.scatter('hayRoll', 5, { a: 19, b: 17 }); B.put('bathtub', rnd(-10, 10), rnd(-10, 10));
      for (let k = 0; k < 4; k++) B.clump(FLOWERS, 8, rnd(-18, 18), rnd(-16, 16), 2.6); B.scatter(['grassTuft', 'bushSmall'], 12); B.scatter(TREES, 5); B.scatter(['bunny', 'bee'], 5); B.scatter('rockSmall', 4);
    },
    w(B) {
      B.rect(-31, -31, 31, 31, look.ground); for (let k = 0; k < 5; k++) B.disc(rnd(-20, 20), rnd(-20, 20), rnd(4, 9), look.lawn);
      B.put('tent', rnd(-6, 6), rnd(-6, 6), 0.4); B.put('campfire', 6, 8); B.scatter([...TREES, 'pine', 'pineTall', 'pine'], 30, { a: 28 }); B.scatter(['mushroom', 'mushrooms'], 20); B.scatter(['deer', 'fox', 'beaver'], 8); B.scatter(['log', 'stump', 'logStack'], 9); B.scatter(['rockSmall', 'rock'], 7); B.scatter(['bush', 'bushBig', 'bushSmall', 'grassTuft'], 18); B.scatter('bee', 4); B.scatter(['tentSmall', 'logPile'], 2); crowd(B, 2);
    },
    h(B) {
      B.rect(-25, -25, 25, 25, look.lawn);
      for (const sz of [-1, 1]) for (let k = 0; k < 3; k++) {
        const x = -16.4 + k * 16.4, z = sz * 13.5; B.rect(x + 3, sz * 25, x + 5.6, sz * 17, look.walk); B.build(pick(HOUSES), x, z, sz > 0 ? 0 : Math.PI);
        if (R() < 0.55) B.put(pick(CARS), x + 6.6, sz * 21.5, sz > 0 ? 0 : Math.PI); B.put('mailbox', x - 3, sz * 24, sz > 0 ? 0 : Math.PI); B.put(pick(['gnome', 'flamingo', 'gnome', 'pot']), x - 5, sz * 22.6, R() * 6); B.put(pick(['gnome', 'flamingo']), x - 4, sz * 22.8, R() * 6); B.clump(FLOWERS, 5, x - 1, sz * 22, 1.4);
        B.put(pick(['lawnTree', 'lawnTreeSmall', 'treeSmall', 'tree']), x - 7.6, sz * 21, 0); if (R() < 0.7) B.put(pick(JUNK), x + rnd(-4, 4), sz * rnd(3.4, 5), R() * 6); if (R() < 0.6) B.put('trashcan', x + 1.5, sz * 23.8, 0);
      }
      B.row('fencePlank', -24, 0, 24, 0, 2.05); B.scatter(['cat', 'dog'], 4); crowd(B, 5); B.scatter(['bush', 'bushSmall'], 9); B.scatter(TREES, 4); B.scatter(['radio', 'beachball', 'tableRound', 'chair'], 6);
    },
    s(B) {
      const low = LOW_SHOPS.concat(SHOPS);
      kerb(B); B.rect(-5, -25, 5, 25, '#dfcdb0'); for (const [x, z] of [[-15, -15], [15, -15], [-15, 15], [15, 15]]) B.build(pick(low), x, z, z > 0 ? 0 : Math.PI);
      for (const z of [-18, -8, 8, 18]) { B.put(pick(['parasolA', 'parasolB']), 0, z, R()); for (const q of [-1.4, 1.4]) B.put('chair', q, z, q > 0 ? -1.5 : 1.5); B.put(pick(SNACKS), 0.5, z + 1.6, 0); }
      B.put('fountain', 0, 0); street(B); B.scatter(['stallRed', 'stallGreen'], 2, { turn: 1 }); crowd(B, 9); B.scatter(['crate', 'barrel', 'pottedPlant'], 8); B.scatter(SNACKS, 8); B.scatter(['cat', 'dog', 'parrot'], 3);
    },
    d(B) {
      kerb(B); B.rect(-2.5, -25, 2.5, 25, '#d0bac4'); const l = [[-13.7, -13.7], [13.7, -13.7], [-13.7, 13.7], [13.7, 13.7]]; l.forEach(([x, z], k) => B.build(R() < 0.72 ? pick(SKY) : pick(['shopM', 'shopL', 'shopG', 'shopF']), x, z, z > 0 ? 0 : Math.PI));
      street(B); crowd(B, 10); B.scatter(['planter', 'pottedPlant', 'trashcan', 'bench', 'hydrant'], 12); B.scatter(SNACKS, 7);
    },
    i(B) {
      B.rect(-25, -25, 25, 25, '#cfc3b2'); B.build(pick(PLANTS), -12.5, -12.5, 0); B.build(pick(PLANTS), 12.5, 12, 0); if (R() < 0.5) B.build('chimneyBig', 13, -14, 0); else { B.build('chimney', 8, -18, 0); B.build('chimney', 14, -18, 0); B.build('tank', 11, -8, 0); }
      for (let k = 0; k < 3; k++) B.put('tank', -20 + k * 6, 20, 0); B.put(pick(['garbage', 'flatbed', 'delivery']), -8, 8, 0); B.put(pick(['garbage', 'truck', 'shovelTractor']), -14, 8, 0); B.scatter(['crate', 'crateBig', 'barrel'], 26); B.scatter(['cone', 'barrier', 'roadLight'], 14); crowd(B, 5); B.scatter(['containerA', 'containerB', 'containerC'], 3, { turn: 1 }); B.scatter('trashcan', 5);
    },
    g(B) {
      B.rect(-25, -25, 25, 25, '#e9c98f'); B.disc(0, 4, 9, '#f5e0b4'); B.put('ferris', -9, -17, 0); B.put('carousel', 14, 10, 0); B.put(pick(['burgerBig', 'cakeBig']), 14, -14, 0); B.put('sodaBig', -17, 12, 0); B.put('marquee', -4, 18, 0); B.put('hotdogBig', 3, -4, 0.4);
      for (let k = 0; k < 5; k++) B.put(k % 2 ? 'stallRed' : 'stallGreen', -21 + k * 5, 1.5, 0); crowd(B, 18); B.scatter(SNACKS, 30); B.scatter(['beachball', 'teddy', 'present'], 14); B.scatter(['trashcan', 'bench', 'barrel'], 9); B.scatter('parasolA', 4);
    },
    k(B) {
      B.rect(-25, -25, 25, 25, look.lawn); B.rect(-25, -1.6, 25, 1.6, look.sand); B.rect(-1.6, -25, 1.6, 25, look.sand); B.disc(0, 0, 7.5, look.sand); B.disc(-14, 13, 7, look.water); B.keep(-21, 6, -7, 20); B.put(pick(['fountain', 'obelisk', 'statueHead']), 0, 0, 0, { keep: 1 });
      for (const [x, z] of [[-13, 3], [13, 3], [-13, -3], [13, -3]]) B.put('bench', x, z, z > 0 ? 0 : Math.PI); for (const [x, z] of [[9, 9], [9, -9], [-9, -9], [16, 16], [-17, -16]]) { B.disc(x, z, 2.4, look.soil); B.clump(FLOWERS, 13, x, z, 2); }
      B.scatter(TREES, 15); B.scatter(['bush', 'bushBig', 'bushSmall'], 12); crowd(B, 8); B.scatter(['dog', 'bunny', 'parrot'], 7); B.put('canoe', -14, 13, 1); B.scatter(['beachball', 'radio'], 4); B.picnic(15, -15); B.scatter('lampSquare', 3);
    },
    z(B) {
      B.rect(-25, -25, 25, 25, '#e6d3a2'); const pens = [[-23, -23, -4, -5, ['elephant', 'elephant', 'elephant'], '#cdb377'], [4, -23, 23, -5, ['giraffe', 'giraffe', 'giraffe', 'monkey', 'monkey'], '#b9cf74'], [-23, 5, -4, 23, ['lion', 'lion', 'tiger', 'tiger'], '#d8b46a'], [4, 5, 23, 23, ['panda', 'panda', 'koala', 'koala', 'polar', 'polar'], '#a9cf9a']];
      for (const [x0, z0, x1, z1, who, c] of pens) { B.rect(x0, z0, x1, z1, c); B.pen(x0, z0, x1, z1, 'fencePlank'); for (const w of who) B.put(w, rnd(x0 + 4, x1 - 4), rnd(z0 + 4, z1 - 4), R() * 6, { roam: 5 }); B.scatter(['rock', 'treeSmall', 'log'], 3, { x: (x0 + x1) / 2, z: (z0 + z1) / 2, a: 7 }); B.keep(x0, z0, x1, z1); }
      crowd(B, 10); B.scatter(SNACKS, 10); B.scatter(['trashcan', 'bench', 'parrot'], 8); B.put('signpost', 0, 0);
    },
    c(B) {
      B.rect(-25, -25, 25, 25, look.road); B.put('driveIn', 0, -19, 0); B.put('dinerSign', 20, 20, 0.3); for (let r = 0; r < 3; r++) for (let k = 0; k < 7; k++) { const x = -19 + k * 5.6, z = -5 + r * 9; B.rect(x - 2.4, z - 3.2, x - 2.25, z + 3.2, '#fff3dc'); if (R() < 0.8) B.put(pick(CARS), x, z, Math.PI); }
      B.put('stallRed', 20, 3, 0); B.scatter(SNACKS, 16); crowd(B, 7); B.scatter(['cone', 'trashcan'], 10); B.scatter('lamp', 3);
    },
    r(B) {
      B.rect(-25, -25, 25, 25, look.lawn); B.disc(0, 0, 21, look.road); B.disc(0, 0, 13, look.lawn); B.put('grandstand', 0, -14.5, 0); B.put('billboard', 0, 21, 0); for (let k = 0; k < 7; k++) { const a = 0.4 + k * 0.42; B.put('race', Math.cos(a) * 17, Math.sin(a) * 17, -a, { tb: pick(PAINTS) }); }
      for (let k = 0; k < 26; k++) { const a = k / 26 * 6.283; B.put(k % 2 ? 'cone' : 'barrier', Math.cos(a) * 21.5, Math.sin(a) * 21.5, -a + Math.PI / 2); } B.scatter(['marquee', 'flagCheckers', 'ambulance'], 4); crowd(B, 12); B.scatter(SNACKS, 12, { a: 10 }); B.scatter('barrel', 8);
    },
    '~'(B, i, j) {
      if (j === 0 && R() < 0.4) return void B.scatter('fish', 5); B.scatter(['rowboat', 'speedA', 'speedE', 'speedI', 'sailA', 'sailB', 'fishing', 'canoe'], 4, { pad: 3, roam: 10 }); B.scatter('fish', 9, { roam: 12 }); B.scatter('buoy', 3, { pad: 2 });
    },
    a(B) {
      B.rect(-31, -31, 31, 31, look.sand); B.rect(-31, 20, 31, 31, look.walk); B.scatter(['palm', 'palmShort', 'palmBend'], 11, { a: 23 });
      for (let k = 0; k < 9; k++) { const x = -21 + (k % 5) * 10 + rnd(-1.5, 1.5), z = -14 + Math.floor(k / 5) * 14 + rnd(-3, 3); B.put(pick(['parasolA', 'parasolB']), x, z, 0); B.put('towel', x + 2.1, z, 0); B.put('towel', x - 2.1, z, 0); B.put(pick(PEOPLE), x + 2.2, z + 1.8, 0, { roam: 5 }); B.put(pick(SNACKS), x + 0.9, z + 1.6, 0); }
      B.scatter('crab', 9); B.scatter(['beachball', 'sandcastle', 'bucket'], 16); B.scatter(SNACKS, 10); B.scatter('stallGreen', 1, { turn: 1 }); B.scatter(['rockSmall', 'rowboat'], 5);
    },
    q(B, i, j) {
      B.rect(-31, -31, 31, 31, '#d9cbb6'); if ((i + j) % 2) B.put('crane', 0, -2, 0); else B.put('lighthouse', -14, -14, 0); B.keep(-7, -5, 7, 5); for (let k = 0; k < 13; k++) { const x = -18 + (k % 4) * 12, z = 4 + Math.floor(k / 4) * 5.2; if (R() < 0.85 && z < 22) B.put(pick(['containerA', 'containerB', 'containerC']), x, z, Math.PI / 2); }
      B.scatter(['crate', 'crateBig', 'barrel', 'chest'], 26); B.scatter(['cone', 'barrier'], 7); crowd(B, 5); B.scatter(['flatbed', 'delivery'], 2, { turn: 1 }); B.scatter('crab', 4); B.scatter(['cargoPile', 'rowboat'], 3);
    },
    y(B) {
      B.rect(-25, -25, 25, 25, look.lawn); for (const sz of [-1, 1]) for (let k = 0; k < 3; k++) { const x = -16.4 + k * 16.4, z = sz * 13.5; B.rect(x + 3, sz * 25, x + 5.6, sz * 17, look.walk); B.build(pick(HOUSES), x, z, sz > 0 ? 0 : Math.PI); if (R() < 0.4) B.put(pick(CARS), x + 6.6, sz * 21.5, 0); B.put(pick(['snowman', 'snowmanFancy']), x - 4.4, sz * 22.5, sz > 0 ? 0 : Math.PI); B.put(pick(['candyCane', 'candyMint']), x + 2, sz * 24, 0); B.put(pick(['xmasTree', 'snowPine', 'snowPineRound']), x - 7.8, sz * 21, 0); B.clump(['present', 'presentRound'], 3, x - 1.2, sz * 21.6, 1.1); }
      B.row('fencePlank', -24, 0, 24, 0, 2.05); B.scatter(['sled', 'snowFort'], 3); crowd(B, 6); B.scatter(['cat', 'dog'], 4); B.scatter(['snowPine', 'snowPineRound'], 5); B.scatter('xmasLamp', 4); B.scatter(SNACKS, 6);
    },
    n(B) { B.rect(-31, -31, 31, 31, look.lawn); B.disc(4, -6, 10, look.water); B.put('igloo', -13, 8, 0); B.put('igloo', 14, 13, 0.4); if (R() < 0.5) B.put('snowmanBig', -13, -14, 0.3); B.scatter('penguin', 13, { roam: 9 }); B.scatter('polar', 3); B.scatter('fish', 6, { still: 1, x: 4, z: -6, a: 7 }); B.scatter(['snowman', 'snowmanFancy'], 8); B.scatter(['snowFort', 'sled'], 5); B.scatter(['snowPine', 'snowPineRound'], 9); B.scatter(['present', 'candyCane', 'candyMint'], 14); B.scatter('snowRock', 2); crowd(B, 4); },
    o(B) { B.rect(-31, -31, 31, 31, look.ground); B.scatter(['snowPine', 'snowPineRound', 'pineTall', 'snowPine'], 32, { a: 28 }); B.scatter(['deer', 'fox', 'bunny', 'polar'], 9); B.scatter(['log', 'stump', 'logStack', 'logPile'], 9); B.scatter(['rockSmall', 'snowRock'], 6); B.scatter(['present', 'candyCane', 'mushroom'], 16); B.put('tentSmall', 0, 0, 0.5); B.put('campfire', 3, 4); B.scatter(['sled', 'crate'], 4); crowd(B, 3); },
    x(B) {
      kerb(B); B.disc(0, 0, 20, '#f4e4cf'); B.put('xmasTreeBig', 0, 0, 0, { keep: 1 }); for (let k = 0; k < 26; k++) { const a = R() * 6.28, d = rnd(6.5, 10); B.put(pick(['present', 'presentRound']), Math.cos(a) * d, Math.sin(a) * d, R() * 6); }
      B.put('iceRink', -15, 14, 0); B.put('presentBig', 17, -16, 0.2); B.put('carousel', 16, 15, 0); B.put('toyLoco', -16, -17, 0); for (let k = 0; k < 3; k++) B.put('toyWagon', -12 + k * 4 + 0.4, -17, 0); for (let k = 0; k < 4; k++) B.put(k % 2 ? 'stallRed' : 'stallGreen', -21 + k * 4.4, -8, 0); B.scatter(['candyCane', 'candyMint'], 18); crowd(B, 14); B.scatter(SNACKS, 16); B.scatter('xmasLamp', 7); B.scatter('snowmanFancy', 4); B.scatter('bench', 5);
    },
    t(B) {
      B.rect(-25, -25, 25, 25, '#cdbda6'); for (const [z, l] of [[-15, ['loco', 'carBox', 'carLumber', 'carTank']], [-4, ['diesel', 'carTank', 'carBox']], [7, ['carLumber', 'carBox', 'carLumber']]]) { B.rect(-25, z - 1.9, 25, z - 1.5, '#6a6470'); B.rect(-25, z + 1.5, 25, z + 1.9, '#6a6470'); for (let k = 0; k < 17; k++) B.rect(-24.5 + k * 3, z - 2.6, -23.5 + k * 3, z + 2.6, '#8a6a4e'); let x = 18; for (const id of l) { const d = TYPES[id].dz; B.put(id, x - d / 2 + 5, z, Math.PI / 2); x -= d + 0.8; } }
      B.build(pick(['plantS', 'plantP', 'plantR']), -8, 19, 0); B.scatter(['crate', 'crateBig', 'barrel', 'chest'], 20); crowd(B, 8); B.scatter(['bench', 'lamp', 'trashcan'], 7); B.scatter(['logPile', 'logStack', 'tank'], 4); B.scatter(snowy ? ['present', 'candyCane'] : SNACKS, 10);
    },
    l(B) {
      B.rect(-25, -25, 25, 25, '#dcc596'); B.build('shopE', -13, 12, 0); B.put('dinerSign', 2, 21, 0); B.put(town.id === 'valley' ? 'cowBig' : 'pineappleBig', 13, 8, 0); B.put('donutBig', -14, -14, 0); B.put('icecreamBig', 6, -15, 0); B.put(town.id === 'chrome' ? 'radioTower' : 'waterTower', 18, -17, 0);
      for (let k = 0; k < 4; k++) B.put(pick(CARS), -1 + k * 0.01, -8 + k * 5, Math.PI / 2); B.scatter(SNACKS, 22); crowd(B, 9); B.scatter(['trashcan', 'bench', 'parasolA', 'cone'], 10); B.scatter(['cactus', 'bush', 'rockSmall'], 10); B.scatter('billboard', 1);
    },
  };
  function street(B) { for (const s of [-1, 1]) { B.put('lamp', s * 24, -12, s > 0 ? Math.PI / 2 : -Math.PI / 2); B.put('lamp', s * 24, 12, s > 0 ? Math.PI / 2 : -Math.PI / 2); B.put('hydrant', 9 * s, 24, 0); B.put('trashcan', 12 * s, -24, 0); B.put('bench', 6 * s, 24, 0); B.put('planter', 4 * s, -23.6, 0); } }

  // Small food in curved trails and clumps, so there is always a next bite and a chain to plan. Meadows get the most.
  const RURAL = snowy ? [['candyCane'], ['candyMint'], ['present', 'presentRound'], ['mushroom'], SNACKS] : [FLOWERS, ['flowerRed'], ['flowerYellow'], ['mushroom', 'mushrooms'], ['carrot', 'turnip'], SNACKS, ['grassTuft', 'bushSmall']], TOWNY = snowy ? [['candyCane', 'candyMint'], ['present', 'presentRound'], SNACKS] : [SNACKS, ['donut'], ['burger', 'fries', 'soda'], FLOWERS, ['cupcake', 'icecream'], ['bucket', 'cone']];
  function crumbs(B, z) {
    const meadow = z === 'P' || z === '.', a = ROADY.has(z) ? 23 : 28, kinds = ROADY.has(z) ? TOWNY : z === 'a' || z === 'q' ? [SNACKS, ['beachball'], ['bucket'], ['crab'], ['sandcastle']] : RURAL, put = (ids, x, y) => { if (Math.abs(x) < a && Math.abs(y) < a && B.free(x, y, 0.3, 0.3, 0.15)) B.put(pick(ids), x, y, R() * 6.28); };
    for (let k = 0; k < (meadow ? 9 : 4); k++) { const ids = pick(kinds), n = int(7, 12), bend = rnd(-0.32, 0.32); let x = rnd(-a, a) * 0.8, y = rnd(-a, a) * 0.8, t = R() * 6.28; for (let q = 0; q < n; q++) { put(ids, x, y); t += bend; x += Math.cos(t) * 1.25; y += Math.sin(t) * 1.25; } }
    for (let k = 0; k < (meadow ? 10 : 5); k++) { const ids = pick(kinds), x = rnd(-a, a), y = rnd(-a, a); for (let q = int(4, 8); q > 0; q--) put(ids, x + rnd(-1.6, 1.6), y + rnd(-1.6, 1.6)); }
  }

  // The main course for open country: groves, hedges, farm and camp gear, and one building or two, so mid-size saucers find work here too.
  const GROVE = snowy ? ['snowPine', 'snowPineRound', 'pineTall'] : ['tree', 'treeOak', 'treeFat', 'treeDetailed', 'treeCone', 'treeFall', 'oakFall'], GEAR = snowy ? ['sled', 'snowman', 'snowFort', 'logStack', 'logPile', 'snowRock', 'tentSmall', 'crateBig', 'deer', 'polar'] : ['hay', 'hayRoll', 'hayRoll', 'cart', 'tractor', 'tent', 'tentSmall', 'rock', 'rockTall', 'logStack', 'logPile', 'cow', 'deer', 'crateBig', 'stallRed'];
  function course(B, z) {
    if (z === 'q') return; if (z === 'a') { B.scatter(['palm', 'palmShort', 'palmBend'], 8, { a: 27 }); B.scatter(['rowboat', 'canoe', 'tentSmall', 'rock', 'stallRed', 'stallGreen', 'rockTall'], 9, { a: 26 }); B.scatter('igloo', 0); return; }
    for (let k = 0; k < (z === 'w' || z === 'o' ? 1 : 2); k++) { const w = z === 'P' ? pick(['tent', 'marquee', 'stallGreen']) : snowy ? pick(['igloo', pick(HOUSES), 'snowmanBig']) : pick([pick(HOUSES), pick(HOUSES), 'silo', 'marquee', 'windmill']); for (let q = 0; q < 14; q++) { const x = rnd(-22, 22), y = rnd(-22, 22), t = TYPES[w], r = Math.max(t.dx, t.dz) / 2; if (!B.free(x, y, r, r, 0.6)) continue; B.build(w, x, y, int(0, 3) * Math.PI / 2); break; } }
    for (let k = 0; k < 3; k++) { const x = rnd(-24, 24), y = rnd(-24, 24); B.scatter(GROVE, 6, { x, z: y, a: 5.5, pad: 0.1 }); }
    B.scatter(GEAR, z === 'f' ? 12 : 16, { a: 27 }); crowd(B, 4);
    if (!snowy) for (let k = 0; k < 2; k++) { const x = rnd(-22, 14), y = rnd(-24, 24); for (let q = 0; q < 7; q++) if (B.free(x + q * 1.5, y, 0.6, 0.5, 0.05)) B.put(q % 3 ? 'bush' : 'bushBig', x + q * 1.5, y, R()); }
  }

  // ---------- roads ----------
  const c0 = (i) => -half + (i + 0.5) * PITCH, line = (i) => -half + i * PITCH;
  const wants = (a, b) => ROADY.has(a) || ROADY.has(b);
  const V = [], H = []; // V[i][j]: road along x = line(i) beside row j; H[i][j]: road along z = line(j) above column i
  for (let i = 0; i <= N; i++) { V.push([]); for (let j = 0; j < N; j++) V[i].push(i > 0 && i < N && wants(zone(i - 1, j), zone(i, j)) && !(zone(i - 1, j) === '~' && zone(i, j) === '~')); }
  for (let i = 0; i < N; i++) { H.push([]); for (let j = 0; j <= N; j++) H[i].push(j > 0 && j < N && wants(zone(i, j - 1), zone(i, j)) && zone(i, j - 1) !== '~'); }

  rect(-half - 400, -half - 400, half + 400, half + 400, look.ground);
  if (town.map[0].includes('~')) { const rows = town.map.filter((r) => /^~+$/.test(r)).length; rect(-half - 400, -half - 400, half + 400, line(rows) + 4, look.water); rect(-half - 400, line(rows) - 3, half + 400, line(rows) + 6, look.sand); }
  const spawns = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const z = zone(i, j), B = block(c0(i), c0(j)); if (z === '~' && !/^~+$/.test(town.map[j])) B.rect(-31, -31, 31, 31, look.water);
    ZONES[z](B, i, j); if (z !== '~') { if (!ROADY.has(z)) course(B, z); crumbs(B, z); } if (z === 'P' || (z === 'a' && spawns.length < 8)) spawns.push([c0(i), c0(j)]);
  }
  for (const [id, i, j, turn] of town.ships || []) add(id, -half + i * PITCH, -half + j * PITCH, turn ? Math.PI / 2 : 0);
  const W = ROAD_HALF + WALK_W;
  for (let i = 0; i <= N; i++) for (let j = 0; j < N; j++) if (V[i][j]) rect(line(i) - W, line(j) - W, line(i) + W, line(j + 1) + W, look.walk);
  for (let i = 0; i < N; i++) for (let j = 0; j <= N; j++) if (H[i][j]) rect(line(i) - W, line(j) - W, line(i + 1) + W, line(j) + W, look.walk);
  for (let i = 0; i <= N; i++) for (let j = 0; j < N; j++) if (V[i][j]) rect(line(i) - ROAD_HALF, line(j) - ROAD_HALF, line(i) + ROAD_HALF, line(j + 1) + ROAD_HALF, look.road);
  for (let i = 0; i < N; i++) for (let j = 0; j <= N; j++) if (H[i][j]) rect(line(i) - ROAD_HALF, line(j) - ROAD_HALF, line(i + 1) + ROAD_HALF, line(j) + ROAD_HALF, look.road);
  const dash = '#f6e3b4';
  for (let i = 0; i <= N; i++) for (let j = 0; j < N; j++) if (V[i][j]) for (let k = 0; k < 9; k++) rect(line(i) - 0.14, line(j) + 7.5 + k * 5.5, line(i) + 0.14, line(j) + 10.5 + k * 5.5, dash);
  for (let i = 0; i < N; i++) for (let j = 0; j <= N; j++) if (H[i][j]) for (let k = 0; k < 9; k++) rect(line(i) + 7.5 + k * 5.5, line(j) - 0.14, line(i) + 10.5 + k * 5.5, line(j) + 0.14, dash);
  const deg = (i, j) => [i > 0 && H[i - 1]?.[j], i < N && H[i]?.[j], j > 0 && V[i]?.[j - 1], j < N && V[i]?.[j]].map(Boolean); // west, east, north, south
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const d = deg(i, j); if (d.filter(Boolean).length < 3) continue; const x = line(i), z = line(j); for (let k = 0; k < 5; k++) { const o = -3.2 + k * 1.6; if (d[0]) rect(x - 6.2, z + o - 0.4, x - 4.6, z + o + 0.4, dash); if (d[1]) rect(x + 4.6, z + o - 0.4, x + 6.2, z + o + 0.4, dash); if (d[2]) rect(x + o - 0.4, z - 6.2, x + o + 0.4, z - 4.6, dash); if (d[3]) rect(x + o - 0.4, z + 4.6, x + o + 0.4, z + 6.2, dash); } }

  // Traffic: cars live on the road grid and pick a new street at each crossing.
  const edges = []; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const d = deg(i, j); if (d[1]) edges.push([i, j, 1, 0]); if (d[3]) edges.push([i, j, 0, 1]); }
  const roads = { N, line, deg, edges };
  const nCars = Math.min(46, Math.round(edges.length * 0.62));
  for (let k = 0; k < nCars; k++) { const [i, j, dx, dz] = pick(edges), back = R() < 0.5, t = rnd(0.15, 0.85), id = pick(R() < 0.8 ? CARS : ['police', 'ambulance', 'delivery', 'firetruck', 'garbage', 'flatbed', 'delivery']); const it = add(id, 0, 0, 0); it.drive = back ? { i: i + dx, j: j + dz, dx: -dx, dz: -dz, t, v: rnd(5, 9) } : { i, j, dx, dz, t, v: rnd(5, 9) }; cars.push(it); placeCar(it, roads); }
  
  let total = 0; for (const it of items) total += it.need * it.need;
  return { town, items, paint, roads, spawns, half, total, cars };
}

export function placeCar(it, roads) {
  const d = it.drive, x = roads.line(d.i) + d.dx * PITCH * d.t - d.dz * 2.1, z = roads.line(d.j) + d.dz * PITCH * d.t + d.dx * 2.1;
  it.x = x; it.z = z; it.ry = Math.atan2(d.dx, d.dz); const side = d.dx !== 0; const t = TYPES[it.type]; it.wx = (side ? t.dz : t.dx) / 2; it.wz = (side ? t.dx : t.dz) / 2;
}
