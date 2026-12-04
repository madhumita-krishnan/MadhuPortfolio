/* Fingers on the live demos (Driftwood onboarding + dashboard, Spotify). Her 4 Dec: "when I try to zoom in on a demo with my fingers the page
   reloads and closes out the demo" + "when I go to type it turns vertical for the keyboard".
   demoTouch(dialog, frame, stage, keys): a pinch zooms only the demo (the browser's own zoom redraws the whole heavy page behind it, and an iPhone
   can run out of memory and reload); a drag never becomes pull-to-refresh; keys() true = the demo lies sideways, so it brings its own keyboard. */
window.demoTouch = function (dlg, frame, stage, keys) {
  if (!matchMedia('(pointer:coarse)').matches) return;
  var s = 1, x = 0, y = 0, g = null, one = null, html = document.documentElement, sleep;
  var css = document.createElement('style');
  css.textContent = 'html.demo-on body>:not(dialog):not(script):not(style){visibility:hidden!important}dialog.dt{touch-action:none;overflow:hidden}.dt-stage{transform-origin:0 0}dialog.dt>:first-child{position:relative;z-index:2;isolation:isolate}dialog.dt>:first-child::before{content:"";position:absolute;inset:-60px -40px -6px;background:#090a0d;z-index:-1}';
  document.head.appendChild(css); dlg.classList.add('dt'); stage.classList.add('dt-stage');
  function put(soft) {
    var w = stage.clientWidth, h = stage.clientHeight; x = Math.min(0, Math.max(w - w * s, x)); y = Math.min(0, Math.max(h - h * s, y));
    stage.style.transition = soft ? 'transform .25s cubic-bezier(.2,.7,.2,1)' : 'none'; stage.style.transform = s === 1 ? '' : 'translate(' + x + 'px,' + y + 'px) scale(' + s + ')';
  }
  function home() { s = 1; x = y = 0; g = one = null; put(); }
  /* Safari zooms and nudges the page when a small field gets focus: no zoom while a demo is open, and any nudge goes straight back */
  var vp = document.querySelector('meta[name=viewport]'), was = vp && vp.content;
  function still() { [dlg, stage].concat([].slice.call(stage.querySelectorAll('div'))).forEach(function (e) { if (e.scrollTop) e.scrollTop = 0; if (e.scrollLeft) e.scrollLeft = 0; }); }
  dlg.addEventListener('scroll', still, true);
  new MutationObserver(function () {
    if (vp) vp.content = dlg.open ? was.replace(/,?\s*(maximum-scale|user-scalable)=[^,]*/g, '') + ', maximum-scale=1' : was;
    clearTimeout(sleep); home(); window.__vantageNoReload = dlg.open;
    if (dlg.open) sleep = setTimeout(function () { html.classList.add('demo-on'); }, 600); else html.classList.remove('demo-on');
  }).observe(dlg, { attributes: true, attributeFilter: ['open'] });
  /* a touch inside the frame, in this page's own pixels (the frame may be scaled and turned a quarter) */
  function pt(t, inside) {
    if (!inside) return [t.clientX, t.clientY];
    var r = frame.getBoundingClientRect(), w = frame.offsetWidth, h = frame.offsetHeight;
    return /rotate/.test(frame.style.transform) ? [r.right - t.clientY * r.width / h, r.top + t.clientX * r.height / w] : [r.left + t.clientX * r.width / w, r.top + t.clientY * r.height / h];
  }
  function scrolls(el, dx, dy) {   /* something under the finger can still scroll this way */
    for (; el && el.nodeType === 1; el = el.parentElement) {
      var c = el.ownerDocument.defaultView.getComputedStyle(el), root = el === el.ownerDocument.documentElement;
      if (Math.abs(dy) > Math.abs(dx) ? (root || /auto|scroll/.test(c.overflowY)) && (dy > 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1)
        : /auto|scroll/.test(c.overflowX) && (dx > 0 ? el.scrollLeft > 0 : el.scrollLeft + el.clientWidth < el.scrollWidth - 1)) return true;
    }
    return false;
  }
  function listen(doc, inside) {
    function two(e) { var a = pt(e.touches[0], inside), b = pt(e.touches[1], inside); return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1 }; }
    function base() { var r = stage.getBoundingClientRect(); return [r.left - x, r.top - y]; }
    doc.addEventListener('touchstart', function (e) {
      if (e.touches.length === 2) { var m = two(e), o = base(); one = null; g = { d: m.d, s: s, px: (m.x - o[0] - x) / s, py: (m.y - o[1] - y) / s, o: o }; e.preventDefault(); }
      else if (e.touches.length === 1) { var p = pt(e.touches[0], inside); one = { p: p, x: x, y: y, c: [e.touches[0].clientX, e.touches[0].clientY] }; }
    }, { passive: false, capture: true });
    doc.addEventListener('touchmove', function (e) {
      if (g && e.touches.length === 2) { var m = two(e); s = Math.min(3, Math.max(1, g.s * m.d / g.d)); x = m.x - g.o[0] - g.px * s; y = m.y - g.o[1] - g.py * s; put(); if (e.cancelable) e.preventDefault(); return; }
      if (!one || !e.cancelable) return;
      var p = pt(e.touches[0], inside), dx = p[0] - one.p[0], dy = p[1] - one.p[1];
      if (Math.hypot(dx, dy) < 4) return;
      if (s > 1) { x = one.x + dx; y = one.y + dy; put(); e.preventDefault(); return; }
      var t = e.touches[0]; if (!scrolls(e.target, t.clientX - one.c[0], t.clientY - one.c[1])) e.preventDefault();
    }, { passive: false, capture: true });
    doc.addEventListener('touchend', function (e) { if (e.touches.length < 2 && g) { g = null; if (s < 1.08) { s = 1; x = y = 0; } put(true); } one = null; }, true);
    doc.addEventListener('gesturestart', function (e) { e.preventDefault(); }, { passive: false });
  }
  listen(dlg, false);
  frame.addEventListener('load', function () {
    var doc; try { doc = frame.contentDocument; } catch (e) {} if (!doc || !frame.getAttribute('src')) return;
    doc.documentElement.style.touchAction = 'pan-x pan-y'; listen(doc, true); if (keys) keyboard(doc, keys);
  });

  /* the sideways keyboard: same layout as the phone's, drawn inside the demo so it turns with it */
  function keyboard(doc, on) {
    var F = 'input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]):not([type=button]):not([type=submit]),textarea,[contenteditable=true],[contenteditable=""]';
    var host = doc.createElement('div'), up = false, num = false, field = null, hide;
    host.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:2147483647;transform:translateY(105%);transition:transform .3s cubic-bezier(.2,.7,.2,1);touch-action:none';
    var sh = host.attachShadow({ mode: 'open' }); doc.body.appendChild(host);
    function draw() {
      var R = num ? ['1234567890', '-/:;()$&@"', '.,?!\'_+#%'] : ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
      function k(v, l, f) { return '<button type="button" tabindex="-1" data-k="' + v.replace(/&/g, '&amp;').replace(/"/g, '&quot;') + '" style="flex:' + (f || 1) + '"' + (l ? ' class="o" aria-label="' + l[1] + '"' : '') + '>' + (l ? l[0] : (up ? v.toUpperCase() : v).replace(/&/g, '&amp;')) + '</button>'; }
      function row(t) { return t.split('').map(function (c) { return k(c); }).join(''); }
      sh.innerHTML = '<style>:host{all:initial}div{background:#d1d4db;padding:10px 12px 14px;display:grid;gap:10px}p{margin:0;display:flex;gap:9px}button{font:400 27px/1 -apple-system,system-ui,sans-serif;height:62px;min-width:0;padding:0;border:0;border-radius:9px;background:#fff;color:#000;box-shadow:0 1px 0 #898a8d;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none}.o{background:#abb0bc;font-size:21px}button:active{background:#e6e8ed}svg{width:30px;height:30px;fill:none;stroke:#000;stroke-width:1.8;stroke-linejoin:round;stroke-linecap:round;vertical-align:middle}</style><div>'
        + '<p>' + row(R[0]) + '</p><p style="padding:0 ' + (num ? 0 : 50) + 'px">' + row(R[1]) + '</p><p>'
        + k('shift', ['<svg viewBox="0 0 24 24"' + (up ? ' style="fill:#000"' : '') + '><path d="M12 4 4 12h4.5v7h7v-7H20z"/></svg>', 'Shift'], 1.4) + row(R[2])
        + k('back', ['<svg viewBox="0 0 24 24"><path d="M9 5h12v14H9l-6-7zM12.5 9.5l5 5m0-5l-5 5"/></svg>', 'Delete'], 1.4) + '</p><p>'
        + k('num', [num ? 'ABC' : '123', 'Numbers'], 1.6) + k('@') + k(' ', ['space', 'Space'], 6) + k('.') + k('enter', ['return', 'Return'], 2) + k('done', ['Done', 'Hide keyboard'], 1.6) + '</p></div>';
    }
    draw();
    function calm() { doc.querySelectorAll(F).forEach(function (f) { if (on()) f.setAttribute('inputmode', 'none'); else if (f.getAttribute('inputmode') === 'none') f.removeAttribute('inputmode'); }); }
    doc.addEventListener('touchstart', calm, true); doc.addEventListener('pointerdown', calm, true);
    function lift(n) { var r = doc.getElementById('root'); if (r) { r.style.transition = 'transform .3s cubic-bezier(.2,.7,.2,1)'; r.style.transform = n ? 'translateY(' + -n + 'px)' : ''; } }
    doc.addEventListener('focusin', function (e) {
      if (!on() || !e.target.matches || !e.target.matches(F)) return;
      calm(); clearTimeout(hide); field = e.target; host.style.transform = 'none'; var top = doc.scrollingElement.scrollTop; [0, 60, 200, 400].forEach(function (t) { setTimeout(function () { still(); doc.scrollingElement.scrollTop = top; doc.scrollingElement.scrollLeft = 0; }, t); });
      var r = field.getBoundingClientRect(); if (!host.up) lift(Math.max(0, r.bottom + 40 - (doc.defaultView.innerHeight - host.offsetHeight))); host.up = true;
    });
    function away() { host.style.transform = 'translateY(105%)'; host.up = false; lift(0); field = null; }
    doc.addEventListener('focusout', function () { clearTimeout(hide); hide = setTimeout(away, 120); });
    function type(c, del) {
      if (!field) return; if (doc.activeElement !== field) field.focus({ preventScroll: true });
      if (doc.execCommand(del ? 'delete' : 'insertText', false, c)) return;
      var P = doc.defaultView[field.tagName === 'TEXTAREA' ? 'HTMLTextAreaElement' : 'HTMLInputElement'];   /* React reads the value through its own setter */
      if (!('value' in field)) return; Object.getOwnPropertyDescriptor(P.prototype, 'value').set.call(field, del ? field.value.slice(0, -1) : field.value + c);
      field.dispatchEvent(new (doc.defaultView.Event)('input', { bubbles: true }));
    }
    function stop(e) { if (e.cancelable) e.preventDefault(); e.stopPropagation(); }
    sh.addEventListener('mousedown', stop); sh.addEventListener('touchstart', function (e) { if (e.touches.length === 1 && e.cancelable) e.preventDefault(); }, { passive: false });
    sh.addEventListener('pointerdown', function (e) {
      stop(e); var b = e.target.closest('button'); if (!b) return; var v = b.dataset.k;
      if (v === 'shift') { up = !up; draw(); } else if (v === 'num') { num = !num; draw(); } else if (v === 'back') type('', true); else if (v === 'done') { field && field.blur(); }
      else if (v === 'enter') {
        var f = field, go = f && f.dispatchEvent(new (doc.defaultView.KeyboardEvent)('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }));
        if (go && f.tagName === 'INPUT' && f.form) f.form.requestSubmit(); else if (go && f.tagName === 'TEXTAREA') type('\n');
      } else { type(up ? v.toUpperCase() : v); if (up) { up = false; draw(); } }
    });
  }
};
