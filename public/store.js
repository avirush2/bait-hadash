import { firebaseConfig } from './firebase-config.js';
// הדגמה לבדיקות: http://localhost:5173/?demo (לא נוגעת בנתונים האמיתיים)
export const demo = !firebaseConfig || (location.hostname === 'localhost' && new URLSearchParams(location.search).has('demo'));
export const store = demo ? demoStore() : await fireStore();

function demoStore() {
  const get = (k, d) => JSON.parse(localStorage.getItem('demo-' + k)) ?? d;
  const set = (k, v) => localStorage.setItem('demo-' + k, JSON.stringify(v));
  let cb = () => {};
  const me = () => get('user', null);
  const enter = u => { set('user', u); cb(u); };
  const add = (k, d) => { const id = crypto.randomUUID(); set(k, [...get(k, []), { ...d, id, uid: me().uid, createdAt: Date.now() }]); return id; };
  const edit = (k, id, f) => set(k, get(k, []).map(x => x.id === id ? { ...x, ...f(x) } : x));
  const del = (k, id) => set(k, get(k, []).filter(x => x.id !== id));
  const pub = x => x.status === 'published';
  return {
    watch(f) { cb = f; f(me()); },
    async guest() { enter({ uid: 'guest', guest: true }); },
    async enterDemo() { enter({ uid: 'demo', admin: true }); },
    async signOut() { enter(null); },
    async settings() { return { guests: get('guests', true), join: get('join', false), texts: get('texts', {}) }; },
    async setSite(patch) { for (const [k, v] of Object.entries(patch)) set(k, v); },
    async saveTexts(v) { set('texts', v); },
    async published() { return get('shares', []).filter(pub); },
    async share(id) { return get('shares', []).find(s => s.id === id) ?? null; },
    async mine(k) { return get(k, []).filter(s => s.uid === me().uid); },
    async all(k) { return get(k, []); },
    async comments(shareId) { return get('comments', []).filter(c => c.shareId === shareId && pub(c)); },
    async addShare(d) { return add('shares', { ...d, status: 'published', note: '' }); },
    async editShare(old, d) { edit('shares', old.id, s => ({ ...d, status: pub(s) ? 'published' : 'review' })); },
    async addComment(d) { return add('comments', { ...d, status: 'published', note: '' }); },
    async review(k, id, status, note) { edit(k, id, () => ({ status, note })); },
    async remove(k, id) { del(k, id); },
    async report(d) { add('reports', d); },
    async sendMessage(d) { add('messages', { ...d, status: 'new', note: '' }); },
    async updateMessage(id, d) { edit('messages', id, () => d); },
    async reactions(shareId) { return get('reactions', []).filter(r => r.shareId === shareId); },
    async react(shareId, kind) { await this.unreact(shareId); set('reactions', [...get('reactions', []), { uid: me().uid, shareId, kind }]); },
    async unreact(shareId) { set('reactions', get('reactions', []).filter(r => !(r.shareId === shareId && r.uid === me().uid))); },
    async myMeet() { return get('meets', {})[me().uid] ?? null; },
    async saveMeet(d) { set('meets', { ...get('meets', {}), [me().uid]: { ...d, uid: me().uid, status: 'new' } }); },
    async deleteMeet() { const m = get('meets', {}); delete m[me().uid]; set('meets', m); },
    async allMeets() { return Object.values(get('meets', {})); },
    async meetStatus(uid, status) { const m = get('meets', {}); m[uid].status = status; set('meets', m); },
  };
}

