// The screens. Everything on them can be added, changed, moved or removed, on any day.
(function () {
  const R = RiseRules, D = RiseData, S = RiseStore, AI = RiseAI, L = RiseLight;
  const B = RiseBible;
  const $ = id => document.getElementById(id), app = $('app'), tabs = $('tabs'), sheet = $('sheet'), toastBox = $('toast'), vigil = $('vigil'), root = document.documentElement;
  const AREA = { spirit: 'Spirit', mind: 'Mind', body: 'Body', food: 'Food' }, UNITS = ['min', 'pages', 'km', 'reps', 'glasses', 'times'];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let tab = 'today', stage = null, sel, month = null, busy = false, saver = null, cards = new Map(), installer = null, tick = 0, wakeLock = null;

  /* ---------- Small tools ---------- */
  function h(tag, props, ...kids) {
    const [t, ...cls] = tag.split('.'), el = document.createElement(t || 'div'); if (cls.length) el.className = cls.join(' ');
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k === 'class') el.className += ' ' + v; else if (k === 'style') el.style.cssText = v; else if (k in el && !k.includes('-') && k !== 'list') el[k] = v; else el.setAttribute(k, v);
    }
    el.append(...kids.flat(9).filter(k => k != null && k !== false && k !== '')); return el;
  }
  const ICON = {
    open: 'M6 9l6 6 6-6', plus: 'M12 5v14M5 12h14', check: 'M5 12.5l4.5 4.5L19 7.5', x: 'M6 6l12 12M18 6L6 18', minus: 'M5 12h14', play: 'M8 5.5v13l10.5-6.5z', pause: 'M8.5 5.5v13M15.5 5.5v13',
    sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4',
    grid: 'M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z', frame: 'M4 4h16v16H4zM7.5 16l3.5-4.5 2.5 3 1.5-1.8 2 3.3', me: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4.5 20.5c.8-4 3.8-6 7.5-6s6.7 2 7.5 6',
    flame: 'M12 3c.6 3.4 5.5 5.5 5.5 10.5a5.5 5.5 0 0 1-11 0c0-2 1-3.4 2-4.5.3 1.5 1 2.3 2 2.7C10 8.5 10.5 5.5 12 3z', repeat: 'M4 11V9.5A3.5 3.5 0 0 1 7.5 6H19M16 3l3 3-3 3M20 13v1.5a3.5 3.5 0 0 1-3.5 3.5H5M8 21l-3-3 3-3',
    left: 'M14.5 5.5L8 12l6.5 6.5', right: 'M9.5 5.5L16 12l-6.5 6.5', up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6', bin: 'M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13', pen: 'M5 19l1-4L16.5 4.5l3 3L9 18z', moon: 'M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z',
    book: 'M4.5 5.5c3-1.2 5.5-.8 7.5.9 2-1.7 4.5-2.1 7.5-.9v13c-3-1.2-5.5-.8-7.5.9-2-1.7-4.5-2.1-7.5-.9zM12 6.4v13',
    send: 'M12 15V4M8 8l4-4 4 4M5 13v6.5h14V13', dots: 'M5.5 12h.01M12 12h.01M18.5 12h.01', spark: 'M12 3.5l2 6.5 6.5 2-6.5 2-2 6.5-2-6.5-6.5-2 6.5-2z', copy: 'M8.5 8.5H20V20H8.5zM15.5 8.5V4H4v11.5h4.5'
  };
  const icon = n => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', ICON[n]); s.append(p); return s; };
  const btn = (label, fn, cls, ic, props) => h('button.btn', Object.assign({ type: 'button', class: cls || '', onclick: fn }, props), ic && icon(ic), label);
  const chip = (label, on, fn, ic) => h('button.chip', { type: 'button', 'aria-pressed': on == null ? null : String(!!on), onclick: fn }, ic && icon(ic), label);
  const sleep = ms => new Promise(r => setTimeout(r, ms)), id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const press = (list, el) => list.forEach(b => b.setAttribute('aria-pressed', String(b === el)));
  const num = n => String(Math.round(n * 10) / 10), ONE = { glasses: 'glass', pages: 'page', reps: 'rep', times: 'time', chapters: 'chapter', verses: 'verse', sets: 'set', laps: 'lap', words: 'word', miles: 'mile' }, units = (n, u) => n === 1 ? ONE[u] || u : u;

  /* ---------- Touch and sound ---------- */
  let ac;
  function note(freq, at, len, vol, type) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type || 'sine'; o.frequency.value = freq; o.connect(g); g.connect(ac.destination);
    const t = ac.currentTime + at; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.start(t); o.stop(t + len);
  }
  // A struck bell. Each finished task in a day rings one step higher.
  function ring(step, big) {
    if (P().sound === false) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
      const scale = [392, 440, 493.9, 587.3, 659.3, 784, 880, 987.8], f = scale[Math.min(step, 7)];
      if (big) return [0, 2, 4, 5, 7].forEach((s, i) => { note(scale[s], i * .13, 2.6, .13); note(scale[s] * 2.01, i * .13, 1.4, .04); });
      note(f, 0, 1.3, .2); note(f * 2.76, 0, .5, .05); note(f * 2, 0, .9, .06); note(f * 1.5, .07, 1.1, .07);
    } catch (e) {}
  }
  const buzz = p => { if (P().haptics !== false && navigator.vibrate) try { navigator.vibrate(p); } catch (e) {} };
  // Gold leaf flies from the finished task up into the painting.
  function gild(from, n) {
    if (calm.matches) return; const b = from.getBoundingClientRect(), pt = $('painting').getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
    for (let i = 0; i < n; i++) {
      const s = 5 + Math.random() * 9, f = h('span.fleck', { style: `left:${x}px;top:${y}px;width:${s}px;height:${s * .8}px;background:${['#ffd35c', '#ffb81f', '#fff0b8', '#ff8a3c'][i % 4]}` }); document.body.append(f);
      const a = Math.random() * 6.3, r = 40 + Math.random() * 80, mx = Math.cos(a) * r, my = Math.sin(a) * r, tx = pt.left + pt.width * (.15 + Math.random() * .7) - x, ty = Math.max(20, pt.top + pt.height * (.2 + Math.random() * .5)) - y;
      f.animate([{ transform: 'translate(0,0) scale(.3)' }, { transform: `translate(${mx}px,${my}px) rotate(${a * 90}deg) scale(1.2)`, offset: .3, easing: 'cubic-bezier(.5,0,.6,1)' }, { transform: `translate(${tx}px,${ty}px) rotate(${a * 260}deg) scale(.5)`, opacity: 0 }], { duration: 850 + Math.random() * 500, easing: 'cubic-bezier(.1,.8,.3,1)' }).onfinish = () => f.remove();
    }
  }
  let toastTimer;
  // actions: [label, what it does] pairs
  function toast(text, actions, ms) {
    clearTimeout(toastTimer); const close = () => toastBox.replaceChildren();
    toastBox.replaceChildren(h('div.toast', {}, h('span', {}, text), actions && h('div', {}, actions.map(([l, fn]) => h('button', { type: 'button', onclick: () => { close(); fn && fn(); } }, l)))));
    if (sheet.open) sheet.append(toastBox); else document.body.append(toastBox);
    toastTimer = setTimeout(close, ms || (actions ? 7000 : 3200));
  }

  /* ---------- Days ---------- */
  const P = () => S.profile || {}, started = () => !!P().start && !S.locked, rule = () => P().rule || 'most';
  const today = () => R.dayKey(new Date(), P().turn), day = k => S.days[k] || { tasks: [], prayed: false, closed: false };
  const list = k => R.tasksOn(S.days, P().habits, k, today()).map((t, i) => t.id ? t : Object.assign({}, t, { id: 'old' + i + k }));
  function write(k, patch) { if (k < P().start) S.saveProfile({ start: k }); S.saveDay(k, Object.assign({ tasks: list(k) }, patch)); }
  function edit(k, fn) { const t = list(k).map(x => Object.assign({}, x)); write(k, { tasks: fn(t) || t }); }
  const full = k => Object.assign({}, day(k), { tasks: list(k) }), good = k => R.isGood(S.days[k], rule());
  const place = () => R.standing(S.days, P().start, today(), rule()), seen = () => Math.min(D.RANKS.length - 1, P().seen || 0);
  const hung = () => D.RANKS[P().hung != null && P().hung <= seen() ? P().hung : seen()];
  const climb = () => R.climb(S.days, P().start, today());
  const hour = () => new Date().getHours(), night = () => S.demo || hour() >= 18 || hour() < (P().turn == null ? 3 : P().turn);
  const name = (k, short) => { const n = R.between(today(), k); return n === 0 ? 'Today' : n === -1 ? 'Yesterday' : n === 1 ? 'Tomorrow' : R.toDate(k).toLocaleDateString('en-GB', short ? { weekday: 'short', day: 'numeric', month: 'short' } : { weekday: 'long', day: 'numeric', month: 'long' }); };

  /* ---------- The painting follows the day you are looking at ---------- */
  function wear(rank) { for (const [k, v] of Object.entries(rank.colors)) root.style.setProperty('--' + k, v); document.querySelector('meta[name=theme-color]').content = rank.colors.bg; }
  function light(slow) {
    if (busy) return; const rank = hung(); wear(rank); L.show(rank);
    if (!started()) return L.set([.9, .35, .3, .5], .12, .8, 1.6);
    if (stage === 'pray') return L.set([.5, 0, 0, 0], 0, .5, 1.4);
    const d = full(sel), n = d.tasks.length, sh = R.share(d), slip = R.missed(S.days, P().start, R.addDays(sel, -1), rule()) && sel > P().start;
    if (stage === 'focus') { const f = focus(), p = f ? 1 - left(f) / f.total : 1; return L.set([1, p, p, p], p * .7, .6, 1.2); }
    if (!d.prayed) return L.set([0, 0, 0, 0], 0, slip ? .5 : .8, slow);
    const part = i => { const g = d.tasks.filter((_, j) => n < 3 ? Math.floor(i * n / 3) === j : j % 3 === i); return g.length ? g.reduce((s, t) => s + (t.progress || 0), 0) / g.length : 0; };
    L.set([.85, part(0), part(1), part(2)], sh >= 1 && n ? 1 : sh * sh * .4, .85, slow);
  }

  /* ---------- What each task weighs ---------- */
  // Plain rules answer at once. Where the words don't settle it, the AI is asked once and the answer is kept.
  const tried = new Map(); let scale = null;
  function weighDay(k) {
    if (S.demo || !started() || k < today() || day(k).closed) return; const sizes = P().sizes || {}, wait = [];
    const fit = t => { if (t.wm) return t; const g = R.weigh(t), key = R.weightKey(t), w = g.sure ? g.w : sizes[key] || g.w; if (!g.sure && !sizes[key] && !(Date.now() - tried.get(key) < 6e5)) wait.push(key); return t.w === w ? t : Object.assign({}, t, { w }); };
    const habits = P().habits || [], nh = habits.map(x => x.until && x.until < k ? x : fit(x)); if (nh.some((x, i) => x !== habits[i])) S.saveProfile({ habits: nh });
    const ts = (S.days[k] && S.days[k].tasks) || [], nt = ts.map(fit); if (nt.some((x, i) => x !== ts[i])) S.saveDay(k, { tasks: nt });
    if (wait.length && AI.awake) { const who = S.account.email; clearTimeout(scale); scale = setTimeout(async () => {
      if (who !== S.account.email || !started()) return;   // someone else may be here by now
      const keys = [...new Set(wait)].slice(0, 10); keys.forEach(x => tried.set(x, Date.now())); const w = await AI.weigh(keys);
      if (!w || who !== S.account.email || !started()) return; const all = Object.assign({}, P().sizes); Object.assign(all, w);
      S.saveProfile({ sizes: Object.fromEntries(Object.entries(all).slice(-400)) }); weighDay(k); if (!stage && tab === 'today') refresh();
    }, 350); }
  }

  /* ---------- Finishing work ---------- */
  function setProgress(k, tid, p, el, told) {
    const was = list(k).find(t => t.id === tid), before = was ? was.progress || 0 : 0, next = Math.max(0, Math.min(1, p)); if (!was) return;
    if (k > today() && next > before) return toast(name(k) + ' has not come yet. You can plan it now and tick it then.');
    edit(k, ts => { const t = ts.find(t => t.id === tid), g = R.grade(t.said, t); t.progress = next; if (!told) delete t.told; if (g.sure && Math.abs(g.progress - next) > .02) delete t.said; });   // "drank 6" goes once it is 7
    if (next >= 1 && before < 1) {
      const d = list(k), done = d.filter(t => t.progress >= 1).length, all = done === d.length; ring(done - 1, all && d.length > 1); buzz(all ? [18, 60, 18, 60, 40] : 22); if (el) { gild(el, all ? 34 : 16); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
      if (all && d.length > 1) toast(day(k).prayed ? 'You kept your word. All of it.' : 'All the work is done. Pray, and the day counts.');
    } else if (next > before) { ring(0); buzz(12); if (el) gild(el, 5); }
    refresh();
  }
  const stepOf = t => t.target <= 12 ? 1 : t.target <= 60 ? 5 : t.target <= 300 ? 10 : Math.round(t.target / 20);
  const add = (t, sign) => (Math.round((t.progress || 0) * t.target * 10) / 10 + sign * stepOf(t)) / t.target;

  // A tap on the circle. If that covers over something you told Rise, you can take it back.
  function toggle(t, el) {
    const k = sel, had = { progress: t.progress || 0, said: t.said, told: t.told }, next = had.progress >= 1 ? 0 : 1; setProgress(k, t.id, next, el); if (k > today()) return;
    if (had.said || (had.progress > 0 && had.progress < 1)) toast(next ? 'Marked as done.' : 'Marked as not done.', [['Undo', () => { edit(k, ts => { const x = ts.find(y => y.id === t.id); if (!x) return; x.progress = had.progress; for (const f of ['said', 'told']) had[f] ? x[f] = had[f] : delete x[f]; }); refresh(); }]], 5000);
  }
  function card(t) {
    const c = h('article.card'), title = h('strong'), sub = h('small'), pc = h('b'), stp = h('button.step', { type: 'button' }), tk = h('button.tick', { type: 'button', role: 'checkbox' }, icon('check'), pc);
    let now = t; const open = h('button.open', { type: 'button', onclick: () => manage(now) }, title, sub), told = h('span'), went = h('button.went', { type: 'button', onclick: () => howItWent(now) }, icon('pen'), told), dots = h('button.step.menu', { type: 'button', onclick: () => manage(now) }, icon('dots'));
    stp.onclick = () => now.unit === 'min' && !(now.progress >= 1) ? startFocus(now) : setProgress(sel, now.id, add(now, 1), stp); tk.onclick = () => toggle(now, tk);
    c.append(h('div.art.ghost'), h('div.art.color'), open, tk, h('div.acts', {}, went, stp, dots), h('div.wipe', { 'aria-hidden': 'true' }, icon('bin'), 'Remove'));
    swipe(c, () => remove(sel, now));
    c.update = x => {
      now = x; const p = x.progress || 0, done = p >= 1, later = sel > today(); c.className = 'card a-' + x.area + (done ? ' done' : p > 0 ? ' part' : '') + (x.told && !done ? ' told' : '') + (c.classList.contains('new') ? ' new' : ''); c.style.setProperty('--p', p); title.textContent = x.text;
      sub.replaceChildren(x.hid ? icon('repeat') : '', x.target ? (p ? num(p * x.target) + ' of ' : '') + num(x.target) + ' ' + units(x.target, x.unit || 'times') : done ? 'Done' : p > 0 ? R.gradeName(p) : x.told ? 'Not done' : AREA[x.area], x.w ? h('span.heft', {}, R.weightName(x.w)) : '');
      pc.textContent = (p > 0 || x.told) && !done ? Math.round(p * 100) + '%' : '';
      stp.hidden = !x.target || done || later; if (x.target) { stp.replaceChildren(x.unit === 'min' ? icon('play') : '+' + num(stepOf(x))); stp.setAttribute('aria-label', x.unit === 'min' ? 'Start a timer for ' + x.text : 'Add ' + num(stepOf(x)) + ' ' + units(stepOf(x), x.unit || 'times')); }
      tk.setAttribute('aria-checked', done ? 'true' : p ? 'mixed' : 'false'); tk.setAttribute('aria-label', x.text + (p && !done ? ', ' + Math.round(p * 100) + '% done' : '')); open.setAttribute('aria-label', x.text + '. Edit, move or remove'); dots.setAttribute('aria-label', 'More for ' + x.text);
      went.hidden = later; told.textContent = x.said || 'How did it go?'; went.setAttribute('aria-label', 'How did it go: ' + x.text);
    };
    return c;
  }
  // Slide a card to the left to remove it.
  function swipe(c, done) {
    let x = 0, y = 0, on = null, d = 0, just = false; const put = v => { d = v; c.style.setProperty('--sw', v + 'px'); c.classList.toggle('sure', v > 120); };
    c.addEventListener('pointerdown', e => { just = false; if (e.pointerType === 'mouse' || !e.isPrimary) return; x = e.clientX; y = e.clientY; on = innerWidth - x < 20 ? null : 'maybe'; });
    c.addEventListener('pointermove', e => { if (!on || !e.isPrimary) return; const dx = x - e.clientX, dy = Math.abs(e.clientY - y); if (on === 'maybe') { if (dy > 12 || dx < -12) on = null; else if (dx > 14 && dx > dy * 1.6) { on = 'yes'; c.classList.add('sliding'); try { c.setPointerCapture(e.pointerId); } catch (x) {} } } if (on === 'yes') put(Math.max(0, Math.min(dx, c.clientWidth))); });
    const end = ok => { if (on === 'yes') { just = true; setTimeout(() => { just = false; }, 350); c.classList.remove('sliding'); const go = ok && d > 120; put(0); if (go) done(); } on = null; };
    c.addEventListener('pointerup', () => end(true)); c.addEventListener('pointercancel', () => end(false));
    c.addEventListener('click', e => { if (just) { just = false; e.stopPropagation(); e.preventDefault(); } }, true);
  }

  /* ---------- Today ---------- */
  function headline(k) {
    const d = full(k), n = d.tasks.length, sh = R.share(d), t = today();
    if (k > t) return n ? 'Ready and waiting.' : 'Plan it now. Walk into it.';
    if (k < P().start && !n) return 'Before you began. You can still fill it in.';
    if (k < t) return good(k) ? 'You kept your word.' : d.prayed || sh ? 'Something was planted here.' : 'This one slipped.';
    if (d.closed) return good(k) ? 'A good day. Rest now.' : 'It is over. Tomorrow is new.';
    if (!d.prayed) return R.missed(S.days, P().start, R.addDays(k, -1), rule()) && k > P().start ? 'Yesterday slipped. Today doesn’t have to.' : 'Wake up. Pray. Rise.';
    return !n ? 'What will today be?' : sh >= 1 ? 'You kept your word.' : sh > .5 ? 'Almost there. Finish it.' : sh > 0 ? 'The light is coming in.' : 'You prayed. Now build.';
  }
  /* ---------- Elo ---------- */
  let last = null;
  const signed = n => (n < 0 ? '−' : '+') + Math.abs(n);
  const toNext = c => c.next.toLocaleString('en-GB') + ' to go';
  const eloBar = (c, right, cls) => { const el = h('button.elo', { type: 'button', class: cls, style: '--p:' + c.into, onclick: eloSheet }); el.fill = (c, right) => { el.style.setProperty('--p', c.into); el.replaceChildren(h('b', {}, 'Level ' + c.level), h('span', {}, c.points.toLocaleString('en-GB') + ' Elo'), c.run ? h('span.fire.lit', {}, icon('flame'), String(c.run)) : '', h('span.up', {}, right), icon('right'), h('i')); el.setAttribute('aria-label', 'Level ' + c.level + ', ' + c.points + ' Elo, streak ' + c.run + '. How it works.'); }; el.fill(c, right); return el; };
  // Levels are counted this way since January 2027. The first look under new rules is not a promotion.
  const RULES = 2, levelled = c => { if (S.demo) return false; if (P().level == null || P().eloRules !== RULES) { S.saveProfile({ level: c.level, eloRules: RULES }); return false; } if (c.level <= P().level) return false; S.saveProfile({ level: c.level }); return true; };
  function elo() {
    const c = climb(), d = c.by[sel], w = d ? d.gain : 0, was = last; last = { k: sel, w };
    parts.elo.fill(c, sel > today() || !d ? '' : signed(w) + (sel === today() ? ' today' : ''));
    if (was && was.k === sel && w > was.w) { const f = h('div.gain', { 'aria-hidden': 'true' }, '+' + (w - was.w)); document.body.append(f); setTimeout(() => f.remove(), 1300); }
    if (levelled(c)) setTimeout(() => cheer(c.level), 350);
  }
  // A new level crosses the screen without stopping you.
  function cheer(level) { if (busy) return; document.querySelectorAll('.cheer').forEach(x => x.remove()); const el = h('div.cheer', { role: 'status' }, h('span', {}, 'Level'), h('b', {}, String(level))); document.body.append(el); ring(3, true); buzz([20, 50, 20, 50, 60]); gild(el.lastChild, 36); setTimeout(() => el.remove(), 2300); }
  const FROM = { pray: 'Prayer', work: 'Tasks done', effort: 'Effort', balance: 'All four areas', close: 'Day closed', streak: 'Streak' };
  const receipt = (c, k) => { const rows = R.receipt(S.days[k], c.by[k]); return rows.length ? h('div.meters', {}, rows.map(([m, n, p]) => h('div', { class: m }, h('span', {}, FROM[m]), h('i', { style: '--p:' + Math.min(1, p) }), h('b', {}, signed(n))))) : null; };
  // The two things a rank takes, and how far along they are.
  const toward = (next, c, s) => h('div.meters.quest', {}, [['Level', c.level, next.level], ['Good days', s.good, next.need]].map(([w, n, of]) => h('div', {}, h('span', {}, w), h('i', { style: '--p:' + Math.min(1, n / of) }), h('b', {}, n >= of ? icon('check') : n + ' of ' + of))));
  const almost = (next, c, s) => c.level >= next.level && s.good >= next.need;
  const HOLD = 'You have both. Keep 10 good days in two weeks and it’s yours.';
  const ENOUGH = { most: 'finish more than half your tasks', all: 'finish every task', one: 'finish one task' };
  // The whole game in one look. Every number here comes from the rules themselves.
  const guide = () => h('div.guide', {}, [
    [R.eloAt(1).toLocaleString('en-GB'), 'Everyone starts here. You can’t fall below it.'],
    ['+40', 'The most a day pays by itself: ' + Object.keys(R.MOST).map(k => FROM[k].toLowerCase() + ' ' + R.MOST[k]).join(', ') + '.'],
    ['¾', 'Part of a task still pays. 6 of 8 glasses counts as 75%.'],
    ['Heavy', 'Heavier tasks pay more. Rise weighs each one, and you can change it.'],
    [icon('flame'), 'Good days in a row pay more each time, up to 100 a day. Every seventh adds 25.'],
    [icon('check'), 'A good day: pray and ' + ENOUGH[rule()] + '.'],
    ['−15', 'An empty day costs at least this, and halves your streak.'],
    ['∞', 'There is no top. A perfect year ends near 38,000.']
  ].map(([n, w]) => h('div', {}, h('b', {}, n), h('span', {}, w))));
  const ladder = at => h('div.ladder', {}, D.RANKS.map((r, i) => h('div', { class: i <= at ? 'got' : '' }, h('b', {}, r.name), h('span', {}, i ? 'Level ' + r.level + ' (' + R.eloAt(r.level).toLocaleString('en-GB') + ' Elo) and ' + r.need + ' good days' : 'Where everyone starts'), i <= at ? icon('check') : null)));
  const met = () => { if (!P().met && !S.demo) S.saveProfile({ met: true }); };
  function eloSheet() {
    const c = climb(), k = sel > today() ? today() : sel, d = c.by[k] || { gain: 0 }, s = place(), at = seen(), next = D.RANKS[at + 1], got = receipt(c, k), fresh = !P().met; met();
    const how = h('details.more', { open: fresh }, h('summary', {}, 'How Elo works'), guide());
    openSheet('Level ' + c.level, h('p', {}, c.points.toLocaleString('en-GB') + ' Elo. ' + c.next + ' more to level ' + (c.level + 1) + '.'), fresh ? how : null,
      h('div.set', {}, h('div.bar', {}, h('strong', {}, name(k)), h('strong.glow', {}, signed(d.gain))), got || h('p.soft', {}, d.gain < 0 ? 'An empty day costs Elo.' : 'Pray or finish a task to start earning.')),
      next ? h('div.set', {}, h('div.bar', {}, h('strong', {}, 'Next: ' + next.name)), toward(next, c, s), almost(next, c, s) ? h('p.soft', {}, HOLD) : null) : null,
      h('details.more', {}, h('summary', {}, 'All ranks'), ladder(at), h('p.soft', {}, 'Each rank unlocks a painting. You never lose a level or a rank.')), fresh ? null : how, btn('Back to work', closeSheet, 'wide gold'));
  }
  // Said once, on the first day, then out of the way.
  const meet = () => { const c = climb(); return h('div.set.meet', {}, h('strong', {}, 'You’re level ' + c.level + ', with ' + c.points.toLocaleString('en-GB') + ' Elo'), h('p', {}, 'Pray and do your tasks to climb. Levels and good days unlock new ranks and paintings.'), h('div.two', {}, btn('How it works', () => { eloSheet(); refresh(); }, 'sm gold'), btn('Got it', () => { met(); refresh(); }, 'sm plain'))); };
  // What is left shows on the app's icon.
  function badge() { if (!navigator.setAppBadge || S.demo) return; const d = started() && full(today()), n = !d || d.closed ? 0 : d.tasks.filter(t => !(t.progress >= 1) && !t.told).length + (d.prayed ? 0 : 1); (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {}); }
  // One line is enough: "Run 5 km every Monday".
  function quick(raw) {
    const p = R.parseTask(raw); if (!p.text) return false; const item = { text: p.text, area: p.area, target: p.target, unit: p.unit }; let hid;
    if (p.days.length) { hid = 'h' + id(); S.saveProfile({ habits: (P().habits || []).concat(Object.assign({ id: hid, days: p.days, from: sel }, item)) }); }
    edit(sel, ts => { if (!hid || p.days.includes(R.toDate(sel).getDay())) { const i = ts.findIndex(t => hid && t.hid === hid); if (i < 0) ts.push(Object.assign({ id: id(), hid, progress: 0 }, item)); } });
    ring(0); buzz(10); refresh(); if (hid && !p.days.includes(R.toDate(sel).getDay())) toast(p.text + ' is set for its days.');
    const w = sel >= today() && R.tooMuch(list(sel), S.days, sel); if (w) toast(w); return true;
  }
  let parts = null;
  function todayView() {
    const T = parts = { bar: h('div'), title: h('h1'), elo: eloBar(climb(), ''), week: h('div.week'), cta: h('div'), tally: h('div.tally'), cards: h('div.cards'), add: null, end: h('div') }; cards = new Map();
    const box = h('input', { type: 'text', id: 'quick', placeholder: 'Add a task, like Run 5 km', maxLength: 90, autocomplete: 'off', enterKeyHint: 'done', 'aria-label': 'Add a task' });
    T.add = h('form.quick', { onsubmit: e => { e.preventDefault(); if (!quick(box.value)) return box.focus(); box.value = ''; } }, box, h('button.x', { type: 'submit', 'aria-label': 'Add it' }, icon('plus')));
    app.replaceChildren(h('header.hero', {}, T.bar, h('div.foot', {}, T.title, T.elo)), h('section.board', {}, T.week, T.cta, T.tally, T.cards, T.add, T.end)); fill(true);
  }
  function fill(first) { if (sel) weighDay(sel);
    const T = parts, k = sel, t = today(), d = full(k), wd = (R.toDate(k).getDay() + 6) % 7, mon = R.addDays(k, -wd);
    T.bar.replaceChildren(h('b', {}, name(k)), k !== t ? h('button.glass', { type: 'button', onclick: () => visit(t) }, 'Today') : '', d.prayed ? h('button.glass.on', { type: 'button', 'aria-label': 'Prayed. Tap to undo.', onclick: () => { write(k, { prayed: false }); refresh(); toast('Prayer undone.', [['Undo', () => { write(k, { prayed: true }); refresh(); }]]); } }, icon('flame'), 'Prayed') : '',
      h('button.glass', { type: 'button', 'aria-label': 'Journal for this day', onclick: journal }, icon('pen'), day(k).note || (day(k).notes || []).length ? 'Journal' : ''));
    [...T.bar.childNodes].forEach(n => { if (n.nodeType === 3) n.remove(); });
    const line = headline(k); if (T.title.textContent !== line) T.title.textContent = line;
    elo(); badge();
    T.week.replaceChildren(...[0, 1, 2, 3, 4, 5, 6].map(i => { const x = R.addDays(mon, i), f = full(x), sh = R.share(f), g = good(x); return h('button', { type: 'button', class: g ? 'good' : sh || f.prayed ? 'some' : '', style: '--p:' + Math.round(sh * 88 + (f.prayed ? 12 : 0)) + '%', 'aria-pressed': String(x === k), 'aria-label': name(x), onclick: () => visit(x) }, 'MTWTFSS'[i], h('i', {}, String(R.toDate(x).getDate()))); }));
    let f = focus(); if (f && !list(f.k).some(x => x.id === f.id)) { setFocus(null); f = null; } const cta = [];
    if (f) cta.push(btn('Back to ' + f.text, () => enter('focus'), 'wide gold', 'play'));
    if (k <= t && !d.prayed) cta.push(h('div.prayrow', {}, btn('Pray', () => enter('pray'), 'big gold', 'flame'), btn('I already prayed', e => amen(e.currentTarget), 'plain')));
    if (k === t && !P().met && !S.demo) cta.push(meet());
    T.cta.replaceChildren(...cta); T.cta.className = 'group'; T.cta.hidden = !cta.length;
    const live = new Set(d.tasks.map(x => x.id)); for (const [i, c] of cards) if (!live.has(i)) { c.remove(); cards.delete(i); }
    d.tasks.forEach((x, i) => { let c = cards.get(x.id); if (!c) { c = card(x); if (!first) c.classList.add('new'); cards.set(x.id, c); } c.update(x); if (T.cards.children[i] !== c) T.cards.insertBefore(c, T.cards.children[i] || null); });
    const n = d.tasks.length, end = [], whole = d.tasks.filter(x => x.progress >= 1).length, bits = d.tasks.filter(x => x.progress > 0 && x.progress < 1).length; T.cards.hidden = T.tally.hidden = !n;
    T.tally.replaceChildren(h('b', {}, k > t ? n + (n === 1 ? ' task planned' : ' tasks planned') : whole + ' of ' + n + ' done'), bits && k <= t ? h('span', {}, bits + ' part done') : '');
    if (!n) end.push(h('div.empty', {}, h('h2', {}, k < t ? 'Nothing written here.' : 'A blank wall. Put something on it.'), btn('Show me ideas', () => editor(), 'gold', 'spark')));
    if (k <= t && n && !d.closed && (night() || (R.share(d) >= 1 && d.prayed) || k < t)) end.push(btn('Close the day', closeDay, 'wide big red', 'moon'));
    if (k === t && d.closed) end.push(btn('Plan tomorrow', () => visit(R.addDays(t, 1)), 'wide gold', 'right'), btn('Reopen today', () => { write(k, { closed: false }); refresh(); toast('Today is open again.'); }, 'wide plain', 'repeat'));
    if (k === t && !d.quiz && B.all(S.days).length) end.unshift(btn('Today’s Bible quiz', () => startQuiz(), 'wide gold', 'book'));
    T.end.replaceChildren(...end); T.end.className = 'group'; light();
  }
  function visit(k) { sel = k; tab = 'today'; stage = null; draw(); }
  function amen(el) {
    write(sel, { prayed: true, prayedAt: Date.now() }); ring(2, true); buzz([15, 50, 30]); if (el && el.isConnected) gild(el, 22); stage = null; draw(); rise();
  }

  /* ---------- Sheets ---------- */
  function openSheet(title, ...body) {
    sheet.className = ''; sheet.replaceChildren(h('div.in', {}, h('div.top', { onpointerdown: drag }, h('h2', {}, title), h('button.x', { type: 'button', 'aria-label': 'Close', onclick: closeSheet }, icon('x'))), body));
    if (!sheet.open) { sheet.showModal(); sheet.focus(); } sheet.style.transform = ''; sheet.scrollTop = 0; nav();
  }
  // Pull a sheet down by its top to close it.
  function drag(e) {
    if (e.target.closest('button') || !e.isPrimary || matchMedia('(min-width: 900px)').matches) return; const y = e.clientY, top = e.currentTarget; let d = 0; try { top.setPointerCapture(e.pointerId); } catch (x) {}
    const move = m => { d = Math.max(0, m.clientY - y); sheet.style.transition = 'none'; sheet.style.transform = 'translateY(' + d + 'px)'; }, end = u => { top.removeEventListener('pointermove', move); top.removeEventListener('pointerup', end); top.removeEventListener('pointercancel', end); sheet.style.transition = ''; if (u.type === 'pointerup' && d > 90) closeSheet(); sheet.style.transform = ''; };
    top.addEventListener('pointermove', move); top.addEventListener('pointerup', end); top.addEventListener('pointercancel', end);
  }
  function closeSheet() { if (toastBox.parentNode === sheet) document.body.append(toastBox); if (sheet.open) sheet.close(); sheet.replaceChildren(); }
  sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(); });
  sheet.addEventListener('close', () => { if (toastBox.parentNode === sheet) document.body.append(toastBox); nav(); });
  // The keyboard pushes a sheet up instead of covering its buttons.
  if (window.visualViewport) { const fit = () => { const v = visualViewport, k = v.scale > 1.05 ? 0 : Math.max(0, Math.round(innerHeight - v.height - v.offsetTop)); root.style.setProperty('--kb', (k > 80 ? k : 0) + 'px'); }; visualViewport.addEventListener('resize', fit); visualViewport.addEventListener('scroll', fit); }

  const areaPicker = (value, pick) => { const all = D.AREAS.map(a => h('button', { type: 'button', class: 'a-' + a, 'aria-pressed': String(a === value), onclick: e => { press(all, e.currentTarget); pick(a); } }, h('div.art.ghost'), h('div.art.color'), AREA[a])); const box = h('div.areas', {}, all); box.set = a => press(all, all[D.AREAS.indexOf(a)]); return box; };
  const dayPicker = (value, pick) => { const v = new Set(value), order = [1, 2, 3, 4, 5, 6, 0]; const bs = order.map((d, i) => h('button', { type: 'button', 'aria-label': ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d], 'aria-pressed': String(v.has(d)), onclick: e => { v.has(d) ? v.delete(d) : v.add(d); e.currentTarget.setAttribute('aria-pressed', String(v.has(d))); pick([...v].sort()); } }, 'MTWTFSS'[i])); const box = h('div.days7', {}, bs); box.set = a => { v.clear(); a.forEach(d => v.add(d)); bs.forEach((b, i) => b.setAttribute('aria-pressed', String(v.has(order[i])))); }; return box; };

  // One sheet to add or change anything.
  function editor(task) {
    const k = sel, habit = task && task.hid && (P().habits || []).find(x => x.id === task.hid);
    const v = { text: '', area: 'mind', target: 0, unit: 'min', ...task, days: habit ? habit.days.slice() : [] }; if (!v.unit) v.unit = 'times';
    let chosen = !!task, idea = 0, asked = null, sized = false, paced = false; const ghost = !!(task && task.ghost), DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const what = h('input.name', { type: 'text', id: 'f-name', value: v.text, placeholder: 'Run 5 km every Monday', maxLength: 90, autocomplete: 'off', enterKeyHint: 'done', 'aria-label': 'What will you do?' });
    const tint = () => { sheet.className = 'a-' + v.area; }, areas = areaPicker(v.area, a => { v.area = a; chosen = true; tint(); ideas(); });
    const amount = h('input', { type: 'number', id: 'f-amount', inputMode: 'decimal', min: 0, step: 'any', placeholder: 'None', 'aria-label': 'How much', value: v.target ? num(v.target) : '' });
    amount.oninput = () => { sized = true; v.target = Math.max(0, +amount.value || 0); };
    const bump = s => { sized = true; const st = v.target >= 100 ? 10 : v.target >= 10 || (v.unit === 'min' && !v.target) ? 5 : 1; v.target = Math.max(0, Math.round((v.target + s * st) * 10) / 10); amount.value = v.target || ''; };
    const custom = h('input', { type: 'text', id: 'f-unit', placeholder: 'Your own unit', maxLength: 16, autocomplete: 'off', 'aria-label': 'Your own unit', value: UNITS.includes(v.unit) ? '' : v.unit }); custom.hidden = UNITS.includes(v.unit);
    const kinds = [...UNITS, 'Other'].map(u => chip(u, u === v.unit || (u === 'Other' && !UNITS.includes(v.unit)), e => { sized = true; press(kinds, e.currentTarget); custom.hidden = u !== 'Other'; if (u === 'Other') { v.unit = custom.value || 'times'; custom.focus(); } else v.unit = u; })); custom.oninput = () => { v.unit = custom.value.trim() || 'times'; };
    const heft = [['Let Rise decide', 0], ...R.WEIGHTS].map(([n, w]) => chip(n, w ? !!v.wm && R.weightName(v.w) === n : !v.wm, e => { press(heft, e.currentTarget); v.wm = !!w; if (w) v.w = w; else delete v.w; v.hefted = true; }));
    const week = dayPicker(v.days, d => { paced = true; v.days = d; every.setAttribute('aria-pressed', String(d.length === 7)); }), every = chip('Every day', v.days.length === 7, () => { paced = true; v.days = v.days.length === 7 ? [] : [0, 1, 2, 3, 4, 5, 6]; week.set(v.days); every.setAttribute('aria-pressed', String(v.days.length === 7)); });
    what.oninput = () => { if (!chosen) { const a = R.areaOf(what.value); if (a !== v.area) { v.area = a; areas.set(a); tint(); } } heard(); };
    // What you type fills in the rest in front of you, until you set something yourself.
    const note = h('p.soft', { role: 'status', hidden: true }), fresh = () => !task || what.value.trim() !== task.text;
    const heard = () => {
      const p = fresh() ? R.parseTask(what.value) : { days: [] }, say = [];
      if (!sized) { const from = p.target ? p : task || {}; v.target = from.target || 0; v.unit = from.unit || 'min'; amount.value = v.target ? num(v.target) : ''; const i = UNITS.indexOf(v.unit); press(kinds, kinds[i < 0 ? UNITS.length : i]); custom.hidden = i >= 0; custom.value = i < 0 ? v.unit : ''; if (p.target) say.push(num(p.target) + ' ' + units(p.target, p.unit)); }
      if (!paced) { v.days = p.days.length ? p.days : habit ? habit.days.slice() : []; week.set(v.days); every.setAttribute('aria-pressed', String(v.days.length === 7)); if (p.days.length) say.push(p.days.length === 7 ? 'every day' : 'every ' + p.days.map(d => DAY[d]).join(', ')); }
      note.hidden = !say.length; note.textContent = say.length ? 'Got it: ' + say.join(', ') + '.' : '';
    };
    const pull = () => {   // "Run 5 km every Monday" fills in the rest by itself
      if (!fresh()) { v.text = task.text; return v; } const p = R.parseTask(what.value); if (!p.text) return null; if (!chosen) v.area = p.area; v.text = p.target || p.days.length ? p.text : what.value.trim(); return v;
    };
    const save = again => {
      if (!pull()) { what.focus(); return toast('Give it a name first.'); }
      const item = { text: v.text, area: v.area, target: v.target, unit: v.target ? v.unit : '' }, t = today(); const off = !task && v.days.length && !v.days.includes(R.toDate(k).getDay()); if (v.hefted) Object.assign(item, v.wm ? { w: v.w, wm: true } : { w: 0, wm: false }); commit(item);
      if (again) { v.text = ''; v.target = 0; v.days = []; v.wm = v.hefted = sized = paced = false; note.hidden = true; press(heft, heft[0]); chosen = false; what.value = amount.value = ''; week.set([]); every.setAttribute('aria-pressed', 'false'); what.focus(); ring(0); toast('Added: ' + item.text); ideas(); }
      else { closeSheet(); const w = !task && k >= t && R.tooMuch(list(k), S.days, k); if (w) toast(w, [['It stays', null]]); else if (off) toast(item.text + ' is set for its days.'); }
      refresh();
    };
    const commit = item => {
      const habits = (P().habits || []).slice(); let hid = v.hid;
      if (v.days.length) {
        if (habit) { const i = habits.findIndex(x => x.id === hid); habits[i] = Object.assign({}, habits[i], item, { days: v.days }); }
        else { hid = 'h' + id(); habits.push(Object.assign({ id: hid, days: v.days, from: k }, item)); }
        S.saveProfile({ habits });
        for (const x in S.days) if (x > k) { const ts = S.days[x].tasks; if (ts.some(t => t.hid === hid)) S.saveDay(x, { tasks: ts.filter(t => t.hid !== hid || t.progress > 0 || v.days.includes(R.toDate(x).getDay())).map(t => t.hid === hid ? Object.assign({}, t, item) : t) }); }
      } else if (habit) { endHabit(hid, k, true); hid = undefined; }
      if (ghost || (!task && v.days.length && !v.days.includes(R.toDate(k).getDay()))) return;   // not one of its days
      edit(k, ts => {
        const i = task ? ts.findIndex(t => t.id === task.id) : ts.findIndex(t => hid && t.hid === hid);
        if (i >= 0) { const keep = ts[i]; ts[i] = Object.assign({}, keep, item, { hid }); if (keep.target && item.target && keep.target !== item.target) ts[i].progress = Math.min(1, (keep.progress || 0) * keep.target / item.target); }
        else ts.push(Object.assign({ id: id(), hid, progress: 0 }, item));
      });
    };
    const shelf = h('div.chips');
    const ideas = () => { if (task) return; const have = new Set(list(k).map(t => t.text)); const src = asked || (chosen ? D.IDEAS[v.area] : D.AREAS.map(a => D.IDEAS[a][idea % 6]).concat(D.AREAS.map(a => D.IDEAS[a][(idea + 1) % 6]))).map(text => ({ text }));
      shelf.replaceChildren(chip(AI.awake ? 'Ideas for me' : 'More', null, async e => { idea += 2; if (!AI.awake) return ideas(); const b = e.currentTarget; b.disabled = true; b.lastChild.textContent = 'Thinking…'; asked = await AI.suggest(k, [...have]); if (!asked) toast(AI.trouble || 'No answer just now. Here are others.'); if (shelf.isConnected) ideas(); }, 'spark'),
        ...src.filter(s => !have.has(R.parseTask(s.text).text)).map(s => chip(s.text, null, e => { const p = R.parseTask(s.text); edit(k, ts => { ts.push({ id: id(), text: p.text, area: s.area || D.AREAS.find(a => D.IDEAS[a].includes(s.text)) || p.area, target: p.target, unit: p.unit, progress: 0 }); }); e.currentTarget.remove(); ring(1); buzz(12); toast('Added: ' + p.text); refresh(); }, 'plus'))); };
    openSheet(task ? 'Change it' : k === today() ? 'What will you do?' : 'For ' + name(k, true), h('form', { onsubmit: e => { e.preventDefault(); save(); } }, what), note, areas,
      task ? null : h('div.group', {}, h('span.label', {}, 'Tap to add'), shelf),
      h('details.more', { open: !!task }, h('summary', {}, 'Amount, weight and repeat'), h('div.group', {}, h('span.label', {}, 'How much'), h('div.count', {}, h('button', { type: 'button', 'aria-label': 'Less', onclick: () => bump(-1) }, icon('minus')), amount, h('button', { type: 'button', 'aria-label': 'More', onclick: () => bump(1) }, icon('plus'))), h('div.chips.wrap', {}, kinds), custom),
      h('div.group', {}, h('span.label', {}, 'How heavy is it?' + (task && task.w && !task.wm ? ' Rise says ' + R.weightName(task.w).toLowerCase() + '.' : '')), h('div.chips.wrap', {}, heft)),
      h('div.group', {}, h('div.bar', {}, h('span.label', {}, 'Repeat on'), every), week)),
      task ? [h('div.stick', {}, btn('Save', () => save(), 'wide big gold'))]
        : h('div.stick', {}, h('div.two', {}, btn('Add another', () => save(true), 'plain'), btn('Add it', () => save(), 'gold', 'plus'))));
    tint(); ideas(); if (!task && matchMedia('(min-width: 900px)').matches) what.focus();
  }
  // Everything you can do with a task, one tap away.
  function manage(task) {
    const k = sel, here = () => list(k).some(t => t.id === task.id); if (!here()) return refresh(); const row = (ic, label, fn, cls) => h('button.row', { type: 'button', class: cls, onclick: fn }, icon(ic), h('b', {}, label));
    const next = R.addDays(k, 1), to = R.between(today(), next) === 1 ? 'tomorrow' : R.between(today(), next) === 0 ? 'today' : name(next, true), many = list(k).length > 1;
    const send = copy => { const t = list(k).find(x => x.id === task.id); if (!t) return closeSheet(); const was = [k, next].map(d => [d, JSON.stringify(full(d))]), item = { text: t.text, area: t.area, target: t.target, unit: t.unit, ...(t.wm ? { w: t.w, wm: true } : null) }; if (!copy) remove(k, t, true); edit(next, ts => { ts.push(Object.assign({ id: id(), progress: 0 }, item)); }); closeSheet(); refresh(); toast((copy ? 'Copied to ' : 'Moved to ') + to + '.', [['See it', () => visit(next)], ['Undo', () => { was.forEach(([d, j]) => { const x = JSON.parse(j); write(d, { tasks: x.tasks, skip: x.skip || [] }); }); refresh(); }]]); };
    const move = by => { edit(k, ts => { const i = ts.findIndex(t => t.id === task.id), j = i + by; if (i >= 0 && j >= 0 && j < ts.length) ts.splice(j, 0, ts.splice(i, 1)[0]); }); refresh(); buzz(8); const i = list(k).findIndex(t => t.id === task.id); up.disabled = i <= 0; down.disabled = i >= list(k).length - 1; };
    const up = btn('Move up', () => move(-1), 'sm plain', 'up'), down = btn('Move down', () => move(1), 'sm plain', 'down'), at = list(k).findIndex(t => t.id === task.id); up.disabled = at <= 0; down.disabled = at >= list(k).length - 1;
    openSheet(task.text, h('div.rows', {}, row('pen', 'Edit', () => { const t = list(k).find(x => x.id === task.id); if (t) editor(t); }), row('right', 'Move to ' + to, () => send(false)), row('copy', 'Copy to ' + to, () => send(true))), many ? h('div.two', {}, up, down) : null,
      task.hid ? [btn('Remove just this day', () => { closeSheet(); remove(k, task); }, 'wide plain', 'bin'), btn('Remove for good', () => { closeSheet(); remove(k, task, false, true); }, 'wide red', 'bin')] : btn('Remove', () => { closeSheet(); remove(k, task); }, 'wide red', 'bin'));
    sheet.className = 'a-' + task.area;
  }
  function endHabit(hid, from, quietly) {
    const y = R.addDays(from, -1); S.saveProfile({ habits: (P().habits || []).map(x => x.id === hid ? Object.assign({}, x, { until: y }) : x) });
    for (const x in S.days) if (x > from) { const ts = S.days[x].tasks; if (ts.some(t => t.hid === hid && !(t.progress > 0))) S.saveDay(x, { tasks: ts.filter(t => t.hid !== hid || t.progress > 0) }); }
    if (!quietly) refresh();
  }
  function remove(k, task, quietly, always) {
    const at = JSON.stringify(full(k)), prof = JSON.stringify(P().habits || []), later = Object.keys(S.days).filter(x => x > k && S.days[x].tasks.some(t => task.hid && t.hid === task.hid)).map(x => [x, JSON.stringify(S.days[x].tasks)]), el = cards.get(task.id);
    const act = () => { const f = focus(); if (f && f.id === task.id) { setFocus(null); awake(false); } write(k, { tasks: list(k).filter(t => t.id !== task.id), skip: task.hid ? [...new Set((day(k).skip || []).concat(task.hid))] : day(k).skip || [] }); if (always) endHabit(task.hid, k, true); refresh(); };
    if (quietly) return act(); act(); buzz(14);
    const undo = ['Undo', () => { const d = JSON.parse(at); S.saveProfile({ habits: JSON.parse(prof) }); write(k, { tasks: d.tasks, skip: d.skip || [] }); later.forEach(([x, ts]) => S.saveDay(x, { tasks: JSON.parse(ts) })); refresh(); }];
    toast(always ? task.text + ' won’t come back.' : 'Removed ' + task.text + (task.hid ? ' for this day.' : '.'), task.hid && !always ? [['For good', () => { endHabit(task.hid, k); toast(task.text + ' won’t come back.', [undo]); }], undo] : [undo], 9000);
  }

  // One task, graded by how much of it was really done: an amount, a tap, or plain words.
  function howItWent(task, hint) {
    const k = sel, t = list(k).find(x => x.id === task.id); if (!t || k > today()) return; const el = () => cards.get(t.id) && cards.get(t.id).querySelector('.tick'), unit = t.unit || 'times';
    let p = t.progress || 0, picked = false; const first = t.said || '';
    const big = h('strong'), word = h('span'), meter = h('div.grade', { role: 'status' }, big, word);
    const say = h('textarea', { id: 'f-said', rows: 2, maxLength: 300, placeholder: t.target ? 'Did ' + num(Math.max(1, Math.floor(t.target * .75))) + ', missed the rest' : 'Got halfway, then got tired', 'aria-label': 'Or say it in your words', value: first });
    const marks = [['None', 0], ['A little', .25], ['Half', .5], ['Most', .75], ['All', 1]], taps = marks.map(([n, v]) => chip(n, false, () => { picked = true; set(v); buzz(10); }));
    const much = t.target && h('input', { type: 'number', id: 'f-did', inputMode: 'decimal', min: 0, step: 'any', 'aria-label': 'How much you did', oninput: () => { picked = true; set((+much.value || 0) / t.target, true); } });
    const set = (v, typing) => { p = Math.max(0, Math.min(1, v)); big.textContent = Math.round(p * 100) + '%'; word.textContent = t.target ? num(p * t.target) + ' of ' + num(t.target) + ' ' + units(t.target, unit) : R.gradeName(p); meter.style.setProperty('--p', p); taps.forEach((b, i) => b.setAttribute('aria-pressed', String(Math.abs(marks[i][1] - p) < .001))); if (much && !typing) much.value = num(p * t.target); };
    const nudge = by => { picked = true; set((p * t.target + by * stepOf(t)) / t.target); buzz(8); };
    say.oninput = () => { const g = R.grade(say.value, t); if (g.sure) { picked = false; set(g.progress); } };   // words that say how much win; other words never undo a pick
    const save = btn('Save', async () => {
      const text = say.value.replace(/\s+/g, ' ').trim(), g = R.grade(text, t); let reply = '';
      if (text && text !== first && !picked && !g.sure) {
        save.disabled = true; save.lastChild.textContent = 'Reading…'; const a = AI.awake ? await AI.grade(text, t) : null;
        if (!save.isConnected || sel !== k) return; save.disabled = false; save.lastChild.textContent = 'Save';
        if (picked) { /* they chose while it was reading */ } else if (!a && p > 0) { /* keep what was there, with the new words */ } else if (!a) { picked = true; return toast(AI.trouble || 'I couldn’t tell how much from that. Tap how much you did.', null, 6000); } else { set(a.progress); reply = a.reply; }
      }
      const now = list(k).find(x => x.id === t.id); closeSheet(); if (!now) return refresh();
      edit(k, ts => { const x = ts.find(y => y.id === t.id); if (text) x.said = text; else delete x.said; x.told = true; });
      const paid = () => (climb().by[k] || { gain: 0 }).gain, was = paid(); setProgress(k, t.id, p, el(), true); const more = paid() - was, pc = Math.round(p * 100) + '%', won = more > 0 ? ' +' + more + ' Elo.' : '';
      if (reply) toast(pc + '.' + won + ' ' + reply, [['Change it', () => { if (sel === k) howItWent(t); }]], 9000); else if (p < 1) toast(p ? pc + ' counted.' + won : 'Honest. Tomorrow is another chance.');
    }, 'wide big gold');
    openSheet('How did it go?', h('p.about', {}, t.text), meter, much ? h('div.count', {}, h('button', { type: 'button', 'aria-label': 'Less', onclick: () => nudge(-1) }, icon('minus')), much, h('button', { type: 'button', 'aria-label': 'More', onclick: () => nudge(1) }, icon('plus'))) : null,
      h('div.five', {}, taps), h('div.group', {}, h('span.label', {}, 'Or say it in your words'), say), h('div.stick', {}, save));
    sheet.className = 'a-' + t.area; set(p);
  }

  // A few words about the day.
  function journal() {
    const k = sel, box = h('textarea', { id: 'f-journal', rows: 5, maxLength: 4000, placeholder: 'How was it?', 'aria-label': 'Journal', value: day(k).note != null ? day(k).note : (day(k).notes || []).join('\n') });
    openSheet('Journal, ' + name(k, true), box, btn('Save', () => { write(k, { note: box.value.trim(), notes: [] }); closeSheet(); refresh(); toast('Saved.'); }, 'wide big gold'));
  }

  /* ---------- Whole-screen moments ---------- */
  function enter(s) { toastBox.replaceChildren(); stage = s; draw(); }
  function show(...kids) { app.replaceChildren(h('section.stage.near', {}, kids)); }
  const leave = () => { stage = null; draw(); };
  const xBtn = () => h('div.top', {}, h('button.x', { type: 'button', 'aria-label': 'Go back', onclick: leave }, icon('x')));

  function prayView() {
    const v = verse(), box = h('div.chips.wrap'), pr = () => (P().prayers || []).filter(p => !p.answered);
    const line = h('input', { type: 'text', id: 'f-prayer', maxLength: 120, autocomplete: 'off', placeholder: 'Someone or something to pray for', 'aria-label': 'Add to your prayers' });
    const fillP = () => { box.replaceChildren(...pr().map(p => chip(p.text, false, e => { const b = e.currentTarget, on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); if (on) { ring(1); buzz(10); const put = f => () => { S.saveProfile({ prayers: f(P().prayers || []) }); fillP(); }; toast(p.text, [['Answered', put(a => a.map(x => x.id === p.id ? Object.assign({}, x, { answered: true }) : x))], ['Remove', put(a => a.filter(x => x.id !== p.id))]]); } }))); box.hidden = !pr().length; }; fillP();
    const clock = h('div.mins'), len = [1, 3, 5, 10]; let end = 0, timer;
    const bs = len.map(m => chip(m + ' min', false, e => { press(bs, e.currentTarget); end = Date.now() + m * 6e4; awake(true); clearInterval(timer); const b = e.currentTarget; const run = () => { if (!b.isConnected) return clearInterval(timer); const s = Math.max(0, Math.round((end - Date.now()) / 1000)); b.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); if (!s) { clearInterval(timer); b.textContent = 'Amen'; ring(2, true); buzz([20, 80, 20]); } }; run(); timer = setInterval(run, 500); })); clock.append(...bs);
    show(xBtn(), h('div.space'), h('h1', {}, 'Be still.'), h('p', { style: 'font:italic 500 21px/1.35 var(--serif)' }, v.text, h('br'), h('span', { style: 'font-style:normal;opacity:.8' }, v.ref)), clock, box,
      h('form', { onsubmit: e => { e.preventDefault(); const t = line.value.trim(); if (!t) return; S.saveProfile({ prayers: (P().prayers || []).concat({ id: id(), text: t }) }); line.value = ''; fillP(); } }, line), btn('Amen', e => amen(e.currentTarget), 'wide big gold', 'flame'));
  }

  // Something to read while you pray: a different verse each day, one of yours if you have any.
  const verse = () => R.verseFor(P().start, sel > today() ? today() : sel < P().start ? P().start : sel, mine().filter(v => !v.p && v.text.split(' ').length <= 60));
  async function closeDay() { write(sel, { closed: true, closedAt: Date.now() }); buzz([20, 60, 20]); if (place().rank > seen()) { stage = null; draw(); await sleep(1500); return rise(); } enter('done'); }
  // The day's reward, then straight to tomorrow.
  function doneView() {
    const c = climb(), d = c.by[sel] || { gain: 0, times: 1 }, w = Math.max(0, d.gain), n = h('div.clock', {}, '+0'), bar = eloBar(Object.assign({}, c, { into: 0 }), toNext(c)), now = sel === today();
    show(h('div.space'), h('h1', {}, good(sel) ? 'A good day.' : w ? 'It counts.' : 'Tomorrow is new.'), n, bar, receipt(c, sel), h('p', {}, d.bonus ? 'Seven more good days in a row. That’s 25 extra.' : now && d.good ? 'Your streak is ' + c.run + (c.run < 15 ? '. Tomorrow pays more.' : '. That’s the best pay there is.') : now && good(sel) ? 'Put in a little more tomorrow and your streak grows.' : good(sel) ? 'Another tile of your painting is yours.' : 'You told the truth about it. That is how you rise.'),
      now ? btn('Plan tomorrow', () => visit(R.addDays(today(), 1)), 'wide big gold', 'right') : btn('Back to today', () => visit(today()), 'wide big gold'), btn(now ? 'Rest' : 'See my month', () => now ? visit(today()) : go('days'), 'wide plain'));
    const at = Date.now(), run = () => { if (!n.isConnected) return; const p = calm.matches ? 1 : Math.min(1, (Date.now() - at) / 900); n.textContent = '+' + Math.round(w * p); if (p < 1) requestAnimationFrame(run); else if (w) gild(n, 20); }; setTimeout(() => { bar.style.setProperty('--p', c.into); run(); }, 250); ring(2, true);
    if (levelled(c)) setTimeout(() => cheer(c.level), 1300);
  }

  /* ---------- Focus timer: it survives closing the app ---------- */
  const FK = 'rise.focus'; let memo = null;
  const focus = () => { if (S.demo) return memo; try { return JSON.parse(localStorage.getItem(FK)); } catch (e) { return memo; } };
  const setFocus = f => { memo = f; if (!S.demo) try { f ? localStorage.setItem(FK, JSON.stringify(f)) : localStorage.removeItem(FK); } catch (e) {} };
  const left = f => f.paused != null ? f.paused : Math.max(0, f.end - Date.now());
  function startFocus(t) {
    if (sel > today()) return toast(name(sel) + ' has not come yet.'); const f0 = focus(); if (f0 && f0.id !== t.id) return toast(f0.text + ' is still running.', [['Go to it', () => enter('focus')]]);
    if (!f0) { const ms = t.target * 6e4 * (1 - (t.progress || 0)); setFocus({ id: t.id, k: sel, text: t.text, total: t.target * 6e4, end: Date.now() + ms }); } ring(0); enter('focus');
  }
  async function awake(on) { try { if (on && navigator.wakeLock) wakeLock = await navigator.wakeLock.request('screen'); else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; } } catch (e) {} }
  function focusView() {
    const f = focus(); if (!f) return leave(); sel = f.k; const clock = h('div.clock', { role: 'timer' }), pause = btn('', () => { const x = focus(); if (x.paused != null) { x.end = Date.now() + x.paused; x.paused = null; } else x.paused = left(x); setFocus(x); face(); }, 'plain');
    const face = () => { const x = focus(); if (!x) return; const s = Math.ceil(left(x) / 1000); clock.textContent = (s >= 3600 ? Math.floor(s / 3600) + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0') : Math.floor(s / 60)) + ':' + String(s % 60).padStart(2, '0'); pause.replaceChildren(icon(x.paused != null ? 'play' : 'pause'), x.paused != null ? 'Go on' : 'Pause'); };
    const stop = () => { const x = focus(), p = 1 - left(x) / x.total; setFocus(null); awake(false); stage = null; draw(); if (list(x.k).some(t => t.id === x.id)) setProgress(x.k, x.id, p, cards.get(x.id) && cards.get(x.id).querySelector('.tick')); };
    show(xBtn(), h('div.space'), h('h2', {}, f.text), clock, h('div.two', {}, pause, btn('5 more minutes', () => { const x = focus(); x.total += 3e5; x.paused != null ? x.paused += 3e5 : x.end += 3e5; setFocus(x); face(); }, 'plain', 'plus')), btn('Stop and keep what I did', stop, 'wide big gold', 'check')); face(); awake(true);
    clearInterval(tick); tick = setInterval(() => { if (stage !== 'focus') { clearInterval(tick); awake(false); return; } face(); light(); }, 500);
  }
  setInterval(() => { const f = focus(); if (!f || busy || f.paused != null || left(f) > 0) return; setFocus(null); awake(false); if (stage === 'focus') { stage = null; draw(); } if (list(f.k).some(t => t.id === f.id)) setProgress(f.k, f.id, 1, cards.get(f.id) && cards.get(f.id).querySelector('.tick')); ring(5, true); buzz([60, 80, 60, 80, 120]); toast(f.text + ' is done.'); }, 1000);

  /* ---------- Rising ---------- */
  async function rise() {
    if (busy || !started() || place().rank <= seen()) return;
    busy = true; closeSheet(); const next = D.RANKS[seen() + 1]; root.classList.add('full'); tabs.hidden = true; app.replaceChildren(); scrollTo(0, 0); toastBox.replaceChildren();
    L.set([0, 0, 0, 0], 0, 0, .9); await sleep(3600); wear(next); await L.show(next); await sleep(300); L.set([0, 0, 0, 0], 0, .8, 1); await sleep(1700); ring(0, true); buzz([30, 90, 30, 90, 80]);
    L.set([1, 0, 0, 0], 0, .85, 1.1); await sleep(1500); L.set([1, 1, 1, 1], .2, .85, 1.1); await sleep(1300); L.set([1, 1, 1, 1], 1, .85, .9);
    const go1 = btn('Rise', () => { busy = false; stage = null; draw(); rise(); }, 'wide big gold'); show(h('div.space'), h('h1', {}, next.name), h('p', { style: 'font-size:19px' }, next.line), h('p.soft', {}, next.painter + ', ' + next.work), go1, btn('Share this painting', e => share(e, D.RANKS.indexOf(next)), 'wide plain', 'send')); gild(go1, 40);
    S.saveProfile({ seen: seen() + 1, hung: null });
  }
  async function share(e, i) {
    const b = e.currentTarget, r = D.RANKS[i], file = 'rise-' + r.id + '.gif', was = b.lastChild.textContent; b.disabled = true; b.lastChild.textContent = 'One moment…';
    try {
      const blob = await (await fetch('gif/' + file)).blob(), f = new File([blob], file, { type: 'image/gif' });
      if (window.claude && claude.use) { if (!saver) saver = await claude.use('downloads'); if (!saver) throw 0; await saver.save({ filename: file, data: blob }); toast('Saved. Send it to someone.'); }
      else if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f], text: r.name + '. Rise.' });
      else { save(file, blob); toast('Saved. Send it to someone.'); }
    } catch (err) { if (!err || err.name !== 'AbortError') toast('It could not be shared here.'); }
    b.disabled = false; b.lastChild.textContent = was;
  }
  function save(filename, blob) { const u = URL.createObjectURL(blob), a = h('a', { href: u, download: filename }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); }
  async function hand(filename, text, type) {
    const blob = new Blob([text], { type }); if (window.claude && claude.use) { if (!saver) saver = await claude.use('downloads'); if (saver) { await saver.save({ filename, data: blob }); } else toast('Files cannot be saved here.'); return; }
    const f = new File([blob], filename, { type }); if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } } save(filename, blob);
  }

  /* ---------- Days ---------- */
  function daysView() {
    const t = today(), m = month || t.slice(0, 7), [y, mo] = m.split('-').map(Number), first = m + '-01', count = new Date(y, mo, 0).getDate(), lead = (R.toDate(first).getDay() + 6) % 7, rows = Math.ceil((lead + count) / 7), art = 'url(art/' + hung().id + '.jpg)';
    const shift = by => { const d = new Date(y, mo - 1 + by, 1, 12); month = R.dayKey(d, 0).slice(0, 7); draw(true); };
    // Lay the whole painting over the month without stretching it, then give each day its piece.
    const gh = rows * 1.12, sh = hung().shape, bw = Math.max(7, gh * sh), bh = bw / sh, at = (from, whole, seenPart, one, f) => ((from + (whole - seenPart) * hung().focus[f]) / (whole - one) * 100).toFixed(2);
    const cells = []; for (let i = 0; i < lead; i++) cells.push(h('span'));
    for (let i = 1; i <= count; i++) { const k = m + '-' + String(i).padStart(2, '0'), n = lead + i - 1, f = full(k), g = good(k); cells.push(h('button', { type: 'button', class: (k > t ? 'later' : g ? 'good' : f.prayed || R.share(f) ? 'some' : '') + (k === t ? ' now' : ''), 'aria-label': name(k) + (g ? ', a good day' : ''), onclick: () => visit(k) }, h('i', { style: `background-image:${art};background-size:${bw * 100}% ${bh / 1.12 * 100}%;background-position:${at(n % 7, bw, 7, 1, 0)}% ${at(Math.floor(n / 7) * 1.12, bh, gh, 1.12, 1)}%` }), h('span', {}, String(i)))); }
    const all = R.harvest(S.days, m + '-01', m + '-31', rule()), tile = (n, w, a) => h('div', { class: 'a-' + a }, h('b', {}, n), h('span', {}, w)), big = a => a.unit === 'min' && a.total >= 60 ? [num(a.total / 60), 'hours of work'] : [num(a.total), a.unit === 'min' ? 'minutes of work' : a.unit];
    const tiles = [all.prayers && tile(String(all.prayers), all.prayers === 1 ? 'day begun in prayer' : 'days begun in prayer', 'spirit'), all.done && tile(String(all.done), all.done === 1 ? 'promise kept' : 'promises kept', 'food'), ...all.amounts.slice(0, 6).map(a => tile(...big(a), a.area))].filter(Boolean);
    app.replaceChildren(h('section.board.page', {}, h('div.bar', {}, h('h1', {}, R.toDate(first).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })), h('div.btns', {}, h('button.x', { type: 'button', 'aria-label': 'Earlier month', onclick: () => shift(-1) }, icon('left')), h('button.x', { type: 'button', 'aria-label': 'Later month', onclick: () => shift(1) }, icon('right')))),
      h('p.soft', {}, 'Every good day paints a tile. Tap a day to open it.'), h('div.weekdays', { 'aria-hidden': 'true' }, ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => h('span', {}, d))), h('div.month', { style: '--lift:' + Math.min(1.7, hung().lift || 1.1) }, cells), h('h2', {}, 'What it has given you'), tiles.length ? h('div.yield', {}, tiles) : h('div.empty', {}, h('p', {}, 'Finish something and it adds up here.'), btn('Go to today', () => visit(t), 'gold'))));
  }

  /* ---------- Gallery ---------- */
  function galleryView() {
    const s = place(), at = seen(), next = D.RANKS[at + 1];
    const have = D.RANKS.slice(0, at + 1).map((r, i) => h('article.hang', { style: 'background-image:url(art/' + r.id + '.jpg);background-position:' + r.focus.map(f => f * 100 + '%').join(' ') }, h('h2', {}, r.name), h('p', {}, r.painter + ', ' + r.work), h('div.btns', {}, hung() === r ? btn('On your wall', null, 'sm gold', 'check', { disabled: true }) : btn('Put on my wall', () => { S.saveProfile({ hung: i }); draw(true); toast(r.name + ' is on your wall.'); }, 'sm', 'frame'), btn('Share', e => share(e, i), 'sm plain', 'send')))).reverse();
    let veil = null;
    if (next) {
      const c = climb(), lift = Math.max(4, Math.round(Math.min(1, s.good / next.need, c.level / next.level) * 34));
      veil = h('article.hang.veil', { style: `background-image:url(art/${next.id}.jpg);background-position:50% 100%;--lift:4%` }, h('div.cloth'), h('h2', {}, next.name), almost(next, c, s) ? h('p', {}, HOLD) : toward(next, c, s), h('div', {}, btn('Go earn it', () => visit(today()), 'sm gold')));
      setTimeout(() => veil.style.setProperty('--lift', lift + '%'), 60);
    }
    app.replaceChildren(h('section.board.page', {}, h('div.bar', {}, h('h1', {}, 'Your gallery'), h('button.x', { type: 'button', 'aria-label': 'Back to You', onclick: () => go('you') }, icon('left'))), veil, have));
  }

  /* ---------- Bible: verses, the daily quiz, notes ---------- */
  let shelfOn = 'read', hunt = '';
  const mine = () => B.all(S.days), shelves = () => [{ id: 'church', name: 'Church' }, { id: 'self', name: 'Thoughts' }].concat(P().pads || []);
  const notesAll = () => Object.keys(S.days).sort().reverse().flatMap(k => (S.days[k].pad || []).map(n => Object.assign({ day: k }, n))).sort((a, b) => (b.at || 0) - (a.at || 0));
  const SHELF = p => p ? 'passages' : 'memory verses';
  // One day is saved online as one piece, and there is a limit to its size.
  const onDay = (k, f, fn) => { const was = day(k)[f] || [], a = fn(was.slice()), size = x => new Blob([JSON.stringify(x)]).size; if (size(Object.assign({}, day(k), { [f]: a })) > 170000 && size(a) > size(was)) { toast('That is all one day can hold. Carry on tomorrow.', null, 6000); return false; } write(k, { [f]: a }); return true; };
  function keepVerse(v, p) {
    if (mine().some(x => x.ref === v.ref && !!x.p === !!p)) return toast(v.ref + ' is already in your ' + SHELF(p) + '.'); const n = Object.assign({ id: id(), ref: v.ref, text: v.text, at: Date.now() }, p ? { p: true } : null);
    if (!onDay(today(), 'verses', a => a.concat(n))) return; ring(2); buzz(14); toast('Saved: ' + v.ref, [['Undo', () => { dropVerse(n.id); if (!sheet.open) draw(true); }]], 4000); return true;
  }
  const dropVerse = i => { for (const k in S.days) if ((S.days[k].verses || []).some(v => v.id === i)) onDay(k, 'verses', a => a.filter(v => v.id !== i)); };
  function bibleView() {
    const base = ['read', 'verses', 'passages'].includes(shelfOn); if (!base && !shelves().some(s => s.id === shelfOn)) shelfOn = 'verses';
    const pick = x => { shelfOn = x; hunt = ''; draw(true); }, bar = h('div.chips.wrap.shelves', {}, chip('Read', shelfOn === 'read', () => pick('read')), chip('Passages', shelfOn === 'passages', () => pick('passages')), chip('Memory verses', shelfOn === 'verses', () => pick('verses')), shelves().map(s => chip(s.name, shelfOn === s.id, () => pick(s.id))), h('button.chip', { type: 'button', 'aria-label': 'Add a section for notes', onclick: shelfSheet }, icon('plus')));
    app.replaceChildren(h('section.board.page.bible', {}, h('h1', {}, shelfOn === 'read' ? 'The Bible' : shelfOn === 'verses' ? 'Memory verses' : shelfOn === 'passages' ? 'Passages' : shelfOn === 'church' ? 'Church notes' : shelfOn === 'self' ? 'Your thoughts' : shelves().find(s => s.id === shelfOn).name), bar, shelfOn === 'read' ? readPart() : shelfOn === 'verses' || shelfOn === 'passages' ? versesPart(shelfOn === 'passages') : notesPart(shelves().find(s => s.id === shelfOn))));
    B.warm();
  }
  /* The whole King James Bible: find a book, a verse or any words, then read. */
  let reading = null, seek = '';
  const openAt = r => { reading = { b: r.b, c: r.c, v: r.v || 0, to: r.to || 0 }; if (stage === 'read') draw(); else enter('read'); };
  const chaptersOf = b => B.SIZES[b] === 1 ? (sheet.open && closeSheet(), openAt({ b, c: 1 })) : openSheet(B.NAMES[b], h('p.about', {}, 'Choose a chapter.'), h('div.nums', {}, Array.from({ length: B.SIZES[b] }, (_, i) => h('button', { type: 'button', 'aria-label': 'Chapter ' + (i + 1), 'aria-current': reading && reading.b === b && reading.c === i + 1 ? 'true' : null, onclick: () => { closeSheet(); openAt({ b, c: i + 1 }); } }, String(i + 1)))));
  function readPart() {
    const last = P().reading, box = h('input.name', { type: 'text', id: 'f-seek', placeholder: 'John 3:16, or any words', maxLength: 100, autocomplete: 'off', spellcheck: false, enterKeyHint: 'search', 'aria-label': 'Find a book, a verse or any words', value: seek }), out = h('div.found', { 'aria-live': 'polite' }), books = h('div.shelf');
    const row = (b, i) => h('button', { type: 'button', onclick: () => chaptersOf(i) }, b), put = (t, from, to) => [h('h2', {}, t), h('div.booklist', {}, B.NAMES.slice(from, to).map((b, i) => row(b, from + i)))]; let turn = 0, wait;
    const hit = a => h('button.scripture', { type: 'button', onclick: () => openAt(a) }, h('b', {}, a.ref), h('span.words-of', {}, a.text.replace(/\n/g, ' ')));
    const look = async now => {
      seek = box.value; const t = ++turn, q = seek.trim(), low = q.toLowerCase(), gone = () => t !== turn || !box.isConnected; clearTimeout(wait); books.hidden = !!q; if (!q) return out.replaceChildren();
      const r = B.parse(q); if (r) { const a = await B.find(r, true); if (!gone()) out.replaceChildren(a.text ? hit(Object.assign({}, r, { ref: a.ref, text: a.text })) : h('p.soft', {}, a.say)); return; }
      const named = B.NAMES.map((b, i) => [b, i]).filter(([b]) => b.toLowerCase().includes(low)), list = named.length ? h('div.booklist', {}, named.map(([b, i]) => row(b, i))) : null, show = (...x) => out.replaceChildren(...[list, ...x].filter(Boolean));
      if (low.replace(/[^a-z]/g, '').length < 3) return show(); show(h('p.soft', {}, 'Searching…'));
      wait = setTimeout(async () => { let f; try { f = await B.search(q, 60, n => { if (!gone() && n > 1) show(h('p.soft', {}, n < 66 ? 'Opening the books, ' + n + ' of 66…' : 'Searching…')); }); } catch (e) { if (!gone()) show(h('p.soft', {}, 'I need a connection the first time you search.')); return; } if (gone()) return;
        show(h('p.soft', {}, !f.total ? 'No verse has those words.' : f.total === 1 ? '1 verse' : f.total.toLocaleString() + ' verses' + (f.total > f.hits.length ? '. Here are the first ' + f.hits.length + '.' : '')), ...f.hits.map(hit)); }, now ? 0 : 450);
    };
    box.oninput = () => look(); books.append(...put('Old Testament', 0, 39), ...put('New Testament', 39, 66)); if (seek) look(true);
    return [btn(last ? 'Carry on: ' + B.NAMES[last.b] + ' ' + last.c : 'Start with John 1', () => openAt(last || { b: 42, c: 1 }), 'wide big gold', 'book'), h('form.group', { onsubmit: e => { e.preventDefault(); box.blur(); look(true); } }, box), out, books];
  }
  // How the page looks is kept on this phone.
  const look = () => { try { return Object.assign({ size: 1, night: false }, JSON.parse(localStorage.getItem('rise.read'))); } catch (e) { return { size: 1, night: false }; } };
  const opened = {};
  function readView() {
    const r = reading; if (!r) return leave(); const title = B.NAMES[r.b] + ' ' + r.c, text = opened[r.b];
    const page = h('div.scroll'), tools = h('div.tools', { hidden: true }), l = look(), head = h('div.bar', {}, h('button.x', { type: 'button', 'aria-label': 'Close the Bible', onclick: leave }, icon('x')), h('button.where', { type: 'button', 'aria-label': title + '. Choose another chapter', onclick: () => chaptersOf(r.b) }, title, icon('open')), h('button.x.aa', { type: 'button', 'aria-label': 'How the page looks', onclick: face }, 'Aa'));
    const wear = () => { const s = app.firstChild, w = look(); s.classList.toggle('night', w.night); s.style.setProperty('--fs', [19, 22, 26, 31][w.size] + 'px'); };
    function face() {
      const set = x => { try { localStorage.setItem('rise.read', JSON.stringify(Object.assign(look(), x))); } catch (e) {} wear(); }, pair = (names, on, f) => { const bs = names.map((n, i) => chip(n, i === on, () => { press(bs, bs[i]); f(i); })); return h('div.chips.wrap', {}, bs); };
      openSheet('How it looks', h('span.label', {}, 'Letters'), pair(['Small', 'Medium', 'Large', 'Huge'], look().size, i => set({ size: i })), h('span.label', {}, 'Page'), pair(['Paper', 'Night'], look().night ? 1 : 0, i => set({ night: !!i })));
    }
    show(head, page, tools); app.firstChild.classList.add('reader'); app.firstChild.classList.remove('near'); wear();
    if (!text) {
      page.append(h('div.load', { role: 'progressbar', 'aria-label': 'Loading' }, h('i')));
      return B.load(r.b).then(t => { opened[r.b] = t; if (reading === r && page.isConnected) draw(true); }, () => { if (page.isConnected) page.replaceChildren(h('p', {}, 'I need a connection the first time you open this book.'), btn('Try again', () => draw(), 'wide big gold', 'repeat')); });
    }
    const ch = text[r.c - 1], was = P().reading; if (!was || was.b !== r.b || was.c !== r.c) S.saveProfile({ reading: { b: r.b, c: r.c } });
    const kept = mine().map(v => B.parse(v.ref)).filter(x => x && x.b === r.b && x.c === r.c); let a = 0, z = 0;
    const vs = ch.map((t, i) => { const n = i + 1, tap = () => { if (!a) a = z = n; else if (n >= a && n <= z) { if (a === z) a = z = 0; else a = z = n; } else { a = Math.min(a, n); z = Math.max(z, n); } mark(); }; return h('p.v', { role: 'button', tabIndex: 0, 'aria-pressed': 'false', class: kept.some(x => !x.v || (n >= x.v && n <= x.to)) ? 'saved' : '', onclick: tap, onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(); } } }, h('sup', {}, String(n)), t); });
    const picked = () => ({ b: r.b, c: r.c, v: a, to: z }), clear = () => { a = z = 0; mark(); };
    const keep = async p => { const x = await B.find(picked(), p); if (x.say) return toast(x.say); if (!keepVerse(x, p)) return; for (let i = a; i <= z; i++) vs[i - 1].classList.add('saved'); clear(); };
    const copy = async () => { const t = ch.slice(a - 1, z).join(' ') + '\n' + B.name(picked()) + ' (KJV)'; try { await navigator.clipboard.writeText(t); toast('Copied.'); clear(); } catch (e) { toast('It could not be copied here.'); } };
    const mark = () => { vs.forEach((e, i) => { const on = !!a && i + 1 >= a && i + 1 <= z; e.classList.toggle('on', on); e.setAttribute('aria-pressed', String(on)); }); tools.hidden = !a; if (a) toastBox.replaceChildren(); if (a) tools.replaceChildren(h('div.bar', {}, h('b', {}, B.name(picked())), h('button.x', { type: 'button', 'aria-label': 'Clear', onclick: clear }, icon('x'))), h('div.three', {}, btn('Memorise', () => keep(false), 'gold', 'plus'), btn('Passage', () => keep(true), '', 'book'), btn('Copy', copy, '', 'copy'))); };
    const turnTo = by => { const n = B.beside(r.b, r.c, by); return n ? btn(B.NAMES[n.b] + ' ' + n.c, () => openAt(n), by > 0 ? 'gold' : '', by > 0 ? 'right' : 'left') : null; };
    page.append(...vs, h('div.turn', {}, turnTo(-1), turnTo(1)));
    if (r.v) { const from = vs[r.v - 1]; r.v = 0; if (from) { for (let i = vs.indexOf(from); i < Math.max(vs.indexOf(from) + 1, Math.min(r.to, vs.length)); i++) vs[i].classList.add('found-it'); setTimeout(() => from.isConnected && scrollTo({ top: Math.max(0, from.getBoundingClientRect().top + scrollY - innerHeight * .28), behavior: 'auto' }), 30); } }
  }
  // Type "Psalm 23:4" and the words appear.
  function versesPart(p) {
    const vs = mine().filter(v => !!v.p === p).reverse(), any = mine().length, k = B.known(S.days), q = day(today()).quiz, run = B.streak(S.days, today()), many = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
    const box = h('input.name', { type: 'text', id: 'f-ref', placeholder: p ? 'Psalm 23 or Matthew 5:3-12' : 'Psalm 23:4', maxLength: 60, autocomplete: 'off', autocapitalize: 'words', spellcheck: false, enterKeyHint: 'done', 'aria-label': 'Chapter and verse' }), out = h('div.found', { 'aria-live': 'polite' }); let got = null, turn = 0;
    const look = async () => {
      const t = ++turn, text = box.value.trim(); got = null; const a = text ? await B.find(text, p) : null; if (t !== turn || !box.isConnected) return; got = a && a.text ? a : null;
      out.replaceChildren(...(!text ? [] : !a ? /\d/.test(text) ? [h('p.soft', {}, 'I don’t know that one. Try it like John 3:16.')] : [] : a.say ? [h('p.soft', {}, a.say)] : a.chapter ? [h('p.soft', {}, 'Tap the verse you want.'), h('div.chapter', {}, a.chapter.map((w, i) => h('button', { type: 'button', onclick: () => { box.value = a.ref + ':' + (i + 1); look(); out.scrollIntoView({ block: 'nearest' }); } }, h('b', {}, String(i + 1)), w)))]
        : [h('blockquote', {}, scripture(a), h('cite', {}, a.ref + ', KJV')), btn(p ? 'Save this passage' : 'Save this verse', save, 'wide big gold', 'plus')]));
    };
    const save = () => { if (got && keepVerse(got, p)) draw(true); };
    box.oninput = look; if (versesPart.draft) { box.value = versesPart.draft; versesPart.draft = ''; look(); }
    const card = v => h('button.scripture', { type: 'button', onclick: () => verseCard(v) }, h('span.bar', {}, h('b', {}, v.ref), p ? null : h('small', {}, B.level(k[v.id]))), h('span.words-of', {}, v.text.replace(/\n/g, ' ')), p ? null : h('i.dots', { 'aria-hidden': 'true' }, [1, 2, 3, 4, 5].map(i => h('i', { class: k[v.id] && k[v.id].box >= i ? 'on' : '' }))));
    return [any ? h('div.asker.quizcard', {}, h('h2', {}, q ? q.right === q.of ? 'All ' + q.of + ' right today.' : q.right + ' of ' + q.of + ' right today.' : 'Today’s quiz'), h('p', {}, run > 1 ? many(run, 'day') + ' in a row.' + (q ? '' : ' Keep it going.') : q ? 'Come back tomorrow for the next one.' : 'A few quick questions, from your memory verses and passages.'), q ? vs.length ? btn(p ? 'Practise my passages' : 'Practise my verses', () => startQuiz(p ? 'passages' : 'memory'), 'wide big gold', 'play') : null : btn('Start', () => startQuiz(), 'wide big gold', 'play'), !p && vs.length ? btn('Type them from memory', () => startQuiz('memory', true), 'wide', 'pen') : null) : null,
      h('form.group', { onsubmit: e => { e.preventDefault(); save(); } }, h('label.label', { for: 'f-ref' }, p ? 'Add a passage' : 'Add a verse'), box), out,
      vs.length ? [h('h2', {}, many(vs.length, p ? 'passage' : 'memory verse')), h('div.cards', {}, vs.map(card))] : [h('p.soft', {}, p ? 'Keep any piece of the Bible here, even a whole chapter. You don’t have to memorise it. Or tap one:' : 'Save a verse you want to know by heart. Or tap one:'), h('div.chips.wrap', {}, (p ? ['Psalm 23', 'Matthew 5:3-12', '1 Corinthians 13', 'Romans 8:31-39', 'Ephesians 6:10-18', 'John 15:1-17'] : ['John 3:16', 'Psalm 23:4', 'Philippians 4:13', 'Joshua 1:9', 'Proverbs 3:5-6', 'Romans 8:28']).map(x => chip(x.replace('-', '–'), null, () => { box.value = x; look(); })))]];
  }
  // A passage reads with its verse numbers.
  const scripture = v => { const l = v.text.split('\n'), from = (B.parse(v.ref) || {}).v || 1; return l.length < 2 ? v.text : h('div.lines', {}, l.map((t, i) => h('p', {}, h('sup', {}, String(from + i)), t))); };
  const shift = (v, p) => { const text = p ? v.text : v.text.replace(/\s+/g, ' '); return onDay(v.day, 'verses', a => a.map(x => x.id === v.id ? Object.assign({ id: v.id, ref: v.ref, text, at: v.at }, p ? { p: true } : null) : x)); };
  function verseCard(v) {
    const at = B.parse(v.ref), short = at && at.v && at.to - at.v < B.MAX, twin = mine().some(x => x.ref === v.ref && !!x.p !== !!v.p);
    openSheet(v.ref, h('blockquote', {}, scripture(v), h('cite', {}, 'King James Version')), btn('Quiz me on this', () => { closeSheet(); startQuiz(v.id); }, 'wide big gold', 'play'),
      v.p ? null : btn('Type it from memory', () => { closeSheet(); startQuiz(v.id, true); }, 'wide', 'pen'),
      twin || (v.p && !short) ? null : btn(v.p ? 'Move to memory verses' : 'Move to passages', async () => { let x = v; if (!v.p) { const a = await B.find(v.ref, true).catch(() => null); if (a && a.text) x = Object.assign({}, v, { text: a.text }); } const ok = shift(x, !v.p); closeSheet(); draw(true); if (ok) toast(v.ref + ' is now in your ' + SHELF(!v.p) + '.'); }, 'wide plain', 'right'),
      btn('Remove', () => { closeSheet(); dropVerse(v.id); draw(true); toast('Removed ' + v.ref, [['Undo', () => { onDay(v.day, 'verses', a => a.concat(Object.assign({ id: v.id, ref: v.ref, text: v.text, at: v.at }, v.p ? { p: true } : null))); draw(true); }]]); }, 'wide red', 'bin'));
  }

  // Five questions. What you miss comes round again, and sooner on later days.
  let test = null;
  function startQuiz(only, typed) { const qs = B.quiz(S.days, today(), only, Math.random, typed); if (!qs.length) return go('bible'); test = { qs, i: 0, n: qs.length, right: 0, by: {}, day: today(), count: !only && !day(today()).quiz, only, typed, marks: [] }; enter('quiz'); }
  function answered(q, ok) { if (q.again) return; if (ok) test.right++; else test.qs.push(Object.assign({}, q, { again: true, draft: '' })); test.by[q.v.id] = ok && test.by[q.v.id] !== 0 ? 1 : 0; }
  function quizView() {
    if (!test) return leave(); const q = test.qs[test.i], out = () => { test = null; leave(); };
    const top = h('div.bar', {}, h('button.glass', { type: 'button', 'aria-label': 'Leave the quiz', onclick: out }, icon('x')), h('div.pips', { role: 'img', 'aria-label': 'Question ' + Math.min(test.i + 1, test.qs.length) + ' of ' + test.qs.length }, test.qs.map((_, i) => h('i', { class: i < test.i ? 'on' : i === test.i ? 'now' : '' }))));
    if (!q) return quizEnd(out);
    const next = btn('Next', () => { test.i++; draw(); }, 'wide big gold', 'right'), foot = h('div.group'), done = (ok, word) => { foot.replaceChildren(h('p.verdict', { role: 'status' }, word || (ok ? 'Right.' : 'Not quite.' + (q.again ? '' : ' You’ll see it again.'))), next); foot.scrollIntoView({ block: 'end', behavior: calm.matches ? 'auto' : 'smooth' }); };
    const good = el => { ring(Math.min(test.i + 1, 7)); buzz(16); if (el) gild(el, 16); }, bad = el => { buzz([30, 40, 30]); if (el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); } };
    if (q.type === 'words') {
      const gaps = [], pads = h('div.words'); let i = 0, slips = 0;
      const text = h('p.verse.small', {}, q.words.map(w => { if (!w.hidden) return [w.w, ' ']; const g = h('span.gap', { 'aria-label': 'missing word' }, w.w); gaps.push(g); return [g, ' ']; }));
      const deal = () => {
        gaps.forEach((g, n) => g.classList.toggle('next', n === i)); if (i >= gaps.length) { pads.remove(); const ok = !slips; answered(q, ok); if (ok) good(text); return done(ok); }
        const want = B.bare(gaps[i].textContent), low = want.toLowerCase(), seen = new Set([low]), pool = gaps.slice(i + 1).map(g => g.textContent).concat(q.words.map(w => w.w).filter(w => B.bare(w).length > 2)).concat(['mercy', 'light', 'strength', 'heart', 'peace']).map(B.bare).filter(w => w && !seen.has(w.toLowerCase()) && seen.add(w.toLowerCase())).slice(0, 3);
        pads.replaceChildren(...[want, ...pool].map(w => [Math.random(), w]).sort((a, b) => a[0] - b[0]).map(([, w]) => btn(w, e => { const b = e.currentTarget; if (w === want) { gaps[i].classList.add('got'); gaps[i].removeAttribute('aria-label'); ring(Math.min(i, 7)); buzz(10); i++; deal(); } else { slips++; bad(b); b.disabled = true; } })));
      };
      show(top, h('h2', {}, 'Fill in ' + q.v.ref), text, pads, foot); app.firstChild.classList.add('study'); return deal();
    }
    if (q.type === 'type') {
      const box = h('textarea', { id: 'f-typed', rows: 6, maxLength: 4000, placeholder: 'Write it as you remember it', 'aria-label': 'Type out ' + q.v.ref, autocomplete: 'off', autocorrect: 'off', spellcheck: false, value: q.draft || '', oninput: () => { q.draft = box.value; face(); } });
      const check = btn('Check it', () => mark(box.value), 'wide big gold', 'check'), skip = btn('I don’t remember it', () => mark(''), 'wide plain'), body = h('div.group', {}, box, check, skip), face = () => { check.disabled = !/[a-z]/i.test(box.value); }; face();
      const mark = async typed => {
        const c = B.check(q.v.text, typed); let r = null; box.blur();
        if (typed && !c.exact && AI.awake) { box.readOnly = check.disabled = skip.disabled = true; check.lastChild.textContent = 'Grading…'; r = await AI.recite(q.v, typed, c); if (!body.isConnected || !test || test.qs[test.i] !== q) return; }
        const pc = r ? B.settle(c, r.percent) : c.percent, ok = pc >= B.PASS, meter = h('div.grade', { style: '--p:0' }, h('strong', {}, pc + '%'), h('span', {}, pc === 100 ? 'word for word' : 'accurate')), slips = c.words.some(w => w.is !== 'ok');
        if (!q.again) test.marks.push(pc); answered(q, ok);
        body.replaceChildren(...[typed ? meter : null, r ? pc < 100 && r.reply ? h('p.note', {}, r.reply) : null : typed && !c.exact ? h('p.soft', {}, AI.trouble || (AI.awake ? 'The AI didn’t answer, so I compared the words myself.' : 'Compared word by word.')) : null,
          h('p.verse.small.marked', {}, c.words.map(w => [w.is === 'ok' || !typed ? w.w : h('span.' + (w.is === 'miss' ? 'miss' : 'slip'), {}, w.w), ' '])), typed && slips ? h('p.soft', {}, 'Underlined: missing or not quite right.') : null, typed && !c.exact ? h('div.wrote', {}, h('b', {}, 'You wrote'), h('p', {}, typed.trim())) : null].filter(Boolean));
        setTimeout(() => meter.style.setProperty('--p', pc / 100), 60); if (ok) good(meter); else bad(typed ? meter : null);
        done(ok, !typed ? 'Read it slowly, out loud.' + (q.again ? '' : ' You’ll see it again.') : pc === 100 ? 'Perfect.' : ok ? 'That counts as right.' : 'Not yet. ' + B.PASS + '% counts as right.' + (q.again ? '' : ' You’ll see it again.')); scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' });
      };
      show(top, h('h2', {}, 'Type out ' + q.v.ref), body, foot); app.firstChild.classList.add('study'); return;
    }
    const opts = h('div.group.answers', {}, q.options.map(o => h('button.offer', { type: 'button', onclick: e => { const b = e.currentTarget, all = [...opts.children]; all.forEach((x, i) => { x.disabled = true; if (q.options[i].right) x.classList.add('right'); }); answered(q, o.right); if (o.right) good(b); else { b.classList.add('wrong'); bad(b); } done(o.right); } }, h('span', {}, o.label))));
    show(top, h('h2', {}, q.type === 'ref' ? 'Where is this from?' : q.v.p ? 'How does ' + q.v.ref + ' begin?' : 'What does ' + q.v.ref + ' say?'), q.type === 'ref' ? h('p.verse.small', {}, q.show) : null, opts, foot); app.firstChild.classList.add('study');
  }
  function quizEnd(out) {
    const was = B.known(S.days), first = test.count && !day(test.day).quiz; if (first) write(test.day, { quiz: { right: test.right, of: test.n, v: test.by, at: Date.now() } }); test.count = false;
    const now = B.known(S.days), run = B.streak(S.days, today()), all = test.right === test.n, mean = test.typed ? Math.round(test.marks.reduce((a, b) => a + b, 0) / test.marks.length) : 0, n = h('div.clock', {}, test.typed ? mean + '%' : test.right + ' of ' + test.n), moved = first ? mine().filter(v => !v.p && test.by[v.id] === 1 && B.level(now[v.id]) !== B.level(was[v.id])) : [];
    show(h('div.space'), h('h1', {}, test.typed ? mean === 100 ? 'Word for word.' : all ? 'Well kept.' : 'Keep at it.' : all ? 'Every one.' : test.right * 2 >= test.n ? 'Well kept.' : 'Keep at it.'), n, moved.length ? h('p', {}, moved.slice(0, 3).map(v => v.ref + ': ' + B.level(now[v.id]).toLowerCase()).join('. ') + '.') : h('p', {}, test.typed ? 'How accurate you were' + (test.n > 1 ? ', across ' + test.n + ' verses.' : ' the first time.') : all ? 'You know these well.' : 'The ones you missed come back sooner.'), run > 1 ? h('p', {}, run + ' days of quizzes in a row.') : null,
      btn('Done', out, 'wide big gold', 'check'), btn('Practise again', () => startQuiz(test.only, test.typed), 'wide plain', 'repeat')); ring(all ? 4 : 2, true); if (all) setTimeout(() => n.isConnected && gild(n, 26), 200);
  }

  function notesPart(s) {
    const a = notesAll().filter(n => n.kind === s.id), list = h('div.cards'), when = n => name(n.day, true);
    const paint = () => { const w = hunt.toLowerCase(), hit = a.filter(n => !w || [n.title, n.who, n.text].join(' ').toLowerCase().includes(w)); list.replaceChildren(...hit.map(n => h('button.scripture', { type: 'button', onclick: () => noteSheet(s, n) }, h('span.bar', {}, h('b', {}, n.title || (n.text || '').split('\n')[0] || 'Untitled'), h('small', {}, when(n))), n.title || (n.text || '').includes('\n') ? h('span.words-of', {}, n.title ? n.text : n.text.slice(n.text.indexOf('\n') + 1)) : null, n.who || (n.verses || []).length ? h('span.tags', {}, n.who ? h('span', {}, n.who) : null, (n.verses || []).slice(0, 4).map(v => h('span', {}, v.ref))) : null))); if (!hit.length && a.length) list.append(h('p.soft', {}, 'Nothing with those words.')); };
    paint(); const own = (P().pads || []).some(x => x.id === s.id);
    return [btn(s.id === 'church' ? 'New church note' : s.id === 'self' ? 'Write something' : 'New note', () => noteSheet(s), 'wide big gold', 'pen'),
      a.length > 4 ? h('input', { type: 'text', id: 'f-hunt', placeholder: 'Search these notes', 'aria-label': 'Search these notes', value: hunt, autocomplete: 'off', oninput: e => { hunt = e.target.value.trim(); paint(); } }) : null,
      a.length ? list : h('p.soft', {}, s.id === 'church' ? 'Write down what was preached. Mention a verse, like John 3:16, and its words appear.' : s.id === 'self' ? 'Anything on your mind. Only you see it, unless you ask the AI.' : 'Nothing here yet.'),
      own && !a.length ? btn('Remove this section', () => { S.saveProfile({ pads: (P().pads || []).filter(x => x.id !== s.id) }); shelfOn = 'verses'; draw(true); }, 'wide plain', 'bin') : null];
  }
  function shelfSheet() {
    const i = h('input.name', { type: 'text', id: 'f-shelf', maxLength: 24, placeholder: 'Dreams, Bible study…', 'aria-label': 'Name of the section', autocomplete: 'off', enterKeyHint: 'done' });
    const add = () => { const n = i.value.trim(); if (!n) return i.focus(); const at = shelves().find(s => s.name.toLowerCase() === n.toLowerCase()), s = at || { id: 's' + id(), name: n }; if (!at) S.saveProfile({ pads: (P().pads || []).concat(s) }); shelfOn = s.id; closeSheet(); draw(true); };
    openSheet('A new section', h('p', {}, 'Your own place for notes.'), h('form', { onsubmit: e => { e.preventDefault(); add(); } }, i), btn('Add it', add, 'wide big gold', 'plus'));
  }
  // Saves as you write, so nothing is lost if you close it mid-sentence.
  function noteSheet(s, old) {
    const k = old ? old.day : today(), nid = old ? old.id : id(), made = old ? old.at : Date.now(), church = s.id === 'church'; let found = old ? old.verses || [] : [], timer, turn = 0, gone = false, live = true, last = '';
    const title = h('input.name', { type: 'text', id: 'f-title', maxLength: 120, placeholder: church ? 'What was it about?' : 'Title, if you like', 'aria-label': 'Title', autocomplete: 'off', value: old ? old.title || '' : '' });
    const who = church ? h('input', { type: 'text', id: 'f-who', maxLength: 60, placeholder: 'Who preached?', 'aria-label': 'Who preached?', autocomplete: 'off', value: old ? old.who || '' : '' }) : null;
    const text = h('textarea.page-of', { id: 'f-note', maxLength: 20000, placeholder: church ? 'Write as you listen. Type John 3:16 and its words appear below.' : 'Let it out.', 'aria-label': 'Your note', value: old ? old.text || '' : '' }), state = h('p.soft', { role: 'status' }, old ? 'Saved.' : 'Saves as you write.'), box = h('div.group');
    const now = () => ({ id: nid, kind: s.id, title: title.value.trim(), who: who ? who.value.trim() : undefined, text: text.value.trimEnd(), verses: found, at: made });
    last = JSON.stringify(now());
    const put = () => { clearTimeout(timer); if (gone) return; const n = now(), j = JSON.stringify(n), empty = !n.title && !n.text && !n.who; if (j === last) return; const kept = onDay(k, 'pad', a => { const i = a.findIndex(x => x.id === nid); if (empty) return a.filter(x => x.id !== nid); if (i < 0) return a.concat(n); a[i] = n; return a; }); if (!kept) { state.textContent = 'Not saved. This day is full.'; return; } last = j; state.textContent = empty ? 'Saves as you write.' : 'Saved.'; };
    const show = () => box.replaceChildren(...(found.length ? [h('span.label', {}, 'Verses in this note')] : []), ...found.map(v => h('blockquote', {}, v.text, h('cite', {}, v.ref + ', KJV'), (at => at ? h('span.kept', {}, icon('check'), 'In your ' + SHELF(at.p)) : h('div.chips.wrap', {}, btn('Memorise', () => { keepVerse(v); show(); }, 'sm plain', 'plus'), btn('Passages', () => { keepVerse(v, true); show(); }, 'sm plain', 'plus')))(mine().find(x => x.ref === v.ref)))));
    const look = async () => { const t = ++turn, refs = B.scan(title.value + '\n' + text.value), got = (await Promise.all(refs.map(async r => { const a = await B.find(r).catch(() => null); return a && a.text ? { ref: a.ref, text: a.text } : found.find(f => f.ref === B.name(r)) || null; }))).filter(Boolean); if (t !== turn || !live) return; if (JSON.stringify(got) !== JSON.stringify(found)) { found = got; show(); put(); } };
    const typed = () => { clearTimeout(timer); timer = setTimeout(() => { put(); look(); }, 450); }; title.oninput = text.oninput = typed; if (who) who.oninput = typed;
    const hide = () => { if (document.hidden) put(); }; document.addEventListener('visibilitychange', hide); addEventListener('pagehide', put);
    sheet.addEventListener('close', () => { put(); live = false; document.removeEventListener('visibilitychange', hide); removeEventListener('pagehide', put); if (!stage && !busy && tab === 'bible') draw(true); }, { once: true });
    openSheet(church ? 'Church, ' + name(k, true) : s.name + ', ' + name(k, true), title, who, text, state, box, old ? btn('Delete this note', () => { const n = now(); gone = true; onDay(k, 'pad', a => a.filter(x => x.id !== nid)); closeSheet(); toast('Note deleted.', [['Undo', () => { onDay(k, 'pad', a => a.concat(n)); draw(true); }]], 9000); }, 'wide plain', 'bin') : null, h('div.stick', {}, btn('Done', () => { put(); closeSheet(); }, 'wide big gold', 'check')));
    show(); look(); if (!old) text.focus();
  }

  /* ---------- You ---------- */
  const shown = () => (P().habits || []).filter(x => !x.until || x.until >= today());
  const sw = (k, on, fn) => h('input.switch', { type: 'checkbox', id: 'sw-' + k, checked: on, onchange: e => fn(e.target.checked) });
  // Each of these opens from one row under You, and redraws itself after a change.
  const redo = fn => { draw(true); fn(); };
  function repeatSheet() {
    const habits = shown();
    openSheet('What repeats', habits.length ? habits.map(x => h('div.line', {}, h('button.chip', { type: 'button', style: 'flex:1', onclick: () => { const t = list(today()).find(y => y.hid === x.id); sel = today(); editor(t || Object.assign({}, x, { hid: x.id, id: x.id + '.' + sel, progress: 0, ghost: true })); } }, icon('repeat'), x.text + (x.target ? ', ' + num(x.target) + ' ' + x.unit : '')), h('button.x', { type: 'button', 'aria-label': 'Stop repeating ' + x.text, onclick: () => { const was = P().habits; endHabit(x.id, today()); edit(today(), ts => ts.filter(y => y.hid !== x.id || y.progress > 0)); redo(repeatSheet); toast(x.text + ' stopped.', [['Undo', () => { S.saveProfile({ habits: was }); redo(repeatSheet); }]]); } }, icon('bin')))) : h('p', {}, 'Nothing yet. Add a task and choose its days.'));
  }
  function knowSheet() {
    const mem = P().memory || [], nw = h('input', { type: 'text', placeholder: 'Something it should know', 'aria-label': 'Something it should know', maxLength: 160, autocomplete: 'off', id: 'new-memory' }), put = a => { S.saveProfile({ memory: a }); redo(knowSheet); };
    openSheet('What it knows about you', h('p', {}, 'It reads your days, tasks, journal, notes, verses and prayers by itself. Add anything else here.'),
      mem.map((m, i) => h('div.line', {}, h('input', { type: 'text', value: m, maxLength: 160, 'aria-label': 'Edit', onchange: e => { const a = mem.slice(), v = e.target.value.trim(); v ? a[i] = v : a.splice(i, 1); put(a); } }), h('button.x', { type: 'button', 'aria-label': 'Remove', onclick: () => put(mem.filter((_, j) => j !== i)) }, icon('bin')))),
      h('form.line', { onsubmit: e => { e.preventDefault(); if (nw.value.trim()) put(mem.concat(nw.value.trim())); } }, nw, h('button.x', { type: 'submit', 'aria-label': 'Add' }, icon('plus'))),
      h('label.line', {}, 'Use AI', sw('ai', P().ai !== false, v => { S.saveProfile({ ai: v }); draw(true); })), h('label.line', {}, 'Offer to remember new things', sw('mem', P().remember !== false, v => S.saveProfile({ remember: v }))), h('p.soft', {}, SENDS));
  }
  function dataSheet() {
    const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async e => { const f = e.target.files[0]; if (!f) return; const text = await f.text(); openSheet('Restore this backup?', h('p', {}, 'It replaces everything here now.'), btn('Restore it', () => { try { S.restore(text); closeSheet(); go('today'); toast('Everything is back.'); } catch (x) { closeSheet(); toast('That is not a Rise backup.'); } }, 'wide big gold'), btn('Keep what I have', closeSheet, 'wide plain')); } });
    openSheet('Your data', btn('Save a backup', () => hand('rise-backup-' + today() + '.json', S.backup(), 'application/json'), 'wide plain', 'send'), btn('Restore a backup', () => file.click(), 'wide plain', 'copy'), file, S.demo ? null : btn('See a sample life', () => { closeSheet(); sample(); go('today'); }, 'wide plain', 'spark'),
      btn('Erase everything', () => openSheet('Erase everything?', h('p', {}, 'Every day, task, prayer, verse, note and painting. This cannot be undone. Save a backup first if you are not sure.'), btn('Keep it all', closeSheet, 'wide big gold'), btn('Erase it', () => { closeSheet(); setFocus(null); S.reset(); go('today'); }, 'wide red', 'bin')), 'wide red', 'bin'));
  }
  const STARTERS = ['Am I on the right path?', 'Where am I slipping?', 'What should I change this week?'];
  const askBox = (label, send) => { const t = h('textarea', { id: 'ask', rows: 1, maxLength: 2000, placeholder: label, 'aria-label': label, enterKeyHint: 'send', oninput: () => grow(), onkeydown: e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); go1(); } } }), grow = () => { t.style.height = 'auto'; t.style.height = Math.min(160, t.scrollHeight) + 'px'; }, go1 = () => { const v = t.value.trim(); if (v && send(v) !== false) { t.value = ''; grow(); } }; return h('form.askbox', { onsubmit: e => { e.preventDefault(); go1(); } }, t, h('button.x', { type: 'submit', 'aria-label': 'Ask' }, icon('up'))); };
  function youView() {
    const lv = climb(), mem = (P().memory || []).length, n = shown().length, many = (n, w) => n + ' ' + w + (n === 1 ? '' : 's'), chat = P().chat || [];
    const row = (ic, title, sub, fn) => h('button.row', { type: 'button', onclick: fn }, icon(ic), h('span', {}, h('b', {}, title), h('small', {}, sub)), icon('right'));
    app.replaceChildren(h('section.board.page.you', {}, h('h1', {}, seen() ? 'You are ' + D.RANKS[seen()].name + '.' : 'You are the Prodigal, on the way home.'), eloBar(lv, toNext(lv)),
      S.demo ? btn('Leave the sample', () => { S.leaveSample(); memo = null; sel = today(); go('today'); }, 'wide gold') : offerInstall() ? h('div.bar', {}, btn('Put Rise on my phone', install, 'big gold', 'down', { style: 'flex:1' }), h('button.x', { type: 'button', 'aria-label': 'I already have it', onclick: () => { have('no'); draw(true); } }, icon('x'))) : null,
      h('div.asker', {}, h('h2', {}, 'Ask me anything.'), h('p', {}, 'I’ve read every day, note, verse and prayer you’ve put here.'), askBox('What’s on your mind?', v => { enter('ask'); send(v); }), h('div.starters', {}, STARTERS.map(q => h('button', { type: 'button', onclick: () => { enter('ask'); send(q); } }, q, icon('right')))), chat.length ? btn('Open our conversation', () => enter('ask'), 'wide gold') : null),
      h('div.rows', {}, row('frame', 'Your gallery', many(seen() + 1, 'painting') + ' unveiled', () => go('gallery')), row('repeat', 'What repeats', n ? many(n, 'task') : 'Nothing yet', repeatSheet), row('spark', 'What it knows about you', P().ai === false ? 'AI is off' : mem ? many(mem, 'thing') + ' remembered' : 'Your days, and what you add', knowSheet),
        S.account.on && !S.demo ? row('me', 'Account', h('span', { id: 'acct' }, acct()), accountSheet) : null, row('copy', 'Your data', 'Backup, restore, erase', dataSheet)), window.claude ? h('claude-share') : null));
  }

  /* ---------- Ask ---------- */
  const SENDS = window.claude ? 'When you ask, Claude reads your days, tasks, journal, notes, saved verses, prayers and what it remembers.' : 'When you ask, your days, tasks, journal, notes, saved verses, prayers and what it remembers are sent to Meta’s AI to answer you. Meta says it doesn’t train on them.';
  let thinking = false, stuck = '';
  const chatNow = () => P().chat || [], keepChat = c => S.saveProfile({ chat: c.slice(-40) });
  function send(text) {
    if (thinking) return false;
    if (text) keepChat(chatNow().concat({ me: true, text, at: Date.now() })); stuck = ''; thinking = true; paintChat(); const who = S.account.email, day0 = today();
    AI.ask(chatNow(), day0).then(a => {
      thinking = false; if (who !== S.account.email || !started()) return;
      if (a) { keepChat(chatNow().concat(Object.assign({ at: Date.now() }, a))); buzz(10); } else stuck = P().ai === false ? 'off' : S.demo ? 'This is a sample life. Ask from your own account.' : AI.trouble || (navigator.onLine ? 'I couldn’t think of an answer just now.' : 'You’re offline. Ask again when you’re connected.');
      if (stage === 'ask') paintChat(); else if (a) toast('Your answer is ready.', [['Read it', () => enter('ask')]]);
    });
  }
  let talkBox = null;
  function paintChat() {
    if (!talkBox || !talkBox.isConnected) return; const c = chatNow();
    const used = (i, k) => { const a = chatNow().slice(); a[i] = Object.assign({}, a[i], k); keepChat(a); };
    talkBox.replaceChildren(...(c.length ? [] : [h('div.hello', {}, h('h1', {}, 'What’s on your mind?'), h('p', {}, 'Your days, your faith, a decision, anything.'), h('div.starters', {}, STARTERS.concat('What do you notice about me?').map(q => h('button', { type: 'button', onclick: () => send(q) }, q, icon('right')))))]),
      ...c.map((m, i) => m.me ? h('div.said', {}, m.text) : h('div.told', {}, m.text.split(/\n+/).filter(Boolean).map(t => h('p', {}, t)),
        (m.tasks || []).map((t, j) => h('button.offer', { type: 'button', disabled: (m.added || []).includes(j), onclick: () => { const was = sel; sel = today(); const ok = quick(t); sel = was; if (ok === false) return; used(i, { added: (chatNow()[i].added || []).concat(j) }); ring(1); buzz(10); paintChat(); toast('Added to today.'); } }, icon((m.added || []).includes(j) ? 'check' : 'plus'), h('span', {}, t))),
        m.remember && !m.kept ? h('button.offer', { type: 'button', onclick: () => { S.saveProfile({ memory: (P().memory || []).concat(m.remember) }); used(i, { kept: true }); paintChat(); toast('Remembered.'); } }, icon('spark'), h('span', {}, 'Remember: ' + m.remember)) : null)),
      ...(thinking ? [h('div.told.wait', { role: 'status', 'aria-label': 'Thinking' }, h('i'), h('i'), h('i'))] : []),
      ...(stuck === 'off' ? [h('div.told', {}, h('p', {}, 'AI is off.'), btn('Turn it on', () => { S.saveProfile({ ai: true }); send(); }, 'gold'))] : stuck ? [h('div.told', {}, h('p', {}, stuck), S.demo ? null : btn('Ask again', () => send(), 'gold'))] : []),
      ...(c.length < 3 ? [h('p.soft.sends', {}, SENDS)] : []));
    requestAnimationFrame(() => { const l = talkBox.querySelectorAll('.said'), last = l[l.length - 1]; if (last) scrollTo({ top: last.offsetTop - 90, behavior: calm.matches ? 'auto' : 'smooth' }); });
  }
  function askView() {
    talkBox = h('div.talk', { 'aria-live': 'polite' });
    app.replaceChildren(h('section.chat', {}, h('div.chatbar', {}, h('button.x', { type: 'button', 'aria-label': 'Go back', onclick: leave }, icon('left')), h('b', {}, 'Ask'), h('button.x', { type: 'button', 'aria-label': 'Start a new conversation', onclick: () => { if (thinking || !chatNow().length) return; const was = chatNow(); keepChat([]); stuck = ''; paintChat(); toast('New conversation.', [['Undo', () => { keepChat(was); paintChat(); }]]); } }, icon('bin'))), talkBox, askBox('Ask anything', send)));
    paintChat();
  }

  const standalone = () => ['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay'].some(m => matchMedia('(display-mode: ' + m + ')').matches) || navigator.standalone === true;
  // Offer to install only where it is possible and not already done.
  const OWN = 'rise.app', own = () => { try { return localStorage.getItem(OWN); } catch (e) { return null; } }, have = (how = 'in') => { try { localStorage.setItem(OWN, how); } catch (e) {} installer = null; }, owned = () => !!own();
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const offerInstall = () => !window.claude && !standalone() && !owned() && !!(installer || apple);
  if (new URLSearchParams(location.search).has('app') || standalone()) have();   // opened from its icon
  if (navigator.getInstalledRelatedApps) navigator.getInstalledRelatedApps().then(a => { if (a.length) { have(); if (tab === 'you' && !stage) refresh(); } }).catch(() => {});
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); installer = e;
    // The browser only offers this when Rise is not installed, so it must have been removed since.
    try { if (own() === 'in' && !standalone()) localStorage.removeItem(OWN); } catch (x) {}
    if (tab === 'you' && !stage && !typing()) refresh(); });
  addEventListener('appinstalled', () => { have(); toast('Rise is on your phone.'); if (tab === 'you' && !stage) refresh(); });
  async function install() {
    if (installer) { installer.prompt(); await installer.userChoice.catch(() => {}); installer = null; return; }
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
    openSheet('Put Rise on your phone', h('p', { style: 'font-size:19px' }, ios ? 'In Safari, tap the Share button, then Add to Home Screen, then Add.' : 'Open your browser’s menu and tap Install app, or Add to Home screen.'), btn('Got it', closeSheet, 'wide big gold'));
  }

  /* ---------- First visit ---------- */
  /* ---------- The account ---------- */
  const WHY = { invalid_credentials: 'That email and password don’t match.', user_already_exists: 'You already have an account. Log in instead.', email_exists: 'You already have an account. Log in instead.', otp_expired: 'That link has expired. Ask for a new one.', email_not_confirmed: 'Open the link in your email first, then log in.', weak_password: 'Choose a stronger password.', email_address_invalid: 'Check your email address.', validation_failed: 'Check your email address.', same_password: 'That is already your password.', over_request_rate_limit: 'Too many tries. Wait a minute.', over_email_send_rate_limit: 'Too many emails sent. Try again in an hour.', email_address_not_authorized: 'Rise can’t send email to that address yet.', signup_disabled: 'New accounts are closed for now.' };
  const why = e => !navigator.onLine || /fetch|network/i.test(e.message || '') ? 'No connection. Try again when you’re online.' : WHY[e.code] || 'That didn’t work. Try again.';
  // A form that says what went wrong, and cannot be sent twice.
  function ask(label, fields, fn) {
    const err = h('p.err', { role: 'alert', hidden: true }), go = h('button.btn.wide.big.gold', { type: 'submit' }, label);
    return h('form.group', { onsubmit: async e => { e.preventDefault(); if (go.disabled) return; err.hidden = true; go.disabled = true; go.textContent = 'One moment'; try { await fn(); } catch (x) { err.textContent = x.say || why(x); err.hidden = false; } go.disabled = false; go.textContent = label; } }, fields, err, go);
  }
  const secret = (label, fresh) => { const i = h('input', { type: 'password', id: 'password', name: 'password', placeholder: label, 'aria-label': label, autocomplete: fresh ? 'new-password' : 'current-password', required: true, minLength: fresh ? 8 : null, maxLength: 72 }), eye = chip('Show', null, () => { const on = i.type === 'password'; i.type = on ? 'text' : 'password'; eye.textContent = on ? 'Hide' : 'Show'; }); return { i, row: h('div.bar', {}, i, eye) }; };
  function accountView(join) {
    const mail = h('input', { type: 'email', id: 'email', name: 'email', placeholder: 'Email', 'aria-label': 'Email', autocomplete: 'username', inputMode: 'email', required: true, maxLength: 254, value: accountView.mail || '' }), pw = secret(join ? 'Password, 8+ characters' : 'Password', join);
    const swap = to => { accountView.mail = mail.value; enter(to); };
    show(h('div.bar', {}, h('button.glass', { type: 'button', 'aria-label': 'Back', onclick: () => enter(null) }, icon('left'))), h('div.space'), h('h1', {}, join ? 'Begin.' : 'Welcome back.'),
      S.profile && S.profile.start && !S.account.email ? h('p', {}, 'The days on this phone will be kept in your account.') : null,
      ask(join ? 'Create account' : 'Log in', [mail, pw.row], async () => {
        const address = mail.value.trim(); if (!await S.account[join ? 'join' : 'enter'](address, pw.i.value)) { accountView.mail = address; enter('login'); toast('Open the link we emailed you, then log in.', [['Send again', () => S.account.again(address).then(() => toast('Sent again.'), x => toast(why(x)))], ['Got it']], 20000); return; }
        accountView.mail = ''; mend(); ring(2, true); buzz([15, 50, 30]); stage = started() || !S.account.arrived ? null : 'choose'; go2(stage);
      }),
      join ? h('p.soft', {}, 'Your days and prayers are kept online in your account. Other people can’t see them. Whoever runs Rise could.') : btn('Forgot password?', () => { accountView.mail = mail.value; enter('forgot'); }, 'wide plain'),
      btn(join ? 'I have an account' : 'Create an account', () => swap(join ? 'login' : 'join'), 'wide plain'));
  }
  function forgotView() {
    const mail = h('input', { type: 'email', id: 'email', name: 'email', placeholder: 'Email', 'aria-label': 'Email', autocomplete: 'username', inputMode: 'email', required: true, maxLength: 254, value: accountView.mail || '' });
    show(h('div.bar', {}, h('button.glass', { type: 'button', 'aria-label': 'Back', onclick: () => enter('login') }, icon('left'))), h('div.space'), h('h1', {}, 'It happens.'), h('p', {}, 'We’ll email you a link to choose a new password.'),
      ask('Send the link', [mail], async () => { accountView.mail = mail.value.trim(); await S.account.forgot(accountView.mail); show(h('div.space'), h('h1', {}, 'Check your email.'), h('p', {}, 'If ' + accountView.mail + ' has an account, a link is on its way. Open it, choose a new password, then come back and log in.'), btn('Back to log in', () => enter('login'), 'wide big gold'), btn('Send it again', () => enter('forgot'), 'wide plain')); }));
  }
  const go2 = s => { tab = 'today'; sel = today(); stage = s; draw(); rise(); };
  function newPassword() { const pw = secret('New password, 8+ characters', true); openSheet('Choose a new password', ask('Save it', [pw.row], async () => { await S.account.password(pw.i.value); closeSheet(); toast('Password changed. Use it wherever you log in.'); })); }
  const saved = () => { const n = S.account.waiting; return !n ? 'Everything is saved online.' : navigator.onLine && !S.account.trouble ? 'Saving…' : 'Saved on this phone. It goes online when you’re connected.'; };
  const gone = () => { closeSheet(); setFocus(null); badge(); stage = null; tab = 'today'; draw(); };
  async function logOut() {
    if (S.account.waiting) await S.account.sync();
    if (S.account.waiting) return openSheet('Some changes aren’t online yet', h('p', {}, 'If you log out now, they are lost. Connect to the internet first to keep them.'), btn('Stay logged in', closeSheet, 'wide big gold'), btn('Log out and lose them', async () => { await unpush(); await S.account.leave(); gone(); }, 'wide red'));
    await unpush(); await S.account.leave(); gone();
  }
  // Nudges are gone. A phone that still has them on is quietly signed off.
  async function unpush() { try { const g = await navigator.serviceWorker.getRegistration(), s = g && await g.pushManager.getSubscription(); if (s) { await S.account.rpc('drop_push', { p_endpoint: s.endpoint }).catch(() => {}); await s.unsubscribe(); } } catch (e) {} }
  const leaveForGood = () => openSheet('Delete your account?', h('p', {}, 'Your account and every day, task and prayer in it, on every phone. This cannot be undone.'), btn('Keep it', closeSheet, 'wide big gold'), btn('Delete it', async e => { const b = e.currentTarget; b.disabled = true; try { await S.account.remove(); gone(); toast('Your account is deleted.'); } catch (x) { b.disabled = false; toast(why(x)); } }, 'wide red', 'bin'));
  const acct = () => S.account.waiting && (!navigator.onLine || S.account.trouble) ? 'Saved on this phone, not online yet' : S.account.email;
  const accountSheet = () => openSheet('Account', h('p', { style: 'overflow-wrap:anywhere;font-weight:700' }, S.account.email), h('p.soft', { id: 'saved' }, saved()), btn('Change password', newPassword, 'wide plain'), btn('Log out', logOut, 'wide plain'), btn('Delete my account', leaveForGood, 'wide plain', 'bin'));
  // There was once a verse of your own to close the day with. It lives on among the memory verses.
  function keepOwn() {
    const v = P().ownVerse; if (!v || !started() || S.demo) return; const ref = v.ref || 'Your verse';
    if (v.text && !mine().some(x => x.ref === ref || x.text === v.text) && !onDay(today(), 'verses', a => a.concat({ id: id(), ref, text: v.text, at: Date.now() }))) return; S.saveProfile({ ownVerse: null });
  }
  S.account.listen(what => {
    if (what === 'sync' && S.account.arrived && !S.account.trouble) keepOwn();
    if (what === 'full') return toast('This phone is out of space. Free some up so Rise can keep saving.', null, 9000);
    const line = $('saved'), at = $('acct'); if (line) line.textContent = saved(); if (at) at.textContent = acct();
    if (what === 'in') { mend(); if (!busy) go2(null); } else if (what === 'left') { if (!busy) { closeSheet(); stage = null; draw(); } } else if (what === 'out') { closeSheet(); stage = null; draw(); toast('Please log in again.'); } else if (what === 'recovery') newPassword();
    else if (what === 'sync' && hop()) return; else if (what === 'sync' && !busy && !stage && (!started() || app.querySelector('.waiting'))) draw(true);
  });

  function welcome() {
    if (old && S.locked) return show(h('div.space'), h('h1', {}, 'Rise has moved.'), h('p', {}, 'The days on this phone aren’t in an account yet. Create one or log in, and they’ll come with you.'), btn('Create account', () => enter('join'), 'wide big gold'), btn('Log in', () => enter('login'), 'wide plain'), btn('Leave them and go', () => location.replace(HOME), 'wide sm plain'));
    // Only offers something to press when there is something to fix.
    if (!S.locked && !S.account.arrived) return S.account.trouble
      ? show(h('div.space.waiting'), h('h1', {}, 'Your days are safe.'), h('p', {}, 'Rise can’t reach them right now. Check your connection.'), btn('Try again', e => { const b = e.currentTarget; b.disabled = true; b.textContent = 'Looking…'; S.account.sync(); }, 'wide big gold'), btn('Use another account', logOut, 'wide sm plain'))
      : show(h('div.space.waiting'), h('h1', {}, 'Bringing your days back.'), h('div.load', { role: 'progressbar', 'aria-label': 'Loading' }, h('i')));
    show(h('div.space'), h('h1', { style: 'font-size:clamp(84px,26vw,130px);line-height:.8' }, 'Rise'), h('p', { style: 'font-size:20px' }, 'Pray. Keep your word. Watch the painting come alive.'), S.locked ? [btn('Create account', () => enter('join'), 'wide big gold'), btn('Log in', () => enter('login'), 'wide plain')] : btn('Start', () => enter('choose'), 'wide big gold'), btn('Look around first', () => { sample(); go('today'); }, 'wide plain'));
  }
  function chooseView() {
    const on = new Set(), begin = btn('Pick at least one', () => {
      const t = R.dayKey(new Date()), habits = [...on].map(s => { const p = R.parseTask(s); return { id: 'h' + id(), text: p.text, area: D.AREAS.find(a => D.IDEAS[a].includes(s)), target: p.target, unit: p.unit, days: [0, 1, 2, 3, 4, 5, 6], from: t }; });
      S.saveProfile({ v: 2, createdAt: Date.now(), start: t, seen: 0, habits, goals: {}, memory: [], prayers: [], remember: true }); ring(2, true); buzz([15, 50, 30]); stage = null; go('today');
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    }, 'wide big gold'); begin.disabled = true;
    const it = D.AREAS.flatMap(a => D.IDEAS[a].slice(0, 3)).map(s => { const a = D.AREAS.find(x => D.IDEAS[x].includes(s)), c = h('button.card', { type: 'button', class: 'a-' + a, 'aria-pressed': 'false', style: '--p:0', onclick: () => { on.has(s) ? on.delete(s) : on.add(s); const y = on.has(s); c.classList.toggle('done', y); c.setAttribute('aria-pressed', String(y)); if (y) { ring(Math.min(on.size - 1, 7)); buzz(12); } begin.disabled = !on.size; begin.textContent = on.size ? 'Begin' : 'Pick at least one'; } }, h('div.art.ghost'), h('div.art.color'), h('div.open', {}, h('strong', {}, s)), h('div.ctl', {}, h('span.tick', { style: 'width:44px;height:44px;border-radius:50%;display:grid;place-items:center' }, icon('check')))); return c; });
    app.replaceChildren(h('section.board.page', { style: 'padding-bottom:130px' }, h('h1', {}, 'What will you keep every day?'), h('p.soft', {}, 'Tap a few. You can change, add or remove anything later.'), h('div.pick', {}, it), btn('I’ll write my own', () => { S.saveProfile({ v: 2, createdAt: Date.now(), start: R.dayKey(new Date()), seen: 0, habits: [], goals: {}, memory: [], prayers: [], remember: true }); stage = null; go('today'); editor(); }, 'wide plain', 'pen'), S.account.signed ? btn('Use another account', logOut, 'wide sm plain') : null, h('div.begin', {}, begin)));
  }

  /* ---------- The phone's back button ---------- */
  // Each thing opened on top of Today is one step back: a sheet, a whole-screen moment, a tab, another day.
  let at = (history.state && history.state.rise) || 0, going = 0, navT;
  const deep = () => (sheet.open ? 1 : 0) + (stage && stage !== 'choose' ? 1 : 0) + (!started() ? 0 : tab === 'gallery' ? 2 : tab !== 'today' || sel !== today() ? 1 : 0);
  function nav() { clearTimeout(navT); navT = setTimeout(() => {
    if (going || busy) return; const d = deep(); try {
      while (at < d) history.pushState({ rise: ++at }, '');
      if (at > d) { const n = at - d; at = d; going = setTimeout(() => { going = 0; nav(); }, 700); history.go(-n); }
    } catch (e) {} }, 0); }
  function back() { if (sheet.open) return closeSheet(); if (stage) { if (stage === 'quiz') test = null; return leave(); } if (tab === 'gallery') return go('you'); visit(today()); }
  addEventListener('popstate', e => { const n = (e.state && e.state.rise) || 0; at = n; if (going) { clearTimeout(going); going = 0; return nav(); } if (busy) return; for (let i = 0; i < 4 && deep() > n; i++) back(); nav(); });

  /* ---------- Drawing ---------- */
  function go(t) { tab = t; stage = null; if (t === 'today' && !S.demo) sel = today(); draw(); }
  function refresh() { if (busy || stage) return; if (tab === 'today' && !stage && parts && parts.title.isConnected) fill(); else draw(true); }
  function draw(same) {
    if (busy) return; if (!started() && !stage && S.account.signed && S.account.arrived) stage = 'choose'; const on = started(), whole = (!on && stage !== 'choose') || (stage && stage !== 'choose'); if (!sel || !on) sel = today();
    root.classList.toggle('full', !!whole); tabs.hidden = !on || !!whole; if (!same) scrollTo(0, 0);
    if (!on) stage === 'choose' && !S.locked ? chooseView() : S.locked && stage === 'forgot' ? forgotView() : S.locked && (stage === 'join' || stage === 'login') ? accountView(stage === 'join') : welcome(); else if (stage) ({ pray: prayView, focus: focusView, done: doneView, ask: askView, quiz: quizView, read: readView })[stage](); else ({ today: todayView, days: daysView, bible: bibleView, gallery: galleryView, you: youView })[tab]();
    [...tabs.children].forEach(b => b.dataset.t && (b.dataset.t === (tab === 'gallery' ? 'you' : tab) ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
    if (stage === 'pray' && !calm.matches) { vigil.src = 'gif/vigil-' + hung().id + '.gif'; vigil.hidden = false; requestAnimationFrame(() => requestAnimationFrame(() => vigil.classList.add('on'))); } else if (!vigil.hidden) { vigil.classList.remove('on'); setTimeout(() => { if (stage !== 'pray') vigil.hidden = true; }, 1600); }
    if (stage !== 'pray' && stage !== 'focus') awake(false); light(); nav();
  }
  const tabBtn = (t, l, i) => h('button', { type: 'button', 'data-t': t, onclick: () => { if (tab === t && !stage) { if (t === 'today' && sel !== today()) return visit(today()); return scrollTo({ top: 0, behavior: 'smooth' }); } month = null; go(t); } }, icon(i), l);
  tabs.append(tabBtn('today', 'Today', 'sun'), tabBtn('days', 'Days', 'grid'), h('button.plus', { type: 'button', 'aria-label': 'Add a task', onclick: () => { if (tab !== 'today') go('today'); editor(); } }, icon('plus')), tabBtn('bible', 'Bible', 'book'), tabBtn('you', 'You', 'me'));

  // A sample life: nine good days, yesterday missed, and today still dark.
  function sample() {
    const t = R.dayKey(new Date()), start = R.addDays(t, -13), days = {}, H = [['Read', 'mind', 20, 'pages'], ['Run', 'body', 5, 'km'], ['Deep work', 'mind', 60, 'min'], ['Cook one meal at home', 'food', 0, '']].map(([text, area, target, unit], i) => ({ id: 'h' + i, text, area, target, unit, days: [0, 1, 2, 3, 4, 5, 6], from: start }));
    for (let i = 13; i >= 1; i--) { const bad = [1, 5, 9, 12].includes(i); days[R.addDays(t, -i)] = { updatedAt: 1, prayed: !bad || i === 5, closed: true, tasks: H.map((x, j) => ({ id: x.id + '.' + i, hid: x.id, text: x.text, area: x.area, target: x.target, unit: x.unit, progress: bad ? (i === 5 && j === 1 ? .6 : 0) : (i + j) % 4 ? 1 : .5 })) }; }
    const say = D.VERSES, sv = (i, n) => ({ id: 'v' + i, ref: say[n][0], text: say[n][1], at: i }); Object.assign(days[R.addDays(t, -6)], { verses: [sv(1, 4), sv(2, 2)] }); Object.assign(days[R.addDays(t, -3)], { verses: [sv(3, 5)], quiz: { right: 4, of: 5, v: { v1: 1, v2: 1, v3: 0 } }, pad: [{ id: 'p1', kind: 'church', title: 'Faithful in little', who: '', text: 'Small things done daily are not small. ' + say[5][0], verses: [{ ref: say[5][0], text: say[5][1] }], at: 2 }] });
    memo = null; S.openSample({ v: 2, start, seen: 0, remember: true, updatedAt: 1, habits: H, memory: ['Mornings are when I run best.', 'Working toward: run 10 km without stopping', 'Working toward: finish one book a month'], prayers: [{ id: 'a', text: 'My family' }, { id: 'b', text: 'Patience' }], goals: {} }, days); sel = t;
  }

  // Days saved by the first version keep working.
  function mend() { if (!started()) return; const p = {}; if (P().start > today()) p.start = today(); if (!P().habits) p.habits = []; if (!P().prayers) p.prayers = [];
    // Goals used to have their own boxes. The AI remembers them now, so nothing written there is lost.
    const g = P().goals || {}, want = D.AREAS.filter(a => g[a]).map(a => 'Working toward: ' + g[a]); if (want.length) { p.memory = (P().memory || []).concat(want); p.goals = {}; } if (Object.keys(p).length) S.saveProfile(p); }

  const typing = () => { const a = document.activeElement; return sheet.open || (a && /^(INPUT|TEXTAREA)$/.test(a.tagName)); };
  // News from another phone waits while you type, then shows itself.
  let stale = false; const catchUp = () => { if (!stale || busy || typing() || stage) return; stale = false; draw(true); rise(); };
  S.listen(() => { mend(); if (stage === 'choose' && started()) stage = null; if (app.querySelector('.waiting') && !busy && !stage) draw(true); stale = true; catchUp(); });
  sheet.addEventListener('close', () => setTimeout(catchUp, 0)); addEventListener('focusout', () => setTimeout(catchUp, 0));
  if (S.demo) sample(); else mend(); let was = today(); sel = was;
  const wake = () => { const t = today(); if (t !== was && !busy && !typing() && !stage) { was = t; go('today'); rise(); } };
  setInterval(wake, 30000); document.addEventListener('visibilitychange', () => { if (!document.hidden) { wake(); if (stage === 'focus') awake(true); } });
  // Where a shortcut sends you.
  const open = hash => { if (!started() || busy) return; if (hash === '#add') { go('today'); editor(); } if (hash === '#pray') { go('today'); if (!day(sel).prayed) enter('pray'); } if (hash === '#close') { go('today'); if (!day(sel).closed && list(sel).length) closeDay(); } if (/^#(add|pray|close)$/.test(hash)) history.replaceState(history.state, '', location.pathname); };
  addEventListener('hashchange', () => open(location.hash));
  try { localStorage.removeItem('rise.key'); } catch (e) {}   // the old place for a person's own AI key
  // The old address sends people on, once nothing is left on it.
  const HOME = (window.RISE_CLOUD || {}).home, old = HOME && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URL(HOME).host !== location.host && /\.github\.io$/.test(location.hostname);
  function hop() { if (!old || S.demo) return false; if (!(S.profile && S.profile.start) || (S.account.signed && !S.account.waiting)) { location.replace(HOME); return true; } return false; }
  if (!hop()) { draw(); rise(); } S.connect().catch(() => {});
  if (S.account.badLink) { history.replaceState(null, '', location.pathname); toast('That link has expired or was already used. Ask for a new one.', null, 9000); }
  open(location.hash); setTimeout(() => { if (S.account.signed) unpush(); }, 4000);
  if ('serviceWorker' in navigator && !window.claude && isSecureContext && /^https?:$/.test(location.protocol)) {
    const sw = navigator.serviceWorker, had = !!sw.controller; let fresh = false, looked = Date.now(); const turn = () => { if (fresh && !busy && !stage && !typing()) { fresh = false; location.reload(); } };
    sw.register('sw.js').catch(() => {}); sw.addEventListener('controllerchange', () => { if (had) { fresh = true; turn(); } });
    document.addEventListener('visibilitychange', () => { turn(); if (!document.hidden && Date.now() - looked > 9e5) { looked = Date.now(); sw.getRegistration().then(g => g && g.update()).catch(() => {}); } });
  }
})();
