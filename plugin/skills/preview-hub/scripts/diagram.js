/* Draws the diagrams of the Preview hub from data, so that every project's diagrams look the same and stay readable.
   The hub loads this file as a script; draw.js in this folder uses it to check and preview a diagram before it is posted.

   HubDiagram.check(spec)            → a list of problems in plain words, empty when the diagram may be posted
   HubDiagram.draw(spec, {width, height, least, zoom, elk}) → {svg, width, height, text}: an SVG element that fits the
                                       width, and the size in pixels of its smallest text. To fit the height it shrinks no
                                       further than `least` of its full size, and to fill the place it grows up to `zoom`. The format is in ../SKILL.md */
(function (root) {
'use strict';
const INK = '#1f2a2e', SOFT = '#566065', FAINT = '#8b9497', PAPER = '#f4f3ef', GROUT = '#d8d4cc', AREA = '#e6e3db';
const STATES = {
  works: { fill: '#b9f9ec', edge: INK, mark: 'M3.5 8.5l3 3 6-7' },
  partly: { fill: '#ffe39b', edge: INK, mark: 'M8 3a5 5 0 0 1 0 10', half: 'M8 3a5 5 0 0 0 0 10z' },
  missing: { fill: '#fff', edge: FAINT, dash: '5 4', mark: 'M4 8h8' },
  broken: { fill: '#ffcfc7', edge: '#b3261e', mark: 'M4 4l8 8M12 4l-8 8' },
};
const FAMILY = 'Inter, system-ui, -apple-system, "Segoe UI", Helvetica, Arial, sans-serif';
const BIG = { size: 16, line: 20, weight: 600 }, SMALL = { size: 14, line: 18, weight: 400 };

/* ---------- what may be posted ---------- */
const LIMITS = { nodes: 9, groups: 3, links: 12, who: 4, steps: 9, lanes: 4, parts: 9 };
const CODE = /[_{}<>\\]|\(\)|::|->|=>|\b0x[0-9a-f]+\b|\.(c|h|cpp|py|js|ts|json|html|ino)\b/i;
function check(d) {
  const bad = [], say = t => bad.push(t);
  if (!d || typeof d !== 'object' || Array.isArray(d)) return ['The diagram must be an object with a type.'];
  const list = k => Array.isArray(d[k]) ? d[k] : [];
  const words = (where, t, max, must) => {
    if (t == null || t === '') { if (must) say(`${where} has no text.`); return; }
    if (typeof t !== 'string') return say(`${where} must be text.`);
    if (t.length > max) say(`${where} is ${t.length} characters, at most ${max}: "${t}". Say it shorter, or move the detail to "more".`);
    if (CODE.test(t)) say(`${where} is a code name: "${t}". Say what it does in plain words; the code name can go in "more".`);
  };
  const state = (where, s) => { if (s != null && !Object.hasOwn(STATES, s)) say(`${where} has state "${s}". Use ${Object.keys(STATES).join(', ')}.`); else if (s && !d.states?.[s]) say(`Say what "${s}" means here, in "states": {"${s}": "Ran on the board"}.`); };
  const more = (where, t) => { if (t != null && (typeof t !== 'string' || t.length > 300)) say(`"more" of ${where} must be text of at most 300 characters.`); };
  const many = k => { if (list(k).length > LIMITS[k]) say(`${list(k).length} ${k}, at most ${LIMITS[k]}. Merge what the reader does not need apart, or make a second diagram that answers its own question.`); };
  const known = (where, x, keys) => { for (const k of Object.keys(x)) if (!keys.includes(k)) say(`${where} has an unknown field "${k}". It takes ${keys.join(', ')}.`); };
  const ids = (k, what) => { const s = new Set(); for (const x of list(k)) { if (typeof x.id !== 'string' || !x.id) say(`Every ${what} needs an id.`); else if (s.has(x.id)) say(`The id "${x.id}" is used twice.`); s.add(x.id); } return s; };
  for (const [k, t] of Object.entries(d.states || {})) { if (!Object.hasOwn(STATES, k)) say(`"states" has "${k}". Use ${Object.keys(STATES).join(', ')}.`); words(`The meaning of "${k}"`, t, 32, true); }
  if (d.type === 'flow') {
    known('The diagram', d, ['type', 'nodes', 'links', 'groups', 'states']);
    many('nodes'); many('groups'); many('links');
    const nodes = ids('nodes', 'box'), groups = ids('groups', 'group'), used = new Set(), touched = new Set();
    if (nodes.size < 2) say('A flow needs at least two boxes. For less, a sentence is better.');
    for (const g of list('groups')) { known(`Group "${g.id}"`, g, ['id', 'label']); words(`Group "${g.id}"`, g.label, 24, true); if (nodes.has(g.id)) say(`"${g.id}" is both a box and a group.`); }
    for (const n of list('nodes')) {
      const w = `Box "${n.id}"`; known(w, n, ['id', 'label', 'note', 'in', 'state', 'more']);
      words(w, n.label, 24, true); words(`The note of box "${n.id}"`, n.note, 30); state(w, n.state); more(w, n.more);
      if (n.in != null) { if (!groups.has(n.in)) say(`${w} is in "${n.in}", which is not a group.`); used.add(n.in); }
    }
    for (const g of groups) if (!used.has(g)) say(`Group "${g}" is empty.`);
    for (const l of list('links')) {
      const w = `The arrow ${l.from} to ${l.to}`; known(w, l, ['from', 'to', 'label', 'state']); words(w, l.label, 22); state(w, l.state);
      for (const e of [l.from, l.to]) { if (!nodes.has(e)) say(`${w}: "${e}" is not a box.`); touched.add(e); }
      if (l.from === l.to) say(`${w} goes nowhere. Put it in "more".`);
    }
    for (const n of nodes) if (!touched.has(n)) say(`Box "${n}" has no arrow. Connect it or leave it out.`);
    const links = list('links'), plain = links.filter(l => !l.label).length;
    if (links.length > 2 && plain > links.length / 2) say(`${plain} of ${links.length} arrows have no label. Say what goes along them.`);
  } else if (d.type === 'sequence') {
    known('The diagram', d, ['type', 'who', 'steps', 'states']);
    many('who'); many('steps');
    const who = ids('who', 'participant'); if (who.size < 2) say('A sequence needs at least two participants.');
    for (const w of list('who')) { known(`Participant "${w.id}"`, w, ['id', 'label', 'more']); words(`Participant "${w.id}"`, w.label, 18, true); more(`"${w.id}"`, w.more); }
    if (!list('steps').length) say('A sequence needs steps.');
    list('steps').forEach((s, i) => {
      const w = `Step ${i + 1}`;
      if (s.wait != null) { known(w, s, ['wait']); return words(w, s.wait, 40, true); }
      known(w, s, ['from', 'to', 'at', 'text', 'state', 'more']); words(w, s.text, 44, true); state(w, s.state); more(w, s.more);
      const ends = s.at != null ? [s.at] : [s.from, s.to]; for (const e of ends) if (!who.has(e)) say(`${w}: "${e}" is not a participant.`);
      if (s.at == null && s.from === s.to) say(`${w} goes from "${s.from}" to itself. Use {"at": "${s.from}", "text": …}.`);
    });
  } else if (d.type === 'timing') {
    known('The diagram', d, ['type', 'lanes', 'exact', 'states']);
    many('lanes'); if (!list('lanes').length) say('A timing diagram needs lanes.');
    const sums = new Set();
    for (const l of list('lanes')) {
      const w = `Lane "${l.label}"`, parts = Array.isArray(l.parts) ? l.parts : []; known(w, l, ['label', 'parts', 'more']); words(w, l.label, 30, true); more(w, l.more);
      if (parts.length < 2) say(`${w} needs at least two parts.`);
      if (parts.length > LIMITS.parts) say(`${w} has ${parts.length} parts, at most ${LIMITS.parts}.`);
      for (const p of parts) { known(`A part of ${w}`, p, ['w', 'on', 'text']); if (!(p.w > 0)) say(`Every part of ${w} needs a width "w" above 0.`); words(`A part of ${w}`, p.text, 14); }
      sums.add(Math.round(parts.reduce((a, p) => a + (+p.w || 0), 0) * 1000));
    }
    if (sums.size > 1) say('The parts of every lane must add up to the same width, or the lanes do not line up.');
  } else say(`The type is "${d.type}". Use flow, sequence or timing.`);
  return bad;
}

/* ---------- drawing ---------- */
const NS = 'http://www.w3.org/2000/svg';
function el(name, attrs, ...kids) {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs || {})) if (v != null) e.setAttribute(k, v);
  e.append(...kids.filter(k => k != null)); return e;
}
let ruler;
const width = (t, f) => { ruler ??= document.createElement('canvas').getContext('2d'); ruler.font = `${f.weight} ${f.size}px ${FAMILY}`; return ruler.measureText(t).width; };
function split(t, f, max) {
  const lines = []; let now = '';
  for (const word of String(t).split(/\s+/)) { const next = now ? now + ' ' + word : word; if (now && width(next, f) > max) { lines.push(now); now = word; } else now = next; }
  return now ? [...lines, now] : lines;
}
function wrap(t, f, max) {
  let lines = split(t, f, max);
  for (let m = max * .95; lines.length > 1 && m > max * .4; m *= .95) { const even = split(t, f, m); if (even.length > lines.length) break; lines = even; }   // lines of about the same length
  return { lines, f, w: Math.ceil(Math.max(0, ...lines.map(l => width(l, f)))), h: lines.length * f.line };
}
/* Lines of text; x is their left side, middle or right side, as `anchor` says, and y the top */
const write = (b, x, y, anchor, color) => el('g', {}, ...b.lines.map((l, i) => {
  const t = el('text', { x, y: y + i * b.f.line + b.f.line / 2 + b.f.size * .355, 'font-size': b.f.size, 'font-weight': b.f.weight, 'text-anchor': anchor || 'start', fill: color || INK });
  t.textContent = l; return t; }));
