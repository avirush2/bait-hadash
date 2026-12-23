// טיוטות: מה שנכתב נשאר אחרי מעבר לעמוד אחר, ונמחק אחרי שליחה
import { cmd, js, W, BASE, finish } from './harness.mjs';

await cmd('Page.navigate', { url: BASE + '?demo#/choose' }); await W(2500);
await js(`localStorage.clear();localStorage.setItem('bait-seen','1');location.hash='#/choose';location.reload()`); await W(3000);
const G = hash => js(`location.hash='${hash}';await new Promise(r=>setTimeout(r,700))`);
const L = t => `[...document.querySelectorAll('label')].find(l=>l.textContent.startsWith('${t}'))`;
const type = (t, v) => js(`const e=${L(t)}.querySelector('input,textarea');e.value='${v}';e.dispatchEvent(new Event('input',{bubbles:true}))`);
const value = t => js(`return ${L(t)}.querySelector('input,textarea').value`);
const checks = {};
const check = (name, ok, seen) => { checks[name] = ok ? 'ok' : 'FAILED: ' + JSON.stringify(seen); };

// שיתוף: כותבים, יוצאים, חוזרים
await G('#/share/dream');
check('no note on a fresh form', !(await js(`return !!document.querySelector('.draft-note')`)));
await type('כותרת', 'גינה על הגג'); await type('במילים שלך', 'חלמתי על גינה');
await js(`${L('מזון וקיימות')}.querySelector('input').click()`);
await G('#/salon'); await G('#/share/dream');
check('share title kept', await value('כותרת') === 'גינה על הגג', await value('כותרת'));
check('share body kept', await value('במילים שלך') === 'חלמתי על גינה');
check('share space kept', await js(`return ${L('מזון וקיימות')}.querySelector('input').checked`));
check('note shown', await js(`return !!document.querySelector('.draft-note')`));
check('other type untouched', (await G('#/share/idea'), await value('כותרת')) === '');

// שליחה מנקה את הטיוטה
await G('#/share/dream'); await type('איך לקרוא לך', 'רוח');
await js(`[...document.querySelectorAll('main button')].find(b=>b.textContent==='לפרסם').click();await new Promise(r=>setTimeout(r,1500))`);
const talk = await js(`return location.hash`);
await G('#/share/dream');
check('cleared after publish', await value('כותרת') === '', await value('כותרת'));

// תגובה בשיחה
await G(talk); await type('מה עולה בך', 'כמה יפה'); await G('#/salon'); await G(talk);
check('comment kept', await value('מה עולה בך') === 'כמה יפה');

// הצטרפות: בחירות וטקסט
await G('#/join');
await js(`${L('פיתוח תוכן')}.querySelector('input').click();${L('באופן קבוע')}.querySelector('input').click()`);
await type('משהו אחר', 'לבשל');
await G('#/choose'); await G('#/join');
check('join picks kept', await js(`return ${L('פיתוח תוכן')}.querySelector('input').checked && ${L('באופן קבוע')}.querySelector('input').checked`));
check('join space pick visible', await js(`return document.querySelectorAll('.join-area [hidden]').length===0`));
check('join text kept', await value('משהו אחר') === 'לבשל');

console.log(JSON.stringify(checks, null, 1));
if (Object.values(checks).some(v => v !== 'ok')) process.exitCode = 1;
await finish();
