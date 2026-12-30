// Opens hub/index.html against invented data and saves screenshots, so the page can be checked before publishing.
//   node dev/check.js <folder with blob files> <node_modules folder> <output folder>
// ONLY=phone,files checks one screen and one part: screens phone, laptop, phone-dark; parts results, diagrams, files, branches, architecture, software, apps, twins, roadmap.
// The diagrams are drawn by the same diagram.js that is published next to the page.
// Blob files used by the data below: img1 (PNG), svg1 (SVG), model1 (mesh2json.py output).
// node_modules holds the libraries the page loads: elkjs@0.11.1, three@0.147.0, marked@12.0.2, dompurify@3.5.0,
// @highlightjs/cdn-assets@11.11.1 and pdfjs-dist@3.11.174.
// The Files view shows an invented project folder, copied by the real copy_folder.py.
// Interactive results run dev/sample-app.html through a stand-in for the embed feature: a frame from another origin, as on claude.ai.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const [blobs, libraries, out] = process.argv.slice(2);
const { check: problems } = require('../plugin/skills/preview-hub/scripts/diagram.js');
const TYPES = { img1: 'image/png', svg1: 'image/svg+xml', model1: 'application/json' };

/* An invented project folder and copies of it: two of main, the second after one file changed, and one of another branch */
function sampleFolder() {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-check-')), root = path.join(work, 'arm'), copies = {};
  const put = (name, data) => { fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true }); fs.writeFileSync(path.join(root, name), data); };
  const git = (...a) => execFileSync('git', ['-C', root, '-c', 'user.name=x', '-c', 'user.email=x@example.com', ...a]);
  const box = Buffer.alloc(84 + 50 * 12), q = [[0, 0, 0], [40, 0, 0], [40, 30, 0], [0, 30, 0], [0, 0, 12], [40, 0, 12], [40, 30, 12], [0, 30, 12]];
  box.writeUInt32LE(12, 80); [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]]
    .forEach((t, i) => t.forEach((v, k) => q[v].forEach((n, a) => box.writeFloatLE(n, 84 + 50 * i + 12 + 12 * k + 4 * a))));
  const words = 'BT /F1 24 Tf 40 340 Td (Assembly guide) Tj ET', pdf = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R 3 0 R]/Count 2>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 400]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>', `<</Length ${words.length}>>stream\n${words}\nendstream`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>'];
  let body = '%PDF-1.4\n%\xff\xff\xff\xff\n'; const at = pdf.map((o, i) => { const n = body.length; body += `${i + 1} 0 obj${o}endobj\n`; return n; }), x = body.length;
  body += `xref\n0 6\n0000000000 65535 f \n${at.map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('')}trailer<</Size 6/Root 1 0 R>>startxref\n${x}\n%%EOF`;
  put('README.md', '---\nname: arm\n---\n# Sample arm\n\nRead the [wiring notes](docs/wiring%20notes.md#pins) or [the site](https://example.com).\n\n![Plot](docs/plot.png)\n\n- [x] Bracket\n- [ ] Cable\n\n| Joint | Torque |\n|---|---|\n| Shoulder | 12 Nm |\n\n<img src=x onerror="document.title=\'hacked\'"><script>document.title="hacked"</script><style>body{display:none}</style><form><input name=a></form>[bad](javascript:document.title=1)\n');
  put('docs/wiring notes.md', '# Wiring notes\n\nBack to the [readme](../README.md).\n\n```json\n{"type": "flow",\n "nodes": [{"id": "a", "label": "Plug"}, {"id": "b", "label": "Socket"}],\n "links": [{"from": "a", "to": "b"}]}\n```\n\n```json\n{"type": "flow", "nodes": []}\n```\n');
  put('docs/plot.png', fs.readFileSync(path.join(blobs, 'img1'))); put('docs/hub.svg', fs.readFileSync(path.join(blobs, 'svg1')));
  put('docs/guide.pdf', Buffer.from(body, 'latin1')); put('cad/bracket.stl', box); put('cad/bracket.step.zip', Buffer.from([80, 75, 3, 4, 0, 0, 1, 2]));
  put('src/firmware/motor/main.cpp', '#include <cstdio>\n// drive the motor\nint main() {\n  const char *s = "<b>&amp;";\n  printf("%s\\n", s);\n  return 0;\n}\n');
  put('src/firmware/motor/pins.h', '#pragma once\n'); put('src/empty.py', ''); put('src/old.txt', Buffer.from('caf\xe9\n', 'latin1'));
  put('data/log.csv', 'time,angle\n' + Array.from({ length: 60000 }, (_, i) => `${i},${i % 360}`).join('\n') + '\n');
  put('.env', 'PASSWORD=hunter2hunter2\n'); put('.env.example', 'PASSWORD=\n'); put('src/key.txt', '-----BEGIN RSA' + ' PRIVATE KEY-----\nabc\n');
  put('.gitignore', 'build/\n'); put('build/out.bin', 'ignored'); fs.symlinkSync('/etc/passwd', path.join(root, 'link.txt'));
  for (let i = 0; i < 40; i++) put(`data/runs/run${i}.txt`, `run ${i}\n`);
  const commit = days => { git('add', '.'); execFileSync('git', ['-C', root, '-c', 'user.name=x', '-c', 'user.email=x@example.com', 'commit', '-qm', 'x'], { env: { ...process.env, GIT_COMMITTER_DATE: new Date(Date.now() - days * 864e5).toISOString() } }); };
  git('init', '-q', '-b', 'main'); commit(2); git('remote', 'add', 'origin', 'https://user:secret-token@github.com/sample/arm.git');
  git('checkout', '-q', '-b', 'feature/grip'); const cpp = 'src/firmware/motor/main.cpp', first = fs.readFileSync(path.join(root, cpp));
  put(cpp, 'int main() { return 7; }\n'); put('src/firmware/motor/grip.h', '#pragma once\n'); put('grip/.env', 'PASSWORD=hunter2hunter2\n'); commit(1 / 8); git('checkout', '-q', 'main');
  let runs = 0;
  const copy = (name, hub, ...more) => {
    const to = path.join(work, name), args = [path.join(__dirname, '../plugin/skills/preview-hub/scripts/copy_folder.py'), root, '-o', to, ...more];
    if (hub) { const f = path.join(work, `hub${runs++}.txt`); fs.writeFileSync(f, hub.map(r => JSON.stringify({ notice: 'x', ...r })).join('\n')); args.push('--hub', f); }
    const said = String(execFileSync('python3', args)), ops = JSON.parse(/^\[$[\s\S]*?^\]$/m.exec(said)[0]), record = ops[0].data;
    for (const f of fs.readdirSync(to)) { const id = name + '-' + f.replace('.json', ''); copies[id] = fs.readFileSync(path.join(to, f)); }
    record.index = name + '-index'; for (const [k, v] of Object.entries(record.packs)) if (v.startsWith('<')) record.packs[k] = name + '-' + k;
    return { record, ops, said, files: fs.readdirSync(to).length };
  };
  const one = copy('one'), grip = copy('grip', [{ id: 'arm--main', version: 2, data: one.record }], '--branch', 'feature/grip'), alone = copy('alone', null, '--branch', 'feature/grip');
  put(cpp, 'int main() { return 1; }\n'); const { project, changedAt, ...before } = one.record, two = copy('two', [{ id: 'arm', version: 3, data: before }, { id: 'other', version: 1, data: before }]);
  const old = (n, more) => ({ id: 'arm--old-' + n, version: n, data: { project: 'arm', branch: 'old/' + n, commit: 'fffffff', index: 'old' + n, packs: { k: 'pack' + n }, copiedAt: n, ...more } });
  const full = copy('full', [old(1, { changed: 2 }), old(2), old(3), old(4), old(5), { id: 'arm--main', version: 9, data: two.record }]);
  put(cpp, first); git('merge', '-q', '--no-edit', 'feature/grip');
  const hub = [{ id: 'arm--main', version: 4, data: one.record }, { id: 'arm--feature-grip', version: 5, data: grip.record }], merged = copy('merged', hub), kept = copy('kept', [hub[0], { ...hub[1], data: { ...grip.record, changed: 1 } }]);
  fs.rmSync(work, { recursive: true }); return { copies, one, two, grip, alone, full, merged, kept };
}

