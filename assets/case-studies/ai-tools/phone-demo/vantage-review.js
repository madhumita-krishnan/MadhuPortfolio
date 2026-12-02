/* Vantage REVIEW, copied from /Users/madhumita/Desktop/Vantage/cli/phone.js (exports.REVIEW) on 2026-12-02 (first copy 2026-11-24) for the
   Mobile website editor try-it demo (tool-demos.js phone()). It runs inside the demo phone (a srcdoc iframe) whose stubs make fetch,
   storage and the microphone go nowhere; inside a frame REVIEW leaves out its page mic + EDIT buttons by itself. TWO changes: the
   "tap again" tip remembers itself on the site page (top.__vantageTip; the demo's storage is stubbed), and Driftwood's tide blue
   #15557e is her home accent #3a62ab (her 2026-12-02: the driftwood blue is not part of her design system). Refresh: re-run this copy
   when REVIEW changes. */
(()=>{try{
const sv=(d,x)=>'<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"'+(x||'')+'>'+d+'</svg>';
const HAND='<g transform="translate(.7 -.8)"><rect x="2.8" y="10.2" width="4.2" height="9.6" rx="1.4"/><path d="M7 11.2l3.6-6.3c.5-.9 1.9-.8 2.2.2.2.6.2 1.2.1 1.8L12.3 10h5.2c1.5 0 2.5 1.4 2.2 2.8l-1.3 5.4c-.3 1.1-1.2 1.8-2.3 1.8H7"/><path d="M17.6 2.6v2M20.5 3.9l-1.4 1.4M21.6 7h-1.9" stroke-width="1.4"/></g>';
const UP=sv(HAND),DN=sv(HAND,' style="transform:rotate(180deg)"');
const MIC=sv('<g transform="translate(.1 -1.05)"><rect x="9" y="2.8" width="6" height="11.4" rx="3"/><path d="M5.6 11.2a6.4 6.4 0 0 0 12.8 0M12 17.6v3.6M9 21.2h6"/></g>');
const XI=sv('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'),STOP='<svg viewBox="0 0 24 24" width="18" height="18"><rect x="5" y="5" width="14" height="14" rx="3.5" fill="currentColor"/></svg>';
const ARW='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path transform="translate(0 .95)" d="M12 19.5V5M5.8 11.2 12 5l6.2 6.2"/></svg>';
const st=document.createElement('style');st.textContent='[role=group]:is([data-review],[class*=rv-sw]),[role=group]:is([data-review],[class*=rv-sw]) *{-webkit-touch-callout:none!important;-webkit-user-select:none!important;user-select:none!important}'+
 '[role=group]:is([data-review],[class*=rv-sw]) button{touch-action:manipulation}[role=group] button[data-vote=up]{box-shadow:0 0 0 2px #6fd39b!important}[role=group] button[data-vote=down]{opacity:.45;text-decoration:line-through}'+
 '[role=group]:is([data-review],[class*=rv-sw])[data-target]>span,[role=group]:is([data-review],[class*=rv-sw])[aria-controls]>span{cursor:pointer;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px}';
document.head.appendChild(st);
const h=document.createElement('div');h.style.cssText='all:initial';const r=h.attachShadow({mode:'open'});
r.innerHTML=`<style>
*{box-sizing:border-box;margin:0;font-family:-apple-system,system-ui,sans-serif}
.pop{position:fixed;z-index:2147483647;display:flex;gap:6px;padding:6px;border-radius:30px;background:#1d1f27;box-shadow:0 10px 30px rgba(0,0,0,.3);transform-origin:50% 100%;animation:in .32s cubic-bezier(.2,.9,.3,1.3) both}
.pop[hidden],.talk[hidden]{display:none}
.pop button{width:48px;height:48px;border:0;border-radius:24px;background:#2c2e36;color:#fff;display:grid;place-items:center;transition:transform .3s cubic-bezier(.3,1.6,.5,1),background .2s}
.pop button:active{transform:scale(.9);transition:transform .08s}
.pop .up:active,.pop .up.on{background:#2f6b4f;color:#b9f5d2}.pop .dn:active,.pop .dn.on{background:#7a2f2b;color:#ffd0cb}
.pop button.hov{transform:scale(1.16)}.pop .up.hov{background:#2f6b4f;color:#b9f5d2}.pop .dn.hov{background:#7a2f2b;color:#ffd0cb}.pop .mic.hov{background:#4a4e5c}
.tip{position:fixed;z-index:2147483647;padding:7px 11px;border-radius:999px;background:#1d1f27;color:#fff;font:700 11px/1 -apple-system,system-ui,sans-serif;letter-spacing:.08em;pointer-events:none;white-space:nowrap}.tip[hidden]{display:none}.tip.go{animation:in .32s cubic-bezier(.2,.9,.3,1.3) both,out .3s ease 1.4s forwards}@keyframes out{to{opacity:0;transform:translateY(-4px)}}
/* her 2026-12-01: "I like the UI for it. Can you update the UI when I record changes to be similar to ... practicing my Driftwood stuff": the note bar is her practice recorder bar (madhu-portfolio-push/speaker-notes/recorder.js) */
.talk{position:fixed;left:50%;translate:-50% 0;bottom:calc(16px + env(safe-area-inset-bottom));z-index:2147483647;display:flex;align-items:center;gap:8px;padding:8px;border-radius:20px;width:max-content;max-width:calc(100vw - 32px);font:500 15px/1.25 "Plus Jakarta Sans",-apple-system,system-ui,sans-serif;color:#161a24;background:linear-gradient(150deg,rgba(255,255,255,.78),rgba(255,255,255,.5));-webkit-backdrop-filter:blur(18px) saturate(1.8);backdrop-filter:blur(18px) saturate(1.8);border:1px solid rgba(255,255,255,.8);box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 1px 2px rgba(20,40,60,.1),0 12px 32px -10px rgba(20,40,60,.35);animation:rise .4s cubic-bezier(.2,.9,.3,1.12) both}
.talk button{width:48px;height:48px;flex:none;display:grid;place-items:center;border:0;border-radius:12px;background:rgba(22,26,36,.06);color:inherit;padding:0;-webkit-tap-highlight-color:transparent;transition:transform .32s cubic-bezier(.3,1.6,.5,1),opacity .2s}
.talk button:active{transform:scale(.94);transition:transform .08s}.talk button[hidden]{display:none}.talk .go{background:#3a62ab;color:#fff}.talk .go:disabled{opacity:.35}.talk .live{background:#c0392b;color:#fff}
.talk .mid{display:flex;flex-direction:column;justify-content:center;min-width:0;width:min(46vw,260px);padding:0 4px}
.talk .mid b{font-weight:600;font-variant-numeric:tabular-nums;display:flex;align-items:center;gap:6px}
.talk .mid b i{width:8px;height:8px;border-radius:50%;background:#c0392b;animation:beat 1.2s ease-in-out infinite}.talk .mid b i.w{background:#d18b0c;animation:none}.talk .mid b i.w.p{animation:beat .8s ease-in-out infinite}.talk .mid b i.g{background:#2e9d6b;animation:none}
.talk .mid span{font-weight:400;font-size:13px;color:#5b6370;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;direction:rtl;text-align:left}.talk .mid bdi{direction:ltr}
.talk textarea{width:100%;min-height:44px;margin-top:4px;border:0;border-radius:10px;padding:6px 8px;background:rgba(22,26,36,.06);color:inherit;font:16px/1.3 -apple-system,system-ui,sans-serif;resize:none}.talk textarea[hidden]{display:none}
/* her 2026-12-01: "I need a microphone to give feedback": a mic on EVERY page of her preview, not only on review toggles */
.fab{position:fixed;left:16px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:2147483646;width:48px;height:48px;border:0;border-radius:24px;display:grid;place-items:center;color:#fff;background:#3a62ab;box-shadow:0 8px 20px -8px rgba(20,40,60,.55);padding:0;-webkit-tap-highlight-color:transparent;transition:transform .3s cubic-bezier(.3,1.6,.5,1)}.fab:active{transform:scale(.92);transition:transform .08s}.fab[hidden]{display:none}
/* her 2026-12-01: "I want to edit text ... If I'm on mobile tho. I don't want the editor to be as complex. I typically need it to change a few words here and there" */
.edt{position:fixed;left:72px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:2147483646;height:48px;padding:0 20px;border:0;border-radius:24px;font:600 12px/1 -apple-system,system-ui,sans-serif;letter-spacing:.14em;color:#fff;background:#1d1f27;box-shadow:0 8px 20px -8px rgba(20,40,60,.55);-webkit-tap-highlight-color:transparent}.edt[aria-pressed=true]{background:#3a62ab}.edt[hidden]{display:none}
/* her 2026-12-02: "if I click on one of the toggles ... and I open it up, we can have the microphone and that edit thingy like slide away": .away while any toggle is open, back to the SAME spot when it closes */
.fab,.edt{transition:transform .38s cubic-bezier(.3,1.25,.5,1),opacity .25s ease}.fab.away,.edt.away{transform:translateY(96px);opacity:0;pointer-events:none;transition:transform .32s cubic-bezier(.5,0,.7,.4),opacity .2s ease}.etip{position:fixed;left:16px;bottom:calc(74px + env(safe-area-inset-bottom));z-index:2147483646;margin:0;padding:8px 12px;border-radius:12px;background:#1d1f27;color:#fff;font:500 13px/1.3 -apple-system,system-ui,sans-serif;max-width:calc(100vw - 32px)}.etip[hidden]{display:none}
.talk.dk{color:#eef1f6;background:linear-gradient(150deg,rgba(60,70,90,.75),rgba(30,36,48,.6));border-color:rgba(169,196,245,.3)}.talk.dk button,.talk.dk textarea{background:rgba(255,255,255,.1)}.talk.dk .go{background:#3a62ab}.talk.dk .live{background:#c0392b}.talk.dk .mid span{color:#a9adb7}
@keyframes ring{from{transform:scale(.92);opacity:.9}to{transform:scale(1.3);opacity:0}}
@media (prefers-reduced-motion:x-never){.talk .mk.on::after{animation:none}}
@keyframes in{from{transform:scale(.6) translateY(8px);opacity:0}}@keyframes rise{from{transform:translateY(140%)}}@keyframes beat{50%{opacity:.25}}
</style><div class="pop" hidden><button class="up" aria-label="Thumbs up">${UP}</button><button class="dn" aria-label="Thumbs down">${DN}</button></div>
<div class="talk" hidden role="group" aria-label="Your note"><button class="no" aria-label="Discard this note">${XI}</button><div class="mid" aria-live="polite"><b></b><span></span><textarea hidden placeholder="Type what you think" rows="2"></textarea></div><button class="mk" aria-label="Talk">${MIC}</button><button class="go" aria-label="Send">${ARW}</button></div><button class="fab" aria-label="Give feedback on this page">${MIC}</button><button class="edt" aria-pressed="false">EDIT</button><p class="etip" hidden></p>`;
(document.body||document.documentElement).appendChild(h);
const pop=r.querySelector('.pop'),talk=r.querySelector('.talk'),ta=talk.querySelector('textarea'),fab=r.querySelector('.fab'),edt=r.querySelector('.edt'),etip=r.querySelector('.etip');if(window.top!==window){fab.remove();edt.remove()};(function(){if(!fab||!edt||window.top!==window)return;var B=16,G=8,last='',cur=null;function fixedAncestor(e){for(;e&&e!==document.body&&e!==document.documentElement;e=e.parentElement){var cs=getComputedStyle(e);if(cs.position==='fixed'||cs.position==='sticky')return e}return null}function obstacles(){var W=innerWidth,H=innerHeight,seen=[],out=[];fab.style.visibility=edt.style.visibility='hidden';for(var x=10;x<W;x+=24)for(var y=H-8;y>=H-320;y-=14){var st=document.elementsFromPoint(x,y);for(var i=0;i<st.length;i++){var f=fixedAncestor(st[i]);if(f&&seen.indexOf(f)<0){seen.push(f);var b=f.getBoundingClientRect();if(b.width&&b.height&&b.height<H*.6&&b.width<W*.95)out.push(b)}}}fab.style.visibility=edt.style.visibility='';return out}function lift(force){var W=innerWidth,H=innerHeight,ew=edt.offsetWidth||74,obs=obstacles(),best=null;function hit(l,t,w,h){for(var i=0;i<obs.length;i++){var o=obs[i];if(l<o.right+G&&o.left<l+w+G&&t<o.bottom+G&&o.top<t+h+G)return true}return false}['left','right'].forEach(function(side){for(var g=B;g<=H*.6;g+=4){var t=H-g-48,fl=side==='left'?16:W-16-ew-8-48,el=fl+48+8;if(!hit(fl,t,48,48)&&!hit(el,t,ew,48)){if(!best||g<best.g)best={g:g,side:side};break}}});if(!best)best={g:B,side:'left'};var key=best.side+best.g;if(key===last)return;if(last&&!force&&cur){var ct=H-cur.g-48,cf=cur.side==='left'?16:W-16-ew-8-48;if(!hit(cf,ct,48,48)&&!hit(cf+56,ct,ew,48))return}cur=best;last=key;var bot='calc('+best.g+'px + env(safe-area-inset-bottom))';fab.style.bottom=edt.style.bottom=bot;if(best.side==='left'){fab.style.left='16px';edt.style.left='72px';fab.style.right=edt.style.right='auto'}else{edt.style.right='16px';fab.style.right=(16+ew+8)+'px';fab.style.left=edt.style.left='auto'}}/* her 2026-12-02: "I don't like that they move around so much": they keep their spot and only move when something really covers them (was: re-picked the lowest free gap on every change, so an opening toggle or a hiding bar sent them jumping) */var t=0;function away(){var o=!!document.querySelector('.rv-sw2.open,[role=group]>[aria-expanded=true]');fab.classList.toggle('away',o);edt.classList.toggle('away',o);if(o)etip.hidden=true;return o}function soon(f){clearTimeout(t);t=setTimeout(function(){if(!away())lift(f===true)},120)}addEventListener('load',function(){soon(true)});addEventListener('resize',function(){soon(true)});addEventListener('scroll',soon,{passive:true});new MutationObserver(soon).observe(document.documentElement,{subtree:true,attributes:true,attributeFilter:['class','hidden','style','aria-expanded'],childList:true});setInterval(soon,1500);soon(true)})();
const name=g=>((g.querySelector(':scope > span')||{}).textContent||g.getAttribute('aria-label')||'').trim();
const key=(g,b)=>'__vantage_vote|'+location.pathname+'|'+name(g)+'|'+b.textContent.trim();
const send=o=>fetch('/__vantage/note',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(Object.assign({page:location.pathname},o))}).catch(()=>{});
let cur=null,timer=0,longed=false,rec=null;

const front=()=>{if(h.nextElementSibling)(document.body||document.documentElement).appendChild(h)};
function open(b){front();cur=b;try{tipEl.hidden=true}catch(e){}const g=b.closest('[role=group]'),R=b.getBoundingClientRect();pop.hidden=false;const W=pop.offsetWidth;
 pop.style.left=Math.max(8,Math.min(innerWidth-W-8,R.left+R.width/2-W/2))+'px';pop.style.top=Math.max(8,R.top-pop.offsetHeight-10)+'px';
 pop.querySelector('.up').classList.toggle('on',b.dataset.vote==='up');pop.querySelector('.dn').classList.toggle('on',b.dataset.vote==='down');
 if(navigator.vibrate)navigator.vibrate(10)}
function close(){pop.hidden=true}
function vote(v){const g=cur.closest('[role=group]');const was=cur.dataset.vote;if(was===v){delete cur.dataset.vote;v='clear'}else cur.dataset.vote=v;
 try{v==='clear'?localStorage.removeItem(key(g,cur)):localStorage.setItem(key(g,cur),v)}catch(e){}send({switch:name(g),option:cur.textContent.trim(),vote:v});close()}
pop.querySelector('.up').onclick=()=>vote('up');pop.querySelector('.dn').onclick=()=>vote('down');
const mk=talk.querySelector('.mk'),go=talk.querySelector('.go'),mid=talk.querySelector('.mid'),SR=window.SpeechRecognition||window.webkitSpeechRecognition;
// her 2026-11-24: the button turns into stop the instant it's tapped; a late start after she stopped is cancelled, never left running.
// HER RULE (2026-12-01): every mic handles a phone call in the middle: words kept, clock stops, Waiting → Reconnecting → Go, one tap carries on.
let on=false,live=false,t0=0,ms=0,fin='',now='',msg='',waitMic=0,probing=false,goUntil=0,lab='',tick=0;
const clock=v=>{const x=Math.floor(v/1000);return Math.floor(x/60)+':'+('0'+x%60).slice(-2)};
const el=()=>ms+(on&&live?Date.now()-t0:0);
const words=()=>(fin+now).trim()||ta.value.trim();
const phase=()=>probing?(live&&Date.now()-t0>1000?'reconnecting':'waiting'):(!on&&waitMic?'waiting':(on&&Date.now()<goUntil?'go':''));
function paint(m){if(m!==undefined)msg=m;talk.classList.toggle('dk',document.documentElement.dataset.look==='dark'||document.documentElement.dataset.theme==='night');
 const ph=phase(),stopIcon=on&&ph!=='waiting'&&ph!=='reconnecting';mk.innerHTML=stopIcon?STOP:MIC;mk.classList.toggle('live',stopIcon);mk.setAttribute('aria-label',stopIcon?'Stop':(ph||ms?'Carry on':'Talk'));
 mid.querySelector('b').innerHTML=msg==='Sent'?'Sent':ph==='waiting'?'<i class="w"></i>Waiting':ph==='reconnecting'?'<i class="w p"></i>Reconnecting':ph==='go'?'<i class="g"></i>Go':(on?'<i></i>':'')+clock(el())+(on||!ms?'':' · paused');
 const sp=mid.querySelector('span'),w=words().replace(/</g,'&lt;');sp.style.cssText=msg?'white-space:normal;direction:ltr':'';
 sp.innerHTML=msg==='Sent'?'':msg||(ph==='waiting'?'<bdi>Phone ringing? Words kept.</bdi>':ph==='reconnecting'?'<bdi>Getting the mic back.</bdi>':'')||(w?'<bdi>'+w.slice(-160)+'</bdi>':'<bdi>'+lab+(on?(live?' · Listening…':' · Starting…'):'')+'</bdi>');
 go.disabled=!words()}
function listen(){const R=new SR();rec=R;R.lang=navigator.language||'en-US';R.interimResults=true;R.continuous=true;
 R.onstart=()=>{if(!on||rec!==R){try{R.abort()}catch(e){}return}if(!live){live=true;t0=Date.now()}paint()};
 R.onresult=e=>{if(!on||rec!==R)return;let t='';for(let i=e.resultIndex;i<e.results.length;i++){if(e.results[i].isFinal)fin+=e.results[i][0].transcript+' ';else t+=e.results[i][0].transcript}now=t;paint()};
 R.onerror=e=>{if(rec!==R)return;if(e.error==='audio-capture'){pause(true);return}
  if(/not-allowed|service-not-allowed/.test(e.error)){stopL();ta.hidden=false;paint('Mic is off for this site. Type instead.')}};
 R.onend=()=>{if(rec!==R)return;fin+=now?now+' ':'';now='';if(on&&!live){stopL();paint('The mic didn’t start. Tap the mic again.');return}
  if(on)setTimeout(()=>{if(on&&rec===R)listen()},150)};   // Safari stops after a pause: a fresh listener keeps going
 try{R.start()}catch(e){}}
function startL(){if(!SR){ta.hidden=false;ta.focus();paint('');return}msg='';on=true;live=false;listen();paint();clearInterval(tick);
 tick=setInterval(()=>{if(probing&&live&&Date.now()-t0>4000){probing=false;waitMic=0;goUntil=Date.now()+2000}paint()},1000)}
function stopL(){if(!on)return;if(live)ms+=Date.now()-t0;on=false;live=false;fin+=now?now+' ':'';now='';clearInterval(tick);const R=rec;rec=null;if(R)try{R.stop()}catch(e){try{R.abort()}catch(_){}}}
function pause(wait){if(!on)return;probing=false;stopL();if(wait){waitMic=waitMic||Date.now();setTimeout(tryMic,1000)}paint(wait?'':'A call? Words kept. Tap the mic to go on.')}
function tryMic(){if(on||!waitMic||talk.hidden||document.hidden)return;if(Date.now()-waitMic>120000){waitMic=0;paint('A call? Words kept. Tap the mic to go on.');return}probing=true;startL()}
setInterval(tryMic,3000);
let hidAt=0;document.addEventListener('visibilitychange',()=>{if(talk.hidden)return;if(document.hidden){if(on){hidAt=Date.now();pause(false)}}
 else if(hidAt&&!on&&Date.now()-hidAt<120000){hidAt=0;waitMic=Date.now();paint('')}});
mk.onclick=()=>{const ph=phase();if(on&&ph!=='waiting'&&ph!=='reconnecting'){stopL();paint('')}else{waitMic=0;hidAt=0;if(on){probing=false;goUntil=Date.now()+2000;paint('')}else{probing=false;startL()}}};
ta.addEventListener('input',()=>paint());
const reset=()=>{stopL();ms=0;fin='';now='';msg='';waitMic=0;probing=false;goUntil=0;ta.value='';ta.hidden=true};
/* the section on screen: the heading of the block at the middle of the screen, so a note says where she was */
const where=()=>{const mid=innerHeight/2;let best=null,bh=1e9;document.querySelectorAll('section').forEach(x=>{const q=x.getBoundingClientRect();if(q.top<=mid&&q.bottom>=mid&&q.height<bh&&getComputedStyle(x).position!=='fixed'){best=x;bh=q.height}});const h=best&&best.querySelector('h1,h2,h3,.section-title');return ((h&&h.textContent)||(best&&best.id)||document.title||'this page').split(/[ ]+/).join(' ').trim().slice(0,60)};
fab.onclick=()=>{front();reset();talk.hidden=false;fab.hidden=true;edt.hidden=true;talk.style.transform='';const w=where();talk.dataset.sw='PAGE';talk.dataset.op=w;talk.dataset.showing=[].map.call(document.querySelectorAll('[role=group]:is([data-review],[class*=rv-sw])'),g=>{const b=g.querySelector('button[aria-pressed=true]');return b?name(g)+' '+b.textContent.trim():''}).filter(Boolean).join(', ');lab=w;startL()};
let editing=false,cur2=null,was='';const eTip=(t,ms)=>{etip.textContent=t;etip.hidden=!t;clearTimeout(eTip.t);if(t&&ms)eTip.t=setTimeout(()=>{etip.hidden=true},ms)};const TXT='h1,h2,h3,h4,h5,h6,p,li,dt,dd,figcaption,blockquote,label,a,button,span,b,strong,em,small';const LINE='p,h1,h2,h3,h4,h5,h6,li,dt,dd,figcaption,blockquote,label,a,button';const pick=t=>{if(!t||!t.closest)return null;const e=t.closest(LINE)||t.closest(TXT);return e&&e.textContent.trim()?e:null};   /* the line she tapped: its paragraph, heading, link or button (her hero splits words into spans, so the nearest span was one word, seen on iPhone 2026-12-01) */function leave(){if(!cur2)return;const e=cur2,now2=e.textContent.replace(/[ ]+/g,' ').trim();e.contentEditable='false';e.style.outline='';cur2=null;if(now2!==was){send({switch:'EDIT',option:where(),from:was,to:now2,tag:e.tagName.toLowerCase()});eTip('Saved for Claude',1600)}}edt.onclick=()=>{editing=!editing;edt.setAttribute('aria-pressed',String(editing));edt.textContent=editing?'DONE':'EDIT';if(editing)eTip('Tap any words to change them',2600);else{leave();eTip('',0)}};document.addEventListener('click',e=>{if(!editing)return;if(e.composedPath&&e.composedPath().indexOf(h)>-1)return;const el=pick(e.target);if(!el)return;e.preventDefault();e.stopPropagation();if(el===cur2)return;leave();cur2=el;was=el.textContent.replace(/[ ]+/g,' ').trim();el.contentEditable='true';el.style.outline='2px dashed #3a62ab';el.style.outlineOffset='3px';el.focus()},true);document.addEventListener('focusout',e=>{if(cur2&&e.target===cur2)setTimeout(leave,0)},true);
const shut=()=>{reset();talk.hidden=true;fab.hidden=false;edt.hidden=false;talk.style.transform='';talk.style.transition=''};
talk.querySelector('.no').onclick=()=>{if(!words()||confirm('Discard this note?'))shut()};
// swipe it down to discard too (her 2026-11-24: "swipe up, swipe down ... with a little tab")
(function(){let y0=null,dy=0,s0=0;talk.addEventListener('touchstart',e=>{if(e.target.closest('textarea,button'))return;y0=e.touches[0].clientY;dy=0;s0=Date.now();talk.style.transition='none'},{passive:true});
 talk.addEventListener('touchmove',e=>{if(y0===null)return;dy=e.touches[0].clientY-y0;talk.style.transform='translateY('+(dy>0?dy:dy*.2)+'px)';if(Math.abs(dy)>6&&e.cancelable)e.preventDefault()},{passive:false});
 talk.addEventListener('touchend',()=>{if(y0===null)return;const v=dy/Math.max(1,Date.now()-s0);y0=null;talk.style.transition='transform .36s cubic-bezier(.2,.9,.3,1)';
  if(dy>70||v>.55){talk.style.transform='translateY('+innerHeight+'px)';setTimeout(shut,320)}else talk.style.transform=''})})();
go.onclick=()=>{stopL();const t=words();if(!t)return;send({switch:talk.dataset.sw,option:talk.dataset.op,showing:talk.dataset.showing||'',note:t});reset();paint('Sent');go.disabled=true;setTimeout(()=>{if(!on){talk.hidden=true;fab.hidden=false;edt.hidden=false}},900)};
const hit=e=>e.target.closest&&e.target.closest('[role=group]:is([data-review],[class*=rv-sw]) button');
// after a touch, phones also send copy-cat mouse events; those must not restart the hold or it would end up switching the option
let lastTouch=0;
let sx=0,sy=0,drag=false,hov=null;
// her 2026-11-25: "I want to be able to like long press and then kind of just go to whichever one I want, and or move from the one that I
// accidentally hovered over": the finger scrubs sideways anywhere in a tall band (from above the bubble down past the option she holds);
// the choice nearest it left-to-right lights up, and sliding on changes it, back and forth, until she lets go
function hover(x,y){let f=null,best=1e9;const P=pop.getBoundingClientRect(),C=cur?cur.getBoundingClientRect():P;
 if(!pop.hidden&&y>=P.top-60&&y<=Math.max(P.bottom,C.bottom)+48&&x>=P.left-28&&x<=P.right+28)pop.querySelectorAll('button').forEach(b=>{const R=b.getBoundingClientRect(),dx=Math.abs(x-(R.left+R.width/2));if(dx<best){best=dx;f=b}});
 pop.querySelectorAll('button').forEach(b=>b.classList.toggle('hov',b===f));
 if(f&&f!==hov&&navigator.vibrate)navigator.vibrate(6);hov=f}
const down=e=>{if(e.type==='touchstart'){lastTouch=Date.now();sx=e.touches[0].clientX;sy=e.touches[0].clientY}else if(Date.now()-lastTouch<1500)return;const b=hit(e);if(!b)return;
 longed=false;clearTimeout(timer);timer=setTimeout(()=>{if(b.getAttribute('aria-pressed')==='false')b.click();   // holding an option that isn't picked moves the toggle there first (her 2026-11-24)
  longed=true;drag=e.type==='touchstart';open(b)},380)};
// while the bubble is open from a hold, the finger steers it and the page holds still; small wobbles before that don't cancel the hold
const move=e=>{const t=e.touches&&e.touches[0];if(!t)return;if(drag&&!pop.hidden){if(e.cancelable)e.preventDefault();hover(t.clientX,t.clientY);return}
 if(Math.hypot(t.clientX-sx,t.clientY-sy)>10)clearTimeout(timer)};
const up=e=>{if(e.type==='touchend')lastTouch=Date.now();if(e.type==='mouseup'&&Date.now()-lastTouch<1500)return;clearTimeout(timer);
 if(drag&&e.type!=='mouseup'){drag=false;const t=e.changedTouches&&e.changedTouches[0];if(t)hover(t.clientX,t.clientY);const b=hov;hover(-99,-99);if(b&&e.type==='touchend')b.click()}};   // let go on a choice = pick it; anywhere else, the bubble stays for a tap
// while her finger steers the bubble the page never sees it: a review switch picks whatever option a finger slides across (her drag-to-pick),
// so sliding toward the thumbs moved B to A (her 2026-11-25: "It like moved my toggle to A instead of keeping it on B")
addEventListener('pointermove',e=>{if(drag&&!pop.hidden)e.stopImmediatePropagation()},{capture:true,passive:true});   // (pointer only: the bubble's own steering listens to touchmove)
document.addEventListener('touchstart',down,{passive:true,capture:true});document.addEventListener('mousedown',down,true);
document.addEventListener('touchmove',move,{passive:false,capture:true});
['touchend','touchcancel','mouseup'].forEach(t=>document.addEventListener(t,up,{passive:true,capture:true}));
document.addEventListener('contextmenu',e=>{const b=hit(e);if(!b)return;e.preventDefault();if(e.button===2||e.pointerType==='mouse'||!('ontouchstart' in window)){clearTimeout(timer);if(b.getAttribute('aria-pressed')==='false')b.click();longed=true;drag=false;open(b)}},true);   // her 2026-12-02 "I can't vote on the laptop on my toggles": a right-click on an option opens the thumbs at once (holding still works)
document.addEventListener('selectstart',e=>{if(e.target.closest&&e.target.closest('[role=group]:is([data-review],[class*=rv-sw])'))e.preventDefault()},true);
// her 2026-11-24: "a jiggle or something to let people know that they could long press on it, like bloop bloop ... then people
// tap on it and it just says long press feedback". Each switch's options hop twice, one after another, when it first scrolls
// into view; the first few plain taps show a small HOLD FOR FEEDBACK label over the option.
const still=matchMedia('(prefers-reduced-motion: x-never)').matches;
const io=null;   // the option hop is retired (her 2026-11-24); the switches open from a closed pill instead
// pages often add their switches after load: pick each one up whenever it appears (saved votes back on, hop once in view)
const seenG=new WeakSet();let mt=0;
const scan=()=>document.querySelectorAll('[role=group]:is([data-review],[class*=rv-sw])').forEach(g=>{if(seenG.has(g))return;seenG.add(g);if(io)io.observe(g);
 g.querySelectorAll('button').forEach(b=>{try{const v=localStorage.getItem(key(g,b));if(v)b.dataset.vote=v}catch(e){}})});
scan();new MutationObserver(()=>{clearTimeout(mt);mt=setTimeout(scan,150)}).observe(document.documentElement,{childList:true,subtree:true});
const tipEl=document.createElement('div');tipEl.className='tip';tipEl.textContent=matchMedia('(hover:hover) and (pointer:fine)').matches?'RIGHT-CLICK FOR FEEDBACK':'TAP AGAIN FOR FEEDBACK';   // her 2026-12-02: on the laptop "something that says like right click"
tipEl.hidden=true;r.appendChild(tipEl);
let tips=0,tipT=0;try{tips=top.__vantageTip?1:0}catch(e){}   // her 2026-11-24: "Tap again for feedback should only come one time. Literally one time"
function tip(b){if(tips>=1)return;tips=1;try{top.__vantageTip=1}catch(e){}
 const R=b.getBoundingClientRect();tipEl.hidden=false;tipEl.classList.remove('go');void tipEl.offsetWidth;tipEl.classList.add('go');
 tipEl.style.left=Math.max(8,Math.min(innerWidth-tipEl.offsetWidth-8,R.left+R.width/2-tipEl.offsetWidth/2))+'px';tipEl.style.top=Math.max(8,R.top-tipEl.offsetHeight-8)+'px';
 clearTimeout(tipT);tipT=setTimeout(()=>{tipEl.hidden=true},1700)}
document.addEventListener('click',e=>{
 if(longed&&hit(e)){e.preventDefault();e.stopImmediatePropagation();longed=false;return} // a long press never also switches the option
 const hb=e.isTrusted&&hit(e);if(hb){const g=hb.closest('[role=group]');   // a drag across options fires untrusted clicks: never 'tap again'   // her 2026-11-24: "I can also just tap on A, B, C, or D a second time"
  if(g.__vLast===hb||hb.getAttribute('aria-pressed')==='true'){e.preventDefault();e.stopImmediatePropagation();g.__vLast=null;open(hb);return}g.__vLast=hb;tip(hb)}
 const sp=e.target.closest&&e.target.closest('[role=group]:is([data-review],[class*=rv-sw]) > span');if(sp&&!sp.parentElement.matches('.rv-sw2')){   // her drafts' pills open and scroll themselves
const g=sp.parentElement,sel=g.dataset.target||(g.getAttribute('aria-controls')?'#'+g.getAttribute('aria-controls'):''),t=sel&&document.querySelector(sel);
  if(t){e.preventDefault();t.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: x-never)').matches?'auto':'smooth',block:'center'})}}
 if(!pop.hidden&&!e.composedPath().includes(pop))close()},true);
}catch(e){}})()
