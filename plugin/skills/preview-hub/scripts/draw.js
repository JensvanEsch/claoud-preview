#!/usr/bin/env node
/* Checks a diagram for the Preview hub and draws it as the hub will, on a phone and on a laptop.
     node draw.js diagram.json -o preview.png
   The check needs nothing but Node. The picture needs Playwright with Chromium, and elkjs, which it fetches from npm once. */
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const { check } = require('./diagram.js');
const ELK = '0.11.1', args = process.argv.slice(2), o = args.indexOf('-o'), out = o < 0 ? null : args.splice(o, 2)[1], file = args[0];
if (!file) { console.error('Usage: node draw.js diagram.json -o preview.png'); process.exit(2); }

const spec = JSON.parse(fs.readFileSync(file, 'utf8')), bad = check(spec);
if (bad.length) { console.log('Not ready to post:\n- ' + bad.join('\n- ')); process.exit(1); }
console.log('The content is fine.');
if (!out) process.exit(0);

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
    const size = await page.evaluate(async spec => {
      const elk = new ELK(), r = {};
      for (const [id, width] of [['a', 326], ['b', 704]]) { const d = await HubDiagram.draw(spec, { width, elk, least: 1 }); document.getElementById(id).append(d.svg); r[id] = [Math.round(d.width), Math.round(d.height), +d.text.toFixed(1)]; }
      return r; }, spec);
    await page.screenshot({ path: out, fullPage: true });
    console.log(`Phone: ${size.a[0]} × ${size.a[1]}, smallest text ${size.a[2]} px. Laptop: ${size.b[0]} × ${size.b[1]}, smallest text ${size.b[2]} px.\nLook at ${out} before you post it: phone on the left, laptop on the right.`);
    if (size.a[2] < 11.5) { console.log('Not ready to post: the text is too small on a phone. Use fewer boxes side by side, shorter labels, or split the diagram.'); process.exitCode = 1; }
    else if (size.a[1] > 900) console.log('It is taller than a phone screen. Consider fewer boxes.');
  } catch (e) { console.log('No picture: ' + String(e.message).split('\n')[0] + '\nThe content was checked, so it may be posted. Look at it on the hub if you can.'); }
  await browser?.close();
})();
