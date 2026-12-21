// הפתיחה: לחיצה בכל מקום ממשיכה, ודלג
import { cmd, js, shot, W, errs, BASE, finish } from './harness.mjs';
const say=()=>js("return document.querySelector('.say')?.innerText.replace(/\\s+/g,' ')||location.hash");
await cmd('Page.navigate',{url:BASE+'?demo#/intro'});await W(3000);const seen=[await say()];
for(let i=0;i<4;i++){await js("document.querySelector('.say').click()");await W(400);seen.push(await say())}
console.log(seen.join('\n'));
await js("location.hash='#/about'");await W(800);console.log('about link:',await js("return document.querySelector('main a[href=\"#/intro\"]')?.textContent"));
await js("location.hash='#/intro'");await W(800);await js("[...document.querySelectorAll('button')].find(b=>b.textContent=='דלג').click()");await W(500);console.log('skip ->',await js("return location.hash"));
await finish();