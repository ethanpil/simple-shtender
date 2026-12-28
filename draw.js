/* draw.js: every 2D drawing is a scene (shapes and dimensions in inches) that one renderer
   puts on either an SVG (the page) or a PDF page, so both always show the same plan. */
const D2 = {};
{
const HEB = '"Frank Ruhl Libre", "David Libre", "Times New Roman", serif';
D2.HEB = HEB;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
D2.esc = esc;
const cvs = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null;

/** SVG backend. Colours are names, resolved by the page's CSS variables. */
D2.svg = (w, fs = 13) => {
  const out = [], c = n => `var(--d-${n})`, n = v => v.toFixed(1);
  const st = o => `fill="${o.fill ? c(o.fill) : 'none'}" ${o.stroke ? `stroke="${c(o.stroke)}" stroke-width="${o.lw || 1}"` : ''} ${o.dash ? 'stroke-dasharray="5 4"' : ''} stroke-linejoin="round"`;
  return { fs, w, out,
    line: (a, b, x, y, o) => out.push(`<line x1="${n(a)}" y1="${n(b)}" x2="${n(x)}" y2="${n(y)}" ${st(o)}/>`),
    poly: (p, o) => out.push(`<path d="${[p, ...(o.holes || [])].map(q => 'M' + q.map(([x, y]) => n(x) + ' ' + n(y)).join('L') + (o.open ? '' : 'Z')).join('')}" fill-rule="evenodd" ${st(o)}/>`),
    circ: (x, y, r, o) => out.push(`<circle cx="${n(x)}" cy="${n(y)}" r="${r}" ${st(o)}/>`),
    text: (x, y, s, o = {}) => out.push(`<text x="${n(x)}" y="${n(y)}" font-size="${o.size || fs}" ${o.b ? 'font-weight="600"' : ''} text-anchor="${{ m: 'middle', e: 'end' }[o.a] || 'start'}" fill="${c(o.col || 'ink')}" ${o.rot ? `transform="rotate(${o.rot} ${n(x)} ${n(y)})"` : ''}>${esc(s)}</text>`),
    heb: (x, y, h, s) => out.push(`<text x="${n(x)}" y="${n(y + h * 0.36)}" font-size="${n(h * 1.35)}" text-anchor="middle" fill="${c('orn')}" style="font-family:${HEB.replace(/"/g, "'")};font-weight:700">${esc(s)}</text>`),
    tw: (s, size = fs) => { cvs.font = `${size}px Barlow, sans-serif`; return cvs.measureText(s).width; },
    done: h => `<svg viewBox="0 0 ${w} ${Math.ceil(h)}" width="${w}" height="${Math.ceil(h)}" role="img">${out.join('')}</svg>` };
};

/** Fit a decal's height so that text never runs past its part. */
D2.textH = a => { if (!cvs) return a.h; cvs.font = `700 100px ${HEB}`; const w = cvs.measureText(a.text).width / 135; return Math.min(a.h, a.max / w); };

const ang = Math.PI / 180;
/** Draws a scene into the box and returns the height used. */
D2.render = (g, sc, x, y, w, hmax) => {
  const fs = g.fs, row = fs * 1.75, [bx0, by0, bx1, by1] = sc.box;
  const n = s => Math.max(0, ...sc.dims.filter(q => q.s === s).map(q => (q.r || 0) + 1));
  const wide = s => Math.max(0, ...sc.dims.filter(q => q.s === s && q.out).map(q => g.tw(q.t) + 4));
  const m = { t: n('t') * row + (sc.padT || 4), b: n('b') * row + (sc.padB || 4), l: n('l') * row + 4 + wide('l'), r: n('r') * row + 4 + wide('r') };
  const k = Math.min((w - m.l - m.r) / (bx1 - bx0), (hmax - m.t - m.b) / (by1 - by0), sc.kmax || 1e9);
  const ox = x + m.l + (w - m.l - m.r - (bx1 - bx0) * k) / 2 * (sc.left ? 0 : 1), oy = y + m.t;
  const X = a => ox + (a - bx0) * k, Y = b => oy + (by1 - b) * k, pt = ([a, b]) => [X(a), Y(b)];
  for (const i of sc.items) g.poly(i.pts.map(pt), { fill: i.fill, stroke: i.stroke === undefined ? 'line' : i.stroke, lw: i.lw || 1, dash: i.dash, open: i.open, holes: (i.holes || []).map(h => h.map(pt)) });
  for (const a of sc.decals || []) {
    const mp = ([p, q]) => pt(a.map(a.cl + (p * a.ax[0] + q * a.ay[0]) * (a.s || 1), a.cw + (p * a.ax[1] + q * a.ay[1]) * (a.s || 1)));
    if (a.k === 'motif') M.motif(a.m).forEach(l => g.poly(l.map(mp), { stroke: 'orn', open: 1, lw: 1.2 }));
    else { const c = pt(a.map(a.cl, a.cw)); g.heb(c[0], c[1], D2.textH(a) * k, a.text); }
  }
  for (const [a, b] of sc.marks || []) { const p = pt([a, b]); g.line(p[0] - 3, p[1], p[0] + 3, p[1], { stroke: 'dimw' }); g.line(p[0], p[1] - 3, p[0], p[1] + 3, { stroke: 'dimw' }); }
  for (const t of sc.texts || []) {
    const p = pt([t.x, t.y]), size = t.size ? fs * t.size : fs; if (t.fit && g.tw(t.s, size) > t.fit * k - 6) continue; if (t.fitH && size * (t.line ? 2.6 : 1.1) > t.fitH * k) continue;
    g.text(p[0], p[1] + size * 0.35 + (t.line || 0) * fs * 1.15, t.s, { a: 'm', b: t.b, size, col: t.col || 'onwood' });
  }
  for (const c of sc.cuts || []) {
    const [a, b] = pt([c.x1, c.y1]), [p, q] = pt([c.x2, c.y2]); g.line(a, b, p, q, { stroke: 'cut', lw: 2, dash: c.kind === 'rip' });
  }
  const br = fs * 0.72;
  for (const c of sc.cuts || []) if (c.n && sc.nums) { // number tags: on a cut's middle, or at its end where the diagram is crowded
    const [a, b] = pt([c.x1, c.y1]), [p, q] = pt([c.x2, c.y2]), f = c.kind === 'rip' ? c.tag || 0.12 : 0.5; const cx = a + (p - a) * f, cy = b + (q - b) * f;
    if (Math.hypot(p - a, q - b) < br * 2.2) continue; g.circ(cx, cy, br, { fill: 'cut' }); g.text(cx, cy + fs * 0.31, c.n, { a: 'm', b: 1, col: 'oncut', size: fs * 0.86 });
  }
  for (const q of sc.dims) {
    const o = { stroke: 'dim', lw: 0.8 }, off = ((q.r || 0) + 0.62) * row, tick = (a, b) => g.line(a - 3, b + 3, a + 3, b - 3, { stroke: 'dim', lw: 1.2 });
    if (q.s === 't' || q.s === 'b') {
      const yy = q.s === 't' ? Y(by1) - off : Y(by0) + off, a = X(q.a), b = X(q.b), e = q.s === 't' ? -4 : 4, tw = g.tw(q.t) + 8;
      const y0 = Y(q.at ?? (q.s === 't' ? by1 : by0)); g.line(a, y0 - (e < 0 ? 3 : -3), a, yy + e, o); g.line(b, y0 - (e < 0 ? 3 : -3), b, yy + e, o); tick(a, yy); tick(b, yy);
      if (b - a > tw + 6) { const c = (a + b) / 2; g.line(a, yy, c - tw / 2, yy, o); g.line(c + tw / 2, yy, b, yy, o); g.text(c, yy + fs * 0.35, q.t, { a: 'm' }); }
      else { g.line(a, yy, b, yy, o); g.text(b + 6, yy + fs * 0.35, q.t); }
    } else {
      const s = q.s === 'l' ? -1 : 1, xx = s < 0 ? X(bx0) - off : X(bx1) + off, a = Y(q.a), b = Y(q.b), tw = g.tw(q.t) + 8, x0 = X(q.at ?? (s < 0 ? bx0 : bx1));
      g.line(x0 + 3 * s, a, xx + 4 * s, a, o); g.line(x0 + 3 * s, b, xx + 4 * s, b, o); tick(xx, a); tick(xx, b);
      const c = (a + b) / 2;
      if (q.out) { g.line(xx, a, xx, b, o); g.text(xx + 7 * s, c + fs * 0.35, q.t, { a: s < 0 ? 'e' : 's' }); }
      else if (a - b > tw + 6) { g.line(xx, a, xx, c + tw / 2, o); g.line(xx, c - tw / 2, xx, b, o); g.text(xx + fs * 0.35, c, q.t, { a: 'm', rot: -90 }); }
      else { g.line(xx, a, xx, b, o); g.text(xx + 6 * s, c + fs * 0.35, q.t, { a: s < 0 ? 'e' : 's' }); }
    }
  }
  if (sc.angle) { const { x: ax, y: ay, th, r, t } = sc.angle, [a, b] = pt([ax, ay]), R = r * k; g.line(a, b, a + R * 1.15, b, { stroke: 'dimw', lw: 0.8, dash: 1 });
    g.poly(Array.from({ length: 9 }, (_, i) => [a + R * Math.cos(th * i / 8), b - R * Math.sin(th * i / 8)]), { stroke: 'dimw', open: 1 }); g.text(a + R + 5, b - R * th / 2 + fs * 0.4, t, { b: 1, col: 'onwood' }); }
  return m.t + m.b + (by1 - by0) * k;
};

/* ---------- scenes ---------- */
const hull = pts => { pts = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]); const h = s => { const o = []; for (const p of s) { while (o.length > 1 && (o.at(-1)[0] - o.at(-2)[0]) * (p[1] - o.at(-2)[1]) - (o.at(-1)[1] - o.at(-2)[1]) * (p[0] - o.at(-2)[0]) <= 1e-9) o.pop(); o.push(p); } o.pop(); return o; }; return [...h(pts), ...h(pts.reverse())]; };
const proj = (q, f, flat) => { const face = (poly, t) => poly.map(([l, w]) => f(M.at(q, l, w, t))); return flat ? { pts: face(q.poly, 0), holes: q.holes.map(h => face(h, 0)) } : { pts: hull([...face(q.poly, 0), ...face(q.poly, q.t)]) }; };
const boxOf = its => { const p = its.flatMap(i => i.pts); return [Math.min(...p.map(q => q[0])), Math.min(...p.map(q => q[1])), Math.max(...p.map(q => q[0])), Math.max(...p.map(q => q[1]))]; };
const feet = (d, f) => d.extra.filter(e => e.k === 'foot').map(e => { const [a, b] = f(e.at); return { pts: [[a - 0.6, 0], [a + 0.6, 0], [a + 0.8, 1.5], [a - 0.8, 1.5]], fill: 'beyond' }; });
const ff = d => v => M.fmt(v, d.p);