const badge = (state, x, y) => { const s = STATES[state]; return el('g', { transform: `translate(${x} ${y})`, stroke: s.edge, 'stroke-width': s.half ? 1.8 : 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
  el('path', { d: s.mark, fill: 'none' }), s.half ? el('path', { d: s.half, fill: s.edge }) : null); };
const box = (x, y, w, h, state) => el('rect', { x, y, width: w, height: h, rx: 8, fill: state ? STATES[state].fill : '#fff', stroke: state ? STATES[state].edge : INK, 'stroke-width': 1.6, 'stroke-dasharray': state && STATES[state].dash });
function arrow(points, faded, tint) {
  const p = points.filter((a, i) => !i || a.x !== points[i - 1].x || a.y !== points[i - 1].y), color = tint || (faded ? FAINT : INK);
  const z = p[p.length - 1], y = p[p.length - 2], L = Math.hypot(z.x - y.x, z.y - y.y) || 1, ux = (z.x - y.x) / L, uy = (z.y - y.y) / L;
  let d = `M${p[0].x} ${p[0].y}`;
  for (let i = 1; i < p.length - 1; i++) {                                       // rounded corners
    const a = p[i - 1], b = p[i], c = p[i + 1], la = Math.hypot(b.x - a.x, b.y - a.y), lc = Math.hypot(c.x - b.x, c.y - b.y), r = Math.min(9, la / 2, lc / 2);
    d += `L${b.x - (b.x - a.x) / la * r} ${b.y - (b.y - a.y) / la * r}Q${b.x} ${b.y} ${b.x + (c.x - b.x) / lc * r} ${b.y + (c.y - b.y) / lc * r}`;
  }
  d += `L${z.x - ux * 8} ${z.y - uy * 8}`;
  return el('g', {}, el('path', { d, fill: 'none', stroke: color, 'stroke-width': 2, 'stroke-dasharray': faded ? '5 4' : null }),
    el('path', { d: `M${z.x} ${z.y}L${z.x - ux * 10 - uy * 5.5} ${z.y - uy * 10 + ux * 5.5}L${z.x - ux * 10 + uy * 5.5} ${z.y - uy * 10 - ux * 5.5}Z`, fill: color }));
}
const tap = (g, title, more, key) => { g.setAttribute('data-key', key); g.setAttribute('data-title', title); if (more) g.setAttribute('data-more', more); return g; };

function legend(spec, used, w) {
  const g = el('g', {}); let x = 0, y = 0, most = 0;                             // w = 1 puts every line below the other
  for (const s of Object.keys(STATES)) if (used.has(s)) {
    const t = wrap(spec.states?.[s] || s, SMALL, Math.max(w - 26, 180)), need = 26 + t.w;
    if (x && x + need > w) { x = 0; y += 26; }
    const r = box(x + 1, y + 1, 16, 16, s); r.setAttribute('rx', 3); r.setAttribute('stroke-dasharray', STATES[s].dash ? '3 2' : 'none');
    g.append(r, el('g', { transform: `translate(${x + 3.4} ${y + 3.4}) scale(.7)` }, badge(s, 0, 0)), write(t, x + 25, y, 'start', SOFT));
    most = Math.max(most, x + need); x += need + 18; y += t.h - SMALL.line;
  }
  return { g, w: most, h: used.size ? y + 20 : 0 };
}

async function flow(spec, opt, dir, most) {
  const blocks = new Map(), nodes = spec.nodes || [], links = spec.links || [];
  for (const n of nodes) {
    const label = wrap(n.label, BIG, most), note = n.note ? wrap(n.note, SMALL, most) : null, inner = Math.max(label.w, note?.w || 0), mark = n.state ? 24 : 0;
    blocks.set(n.id, { label, note, inner, mark, w: Math.max(92, inner + mark + 26), h: Math.max(46, label.h + (note ? note.h + 2 : 0) + 20) });
  }
  const leaf = n => ({ id: 'n:' + n.id, width: blocks.get(n.id).w, height: blocks.get(n.id).h }), tags = links.map(l => l.label ? wrap(l.label, SMALL, 130) : null);
  const graph = { id: 'root', layoutOptions: {
    'elk.algorithm': 'layered', 'elk.direction': dir, 'elk.hierarchyHandling': 'INCLUDE_CHILDREN', 'elk.edgeRouting': 'ORTHOGONAL', 'elk.padding': '[top=2,left=2,bottom=2,right=2]',
    'elk.spacing.nodeNode': 18, 'elk.layered.spacing.nodeNodeBetweenLayers': dir === 'DOWN' ? 24 : 30, 'elk.spacing.edgeNode': 16, 'elk.spacing.edgeEdge': 14, 'elk.layered.spacing.edgeNodeBetweenLayers': 12,
    'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES', 'elk.layered.cycleBreaking.strategy': 'MODEL_ORDER', 'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX', 'elk.layered.nodePlacement.favorStraightEdges': 'true',
    'org.eclipse.elk.json.edgeCoords': 'ROOT', 'org.eclipse.elk.json.shapeCoords': 'ROOT' },
  children: [], edges: links.map((l, i) => ({ id: 'e' + i, sources: ['n:' + l.from], targets: ['n:' + l.to],
    labels: tags[i] ? [{ id: 'l' + i, text: l.label, width: tags[i].w + 14, height: tags[i].h + 4, layoutOptions: { 'elk.edgeLabels.inline': 'true', 'elk.edgeLabels.placement': 'CENTER' } }] : [] })) };
  const groups = new Map();
  for (const n of nodes) {
    if (n.in == null) { graph.children.push(leaf(n)); continue; }
    if (!groups.has(n.in)) {
      const t = wrap((spec.groups || []).find(g => g.id === n.in)?.label || n.in, { ...SMALL, weight: 600 }, 220);
      const g = { id: 'g:' + n.in, title: t, children: [], layoutOptions: { 'elk.padding': `[top=${t.h + 18},left=12,bottom=12,right=12]`, 'elk.nodeSize.constraints': 'MINIMUM_SIZE', 'elk.nodeSize.minimum': `(${t.w + 28},40)` } };
      groups.set(n.in, g); graph.children.push(g);
    }
    groups.get(n.in).children.push(leaf(n));
  }
  const out = await opt.elk.layout(graph), at = new Map(), layer = [el('g', {}), el('g', {}), el('g', {}), el('g', {})];
  (function walk(list) { for (const c of list || []) { at.set(c.id, c); walk(c.children); } })(out.children);
  for (const [id, g] of groups) {
    const b = at.get('g:' + id);
    const y = b.y + 10, clear = x => !(out.edges || []).some(e => (e.sections || []).some(s => { const p = [s.startPoint, ...(s.bendPoints || []), s.endPoint];
      return p.some((q, i) => i && Math.min(q.x, p[i - 1].x) < x + g.title.w + 5 && Math.max(q.x, p[i - 1].x) > x - 5 && Math.min(q.y, p[i - 1].y) < y + g.title.h && Math.max(q.y, p[i - 1].y) > y); }));
    const x = [b.x + 14, b.x + b.width - 14 - g.title.w, b.x + (b.width - g.title.w) / 2].find(clear) ?? b.x + 14;        // where no arrow runs through the title
    layer[0].append(el('rect', { x: b.x, y: b.y, width: b.width, height: b.height, rx: 12, fill: AREA }));
    layer[2].append(el('rect', { x: x - 3, y, width: g.title.w + 6, height: g.title.h, fill: AREA }), write(g.title, x, y, 'start', SOFT));
  }
  for (const e of out.edges || []) {
    const i = +e.id.slice(1), l = links[i], s = e.sections?.[0]; if (!s) continue;
    const g = arrow([s.startPoint, ...(s.bendPoints || []), s.endPoint], l.state === 'missing'); g.setAttribute('data-ends', l.from + ' ' + l.to); layer[1].append(g);
    const t = e.labels?.[0]; if (!t) continue;
    layer[2].append(el('g', { 'data-ends': l.from + ' ' + l.to }, el('rect', { x: t.x, y: t.y, width: t.width, height: t.height, rx: 6, fill: '#fff' }), write(tags[i], t.x + t.width / 2, t.y + 2, 'middle', INK)));
  }
  for (const n of nodes) {
    const b = blocks.get(n.id), p = at.get('n:' + n.id), left = p.x + (b.w - b.inner - b.mark) / 2, top = p.y + (b.h - b.label.h - (b.note ? b.note.h + 2 : 0)) / 2, mid = left + b.mark + b.inner / 2, one = !b.mark;
    const x = one ? mid : left + b.mark, side = one ? 'middle' : 'start';
    layer[3].append(tap(el('g', {}, box(p.x, p.y, b.w, b.h, n.state), n.state ? badge(n.state, left, top + 2) : null, write(b.label, x, top, side), b.note ? write(b.note, x, top + b.label.h + 2, side, SOFT) : null), n.label, n.more, n.id));
  }
  return { g: el('g', {}, ...layer), w: Math.ceil(out.width), h: Math.ceil(out.height) };
}

function sequence(spec, W) {
  const who = spec.who || [], g = el('g', {}), lines = el('g', {}), GUT = 30, col = (W - GUT) / Math.max(1, who.length), X = new Map(who.map((w, i) => [w.id, GUT + col * (i + .5)]));
  const heads = who.map(w => wrap(w.label, BIG, col - 22)), hh = Math.max(...heads.map(h => h.h)) + 20;
  g.append(lines); let y = hh + 18, no = 0;
  for (const s of spec.steps || []) {
    if (s.wait != null) {
      const t = wrap(s.wait, SMALL, W - GUT - 30);
      g.append(el('rect', { x: GUT, y, width: W - GUT, height: t.h + 14, rx: 8, fill: AREA }), write(t, GUT + (W - GUT) / 2, y + 7, 'middle', SOFT)); y += t.h + 32; continue;
    }
    const here = s.at != null, a = X.get(here ? s.at : s.from), b = X.get(here ? s.at : s.to), span = Math.abs(b - a), t = wrap(s.text, { ...BIG, size: 15, line: 19, weight: 500 }, Math.min(W - GUT - 26, here ? 190 : Math.max(span - 12, 170)));
    const mid = Math.max(GUT + t.w / 2 + 10, Math.min(W - t.w / 2 - 10, (a + b) / 2)), mark = here && s.state ? 24 : 0, part = el('g', {}), top = y;
    if (here) {
      const w = t.w + mark + 22, x = Math.max(GUT, Math.min(W - w - 1, a - w / 2));
      part.append(box(x, y, w, t.h + 16, s.state)); if (mark) part.append(badge(s.state, x + 11, y + 9.5));
      part.append(write(t, x + 11 + mark, y + 8)); y += t.h + 34;
    } else {
      part.append(el('rect', { x: mid - t.w / 2 - 5, y, width: t.w + 10, height: t.h, fill: PAPER }), write(t, mid, y, 'middle')); y += t.h + (s.state === 'broken' ? 16 : 9);
      const faded = s.state === 'missing'; part.append(arrow([{ x: a, y }, { x: b + (b > a ? -1 : 1), y }], faded));
      if (s.state === 'broken') { const m = (a + b) / 2; part.append(el('circle', { cx: m, cy: y, r: 11, fill: STATES.broken.fill, stroke: STATES.broken.edge, 'stroke-width': 1.6 }), badge('broken', m - 8, y - 8)); }
      y += s.state === 'broken' ? 28 : 24;
    }
    const num = wrap(String(++no), { ...SMALL, weight: 600 }, 30);
    part.append(el('rect', { x: 0, y: top, width: 20, height: 20, rx: 3, fill: INK }), write(num, 10, top + 1, 'middle', '#b9f9ec'));
    g.append(tap(part, `${no}. ${s.text}`, s.more, 's' + no));
  }
  who.forEach((w, i) => {
    const x = X.get(w.id); lines.append(el('path', { d: `M${x} ${hh}V${y - 4}`, stroke: FAINT, 'stroke-width': 1.5, 'stroke-dasharray': '2 5' }));
    g.append(tap(el('g', {}, box(x - (col - 8) / 2, 1, col - 8, hh - 2), write(heads[i], x, (hh - heads[i].h) / 2, 'middle')), w.label, w.more, w.id));
  });
  return { g, w: W, h: y };
}

function timing(spec, W) {
  const g = el('g', {}); let y = 0;
  for (const l of spec.lanes || []) {
    const name = wrap(l.label, { ...BIG, size: 15 }, W), lane = el('g', {}), total = l.parts.reduce((a, p) => a + p.w, 0), H = 38, low = [];
    lane.append(write(name, 0, y)); y += name.h + 8;
    const fit = l.parts.map(p => { const w = p.w / total * W, t = p.text ? wrap(p.text, SMALL, 999) : null; return { p, w, t, out: t && t.w + 8 > w }; }), under = fit.some(f => f.out);
    let x = 0, last = null;
    for (const [i, f] of fit.entries()) {
      if (f.p.on) lane.append(el('rect', { x: x + 1, y, width: f.w - 2, height: H, fill: STATES.works.fill, stroke: INK, 'stroke-width': 2 }));
      else { lane.append(el('path', { d: `M${x} ${y + H}H${x + f.w}`, stroke: INK, 'stroke-width': 2 })); if (i && i < fit.length - 1 && f.t && !f.out && f.w > f.t.w + 46) for (const s of [-1, 1]) { const m = x + f.w / 2, end = m + s * (f.w / 2 - 5); lane.append(el('path', { d: `M${m + s * (f.t.w / 2 + 7)} ${y + H / 2}H${end}M${end - s * 5} ${y + H / 2 - 4}L${end} ${y + H / 2}L${end - s * 5} ${y + H / 2 + 4}`, fill: 'none', stroke: FAINT, 'stroke-width': 1.6 })); } }
      if (f.t && !f.out) lane.append(write(f.t, x + f.w / 2, y + (H - f.t.h) / 2, 'middle')); else if (f.t) low.push([f.t, Math.max(f.t.w / 2, Math.min(W - f.t.w / 2, x + f.w / 2))]);
      x += f.w;
    }
    low.sort((a, b) => a[1] - b[1]); let rows = 0;                                 // labels too wide for their part go below it, on a second row if they meet
    for (const [t, m] of low) { const r = last && m - t.w / 2 < last.end + 6 && last.row === 0 ? 1 : 0; lane.append(write(t, m, y + H + 4 + r * t.h, 'middle')); last = { end: m + t.w / 2, row: r }; rows = Math.max(rows, r + 1); }
    g.append(tap(lane, l.label, l.more, l.label)); y += H + (under ? rows * SMALL.line + 4 : 0) + 22;
  }
  if (!spec.exact) { const t = wrap('The widths are not to scale.', SMALL, W); g.append(write(t, 0, y - 6, 'start', SOFT)); y += t.h + 2; }
  return { g, w: W, h: y - 6 };
}

/* Software in layers: each layer a band over the full width, its modules in rows, and a line from each module to what it uses.
   ELK places and connects the modules, with one partition per row; the space for the titles is put in afterwards.
   `bare` leaves out the lines to what is outside the project, for a narrow screen; a tap still finds those modules */
async function layers(spec, opt, per, most, W, roomy, bare) {
  const NAME = { size: 15, line: 19, weight: 600 }, list = spec.layers || [], blocks = new Map(), rows = [], links = [], hidden = [], PAD = 12, own = new Set(list.flatMap(l => l.modules || []).filter(m => m.file).map(m => m.id));
  for (const l of list) for (const m of l.modules || []) (m.uses || []).forEach((u, i) => (bare && !own.has(u.to) ? hidden : links).push([m.id, u.to, i]));
  for (const [k, l] of list.entries()) {
    const own = l.modules || [], inside = new Set(own.map(m => m.id)), depth = new Map(), deep = (m, seen) => {        // what a layer uses itself comes below its user
      if (depth.has(m.id)) return depth.get(m.id); if (seen.has(m.id)) return 0;
      const d = Math.max(0, ...own.filter(o => inside.has(m.id) && (o.uses || []).some(u => u.to === m.id)).map(o => deep(o, new Set([...seen, m.id])) + 1)); depth.set(m.id, d); return d; };
    const order = own.map((m, i) => [m, deep(m, new Set()), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(x => x[0]), n = Math.ceil(order.length / per);
    for (let r = 0, at = 0; r < n; r++) { const size = Math.ceil((order.length - at) / (n - r)); for (const m of order.slice(at, at += size)) rows.push([m, k, k * 100 + r]); }
  }
  for (const [m] of rows) {
    const label = wrap(m.name, NAME, most), base = String(m.file || '').replace(/\/$/, '').split('/').pop(), note = base && base !== m.name ? wrap(base, SMALL, most + 24) : null;
    blocks.set(m.id, { label, note, w: Math.max(84, label.w + 22, (note?.w || 0) + 18), h: label.h + (note ? note.h + 1 : 0) + 16 });
  }
  const tall = Math.max(...[...blocks.values()].map(b => b.h));       // lines may only run together when they end at the same module
  const out = await opt.elk.layout({ id: 'root', layoutOptions: {
    'elk.algorithm': 'layered', 'elk.direction': 'DOWN', 'elk.edgeRouting': 'ORTHOGONAL', 'elk.partitioning.activate': 'true', 'elk.padding': `[top=${PAD},left=${PAD},bottom=${PAD},right=${PAD}]`, 'elk.separateConnectedComponents': 'false',
    'elk.spacing.nodeNode': roomy ? 44 : 14, 'elk.layered.spacing.nodeNodeBetweenLayers': 22, 'elk.spacing.edgeNode': roomy ? 18 : 8, 'elk.spacing.edgeEdge': roomy ? 14 : 7, 'elk.layered.spacing.edgeNodeBetweenLayers': 12, 'elk.layered.spacing.edgeEdgeBetweenLayers': 7,
    'elk.layered.nodePlacement.strategy': 'BRANDES_KOEPF', 'elk.layered.nodePlacement.bk.fixedAlignment': 'BALANCED', 'elk.layered.thoroughness': '30' },
  children: rows.map(([m, , row]) => ({ id: m.id, width: blocks.get(m.id).w, height: tall, layoutOptions: { 'elk.partitioning.partition': String(row), 'elk.portConstraints': 'FIXED_SIDE' },
    ports: [{ id: m.id + ' in', layoutOptions: { 'elk.port.side': 'NORTH' } }, ...(m.uses || []).map((u, i) => ({ id: m.id + ' ' + i, layoutOptions: { 'elk.port.side': 'SOUTH' } }))] })),
  edges: links.map(([a, b, n], i) => ({ id: 'e' + i, sources: [a + ' ' + n], targets: [b + ' in'] })) });
  const at = new Map(out.children.map(c => [c.id, c])), bands = list.map((l, k) => { const own = rows.filter(r => r[1] === k).map(r => at.get(r[0].id)); return { l, top: Math.min(...own.map(c => c.y)), end: Math.max(...own.map(c => c.y + c.height)) }; });
  const HEAD = 30, room = Math.max(W, out.width), dx = (room - out.width) / 2, move = y => y + bands.filter(b => y >= b.top - .5).length * HEAD;
  const paths = (out.edges || []).map(e => { const s = e.sections[0]; return [s.startPoint, ...(s.bendPoints || []), s.endPoint].map(q => ({ x: q.x + dx, y: move(q.y) })); });
  const under = el('g', {}), lines = el('g', {}), names = el('g', {}), over = el('g', {});
  for (const b of bands) {
    const y = move(b.top) - HEAD, t = wrap(b.l.title, { ...SMALL, weight: 600 }, 999), clear = x => !paths.some(p => p.some((q, i) => i && Math.min(q.x, p[i - 1].x) < x + t.w + 6 && Math.max(q.x, p[i - 1].x) > x - 6 && Math.min(q.y, p[i - 1].y) < y + 22 && Math.max(q.y, p[i - 1].y) > y));
    let x = 12; for (let c = 12; c + t.w < room - 8; c += 6) if (clear(c)) { x = c; break; }                              // from the left, the first place without a line through it
    under.append(el('rect', { x: 0, y: y - 3, width: room, height: move(b.end - 1) - y + 14, rx: 10, fill: AREA }));
    names.append(el('rect', { x: x - 4, y: y + 3, width: t.w + 8, height: 19, fill: AREA }), write(t, x, y + 3, 'start', SOFT));
  }
  (out.edges || []).forEach((e, i) => { const [a, b] = links[+e.id.slice(1)], g = arrow(paths[i], false, own.has(b) ? null : FAINT); g.setAttribute('data-ends', a + ' ' + b); lines.append(g); });
  for (const [a, b] of hidden) lines.append(el('g', { 'data-ends': a + ' ' + b }));
  for (const [m] of rows) {
    const b = blocks.get(m.id), c = at.get(m.id), x = c.x + dx, y = move(c.y), top = y + (tall - b.label.h - (b.note ? b.note.h + 1 : 0)) / 2, r = box(x, y, b.w, tall);
    if (!m.file) { r.setAttribute('fill', PAPER); r.setAttribute('stroke', FAINT); }                                    // not in the project itself
    over.append(tap(el('g', {}, r, write(b.label, x + b.w / 2, top, 'middle'), b.note ? write(b.note, x + b.w / 2, top + b.label.h + 1, 'middle', SOFT) : null), m.name, m.text, m.id));
  }
  return { g: el('g', {}, under, lines, names, over), w: Math.ceil(room), h: Math.ceil(move(bands[bands.length - 1].end) + 12), bare: hidden.length > 0 };
}

/* Fits the diagram to a width. A flow is laid out in several ways, and the one with the largest text on this screen wins */
async function draw(spec, opt) {
  try { await Promise.all([600, 500, 400].map(w => document.fonts.load(`${w} 16px Inter`))); } catch { /* the fallback font will do */ }
  const W = Math.max(240, opt.width - 4), H = opt.height || Math.max(620, W * .8), zoom = opt.zoom || 1, least = opt.least || .92, wide = W >= 560;
  const used = new Set([...(spec.nodes || []), ...(spec.links || []), ...(spec.steps || [])].map(x => x.state).filter(s => STATES[s])); let best, side;
  if (spec.type === 'flow') for (const dir of wide ? ['RIGHT', 'DOWN'] : ['DOWN']) for (const most of [170, 130, 104]) {
    const r = await flow(spec, opt, dir, most), fits = W / r.w, tall = r.h + (used.size && !(wide && dir === 'DOWN') ? 64 : 0), s = Math.min(zoom, fits, Math.max(H / tall, Math.min(fits, least)));
    const score = s * Math.min(1, H / (tall * s)) ** .5 * (most === 170 ? 1.03 : 1) * (dir === 'RIGHT' ? 1.1 : 1) * (s < .78 ? .3 : 1);   // rather scroll than small text
    if (!best || score > best.score) best = { ...r, s, score, dir };
  } else if (spec.type === 'layers') {
    for (const bare of wide ? [false] : [false, true]) for (const per of wide ? [5, 4, 3] : [3, 2]) for (const most of [150, 110, 84]) {
      if (bare && best.s * SMALL.size >= 11.5 && !best.bare) break;                  // every line fits
      const r = await layers(spec, opt, per, most, W, wide, bare), s = Math.min(1, W / r.w), score = s * (r.h * s > 1000 ? .9 : 1) + per * .02 + most * .0002;
      if (!best || score > best.score) best = { ...r, s, score };
    }
  } else {
    const make = spec.type === 'sequence' ? sequence : timing; best = { ...make(spec, Math.min(W, 640)), s: 1 };
    best.s = Math.min(zoom, Math.max(1, Math.min(W / best.w, H / (best.h + 40))));
  }
  if (used.size && wide && best.dir === 'DOWN' && best.w * best.s + 260 < W) {      // room for the legend beside it
    side = legend(spec, used, 1); side.g.setAttribute('transform', `translate(${best.w + 32} 4)`);
  }
  const key = side ? { h: 0 } : legend(spec, used, Math.max(best.w, Math.min(W / best.s, 260)));
  const w = side ? best.w + 32 + side.w : Math.max(best.w, key.h ? Math.min(W / best.s, 260) : 0), h = best.h + (key.h ? key.h + 18 : 0) + 2;
  if (key.h) key.g.setAttribute('transform', `translate(2 ${best.h + 18})`);
  if (!side) best.g.setAttribute('transform', `translate(${(w - best.w) / 2} 0)`);
  const svg = el('svg', { viewBox: `-2 -2 ${w + 4} ${h + 4}`, width: Math.round((w + 4) * best.s), height: Math.round((h + 4) * best.s), role: 'img', 'font-family': FAMILY }, best.g, side ? side.g : key.g);
  return { svg, width: (w + 4) * best.s, height: (h + 4) * best.s, text: SMALL.size * best.s, bare: !!best.bare };
}

const api = { check, draw, STATES: Object.keys(STATES) };
if (typeof module === 'object' && module.exports) module.exports = api; else root.HubDiagram = api;
})(typeof self !== 'undefined' ? self : this);
