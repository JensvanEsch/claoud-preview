// Opens hub/index.html against invented data and saves screenshots, so the page can be checked before publishing.
//   node dev/check.js <folder with blob files> <three@0.147.0 package folder> <output folder>
// Blob files used by the data below: img1 (PNG), svg1 (SVG), model1 (mesh2json.py output).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const [blobs, three, out] = process.argv.slice(2);
const TYPES = { img1: 'image/png', svg1: 'image/svg+xml', model1: 'application/json' };

function mock() {
  const now = Date.now(), min = 60e3;
  const data = {
    projects: { alpha: { name: 'Sample arm' }, beta: { name: 'Sample shop' }, gamma: { name: 'Sample generator' } },
    tasks: {
      t1: { project: 'alpha', title: 'Design the motor bracket for the shoulder joint', state: 'working', now: 'Checking the bracket against the motor flange before exporting the print files.', updatedAt: now - 2 * min, sessionUrl: 'https://claude.ai/code/session_x', steps: [{ text: 'Model the bracket', done: true }, { text: 'Add bolt pattern', done: true }, { text: 'Check fit with the motor', done: false }, { text: 'Export print files', done: false }] },
      t2: { project: 'beta', title: 'Add a checkout page', state: 'needs-you', now: 'Which payment methods should the first version accept?', updatedAt: now - 25 * min },
      t3: { project: 'gamma', title: 'Sweep the magnet spacing', state: 'done', now: 'The narrowest spacing gives the smoothest output.', updatedAt: now - 26 * 60 * min },
      t4: { project: 'gamma', title: 'Read the measurement files', state: 'working', now: 'Parsing <b>row 3</b>', updatedAt: now - 5 * 60 * min },
    },
    results: {
      r1: { project: 'alpha', task: 't1', kind: 'model', title: 'Bracket with motor', caption: 'Flange holes line up with the motor.', asset: 'model1', createdAt: now - 2 * min },
      r2: { project: 'alpha', task: 't1', kind: 'schematic', title: 'How the hub works', caption: 'Every project posts to one page.', asset: 'svg1', createdAt: now - 9 * min },
      r3: { project: 'alpha', task: 't1', kind: 'image', title: 'Deflection under load', caption: 'Two load cases over time.', asset: 'img1', createdAt: now - 12 * min },
      r4: { project: 'beta', task: 't2', kind: 'output', title: 'Checkout totals', caption: 'Output of the new price function.', text: 'item            qty   price\n---------------------------\nposter set       2    49.90\nframe            1    19.00\n---------------------------\ntotal                118.80\n<script>alert(1)<\/script>', createdAt: now - 30 * min },
      r5: { project: 'gamma', task: 't3', kind: 'image', title: 'Ripple against spacing', caption: '', asset: 'img1', createdAt: now - 26 * 60 * min },
      r6: { project: 'gamma', task: 't3', kind: 'image', title: 'Deleted file', caption: '', asset: 'gone', createdAt: now - 27 * 60 * min },
      r7: { project: 'beta', task: 'lost', kind: 'image', title: 'Result without a task', caption: '', asset: 'img1', createdAt: now - 50 * 60 * min },
    },
  };
  const subs = [];
  const query = (name, order, dir, max = 1e9) => ({
    orderBy: (f, d) => query(name, f, d, max), limit: n => query(name, order, dir, n),
    onSnapshot(cb) {
      const send = () => {
        let docs = Object.entries(data[name]).map(([id, d]) => ({ id, exists: true, data: () => d }));
        if (order) docs.sort((a, b) => (dir === 'desc' ? -1 : 1) * (a.data()[order] - b.data()[order]));
        cb({ docs: docs.slice(0, max), metadata: { fromCache: false } });
      };
      subs.push(send); setTimeout(send, 30); return () => {};
    },
  });
  window.mockData = data; window.mockSend = () => subs.forEach(f => f());
  window.claude = { use: async n => n === 'db' ? { collection: c => query(c) } : n === 'assets' ? { list: async () => ({ usage: { files: 7, bytes: 12e6, maxBytes: 1e9 } }) } : null };
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  let failed = 0;
  const check = (name, ok) => { console.log((ok ? 'ok    ' : 'FAIL  ') + name); if (!ok) failed++; };
  await Promise.all([['phone', { width: 390, height: 844 }, 'light'], ['laptop', { width: 1280, height: 800 }, 'light'], ['phone-dark', { width: 390, height: 844 }, 'dark']].map(async ([name, view, scheme]) => {
    const page = await browser.newPage({ viewport: view, colorScheme: scheme, hasTouch: name !== "laptop", deviceScaleFactor: +process.env.SCALE || 1 });
    const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => { errors.push('dialog'); d.dismiss(); });
    await page.addInitScript(mock);
    await page.route('http://hub.test/**', r => {
      const p = new URL(r.request().url()).pathname;
      if (p === '/') return r.fulfill({ contentType: 'text/html', body: fs.readFileSync(path.join(__dirname, '../hub/index.html')) });
      const id = p.replace('/_blob/', ''), f = path.join(blobs, id);
      return fs.existsSync(f) && TYPES[id] ? r.fulfill({ contentType: TYPES[id], body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: '' });
    });
    await page.route('https://cdn.jsdelivr.net/npm/three@0.147.0/**', r => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(three, new URL(r.request().url()).pathname.split('three@0.147.0/')[1])) }));
    const shot = async n => page.screenshot({ path: path.join(out, `${name}-${n}.png`) });
    const text = s => page.locator(s).innerText();
    await page.goto('http://hub.test/'); await page.waitForSelector('.hero img', { timeout: 20000 }); await page.waitForTimeout(500);
    await shot('home'); await page.screenshot({ path: path.join(out, `${name}-all.png`), fullPage: true });
    check(name + ': nothing wider than the screen', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    check(name + ': live task leads, waiting task second', /shoulder/.test(await text('.story:nth-child(1) h2')) && /Waiting for you/.test(await text('.story:nth-child(2) .meta')));
    check(name + ': silent task is not shown as working', /No recent update/.test(await page.locator('.story', { hasText: 'measurement files' }).innerText()));
    check(name + ': result without a task still shows', await page.locator('.story', { hasText: 'Result without a task' }).count() === 1);
    check(name + ': pictures fit their frames', await page.evaluate(() => [...document.querySelectorAll('.pic img')].every(i => i.getBoundingClientRect().bottom <= i.parentElement.getBoundingClientRect().bottom + 1)));
    check(name + ': no "older" button when everything is shown', !(await page.isVisible('#older')));
    await page.click('.hero'); await page.waitForSelector('dialog canvas', { timeout: 20000 }); await page.waitForTimeout(400); await shot('model');
    check(name + ': model shows its size', /×.*mm/.test(await text('#caption')));
    const before = await page.locator('dialog canvas').screenshot(); const b = await page.locator('dialog canvas').boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2 + 110, b.y + b.height / 2 - 30, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(500);
    check(name + ': dragging rotates the model', !before.equals(await page.locator('dialog canvas').screenshot()));
    await page.click('#next'); await page.waitForTimeout(900); await shot('schematic');
    check(name + ': next moves to the schematic', await text('#title') === 'How the hub works' && await page.locator('dialog canvas').count() === 0);
    const img = page.locator('.slide').nth(1).locator('img'), w0 = (await img.boundingBox()).width;
    await img.click(); await page.waitForTimeout(150); check(name + ': tapping zooms in', (await img.boundingBox()).width > w0 * 2); await shot('zoom');
    await img.click({ position: { x: (await img.boundingBox()).width / 2, y: (await img.boundingBox()).height / 2 } }); await page.waitForTimeout(150); check(name + ': tapping again zooms out', Math.abs((await img.boundingBox()).width - w0) < 2);
    await page.keyboard.press('ArrowRight'); await page.waitForTimeout(900); check(name + ': arrow key moves on', /3 of 3/.test(await text('#where')));
    await page.keyboard.press('Escape'); await page.waitForTimeout(200); check(name + ': Escape closes', !(await page.locator('dialog').evaluate(d => d.open)));
    await page.goto('http://hub.test/#r-r4'); await page.reload(); await page.waitForSelector('dialog[open] pre'); await shot('output');
    check(name + ': a link opens its result, text stays text', /<script>/.test(await text('.slide pre')));
    await page.click('#close'); await page.waitForTimeout(150);
    await page.click('#projects a:has-text("Sample generator")'); await page.waitForTimeout(200);
    check(name + ': project filter', await page.locator('.story').count() === 2); await shot('project');
    await page.click('#projects a:has-text("All")');
    await page.evaluate(() => { mockData.tasks.t1.now = 'Exporting now.'; mockData.tasks.t1.updatedAt = Date.now(); mockSend(); }); await page.waitForTimeout(150);
    check(name + ': live update appears', /Exporting now/.test(await text('.lead .now')));
    check(name + ': no script errors ' + errors.join('; '), !errors.length);
    await page.close();
  }));
  await browser.close(); process.exit(failed ? 1 : 0);
})();
