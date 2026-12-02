/* ERROR SCREENS for m--k.me (her 2026-11-30). One file renders every screen: render(kind) fills <main id="err">.
   ES5 ONLY, on purpose: the "old browser" screen has to run on the very browsers that can't run app.js
   (2026-08-17: one regex lookbehind killed all of app.js on iOS < 16.4).
   Every drawing starts as one dot that squishes, then springs and draws its lines (pathLength 1), like the Vantage alerts;
   --d is each part's start. Small marks never touch the main shape (her 2026-11-30 sparkle rule). */
(function () {
  var A = {
    /* her 2026-12-01: "instead of page not found on a paper ... a detective hat and like a detective pipe with detective smoke coming off of
       the pipe, and then like an eyeglass ... a detective looking for it ... only like the outlines": a deerstalker draws itself, the pipe
       draws under its brim, smoke curls up from the bowl and keeps drifting, then the magnifier swings in, looking. Outlines only. Her later note "the line thickness is all over the place": one line weight (.one). The side-profile Sherlock was tried and dropped ("The detective used to look way better"). */
    notfound: '<path class="s one draw" pathLength="1" style="--d:.1s;--t:.45s" d="M14.5 19c0-6.6 4.2-11 9.5-11s9.5 4.4 9.5 11"/>' +
      '<path class="s one draw" pathLength="1" style="--d:.45s;--t:.3s" d="M14.5 19C11.8 19 9.5 19.5 7.6 20.6"/>' +
      '<path class="s one draw" pathLength="1" style="--d:.5s;--t:.3s" d="M33.5 19c2.7 0 5 .5 6.9 1.6"/>' +
      '<path class="s one draw" pathLength="1" style="--d:.55s;--t:.3s" d="M14.5 19h19"/>' +
      '<path class="s one draw" pathLength="1" style="--d:.7s;--t:.3s" d="M24 8v11"/>' +
      '<path class="s one draw" pathLength="1" style="--d:.85s;--t:.35s" d="M8 27.5h5.4v5.2a2.7 2.7 0 0 1-5.4 0z"/>' +
      '<path class="s one draw" pathLength="1" style="--d:1.05s;--t:.3s" d="M13.4 32.6L20.6 30"/>' +
      '<path class="s one puff" style="--d:1.3s" d="M9.6 25.3c-1.3-1.1 1.3-2.2 0-3.3"/>' +
      '<path class="s one puff" style="--d:1.7s" d="M12 24.9c-1.1-1 1.1-2 0-3"/>' +
      '<g class="swing" style="--d:1.75s">' +
      '<circle class="hole pop" style="--d:1.1s" cx="31.5" cy="33" r="6"/>' +
      '<circle class="s one draw" pathLength="1" style="--d:1.12s" cx="31.5" cy="33" r="6"/>' +
      '<path class="s one draw" pathLength="1" style="--d:1.45s;--t:.25s" d="M35.9 37.4l4.3 4.3"/></g>',
    /* laptop: the wifi arcs spring up, a slash draws across (her 2026-12-01: no dot) */
    offline_laptop: '<path class="s arc" style="--d:.3s" d="M17.4 30.6a9.4 9.4 0 0 1 13.2 0"/>' +
      '<circle class="f pop" style="--d:.66s" cx="24" cy="37.2" r="3.2"/>' +   /* her 2026-12-01: the bottom dot belongs in the wifi; it pops in last, after the arcs, never alone first */
      '<path class="s arc" style="--d:.42s" d="M11.4 24.4a18 18 0 0 1 25.2 0"/>' +
      '<path class="s arc" style="--d:.54s" d="M5.6 18.2a26.4 26.4 0 0 1 36.8 0"/>' +
      '<path class="s draw gap" pathLength="1" style="--d:.95s" d="M8.4 7.2l31.2 31.2"/>' +
      '<path class="s draw" pathLength="1" style="--d:.95s" d="M8.4 7.2l31.2 31.2"/>',
        /* phone: the same wifi drawing (her 2026-12-01: drop the signal bars) */
    offline_phone: '<path class="s arc" style="--d:.3s" d="M17.4 30.6a9.4 9.4 0 0 1 13.2 0"/>' +
      '<circle class="f pop" style="--d:.66s" cx="24" cy="37.2" r="3.2"/>' +
      '<path class="s arc" style="--d:.42s" d="M11.4 24.4a18 18 0 0 1 25.2 0"/>' +
      '<path class="s arc" style="--d:.54s" d="M5.6 18.2a26.4 26.4 0 0 1 36.8 0"/>' +
      '<path class="s draw gap" pathLength="1" style="--d:.95s" d="M8.4 7.2l31.2 31.2"/>' +
      '<path class="s draw" pathLength="1" style="--d:.95s" d="M8.4 7.2l31.2 31.2"/>',
    moon: '<g transform="scale(2)"><mask id="mkMoon"><rect width="24" height="24" fill="#fff"/><circle class="bite" style="--d:.5s" cx="17.2" cy="7.6" r="6.6" fill="#000"/></mask>' +
      '<circle class="f sqx" cx="11" cy="13" r="2"/>' +
      '<circle class="f pop" style="--d:.2s" cx="11" cy="13" r="8" mask="url(#mkMoon)"/>' +
      '<path class="f pop" style="--d:.95s" d="M19.9 8.4l.75 1.65 1.65.75-1.65.75-.75 1.65-.75-1.65-1.65-.75 1.65-.75z"/>' +
      '<path class="f pop" style="--d:1.08s" d="M16.6 4.2l.5 1.1 1.1.5-1.1.5-.5 1.1-.5-1.1-1.1-.5 1.1-.5z"/></g>',
    /* her 2026-12-01: password-protected case studies: the padlock draws, its shackle snaps shut, the keyhole drops in */
    locked: '<path class="s one draw shut" pathLength="1" style="--d:.45s;--t:.4s" d="M17 22v-5.5a7 7 0 0 1 14 0V22"/>' +
      '<rect class="s one draw" pathLength="1" style="--d:.1s;--t:.5s" x="10.5" y="22" width="27" height="20" rx="4.5"/>' +
      '<circle class="s one pop" style="--d:.95s" cx="24" cy="30.5" r="2.4"/>' +
      '<path class="s one draw" pathLength="1" style="--d:1.05s;--t:.2s" d="M24 33v3.4"/>',
    /* laptop: a browser window, a cobweb in its corner, a spider lets itself down: it's been a while */
    old_laptop: '<circle class="f sqx" cx="24" cy="24" r="2.6"/>' +
      '<path class="s draw" pathLength="1" style="--d:.22s;--t:.6s" d="M9.5 9h29a3.5 3.5 0 0 1 3.5 3.5v23a3.5 3.5 0 0 1-3.5 3.5h-29A3.5 3.5 0 0 1 6 35.5v-23A3.5 3.5 0 0 1 9.5 9z"/>' +
      '<path class="s draw" pathLength="1" style="--d:.6s;--t:.3s" d="M6 16h36"/>' +
      '<circle class="f pop" style="--d:.75s" cx="10.5" cy="12.5" r="1.1"/><circle class="f pop" style="--d:.82s" cx="14" cy="12.5" r="1.1"/><circle class="f pop" style="--d:.89s" cx="17.5" cy="12.5" r="1.1"/>' +
      '<path class="s thin draw" pathLength="1" style="--d:.95s;--t:.3s" d="M42 16L28.8 20.8M42 16L32.1 25.9M42 16L37.2 29.2"/>' +
      '<path class="s thin draw" pathLength="1" style="--d:1.1s;--t:.35s" d="M36 16Q37 16.9 36.4 18Q37.7 18.7 37.7 20.3Q39.3 20.3 40 21.6Q41.1 21 42 22"/>' +
      '<path class="s thin draw" pathLength="1" style="--d:1.2s;--t:.4s" d="M31 16Q32.8 17.6 31.7 19.8Q34.1 21 34.2 23.8Q37 23.9 38.3 26.3Q40.4 25.2 42 27"/>' +
      '<path class="s thin draw" pathLength="1" style="--d:1.45s;--t:.5s" d="M34.2 23.8V29.6"/>' +
      '<g class="drop" style="--d:1.45s"><circle class="f" cx="34.2" cy="31.8" r="2.2"/><path class="s thin" d="M32.2 31l-1.8-1.2M32.2 32.6l-1.8 1.2M36.2 31l1.8-1.2M36.2 32.6l1.8 1.2"/></g>',
    /* phone: the same story, in a phone */
    old_phone: '<circle class="f sqx" cx="24" cy="24" r="2.6"/>' +
      '<path class="s draw" pathLength="1" style="--d:.22s;--t:.6s" d="M17.5 5h13a3.5 3.5 0 0 1 3.5 3.5v31a3.5 3.5 0 0 1-3.5 3.5h-13a3.5 3.5 0 0 1-3.5-3.5v-31A3.5 3.5 0 0 1 17.5 5z"/>' +
      '<path class="s thin pop" style="--d:.7s" d="M21.5 39.4h5"/>' +
      '<path class="s thin draw" pathLength="1" style="--d:.85s;--t:.3s" d="M33 6L22.7 9.7M33 6L25.2 13.8M33 6L29.3 16.3"/>' +
      '<path class="s thin draw" pathLength="1" style="--d:1s;--t:.35s" d="M28 5Q28.8 6.7 28.3 7.7Q29.4 8.3 29.5 9.5Q30.7 9.6 31.3 10.7Q32.3 10.2 34 11"/>' +
      '<path class="s thin draw" pathLength="1" style="--d:1.1s;--t:.4s" d="M24 5Q25.5 7.3 24.5 9.1Q26.6 10.1 26.6 12.4Q28.9 12.4 29.9 14.5Q31.7 13.5 34 15"/>' +
      '<path class="s thin draw" pathLength="1" style="--d:1.35s;--t:.5s" d="M26.6 12.4V19"/>' +
      '<g class="drop" style="--d:1.35s"><circle class="f" cx="26.6" cy="21.2" r="2.2"/><path class="s thin" d="M24.6 20.4l-1.8-1.2M24.6 22l-1.8 1.2M28.6 20.4l1.8-1.2M28.6 22l1.8 1.2"/></g>',
    /* phone-only: the page came back after the phone reloaded it: a refresh arrow draws round, then spins home */
    reloaded: '<circle class="f sqx" cx="24" cy="24" r="2.6"/>' +
      '<g class="spin" style="--d:.75s"><path class="s draw" pathLength="1" style="--d:.2s;--t:.55s" d="M34.8 25.9A11 11 0 1 1 33.5 18.5"/>' +
      '<path class="s pop" style="--d:.7s" d="M33.9 14l-.4 4.5-4.1-1.9"/></g>'
  };
  /* ✎ every sentence and label below is a DRAFT for her to rewrite (her rule: never write site copy as final) */
  var T = {
    locked: { say: 'This case study is private. Enter the password to see it.', btn: 'UNLOCK', lock: 1 },
    notfound: { say: 'Oops, struggling to find this page.', btn: 'GO HOME', go: '/' },
    offline_laptop: { say: 'The page will reload once you’re connected again.', btn: 'TRY AGAIN', retry: 1 },
    offline_phone: { say: 'The page will reload once you’re connected again.', btn: 'TRY AGAIN', retry: 1 },
    moon: { say: 'The page will reload once you’re connected again.', btn: 'TRY AGAIN', retry: 1 },
    old_laptop: { say: 'This browser is too old for my site. Update it or read my resume.', btn: 'RESUME', go: '/assets/Madhumita-Krishnan-Resume.pdf' },
    old_phone: { say: 'This iPhone needs an update for my site. Update it or read my resume.', btn: 'RESUME', go: '/assets/Madhumita-Krishnan-Resume.pdf' },
    reloaded: { say: 'Your phone reloaded this page to free up memory. Jump back to where you were.', btn: 'JUMP BACK', back: 1 }
  };
  var q = location.search, de = document.documentElement;
  function arg(k) { var m = new RegExp('[?&]' + k + '=([^&]*)').exec(q); return m ? decodeURIComponent(m[1]) : ''; }
  /* day/night: the review page says which; otherwise what the site last showed (mk-shown), else the clock */
  var th = arg('theme');
  if (!th) { try { th = localStorage.getItem('mk-shown'); } catch (e) { } }
  if (!th) { var h = new Date().getHours(); th = (h < 7 || h >= 19) ? 'night' : 'day'; }
  if (th === 'night') de.setAttribute('data-theme', 'night');
  var dev = arg('d') || (window.matchMedia && matchMedia('(max-width:700px), (pointer:coarse)').matches ? 'phone' : 'laptop');
  de.setAttribute('data-device', dev);
  if (arg('labels')) de.setAttribute('data-labels', arg('labels'));
  var review = /[?&]review\b/.test(q);

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function render(kind) {
    var key = A[kind + '_' + dev] ? kind + '_' + dev : kind, t = T[key], el = document.getElementById('err');
    if (!t || !el) return;
    if (key === 'old_phone' && !/iP(hone|od)/.test(navigator.userAgent) && !review) t.say = 'This phone’s browser is too old for my site. Update it or read my resume.';
    var art = '<div class="art art-' + kind + '" aria-hidden="true"><svg viewBox="0 0 48 48">' + A[key] + '</svg></div>';
    var btn = '<a class="btn rise" style="--d:1.15s" data-hand="' + t.btn + '" href="' + esc(t.go || location.href) + '">' + t.btn + '</a>';
    var body = art + '<h1 class="rise" style="--d:.95s">' + esc(t.say) + '</h1>' + btn;
    if (t.lock) body = art + '<h1 class="rise" style="--d:.95s">' + esc(t.say) + '</h1>' +
      '<form class="lock rise" style="--d:1.1s" autocomplete="off"><label class="vh" for="mk-pw">Password</label>' +
      '<input id="mk-pw" type="password" placeholder="Password" autocomplete="current-password" required>' +
      '<button class="btn" type="submit" data-hand="UNLOCK">UNLOCK</button></form>' +
      '<p class="lock-no" role="status" aria-live="polite"></p>' +
      '<a class="lock-back rise" style="--d:1.25s" href="/">GO BACK</a>';
    if (kind === 'reloaded') {
      /* the note sits on the real page it is about: the review shows the home page behind it */
      el.className = '';
      el.innerHTML = (review ? '<div class="sheet-host" aria-hidden="true"><iframe src="/?theme=' + th + '" tabindex="-1" title=""></iframe></div>' : '') +
        '<div class="sheet" role="dialog" aria-live="polite"><span class="grab"></span>' + body + '</div>';
    } else { el.className = 'err'; el.innerHTML = body; }
    document.title = kind === 'notfound' ? 'Page not found · M--K' : 'M--K';
    if (t.lock) {
      /* the protected page supplies window.mkUnlock(password) -> Promise<boolean> (it decrypts the case study); the review fakes it with 'demo' */
      var f = el.querySelector('.lock'), no = el.querySelector('.lock-no'), pw = el.querySelector('#mk-pw');
      el.querySelector('.lock-back').onclick = function () { if (history.length > 1) { history.back(); return false; } };
      f.onsubmit = function (e) {
        e.preventDefault();
        var tryIt = window.mkUnlock || function (v) { return Promise.resolve(review && v === 'demo'); };
        tryIt(pw.value).then(function (ok) {
          if (ok) { no.textContent = review ? 'Unlocked' : ''; return; }
          no.textContent = 'That password didn\u2019t work.'; f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); pw.select();
        });
      };
      return;
    }
    var b = el.querySelector('.btn');
    if (t.retry) b.onclick = function () { if (!review) location.reload(); return false; };
    if (t.back) b.onclick = function () { var s = el.querySelector('.sheet'); s.style.transition = 'transform .3s, opacity .3s'; s.style.transform = 'scale(.96)'; s.style.opacity = '0';
      if (!review) { try { scrollTo(0, +sessionStorage.getItem('mk-y') || 0); } catch (e) { } } return false; };
    if (review && t.go) b.onclick = function () { return false; };
    /* offline: open the page by itself the moment the connection is back (the Vantage screens do the same) */
    if (t.retry && !review) {
      var back = function () { var x = new XMLHttpRequest(); x.open('HEAD', location.href + (location.search ? '&' : '?') + 'online=' + (+new Date()), true); x.onload = function () { if (x.status < 400) location.reload(); }; x.send(); };
      if (window.addEventListener) addEventListener('online', back);
      setInterval(back, 4000);
    }
  }
  window.mkError = { render: render, kinds: T };
  /* the page says which screen it is (404.html, offline.html), or the review asks with ?e= */
  var kind = de.getAttribute('data-err') || arg('e');
  if (kind) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { render(kind); }); else render(kind); }
})();
