// The rules of the day. Pure functions only: no screen, no storage, no clock.
(function (root) {
  const D = typeof module !== 'undefined' ? require('./data.js') : root.RiseData;
  const DAY_STARTS_AT = 3;   // a night that runs past midnight still belongs to its day
  const WINDOW = 14, STEADY = 10;

  const pad = n => String(n).padStart(2, '0');
  const keyOf = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  function dayKey(now, turn) { const d = new Date(now); d.setHours(d.getHours() - (turn == null ? DAY_STARTS_AT : turn)); return keyOf(d); }
  function toDate(key) { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, 12); }
  function addDays(key, n) { const d = toDate(key); d.setDate(d.getDate() + n); return keyOf(d); }
  const between = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);

  const share = day => !day || !day.tasks || !day.tasks.length ? 0
    : day.tasks.reduce((s, t) => s + Math.min(1, Math.max(0, t.progress || 0)), 0) / day.tasks.length;
  // Good: prayed, and enough of the picked work was done. The person chooses what enough means.
  const isGood = (day, rule) => !!(day && day.prayed && day.tasks && day.tasks.length && (
    rule === 'all' ? share(day) > 1 - 1e-9 : rule === 'one' ? day.tasks.some(t => t.progress >= 1) : share(day) > .5 + 1e-9));

  // A rank takes a level and a number of good days. Walk the days in order; today only counts once it is closed.
  function standing(days, start, today, rule) {
    let good = 0, rank = 0; const run = [], by = climb(days, start, today).by;
    for (let k = start; k <= today; k = addDays(k, 1)) {
      if (k === today && !(days[k] && days[k].closed)) break;
      const g = isGood(days[k], rule);
      run.push(g ? 1 : 0); if (run.length > WINDOW) run.shift();
      if (g) good++;
      const next = D.RANKS[rank + 1];
      if (next && good >= next.need && by[k].level >= next.level && run.reduce((a, b) => a + b, 0) >= STEADY) rank++;
    }
    return { good, rank, recent: run.reduce((a, b) => a + b, 0) };
  }

  /* ---- Elo: what you did, times how steady you have been ---- */
  const BASE = 1000, MOST = { pray: 5, work: 10, effort: 15, balance: 5, close: 5 }, WEEK_BONUS = 25;
  // How long a task takes, as far as its words tell. Anything unmeasured counts as a quarter of an hour.
  // Tasks weighed since January 2027 carry "w". Older days keep the score they were given.
  function effortOf(t) {
    if (t.w) return Math.min(120, t.w);
    const said = t.target ? t.target + ' ' + (t.unit || '') : t.text || '';
    return Math.min(90, /\d\s*(h\b|hrs?|hours?|m\b|mins?|minutes?|km?\b|miles?|pages?)/i.test(said) || /\b(an|one) hour\b/i.test(said) ? minutes(said) : 15);
  }
  // What a task weighs, from 5 to 120: the minutes it takes, times how hard they are. "sure" means the words settle it.
  const PACE = [[/\b(run|jog|sprint)/i, 1.6], [/\b(gym|work ?out|lift|weights|hiit|swim|football|basketball|box(ing)?|train(ing)?|exercise|row(ing)?|cycl|bike|climb)/i, 1.5], [/\b(stud(y|ies)|deep|writ|cod(e|ing)|exam|revis|practi[cs]|work\b|learn|essay|thesis|project|memori)/i, 1.25], [/\b(walk|stretch|call|watch|listen|podcast|music|tidy|journal|relax|rest)/i, .7]];
  const EACH = { page: 1.75, chapter: 8, verse: 3, glass: 1, litre: 5, liter: 5, rep: .25, set: 4, step: .006, 'press-up': .25, pressup: .25, 'push-up': .25, pushup: .25, 'pull-up': .8, pullup: .8, 'sit-up': .2, situp: .2, squat: .2, serving: 4, lap: 3, word: .05 };
  const KNOWN = [[/\b(make .*bed|drink|water|vitamin|brush|floss|shower|pills?|medicine)\b/i, 5], [/\b(text|email|reply|thank)\b/i, 10], [/\b(gym|work ?out)\b/i, 75], [/\b(cook|meal prep)\b/i, 40], [/\b(call|phone)\b/i, 15], [/\b(clean|laundry|dishes|tidy|iron)\b/i, 25]];
  const HOLDS = /^(no|not|avoid|quit|don.?t|stop|without|stay|keep|fast|fasting|sleep|wake|limit|less)\b/i, tidyW = n => Math.max(5, Math.min(120, Math.round(n / 5) * 5));
  function weigh(t) {
    const text = t.text || '', said = t.target ? t.target + ' ' + (t.unit || '') : text, hard = (PACE.find(p => p[0].test(text)) || [0, 1])[1];
    if (!HOLDS.test(text)) {
      if (/\d\s*(h\b|hrs?\b|hours?\b|m\b|mins?\b|minutes?\b)/i.test(said) || /\b(an|one) hour\b/i.test(said)) return { w: tidyW(minutes(said) * hard), sure: true };
      const far = /(\d+(?:\.\d+)?)\s*(km|k\b|kilomet|miles?)/i.exec(said);
      if (far) { const km = far[1] * (/^mi/i.test(far[2]) ? 1.6 : 1); return { w: tidyW(km * (/\b(walk|hike)/i.test(text) ? 8 : /\b(cycl|bike|ride)/i.test(text) ? 4 : /\bswim/i.test(text) ? 40 : /\b(drive|commute)/i.test(text) ? 1 : 10)), sure: true }; }
      const m = /(\d+(?:\.\d+)?)\s*([a-z-]+)/i.exec(said), u = m && m[2].toLowerCase().replace(/^glasses$/, 'glass').replace(/([^s])s$/, '$1');
      if (u && Object.hasOwn(EACH, u)) return { w: tidyW(m[1] * EACH[u] * (/\bmemori/i.test(text) ? 3 : 1)), sure: true };
    }
    const k = HOLDS.test(text) ? null : KNOWN.find(x => x[0].test(text)); return { w: k ? k[1] : 30, sure: false };
  }
  const weightKey = t => ((t.text || '') + (t.target ? ' ' + t.target + ' ' + (t.unit || '') : '')).toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 110);
  const WEIGHTS = [['Light', 10], ['Medium', 30], ['Heavy', 60], ['Very heavy', 100]], weightName = w => w <= 15 ? 'Light' : w <= 40 ? 'Medium' : w <= 75 ? 'Heavy' : 'Very heavy';
  // Finished work, where a heavy task counts for more than a light one.
  const weighed = ts => { const all = ts.reduce((n, t) => n + effortOf(t), 0); return all ? ts.reduce((n, t) => n + Math.min(1, Math.max(0, t.progress || 0)) * effortOf(t), 0) / all : 0; };

  // One day by itself, up to 40: prayer, work finished, effort (two hours fills it), balance (all four areas), closing.
  function score(day) {
    const s = { pray: 0, work: 0, effort: 0, balance: 0, close: 0, base: 0 }; if (!day) return s;
    const ts = day.tasks || [], did = t => Math.min(1, Math.max(0, t.progress || 0)), sh = share(day);
    if (day.prayed) s.pray = MOST.pray; if (day.closed && (day.prayed || sh > 0)) s.close = MOST.close;
    const spent = ts.reduce((n, t) => n + did(t) * effortOf(t), 0);
    const part = ts.some(t => t.w) ? weighed(ts) : sh;
    s.work = MOST.work * part * part * Math.min(1, spent / 45);   // finishing beats starting, and a tiny list can't fill it
    s.effort = MOST.effort * Math.min(1, spent / 120);
    s.balance = MOST.balance * new Set(ts.filter(t => did(t) >= 1).map(t => t.area)).size / 4;
    s.base = s.pray + s.work + s.effort + s.balance + s.close; return s;
  }
  // Fire: each good day in a row (prayer, most tasks, 20 points or more) adds a tenth, up to 2.5 times. A weak day holds it, an empty day halves it.
  const times = run => 1 + Math.min(15, run) / 10;
  // Level 1 costs 60, each one after costs 20 more, and it stops growing at 400.
  const cost = level => Math.min(400, 40 + 20 * level);
  const eloAt = level => { let e = BASE; for (let l = 1; l < level; l++) e += cost(l); return e; };   // what a level takes
  const steady = day => isGood(day, 'most') && score(day).base >= 20;
  function climb(days, start, today) {
    let points = BASE, peak = BASE, level = 1, floor = BASE, run = 0, longest = 0, best = 0, bestDay = null; const by = {};
    for (let k = start; k <= today; k = addDays(k, 1)) {
      const s = score(days[k]), good = steady(days[k]), empty = !s.base; let gain = 0, bonus = 0;
      if (empty) { if (k < today) { gain = -Math.round(15 + (points - BASE) * .01); run = Math.floor(run / 2); } }
      else { if (good) { run++; if (run % 7 === 0) bonus = WEEK_BONUS; } gain = Math.round(s.base * times(run)) + bonus; }
      const was = points; points = Math.max(BASE, points + gain); gain = points - was; peak = Math.max(peak, points); longest = Math.max(longest, run); if (gain > best) { best = gain; bestDay = k; }
      while (peak >= floor + cost(level)) { floor += cost(level); level++; }
      by[k] = { gain, run, times: times(run), bonus, good, level };
    }
    return { points, level, today: (by[today] || { gain: 0 }).gain, into: Math.min(1, Math.max(0, (points - floor) / cost(level))), next: floor + cost(level) - points, run, times: times(run), longest, best, bestDay, by };
  }

  // Where a day's Elo came from, in whole points that add up to exactly what the day paid.
  function receipt(day, entry) {
    const s = score(day), rows = []; let sum = 0, told = 0; if (!s.base || !entry) return rows;
    for (const k in MOST) { sum += s[k]; const n = Math.round(sum) - told; told += n; rows.push([k, n, s[k] / MOST[k]]); }
    rows.push(['streak', entry.gain - told, (entry.times - 1) / 1.5]); return rows;
  }

  const missed = (days, start, key, rule) => key >= start && !isGood(days[key], rule);

  // A different verse each night: one you saved, or one of ours. A verse you chose stays, with a few more words missing each night.
  function verseFor(start, today, own, saved) {
    const n = Math.max(0, between(start, today)), night = n % 7;
    const v = own && own.text ? [own.ref || '', own.text] : saved && saved.length ? saved[n % saved.length] : D.VERSES[n % D.VERSES.length];
    const words = v[1].split(/\s+/);
    const order = words.map((_, i) => i).sort((a, b) => (a * 7919 + 13) % 101 - (b * 7919 + 13) % 101 || a - b);
    const hide = new Set(order.slice(0, Math.min(words.length, own && own.text ? 3 + night : 3 + Math.min(4, Math.round(words.length / 8)))));
    return { ref: v[0], words: words.map((w, i) => ({ w, hidden: hide.has(i) })), night };
  }

  /* ---- Reading plain words without an AI ---- */
  const HINTS = {
    food: /\b(eat|eating|meal|cook|sugar|water|protein|vegetable|fruit|breakfast|lunch|dinner|snack|fast food|calorie|soda|drink|diet)/i,
    body: /\b(run|walk|gym|lift|press-?ups?|push-?ups?|pull-?ups?|squat|sit-?ups?|swim|cycle|bike|stretch|sleep|bed|workout|train|exercise|football|boxing|km|miles)/i,
    spirit: /\b(pray|bible|gospel|psalm|scripture|church|silence|thank|forgive|worship|kind|verse|god|call|visit)/i
  };
  function areaOf(text) {
    for (const a of ['spirit', 'food', 'body']) if (HINTS[a].test(text)) return a;
    return 'mind';
  }

  function minutes(text) {
    const h = /(\d+(?:\.\d+)?)\s*(?:h\b|hrs?\b|hours?\b)/i.exec(text), m = /(\d+)\s*(?:m\b|mins?\b|minutes?\b)/i.exec(text);
    if (h || m) return (h ? +h[1] * 60 : 0) + (m ? +m[1] : 0);
    if (/\b(an|one) hour\b/i.test(text)) return 60;
    const km = /(\d+(?:\.\d+)?)\s*(?:km|k)\b/i.exec(text); if (km) return km[1] * 7;
    const mi = /(\d+(?:\.\d+)?)\s*miles?\b/i.exec(text); if (mi) return mi[1] * 11;
    const p = /(\d+)\s*pages?\b/i.exec(text); if (p) return p[1] * 2;
    return 30;
  }

  function tooMuch(tasks, days, key) {
    const mins = tasks.reduce((s, t) => s + (t.target && t.unit === 'min' ? t.target : t.target ? minutes(t.target + ' ' + t.unit) : minutes(t.text)), 0);
    if (mins >= 480 || tasks.length > 8) return 'That is a very full day. Something could wait.';
    const past = [];
    for (let i = 1; i <= 10; i++) { const d = days[addDays(key, -i)]; if (d && d.tasks && d.tasks.length >= tasks.length) past.push(share(d)); }
    if (tasks.length >= 3 && past.length >= 3 && past.reduce((a, b) => a + b, 0) / past.length < .5) return 'Lists this long have been slipping. A shorter one may serve you better.';
    return '';
  }

  const STOP = new Set('the and for with that this from your you did was were have had just all day one per before after every minutes minute hours hour pages page about got done finished only then today'.split(' '));
  const stems = s => (s.toLowerCase().match(/[a-z]{3,}/g) || []).filter(w => !STOP.has(w))
    .map(w => ({ ran: 'run', ate: 'eat', wrote: 'write', slept: 'sleep' }[w] || w).slice(0, 4));
  function amount(said, task, target) {
    let m;
    if ((m = /(\d+(?:\.\d+)?)\s*(?:%|per ?cent)/i.exec(said))) return Math.min(1, m[1] / 100);
    if ((m = /(\d+(?:\.\d+)?)\s*(?:of|\/|out of)\s*(?:the\s*)?(\d+(?:\.\d+)?)/i.exec(said)) && +m[2]) return Math.min(1, m[1] / m[2]);
    if (/\b(didn.?t|did not|skipped|couldn.?t|could not|forgot|haven.?t|have not|never|failed|missed)\b/i.test(said)) return 0;
    if (/\bhalf\b/i.test(said)) return .5;
    if (/\b(most|nearly|almost)\b/i.test(said)) return .8;
    if (/\b(a bit|a little|some of|started)\b/i.test(said)) return .25;
    const a = /\d+(?:\.\d+)?/.exec(said), b = target ? [target] : /\d+(?:\.\d+)?/.exec(task);
    if (a && b && +b[0]) return Math.min(1, a[0] / b[0]);
    return 1;
  }
  // How much of one task a few words describe. "sure" means the words settle it: "drank 6", "missed 2", "half".
  const COUNT = 'zero one two three four five six seven eight nine ten eleven twelve'.split(' ');
  const SAYS = [[1, /^(i )?(did|finished|completed|done|yes|all|did it|finished it|all of it|all done|did it all|did all of it|finished it all|everything)$/], [.75, /^(i )?(did )?(most|most of it|almost all|almost all of it|nearly all|nearly all of it)$/], [.5, /^(i )?(did |got )?(about |around )?(half|half of it|halfway)$/], [.25, /^(i )?(did )?(just )?(a little|a bit|a little bit)$/], [0, /^(i )?(no|none|nothing|not at all|skipped|skipped it|didn.?t|didn.?t do it|did not do it|did nothing|forgot|i forgot|forgot it)$/]];
  const unitOf = u => { u = (u || '').toLowerCase(); return /^h(ou)?rs?$|^h$/.test(u) ? 'hour' : /^m$|^min/.test(u) ? 'min' : /^k$|^km|^kilomet/.test(u) ? 'km' : u.replace(/^glasses$/, 'glass').replace(/([^s])s$/, '$1'); };
  function grade(note, t) {
    const s = (note || '').toLowerCase().replace(/[’]/g, "'").replace(new RegExp('\\b(' + COUNT.join('|') + ')\\b', 'g'), w => COUNT.indexOf(w)).replace(/\s+/g, ' ').trim(), is = n => ({ progress: Math.min(1, Math.max(0, n)), sure: true }), no = { progress: 0, sure: false }; let m;
    const said = SAYS.find(x => x[1].test(s.replace(/[.!,]+$/, ''))); if (said) return is(said[0]);
    const all = s.match(/\d+(?:\.\d+)?/g) || [];
    if (all.length === 1 && (m = /(\d+(?:\.\d+)?)\s*(?:%|per ?cent)/.exec(s)) && !/\b(left|short|missed|remain)/.test(s)) return is(m[1] / 100);
    if (all.length === 2 && (m = /(\d+(?:\.\d+)?)\s*(?:[a-z]+ )?(?:out of|of|\/)\s*(?:the |my )?(\d+(?:\.\d+)?)/.exec(s)) && +m[2] && (!t.target || +m[2] === +t.target) && !/\b(left|short|missed|remain)/.test(s)) return is(m[1] / m[2]);
    if (!t.target || all.length !== 1 || (m = /(\d+(?:\.\d+)?)\s*([a-z%':]*)/.exec(s)) === null || /\d:|%/.test(s)) return no;
    const want = unitOf(t.unit), got = unitOf(m[2]), n = +m[1] * (want === 'min' && got === 'hour' ? 60 : 1);
    if (!(got === want || (want === 'min' && got === 'hour') || /^(|and|but|only|so|today|then|because|left|short|more|less|before|in|of|not|didn't|i|forgot|missed|couldn't)$/.test(got)) || /\b(at|by|around|until|till|before|after|since) \d/.test(s)) return no;
    if (/\b(didn't|not|never|couldn't) (even )?[a-z]+ (all |the |my )*\d/.test(s)) return no;
    if (/\b(missed|missing|skipped|except|forgot|short by|short of)( the| out on| out| last| by| about| for)* \d/.test(s) || /\d( [a-z]+)? (left|short|to go|more to go|less|remaining|missing)\b/.test(s)) return is((t.target - n) / t.target);
    return is(n / t.target);
  }
  const gradeName = p => p >= 1 ? 'All of it' : p >= .65 ? 'Most of it' : p >= .4 ? 'About half' : p > 0 ? 'A little' : 'Not done';
  // "Ran 3 of 5 km, skipped the reading" -> [{ i, progress }]
  function readNote(note, tasks) {
    if (/^\W*(i\s+)?(did|finished|done)?\s*(it all|everything|all of it|all done|all three)\W*$/i.test(note)) return tasks.map((_, i) => ({ i, progress: 1 }));
    const out = new Map();
    for (const part of note.split(/[,;\n]|\.(?!\d)|\bbut\b|\band\b|\bthen\b/i)) {
      const s = stems(part); if (!s.length) continue;
      let best = -1, score = 0;
      tasks.forEach((t, i) => { const n = stems(t.text + ' ' + (t.unit || '')).filter(w => s.includes(w)).length; if (n > score) { score = n; best = i; } });
      if (best >= 0) { const g = grade(part, tasks[best]); out.set(best, g.sure ? g.progress : amount(part, tasks[best].text, tasks[best].target)); }
    }
    if (!out.size) {
      const open = tasks.map((t, i) => [t, i]).filter(([t]) => (t.progress || 0) < 1);
      if (open.length === 1 && /\d|\b(done|did|finished|half|most|nearly|almost|skipped|didn.?t)\b/i.test(note)) out.set(open[0][1], amount(note, open[0][0].text, open[0][0].target));
    }
    return [...out].map(([i, progress]) => ({ i, progress }));
  }

  /* ---- Tasks that repeat, and adding in plain words ---- */
  const WEEK = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  // What is on a day: what was saved, plus anything that repeats and has not been saved there yet.
  function tasksOn(days, habits, key, today) {
    const day = days[key], saved = (day && day.tasks) || [];
    if (key < today && day) return saved;
    const have = new Set(saved.map(t => t.hid)), skip = new Set((day && day.skip) || []), wd = toDate(key).getDay();
    return saved.concat((habits || []).filter(h => h.days.includes(wd) && key >= h.from && !(h.until && key > h.until) && !have.has(h.id) && !skip.has(h.id))
      .map(h => Object.assign({ id: h.id + '.' + key, hid: h.id, text: h.text, area: h.area, target: h.target || 0, unit: h.unit || '', progress: 0 }, h.w ? { w: h.w, wm: !!h.wm } : null)));
  }

  const UNIT = '(minutes?|mins?|hours?|hrs?|km|kilomet(?:re|er)s?|miles?|pages?|chapters?|verses?|glasses|glass|litres?|liters?|reps?|sets?|steps|press-?ups?|push-?ups?|pull-?ups?|sit-?ups?|squats?|servings?|people|things|laps?|words)';
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  // "Run 5 km every Monday and Friday" -> what, how much, which days
  function parseTask(raw) {
    let text = raw.replace(/\s+/g, ' ').trim(), days = [], m;
    if ((m = /\b(every ?day|daily|each day)\b/i.exec(text))) { days = [0, 1, 2, 3, 4, 5, 6]; text = text.replace(m[0], ''); }
    else if ((m = /\b(?:every |on )?weekdays?\b/i.exec(text))) { days = [1, 2, 3, 4, 5]; text = text.replace(m[0], ''); }
    else if ((m = /\b(?:every|each)\s+((?:(?:sun|mon|tue|wed|thu|fri|sat)[a-z]*(?:\s*(?:,|and|&)\s*|\s+)?)+)/i.exec(text))) {
      days = [...new Set((m[1].toLowerCase().match(/sun|mon|tue|wed|thu|fri|sat/g) || []).map(d => WEEK.indexOf(d)))].sort(); text = text.replace(m[0], ' ');
    }
    let target = 0, unit = ''; const area = areaOf(raw);
    if ((m = new RegExp('(?:\\bfor\\s+)?(\\d+(?:\\.\\d+)?)\\s*' + UNIT + '\\b(?:\\s+of(?=\\s))?', 'i').exec(text)) && +m[1] > 0) {
      target = +m[1]; unit = m[2].toLowerCase();
      if (/^(hour|hr)/.test(unit)) { target *= 60; unit = 'min'; } else if (/^min/.test(unit)) unit = 'min'; else if (/^kilo/.test(unit)) unit = 'km';
      const rest = (text.slice(0, m.index) + ' ' + text.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim();
      text = !rest || /^(do|did)$/i.test(rest) ? m[2] : rest;
    }
    return { text: cap(text.replace(/\s+/g, ' ').replace(/[\s,.]+$/, '').trim()), area, target, unit, days };
  }

  // What all the days have added up to.
  function harvest(days, from, to, rule) {
    const sum = {}; let prayers = 0, done = 0, good = 0;
    for (const k in days) if (k >= from && k <= to) {
      const d = days[k]; if (d.prayed) prayers++; if (isGood(d, rule)) good++;
      for (const t of d.tasks || []) { if (t.progress >= 1) done++; if (t.target && t.progress) { const u = t.unit || 'times'; (sum[u] = sum[u] || { unit: u, total: 0, area: t.area }).total += t.target * Math.min(1, t.progress); } }
    }
    return { prayers, done, good, amounts: Object.values(sum).map(a => ({ ...a, total: Math.round(a.total * 10) / 10 })).sort((a, b) => b.total - a.total) };
  }

  const api = { dayKey, tasksOn, parseTask, harvest, addDays, toDate, between, share, isGood, score, climb, eloAt, MOST, receipt, standing, missed, verseFor, areaOf, minutes, weigh, weightKey, weightName, WEIGHTS, grade, gradeName, tooMuch, readNote };
  if (typeof module !== 'undefined') module.exports = api; else root.RiseRules = api;
})(typeof self !== 'undefined' ? self : this);
