import { C, GROUPS, DEFAULTS, applyTexts } from './content.js';
import { store, demo } from './store.js';
import { reactionIcon } from './icons.js';

const $ = id => document.getElementById(id);
const LIBRARY = ['knowledge', 'source'];
const QUESTIONS = [{ key: 'intent', single: true }, { key: 'format' }, { key: 'size' }, { key: 'times' }, { key: 'place', text: true }, { key: 'spaces' }];
const optsOf = key => key === 'spaces' ? C.spaces : C.questions[key].opts;
let user = null, draft = {}, settings = { guests: true, texts: {} }, renderId = 0, busy = 0, current = '';

function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'checked') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(9).filter(x => x != null && x !== false));
  return el;
}
const btn = (text, onclick, cls) => h('button', { type: 'button', class: cls, onclick }, text);
const lnk = (text, href, cls = 'btn') => h('a', { href, class: cls }, text);
const field = (label, el) => h('label', { class: 'f' }, h('span', {}, label), el);
const errorLine = () => h('p', { class: 'err', role: 'alert' });
const go = hash => { if (location.hash === hash) render(); else location.hash = hash; };
const label = (map, ids) => (ids || []).map(i => map[i]).filter(Boolean).join(' · ');
const day = ms => ms ? new Date(ms).toLocaleDateString('he-IL') : '';

// השם שכל אחד בוחר לעצמו, לא השם מ-Google
const savedName = () => localStorage.getItem('bait-name') || '';
const keepName = n => localStorage.setItem('bait-name', n);
const nameInput = v => h('input', { maxlength: 60, autocomplete: 'nickname', value: v || savedName() });

let chipGroup = 0;
function chips(opts, selected, onchange, single) {
  const name = 'chips' + ++chipGroup;
  return h('div', { class: 'chips' }, Object.entries(opts).map(([id, text]) => h('label', { class: 'chip' },
    h('input', { type: single ? 'radio' : 'checkbox', name, checked: selected.includes(id), onchange: e => {
      if (single) selected.splice(0, selected.length, id);
      else if (e.target.checked) selected.push(id);
      else selected.splice(selected.indexOf(id), 1);
      onchange?.();
    } }), h('span', {}, text))));
}

const ERRORS = { 'auth/invalid-credential': 'האימייל או הסיסמה לא נכונים.', 'auth/email-already-in-use': 'כבר יש חשבון עם האימייל הזה. אפשר להיכנס.', 'auth/weak-password': 'הסיסמה צריכה לפחות 6 תווים.', 'auth/missing-password': 'צריך לכתוב סיסמה.', 'auth/missing-email': 'צריך לכתוב אימייל.', 'auth/invalid-email': 'כתובת האימייל לא תקינה.', 'auth/popup-closed-by-user': 'החלון נסגר לפני שהכניסה הושלמה.', 'permission-denied': 'אין הרשאה לפעולה הזאת.' };

// מריץ פעולה, נועל את הכפתור ומציג שגיאה מובנת
async function run(button, err, fn) {
  button.disabled = true; err.textContent = ''; busy++;
  try { await fn(); } catch (e) {
    console.error(e);
    err.textContent = ERRORS[e.code] || 'משהו לא הסתדר. אפשר לנסות שוב.';
  } finally { busy--; button.disabled = false; }
}

