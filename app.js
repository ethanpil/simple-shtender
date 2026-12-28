/* app.js: controls, undo, saving, and drawing the page from the plan. */
{
const $ = i => document.getElementById(i), KEY = 'shtender-v1', esc = D2.esc;
let P, d, past = [], future = [], lastPush = 0, hot = window.claude?.hot;
const frac = (min, max, st) => ({ min, max, st });

/* ---------- controls: [group, open, [control…]] ---------- */
const len = (id, l, min, max, st, x = {}) => ({ k: 'len', id, l, min, max, st, ...x }), seg = (id, l, o, x = {}) => ({ k: 'seg', id, l, o, ...x }), chk = (id, l, x = {}) => ({ k: 'chk', id, l, ...x }), sel = (id, l, o, x = {}) => ({ k: 'sel', id, l, o, ...x });
const YARD = [['1 x 12, 6 ft', 72, 11.25, .75], ['1 x 12, 8 ft', 96, 11.25, .75], ['1 x 12, 5 ft', 60, 11.25, .75], ['1 x 10, 6 ft', 72, 9.25, .75], ['1 x 8, 10 ft', 120, 7.25, .75], ['1 x 6, 10 ft', 120, 5.5, .75], ['300 x 18 mm, 1.8 m', 1800 / 25.4, 300 / 25.4, 18 / 25.4], ['250 x 18 mm, 2 m', 2000 / 25.4, 250 / 25.4, 18 / 25.4]];
const LOOKS = {
  slab: ['Open box on a base', { wood: 'walnut', cw: 15, cd: 13, ch: 14, cth: 18, back: 'inset', base: 'slab', baseO: .375, shelves: 0, door: 'none', lid: 0, os: 2.25, of: .75, clip: .5, lipEnd: 'clipped', edge: 'round', win: 'none', motif: 'none', text: '', stock: 'board', join: 'screws' }],
  travel: ['Drop-down door', { wood: 'white', cw: 14, cd: 12, ch: 11, cth: 22, back: 'inset', base: 'none', shelves: 0, door: 'drop', doorStyle: 'flat', lid: 0, os: 1.25, of: .75, clip: .625, lipEnd: 'rounded', edge: 'square', win: 'none', motif: 'none', text: '', stock: 'half', join: 'screws' }],
  desk: ['Wide desk lectern', { wood: 'mahog', cw: 25, cd: 16, ch: 13, cth: 17, back: 'inset', base: 'none', shelves: 0, door: 'none', lid: 1, comp: 2.5, os: .75, of: .75, clip: .75, lipEnd: 'square', edge: 'square', win: 'none', motif: 'none', text: '', stock: 'half', join: 'pocket' }],
  fancy: ['Two doors, carved', { wood: 'cherry', cw: 20, cd: 14, ch: 17, cth: 20, back: 'inset', base: 'arch', shelves: 1, door: 'double', doorStyle: 'frame', lid: 1, comp: 2.5, os: 1.5, of: .75, clip: 1, lipEnd: 'clipped', edge: 'round', win: 'none', motif: 'pomegranate', motifAt: 'front', motifS: 4, text: 'שויתי ה׳ לנגדי תמיד', textS: .8, stock: 'board', join: 'dowel' }],
};
const B = q => q.mode === 'board', K = q => !B(q);
const woods = Object.entries(M.WOODS).map(([k, w]) => [k, w.n]);
const GROUPS = [
  ['Your board', 1, B, [ { k: 'yard' }, len('bl', 'Length', 24, 144, .5), len('bw', 'Width', 4, 20, .125), len('bt', 'Thickness', .25, 2, .0625), { k: 'best' }, chk('glue', 'Glue two halves side by side', { h: 'For a narrow board: doubles the depth for one more cut.' }), chk('trim', 'Trim a rough end first') ]],
  ['The stand', 1, B, [ seg('style', 'Design', [['front', 'Closed front'], ['open', 'Open front'], ['door', 'Drop-down door']], { h: q => q.style === 'door' ? 'The door hinges on the bottom board and swings down toward you. One rip frees both the door and the lip.' : q.style === 'front' ? 'The front board stands a little higher than the top, so it is also the book lip. No ripping.' : 'Open toward you for storage. The lip is ripped from the back board: one more cut.' }), chk('dfit', 'Tallest door this board allows', { if: q => q.style === 'door', h: 'Saves a cut. Turn it off to choose a lower front.' }), chk('fill', 'Use the whole board'), len('s', 'Width', 10, 36, .25, { if: q => !q.fill }), { k: 'deg', id: 'th', l: 'Reading angle', min: 8, max: 35 },
    len('lift0', 'Front board off the table', 0, 4, .125, { if: q => q.style === 'front' }), len('hf', 'Height at the front', 4, 16, .125, { if: q => q.style === 'open' || q.style === 'door' && !q.dfit }), len('lip', 'Lip above the surface', .375, 2, .0625), len('ovr', 'Top overhang, each side', 0, 3, .125, { if: q => q.style === 'front' }), chk('shelf', 'Add a bottom or shelf', { if: q => q.style !== 'door' }), len('shelfZ', 'Shelf height', 0, 10, .25, { if: q => q.shelf && q.style !== 'door' }) ]],
  ['Start from a design', 1, K, [{ k: 'looks' }]],
  ['Size', 1, K, [ len('cw', 'Case width', 9, 34, .25), len('cd', 'Case depth', 8, 20, .25), len('ch', 'Height at the front', 6, 40, .25), { k: 'deg', id: 'cth', l: 'Reading angle', min: 5, max: 35 }, len('ct', 'Wood thickness', .5, 1.25, .0625) ]],
  ['Storage and doors', 1, K, [ seg('door', 'Door', [['none', 'None'], ['drop', 'Drop-down'], ['single', 'Single'], ['double', 'Double']]), seg('doorStyle', 'Door face', [['flat', 'Flat'], ['frame', 'Framed']], { if: q => q.door !== 'none' }), seg('shelves', 'Shelves', [[0, '0'], [1, '1'], [2, '2'], [3, '3']], { num: 1 }), chk('lid', 'Lift-up top with a compartment'), len('comp', 'Compartment depth', 1.25, 6, .125, { if: q => q.lid }), seg('back', 'Back', [['inset', 'Solid'], ['ply', 'Thin plywood'], ['open', 'Open']], { if: q => !q.lid }) ]],
  ['Top and book lip', 0, K, [ len('os', 'Overhang, each side', 0, 4, .125), len('of', 'Overhang, front', 0, 2.5, .125), len('clip', 'Lip above the surface', .375, 2, .0625), seg('lipEnd', 'Lip ends', [['square', 'Square'], ['clipped', 'Clipped'], ['rounded', 'Rounded']]), seg('edge', 'Edges', [['square', 'Plain'], ['round', 'Rounded'], ['chamfer', 'Chamfered']]) ]],
  ['Base', 0, K, [ seg('base', 'Base', [['none', 'Plain'], ['slab', 'Base board'], ['arch', 'Arched feet'], ['feet', 'Round feet']]), len('baseO', 'Base margin', 0, 1.5, .125, { if: q => q.base === 'slab' }) ]],
  ['Ornament', 0, null, [ seg('motif', 'Carved motif', [['none', 'None'], ['star', 'Magen David'], ['pomegranate', 'Pomegranate'], ['crown', 'Crown'], ['luchot', 'Luchot']]), seg('motifAt', 'Place it on the', [['front', 'Front or doors'], ['side', 'Sides']], { if: q => q.motif !== 'none' }), len('motifS', 'Motif height', 1.5, 9, .25, { if: q => q.motif !== 'none' }), { k: 'txt', id: 'text', l: 'Inscription', ph: 'A name or a pasuk' }, { k: 'verse' }, len('textS', 'Letter height', .375, 2.5, .0625, { if: q => q.text }), seg('win', 'Window through the sides', [['none', 'None'], ['star', 'Star'], ['circle', 'Round'], ['arch', 'Arch']], { if: K }), len('winS', 'Window size', 1.5, 7, .25, { if: q => K(q) && q.win !== 'none' }) ]],
  ['Your sefer', 0, null, [ { k: 'books' }, len('bh', 'Page height', 5, 18, .25), len('bo', 'Width when open', 7, 30, .25) ]],
  ['Wood and joints', 0, null, [ sel('wood', 'Wood', woods), seg('join', 'Joints', [['screws', 'Screws'], ['pocket', 'Pocket holes'], ['dowel', 'Dowels'], ['dado', 'Dadoes']], { if: K }), sel('stock', 'Buy it as', [['board', 'Boards'], ['quarter', 'Sheet, 2 x 4 ft'], ['half', 'Sheet, 4 x 4 ft'], ['full', 'Sheet, 4 x 8 ft']], { if: K }), len('sl', 'Board length', 36, 144, 1, { if: q => K(q) && q.stock === 'board' }), len('sw', 'Board width', 3, 20, .125, { if: q => K(q) && q.stock === 'board' }), len('kerf', 'Saw kerf', .03125, .25, .03125) ]],
  ['Plan settings', 0, null, [ { k: 'txt', id: 'title', l: 'Plan title', ph: 'My shtender' }, seg('unit', 'Units', [['in', 'Inches'], ['mm', 'Millimetres']]), seg('page', 'PDF paper', [['letter', 'Letter'], ['a4', 'A4']]) ]],
];
const ALL = GROUPS.flatMap(g => g[3]).filter(c => c.id), CT = Object.fromEntries(ALL.map(c => [c.id, c]));
const kerfFmt = v => P.unit === 'mm' ? (v * 25.4).toFixed(1) + ' mm' : M.fmt(v, P), show = c => c.k === 'deg' ? P[c.id] + '\u00b0' : c.id === 'kerf' ? kerfFmt(P[c.id]) : M.fmt(P[c.id], P);
const step = c => P.unit === 'mm' ? (c.st < .05 ? .1 : c.st < .2 ? 1 : 5) / 25.4 : c.st;

const ctlHTML = c => {
  const hint = c.h ? `<p class="hint" data-hint="${c.id}"></p>` : '';
  if (c.k === 'len' || c.k === 'deg') return `<div class="row" data-c="${c.id}"><label for="t-${c.id}">${c.l}</label><input type="text" id="t-${c.id}" autocomplete="off" inputmode="${c.k === 'deg' ? 'decimal' : 'text'}"><input type="range" id="r-${c.id}" aria-label="${c.l}"></div>`;
  if (c.k === 'seg') return `<fieldset class="seg" data-c="${c.id}"><legend>${c.l}</legend><div>${c.o.map(([v, l]) => `<label><input type="radio" name="s-${c.id}" id="s-${c.id}-${v}" value="${v}">${l}</label>`).join('')}</div>${hint}</fieldset>`;
  if (c.k === 'chk') return `<div data-c="${c.id}"><label class="chk"><input type="checkbox" id="c-${c.id}">${c.l}</label>${hint}</div>`;
  if (c.k === 'sel') return `<div data-c="${c.id}"><label class="lab" for="l-${c.id}">${c.l}</label><select id="l-${c.id}">${c.o.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></div>`;
  if (c.k === 'txt') return `<div data-c="${c.id}"><label class="lab" for="x-${c.id}">${c.l}</label><input type="text" id="x-${c.id}" dir="auto" maxlength="60" placeholder="${c.ph}"></div>`;
  if (c.k === 'yard') return `<div><label class="lab" for="yard">Common boards</label><select id="yard"><option value="">Choose, or enter your own below</option>${YARD.map((y, i) => `<option value="${i}">${y[0]}</option>`).join('')}</select></div>`;
  if (c.k === 'best') return `<div><button class="act main" id="best">Find the fewest-cut plan for this board</button></div>`;
  if (c.k === 'looks') return `<div class="seg"><div>${Object.entries(LOOKS).map(([k, v]) => `<button class="act" data-look="${k}">${v[0]}</button>`).join('')}</div></div>`;
  if (c.k === 'verse') return `<div><button class="act" id="verse" lang="he" dir="rtl">שויתי ה׳ לנגדי תמיד</button></div>`;
  if (c.k === 'books') return `<div class="seg"><div>${Object.entries(M.BOOKS).map(([k, v]) => `<button class="act" data-book="${k}">${v[0]}</button>`).join('')}</div><p class="hint" style="margin-top:8px">Typical sizes. Measure your own sefer, lying open.</p></div>`;
};
$('ctl').innerHTML = GROUPS.map((g, i) => `<details id="g${i}" ${g[1] ? 'open' : ''}><summary>${g[0]}</summary><div>${g[3].map(ctlHTML).join('')}</div></details>`).join('');

/* ---------- state ---------- */
const clean = q => { const o = { ...M.DEF }; if (q && typeof q === 'object') for (const k in o) if (typeof q[k] === typeof o[k] && (typeof q[k] !== 'number' || isFinite(q[k]))) o[k] = q[k];
  for (const c of ALL) { if ((c.k === 'len' || c.k === 'deg')) o[c.id] = Math.min(c.max, Math.max(c.min, o[c.id])); if (c.o && !c.o.some(v => String(v[0]) === String(o[c.id]))) o[c.id] = M.DEF[c.id]; } if (!['board', 'cabinet'].includes(o.mode)) o.mode = 'board'; return o; };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) {} hot?.snapshot?.(() => ({ P })); };
