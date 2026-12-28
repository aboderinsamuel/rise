// Keeps everything on this device, and in the person's own private space when opened on Claude.
(function () {
  const KEY = 'rise.v1';
  const blank = () => ({ owner: null, profile: null, days: {} });
  let demo = location.hash === '#demo', fake = blank();   // the sample day lives apart from the real ones
  let state = blank(), col = null, onRemote = () => {}, queue = Promise.resolve();

  try { state = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} };

  const now = () => demo ? fake : state, save = (id, v) => { if (!demo) { keep(); push(id, v); } };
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
      if (!mine || older || seen.profile > mine.updatedAt) { state.profile = profile.data; changed = true; }
    }
    for (const { id, data } of docs) if (id.startsWith('d-')) {
      const k = id.slice(2); seen[id] = data.updatedAt || 0;
      if (!stale(data) && (!state.days[k] || seen[id] > state.days[k].updatedAt)) { state.days[k] = data; changed = true; }
    }
    for (const k in state.days) if (stale(state.days[k])) { delete state.days[k]; changed = true; }
    keep();
    return { changed, seen };
  }

  async function connect() {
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
    connect, get demo() { return demo; },
    get profile() { return now().profile; },
    get days() { return now().days; },
    listen(fn) { onRemote = fn; },
    // A backup is one file with everything in it. Restoring replaces what is here.
    backup() { return JSON.stringify({ app: 'rise', version: 1, profile: state.profile, days: state.days }, null, 1); },
    restore(text) {
      const b = JSON.parse(text), key = /^\d{4}-\d\d-\d\d$/;
      if (!b || b.app !== 'rise' || !b.profile || !b.days || !key.test(b.profile.start)) throw new Error('not a Rise backup');
      const at = Date.now(), days = {};
      for (const k in b.days) if (key.test(k) && Array.isArray(b.days[k].tasks)) days[k] = Object.assign({}, b.days[k], { updatedAt: at });
      for (const k in state.days) if (!days[k]) days[k] = { tasks: [], prayed: false, closed: false, updatedAt: at };
      state.days = days; state.profile = Object.assign({}, b.profile, { updatedAt: at }); keep();
      push('profile', state.profile); for (const k in days) push('d-' + k, days[k]);
    },
    openSample(profile, days) { demo = true; fake = { profile, days }; },
    leaveSample() { demo = false; },
    saveProfile(patch) { const s = now(); s.profile = Object.assign({}, s.profile, patch, { updatedAt: Date.now() }); save('profile', s.profile); },
    saveDay(key, patch) {
      const s = now();
      s.days[key] = Object.assign({ tasks: [], prayed: false, closed: false }, s.days[key], patch, { updatedAt: Date.now() });
      save('d-' + key, s.days[key]);
    },
    // Starting again clears every day, here and in the private space.
    reset() {
      const at = Date.now();
      if (demo) { fake = { profile: { updatedAt: at }, days: {} }; return; }
      if (col) for (const k in state.days) queue = queue.then(() => col.doc('d-' + k).delete()).catch(() => {});
      state.days = {}; state.profile = { resetAt: at, updatedAt: at }; keep(); push('profile', state.profile);
    }
  };
})();
