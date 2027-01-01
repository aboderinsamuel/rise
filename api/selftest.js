// Temporary: checks the keys once, for whoever holds the code. Removed after use.
const crypto = require('crypto'), push = require('web-push'), ai = require('./ai.js');
module.exports = async (req, res) => {
  if (crypto.createHash('sha256').update(String(req.headers['x-test'] || '')).digest('hex') !== 'b03e36122b4e39dc2783abc0cf48e8b9ee16ff90d82afa9d735377682f33661b') return res.status(404).end();
  const out = {}, e = process.env, want = /push: '([^']+)'/.exec(require('fs').readFileSync(require('path').join(__dirname, '../js/config.js'), 'utf8'))[1];
  try { const d = crypto.createECDH('prime256v1'); d.setPrivateKey(Buffer.from(e.VAPID_PRIVATE || '', 'base64url')); out.push = { publicMatchesApp: e.VAPID_PUBLIC === want, pairMatches: d.getPublicKey('base64url') === want, signs: !!push.getVapidHeaders('https://fcm.googleapis.com', 'https://rise-lovat.vercel.app', e.VAPID_PUBLIC, e.VAPID_PRIVATE, 'aes128gcm').Authorization }; } catch (x) { out.push = String(x.message).slice(0, 80); }
  out.key = { set: !!e.MODEL_API_KEY, tidy: e.MODEL_API_KEY === (e.MODEL_API_KEY || '').trim() };
  for (const kind of ['suggest', 'read']) { const at = Date.now(), r = await ai.ask(kind, kind === 'suggest' ? { goals: { body: 'Run 10 km without stopping' }, memory: [], recentDays: [], alreadyPicked: [] } : { goals: {}, memory: [], tasks: [{ index: 0, task: 'Run, 5 km', done: 0 }, { index: 1, task: 'Read, 20 pages', done: 0 }], note: 'ran 3 of 5 km, skipped reading' }); out[kind] = { ms: Date.now() - at, ...r }; }
  res.setHeader('cache-control', 'no-store'); res.status(200).json(out);
};