const set = (ch, group) => { const now = Date.now(), k = group || Object.keys(ch).join(); if (k !== set.k || now - lastPush > 900) { past.push(JSON.stringify(P)); if (past.length > 200) past.shift(); } set.k = k; lastPush = now; future = []; P = clean({ ...P, ...ch }); say(''); update(); };
const go = (from, to) => { if (!from.length) return; to.push(JSON.stringify(P)); P = clean(JSON.parse(from.pop())); set.k = ''; update(); };
let sayT = 0; const say = t => { $('say').textContent = t; clearTimeout(sayT); if (t) sayT = setTimeout(() => $('say').textContent = '', 7000); };

/* ---------- drawing the page ---------- */
const syncControls = () => {
  GROUPS.forEach((g, i) => { $('g' + i).hidden = !!g[2] && !g[2](P); });
  for (const c of ALL) { const el = document.querySelector(`[data-c="${c.id}"]`); el.hidden = !!c.if && !c.if(P); el.style.display = el.hidden ? 'none' : '';
    if (c.k === 'len' || c.k === 'deg') { const t = $('t-' + c.id), r = $('r-' + c.id); if (document.activeElement !== t) { t.value = show(c); t.removeAttribute('aria-invalid'); } r.min = c.min; r.max = c.max; r.step = c.k === 'deg' ? .5 : 'any'; if (+r.value !== P[c.id]) r.value = P[c.id]; r.setAttribute('aria-valuetext', show(c)); }
    else if (c.k === 'seg') { const i = $(`s-${c.id}-${P[c.id]}`); if (i) i.checked = true; } else if (c.k === 'chk') $('c-' + c.id).checked = !!P[c.id]; else if (c.k === 'sel') $('l-' + c.id).value = P[c.id]; else if (c.k === 'txt') { const x = $('x-' + c.id); if (document.activeElement !== x) x.value = P[c.id]; }
    if (c.h) document.querySelector(`[data-hint="${c.id}"]`).textContent = typeof c.h === 'function' ? c.h(P) : c.h; }
  $('mode-' + P.mode).checked = true; $('undo').disabled = !past.length; $('redo').disabled = !future.length; $('showBook').checked = !!P.showBook;
  const yi = YARD.findIndex(y => Math.abs(y[1] - P.bl) < .02 && Math.abs(y[2] - P.bw) < .02 && Math.abs(y[3] - P.bt) < .02); $('yard').value = yi < 0 ? '' : yi;
};
const svg = (sc, w, hmax, min) => { const W = Math.max(min || 0, Math.floor(w)), g = D2.svg(W, 13), h = D2.render(g, sc, 0, 0, W, hmax); return g.done(h + 2); };
const cell = (l, v) => `<td data-l="${l}">${esc(v)}</td>`;
const sheets = () => {
  const f = v => M.fmt(v, P), W = $('stocks').clientWidth, board = P.mode === 'board';
  $('cutp').textContent = `Red lines are saw cuts, numbered in order. Grain runs along the length of every piece, and the layout allows for a ${kerfFmt(P.kerf)} kerf.`;
  $('stocks').innerHTML = d.stocks.map(s => `<div class="stock"><h3>${esc(s.name)}</h3><div class="scroll">${svg(D2.stock(d, s), board ? W : Math.min(W, 900), board ? 420 : 560, 620)}</div></div>`).join('');
  $('seqbox').hidden = !d.seq.length; $('cut2').style.gridTemplateColumns = d.seq.length ? '' : 'minmax(0,1fr)';
  $('seq').innerHTML = d.seq.map(s => `<li>${s.kind === 'done' ? '<span></span>' : `<i>${s.n}</i>`}<span>${esc(s.say)}</span></li>`).join('');
  $('list').innerHTML = `<thead><tr>${['Part', 'Name', 'Quantity', 'Length', 'Width', 'Thickness'].map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${d.list.map(q => `<tr>${cell('Part', q.id) + cell('Name', q.name) + cell('Quantity', q.qty) + cell('Length', f(q.l)) + cell('Width', f(q.w)) + cell('Thickness', f(q.t))}</tr>`).join('')}</tbody>`;
  const cols = innerWidth < 720 ? 1 : innerWidth <= 1000 ? 2 : 3, vw = (W - 36 * (cols - 1)) / cols;
  $('views').innerHTML = [D2.front(d), D2.side(d), D2.section(d)].map(s => `<div><h3>${s.title}</h3>${svg(s, vw, 400)}</div>`).join('');
  $('partp').textContent = d.parts.some(q => q.pil.length) ? 'Crosses mark screw holes. The screws go through the marked part into the edge of its neighbour.' : 'Finished sizes, before any sanding.';
  const pc = Math.max(1, Math.floor((W + 40) / 340)), pw = (W - 40 * (pc - 1)) / pc;
  $('partg').innerHTML = d.list.map(q => { const s = D2.part(d, q); s.kmax = 14; return `<div><h3>${q.id}. ${esc(q.name)}${q.qty > 1 ? ` (make ${q.qty})` : ''}</h3><p class="hint">${f(q.t)} thick</p>${svg(s, pw, 300)}</div>`; }).join('');
  $('steps').innerHTML = d.steps.map((s, i) => `<li><b>${i + 1}</b><div><h3>${esc(s.h)}</h3><p>${esc(s.t)}</p></div></li>`).join('');
  $('buy').innerHTML = `<thead><tr><th>Item</th><th>Size</th></tr></thead><tbody>${d.buy.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}</tbody>`;
  $('tools').innerHTML = d.tools.map(t => `<li>${esc(t)}</li>`).join('');
};
let raf = 0, tm = 0;
const update = () => {
  d = M.build(P); syncControls(); const f = v => M.fmt(v, P, 1), u = P.unit === 'mm' ? ' mm' : ' in';
  $('msgs').innerHTML = d.msgs.map(m => `<li class="${m.lvl}">${esc(m.t)}</li>`).join('');
  const used = Math.round((1 - d.waste) * 100);
  $('facts').innerHTML = [[d.ok ? d.cuts : 'None', 'Saw cuts'], [d.parts.length, 'Parts'], [d.ok ? used + '%' : 'None', 'Of the wood used'], P.mode === 'board' ? [f(d.S) + u, 'Stand width'] : [P.unit === 'mm' ? (d.weight * .4536).toFixed(1) + ' kg' : Math.round(d.weight) + ' lb', 'Weight, about']].map(([a, b]) => `<div><dt>${b}</dt><dd>${a}</dd></div>`).join('');
  $('openL').style.display = d.doors.length || P.lid && P.mode === 'cabinet' ? '' : 'none'; if ($('openL').style.display) { $('open').value = 0; V3.open = 0; }
  $('pdf').disabled = !d.ok || !!update.busy; cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { V3.book = P.showBook; V3.build(d); }); clearTimeout(tm); tm = setTimeout(sheets, 60); save();
};

