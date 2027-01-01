// Storage and AI against a stand-in for Claude.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), vm = require('vm'), path = require('path');
const tick = () => new Promise(r => setTimeout(r, 15)), plain = x => JSON.parse(JSON.stringify(x));
function device(cloud, local = {}, answer) {
  const w = { localStorage: { getItem: k => local[k] ?? null, setItem: (k, v) => { local[k] = v; } }, location: { hash: '' }, setTimeout, clearTimeout, AbortController, Date, JSON, Promise, console };
  w.window = w.self = w; const asked = [];
  w.claude = { use: async n => ({
    user: { id: async () => cloud.uid },
    db: { collection: p => { const c = cloud[p] = cloud[p] || {}; return {
      doc: id => ({ set: async v => { c[id] = v; }, delete: async () => { delete c[id]; } }),
      onSnapshot: fn => setTimeout(() => fn({ metadata: { fromCache: false }, docs: Object.entries(c).map(([id, v]) => ({ id, data: () => v })) }), 5) }; } },
    sample: answer && { json: async p => { asked.push(p); return answer; } } })[n] || null };
  vm.createContext(w);
  for (const f of ['data', 'rules', 'store', 'ai']) vm.runInContext(fs.readFileSync(path.join(__dirname, '../js', f + '.js'), 'utf8'), w);
  return { S: w.RiseStore, AI: w.RiseAI, local, asked };
}
test('days reach a second device, privately per person', async () => {
  const cloud = { uid: 'u1' }, a = device(cloud); await a.S.connect(); await tick();
  a.S.saveProfile({ start: '2026-01-01', createdAt: 1 }); a.S.saveDay('2026-01-01', { prayed: true }); await tick();
  const b = device(cloud); await b.S.connect(); await tick();
  assert.equal(b.S.profile.start, '2026-01-01'); assert(b.S.days['2026-01-01'].prayed);
});
test('days kept before signing in are sent up', async () => {
  const cloud = { uid: 'u1' }, a = device(cloud); a.S.saveProfile({ start: '2026-01-01', createdAt: 1 }); a.S.saveDay('2026-01-01', { prayed: true });
  await a.S.connect(); await tick(); assert(cloud['data/users/u1']['d-2026-01-01'].prayed);
});
test('beginning on a new device does not overwrite older days', async () => {
  const cloud = { uid: 'u1', 'data/users/u1': { profile: { start: '2026-01-01', createdAt: 5, updatedAt: 6, seen: 2 }, 'd-2026-01-01': { prayed: true, updatedAt: 6 } } };
  const b = device(cloud); b.S.saveProfile({ start: '2026-05-01', createdAt: Date.now() }); await b.S.connect(); await tick();
  assert.equal(b.S.profile.start, '2026-01-01'); assert.equal(b.S.profile.seen, 2);
});
test('another person on the same browser sees none of it', async () => {
  const local = {}, a = device({ uid: 'u1' }, local); await a.S.connect(); await tick(); a.S.saveProfile({ start: '2026-01-01' }); await tick();
  const c2 = { uid: 'u2' }, b = device(c2, local); await b.S.connect(); await tick();
  assert.equal(b.S.profile, null); assert.deepEqual(c2['data/users/u2'], {});
});
test('erasing is not undone by an old device', async () => {
  const cloud = { uid: 'u1' }, a = device(cloud); await a.S.connect(); await tick();
  a.S.saveProfile({ start: '2026-01-01', createdAt: 1 }); a.S.saveDay('2026-01-01', { prayed: true }); await tick();
  const old = { ...a.local }; await tick(); a.S.reset(); await tick();
  const b = device(cloud, old); await b.S.connect(); await tick();
  assert.deepEqual(plain(b.S.days), {}); assert.equal(b.S.profile.start, undefined); assert.equal(cloud['data/users/u1']['d-2026-01-01'], undefined);
});
test('the sample day never touches the real ones', () => {
  const a = device({ uid: 'u1' }); a.S.saveProfile({ start: '2026-01-01' }); const before = a.local['rise.v1'];
  a.S.openSample({ start: 'x' }, {}); a.S.saveDay('2026-02-02', { prayed: true }); a.S.reset(); a.S.leaveSample();
  assert.equal(a.local['rise.v1'], before); assert.equal(a.S.profile.start, '2026-01-01');
});
test('the AI answer is checked, and memory off sends nothing', async () => {
  const a = device({ uid: 'u1' }, {}, { did: 'ran', percent: 700, reply: 'Good.' }); await a.AI.ready; assert.deepEqual(plain(await a.AI.grade('ran', { text: 'Run' })), { progress: 1, reply: 'Good.' });
  const b = device({ uid: 'u1' }, {}, [{ text: 'Walk', area: 'nowhere' }]); await b.AI.ready; b.S.saveProfile({ start: '2026-01-01', memory: ['secret line'], remember: true });
  assert.deepEqual(plain(await b.AI.suggest('2026-01-02', [])), [{ text: 'Walk', area: 'mind' }]); assert(b.asked[0].includes('secret line')); b.S.saveProfile({ remember: false }); await b.AI.suggest('2026-01-02', []); assert(!b.asked[1].includes('secret line'));
});
test('a bad or missing AI answer is not guessed at', async () => {
  const a = device({ uid: 'u1' }, {}, 'nonsense'); await a.AI.ready; a.S.saveProfile({ goals: {} });
  assert.equal(await a.AI.grade('hm', { text: 'Run 2 km' }), null); assert.equal(await a.AI.suggest('2026-01-02', []), null);
});
test('a backup restores everything and refuses other files', () => {
  const a = device({ uid: 'u1' }); a.S.saveProfile({ start: '2026-01-01', habits: [] }); a.S.saveDay('2026-01-01', { prayed: true }); const file = a.S.backup();
  const b = device({ uid: 'u2' }); b.S.saveDay('2026-03-03', { prayed: true }); b.S.restore(file);
  assert(b.S.days['2026-01-01'].prayed); assert(!b.S.days['2026-03-03'].prayed); assert.throws(() => b.S.restore('{"a":1}')); assert.throws(() => b.S.restore('hello'));
});
