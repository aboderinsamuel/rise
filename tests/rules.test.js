const test = require('node:test'), assert = require('node:assert');
const R = require('../js/rules.js'), D = require('../js/data.js');
const T = (...p) => p.map((progress, i) => ({ text: 'task ' + i, progress }));
const good = { prayed: true, closed: true, tasks: T(1, 1, 1) }, bad = { prayed: false, closed: true, tasks: T(1, 1, 1) };
// 'g' good, 'x' missed. Returns the standing on the last day.
const walk = s => { const days = {}, start = '2026-01-01'; [...s].forEach((c, i) => days[R.addDays(start, i)] = c === 'g' ? good : bad); return R.standing(days, start, R.addDays(start, s.length - 1)); };

test('a day needs prayer and most of the work', () => {
  assert(R.isGood({ prayed: true, tasks: T(1, 1, 0) }));
  assert(!R.isGood({ prayed: false, tasks: T(1, 1, 1) }));
  assert(!R.isGood({ prayed: true, tasks: T(1, 0) }), 'half is not most');
  assert(R.isGood({ prayed: true, tasks: T(1, .5) }));
  assert(!R.isGood({ prayed: true, tasks: [] }));
  assert(!R.isGood(undefined));
});
test('ten good days rise to the Shepherd, nine do not', () => {
  assert.equal(walk('g'.repeat(9)).rank, 0);
  assert.equal(walk('g'.repeat(10)).rank, 1);
});
test('a missed day costs only that day', () => {
  assert.equal(walk('ggggxxggggxgg').good, 10);
  assert.equal(walk('ggggxxggggxgg').rank, 1);
});
test('enough days without steadiness does not rise', () => {
  const s = walk('gx'.repeat(12)); assert.equal(s.good, 12); assert.equal(s.rank, 0);
  assert.equal(walk('gx'.repeat(12) + 'ggggggg').rank, 1);
});
test('rank is never lost, and every threshold holds', () => {
  assert.equal(walk('g'.repeat(10) + 'x'.repeat(40)).rank, 1);
  D.RANKS.forEach((r, i) => { if (i) { assert.equal(walk('g'.repeat(r.need)).rank, i); assert.equal(walk('g'.repeat(r.need - 1)).rank, i - 1); } });
});
test('today counts only once closed', () => {
  const days = {}; for (let i = 0; i < 10; i++) days[R.addDays('2026-01-01', i)] = good;
  days['2026-01-10'] = { ...good, closed: false };
  assert.equal(R.standing(days, '2026-01-01', '2026-01-10').rank, 0);
  assert.equal(R.standing(days, '2026-01-01', '2026-01-11').rank, 1, 'counts next day even if never closed');
});
test('the day turns at 3 am, across months and clock changes', () => {
  assert.equal(R.dayKey(new Date(2026, 2, 1, 1, 30)), '2026-02-28');
  assert.equal(R.dayKey(new Date(2026, 2, 1, 5)), '2026-03-01');
  assert.equal(R.addDays('2026-12-31', 1), '2027-01-01');
  for (let k = '2026-01-01', i = 0; i < 400; i++) { const n = R.addDays(k, 1); assert.equal(R.between(k, n), 1); k = n; }
});
test('verse fades over seven nights then changes', () => {
  const at = (n, own, saved) => R.verseFor('2026-01-01', R.addDays('2026-01-01', n), own, saved), gaps = v => v.words.filter(w => w.hidden).length, own = { ref: 'A 1:1', text: 'one two three four five six seven eight nine ten eleven twelve' };
  assert.equal(new Set([...Array(31).keys()].map(n => at(n).ref)).size, 31); assert(gaps(at(0)) >= 3 && gaps(at(0)) <= 7);
  assert(gaps(at(6, own)) > gaps(at(0, own))); assert.equal(at(3, own).ref, 'A 1:1');
  const two = [['B 1:1', 'some words here now'], ['C 1:1', 'other words here now']]; assert.deepEqual([0, 1, 2].map(n => at(n, null, two).ref), ['B 1:1', 'C 1:1', 'B 1:1']);
});
test('reads a note in plain words', () => {
  const t = [{ text: 'Run 5 km' }, { text: 'Read 20 pages' }, { text: 'Cook one meal at home' }];
  const r = s => Object.fromEntries(R.readNote(s, t).map(u => [u.i, u.progress]));
  assert.deepEqual(r('ran 3 of 5 km, skipped the reading'), { 0: .6, 1: 0 });
  assert.deepEqual(r('Read 10 pages and cooked dinner'), { 1: .5, 2: 1 });
  assert.deepEqual(r('ran 2.5 km'), { 0: .5 });
  assert.deepEqual(r('did everything'), { 0: 1, 1: 1, 2: 1 });
  assert.deepEqual(r('it was raining'), {});
  assert.deepEqual(r("I didn't run but I read"), { 0: 0, 1: 1 });
});
test('warns about too much', () => {
  assert(R.tooMuch([{ text: 'Study', target: 480, unit: 'min' }], {}, '2026-01-10'));
  assert.equal(R.tooMuch([{ text: 'Read', target: 20, unit: 'pages' }, { text: 'Walk 30 minutes' }], {}, '2026-01-10'), '');
  const days = {}; for (let i = 1; i < 5; i++) days[R.addDays('2026-01-10', -i)] = { tasks: T(1, 0, 0) };
  assert(R.tooMuch(T(0, 0, 0), days, '2026-01-10'));
});
test('sorts tasks into the four areas', () => { for (const a of D.AREAS) for (const t of D.IDEAS[a]) assert.equal(R.areaOf(t), a, t); });
test('adds from plain words', () => {
  const p = s => { const { text, target, unit, days } = R.parseTask(s); return [text, target, unit, days.join('')]; };
  assert.deepEqual(p('run 5 km every Monday and Friday'), ['Run', 5, 'km', '15']);
  assert.deepEqual(p('Read 20 pages every day'), ['Read', 20, 'pages', '0123456']);
  assert.deepEqual(p('Drink 8 glasses of water'), ['Drink water', 8, 'glasses', '']);
  assert.deepEqual(p('Do 50 press-ups'), ['Press-ups', 50, 'press-ups', '']);
  assert.deepEqual(p('Stretch for 10 minutes before bed'), ['Stretch before bed', 10, 'min', '']);
  assert.deepEqual(p('Study 1.5 hours weekdays'), ['Study', 90, 'min', '12345']);
  assert.deepEqual(p('Call mum'), ['Call mum', 0, '', '']);
  assert.deepEqual(p('Be in bed by 10:30'), ['Be in bed by 10:30', 0, '', '']);
});
test('repeating tasks appear on their days, can be skipped once, and never rewrite the past', () => {
  const h = [{ id: 'h', text: 'Run', area: 'body', days: [1], from: '2026-01-05' }], on = (days, k, t = '2026-01-12') => R.tasksOn(days, h, k, t).length;
  assert.equal(on({}, '2026-01-12'), 1); assert.equal(on({}, '2026-01-13'), 0); assert.equal(on({}, '2025-12-29'), 0);
  assert.equal(on({ '2026-01-12': { tasks: [], skip: ['h'] } }, '2026-01-12'), 0);
  assert.equal(on({ '2026-01-05': { tasks: [] } }, '2026-01-05'), 0, 'a saved past day stays as it was');
  assert.equal(on({ '2026-01-12': { tasks: [{ hid: 'h' }] } }, '2026-01-12'), 1, 'not twice');
  h[0].until = '2026-01-12'; assert.equal(on({}, '2026-01-19'), 0);
});
test('the person chooses what makes a good day', () => {
  const d = { prayed: true, tasks: T(1, 0, 0) };
  assert(!R.isGood(d)); assert(R.isGood(d, 'one')); assert(!R.isGood({ prayed: true, tasks: T(1, 1, .9) }, 'all')); assert(R.isGood({ prayed: true, tasks: T(1, 1) }, 'all'));
});
test('adds up what the days produced', () => {
  const days = { '2026-01-01': { prayed: true, tasks: [{ target: 20, unit: 'pages', progress: 1 }, { target: 5, unit: 'km', progress: .5 }] }, '2026-01-02': { tasks: [{ target: 20, unit: 'pages', progress: .5 }] }, '2025-01-01': { prayed: true, tasks: [] } };
  const r = R.harvest(days, '2026-01-01', '2026-01-31'); assert.equal(r.prayers, 1); assert.equal(r.good, 1);
  assert.deepEqual(r.amounts.map(a => [a.unit, a.total]), [['pages', 30], ['km', 2.5]]);
});
const at = n => R.addDays('2026-01-01', n), play = (n, f) => { const d = {}; for (let i = 0; i < n; i++) { const x = f(i); if (x) d[at(i)] = x; } return d; };
const J = (area, target, unit, progress = 1) => ({ area, target, unit, progress, text: 'x' });
const full = { prayed: true, closed: true, tasks: [J('spirit', 20, 'min'), J('mind', 60, 'min'), J('body', 5, 'km'), J('food', 0, '')] };
const usual = { prayed: true, closed: true, tasks: [J('mind', 20, 'pages'), J('body', 30, 'min'), J('food', 0, '', 0)] };
test('Elo: a day is scored on five things and tops out at 40', () => {
  assert.equal(R.score(full).base, 40); assert.equal(R.score({ closed: true, tasks: [J('mind', 0, '', 0)] }).base, 0);
  assert(R.score({ prayed: true, closed: true, tasks: [J('mind', 1, 'min')] }).base < 13, 'one tiny task is not a full day');
  const split = { tasks: Array(20).fill(J('mind', 1, 'min')) }, one = { tasks: [J('mind', 20, 'min')] }; assert.equal(R.score(split).base, R.score(one).base);
  assert(R.score({ tasks: [J('mind', 9999, 'min')] }).effort < 15, 'one claimed marathon does not fill effort');
});
test('Elo: steadiness multiplies, a weak day holds the fire, an empty one halves it', () => {
  const c = n => R.climb(play(n, () => full), at(0), at(n - 1)); assert.equal(c(1).today, 44); assert.equal(c(7).today, 68 + 25); assert.equal(c(15).today, 100); assert.equal(c(16).times, 2.5);
  const days = play(10, () => full); days[at(10)] = { prayed: true, tasks: [J('mind', 0, '', 0)] };
  let x = R.climb(days, at(0), at(10)); assert.equal(x.run, 10); assert.equal(x.today, 10);
  x = R.climb(days, at(0), at(12)); assert.equal(x.run, 5); assert(x.by[at(11)].gain < -15); assert.equal(x.today, 0);
  assert.equal(R.climb({}, at(0), at(60)).points, 1000);
});
test('Elo: hard, never hopeless, and a level is never lost', () => {
  const lv = (n, f) => R.climb(play(n, f), at(0), at(n - 1)).level;
  assert.equal(lv(1, () => full), 1); assert(lv(7, () => usual) >= 3 && lv(7, () => usual) <= 5); assert(lv(30, () => full) <= 15);
  const tiny = { prayed: true, closed: true, tasks: [J('mind', 1, 'min')] }; assert(lv(90, () => usual) > lv(90, () => tiny) * 2, 'a token task is no shortcut');
  assert(lv(90, () => usual) > lv(90, i => i % 2 ? usual : null) * 1.5, 'steady beats on and off');
  const days = play(30, () => usual), top = R.climb(days, at(0), at(29)), later = R.climb(days, at(0), at(60)); assert.equal(later.level, top.level); assert(later.points < top.points); assert.equal(later.into, 0);
});
test('ranks take a level as well as good days', () => {
  const rank = (n, f) => R.standing(play(n, f), at(0), at(n - 1)).rank, tiny = { prayed: true, closed: true, tasks: [J('mind', 1, 'min')] };
  assert.equal(rank(9, () => usual), 0); assert.equal(rank(10, () => usual), 1); assert.equal(rank(30, () => usual), 2); assert.equal(rank(300, () => usual), 5);
  assert.equal(rank(10, () => tiny), 0); assert(rank(365, () => tiny) < 4, 'token days never reach the top');
});
test('the points shown for a day add up to what it paid', () => {
  for (const d of [full, usual, { prayed: true, tasks: [J('mind', 7, 'pages', .3)] }]) for (const n of [1, 2, 7, 20]) {
    const days = play(n, () => d), c = R.climb(days, at(0), at(n - 1)), rows = R.receipt(d, c.by[at(n - 1)]); assert.equal(rows.reduce((a, r) => a + r[1], 0), c.today); assert(rows.every(r => r[1] >= 0));
  }
  assert.deepEqual(R.receipt({}, { gain: -15, times: 1 }), []);
});
test('what the app tells people about Elo is true', () => {
  assert.equal(R.eloAt(1), 1000); assert.equal(R.eloAt(3), 1140); assert.equal(R.eloAt(35), 11540);
  assert.equal(Object.values(R.MOST).reduce((a, b) => a + b, 0), 40);
  const c = n => R.climb(play(n, () => full), at(0), at(n - 1)); assert.equal(c(16).today, 100); assert.equal(c(21).today, 125); assert.equal(Math.round(c(365).points / 1000), 38);
  assert.equal(c(40).level, R.climb(play(40, () => full), at(0), at(39)).by[at(39)].level); assert(R.eloAt(c(40).level) <= c(40).points && R.eloAt(c(40).level + 1) > c(40).points);
  const days = play(3, () => full); assert(R.climb(days, at(0), at(4)).by[at(3)].gain <= -15);
});
test('tasks are weighed by what they take', () => {
  const w = raw => R.weigh(R.parseTask(raw)), is = (raw, lo, hi) => { const x = w(raw); assert(x.sure && x.w >= lo && x.w <= hi, raw + ' ' + JSON.stringify(x)); };
  is('Run 5 km', 45, 55); is('Walk 5 km', 35, 45); is('Read 20 pages', 30, 40); is('Read 2 pages', 5, 5); is('Study 60 min', 70, 80); is('Study for 2 hours', 120, 120); is('Walk 30 min', 15, 25); is('Gym 1 hour', 85, 95); is('Drink 8 glasses', 5, 10); is('50 push-ups', 10, 15); is('Cycle 20 km', 75, 85); is('Walk 10000 steps', 55, 65);
  for (const raw of ['Finish my tax return', 'No sugar for 24 hours', 'Sleep 8 hours', 'Fast 16 hours', 'Call mum', 'Be kind', '']) assert(!w(raw).sure, raw);
  for (const x of [{}, { text: 'x', target: 3, unit: 'constructor' }, { text: 'x', target: 1e9, unit: 'min' }]) { const g = R.weigh(x).w; assert(g >= 5 && g <= 120); }
});
const USUAL = 257;   // what this day paid before tasks had weights
test('a heavy task pays more than a light one, and old days are not rescored', () => {
  const t = (w, progress) => ({ text: 'a', area: 'mind', progress, ...(w ? { w } : {}) }), pay = (...ts) => R.score({ prayed: true, closed: true, tasks: ts }).base;
  assert(pay(t(100, 1), t(5, 0)) > pay(t(100, 0), t(5, 1)) + 10); assert(pay(t(60, 1)) > pay(t(10, 1))); assert(pay(t(120, 1), t(120, 1)) <= 40);
  assert.equal(pay(t(0, 1), t(0, 1)), pay({ ...t(0, 1), text: 'b' }, t(0, 1))); assert.equal(Math.round(R.score(usual).base * 10), USUAL);
});
test('one task is graded by what was really done', () => {
  const water = { text: 'Drink water', target: 8, unit: 'glasses' }, read = { text: 'Read', target: 60, unit: 'min' }, run = { text: 'Run', target: 5, unit: 'km' }, tax = { text: 'Finish tax return', target: 0, unit: '' };
  const is = (t, note, p) => assert.deepEqual(R.grade(note, t), { progress: p, sure: true }, note), ask = (t, note) => assert(!R.grade(note, t).sure, note);
  for (const n of ['6', 'drank 6', 'I drank six glasses', 'Drank 6, forgot the rest', '6 of 8', '6 glasses out of 8', 'missed 2', 'forgot the last 2', '2 glasses left', '2 short', '75%', 'only had 6 because I was busy']) is(water, n, .75);
  is(water, 'drank 10', 1); is(water, 'none', 0); is(water, 'Half.', .5); is(read, '1 hour', 1); is(read, 'read for 30 minutes', .5); is(run, 'ran 4km', .8); is(tax, 'done', 1); is(tax, 'about half', .5); is(tax, '40%', .4);
  for (const n of ['', 'drank some', 'started at 6', '6pm was my last one', 'had 3 in the morning and 2 at night', "didn't drink all 8", '2 litres']) ask(water, n);
  ask(run, 'ran for 30 minutes'); ask(tax, 'did 3 forms'); ask(tax, 'not done'); ask(tax, 'almost done but stuck');
});
