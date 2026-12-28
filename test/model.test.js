// Checks the plan model in Node, with no browser: node --test
const test = require('node:test'), assert = require('node:assert/strict'), M = require('../model.js');

// A small seeded generator, so that a failure can be repeated.
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, r = (a, b) => a + rnd() * (b - a), pick = a => a[rnd() * a.length | 0];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const inside = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [e, g] = poly[j]; if ((b > y) !== (g > y) && x < (e - a) * (y - b) / (g - b) + a) c = !c; } return c; };
/** True if world point P lies inside part b, by more than eps. */
const within = (b, P, eps) => { const q = P.map((v, i) => v - b.o[i]), l = dot(q, b.u), w = dot(q, b.v), t = dot(q, b.n); return t > eps && t < b.t - eps && l > eps && l < b.l - eps && w > eps && w < b.w - eps && inside(b.poly, l, w); };
const random = () => ({ ...M.DEF, mode: pick(['board', 'cabinet']), unit: pick(['in', 'mm']), style: pick(['front', 'open', 'door']), glue: pick([0, 1]), dfit: pick([0, 1]), trim: pick([0, 0.5]), fill: pick([0, 1]), bl: r(24, 144), bw: r(5, 20), bt: pick([0.25, 0.5, 0.75, 1, 1.5]), th: r(8, 35), shelf: pick([0, 1]), shelfZ: r(0, 8), lift0: r(0, 3), lip: r(0.4, 1.5), ovr: r(0, 2), hf: r(5, 14), s: r(12, 30),
  cw: r(10, 30), cd: r(8, 18), ch: r(6, 24), cth: r(5, 35), ct: pick([0.5, 0.75, 1]), back: pick(['inset', 'ply', 'open']), base: pick(['none', 'slab', 'feet', 'arch']), shelves: pick([0, 1, 2]), door: pick(['none', 'drop', 'single', 'double']), doorStyle: pick(['flat', 'frame']), lid: pick([0, 1]), comp: r(1.5, 5), os: r(0, 3), of: r(0, 2), clip: r(0.4, 1.5), lipEnd: pick(['square', 'clipped', 'rounded']), join: pick(['screws', 'pocket', 'dowel', 'dado']), win: pick(['none', 'star', 'circle', 'arch']), winS: r(2, 6), stock: pick(['full', 'half', 'quarter', 'board']), motif: pick(['none', 'star', 'crown']), motifAt: pick(['front', 'side']), text: pick(['', 'abc']) });

test('lengths parse in the forms people type', () => {
  for (const [s, u, v] of [['11 1/4', 'in', 11.25], ['11¼', 'in', 11.25], ["6'", 'in', 72], ['6 ft 2 in', 'in', 74], ['3/4"', 'in', 0.75], ['285', 'mm', 285 / 25.4], ['28.5cm', 'in', 28.5 / 2.54]]) assert.ok(Math.abs(M.parse(s, u) - v) < 1e-9, s);
  assert.ok(Number.isNaN(M.parse('abc', 'in')));
});

test('a plan that uses the whole board needs the fewest cuts and leaves no sliver', () => {
  for (const style of ['front', 'open', 'door']) for (const shelf of [0, 1]) for (let bl = 48; bl <= 144; bl += 1.5) {
    const d = M.build({ ...M.DEF, style, shelf, bl }); if (!d.ok) continue;
    assert.equal(d.cuts, { front: 3 + shelf, open: 4 + shelf, door: 6 }[style], `${style}, ${bl} in`);
    assert.equal(d.stocks[0].off.length, 0);
    assert.ok(bl - Math.max(...d.stocks[0].pieces.map(q => q.x + q.l)) <= 1 / 16 + 1e-6);
  }
});

test('random designs: pieces fit their stock without overlap, and solid parts do not collide', () => {
  let ok = 0;
  for (let i = 0; i < 1500; i++) {
    const p = random(), d = M.build(p), why = JSON.stringify(p);
    assert.ok(d.parts.every(q => [...q.o, ...q.u, ...q.v, q.l, q.w, ...q.poly.flat()].every(Number.isFinite)), why);
    if (!d.ok) continue; ok++;
    for (const s of d.stocks) for (const q of s.pieces) {
      assert.ok(q.x >= -1e-6 && q.y >= -1e-6 && q.x + q.l <= s.L + 0.02 && q.y + q.w <= s.W + 0.02, 'off the stock ' + why);
      for (const o of s.pieces) if (o !== q) assert.ok(!(q.x < o.x + o.l - 0.01 && o.x < q.x + q.l - 0.01 && q.y < o.y + o.w - 0.01 && o.y < q.y + q.w - 0.01), 'overlap ' + why);
    }
    for (const a of d.parts) for (let t = 0; t < 40; t++) {
      const l = r(0.02, a.l - 0.02), w = r(0.02, a.w - 0.02); if (!inside(a.poly, l, w)) continue;
      const P = M.at(a, l, w, r(0.02, a.t - 0.02));
      for (const b of d.parts) if (b !== a && within(b, P, 0.02)) assert.ok(p.mode === 'cabinet' && p.join === 'dado' && [a.key, b.key].includes('side'), `${a.key} meets ${b.key} ${why}`); // dadoes are let into the sides on purpose
    }
  }
  assert.ok(ok > 500, 'too few buildable designs to mean anything');
});

test('the one-board door swings down without touching the lip, top or bottom', () => {
  let n = 0;
  for (let i = 0; i < 400; i++) {
    const p = { ...M.DEF, style: 'door', bl: 120, bw: r(8, 16), bt: [0.5, 0.75, 1, 1.5][i % 4], th: r(8, 35), dfit: i % 2, hf: r(6, 14), lip: r(0.4, 2), unit: i % 3 ? 'in' : 'mm' }, d = M.build(p); if (!d.ok) continue; n++;
    const q = d.doors[0], h = q.hinge;
    for (let a = 0; a <= 1; a += 0.02) for (let s = 0; s < 30; s++) {
      const P = M.at(q, r(0.05, q.l - 0.05), s < 20 ? q.w - 0.001 : r(0, q.w), r(0, q.t)), y = P[1] - h.o[1], z = P[2] - h.o[2], t = h.a * a;
      const Q = [P[0], h.o[1] + y * Math.cos(t) - z * Math.sin(t), h.o[2] + y * Math.sin(t) + z * Math.cos(t)];
      for (const b of d.parts) if (b !== q && b.key !== 'side') assert.ok(!within(b, Q, 0.005), `${b.key} ${JSON.stringify(p)}`);
    }
  }
  assert.ok(n > 200);
});