/* ---------- events ---------- */
$('ctl').addEventListener('input', e => { const t = e.target, [k, id] = [t.id[0], t.id.slice(2)], c = CT[id];
  if (t.id === 'yard') { const y = YARD[t.value]; if (y) set({ bl: y[1], bw: y[2], bt: y[3], ...(y[0].includes('mm') ? { unit: 'mm' } : {}) }); return; }
  if (t.type === 'range') { const s = c.k === 'deg' ? .5 : step(c); let v = Math.round(t.value / s) * s; if (Math.abs(+t.value - c.max) < s / 2) v = c.max; set({ [id]: +v.toFixed(5) }); }
  else if (t.type === 'radio') { const n = t.name.slice(2); set({ [n]: CT[n].num ? +t.value : t.value }); if ((n === 'door' && t.value !== 'none' || n === 'style' && t.value === 'door') && V3.open < .05) swing(); }
  else if (t.type === 'checkbox') { set({ [id]: t.checked ? 1 : 0 }); if (id === 'lid' && t.checked) swing(); }
  else if (t.tagName === 'SELECT') set({ [id]: t.value });
  else if (k === 'x') set({ [id]: t.value }); });
const commit = t => { const c = CT[t.id.slice(2)]; if (!c) return; const v = c.k === 'deg' ? parseFloat(t.value) : M.parse(t.value, P.unit);
  if (!isFinite(v)) { t.setAttribute('aria-invalid', 'true'); say(`"${t.value}" is not a size. Try 11 1/4, 11.25 or 285 mm.`); return; }
  const q = Math.min(c.max, Math.max(c.min, v)), ch = Math.abs(q - P[c.id]) > 1e-4; t.removeAttribute('aria-invalid'); if (ch) set({ [c.id]: q }); t.value = show(c);
  if (Math.abs(q - v) > 1e-6) say(`${c.l} can be from ${c.k === 'deg' ? c.min + '\u00b0' : M.fmt(c.min, P)} to ${c.k === 'deg' ? c.max + '\u00b0' : M.fmt(c.max, P)}.`); };