// כניסה של חבר רשום. מחזיר true אם הצליחה
const member = () => !!user && !user.guest;
function login() {
  if (member()) return Promise.resolve(true);
  return new Promise(resolve => {
    const err = errorLine();
    const email = h('input', { type: 'email', autocomplete: 'email', dir: 'ltr' });
    const pass = h('input', { type: 'password', autocomplete: 'current-password', dir: 'ltr' });
    const d = h('dialog', { 'aria-label': 'כניסה', onclose: () => { d.remove(); resolve(member()); } });
    const act = fn => e => {
      e.preventDefault();
      return run(e.submitter || e.currentTarget, err, async () => {
        await fn();
        for (let i = 0; !member() && i < 50; i++) await new Promise(r => setTimeout(r, 100));
        if (member()) d.close();
      });
    };
    d.append(h('h2', {}, 'כניסה לבית'), demo
      ? h('form', { onsubmit: act(() => store.enterDemo()) }, h('button', { class: 'primary' }, 'כניסה להדגמה'))
      : h('form', { novalidate: true, onsubmit: act(() => store.signIn(email.value, pass.value)) },
        h('button', { type: 'button', class: 'primary', onclick: act(() => store.google()) }, 'כניסה עם Google'),
        h('p', { class: 'hint' }, 'השם מ־Google לא יופיע באתר.'),
        field('אימייל', email), field('סיסמה', pass),
        h('button', {}, 'כניסה'),
        h('button', { type: 'button', class: 'link', onclick: act(() => store.signUp(email.value, pass.value)) }, 'הרשמה עם האימייל הזה'),
        h('button', { type: 'button', class: 'link', onclick: e => run(e.currentTarget, err, async () => { await store.reset(email.value); err.textContent = 'אם יש חשבון כזה, נשלח אליו קישור לאיפוס.'; }) }, 'שכחתי סיסמה')),
      err, btn('לא עכשיו', () => d.close(), 'link'));
    document.body.append(d); d.showModal();
  });
}

// לשתף, להגיב ולדווח אפשר גם כאורח, אם המתג בניהול פתוח
async function canPost() {
  if (user && (!user.guest || settings.guests)) return true;
  if (!settings.guests) return login();
  try {
    await store.guest();
    for (let i = 0; !user && i < 50; i++) await new Promise(r => setTimeout(r, 100));
    return !!user;
  } catch (e) { console.warn(e); return login(); }
}
const guestHint = () => !member() && settings.guests ? h('p', { class: 'hint' }, 'אפשר גם בלי להירשם. בלי הרשמה, למחוק אפשר רק מהדפדפן הזה.') : null;

/* ---------- מסכים ---------- */
function intro() {
  const box = h('section', { class: 'intro' }), t = C.intro;
  // מסך לכל תנועה. ירידת שורה בטקסט היא נשימה: השורה הבאה עולה אחרי רגע
  const screens = [t.a1, t.a2, t.a3, t.b1].map(x => x.split('\n').map(l => l.trim()).filter(Boolean));
  const finish = () => { localStorage.setItem('bait-seen', '1'); go('#/choose'); };
  let current = 0;
  const next = () => current + 1 < screens.length ? show(current + 1) : finish();
  const show = i => { current = i; box.replaceChildren(
    i === screens.length - 1 ? h('h1', {}, t.title) : '',
    h('div', { class: 'say', 'aria-live': 'polite' }, screens[i].map(x => h('p', {}, x))),
    h('div', { class: 'row' }, btn('המשך', next, 'primary'), btn('דלג', finish, 'link'))); };
  // נגיעה בכל מקום במסך ממשיכה, כדי שלא יצטרכו לחפש את הכפתור. הכפתורים עצמם מטפלים בלחיצה שלהם
  box.addEventListener('click', e => { if (!e.target.closest('button, a')) next(); });
  show(0);
  return box;
}

const choose = () => [h('div', { class: 'center' }, h('p', {}, C.choose.invite), h('h1', {}, C.choose.title)),
  h('div', { class: 'doors' }, Object.entries(C.doors).map(([id, d]) => h('a', { class: 'door', href: '#/' + id }, h('b', {}, d.t), h('span', {}, d.s)))),
  h('div', { class: 'row center' }, lnk(C.pages.introAgain, '#/intro', ''))];

