/* PUZZLE LINES (her 2026-12-02: "What if we did like line like animations? Like you know how you did for the errors, you did line animations.
   What if we did line animations on top of the like cards?"; then, seeing them on the real puzzle: "animations off. the lines are great").
   ON by default on look H. Loaded by build.js on the home page (local builds; on Vercel once LINES_LIVE is true) and by puzzle-lines/index.html.
   The error-screen rules, kept: every drawing starts as ONE dot that squishes, then springs and draws its lines (pathLength 1); outlines only;
   ONE line weight everywhere (every scaled part gets its stroke divided back, so the weight never changes, even mid-spring); small marks never
   touch the main shape (where a part must pass over another, the one underneath is cut away round it, like errors' .gap); no words.
   Her OpenAI class: one thing at a time, a new beat every ~1.5-3 s, nothing ever fully still (a slow float under everything), a pointer that
   makes things respond.
   Every drawing is a pure function of time (seek(t)), so any frame can be checked exactly. ES5 on purpose (no lookbehind: 2026-08-17).
   Drawn in BOARD UNITS inside the piece's STAGE = puzzle-three's safeRect (checked by puzzle-lines/make-stage.js), so all four share one scale. */
(function () {
  var STAGE = {"editor":{"s":[44,54,513.7,147],"box":[0,0,560,280]},"phone":{"s":[708,44,929.6,187],"box":[560,0,1000,280]},"train":{"s":[78,324,263.9,467],"box":[0,280,420,560]},"todo":{"s":[634,368,875.6,515],"box":[420,280,1000,560]}};
  var SW = 3.6, MINPX = 1.6;   // the one line weight, in board units (about 4px on a 1440 laptop); never thinner than MINPX on screen
  var INK = { editor: '#fff', phone: '#161a24', train: '#fff', todo: '#fff' }, GREEN = '#1CD05E';
  var NS = 'http://www.w3.org/2000/svg', uid = 0;

  /* ---- time helpers ---- */
  function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function u(t, a, d) { return cl((t - a) / d); }
  function sm(x) { x = cl(x); return x * x * (3 - 2 * x); }
  function io(x) { x = cl(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  /* a spring 0 -> 1: bouncy (about 22% over, then settles) or soft (about 8% over) */
  function spr(x) { x = cl(x); return x >= 1 ? 1 : 1 - Math.exp(-5 * x) * Math.cos(3 * Math.PI * x); }
  function soft(x) { x = cl(x); return x >= 1 ? 1 : 1 - Math.exp(-6 * x) * Math.cos(2.4 * Math.PI * x); }
  function pop(x) { x = cl(x); return x <= 0 ? 0 : spr(x); }   // a scale that springs up from nothing
  function lerp(a, b, k) { return a + (b - a) * k; }
  /* the error screens' dot squish (errors/screens.css @keyframes squish), as [sx, sy] */
  function squish(t) { var K = [[0, 0, 0], [.35, 1.7, .45], [.55, .75, 1.35], [.75, 1.12, .9], [1, 1, 1]], x = cl(t / .6), i = 1;
    while (i < K.length - 1 && x > K[i][0]) i++; var k = sm((x - K[i - 1][0]) / (K[i][0] - K[i - 1][0])); return [lerp(K[i - 1][1], K[i][1], k), lerp(K[i - 1][2], K[i][2], k)]; }

  /* ---- shape helpers (paths only: WebKit's pathLength is reliable on <path>) ---- */
  function n(v) { return +v.toFixed(2); }
  function n4(v) { return +v.toFixed(4); }   // scales and strokes: precise, so the divided-back weight stays exact even mid-pop
  function rr(cx, cy, w, h, r) { r = Math.min(r, w / 2, h / 2); var x0 = cx - w / 2, y0 = cy - h / 2, x1 = cx + w / 2, y1 = cy + h / 2;   // starts top middle, clockwise
    return 'M' + n(cx) + ' ' + n(y0) + 'H' + n(x1 - r) + 'A' + n(r) + ' ' + n(r) + ' 0 0 1 ' + n(x1) + ' ' + n(y0 + r) + 'V' + n(y1 - r) + 'A' + n(r) + ' ' + n(r) + ' 0 0 1 ' + n(x1 - r) + ' ' + n(y1) +
      'H' + n(x0 + r) + 'A' + n(r) + ' ' + n(r) + ' 0 0 1 ' + n(x0) + ' ' + n(y1 - r) + 'V' + n(y0 + r) + 'A' + n(r) + ' ' + n(r) + ' 0 0 1 ' + n(x0 + r) + ' ' + n(y0) + 'Z'; }
  function ci(cx, cy, r) { return 'M' + n(cx) + ' ' + n(cy - r) + 'A' + n(r) + ' ' + n(r) + ' 0 1 1 ' + n(cx) + ' ' + n(cy + r) + 'A' + n(r) + ' ' + n(r) + ' 0 1 1 ' + n(cx) + ' ' + n(cy - r) + 'Z'; }
  function scaleD(d, k) { return d.replace(/-?\d*\.?\d+/g, function (v) { return n(+v * k); }); }
  function P(k, d, extra) { return '<path data-k="' + k + '" d="' + d + '"' + (extra || '') + '/>'; }
  function L(k, d) { return P(k, d, ' pathLength="1" stroke-dasharray="1 1"'); }   // a line that draws itself

  /* ---- the drawings: markup (centred on 0,0, in board units) + f(t, e, h) ---- */
  var THUMB0 = 'M-6 6.8v-7.5l3.4-5.5c.6-1 2.2-.6 2.2.6v3.4h3.2c1.2 0 2.1 1.1 1.8 2.3l-1.2 4.8c-.2.9-1 1.5-1.9 1.5H-6z', CUFF0 = 'M-9.4 -.6V7.4';
  var CURSOR = 'M0 0V27L7 21 12.2 32 17.4 29.6 12.4 19H21.6Z';
  /* a fingertip, seen from the front, coming up from below; its tip's top is at y -2 */
  var FINGER = 'M-13 54V11A13 13 0 0 1 13 11V54', FINGER_M = FINGER + 'Z', NAIL = 'M-6 17V12A6 6 0 0 1 6 12V17';
  function el2(cx, cy, rx, ry) { return 'M' + n(cx - rx) + ' ' + n(cy) + 'A' + n(rx) + ' ' + n(ry) + ' 0 1 1 ' + n(cx + rx) + ' ' + n(cy) + 'A' + n(rx) + ' ' + n(ry) + ' 0 1 1 ' + n(cx - rx) + ' ' + n(cy) + 'Z'; }
  /* a knock-out mask: wherever the named shapes sit, the lines underneath are cut away (with a gap), so a part passing over another never
     tangles with it (errors' .gap, but transparent, so it works on any lit piece colour) */
  function KO(id, keys, d, extra) { return '<mask id="' + id + '" maskUnits="userSpaceOnUse" x="-999" y="-999" width="1998" height="1998"><rect x="-999" y="-999" width="1998" height="1998" fill="#fff"/>' +
    keys.map(function (k, i) { return P(k, d[i] || '', ' fill="#000" stroke="#000"' + (extra || '')); }).join('') + '</mask>'; }
  var D = {};

  /* 1 · EDITOR (her: "a toggle and then like a text box with like a word in it with like dotted lines around it ... Maybe even have a cursor in
     there"; then, seeing it: "Editor doesn't use like that toggle thing. It uses a slider"). HER slider (taste-sliders.js / the Editor demo's
     .ed-p range): a thin track line, the fill ANCHORED LEFT up to a round thumb (it never leaves the left end), the thumb SQUISHES while held
     (window.tasteSquish: wider along the drag, flatter across). The cursor grabs the thumb and drags it; the selected word grows with it. */
  var ED_DASH = (function () {   // the dashed selection box round the word, as separate dashes that pop on round it (they stop short of the corner handles)
    var w = 84, h = 64, out = [], sides = [[-w / 2, -h / 2, 1, 0, w], [w / 2, -h / 2, 0, 1, h], [w / 2, h / 2, -1, 0, w], [-w / 2, h / 2, 0, -1, h]];
    sides.forEach(function (s) { var free = s[4] - 2 * 12, k = Math.max(1, Math.round((free + 5) / 12)), dl = (free - (k - 1) * 5) / k;
      for (var i = 0; i < k; i++) { var a = 12 + i * (dl + 5); out.push([s[0] + s[2] * a, s[1] + s[3] * a, s[0] + s[2] * (a + dl), s[1] + s[3] * (a + dl)]); } });
    return { w: w, h: h, d: out };
  })();
  var SL = { x0: -120, x1: 120, y: -78, r: 10, gap: 6 };
  /* her 2026-12-02: "Just separate the slider ... from where the texting is and put them at different parts of the puzzle so that they take up
     more space, but do so without seeming squished": the text box sits on the left of the card, the slider on the right, side by side across
     the room above the knobs (DESIGN.editor is that wide strip). Both keep their drawn sizes; the slider and box are only MOVED (ED.s, ED.b). */
  var ED = { s: [210, 78], b: [-216, -36] };
  D.editor = { T: 7.6, rest: 6.4, dot: [ED.b[0], ED.b[1] + 36],
    svg: function (id) {
      var s = '<g data-k="under" mask="url(#' + id + 'm)"><g transform="translate(' + ED.s.join(' ') + ')">' + P('trk', '', ' opacity=".42"') + P('fill', '') + P('thumb', '') + '</g>' +
        '<g transform="translate(' + ED.b.join(' ') + ')">' + L('box', rr(0, 36, 260, 128, 16)) +
        '<g data-k="word">' + L('A1', 'M-25 17L-12 -17L1 17') + L('A2', 'M-19.6 5H-4.4') + L('a1', ci(14.5, 7, 10)) + L('a2', 'M24.5 -3.5V17') + '</g>' +
        '<g data-k="sel">' + ED_DASH.d.map(function (q, i) { return P('d' + i, 'M' + n(q[0]) + ' ' + n(q[1]) + 'L' + n(q[2]) + ' ' + n(q[3])); }).join('') +
        [0, 1, 2, 3].map(function (i) { return P('h' + i, rr(0, 0, 9, 9, 1.5)); }).join('') + '</g></g></g>' +
        P('cur', CURSOR, ' stroke-linejoin="round"');
      return s + KO(id + 'm', ['curm'], [CURSOR], ' stroke-linejoin="round"');
    },
    f: function (t, e, h) {
      h.dr(e.box, u(t, .25, .6));
      /* the thumb: rests at 30%, dragged to 68% (3.9-4.9 s), let go, then nudged back to 55% (5.6-6.1 s): a second beat */
      var a1 = io(u(t, 3.9, 1.0)), a2 = io(u(t, 5.6, .5)), tx = lerp(lerp(-50, 40, a1), 10, a2);
      var held = (t > 3.78 && t < 4.95) || (t > 5.48 && t < 6.15), vel = Math.abs(lerp(-50, 40, io(u(t + .02, 3.9, 1))) - lerp(-50, 40, a1)) + Math.abs(lerp(40, 10, io(u(t + .02, 5.6, .5))) - lerp(40, 10, a2)),
        rel = Math.max(u(t, 4.95, .5) * (t < 5.48 ? 1 : 0), u(t, 6.15, .5)), sq = held ? .1 + Math.min(.32, vel * .09) : (rel > 0 && rel < 1 ? .1 * Math.exp(-5 * rel) * Math.cos(3 * Math.PI * rel) : 0);
      /* drawing in: the track runs out from the left end, the fill is the part left of the thumb (anchored left), the thumb pops on */
      var ext = SL.x0 + (SL.x1 - SL.x0) * sm(u(t, .45, .55)), tp = pop(u(t, 1.0, .5)), gap = SL.r + SL.gap,
        fx = Math.min(ext, tx - gap * (tp > .05 ? 1 : 0)), kx = tx + gap * (tp > .05 ? 1 : 0);
      e.fill.setAttribute('d', 'M' + SL.x0 + ' ' + SL.y + 'H' + n(Math.max(SL.x0, fx))); e.fill.style.visibility = ext > SL.x0 + .5 && fx > SL.x0 + .5 ? '' : 'hidden';
      e.trk.setAttribute('d', 'M' + n(Math.min(kx, ext)) + ' ' + SL.y + 'H' + n(ext)); e.trk.style.visibility = ext > kx + .5 ? '' : 'hidden';
      e.thumb.setAttribute('d', el2(0, 0, SL.r * (1 + sq), SL.r * (1 - .55 * sq))); h.tf(e.thumb, tx, SL.y, tp);
      h.dr(e.A1, u(t, 1.1, .35)); h.dr(e.A2, u(t, 1.4, .15)); h.dr(e.a1, u(t, 1.35, .3)); h.dr(e.a2, u(t, 1.6, .15));
      var grow = 1 + (tx + 50) / 90 * .34;   // the word's size follows the thumb, live, both ways (size only: the line weight stays hers)
      h.tf(e.word, 0, 36, grow); h.tf(e.sel, 0, 36, grow);
      for (var i = 0; i < ED_DASH.d.length; i++) { var q = ED_DASH.d[i]; h.tf(e['d' + i], 0, 0, pop(u(t, 1.9 + i * .5 / ED_DASH.d.length, .35)), 0, { about: [(q[0] + q[2]) / 2, (q[1] + q[3]) / 2], ps: grow }); }
      for (i = 0; i < 4; i++) { var c = [[-1, -1], [1, -1], [1, 1], [-1, 1]][i]; h.tf(e['h' + i], c[0] * ED_DASH.w / 2, c[1] * ED_DASH.h / 2, pop(u(t, 2.45 + i * .06, .45)), 0, { ps: grow }); }
      /* the cursor glides in from the lower right, lands ON the thumb, presses (grab), drags it, lets go, rests beside it, comes back for the nudge */
      var b = io(u(t, 2.85, .9)), cx = lerp(112, -50, b) + ED.s[0], cy = lerp(24 - ED.s[1], SL.y, b) - Math.sin(Math.PI * b) * 22 + ED.s[1];
      if (t > 3.75) { cx = tx + ED.s[0]; cy = SL.y + ED.s[1]; }
      var away = sm(u(t, 4.95, .4)) * (1 - sm(u(t, 5.25, .23)));   // after the drag it eases off the thumb a little, then returns for the nudge
      cx += 16 * away; cy += 22 * away;
      var cs = 1 - .16 * (Math.sin(Math.PI * u(t, 3.75, .2)) + Math.sin(Math.PI * u(t, 5.45, .2)));
      cx += Math.sin(t * 1.7) * 1.1 * u(t, 6.2, .6); cy += Math.cos(t * 1.3) * 1.1 * u(t, 6.2, .6);   // never quite still
      var co = sm(u(t, 2.85, .3)); h.op(e.cur, co); h.op(e.curm, co); h.tf(e.cur, cx, cy, cs); h.tf(e.curm, cx, cy, cs, 0, { mul: 2.6 });
    } };

  /* 2 · MOBILE EDITING (her: "Typically it shows up on the side, you click to it, and then after that the options pull out from the thing that
     you tap on, and then the voting happens above it"). Vantage's REVIEW (Vantage/cli/phone.js, phone-demo/vantage-review.js): the switch is a
     closed pill in the stack at the bottom left with its name; a tap opens it and the options slide out of it; tapping the option sets the
     gooey knob on it; tapping it AGAIN pops the thumbs (two round buttons in a pill) just ABOVE it; a thumbs up closes the pop and turns the
     knob green (her "the green dot happens"). A fingertip does the tapping. */
  var PH = { x0: -150, y: 30, h: 40, w0: 70, w1: 246, opt: [-62, -8, 46], kw: 44, kh: 30 };
  PH.by = PH.y - PH.h / 2 - 12 - 28;   // the vote pop's centre: just above the option
  var TUP = scaleD(THUMB0, 1.3), TCF = scaleD(CUFF0, 1.3);
  D.phone = { T: 7.8, rest: 6.4, dot: [PH.x0 + PH.w0 / 2, PH.y],
    svg: function (id) {
      return '<g data-k="under" mask="url(#' + id + 'f)">' + L('pill', '') + L('lab', 'M' + (PH.x0 + 23) + ' ' + PH.y + 'H' + (PH.x0 + 47)) +
        [0, 1, 2].map(function (i) { return P('o' + i, ci(0, 0, 4)); }).join('') + P('knob', '') +
        '<g data-k="vote">' + P('bub', rr(0, 0, 112, 56, 28)) + P('c0', ci(0, 0, 18)) + P('c1', ci(0, 0, 18)) +
        '<g data-k="up">' + P('u1', TUP, ' stroke-linejoin="round"') + P('u2', TCF) + '</g><g data-k="dn">' + P('d1', TUP, ' stroke-linejoin="round"') + P('d2', TCF) + '</g></g></g>' +
        '<g data-k="fg">' + P('fg1', FINGER) + P('fg2', NAIL) + '</g>' + KO(id + 'f', ['fgm'], [FINGER_M]);
    },
    f: function (t, e, h) {
      var P0 = PH, open = spr(u(t, 1.65, .85)), w = lerp(P0.w0, P0.w1, open), squash = t > 1.65 && t < 2.5 ? .12 * Math.sin(Math.PI * cl(open)) : 0;
      /* taps: [time it lands, x, y]; the finger rises in from below to the first, glides between, presses, and sinks away after the last */
      var TAPS = [[1.05, P0.x0 + 35, P0.y], [3.0, P0.opt[2], P0.y], [4.05, P0.opt[2], P0.y], [4.95, P0.opt[2] - 27, P0.by]], fx = TAPS[0][1], fy = TAPS[0][2] + 26, press = 0;
      for (var i = 0; i < TAPS.length; i++) { var T0 = TAPS[i][0], prev = i ? TAPS[i - 1] : [T0 - .45, TAPS[0][1], TAPS[0][2] + 26], mv = io(u(t, prev[0] + .3, T0 - prev[0] - .3));
        if (t >= prev[0]) { fx = lerp(prev[1], TAPS[i][1], mv); fy = lerp(prev[2], TAPS[i][2], mv); }
        press = Math.max(press, Math.sin(Math.PI * u(t, T0, .26))); }
      if (t > TAPS[3][0] + .3) { var dn = io(u(t, TAPS[3][0] + .3, .5)); fy = lerp(TAPS[3][2], TAPS[3][2] + 50, dn); }
      var fo = sm(u(t, .6, .3)) * (1 - sm(u(t, TAPS[3][0] + .45, .3)));
      h.op(e.fg, fo); h.op(e.fgm, fo); h.tf(e.fg, fx, fy + 3 * press, 1 - .06 * press); h.tf(e.fgm, fx, fy + 3 * press, 1 - .06 * press, 0, { mul: 2.6 });
      /* the pill: drawn closed, pressed by the first tap, then pulls out to the right from its own left end (goo: thinner while it stretches) */
      var pr = 1 - .07 * Math.sin(Math.PI * u(t, TAPS[0][0], .26));
      e.pill.setAttribute('d', rr(P0.x0 + w / 2, P0.y, w, P0.h * (1 - squash), P0.h / 2)); h.dr(e.pill, u(t, .25, .6)); h.tf(e.pill, 0, 0, pr, 0, { about: [P0.x0 + 35, P0.y] });
      h.dr(e.lab, u(t, .7, .25));
      /* the options slide out of the pill, one after another */
      for (i = 0; i < 3; i++) { var so = spr(u(t, 2.0 + i * .09, .55)); h.tf(e['o' + i], lerp(P0.x0 + 50, P0.opt[i], so), P0.y, pop(u(t, 2.0 + i * .09, .3))); h.op(e['o' + i], sm(u(t, 2.0 + i * .09, .2))); }
      /* the knob: on the first option, glides (stretching along its travel) to the one tapped; a thumbs up turns it green */
      var g = soft(u(t, TAPS[1][0] + .05, .7)), g2 = soft(u(t, TAPS[1][0] + .07, .7)), kx = lerp(P0.opt[0], P0.opt[2], g), st = Math.min(24, Math.abs(g2 - g) * 108 * 14);
      e.knob.setAttribute('d', rr(-st / 2, 0, P0.kw + st, P0.kh * (1 - st / 120), P0.kh / 2)); h.tf(e.knob, kx, P0.y, pop(u(t, 2.35, .5)) * (1 - .08 * Math.sin(Math.PI * u(t, TAPS[2][0], .26))));
      var gk = spr(u(t, 5.35, .6)); e.knob.style.fill = gk > 0 ? h.green : 'none'; e.knob.style.fillOpacity = n(cl(gk));
      h.op(e.o2, 1 - sm(u(t, 5.35, .25)));   // the knob's own option sits under the green
      /* the vote: pops ABOVE the option from its bottom, thumbs up is pressed, the pop shrinks away */
      var vin = pop(u(t, TAPS[2][0] + .15, .55)), vout = sm(u(t, 5.25, .3)), vs = vin * (1 - vout);
      h.tf(e.vote, 0, 0, vs, 0, { about: [P0.opt[2], P0.by + 28] }); h.op(e.vote, 1 - vout);
      ['bub', 'c0', 'c1'].forEach(function (k, j) { var bx = P0.opt[2] + [0, -27, 27][j]; h.tf(e[k], bx, P0.by, j === 1 ? 1 + .14 * Math.sin(Math.PI * u(t, TAPS[3][0], .35)) : 1, 0, { ps: vs }); });
      h.tf(e.up, P0.opt[2] - 27 + 1.5, P0.by - .5, 1, 0, { ps: vs }); h.tf(e.dn, P0.opt[2] + 27 - 1.5, P0.by + .5, 1, 180, { ps: vs });
    } };

  /* 3 · TO-DO LIST (her: "you need to see all of the competing priorities happen, like boom, boom, boom ... and then it quickly gets organized
     ... onto a clear list. It's like, wow, but it doesn't need to say the word wow"; then: "I want all of the stuff to like be shooting out from
     the bottom because it's like coming out from the prompt. Like it's essentially like this massive queue ... I like the way you cleaned it up").
     A prompt bar at the bottom; the asks shoot up out of it all over the place; the bar goes; they clean up into the list (unchanged). */
  var TD = [[-128, -54, -10, 74], [-52, -66, 8, 70], [24, -44, -6, 80], [138, -14, 11, 72], [-96, 28, 7, 78], [10, 14, -9, 70], [150, -80, -7, 66], [-170, -10, 9, 64]],
    TL = [176, 132, 196, 112, 160, 140], LX = -106, NL = 6, BAR = { y: 100, w: 300, h: 34 };
  D.todo = { T: 8.0, rest: 5.3, dot: [0, BAR.y],
    svg: function (id) {
      var s = '<g mask="url(#' + id + 'bm)">' + L('bar', rr(0, BAR.y, BAR.w, BAR.h, BAR.h / 2)) + '</g>', k;
      TD.forEach(function (c, i) { s += '<g' + (i < TD.length - 1 ? ' mask="url(#' + id + 'm' + i + ')"' : '') + '><g data-k="c' + i + '">' + P('b' + i, '') + P('l' + i, '') + '</g></g>'; });
      s += L('tick', 'M-6 0.5L-1.6 5L6.8 -5.2');
      for (var i = 0; i < TD.length - 1; i++) { k = []; for (var j = i + 1; j < TD.length; j++) k.push('m' + i + '_' + j); s += KO(id + 'm' + i, k, []); }   // card i is cut away under every card that came out after it
      k = []; for (j = 0; j < TD.length; j++) k.push('mb_' + j); s += KO(id + 'bm', k, []);   // and the bar under every card leaving it
      return s;
    },
    f: function (t, e, h) {
      var barOut = sm(u(t, 2.35, .35));
      h.dr(e.bar, u(t, .25, .5)); h.op(e.bar, 1 - barOut);
      for (var i = 0; i < TD.length; i++) {
        var c = TD[i], extra = i >= NL, t0 = .85 + i * .14, fl = u(t, t0, .55), fy = soft(fl), fxk = io(fl),
          p = pop(u(t, t0, .3)), m = extra ? 0 : spr(u(t, 2.6 + i * .05, .8)), jit = (1 - cl(m)) * u(t, t0 + .55, .3),
          sx = (i % 2 ? 1 : -1) * (12 + i * 5), x0 = lerp(sx, c[0], fxk), y0 = lerp(BAR.y - 6, c[1], fy),
          rot0 = lerp(0, c[2], fxk);
        /* the two extra asks don't make the list: they shrink away as it forms (the list keeps her six) */
        if (extra) p *= 1 - sm(u(t, 2.55, .3));
        var w = lerp(c[3], 22, m), hgt = lerp(32, 22, m), x = lerp(x0, LX, m) + Math.sin(t * 2.1 + i) * 1.4 * jit, y = lerp(y0, -85 + i * 34, m) + Math.cos(t * 1.9 + i * 2) * 1.4 * jit,
          rot = lerp(rot0, 0, m), d = rr(0, 0, w, hgt, 7), x1 = lerp(-c[3] / 2 + 14, 23, m), x2 = lerp(c[3] / 2 - 14, 23 + (TL[i] || 0), m);
        e['b' + i].setAttribute('d', d); e['l' + i].setAttribute('d', 'M' + n(x1) + ' 0H' + n(x2));
        h.tf(e['c' + i], x, y, p, rot);
        h.op(e['l' + i], i === 0 ? 1 - .55 * sm(u(t, 4.7, .4)) : 1);   // the ticked one reads as done
        for (var k = 0; k < i; k++) { var mk = e['m' + k + '_' + i]; mk.setAttribute('d', d); h.tf(mk, x, y, p, rot, { mul: 2.6 }); }
        var mb = e['mb_' + i]; mb.setAttribute('d', d); h.tf(mb, x, y, p, rot, { mul: 2.6 }); h.op(mb, 1 - barOut);
      }
      h.dr(e.tick, u(t, 3.75, .35)); h.tf(e.tick, LX, -85, 1);
    } };

  /* 4 · HOW I TRAIN AI (her: "it's mostly about prompting. It's mostly about learning"; then: "the how I train AI is good, but I wish it was
     better. It's kind of like AI is like categorizing and understanding the information"). NOW = the first one (a prompt is sent, a bulb lights
     with a tick). A, B, C = three ways of "categorising and understanding", picked with the TRAIN review switch (local only). */
  D.train = { T: 8.0, rest: 5.0, dot: [0, 74],
    svg: function () {
      return L('bar', rr(0, 74, 260, 44, 22)) + P('car', 'M0 -9V9') + '<g data-k="words">' + L('w0', 'M-104 74H-74') + L('w1', 'M-62 74H-20') + L('w2', 'M-8 74H38') + '</g>' +
        P('send', ci(0, 0, 13)) + L('arr', 'M107 81V67M101 72.5L107 66.5L113 72.5') +
        L('bulb', 'M-14 2C-14 -10 -32 -22 -32 -44A32 32 0 1 1 32 -44C32 -22 14 -10 14 2Z') + L('b1', 'M-12 13H12') + L('b2', 'M-7 22H7') +
        L('tick', 'M-12 -44L-3.5 -35L13 -54') + [0, 1, 2, 3, 4].map(function (i) { return P('r' + i, ''); }).join('');
    },
    f: function (t, e, h) {
      h.dr(e.bar, u(t, .25, .65));
      var W = [[-104, -74, 1.2], [-62, -20, 1.55], [-8, 38, 1.9]], cx = -104;
      for (var i = 0; i < 3; i++) { var k = u(t, W[i][2], .22); h.dr(e['w' + i], k); if (k > 0) cx = lerp(W[i][0], W[i][1], k) + 8; }
      var sent = u(t, 2.75, .45), blink = t > 2.2 && t < 2.75 ? (Math.floor((t - 2.2) / .25) % 2 ? 0 : 1) : 1;
      h.op(e.car, sm(u(t, .9, .15)) * blink * (1 - sm(sent))); h.tf(e.car, Math.min(cx, 50), 74, 1);
      h.tf(e.words, 0, -22 * sm(sent), 1); h.op(e.words, 1 - sm(sent));
      h.tf(e.send, 107, 74, pop(u(t, 2.3, .45)) * (t > 2.7 && t < 3 ? 1 - .14 * Math.sin(Math.PI * u(t, 2.7, .3)) : 1)); h.dr(e.arr, u(t, 2.45, .25));
      h.dr(e.bulb, u(t, 3.05, .7)); h.dr(e.b1, u(t, 3.6, .18)); h.dr(e.b2, u(t, 3.72, .16)); h.dr(e.tick, u(t, 3.95, .35));
      for (i = 0; i < 5; i++) {
        var a = (-90 + (i - 2) * 42) * Math.PI / 180, kk = pop(u(t, 4.35 + Math.abs(i - 2) * .07, .5)), br = Math.sin((t - 4.9) * 3) * 2.5 * u(t, 4.9, .5),
          r0 = 46 + br * .5, r1 = r0 + 10 * kk + br * .5;
        e['r' + i].setAttribute('d', 'M' + n(Math.cos(a) * r0) + ' ' + n(-44 + Math.sin(a) * r0) + 'L' + n(Math.cos(a) * r1) + ' ' + n(-44 + Math.sin(a) * r1)); h.op(e['r' + i], kk > .02 ? 1 : 0);
      }
    } };

  /* TRAIN A · SORT: a jumble of marks (three kinds) is understood, and each kind is put into its own labelled tray */
  var SA = { mk: [[-128, -88, 0], [-96, -54, 2], [-60, -98, 1], [-26, -60, 1], [8, -94, 0], [40, -54, 2], [72, -98, 2], [104, -60, 0], [134, -90, 1]], tx: [-96, 0, 96], ty0: -4, ty1: 92, tw: 76, lane: -28 };
  function mark(kind, k) { k = k || 1; return kind === 0 ? ci(0, 0, 8 * k) : kind === 1 ? 'M0 ' + n(-9 * k) + 'L' + n(9 * k) + ' ' + n(7 * k) + 'H' + n(-9 * k) + 'Z' : rr(0, 0, 15 * k, 15 * k, 3 * k); }   // built at size (scaling a path's numbers would bend its arc flags)
  D.trainA = { T: 7.4, rest: 5.0, dot: [0, -60],
    svg: function () {
      var s = '';
      SA.tx.forEach(function (x, i) { s += L('tr' + i, 'M' + (x - SA.tw / 2) + ' ' + SA.ty0 + 'V' + (SA.ty1 - 12) + 'A12 12 0 0 0 ' + (x - SA.tw / 2 + 12) + ' ' + SA.ty1 + 'H' + (x + SA.tw / 2 - 12) + 'A12 12 0 0 0 ' + (x + SA.tw / 2) + ' ' + (SA.ty1 - 12) + 'V' + SA.ty0) +
        L('lb' + i, 'M' + (x - 14) + ' ' + (SA.ty1 + 14) + 'H' + (x + 14)); });
      SA.mk.forEach(function (m, i) { s += P('k' + i, mark(m[2]), ' stroke-linejoin="round"'); });
      return s;
    },
    f: function (t, e, h) {
      var cnt = [0, 0, 0];
      for (var i = 0; i < 3; i++) { h.dr(e['tr' + i], u(t, 1.7 + i * .12, .55)); h.dr(e['lb' + i], u(t, 2.25 + i * .08, .2)); }
      SA.mk.forEach(function (m, i) {
        /* it rises to a lane above the trays, glides over its own tray, then drops straight in (never through a tray wall) */
        var slot = cnt[m[2]]++, t0 = 2.6 + i * .17, f = u(t, t0, .75), tx = SA.tx[m[2]], ty = SA.ty1 - 18 - slot * 25,
          j = (1 - cl(f)) * u(t, .3 + i * .1 + .4, .3), x = lerp(m[0], tx, io(u(t, t0 + .1, .4))) + Math.sin(t * 2.3 + i * 1.7) * 2.2 * j,
          y = (f < .45 ? lerp(m[1], SA.lane, io(f / .45)) : lerp(SA.lane, ty, io((f - .45) / .55))) + Math.cos(t * 2 + i) * 2.2 * j,
          rot = (1 - cl(f)) * ((i % 3) - 1) * 14, land = t0 + .75, bump = 1 + .1 * Math.sin(Math.PI * u(t, land, .25));
        h.tf(e['k' + i], x, y, pop(u(t, .3 + i * .1, .45)) * bump, rot);
      });
      /* understood: each tray's label grows a little (it has a name now), one after another */
      for (i = 0; i < 3; i++) { var g = spr(u(t, 4.3 + i * .15, .6)), x = SA.tx[i]; e['lb' + i].setAttribute('d', 'M' + n(x - lerp(14, 24, g)) + ' ' + (SA.ty1 + 14) + 'H' + n(x + lerp(14, 24, g))); }
    } };

  /* TRAIN B · SPLIT: a prompt breaks into its pieces, each gets a tag for what kind of thing it is, and drops into the tray marked with that tag */
  var SB = { py: -90, words: [[-108, -72], [-62, -22], [-12, 30], [40, 84]], tag: [0, 1, 2, 1], tx: [-100, 0, 100], tw: 88, ty0: -6, ty1: 76, lane: -40 };
  D.trainB = { T: 7.6, rest: 5.3, dot: [0, SB.py],
    svg: function () {
      var s = L('bar', rr(0, SB.py, 260, 40, 20));
      SB.tx.forEach(function (x, i) { s += L('tr' + i, 'M' + (x - SB.tw / 2) + ' ' + SB.ty0 + 'V' + (SB.ty1 - 12) + 'A12 12 0 0 0 ' + (x - SB.tw / 2 + 12) + ' ' + SB.ty1 + 'H' + (x + SB.tw / 2 - 12) + 'A12 12 0 0 0 ' + (x + SB.tw / 2) + ' ' + (SB.ty1 - 12) + 'V' + SB.ty0) +
        P('lb' + i, mark(i, .7), ' stroke-linejoin="round"'); });
      SB.words.forEach(function (w, i) { s += '<g data-k="g' + i + '">' + L('w' + i, 'M' + n(-(w[1] - w[0]) / 2) + ' 0H' + n((w[1] - w[0]) / 2)) + P('tg' + i, mark(SB.tag[i], .7), ' stroke-linejoin="round"') + '</g>'; });
      return s;
    },
    f: function (t, e, h) {
      var out = sm(u(t, 2.55, .35)), cnt = [0, 0, 0];
      h.dr(e.bar, u(t, .25, .6)); h.op(e.bar, 1 - out);
      for (var i = 0; i < 3; i++) { h.dr(e['tr' + i], u(t, 1.9 + i * .1, .5)); h.tf(e['lb' + i], SB.tx[i], SB.ty1 + 17, pop(u(t, 2.3 + i * .08, .45))); }
      for (i = 0; i < 4; i++) {
        var w = SB.words[i], len = w[1] - w[0], k = SB.tag[i], slot = cnt[k]++, t0 = 2.85 + i * .26, f = u(t, t0, .8), tx = SB.tx[k] + 9, ty = SB.ty1 - 20 - slot * 26,
          x = lerp((w[0] + w[1]) / 2, tx, io(u(t, t0 + .1, .4))),
          y = f <= 0 ? SB.py : f < .45 ? lerp(SB.py, SB.lane, io(f / .45)) : lerp(SB.lane, ty, io((f - .45) / .55));
        h.dr(e['w' + i], u(t, .95 + i * .3, .22)); var gb = 1 + .1 * Math.sin(Math.PI * u(t, t0 + .8, .25)); h.tf(e['g' + i], x, y, gb);
        /* the tag: what kind of thing this piece is, popping on to its left once it has left the line (never crowding its neighbours) */
        h.tf(e['tg' + i], -len / 2 - 14, 0, pop(u(t, t0 + .28, .45)), 0, { ps: gb });
      }
    } };

  /* TRAIN C · FILE: loose notes are read one by one (a lens passes over each, its lines appear as it's read) and filed on shelves, standing up */
  var SC = { notes: [[-112, -62, -8], [-48, -76, 6], [-118, 16, 5], [-52, 4, -7]], shelf: [[26, 142, -34], [26, 142, 54]], nw: 52, nh: 40, bw: 16, bh: 46,
    slot: [[44, -34], [72, -34], [44, 54], [72, 54]] };
  D.trainC = { T: 7.8, rest: 5.6, dot: [-80, -30],
    svg: function (id) {
      var s = '<g data-k="under" mask="url(#' + id + 'l)">';
      SC.shelf.forEach(function (q, i) { s += L('sh' + i, 'M' + q[0] + ' ' + q[2] + 'H' + q[1]); });
      SC.notes.forEach(function (q, i) { s += '<g data-k="n' + i + '">' + P('nb' + i, '') + P('nl' + i, '') + P('nm' + i, '') + '</g>'; });
      return s + '</g>' + '<g data-k="lens">' + P('lc', ci(0, 0, 15)) + P('lh', 'M11 11L21 21') + '</g>' +
        KO(id + 'l', ['lcm', 'lhm'], [ci(0, 0, 15), 'M11 11L21 21']);
    },
    f: function (t, e, h) {
      for (var i = 0; i < 2; i++) h.dr(e['sh' + i], u(t, 1.1 + i * .12, .5));
      var lx = -128, ly = 82, lo = sm(u(t, 1.4, .3));
      for (i = 0; i < 4; i++) {
        var q = SC.notes[i], rd = 1.9 + i * .9, read = u(t, rd, .45), go = u(t, rd + .5, .55), fx = io(go), fy = soft(go), sl = SC.slot[i],
          w = lerp(SC.nw, SC.bw, sm(go)), hh = lerp(SC.nh, SC.bh, sm(go)), x = lerp(q[0], sl[0], fx), y = lerp(q[1], sl[1] - SC.bh / 2 - 8, fy) - Math.sin(Math.PI * cl(go)) * 14,
          rot = lerp(q[2], 0, sm(go));
        e['nb' + i].setAttribute('d', rr(0, 0, w, hh, 6));
        /* its lines are written as the lens reads it; once filed they fold into one short label on the spine */
        var a = Math.min(1, read * 1.6), b = cl(read * 1.6 - .6), fold = sm(go);
        e['nl' + i].setAttribute('d', 'M' + n(lerp(-16, -2, fold)) + ' ' + n(lerp(-6, -10, fold)) + 'H' + n(lerp(-16 + 32 * a, 2, fold)));
        e['nm' + i].setAttribute('d', 'M-16 6H' + n(-16 + 22 * b)); h.op(e['nl' + i], a > .02 ? 1 : 0); h.op(e['nm' + i], b > .02 ? 1 - fold : 0);
        h.tf(e['n' + i], x, y, pop(u(t, .3 + i * .12, .45)), rot);
        if (t >= rd - .45) { var mv = io(u(t, rd - .45, .4)), q2 = i ? SC.notes[i - 1] : null; lx = lerp(q2 ? q2[0] + 22 : -128, q[0] + 22, mv); ly = lerp(q2 ? q2[1] + 4 : 82, q[1] + 4, mv); }
      }
      if (t > 1.9 + 3 * .9 + .5) { var ex = io(u(t, 1.9 + 3 * .9 + .5, .6)); lx = lerp(SC.notes[3][0] + 22, -128, ex); ly = lerp(SC.notes[3][1] + 4, 82, ex); }
      lx += Math.sin(t * 6) * 1.6 * (t > 1.9 && t < 5.1 ? 1 : 0);   // it scans side to side while reading
      var ls = pop(u(t, 1.4, .45)); h.op(e.lens, lo); h.tf(e.lens, lx, ly, ls);
      [e.lcm, e.lhm].forEach(function (m) { h.tf(m, lx, ly, ls, 0, { mul: 2.6 }); h.op(m, lo); });
    } };

  /* ---- the instance: one drawing in one svg ---- */
  /* the size each drawing was AUTHORED at (its original stage); the stage can now be smaller (her 2026-12-02: never cross a knob), so the
     drawing scales down to fit it (viewBox = design size, svg box = stage, uniform 'meet'), lines keeping their on-screen weight */
  /* her 2026-12-02 "Mobile editing is waaaaaay too small": each box is trimmed to the ink its drawing really uses over every frame (+4 each side),
     [w, h, centre x, centre y]; Mobile editing's old box was a quarter empty and off-centre */
  var DESIGN = { editor: [707, 140, 0, 0], phone: [296, 191, -8, 20.5], train: [299, 230, 3.5, -2], todo: [401, 244, -9.5, 2] };
  function fitK(id) { var st = STAGE[id].s, dz = DESIGN[id]; return Math.min((st[2] - st[0]) / dz[0], (st[3] - st[1]) / dz[1]); }
  function make(host, id, opt) {
    opt = opt || {}; var d = D[opt.d || id], w = DESIGN[id][0], hh = DESIGN[id][1], key = 'pzl' + (++uid), ink = opt.ink || INK[id];
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', n((DESIGN[id][2] || 0) - w / 2) + ' ' + n((DESIGN[id][3] || 0) - hh / 2) + ' ' + w + ' ' + hh); svg.setAttribute('class', 'pzl-svg'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
    svg.innerHTML = '<g class="pzl-root" fill="none" stroke="' + ink + '" stroke-linecap="round" stroke-linejoin="round">' +
      '<circle data-k="dot" r="7" fill="' + ink + '" stroke="none"/>' + d.svg(key) + '</g>';
    host.appendChild(svg);
    var e = {}; [].forEach.call(svg.querySelectorAll('[data-k]'), function (x) { e[x.getAttribute('data-k')] = x; });
    var root = svg.firstChild, sw = SW, cur = 0;
    var h = {
      green: opt.green || GREEN,
      op: function (el, a) { el.style.opacity = a >= .999 ? '' : n(Math.max(0, a)); },
      /* a line drawing itself: hidden until it starts (its round caps showed as stray dots: her 2026-12-01) */
      dr: function (el, p) { el.style.strokeDashoffset = n(1 - p); el.style.visibility = p > 0 ? '' : 'hidden'; },
      /* place + turn + scale (or scale about a point); the stroke is divided back by the whole scale (ps: a scaled parent's) so the line weight
         never changes; mul: the mask copies' cut-away is wider than the line */
      tf: function (el, x, y, s, rot, o) {
        o = o || {}; var S = Math.max(s, .01), a = o.about;
        el.setAttribute('transform', a ? 'translate(' + n(a[0]) + ' ' + n(a[1]) + ') scale(' + n4(S) + ') translate(' + n(-a[0]) + ' ' + n(-a[1]) + ')'
          : 'translate(' + n(x) + ' ' + n(y) + ')' + (rot ? ' rotate(' + n(rot) + ')' : '') + ' scale(' + n4(S) + ')');
        el.style.strokeWidth = n4(sw * (o.mul || 1) / (n4(S) * (o.ps ? n4(o.ps) : 1)));
        el.style.display = s > .01 ? '' : 'none';
      }
    };
    function seek(t) {
      cur = t; var T = d.T;
      /* the dot: squishes, then gives way to the lines (errors' .sqx: out between .34 and .48 of its .6s) */
      var q = squish(t); e.dot.setAttribute('transform', 'translate(' + d.dot[0] + ' ' + d.dot[1] + ') scale(' + n(Math.max(q[0], .001)) + ' ' + n(Math.max(q[1], .001)) + ')');
      e.dot.style.opacity = t < .6 ? n(1 - sm(u(t, .34, .16))) : 0;
      d.f(t, e, h);
      /* nothing is ever fully still: the whole drawing floats a little; at the end of the loop it fades out, and the dot starts it again */
      var fl = Math.sin(t / T * 4 * Math.PI) * 1.6 * sm(u(t, .6, .8));
      root.setAttribute('transform', 'translate(0 ' + n(fl) + ')');
      root.style.opacity = n(1 - sm(u(t, T - .6, .6)));
    }
    function size(px) { sw = Math.max(SW, MINPX / Math.max(px, .01)); root.setAttribute('stroke-width', n4(sw)); seek(cur); }
    size(1); seek(0);
    return { svg: svg, seek: seek, size: size, T: d.T, rest: d.rest, id: id, sw: function () { return sw; },
      /* QA: every visible part, its box in stage units (stroke included) and its true line weight; the frame passes only if every part sits
         inside the stage (the stage is clear of every knob, socket, seam and edge) and every line is exactly the one weight */
      audit: function () {
        var bad = [], inv = svg.getScreenCTM().inverse(), vb = svg.viewBox.baseVal, used = {};
        [].forEach.call(svg.querySelectorAll('.pzl-root path, .pzl-root circle'), function (el) {
          if (el.closest('mask')) return;
          for (var a = el; a && a !== svg; a = a.parentNode) { var cs = getComputedStyle(a); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity < .02) return; }
          var b = el.getBBox(); if (!b.width && !b.height) return;
          var M = inv.multiply(el.getScreenCTM()), sc = Math.sqrt(Math.abs(M.a * M.d - M.b * M.c)), stroke = getComputedStyle(el).stroke !== 'none';
          var wgt = stroke ? parseFloat(getComputedStyle(el).strokeWidth) * sc : 0, pad = wgt / 2;
          if (stroke) { var k = (Math.round(wgt / sw * 100) / 100).toFixed(2); used[k] = (used[k] || 0) + 1; }   // as a share of the one weight, to the nearest 1%
          [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]].forEach(function (p) {
            var X = M.a * p[0] + M.c * p[1] + M.e, Y = M.b * p[0] + M.d * p[1] + M.f;
            if (X - pad < vb.x - .01 || Y - pad < vb.y - .01 || X + pad > vb.x + vb.width + .01 || Y + pad > vb.y + vb.height + .01) bad.push(el.getAttribute('data-k') + ' out at ' + X.toFixed(1) + ',' + Y.toFixed(1));
          });
        });
        var ws = Object.keys(used); if (ws.length > 1) bad.push('line weights ' + ws.join(' / '));
        return { bad: bad, weights: used };
      } };
  }

  window.PZL = { make: make, STAGE: STAGE, D: D, INK: INK, SW: SW };

  /* ---- ON THE HOME PAGE: H, the three.js puzzle (html[data-orb=h]) ---- */
  function home() {
    var de = document.documentElement, band = document.getElementById('ai-tools-band'), w = band && band.querySelector('.pz3');
    if (!w || w.__pzl) return; w.__pzl = 1;
    var css = document.createElement('style');
    css.textContent = '.pzl{position:absolute;pointer-events:none;opacity:0;transition:opacity .3s ease}.pzl svg{display:block;width:100%;height:100%;overflow:visible}' +
      'html[data-orb=h] .pz3-p.pzl-on .pzl{opacity:1;transition-duration:.12s}' +
      /* her: "I liked the way that like mobile editing and editor and all that stuff disappeared before": the title + icon simply fade as the drawing draws in */
      'html[data-orb=h] .pz3-p.pzl-on .pz3-n{opacity:0;transition-delay:0s}html[data-orb=h] .pz3-p:not(.pzl-on) .pz3-n{transition-delay:.35s}@media (hover:none){html[data-orb=h] .pz3.pzl-any .pz3-n{opacity:0;transition-delay:0s}}';   /* the icon comes back only once the drawing has faded (.3s): never both at once */   /* titles stay on while the drawings play (her 2026-12-02 "Can the title visible while the animations are happening?"); the ICON steps aside for the drawing and comes back after (her "How about the icons disappear and then the animation happens and then they appear") */   /* the title waits for the drawing to finish fading (no moment where both show) */
    document.head.appendChild(css);
    var phone = matchMedia('(hover: none)'), items = [];
    [].forEach.call(w.querySelectorAll('.pz3-p[data-tool]'), function (el) {
      var id = el.getAttribute('data-tool'); if (!STAGE[id]) return;
      var S = STAGE[id], s = S.s, b = S.box, bw = b[2] - b[0], bh = b[3] - b[1], div = document.createElement('div');
      div.className = 'pzl'; div.style.cssText = 'left:' + n((s[0] - b[0]) / bw * 100) + '%;top:' + n((s[1] - b[1]) / bh * 100) + '%;width:' + n((s[2] - s[0]) / bw * 100) + '%;height:' + n((s[3] - s[1]) / bh * 100) + '%';
      el.insertBefore(div, el.querySelector('.pz3-l'));
      items.push({ el: el, div: div, id: id, bw: bw, inst: null, t0: 0, on: 0, once: 0 });
    });
    function on() { return de.getAttribute('data-orb') === 'h'; }
    function size() { items.forEach(function (it) { if (it.inst) it.inst.size(it.el.offsetWidth / it.bw * fitK(it.id)); }); }
    /* How I train AI: NOW / A / B / C from her TRAIN review switch (html[data-train], local only) until she picks */
    /* How I train AI = A · SORT (her pick 2026-12-02: "ship a for train") */
    function dkey(it) { return it.id === 'train' ? 'trainA' : it.id; }
    function start(it, delay) { if (it.inst && it.inst.d !== dkey(it)) { it.div.innerHTML = ''; it.inst = null; }
      if (!it.inst) { it.inst = make(it.div, it.id, { d: dkey(it) }); it.inst.d = dkey(it); size(); } it.t0 = performance.now() + (delay || 0); it.on = 1; it.inst.seek(0); if (!delay) it.el.classList.add('pzl-on'); sync(); kick(); }
    function stop(it) { it.on = 0; it.el.classList.remove('pzl-on'); sync(); }
    /* phones play every drawing in one sequence: the icons step aside for the WHOLE sequence and come back together (her 2026-12-02: "Are the
       icons still there? I feel like I can see them": they had been coming back one card at a time while the others still drew) */
    function sync() { w.classList.toggle('pzl-any', items.some(function (it) { return it.on; })); }
    var raf = 0;
    function kick() { if (!raf) raf = requestAnimationFrame(frame); }
    function frame(now) {
      raf = 0; var any = 0;
      items.forEach(function (it) {
        if (!it.on || !it.inst) return; any = 1; var t = (now - it.t0) / 1000;
        if (t < 0) return; it.el.classList.add('pzl-on');
        if (it.once) { if (t > it.inst.rest + .4) { stop(it); return; } it.inst.seek(Math.min(t, it.inst.rest)); }   /* her 2026-12-02: "they take kind of forever to finish ... as soon as they stop, the text needs to pop up a lot faster" */   /* phone: rest on the last frame, then the title */
        else it.inst.seek(t % it.inst.T);
      });
      if (any) kick();
    }
    /* LAPTOP: hover (the 3D puzzle marks the lifted piece .on; focus does too) draws it, from the dot, looping; leaving fades it and the title returns */
    var mo = new MutationObserver(function () {
      if (!on() || phone.matches) return;
      items.forEach(function (it) { var o = it.el.classList.contains('on'); if (o && !it.on) { it.once = 0; start(it); } else if (!o && it.on && !it.once) stop(it); });
    });
    items.forEach(function (it) { mo.observe(it.el, { attributes: true, attributeFilter: ['class'] }); });
    /* PHONE (no hover) · proposal: when the puzzle scrolls into view, each piece draws once, one after another, rests on its last frame for a
       beat, then its title comes back. Again each time the puzzle comes back into view */
    var seen = 0, ratio = 0;
    function play() { if (!on() || !phone.matches || seen || ratio < .6) return; seen = 1; items.forEach(function (it, i) { it.once = 1; start(it, i * 700); }); }
    new IntersectionObserver(function (es) { es.forEach(function (x) { ratio = x.intersectionRatio; if (!x.isIntersecting) { seen = 0; items.forEach(stop); } play(); }); }, { threshold: [0, .6] }).observe(w);
    new MutationObserver(function () { if (!on()) { seen = 0; items.forEach(stop); } else play(); }).observe(de, { attributes: true, attributeFilter: ['data-orb'] });
    if (window.ResizeObserver) new ResizeObserver(size).observe(w); else addEventListener('resize', size);
    window.__pzl = { items: items, start: start, stop: stop };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', home); else home();
})();
