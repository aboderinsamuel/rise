const test = require('node:test'), assert = require('node:assert'), R = require('../js/rules.js'), life = require('../js/life.js');
const T = '2026-06-30', at = n => R.addDays(T, -n), t = (text, area, progress, target = 0, unit = '') => ({ id: text, text, area, progress, target, unit });
const p = { start: at(40), habits: [{ id: 'h', text: 'Run', area: 'body', target: 5, unit: 'km', days: [0, 1, 2, 3, 4, 5, 6], from: at(40) }], prayers: [{ text: 'My father' }, { text: 'A job', answered: true }], memory: ['Works nights'], ownVerse: { text: 'Be still', ref: 'Psalm 46:10' } };
const days = { [at(1)]: { prayed: true, closed: true, tasks: [t('Run', 'body', 1, 5, 'km'), t('Read', 'mind', .5, 20, 'pages')], note: 'Felt strong "today"\nafter sleep' }, [at(3)]: { tasks: [t('Read', 'mind', 0, 20, 'pages')] }, [R.addDays(T, 1)]: { tasks: [t('Call mum', 'spirit', 0)] } };
test('the record holds everything a person put in', () => {
  const s = life(p, days, T, '21:00');
  for (const x of ['Now: Tue 2026-06-30, 21:00', 'day 41', 'My father', 'A job (answered)', 'Works nights', 'Be still Psalm 46:10', 'Run, 5 km: every day', 'good day), prayed, closed: Run, 5 km DONE; Read, 20 pages 50%', 'Felt strong "today" after sleep', 'Call mum', 'nothing recorded', '- Run (Body): planned 1 day, finished 1, average 100%, 5 km in all', '- Read (Mind): planned 2 days, finished 0, average 25%', '(today, so far)']) assert(s.includes(x), 'missing ' + x);
  assert(!/undefined|NaN|null|\[object/.test(s), s.match(/.{30}(undefined|NaN|null|\[object).{20}/));
});
test('forgotten memory stays out, and a first day is not a failure', () => {
  assert(!life({ ...p, remember: false }, days, T).includes('Works nights')); const s = life({ start: T }, {}, T); assert(s.includes('first day')); assert(!/undefined|NaN/.test(s));
});
test('years of writing still fit in one question', () => {
  const many = {}; for (let i = 0; i < 1500; i++) many[at(i)] = { prayed: true, closed: true, tasks: [t('Run', 'body', 1, 5, 'km')], note: 'word '.repeat(300) };
  const s = life({ ...p, start: at(1499) }, many, T); assert(s.length < 125000); assert(s.includes('only in the totals above')); assert(s.includes('Tue ' + T));
});
