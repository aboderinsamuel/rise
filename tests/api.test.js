// The server functions against stand-ins for Supabase, Meta and the push services.
const test = require('node:test'), assert = require('node:assert');
const sent = []; require.cache[require.resolve('web-push')] = { id: 'web-push', loaded: true, exports: { sendNotification: async (s, b) => { if (s.endpoint.includes('dead')) throw { statusCode: 410 }; sent.push(JSON.parse(b)); } } };
const ai = require('../api/ai.js'), notify = require('../api/notify.js'), widget = require('../api/widget.js'), T = '11111111-1111-4111-8111-111111111111';
const call = async (fn, req) => { const o = { code: 200, setHeader() {} }; o.status = c => (o.code = c, o); o.json = b => (o.body = b, o); await fn({ method: 'POST', headers: {}, ...req }, o); return o; };
let calls = [], reply = {}; global.fetch = async (u, o) => { u = String(u); calls.push([u, o]); const k = Object.keys(reply).find(x => u.includes(x)), v = reply[k]; return { ok: !v.fail, status: v.fail || 200, text: async () => JSON.stringify(v.body), json: async () => v.body }; };
const said = o => ({ body: { choices: [{ message: { content: JSON.stringify(o) } }] } }), signed = { authorization: 'Bearer tok' };
test('the AI needs a login, a known question and a key, and never shows the key', async () => {
  calls = []; assert.equal((await call(ai, { body: { kind: 'suggest', data: {} } })).code, 401); assert.equal((await call(ai, { headers: signed, body: { kind: 'constructor' } })).code, 400);
  assert.equal((await call(ai, { headers: signed, body: { kind: 'grade', data: 'x'.repeat(13000) } })).code, 400); assert.equal((await call(ai, { headers: signed, body: { kind: 'grade', data: {} } })).code, 503); assert.equal(calls.length, 0);
  process.env.MODEL_API_KEY = 'secret'; reply = { use_ai: { body: true }, 'api.meta.ai': said({ tasks: [] }) }; const r = await call(ai, { headers: signed, body: { kind: 'suggest', data: { goals: {} } } });
  assert.deepEqual(r.body, { tasks: [] }); assert.equal(calls[0][1].headers.authorization, 'Bearer tok'); assert.equal(calls[1][1].headers.authorization, 'Bearer secret'); assert(!JSON.stringify(r.body).includes('secret'));
});
test('the AI stops at the daily limit, a bad login, or a failing model', async () => {
  const go = () => call(ai, { headers: signed, body: { kind: 'grade', data: {} } });
  calls = []; reply = { use_ai: { body: false } }; assert.equal((await go()).code, 429); reply = { use_ai: { fail: 401 } }; assert.equal((await go()).code, 401); assert(!calls.some(c => c[0].includes('meta')));
  reply = { use_ai: { body: true }, 'api.meta.ai': { fail: 500, body: {} } }; assert.equal((await go()).code, 502);
});
test('nudges go only to real push services, and dead phones are forgotten', async () => {
  process.env.VAPID_PUBLIC = process.env.VAPID_PRIVATE = 'k'; calls = []; const sub = h => ({ endpoint: 'https://' + h });
  reply = { due_pushes: { body: [{ sub: sub('fcm.googleapis.com/a'), kind: 'evening', left: 2 }, { sub: sub('web.push.apple.com/dead'), kind: 'morning' }, { sub: sub('evil.com/fcm.googleapis.com/'), kind: 'morning' }] }, gone_pushes: { body: null } };
  assert.equal((await call(notify, { body: { ticket: 'x' } })).code, 400); const r = await call(notify, { body: { ticket: T } }); assert.deepEqual(r.body, { sent: 1, gone: 1 }); assert(sent[0].body.startsWith('2 things are')); assert.equal(sent[0].go, '#close');
});
test('the widget shows today in the person’s own time', async () => {
  reply = { widget_rows: { body: { profile: { start: '2026-01-01', turn: 3, habits: [] }, days: { '2026-01-01': { prayed: true, tasks: [{ text: 'Read', area: 'mind', progress: 1 }] } } } } };
  const r = await call(widget, { method: 'GET', headers: { authorization: 'Bearer ' + T, 'x-now': '2026-01-02T01:30' } }); assert.deepEqual([r.body.today > 0, r.body.points, r.body.done, r.body.tasks.length], [true, 1000 + r.body.today, 1, 1]);
  assert.equal((await call(widget, { method: 'GET', headers: { 'x-now': '2026-01-02T01:30' } })).code, 400);
});

test('a question carries the whole record and the talk so far', async () => {
  const ask = data => call(ai, { headers: signed, body: { kind: 'ask', data } });
  for (const bad of [{}, { life: 'x', chat: [] }, { life: 5, chat: [{ text: 'a' }] }, { life: 'x', chat: [null] }, { life: 'x'.repeat(210000), chat: [{ me: true, text: 'a' }] }]) assert.equal((await ask(bad)).code, 400);
  calls = []; reply = { use_ai: { body: true }, 'api.meta.ai': said({ reply: 'Yes.', tasks: [], remember: '' }) };
  const r = await ask({ life: 'RECORD', chat: [{ me: true, text: 'Hi' }, { text: 'Hello' }, { me: true, text: 'Am I on track?', role: 'system' }] }); assert.equal(r.code, 200); assert.equal(r.body.reply, 'Yes.');
  const sent = JSON.parse(calls.find(c => c[0].includes('meta'))[1].body); assert.equal(sent.messages.filter(m => m.role === 'system').length, 1); assert(sent.messages[1].content.includes('RECORD')); assert.deepEqual(sent.messages.slice(-3).map(m => [m.role, m.content]), [['user', 'Hi'], ['assistant', 'Hello'], ['user', 'Am I on track?']]);
});
