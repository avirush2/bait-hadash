// משוב, הצטרפות לגנני הבית, וטאב הפניות בניהול
import { cmd, js, shot, W, BASE, finish } from './harness.mjs';

await cmd('Emulation.setDeviceMetricsOverride', { width: 375, height: 812, deviceScaleFactor: 1, mobile: true });
await cmd('Page.navigate', { url: BASE + '?demo#/choose' }); await W(2500);
await js(`localStorage.clear();localStorage.setItem('bait-seen','1');location.hash='#/salon';location.reload()`); await W(3000);
const helpers = () => js(`window.confirm=()=>true;window.W=(ms=400)=>new Promise(r=>setTimeout(r,ms));window.T=()=>document.querySelector('main').innerText;
window.B=async t=>{const b=[...document.querySelectorAll('dialog[open] button, main button, main a')].find(x=>x.textContent===t);if(!b)throw new Error('no '+t);b.click();await W(600)};
window.L=t=>[...document.querySelectorAll('label')].find(l=>l.textContent.startsWith(t))`);
await helpers();

const checks = {};
const check = (name, ok, seen) => { checks[name] = ok ? 'ok' : 'FAILED: ' + JSON.stringify(seen); };

// משוב מעמוד הסלון
const line = await js(`return document.querySelector('.feedback-line')?.textContent`);
check('feedback line on salon', line === 'משהו חסר או לא עובד? לכתוב לנו', line);
await js(`document.querySelector('.feedback-line button').click();await W();await B('לשלוח')`);
check('empty feedback blocked', await js(`return document.querySelector('dialog .err').textContent`) === 'צריך כמה מילים.');
await js(`document.querySelector('dialog textarea').value='הכפתור לא ברור';await B('לשלוח');await W(800)`);
const sent = await js(`return document.querySelector('dialog').innerText`);
check('feedback sent', sent.includes('תודה! הגיע אלינו.'), sent);
await js(`await B('סגירה')`);

// דלת ההצטרפות סגורה כברירת מחדל, אבל העמוד נגיש
await js(`location.hash='#/choose';await W()`);
check('join door hidden', !(await js(`return T().includes('לגנני הבית')`)));
await js(`location.hash='#/join';await W(800)`);
check('space pick hidden at first', await js(`return [...document.querySelectorAll('.join-area [hidden]')].length===1`));
await js(`L('פיתוח תוכן במרחבי החיים').querySelector('input').click();await W(200)`);
check('space pick shows for content', await js(`return document.querySelectorAll('.join-area [hidden]').length===0`));
await js(`L('מזון וקיימות').querySelector('input').click();L('אירוח בסלון').querySelector('input').click();L('כמה שעות בחודש').querySelector('input').click()`);
await js(`await B('אני רוצה להצטרף')`);
check('join needs name and contact', await js(`return T().includes('צריך שם ודרך לחזור אליך.')`));
await js(`L('איך לקרוא לך').querySelector('input').value='דפנה';L('איך לחזור אליך').querySelector('input').value='050-0000000';await B('אני רוצה להצטרף');await W(800)`);
check('join sent', await js(`return T().includes('תודה! נחזור אליך בקרוב.')`));
await shot('join.png');

// ניהול: כניסה להדגמה, פניות, מתג הדלת
await js(`location.hash='#/admin/inbox';await W(800);await B('כניסה');await W(400);await B('כניסה להדגמה');await W(1200);location.hash='#/admin/inbox';await W(1200)`);
const inbox = await js(`return T()`);
check('inbox lists both', inbox.includes('פניות (2, 2 חדשות)') && inbox.includes('דפנה') && inbox.includes('הכפתור לא ברור') && inbox.includes('מזון וקיימות') && inbox.includes('כמה שעות בחודש'), inbox.slice(0, 300));
check('no feedback line in admin', !(await js(`return !!document.querySelector('.feedback-line')`)));
await js(`const c=[...document.querySelectorAll('main .card')].find(c=>c.innerText.includes('דפנה'));c.querySelector('select').value='talked';c.querySelector('input').value='דיברנו בטלפון';[...c.querySelectorAll('button')].find(b=>b.textContent==='לשמור').click();await W(600)`);
await js(`location.reload()`); await W(2500); await helpers(); await js(`location.hash='#/admin/inbox';await W(1200)`);
check('status saved', await js(`const c=[...document.querySelectorAll('main .card')].find(c=>c.innerText.includes('דפנה'));return c.querySelector('select').value+'|'+c.querySelector('input').value`) === 'talked|דיברנו בטלפון');
await js(`const c=[...document.querySelectorAll('main .card')].find(c=>c.innerText.includes('הכפתור'));[...c.querySelectorAll('button')].find(b=>b.textContent==='למחוק').click();await W(800)`);
check('feedback deleted', !(await js(`return T().includes('הכפתור לא ברור')`)));
await js(`location.hash='#/admin/site';await W(800);const c=[...document.querySelectorAll('main .card')].find(c=>c.innerText.includes('לגנני הבית'));[...c.querySelectorAll('button')].find(b=>b.textContent==='לפתוח').click();await W(1000)`);
check('guests switch kept', await js(`return localStorage['demo-guests']!=='false'`));
await js(`location.hash='#/choose';await W(800)`);
check('join door shown when open', await js(`return T().includes('לגנני הבית')`));
check('no overflow', await js(`return document.documentElement.scrollWidth-innerWidth`) === 0);

console.log(JSON.stringify(checks, null, 1));
if (Object.values(checks).some(v => v !== 'ok')) process.exitCode = 1;
await finish();
