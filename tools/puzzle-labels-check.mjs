#!/usr/bin/env node
/* THE PUZZLE TITLES NEVER TOUCH A KNOB (her 2026-12-02: "I should not ever tell you to have to check for overlapping" + "Move the titles and
   icons around so the icons and the titles can be in the [same] part across all the cards"). Loads the real page in headless Chrome at every
   screen width, waits for the pieces to land, measures each card's icon and title (the text's own line boxes) and fails if any of it sits in a
   knob, socket or the 17-unit air round them (clearGrid in tools/puzzle-three.js, the same clearance the line drawings use). Also fails if a
   drawing's area meets its title (titles stay on while drawings play), or if any frame of any line drawing leaves its clear area (PZL audit).
     node tools/puzzle-labels-check.mjs            # needs the site on http://localhost:4183 and Google Chrome */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const { clearGrid, PIECES } = createRequire(import.meta.url)('./puzzle-three.js');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', PORT = 9476, URL = process.env.URL || 'http://localhost:4183/';
const WIDTHS = [320, 360, 375, 390, 402, 430, 600, 768, 1024, 1280, 1440, 1920];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const C = Object.fromEntries(PIECES.map(p => { const g = clearGrid(p); return [p.id, { X0: g.X0, Y0: g.Y0, G: g.G, ok: g.ok.map(r => Array.from(r).join('')) }]; }));
const p = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${process.env.TMPDIR || '/tmp'}/pz-labels-${process.pid}`, '--no-first-run', '--hide-scrollbars', '--mute-audio', 'about:blank'], { stdio: 'ignore' });
let ws; for (let i = 0; i < 60 && !ws; i++) { try { ws = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find(t => t.type === 'page')?.webSocketDebuggerUrl; } catch {} if (!ws) await sleep(200); }
if (!ws) { p.kill(); throw new Error('Chrome did not start'); }
const sock = new WebSocket(ws); let id = 0; const pend = new Map();
sock.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
await new Promise(r => sock.onopen = r);
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); sock.send(JSON.stringify({ id: i, method, params })); });
const ev = async x => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result?.result?.value; };
const MEASURE = `(async C => { if (${JSON.stringify(process.env.PZI || '')}) document.documentElement.setAttribute('data-pzi', ${JSON.stringify(process.env.PZI || '')}); document.querySelector('.pz3').scrollIntoView({ block: 'center' }); await new Promise(r => setTimeout(r, 9000));
  const inn = document.querySelector('.pz3-in').getBoundingClientRect(), ppu = inn.width / 1000, out = {};
  for (const l of document.querySelectorAll('.pz3-l')) { const id = l.dataset.tool, c = C[id], r = document.createRange(), t = l.querySelector('.pz3-t');
    r.selectNodeContents(t); const boxes = [l.querySelector('.pz3-n').getBoundingClientRect(), ...r.getClientRects()]; let bad = 0;
    for (const q of boxes) for (let y = (q.top - inn.top) / ppu; y < (q.bottom - inn.top) / ppu; y += 2) for (let x = (q.left - inn.left) / ppu; x < (q.right - inn.left) / ppu; x += 2) {
      const row = c.ok[Math.floor((y - c.Y0) / c.G)]; if (!row || row[Math.floor((x - c.X0) / c.G)] !== '1') bad++; }
    /* the drawing's area (its stage) never meets the title or icon: they show together (her 2026-12-02 "Can the title visible while the animations are happening?") */
    const d = l.closest('.pz3-p').querySelector('.pzl'), dr = d && d.getBoundingClientRect(), meet = !!dr && dr.width > 0 && boxes.slice(1).some(b => b.left < dr.right && b.right > dr.left && b.top < dr.bottom && b.bottom > dr.top);
    const pr = l.closest('.pz3-p').getBoundingClientRect();
    const tb = boxes.slice(1); out[id] = { zone: [Math.min(...tb.map(b => b.left)) - pr.left, Math.min(...tb.map(b => b.top)) - pr.top, Math.max(...tb.map(b => b.right)) - pr.left, Math.max(...tb.map(b => b.bottom)) - pr.top].map(v => Math.round(v / ppu)), bad, both: meet, gap: dr ? Math.round(Math.min(...boxes.map(b => b.top - dr.bottom))) : null }; }
  return out; })(${JSON.stringify(C)})`;
const Z = {};   // ZONES=1: also print each card's title + icon box (union over every width) for make-stage.js LABEL
let fails = 0;
for (const w of WIDTHS) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: w < 768 ? 844 : 900, deviceScaleFactor: 2, mobile: w < 768 });
  await send('Page.navigate', { url: URL }); await sleep(2500);
  const r = await ev(MEASURE), row = Object.entries(r).map(([k, v]) => `${k} ${v.bad ? 'TOUCHES (' + v.bad + ')' : 'clear'}${v.both ? ' +DRAWING MEETS TITLE' : ''}`);
  if (Object.keys(r).length !== 4) { fails++; console.log(w, 'FAIL: expected 4 cards, got', Object.keys(r).length); continue; }
  for (const [k, v] of Object.entries(r)) { const z = Z[k] || [1e9, 1e9, -1e9, -1e9]; Z[k] = [Math.min(z[0], v.zone[0]), Math.min(z[1], v.zone[1]), Math.max(z[2], v.zone[2]), Math.max(z[3], v.zone[3])]; }
  const f = Object.values(r).some(v => v.bad || v.both); fails += f; console.log(String(w).padStart(5), f ? 'FAIL' : 'ok  ', row.join(' · '));
}
// every frame of every line drawing stays inside its stage (= clear of every knob, socket and edge by the make-stage gap), one line weight
const SWEEP = `(() => { const out = {}; for (const id of ['editor', 'phone', 'train', 'todo']) { const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:0;top:0;width:300px;height:200px;opacity:0'; document.body.appendChild(host); const inst = PZL.make(host, id, { d: id === 'train' ? 'trainA' : id }), bad = new Set();
  for (let t = 0; t < inst.T; t += .02) { inst.seek(t); inst.audit().bad.forEach(b => bad.add(b.replace(/ at .*/, ''))); } out[id] = [...bad]; host.remove(); } return out; })()`;
const sw = await ev(SWEEP);
for (const [k, v] of Object.entries(sw)) { if (v.length) fails++; console.log('drawing', k.padEnd(6), v.length ? 'FAIL ' + v.join(', ') : 'every frame inside its clear area'); }
if (process.env.ZONES) console.log('title boxes (card units; icons step aside while drawings play):', JSON.stringify(Z));
sock.close(); p.kill();
if (fails) { console.error(`puzzle-labels-check: ${fails} width(s) fail`); process.exit(1); } console.log('puzzle-labels-check: every title + icon clear of every knob at', WIDTHS.length, 'widths');
