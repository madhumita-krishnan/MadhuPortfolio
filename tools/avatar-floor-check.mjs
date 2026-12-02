#!/usr/bin/env node
/* SHE NEVER GOES BELOW THE DIVIDER (her 2026-11-24: "The avatar jumped down. She jumped down and went lower than the curved divider.
   She shouldn't be falling out of bounds like that."). Fails if her feet (fig.y) ever get below floorAt(x), or her drawing shows
   under the line, anywhere along it, curved ends included.
     node tools/avatar-floor-check.mjs                 # 402 + 375 wide, curve on + off, frames of 1/60, 1/30 and 1/20 s
     W=375 CURVE=off N=3000 node tools/avatar-floor-check.mjs
     LIVE=1 THR=6 node tools/avatar-floor-check.mjs    # real time instead: her own rAF loop, CPU throttled 6x, real touch taps
   Needs the site on http://localhost:4183 (node server.js 4183) and Google Chrome. Stepped mode freezes her loop and drives time by
   hand (__stick.step), with taps (single, double, at the curved ends, up the wall, anywhere) as touch pointer events; 1/20 s is the
   longest frame she ever takes (frame() caps dt there), which is what a 6x-throttled phone gives her. */
import { spawn } from 'node:child_process';
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = +(process.env.CDP_PORT || 9474), URL = process.env.URL || 'http://localhost:4183/';
const N = +(process.env.N || 1500), LIVE = !!process.env.LIVE, THR = +(process.env.THR || (LIVE ? 6 : 1)), TOL = .5, INK = 6;
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function chrome() {
  const p = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${(process.env.TMPDIR || '/tmp')}/floor-check-${process.pid}`,
    '--no-first-run', '--hide-scrollbars', '--mute-audio', 'about:blank'], { stdio: 'ignore' });
  for (let i = 0; i < 60; i++) {
    try { const t = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find(t => t.type === 'page'); if (t) return { p, url: t.webSocketDebuggerUrl }; } catch {}
    await sleep(200);
  }
  p.kill(); throw new Error('Chrome did not start');
}
function cdp(url) {
  const ws = new WebSocket(url); let id = 0; const pend = new Map();
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
  const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async x => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true });
    if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text); return r.result?.result?.value; };
  return new Promise(r => { ws.onopen = () => r({ send, ev, close: () => ws.close() }); });
}

/* in the page: one probe = how far under the line her feet are (fig.y, strict: TOL), and (every few steps) how far any of her ink is
   drawn under it where she can stand on it: inside the walls and no steeper than her 35 degrees (beside the wall her back or a cartwheel's
   leg overlaps the rising end; that is her body against the wall, not under the floor). INK allows a running stride's back toe pressing
   into the curve, as footDrop means it to (~5px) */
const PROBE = `window.__floorProbe = function (pixels) {
  var s = __stick, f = s.fig, d = f.y - s.floorAt(f.x), px = 0;
  if (pixels) { var cv = s.canvas(), fl = s.floor(), k = cv.width / fl.w, x0 = Math.max(0, Math.floor(f.x - 70)), x1 = Math.min(fl.w - 1, Math.ceil(f.x + 70));
    var top = Math.min(s.floorAt(x0), s.floorAt(x1), fl.y) + 3, hgt = Math.floor((cv.height / k - top));
    if (hgt > 0) { var im = cv.getContext('2d').getImageData(Math.round(x0 * k), Math.round(top * k), Math.round((x1 - x0) * k), Math.round(hgt * k)).data, w = Math.round((x1 - x0) * k);
      for (var i = 3; i < im.length; i += 4) if (im[i] > 60) { var X = x0 + ((i >> 2) % w) / k, Y = top + Math.floor((i >> 2) / w) / k; if (Y > s.floorAt(X) + 3 && (!fl.ramp || (X > fl.ramp.eL + 1 && X < fl.ramp.eR - 1)) && Math.abs(s.floorAt(X + .75) - s.floorAt(X - .75)) < 1.05) px = Math.max(px, Y - s.floorAt(X)); } } }
  return { d: d, px: px, st: f.state, x: f.x, y: f.y, fl: s.floorAt(f.x), vy: f.vy || 0 };
};`;

async function run(c, W, curve) {
  await c.send('Emulation.setDeviceMetricsOverride', { width: W, height: 874, deviceScaleFactor: 2, mobile: true });
  await c.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await c.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  let ready = false;
  for (let tries = 0; tries < 3 && !ready; tries++) {   // (a busy machine can take a while; a stalled load gets a fresh one)
    await c.send('Page.navigate', { url: URL });
    for (let i = 0; i < 120 && !ready; i++) { await sleep(500); ready = await c.ev('!!(window.__stick && __stick.fig.x && __stick.clay().moveReady)').catch(() => false); }
  }
  if (!ready) throw new Error('she never appeared on ' + URL);
  await sleep(1500);
  if (curve === 'off') { await c.ev(`(document.querySelector('svg.mk-div') || {style:{}}).style.display = 'none'; dispatchEvent(new Event('resize'))`); await sleep(1200); }
  const fl = await c.ev('__stick.floor()');
  if ((curve === 'on') !== !!fl.ramp) return { skip: 'divider curve is ' + (fl.ramp ? 'on' : 'off') + ' here' };
  await c.ev(PROBE);
  if (LIVE) return live(c, fl);
  return c.ev(`(function () {
    window.requestAnimationFrame = function () { return 1; };   // her loop stops: time is ours
    var s = __stick, f = s.fig, cv = s.canvas(), seed = ${W * 7 + (curve === 'on' ? 1 : 0)}, worst = { d: 0, px: 0 }, hist = [], seen = {}, steps = 0, byState = {};
    var Wd = ${fl.w}, FY = ${fl.y};
    function R() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
    function ev(t, x, y) { var r = cv.getBoundingClientRect(); document.dispatchEvent(new PointerEvent(t, { clientX: x + r.left, clientY: y + r.top, button: 0, pointerType: 'touch', bubbles: true })); }
    function tap(x, y) { ev('pointerdown', x, y); ev('pointerup', x, y); }
    function step(dt, tag) { s.step(dt); steps++; seen[f.state] = 1; if (f.wall) seen.wall = 1;
      var pix = steps % 3 === 0; if (pix) s.draw(performance.now());
      var p = __floorProbe(pix); if (p.px > (byState[p.st] || 0)) byState[p.st] = +p.px.toFixed(1); hist.push(tag + ' ' + p.st + ' x' + p.x.toFixed(1) + ' y' + p.y.toFixed(1) + ' line' + p.fl.toFixed(1) + ' vy' + p.vy.toFixed(0)); if (hist.length > 10) hist.shift();
      if (p.d > worst.d || p.px > worst.px) worst = { d: Math.max(p.d, worst.d), px: Math.max(p.px, worst.px), tag: tag, hist: hist.slice() }; }
    for (var k = 0; k < ${N}; k++) {
      var dt = [1 / 60, 1 / 30, .05][(R() * 3) | 0], kind = (R() * 6) | 0, x, y, tag, j;
      if (kind === 0) { tag = 'tap-end'; tap(R() < .5 ? R() * 40 : Wd - R() * 40, FY - R() * 80); }
      else if (kind === 1) { tag = 'jump'; tap(f.x + (R() - .5) * 200, f.y - 60 - R() * 300); }
      else if (kind === 2) { tag = 'double-jump'; x = f.x + (R() - .5) * 200; y = f.y - 60 - R() * 300; tap(x, y); for (j = 0; j < 4 + R() * 20; j++) step(dt, tag); tap(x + (R() - .5) * 120, y - R() * 100); }
      else if (kind === 3) { tag = 'tap-anywhere'; tap(R() * Wd, R() * FY); }
      else if (kind === 4) { tag = 'tap-floor'; tap(R() * Wd, FY - 3); }
      else { tag = 'double-jump-at-wall'; var sd = f.x < Wd / 2 ? -1 : 1; tap(f.x + sd * 60, f.y - 140); for (j = 0; j < 6; j++) step(dt, tag); tap(sd < 0 ? 10 : Wd - 10, f.y - 200); }
      tag += ' #' + k + ' dt=' + dt.toFixed(3);
      for (j = 0, y = 10 + R() * 120; j < y; j++) step(dt, tag);
    }
    worst.seen = Object.keys(seen).join(' ') + '; ink under the line by state ' + JSON.stringify(byState); worst.steps = steps;
    return worst;
  })()`);
}

/* real time: her own loop on a throttled CPU, real touch taps through the browser */
async function live(c, fl) {
  await c.send('Emulation.setCPUThrottlingRate', { rate: THR });
  await c.ev(`document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a')) e.preventDefault(); }, true)`);   // a real tap can land on a link (her socials): stay on the page
  await c.ev(`window.__fw = { d: 0, px: 0, n: 0 }; (function m() { var p = __floorProbe(++__fw.n % 4 === 0); if (p.d > __fw.d || p.px > __fw.px) { __fw.d = Math.max(p.d, __fw.d); __fw.px = Math.max(p.px, __fw.px); __fw.at = p; } requestAnimationFrame(m); })();`);
  const tap = async (x, y) => { const t = await c.ev('__stick.canvas().getBoundingClientRect().top'), pt = [{ x, y: y + t, id: 1 }];
    await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt }); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  const fig = () => c.ev('({ x: __stick.fig.x, y: __stick.fig.y })'), W = fl.w, FY = fl.y;
  for (const x of [4, W - 4, 24, W - 24]) { await tap(x, FY - 5); await sleep(4000); }
  for (const x of [50, W - 50, W / 2]) {
    await tap(x, FY - 5); await sleep(3000);
    let f = await fig(); await tap(f.x, f.y - 200); await sleep(2500);
    f = await fig(); await tap(f.x, f.y - 200); await sleep(150); await tap(f.x + (x < W / 2 ? -60 : 60), f.y - 260); await sleep(3000);
  }
  const r = await c.ev('__fw'); r.steps = r.n; r.seen = 'live, CPU ' + THR + 'x'; r.tag = r.at && JSON.stringify(r.at); return r;
}

const { p, url } = await chrome(), c = await cdp(url);
let bad = 0;
try {
  for (const W of process.env.W ? [+process.env.W] : [402, 375]) for (const curve of process.env.CURVE ? [process.env.CURVE] : ['on', 'off']) {
    const r = await run(c, W, curve), name = `${W} wide, curve ${curve}${LIVE ? ', live ' + THR + 'x CPU' : ''}`;
    if (r.skip) { console.log(`SKIP ${name}: ${r.skip}`); continue; }
    const fail = r.d > TOL || r.px > INK;
    if (fail) bad++;
    console.log(`${fail ? 'FAIL' : 'ok  '} ${name}: feet at most ${r.d.toFixed(2)}px under the line, ink ${r.px.toFixed(1)}px under it (${r.steps} frames; ${r.seen})`);
    if (fail) { console.log('   ', r.tag); (r.hist || []).forEach(h => console.log('     ', h)); }
  }
} finally { c.close(); p.kill(); }
process.exit(bad ? 1 : 0);
