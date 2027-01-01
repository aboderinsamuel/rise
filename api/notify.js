// Sends the nudges that are due. Supabase calls this with a one-time ticket (see supabase/reminders.sql).
const { rpc, UUID } = require('./_cloud.js'), push = require('web-push');
const SAFE = /^https:\/\/([a-z0-9-]+\.)*(fcm\.googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)\//;
const words = x => x.kind === 'morning' ? { title: 'Wake up. Pray. Rise.', body: 'Two minutes, then the day is yours.', go: '#pray' }
  : { title: 'Close the day', body: x.left == null ? 'Say how it went, and take your points.' : x.left ? x.left + (x.left === 1 ? ' thing is' : ' things are') + ' still open. Finish one, then rest.' : 'You did all of it. Take your points and rest.', go: '#close' };
module.exports = async (req, res) => {
  const ticket = req.body && req.body.ticket; if (req.method !== 'POST' || !UUID.test(ticket || '')) return res.status(400).json({ error: 'bad request' });
  const { VAPID_PUBLIC, VAPID_PRIVATE } = process.env; if (!VAPID_PUBLIC || !VAPID_PRIVATE) return res.status(503).json({ error: 'no push keys yet' });
  const due = (await rpc('due_pushes', { p_ticket: ticket })).filter(x => SAFE.test(x.sub.endpoint)), gone = []; let sent = 0;
  const vapidDetails = { subject: 'https://' + (process.env.VERCEL_PROJECT_PRODUCTION_URL || req.headers.host), publicKey: VAPID_PUBLIC, privateKey: VAPID_PRIVATE };
  for (let i = 0; i < due.length; i += 50) await Promise.all(due.slice(i, i + 50).map(x => push.sendNotification(x.sub, JSON.stringify(Object.assign({ left: x.left }, words(x))), { vapidDetails, TTL: 3600, urgency: 'high', timeout: 8000 })
    .then(() => sent++, e => { if (e.statusCode === 404 || e.statusCode === 410) gone.push(x.sub.endpoint); else console.error('push', e.statusCode || e.name); })));
  if (gone.length) await rpc('gone_pushes', { p_ticket: ticket, p_endpoints: gone }); res.status(200).json({ sent, gone: gone.length });
};
