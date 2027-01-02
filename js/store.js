// Keeps everything on this device first, then in the person's account (Supabase), or their private space when opened on Claude.
(function () {
  const KEY = 'rise.v1';
  const blank = () => ({ owner: null, email: '', signed: false, profile: null, days: {}, dirty: {}, since: '', arrived: false, purge: 0 });
  const conf = window.RISE_CLOUD || {}, cloud = !(window.claude && claude.use) && conf.url && conf.key && window.supabase
    ? supabase.createClient(conf.url, conf.key, { auth: { storageKey: 'rise.auth', flowType: 'implicit' } }) : null;
  let demo = location.hash === '#demo', fake = blank();   // the sample day lives apart from the real ones
  let state = blank(), col = null, onRemote = () => {}, queue = Promise.resolve();

  try { state = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  let full = false; const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); full = false; } catch (e) { if (!full) { full = true; setTimeout(() => onAccount('full'), 0); } } };

  const now = () => demo ? fake : state, save = (id, v) => { if (!demo) { mark(id); keep(); push(id, v); soon(); } };
  // Always later than what it replaces, even if a clock is wrong.
  const after = (...old) => Math.max(Date.now(), ...old.map(o => ((o && o.updatedAt) || 0) + 1));
  const mark = id => { if (cloud) state.dirty[id] = 1; };
  const push = (id, value) => {
    if (!col) return;
    const copy = JSON.parse(JSON.stringify(value));
    queue = queue.then(() => col.doc(id).set(copy)).catch(() => {});
  };
  const stale = d => state.profile && state.profile.resetAt && (d.updatedAt || 0) < state.profile.resetAt;

  function merge(docs) {
    let changed = false; const seen = {};
    const profile = docs.find(d => d.id === 'profile');
    if (profile) {
      seen.profile = profile.data.updatedAt || 0;
      const mine = state.profile, his = profile.data;
      // Begun again on a new device before the older days arrived: the older start wins.
      const older = mine && mine.start && his.start && (his.createdAt || 0) < (mine.createdAt || 0) && !(mine.resetAt > his.updatedAt);
      if (!mine || older || seen.profile > mine.updatedAt) { state.profile = profile.data; delete state.dirty.profile; changed = true; }
    }
    for (const { id, data } of docs) if (id.startsWith('d-')) {
      const k = id.slice(2); seen[id] = data.updatedAt || 0;
      if (!stale(data) && (!state.days[k] || seen[id] > state.days[k].updatedAt)) { state.days[k] = data; delete state.dirty[id]; changed = true; }
    }
    for (const k in state.days) if (stale(state.days[k])) { delete state.days[k]; delete state.dirty['d-' + k]; changed = true; }
    keep();
    return { changed, seen };
  }

  /* ---------- The account ---------- */
  let timer = 0, running = null, again = false, trouble = false, own = false, onAccount = () => {};
  const soon = ms => { if (!cloud || !state.signed) return; clearTimeout(timer); timer = setTimeout(sync, ms || 900); };
  const waiting = () => Object.keys(state.dirty).length + (state.purge ? 1 : 0);
  const value = id => id === 'profile' ? state.profile : state.days[id.slice(2)];

  function sync() {
    if (!cloud || !state.signed) return Promise.resolve(false);
    if (running) { again = true; return running; }
    running = once().then(() => { trouble = false; return true; }, () => { trouble = true; return false; })
      .then(ok => { running = null; if (ok && again) soon(50); again = false; onAccount('sync'); return ok; });
    return running;
  }
  // Take in what is newer there, then send what is newer here.
  async function once() {
    const uid = state.owner, same = () => { if (!state.signed || state.owner !== uid) throw new Error('signed out'); };
    const { data: { session } } = await cloud.auth.getSession(); if (!session || session.user.id !== uid) throw new Error('no session');
    // Look back a few minutes, so a change that landed during the last look is not missed.
    const from = state.since ? new Date(Date.parse(state.since) - 300000).toISOString() : null, rows = [];
    for (let at = 0; ; at += 500) {
      let q = cloud.from('entries').select('id,data,server_at').order('server_at').order('id').range(at, at + 499); if (from) q = q.gte('server_at', from);
      const { data, error } = await q; if (error) throw error; rows.push(...data); if (data.length < 500) break;
    }
    same(); const { changed } = merge(rows); if (rows.length) state.since = rows[rows.length - 1].server_at; state.arrived = true; keep();
    if (changed && !demo) onRemote();
    const ids = Object.keys(state.dirty).filter(id => value(id) || (delete state.dirty[id], false));
    for (let i = 0; i < ids.length; i += 100) {
      const items = ids.slice(i, i + 100).filter(value).map(id => ({ id, data: JSON.parse(JSON.stringify(value(id))), updated_at: value(id).updatedAt || 0 }));
      const { error } = await cloud.rpc('save_entries', { items }); if (error) throw error; same();
      for (const x of items) if (value(x.id) && (value(x.id).updatedAt || 0) === x.updated_at) delete state.dirty[x.id];
      keep();
    }
    if (state.purge) { const at = state.purge, { error } = await cloud.from('entries').delete().neq('id', 'profile').lt('updated_at', at); if (error) throw error; same(); if (state.purge === at) state.purge = 0; keep(); }
  }
  // Another person signing in never sees or mixes with the days already here.
  function adopt(user) {
    if (state.owner && state.owner !== user.id) {
      if (waiting()) try { localStorage.setItem(KEY + '.' + state.owner, JSON.stringify(state)); } catch (e) {}
      state = blank();
    }
    if (!state.owner) {
      let kept = null; try { kept = JSON.parse(localStorage.getItem(KEY + '.' + user.id)); localStorage.removeItem(KEY + '.' + user.id); } catch (e) {}
      if (kept && !state.profile) state = Object.assign(blank(), kept);
      else { if (state.profile) mark('profile'); for (const k in state.days) mark('d-' + k); }
    }
    state.owner = user.id; state.email = user.email || ''; state.signed = true; keep();
  }
  function forget() { clearTimeout(timer); state = blank(); try { localStorage.removeItem('rise.auth'); } catch (e) {} keep(); }
  // A reset link opens the app already signed in. Note it before the address is tidied away.
  const arrivedBy = (window.location && location.hash) || ''; let recovering = /type=recovery/.test(arrivedBy);
  const need = ({ data, error }) => { if (error) throw error; return data; };
  // While the person is logging in or out here, the screen that asked does the talking.
  const mine = async fn => { own = true; try { return await fn(); } finally { setTimeout(() => { own = false; }, 50); } };
  const account = {
    get on() { return !!cloud; }, get signed() { return !!cloud && state.signed && !demo; }, badLink: /error_code=/.test(arrivedBy), get email() { return state.email; }, get waiting() { return waiting(); }, get trouble() { return trouble; }, get arrived() { return !cloud || state.arrived; },
    listen(fn) { onAccount = fn; }, sync,
    // True when signed in; false when the person must first open a link in their email.
    join: (email, password) => mine(async () => { const d = need(await cloud.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } })); if (!d.session) { if (d.user && d.user.identities && !d.user.identities.length) throw { code: 'user_already_exists' }; return false; } adopt(d.user); await sync(); return true; }),
    enter: (email, password) => mine(async () => { const d = need(await cloud.auth.signInWithPassword({ email, password })); adopt(d.user); await sync(); return true; }),
    async forgot(email) { need(await cloud.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname })); },
    async again(email) { need(await cloud.auth.resend({ type: 'signup', email, options: { emailRedirectTo: location.origin + location.pathname } })); },
    async rpc(name, args) { return need(await cloud.rpc(name, args)); },
    async token() { const { data } = await cloud.auth.getSession(); return data.session ? data.session.access_token : ''; },
    async password(password) { need(await cloud.auth.updateUser({ password })); },
    leave: () => mine(async () => { try { await cloud.auth.signOut({ scope: 'local' }); } catch (e) {} forget(); }),
    remove: () => mine(async () => { need(await cloud.rpc('delete_my_account')); try { await cloud.auth.signOut({ scope: 'local' }); } catch (e) {} forget(); })
  };
  if (window.addEventListener) {
    addEventListener('online', () => soon(100));
    addEventListener('storage', e => { if (e.key === KEY && e.newValue) { try {
      const was = state; state = Object.assign(blank(), JSON.parse(e.newValue)); if (demo) return;
      // Logged in or out in another tab: this one follows.
      if (cloud && (was.signed !== state.signed || was.owner !== state.owner)) { onAccount(state.signed ? 'in' : 'left'); if (state.signed) soon(50); }
      onRemote();
    } catch (x) {} } });
    document.addEventListener('visibilitychange', () => document.hidden ? waiting() && sync() : soon(100));
    setInterval(() => { if (!document.hidden) sync(); }, 60000);
  }

  async function connect() {
    if (cloud) {
      cloud.auth.onAuthStateChange((event, session) => setTimeout(() => {
        if (own) return;
        if (session) { const fresh = !state.signed || state.owner !== session.user.id; if (fresh) adopt(session.user); soon(50); if (fresh) onAccount('in'); 
          if (recovering) { recovering = false;   // only the tab that opened the link, not every open one
            onAccount('recovery'); } }
        // With no connection the saved login is still there, so stay signed in.
        else if (state.signed && !localStorage.getItem('rise.auth')) { state.signed = false; keep(); onAccount('out'); }
      }, 0));
      return;
    }
    if (!window.claude || !claude.use) return;
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
    const uid = db && user && await user.id(); if (!uid) return;
    // Another person signed in on this browser: never mix their days.
    if (state.owner && state.owner !== uid) state = blank();
    state.owner = uid; keep();
    const c = db.collection('data/users/' + uid); let first = true;
    c.onSnapshot(snap => {
      const docs = snap.docs.map(d => ({ id: d.id, data: JSON.parse(JSON.stringify(d.data())) }));
      const { changed, seen } = merge(docs);
      if (first && !(snap.metadata && snap.metadata.fromCache)) {
        first = false; col = c;
        if (state.profile && state.profile.updatedAt > (seen.profile || 0)) push('profile', state.profile);
        for (const k in state.days) if (state.days[k].updatedAt > (seen['d-' + k] || 0)) push('d-' + k, state.days[k]);
      }
      if (changed && !demo) onRemote();
    }, () => {});
  }

  window.RiseStore = {
    connect, account, get locked() { return !!cloud && !demo && !state.signed; }, get demo() { return demo; },
    get profile() { return now().profile; },
    get days() { return now().days; },
    listen(fn) { onRemote = fn; },
    // A backup is one file with everything in it. Restoring replaces what is here.
    backup() { return JSON.stringify({ app: 'rise', version: 1, profile: state.profile, days: state.days }, null, 1); },
    restore(text) {
      const b = JSON.parse(text), key = /^\d{4}-\d\d-\d\d$/;
      if (!b || b.app !== 'rise' || !b.profile || !b.days || !key.test(b.profile.start)) throw new Error('not a Rise backup');
      const at = after(state.profile, ...Object.values(state.days)), days = {};
      for (const k in b.days) if (key.test(k) && Array.isArray(b.days[k].tasks)) days[k] = Object.assign({}, b.days[k], { updatedAt: at });
      for (const k in state.days) if (!days[k]) days[k] = { tasks: [], prayed: false, closed: false, updatedAt: at };
      state.days = days; state.profile = Object.assign({}, b.profile, { updatedAt: at }); mark('profile'); for (const k in days) mark('d-' + k); keep();
      push('profile', state.profile); for (const k in days) push('d-' + k, days[k]); soon();
    },
    openSample(profile, days) { demo = true; fake = { profile, days }; },
    leaveSample() { demo = false; },
    saveProfile(patch) { const s = now(); s.profile = Object.assign({}, s.profile, patch, { updatedAt: after(s.profile) }); save('profile', s.profile); },
    saveDay(key, patch) {
      const s = now();
      s.days[key] = Object.assign({ tasks: [], prayed: false, closed: false }, s.days[key], patch, { updatedAt: after(s.days[key]) });
      save('d-' + key, s.days[key]);
    },
    // Starting again clears every day, here and in the private space.
    reset() {
      const at = after(state.profile, ...Object.values(state.days));
      if (demo) { fake = { profile: { updatedAt: at }, days: {} }; return; }
      if (col) for (const k in state.days) queue = queue.then(() => col.doc('d-' + k).delete()).catch(() => {});
      state.days = {}; state.profile = { resetAt: at, updatedAt: at }; state.dirty = {}; if (cloud) state.purge = at; mark('profile'); keep(); push('profile', state.profile); soon();
    }
  };
})();
