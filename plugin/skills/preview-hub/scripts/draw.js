#!/usr/bin/env node
/* Checks a diagram for the Preview hub and draws it as the hub will, on a phone and on a laptop.
     node draw.js diagram.json -o preview.png
   It does the same for an architecture, a file with "intro", "diagram" and "parts": one picture for the whole
   system, preview.png, and one for each part with a diagram, preview-<id of the part>.png.
   The check needs nothing but Node. The picture needs Playwright with Chromium, and elkjs, which it fetches from npm once. */
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const { check } = require('./diagram.js');
const ELK = '0.11.1', args = process.argv.slice(2), o = args.indexOf('-o'), out = o < 0 ? null : args.splice(o, 2)[1], file = args[0];
if (!file) { console.error('Usage: node draw.js diagram.json -o preview.png'); process.exit(2); }

function checkArchitecture(a) {
  const bad = [], say = t => bad.push(t), nodes = a.diagram?.nodes || [], used = new Set();
  const text = (where, t, max) => { if (typeof t !== 'string' || !t) say(`${where} has no text.`); else if (t.length > max) say(`${where} is ${t.length} characters, at most ${max}. Say it shorter, or move it one level down.`); };
  const known = (where, x, keys) => { for (const k of Object.keys(x)) if (!keys.includes(k)) say(`${where} has an unknown field "${k}". It takes ${keys.join(', ')}.`); };
  known('The architecture', a, ['intro', 'diagram', 'parts', 'updatedAt']);
  text('The intro', a.intro, 240);
  if (a.diagram?.type !== 'flow') say('The first diagram shows the whole system, so its type is flow.');
  bad.push(...check(a.diagram).map(t => 'Whole system: ' + t));
  const parts = Array.isArray(a.parts) ? a.parts : [];
  if (!parts.length || parts.length > 8) say(`There are ${parts.length} parts. Explain 1 to 8 boxes of the first diagram.`);
  for (const p of parts) {
    const w = `Part "${p.id}"`; known(w, p, ['id', 'title', 'text', 'diagram', 'details']);
    if (!nodes.some(n => n.id === p.id)) say(`${w} is not a box in the first diagram.`);
    if (used.has(p.id)) say(`${w} is there twice.`); used.add(p.id);
    if (p.title != null) text(`The title of ${w}`, p.title, 40);
    text(`The text of ${w}`, p.text, 360);
    if (p.diagram) bad.push(...check(p.diagram).map(t => `${w}: ${t}`));
    const details = Array.isArray(p.details) ? p.details : [];
    if (!p.diagram && !details.length) say(`${w} goes no deeper than the first diagram. Give it a diagram, details or both.`);
    if (details.length > 8) say(`${w} has ${details.length} details, at most 8.`);
    details.forEach((d, i) => { const x = `Detail ${i + 1} of ${w}`; known(x, d, ['name', 'text', 'file']); text(`The name of ${x}`, d.name, 40); text(x, d.text, 240);
      if (d.file != null && (typeof d.file !== 'string' || /^[/.]|:/.test(d.file))) say(`The file of ${x} must be a path from the project folder, such as "src/main.c".`); });
  }
  const order = parts.map(p => nodes.findIndex(n => n.id === p.id)); if (order.some((n, i) => i && n < order[i - 1])) say('Put the parts in the order of their boxes.');
  return bad;
}

const spec = JSON.parse(fs.readFileSync(file, 'utf8')), whole = !!spec.parts, bad = whole ? checkArchitecture(spec) : check(spec);
if (bad.length) { console.log('Not ready to post:\n- ' + bad.join('\n- ')); process.exit(1); }
console.log('The content is fine.');
if (!out) process.exit(0);
const next = id => out.replace(/(\.\w+)?$/, m => `-${id}${m}`);
const pictures = whole ? [['The whole system', spec.diagram, out], ...spec.parts.filter(p => p.diagram).map(p => [`Part "${p.id}"`, p.diagram, next(p.id)])] : [['', spec, out]];

function elk() {
  const dir = path.join(os.tmpdir(), 'preview-hub-elkjs-' + ELK), js = path.join(dir, 'node_modules/elkjs/lib/elk.bundled.js');
  if (!fs.existsSync(js)) { fs.mkdirSync(dir, { recursive: true }); execFileSync('npm', ['install', '--prefix', dir, '--no-save', '--ignore-scripts', '--no-audit', '--no-fund', 'elkjs@' + ELK], { stdio: 'ignore', shell: process.platform === 'win32' }); }
  return js;
}
(async () => {
  let browser;
  try {
    const { chromium } = require('playwright');
    browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1160, height: 700 }, deviceScaleFactor: 1.5 });
    await page.setContent('<!DOCTYPE html><style>body{margin:0;padding:16px;background:#d8d4cc;display:flex;gap:16px;align-items:start;width:max-content}div{background:#f4f3ef;padding:16px;box-sizing:border-box}svg{display:block;margin:auto}</style><div id="a" style="width:358px"></div><div id="b" style="width:736px"></div>');
    await page.addScriptTag({ path: elk() }); await page.addScriptTag({ path: path.join(__dirname, 'diagram.js') });
    for (const [name, spec, to] of pictures) {
    const size = await page.evaluate(async spec => {
      const elk = new ELK(), r = {};
      for (const [id, width] of [['a', 326], ['b', 704]]) { const d = await HubDiagram.draw(spec, { width, elk, least: 1 }); document.getElementById(id).replaceChildren(d.svg); r[id] = [Math.round(d.width), Math.round(d.height), +d.text.toFixed(1)]; }
      return r; }, spec);
    await page.screenshot({ path: to, fullPage: true });
    console.log(`${name && name + '. '}Phone: ${size.a[0]} × ${size.a[1]}, smallest text ${size.a[2]} px. Laptop: ${size.b[0]} × ${size.b[1]}, smallest text ${size.b[2]} px.\nLook at ${to} before you post it: phone on the left, laptop on the right.`);
    if (size.a[2] < 11.5) { console.log('Not ready to post: the text is too small on a phone. Use fewer boxes side by side, shorter labels, or split the diagram.'); process.exitCode = 1; }
    else if (size.a[1] > 900) console.log('It is taller than a phone screen. Consider fewer boxes.');
    }
  } catch (e) { console.log('No picture: ' + String(e.message).split('\n')[0] + '\nThe content was checked, so it may be posted. Look at it on the hub if you can.'); }
  await browser?.close();
})();
