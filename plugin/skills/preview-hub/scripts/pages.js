#!/usr/bin/env node
/* Turns the texts in a project's docs/hub into the records behind its pages on the Preview hub, and back.
     node pages.js <project folder> --hub <listing> [--hub <listing> …] -o <new folder>
   A listing is all records of the collection roadmaps, architectures, software or twins, from db_query as a file. Only the pages
   with a listing are handled.
   - A text that the project lacks is made from the record on the hub.
   - A text that differs from the hub is checked and written as a record, ready for db_write_files.
   - When the hub holds something this branch never had, it is saved as <page>.hub.md to merge first. After that,
     --replace <page> writes yours over it.
   Needs Node and git, nothing else. */
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { check } = require('./diagram.js');
const FOLDER = 'docs/hub', APP = /^https:\/\/claude\.ai\/(?:code\/)?artifact\/[\w-]+$/;
const note = what => `<!-- ${what} on the Preview hub. Edit it here. The preview-hub skill checks it and puts it on the hub. -->`;

/* Markdown: headings, paragraphs, lists and code blocks, each with its line. */
function blocks(text) {
  const out = [], lines = text.replace(/\r\n?/g, '\n').replace(/<!--[\s\S]*?-->/g, c => c.replace(/[^\n]/g, '')).split('\n');
  for (let i = 0, open = null; i < lines.length; i++) {
    const s = lines[i], at = i + 1, fence = /^(`{3,}|~{3,})/.exec(s);
    if (fence) { const body = []; while (++i < lines.length && !lines[i].startsWith(fence[1])) body.push(lines[i]); out.push({ kind: 'code', text: body.join('\n'), at }); open = null; continue; }
    const head = /^(#{1,6})\s+(.*?)\s*#*$/.exec(s), item = /^(?:[-*+]|\d+[.)])\s+(.*)$/.exec(s);
    if (!s.trim()) open = null;
    else if (head) { out.push({ kind: 'h' + head[1].length, text: head[2], at }); open = null; }
    else if (item) out.push(open = { kind: 'item', text: item[1].trim(), at });
    else if (open) open.text += ' ' + s.trim();
    else out.push(open = { kind: 'text', text: s.trim(), at });
  }
  return out;
}
class Bad extends Error { constructor(list) { super(list.join('\n')); this.list = [].concat(list); } }
const joined = (was, t) => was ? was + ' ' + t : t;
const diagram = b => { try { return JSON.parse(b.text); } catch (e) { throw new Bad([`Line ${b.at}: this diagram is not valid JSON: ${e.message}`]); } };
const pretty = d => {
  const order = ['type', 'id', 'from', 'to', 'at', 'wait', 'w', 'on', 'label', 'text', 'note', 'in', 'state', 'exact', 'more', 'states', 'groups', 'who', 'lanes', 'nodes', 'links', 'steps', 'parts'];
  const place = k => { const i = order.indexOf(k); return i < 0 ? 99 : i; };
  const one = v => Array.isArray(v) ? `[${v.map(one).join(', ')}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort((a, b) => place(a) - place(b)).map(k => `${JSON.stringify(k)}: ${one(v[k])}`).join(', ')}}` : JSON.stringify(v);
  return '```json\n{' + Object.keys(d).sort((a, b) => place(a) - place(b)).map(k => `${JSON.stringify(k)}: ` + (Array.isArray(d[k]) ? `[\n   ${d[k].map(one).join(',\n   ')}]` : one(d[k]))).join(',\n ') + '}\n```';
};
const measure = (bad, max) => (where, t, n) => { if (typeof t !== 'string' || !t) bad.push(`${where} has no text.`); else if (t.length > n) bad.push(`${where} is ${t.length} characters, at most ${n}. ${max}`); };

const roadmap = {
  collection: 'roadmaps',
  read(text) {
    const r = { goal: '', stages: [] };
    for (const b of blocks(text)) {
      if (b.kind === 'h1') continue;
      const goal = b.kind === 'text' && /^(?:\*\*Goal:?\*\*:?|Goal:)\s*(.+)$/.exec(b.text), s = b.kind === 'item' && /^\[([ xX])\]\s+\*\*(.+?)\*\*(\s+\(now\))?(?::\s*(.+))?$/.exec(b.text);
      if (goal) r.goal = goal[1];
      else if (s) r.stages.push({ title: s[2], state: s[1] !== ' ' ? 'done' : s[3] ? 'now' : 'next', ...s[4] && { note: s[4] } });
      else throw new Bad([`Line ${b.at}: "${b.text.slice(0, 50)}" does not belong in a roadmap. A stage is "- [ ] **Title** (now): note", with [x] when it is done.`]);
    }
    return r;
  },
  write: r => `# Roadmap\n\n${note('The top of this project')}\n\n**Goal:** ${r.goal}\n\n${r.stages.map(s => `- [${s.state === 'done' ? 'x' : ' '}] **${s.title}**${s.state === 'now' ? ' (now)' : ''}${s.note ? ': ' + s.note : ''}`).join('\n')}\n`,
  check(r) {
    const bad = [], size = measure(bad, 'Say it shorter.'), now = r.stages.filter(s => s.state === 'now');
    size('The goal', r.goal, 60);
    if (r.stages.length < 4 || r.stages.length > 7) bad.push(`There are ${r.stages.length} stages. Use 4 to 7.`);
    for (const s of r.stages) { size(`The title "${s.title}"`, s.title, 28); if (s.note || s.state === 'now') size(`The note of "${s.title}"`, s.note, 160); }
    if (now.length > 2) bad.push(`${now.length} stages are "now". Normally that is one, and never more than two.`);
    if (!now.length && r.stages.some(s => s.state === 'next')) bad.push('No stage is marked (now).');
    return bad;
  }
};

const architecture = {
  collection: 'architectures',
  read(text) {
    const a = { intro: '', diagram: null, parts: [] }; let p = null;
    for (const b of blocks(text)) {
      const stray = why => { throw new Bad([`Line ${b.at}: ${why}`]); };
      if (b.kind === 'h1') continue;
      if (b.kind === 'h2') {
        const own = /^(.*?)\s+\(box ([\w-]+)\)$/.exec(b.text), name = own ? own[1] : b.text, box = (a.diagram?.nodes || []).find(n => own ? n.id === own[2] : n.label === name);
        if (!box) stray(`"${b.text}" is not the label of a box in the first diagram.`);
        a.parts.push(p = { id: box.id, ...name !== box.label && { title: name }, text: '' });
      } else if (b.kind === 'code') { const to = p || a; if (to.diagram) stray('one diagram is enough here. Split the part, or put the rest in details.'); to.diagram = diagram(b); }
      else if (b.kind === 'text') { if (p) { if (p.details) stray('put the text of a part above its details.'); p.text = joined(p.text, b.text); } else a.intro = joined(a.intro, b.text); }
      else if (b.kind === 'item' && p) {
        const d = /^\*\*(.+?)\*\*(?:\s+\(`(.+?)`\))?:\s*(.+)$/.exec(b.text); if (!d) stray('a detail is "- **Name** (`path/to/file`): text". The file may be left out.');
        (p.details ||= []).push({ name: d[1], text: d[3], ...d[2] && { file: d[2] } });
      } else stray(`"${b.text.slice(0, 50)}" does not belong here.`);
    }
    return a;
  },
  write: a => `# Architecture\n\n${note('The Architecture tab')}\n\n${a.intro}\n\n${pretty(a.diagram)}\n` + a.parts.map(p => {
    const label = a.diagram.nodes.find(n => n.id === p.id)?.label;
    return `\n## ${p.title && p.title !== label ? `${p.title} (box ${p.id})` : label}\n\n${p.text}\n` + (p.diagram ? `\n${pretty(p.diagram)}\n` : '') + (p.details?.length ? `\n${p.details.map(d => `- **${d.name}**${d.file ? ` (\`${d.file}\`)` : ''}: ${d.text}`).join('\n')}\n` : '');
  }).join(''),
  check(a, root) {
    const bad = [], nodes = a.diagram?.nodes || [], used = new Set(), text = measure(bad, 'Say it shorter, or move it one level down.');
    const known = (where, x, keys) => { for (const k of Object.keys(x)) if (!keys.includes(k)) bad.push(`${where} has an unknown field "${k}". It takes ${keys.join(', ')}.`); };
    known('The architecture', a, ['intro', 'diagram', 'parts', 'updatedAt']);
    text('The intro', a.intro, 240);
    if (a.diagram?.type !== 'flow') bad.push('The first diagram shows the whole system, so its type is flow.');
    bad.push(...check(a.diagram).map(t => 'Whole system: ' + t));
    const parts = Array.isArray(a.parts) ? a.parts : [];
    if (!parts.length || parts.length > 8) bad.push(`There are ${parts.length} parts. Explain 1 to 8 boxes of the first diagram.`);
    for (const p of parts) {
      const w = `Part "${p.id}"`; known(w, p, ['id', 'title', 'text', 'diagram', 'details']);
      if (!nodes.some(n => n.id === p.id)) bad.push(`${w} is not a box in the first diagram.`);
      if (used.has(p.id)) bad.push(`${w} is there twice.`); used.add(p.id);
      if (p.title != null) text(`The title of ${w}`, p.title, 40);
      text(`The text of ${w}`, p.text, 360);
      if (p.diagram) bad.push(...check(p.diagram).map(t => `${w}: ${t}`));
      const details = Array.isArray(p.details) ? p.details : [];
      if (!p.diagram && !details.length) bad.push(`${w} goes no deeper than the first diagram. Give it a diagram, details or both.`);
      if (details.length > 8) bad.push(`${w} has ${details.length} details, at most 8.`);
      details.forEach((d, i) => {
        const x = `Detail ${i + 1} of ${w}`; known(x, d, ['name', 'text', 'file']); text(`The name of ${x}`, d.name, 40); text(x, d.text, 240);
        if (d.file == null) return;
        if (typeof d.file !== 'string' || /^[/.]|:/.test(d.file)) bad.push(`The file of ${x} must be a path from the project folder, such as "src/main.c".`);
        else if (root && !fs.existsSync(path.join(root, d.file))) bad.push(`${x} names ${d.file}, which is not on this branch.`);
      });
    }
    const order = parts.map(p => nodes.findIndex(n => n.id === p.id)); if (order.some((n, i) => i && n < order[i - 1])) bad.push('Put the parts in the order of their boxes.');
    return bad;
  }
};

/* The code in layers: each ## heading is a layer, from the top one down, and each item in it a module, with what it uses at the end */
const slug = t => String(t).normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const software = {
  collection: 'software',
  read(text) {
    const s = { intro: '', layers: [] }, wait = []; let l = null;
    for (const b of blocks(text)) {
      const stray = why => { throw new Bad([`Line ${b.at}: ${why}`]); };
      if (b.kind === 'h1') continue;
      if (b.kind === 'h2') s.layers.push(l = { title: b.text, text: '', modules: [] });
      else if (b.kind === 'text') { if (l?.modules.length) stray('put the text of a layer above its modules.'); const to = l || s, k = l ? 'text' : 'intro'; to[k] = joined(to[k], b.text); }
      else if (b.kind === 'item' && l) {
        const d = /^\*\*(.+?)\*\*(?:\s+\(`(.+?)`\))?:\s*(.+)$/.exec(b.text); if (!d) stray('a module is "- **Name** (`path/to/file`): what it does. Uses: Other module (why)". Without a file it stands outside the project.');
        const [, does, uses] = /^(.*?)(?:(?:^|\s+)Uses:\s*(.+?)\.?)?$/.exec(d[3]), m = { id: slug(d[1]), name: d[1], text: does, ...d[2] && { file: d[2] }, uses: [] };
        for (const u of uses ? uses.split(/,\s*(?![^(]*\))/) : []) { const [, name, why] = /^(.+?)(?:\s+\((.+)\))?$/.exec(u.trim()); m.uses.push({ to: name, ...why && { why } }); }
        wait.push([m, b.at]); l.modules.push(m);
      } else stray(`"${b.text.slice(0, 50)}" does not belong here.`);
    }
    const lost = [];
    for (const [m, at] of wait) for (const u of m.uses) { const to = wait.find(([o]) => o.name === u.to)?.[0]; if (to) u.to = to.id; else lost.push(`Line ${at}: "${m.name}" uses "${u.to}", which is not the name of a module.`); }
    if (lost.length) throw new Bad(lost);
    return s;
  },
  write(s) {
    const names = new Map(s.layers.flatMap(l => l.modules).map(m => [m.id, m.name]));
    return `# Software architecture\n\n${note('The Software Architecture tab')}\n\n${s.intro}\n` + s.layers.map(l => `\n## ${l.title}\n${l.text ? `\n${l.text}\n` : ''}\n${l.modules.map(m =>
      `- **${m.name}**${m.file ? ` (\`${m.file}\`)` : ''}: ${m.text}${m.uses.length ? ` Uses: ${m.uses.map(u => names.get(u.to) + (u.why ? ` (${u.why})` : '')).join(', ')}.` : ''}`).join('\n')}\n`).join('');
  },
  check(s, root) {
    const bad = [], text = measure(bad, 'Say it shorter.'), all = s.layers.flatMap(l => l.modules), ids = new Set(), touched = new Set(), n = all.reduce((a, m) => a + m.uses.length, 0);
    text('The intro', s.intro, 240);
    if (s.layers.length < 2 || s.layers.length > 6) bad.push(`There are ${s.layers.length} layers. Use 2 to 6.`);
    if (all.length > 16) bad.push(`There are ${all.length} modules, at most 16. Merge files that do one job together.`);
    if (n > 24) bad.push(`There are ${n} uses, at most 24. Leave out what does not help to understand the whole.`);
    for (const l of s.layers) {
      text(`The title of layer "${l.title}"`, l.title, 28); if (l.text) text(`The text of layer "${l.title}"`, l.text, 240);
      if (!l.modules.length || l.modules.length > 6) bad.push(`Layer "${l.title}" has ${l.modules.length} modules. Use 1 to 6.`);
    }
    for (const m of all) {
      const w = `Module "${m.name}"`; text(`The name of ${w}`, m.name, 22); text(`The text of ${w}`, m.text, 240);
      if (!m.id) bad.push(`${w} needs a letter or digit in its name.`); else if (ids.has(m.id)) bad.push(`${w} has the same name as another module.`); ids.add(m.id);
      if (/[,()]/.test(m.name)) bad.push(`${w} may not have a comma or brackets in its name.`);
      if (new Set(m.uses.map(u => u.to)).size < m.uses.length) bad.push(`${w} names something it uses twice.`);
      for (const u of m.uses) { if (u.to === m.id) bad.push(`${w} uses itself.`); if (u.why != null) text(`Why ${w} uses "${u.to}"`, u.why, 40); touched.add(m.id).add(u.to); }
      if (m.file == null) continue;
      if (/^[/.]|:/.test(m.file)) bad.push(`The file of ${w} must be a path from the project folder, such as "src/main.c".`);
      else if (root && !fs.existsSync(path.join(root, m.file))) bad.push(`${w} names ${m.file}, which is not on this branch.`);
    }
    for (const m of all) if (!touched.has(m.id)) bad.push(`Module "${m.name}" is not connected. Say what it uses or what uses it, or leave it out.`);
    if (all.length && !all.some(m => m.file)) bad.push('No module names its file.');
    return bad;
  }
};

/* Each twin is a record of its own, so this page is a list. Text below a ### heading is for whoever updates the twin, not for the hub. */
const stamp = t => new Date(t).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
const twins = {
  collection: 'twins',
  read(text) {
    const list = []; let t = null, own = false;
    for (const b of blocks(text)) {
      if (b.kind === 'h1') continue;
      if (b.kind === 'h2') { list.push(t = { id: '', title: b.text, caption: '', artifact: '', updatedAt: 0 }); own = false; continue; }
      if (/^h[3-6]$/.test(b.kind)) own = true;
      if (own) continue;
      const f = t && b.kind === 'item' && /^(Id|Link|Last changed):\s*<?(.+?)>?$/.exec(b.text);
      if (f && f[1] === 'Id') t.id = f[2]; else if (f && f[1] === 'Link') t.artifact = f[2];
      else if (f) t.updatedAt = Date.parse(f[2].replace(/^(\d{4}-\d\d-\d\d) (\d\d:\d\d) UTC$/, '$1T$2Z'));
      else if (t && b.kind === 'text') t.caption = joined(t.caption, b.text);
      else throw new Bad([`Line ${b.at}: "${b.text.slice(0, 50)}" does not belong here. A twin has a text, then "- Id:", "- Link:" and "- Last changed:". Put notes below a ### heading.`]);
    }
    return list;
  },
  write: list => `# Digital twins\n\n${note('The twin buttons')}\n` + list.map(t => `\n## ${t.title}\n\n${t.caption}\n\n- Id: ${t.id}\n- Link: <${t.artifact}>\n- Last changed: ${stamp(t.updatedAt)}\n\n### How to update it\n\nNot written down yet: where its source is, and how to build, test and publish it.\n`).join(''),
  check(list) {
    const bad = [], size = measure(bad, 'Say it shorter.');
    if (new Set(list.map(t => t.id)).size < list.length) bad.push('Two twins have the same id.');
    for (const t of list) {
      const w = `Twin "${t.title}"`; size(`The title of ${w}`, t.title, 40); size(`The text of ${w}`, t.caption, 240);
      if (!/^[a-z0-9][a-z0-9-]*$/.test(t.id)) bad.push(`${w} needs an id of small letters, digits and hyphens.`);
      if (!APP.test(t.artifact)) bad.push(`${w} needs the link of its artifact, exactly as publishing returned it.`);
      if (!(t.updatedAt > 0)) bad.push(`${w} needs a line such as "- Last changed: 2027-01-04 18:00 UTC".`);
    }
    return bad;
  }
};
const pages = { roadmap, architecture, software, twins };
module.exports = { pages, Bad };
if (require.main !== module) return;

const fail = t => { console.log(t); process.exit(1); };
const args = process.argv.slice(2), opt = { '--hub': [], '--replace': [], '-o': [], '--project': [] }, rest = [];
while (args.length) { const a = args.shift(); if (opt[a]) opt[a].push(args.shift()); else rest.push(a); }
const [folder] = rest, [out] = opt['-o'];
if (rest.length !== 1 || !out || !opt['--hub'].length || opt['--replace'].some(p => !pages[p])) { console.error('Usage: node pages.js <project folder> --hub <listing> … -o <new folder> [--replace roadmap|architecture|software|twins] [--project <id>]'); process.exit(2); }
const git = (...a) => { try { return execFileSync('git', ['-C', folder, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1e8 }); } catch { return null; } };
const root = git('rev-parse', '--show-toplevel')?.trim(); if (!root) fail(`${folder}: not a git repository`);
const to = path.resolve(out); if (fs.existsSync(to) && fs.readdirSync(to).length) fail(`${to}: not empty`);
if ((to + path.sep).startsWith(root + path.sep)) fail('Write the records outside the project folder, or they become part of it.');
const origin = /github\.com[:/][\w.-]+\/([\w.-]+?)(?:\.git)?\/?$/.exec((git('remote', 'get-url', 'origin') || '').trim());
const project = opt['--project'][0] || (origin ? origin[1] : path.basename(root)).toLowerCase();

const listings = opt['--hub'].map(f => { const t = fs.readFileSync(f, 'utf8').trim(); return t.startsWith('[') ? JSON.parse(t) : t.split('\n').filter(l => l.trim()).map(l => JSON.parse(l)); }), records = listings.flat();
const kindOf = d => d.stages ? 'roadmap' : d.layers ? 'software' : d.parts ? 'architecture' : d.artifact && !d.kind ? 'twins' : null;
const hub = { roadmap: [], architecture: [], software: [], twins: [] };
for (const r of records) { const k = kindOf(r.data); if (k && (k === 'twins' ? r.data.project : r.id) === project) hub[k].push(r); }
const listed = new Set(records.map(r => kindOf(r.data))), empty = listings.some(l => !l.length);  // the records tell which collection a listing is; an empty one could be any
const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
const sorted = v => Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v;
const plain = (name, r) => name === 'twins' ? { id: r.id.replace(project + '-', ''), title: r.data.title, caption: r.data.caption, artifact: r.data.artifact, updatedAt: Math.floor(r.data.updatedAt / 6e4) * 6e4 } : (({ updatedAt, ...d }) => d)(r.data);
function versions(name) {                                              // every version of the text that this branch has had
  const file = `${FOLDER}/${name}.md`;
  return (git('log', '--full-history', '--format=%H', '-n', '200', '--', file) || '').split('\n').filter(Boolean).flatMap(h => { try { return [pages[name].read(git('show', `${h}:${file}`))]; } catch { return []; } });
}

const writes = [], bad = [], made = [], merge = [], say = [];
fs.mkdirSync(to, { recursive: true });
for (const [name, page] of Object.entries(pages)) {
  const file = path.join(root, FOLDER, name + '.md'), there = hub[name].sort((a, b) => a.id < b.id ? -1 : 1), theirs = there.map(r => plain(name, r)), label = `${FOLDER}/${name}.md`;
  if (!listed.has(name) && !empty) { if (fs.existsSync(file)) say.push(`${label}: not compared, there is no listing of ${page.collection}.`); continue; }
  const asText = () => page.write(name === 'twins' ? theirs : theirs[0]);
  if (!fs.existsSync(file)) {
    if (there.length) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, asText()); made.push(label); } else say.push(`${label}: not there, and no record of it in the listings.`);
    continue;
  }
  let mine; try { mine = page.read(fs.readFileSync(file, 'utf8')); } catch (e) { if (!(e instanceof Bad)) throw e; bad.push(...e.list.map(t => `${label}: ${t}`)); continue; }
  const wrong = page.check(mine, root); if (wrong.length) { bad.push(...wrong.map(t => `${label}: ${t}`)); continue; }
  const list = name === 'twins' ? mine : [mine], old = versions(name).flat(), lost = there.filter((r, i) => name === 'twins' && !mine.some(t => t.id === theirs[i].id));
  const pairs = list.map(m => { const i = name === 'twins' ? theirs.findIndex(t => t.id === m.id) : theirs.length - 1; return [m, there[i], theirs[i]]; });
  const strange = pairs.filter(([m, r, t]) => r && !same(m, t) && !old.some(v => same(v, t)));
  const gone = lost.filter(r => !old.some(v => v.id === plain(name, r).id));
  if ((strange.length || gone.length) && !opt['--replace'].includes(name)) { fs.writeFileSync(path.join(to, name + '.hub.md'), asText()); merge.push([name, path.join(to, name + '.hub.md')]); continue; }
  for (const r of lost) say.push(`twins/${r.id} is still on the hub, but not in ${label}. Delete the record only if the user wants the button gone.`);
  let n = 0;
  for (const [m, r, t] of pairs) {
    if (r && same(m, t)) continue;
    const { id, ...d } = m, data = name === 'twins' ? { project, ...d } : { ...m, updatedAt: Date.now() }, f = path.join(to, name === 'twins' ? `twin-${id}.json` : name + '.json');
    fs.writeFileSync(f, JSON.stringify(data)); writes.push({ op: 'set', path: `${page.collection}/${project}${name === 'twins' ? '-' + id : ''}`, file_path: f, ...r && { ifVersion: r.version } }); n++;
  }
  if (!n) say.push(`${label}: the hub is up to date.`);
}
for (const t of say) console.log(t);
if (made.length) console.log(`Made from the hub: ${made.join(', ')}. Commit ${made.length > 1 ? 'them' : 'it'} before you change anything in ${made.length > 1 ? 'them' : 'it'}.${made.some(f => /twins/.test(f)) ? ' Write in twins.md how each twin is updated.' : ''}`);
for (const [name, f] of merge) console.log(`${FOLDER}/${name}.md: the hub holds something that this branch never had, probably from another branch or session. It is in ${f}. Take over what is newer there, commit, and run this again with --replace ${name}.`);
if (bad.length) console.log('Not ready for the hub:\n- ' + bad.join('\n- '));
if (writes.length) console.log(`Write ${writes.length > 1 ? 'these' : 'this'} in one call to db_write_files:\n${JSON.stringify(writes, null, 1)}`);
process.exitCode = bad.length || merge.length ? 1 : 0;