$('ctl').addEventListener('focusout', e => { if (e.target.id.startsWith('t-')) commit(e.target); });
$('ctl').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id.startsWith('t-')) { commit(e.target); e.target.select(); } });
$('ctl').addEventListener('focusin', e => { if (e.target.id.startsWith('t-')) e.target.select(); });
$('ctl').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'best') { const q = M.best(P); if (!q) { const n = M.build({ ...P, style: P.style === 'door' ? 'door' : 'front', dfit: 1, glue: 0, fill: 1, shelf: 0, ovr: 0, trim: 0, lift0: 0 }); say(`No design fits this board. ${P.bw < 3.6 ? 'It is too narrow, even glued in two halves.' : `At this width it needs to be about ${M.fmt(Math.min(n.need(11), 1e4), P)} long.`}`); return; }
    set(q, 'best' + Date.now()); say(`Best plan: ${d.cuts} cuts, ${d.parts.length} parts, ${M.fmt(d.S, P)} wide.`); }
  else if (b.dataset.look) { set(LOOKS[b.dataset.look][1], 'look' + Date.now()); if (d.doors.length || P.lid) swing(); }
  else if (b.dataset.book) { const k = b.dataset.book, v = M.BOOKS[k]; set({ book: k, bh: v[1], bo: v[2], showBook: 1 }); }
  else if (b.id === 'verse') set({ text: 'שויתי ה׳ לנגדי תמיד' }); });