async function meet(arg) {
  const saved = member() ? await store.myMeet() : null;
  if (saved && !arg) return meetSaved(saved);
  if (saved) {
    const { uid, status, updatedAt, ...d } = structuredClone({ ...saved, updatedAt: null });
    for (const q of QUESTIONS) if (!q.text) d[q.key] = (d[q.key] || []).filter(x => x in optsOf(q.key));
    draft = d;
  }
  if (arg && arg !== 'edit') {
    const s = await store.share(arg);
    if (s) {
      const line = 'סביב השיתוף: ' + s.title;
      if (!draft.question?.includes(line)) draft.question = [draft.question, line].filter(Boolean).join(' · ').slice(0, 1000);
      draft.spaces = [...new Set([...(draft.spaces || []), ...s.spaces.filter(x => x in C.spaces)])];
    }
  }
  const box = h('section'); let i = 0;
  const step = focus => {
    const err = errorLine();
    const back = i > 0 && btn('חזרה', () => { i--; step(true); });
    const title = t => h('h1', { tabindex: -1 }, t);
    const progress = h('p', { class: 'hint' }, `${i + 1} מתוך ${QUESTIONS.length + 1}`);
    if (i < QUESTIONS.length) {
      const q = QUESTIONS[i], text = C.questions[q.key];
      draft[q.key] ??= q.text ? '' : [];
      const input = q.text ? h('input', { 'aria-label': text.q, maxlength: 120, value: draft[q.key], oninput: e => { draft[q.key] = e.target.value; } })
        : chips(optsOf(q.key), draft[q.key], () => { err.textContent = ''; }, q.single);
      const question = q.key === 'spaces' && field('יש שאלה שבא לך לחקור? (לא חובה)', h('input', { maxlength: 1000, value: draft.question || '', oninput: e => { draft.question = e.target.value; } }));
      const next = () => { if (!q.text && !draft[q.key].length) { err.textContent = 'צריך לבחור לפחות אפשרות אחת.'; return; } i++; step(true); };
      const topic = i === 0 && draft.question?.startsWith('סביב השיתוף') && h('p', { class: 'tag' }, draft.question);
      box.replaceChildren(...[progress, topic, title(text.q), h('p', { class: 'hint' }, text.hint || (q.single ? '' : 'אפשר לבחור כמה')), input, question, err, h('div', { class: 'row' }, btn('המשך', next, 'primary'), back || '')].filter(Boolean));
    } else {
      const name = nameInput(draft.name);
      name.addEventListener('input', () => { draft.name = name.value; });
      const contact = h('input', { maxlength: 120, value: draft.contact || user?.email || '', oninput: e => { draft.contact = e.target.value; } });
      const send = btn('שלחו, אשמח להיפגש', () => {
        if (!name.value.trim() || !contact.value.trim()) { err.textContent = 'צריך שם ודרך ליצור קשר.'; return; }
        run(send, err, async () => {
          if (!await login()) return;
          keepName(name.value.trim());
          await store.saveMeet({ ...draft, question: (draft.question || '').trim(), name: name.value.trim(), contact: contact.value.trim() });
          draft = {}; scrollTo(0, 0); go('#/meet');
        });
      }, 'primary');
      box.replaceChildren(...[progress, title(C.pages.contact), h('p', { class: 'hint' }, C.pages.contactSub), field('איך לקרוא לך?', name), field('טלפון או אימייל', contact), !member() && h('p', { class: 'hint' }, 'כדי לשמור על הפרטים שלך, כאן צריך להירשם.'), err, h('div', { class: 'row' }, send, back || '')].filter(Boolean));
    }
    if (focus) { scrollTo(0, 0); box.querySelector('h1').focus({ preventScroll: true }); }
  };
  step();
  return box;
}

const meetLines = m => QUESTIONS.map(q => { const v = q.text ? m[q.key] : label(optsOf(q.key), m[q.key]); return v && h('div', {}, h('b', {}, C.questions[q.key].q + ' '), v); }).filter(Boolean);

function meetSaved(m) {
  const err = errorLine(), done = m.status === 'connected';
  return [h('h1', {}, done ? 'התחברנו' : C.pages.thanks),
    h('p', {}, done ? 'חיברנו אותך לאנשים. שיהיה מפגש טוב.' : C.pages.thanksSub),
    h('div', { class: 'card' }, meetLines(m), m.question ? h('div', {}, h('b', {}, 'השאלה שלי: '), m.question) : null), err,
    h('div', { class: 'row' }, lnk('לעדכן', '#/meet/edit'),
      btn('למחוק את ההעדפות שלי', e => confirm('למחוק את ההעדפות ופרטי הקשר?') && run(e.currentTarget, err, async () => { await store.deleteMeet(); draft = {}; render(); }), 'link'))];
}

