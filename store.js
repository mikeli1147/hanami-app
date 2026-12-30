// Where the data lives. Same few calls whether it's Firebase or practice mode:
// start(onChange) keeps DB up to date; write([[op, 'collection/id', data], ...]) saves everything or nothing.
const DB = {role: null, me: null, uid: null, cols: {}, ready: false, error: ''};
const COLS = {boss: ['people', 'jobs', 'avail', 'settings', 'drafts', 'weeks', 'hours', 'requests', 'codes'], staff: ['people', 'settings', 'weeks', 'avail', 'requests']};
const merge = (a, b) => { const o = {...a}; for (const k in b) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) ? merge(o[k] && typeof o[k] === 'object' && !Array.isArray(o[k]) ? o[k] : {}, b[k]) : b[k]; return o; };

function practiceStore(seed) {
  const all = {}; let tell;
  for (const p in seed) { const [c, id] = p.split('/'); (all[c] ??= new Map()).set(id, seed[p]); }
  const view = () => { DB.cols = {}; for (const c of COLS[DB.role] || []) { const m = new Map(all[c] || []);
    if (DB.role === 'staff' && c === 'avail') for (const k of m.keys()) if (k !== DB.me) m.delete(k);
    if (DB.role === 'staff' && c === 'requests') for (const [k, v] of m) if (v.p !== DB.me) m.delete(k); DB.cols[c] = m; } DB.ready = true; tell(); };
  return {practice: true,
    start(f) { tell = f; view(); }, become(role, me) { DB.role = role; DB.me = me; view(); },
    async write(ops) { for (const [op, path, data] of ops) { const [c, id] = path.split('/'), m = all[c] ??= new Map(); op === 'del' ? m.delete(id) : m.set(id, op === 'merge' ? merge(m.get(id) || {}, data) : structuredClone(data)); } view(); }};
}

function firebaseStore(fb, config, emu) {
  const app = fb.initializeApp(config), auth = fb.getAuth(app);
  let db; try { db = fb.initializeFirestore(app, {localCache: fb.persistentLocalCache({tabManager: fb.persistentMultipleTabManager()})}); } catch { db = fb.getFirestore(app); }
  if (emu) { fb.connectAuthEmulator(auth, 'http://127.0.0.1:9099', {disableWarnings: true}); fb.connectFirestoreEmulator(db, '127.0.0.1', 8080); }
  let subs = [], tell, joining = false; const ref = p => fb.doc(db, ...p.split('/'));
  const stop = () => { subs.forEach(f => f()); subs = []; DB.cols = {}; DB.role = DB.me = null; DB.ready = false; };
  function listen() {
    const got = new Set(), cols = COLS[DB.role], done = c => { got.add(c); if (got.size === cols.length) DB.ready = true; tell(); };
    const lost = e => { DB.error = e.code === 'permission-denied' && DB.role === 'staff' ? 'revoked' : 'lost'; tell(); };
    for (const c of cols) { const col = fb.collection(db, c); DB.cols[c] = new Map();
      if (DB.role === 'staff' && c === 'avail') subs.push(fb.onSnapshot(ref('avail/' + DB.me), s => { DB.cols[c] = new Map(s.exists() ? [[s.id, s.data()]] : []); done(c); }, lost));
      else subs.push(fb.onSnapshot(DB.role === 'staff' && c === 'requests' ? fb.query(col, fb.where('p', '==', DB.me)) : col, s => { DB.cols[c] = new Map(s.docs.map(d => [d.id, d.data()])); done(c); }, lost)); }
  }
  async function enter(user) { stop(); DB.uid = user?.uid || null; DB.error = '';
    if (user) try {
      if ((await fb.getDoc(ref('managers/' + user.uid))).exists()) DB.role = 'boss';
      else { const m = await fb.getDoc(ref('members/' + user.uid)); if (m.exists()) { DB.role = 'staff'; DB.me = m.data().p; } else if (!user.isAnonymous) DB.error = 'notboss'; }
    } catch { DB.error = 'lost'; }
    DB.checked = true; if (DB.role) listen(); tell(); }
  return {
    start(f) { tell = f; fb.onAuthStateChanged(auth, u => { if (!joining) enter(u); }); },
    async join(code) { joining = true; try { const {user} = auth.currentUser?.isAnonymous ? {user: auth.currentUser} : await fb.signInAnonymously(auth), c = await fb.getDoc(ref('codes/' + code)); if (!c.exists()) return false;
      await fb.setDoc(ref('members/' + user.uid), {code, p: c.data().p}); await enter(user); return true; } finally { joining = false; } },
    signIn: (email, pw) => fb.signInWithEmailAndPassword(auth, email, pw), signOut: async () => { stop(); await fb.signOut(auth); },
    write(ops) { const b = fb.writeBatch(db); for (const [op, path, data] of ops) op === 'del' ? b.delete(ref(path)) : b.set(ref(path), data, op === 'merge' ? {merge: true} : {}); return b.commit(); }};
}
