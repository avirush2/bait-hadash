// דפדפן Edge נסתר שהבדיקות שולטות בו. מריצים קודם את השרת המקומי: node dev-server.mjs
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
// צילומי מסך נשמרים כאן (לא נכנסים ל-git)
const here = path.join(import.meta.dirname, 'screenshots');
mkdirSync(here, { recursive: true });
const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync);
const p = spawn(exe, ['--headless=new', '--remote-debugging-port=9333', '--user-data-dir=' + mkdtempSync(path.join(os.tmpdir(), 'bait-test-')), '--no-first-run', '--window-size=1024,800', 'about:blank']);
const W = ms => new Promise(r => setTimeout(r, ms));
let t; for (let i = 0; i < 40 && !t; i++) { await W(300); try { t = (await (await fetch('http://127.0.0.1:9333/json')).json()).find(x => x.type === 'page'); } catch {} }
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let n = 0; const wait = {}; const errs = [];
ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) wait[d.id](d.result || d.error); if (d.method === 'Runtime.exceptionThrown') errs.push(d.params.exceptionDetails.exception?.description); if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errs.push(JSON.stringify(d.params.args.map(a => a.description || a.value))); };
const cmd = (method, params = {}) => new Promise(r => { wait[++n] = r; ws.send(JSON.stringify({ id: n, method, params })); });
const js = async e => { const r = await cmd('Runtime.evaluate', { expression: `(async()=>{${e}})()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) return 'FAIL ' + r.exceptionDetails.exception?.description; return r.result?.value; };
const shot = async f => writeFileSync(path.join(here, f), Buffer.from((await cmd('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
await cmd('Runtime.enable'); await cmd('Page.enable');

// בדיקה שנתקעת לא משאירה דפדפן נסתר שתופס את הפורט
setTimeout(() => { console.log('TIMEOUT'); p.kill(); process.exit(2); }, 120000).unref();

export { cmd, js, shot, W, errs };
export const BASE = process.env.BASE || 'http://localhost:5173/';
export async function finish() { console.log('ERRORS', errs); await cmd('Browser.close'); p.kill(); process.exit(errs.length ? 1 : (process.exitCode || 0)); }