async function share(type, editId) {
  if (!Object.hasOwn(C.types, type || '')) return [h('h1', {}, C.pages.share), h('div', { class: 'doors two' }, Object.entries(C.types).map(([id, t]) => h('a', { class: 'door', href: '#/share/' + id }, h('b', {}, t.t), h('span', {}, t.s))))];
  if (editId && !user) return needLogin();
  const old = editId ? (await store.mine('shares')).find(s => s.id === editId) : null;
  if (editId && !old) return notFound();
  const spaces = [...(old?.spaces || [])], err = errorLine();
  const name = nameInput(old?.name);
  const title = h('input', { maxlength: 120, value: old?.title || '' });
  const body = h('textarea', { maxlength: 6000, value: old?.body || '' });
  const link = h('input', { type: 'url', dir: 'ltr', maxlength: 500, placeholder: 'https://', value: old?.link || '' });
  const paid = h('input', { type: 'checkbox', checked: !!old?.paid });
  const send = h('button', { class: 'primary' }, old ? 'לשמור' : 'לפרסם');
  return h('form', { novalidate: true, onsubmit: e => {
    e.preventDefault();
    const d = { type, spaces, paid: paid.checked, name: name.value.trim(), title: title.value.trim(), body: body.value.trim(), link: link.value.trim() };
    if (!d.name || !d.title || !d.body) { err.textContent = 'צריך שם, כותרת וכמה מילים.'; return; }
    if (d.link && !/^https?:\/\/.+/.test(d.link)) { err.textContent = 'קישור צריך להתחיל ב־https://'; return; }
    run(send, err, async () => {
      if (!await canPost()) return;
      keepName(d.name);
      if (old) { await store.editShare(old, d); return go('#/mine'); }
      const id = await store.addShare(d);
      go(LIBRARY.includes(type) ? '#/library' : '#/talk/' + id);
    });
  } }, h('h1', {}, C.types[type].t), h('p', {}, C.types[type].s), old?.note ? h('div', { class: 'card' }, h('b', {}, 'הזמנה לדבר: '), old.note) : null,
  field('כותרת', title), field('במילים שלך', body),
  type !== 'dream' && type !== 'heart' && field('קישור (לא חובה)', link),
  type === 'invite' && h('div', { class: 'chips' }, h('label', { class: 'chip' }, paid, h('span', {}, 'כרוך בתשלום'))),
  h('fieldset', {}, h('legend', {}, 'לאיזה מרחב חיים זה קשור? (לא חובה)'), chips(C.spaces, spaces)),
  field('איך לקרוא לך?', name), guestHint(), err, h('div', { class: 'row' }, send, lnk('ביטול', old ? '#/mine' : '#/share', '')));
}

function reportBtn(kind, id) {
  return btn('דיווח', () => {
    const err = errorLine(), reason = h('textarea', { maxlength: 500 });
    const send = btn('לשלוח דיווח', () => run(send, err, async () => {
      if (!await canPost()) return;
      try { await store.report({ kind, targetId: id, reason: reason.value.trim() }); } catch (e) { if (e.code !== 'permission-denied') throw e; err.textContent = 'כבר דיווחת על זה. תודה.'; return; }
      d.replaceChildren(h('p', {}, 'תודה. נקרא ונטפל.'), btn('סגירה', () => d.close()));
    }), 'primary');
    const d = h('dialog', { 'aria-label': 'דיווח', onclose: () => d.remove() }, h('h2', {}, 'דיווח'), field('מה לא מתאים כאן? (לא חובה)', reason), err, h('div', { class: 'row' }, send, btn('ביטול', () => d.close(), 'link')));
    document.body.append(d); d.showModal();
  }, 'link small');
}

const shareCard = (s, ...extra) => h('article', { class: 'card' },
  h('div', { class: 'tag' }, C.types[s.type]?.t, s.paid ? ' · כרוך בתשלום' : ''), h('h3', {}, s.title), h('div', { class: 'body' }, s.body),
  /^https?:\/\//.test(s.link) && h('p', {}, h('a', { href: s.link, target: '_blank', rel: 'noopener noreferrer' }, 'לקישור')),
  h('div', { class: 'hint' }, [s.name, label(C.spaces, s.spaces), day(s.createdAt)].filter(Boolean).join(' · ')), extra);

