// כלי עזר לבניית המסך: יצירת רכיבים, כפתורים, שדות, הודעות שגיאה וטקסט עשיר.
// בלי מצב של האתר ובלי גישה לנתונים, כך שכל מסך יכול להשתמש בהם.
export function h(tag, props, ...kids) {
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
export const btn = (text, onclick, cls) => h('button', { type: 'button', class: cls, onclick }, text);
export const lnk = (text, href, cls = 'btn') => h('a', { href, class: cls }, text);
export const field = (label, el) => h('label', { class: 'f' }, h('span', {}, label), el);
export const errorLine = () => h('p', { class: 'err', role: 'alert' });
export const label = (map, ids) => (ids || []).map(i => map[i]).filter(Boolean).join(' · ');
export const day = ms => ms ? new Date(ms).toLocaleDateString('he-IL') : '';

// השם שכל אחד בוחר לעצמו, לא השם מ-Google
export const savedName = () => localStorage.getItem('bait-name') || '';
export const keepName = n => localStorage.setItem('bait-name', n);
export const nameInput = v => h('input', { maxlength: 60, autocomplete: 'nickname', value: v || savedName() });

let chipGroup = 0;
export function chips(opts, selected, onchange, single) {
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
let busy = 0;
export const isBusy = () => busy > 0;

export async function run(button, err, fn) {
  button.disabled = true; err.textContent = ''; busy++;
  try { await fn(); } catch (e) {
    console.error(e);
    err.textContent = ERRORS[e.code] || 'משהו לא הסתדר. אפשר לנסות שוב.';
  } finally { busy--; button.disabled = false; }
}

// שורה שמתחילה ב"- " או "* " היא פריט ברשימה, ו-**מילים** מודגשות
export const bold = s => s.split(/\*\*(.+?)\*\*/).map((x, i) => i % 2 ? h('b', {}, x) : x);
export function rich(text) {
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

// טיוטה שנשמרת בדפדפן בזמן הכתיבה, כדי שמעבר לעמוד אחר או רענון לא ימחקו אותה.
// fields: שדות טקסט, picks: מערכים של בחירות (צ'יפים). קוראים לה לפני שבונים את הצ'יפים.
const DRAFT_MAX_AGE = 30 * 24 * 60 * 60 * 1000;
export function keepDraft(key, fields, picks = {}) {
  const storageKey = 'bait-draft-' + key;
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch { saved = null; }
  const fresh = saved && Date.now() - saved.savedAt < DRAFT_MAX_AGE;
  if (fresh) {
    for (const [k, el] of Object.entries(fields)) if (typeof saved.fields?.[k] === 'string') el.value = saved.fields[k];
    for (const [k, list] of Object.entries(picks)) if (Array.isArray(saved.picks?.[k])) list.splice(0, list.length, ...saved.picks[k]);
  }
  const save = () => {
    const values = Object.fromEntries(Object.entries(fields).map(([k, el]) => [k, el.value]));
    const empty = Object.values(values).every(v => !v.trim()) && Object.values(picks).every(list => !list.length);
    if (empty) localStorage.removeItem(storageKey);
    else localStorage.setItem(storageKey, JSON.stringify({ savedAt: Date.now(), fields: values, picks }));
  };
  return {
    save,
    clear: () => localStorage.removeItem(storageKey),
    note: () => fresh ? h('p', { class: 'hint draft-note' }, 'המשכת מאיפה שעצרת. מה שכותבים כאן נשמר בדפדפן הזה עד השליחה.') : null,
  };
}
