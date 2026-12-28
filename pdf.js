/* pdf.js: the printable plan. Same scenes as the page, drawn as vectors with jsPDF. */
const PDFPlan = {};
{
const C = { ink: [24, 28, 36], line: [40, 44, 52], dim: [96, 104, 118], onwood: [24, 28, 36], dimw: [96, 88, 76], hid: [130, 136, 148], wood: [240, 220, 186], beyond: [247, 239, 224], deep: [226, 205, 170], cutwood: [214, 178, 126], waste: [236, 238, 242], paper: [255, 255, 255], cut: [206, 44, 30], oncut: [255, 255, 255], orn: [120, 60, 20], blue: [31, 78, 160] };
const safe = s => String(s).replace(/\u2013|\u2014/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[^\x20-\xff]/g, '');
const back = (doc, fs) => { const set = o => { if (o.stroke) { doc.setDrawColor(...C[o.stroke]); doc.setLineWidth((o.lw || 1) * 0.6); } if (o.fill) doc.setFillColor(...C[o.fill]); doc.setLineDashPattern(o.dash ? [3, 2.4] : [], 0); }, mode = o => o.fill && o.stroke ? 'FD' : o.fill ? 'F' : 'S';
  const path = (p, o) => { if (o.fill || o.stroke) doc.lines(p.slice(1).map((q, i) => [q[0] - p[i][0], q[1] - p[i][1]]), p[0][0], p[0][1], [1, 1], mode(o), !o.open); };
  const g = { fs, line: (a, b, x, y, o) => { set(o); doc.line(a, b, x, y); }, poly: (p, o) => { set(o); path(p, o); (o.holes || []).forEach(h => { set({ ...o, fill: 'paper' }); path(h, { ...o, fill: 'paper' }); }); },
    circ: (x, y, r, o) => { set(o); doc.circle(x, y, r, mode(o)); },
    text: (x, y, s, o = {}) => { doc.setFont('helvetica', o.b ? 'bold' : 'normal'); doc.setFontSize(o.size || fs); doc.setTextColor(...C[o.col || 'ink']); s = safe(s);
      if (o.rot) { const w = g.tw(s, o.size || fs, o.b); doc.text(s, x, y + w / 2, { angle: 90 }); } else doc.text(s, x, y, { align: { m: 'center', e: 'right' }[o.a] || 'left' }); },
    heb: (x, y, h, s) => { const r = V3.decalCanvas({ k: 'text', text: s, h: 1, max: 1e9 }, 90, '#783c14'), H = h * r.h, W = h * r.w; doc.addImage(r.c.toDataURL('image/png'), 'PNG', x - W / 2, y - H / 2, W, H); },
    tw: (s, size = fs, b) => { doc.setFont('helvetica', b ? 'bold' : 'normal'); doc.setFontSize(size); return doc.getTextWidth(safe(s)); } };
  return g; };

PDFPlan.make = d => {
  const p = d.p, f = v => M.fmt(v, p), doc = new jspdf.jsPDF({ unit: 'pt', format: p.page, compress: true }), PW = doc.internal.pageSize.getWidth(), PH = doc.internal.pageSize.getHeight(), mx = 44, W = PW - 2 * mx, bot = PH - 46, g = back(doc, 8.5);
  const heb = s => /[^\x20-\xff\u2010-\u201f]/.test(s), title = p.title.trim() || 'My shtender'; let y = 0;
  const T = (s, x, yy, size, b, col = 'ink', a) => g.text(x, yy, s, { size, b, col, a });
  const head = t => { doc.setFillColor(...C.blue); doc.rect(0, 0, PW, 40, 'F'); T(t, mx, 26, 15, 1, 'paper'); if (!heb(title)) T(title, PW - mx, 26, 9.5, 0, 'paper', 'e'); y = 64; };
  const page = t => { doc.addPage(); head(t); };
  const need = (h, t) => { if (y + h > bot) page(t); };
  const wrap = (s, x, w, size = 10, b, col = 'ink') => { doc.setFont('helvetica', b ? 'bold' : 'normal'); doc.setFontSize(size); const l = doc.splitTextToSize(safe(s), w); doc.setTextColor(...C[col]); doc.text(l, x, y, { lineHeightFactor: 1.35 }); return l.length * size * 1.35; };
  const table = (cols, rows, t) => { const X = []; let x = mx; cols.forEach(c => { X.push(c.r ? x + c.w * W : x); x += c.w * W; });
    const hd = () => { cols.forEach((c, i) => T(c.h, X[i], y, 9, 1, 'dim', c.r ? 'e' : 's')); y += 5; doc.setDrawColor(...C.ink); doc.setLineDashPattern([], 0); doc.setLineWidth(0.9); doc.line(mx, y, PW - mx, y); y += 14; };
    need(44, t); hd(); rows.forEach(r => { if (y + 12 > bot) { page(t); hd(); } r.forEach((v, i) => T(v, X[i], y, 10, i === 0, 'ink', cols[i].r ? 'e' : 's')); doc.setDrawColor(...C.dim); doc.setLineWidth(0.25); doc.line(mx, y + 5.5, PW - mx, y + 5.5); y += 18; }); y += 8; };

  // 1: what you are making
  doc.setFillColor(...C.blue); doc.rect(0, 0, PW, 104, 'F');
  if (heb(title)) { const r = V3.decalCanvas({ k: 'text', text: title, h: 1, max: 1e9 }, 120, '#ffffff'), k = Math.min(22, W / r.w); doc.addImage(r.c.toDataURL('image/png'), 'PNG', mx, 50 - r.h * k / 2, r.w * k, r.h * k); }
  else T(title, mx, 58, Math.min(28, 28 * W / g.tw(title, 28, 1)), 1, 'paper');
  T(p.mode === 'board' ? `Woodworking plan from one board, ${f(p.bl)} x ${f(p.bw)} x ${f(p.bt)}` : `Woodworking plan for a tabletop book stand in ${M.WOODS[p.wood].n.toLowerCase()}`, mx, 82, 11, 0, 'paper');
  const pic = V3.shot(1500, 1050, { open: d.doors.length ? 0.55 : 0 }); y = 118; if (pic) { doc.addImage(pic.url, 'JPEG', mx, y, W, W * 0.7); y += W * 0.7 + 22; } else y += 24;
  const facts = [[`${d.cuts}`, 'saw cuts'], [`${d.parts.length}`, 'parts'], [`${d.angle.toFixed(1)}\u00b0`, 'reading angle'], [p.unit === 'mm' ? (d.weight * 0.4536).toFixed(1) + ' kg' : d.weight.toFixed(0) + ' lb', 'approximate weight']];
  facts.forEach(([a, b], i) => { const x = mx + W / 4 * i; T(a, x, y + 12, 24, 1); T(b, x, y + 28, 9.5, 0, 'dim'); }); y += 56;
  T(`Overall size: ${f(d.box[0][1] - d.box[0][0])} wide, ${f(d.box[2][1] - d.box[2][0])} deep, ${f(d.H)} high.  Reading surface: ${f(d.top.l)} x ${f(d.top.w)}, with a ${f(d.lipE)} lip.`, mx, y, 10); y += 20;
  d.msgs.slice(0, 3).forEach(m => { y += wrap((m.lvl === 'note' ? 'Note: ' : 'Check: ') + m.t, mx, W, 9.5, 0, m.lvl === 'note' ? 'dim' : 'cut') + 3; });

  // 2: cutting plan
  const ct = 'Cutting plan'; page(ct);
  y += wrap(`Red lines are saw cuts, numbered in order. The layout allows for a ${f(p.kerf)} saw kerf. Grain runs along the length of every piece.`, mx, W, 10) + 6;
  d.stocks.forEach(s => { const sc = D2.stock(d, s), h = Math.min(330, W * s.W / s.L + 60); need(h + 26, ct); T(s.name, mx, y + 6, 10.5, 1); y += 14; y += D2.render(g, sc, mx, y, W, h) + 20; });
  if (d.seq.length) { need(60, ct); T('Cuts in order', mx, y, 12, 1); y += 18; d.seq.forEach(s => { doc.setFont('helvetica', 'normal'); doc.setFontSize(10); const n = doc.splitTextToSize(safe(s.say), W - 24).length; need(n * 14 + 4, ct); if (s.kind !== 'done') { g.circ(mx + 7, y - 3.4, 7.2, { fill: 'cut' }); T(s.n, mx + 7, y, 9, 1, 'oncut', 'm'); } y += wrap(s.say, mx + 24, W - 24) + 5; }); y += 10; }
  need(80, ct); T('Cut list', mx, y, 12, 1); y += 20;
  table([{ h: 'Part', w: 0.07 }, { h: 'Name', w: 0.41 }, { h: 'Qty', w: 0.07, r: 1 }, { h: 'Length', w: 0.16, r: 1 }, { h: 'Width', w: 0.15, r: 1 }, { h: 'Thickness', w: 0.14, r: 1 }], d.list.map(q => [q.id, q.name, q.qty, f(q.l), f(q.w), f(q.t)]), ct);

  // 3: drawings
  page('Drawings'); const half = (W - 24) / 2, a = D2.front(d), b = D2.side(d), c = D2.section(d);
  T(a.title, mx, y, 11, 1); y += 10; y += D2.render(g, a, mx, y, W, 270) + 28;
  T(b.title, mx, y, 11, 1); T(c.title, mx + half + 24, y, 11, 1); y += 10; const h1 = D2.render(g, b, mx, y, half, 300), h2 = D2.render(g, c, mx + half + 24, y, half, 300); y += Math.max(h1, h2) + 20;
  y += wrap('Dashed lines show hidden parts. Darker parts in the section are cut through.', mx, W, 9, 0, 'dim');

  // 4: part by part
  const pt = 'Parts'; page(pt); let col = 0, rowH = 0, y0 = y;
  d.list.forEach(q => { const sc = D2.part(d, q); sc.kmax = 9; const h = Math.min(150, half * q.w / q.l + 50); if (col === 0 && y + h + 40 > bot) { page(pt); } if (col === 0) { y0 = y; rowH = 0; }
    if (col === 1 && y0 + h + 40 > bot) { page(pt); col = 0; y0 = y; rowH = 0; }
    const x = mx + col * (half + 24); T(`${q.id}. ${q.name}${q.qty > 1 ? ` (make ${q.qty})` : ''}`, x, y0, 10, 1); T(`${f(q.t)} thick`, x, y0 + 13, 9, 0, 'dim'); const u = D2.render(g, sc, x, y0 + 20, half, h); rowH = Math.max(rowH, u + 48); col ^= 1; if (!col) y = y0 + rowH; });
  if (col) y = y0 + rowH; need(30, pt);
  if (d.parts.some(q => q.pil.length)) y += wrap('Crosses mark the screw holes. Screws go through the marked part into the edge of its neighbour.', mx, W, 9, 0, 'dim');

  // 5: assembly
  const at = 'Assembly'; page(at); const ex = V3.shot(1500, 950, { ex: 0.62, pitch: 0.42 });
  if (ex) { const h = W * 0.633; doc.addImage(ex.url, 'JPEG', mx, y - 14, W, h); ex.s.forEach(s => { const x = mx + s.x * W, yy = y - 14 + s.y * h; g.circ(x, yy, 9, { fill: 'blue' }); T(s.id, x, yy + 3.6, 10, 1, 'paper', 'm'); }); y += h + 8; }
  d.steps.forEach((s, i) => { doc.setFont('helvetica', 'normal'); doc.setFontSize(10); const n = doc.splitTextToSize(safe(s.t), W - 26).length; need(n * 13.5 + 24, at); T(i + 1, mx, y, 14, 1, 'blue'); T(s.h, mx + 26, y, 11, 1); y += 14; y += wrap(s.t, mx + 26, W - 26) + 9; });

  // 6: supplies
  const st = 'Supplies and tools'; need(Math.min(420, d.buy.length * 18 + 90), st); if (y > 70) { y += 8; T(st, mx, y, 14, 1); y += 22; }
  table([{ h: 'Item', w: 0.5 }, { h: 'Size', w: 0.5 }], d.buy, st); need(50, st); T('Tools', mx, y, 11, 1); y += 15; y += wrap(d.tools.map((t, i) => i ? t[0].toLowerCase() + t.slice(1) : t).join(', ') + '.', mx, W) + 6;

  // 7: full-size templates
  const tt = 'Full-size templates'; page(tt); y += wrap('Print this page at 100% (no "fit to page"), then check that the line below measures exactly ' + (p.unit === 'mm' ? '100 mm.' : '4 inches.'), mx, W) + 10;
  const len = p.unit === 'mm' ? 100 / 25.4 * 72 : 288; doc.setLineDashPattern([], 0); doc.setDrawColor(...C.ink); doc.setLineWidth(1); doc.line(mx, y, mx + len, y); doc.line(mx, y - 6, mx, y + 6); doc.line(mx + len, y - 6, mx + len, y + 6); y += 36;
  T('Angle gauge', mx, y, 12, 1); y += 16; y += wrap(`Cut out the triangle to set the saw or a sliding bevel to ${d.angle.toFixed(1)} degrees.`, mx, W) + 8;
  const bw = 6.2 * 72, bh = bw * Math.tan(d.th); doc.setFillColor(...C.wood); doc.setDrawColor(...C.ink); doc.triangle(mx, y + bh, mx + bw, y + bh, mx + bw, y, 'FD'); T(d.angle.toFixed(1) + '\u00b0', mx + bw * 0.42, y + bh - 14, 14, 1); y += bh + 40;
  const seen = new Set(); d.parts.forEach(q => q.decals.forEach(a => { const k = a.k + (a.m || a.text) + a.s; if (seen.has(k)) return; seen.add(k); const r = V3.decalCanvas(a, 200, '#000'), hh = r.h * 72, tiles = Math.ceil(r.w * 72 / W - 0.001);
    for (let i = 0; i < tiles; i++) { need(hh + 40, tt); T(`Ornament for part ${q.id}${tiles > 1 ? `, piece ${i + 1} of ${tiles}` : ''}`, mx, y, 12, 1); y += 12; const sw = Math.min(W / 72 * 200, r.c.width - i * W / 72 * 200), c = document.createElement('canvas'); c.width = sw; c.height = r.c.height; c.getContext('2d').drawImage(r.c, -i * W / 72 * 200, 0);
      doc.addImage(c.toDataURL('image/png'), 'PNG', mx, y, sw / 200 * 72, hh); if (tiles > 1) { doc.setDrawColor(...C.dim); doc.setLineWidth(0.4); doc.setLineDashPattern([3, 3], 0); doc.rect(mx, y, sw / 200 * 72, hh); } y += hh + 28; } }));

  const N = doc.getNumberOfPages(); for (let i = 1; i <= N; i++) { doc.setPage(i); T(`Page ${i} of ${N}`, PW - mx, PH - 22, 8.5, 0, 'dim', 'e'); T('All sizes are finished sizes. Measure your own wood before you cut.', mx, PH - 22, 8.5, 0, 'dim'); }
  return doc;
};
}
