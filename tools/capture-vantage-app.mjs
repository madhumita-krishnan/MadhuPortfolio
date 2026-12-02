// Capture her home page as the Vantage home-screen app shows it on an iPhone: full screen (no Safari bar), EDIT on with its tip,
// the mic beside it, the iPhone status bar on top. Own headless Chrome + own profile; only this Chrome is ever closed.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const OUT = process.argv[2], URL = process.argv[3];
const prof = mkdtempSync(join(tmpdir(), 'capv-'));
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ['--headless=new', '--remote-debugging-port=9337', `--user-data-dir=${prof}`, '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws;
for (let i = 0; i < 40 && !ws; i++) { await sleep(250); try { const t = await (await fetch('http://127.0.0.1:9337/json')).json(); const p = t.find(x => x.type === 'page'); if (p) ws = new WebSocket(p.webSocketDebuggerUrl) } catch {} }
await new Promise(r => ws.onopen = r);
let id = 0; const wait = {};
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && wait[m.id]) { wait[m.id](m); delete wait[m.id] } };
const send = (method, params = {}) => new Promise(r => { const i = ++id; wait[i] = r; ws.send(JSON.stringify({ id: i, method, params })) });
const evalJs = async expr => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;
try {
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 402, height: 816, deviceScaleFactor: 3, mobile: true });
  await send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1' });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: "try{localStorage.setItem('mk-theme','night')}catch(e){}" });
  await send('Page.navigate', { url: URL });
  await sleep(20000);
  console.log(await evalJs(`(async()=>{
    // the home-screen app never shows the "add to home screen" sheet
    document.querySelectorAll('div').forEach(d=>{if(d.shadowRoot&&/ADD TO HOME SCREEN/i.test(d.shadowRoot.textContent||''))d.remove()});
    const host=[...document.querySelectorAll('div')].find(d=>d.shadowRoot&&d.shadowRoot.querySelector('.edt'));
    if(!host) return 'no phone tool';
    host.shadowRoot.querySelector('.edt').click();          // EDIT on: its tip appears
    await new Promise(r=>setTimeout(r,1600));
    await new Promise(r=>setTimeout(r,300));
    return 'ok '+innerWidth+'x'+innerHeight;
  })()`));
  const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 });
  writeFileSync(OUT, Buffer.from(shot.result.data, 'base64'));
  // the status bar strip: what iOS draws above a full-screen home-screen app (54pt), on the page's own night colour
  await send('Emulation.setDeviceMetricsOverride', { width: 402, height: 54, deviceScaleFactor: 3, mobile: true });
  await send('Page.navigate', { url: 'data:text/html,' + encodeURIComponent('<meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;background:#111317"><div style="height:54px;display:flex;align-items:center;justify-content:space-between;padding:6px 30px 0 46px;box-sizing:border-box;color:#fff;font:600 17px -apple-system,system-ui,sans-serif"><span>9:41</span><span style="display:flex;gap:7px;align-items:center"><svg width="18" height="12" viewBox="0 0 18 12" fill="#fff"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg><svg width="16" height="12" viewBox="0 0 16 12" fill="#fff"><path d="M8 2.3c2.3 0 4.4.9 6 2.4l1.2-1.3A10.3 10.3 0 0 0 8 .5C5.3.5 2.7 1.5.8 3.4L2 4.7a8.5 8.5 0 0 1 6-2.4zm0 3.5c1.4 0 2.6.5 3.6 1.4l1.2-1.3A6.9 6.9 0 0 0 8 4c-1.8 0-3.5.7-4.8 1.9l1.2 1.3c1-.9 2.2-1.4 3.6-1.4zM8 9.3a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2z"/></svg><svg width="27" height="13" viewBox="0 0 27 13"><rect x=".5" y=".5" width="23" height="12" rx="3.8" fill="none" stroke="#fff" stroke-opacity=".45"/><rect x="2" y="2" width="20" height="9" rx="2.5" fill="#fff"/><path d="M25 4.5v4a2.2 2.2 0 0 0 0-4z" fill="#fff" fill-opacity=".5"/></svg></span></div></body>') });
  await sleep(800);
  const sb = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(OUT.replace(/\.jpg$/, '-sb.png'), Buffer.from(sb.result.data, 'base64'));
  console.log('saved', OUT);
} finally { ws.close(); chrome.kill(); }
