/* PUZZLE LINES · the stage each drawing lives in (her 2026-12-02: "I hate when the hover thing happens and ... it's covering one of the
   ... connection points ... I hate when things overlap"). Reuses puzzle-three.js's own safeRect (the clear rectangle CLEAR units away from
   every knob, socket, seam and the outer edge) without editing that file, and checks the STAGE baked into lines.js against it.
   Run: node puzzle-lines/make-stage.js   (fails loudly if a stage would touch a cut) */
const Module = require('module'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), file = path.join(ROOT, 'tools/puzzle-three.js');
const m = new Module(file, module); m.filename = file; m.paths = Module._nodeModulePaths(path.dirname(file));
m._compile(fs.readFileSync(file, 'utf8') + '\n;module.exports.__safe={safeRect,outline,inside,edgeDist,CLEAR};', file);
const GAPX = 26;   // her 2026-12-02 "There needs to be space between the lines and the connection point edges/ all puzzle edges": GAP = CLEAR + GAPX (was 18)
const { outline, inside, edgeDist, CLEAR } = m.exports.__safe;
const { PIECES } = require(path.join(ROOT, 'tools/puzzle-card.js'));
const LG = 20, LABEL = { top: 207, right: { editor: 134, phone: 281, train: 252, todo: 194 } };   // TITLE box per card (the icon steps aside while a drawing plays), board units from the card's top-left (worst case over 320-1920 wide)
const DESIGN = JSON.parse(fs.readFileSync(path.join(__dirname, 'lines.js'), 'utf8').match(/var DESIGN = (\{.*?\});/)[1].replace(/(\w+):/g, '"$1":'));   // each drawing's own size
const want = {};
for (const p of PIECES) {
  /* her 2026-12-02: "fix where the line animations happen so that like it never actually crosses the like connection knobs": on a phone the old
     CLEAR gap was ~6 px, so lines and knob outlines touched. Every stage now keeps GAP = CLEAR + GAPX units (GAPX 18 -> 26 on her 2026-12-02 "There needs to be space between the lines and the connection point edges/ all puzzle edges") from every knob, socket, seam and edge
     (~16 px at phone width): start from the clear rectangle and shrink it evenly until every point passes. */
  const GAP = CLEAR + GAPX;
  const poly = outline(p), [bx0, by0, bx1, by1] = p.box, a = DESIGN[p.id][0] / DESIGN[p.id][1];
  /* her 2026-12-02: "Can the title visible while the animations are happening? You have to check space and stufff so it doesn't look bad":
     the title + icon (one line, bottom-left) stay on, so the drawing also keeps LG units from the title's box (LABEL: measured at 12 widths,
     320-1920, by tools/puzzle-labels-check.mjs, which also fails the push if a drawing ever meets a title) */
  const ex = [bx0, by0 + LABEL.top - LG, bx0 + LABEL.right[p.id] + LG, by1];
  const okAt = rr => { if (rr[0] < ex[2] && rr[2] > ex[0] && rr[1] < ex[3] && rr[3] > ex[1]) return false;
    for (let y = rr[1]; y <= rr[3] + 1e-6; y += (rr[3] - rr[1]) / 40) for (let x = rr[0]; x <= rr[2] + 1e-6; x += (rr[2] - rr[0]) / 40) if (!inside(poly, x, y) || edgeDist(poly, x, y) < GAP) return false; return true; };
  /* the biggest the drawing (its own shape) can be in the room that is left, placed in the middle of all the spots where it fits at that size */
  let r = null;
  for (let h = by1 - by0; h > 20 && !r; h -= 1) { const w = h * a; if (w > bx1 - bx0) continue; const xs = [], ys = [];
    for (let y = by0; y + h <= by1; y += 2) for (let x = bx0; x + w <= bx1; x += 2) if (okAt([x, y, x + w, y + h])) { xs.push(x); ys.push(y); }
    if (xs.length) { const mx = (Math.min(...xs) + Math.max(...xs)) / 2, my = (Math.min(...ys) + Math.max(...ys)) / 2;
      let bi = 0, bd = 1e9; xs.forEach((x, i) => { const d = Math.hypot(x - mx, ys[i] - my); if (d < bd) { bd = d; bi = i; } }); r = [xs[bi], ys[bi], xs[bi] + w, ys[bi] + h]; } }
  if (!r) throw new Error(`stage ${p.id}: no room for the drawing`);
  r = r.map(v => Math.round(v * 10) / 10);
  // the same check puzzle-three runs on its loops: every point on and inside the stage is in this piece's body and CLEAR away from every cut
  for (let y = r[1]; y <= r[3] + 1e-6; y += (r[3] - r[1]) / 40) for (let x = r[0]; x <= r[2] + 1e-6; x += (r[2] - r[0]) / 40)
    if (!inside(poly, x, y) || edgeDist(poly, x, y) < GAP - 1.5) throw new Error(`stage ${p.id} touches a cut at ${x.toFixed(0)},${y.toFixed(0)}`);
  if (r[0] < ex[2] && r[2] > ex[0] && r[1] < ex[3] && r[3] > ex[1]) throw new Error(`stage ${p.id} meets its title`);
  want[p.id] = { s: r, box: p.box };
}
const src = fs.readFileSync(path.join(__dirname, 'lines.js'), 'utf8'), got = JSON.parse(src.match(/var STAGE = (\{.*?\});/)[1]);
const line = 'var STAGE = ' + JSON.stringify(want) + ';';
if (JSON.stringify(got) !== JSON.stringify(want)) {
  fs.writeFileSync(path.join(__dirname, 'lines.js'), src.replace(/var STAGE = \{.*?\};/, line));
  console.log('lines.js STAGE updated:', line);
} else console.log('stages ok (clear of every knob, socket, seam and edge by', CLEAR, 'units):', line);
