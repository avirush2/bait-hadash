// משוב על האתר, הצטרפות לגנני הבית, וטאב "פניות" בניהול שמקבל את שניהם.
// כל הפניות נקראות רק בידי מנהלים (ראו match /messages ב-firestore.rules).
import { C } from './content.js';
import { store } from './store.js';
import { h, btn, field, errorLine, label, day, savedName, keepName, chips, run, rich, keepDraft } from './ui.js';

const KIND = { feedback: 'משוב', join: 'הצטרפות' };
const STATUS = { new: 'חדש', talked: 'דיברנו', progress: 'בתהליך' };
const textInput = (max, attrs = {}) => h('input', { maxlength: max, ...attrs });
const areaItems = area => Object.fromEntries(Object.entries(area.items).map(([id, t]) => [`${area.key}.${id}`, t]));
const joinAreas = () => Object.entries(C.join.areas).map(([key, area]) => ({ ...area, key }));
const allJoinItems = () => Object.assign({}, ...joinAreas().map(areaItems));

// השורה השקטה בתחתית כל עמוד
export const feedbackLine = ensureSignedIn => h('p', { class: 'feedback-line' }, btn(C.feedback.link, () => openFeedback(ensureSignedIn), 'link small'));

function openFeedback(ensureSignedIn) {
  const err = errorLine(), body = h('textarea', { maxlength: 3000, rows: 5 });
  const name = textInput(60, { autocomplete: 'nickname', value: savedName() }), contact = textInput(200, { dir: 'auto' });
  const send = h('button', { class: 'primary' }, 'לשלוח');
  const dialog = h('dialog', { 'aria-label': C.feedback.title, onclose: () => dialog.remove() });
  const draft = keepDraft('feedback', { body, contact });
  const form = h('form', { novalidate: true, oninput: draft.save, onsubmit: e => {
    e.preventDefault();
    if (!body.value.trim()) { err.textContent = 'צריך כמה מילים.'; return; }
    run(send, err, async () => {
      if (!await ensureSignedIn()) return;
      await store.sendMessage({ kind: 'feedback', body: body.value.trim(), name: name.value.trim(), contact: contact.value.trim(),
        path: location.hash.slice(0, 200), areas: [], spaces: [], time: '', other: '' });
      draft.clear();
      form.replaceChildren(h('p', {}, C.feedback.sent), btn('סגירה', () => dialog.close(), 'primary'));
    });
  } }, field(C.feedback.body, body), field(C.feedback.name, name), field(C.feedback.contact, contact), err,
  h('div', { class: 'row' }, send, btn('ביטול', () => dialog.close(), 'link')));
  dialog.append(h('h2', {}, C.feedback.title), form);
  document.body.append(dialog); dialog.showModal();
}

export function joinPage(ensureSignedIn) {
  const picked = [], spaces = [], time = [];
  const err = errorLine(), send = h('button', { class: 'primary' }, C.join.send);
  const other = h('textarea', { maxlength: 1000, rows: 3 }), words = h('textarea', { maxlength: 2000, rows: 3 });
  const name = textInput(60, { autocomplete: 'nickname', value: savedName() }), contact = textInput(200, { dir: 'auto' });
  const draft = keepDraft('join', { other, words, contact }, { picked, spaces, time });
  // בחירת מרחב חיים מופיעה רק למי שבחר לפתח תוכן
  const spacePick = h('div', { hidden: true }, h('p', { class: 'hint' }, C.join.spaces), chips(C.spaces, spaces));
  const syncSpaces = () => { spacePick.hidden = !picked.includes('content.develop'); };
  const areas = joinAreas().map(area => h('section', { class: 'join-area' }, h('h3', {}, area.t),
    chips(areaItems(area), picked, syncSpaces), area.key === 'content' ? spacePick : null));

  syncSpaces();
  const form = h('form', { novalidate: true, oninput: draft.save, onchange: draft.save, onsubmit: e => {
    e.preventDefault();
    if (!name.value.trim() || !contact.value.trim()) { err.textContent = C.join.missing; return; }
    run(send, err, async () => {
      if (!await ensureSignedIn()) return;
      keepName(name.value.trim());
      await store.sendMessage({ kind: 'join', body: words.value.trim(), name: name.value.trim(), contact: contact.value.trim(), path: '',
        areas: [...picked], spaces: picked.includes('content.develop') ? [...spaces] : [], time: time[0] || '', other: other.value.trim() });
      draft.clear();
      form.replaceChildren(h('p', { class: 'card' }, C.join.sent));
    });
  } }, areas, field(C.join.other, other),
  h('h3', {}, C.join.time), chips(C.join.times, time, null, true),
  field(C.join.words, words), field(C.join.name, name), field(C.join.contact, contact), err, send);

  return [h('h1', {}, C.join.title), rich(C.join.intro), draft.note(), form];
}

/* ---------- ניהול: פניות ---------- */
export async function adminInbox() {
  const all = (await store.all('messages')).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const fresh = all.filter(m => (m.status || 'new') === 'new').length;
  return [h('h2', {}, `פניות (${all.length}${fresh ? `, ${fresh} חדשות` : ''})`),
    all.length ? all.map(messageCard) : h('p', {}, 'עוד אין פניות.')];
}

function messageCard(m) {
  const err = errorLine(), card = h('div', { class: 'card' });
  const status = h('select', { 'aria-label': 'סטטוס' }, Object.entries(STATUS).map(([id, t]) => h('option', { value: id, selected: id === (m.status || 'new') }, t)));
  const note = h('input', { maxlength: 1000, value: m.note || '', 'aria-label': 'הערה שלי' });
  const save = btn('לשמור', e => run(e.currentTarget, err, async () => {
    await store.updateMessage(m.id, { status: status.value, note: note.value.trim() });
    err.textContent = 'נשמר.';
  }), 'small');
  const remove = btn('למחוק', e => confirm('למחוק את הפנייה לתמיד?') && run(e.currentTarget, err, async () => {
    await store.remove('messages', m.id); card.remove();
  }), 'link small');
  card.append(...[h('div', { class: 'tag' }, KIND[m.kind] || m.kind, ' · ', day(m.createdAt)), ...messageDetails(m),
    h('div', { class: 'row' }, status, field('הערה שלי', note), save, remove), err].filter(Boolean));
  return card;
}

function messageDetails(m) {
  const line = (title, value) => value ? h('div', {}, h('b', {}, title + ': '), value) : null;
  return [
    m.name && h('h3', {}, m.name), line('קשר', m.contact),
    line('תחומים', label(allJoinItems(), m.areas)), line('מרחבי חיים', label(C.spaces, m.spaces)),
    line('זמן', C.join.times[m.time]), line('משהו אחר', m.other),
    m.body && h('div', { class: 'body' }, m.body), line('נשלח מהעמוד', m.path),
  ];
}
