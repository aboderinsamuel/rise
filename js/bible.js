// The King James Bible: finds a verse from what you type, and works out what to quiz you on.
(function (root) {
  const R = root.RiseRules || require('./rules.js'), D = root.RiseData || require('./data.js');
  const NAMES = 'Genesis,Exodus,Leviticus,Numbers,Deuteronomy,Joshua,Judges,Ruth,1 Samuel,2 Samuel,1 Kings,2 Kings,1 Chronicles,2 Chronicles,Ezra,Nehemiah,Esther,Job,Psalm,Proverbs,Ecclesiastes,Song of Solomon,Isaiah,Jeremiah,Lamentations,Ezekiel,Daniel,Hosea,Joel,Amos,Obadiah,Jonah,Micah,Nahum,Habakkuk,Zephaniah,Haggai,Zechariah,Malachi,Matthew,Mark,Luke,John,Acts,Romans,1 Corinthians,2 Corinthians,Galatians,Ephesians,Philippians,Colossians,1 Thessalonians,2 Thessalonians,1 Timothy,2 Timothy,Titus,Philemon,Hebrews,James,1 Peter,2 Peter,1 John,2 John,3 John,Jude,Revelation'.split(',');
  const SIZES = [50,40,27,36,34,24,21,4,31,24,22,25,29,36,10,13,10,42,150,31,12,8,66,52,5,48,12,14,3,9,1,4,7,3,3,3,2,14,4,28,16,24,21,28,16,16,13,6,6,4,4,5,3,6,4,3,1,13,5,5,3,5,1,1,1,22];   // chapters in each book
  const SHORT = { Genesis: 'gn', Exodus: 'ex exo exod', Leviticus: 'lv', Numbers: 'nm nb', Deuteronomy: 'dt', Joshua: 'jos josh', Judges: 'jdg jdgs judg', Ruth: 'rth', '1 Samuel': '1sm 1sam', '2 Samuel': '2sm 2sam', '1 Kings': '1kgs', '2 Kings': '2kgs', '1 Chronicles': '1chr', '2 Chronicles': '2chr', Nehemiah: 'neh', Job: 'jb', Psalm: 'ps psa pss psalms', Proverbs: 'prv pro prov proverb', Ecclesiastes: 'ecc eccl eccles', 'Song of Solomon': 'song songs songofsongs sos', Isaiah: 'isa', Jeremiah: 'jer', Lamentations: 'lam', Ezekiel: 'ezk eze ezek', Daniel: 'dn dan', Hosea: 'hos', Obadiah: 'ob', Jonah: 'jon', Habakkuk: 'hab', Zephaniah: 'zep zeph', Zechariah: 'zec zech', Matthew: 'mt matt mat', Mark: 'mk mrk', Luke: 'lk luk', John: 'jn jhn', Acts: 'act actsoftheapostles', Romans: 'rm rom', '1 Corinthians': '1cor', '2 Corinthians': '2cor', Galatians: 'gal', Ephesians: 'eph', Philippians: 'phil php', Colossians: 'col', '1 Thessalonians': '1thes 1thess', '2 Thessalonians': '2thes 2thess', '1 Timothy': '1tim 1tm', '2 Timothy': '2tim 2tm', Philemon: 'phlm phm philem', Hebrews: 'heb', James: 'jas jm', '1 Peter': '1pt 1pet', '2 Peter': '2pt 2pet', '1 John': '1jn 1jhn', '2 John': '2jn 2jhn', '3 John': '3jn 3jhn', Jude: 'jud', Revelation: 'rv rev revelations' };
  const flat = s => s.toLowerCase().replace(/[^a-z0-9]/g, ''), KEYS = new Map(), LONE = new Set(['Obadiah', 'Philemon', '2 John', '3 John', 'Jude']), MAX = 12;
  NAMES.forEach((n, i) => [flat(n), ...(SHORT[n] || '').split(' ')].forEach(k => k && KEYS.set(k, i)));
  const ORD = { '1': 1, '2': 2, '3': 3, i: 1, ii: 2, iii: 3, '1st': 1, '2nd': 2, '3rd': 3, first: 1, second: 2, third: 3 };
  function far(a, b) { let row = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next; } return row[b.length]; }
  // Which book these letters mean, or -1. In running text a slip is not guessed at.
  function book(num, word, strict) {
    const n = num ? ORD[num.toLowerCase()] : '', k = n + flat(word); if (k.length < 2) return -1; if (KEYS.has(k)) return KEYS.get(k);
    const starts = NAMES.map((x, i) => [flat(x), i]).filter(([x]) => x.startsWith(k)); if (k.length >= 3 && starts.length === 1) return starts[0][1];
    if (strict || k.length < 5) return -1;
    const near = NAMES.map((x, i) => [far(k, flat(x)), i]).filter(([d, i]) => d <= 2 && /^\d/.test(NAMES[i]) === !!n && (!n || NAMES[i][0] === String(n))).sort((a, b) => a[0] - b[0]);
    return near.length && (near.length < 2 || near[0][0] < near[1][0]) ? near[0][1] : -1;
  }
  const LEAD = '(?:(1st|2nd|3rd|[123])\\s*|(iii|ii|i|first|second|third)\\s+)?';
  const ONE = new RegExp('^' + LEAD + "([a-z][a-z .']*?)\\.?\\s*(?:chapter|ch\\.?)?\\s*(\\d{1,3})(?:(?:\\s*[:.,]\\s*|\\s*(?:verses?|vv?|vs)\\.?\\s*|\\s+)(\\d{1,3})(?:\\s*(?:-|to|and|&)\\s*(\\d{1,3}))?)?$", 'i');
  const name = r => NAMES[r.b] + ' ' + r.c + (r.v ? ':' + r.v + (r.to > r.v ? '–' + r.to : '') : '');
  // "psalm 23:4", "1 cor 13 4-7", "First John 4 verse 8", "Jude 5"
  function parse(raw) {
    const m = ONE.exec(String(raw || '').replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim().replace(/[.,;]+$/, '')); if (!m) return null;
    const b = book(m[1] || m[2], m[3]); if (b < 0) return null; let c = +m[4], v = +m[5] || 0, to = +m[6] || 0;
    if (!v && c > 1 && LONE.has(NAMES[b])) { v = c; c = 1; } if (to && to < v) [v, to] = [to, v]; return { b, c, v, to: to || v };
  }
  const books = new Map();
  let open = b => fetch('kjv/' + (b + 1) + '.json').then(r => { if (!r.ok) throw new Error('kjv ' + r.status); return r.json(); });
  const load = b => { if (!books.has(b)) { const p = open(b); books.set(b, p); p.catch(() => books.delete(b)); } return books.get(b); };
  // Two references that share a verse. Neither can be a wrong answer for the other.
  const meets = (x, y) => { const a = parse(x), b = parse(y); return !!a && !!b && a.b === b.b && a.c === b.c && (!a.v || !b.v || (a.v <= b.to && b.v <= a.to)); };
  // The words themselves: { ref, text }, or { chapter } to pick from, or { say } when there is no such verse.
  // A passage may be as long as a chapter, and keeps each verse on its own line.
  async function find(raw, passage) {
    const r = typeof raw === 'string' ? parse(raw) : raw; if (!r) return null; let t;
    try { t = await load(r.b); } catch (e) { return { say: 'I need a connection the first time you open this book.' }; }
    const many = (n, w) => n + ' ' + w + (n === 1 ? '' : 's'), ch = t[r.c - 1]; if (!ch) return { say: NAMES[r.b] + ' has ' + many(t.length, 'chapter') + '.' };
    if (!r.v) return passage ? { ref: name(r), text: ch.join('\n') } : { ref: name(r), chapter: ch }; if (r.v > ch.length) return { say: NAMES[r.b] + ' ' + r.c + ' has ' + many(ch.length, 'verse') + '.' };
    const x = Object.assign({}, r, { to: Math.min(r.to, ch.length) }); if (!passage && x.to - x.v >= MAX) return { say: 'Up to ' + MAX + ' verses to memorise. Longer ones fit in Passages.' };
    return { ref: name(x), text: ch.slice(x.v - 1, x.to).join(passage ? '\n' : ' ') };
  }
  // Every verse mentioned in a note, like "He read from John 3:16 and Rom 8:28".
  function scan(text) {
    const re = new RegExp('(?:^|[^a-z0-9:])' + LEAD + "([a-z]+(?: of [a-z]+)?)\\.?\\s*(\\d{1,3})\\s*(?::|verses?|vs?\\.?)\\s*(\\d{1,3})(?:\\s*[-–]\\s*(\\d{1,3}))?", 'gi'), out = new Map(); let m;
    while ((m = re.exec(String(text || ''))) && out.size < 20) { let b = book(m[1] || m[2], m[3], true); if (b < 0 && / of /i.test(m[3])) b = book('', m[3].split(/ of /i)[1], true); if (b < 0) continue; const v = +m[5], to = +m[6] > v ? +m[6] : v, r = { b, c: +m[4], v, to }; if (v) out.set(name(r), r); }
    return [...out.values()];
  }

  /* ---- Learning them ---- */
  const LEVELS = ['New', 'Learning', 'Learning', 'Getting there', 'Know it', 'By heart'], WAIT = [0, 1, 2, 4, 7, 14];
  const all = days => Object.keys(days).sort().flatMap(k => (days[k].verses || []).map(v => Object.assign({ day: k }, v)));
  // Every quiz ever taken, replayed: right moves a verse up, wrong brings it back sooner.
  function known(days) {
    const out = {}; for (const k of Object.keys(days).sort()) { const q = days[k].quiz; if (q && q.v) for (const i in q.v) { const x = out[i] = out[i] || { box: 0, last: '' }; x.box = q.v[i] ? Math.min(5, x.box + 1) : Math.max(0, x.box - 1); x.last = k; } } return out;
  }
  const level = x => LEVELS[x ? x.box : 0];
  function streak(days, today) { let n = 0, k = days[today] && days[today].quiz ? today : R.addDays(today, -1); while (days[k] && days[k].quiz) { n++; k = R.addDays(k, -1); } return n; }
  const mix = (a, rnd) => a.map(x => [rnd(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
  const bare = w => w.replace(/^[^\w’'-]+|[^\w’'-]+$/g, '');
  // A long passage is quizzed a piece at a time.
  function piece(text, rnd) {
    if (text.split(/\s+/).length <= 36) return text; const p = text.match(/[^.:;?!]+[.:;?!]*/g).map(x => x.trim()).filter(Boolean); let i = Math.floor(rnd() * p.length), out = []; const count = () => out.join(' ').split(/\s+/).length;
    for (let j = i; j < p.length && (!out.length || count() < 14); j++) out.push(p[j]); for (let j = i - 1; j >= 0 && count() < 8; j--) out.unshift(p[j]); return out.join(' ').split(/\s+/).slice(0, 48).join(' ');
  }
  const opening = t => { const w = t.split(/\s+/); return w.length > 13 ? w.slice(0, 12).join(' ').replace(/[,;:.]$/, '') + '…' : t; };
  const ASK = ['words', 'ref', 'text'], KNOW = ['ref', 'text'];   // passages are for knowing, not for learning word by word
  function question(v, type, others, box, rnd) {
    if (type === 'words') {
      const words = piece(v.text, rnd).split(/\s+/), can = words.map((w, i) => [bare(w), i]).filter(([w]) => w.length > 2).map(x => x[1]), gaps = new Set(mix(can, rnd).slice(0, Math.max(1, Math.min(3 + box * 2, Math.ceil(words.length / 2)))));
      return { type, v, words: words.map((w, i) => ({ w, hidden: gaps.has(i) })) };
    }
    const seen = new Set([v.ref, opening(v.text)]), wrong = mix(others, rnd).filter(o => !seen.has(o.ref) && !seen.has(opening(o.text)) && !meets(o.ref, v.ref) && !v.text.includes(o.text) && !o.text.includes(v.text) && seen.add(o.ref) && seen.add(opening(o.text))).slice(0, type === 'ref' ? 3 : 2);
    return { type, v, show: v.p ? piece(v.text, rnd) : v.text, options: mix([v, ...wrong], rnd).map(o => ({ right: o === v, label: type === 'ref' ? o.ref : opening(o.text) })) };
  }
  // Up to five questions: what is due first, then the least known, a different kind each time. "only" is one id, or 'memory' or 'passages'.
  // With "typed", every question is a memory verse to write out from memory.
  function quiz(days, today, only, rnd = Math.random, typed = false) {
    const mine = all(days).map(v => Object.assign(v, { text: v.text.replace(/\s+/g, ' ') })), k = known(days), box = v => (k[v.id] ? k[v.id].box : 0), due = v => (k[v.id] ? R.addDays(k[v.id].last, WAIT[box(v)]) : '');
    const line = only && only !== 'memory' && only !== 'passages' ? mine.filter(v => v.id === only) : mix(mine.filter(v => !only || !!v.p === (only === 'passages')), rnd).sort((a, b) => (due(a) > today) - (due(b) > today) || (due(a) > today ? box(a) - box(b) : 0) || due(a).localeCompare(due(b)));
    if (typed) return line.filter(v => !v.p).slice(0, 5).map(v => ({ type: 'type', v }));
    const others = mine.concat(D.VERSES.map(([ref, text]) => ({ ref, text }))), first = Math.floor(rnd() * 3), pick = line.slice(0, 5), out = [];
    // When there are both kinds, both are asked.
    for (const p of [true, false]) if (pick.length === 5 && !pick.some(v => !!v.p === p)) { const v = line.find(x => !!x.p === p); if (v) pick[4] = v; }
    for (let turn = 0; turn < 3 && out.length < 5; turn++) for (const [i, v] of pick.entries()) { const kinds = v.p ? KNOW : ASK; if (out.length < 5 && turn < kinds.length) out.push(question(v, kinds[(first + i + turn) % kinds.length], others, box(v), rnd)); }
    // One memory verse is written out, last: the best known of today's, if it is short enough to type on a phone.
    const own = pick.filter(v => !v.p && v.text.split(' ').length <= 60).sort((a, b) => box(b) - box(a))[0];
    if (own) { if (out.length === 5) out.splice(out.map(q => q.v.id).lastIndexOf(own.id), 1); out.push({ type: 'type', v: own }); }
    return out;
  }
  // What was typed against the verse, word by word. Each word of the verse is 'ok', 'near' (a slip of spelling) or 'miss'.
  const plain = s => String(s || '').normalize('NFD').toLowerCase().replace(/[’‘'\u0300-\u036f]/g, '').replace(/&/g, ' and ').match(/[a-z]+/g) || [];
  function check(text, typed) {
    const lead = /^\s*([^:]{2,30}\d\s*:\s*\d+(?:\s*[-–]\s*\d+)?)/.exec(typed || ''); if (lead && parse(lead[1])) typed = typed.slice(lead[0].length);
    const shown = text.split(/\s+/).filter(Boolean), want = shown.flatMap((w, at) => plain(w).map(x => ({ x, at }))), got = plain(typed).slice(0, 1200), n = want.length, m = got.length;
    const like = (a, b) => a === b ? 1 : a.length > 3 && b.length > 3 && far(a, b) <= (a.length > 7 ? 2 : 1) ? .75 : 0;
    const best = Array.from({ length: n + 1 }, () => new Float32Array(m + 1)); for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) { const s = like(want[i].x, got[j]); best[i][j] = Math.max(best[i + 1][j], best[i][j + 1], s ? s + best[i + 1][j + 1] : 0); }
    const marks = shown.map(() => 'ok'); let i = 0, j = 0, hit = 0; const miss = at => { marks[at] = 'miss'; };
    while (i < n) { const s = j < m ? like(want[i].x, got[j]) : 0; if (s && best[i][j] === s + best[i + 1][j + 1]) { if (s < 1 && marks[want[i].at] === 'ok') marks[want[i].at] = 'near'; hit++; i++; j++; } else if (j < m && best[i][j] === best[i][j + 1]) j++; else miss(want[i++].at); }
    const exact = n === m && want.every((w, x) => w.x === got[x]), percent = exact ? 100 : Math.min(99, Math.round(best[0][0] / (n + (m - hit) / 2) * 100));
    return { percent, exact, words: shown.map((w, x) => ({ w, is: marks[x] })) };
  }
  // The AI's figure settles what counting words can't, but it can't wander far from them.
  const settle = (c, percent) => c.exact ? 100 : Math.max(0, Math.min(c.words.some(w => w.is === 'miss') ? 99 : 100, c.percent + 25, Math.max(c.percent - 25, Math.round(percent)))), PASS = 80;
  // Every verse with these words: the exact phrase first, then verses that have them all. Books are read in once and kept.
  let lines = null;
  const eight = fn => { let b = 0; const one = async () => { while (b < 66) await fn(b++); }; return Promise.all(Array.from({ length: 8 }, one)); };
  async function search(raw, max = 60, tell) {
    const q = plain(raw), phrase = ' ' + q.join(' '); if (phrase.length < 4) return { total: 0, hits: [] };
    if (!lines) { let n = 0; await eight(async b => { await load(b); if (tell) tell(++n); }); const all = []; for (let b = 0; b < 66; b++) (await load(b)).forEach((ch, c) => ch.forEach((text, v) => all.push({ b, c: c + 1, v: v + 1, text, flat: ' ' + plain(text).join(' ') }))); lines = all; }
    const exact = [], rest = []; for (const l of lines) if (l.flat.includes(phrase)) exact.push(l); else if (q.length > 1 && q.every(w => l.flat.includes(' ' + w))) rest.push(l);
    return { total: exact.length + rest.length, hits: exact.concat(rest).slice(0, max).map(l => ({ b: l.b, c: l.c, v: l.v, to: l.v, ref: name(l), text: l.text })) };
  }
  // The chapter before or after, across books. Null at either end of the Bible.
  function beside(b, c, by) { c += by; if (c < 1) { b--; if (b < 0) return null; c = SIZES[b]; } else if (c > SIZES[b]) { b++; c = 1; if (b > 65) return null; } return { b, c }; }
  // Brings every book onto the phone, quietly, so it all works with no connection.
  let warmed = false;
  async function warm() {
    if (warmed || !root.caches || !root.navigator || !navigator.serviceWorker) return; warmed = true;
    try { const c = await caches.open('kjv-1'); await eight(async i => { const u = 'kjv/' + (i + 1) + '.json'; if (!await c.match(u)) { const r = await fetch(u); if (r.ok) await c.put(u, r); } }); } catch (e) { warmed = false; }
  }
  const api = { warm, NAMES, parse, find, scan, name, load, all, known, level, streak, quiz, search, beside, SIZES, check, settle, PASS, bare, piece, meets, MAX, from(fn) { open = fn; books.clear(); lines = null; } };
  if (typeof module !== 'undefined') module.exports = api; else root.RiseBible = api;
})(typeof self !== 'undefined' ? self : globalThis);
