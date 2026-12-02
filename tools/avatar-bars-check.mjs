import { spawn } from 'node:child_process';
const CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', PORT=9485, sleep=ms=>new Promise(r=>setTimeout(r,ms));
const URL=process.env.URL||'http://localhost:4183/', W=+(process.env.W||1440), TOUCH=W<800;
const p=spawn(CHROME,['--headless=new',`--remote-debugging-port=${PORT}`,`--user-data-dir=/private/tmp/claude-501/bars/prof-${W}`,'--no-first-run','--mute-audio','about:blank'],{stdio:'ignore'});
let url; for(let i=0;i<60&&!url;i++){try{url=(await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find(t=>t.type==='page')?.webSocketDebuggerUrl}catch{} await sleep(200)}
const ws=new WebSocket(url); let id=0; const pend=new Map(); ws.onmessage=e=>{const m=JSON.parse(e.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}};
await new Promise(r=>ws.onopen=r);
const send=(method,params={})=>new Promise(r=>{const i=++id;pend.set(i,r);ws.send(JSON.stringify({id:i,method,params}))});
const ev=async x=>{const r=await send('Runtime.evaluate',{expression:x,returnByValue:true});if(r.result?.exceptionDetails)throw new Error(r.result.exceptionDetails.exception?.description);return r.result?.result?.value};
await send('Emulation.setDeviceMetricsOverride',{width:W,height:TOUCH?874:900,deviceScaleFactor:2,mobile:TOUCH});
if(TOUCH) await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
await send('Page.navigate',{url:URL});
let ok=false; for(let i=0;i<80&&!ok;i++){await sleep(500); ok=await ev('!!(window.__stick&&__stick.fig.x&&__stick.clay().moveReady&&__stick.fig.state!=="enter")').catch(()=>false)}
if(!ok){console.log('she never appeared');process.exit(1)}
await sleep(1500);
await ev(`(function(){var cv=__stick.canvas(),r=cv.getBoundingClientRect();document.dispatchEvent(new PointerEvent('pointerdown',{clientX:r.left+5,clientY:r.top+5,button:0,pointerType:'${TOUCH?'touch':'mouse'}',bubbles:true}))})()`);
for(let i=0;i<40;i++){if(await ev(`__stick.clay().sheets.indexOf('tarzan-x3')>=0`))break;await sleep(500)}
console.log('monkey-bar frames loaded:',await ev(`__stick.clay().sheets.indexOf('tarzan-x3')>=0`));
const out=await ev(`(function(){
 window.requestAnimationFrame=function(){return 1};
 var s=__stick,f=s.fig,cv=s.canvas(),T=${TOUCH?"'touch'":"'mouse'"},log=[];
 function evt(t,x,y){var r=cv.getBoundingClientRect();document.dispatchEvent(new PointerEvent(t,{clientX:x+r.left,clientY:y+r.top,button:0,pointerType:T,isPrimary:true,bubbles:true}))}
 function tap(x,y){evt('pointerdown',x,y);evt('pointerup',x,y);try{var r=cv.getBoundingClientRect();document.dispatchEvent(new MouseEvent('click',{clientX:x+r.left,clientY:y+r.top,bubbles:true}))}catch(e){}}
 function run(n){for(var i=0;i<n;i++)s.step(1/60)}
 function where(){var b=f.hang&&f.hang.bar;return f.state+(b?' holding y'+Math.round(b.y):'')+' feet x'+Math.round(f.x)+' y'+Math.round(f.y)}
 var bars=s.bars().map(function(b,i){return {i:i,x1:Math.round(b.x1),x2:Math.round(b.x2),top:Math.round(b.top),y:Math.round(b.y)}});
 var res={bars:bars,trials:[]};
 // stand her on the line under a target bar, then tap right above her head to hang from it

 var xs=[],B=null,H=null;bars.slice().sort(function(a,b){return b.y-a.y}).forEach(function(b){if(!B&&b.x2-b.x1>120){B=b}});var lo=bars.filter(function(b){return b.y>bars[0].y+20});lo.forEach(function(b){[.2,.5,.8].forEach(function(u){xs.push([b, b.x1+(b.x2-b.x1)*u])})});var MODES=['single','again-during-muscle-up','double-tap'];var combos=[];xs.forEach(function(q){MODES.forEach(function(m){combos.push([q[0],q[1],m])})});
 combos.forEach(function(c){ var B=c[0],x=c[1],MODE=c[2];
   f.state='idle';f.hang=null;f.mantle=null;f.target=null;f.waypoint=null;f.vx=f.vy=0;f.muStand=false;f.flip=null;f.x=x;var g=s.groundTop(x,B.top-6);f.y=g==null?B.top:g;run(40);
   var tr={mode:MODE,hangFrom:0,standOn:Math.round(f.y),steps:['start '+where()]};
   var hh=s.clayH()||100; tap(x,f.y-hh-25); run(100); tr.steps.push('tap above head → '+where());
   if(f.state!=='hang'){tr.result='never hung';res.trials.push(tr);return}
   var held=f.hang.bar; tap(Math.min(held.x2-30,f.x+300),held.y-2); run(28); tr.steps.push('tap along the line → '+where()+' mode '+(f.hang&&f.hang.mode));
   var ax=f.x+10,ay=held.top-30; tap(ax,ay); if(MODE==='double-tap')tap(ax+3,ay-2); tr.steps.push('MID-TRAVEL tap above her ('+MODE+') → '+where()); if(MODE==='again-during-muscle-up'){run(20);tap(ax,ay);tr.steps.push('  2nd tap during muscle-up → '+where())}
   for(var k=0;k<10;k++){run(12);tr.steps.push('  +'+((k+1)*12)+'f '+where())}
   tr.result=f.state==='hang'?'HANGING from y'+Math.round(f.hang.bar.y)+(f.hang.bar===held?' (same line)':' (A DIFFERENT LINE)'):'stands at y'+Math.round(f.y)+' (held line top '+Math.round(held.top)+')';
   res.trials.push(tr)});
 return res})()`);
console.log(JSON.stringify(out.bars));
for(const t of out.trials){console.log(`${t.mode.padEnd(24)} from y${t.standOn} → ${t.result}`); if(/DIFFERENT|never/.test(t.result)||process.env.V) t.steps.forEach(s=>console.log('   '+s))}
ws.close(); p.kill();