async function browse(title, sub, keep, salonView) {
  const all = (await store.published()).filter(s => keep(s.type)).sort((a, b) => b.createdAt - a.createdAt);
  const list = h('div', { 'aria-live': 'polite', class: salonView ? 'excerpts' : null }), pick = ['all'];
  const card = s => shareCard(s, h('div', { class: 'row' }, salonView && lnk(C.pages.readMore, '#/talk/' + s.id), reportBtn('shares', s.id)));
  const show = () => {
    const found = all.filter(s => pick[0] === 'all' || s.spaces.includes(pick[0]));
    list.replaceChildren(...(found.length ? found.map(card) : [h('div', { class: 'card' }, h('p', {}, C.pages.empty), lnk('לשתף', '#/share'))]));
  };
  show();
  return [h('h1', {}, title), h('p', {}, sub), salonView && h('h2', { class: 'question' }, C.pages.salonQuestion), chips({ all: 'הכול', ...C.spaces }, pick, show, true), salonView && lnk('לשתף משהו', '#/share', 'btn primary'), list];
}

const notFound = () => [h('h1', {}, 'זה כבר לא כאן'), lnk('לסלון', '#/salon')];

// תגובות בלי מילים: אחת לכל אדם, אפשר להחליף או לבטל. המספרים מופיעים רק בשיחה, לא ברשימת הסלון
async function reactionBar(shareId) {
  const err = errorLine(), bar = h('div', { class: 'reactions' });
  const draw = list => {
    const mine = list.find(r => r.uid === user?.uid)?.kind;
    bar.replaceChildren(...Object.entries(C.reactions).map(([kind, text]) => {
      const count = list.filter(r => r.kind === kind).length;
      const handleClick = e => run(e.currentTarget, err, async () => draw(await toggleReaction(shareId, kind, kind === mine)));
      return h('button', { type: 'button', class: 'reaction', 'aria-pressed': String(kind === mine), onclick: handleClick },
        reactionIcon(kind), text, count ? h('span', { class: 'count' }, count) : null);
    }));
  };
  draw(await store.reactions(shareId));
  return h('section', { class: 'react', 'aria-label': C.pages.react }, h('p', { class: 'hint' }, C.pages.react), bar, err);
}

async function toggleReaction(shareId, kind, isMine) {
  if (await canPost()) await (isMine ? store.unreact(shareId) : store.react(shareId, kind));
  return store.reactions(shareId);
}

async function talk(id) {
  const s = id && await store.share(id);
  if (!s || s.status !== 'published') return notFound();
  const list = (await store.comments(id)).sort((a, b) => a.createdAt - b.createdAt);
  const err = errorLine(), name = nameInput(), body = h('textarea', { maxlength: 3000 }), send = h('button', { class: 'primary' }, 'לשלוח');
  return [lnk('לסלון', '#/salon', ''), shareCard(s, h('div', { class: 'row' }, lnk('להיפגש סביב זה', '#/meet/' + id), reportBtn('shares', id))), await reactionBar(id),
    h('h2', {}, list.length ? 'השיחה' : 'עוד אין תגובות'),
    list.map(c => { const e1 = errorLine(); return h('div', { class: 'comment' }, h('b', {}, c.name), h('span', { class: 'hint' }, ' · ' + day(c.createdAt)), h('div', { class: 'body' }, c.body),
      user?.uid === c.uid ? btn('למחוק', e => confirm('למחוק את התגובה?') && run(e.currentTarget, e1, async () => { await store.remove('comments', c.id); render(); }), 'link small') : reportBtn('comments', c.id), e1); }),
    h('form', { novalidate: true, onsubmit: e => {
      e.preventDefault();
      const d = { shareId: id, name: name.value.trim(), body: body.value.trim() };
      if (!d.name || !d.body) { err.textContent = 'צריך שם וכמה מילים.'; return; }
      run(send, err, async () => { if (!await canPost()) return; keepName(d.name); await store.addComment(d); render(); });
    } }, field('מה עולה בך?', body), field('איך לקרוא לך?', name), guestHint(), err, send)];
}

// שורה שמתחילה ב"- " או "* " היא פריט ברשימה, ו-**מילים** מודגשות
const bold = s => s.split(/\*\*(.+?)\*\*/).map((x, i) => i % 2 ? h('b', {}, x) : x);
function rich(text) {
  const out = [];
  let ul = null;
  for (const line of text.split('\n').map(x => x.trim()).filter(Boolean)) {
    const item = line.match(/^[-*•]\s+(.+)/);
    if (!item) { ul = null; out.push(h('p', {}, bold(line))); continue; }
    if (!ul) out.push(ul = h('ul', {}));
    ul.append(h('li', {}, bold(item[1])));
  }
  return out;
}

