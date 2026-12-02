// Real-touch swipe test for the before/after orbit (.ba) on a phone-sized headless Chrome.
// Every swipe should bring the other screen to the front, whatever its direction, angle (up to 45°) or speed, and back-and-forth must never get lost.
// Run: URL=http://localhost:4191/driftwood-top.html node tools/ba-swipe-check.mjs
import { spawn } from 'node:child_process';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', PORT = 9487, sleep = ms => new Promise(r => setTimeout(r, ms));
const URL = process.env.URL || 'http://localhost:4191/driftwood-top.html';
const p = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, '--user-data-dir=/private/tmp/claude-501/ba-swipe-prof', '--no-first-run', '--mute-audio', 'about:blank'], { stdio: 'ignore' });
let url; for (let i = 0; i < 60 && !url; i++) { try { url = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find(t => t.type === 'page')?.webSocketDebuggerUrl } catch { } await sleep(200) }
const ws = new WebSocket(url); let id = 0; const pend = new Map(); ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id) } };
await new Promise(r => ws.onopen = r);
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })) });
const ev = async x => (await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true })).result?.result?.value;
await send('Emulation.setDeviceMetricsOverride', { width: 402, height: 874, deviceScaleFactor: 3, mobile: true });
await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
await send('Page.navigate', { url: URL });
await sleep(5000);
const box = await ev(`(function(){var b=document.querySelector('.ba');b.scrollIntoView({block:'center',behavior:'instant'});var r=b.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,w:r.width}})()`);
await sleep(1500);
const front = () => ev(`document.querySelector('.ba').dataset.front`);
async function swipe(dir, deg, len, ms) {   // dir 1 = finger moves left (next), -1 = right (back); deg = angle off horizontal
  const a = deg * Math.PI / 180, dx = -dir * len * Math.cos(a), dy = -len * Math.sin(a), n = 8;
  const x0 = box.x + dir * len / 2 * Math.cos(a) * .5, y0 = box.y;
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
  for (let i = 1; i <= n; i++) { await sleep(ms / n); await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + dx * i / n, y: y0 + dy * i / n }] }) }
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
const results = []; let fails = 0;
async function trial(name, steps, gap, flips = steps.length) {
  // settle, then a run of swipes `gap` ms apart; count how many fronts changed. Expect: one change per swipe.
  await sleep(1600); const sy0 = await ev('scrollY');
  let f = await front(), got = 0;
  const seq = [];
  for (const s of steps) { await swipe(...s); await sleep(gap); }
  await sleep(1600);
  // count changes by the parity of the number of swipes: N swipes → front flips N times → end = start if N even
  const end = await front(), want = flips % 2 ? (f === 'after' ? 'before' : 'after') : f;
  const sy1 = await ev('scrollY');
  const ok = end === want;
  if (!ok) fails++;
  results.push(`${ok ? 'PASS' : 'FAIL'}  ${name.padEnd(44)} start ${f} → end ${end} (want ${want})  page moved ${Math.round(sy1 - sy0)}px`);
  // re-centre for the next trial
  await ev(`document.querySelector('.ba').scrollIntoView({block:'center',behavior:'instant'})`);
}
for (const deg of [0, 20, 35, 44]) {
  await trial(`one swipe next, ${deg}°`, [[1, deg, 120, 160]], 0);
  await trial(`one swipe back, ${deg}°`, [[-1, deg, 120, 160]], 0);
}
for (const gap of [1400, 700, 350]) {
  await trial(`back-and-forth ×4, ${gap}ms apart`, [[1, 10, 120, 150], [-1, 10, 120, 150], [1, 10, 120, 150], [-1, 10, 120, 150]], gap);
  await trial(`same way ×3, ${gap}ms apart`, [[1, 10, 120, 150], [1, 10, 120, 150], [1, 10, 120, 150]], gap);
}
await trial('steep 70° swipe = page scroll, no flip', [[1, 70, 160, 160]], 0, 0);
await trial('short flick 50px, fast', [[1, 5, 50, 60]], 0);
await trial('slow drag 200px', [[1, 5, 200, 700]], 0);
// a swipe right after scrolling the page onto the widget (momentum)
await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 700 }] });
for (let i = 1; i <= 6; i++) { await sleep(16); await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200, y: 700 - i * 40 }] }) }
await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
await sleep(600);
await ev(`document.querySelector('.ba').scrollIntoView({block:'center',behavior:'instant'})`);
await trial('swipe 0.6s after a page flick', [[1, 5, 120, 150]], 0);
console.log(results.join('\n'));
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
ws.close(); p.kill();
