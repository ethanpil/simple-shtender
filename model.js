/* model.js: parameters in, a buildable stand out. No DOM here, so Node can test it.
   All lengths are inches. World frame: X right, Y up, Z toward the reader. Depth d = -Z, 0 at the front of the sides. */
const M = {};
{
const { tan, sin, cos, atan, PI, min, max, round, floor, abs } = Math;
const rad = d => d * PI / 180, deg = r => r * 180 / PI;

M.WOODS = {
  pine:   { n: 'Pine',                 a: '#deb67c', b: '#b98645', rho: 26, E: 1.2e6 },
  oak:    { n: 'White oak',            a: '#c8a06a', b: '#8f6a3a', rho: 46, E: 1.7e6 },
  walnut: { n: 'Walnut',               a: '#6b4a33', b: '#3b2618', rho: 38, E: 1.6e6, dark: 1 },
  cherry: { n: 'Cherry',               a: '#b06f45', b: '#7e4425', rho: 35, E: 1.4e6 },
  maple:  { n: 'Hard maple',           a: '#e6d0a8', b: '#c4a271', rho: 44, E: 1.8e6 },
  birch:  { n: 'Birch plywood',        a: '#e2cb9f', b: '#bf9d66', rho: 42, E: 1.3e6, ply: 1 },
  white:  { n: 'Plywood, painted white', a: '#efece4', b: '#d9d4c8', rho: 42, E: 1.3e6, ply: 1 },
  mahog:  { n: 'Plywood, mahogany stain', a: '#6a2a20', b: '#431510', rho: 42, E: 1.3e6, ply: 1, dark: 1 },
};
M.BOOKS = { siddur: ['Siddur', 8.5, 11], chumash: ['Chumash', 10, 14.5], gemara: ['Gemara', 12, 18], shas: ['Large Shas', 15, 21] };

M.DEF = {
  mode: 'board', unit: 'in', page: 'letter', wood: 'pine', kerf: 0.125, title: 'My shtender',
  // one board
  bl: 72, bw: 11.25, bt: 0.75, style: 'front', glue: 0, trim: 0, fill: 1, s: 20, th: 20, lift0: 0, lip: 0.75, ovr: 0, hf: 9, dfit: 1, shelf: 0, shelfZ: 0,
  // cabinet
  cw: 17, cd: 13, ch: 12, cth: 18, ct: 0.75, back: 'inset', base: 'slab', baseO: 0.5, shelves: 1, door: 'none', doorStyle: 'flat',
  lid: 0, comp: 2.5, os: 1.5, of: 0.75, clip: 0.75, lipEnd: 'clipped', edge: 'round', join: 'screws', win: 'none', winS: 3,
  stock: 'board', sw: 11.25, sl: 96,
  // ornament and book
  motif: 'none', motifAt: 'front', motifS: 4, text: '', textS: 0.7, book: 'gemara', bh: 12, bo: 18, showBook: 1,
};

/* ---------- lengths ---------- */
M.grid = p => p.unit === 'mm' ? 1 / 25.4 : 1 / 16;
M.fmt = (v, p, bare) => {
  if (p.unit === 'mm') return round(v * 25.4) + (bare ? '' : ' mm');
  const neg = v < 0 ? '-' : ''; let n = round(abs(v) * 16), w = floor(n / 16), f = n % 16, d = 16;
  while (f && f % 2 === 0) { f /= 2; d /= 2; }
  return neg + (f ? (w ? w + ' ' : '') + f + '/' + d : w) + (bare ? '' : '"');
};
/** "11 1/4", "11.25", "3/4", '6 ft', "285 mm", "28.5 cm": returns inches, or NaN. */
M.parse = (s, unit) => {
  s = String(s).trim().toLowerCase().replace(/[″”“]/g, '"').replace(/[′’]/g, "'").replace(',', '.')
    .replace(/[½¼¾⅛⅜⅝⅞]/g, c => ' ' + { '½': '1/2', '¼': '1/4', '¾': '3/4', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8' }[c]).trim();
  const num = t => { t = t.trim(); let m; if (!t) return 0;
    if (m = t.match(/^(?:(\d+)[\s-]+)?(\d+)\s*\/\s*(\d+)$/)) return +(m[1] || 0) + m[2] / m[3];
    return /^\d*\.?\d+$|^\d+\.$/.test(t) ? +t : NaN; };
  let m;
  if (m = s.match(/^(.*?)(mm|cm)$/)) return num(m[1]) / (m[2] === 'mm' ? 25.4 : 2.54);
  if (m = s.match(/^(.*?)(?:'|ft|feet|foot)\s*(.*?)(?:"|in|inches)?$/)) return num(m[1]) * 12 + num(m[2]);
  if (m = s.match(/^(.*?)(?:"|in|inches)$/)) return num(m[1]);
  return s ? num(s) / (unit === 'mm' ? 25.4 : 1) : NaN;
};

/* ---------- parts ---------- */
const P = (d, s, h) => [s, h, -d];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const RIGHT = [1, 0, 0], UP = [0, 1, 0], BACK = [0, 0, -1];
const rect = (l, w) => [[0, 0], [l, 0], [l, w], [0, w]];
/** A flat part: outline in (l along the grain, w across it), extruded by t along u x v from origin o. */
const part = (key, name, l, w, t, o, u, v, x = {}) => ({ key, name, l, w, t, o, u, v, n: cross(u, v), poly: rect(l, w), holes: [], pil: [], decals: [], ex: [0, 0, 0], ord: 3, ...x });
M.at = (p, l, w, t = 0) => [0, 1, 2].map(i => p.o[i] + p.u[i] * l + p.v[i] * w + p.n[i] * t);

const spaced = (a, b, gap) => { if (b - a < 0.5) return [(a + b) / 2]; const n = max(1, round((b - a) / gap)); return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n); };
const arc = (cx, cy, r, a0, a1, n = 16) => Array.from({ length: n + 1 }, (_, i) => { const a = rad(a0 + (a1 - a0) * i / n); return [cx + r * cos(a), cy + r * sin(a)]; });
M.arc = arc;

/** Ornaments as line work in a box one unit high, centred on 0,0. */
M.motif = k => {
  const tri = s => [90, 210, 330, 90].map(a => [0.5 * cos(rad(a)), s * 0.5 * sin(rad(a))]);
  if (k === 'star') return [tri(1), tri(-1)];
  if (k === 'luchot') return [-1, 1].map(s => { const c = s * 0.2; return [[c - 0.18, -0.5], [c + 0.18, -0.5], ...arc(c, 0.32, 0.18, 0, 180), [c - 0.18, -0.5]]; })
    .concat(...[-0.3, -0.15, 0, 0.15, 0.3].map(y => [[[-0.31, y], [-0.09, y]], [[0.09, y], [0.31, y]]]));
  if (k === 'pomegranate') return [arc(0, -0.13, 0.36, 112, 428, 40), [[-0.13, 0.205], [-0.2, 0.46], [-0.08, 0.34], [0, 0.5], [0.08, 0.34], [0.2, 0.46], [0.13, 0.205]],
    arc(0.14, -0.13, 0.36, 130, 230), arc(-0.14, -0.13, 0.36, -50, 50)];
  if (k === 'crown') return [[[-0.5, -0.4], [0.5, -0.4], [0.5, -0.24], [-0.5, -0.24], [-0.5, -0.4]],
    [[-0.5, -0.24], [-0.56, 0.2], [-0.28, -0.02], [0, 0.34], [0.28, -0.02], [0.56, 0.2], [0.5, -0.24]],
    ...[[-0.56, 0.27], [0, 0.42], [0.56, 0.27]].map(([x, y]) => arc(x, y, 0.07, 0, 360))];
  return [];
};
const windowPoly = (k, cx, cy, s) => { // cx along l (up), cy along w
  const pts = k === 'star' ? Array.from({ length: 12 }, (_, i) => { const r = i % 2 ? 0.2887 : 0.5, a = rad(i * 30); return [r * cos(a), r * sin(a)]; })
    : k === 'circle' ? arc(0, 0, 0.5, 0, 348.75, 31)
    : [[-0.5, -0.3], [0.2, -0.3], ...arc(0.2, 0, 0.3, -90, 90, 14).slice(1), [-0.5, 0.3]];
  return pts.map(([a, b]) => [cx + a * s, cy + b * s]);
};

const screwFor = t => t < 0.45 ? null : t < 0.6 ? '#6 x 1 1/4"' : t < 0.9 ? '#8 x 1 3/4"' : t < 1.2 ? '#8 x 2"' : '#10 x 3"';
const letters = parts => { const seen = {}; let i = 0; for (const p of parts) p.id = seen[p.key] ??= String.fromCharCode(65 + i++); return parts; };

/* ---------- one board ---------- */
function board(p) {
  const g = M.grid(p), snap = v => round(v / g) * g, down = v => floor(v / g + 1e-6) * g, k = p.kerf, T = p.bt, msgs = [];
  const err = t => msgs.push({ lvl: 'err', t }), warn = t => msgs.push({ lvl: 'warn', t }), f = v => M.fmt(v, p);
  const W = p.glue ? down(2 * p.bw - 0.125) : p.bw, L = (p.glue ? (p.bl - k) / 2 : p.bl), usable = L - (p.trim ? p.trim + k : 0);
  let c = cos(rad(p.th));
  const front = p.style === 'front', door = p.style === 'door', shelf = p.shelf || door, lipW = front ? 0 : snap(T + p.lip);
  // Drop-down door: door and lip are ripped from one piece, so the tallest door is the board's width less the lip.
  // The lip hangs a little below the front of the sides, and the door must swing out under it.
  const dg = p.unit === 'mm' ? 2 / 25.4 : 1 / 16, over = T + 2 * dg + T * sin(rad(p.th)), hdMax = down(W - lipW - k), hfMax = Math.ceil((hdMax + over) / g - 1e-6) * g;
  let hf = front ? snap(p.lift0 + W - T / c - p.lip) : door ? (p.dfit ? hfMax : min(snap(p.hf), hfMax)) : snap(p.hf), hd = door ? (hf === hfMax ? hdMax : down(hf - over)) : 0;
  let hb = snap(hf + W * tan(rad(p.th))), th, sn, kx, pair; const shape = () => { th = atan((hb - hf) / W); c = cos(th); sn = sin(th); kx = k / c; pair = hf + hb + kx; }; shape();
  const o = front ? p.ovr : 0;
  const adds = [0, 2 * o, ...(shelf ? [-2 * T] : []), ...(door ? [-2 * T - 2 * dg] : [])], m = adds.length, addSum = adds.reduce((a, b) => a + b, 0); // each piece's length beyond the stand's width
  const Smax = down((usable - pair - k * m - addSum) / m);
  const S = p.fill ? Smax : snap(min(p.s, max(Smax, 0)));
  if (!p.fill && p.s > Smax + 1e-6 && Smax >= 8) warn(`The board allows a width of ${f(Smax)} at most, so the plan uses that instead of ${f(p.s)}.`);
  const need = sw => (pair + k * m + sw * m + addSum + (p.trim ? p.trim + k : 0)) * (p.glue ? 2 : 1) + (p.glue ? k : 0);
  if (p.fill && S >= 8) { // rounding leaves a sliver of a few 1/16": give it to the sides rather than spend a cut on it
    const n = floor((usable - pair - k * m - addSum - S * m) / g + 1e-6), a = front || (door && p.dfit) ? floor(n / 2) : 0; if (n > 0 && n < 8) { hf += a * g; hb += (n - a) * g; shape(); } }
  const ok = S >= 8 && hf >= 3;
  if (hf < 3) err(`The sides come out only ${f(hf)} high at the front. Use a wider board or raise the front.`);
  else if (!ok) err(`This board is too short for this design. It needs about ${f(need(12))} of length for a ${f(12)} wide stand.`);
  if (door && hd < 3) err(`The door comes out only ${f(max(0, hd))} high. Raise the front or use a wider board.`);
  if (door && !p.dfit && p.hf > hfMax + 1e-6) msgs.push({ lvl: 'note', t: `The front can be ${f(hfMax)} high at most, because the door comes out of the board's width.` });
  const Sx = max(S, 8), parts = [], shelfZ = door ? 0 : min(p.shelfZ, hf - T - 1);
  const sidePil = shelf ? spaced(1.5, W - 1.5, 4).map(w => [shelfZ + T / 2, w]) : [];
  const poly = [[0, 0], [hf, 0], [hb, W], [0, W]];
  const sx = [-Sx / 2 + T, Sx / 2];
  sx.forEach((x, i) => parts.push(part('side', 'Side', hb, W, T, P(0, x, 0), UP, BACK, { poly, pil: sidePil, ex: [i ? 5 : -5, 0, 0], ord: 1, side: i ? 'R' : 'L', trap: [hf, hb] })));
  const slope = q => P(q * c, 0, hf + q * sn), sv = [0, sn, -c], nv = [0, c, sn];
  const at = (q, s, u, v) => { const a = slope(q); a[0] = s; return a; };
  let lipE, topStart, bh = 0;
  if (front) {
    lipE = p.lift0 + W - hf - T / c; topStart = T * tan(th);
    parts.push(part('front', 'Front board and book lip', Sx, W, T, P(0, -Sx / 2, p.lift0), RIGHT, UP, { ex: [0, 0, 7], ord: 5, face: 1,
      pil: spaced(max(1, 0.8 - p.lift0), hf - p.lift0 - 1, 4).flatMap(w => [[T / 2, w], [Sx - T / 2, w]]) }));
  } else if (door) {
    lipE = lipW - T; topStart = 0; bh = min(W, down(hb));
    parts.push(part('back', 'Back', Sx, bh, T, P(W + T, -Sx / 2, 0), RIGHT, UP, { ex: [0, 0, -7], ord: 0, pil: [...spaced(1.5, bh - 1, 4).flatMap(w => [[T / 2, w], [Sx - T / 2, w]]), ...spaced(T + 1.5, Sx - T - 1.5, 6).map(l => [l, T / 2])] }));
    const dl = Sx - 2 * T - 2 * dg;
    parts.push(part('lip', 'Book lip', dl, lipW, T, at(0, -dl / 2), RIGHT, nv, { ex: [0, 5, 6], ord: 6, face: 1, pil: spaced(1.5, dl - 1.5, 6).map(l => [l, T / 2]) }));
  } else {
    lipE = lipW - T; topStart = T; bh = down(W - lipW - k);
    if (bh > hb) err('The back board is taller than the sides. Raise the front height or the angle.');
    parts.push(part('back', 'Back', Sx, bh, T, P(W + T, -Sx / 2, 0), RIGHT, UP, { ex: [0, 0, -7], ord: 0, pil: spaced(1, bh - 1, 4).flatMap(w => [[T / 2, w], [Sx - T / 2, w]]) }));
    parts.push(part('lip', 'Book lip', Sx, lipW, T, at(T, -Sx / 2), RIGHT, nv, { ex: [0, 3, 6], ord: 6, face: 1, pil: spaced(1.5, Sx - 1.5, 6).map(l => [l, T / 2]) }));
  }
  const St = Sx + 2 * o;
  const lastPil = min(W - 0.75, W / c - topStart - 0.75);
  parts.push(part('top', 'Reading surface', St, W, T, at(topStart, -St / 2), RIGHT, sv, { ex: [0, 7, 0], ord: 4,
    pil: spaced(1, lastPil, 4).flatMap(w => [[o + T / 2, w], [St - o - T / 2, w]]) }));
  if (shelf) parts.push(part('shelf', shelfZ ? 'Shelf' : 'Bottom', Sx - 2 * T, W, T, P(0, -Sx / 2 + T, shelfZ), RIGHT, BACK, { ex: [0, -4, 0], ord: 2 }));
  const extra = [], doors = [];
  if (door) {
    const dl = Sx - 2 * T - 2 * dg, zd = T + dg, hinge = { o: P(0, 0, zd), axis: [1, 0, 0], a: rad(90), key: 'door' }, q = part('door', 'Drop-down door', dl, max(hd, 1), T, P(T, -dl / 2, zd), RIGHT, UP, { ex: [0, 0, 11], ord: 5, hinge, face: 1 });
    parts.push(q); doors.push(q); extra.push({ k: 'knob', at: P(-0.45, 0, zd + hd - 1), hinge });
    [-0.3, 0.3].forEach(t => extra.push({ k: 'barrel', at: P(-0.08, dl * t, zd), ax: 'x' }));
  }
  letters(parts);
  const by = key => parts.find(q => q.key === key);

  // cutting layout: the two sides share one angled cut, everything else is a square crosscut
  let x = 0, n = 0; const pieces = [], cuts = [], seq = [];
  const cutAt = (a, b, kind, say) => { cuts.push({ x1: a, y1: 0, x2: b, y2: W, n: ++n, kind }); seq.push({ n, kind, say }); };
  if (p.glue) { n++; seq.push({ n, kind: 'cross', say: `Cut the board in half at ${f((p.bl - k) / 2)}, then edge-glue the halves into a panel ${f(W)} wide.` }); }
  if (p.trim) { cutAt(p.trim + k / 2, p.trim + k / 2, 'cross', `Trim ${f(p.trim)} off the end to get a square, clean edge.`); x = p.trim + k; }
  // every following piece is one crosscut; its strips are then ripped apart, y measured from the near edge
  const one = q => ({ l: q.l, say: `part ${q.id}`, strips: [{ q, y: 0 }], rips: [] }), lipP = by('lip');
  const withLip = q => ({ l: q.l, say: `part ${q.id} and ${lipP.id} together`, strips: [{ q, y: 0 }, { q: lipP, y: W - lipW }], rips: [{ y: W - lipW - k / 2, say: `Rip that piece along its length to free the ${f(lipW)} lip (part ${lipP.id}).` }] });
  const list = [front ? one(by('front')) : door ? one(by('back')) : withLip(by('back'))];
  if (door && bh < W - 0.02) list[0].rips.push({ y: bh + k / 2, say: `Rip part ${by('back').id} to ${f(bh)} wide.` });
  if (shelf) list.push(one(by('shelf')));
  if (door) { const x = withLip(by('door')); if (hd < hdMax - 0.02) x.rips.push({ y: hd + k / 2, say: `Rip part ${by('door').id} to ${f(hd)} wide.` }); list.push(x); }
  list.push(one(by('top'))); // last, so that a hair of extra length at the board's end does no harm
  pieces.push({ x, y: 0, l: pair, w: W, ids: 'A', polys: [{ pts: poly.map(([a, b]) => [x + a, b]), t: 'A' }, { pts: poly.map(([a, b]) => [x + pair - a, W - b]), t: 'A' }], pair: [hf, hb] });
  const angCut = () => cutAt(x + hf + kx / 2, x + hb + kx / 2, 'angle', `Cut the angle between the two sides (${deg(th).toFixed(1)}\u00b0): mark ${f(hf)} on one edge and ${f(hb)} on the other. One cut shapes both sides.`);
  const x0 = x; x += pair;
  const off = L - x - list.reduce((a, q) => a + k + q.l, 0) - k;
  const last = off > g + 1e-6;
  // separate the pair from the board first, so that the angled cut is made on a short, handy piece
  cutAt(x + k / 2, x + k / 2, 'cross', `Cut off ${f(pair)}: both sides in one piece.`);
  { const keep = x; x = x0; angCut(); x = keep; }
  list.forEach((q, i) => {
    x += k;
    q.strips.forEach(({ q: a, y }) => pieces.push({ x, y, l: a.l, w: a.w, polys: [{ pts: rect(a.l, a.w).map(([l, w]) => [x + l, y + w]), t: a.id }] }));
    const xs = x; x += q.l;
    if (i < list.length - 1 || last) cutAt(x + k / 2, x + k / 2, 'cross', `Cut ${f(q.l)}: ${q.say}.`);
    q.rips.forEach((r, j) => { cuts.push({ x1: xs, y1: r.y, x2: x, y2: r.y, n: ++n, kind: 'rip', tag: 0.14 + 0.2 * j }); seq.push({ n, kind: 'rip', say: r.say }); });
  });
  if (!last && ok) seq.push({ kind: 'done', say: `What is left is part ${by('top').id}, ${f(by('top').l)} long. Sand its end smooth.` });
  const offRect = last && ok ? [{ x: x + k, y: 0, l: L - x - k, w: W }] : [];
  const used = parts.reduce((a, q) => a + (q.trap ? (hf + hb) / 2 * W : q.l * q.w), 0);
  const stocks = [{ L, W, t: T, name: p.glue ? `Glued panel, ${f(L)} x ${f(W)} x ${f(T)}` : `Board, ${f(L)} x ${f(W)} x ${f(T)}`, pieces, cuts, off: offRect, trim: p.trim ? { x: 0, y: 0, l: p.trim, w: W } : null }];

  const d = { p, parts, stocks, seq, msgs, S: Sx, D: W, T, hf, hb, th, lipE, topStart, topT: T, ok, cuts: n, extra, doors, hd, bh, shelfAt: shelfZ,
    H0: hf, frontH: front ? p.lift0 + W : hf, slopeUse: W, waste: 1 - used / (L * W), offcut: last ? L - x - k : 0, need, screw: screwFor(T), mats: [{ t: T, bf: p.bl * p.bw * T / 144 }] };
  const gap = W / c - topStart - W;
  d.topGap = gap;
  if (W < 9) warn(p.bw * 2 - 0.125 >= 9 && !p.glue ? `A stand ${f(W)} deep is shallow for a sefer and tips easily. Turn on "Glue two halves side by side" to double the depth.` : `A stand ${f(W)} deep is shallow for a sefer and tips easily.`);
  if (p.glue && W > 16) warn(`Gluing the board makes the stand ${f(W)} deep. This board is probably wide enough without it.`);
  if (front && lipE < 0.35) warn(`The lip stands only ${f(lipE)} above the reading surface.`);
  if (ok && S > 28) warn(`Using the whole board makes the stand ${f(S)} wide. Turn off "Use the whole board" to choose a width and keep the rest.`);
  if (gap > (door ? 1 : 0.6)) warn(`The reading surface stops ${f(gap)} short of the back edge of the sides. A lower angle closes the gap.`);
  if (door && ok && hb - bh > 0.5) { const hc = down(W - W * tan(rad(p.th))); msgs.push({ lvl: 'note', t: `The back is as tall as the board is wide, which leaves a ${f(hb - bh)} slot open above it.${hc - over >= 3 ? ` To close the slot, turn off the tallest door and set the front to ${f(hc)}.` : ''}` }); }
  if (door && ok && S < 15) { const L2 = [72, 96, 120, 144].find(l => l > p.bl + 1 && board0(p, l) >= 15); if (L2) msgs.push({ lvl: 'note', t: `The door and bottom use up length. A board ${f(L2)} long would make this stand ${f(board0(p, L2))} wide.` }); }
  return finish(d);
}
const board0 = (p, bl) => board({ ...p, bl, fill: 1 }).S;

/* ---------- cabinet ---------- */
function cabinet(p) {
  const g = M.grid(p), snap = v => round(v / g) * g, down = v => floor(v / g + 1e-6) * g, T = p.ct, k = p.kerf, msgs = [];
  const err = t => msgs.push({ lvl: 'err', t }), warn = t => msgs.push({ lvl: 'warn', t }), f = v => M.fmt(v, p);
  const S = p.cw, D = p.cd, Wi = S - 2 * T;
  let back = p.back; if (p.lid && back !== 'inset') { back = 'inset'; warn('A lift-up top hinges on the back, so the plan uses a solid back.'); }
  const z0 = p.base === 'slab' ? T : p.base === 'feet' ? 1.5 : 0, raise = p.base === 'arch' ? 2 : 0;
  const sf = snap(p.ch - z0), sb = snap(sf + D * tan(rad(p.cth))), th = atan((sb - sf) / D), c = cos(th), sn = sin(th);
  const bi = back === 'inset' ? T : 0, bo = back === 'ply' ? 0.25 : 0, dd = p.join === 'dado' ? 0.25 : 0;
  const door = p.door !== 'none', gap = p.unit === 'mm' ? 2 / 25.4 : 1 / 16;
  const railNeed = Math.ceil(((p.of + T) * sn + 0.125) / g) * g;
  const rh = p.lid ? snap(p.comp + T) : max(1.5, railNeed), H = z0 + sf;
  const zFloor = p.base === 'slab' ? z0 : z0 + raise + T, zRail = H - rh, Ho = zRail - zFloor;
  if (Ho < 3) err(`Only ${f(max(0, Ho))} is left for the main opening. Raise the front height${p.lid ? ' or make the top compartment shallower' : ''}.`);
  if (Wi < 6) err('The case is too narrow to build.');
  const parts = [];
  let poly = [[0, 0], [sf, 0], [sb, D], [0, D]];
  if (p.base === 'arch') { const a = 1.75, r = 1.25; const pts = Array.from({ length: 21 }, (_, i) => { const t = i / 20; return [r * sin(PI * t) ** 0.55, D - a - (D - 2 * a) * t]; }); poly = [[0, 0], [sf, 0], [sb, D], [0, D], ...pts]; }
  const holes = [];
  if (p.win !== 'none') { const cy = D / 2, cx = raise + (sf - raise) * 0.55, s = min(p.winS, D - 4, (sf - raise) - 3.5); if (s > 1) holes.push(windowPoly(p.win, cx, cy, s)); }
  const zb = z0 + raise;
  const sidePil = [];
  if (p.join === 'screws') {
    if (p.base !== 'slab') spaced(1.5, D - bi - 1.5, 4).forEach(w => sidePil.push([raise + T / 2, w]));
    if (bi) spaced(raise + 2, sb - 2, 5).forEach(l => sidePil.push([l, D - T / 2]));
    sidePil.push([sf - rh / 2, T / 2]);
    if (p.lid) spaced(2.5, D - bi - 1.5, 4).forEach(w => sidePil.push([sf - p.comp - T / 2, w]));
  }
  [-S / 2 + T, S / 2].forEach((x, i) => parts.push(part('side', 'Side', sb, D, T, P(0, x, z0), UP, BACK, { poly, holes, pil: sidePil, ex: [i ? 6 : -6, 0, 0], ord: 1, side: i ? 'R' : 'L', trap: [sf, sb] })));
  if (p.base === 'slab') parts.push(part('base', 'Base', S + 2 * p.baseO, D + bo + p.baseO, T, P(-p.baseO, -S / 2 - p.baseO, 0), RIGHT, BACK, { ex: [0, -5, 0], ord: 1.5,
    pil: p.join === 'screws' ? spaced(1.5, D - 1.5, 4).flatMap(w => [[p.baseO + T / 2, w + p.baseO], [S + p.baseO - T / 2, w + p.baseO]]) : [] }));
  else parts.push(part('bottom', 'Bottom', Wi + 2 * dd, D - bi, T, P(0, -Wi / 2 - dd, z0 + raise), RIGHT, BACK, { ex: [0, -5, 0], ord: 2 }));
  if (back === 'inset') parts.push(part('back', 'Back', Wi, down(sf + (D - T) * tan(th) - raise), T, P(D, -Wi / 2, zb), RIGHT, UP, { ex: [0, 0, -7], ord: 0 }));
  if (back === 'ply') parts.push(part('back', 'Back, thin plywood', S, sb - raise, 0.25, P(D + 0.25, -S / 2, zb), RIGHT, UP, { ex: [0, 0, -7], ord: 0, thin: 1 }));
  parts.push(part('rail', p.lid ? 'Front rail and compartment front' : 'Front rail', Wi, rh, T, P(T, -Wi / 2, zRail), RIGHT, UP, { ex: [0, 0, 5], ord: 5 }));
  if (p.lid) parts.push(part('comp', 'Compartment floor', Wi + 2 * dd, D - T - bi, T, P(T, -Wi / 2 - dd, H - p.comp - T), RIGHT, BACK, { ex: [0, 2.5, 0], ord: 2 }));
  const ns = Ho > 3 ? min(p.shelves, floor((Ho - 2) / (T + 2.5))) : 0;
  if (ns < p.shelves) warn(`There is room for ${ns || 'no'} ${ns === 1 ? 'shelf' : 'shelves'} at this height.`);
  const shelfZ = []; for (let i = 0; i < ns; i++) { const z = zFloor + (Ho - ns * T) / (ns + 1) * (i + 1) + T * i; shelfZ.push(z);
    parts.push(part('shelf', 'Shelf, on pins', Wi - 0.125, down(D - bi - (door ? T + 0.125 : 0.25)), T, P(door ? T + 0.125 : 0.25, -Wi / 2 + 0.0625, z), RIGHT, BACK, { ex: [0, 0, 3 + 1.5 * i], ord: 2 })); }
  // top and lip
  const St = S + 2 * p.os, tw = snap((D + bo) / c + p.of), sv = [0, sn, -c], nv = [0, c, sn], at = (q, s) => { const a = P(q * c, s, H + q * sn); return a; };
  const lw = snap(T + p.clip), lipE = lw - T, e = min(lw * 0.6, 1);
  const lipPoly = p.lipEnd === 'clipped' ? [[0, 0], [St, 0], [St, lw - e], [St - e, lw], [e, lw], [0, lw - e]]
    : p.lipEnd === 'rounded' ? [[0, 0], [St, 0], ...arc(St - e, lw - e, e, 0, 90, 8), ...arc(e, lw - e, e, 90, 180, 8)] : rect(St, lw);
  const hinge = p.lid ? { o: P(D + bo, 0, z0 + sb), axis: [1, 0, 0], a: -rad(68), key: 'lid' } : null;
  parts.push(part('top', p.lid ? 'Lift-up reading surface' : 'Reading surface', St, tw, T, at(-p.of, -St / 2), RIGHT, sv, { ex: [0, 7, 0], ord: 4, edge: p.edge, hinge,
    pil: p.join === 'screws' && !p.lid ? spaced(p.of + 1, tw - 1.5, 4).flatMap(w => [[p.os + T / 2, w], [St - p.os - T / 2, w]]) : [] }));
  parts.push(part('lip', 'Book lip', St, lw, T, at(-p.of, -St / 2), RIGHT, nv, { poly: lipPoly, ex: [0, 5, 6], ord: 6, edge: p.edge, face: 1, hinge, pil: p.join === 'screws' ? spaced(2, St - 2, 6).map(l => [l, T / 2]) : [] }));
  // doors
  const extra = []; const doors = [];
  if (door && Ho >= 3) {
    const nd = p.door === 'double' ? 2 : 1, dw = down((Wi - gap * (nd + 1)) / nd), dh = down(Ho - 2 * gap), zd = zFloor + (Ho - dh) / 2, m = (Wi - nd * dw) / (nd + 1);
    for (let i = 0; i < nd; i++) {
      const x = -Wi / 2 + m + i * (dw + m);
      const hg = p.door === 'drop' ? { o: P(0, 0, zd), axis: [1, 0, 0], a: rad(90), key: 'door' }
        : i === 0 ? { o: P(0, x, 0), axis: [0, 1, 0], a: -rad(108), key: 'door' } : { o: P(0, x + dw, 0), axis: [0, 1, 0], a: rad(108), key: 'door' };
      const dr = part('door', p.door === 'drop' ? 'Drop-down door' : 'Door', dw, dh, T, P(T, x, zd), RIGHT, UP, { ex: [0, 0, 11], ord: 5, hinge: hg, face: 1 });
      parts.push(dr); doors.push(dr);
      if (p.doorStyle === 'frame') { const s = min(1.5, dw / 5, dh / 5);
        for (const q of [0, 1]) parts.push(part('stile', 'Door frame strip, upright', dh, s, 0.25, P(0, x + s + q * (dw - s), zd), UP, [-1, 0, 0], { ex: [0, 0, 13], ord: 5.5, hinge: hg, thin: 1, face: 0 }));
        for (const q of [0, 1]) parts.push(part('strip', 'Door frame strip, crosswise', dw - 2 * s, s, 0.25, P(0, x + s, zd + q * (dh - s)), RIGHT, UP, { ex: [0, 0, 13], ord: 5.5, hinge: hg, thin: 1 })); }
      const pf = p.doorStyle === 'frame' ? 0.25 : 0, kx = p.door === 'drop' ? x + dw / 2 : i === 0 ? x + dw - 1 : x + 1, ky = p.door === 'drop' ? zd + dh - 1 : zd + dh * 0.62;
      extra.push({ k: 'knob', at: P(-pf - 0.45, kx, ky), hinge: hg });
      const hp = p.door === 'drop' ? [0.2, 0.8].map(t => [x + dw * t, zd, 'x']) : [0.18, 0.82].map(t => [i === 0 ? x : x + dw, zd + dh * t, 'y']);
      hp.forEach(([a, b, ax]) => extra.push({ k: 'barrel', at: P(-0.08, a, b), ax }));
    }
  }
  if (p.lid) { [-0.3, 0.3].forEach(t => extra.push({ k: 'barrel', at: P(D + bo + 0.1, S * t, z0 + sb), ax: 'x' })); }
  if (p.base === 'feet') [[1, -1], [1, 1], [-1, -1], [-1, 1]].forEach(([a, b]) => extra.push({ k: 'foot', at: P(a > 0 ? 1.4 : D - 1.4, b * (S / 2 - 1.4), 0.75) }));
  letters(parts);

  // blanks: the side pair nests head to tail; wide parts are glued from staves when the stock is a board
  const SHEETS = { full: [96, 48], half: [48, 48], quarter: [48, 24], board: [p.sl, p.sw] }, [sl, sw] = SHEETS[p.stock], isB = p.stock === 'board';
  const kx = k / c, pair = sf + sb + kx, blanks = [], glue = [];
  const add = (q, l, w, polys, mk) => { const n = isB && !q.thin && w > sw + 1e-6 ? Math.ceil((w + 0.25) / sw) : 1;
    if (n > 1) { glue.push({ id: q.id, n, l, w }); const ww = Math.ceil((w + 0.125 * (n - 1)) / n / g) * g; for (let i = 0; i < n; i++) blanks.push({ l, w: ww, thin: 0, mk: () => [{ pts: rect(l, ww), t: q.id + (i + 1) }], stave: 1 }); }
    else blanks.push({ l, w, thin: q.thin, mk: () => polys, ang: mk, holes: mk ? q.holes : [] }); };
  const side = parts[0], flip = (a) => a.map(([l, w]) => [pair - l, D - w]);
  if (pair <= sl) add(side, pair, D, [{ pts: side.poly, t: 'A', holes: side.holes }, { pts: flip(side.poly), t: 'A', holes: side.holes.map(flip) }], [sf + kx / 2, sb + kx / 2]);
  else for (let i = 0; i < 2; i++) add(side, sb, D, [{ pts: side.poly, t: 'A', holes: side.holes }], [sf, sb]);
  parts.slice(2).forEach(q => add(q, q.l, q.w, [{ pts: q.poly, t: q.id }]));
  const stocks = [], bad = [];
  for (const thin of [0, 1]) {
    const list = blanks.filter(b => !!b.thin === !!thin).sort((a, b) => b.w - a.w || b.l - a.l); if (!list.length) continue;
    const [L, W] = thin ? (list.some(b => b.l > 24 || b.w > 24) ? [48, 48] : list.some(b => b.w > 12) ? [24, 24] : [24, 12]) : [sl, sw], open = [];
    for (const b of list) {
      if (b.l > L + 1e-6 || b.w > W + 1e-6) { bad.push(b); continue; }
      let best = null;
      for (const st of open) for (const r of st.rows) if (b.w <= r.w + 1e-6 && r.x + b.l <= L + 1e-6 && (!best || r.w - b.w < best.w - b.w)) best = r;
      if (!best) { let st = open.find(s => s.y + b.w <= W + 1e-6); if (!st) open.push(st = { rows: [], y: 0 }); best = { y: st.y, w: b.w, x: 0, it: [] }; st.rows.push(best); st.y += b.w + k; }
      best.it.push({ b, x: best.x }); best.x += b.l + k;
    }
    open.forEach((st, i) => {
      const s = { L, W, t: thin ? 0.25 : T, pieces: [], cuts: [], off: [], name: `${thin ? 'Thin plywood' : isB ? 'Board' : 'Sheet'} ${open.length > 1 ? i + 1 : ''}`.trim() + `, ${f(L)} x ${f(W)} x ${f(thin ? 0.25 : T)}` };
      st.rows.forEach(r => { if (r.y + r.w < W - 0.02) s.cuts.push({ x1: 0, y1: r.y + r.w + k / 2, x2: L, y2: r.y + r.w + k / 2, kind: 'rip' }); });
      st.rows.forEach(r => { r.it.forEach(({ b, x }) => {
        const y = r.y, mv = a => a.map(([l, w]) => [x + l, y + w]);
        s.pieces.push({ x, y, l: b.l, w: b.w, polys: b.mk().map(q => ({ pts: mv(q.pts), t: q.t, holes: (q.holes || []).map(mv) })) });
        if (x + b.l < L - 0.02) s.cuts.push({ x1: x + b.l + k / 2, y1: r.y, x2: x + b.l + k / 2, y2: r.y + r.w, kind: 'cross' });
        if (b.w < r.w - 0.02) s.cuts.push({ x1: x, y1: y + b.w + k / 2, x2: x + b.l, y2: y + b.w + k / 2, kind: 'rip' });
        if (b.ang) s.cuts.push({ x1: x + b.ang[0], y1: y, x2: x + b.ang[1], y2: y + b.w, kind: 'angle' });
      }); if (L - r.x > 1) s.off.push({ x: r.x, y: r.y, l: L - r.x, w: r.w }); });
      if (W - st.y > 1) s.off.push({ x: 0, y: st.y, l: L, w: W - st.y });
      stocks.push(s);
    });
  }
  let n = 0; stocks.forEach(s => s.cuts.forEach(q => q.n = ++n));
  if (bad.length) err(`${bad.length} ${bad.length === 1 ? 'part is' : 'parts are'} bigger than the stock you chose. Pick a larger sheet or a longer board.`);
  const area = stocks.reduce((a, s) => a + s.L * s.W, 0), used = stocks.reduce((a, s) => a + s.pieces.reduce((b, q) => b + q.l * q.w, 0), 0);
  const d = { p, parts, stocks, seq: [], msgs, S, D, T, hf: sf, hb: sb, th, lipE, topStart: -p.of, topT: T, ok: !msgs.some(m => m.lvl === 'err'), cuts: n, extra, doors, glue, back,
    H0: H, z0, raise, zFloor, zRail, Ho, shelfZ, frontH: H, slopeUse: tw, waste: area ? 1 - used / area : 0, screw: screwFor(T), ns, rh, sheetN: stocks.filter(s => s.t === T).length,
    mats: [{ t: T, bf: stocks.filter(s => s.t === T).reduce((a, s) => a + s.L * s.W * T / 144, 0) }] };
  d.sideSolo = pair > sl; d.sideGlue = glue.some(q => q.id === 'A');
  if (p.of + T > 3) warn('The lip hangs far in front of the base. Leaning on it could tip the stand.');
  if (isB && !M.WOODS[p.wood].ply && glue.length) d.solidGlue = 1;
  if (!isB && !M.WOODS[p.wood].ply) msgs.push({ lvl: 'note', t: `${M.WOODS[p.wood].n} in sheet form means veneered plywood or a glued panel. To use solid boards, set the stock to "Boards".` });
  return finish(d);
}

function finish(d) {
  d.ok = d.ok && !d.msgs.some(m => m.lvl === 'err');
  const p = d.p, w = M.WOODS[p.wood], f = v => M.fmt(v, p);
  const vol = q => { let a = 0; q.poly.forEach(([x, y], i) => { const [X, Y] = q.poly[(i + 1) % q.poly.length]; a += x * Y - X * y; }); return abs(a) / 2 * q.t; };
  d.weight = d.parts.reduce((a, q) => a + vol(q), 0) / 1728 * w.rho;
  // sag of the reading surface between the sides: 40 lb spread over it, simply supported
  const top = d.parts.find(q => q.key === 'top'), span = d.S - 2 * d.T, I = top.w * d.topT ** 3 / 12; d.sag = 5 * 40 * span ** 3 / (384 * w.E * I);
  if (d.ok && d.sag > span / 240) d.msgs.push({ lvl: 'warn', t: `The reading surface could sag about ${f(max(d.sag, 1 / 16))} if you lean on it. Use thicker wood or a narrower stand.` });
  d.top = top; d.angle = deg(d.th);
  if (d.ok && p.bo - top.l > 3) d.msgs.push({ lvl: 'note', t: `Your open sefer is ${f(p.bo)} wide, so it hangs over by ${f((p.bo - top.l) / 2)} on each side.` });
  if (d.ok && p.bh - top.w > 2.5) d.msgs.push({ lvl: 'note', t: `Your sefer is ${f(p.bh - top.w)} taller than the reading surface.` });
  const pts = d.parts.flatMap(q => q.poly.flatMap(([a, b]) => [M.at(q, a, b), M.at(q, a, b, q.t)]));
  d.box = [0, 1, 2].map(i => [min(...pts.map(q => q[i])), max(...pts.map(q => q[i]))]);
  // ornament
  if (p.motif !== 'none') {
    const L0 = [];
    const fronts = p.motifAt === 'front' ? (d.doors.length ? d.doors : d.parts.filter(q => q.key === 'front')) : [];
    if (fronts.length) fronts.forEach(q => { const lipKeep = q.key === 'front' ? d.lipE + d.T + 0.5 : 0, s = min(p.motifS, q.w - lipKeep - 1.5, (q.l - 2 * d.T) / 1.2 - 0.5); L0.push([q, { k: 'motif', m: p.motif, cl: q.l / 2, cw: q.key === 'front' ? (q.w - lipKeep) / 2 - (p.text ? 0.4 : 0) : q.w / 2, s: p.text && q.key === 'front' ? min(s, q.w - lipKeep - p.textS * 2.4 - 1) : s, ax: [1, 0], ay: [0, 1], face: 1 }]); });
    else {
      if (p.motifAt === 'front') d.msgs.push({ lvl: 'note', t: 'An open front has no surface for the motif, so it goes on both sides. Add a door to move it to the front.' });
      if (d.parts[0].holes.length) d.msgs.push({ lvl: 'note', t: 'The sides already have a window, so the motif is left out.' });
      else d.parts.slice(0, 2).forEach((q, i) => L0.push([q, { k: 'motif', m: p.motif, cl: (d.raise || 0) + (d.hf - (d.raise || 0)) / 2 + 0.4, cw: d.D / 2, s: min(p.motifS, d.hf - (d.raise || 0) - 2, d.D - 3), ax: i ? [0, 1] : [0, -1], ay: [1, 0], face: i ? -1 : 1 }]));
    }
    L0.forEach(([q, a]) => { if (a.s > 0.8) q.decals.push(a); });
  }
  if (p.text) { const q = d.parts.find(q => q.key === 'lip') || d.parts.find(q => q.key === 'front');
    const h = q.key === 'lip' ? min(p.textS, q.w * 0.62) : p.textS;
    q.decals.push({ k: 'text', text: p.text, cl: q.l / 2, cw: q.key === 'lip' ? q.w / 2 : q.w - d.lipE - d.T - h - 0.3, h, max: q.l - 2.5, ax: [1, 0], ay: [0, 1], face: 1 }); }
  // cut list
  const m = {}; d.list = []; d.parts.forEach(q => { if (m[q.id]) m[q.id].qty++; else d.list.push(m[q.id] = { id: q.id, name: q.name, qty: 1, l: q.l, w: q.w, t: q.t, part: q }); });
  d.H = d.box[1][1];
  text(d); return d;
}

/* ---------- steps and supplies ---------- */
function text(d) {
  const p = d.p, f = v => M.fmt(v, p), id = k => d.parts.find(q => q.key === k)?.id, w = M.WOODS[p.wood], steps = [], buy = [], T = d.T, pil = d.parts.reduce((a, q) => a + q.pil.length, 0);
  const ang = d.angle.toFixed(1) + '\u00b0', st = (h, t) => steps.push({ h, t }), thin = !d.screw;
  const hard = !w.ply && d.D > 8;
  const drill = thin ? 'This wood is too thin for screws in its edge. Use glue, 1" brads and clamps.' : `Drill clearance holes at the marks on the part drawings, then ${T < 0.9 ? '3/32"' : '1/8"'} pilot holes into the mating edge.`;
  if (p.mode === 'board') {
    const front = p.style === 'front';
    st('Check the board', `Confirm that it measures ${f(p.bl)} x ${f(p.bw)} x ${f(p.bt)}. If the thickness or width differs, change it on the page first: every other size depends on it.${p.trim ? '' : ' Check that the ends are square. If they are not, turn on the end trim.'}`);
    st('Make the cuts', `Follow the cutting plan in order. Measure each part after the cut before it, so the ${f(p.kerf)} saw kerf never adds up.`);
    st('Match the sides', `Turn one side (${id('side')}) over so the two mirror each other. Clamp them together and sand the ${ang} edges until they are flush.`);
    st('Sand', 'Sand every face to 120 grit, then 180. Round over the sharp edges lightly, above all the book lip.');
    if (d.parts.some(q => q.decals.length)) st('Add the ornament', 'Transfer the full-size template with carbon paper. Carve, burn or paint it now, while the part lies flat.');
    if (!thin) st('Drill', drill);
    const door = p.style === 'door';
    if (id('shelf')) st('Join the sides', `Glue and screw the ${d.shelfAt ? 'shelf' : 'bottom'} (${id('shelf')}) between the sides, ${d.shelfAt ? 'with its underside ' + f(d.shelfAt) + ' above the table' : 'flush with their lower edges'}. Keep the angled edges at the same height.`);
    if (front) st('Attach the front', `Stand the sides ${f(d.S - 2 * T)} apart, inside to inside. Fix the front board (${id('front')}) across their front edges, ${p.lift0 ? f(p.lift0) + ' above the table' : 'flush with the bottom'}. Its top edge stands above the sides and becomes the book lip.${hard ? ' Glue only the upper 3" and enlarge the lower holes a little, so that the solid wood can move with the seasons.' : ''}`);
    else st('Attach the back', `Fix the back (${id('back')}) across the back edges of the sides, flush with the bottom and with their outer faces.${door ? ` Screw it to the bottom (${id('shelf')}) as well.${d.hb - d.bh > 0.5 ? ` A slot about ${f(d.hb - d.bh)} high stays open above it.` : ''}` : ''}${hard ? ' Glue only the lower 3" and enlarge the upper holes a little, so that the solid wood can move with the seasons.' : ''}`);
    if (front) st('Attach the reading surface', `Lay ${id('top')} on the angled edges and push it down against the front board. Glue it and screw it into the sides.${thin ? '' : ' These screws enter end grain, so do not skip the glue.'}`);
    else if (door) st('Attach the reading surface and lip', `Lay the reading surface (${id('top')}) on the angled edges, flush with the front of the sides, then glue and screw it.${d.topGap > 0.1 ? ` It stops ${f(d.topGap)} short of their back edges.` : ''} Centre the lip (${id('lip')}) on its front edge, flush underneath, and glue and screw it there. The lip hides the gap above the door.`);
    else st('Attach the reading surface and lip', `Stand the lip (${id('lip')}) on the angled edges, flush with the front of the sides. Butt the reading surface (${id('top')}) against it, then glue and screw both.${thin ? '' : ' The screws into the sides enter end grain, so do not skip the glue.'}`);
    if (door) st('Hang the door', `Stand the door (${id('door')}) on the bottom board between the sides, with a gap of about ${p.unit === 'mm' ? '2 mm' : '1/16"'} below it and at each end. Fix two hinges along its lower edge, onto the front edge of the bottom. Check that it swings down freely under the lip, then add a catch at the top. A knob about ${f(T + 0.125)} tall near the top edge is also a foot: it holds the open door level.`);
    st('Finish', 'Wipe off the dust and apply two or three thin coats of wiping varnish or hardwax oil. Let it cure fully before a sefer rests on it. Stick felt pads underneath.');
  } else {
    const jn = { screws: 'glue and screws', pocket: 'glue and pocket screws', dowel: 'glue and dowels', dado: 'glue in the dadoes' }[p.join], slab = p.base === 'slab';
    st('Cut the parts', `Follow the cutting plan: long rips first, then the crosscuts. ${d.sideGlue ? '' : d.sideSolo ? `Cut the ${ang} angle at the top of each side: ${f(d.hf)} along the front edge, ${f(d.hb)} along the back.` : `Cut the two sides head to tail with one ${ang} cut between them, marked ${f(d.hf)} on one edge and ${f(d.hb)} on the other.`}`);
    if (d.glue.length) st('Glue the wide panels', d.glue.map(g => `${g.id}: ${g.n} boards edge to edge, then trim to ${f(g.w)} wide`).join('. ') + '. Leave them clamped overnight, then flatten.' + (d.sideGlue ? (d.sideSolo ? ` Then cut the ${ang} angle at the top of each side: ${f(d.hf)} along the front edge, ${f(d.hb)} along the back.` : ` Then cut panel ${id('side')} into both sides with one ${ang} cut: mark ${f(d.hf)} on one edge and ${f(d.hb)} on the other.`) : ''));
    st('Shape the sides', `Clamp the sides (${id('side')}) together and sand their angled edges flush.${p.base === 'arch' ? ' Cut the foot arches with a jigsaw while they are clamped.' : ''}${d.parts[0].holes.length ? ' Drill a starter hole, then cut the window with a scroll saw or jigsaw.' : ''}`);
    if (p.join === 'dado') st('Cut the dadoes', `Cut grooves ${f(0.25)} deep and exactly one board thickness wide on the inner faces of the sides for ${[slab ? '' : `the bottom (${id('bottom')})`, p.lid ? `the compartment floor (${id('comp')})` : ''].filter(Boolean).join(' and ') || 'no part in this design: use glue and dowels instead'}.`);
    if (p.join === 'dowel') st('Drill for dowels', 'Mark each joint with dowel centres. Use 3/8" dowels, two at least per joint and about 4" apart, 3/4" deep into edges and no more than half the thickness into faces.');
    if (p.join === 'pocket') st('Drill pocket holes', `Set the jig for ${f(T)} stock. Drill into the parts that run crosswise, on the faces nobody sees.`);
    if (d.ns) st('Drill for shelf pins', `On the inside of each side, drill two 1/4" holes, ${f(0.375)} deep, for each shelf. With the plan's spacing the underside of ${d.ns > 1 ? 'the shelves sits' : 'the shelf sits'} ${d.shelfZ.map(z => f(z)).join(' and ')} above the table.`);
    if (d.parts.some(q => q.decals.length)) st('Add the ornament', 'Transfer the full-size template with carbon paper. Carve, burn, inlay or gild it now, while the part lies flat.');
    st('Sand', 'Sand all inside faces to 180 grit before assembly. They are hard to reach later.');
    st('Assemble the case', `Join ${[slab ? '' : `the bottom (${id('bottom')})`, d.back === 'inset' ? `the back (${id('back')})` : '', `the front rail (${id('rail')})`, p.lid ? `the compartment floor (${id('comp')})` : ''].filter(Boolean).join(', ')} between the sides with ${jn}. Measure both diagonals and adjust the clamps until they match.${d.solidGlue && d.back === 'inset' ? ' Glue the solid back only near its middle, so that it can move with the seasons.' : ''}`);
    if (slab) st('Add the base', `Stand the case on the base (${id('base')}) with an even ${f(p.baseO)} margin at the front and sides${p.join === 'screws' ? ', and screw up through the base into the sides' : ' and glue it down'}.`);
    if (p.base === 'feet') st('Add the feet', 'Screw a 1 1/2" high foot under each corner.');
    if (d.back === 'ply') st('Add the back', `Square the case, then glue and nail the thin back (${id('back')}) onto the back edges. It keeps the whole stand from racking.`);
    st('Make the top', `Glue the lip (${id('lip')}) to the front edge of the reading surface (${id('top')}), flush underneath.${p.edge === 'square' ? '' : ` ${p.edge === 'round' ? 'Round over' : 'Chamfer'} the exposed edges by 1/8".`}`);
    if (p.lid) st('Hinge the top', `Set the top with its back edge flush with the back. Fix two hinges on the outside of the back (${id('back')}), and fit a lid stay so that it cannot slam.`);
    else st('Fix the top', `Centre the top on the case with ${f(p.os)} over each side and ${f(p.of)} at the front. Attach it with ${p.join === 'dado' ? 'glue and dowels' : jn}.`);
    if (d.doors.length) { const drop = p.door === 'drop';
      st(d.doors.length > 1 ? 'Hang the doors' : 'Hang the door', `${p.doorStyle === 'frame' ? `Glue the frame strips (${id('stile')}, ${id('strip')}) to the door first. ` : ''}Set the ${d.doors.length > 1 ? 'doors' : 'door'} (${id('door')}) into the opening with an even gap of about ${p.unit === 'mm' ? '2 mm' : '1/16"'} all round. Fix two hinges ${drop ? 'along the lower edge' : 'on each outer edge'}, then the ${drop ? 'catch at the top and a stay or chain on one side' : 'catch'} and the knob.`); }
    st('Finish', p.wood === 'white' ? 'Fill the plywood edges, prime, sand lightly and paint two coats. Stick felt pads underneath.' : `${p.wood === 'mahog' ? 'Stain, let it dry, then apply' : 'Apply'} two or three thin coats of wiping varnish or hardwax oil. Take the hardware off first. Stick felt pads underneath.`);
  }
  // supplies
  if (p.mode === 'board') buy.push([`1 board, ${w.n.toLowerCase()}`, `${f(p.bl)} x ${f(p.bw)} x ${f(p.bt)}`]);
  else { const n = {}; d.stocks.forEach(s => { const k2 = `${f(s.L)} x ${f(s.W)} x ${f(s.t)}`, nm = s.t === T ? w.n.toLowerCase() : 'plywood or thin stock'; n[k2 + '|' + nm] = (n[k2 + '|' + nm] || 0) + 1; });
    Object.entries(n).forEach(([a, c]) => { const [sz, nm] = a.split('|'); buy.push([`${c} ${p.stock === 'board' && nm === w.n.toLowerCase() ? (c > 1 ? 'boards' : 'board') : c > 1 ? 'pieces' : 'piece'}, ${nm}`, sz]); }); }
  const js = p.mode === 'board' ? 'screws' : p.join;
  let screws = 0;
  if (js === 'screws' && !thin) { screws = pil; buy.push([`${Math.ceil(screws * 1.1)} wood screws`, d.screw + (p.mode === 'cabinet' ? ', with matching plugs' : '')]); }
  if (js === 'screws' && thin) buy.push(['Box of brads', '1"']);
  const jl = d.parts.filter(q => ['bottom', 'back', 'rail', 'comp', 'top', 'base'].includes(q.key) && !q.thin && !(q.key === 'top' && p.lid)).reduce((a, q) => a + 2 * Math.max(2, Math.round(q.w / 4)), 0);
  if (js === 'pocket') buy.push([`${Math.ceil(jl * 1.1)} pocket screws`, T < 0.6 ? '1"' : T < 0.9 ? '1 1/4"' : '1 1/2"']);
  if (js === 'dowel') buy.push([`${jl + 4} dowels`, '3/8" x 1 1/2"']);
  if (js === 'dado') buy.push(['12 dowels', '3/8" x 1 1/2", for the rail and top']);
  if (p.mode === 'board' && d.doors.length) buy.push(['2 small butt hinges', '1 1/2" to 2"'], ['1 magnetic or turn catch', ''], ['1 knob', `about ${f(T + 0.125)} tall`]);
  if (p.mode === 'cabinet') {
    if (d.ns) buy.push([`${4 * d.ns} shelf pins`, '1/4"']);
    if (d.doors.length) { buy.push([`${2 * d.doors.length} small butt hinges`, '1 1/2" to 2"'], [`${d.doors.length} magnetic or turn ${d.doors.length > 1 ? 'catches' : 'catch'}`, ''], [`${d.doors.length} ${d.doors.length > 1 ? 'knobs' : 'knob'}`, '3/4" to 1"']); if (p.door === 'drop') buy.push(['1 lid stay or short chain', '']); }
    if (p.lid) buy.push(['2 butt hinges for the top', '2"'], ['1 lid stay or soft-close support', '']);
    if (p.base === 'feet') buy.push(['4 feet', '1 1/2" high']);
    if (d.back === 'ply') buy.push(['Box of brads or panel nails', '3/4"']);
  }
  buy.push(['Wood glue', ''], ['Sandpaper', '120 and 180 grit'], [p.wood === 'white' ? 'Primer and paint' : p.wood === 'mahog' ? 'Mahogany stain and wiping varnish' : 'Wiping varnish or hardwax oil', 'about 1/2 pint'], ['4 felt pads', '']);
  const tools = ['Tape measure and pencil', 'Combination square', p.mode === 'board' && p.style === 'front' ? 'Hand saw, circular saw or mitre saw' : 'Table saw, or circular saw with a guide', 'Drill and bits', 'Clamps', 'Sanding block or sander', 'Safety glasses and hearing protection'];
  if (p.mode === 'cabinet' && (d.parts[0].holes.length || p.base === 'arch' || p.lipEnd !== 'square')) tools.push('Jigsaw or scroll saw');
  if (p.mode === 'cabinet' && (p.edge !== 'square' || p.join === 'dado')) tools.push('Router');
  if (p.join === 'pocket' && p.mode === 'cabinet') tools.push('Pocket-hole jig');
  d.steps = steps; d.buy = buy; d.tools = tools;
}

M.build = p => p.mode === 'board' ? board(p) : cabinet(p);

/** The plan with the fewest cuts that this board can make, wide enough for the sefer. */
M.best = p => {
  let top = null;
  for (const style of p.style === 'door' ? ['door'] : ['front', 'open']) for (const glue of [0, 1]) for (const th of [20, 18, 22, 16, 25, 15]) for (const hf of style === 'front' ? [9] : style === 'open' ? [9, 8, 7, 6, 10] : [99, 9, 8, 7, 6]) for (const fill of [1, 0]) {
    const W = glue ? 2 * p.bw - 0.125 : p.bw; if (W < 7 || W > 20) continue;
    const s = Math.max(14, Math.min(24, Math.round(p.bo))), q = { ...p, style, glue, th, hf: Math.min(hf, 16), dfit: hf === 99 ? 1 : 0, fill, s, shelf: 0, ovr: 0, lift0: 0, lip: 0.75 }, d = M.build(q);
    if (!d.ok || (fill && d.S > 26) || d.S < 11) continue;
    const score = d.cuts * 10 + Math.abs(th - 20) * 0.6 + Math.max(0, p.bo - d.S) * 1.5 + Math.max(0, 10.5 - W) * 9 + (style === 'open' ? Math.abs(9 - hf) : 0);
    if (!top || score < top.score) top = { score, q };
  }
  return top?.q || null;
};
M.rad = rad; M.deg = deg;
}
if (typeof module !== 'undefined') module.exports = M;
