// The public side of Supabase. Nothing secret: each call carries the person's own login, or a one-time ticket.
const conf = {}; require('vm').runInNewContext(require('fs').readFileSync(require('path').join(__dirname, '../js/config.js'), 'utf8'), { window: conf });
const { url, key } = conf.RISE_CLOUD, UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
async function rpc(name, args, token) {
  const r = await fetch((process.env.RISE_CLOUD_URL || url) + '/rest/v1/rpc/' + name, { method: 'POST', headers: Object.assign({ apikey: key, 'content-type': 'application/json' }, token && { authorization: 'Bearer ' + token }), body: JSON.stringify(args || {}), signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw Object.assign(new Error('cloud ' + r.status), { status: r.status }); const t = await r.text(); return t ? JSON.parse(t) : null;
}
const bearer = req => (/^Bearer (.+)$/.exec(req.headers.authorization || '') || [])[1] || '';
module.exports = { rpc, bearer, UUID };