const about = () => [h('h1', {}, C.pages.about), h('p', {}, lnk(C.pages.introAgain, '#/intro', '')), Object.values(C.about).filter(a => a.p1 || a.p2).map((a, i) => h('details', { open: i === 0 }, h('summary', {}, a.t),
  h('div', {}, [a.p1, a.p2].filter(Boolean).flatMap(rich)))), h('div', { class: 'row' }, lnk(C.doors.salon.t, '#/salon', 'btn primary'))];

const needLogin = () => [h('h1', {}, 'צריך להיכנס'), btn('כניסה', async () => { if (await login()) render(); }, 'primary')];
const STATUS = { published: 'מופיע באתר', hidden: 'לא מופיע כרגע. נשמח לדבר', review: 'מחכה לבדיקה של צוות הבית', pending: 'לא מופיע כרגע', talk: 'לא מופיע כרגע. נשמח לדבר' };

async function mine() {
  if (!user) return needLogin();
  const err = errorLine(), [shares, comments] = await Promise.all([store.mine('shares'), store.mine('comments')]);
  const del = (k, id) => btn('למחוק', e => confirm('למחוק?') && run(e.currentTarget, err, async () => { await store.remove(k, id); render(); }), 'link');
  const note = x => x.status !== 'published' && x.note ? h('p', {}, h('b', {}, 'הזמנה לדבר: '), x.note) : null;
  return [h('h1', {}, 'האזור שלי'), err,
    h('div', { class: 'row' }, user.admin && lnk('ניהול', '#/admin', 'btn primary'), lnk('העדפות המפגש שלי', '#/meet'), user.guest ? btn('להירשם', async () => { if (await login()) render(); })
      : btn('יציאה', async () => { draft = {}; localStorage.removeItem('bait-name'); await store.signOut(); go('#/choose'); }, 'link')),
    h('h2', {}, 'השיתופים שלי'), !shares.length && h('p', {}, 'עוד לא שיתפת כאן.'),
    shares.map(s => shareCard(s, h('p', {}, h('b', {}, STATUS[s.status])), note(s), h('div', { class: 'row' }, lnk('לערוך', `#/share/${s.type}/${s.id}`), del('shares', s.id)))),
    comments.length > 0 && h('h2', {}, 'התגובות שלי'),
    comments.map(c => h('div', { class: 'card' }, h('div', { class: 'body' }, c.body), c.status !== 'published' && h('p', {}, h('b', {}, STATUS[c.status])), note(c), h('div', { class: 'row' }, lnk('לשיחה', '#/talk/' + c.shareId), del('comments', c.id)))),
    !demo && member() && h('p', { class: 'hint' }, 'המזהה שלי: ', h('code', { dir: 'ltr' }, user.uid))];
}

/* ---------- ניהול ---------- */
const overlap = (a, b) => a.filter(x => b.includes(x));
function matches(m, all) {
  return all.filter(o => o.uid !== m.uid).map(o => {
    const sp = overlap(m.spaces, o.spaces), fm = overlap(m.format, o.format).filter(x => x in optsOf('format'));
    const time = overlap(m.times, o.times).length > 0 || [m, o].some(x => x.times.includes('flex'));
    const intent = m.intent[0] === o.intent[0] || [m, o].some(x => x.intent.includes('both'));
    const size = overlap(m.size, o.size).length > 0;
    return { o, sp, fm, score: sp.length && fm.length ? Math.min(sp.length, 3) * 2 + (time ? 2 : 0) + (size ? 1 : 0) + (intent ? 1 : 0) : 0 };
  }).filter(x => x.score).sort((a, b) => b.score - a.score).slice(0, 5);
}

async function admin(tab = 'reports') {
  if (!member()) return needLogin();
  if (!user.admin) return [h('h1', {}, 'האזור הזה לצוות הבית')];
  const tabs = { reports: 'דיווחים', content: 'שיתופים ותגובות', meets: 'מפגשים', texts: 'ניסוחים', site: 'הגדרות' };
  const views = { reports: adminReports, content: adminContent, meets: adminMeets, texts: adminTexts, site: adminSite };
  if (!Object.hasOwn(views, tab)) tab = 'reports';
  return [h('h1', {}, 'ניהול'), h('div', { class: 'chips' }, Object.entries(tabs).map(([id, t]) => lnk(t, '#/admin/' + id, 'btn' + (id === tab ? ' primary' : '')))), await views[tab]()];
}
const act = (err, fn) => e => run(e.currentTarget, err, async () => { await fn(); await render(); });

