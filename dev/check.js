// Opens hub/index.html against invented data and saves screenshots, so the page can be checked before publishing.
//   node dev/check.js <folder with blob files> <three@0.147.0 package folder> <output folder>
// Blob files used by the data below: img1 (PNG), svg1 (SVG), model1 (mesh2json.py output).
// Interactive results run dev/sample-app.html through a stand-in for the embed feature: a frame from another origin, as on claude.ai.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const [blobs, three, out] = process.argv.slice(2);
const TYPES = { img1: 'image/png', svg1: 'image/svg+xml', model1: 'application/json' };

function mock() {
  const now = Date.now(), min = 60e3;
  const data = {
    projects: { alpha: { name: 'Sample arm' }, beta: { name: 'Sample shop' }, gamma: { name: 'Sample generator' }, delta: { name: 'Sample lamp' } },
    tasks: {
      t1: { project: 'alpha', title: 'Design the motor bracket for the shoulder joint', state: 'working', now: 'Checking the bracket against the motor flange before exporting the print files.', updatedAt: now - 2 * min, sessionUrl: 'https://claude.ai/code/session_x', steps: [{ text: 'Model the bracket', done: true }, { text: 'Add bolt pattern', done: true }, { text: 'Check fit with the motor', done: false }, { text: 'Export print files', done: false }] },
      t2: { project: 'beta', title: 'Add a checkout page', state: 'needs-you', now: 'Which payment methods should the first version accept?', updatedAt: now - 25 * min },
      t3: { project: 'gamma', title: 'Sweep the magnet spacing', state: 'done', now: 'The narrowest spacing gives the smoothest output.', updatedAt: now - 26 * 60 * min },
      t5: { project: 'delta', title: 'Try the lamp on the hub', state: 'done', now: 'The lamp can be dimmed.', updatedAt: now - 90 * min },
      t4: { project: 'gamma', title: 'Read the measurement files', state: 'working', now: 'Parsing <b>row 3</b>', updatedAt: now - 5 * 60 * min },
    },
    results: {
      r1: { project: 'alpha', task: 't1', kind: 'model', title: 'Bracket with motor', caption: 'Flange holes line up with the motor.', asset: 'model1', createdAt: now - 2 * min },
      r2: { project: 'alpha', task: 't1', kind: 'schematic', title: 'How the hub works', caption: 'Every project posts to one page.', asset: 'svg1', createdAt: now - 9 * min },
      r3: { project: 'alpha', task: 't1', kind: 'image', title: 'Deflection under load', caption: 'Two load cases over time.', asset: 'img1', createdAt: now - 12 * min },
      r4: { project: 'beta', task: 't2', kind: 'output', title: 'Checkout totals', caption: 'Output of the new price function.', text: 'item            qty   price\n---------------------------\nposter set       2    49.90\nframe            1    19.00\n---------------------------\ntotal                118.80\n<script>alert(1)<\/script>', createdAt: now - 30 * min },
      r5: { project: 'gamma', task: 't3', kind: 'image', title: 'Ripple against spacing', caption: '', asset: 'img1', createdAt: now - 26 * 60 * min },
      r6: { project: 'gamma', task: 't3', kind: 'image', title: 'Deleted file', caption: '', asset: 'gone', createdAt: now - 27 * 60 * min },
      a1: { project: 'delta', task: 't5', kind: 'app', title: 'Lamp simulator', caption: 'Drag the light, press a button or use the arrow keys.', artifact: 'https://claude.ai/artifact/SampleLamp1', createdAt: now - 90 * min },
      a2: { project: 'delta', task: 't5', kind: 'image', title: 'Light against dimmer setting', caption: '', asset: 'img1', createdAt: now - 91 * min },
      a3: { project: 'delta', task: 't5', kind: 'app', title: 'Second lamp', caption: '', artifact: 'https://claude.ai/code/artifact/0b1c2d3e-0000-4000-8000-000000000002', createdAt: now - 92 * min },
      a4: { project: 'delta', task: 't5', kind: 'app', title: 'App with a wrong link', caption: '', artifact: 'https://claude.ai.example.com/artifact/x', createdAt: now - 93 * min },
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
  // embed: one frame per render, in a shadow root like the real one. mockEmbed.mode picks how it behaves.
  const embeds = window.mockEmbed = { mode: 'live', running: 0, most: 0, calls: [] };
  const embed = { render: async (el, call) => {
    embeds.calls.push(call);
    if (embeds.mode === 'throws') throw Error('no');
    if (embeds.mode === 'slow') await new Promise(r => setTimeout(r, 600));
    const root = el.shadowRoot || el.attachShadow({ mode: 'open' }), f = document.createElement('iframe'), heard = [];
    f.src = 'http://app.test/'; f.style.cssText = 'display:block;border:0;width:100%;height:100%';
    if (getComputedStyle(el).height === '0px' || !el.isConnected) embeds.lost = (embeds.lost || 0) + 1;
    root.replaceChildren(f); embeds.most = Math.max(embeds.most, ++embeds.running);
    let gone = false; const state = embeds.mode === 'refused' ? { status: 'fallback', reason: 'unsupported' } : embeds.mode === 'asks' ? { status: 'blocked', reason: 'needs_allow' } : { status: 'loading' };
    setTimeout(() => { if (state.status === 'loading') { state.status = 'live'; heard.forEach(fn => fn({ ...state })); } }, 100);
    return { get status() { return state.status; }, onStatus(fn) { heard.push(fn); fn({ ...state }); return () => {}; }, onMessage() {}, update() {},
      remove() { if (gone) return; gone = true; embeds.running--; if (!el.isConnected) embeds.late = (embeds.late || 0) + 1; root.replaceChildren(document.createElement('slot')); } };
  } };
  window.claude = { use: async n => n === 'embed' ? (embeds.mode === 'none' ? null : embed) : n === 'db' ? { collection: c => query(c) } : n === 'assets' ? { list: async () => ({ usage: { files: 7, bytes: 12e6, maxBytes: 1e9 } }) } : null };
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
    await page.route('http://app.test/', r => r.fulfill({ contentType: 'text/html', body: fs.readFileSync(path.join(__dirname, 'sample-app.html')) }));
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
    await page.click('#projects a:has-text("All")'); await page.waitForTimeout(200);

    /* Interactive results */
    const cdp = await page.context().newCDPSession(page), embeds = () => page.evaluate(() => ({ ...mockEmbed }));
    const drag = async (x0, y0, x1, y1) => {  // a finger on the phones, a mouse on the laptop
      if (name === 'laptop') { await page.mouse.move(x0, y0); await page.mouse.down(); await page.mouse.move(x1, y1, { steps: 8 }); await page.mouse.up(); }
      else {
        const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
        await send('touchStart', [{ x: x0, y: y0 }]);
        for (let i = 1; i <= 8; i++) { await send('touchMove', [{ x: x0 + (x1 - x0) * i / 8, y: y0 + (y1 - y0) * i / 8 }]); await page.waitForTimeout(16); }
        await send('touchEnd', []);
      }
      await page.waitForTimeout(900);
    };
    const lamp = () => page.frames().find(f => f.url() === 'http://app.test/' && !f.isDetached()), level = () => lamp().locator('#level').innerText();
    const card = page.locator('.story', { hasText: 'Try the lamp' });
    check(name + ': app cards show Open, a wrong link shows none', await card.locator('.launch b').count() === 2 && /no valid link/.test(await card.innerText()) && await card.locator('.kind', { hasText: 'Interactive' }).count() === 3);
    check(name + ': no app runs on the main page', (await embeds()).calls.length === 0 && !lamp());
    await card.scrollIntoViewIfNeeded(); await shot('app-card');
    await card.locator('.shot').first().click(); await page.waitForTimeout(900); await shot('app');
    const call = (await embeds()).calls[0];
    check(name + ': opening the slide starts the app from its link', !!lamp() && call.server === 'Artifacts' && call.tool === 'render_artifact' && call.input.slug === 'https://claude.ai/artifact/SampleLamp1');
    const f = await page.locator('.slide.app iframe').first().boundingBox(), tr = await page.locator('#track').boundingBox();
    check(name + ': the app fills its slide', Math.abs(f.width - tr.width) < 2 && Math.abs(f.height - tr.height) < 2);
    const mid = f.y + f.height * .4, was = await level();
    await drag(f.x + f.width * .8, mid, f.x + f.width * .2, mid);
    check(name + ': dragging left works the app, slide stays', await level() !== was && await text('#title') === 'Lamp simulator' && await page.evaluate(() => track.scrollLeft) === 0);
    const panel = await lamp().locator('#how').boundingBox();
    await drag(f.x + f.width * .7, panel.y + 5, f.x + f.width * .1, panel.y + 5);
    check(name + ': swiping a part of the app that ignores it keeps the slide', await text('#title') === 'Lamp simulator' && await page.evaluate(() => track.scrollLeft) === 0);
    await lamp().locator('button', { hasText: 'Half' }).click(); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(500);
    check(name + ': buttons and arrow keys work the app, slide stays', await level() === '60%' && await text('#title') === 'Lamp simulator');
    await shot('app-used');
    if (name === 'laptop') await page.click('#next'); else { const c = await page.locator('.cap').boundingBox(); await drag(300, c.y + 14, 90, c.y + 18); }
    await page.waitForTimeout(900);
    check(name + ': ' + (name === 'laptop' ? 'Next' : 'a swipe on the caption') + ' leaves the app and stops it', await text('#title') === 'Light against dimmer setting' && (await embeds()).running === 0 && !lamp());
    if (name === 'laptop') await page.keyboard.press('ArrowLeft'); else await drag(80, 400, 330, 400);
    await page.waitForTimeout(900);
    check(name + ': ' + (name === 'laptop' ? 'the arrow key' : 'a swipe on the picture') + ' returns, the app runs again', await text('#title') === 'Lamp simulator' && (await embeds()).running === 1 && !!lamp());
    await page.click('#next'); await page.waitForTimeout(900); await page.click('#next'); await page.waitForTimeout(900);
    check(name + ': a second app runs alone', await text('#title') === 'Second lamp' && (await embeds()).running === 1 && (await embeds()).most === 1);
    await page.click('#prev'); await page.waitForTimeout(900); check(name + ': Previous works from an app', await text('#title') === 'Light against dimmer setting' && (await embeds()).running === 0);
    await page.click('#next'); await page.waitForTimeout(900); await page.click('#next'); await page.waitForTimeout(900);
    check(name + ': a wrong link starts nothing and links nowhere', /no valid link/.test(await page.locator('.slide').nth(3).innerText()) && await page.locator('.slide').nth(3).locator('a').count() === 0 && (await embeds()).running === 0);
    await page.click('#prev'); await page.waitForTimeout(900); await page.click('#close'); await page.waitForTimeout(200);
    check(name + ': Close stops the app', !(await page.locator('dialog').evaluate(d => d.open)) && (await embeds()).running === 0 && !(await embeds()).late && !(await embeds()).lost);
    for (const [mode, what] of [['none', 'embedding missing'], ['throws', 'embedding throws'], ['refused', 'embedding refused']]) {
      await page.evaluate(m => { mockEmbed.mode = m; location.hash = '#r-a1'; }, mode); await page.waitForTimeout(500);
      check(name + ': ' + what + ' shows the link', await page.locator('.slide').first().locator('a').getAttribute('href') === 'https://claude.ai/artifact/SampleLamp1' && await page.locator('.slide').first().locator('a').isVisible() && (await embeds()).running === 0);
      if (mode === 'none') { await shot('app-link'); if (name !== 'laptop') { await drag(300, 400, 60, 400); check(name + ': swiping works again on the link slide', await text('#title') === 'Light against dimmer setting'); } }
      await page.click('#close'); await page.waitForTimeout(150);
    }
    await page.evaluate(() => { mockEmbed.mode = 'asks'; location.hash = '#r-a1'; }); await page.waitForTimeout(500);
    check(name + ': an app that asks permission first is left to ask', (await embeds()).running === 1); await page.click('#close');
    await page.evaluate(() => { mockEmbed.mode = 'slow'; location.hash = '#r-a1'; }); await page.waitForTimeout(250); await shot('app-starting'); await page.click('#close'); await page.waitForTimeout(800);
    check(name + ': closing before the app has started still stops it', (await embeds()).running === 0);
    await page.evaluate(() => { mockData.tasks.t1.now = 'Exporting now.'; mockData.tasks.t1.updatedAt = Date.now(); mockSend(); }); await page.waitForTimeout(150);
    check(name + ': live update appears', /Exporting now/.test(await text('.lead .now')));
    check(name + ': no script errors ' + errors.join('; '), !errors.length);
    await page.close();
  }));
  await browser.close(); process.exit(failed ? 1 : 0);
})();
