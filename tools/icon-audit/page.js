/* In-page half of the icon audit (injected by audit.mjs). Finds every icon on the page (and inside same-origin iframes, such as the
   phone demo), groups the pieces of one icon, finds the visible shape it sits in (its container), and hides/shows it so audit.mjs
   can photograph the page with and without it: the difference between the two photos is the icon's ink, measured against whatever
   is really behind it.
   window.__ia.find() -> [{id, kind, label, path, cpath, unit, box, shape, axes, fixed}]   (top-window viewport CSS px)
   __ia.into(id) scrolls it into view (every scroller, every frame) · __ia.box(id) its container now · __ia.covered(id) · __ia.hide(id,on) */
(() => {
  if (window.__ia) return;
  const INTER = 'a,button,[role=button],[role=switch],[role=tab],[role=checkbox],label,summary,input,select,[tabindex]:not([tabindex="-1"]),[onclick]';
  const HANDLE = /(^|\s)(vx-h|vx-k|grip|handle)(\s|$)/;   // drawn grips on a timeline: the grip bar or diamond sits in its handle
  const NAME = /(^|[-_ ])(ic|icon|ico|close|x|play|pause|chev|chevron|arrow|caret|mute|sound|plus|thumb|mic|stop|dot|dots|glyph|sun|moon|star|check|tick)([-_ ]|$)/i;
  const GLYPH = /^[←-⇿−✕✖✗✓✔×▲-◅‹›«»+⟳↻☆★⋮…•●○☀☾♪♫⏵⏸⏹⏯⮕➔→]️?$|^\p{Extended_Pictographic}️?$/u;
  // not icons: the wordmark/logotype, a toggle's sliding knob (it IS the container of the icon above it), decorative rings
  const SKIP = /(^|[ .#])(wm-svg|wordmark|lt-knob|rv-knob|knob|bh-tap|td-glow|rv-glow|cursor|poster|fw-bar|mac-screen|phone-screen|mac-page|ed-pic)([ .#]|$)|^dc$/;
  const alpha = (c) => { const m = /rgba?\(([^)]+)\)/.exec(c || ''); if (!m) return 0; const p = m[1].split(/[ ,/]+/).filter(Boolean); return p.length > 3 ? parseFloat(p[3]) * (p[3].includes('%') ? 0.01 : 1) : 1; };
  const deep = (root, sel) => { const out = []; const walk = (r) => { for (const e of r.querySelectorAll('*')) { if (!sel || e.matches(sel)) out.push(e); if (e.shadowRoot) walk(e.shadowRoot); } }; walk(root); return out; };
  const deepHit = (D, x, y) => { let e = D.elementFromPoint(x, y); while (e && e.shadowRoot) { const i = e.shadowRoot.elementFromPoint(x, y); if (!i || i === e) break; e = i; } return e; };
  const cls = (e) => (typeof e.className === 'string' ? e.className : e.className && e.className.baseVal) || '';
  const units = new Map();          // id -> {els, pseudo, glyph, c, F}
  let seq = 0;

  // one frame = one window plus how its CSS px map into the top window's
  function frameOf(W, map) {
    const D = W.document, gcs = (e, p) => W.getComputedStyle(e, p);
    const R0 = (el) => el.getBoundingClientRect();
    const R = (el) => { const r = R0(el); return { x: map.x + r.left * map.s, y: map.y + r.top * map.s, w: r.width * map.s, h: r.height * map.s }; };
    const vis = (el) => { for (let e = el, o = 1; e && e.nodeType === 1; e = e.parentElement) { const s = gcs(e); if (s.display === 'none' || s.visibility === 'hidden' && e === el || s.contentVisibility === 'hidden') return 0; o *= +s.opacity; if (o < 0.05) return 0; } return 1; };
    const painted = (el) => {
      const s = gcs(el);
      return alpha(s.backgroundColor) >= 0.04 || s.backgroundImage !== 'none' || s.boxShadow !== 'none' && !/^rgba\(0, 0, 0, 0\)/.test(s.boxShadow) ||
        (s.backdropFilter && s.backdropFilter !== 'none') || (s.webkitBackdropFilter && s.webkitBackdropFilter !== 'none') ||
        ['Top', 'Right', 'Bottom', 'Left'].some((k) => parseFloat(s['border' + k + 'Width']) > 0 && s['border' + k + 'Style'] !== 'none' && alpha(s['border' + k + 'Color']) > 0.1);
    };
    const pathOf = (el) => { const out = []; for (let e = el; e && e.nodeType === 1 && out.length < 4; e = e.parentElement) { let s = e.tagName.toLowerCase(); if (e.id) { out.unshift(s + '#' + e.id); break; } const c = cls(e).split(/\s+/).filter((c) => c && !/^ia-/.test(c)).slice(0, 2).join('.'); if (c) s += '.' + c; out.unshift(s); } return (map.tag ? map.tag + ' ' : '') + (el.getRootNode() instanceof W.ShadowRoot ? '[shadow] ' : '') + (el.closest('dialog[open]') ? '[dialog] ' : '') + out.join(' > '); };
    const labelOf = (el) => { const i = el.closest(INTER) || el; return (i.getAttribute('aria-label') || i.getAttribute('title') || i.getAttribute('data-hand') || el.getAttribute('aria-label') || (i.textContent || '').trim().slice(0, 30) || '').replace(/\s+/g, ' '); };
    const skipped = (el) => { for (let e = el, i = 0; e && e.nodeType === 1 && i < 3; e = e.parentElement, i++) if (SKIP.test(cls(e)) || SKIP.test(e.id || '')) return true; return false; };
    const pseudoIcon = (el, which) => {
      const s = gcs(el, which), c = s.content;
      if (!c || c === 'none' || c === 'normal') return false;
      const txt = c.replace(/^["']|["']$/g, '');
      if (txt && GLYPH.test(txt)) return true;
      if (txt) return false;                                                        // words are labels, not icons
      if (s.display === 'none' || +s.opacity < 0.05) return false;
      const w = parseFloat(s.width) || 0, h = parseFloat(s.height) || 0;
      const img = s.backgroundImage !== 'none' || (s.maskImage && s.maskImage !== 'none') || (s.webkitMaskImage && s.webkitMaskImage !== 'none');
      const drawn = alpha(s.backgroundColor) > 0.1 || ['Top', 'Right', 'Bottom', 'Left'].some((k) => parseFloat(s['border' + k + 'Width']) > 0 && alpha(s['border' + k + 'Color']) > 0.1);
      return (img || drawn) && w > 0 && h > 0 && w <= 40 && h <= 40 && (el.matches(INTER) || NAME.test(cls(el)) || HANDLE.test(cls(el)));
    };
    // the text line beside an icon: the line box (one client rect of a text node) that overlaps the icon most, up-down
    let cv; const caps = (el) => { cv = cv || D.createElement('canvas'); const x = cv.getContext('2d'), s = gcs(el); x.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; const m = x.measureText('H'); return { asc: m.fontBoundingBoxAscent, cap: m.actualBoundingBoxAscent }; };
    const lineRect = (node, unit) => { const rg = D.createRange(); rg.selectNodeContents(node); let best = null, bo = 0;
      for (const q of rg.getClientRects()) { const r = { x: map.x + q.left * map.s, y: map.y + q.top * map.s, w: q.width * map.s, h: q.height * map.s }; const o = Math.min(r.y + r.h, unit.y + unit.h) - Math.max(r.y, unit.y); if (o > bo && r.w > 0) { bo = o; best = r; } }
      if (best && node.parentElement) { const c = caps(node.parentElement); if (c.asc && c.cap) { const base = best.y + c.asc * map.s; best = { x: best.x, y: base - c.cap * map.s, w: best.w, h: c.cap * map.s }; } }
      return best; };
    const lineOf = (root, unit, mine) => { let best = null, bo = 0;
      const tw = D.createTreeWalker(root, 4); for (let n = tw.nextNode(); n; n = tw.nextNode()) { if (!n.textContent.trim() || mine(n.parentElement) || !vis(n.parentElement)) continue; const r = lineRect(n, unit); if (!r) continue; const o = Math.min(r.y + r.h, unit.y + unit.h) - Math.max(r.y, unit.y); if (o > bo) { bo = o; best = { node: n, r }; } }
      return best; };
    const small = (r, m = 120) => r.w > 2 && r.h > 2 && r.w <= m * map.s && r.h <= m * map.s;
    function parts() {
      const out = [];
      for (const el of deep(D, 'svg')) {
        if (el.parentElement && el.parentElement.closest('svg')) continue;
        if (skipped(el) || !small(R(el)) || !vis(el)) continue;
        out.push({ el, kind: 'svg' });
      }
      for (const el of deep(D, 'img')) {
        if (skipped(el) || !vis(el)) continue;
        const r = R(el); if (el.closest(INTER) ? small(r, 96) : small(r, 48)) out.push({ el, kind: 'img' });
      }
      for (const el of deep(D.body)) {
        if (el.closest('svg') || /^(SCRIPT|STYLE|IFRAME|VIDEO|CANVAS)$/.test(el.tagName) || skipped(el)) continue;
        const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
        if (own && GLYPH.test(own) && el.children.length === 0 && vis(el) && small(R(el))) out.push({ el, kind: 'glyph' });
        for (const which of ['::before', '::after']) if (pseudoIcon(el, which) && vis(el)) out.push({ el, kind: 'pseudo', which });
        if (NAME.test(cls(el)) && !own && !el.querySelector('svg,img') && el.children.length === 0 && vis(el)) {
          const r = R(el); if (r.w <= 40 * map.s && r.h <= 40 * map.s && r.w > 1 && r.h > 1 && painted(el)) out.push({ el, kind: 'drawn' });
        }
      }
      return out;
    }
    // the visible shape an icon sits in, else the control's hit box, else its own box. A pseudo icon starts at its own element.
    function containerOf(el, self) {
      const ir = R(el);
      if (self && HANDLE.test(cls(el))) return { el, shape: painted(el) ? 'shape' : 'hitbox' };
      if (self && !painted(el) && !el.matches(INTER)) return { el, shape: 'own' };
      let e = self ? el : el.parentElement;
      for (let i = 0; e && e !== D.body && i < 6; i++, e = e.parentElement) {
        const r = R(e);
        if (r.w > 400 * map.s || r.h > 200 * map.s) break;
        if (r.w + 0.5 >= ir.w && r.h + 0.5 >= ir.h && painted(e) && !(self && e === el && !e.matches(INTER) && !painted(e))) return { el: e, shape: 'shape' };
        if (e.matches(INTER)) return { el: e, shape: 'hitbox' };
      }
      const i2 = el.closest(INTER); if (i2) { const r = R(i2); if (r.w <= 400 * map.s && r.h <= 200 * map.s) return { el: i2, shape: 'hitbox' }; }
      return { el, shape: 'own' };
    }
    function find(out) {
      const groups = new Map();
      for (const p of parts()) {
        const c = containerOf(p.el, p.kind === 'pseudo');
        if (!groups.has(c.el)) groups.set(c.el, { c, parts: [] });
        groups.get(c.el).parts.push(p);
      }
      for (const { c, parts: ps } of groups.values()) {
        // pieces that touch form one icon (the two bars of a +); separate icons in one container stay separate
        const boxes = ps.map((p) => ({ p, r: R(p.el) }));
        const clusters = [];
        for (const b of boxes) {
          const hit = clusters.find((cl) => cl.some((o) => b.r.x <= o.r.x + o.r.w + 2 && o.r.x <= b.r.x + b.r.w + 2 && b.r.y <= o.r.y + o.r.h + 2 && o.r.y <= b.r.y + b.r.h + 2));
          hit ? hit.push(b) : clusters.push([b]);
        }
        const cr = R(c.el);
        for (const cl of clusters) {
          const id = 'i' + (++seq);
          const u = { els: [], pseudo: [], glyph: [], c: c.el, F: api };
          for (const { p } of cl) {
            if (p.kind === 'pseudo') { p.el.setAttribute('data-ia-p', ((p.el.getAttribute('data-ia-p') || '') + ' ' + id + p.which.replace('::', '')).trim()); u.pseudo.push(p); }
            else if (p.kind === 'glyph') u.glyph.push(p.el); else { u.els.push(p.el); (u.at = u.at || []).push([...c.el.querySelectorAll(p.el.tagName)].indexOf(p.el)); }
          }
          units.set(id, u);
          const ia = c.el.closest(INTER) || c.el; ia.setAttribute('data-ia-a', ((ia.getAttribute('data-ia-a') || '') + ' ' + id).trim());
          c.el.setAttribute('data-ia-c', ((c.el.getAttribute('data-ia-c') || '') + ' ' + id).trim());
          const xs = cl.map((b) => b.r), ux = Math.min(...xs.map((r) => r.x)), uy = Math.min(...xs.map((r) => r.y));
          const unit = { x: ux, y: uy, w: Math.max(...xs.map((r) => r.x + r.w)) - ux, h: Math.max(...xs.map((r) => r.y + r.h)) - uy };
          // other content in the same container (words, other icons): the icon is not meant to sit in the middle along it, so only
          // the cross axis is judged
          const mine = (e) => cl.some((b) => b.p.kind !== 'pseudo' && (b.p.el === e || b.p.el.contains(e)));
          const text = [...c.el.querySelectorAll('*'), c.el].some((e) => !mine(e) && vis(e) && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim() && !GLYPH.test(n.textContent.trim())))
            || ['::before', '::after'].some((w) => { const s = gcs(c.el, w).content; return s && s !== 'none' && s !== 'normal' && /[A-Za-z]{2}/.test(s); });
          const crowd = text || clusters.length > 1;
          let axes = c.shape === 'own' ? 'xy' : crowd ? (cr.w >= cr.h ? 'y' : 'x') : 'xy', shape = c.shape, box = cr;
          // an icon on a line of words ("Payments  +", "ALL THE RESEARCH +") shares that line's centre: judged up-down against the line
          if (text && c.shape !== 'own') { const ln = lineOf(c.el, unit, mine); if (ln) { u.line = ln.node; shape = 'line'; axes = 'y'; box = ln.r; } }
          // an icon with no shape of its own, sitting in running text (an arrow before words): judged against those words' capitals
          else if (c.shape === 'own' && cl[0].p.kind !== 'pseudo') { const host = cl[0].p.el.parentElement && cl[0].p.el.parentElement.closest('p,li,em,span,div,dd,h1,h2,h3,h4,label'); const ln = host && lineOf(host, unit, mine); if (ln) { u.c = host; u.line = ln.node; shape = 'line'; axes = 'y'; box = ln.r; } }
          const first = cl[0].p.el;
          out.push({ id, kind: [...new Set(cl.map((b) => b.p.kind))].join('+'), label: labelOf(first), path: pathOf(first) + (cl[0].p.which || ''),
            cpath: pathOf(c.el), unit, box, shape, axes, crowd, inter: !!(c.el.closest(INTER) || c.el.querySelector(INTER)),
            fixed: (() => { for (let e = c.el; e && e.nodeType === 1; e = e.parentElement) { const p = gcs(e).position; if (p === 'fixed' || p === 'sticky') return true; } return !!map.fixed; })() });
        }
      }
      // same-origin iframes: their own frame, mapped through the iframe's place and scale
      for (const f of D.querySelectorAll('iframe')) {
        let fw; try { fw = f.contentWindow; if (!fw || !fw.document || !fw.document.body) continue; } catch (e) { continue; }
        if (!vis(f)) continue;
        const r = R(f), s = r.w / (f.offsetWidth || r.w || 1) * 1, fs = gcs(f);
        const inner = { x: r.x + (parseFloat(fs.borderLeftWidth) + parseFloat(fs.paddingLeft)) * s, y: r.y + (parseFloat(fs.borderTopWidth) + parseFloat(fs.paddingTop)) * s, s: map.s * (f.getBoundingClientRect().width / (f.offsetWidth || 1)), tag: '[iframe]', fixed: true, frameEl: f, parent: api };
        frameOf(fw, inner).find(out);
      }
      return out;
    }
    const api = { W, D, R, map, find, gcs, painted, lineRect };
    return api;
  }

  const top = () => frameOf(window, { x: 0, y: 0, s: 1 });
  function find() {
    const clear = (D) => { deep(D).forEach((e) => { e.removeAttribute('data-ia-a'); e.removeAttribute('data-ia-p'); e.removeAttribute('data-ia-c'); if (e.tagName === 'IFRAME') try { e.contentDocument && clear(e.contentDocument); } catch (x) {} }); };
    clear(document);
    units.clear();
    return top().find([]);
  }
  // a frame's map is re-read on every call: the page may have scrolled or the phone may have re-fitted since find()
  const live = (F) => { if (!F.map.frameEl) return F; const P = live(F.map.parent), f = F.map.frameEl, r = P.R(f), fs = P.gcs(f); const s = P.map.s * (f.getBoundingClientRect().width / (f.offsetWidth || 1)); return frameOf(F.W, { ...F.map, x: r.x + (parseFloat(fs.borderLeftWidth) + parseFloat(fs.paddingLeft)) * s, y: r.y + (parseFloat(fs.borderTopWidth) + parseFloat(fs.paddingTop)) * s, s }); };
  const box = (id, band) => { const u = units.get(id); if (!u) return null; const F = live(u.F), c = F.R(u.c); if (!u.line) return c;
    const un = band || rect(id); let ln = F.lineRect(u.line, un);
    if (band) { const D = u.F.D, tw = D.createTreeWalker(u.c, 4); let bo = 0; const ys = new Set();
      for (let n = tw.nextNode(); n; n = tw.nextNode()) { if (!n.textContent.trim() || u.glyph.some((g) => g.contains(n))) continue;
        const rg = D.createRange(); rg.selectNodeContents(n); for (const q of rg.getClientRects()) { const y = F.map.y + q.top * F.map.s, h = q.height * F.map.s; if (q.width > 0 && Math.min(y + h, un.y + un.h) - Math.max(y, un.y) > 0) ys.add(Math.round(y)); }
        const r = F.lineRect(n, un); if (!r) continue; const o = Math.min(r.y + r.h, un.y + un.h) - Math.max(r.y, un.y); if (o > bo) { bo = o; ln = r; } }
      if (ys.size > 1) return c;   // beside two or more lines: the icon centres on the whole block, so on its shape
    }
    return ln ? { x: c.x, y: ln.y, w: c.w, h: ln.h } : c; };
  const fresh = (u) => { if (u && u.at) u.els = u.els.map((el, i) => el.isConnected ? el : (u.c.querySelectorAll(el.tagName)[u.at[i]] || el)); return u; };
  const rect = (id) => { const u = fresh(units.get(id)); if (!u) return null; const F = live(u.F); const xs = [...u.els, ...u.glyph, ...u.pseudo.map((p) => p.el)].map(F.R); const x = Math.min(...xs.map((r) => r.x)), y = Math.min(...xs.map((r) => r.y)); return { x, y, w: Math.max(...xs.map((r) => r.x + r.w)) - x, h: Math.max(...xs.map((r) => r.y + r.h)) - y }; };
  function into(id) {   // into view in its own scroller(s), then the iframe into view in its parent; true if anything moved
    const u = units.get(id); if (!u) return false; let moved = false;
    for (let F = u.F, el = u.c; F; el = F.map.frameEl, F = F.map.parent) {
      const W = F.W, r = el.getBoundingClientRect();
      if (r.top < 70 || r.bottom > W.innerHeight - 70 || r.left < 0 || r.right > W.innerWidth) {
        let fixed = false; for (let e = el; e && e.nodeType === 1; e = e.parentElement) if (F.gcs(e).position === 'fixed') { fixed = true; break; }
        if (!fixed) { const y0 = W.scrollY; el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' }); moved = moved || W.scrollY !== y0 || true; }
      }
      if (!F.map.frameEl) break;
    }
    return moved;
  }
  function covered(id) {   // something else drawn over the icon's middle (a nav, a sheet)?
    const u = units.get(id); if (!u) return true;
    fresh(u); const els = [...u.els, ...u.glyph, ...u.pseudo.map((p) => p.el)], r = els[0].getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2, D = u.F.D;
    if (x < 0 || y < 0 || x > u.F.W.innerWidth || y > u.F.W.innerHeight) return 'offscreen';
    const hit = deepHit(D, x, y);
    const ok = hit && (u.c.contains(hit) || hit.contains(u.c) || els.some((e) => e === hit || e.contains(hit) || hit.closest && hit.closest('svg') === e));
    if (!ok && (u.F.painted(hit) || /^(IMG|VIDEO|CANVAS|svg|IFRAME)$/.test(hit.tagName))) return 'covered';
    if (u.F.map.frameEl) { const P = live(u.F.map.parent), fr = u.F.map.frameEl.getBoundingClientRect(), fx = fr.left + x * (fr.width / (u.F.map.frameEl.offsetWidth || 1)), fy = fr.top + y * (fr.width / (u.F.map.frameEl.offsetWidth || 1)); const h2 = deepHit(P.D, fx, fy); if (h2 !== u.F.map.frameEl) return 'covered'; }
    return false;
  }
  function hide(id, on) {
    const u = fresh(units.get(id)); if (!u) return false;
    for (const el of u.els) { if (on) { el.style.setProperty('transition', 'none', 'important'); el.style.setProperty('visibility', 'hidden', 'important'); } else el.style.removeProperty('visibility'); }
    for (const el of u.glyph) { if (on) { el.style.setProperty('transition', 'none', 'important'); el.style.setProperty('color', 'transparent', 'important'); el.style.setProperty('-webkit-text-fill-color', 'transparent', 'important'); el.style.setProperty('text-shadow', 'none', 'important'); } else { el.style.removeProperty('color'); el.style.removeProperty('-webkit-text-fill-color'); el.style.removeProperty('text-shadow'); } }
    const D = u.F.D, root = (u.pseudo.length ? u.pseudo[0].el : u.c).getRootNode(); let st = root.querySelector('#ia-style');
    if (!st) { st = D.createElement('style'); st.id = 'ia-style'; (root === D ? D.head : root).appendChild(st); }
    const solo = u.els.length === 1 && u.els[0].tagName.toLowerCase() === 'svg' && u.c.querySelectorAll('svg').length === 1;
    st.textContent = !on ? '' : u.pseudo.map((p) => `[data-ia-p~="${id}${p.which.replace('::', '')}"]${p.which}{visibility:hidden!important;transition:none!important}`).join('') + (solo ? `[data-ia-c~="${id}"] svg{visibility:hidden!important}` : '');
    return true;
  }
  // everything that moves on its own stops where it is (for the "settled" photos); CSS animations jump to their end
  function freeze(on) {
    const all = [document]; document.querySelectorAll('iframe').forEach((f) => { try { if (f.contentDocument) all.push(f.contentDocument); } catch (e) {} });
    for (const D of all) { if (on) D.querySelectorAll('video').forEach((v) => { try { v.pause(); } catch (e) {} });
      let st = D.getElementById('ia-freeze'); if (!st) { st = D.createElement('style'); st.id = 'ia-freeze'; (D.head || D.documentElement).appendChild(st); } st.textContent = on ? '*,*::before,*::after{transition-duration:0s!important;transition-delay:0s!important;caret-color:transparent!important}' : ''; }
  }
  // her 2026-11-25 rule "make sure even demos have margins": every phone/laptop frame and the panel it sits on, and the space between
  function margins() {
    const out = [], seen = new Set();
    const scan = (W, map) => { const F = frameOf(W, map);
      for (const d of deep(W.document, '.phone,.mac,.phone-media,.mac-media,[class*=bezel]')) {
        const dev = d.closest('.phone-media,.mac-media') || d; if (seen.has(dev)) continue; seen.add(dev);
        const r = F.R(dev); if (r.w < 40 || r.h < 40 || F.gcs(dev).display === 'none') continue;
        let p = dev.parentElement; while (p && p !== W.document.body) { const s = F.gcs(p); if (alpha(s.backgroundColor) > 0.04 || s.backgroundImage !== 'none' || s.overflow === 'hidden' && F.R(p).w < W.innerWidth * map.s - 1) break; p = p.parentElement; }
        if (!p || p === W.document.body) continue;
        const q = F.R(p);
        out.push({ what: (dev.className || '').split(' ')[0] + ' ' + Math.round(r.w) + '×' + Math.round(r.h), panel: (p.className || p.tagName).toString().split(' ')[0], gaps: [r.x - q.x, q.x + q.w - r.x - r.w, r.y - q.y, q.y + q.h - r.y - r.h], phone: /phone/.test(dev.className) });
      }
      for (const f of W.document.querySelectorAll('iframe')) { try { if (f.contentDocument && f.contentDocument.body) { const r = F.R(f), s = map.s * (f.getBoundingClientRect().width / (f.offsetWidth || 1)); scan(f.contentWindow, { x: r.x, y: r.y, s }); } } catch (e) {} }
    };
    scan(window, { x: 0, y: 0, s: 1 });
    return out;
  }
  // a cast shadow (CSS drop-shadow on the icon itself) is lighting, and it changes with day/night: left out of the ink while photographed
  function shade(id, off) {
    const u = fresh(units.get(id)); if (!u) return 0; let n = 0;
    for (const el of u.els) { if (off) { const f = u.F.gcs(el).filter; if (f && /drop-shadow/.test(f)) { el.style.setProperty('filter', f.replace(/drop-shadow\((?:[^()]|\([^()]*\))*\)/g, '').trim() || 'none', 'important'); n++; } } else el.style.removeProperty('filter'); }
    return n;
  }
  window.__ia = { shade, margins, find, hide, rect, box, into, covered, freeze, el: (id) => units.get(id) };
})();