function moderate(kind, x, reports = []) {
  const err = errorLine(), live = x.status === 'published';
  const clear = () => Promise.all(reports.map(r => store.remove('reports', r.id)));
  const note = h('input', { maxlength: 1000, value: x.note, placeholder: 'מה צורם, ולמה נשמח לדבר' });
  return [h('p', {}, h('b', {}, STATUS[x.status])), reports.length > 0 && h('div', {}, h('b', {}, `דיווחים (${reports.length}): `), reports.map(r => r.reason || 'בלי הסבר').join(' · ')),
    live && field('הזמנה לדבר (הכותב יראה אותה באזור שלו)', note), err,
    h('div', { class: 'row' }, live ? [reports.length > 0 && btn('זה בסדר, להשאיר', act(err, clear), 'primary'), btn('להסתיר ולהזמין לדבר', act(err, async () => { await store.review(kind, x.id, 'hidden', note.value.trim()); await clear(); }))]
      : btn('להחזיר לאתר', act(err, async () => { await store.review(kind, x.id, 'published', ''); await clear(); }), 'primary'),
    btn('למחוק לתמיד', e => confirm('למחוק לתמיד? אי אפשר לשחזר.') && act(err, async () => { await store.remove(kind, x.id); await clear(); })(e), 'link'))];
}
const commentCard = (c, ...extra) => h('div', { class: 'card' }, h('div', { class: 'tag' }, 'תגובה'), h('b', {}, c.name), h('div', { class: 'body' }, c.body), lnk('לשיחה', '#/talk/' + c.shareId, ''), extra);
const itemCard = (kind, x, reports) => (kind === 'shares' ? shareCard : commentCard)(x, moderate(kind, x, reports));

async function adminReports() {
  const [reports, shares, comments] = await Promise.all(['reports', 'shares', 'comments'].map(k => store.all(k)));
  const out = [];
  for (const [kind, items] of [['shares', shares], ['comments', comments]]) for (const x of items) {
    const mineReports = reports.filter(r => r.kind === kind && r.targetId === x.id);
    if (mineReports.length || x.status === 'review') out.push(itemCard(kind, x, mineReports));
  }
  return out.length ? out : h('p', {}, 'אין דיווחים. שקט בבית.');
}

async function adminContent() {
  const [shares, comments] = await Promise.all([store.all('shares'), store.all('comments')]);
  const newest = (a, b) => b.createdAt - a.createdAt;
  return [h('h2', {}, `שיתופים (${shares.length})`), shares.sort(newest).map(s => itemCard('shares', s)), h('h2', {}, `תגובות (${comments.length})`), comments.sort(newest).map(c => itemCard('comments', c))];
}

async function adminMeets() {
  const meets = await store.allMeets();
  return [h('h2', {}, `רוצים להיפגש (${meets.length})`), meets.map(m => {
    const found = matches(m, meets), err = errorLine(), done = m.status === 'connected';
    return h('div', { class: 'card' }, h('h3', {}, m.name), h('div', { class: 'tag' }, done ? 'חובר' : 'מחכה לחיבור'),
      h('div', {}, h('b', {}, 'קשר: '), m.contact), meetLines(m), m.question ? h('div', {}, h('b', {}, 'שאלה: '), m.question) : null,
      h('div', {}, h('b', {}, 'מתאימים: '), found.length ? null : 'עוד אין', found.map(x => h('div', {}, `${x.o.name}: ${label(C.spaces, x.sp)} (${label(optsOf('format'), x.fm)}${x.o.place ? ', ' + x.o.place : ''})`))),
      err, btn(done ? 'להחזיר להמתנה' : 'לסמן: חובר', act(err, () => store.meetStatus(m.uid, done ? 'new' : 'connected'))));
  })];
}

