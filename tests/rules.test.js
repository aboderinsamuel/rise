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
  const hidden = n => R.verseFor('2026-01-01', R.addDays('2026-01-01', n)).words.filter(w => w.hidden).length;
  assert.equal(hidden(0), 3); for (let i = 1; i < 7; i++) assert(hidden(i) > hidden(i - 1));
  const v = R.verseFor('2026-01-01', '2026-01-07'); assert.equal(v.words.filter(w => w.hidden).length, 9);
  assert.notEqual(R.verseFor('2026-01-01', '2026-01-08').ref, v.ref);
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
test('Elo: a perfect day is one level, splitting work changes nothing, levels never fall', () => {
  const R = require('../js/rules.js'), perfect = { prayed: true, closed: true, tasks: [{ progress: 1 }] };
  assert.equal(R.worth(perfect), 100); assert.equal(R.worth({ tasks: [{ progress: 1 }, { progress: 0 }] }), 30); assert.equal(R.worth({ tasks: Array(50).fill({ progress: 1 }) }), 70); assert.equal(R.worth({ closed: true, tasks: [{ progress: 0 }] }), 0);
  const days = { '2026-01-01': perfect, '2026-01-02': perfect };
  let c = R.climb(days, '2026-01-01', '2026-01-02'); assert.deepEqual([c.points, c.level, c.today, c.into, c.next], [1200, 3, 100, 0, 100]);
  c = R.climb(days, '2026-01-01', '2026-01-05'); assert.deepEqual([c.points, c.level, c.today, c.into], [1160, 3, 0, 0]);   // two empty days, today still open
  assert.equal(R.climb({}, '2026-01-01', '2026-03-01').points, 1000);
});