document.querySelectorAll('[name=mode]').forEach(r => r.addEventListener('change', () => { set({ mode: r.value }); V3.zoom = 1; }));
$('undo').onclick = () => go(past, future); $('redo').onclick = () => go(future, past);
$('reset').onclick = () => { set({ ...M.DEF, mode: P.mode, unit: P.unit, page: P.page, title: P.title }, 'reset' + Date.now()); say('Back to the starting design. Undo brings yours back.'); };
addEventListener('keydown', e => { if (!(e.ctrlKey || e.metaKey) || e.target.matches('input[type=text]')) return; const k = e.key.toLowerCase(); if (k === 'z') { e.preventDefault(); e.shiftKey ? go(future, past) : go(past, future); } else if (k === 'y') { e.preventDefault(); go(future, past); } });
const VIEWS = { corner: [-.62, .36], front: [0, .12], side: [Math.PI / 2, .08], back: [Math.PI - .5, .3] }, still = matchMedia('(prefers-reduced-motion: reduce)');
const tween = (ms, fn) => { if (still.matches) return fn(1); const t0 = performance.now(), f = t => { const q = Math.min(1, (t - t0) / ms); fn(1 - (1 - q) ** 3); if (q < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); };
document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { const [y, p] = VIEWS[b.dataset.view], a = V3.yaw, c = V3.pitch; V3.zoom = 1; tween(450, q => { V3.yaw = a + (y - a) * q; V3.pitch = c + (p - c) * q; V3.draw(); }); });
document.querySelectorAll('[data-zoom]').forEach(b => b.onclick = () => V3.zoomBy(+b.dataset.zoom));
$('explode').oninput = e => { V3.explode = +e.target.value; V3.draw(); }; $('open').oninput = e => { V3.open = +e.target.value; V3.draw(); };
$('showBook').onchange = e => { set({ showBook: e.target.checked ? 1 : 0 }); };
const swing = () => tween(700, q => { V3.open = .6 * q; $('open').value = V3.open; V3.draw(); });