function adminTexts() {
  const inputs = {}, err = errorLine();
  const save = btn('לשמור את הניסוחים', () => run(save, err, async () => {
    const values = {};
    for (const [path, el] of Object.entries(inputs)) { const v = el.value.trim(); if (v && v !== DEFAULTS[path]) values[path] = v; }
    await store.saveTexts(values);
    settings.texts = values; applyTexts(values); drawBrand(); drawNav(current);
    for (const [path, el] of Object.entries(inputs)) if (!el.value.trim()) el.value = DEFAULTS[path];
    err.textContent = 'נשמר.';
  }), 'primary');
  return [h('p', {}, 'משנים ולוחצים שמירה. מי שמשאיר שדה ריק מקבל בחזרה את הנוסח המקורי.'),
    Object.entries(GROUPS).map(([g, title]) => h('details', { class: 'edit' }, h('summary', {}, title), h('div', {}, Object.entries(DEFAULTS).filter(([p]) => p.startsWith(g + '.')).map(([p, original]) => {
      const v = settings.texts[p] || original;
      return inputs[p] = h('textarea', { maxlength: 2000, rows: Math.ceil(v.length / 70) || 3, 'aria-label': original || EMPTY, placeholder: original ? '' : EMPTY, value: v });
    })))), err, h('div', { class: 'row' }, save)];
}

const EMPTY = 'פסקה נוספת, לא חובה';

function adminSite() {
  const err = errorLine();
  return [h('div', { class: 'card' }, h('h3', {}, 'לשתף ולהגיב בלי הרשמה'), h('p', {}, settings.guests ? 'פתוח: כל מי שנכנס יכול לשתף ולהגיב.' : 'סגור: רק מי שנרשם יכול לשתף ולהגיב.'), err,
    btn(settings.guests ? 'לסגור' : 'לפתוח', act(err, async () => { await store.setGuests(!settings.guests); settings.guests = !settings.guests; })))];
}

/* ---------- ניווט ---------- */
const routes = { intro, choose, meet, share, talk, about, mine, admin,
  library: () => browse(C.pages.library, C.pages.librarySub, t => LIBRARY.includes(t)),
  salon: () => browse(C.pages.salon, C.pages.salonSub, t => !LIBRARY.includes(t), true) };

function drawAccount() {
  $('account').replaceChildren(...[user && lnk('האזור שלי', '#/mine'), !user && btn('כניסה', async () => { if (await login() && !['meet', 'share', 'talk'].includes(current)) render(); })].filter(Boolean));
}
function drawBrand() { $('brandName').textContent = C.brand.name; $('brandLine').textContent = C.brand.line; }
function drawNav(page) {
  $('nav').hidden = page === 'intro';
  $('nav').replaceChildren(...Object.entries(C.nav).map(([p, t]) => h('a', { href: '#/' + p, 'aria-current': (p === page || (p === 'salon' && page === 'talk')) && 'page' }, t)));
}

async function render() {
  const id = ++renderId;
  let [page, ...args] = location.hash.replace(/^#\/?/, '').split('/');
  if (!Object.hasOwn(routes, page)) page = localStorage.getItem('bait-seen') ? 'choose' : 'intro';
  let out;
  try { out = await routes[page](...args); } catch (e) { console.error(e); out = [h('h1', {}, 'משהו לא נטען'), btn('לנסות שוב', render)]; }
  if (id !== renderId) return;
  current = page;
  $('main').replaceChildren(...[out].flat(9).filter(Boolean));
  drawNav(page); drawAccount();
  const heading = $('main').querySelector('h1, h3')?.textContent;
  document.title = heading && !['intro', 'choose'].includes(page) ? `${heading} · ${C.brand.name}` : C.brand.name;
}

addEventListener('hashchange', async () => { scrollTo(0, 0); await render(); $('main').focus({ preventScroll: true }); });
$('demo').hidden = !demo;
try { settings = await store.settings(); } catch (e) { console.warn(e); }
applyTexts(settings.texts);
drawBrand();

let first = true;
store.watch(u => {
  const changed = u?.uid !== user?.uid || u?.guest !== user?.guest;
  user = u;
  // לא מרעננים באמצע שליחה או כניסה, כדי לא לאבד טופס שמולא
  if (first || (changed && !busy && !document.querySelector('dialog[open]'))) { first = false; render(); } else drawAccount();
});