async function fireStore() {
  const V = 'https://www.gstatic.com/firebasejs/11.0.2/';
  const [A, U, F] = await Promise.all(['app', 'auth', 'firestore'].map(n => import(`${V}firebase-${n}.js`)));
  const app = A.initializeApp(firebaseConfig), auth = U.getAuth(app), db = F.getFirestore(app);
  auth.languageCode = 'he';
  const { collection: col, doc, where, query, serverTimestamp: now } = F;
  const uid = () => auth.currentUser.uid;
  const rows = async q => (await F.getDocs(q)).docs.map(d => ({ ...d.data(), id: d.id, createdAt: d.data().createdAt?.toMillis() }));
  const add = async (k, d) => (await F.addDoc(col(db, k), { ...d, uid: uid(), status: 'published', note: '', createdAt: now() })).id;
  let cb = () => {};
  async function notify(u) {
    if (!u) return cb(null);
    let admin = false;
    if (!u.isAnonymous) try { admin = (await F.getDoc(doc(db, 'admins', u.uid))).exists(); } catch (e) { console.warn(e); }
    cb({ uid: u.uid, guest: u.isAnonymous, email: u.email, admin });
  }
  // אורח שנרשם שומר על מה שכתב
  const linked = async () => { await auth.currentUser.getIdToken(true); await notify(auth.currentUser); };
  return {
    watch(f) { cb = f; U.onAuthStateChanged(auth, notify); },
    guest: () => U.signInAnonymously(auth),
    async google() {
      const p = new U.GoogleAuthProvider();
      if (!auth.currentUser?.isAnonymous) return U.signInWithPopup(auth, p);
      try { await U.linkWithPopup(auth.currentUser, p); await linked(); } catch (e) {
        const c = e.code === 'auth/credential-already-in-use' && U.GoogleAuthProvider.credentialFromError(e);
        if (!c) throw e;
        await U.signInWithCredential(auth, c);
      }
    },
    signIn: (e, p) => U.signInWithEmailAndPassword(auth, e, p),
    async signUp(e, p) {
      if (!auth.currentUser?.isAnonymous) return U.createUserWithEmailAndPassword(auth, e, p);
      await U.linkWithCredential(auth.currentUser, U.EmailAuthProvider.credential(e, p)); await linked();
    },
    reset: e => U.sendPasswordResetEmail(auth, e),
    signOut: () => U.signOut(auth),
    async settings() {
      const [s, t] = await Promise.all(['site', 'texts'].map(id => F.getDoc(doc(db, 'settings', id))));
      return { guests: s.data()?.guests ?? true, join: s.data()?.join ?? false, texts: t.data()?.values ?? {} };
    },
    // merge: כל מתג נשמר בלי למחוק את האחרים
    setSite: patch => F.setDoc(doc(db, 'settings', 'site'), patch, { merge: true }),
    saveTexts: values => F.setDoc(doc(db, 'settings', 'texts'), { values }),
    published: () => rows(query(col(db, 'shares'), where('status', '==', 'published'), F.limit(300))),
    async share(id) {
      try { const d = await F.getDoc(doc(db, 'shares', id)); return d.exists() ? { ...d.data(), id, createdAt: d.data().createdAt?.toMillis() } : null; }
      catch (e) { if (e.code === 'permission-denied') return null; throw e; }
    },
    mine: k => rows(query(col(db, k), where('uid', '==', uid()))),
    all: k => rows(col(db, k)),
    comments: id => rows(query(col(db, 'comments'), where('shareId', '==', id), where('status', '==', 'published'))),
    addShare: d => add('shares', d),
    editShare: (old, { type, ...d }) => F.updateDoc(doc(db, 'shares', old.id), { ...d, status: old.status === 'published' ? 'published' : 'review' }),
    addComment: d => add('comments', d),
    review: (k, id, status, note) => F.updateDoc(doc(db, k, id), { status, note }),
    remove: (k, id) => F.deleteDoc(doc(db, k, id)),
    // מזהה קבוע לכל אדם ושיתוף, כך שתגובה חדשה מחליפה את הקודמת
    reactions: shareId => rows(query(col(db, 'reactions'), where('shareId', '==', shareId))),
    react: (shareId, kind) => F.setDoc(doc(db, 'reactions', `${shareId}_${uid()}`), { uid: uid(), shareId, kind, createdAt: now() }),
    unreact: shareId => F.deleteDoc(doc(db, 'reactions', `${shareId}_${uid()}`)),
    // משוב והצטרפות: נקראים רק בידי מנהלים
    sendMessage: d => F.addDoc(col(db, 'messages'), { ...d, uid: uid(), status: 'new', note: '', createdAt: now() }),
    updateMessage: (id, d) => F.updateDoc(doc(db, 'messages', id), d),
    report: d => F.setDoc(doc(db, 'reports', `${uid()}_${d.targetId}`), { ...d, uid: uid(), createdAt: now() }),
    async myMeet() { const s = await F.getDoc(doc(db, 'meets', uid())); return s.exists() ? s.data() : null; },
    saveMeet: d => F.setDoc(doc(db, 'meets', uid()), { ...d, uid: uid(), status: 'new', updatedAt: now() }),
    deleteMeet: () => F.deleteDoc(doc(db, 'meets', uid())),
    allMeets: () => rows(col(db, 'meets')),
    meetStatus: (id, status) => F.updateDoc(doc(db, 'meets', id), { status }),
  };
}
