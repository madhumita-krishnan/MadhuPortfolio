/* Paste into the console (or javascript_tool) on /train-ai/ AFTER opening every VIEW MORE. Her 2026-12-02 rules: nothing covers anything.
   Lists every pill that covers a line's END, a dot, any text, or another pill; and pills closer than 6px to an edge they don't name. */
(() => { const out = [];
  document.querySelectorAll('.lesson').forEach(L => L.querySelectorAll('.pic svg').forEach((v, vi) => {
    const pills = [...v.querySelectorAll('.pl')];
    pills.forEach(pl => { const r = pl.querySelector('rect').getBoundingClientRect(), name = pl.textContent, inR = p => p.x > r.left && p.x < r.right && p.y > r.top && p.y < r.bottom;
      v.querySelectorAll('circle').forEach(c => { if (pl.contains(c)) return; const q = c.getBoundingClientRect(); if (inR({ x: q.left + q.width / 2, y: q.top + q.height / 2 })) out.push(`${L.id} #${vi} "${name}" covers a dot`); });
      v.querySelectorAll('path.dm, path.rd, path.ln, line').forEach(el => { try { const n = el.getTotalLength(), m = el.getScreenCTM();
        [0, n].forEach(t => { const q = el.getPointAtLength(t).matrixTransform(m); if (inR(q)) out.push(`${L.id} #${vi} "${name}" covers a line end`); }); } catch (e) {} });
      v.querySelectorAll('text').forEach(t => { if (pl.contains(t)) return; const q = t.getBoundingClientRect(); if (q.width && !(q.right < r.left || q.left > r.right || q.bottom < r.top || q.top > r.bottom)) out.push(`${L.id} #${vi} "${name}" overlaps text "${t.textContent.slice(0, 20)}"`); });
      pills.forEach(o => { if (o === pl) return; const q = o.querySelector('rect').getBoundingClientRect(); if (!(q.right < r.left - 6 || q.left > r.right + 6 || q.bottom < r.top - 6 || q.top > r.bottom + 6)) out.push(`${L.id} #${vi} "${name}" within 6px of pill "${o.textContent}"`); });
    });
  }));
  return [...new Set(out)].join('\n') || 'clean';
})()
