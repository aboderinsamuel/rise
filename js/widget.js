// The iPhone widget: a small script for the free Scriptable app, made for one person.
window.RiseWidget = (site, token) => `// Rise widget. Keep this private: it can read your tasks.
const SITE = ${JSON.stringify(site)}, TOKEN = ${JSON.stringify(token)};
const C = { spirit: '#a06bff', mind: '#6f95ff', body: '#ffb81f', food: '#ff6a4a' };
const n = new Date(), p = x => String(x).padStart(2, '0');
const w = new ListWidget(), small = config.widgetFamily === 'small';
const g = new LinearGradient(); g.colors = [new Color('#a3122b'), new Color('#210a1e')]; g.locations = [0, 1];
w.backgroundGradient = g; w.url = SITE; w.refreshAfterDate = new Date(Date.now() + 15 * 60000);
const say = (to, s, f, c) => { const t = to.addText(s); t.font = f; t.textColor = new Color(c || '#fff7ea'); t.lineLimit = 1; t.minimumScaleFactor = 0.7; return t; };
try {
  const r = new Request(SITE + 'api/widget'); r.timeoutInterval = 12;
  r.headers = { Authorization: 'Bearer ' + TOKEN, 'x-now': n.getFullYear() + '-' + p(n.getMonth() + 1) + '-' + p(n.getDate()) + 'T' + p(n.getHours()) + ':' + p(n.getMinutes()) };
  const d = await r.loadJSON(); if (!d.level) throw 0;
  const top = w.addStack(); top.centerAlignContent(); say(top, 'Level ' + d.level, new Font('Georgia', small ? 22 : 26)); top.addSpacer(); say(top, '+' + d.today, Font.boldSystemFont(15), '#ffb84d');
  say(w, d.points + ' Elo', Font.semiboldSystemFont(12), '#e2ccd3'); w.addSpacer(8);
  const open = d.tasks.filter(t => !t.done), max = config.widgetFamily === 'large' ? 8 : small ? 2 : 3;
  if (!d.prayed) say(w, 'Pray first', Font.boldSystemFont(14), '#ffb84d');
  for (const t of open.slice(0, d.prayed ? max : max - 1)) { const s = w.addStack(); s.centerAlignContent(); s.spacing = 6; say(s, '\\u25CF', Font.systemFont(9), C[t.area]); say(s, t.text, Font.semiboldSystemFont(14)); w.addSpacer(3); }
  if (!open.length && d.prayed) say(w, d.closed ? 'Done. Rest now.' : 'All done. Close the day.', Font.boldSystemFont(14));
  w.addSpacer(); say(w, d.done + ' of ' + d.tasks.length + ' done', Font.systemFont(12), '#e2ccd3');
} catch (e) { say(w, 'Rise', new Font('Georgia', 26)); say(w, 'Tap to open', Font.systemFont(13), '#e2ccd3'); }
Script.setWidget(w); if (!config.runsInWidget) await w.presentMedium(); Script.complete();
`;