function mock(copy) {
  const now = Date.now(), min = 60e3;
  const flow = { type: 'flow', states: { works: 'Ran on the board', missing: 'Not built yet' }, groups: [{ id: 'board', label: 'Control board' }],
    nodes: [{ id: 'button', label: 'Button', state: 'works' }, { id: 'read', label: 'Reads the <b>button</b>', in: 'board', state: 'works', more: 'Every 5 ms, & only <i>once</i>.' }, { id: 'drive', label: 'Drives the motor', in: 'board', state: 'works' }, { id: 'motor', label: 'Motor' }, { id: 'lamp', label: 'Lamp', state: 'missing', more: 'Waits for the driver.' }],
    links: [{ from: 'button', to: 'read', label: 'press' }, { from: 'read', to: 'drive', label: 'speed' }, { from: 'read', to: 'lamp', label: 'on or off', state: 'missing' }, { from: 'drive', to: 'motor', label: 'current' }] };
  const sequence = { type: 'sequence', who: [{ id: 'a', label: 'Panel' }, { id: 'b', label: 'Control board' }, { id: 'c', label: 'Motor' }], steps: [{ from: 'a', to: 'b', text: 'Start' }, { from: 'b', to: 'c', text: 'Turn slowly at first', more: 'Ramps up in 2 s.' }, { wait: '2 s' }, { at: 'c', text: 'Full speed' }] };
  const timing = { type: 'timing', lanes: [{ label: 'Motor', parts: [{ w: 1 }, { w: 1, on: true, text: '200 ms' }, { w: 6, text: '65 s' }, { w: 1, on: true, text: '200 ms' }, { w: 1 }] }] };
  const data = {
    folders: { alpha: { ...copy, project: undefined, changedAt: undefined, copiedAt: now - 3 * min } },   // as older sessions write it
    projects: { alpha: { name: 'Sample arm' }, beta: { name: 'Sample shop' }, gamma: { name: 'Sample generator' }, delta: { name: 'Sample lamp' }, epsilon: { name: 'Sample motor' }, zeta: { name: 'Sample robot' } },
    architectures: {
      alpha: { intro: 'You choose a drink and the arm <b>pours</b> it.', updatedAt: now - 20 * min,
        diagram: { type: 'flow', nodes: [{ id: 'you', label: 'You', more: 'Anyone who is thirsty.' }, { id: 'panel', label: 'Asks what you want' }, { id: 'plan', label: 'Plans the movement' }, { id: 'motors', label: 'Turns the joints' }, { id: 'cup', label: 'Cup' }],
          links: [{ from: 'you', to: 'panel', label: 'tap' }, { from: 'panel', to: 'plan', label: 'drink' }, { from: 'plan', to: 'motors', label: 'angles' }, { from: 'motors', to: 'cup', label: 'pours' }] },
        parts: [
          { id: 'panel', text: 'A small screen with three buttons.', details: [{ name: 'Buttons', text: 'Read every 5 ms, & only <i>once</i>.', file: 'src/firmware/motor/main.cpp' }, { name: 'Screen', text: 'Shows the drink that was chosen.' }] },
          { id: 'plan', title: 'Plans the movement of the arm', text: 'It turns a place in the kitchen into angles of the joints.', details: [{ name: 'Speed', text: 'At most 30 degrees a second, slower near the cup.', file: 'gone/plan.py' }],
            diagram: { type: 'flow', nodes: [{ id: 'place', label: 'Finds the cup', more: 'With the camera above the table.' }, { id: 'path', label: 'Chooses a path' }, { id: 'angles', label: 'Works out the angles', more: 'Inverse kinematics, 50 times a second.' }], links: [{ from: 'place', to: 'path', label: 'place' }, { from: 'path', to: 'angles', label: 'points' }] } },
          { id: 'motors', text: 'Three motors, one per joint.', diagram: { type: 'timing', lanes: [{ label: 'Shoulder', parts: [{ w: 1 }, { w: 2, on: true, text: '2 s' }] }, { label: 'Elbow', parts: [{ w: 2 }, { w: 1, on: true, text: '1 s' }] }] } }] },
    },
    software: {
      alpha: { intro: 'The screen asks, the <b>planner</b> thinks, the drivers move.', updatedAt: now - 20 * min, layers: [
        { title: 'Screen', text: 'What you touch.', modules: [{ id: 'menu', name: 'Menu', text: 'Shows <i>three</i> drinks.', file: 'src/firmware/motor/main.cpp', uses: [{ to: 'planner', why: 'asks for a drink' }, { to: 'log' }] }, { id: 'stop', name: 'Stop button', text: 'Stops at once.', file: 'src/old.txt', uses: [{ to: 'motors', why: 'cuts the power' }] }] },
        { title: 'Movement', text: 'From a place to angles.', modules: [{ id: 'planner', name: 'Planner', text: 'Chooses a path.', file: 'src/empty.py', uses: [{ to: 'angles', why: 'one per point' }, { to: 'log' }] }, { id: 'angles', name: 'Angle solver', text: 'Inverse kinematics.', file: 'gone/angles.py', uses: [{ to: 'motors', why: 'sends angles' }] }] },
        { title: 'Hardware', text: 'Talks to the outside.', modules: [{ id: 'motors', name: 'Motor driver', text: 'Three motors.', file: 'src/firmware/motor/pins.h', uses: [{ to: 'servo' }] }, { id: 'log', name: 'Log', text: 'Keeps a day.', file: 'data/log.csv', uses: [] }] },
        { title: 'Outside the project', text: 'Bought.', modules: [{ id: 'servo', name: 'Servo library', text: 'Version 3.', uses: [] }] }] },
    },
    roadmaps: {
      alpha: { goal: 'An arm that <i>pours</i> tea by itself', updatedAt: now - 60 * min, stages: [{ title: 'Design the shoulder', state: 'done', note: 'Printed and measured.' }, { title: 'Move it on a computer', state: 'done' }, { title: 'Build the first arm', state: 'now', note: 'The bracket is being checked. Then print it.' }, { title: 'Teach it a <b>movement</b>', state: 'next', note: 'Needs the first arm.' }, { title: 'Pour water', state: 'next' }] },
      gamma: { goal: 'Power for the shed', updatedAt: now, stages: [{ title: 'Choose the magnets', state: 'done' }, { title: 'Wind the coils', state: 'now', note: 'Three of nine are ready.' }, { title: 'Find a mast', state: 'now' }, { title: 'Put it up', state: 'later' }] },
    },
    twins: {                                                        // one of them belongs to a project that never had a task
      w1: { project: 'zeta', title: 'Robot, first <b>move</b>', caption: 'Play the move.', artifact: 'https://claude.ai/artifact/SampleRobot', updatedAt: now - 50 * 24 * 60 * min },
      w2: { project: 'alpha', title: 'Sample arm simulator', caption: 'Move the arm. The motors are simulated.', artifact: 'https://claude.ai/artifact/SampleArm1', updatedAt: now - 3 * 60 * min },
    },
    tasks: {
      t1: { project: 'alpha', title: 'Design the motor bracket for the shoulder joint', state: 'working', now: 'Checking the bracket against the motor flange before exporting the print files.', updatedAt: now - 2 * min, sessionUrl: 'https://claude.ai/code/session_x', steps: [{ text: 'Model the bracket', done: true }, { text: 'Add bolt pattern', done: true }, { text: 'Check fit with the motor', done: false }, { text: 'Export print files', done: false }] },
      t2: { project: 'beta', title: 'Add a checkout page', state: 'needs-you', now: 'Which payment methods should the first version accept?', updatedAt: now - 25 * min },
      t3: { project: 'gamma', title: 'Sweep the magnet spacing', state: 'done', now: 'The narrowest spacing gives the smoothest output.', updatedAt: now - 26 * 60 * min },
      t5: { project: 'delta', title: 'Try the lamp on the hub', state: 'done', now: 'The lamp can be dimmed.', updatedAt: now - 90 * min },
      t6: { project: 'epsilon', title: 'Show how the motor starts', state: 'done', now: 'Three diagrams.', updatedAt: now - 3 * 24 * 60 * min },
      t7: { project: 'epsilon', title: 'Choose a motor', state: 'done', now: 'The small one is enough.', updatedAt: now - 4 * 24 * 60 * min },
      t8: { project: 'epsilon', title: 'Measure the motor', state: 'done', now: 'It turns.', updatedAt: now - 5 * 24 * 60 * min },
      t9: { project: 'epsilon', title: 'Order the parts', state: 'done', now: 'Ordered.', updatedAt: now - 6 * 24 * 60 * min },
      t10: { project: 'epsilon', title: 'Say which colour the case gets', state: 'needs-you', now: 'White or black?', updatedAt: now - 7 * 24 * 60 * min },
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
      d1: { project: 'epsilon', task: 't6', kind: 'diagram', title: 'From button to motor', caption: 'Only the lamp is missing.', diagram: flow, createdAt: now - 3 * 24 * 60 * min },
      d2: { project: 'epsilon', task: 't6', kind: 'diagram', title: 'Starting the motor', caption: 'It starts slowly.', diagram: sequence, createdAt: now - 3 * 24 * 60 * min - 1 },
      d3: { project: 'epsilon', task: 't6', kind: 'diagram', title: 'Two pulses', caption: '', diagram: timing, createdAt: now - 3 * 24 * 60 * min - 2 },
      d4: { project: 'epsilon', task: 't6', kind: 'diagram', title: 'A diagram that cannot be drawn', caption: '', diagram: { type: 'flow', nodes: [{ id: 'a', label: 'A' }], links: [{ from: 'a', to: 'nowhere' }] }, createdAt: now - 3 * 24 * 60 * min - 3 },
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
  const sample = sampleFolder(), all = Object.values(sample.copies).join('');
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  let failed = 0;
  const check = (name, ok) => { console.log((ok ? 'ok    ' : 'FAIL  ') + name); if (!ok) failed++; };
  check('copy: keeps passwords, keys, ignored files and the address of origin out', !/hunter2|BEGIN RSA|ignored|secret-token|root:/.test(all) && /may hold a password/.test(sample.one.said) && !/build\/out/.test(all));
  check('copy: a second copy brings only what changed', sample.two.files === 2 && Object.keys(sample.two.record.packs).length === Object.keys(sample.one.record.packs).length && /delete these files/.test(sample.two.said) && sample.two.record.changed === 1);
  require('./check-pages.js')(check);
  const { grip, alone, full, merged, kept } = sample, gone = x => x.ops.slice(1).map(o => o.path + ' ' + o.ifVersion).join();
  check('branches: another branch is copied without checking it out', grip.record.branch === 'feature/grip' && grip.ops[0].path === 'folders/arm--feature-grip' && grip.record.changed === 0 && /return 7/.test(all) && /grip\/\.env \(may hold a password/.test(grip.said) && grip.record.changedAt > sample.one.record.changedAt);
  check('branches: it asks for main when the hub has none, or an older one', /no copy of main/.test(alone.said) && !/copy of main\./.test(grip.said) && !/copy of main\./.test(sample.one.said));
  check('branches: a record of the old form moves to its new name', sample.two.ops[0].path === 'folders/arm--main' && !sample.two.ops[0].ifVersion && gone(sample.two) === 'folders/arm 3');
  check('branches: main takes a merged branch away, but never one with work that was not committed', gone(merged) === 'folders/arm--feature-grip 5' && merged.ops[0].ifVersion === 4 && merged.said.includes('grip-index') && gone(kept) === '');
  check('branches: at most five, the oldest goes first', gone(full) === 'folders/arm--old-2 2' && /pack2/.test(full.said) && !/pack1|pack3/.test(full.said));
  const good = { type: 'flow', nodes: [{ id: 'a', label: 'Panel' }, { id: 'b', label: 'Motor' }], links: [{ from: 'a', to: 'b', label: 'speed' }] }, ten = Array.from({ length: 10 }, (_, i) => ({ id: 'n' + i, label: 'Part ' + i }));
  check('diagram: a short one passes', !problems(good).length);
  for (const [what, bad, says] of [['code names', { ...good, nodes: [good.nodes[0], { id: 'b', label: 'motor_drive()' }] }, /code name/], ['long labels', { ...good, nodes: [good.nodes[0], { id: 'b', label: 'The motor that turns the whole arm' }] }, /at most 24/],
    ['too many boxes', { type: 'flow', nodes: ten, links: ten.slice(1).map((n, i) => ({ from: 'n' + i, to: n.id, label: 'x' })) }, /at most 9/], ['arrows to nowhere', { ...good, links: [{ from: 'a', to: 'c' }] }, /not a box/], ['a colour without a meaning', { ...good, nodes: [good.nodes[0], { ...good.nodes[1], state: 'works' }] }, /what "works" means/], ['another type', { type: 'pie' }, /flow, sequence or timing/]])
    check('diagram: refuses ' + what, says.test(problems(bad).join()));
  const screens = [['phone', { width: 390, height: 844 }, 'light'], ['laptop', { width: 1280, height: 800 }, 'light'], ['phone-dark', { width: 390, height: 844 }, 'dark']];
  // each screen is checked in parts at the same time, each in a page of its own
  await Promise.all(screens.flatMap(s => ['results', 'diagrams', 'files', 'apps', 'twins', 'roadmap', 'branches', 'architecture', 'software'].map(part => [...s, part])).filter(s => (process.env.ONLY || '').split(',').filter(Boolean).every(o => o === s[0] || o === s[3])).map(async ([name, view, scheme, part]) => {
    const page = await browser.newPage({ viewport: view, colorScheme: scheme, hasTouch: name !== "laptop", deviceScaleFactor: +process.env.SCALE || 1 });
    page.setDefaultTimeout(10000);
    const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => { errors.push('dialog'); d.dismiss(); });
    await page.addInitScript(mock, sample.one.record);
    await page.route('http://hub.test/**', r => {
      const p = new URL(r.request().url()).pathname;
      if (p === '/') return r.fulfill({ contentType: 'text/html', body: fs.readFileSync(path.join(__dirname, '../hub/index.html')) });
      if (p === '/diagram.js') return r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(__dirname, '../plugin/skills/preview-hub/scripts/diagram.js')) });
      const id = p.replace('/_blob/', ''), f = path.join(blobs, id);
      if (sample.copies[id]) return r.fulfill({ contentType: 'application/json', body: sample.copies[id] });
      return fs.existsSync(f) && TYPES[id] ? r.fulfill({ contentType: TYPES[id], body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: '' });
    });
    await page.route('http://app.test/', r => r.fulfill({ contentType: 'text/html', body: fs.readFileSync(path.join(__dirname, 'sample-app.html')) }));
    await page.route('https://cdn.jsdelivr.net/npm/**', r => {
      const [, name, version, file] = /^\/npm\/((?:@[^/]+\/)?[^@/]+)@([^/]+)\/(.+)$/.exec(new URL(r.request().url()).pathname), at = path.join(libraries, name);
      if (JSON.parse(fs.readFileSync(path.join(at, 'package.json'))).version !== version) throw Error(name + ' should be version ' + version);
      return r.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(path.join(at, file)) });
    });
    const soft = name === 'laptop' ? 'Software Architecture' : 'Software', twin = name === 'laptop' ? 'Digital twin' : 'Twin';
    const shot = async n => page.screenshot({ path: path.join(out, `${name}-${n}.png`) });
    const text = s => page.locator(s).innerText();
    await page.goto('http://hub.test/'); await page.waitForSelector('.hero img', { timeout: 20000 }); await page.waitForTimeout(500);
    if (part === 'results') {
    await shot('home'); await page.screenshot({ path: path.join(out, `${name}-all.png`), fullPage: true });
    check(name + ': nothing wider than the screen', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    check(name + ': live task leads, waiting task second', /shoulder/.test(await text('.story:nth-child(1) h2')) && /Waiting for you/.test(await text('.story:nth-child(2) .meta')));
    check(name + ': pictures fit their frames', await page.evaluate(() => [...document.querySelectorAll('.pic img')].every(i => i.getBoundingClientRect().bottom <= i.parentElement.getBoundingClientRect().bottom + 1)));
    const titles = () => page.locator('.story h2').allInnerTexts(), few = await titles();
    check(name + ': only the newest 3, and what waits for the user', few.length === 4 && few.includes('Say which colour the case gets') && /^Show 7 older$/.test(await text('#older')));
    await page.click('#older'); check(name + ': the older ones on request', (await titles()).length === 11 && /only the last 3/.test(await text('#older'))); await shot('older');
    check(name + ': silent task is not shown as working', /No recent update/.test(await page.locator('.story', { hasText: 'measurement files' }).innerText()));
    check(name + ': result without a task still shows', await page.locator('.story', { hasText: 'Result without a task' }).count() === 1);
    await page.click('#older'); check(name + ': and away again', (await titles()).length === 4);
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
    }

    /* Diagrams */
    if (part === 'diagrams') {
    await page.click('#projects a:has-text("Sample motor")'); await page.waitForSelector('.drawn svg', { timeout: 20000 }); await page.waitForTimeout(700); await shot('diagrams'); await page.screenshot({ path: path.join(out, `${name}-diagrams-all.png`), fullPage: true });
    check(name + ': a project shows its newest 3 and what waits', await page.locator('.story').count() === 4 && await page.locator('.story:nth-child(1) h2').innerText() === 'Say which colour the case gets');
    check(name + ': diagrams are drawn, a broken one says so', await page.locator('.drawn svg').count() === 3 && /could not be drawn/.test(await page.locator('.shot', { hasText: 'cannot be drawn' }).innerText()));
    const seen = () => page.evaluate(() => { const s = document.querySelector('.slide.drawn svg'), t = [...s.querySelectorAll('text')].map(e => e.getBoundingClientRect()), b = s.getBoundingClientRect();   // nothing cut off, no text over other text
      return { inside: t.every(r => r.left >= b.left - 1 && r.right <= b.right + 1 && r.top >= b.top - 1 && r.bottom <= b.bottom + 1), apart: t.every((r, i) => t.every((q, k) => k <= i || r.right <= q.left + 1 || q.right <= r.left + 1 || r.bottom <= q.top + 4 || q.bottom <= r.top + 4)), size: Math.min(...[...s.querySelectorAll('text')].map(e => +e.getAttribute('font-size') * b.width / s.viewBox.baseVal.width)), wide: b.right <= innerWidth }; });
    await page.click('.shot:has-text("From button to motor")'); await page.waitForTimeout(900); await shot('flow');
    const fit = await seen(); check(name + ': its text is large enough, apart and inside: ' + fit.size.toFixed(1) + ' px', fit.inside && fit.apart && fit.wide && fit.size >= 11);
    check(name + ': text in it stays text', await page.locator('.slide svg b, .slide svg i').count() === 0 && /<b>button/.test(await page.locator('.slide svg').first().evaluate(s => s.textContent.replace(/>button/, '>button'))));
    check(name + ': it says that a tap shows more', /Only the lamp is missing. Tap a part/.test(await text('#caption')));
    await page.locator('.slide [data-key=read]').click(); await page.waitForTimeout(250); await shot('flow-tap');
    check(name + ': a tap shows the details and fades the rest', /button<\/b>\. Every 5 ms, & only <i>once<\/i>\./.test(await text('#caption')) && await page.locator('.slide [data-key=motor].away').count() === 1 && await page.locator('.slide [data-key=lamp].away').count() === 0);
    await page.locator('.slide [data-key=read]').click(); check(name + ': a second tap restores it', /Only the lamp/.test(await text('#caption')) && await page.locator('.slide .away').count() === 0);
    await page.locator('.slide [data-key=lamp]').focus(); await page.keyboard.press('Enter'); check(name + ': it works from the keyboard', /Waits for the driver/.test(await text('#caption')));
    await page.keyboard.press('ArrowRight'); await page.waitForTimeout(900); await shot('sequence'); check(name + ': the next one is a sequence', await text('#title') === 'Starting the motor' && await page.locator('.slide').nth(0).locator('.away').count() === 0);
    await page.keyboard.press('ArrowRight'); await page.waitForTimeout(900); await shot('timing'); check(name + ': and a timing diagram, without a hint', /not to scale/.test(await page.locator('.slide').nth(2).textContent()) && !/Tap/.test(await text('#caption')));
    const sizes = await page.evaluate(async () => {                              // the longest diagram that may be posted, in windows of all sizes
      const names = ['Soil sensor', 'Reads the moisture', 'Passes readings on', 'Works out the water', 'Times the valves', 'Opens all the valves', 'Water pump', 'Watches the network', 'Three valves'], elk = new ELK(), bad = [];
      const spec = { type: 'flow', states: { works: 'Ran on the hardware', partly: 'Tested on a computer only' }, groups: [{ id: 'g', label: 'Control unit' }], nodes: names.map((label, i) => ({ id: 'n' + i, label, state: i % 2 ? 'works' : 'partly', in: i > 0 && i < 4 ? 'g' : undefined })), links: [...names.slice(1).map((_, i) => ({ from: 'n' + i, to: 'n' + (i + 1), label: 'which plant bed' })), { from: 'n2', to: 'n7', label: 'is it alive' }] };
      for (const W of [300, 366, 660, 1130, 1400]) for (const H of [420, 640, 900]) { const d = await HubDiagram.draw(spec, { width: W, height: H, least: W < 600 ? .92 : .78, zoom: 1.4, elk }); if (d.text < (W < 330 ? 10 : 10.9) || d.width > W + 1) bad.push(`${W}×${H}: ${d.text.toFixed(1)} px, ${Math.round(d.width)} wide`); }
      return bad; });
    check(name + ': a long diagram keeps readable text in every window ' + sizes.join('; '), !sizes.length);
    await page.setViewportSize({ width: view.height, height: view.width }); await page.waitForTimeout(900); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(900);
    check(name + ': turning the screen draws it again', (await seen()).wide && (await seen()).apart); await page.setViewportSize(view); await page.waitForTimeout(500);
    await page.keyboard.press('Escape'); await page.waitForTimeout(200); await page.click('#projects a:has-text("All")'); await page.waitForTimeout(200);
    }

    /* Files of a project */
    if (part === 'files') {
    const phone = name !== 'laptop', fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), file = '#file';
    const openPath = async p => { await page.fill('#find', p); await page.click(`#tree .found a:has-text("${p.split('/').pop()}")`); await page.waitForTimeout(500); };
    const toList = async () => { if (phone) await page.click('.toall'); await page.waitForTimeout(150); };
    await page.click('.lead a:has-text("Browse the files")'); await page.waitForSelector('#tree button.row'); await page.waitForTimeout(600); await shot('files');
    check(name + ': the folder shows, folders first', (await page.locator('#tree > ul > li').allInnerTexts()).map(t => t.split('\n')[0]).join() === 'cad,data,docs,src,.env,.env.example,.gitignore,link.txt,README.md' && !(await page.isVisible('#main')) && await fits());
    check(name + ': it says which copy this is', /^Branch main, copied 3 min ago\. Open on GitHub$/.test(await text('#about')) && await page.getAttribute('#about a', 'href') === 'https://github.com/sample/arm');
    if (phone) check(name + ': only the list shows at first', !(await page.isVisible(file))); else check(name + ': the readme opens by itself', await page.locator('.md h1').innerText() === 'Sample arm');
    await page.click('#tree button:has-text("src")'); await page.click('#tree button:has-text("firmware/motor")');
    check(name + ': folders open, a chain of single folders is one row', await page.locator('#tree a:has-text("pins.h")').isVisible());
    await page.click('#tree a:has-text("main.cpp")'); await page.waitForSelector('.src .hljs-keyword'); await shot('code');
    check(name + ': code shows as it is, with line numbers', (await page.locator('.src').innerText()).includes('const char *s = "<b>&amp;";') && /^1\n2\n3\n4\n5\n6\n7$/.test((await page.locator('.nums').textContent())) && await fits());
    check(name + ': the address names the file', /^#v-[0-9a-f]{8}-alpha$/.test(await page.evaluate(() => location.hash)));
    await page.click('#after'); await page.waitForTimeout(300); check(name + ': next file', await text('#file h2') === 'pins.h');
    if (phone) { check(name + ': the list makes room for the file', !(await page.isVisible('#tree'))); await page.goBack(); await page.waitForTimeout(250); check(name + ': Back returns to the list with its folders open', await page.locator('#tree a:has-text("pins.h")').isVisible()); }
    await openPath('README.md'); await page.waitForSelector('.md'); await page.waitForTimeout(400); await shot('readme');
    const md = page.locator('.md');
    check(name + ': a readme is laid out', await md.locator('h1').innerText() === 'Sample arm' && await md.locator('table').count() === 1 && await md.locator('input').count() === 2 && /name: arm/.test(await md.locator('pre').innerText()) && await fits());
    check(name + ': a picture in it loads from the copy', await md.locator('img[alt=Plot]').evaluate(i => i.naturalWidth > 0));
    check(name + ': nothing in it runs', await page.title() === 'Preview hub' && await md.locator('script,form,style:not(:first-child)').count() === 0 && await md.locator('a:has-text("bad")').getAttribute('href') === null);
    await page.click('.doing button:has-text("Show source")'); check(name + ': its source', /onerror=/.test(await page.locator('.src').innerText())); await page.click('.doing button:has-text("Show page")');
    await md.locator('a:has-text("wiring")').click(); await page.waitForTimeout(400); check(name + ': a link between files works', await text('#file h2') === 'wiring notes.md');
    await md.locator('.drawn svg').waitFor(); await page.waitForTimeout(200); await shot('drawn'); check(name + ': a diagram in a text is drawn, a wrong one stays text', await md.locator('.drawn svg').count() === 1 && /Plug.*Socket/.test(await md.locator('.drawn').textContent()) && /"nodes": \[\]/.test(await md.locator('pre').innerText()) && await fits());
    await toList(); await openPath('plot.png'); check(name + ': picture', /\d+ × \d+ pixels/.test(await text('.doing')) && await fits());
    await toList(); await openPath('hub.svg'); check(name + ': drawing', await page.locator('.sheet img').evaluate(i => i.naturalWidth > 0));
    await toList(); await openPath('bracket.stl'); await page.waitForSelector('.turn canvas', { timeout: 20000 }); await page.waitForTimeout(300); await shot('stl'); check(name + ': 3D part with its size', /40 × 30 × 12/.test(await text('.doing')));
    await toList(); check(name + ': one 3D stage at a time', phone ? await page.locator('canvas').count() === 0 : true);
    await openPath('guide.pdf'); await page.waitForTimeout(1200); await shot('pdf'); check(name + ': PDF pages', await page.locator('.pages canvas').count() === 2 && /2 pages/.test(await text('.doing')) && await page.locator('.pages canvas').first().evaluate(c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 90) n++; return n > 50; }));
    await toList(); await openPath('log.csv'); const lines = async () => (await page.locator('.nums').textContent()).split('\n').length, some = await lines();
    await page.click('button:has-text("Show the whole file")'); await page.waitForTimeout(300); check(name + ': a long file comes in two steps', some < 60001 && await lines() >= 60001);
    for (const [f, says] of [['key.txt', /may hold a password/], ['.env', /may hold a password/], ['empty.py', /empty/], ['bracket.step.zip', /cannot show \.zip/], ['link.txt', /link to \/etc\/passwd/], ['old.txt', /café/]]) { await toList(); await openPath(f); check(name + ': ' + f, says.test(await text(file))); }
    await toList(); await page.fill('#find', 'nothing-like-this'); check(name + ': no match says so', /No file has that name/.test(await text('#tree'))); await page.fill('#find', '');
    if (!(await page.isVisible('#tree a:has-text("main.cpp")'))) await page.click('#tree button:has-text("firmware/motor")');
    await page.click('#tree a:has-text("main.cpp")'); await page.waitForTimeout(300);
    await page.evaluate(r => { mockData.folders.alpha = { ...r, project: 'alpha', copiedAt: Date.now() }; mockSend(); }, sample.two.record); await page.waitForTimeout(500);
    check(name + ': a newer copy updates the open file', /return 1/.test(await page.locator('.src').innerText()) && /1 file was not committed/.test(await page.locator('#about').textContent()));
    await page.reload(); await page.waitForSelector('.src'); check(name + ': the address opens the file again', await text('#file h2') === 'main.cpp');
    await page.goto('http://hub.test/#v-00000000-alpha'); await page.waitForTimeout(400); check(name + ': a file that is gone says so', /not in the newest copy/.test(await text(file)));
    await page.click('#projects a:has-text("Sample shop")'); await page.waitForTimeout(250); check(name + ': a project without a copy says so', /no copy of this folder yet/.test(await text('#tree')) && !(await page.isVisible('#find'))); await shot('nofiles');
    await page.click('#pages a:has-text("Tasks")'); await page.waitForTimeout(200); check(name + ': back to its tasks', await page.locator('.story').count() === 2 && !(await page.isVisible('#files')));
    await page.click('#projects a:has-text("All")'); await page.waitForTimeout(200);
    }

    /* Branches of one project */
    if (part === 'branches') {
    const phone = name !== 'laptop', pickBox = page.locator('#branch'), fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), hashNow = () => page.evaluate(() => location.hash);
    const code = async () => { await page.click('#tree a:has-text("main.cpp")'); await page.waitForSelector('.src'); await page.waitForTimeout(200); return text('.src'); };
    await page.evaluate(([main, grip]) => { const now = Date.now(), min = 6e4; mockData.folders = { alpha: { ...mockData.folders.alpha, copiedAt: now - 300 * min }, 'alpha--main': { ...main, project: 'alpha', copiedAt: now - 3 * min }, 'alpha--feature-grip': { ...grip, project: 'alpha', copiedAt: now - 40 * min } }; mockSend(); }, [sample.one.record, sample.grip.record]);
    await page.click('.lead a:has-text("Browse the files")'); await page.waitForSelector('#tree button.row'); await page.waitForTimeout(600); await shot('branches');
    check(name + ': a menu with each branch once, main first', (await pickBox.locator('option').allInnerTexts()).join() === 'main,feature/grip' && await pickBox.isVisible() && (await pickBox.boundingBox()).height >= 44 && await fits());
    check(name + ': it opens on the branch that changed last', await pickBox.inputValue() === 'feature/grip' && /^Last change 3 h ago, copied 40 min ago\./.test(await text('#about')));
    await page.click('#tree button:has-text("src")'); await page.click('#tree button:has-text("firmware/motor")');
    check(name + ': with the files of that branch', await page.locator('#tree a:has-text("grip.h")').isVisible() && /return 7/.test(await code()));
    if (phone) { await page.goBack(); await page.waitForTimeout(250); }
    await pickBox.selectOption('main'); await page.waitForTimeout(500); await shot('branch-main');
    check(name + ': choosing main shows main, with the same folders open', await page.locator('#tree a:has-text("pins.h")').isVisible() && await page.locator('#tree a:has-text("grip.h")').count() === 0 && /\/main$/.test(await hashNow()) && /copied 3 min ago/.test(await text('#about')));
    if (!phone) check(name + ': and the same file, as it is there', /return 0/.test(await text('.src')) && await text('#file h2') === 'main.cpp');
    check(name + ': a file opens from the chosen branch', /return 0/.test(await code()) && /^#v-[0-9a-f]{8}-alpha\/main$/.test(await hashNow()));
    await page.reload(); await page.waitForSelector('.src'); await page.evaluate(([main, grip]) => { mockData.folders = { 'alpha--main': { ...main, project: 'alpha' }, 'alpha--feature-grip': { ...grip, project: 'alpha' } }; mockSend(); }, [sample.one.record, sample.grip.record]); await page.waitForTimeout(400);
    check(name + ': after a reload it is still main', /return 0/.test(await text('.src')) && await page.evaluate(() => document.getElementById('branch').value) === 'main');
    if (phone) { await page.click('.toall'); await page.waitForTimeout(200); }
    await pickBox.selectOption('feature/grip'); await page.waitForTimeout(400); await page.goBack(); await page.waitForTimeout(400); check(name + ': Back returns to the branch before', await page.evaluate(() => document.getElementById('branch').value) === 'main');
    await page.goto('http://hub.test/#p-alpha'); await page.waitForTimeout(200); await page.click('#pages a:has-text("Files")'); await page.waitForTimeout(400); check(name + ': the choice stays when you come back to Files', await pickBox.inputValue() === 'feature/grip');
    await page.click('#tree a:has-text("grip.h")'); await page.waitForSelector('.src'); const at = await hashNow();
    await page.evaluate(h => { location.hash = h.replace(/\/.*/, '/main'); }, at); await page.waitForTimeout(400); check(name + ': a file that is not on a branch says so', /not on branch main/.test(await text('#file')));
    await page.evaluate(() => { location.hash = '#f-alpha/feature%2Fgone'; }); await page.waitForTimeout(400); check(name + ': a branch without a copy says so and shows another', /^Branch feature\/gone has no copy here any more, so this is /.test(await text('#about')) && await page.locator('#tree button:has-text("src")').isVisible());
    await page.evaluate(() => { const c = mockData.folders, long = 'claude/a-branch-with-a-name-that-is-far-too-long-for-a-phone'; c.x = { ...c['alpha--main'], branch: long, copiedAt: Date.now(), changedAt: Date.now() }; mockSend(); location.hash = '#f-alpha/' + encodeURIComponent(long); }); await page.waitForTimeout(400); await shot('branch-long');
    check(name + ': a long name fits', await fits() && (await pickBox.locator('option').allInnerTexts())[0] === 'main');
    await page.goto('http://hub.test/#p-beta'); await page.goto('http://hub.test/#f-alpha'); await page.waitForTimeout(400); const was = await pickBox.inputValue();
    await page.evaluate(() => { mockData.folders['alpha--main'].changedAt = Date.now() + 1e6; mockSend(); }); await page.waitForTimeout(300); check(name + ': news from another branch does not take you away', was !== 'main' && await pickBox.inputValue() === was);
    await page.evaluate(() => { mockData.folders = { m: mockData.folders['alpha--main'] }; mockSend(); }); await page.waitForTimeout(400); check(name + ': one branch needs no menu', !(await pickBox.isVisible()) && /^Branch main, copied/.test(await text('#about')));
    await page.click('#projects a:has-text("All")'); await page.waitForTimeout(200);
    }

    /* Software: the layers with their modules, and what uses what */
    if (part === 'software') {
    const phone = name !== 'laptop', drawn = () => page.waitForSelector('#soft .draw svg'), node = t => page.locator('#soft [data-key]', { hasText: t }), box = async l => l.boundingBox(), hash = () => page.evaluate(() => location.hash), told = page.locator('#soft .told');
    await page.click('#projects a:has-text("Sample arm")'); await page.click('#pages a[href^="#s-"]'); await drawn(); await page.waitForTimeout(300); await shot('soft'); await page.screenshot({ path: path.join(out, `${name}-soft-all.png`), fullPage: true });
    check(name + ': software: every module and line, without tasks', await page.locator('#soft [data-key]').count() === 7 && await page.locator('#soft [data-ends]').count() === 7 && !(await page.isVisible('#main')) && !(await page.isVisible('#arch')) && await page.locator('#pages a').nth(2).getAttribute('aria-current') === 'true');
    const y = []; for (const t of ['Menu', 'Planner', 'Angle solver', 'Motor driver', 'Servo library']) y.push((await box(node(t))).y); check(name + ': software: the layers from top to bottom, and in a layer the user above what it uses', y.every((v, i) => !i || v > y[i - 1]));
    check(name + ': software: no two modules over each other, readable, not too wide', await page.evaluate(() => { const b = [...document.querySelectorAll('#soft [data-key]')].map(e => e.getBoundingClientRect()); return b.every((p, i) => b.every((q, j) => i === j || p.right <= q.left || q.right <= p.left || p.bottom <= q.top || q.bottom <= p.top)) && [...document.querySelectorAll('#soft svg text')].every(t => t.getBoundingClientRect().height >= 13) && document.documentElement.scrollWidth <= innerWidth; }));
    check(name + ': software: text stays text', (await text('#soft .say >> nth=0')) === 'The screen asks, the <b>planner</b> thinks, the drivers move.' && (await page.locator('.layer h2').allInnerTexts()).join('|') === 'Screen|Movement|Hardware|Outside the project');
    await node('Planner').click(); await page.waitForTimeout(250); await shot('soft-told'); const says = await told.innerText();
    check(name + ': software: a tap shows what it uses and what uses it', /Uses: Angle solver \(one per point\), Log\./.test(says) && /Used by: Menu \(asks for a drink\)/.test(says) && await page.locator('#soft .away[data-key]').count() === 3 && await hash() === '#s-alpha/planner');
    const seen = await box(told); check(name + ': software: that is on the screen', seen.y >= 0 && seen.y + seen.height <= view.height);
    check(name + ': software: other news leaves it as it is', await page.evaluate(() => { mockSend(); return document.querySelectorAll('#soft .away').length > 0; }) && await told.isVisible());
    await node('Planner').click(); check(name + ': software: a second tap closes it', !(await told.isVisible()) && await page.locator('#soft .away').count() === 0 && await hash() === '#s-alpha');
    await node('Log').focus(); await page.keyboard.press('Enter'); check(name + ': software: the keyboard works too', /Used by: Menu, Planner/.test(await told.innerText()));
    await page.locator('.layer dt a', { hasText: 'Motor driver' }).click(); await page.waitForTimeout(900); const at = await box(node('Motor driver')); check(name + ': software: a name in the list goes to its box', at.y > 0 && at.y < view.height && /Stop button \(cuts the power\)/.test(await told.innerText()));
    await page.reload(); await drawn(); await page.waitForTimeout(900); const again = await box(node('Motor driver')); check(name + ': software: so does its address', /Three motors/.test(await told.innerText()) && again.y > 0 && again.y < view.height);
    await told.locator('a').click(); await page.waitForSelector('#file h2'); check(name + ': software: a module opens its file', await text('#file h2') === 'pins.h' && !(await page.isVisible('#soft')));
    await page.click('#pages a[href^="#s-"]'); await drawn(); await page.click('#projects a:has-text("Sample shop")'); await page.waitForTimeout(250); check(name + ': software: a project without it says so', await hash() === '#s-beta' && /no software architecture of this project yet/.test(await text('#soft'))); await page.click('#projects a:has-text("All")');
    }

    /* Architecture: the whole system first, then its parts */
    if (part === 'architecture') {
    const phone = name !== 'laptop', fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), node = (scope, t) => page.locator(`${scope} [data-key]`, { hasText: t }).first(), top = s => page.locator(s).first().evaluate(e => e.getBoundingClientRect().top),
      reached = s => page.locator(s).evaluate(e => Math.abs(e.getBoundingClientRect().top) < 30 || scrollY + innerHeight > document.documentElement.scrollHeight - 2 && e.getBoundingClientRect().top < innerHeight / 2);
    await page.click('#projects a:has-text("Sample arm")'); await page.waitForTimeout(200);
    const tabs = page.locator('#pages a'); check(name + ': the tabs, in one row', (await tabs.allInnerTexts()).slice(0, 4).join() === 'Tasks,Architecture,' + soft + ',Files' && new Set(await tabs.evaluateAll(a => a.slice(0, 4).map(e => e.offsetTop))).size === 1 && await fits());
    await page.evaluate(() => { const own = Object.entries(mockData.twins).filter(([, t]) => t.project === 'alpha').map(([k]) => k); own.slice(1).forEach(k => delete mockData.twins[k]); mockSend(); }); await page.waitForTimeout(200);
    check(name + ': also with a digital twin', (await tabs.count()) === 5 && new Set(await tabs.evaluateAll(a => a.map(e => e.offsetTop))).size === 1 && await fits());
    await page.click('#pages a[href^="#a-"]'); await page.waitForFunction(() => document.querySelectorAll('#arch .draw svg').length === 3); await page.waitForTimeout(300); await shot('arch'); await page.screenshot({ path: path.join(out, `${name}-arch-all.png`), fullPage: true });
    check(name + ': the whole system on top, without tasks or roadmap', await page.locator('#arch .whole svg [data-key]').count() === 5 && await top('.whole svg') < 420 && !(await page.isVisible('#main')) && !(await page.isVisible('#road')) && await tabs.nth(1).getAttribute('aria-current') === 'true');
    check(name + ': below it each part, then its details', (await page.locator('.part h2').allInnerTexts()).join('|') === 'Asks what you want|Plans the movement of the arm|Turns the joints' && await page.locator('.part').nth(1).evaluate(p => p.querySelector('.say').getBoundingClientRect().top < p.querySelector('dl').getBoundingClientRect().top) && (await top('.whole')) < (await top('.part')));
    check(name + ': readable and not wider than the screen', await fits() && await page.evaluate(() => [...document.querySelectorAll('#arch svg text')].every(t => t.getBoundingClientRect().height >= 14) && [...document.querySelectorAll('#arch svg')].every(s => s.getBoundingClientRect().right <= innerWidth)));
    check(name + ': no dark bands behind the titles', await page.evaluate(() => { for (let e = document.querySelector('.part h2'); e !== document.body; e = e.parentElement) if (getComputedStyle(e).backgroundColor !== 'rgba(0, 0, 0, 0)') return false; return true; }));
    check(name + ': text stays text', (await text('.whole .say')) === 'You choose a drink and the arm <b>pours</b> it.' && /<i>once<\/i>/.test(await page.locator('.part dl').first().innerText()));
    await node('.whole', 'Turns the joints').click(); await page.waitForTimeout(900); await shot('arch-part');
    check(name + ': a tap on a box goes to its part', await page.evaluate(() => { const p = [...document.querySelectorAll('.part')][2].getBoundingClientRect(); return p.top >= -2 && p.top < innerHeight * .75; }) && await page.evaluate(() => location.hash) === '#a-alpha/motors');
    await page.goBack(); await page.waitForTimeout(900); check(name + ': Back returns to the whole system', await page.evaluate(() => location.hash) === '#a-alpha' && await top('.whole .say') > 0 && await top('.whole .say') < 400);
    await node('.whole', 'You').click(); check(name + ': a box without a part tells about itself', /Anyone who is thirsty/.test(await text('.whole .told')) && await page.locator('.whole .away').count() > 0);
    await node('.part[data-part=plan]', 'Works out').click(); await page.waitForTimeout(200); await shot('arch-told'); check(name + ': a box inside a part does too', /50 times a second/.test(await text('.part[data-part=plan] .told')));
    const same = await page.evaluate(() => { const s = document.querySelector('.whole svg'); s.dataset.mark = 1; mockSend(); return document.querySelector('.whole svg').dataset.mark; }); check(name + ': other news leaves it as it is', same === '1' && await page.locator('.part[data-part=plan] .told').isVisible());
    await node('.part[data-part=plan]', 'Works out').click(); check(name + ': a second tap closes it', !(await page.locator('.part[data-part=plan] .told').isVisible()));
    await page.locator('.part[data-part=plan] .name a').click(); await page.waitForTimeout(900); check(name + ': back to the top', await top('.whole .say') > 0 && await top('.whole .say') < 400);
    await node('.whole', 'Plans the').focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(900); check(name + ': the keyboard works too', await page.evaluate(() => location.hash) === '#a-alpha/plan' && await reached('.part[data-part=plan]'));
    await page.reload(); await page.waitForFunction(() => document.querySelectorAll('#arch .draw svg').length === 3); await page.waitForTimeout(500); check(name + ': its address opens on that part', await reached('.part[data-part=plan]'));
    await page.locator('.part dd a', { hasText: 'main.cpp' }).click(); await page.waitForSelector('.src'); check(name + ': a detail opens its file', await text('#file h2') === 'main.cpp' && !(await page.isVisible('#arch')));
    await page.click('#pages a[href^="#a-"]'); await page.waitForTimeout(300); await page.evaluate(() => { mockData.architectures.alpha.parts.pop(); mockData.architectures.alpha.intro = 'Now with two parts.'; mockSend(); }); await page.waitForTimeout(500); check(name + ': a new version replaces it', await page.locator('.part').count() === 2 && /two parts/.test(await text('.whole')));
    await page.click('#projects a:has-text("Sample shop")'); await page.waitForTimeout(250); check(name + ': another project keeps the tab, and says when there is none', await page.evaluate(() => location.hash) === '#a-beta' && /no architecture of this project yet/.test(await text('#arch')));
    await page.click('#projects a:has-text("All")'); await page.waitForTimeout(200); check(name + ': all projects show no architecture', !(await page.isVisible('#arch')) && await page.isVisible('#main'));
    }

    /* Interactive results */
    if (part === 'apps') {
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
    await page.click('#older'); const card = page.locator('.story', { hasText: 'Try the lamp' });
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
    }

    /* Digital twins: a button at the top of every view, in one row with Tasks and Files */
    if (part === 'twins') {
    const row = page.locator('#pages'), names = () => page.locator('#pages a').allInnerTexts(), embeds = () => page.evaluate(() => ({ ...mockEmbed })), slim = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    await shot('twins');
    check(name + ': every twin shows, also without a task, and text stays text', (await names()).join() === 'Sample arm simulator,Robot, first <b>move</b>');
    check(name + ': above the tasks, large enough to tap, not wider than the screen', (await row.boundingBox()).y < 160 && (await row.boundingBox()).y + (await row.boundingBox()).height <= (await page.locator('.story').first().boundingBox()).y && (await row.locator('a').first().boundingBox()).height >= 44 && (await row.boundingBox()).y < (await page.locator('#road').boundingBox()).y && await slim());
    check(name + ': no twin runs before it is opened', (await embeds()).calls.length === 0);
    await page.click('#projects a:has-text("Sample shop")'); await page.waitForTimeout(150); check(name + ': a project without a twin has only its pages', (await names()).join() === 'Tasks,Architecture,' + soft + ',Files');
    await page.click('#projects a:has-text("Sample arm")'); await page.waitForTimeout(150); await shot('twins-project');
    check(name + ': a project shows only its own', (await names()).join() === 'Tasks,Architecture,' + soft + ',Files,' + twin && new Set(await row.locator('a').evaluateAll(l => l.map(a => a.getBoundingClientRect().top))).size === 1);
    await page.click('#pages a:has-text("Files")'); await page.waitForSelector('#tree a.row'); await page.waitForTimeout(300); await shot('twins-files');
    check(name + ': also in its Files view', (await names()).join() === 'Tasks,Architecture,' + soft + ',Files,' + twin && (await row.boundingBox()).y < 160 && await slim());
    await page.click('#pages a[href="#t-w2"]'); await page.waitForTimeout(700); await shot('twin');
    const call = (await embeds()).calls[0];
    check(name + ': one tap starts it from its link', (await embeds()).running === 1 && call.input.slug === 'https://claude.ai/artifact/SampleArm1' && await text('#title') === 'Sample arm simulator' && /simulated/.test(await text('#caption')));
    const under = await page.evaluate(() => ['title', 'caption'].map(i => document.getElementById(i).getBoundingClientRect())); check(name + ': the caption stands under the title', under[1].top >= under[0].bottom - 1 && Math.abs(under[1].left - under[0].left) < 1);
    check(name + ': it stands alone, without Previous and Next', await text('#where') === 'Sample arm, updated 3 h ago' && !(await page.locator('#next').isVisible()) && await page.evaluate(() => location.hash) === '#t-w2');
    await page.evaluate(() => { mockData.twins.w2.updatedAt = Date.now(); mockSend(); }); await page.waitForTimeout(200); check(name + ': news from a project does not stop it', (await embeds()).running === 1 && (await embeds()).calls.length === 1);
    await page.click('#close'); await page.waitForTimeout(250); check(name + ': Close stops it and returns to the files', (await embeds()).running === 0 && await page.evaluate(() => location.hash) === '#f-alpha' && await page.locator('#tree a.row').count() > 0);
    await page.goto('http://hub.test/#t-w1'); await page.reload(); await page.waitForSelector('dialog[open]', { timeout: 20000 }); await page.waitForTimeout(700);
    check(name + ': a link opens a twin by itself', /first <b>move/.test(await text('#title')) && (await embeds()).running === 1 && /^Sample robot, updated/.test(await text('#where')));
    await page.keyboard.press('Escape'); await page.waitForTimeout(250); check(name + ': Escape closes it', (await embeds()).running === 0 && (await names()).length === 2);
    await page.evaluate(() => { location.hash = '#r-r3'; }); await page.waitForTimeout(600); check(name + ': a result among others has Previous and Next', await page.locator('#next').isVisible()); await page.click('#close');
    await page.evaluate(() => { mockData.twins.w2.artifact = 'https://claude.ai.example.com/artifact/x'; mockSend(); location.hash = '#t-w2'; }); await page.waitForTimeout(600);
    check(name + ': a wrong link starts nothing', /no valid link/.test(await text('#track')) && (await embeds()).running === 0); await page.click('#close'); await page.waitForTimeout(150);
    await page.evaluate(() => { for (const i of [3, 4, 5]) mockData.twins['x' + i] = { project: 'gamma', title: 'Generator with a rather long name ' + i, caption: '', artifact: 'https://claude.ai/artifact/S' + i, updatedAt: Date.now() }; mockSend(); }); await page.waitForTimeout(200); await shot('twins-five');
    check(name + ': five fit too, none out of sight', (await names()).length === 5 && await slim() && (await row.boundingBox()).height < 280 && await row.locator('a').evaluateAll(l => l.every(a => a.getBoundingClientRect().right <= innerWidth)));
    await page.evaluate(() => { mockData.twins = {}; mockSend(); }); await page.waitForTimeout(200); check(name + ': without twins there is no row', !(await row.isVisible()));
    }

    /* Roadmap: where a project is and what it works towards */
    if (part === 'roadmap') {
    const slim = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), box = s => page.locator(s).first().boundingBox();
    const clear = () => page.evaluate(() => { const t = [...document.querySelectorAll('.route .stop span,.route .stop em,.route .stop i')].map(e => e.getBoundingClientRect()); return t.every((a, i) => t.every((b, k) => k <= i || a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1)); });
    await shot('roads');
    check(name + ': all projects: a strip each, above the tasks', await page.locator('.strips a').count() === 2 && await page.locator('.strips a:first-child .strip i:not(.end)').evaluateAll(l => new Set(l.map(e => Math.round(e.getBoundingClientRect().top))).size === 1) && (await box('#road')).y < (await box('.story')).y && await slim());
    const arm = await page.locator('.strips a', { hasText: 'Sample arm' }).innerText(); check(name + ': a strip says where it is and what for', /2 of 5 done/.test(arm) && /Now\s+Build the first arm/.test(arm) && /Goal\s+An arm that <i>pours<\/i> tea by itself/.test(arm));
    await page.click('.strips a:has-text("Sample arm")'); await page.waitForTimeout(250); await shot('road');
    const list = await page.locator('.route li').allInnerTexts();
    check(name + ': a tap opens the route, with the goal at the end', await page.evaluate(() => location.hash) === '#p-alpha' && list.length === 6 && /Goal\s+An arm that <i>pours/.test(list[5]) && /Teach it a <b>movement<\/b>/.test(list[3]));
    check(name + ': one stage is marked as here, with what is going on', list.filter(t => /We are here/.test(t)).length === 1 && /Build the first arm/.test(list[2]) && await text('.told') === 'Build the first arm: The bracket is being checked. Then print it.');
    const road = await box('#road'); check(name + ': all of it on the first screen, nothing over another', road.y + road.height < view.height * .72 && road.y < (await box('.story')).y && await clear() && await slim());
    const lined = (s, side) => page.locator(s).evaluateAll((l, side) => new Set(l.map(e => Math.round(e.getBoundingClientRect()[side]))).size === 1, side);
    check(name + ': its tiles lie on one line', await lined('.route .stop i', name === 'laptop' ? 'top' : 'left'));
    check(name + ': readable', await page.evaluate(() => [...document.querySelectorAll('#road *')].every(e => !e.innerText || parseFloat(getComputedStyle(e).fontSize) >= 13)));
    await page.click('.stop:has-text("Teach it")'); check(name + ': a tap on a stage tells what it holds', await text('.told') === 'Teach it a <b>movement</b>: Needs the first arm.' && await page.locator('.stop[aria-pressed=true]').count() === 1); await shot('road-tap');
    await page.evaluate(() => { const r = mockData.roadmaps.alpha; r.stages[2].state = 'done'; r.stages[3].state = 'now'; mockSend(); }); await page.waitForTimeout(200);
    check(name + ': it moves on by itself', /We are here/.test(await page.locator('.route li').nth(3).innerText()) && /^Teach it/.test(await text('.told')));
    await page.click('#pages a:has-text("Files")'); await page.waitForTimeout(200); check(name + ': Files stays free for the files', !(await page.locator('#road').isVisible()));
    await page.evaluate(() => { location.hash = '#p-gamma'; }); await page.waitForTimeout(250); await shot('road-two');
    check(name + ': two stages at the same time', await page.locator('.stop em').allInnerTexts().then(t => t.join()) === 'We are here,Also now' && await clear() && await page.locator('.route .next').count() === 1);
    await page.evaluate(() => { mockData.roadmaps.gamma.stages.forEach(s => { s.state = 'done'; }); mockSend(); }); await page.waitForTimeout(200); await shot('road-reached'); check(name + ': the end', /Goal reached/.test(await text('.goal')) && !(await page.locator('.told').isVisible()));
    await page.evaluate(() => { mockData.roadmaps.gamma.stages = Array.from({ length: 7 }, (_, i) => ({ title: 'Twenty-eight letters, stage' + i, state: i < 3 ? 'done' : i === 3 ? 'now' : 'next', note: 'As long as a note may be: what is going on, what still has to happen before this stage is done, and what the user has to do for it, in plain words here.' })); mockData.roadmaps.gamma.goal = 'The longest goal that still fits in the space that it gets'; mockSend(); }); await page.waitForTimeout(200); await shot('road-long');
    const most = await box('#road'); check(name + ': the longest one fits the first screen too', most.y + most.height <= view.height && await clear() && await slim());
    await page.evaluate(() => { location.hash = '#p-beta'; }); await page.waitForTimeout(250); check(name + ': without a roadmap there is nothing', !(await page.locator('#road').isVisible()));
    await page.evaluate(() => { mockData.roadmaps = { alpha: { goal: 'x' } }; mockSend(); location.hash = '#all'; }); await page.waitForTimeout(250); check(name + ': an empty one shows nothing', !(await page.locator('#road').isVisible()));
    }
    await page.evaluate(() => { mockData.tasks.t1.now = 'Exporting now.'; mockData.tasks.t1.updatedAt = Date.now(); mockSend(); }); await page.waitForTimeout(150);
    check(name + ', ' + part + ': live update appears', /Exporting now/.test(await text('.lead .now')));
    check(name + ', ' + part + ': no script errors ' + errors.join('; '), !errors.length);
    await page.close();
  }));
  await browser.close(); process.exit(failed ? 1 : 0);
})();
