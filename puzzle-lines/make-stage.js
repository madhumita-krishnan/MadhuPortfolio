/* PUZZLE LINES · the stage each drawing lives in (her 2026-12-02: "I hate when the hover thing happens and ... it's covering one of the
   ... connection points ... I hate when things overlap"). Reuses puzzle-three.js's own safeRect (the clear rectangle CLEAR units away from
   every knob, socket, seam and the outer edge) without editing that file, and checks the STAGE baked into lines.js against it.
   Run: node puzzle-lines/make-stage.js   (fails loudly if a stage would touch a cut) */
const Module = require('module'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), file = path.join(ROOT, 'tools/puzzle-three.js');
const m = new Module(file, module); m.filename = file; m.paths = Module._nodeModulePaths(path.dirname(file));
m._compile(fs.readFileSync(file, 'utf8') + '\n;module.exports.__safe={safeRect,outline,inside,edgeDist,CLEAR};', file);
/* a second copy of puzzle-three's geometry whose clearance is GAP, so safeRect finds the LARGEST rectangle that keeps the wider gap
   (instead of shrinking the old one evenly on every side) */
const GAPX = 26, m2 = new Module(file + '#gap', module); m2.filename = file; m2.paths = m.paths;
m2._compile(fs.readFileSync(file, 'utf8').replace(/const CLEAR = ([0-9.]+)/, (s0, v) => 'const CLEAR = ' + (+v + GAPX)) + '\n;module.exports.__safe={safeRect};', file + '#gap');
const safeRectGap = m2.exports.__safe.safeRect;
const { safeRect, outline, inside, edgeDist, CLEAR } = m.exports.__safe;
const { PIECES } = require(path.join(ROOT, 'tools/puzzle-card.js'));
const ASP = { editor: 1.4, phone: 1.4, train: 1.4, todo: 1.8 };   // the shape each drawing wants
const CENTRE = { editor: 707 / 140 };   // lines.js DESIGN.editor: the wide strip (text box left, slider right)
const want = {};
for (const p of PIECES) {
  /* her 2026-12-02: "fix where the line animations happen so that like it never actually crosses the like connection knobs": on a phone the old
     CLEAR gap was ~6 px, so lines and knob outlines touched. Every stage now keeps GAP = CLEAR + GAPX units (GAPX 18 -> 26 on her 2026-12-02 "There needs to be space between the lines and the connection point edges/ all puzzle edges") from every knob, socket, seam and edge
     (~16 px at phone width): start from the clear rectangle and shrink it evenly until every point passes. */
  const GAP = CLEAR + GAPX;
  let r = safeRectGap(p, ASP[p.id]); const poly = outline(p);
  const okAt = rr => { for (let y = rr[1]; y <= rr[3] + 1e-6; y += (rr[3] - rr[1]) / 40) for (let x = rr[0]; x <= rr[2] + 1e-6; x += (rr[2] - rr[0]) / 40) if (!inside(poly, x, y) || edgeDist(poly, x, y) < GAP) return false; return true; };
  for (let k = 0; k < 200 && !okAt(r); k++) { const w = r[2] - r[0], h = r[3] - r[1], dx = Math.min(2, w * .01), dy = dx * h / w; r = [r[0] + dx, r[1] + dy, r[2] - dx, r[3] - dy]; }
  if (!okAt(r)) throw new Error(`stage ${p.id} can't keep ${GAP} units from every cut`);
  /* her 2026-12-02 (phone, live site): "I don't like the way the red is animated. The animation feels squished to the left. You can move the
     side to the side or something": Editor's drawing is centred across the card instead, as big as fits there (the drawing's own shape),
     placed in the middle of the room left above the two knobs that come up from below */
  if (CENTRE[p.id]) { const [bx0, by0, bx1, by1] = p.box, cx = (bx0 + bx1) / 2, a = CENTRE[p.id];
    for (let h = by1 - by0; h > 20; h -= 1) { const w = h * a, ys = [];
      for (let y = by0; y + h <= by1; y += 1) if (okAt([cx - w / 2, y, cx + w / 2, y + h])) ys.push(y);
      if (ys.length) { const y = ys[Math.floor(ys.length / 2)]; r = [cx - w / 2, y, cx + w / 2, y + h]; break; } } }
  r = r.map(v => Math.round(v * 10) / 10);
  // the same check puzzle-three runs on its loops: every point on and inside the stage is in this piece's body and CLEAR away from every cut
  for (let y = r[1]; y <= r[3] + 1e-6; y += (r[3] - r[1]) / 40) for (let x = r[0]; x <= r[2] + 1e-6; x += (r[2] - r[0]) / 40)
    if (!inside(poly, x, y) || edgeDist(poly, x, y) < GAP - 1.5) throw new Error(`stage ${p.id} touches a cut at ${x.toFixed(0)},${y.toFixed(0)}`);
  want[p.id] = { s: r, box: p.box };
}
const src = fs.readFileSync(path.join(__dirname, 'lines.js'), 'utf8'), got = JSON.parse(src.match(/var STAGE = (\{.*?\});/)[1]);
const line = 'var STAGE = ' + JSON.stringify(want) + ';';
if (JSON.stringify(got) !== JSON.stringify(want)) {
  fs.writeFileSync(path.join(__dirname, 'lines.js'), src.replace(/var STAGE = \{.*?\};/, line));
  console.log('lines.js STAGE updated:', line);
} else console.log('stages ok (clear of every knob, socket, seam and edge by', CLEAR, 'units):', line);
