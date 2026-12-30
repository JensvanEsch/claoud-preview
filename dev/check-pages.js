// Checks pages.js, which turns the texts in docs/hub into the records of the hub, in an invented project. check.js runs this too.
//   node dev/check-pages.js
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync, execFileSync } = require('child_process');
const SKILL = path.join(__dirname, '../plugin/skills/preview-hub'), { pages } = require(SKILL + '/scripts/pages.js');
const guide = f => /^(`{3,})markdown\n([\s\S]*?)^\1$/m.exec(fs.readFileSync(`${SKILL}/guides/${f}.md`, 'utf8'))[2];

module.exports = check => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-pages-')), root = path.join(work, 'greenhouse'); let runs = 0;
  const git = (...a) => execFileSync('git', ['-C', root, '-c', 'user.name=x', '-c', 'user.email=x@example.com', ...a], { stdio: 'pipe' });
  const file = n => path.join(root, 'docs/hub', n + '.md'), text = n => fs.readFileSync(file(n), 'utf8'), edit = (n, a, b) => { if (!text(n).includes(a)) throw Error('not in ' + n + ': ' + a); fs.writeFileSync(file(n), text(n).replace(a, b)); };
  const save = () => { git('add', '.'); git('commit', '-qm', 'x'); };
  const run = (hub, ...more) => {
    const list = path.join(work, `hub${runs}.txt`), out = path.join(work, 'out' + runs++); fs.writeFileSync(list, hub.map(r => JSON.stringify({ notice: 'x', ...r })).join('\n'));
    const r = spawnSync('node', [SKILL + '/scripts/pages.js', root, '--hub', list, '-o', out, ...more], { encoding: 'utf8' }), m = /^\[$[\s\S]*?^\]$/m.exec(r.stdout);
    const writes = m ? JSON.parse(m[0]) : []; return { said: r.stdout + r.stderr, ok: r.status === 0, writes, data: writes.map(w => JSON.parse(fs.readFileSync(w.file_path, 'utf8'))), out };
  };
  try {
    fs.mkdirSync(path.join(root, 'src'), { recursive: true }); for (const f of ['water.py', 'valve.py']) fs.writeFileSync(path.join(root, 'src', f), '');
    git('init', '-q', '-b', 'main'); git('remote', 'add', 'origin', 'https://github.com/sample/Greenhouse.git'); save();
    const has = (r, t) => r.said.includes(t);

    for (const n of ['roadmap', 'architecture', 'software', 'twins']) { const name = n === 'twins' ? 'apps' : n, x = pages[n].read(guide(name)); check(`pages: the ${n} in the guide passes, and survives a round trip`, !pages[n].check(x).length && JSON.stringify(pages[n].read(pages[n].write(x))) === JSON.stringify(x)); }

    // The rules: short for the session, and every guide and script that they name is there
    const plugin = path.join(SKILL, '../..'), all = ['agents/hub.md', 'skills/preview-hub/SKILL.md', ...fs.readdirSync(SKILL + '/guides').map(f => 'skills/preview-hub/guides/' + f)].map(f => [f, fs.readFileSync(path.join(plugin, f), 'utf8')]);
    const lost = all.flatMap(([f, t]) => [...t.matchAll(/(?:guides|scripts|agents)\/[\w-]+\.\w+/g)].map(m => m[0]).filter(x => !fs.existsSync(path.join(plugin, x.startsWith('agents') ? x : 'skills/preview-hub/' + x))).map(x => f + ': ' + x));
    check('rules: every guide and script they name is there', !lost.length || console.log(lost));
    check('rules: what every session loads stays short', all[1][1].length < 4800 && /\nmodel: \w+\ntools: \S/.test(all[0][1]) && /^---\nname: hub\ndescription: \S/.test(all[0][1]) && /subagent_type: "preview-hub:hub"/.test(all[1][1]));

    // A project from before the texts existed: they come from the hub
    const plan = pages.roadmap.read(guide('roadmap')), arch = pages.architecture.read(guide('architecture')), [twin] = pages.twins.read(guide('apps')), { id, ...t } = twin;
    const hub = [{ id: 'greenhouse', version: 4, data: { ...plan, updatedAt: 1 } }, { id: 'greenhouse', version: 2, data: { ...arch, updatedAt: 1 } }, { id: 'greenhouse-simulator', version: 7, data: { ...t, project: 'greenhouse', updatedAt: t.updatedAt + 12345 } }, { id: 'other', version: 1, data: { ...plan, goal: 'Not ours' } }, { id: 'other-sim', version: 1, data: { ...t, project: 'other' } }];
    const none = run([]); check('pages: a project with nothing says so and writes nothing', none.ok && !none.writes.length && !fs.existsSync(file('roadmap')) && has(none, 'no record of it'));
    const first = run(hub); check('pages: missing texts are made from the hub', first.ok && !first.writes.length && has(first, 'Made from the hub: docs/hub/roadmap.md, docs/hub/architecture.md, docs/hub/twins.md') && /Goal:\*\* A greenhouse/.test(text('roadmap')) && /## Opens the valve/.test(text('architecture')) && !/Not ours/.test(text('roadmap')));
    save(); const again = run(hub); check('pages: nothing to write when nothing changed', again.ok && !again.writes.length && again.said.split('up to date').length === 4);
    fs.writeFileSync(file('software'), guide('software')); for (const f of ['main.py', 'settings.py', 'sensor.py']) fs.writeFileSync(path.join(root, 'src', f), '');
    const soft = run([{ id: 'other', version: 1, data: { ...pages.software.read(guide('software')), updatedAt: 1 } }]); check('pages: the software layers give a record, with the uses as ids', soft.ok && soft.writes.length === 1 && soft.writes[0].path === 'software/greenhouse' && !soft.writes[0].ifVersion && soft.data[0].layers.length === 4 && JSON.stringify(soft.data[0].layers[0].modules[0].uses[0]) === '{"to":"water-rules","why":"asks what to do"}' && soft.data[0].layers[0].modules[0].text === 'Runs every 10 minutes.');
    save(); check('pages: and nothing when they are on the hub', !run([{ id: 'greenhouse', version: 1, data: soft.data[0] }]).writes.length);

    // One line changes
    edit('roadmap', '- [ ] **Water one bed by itself** (now): The valve works on the bench. You still have to connect the hose.', '- [x] **Water one bed by itself**'); edit('roadmap', '**Water all three beds**', '**Water all three beds** (now): One valve left.');
    const roads = run([hub[0]]); check('pages: a changed text gives its record, with the version it replaces', roads.ok && roads.writes.length === 1 && has(roads, 'architecture.md: not compared') && roads.writes[0].path === 'roadmaps/greenhouse' && roads.writes[0].op === 'set' && roads.writes[0].ifVersion === 4 && roads.data[0].stages.map(s => s.state).join() === 'done,done,now,next' && Date.now() - roads.data[0].updatedAt < 6e4);
    save(); const moved = [{ id: 'greenhouse', version: 5, data: roads.data[0] }, hub[1], hub[2]];
    edit('twins', '2027-01-04 18:00 UTC', '2027-01-05 09:30 UTC'); edit('twins', 'Not written down yet', 'Run make. Also:'); const tw = run(moved);
    check('pages: a twin keeps its id and link, and notes for the next session stay off the hub', tw.ok && tw.writes.length === 1 && tw.writes[0].path === 'twins/greenhouse-simulator' && tw.writes[0].ifVersion === 7 && tw.data[0].updatedAt === Date.UTC(2027, 0, 5, 9, 30) && tw.data[0].project === 'greenhouse' && !/make/.test(JSON.stringify(tw.data)) && !('id' in tw.data[0]));

    // Another branch or session was first
    save(); const later = { ...roads.data[0], goal: 'A greenhouse that runs itself' }, other = [{ id: 'greenhouse', version: 6, data: later }]; edit('roadmap', 'One valve left.', 'All valves work.');
    const clash = run(other); check('pages: does not write over something this branch never had', !clash.ok && !clash.writes.length && has(clash, '--replace roadmap') && /runs itself/.test(fs.readFileSync(path.join(clash.out, 'roadmap.hub.md'), 'utf8')));
    const forced = run(other, '--replace', 'roadmap'); check('pages: --replace does, after a merge', forced.ok && forced.writes[0].ifVersion === 6);
    const behind = run([{ id: 'greenhouse', version: 5, data: { ...plan, updatedAt: 9 } }]); check('pages: an older version of this branch may be replaced', behind.ok && behind.writes.length === 1);
    save(); const second = { id: 'greenhouse-panel', version: 1, data: { ...t, title: 'Panel', project: 'greenhouse' } }, extra = run([...tw.data.map(d => ({ id: 'greenhouse-simulator', version: 8, data: d })), second]); check('pages: a twin that another session added is not lost', !extra.ok && /## Panel/.test(fs.readFileSync(path.join(extra.out, 'twins.hub.md'), 'utf8')));

    // Mistakes, each with its place
    const wrong = (n, a, b, expect, what) => { const was = text(n); edit(n, a, b); const r = run([]); fs.writeFileSync(file(n), was); check('pages: refuses ' + what, !r.ok && !r.writes.some(w => w.path.startsWith(pages[n].collection)) && expect.test(r.said) ? true : (console.log(r.said), false)); };
    wrong('architecture', '`src/water.py`', '`src/gone.py`', /src\/gone\.py, which is not on this branch/, 'a file that is gone');
    wrong('architecture', '## Opens the valve', '## Opens a valve', /Line \d+: "Opens a valve" is not the label of a box/, 'a part that is not a box');
    wrong('architecture', '"label": "Soil sensors"', '"label": "Soil sensors that measure water"', /Whole system: .*24/, 'a label that is too long');
    wrong('architecture', '"type": "flow",\n', '"type": "flow"\n', /Line \d+: this diagram is not valid JSON/, 'broken JSON');
    wrong('architecture', '- **Switching** (`src/valve.py`): GPIO 18, through a transistor.', '', /goes no deeper/, 'a part that goes no deeper');
    wrong('software', 'Settings (limits per bed)', 'Limits (per bed)', /Line \d+: "Water rules" uses "Limits", which is not the name of a module/, 'a use of a module that is not there');
    wrong('software', '`src/sensor.py`', '`src/gone.py`', /src\/gone\.py, which is not on this branch/, 'a module without its file');
    wrong('software', ' Uses: Settings (limits per bed).', '', /"Settings" is not connected/, 'a module without a line');
    wrong('roadmap', '- [ ] **Run a week on its own**', '- [ ] Run a week on its own', /Line \d+: .*does not belong in a roadmap/, 'a stage in another form');
    wrong('roadmap', 'All valves work.', 'x'.repeat(161), /161 characters, at most 160/, 'a note that is too long');
    wrong('twins', 'https://claude.ai/artifact/', 'https://claude.ai.example.com/artifact/', /needs the link of its artifact/, 'a twin with another address');
    edit('architecture', '## Opens the valve', '## Lets water through (box valve)'); fs.writeFileSync(file('architecture'), text('architecture').replace(/\n/g, '\r\n'));
    const named = run([]); check('pages: a part may have its own heading, also with Windows line ends', named.writes.some(w => w.path === 'architectures/greenhouse' && !w.ifVersion) && named.data.some(d => d.parts?.[1].title === 'Lets water through' && d.parts[1].id === 'valve'));
  } finally { fs.rmSync(work, { recursive: true }); }
};
if (require.main === module) { let bad = 0; module.exports((name, ok) => { console.log((ok ? 'ok    ' : 'FAIL  ') + name); if (!ok) bad++; }); process.exitCode = bad ? 1 : 0; }
