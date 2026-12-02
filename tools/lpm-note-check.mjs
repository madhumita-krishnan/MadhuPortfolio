// Real-touch check of the Low Power note (her 2026-12-01): it hangs under the header, rides up with it, never leaves by itself or on a tap,
// only a flick up sends it away. Run: URL=http://localhost:4191/driftwood-top.html node tools/lpm-note-check.mjs
import { spawn } from 'node:child_process';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', PORT = 9497, sleep = ms => new Promise(r => setTimeout(r, ms));
const URL = (process.env.URL || 'http://localhost:4191/driftwood-top.html') + '?lpm';
const p = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, '--user-data-dir=/private/tmp/claude-501/lpm-note-prof', '--no-first-run', '--mute-audio', 'about:blank'], { stdio: 'ignore' });
let url; for (let i = 0; i < 60 && !url; i++) { try { url = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find(t => t.type === 'page')?.webSocketDebuggerUrl } catch { } await sleep(200) }
const ws = new WebSocket(url); let id = 0; const pend = new Map(), errs = [];
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id) } if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description?.slice(0, 160)) };
await new Promise(r => ws.onopen = r);
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })) });
const ev = async x => (await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true })).result?.result?.value;
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 402, height: 874, deviceScaleFactor: 3, mobile: true });
await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
await send('Page.navigate', { url: URL }); await sleep(5000);
const touch = async (pts, ms = 160) => { await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pts[0]] }); for (const q of pts.slice(1)) { await sleep(ms / pts.length); await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [q] }) } await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) };
const note = () => ev(`(function(){var t=document.querySelector('.v-lpm'),n=document.querySelector('nav.pill');if(!t)return null;var r=t.getBoundingClientRect(),q=n&&n.getBoundingClientRect();return {top:Math.round(r.top),bottom:Math.round(r.bottom),cx:Math.round(r.left+r.width/2),cy:Math.round(r.top+r.height/2),nav:q?Math.round(q.bottom):null}})()`);
const rows = []; let fails = 0; const check = (name, ok, info) => { if (!ok) fails++; rows.push(`${ok ? 'PASS' : 'FAIL'}  ${name.padEnd(46)} ${JSON.stringify(info)}`) };
// bring a refused clip on screen and tap it
const c = await ev(`(function(){var v=[...document.querySelectorAll('video')].find(v=>v.getBoundingClientRect().height>80&&!v.closest('.cs-hero'));v.scrollIntoView({block:'center',behavior:'instant'});return true})()`);
await sleep(2500);
const box = await ev(`(function(){var v=[...document.querySelectorAll('video')].find(v=>{var b=v.getBoundingClientRect();return b.height>80&&b.top>100&&b.bottom<innerHeight-100});var b=v.getBoundingClientRect();return {x:b.left+b.width/2,y:b.top+b.height/2}})()`);
await touch([{ x: box.x, y: box.y }], 40); await sleep(900);
let a = await note(); check('note shows after tapping a held clip', !!a, a);
if (a) check('it sits under the header', a.nav == null || Math.abs(a.top - (a.nav + 8)) <= 3 || a.top <= 60, a);
// scroll down a little: the header hides, the note rides up with it
await touch([{ x: 200, y: 700 }, { x: 200, y: 620 }, { x: 200, y: 540 }, { x: 200, y: 460 }], 240); await sleep(1200);
let b = await note(); check('header hides → note rides up, still there', !!b && b.top < (a ? a.top : 999) && b.top >= 0, b);
await sleep(7000);
let c2 = await note(); check('still there 7s later (never leaves by itself)', !!c2, c2);
if (c2) { await touch([{ x: c2.cx, y: c2.cy }], 40); await sleep(900) }
let d = await note(); check('a tap does not send it away', !!d, d);
if (d) { await touch([{ x: d.cx, y: d.cy }, { x: d.cx + 90, y: d.cy + 4 }, { x: d.cx + 180, y: d.cy + 6 }], 160); await sleep(900) }
let e = await note(); check('a sideways swipe does not send it away', !!e && Math.abs(e.cy - d.cy) < 6, e);
// scroll up: the header plops back, the note follows it down
await touch([{ x: 200, y: 400 }, { x: 200, y: 460 }, { x: 200, y: 520 }], 200); await sleep(1200);
let f = await note(); check('header back → note back under it', !!f && (f.nav == null || Math.abs(f.top - (f.nav + 8)) <= 3), f);
if (f) { await touch([{ x: f.cx, y: f.cy }, { x: f.cx, y: f.cy - 30 }, { x: f.cx, y: f.cy - 70 }], 120); await sleep(900) }
let g = await note(); check('a flick up sends it away', g === null, g);
console.log(rows.join('\n')); console.log(errs.length ? 'PAGE ERRORS: ' + errs.join(' | ') : 'no page errors'); console.log(fails ? fails + ' FAILED' : 'ALL PASS');
ws.close(); p.kill();
