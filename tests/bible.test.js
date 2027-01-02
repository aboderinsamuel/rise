const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const B = require('../js/bible.js'), D = require('../js/data.js');
B.from(async b => JSON.parse(fs.readFileSync(path.join(__dirname, '../kjv', b + 1 + '.json'), 'utf8')));
const ref = s => { const r = B.parse(s); return r && B.name(r); };
test('the whole King James Bible is here', async () => {
  let c = 0, v = 0; for (let b = 0; b < 66; b++) for (const ch of await B.load(b)) { c++; for (const t of ch) { v++; assert(t && t === t.trim() && !/[{}<>\u00b6\ufffd]/.test(t), t); } } assert.deepEqual([c, v], [1189, 31102]);
});
test('a verse is found however it is typed', async () => {
  for (const [s, want] of Object.entries({ 'Psalm 23:4': 'Psalm 23:4', 'psalms 23 4': 'Psalm 23:4', 'ps23:4': 'Psalm 23:4', 'Psalm 23 verse 4': 'Psalm 23:4', 'Psalm 23 v4': 'Psalm 23:4', 'Pslam 23:4': 'Psalm 23:4', '1 cor 13:4-7': '1 Corinthians 13:4–7', '1cor 13.4': '1 Corinthians 13:4', 'I John 4:8': '1 John 4:8', 'First John 4 verse 8': '1 John 4:8', '2nd Timothy 1:7': '2 Timothy 1:7', 'john 3:16': 'John 3:16', 'Song of Songs 2:1': 'Song of Solomon 2:1', 'Isaiah 40:31': 'Isaiah 40:31', 'Jude 5': 'Jude 1:5', 'Revelations 3:20': 'Revelation 3:20', 'galations 6:9': 'Galatians 6:9', 'phil 4:13': 'Philippians 4:13', 'Gen 1:1.': 'Genesis 1:1', 'Romans 8:28 – 30': 'Romans 8:28–30', 'Psalm 23': 'Psalm 23' })) assert.equal(ref(s), want, s);
  for (const s of ['', 'hello', 'Corinthians 1:1', '4:13', 'j 3:16', 'Psalm', 'constructor 1:1']) assert.equal(ref(s), null, s);
  assert.deepEqual(await B.find('Psalm 23:4'), { ref: 'Psalm 23:4', text: 'Yea, though I walk through the valley of the shadow of death, I will fear no evil: for thou art with me; thy rod and thy staff they comfort me.' });
  assert.equal((await B.find('John 11:35-36')).text, 'Jesus wept. Then said the Jews, Behold how he loved him!');
  assert.equal((await B.find('Psalm 23')).chapter.length, 6); assert.equal((await B.find('Psalm 23:9')).say, 'Psalm 23 has 6 verses.'); assert.equal((await B.find('Jude 2:1')).say, 'Jude has 1 chapter.'); assert((await B.find('Psalm 119:1-40')).say); assert.equal(await B.find('nothing'), null);
});
test('verses in a note are noticed, and times of day are not', () => {
  const f = s => B.scan(s).map(B.name);
  assert.deepEqual(f('Pastor read John 3:16, then Rom. 8:28-30 and 1 Cor 13:4. Again John 3:16. The book of James 1:5; second Timothy 1 verse 7'), ['John 3:16', 'Romans 8:28–30', '1 Corinthians 13:4', 'James 1:5', '2 Timothy 1:7']);
  assert.deepEqual(f('Service at 10:30, ended by 12:15. I am 9:00 sharp, is 5:30 ok? Meet the 3:16 bus'), []);
});
test('the built-in verses match the Bible', async () => {
  const flat = s => s.toLowerCase().replace(/[^a-z]/g, ''); assert(D.VERSES.length >= 31); assert.equal(new Set(D.VERSES.map(v => v[0])).size, D.VERSES.length);
  for (const [r, t] of D.VERSES) assert(flat((await B.find(r)).text).includes(flat(t)), r);
});
test('the daily quiz asks what is due, and learns from the answers', () => {
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, V = D.VERSES.slice(0, 8).map(([ref, text], i) => ({ id: 'v' + i, ref, text })), T = '2027-01-20';
  assert.deepEqual(B.quiz({}, T), []); const one = B.quiz({ [T]: { verses: V.slice(0, 1) } }, T, null, rnd); assert.equal(one.length, 4); assert.equal(new Set(one.map(q => q.type)).size, 4); assert.equal(one[3].type, 'type');
  for (let i = 0; i < 300; i++) { const days = { '2027-01-01': { verses: V }, '2027-01-19': { quiz: { v: { v0: 1, v1: 0 } } } }, q = B.quiz(days, T, null, rnd); assert.equal(q.length, 5); assert.equal(new Set(q.map(x => x.v.id)).size, 5);
    assert.equal(q.filter(x => x.type === 'type').length, 1); assert.equal(q[4].type, 'type');
    for (const x of q) { if (x.type === 'type') continue; if (x.type === 'words') { const n = x.words.filter(w => w.hidden).length; assert(n >= 1 && n <= 13 && n < x.words.length); } else { assert.equal(x.options.filter(o => o.right).length, 1); assert.equal(new Set(x.options.map(o => o.label)).size, x.options.length); assert.equal(x.options.length, x.type === 'ref' ? 4 : 3); } } }
  const d = { '2027-01-01': { verses: V.slice(0, 7) }, '2027-01-18': { quiz: { v: { v0: 1, v1: 1 } } }, '2027-01-19': { quiz: { v: { v0: 1, v1: 0 } } } }, q = B.quiz(d, T, null, rnd).map(x => x.v.id); assert(!q.includes('v0'), 'learned yesterday, can wait');
  const k = B.known(d); assert.equal(k.v0.box, 2); assert.equal(k.v1.box, 0); assert.equal(B.level(), 'New'); assert.equal(B.streak(d, T), 2); assert.equal(B.streak({ ...d, [T]: { quiz: { v: {} } } }, T), 3); assert.equal(B.streak(d, '2027-01-25'), 0);
  assert(B.quiz(d, T, 'v3', rnd).every(x => x.v.id === 'v3')); const long = D.VERSES.map(v => v[1]).join(' '); for (let i = 0; i < 100; i++) { const n = B.piece(long, rnd).split(' ').length; assert(n >= 3 && n <= 48); }
});
test('passages hold whole chapters, and are quizzed without missing words', async () => {
  const ps = await B.find('Psalm 23', true), be = await B.find('Matthew 5:3-20', true); assert.equal(ps.ref, 'Psalm 23'); assert.equal(ps.text.split('\n').length, 6); assert.equal(be.text.split('\n').length, 18); assert((await B.find('Matthew 5:3-20')).say.includes('Passages'));
  let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, T = '2027-01-20', P = [ps, be, await B.find('Romans 8:31-39', true)].map((x, i) => ({ id: 'p' + i, p: true, ...x })), V = D.VERSES.slice(0, 9).map(([ref, text], i) => ({ id: 'v' + i, ref, text })), days = { '2027-01-01': { verses: V.concat(P) } };
  for (let i = 0; i < 300; i++) {
    const q = B.quiz(days, T, null, rnd); assert.equal(q.length, 5); assert(q.some(x => x.v.p) && q.some(x => !x.v.p), 'both kinds');
    for (const x of q.concat(B.quiz(days, T, 'passages', rnd))) if (x.v.p) { assert(!['words', 'type'].includes(x.type)); assert(x.show.split(' ').length <= 48 && x.v.text.includes(x.show)); for (const o of x.options) if (!o.right && x.type === 'ref') assert(!B.meets(o.label, x.v.ref), o.label + ' / ' + x.v.ref); }
  }
  assert(B.quiz(days, T, 'passages', rnd).every(x => x.v.p)); assert(B.quiz(days, T, 'memory', rnd).every(x => !x.v.p)); assert.equal(B.quiz({ [T]: { verses: P.slice(0, 1) } }, T, null, rnd).length, 2);
  assert(B.meets('Psalm 23', 'Psalm 23:4') && B.meets('John 3:14–16', 'John 3:16') && !B.meets('John 3:16', 'John 3:17') && !B.meets('John 3:16', '1 John 3:16'));
});
test('a typed verse is compared word by word', () => {
  const V = 'The LORD is my shepherd; I shall not want.', is = s => B.check(V, s), miss = c => c.words.filter(w => w.is !== 'ok').map(w => w.w + ':' + w.is);
  for (const s of [V, 'the lord is my shepherd i shall not want', 'Psalm 23:1 The Lord is my shepherd,\nI shall not want']) assert.deepEqual([is(s).percent, is(s).exact], [100, true], s);
  const sp = is('the lord is my sheperd i shall not want'); assert(!sp.exact && sp.percent >= 95); assert.deepEqual(miss(sp), ['shepherd;:near']); assert.equal(B.settle(sp, 100), 100);
  const no = is('the lord is my shepherd i shall want'); assert.deepEqual(miss(no), ['not:miss']); assert(no.percent < 100 && no.percent > 80); assert.equal(B.settle(no, 100), 99); assert(B.settle(no, 60) < B.PASS);
  assert.equal(is('').percent, 0); assert.equal(is('!!! 12').percent, 0); assert(is('for god so loved the world that he gave').percent < 30); assert(is(V + ' ' + V).percent < 75, 'saying it twice is not perfect'); assert(B.settle(is('nothing like it'), 100) <= 40);
  const V2 = D.VERSES.map(([ref, text], i) => ({ id: 'v' + i, ref, text })), t = B.quiz({ '2027-01-01': { verses: V2.concat({ id: 'p', p: true, ref: 'Psalm 23', text: 'x' }) } }, '2027-01-20', 'memory', Math.random, true); assert.equal(t.length, 5); assert(t.every(q => q.type === 'type' && !q.v.p));
  for (const v of V2) assert(B.check(v.text, v.text).exact, v.ref);
});
test('the whole Bible is here, in order, and can be searched', async () => {
  let n = 0; for (let b = 0; b < 66; b++) { const t = await B.load(b); assert.equal(t.length, B.SIZES[b], B.NAMES[b]); n += t.reduce((s, c) => s + c.length, 0); } assert.equal(n, 31102);
  let at = { b: 0, c: 1 }, seen = 0; while (at) { seen++; at = B.beside(at.b, at.c, 1); } assert.equal(seen, 1189); assert.equal(B.beside(0, 1, -1), null); assert.deepEqual(B.beside(39, 1, -1), { b: 38, c: 4 });
  const a = await B.search('the lord is my shepherd'); assert.equal(a.hits[0].ref, 'Psalm 23:1'); assert((await B.search('loved world gave')).hits.some(h => h.ref === 'John 3:16')); assert.equal((await B.search('computer')).total, 0); assert((await B.search('love')).total > 300); assert.equal((await B.search('love')).hits.length, 60); assert.equal((await B.search('!!')).total, 0);
});
