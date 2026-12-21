// תקציר בסלון ותגובות בלי מילים
import { cmd, js, shot, W, errs, BASE, finish } from './harness.mjs';

const body=Array.from({length:12},(_,i)=>'שורה '+(i+1)+' של שיתוף ארוך שממשיך ומתפרש על פני כמה שורות במסך').join('\n');
await cmd('Emulation.setDeviceMetricsOverride',{width:375,height:812,deviceScaleFactor:1,mobile:true});
await cmd('Page.navigate',{url:BASE+'?demo#/choose'});await W(2500);
await js("localStorage.clear();localStorage.setItem('bait-seen','1');localStorage.setItem('demo-shares',JSON.stringify([{id:'s1',uid:'other',type:'dream',title:'גינה קהילתית',body:"+JSON.stringify(body)+",spaces:['food'],name:'רוח',status:'published',createdAt:Date.now()}]));location.hash='#/salon';location.reload()");await W(3000);
const o={};
o.clamped=await js("const b=document.querySelector('.excerpts .body');return b.scrollHeight>b.clientHeight+5");
o.salonLink=await js("return document.querySelector('.excerpts a[href^=\"#/talk\"]').textContent");
o.salonHasReactions=await js("return !!document.querySelector('.excerpts .reaction')");
await js("document.querySelector('.excerpts .card').scrollIntoView({block:'center'})");await W(400);await shot('salon-excerpt.png');
await js("document.querySelector('.excerpts a[href^=\"#/talk\"]').click()");await W(1500);
o.fullBody=await js("const b=document.querySelector('.card .body');return b.scrollHeight<=b.clientHeight+5");
const st=()=>js("return [...document.querySelectorAll('.reaction')].map(b=>b.textContent+(b.getAttribute('aria-pressed')=='true'?'*':'')).join(' | ')");
o.before=await st();
const click=t=>js("[...document.querySelectorAll('.reaction')].find(b=>b.textContent.startsWith('"+t+"')).click()");
await click('תודה');await W(1500);o.afterThanks=await st();o.user=await js("return localStorage['demo-user']");
await click('מזדהה');await W(800);o.switched=await st();
await click('מזדהה');await W(800);o.removed=await st();
await js("localStorage.setItem('demo-reactions',JSON.stringify([{uid:'a',shareId:'s1',kind:'inspired'},{uid:'b',shareId:'s1',kind:'inspired'}]))");await click('מאתגר');await W(800);o.withOthers=await st();
await js("document.querySelector('.react').scrollIntoView({block:'center'})");await W(400);await shot('talk-reactions.png');await cmd('Emulation.setDeviceMetricsOverride',{width:375,height:812,deviceScaleFactor:3,mobile:true});await W(300);await shot('talk-zoom.png');
await js("location.hash='#/salon'");await W(1200);o.salonStillNoCounts=await js("return !document.querySelector('.excerpts .count')");
o.overflow=await js('return document.documentElement.scrollWidth-innerWidth');
console.log(JSON.stringify(o,null,1));await finish();