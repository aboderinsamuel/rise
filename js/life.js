// Everything Rise knows about a person, written out so the AI can answer from all of it.
(function (root) {
  const B = root.RiseBible || require('./bible.js'), R = root.RiseRules || require('./rules.js'), D = root.RiseData || require('./data.js');
  const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], AREA = { spirit: 'Spirit', mind: 'Mind', body: 'Body', food: 'Food' }, LIMIT = 120000;
  const pc = (a, b) => b ? Math.round(a / b * 100) + '%' : 'none', one = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n), num = n => Math.round(n * 10) / 10;
  const amount = t => t.target ? ', ' + num(t.target) + ' ' + (t.unit || 'times') : '', wd = k => WD[R.toDate(k).getDay()], did = t => Math.min(1, Math.max(0, t.progress || 0));

  // One stretch of days in a line.
  function stretch(days, from, to, rule) {
    let n = 0, good = 0, prayed = 0, empty = 0, set = 0, done = 0; const area = {};
    for (let k = from; k <= to; k = R.addDays(k, 1)) {
      const d = days[k] || {}, ts = d.tasks || []; n++; if (R.isGood(d, rule)) good++; if (d.prayed) prayed++; if (!d.prayed && !ts.some(t => did(t))) empty++;
      for (const t of ts) { set++; done += did(t); const a = area[t.area] = area[t.area] || [0, 0]; a[0] += did(t); a[1]++; }
    }
    return n + ' days: ' + good + ' good, prayed ' + prayed + ', ' + empty + ' empty, ' + pc(done, set) + ' of ' + set + ' planned tasks done. By area: ' + (D.AREAS.map(a => AREA[a] + ' ' + (area[a] ? pc(...area[a]) + ' of ' + area[a][1] : 'nothing planned')).join(', ')) + '.';
  }

  function life(p, days, today, now) {
    const start = p.start || today, rule = p.rule || 'most', yest = R.addDays(today, -1), out = [], say = s => out.push(s), head = s => out.push('', '## ' + s);
    const c = R.climb(days, start, today), s = R.standing(days, start, today, rule), at = Math.max(s.rank, Math.min(D.RANKS.length - 1, p.seen || 0)), next = D.RANKS[at + 1], back = n => { const k = R.addDays(today, -n); return k < start ? start : k; };
    say('Now: ' + wd(today) + ' ' + today + (now ? ', ' + now : '') + '. First day in Rise: ' + start + ' (day ' + (R.between(start, today) + 1) + '). Today is not over, so do not count it as missed.');
    head('Where they stand');
    say('Level ' + c.level + ', ' + c.points + ' Elo, ' + c.next + ' to the next level. Good days in a row: ' + c.run + ', longest ever ' + c.longest + '. Total good days: ' + s.good + '. Rank: ' + D.RANKS[at].name + '.' + (next ? ' Next rank: ' + next.name + ', needs level ' + next.level + ' and ' + next.need + ' good days, 10 of them in the last 14 (now ' + s.recent + ').' : ' That is the highest rank.'));
    say('A good day is prayer plus ' + ({ most: 'more than half the tasks', all: 'every task', one: 'one finished task' })[rule] + '. A day pays up to 40 Elo (prayer 5, tasks done 10, effort 15, all four areas 5, closing the day 5), heavier tasks pay more, and it all pays more with good days in a row. An empty day costs at least 15 and halves the streak. Everyone starts at 1,000 and cannot fall below it.');
    head('How it has gone, up to yesterday');
    if (yest < start) say('This is their first day. There is no history yet.');
    else {
      say('All time, ' + stretch(days, start, yest, rule)); if (R.between(start, yest) >= 7) say('Last 7 ' + stretch(days, back(7), yest, rule).replace(/^\d+ /, '')); if (R.between(start, yest) >= 28) say('Last 28 ' + stretch(days, back(28), yest, rule).replace(/^\d+ /, ''));
      if (R.between(start, yest) >= 42) say('The 28 days before those, ' + stretch(days, back(56), R.addDays(today, -29), rule));
      const w = WD.map(() => [0, 0, 0]); for (let k = start; k <= yest; k = R.addDays(k, 1)) { const x = w[R.toDate(k).getDay()], d = days[k] || {}; x[0]++; if (R.isGood(d, rule)) x[1]++; if (d.prayed) x[2]++; }
      say('By weekday: ' + [1, 2, 3, 4, 5, 6, 0].filter(i => w[i][0]).map(i => WD[i] + ' ' + w[i][1] + ' good and ' + w[i][2] + ' prayed of ' + w[i][0]).join('; ') + '.');
      const by = {}; for (const k of Object.keys(days).sort()) if (k >= start && k <= today) for (const t of days[k].tasks || []) { if (k === today && !did(t)) continue; const x = by[t.text] = by[t.text] || { n: 0, full: 0, sum: 0, got: 0, unit: t.unit, area: t.area, last: '' }; x.n++; x.sum += did(t); if (did(t) >= 1) x.full++; if (did(t)) x.last = k; x.got += (t.target || 0) * did(t); }
      const top = Object.entries(by).sort((a, b) => b[1].n - a[1].n).slice(0, 40);
      if (top.length) { head('Every task they have taken on'); top.forEach(([text, x]) => say('- ' + one(text, 120) + ' (' + AREA[x.area] + '): planned ' + x.n + (x.n === 1 ? ' day' : ' days') + ', finished ' + x.full + ', average ' + pc(x.sum, x.n) + (x.got ? ', ' + num(x.got) + ' ' + (x.unit || 'times') + ' in all' : '') + (x.last ? ', last touched ' + x.last : ', never done'))); }
    }
    const habits = (p.habits || []).filter(h => !h.until || h.until >= today), own = p.ownVerse || {};
    head('What repeats'); say(habits.length ? habits.map(h => '- ' + one(h.text, 120) + amount(h) + ': ' + (h.days.length === 7 ? 'every day' : h.days.map(d => WD[d]).join(', '))).join('\n') : 'Nothing.');
    head('Their prayers'); say((p.prayers || []).map(x => '- ' + one(x.text, 200) + (x.answered ? ' (answered)' : '')).join('\n') || 'None written down.');
    if (own.text) { head('The verse they chose'); say(one(own.text, 500) + ' ' + one(own.ref, 60)); }
    const both = B.all(days), vs = both.filter(v => !v.p), ps = both.filter(v => v.p), kn = B.known(days), qd = Object.keys(days).filter(k => days[k].quiz).sort();
    if (vs.length) { head('Their memory verses (King James)'); vs.slice(-80).forEach(v => say('- ' + v.ref + ' (' + B.level(kn[v.id]).toLowerCase() + ', saved ' + v.day + '): ' + one(v.text, 400))); }
    if (ps.length) { head('Bible passages they keep, not to memorise'); ps.slice(-60).forEach(v => say('- ' + v.ref + ' (saved ' + v.day + '): ' + one(v.text, 300))); }
    if (both.length) { say(qd.length ? 'Daily Bible quiz taken on ' + qd.length + ' days, ' + B.streak(days, today) + ' in a row now. Latest: ' + qd.slice(-7).map(k => k + ' ' + days[k].quiz.right + ' of ' + days[k].quiz.of).join(', ') + '.' : 'They have not taken the daily Bible quiz yet.'); }
    const shelf = Object.assign({ church: 'Church', self: 'Thoughts' }, Object.fromEntries((p.pads || []).map(x => [x.id, one(x.name, 24)]))), pad = Object.keys(days).sort().reverse().flatMap(k => (days[k].pad || []).map(n => Object.assign({ day: k }, n)));
    if (pad.length) { head('Their notes, newest first'); let room = 30000; for (const n of pad) { const l = '- ' + n.day + ', ' + (shelf[n.kind] || 'Note') + (n.title ? ', "' + one(n.title, 120) + '"' : '') + (n.who ? ', preached by ' + one(n.who, 60) : '') + ': ' + one(n.text, 2500); if ((room -= l.length) < 0) { say('Older notes are left out.'); break; } say(l); } }
    head('What they asked to be remembered'); say((p.remember === false ? [] : p.memory || []).map(m => '- ' + one(m, 200)).join('\n') || 'Nothing yet.');
    const line = k => { const d = days[k] || {}, ts = k >= today ? R.tasksOn(days, p.habits, k, today) : d.tasks || [], note = d.note != null ? d.note : (d.notes || []).join(' ');
      if (!d.prayed && !ts.length && !note) return wd(k) + ' ' + k + ': nothing recorded';
      return wd(k) + ' ' + k + (k > today ? ' (planned)' : (k === today ? ' (today, so far)' : R.isGood(d, rule) ? ' (good day)' : '') + (d.prayed ? ', prayed' : ', no prayer') + (d.closed ? ', closed' : '')) + ': ' + (ts.map(t => one(t.text, 120) + amount(t) + (t.w ? ' [' + R.weightName(t.w).toLowerCase() + ']' : '') + ' ' + (did(t) >= 1 ? 'DONE' : did(t) ? Math.round(did(t) * 100) + '%' : 'not done') + (t.said ? ' (they said: "' + one(t.said, 300) + '")' : '')).join('; ') || 'no tasks') + (note ? '. Journal: "' + one(note, 1500) + '"' : ''); };
    const soon = Object.keys(days).filter(k => k > today && (days[k].tasks || []).length).sort().slice(0, 14);
    if (soon.length) { head('Planned ahead'); soon.forEach(k => say(line(k))); }
    head('Every day, newest first'); let size = out.join('\n').length;
    for (let k = today; k >= start; k = R.addDays(k, -1)) { const l = line(k); size += l.length + 1; if (size > LIMIT) { say('Days before ' + R.addDays(k, 1) + ' are only in the totals above.'); break; } say(l); }
    return out.join('\n');
  }
  if (typeof module !== 'undefined') module.exports = life; else root.RiseLife = life;
})(typeof self !== 'undefined' ? self : globalThis);