/* ---------- PDF ---------- */
let dl = null; const inClaude = !!window.claude?.use; const dlReady = inClaude ? window.claude.use('downloads').then(x => dl = x, () => null) : Promise.resolve();
$('pdf').onclick = async () => { const b = $('pdf'); update.busy = 1; b.disabled = true; b.textContent = 'Drawing the plan…'; say('');
  try { await new Promise(r => setTimeout(r, 30)); const doc = PDFPlan.make(d), name = (P.title.trim() || 'My shtender').replace(/[\\/:*?"<>|]+/g, ' ').trim() + ' plan.pdf', blob = doc.output('blob');
    if (inClaude) { if (!dl) await Promise.race([dlReady, new Promise(r => setTimeout(r, 8000))]); if (!dl) throw { code: 'unavailable' }; await dl.save({ filename: name, data: blob }); }
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
    say('The PDF plan is on its way to your downloads.');
  } catch (e) { say(e?.code === 'declined' ? 'The download was cancelled.' : e?.code === 'rate_limited' ? 'A download is already waiting for your answer.' : e?.code ? 'This view cannot save files. Open the page on claude.ai in a browser, signed in, to download the PDF.' : 'The PDF could not be made. Undo your last change and try again.'); if (!e?.code) console.error(e); }
  finally { update.busy = 0; b.textContent = 'Download PDF plan'; b.disabled = !d.ok; } };

/* ---------- start ---------- */
const start = s => { let q = s?.P; if (!q) try { q = JSON.parse(localStorage.getItem(KEY)); } catch (e) {} P = clean(q); if (!V3.d0) { V3.d0 = 1; if (typeof THREE === 'undefined' || !V3.init($('view'), $('labs'))) $('nogl').style.display = 'block'; } update(); };
if (hot?.ready) hot.ready(start); else start(hot?.data);
let lw = 0; const ro = new ResizeObserver(() => { const w = $('stocks').clientWidth; if (Math.abs(w - lw) > 4) { lw = w; clearTimeout(tm); tm = setTimeout(sheets, 80); } }); ro.observe($('stocks'));
document.fonts?.load(`700 40px "Frank Ruhl Libre"`, 'ש').then(() => document.fonts.load('13px Barlow')).then(() => P && update(), () => {});
}
