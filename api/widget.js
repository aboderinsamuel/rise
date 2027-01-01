// What the home screen widget shows. The private link travels in a header, never in the address.
const { rpc, bearer, UUID } = require('./_cloud.js'), R = require('../js/rules.js'), D = require('../js/data.js');
module.exports = async (req, res) => {
  const t = bearer(req), now = req.headers['x-now'] || ''; res.setHeader('cache-control', 'no-store');
  if (!UUID.test(t) || !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(now)) return res.status(400).json({ error: 'bad request' });
  let w; try { w = await rpc('widget_rows', { p_token: t }); } catch (e) { return res.status(502).json({ error: 'not reached' }); }
  if (!w || !w.profile || !w.profile.start) return res.status(404).json({ error: 'nothing here' });
  const p = w.profile, k = R.dayKey(new Date(now), p.turn), tasks = R.tasksOn(w.days, p.habits, k, k), d = w.days[k] || {}, c = R.climb(w.days, p.start, k);
  res.status(200).json({ level: c.level, points: c.points, today: c.today, into: c.into, prayed: !!d.prayed, closed: !!d.closed, done: tasks.filter(x => x.progress >= 1).length, tasks: tasks.slice(0, 12).map(x => ({ text: x.text, area: x.area, done: x.progress >= 1 })) });
};