D2.front = d => {
  const f = ff(d), pr = P => [P[0], P[1]];
  const items = [...feet(d, pr), ...[...d.parts].sort((a, b) => a.ord - b.ord).map(q => ({ ...proj(q, pr, Math.abs(q.n[2]) > 0.99), fill: q.ord >= 4 ? 'wood' : q.ord === 0 ? 'deep' : 'beyond' }))];
  d.extra.filter(e => e.k === 'knob').forEach(e => items.push({ pts: M.arc(e.at[0], e.at[1], 0.4, 0, 360, 20), fill: 'paper' }));
  const decals = d.parts.filter(q => q.face).flatMap(q => q.decals.map(a => ({ ...a, map: (l, w) => pr(M.at(q, l, w, q.t)) })));
  const box = boxOf(items), St = d.top.l, dims = [{ s: 'b', a: -d.S / 2, b: d.S / 2, t: f(d.S), at: 0 }, { s: 'r', a: 0, b: d.H, t: f(d.H) }, { s: 'l', a: 0, b: d.p.mode === 'board' ? d.frontH : d.H0, t: f(d.p.mode === 'board' ? d.frontH : d.H0) }];
  if (St > d.S + 0.05) dims.push({ s: 't', a: -St / 2, b: St / 2, t: f(St) });
  return { items, decals, box, dims, title: 'Front' };
};
D2.side = d => {
  const f = ff(d), pr = P => [-P[2], P[1]], z0 = d.z0 || 0, sideR = d.parts[1];
  const vis = d.parts.filter(q => ['top', 'lip', 'front', 'base'].includes(q.key) || (q.key === 'back' && d.back !== 'inset') || (q.hinge && q.hinge.key === 'door' && q.thin)), hid = d.parts.filter(q => !vis.includes(q) && q.key !== 'side');
  const items = [...feet(d, pr), ...vis.map(q => ({ ...proj(q, pr), fill: 'wood' })), { ...proj(sideR, pr, 1), fill: 'wood' }, ...hid.map(q => ({ ...proj(q, pr), fill: null, stroke: 'hid', dash: 1, lw: 0.8 }))];
  const box = boxOf(items);
  return { items, box, title: 'Right side', decals: sideR.decals.map(a => ({ ...a, map: (l, w) => pr(M.at(sideR, l, w, 0)) })),
    dims: [{ s: 'b', a: 0, b: d.D, t: f(d.D), at: 0 }, { s: 'l', a: z0, b: z0 + d.hf, t: f(d.hf), at: 0 }, { s: 'r', a: z0, b: z0 + d.hb, t: f(d.hb), at: d.D }],
    angle: { x: 0, y: z0 + d.hf, th: d.th, r: d.D * 0.42, t: d.angle.toFixed(1) + '\u00b0' } };
};
D2.section = d => {
  const f = ff(d), pr = P => [-P[2], P[1]], z0 = d.z0 || 0;
  const items = [...feet(d, pr).slice(0, 4), { ...proj(d.parts[0], pr, 1), fill: 'beyond' }, ...d.parts.filter(q => q.key !== 'side' && q.key !== 'stile').map(q => ({ ...proj(q, pr), fill: 'cutwood' }))];
  const box = boxOf(items), dims = [];
  const lv = d.p.mode === 'cabinet' ? [d.zFloor, ...d.shelfZ.flatMap(z => [z, z + d.T]), d.zRail] : (d.parts.some(q => q.key === 'shelf') ? [d.parts.find(q => q.key === 'shelf').o[1] + d.T, d.hf] : [0, d.hf]);
  for (let i = 0; i < lv.length; i += 2) if (lv[i + 1] - lv[i] > 0.5) dims.push({ s: 'l', a: lv[i], b: lv[i + 1], t: f(lv[i + 1] - lv[i]), at: d.T, out: 1 });
  dims.push({ s: 'r', a: 0, b: d.H, t: f(d.H) });
  if (d.p.mode === 'cabinet') { const inD = d.D - (d.back === 'inset' ? d.T : 0) - (d.doors.length ? d.T : 0), a = d.doors.length ? d.T : 0; dims.push({ s: 'b', a, b: a + inD, t: f(inD), at: d.zFloor }); }
  else dims.push({ s: 'b', a: box[0], b: box[2], t: f(box[2] - box[0]), at: 0 });
  return { items, box, dims, title: 'Section through the middle' };
};
D2.part = (d, e) => {
  const f = ff(d), q = e.part, dims = [], t = q.trap;
  if (t) dims.push({ s: 'b', a: 0, b: t[0], t: f(t[0]) }, { s: 't', a: 0, b: t[1], t: f(t[1]) }); else dims.push({ s: 'b', a: 0, b: q.l, t: f(q.l) });
  dims.push({ s: 'l', a: 0, b: q.w, t: f(q.w), out: q.w < 5 });
  const texts = t ? [{ x: t[0] / 2, y: 0.8, s: 'front edge', size: 0.9, col: 'dimw', fit: t[0] }, { x: t[1] / 2, y: q.w - 0.8, s: 'back edge', size: 0.9, col: 'dimw', fit: t[1] }] : [];
  return { items: [{ pts: q.poly, holes: q.holes, fill: 'wood' }], marks: q.pil, box: [0, 0, q.l, q.w], dims, texts, decals: q.decals.map(a => ({ ...a, map: (l, w) => [l, w] })),
    angle: t ? { x: t[0], y: 0, th: Math.PI / 2, r: 0, t: '' } && null : null };
};
D2.stock = (d, s) => {
  const f = ff(d), board = d.p.mode === 'board', items = [{ pts: [[0, 0], [s.L, 0], [s.L, s.W], [0, s.W]], fill: 'waste' }], texts = [], dims = [];
  if (s.trim) items.push({ pts: [[0, 0], [s.trim.l, 0], [s.trim.l, s.W], [0, s.W]], fill: 'waste' });
  s.off.forEach(o => texts.push({ x: o.x + o.l / 2, y: o.y + o.w / 2, s: 'offcut', col: 'dim', size: 0.95, fit: o.l, fitH: o.w }));
  s.pieces.forEach(q => { q.polys.forEach(a => { items.push({ pts: a.pts, holes: a.holes, fill: 'wood', stroke: 'line' });
    const xs = a.pts.map(p => p[0]), ys = a.pts.map(p => p[1]), cx = q.polys.length > 1 ? xs.reduce((m, v) => m + v, 0) / xs.length : (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2, small = q.w < s.W * 0.2;
    if (board) texts.push({ x: cx, y: cy, s: a.t, b: 1, size: small ? 1.05 : 1.7 });
    else { texts.push({ x: cx, y: cy, s: a.t, b: 1, size: small ? 1 : 1.35, line: small ? 0 : -0.45, fitH: 0 }); if (!small && q.polys.length === 1) texts.push({ x: cx, y: cy, s: `${f(q.l)} x ${f(q.w)}`, size: 0.9, line: 0.7, fit: q.l, fitH: q.w }); }
  }); });
  if (board) { s.pieces.forEach(q => { if (q.pair) { const [a, b] = q.pair, x1 = q.x + q.l; dims.push({ s: 'b', a: q.x, b: q.x + a, t: f(a) }, { s: 'b', a: x1 - b, b: x1, t: f(b) }, { s: 't', a: q.x, b: q.x + b, t: f(b) }, { s: 't', a: x1 - a, b: x1, t: f(a) }); }
      else if (q.y === 0) dims.push({ s: 'b', a: q.x, b: q.x + q.l, t: f(q.l) }); });
    s.off.forEach(o => { if (o.w === s.W && o.l > s.L * 0.09) dims.push({ s: 'b', a: o.x, b: o.x + o.l, t: f(o.l) }); }); }
  dims.push({ s: 'l', a: 0, b: s.W, t: f(s.W) }, { s: 't', a: 0, b: s.L, t: f(s.L), r: board ? 1 : 0 });
  return { items, texts, dims, cuts: s.cuts, nums: 1, box: [0, 0, s.L, s.W] };
};
}
