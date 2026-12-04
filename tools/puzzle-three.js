/* AI TOOLS · H · THE PUZZLE IN THREE.JS (her 2026-12-02: "You can use Three.js for developing like the puzzle piece stuff, right?").
   The same five pieces and seams as E (tools/puzzle-card.js: rectangle outside, classic knobs inside, three over two), each extruded into a
   card-thin slab with a small rounded bevel, pulled in by half a gap so every seam is a real, even gap ("I really care about the way that
   endpoints look"). Satin card finish, one soft key light from the top left plus a soft room light, soft shadows on the page that move with
   the lift; the sheen sweeps only the piece under the pointer ("I'd kind of just want the sheen to be on the one that I'm over"). Titles,
   icons and the hover picture stay real HTML over the canvas, placed from the 3D pieces. Renders only while something moves, never while
   idle or off screen. No WebGL (or no WebGL2): E's SVG puzzle shows instead (html.pz3-gl is only set after the first 3D frame). */
const fs = require('fs'), path = require('path');
const { PIECES, ICON, W, H, shade } = require('./puzzle-card.js');

const M = 90;          // canvas margin round the board, in board units: room for the shadow, the lift and the arrival
const f = n => +n.toFixed(2);
const straight = ([a, b, c, d]) => [[b, 1 / 3], [c, 2 / 3]].every(([p, k]) => Math.abs(p[0] - (a[0] + (d[0] - a[0]) * k)) < 1e-6 && Math.abs(p[1] - (a[1] + (d[1] - a[1]) * k)) < 1e-6);
const ROT = [-7, 6, -4, 8, -6];   // the turn each piece arrives with (E's)
// LAYOUT I · the same puzzle in HER BLUES and greys (her 2026-12-02: "What if the puzzle pieces were like blues ... go along with my design
// system rather than the colorful colors" + "The issue with the I that you made is it's not like in 3JS" + "the white does not read very clearly
// on that baby blue ... you might also need to like choose a gray"): [the hex she sees, the words' ink]
const BLUES = { editor: ['#8fb2f2', '#1f3a6b'], phone: ['#2d4c85', '#c9d8f5'], train: ['#3a62ab', '#e3e8ec'], todo: ['#e3e8ec', '#4f5866'] };   // the same four as the SVG fallback (puzzle-card.js bl/blInk)
// the colour handed to the material so that, under this light, the face READS as her hex (measured on the lit face, tools: __pz3.calibrate)
const MAT = { h: { editor: '#ab3622', phone: '#b78611', train: '#026f40', todo: '#153e9a' },
  i: { editor: '#6985b6', phone: '#153260', train: '#21437c', todo: '#a8acae' } };   // measured 2026-12-02 on the lit face at rest: each reads as her hex

// THE LOOPS (her 2026-12-02): each tool's real component, recorded with a transparent background (puzzle/loops/<tool>.webp, animated; the
// .png beside it gives its size and its silhouette for the contact shadow). Where it sits (her: "I hate when the hover thing happens and, like, it's covering one of the ... connection
// points ... I hate when things overlap"): inside each piece's SAFE AREA, the rectangle in its flat body that stays CLEAR units clear of every
// knob, socket, seam and the outer edge, chosen so the loop (fitted whole, never cropped) is as big as it can be, then centred in it.
const LOOPS = path.join(__dirname, '..', 'assets/case-studies/ai-tools/puzzle/loops');
const CLEAR = 14 + 3;   // 14 units of air, plus the half gap the 3D pieces are pulled in by
const bez = ([a, b, c, d], t) => [0, 1].map(k => (1 - t) ** 3 * a[k] + 3 * (1 - t) ** 2 * t * b[k] + 3 * (1 - t) * t * t * c[k] + t ** 3 * d[k]);
const outline = p => p.segs.flatMap(sg => Array.from({ length: 16 }, (_, i) => bez(sg, i / 16)));
const inside = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const edgeDist = (poly, x, y) => { let m = 1e9; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, ay] = poly[j], [bx, by] = poly[i], dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); m = Math.min(m, Math.hypot(x - ax - t * dx, y - ay - t * dy)); } return m; };
// the largest rectangle of clear cells (2-unit grid, histogram method), scored by how big the loop fits in it, then by its own area
function clearGrid(p) {
  const G = 2, poly = outline(p), xs = poly.map(q => q[0]), ys = poly.map(q => q[1]), X0 = Math.min(...xs), Y0 = Math.min(...ys), nx = Math.ceil((Math.max(...xs) - X0) / G), ny = Math.ceil((Math.max(...ys) - Y0) / G);
  const ok = [], S = new Int32Array((nx + 1) * (ny + 1));
  for (let j = 0; j < ny; j++) { ok.push(new Uint8Array(nx)); for (let i = 0; i < nx; i++) { const x = X0 + (i + .5) * G, y = Y0 + (j + .5) * G; ok[j][i] = inside(poly, x, y) && edgeDist(poly, x, y) >= CLEAR ? 1 : 0;
    S[(j + 1) * (nx + 1) + i + 1] = ok[j][i] + S[j * (nx + 1) + i + 1] + S[(j + 1) * (nx + 1) + i] - S[j * (nx + 1) + i]; } }
  // is every cell under [x0,y0,x1,y1] clear? (summed-area table)
  const all = (x0, y0, x1, y1) => { const i0 = Math.floor((x0 - X0) / G), j0 = Math.floor((y0 - Y0) / G), i1 = Math.ceil((x1 - X0) / G), j1 = Math.ceil((y1 - Y0) / G);
    if (i0 < 0 || j0 < 0 || i1 > nx || j1 > ny) return false; return S[j1 * (nx + 1) + i1] - S[j0 * (nx + 1) + i1] - S[j1 * (nx + 1) + i0] + S[j0 * (nx + 1) + i0] === (i1 - i0) * (j1 - j0); };
  return { G, X0, Y0, nx, ny, ok, all };
}
function safeRect(p, asp) {
  const { G, X0, Y0, nx, ny, ok } = clearGrid(p);
  const h = new Array(nx).fill(0); let best = { fit: 0, a: 0 };
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) h[i] = ok[j][i] ? h[i] + 1 : 0;
    const st = []; for (let i = 0; i <= nx; i++) { const hi = i < nx ? h[i] : 0; let s0 = i; while (st.length && st[st.length - 1][1] >= hi) { const [si, sh] = st.pop(), bw = i - si, fit = Math.min(sh, bw / asp), a = sh * bw;
      if (fit > best.fit + 1e-9 || (Math.abs(fit - best.fit) < 1e-9 && a > best.a)) best = { fit, a, r: [X0 + si * G, Y0 + (j + 1 - sh) * G, X0 + i * G, Y0 + (j + 1) * G] }; s0 = si; } st.push([s0, hi]); }
  }
  return best.r;
}
/* her 2026-12-02 (phone screenshot: "all this stuff is like very badly put in place"): each title sits at the first spot, from the piece's
   top-left, where a label-sized box is clear of every knob and seam (the same clearance the loops used), so no title or icon ever touches a knob */
function labelSpot(p) {
  const { all } = clearGrid(p), [x0, y0, x1, y1] = p.box, LW = Math.min(250, x1 - x0 - 32), LH = 96;
  for (let y = y0 + 4; y + LH <= y1; y += 4) for (let x = x0 + 4; x + LW <= x1; x += 4) if (all(x, y, x + LW, y + LH)) return [x, y];
  return [x0 + 16, y0 + 16];
}
/* her 2026-12-02: "the icon goes on the top left of each puzzle piece, and then the title goes on the bottom left ... kind of like how it's on the
   website": icon = the first knob-free spot from the TOP-left; title = the first knob-free spot from the BOTTOM-left (scanning up, then right) */
/* her 2026-12-02: "Move the titles and icons around so the icons and the titles can be in the [same] part across all the cards": icon + title
   sit at the bottom-left of every card (CSS: .pz3-l justify-content:flex-end); proven clear of every knob at every width
   by tools/puzzle-labels-check.mjs, which measures the real rendered boxes against clearGrid (run before every push) */
const pngSize = file => { const b = fs.readFileSync(file); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
const PIC = {};
// OFF (her 2026-12-02: "The puzzle piece stuff is horrible. I don't know what you are doing on top of the puzzle piece stuff"): nothing goes on a
// piece until the new OpenAI-style animations are built AND she has said yes to each one on its own. Flip to true only after her yes.
const SHOW_LOOPS = false;
const FITS = PIECES.map(p => {
  if (!SHOW_LOOPS) return null;
  const webp = path.join(LOOPS, p.id + '.webp'), png = path.join(LOOPS, p.id + '.png');
  if (!fs.existsSync(webp) || !fs.existsSync(png)) return null;
  const [iw, ih] = pngSize(png), asp = iw / ih, r = safeRect(p, asp), rw = r[2] - r[0], rh = r[3] - r[1], fh = Math.min(rh, rw / asp);
  return { p, iw, ih, asp, r, area: fh * fh * asp };
}).filter(Boolean);
// the same visual weight on every piece: each loop gets the same AREA, the most the tightest piece allows (her: "similar visual weight")
const AREA = Math.min(...FITS.map(q => q.area));
FITS.forEach(({ p, iw, ih, asp, r }) => {
  const fh = Math.sqrt(AREA / asp), fw = fh * asp, cg = clearGrid(p), [bx0, by0, bx1, by1] = p.box;
  // centred OPTICALLY: of every clear spot it fits, the one nearest the middle of the piece's own box
  let box = [(r[0] + r[2] - fw) / 2, (r[1] + r[3] - fh) / 2, (r[0] + r[2] + fw) / 2, (r[1] + r[3] + fh) / 2], bd = 1e9;
  for (let y = by0; y <= by1 - fh; y += 2) for (let x = bx0; x <= bx1 - fw; x += 2) { const dd = Math.hypot(x + fw / 2 - (bx0 + bx1) / 2, y + fh / 2 - (by0 + by1) / 2); if (dd < bd && cg.all(x, y, x + fw, y + fh)) { bd = dd; box = [x, y, x + fw, y + fh]; } }
  // the check (fails the build): every point on and inside the placed loop is in this piece's body and CLEAR away from every cut
  const poly = outline(p);
  for (let y = box[1]; y <= box[3] + 1e-6; y += (box[3] - box[1]) / 24) for (let x = box[0]; x <= box[2] + 1e-6; x += (box[2] - box[0]) / 24)
    if (!inside(poly, x, y) || edgeDist(poly, x, y) < CLEAR - 1.5) throw new Error(`puzzle-three: the ${p.id} loop would touch a knob, socket or cut at ${x.toFixed(0)},${y.toFixed(0)}`);
  PIC[p.id] = { box, w: iw, h: ih };
});

// per piece: its outline in world units (centred on its box, y up), as [x,y] line-tos and [c1x,c1y,c2x,c2y,x,y] curves
const DATA = PIECES.map((p, i) => {
  const [x0, y0, x1, y1] = p.box, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, P = q => [f(q[0] - cx), f(cy - q[1])];
  const out = [cx - W / 2, H / 2 - cy], m = Math.hypot(...out) || 1;
  return { id: p.id, c: MAT.h[p.id] || p.c, ci: MAT.i[p.id] || BLUES[p.id][0], hw: f((x1 - x0) / 2), hh: f((y1 - y0) / 2), at: [f(cx - W / 2), f(H / 2 - cy)], o: [f(out[0] / m), f(out[1] / m)], rot: ROT[i],
    pic: PIC[p.id] && { iw: PIC[p.id].w, ih: PIC[p.id].h, png: `assets/case-studies/ai-tools/puzzle/loops/${p.id}.png`, cx: f((PIC[p.id].box[0] + PIC[p.id].box[2]) / 2 - cx), cy: f(cy - (PIC[p.id].box[1] + PIC[p.id].box[3]) / 2), w: f(PIC[p.id].box[2] - PIC[p.id].box[0]), h: f(PIC[p.id].box[3] - PIC[p.id].box[1]) },
    s: P(p.segs[0][0]), d: p.segs.map(sg => straight(sg) ? P(sg[3]) : [...P(sg[1]), ...P(sg[2]), ...P(sg[3])]) };
});

/* her 2026-12-02: "The icons are not sized relatively the same": each glyph is drawn at its own extent in a 24 box (Mobile editing's is wide and
   flat, 21 x 8), so each gets a viewBox around its own ink, sized so every icon covers the same area (sqrt(w x h) = 16.5 of 24), with the line
   weight scaled back so all four strokes read the same. [x, y, size, stroke] */
const ICON_VB = {editor:[0.16,0.16,23.69,1.234],phone:[2.42,2.32,19.36,1.008],train:[1.09,0.34,21.83,1.137],todo:[-0.36,-0.36,24.73,1.288]};
function html(T = '') {
  return `<div class="pz3"><div class="pz3-in"><canvas class="pz3-c" aria-hidden="true"></canvas>${PIECES.map(p => {
    const [x0, y0, x1, y1] = p.box, bw = x1 - x0, bh = y1 - y0, pct = (a, b) => f(a / b * 100) + '%';
    // the loop's source: the animated webp, kept in the page (nearly invisible, over its own spot so the browser keeps it playing) and painted
    // each frame onto a plane lying ON the 3D card, so it tilts with the card and the same strip light glides over it
    const q = PIC[p.id], loop = !!q;
    const pic = !loop ? '' : `<div class="pz3-vid" style="left:${pct(q.box[0] - x0, bw)};top:${pct(q.box[1] - y0, bh)};width:${pct(q.box[2] - q.box[0], bw)};height:${pct(q.box[3] - q.box[1], bh)}"><img data-src="${T}puzzle/loops/${p.id}.webp" alt="" decoding="async"></div>`;
    return `<div class="pz3-p${loop ? ' has-vid' : ''}" data-tool="${p.id}" style="left:${pct(x0, W)};top:${pct(y0, H)};width:${pct(bw, W)};height:${pct(bh, H)};--ink:${p.ink || '#fff'};--lo:${shade(p.c, -.34)};--hi:${shade(p.c, .32)}">${pic}`
      + `<button type="button" class="pz3-l" data-tool="${p.id}"><span class="pz3-row"><svg class="pz3-n" viewBox="${ICON_VB[p.id].slice(0, 2).join(' ')} ${ICON_VB[p.id][2]} ${ICON_VB[p.id][2]}" style="stroke-width:${ICON_VB[p.id][3]}" aria-hidden="true">${ICON[p.id]}</svg><span class="pz3-t">${p.name}</span></span></button></div>`;
  }).join('')}</div></div>`;
}

const css = `
/* H · THE PUZZLE IN THREE.JS (tools/puzzle-three.js) */
.pz3{display:none}
html.pz3-gl:is([data-orb=h],[data-orb=i]) .tb[data-lay=puzzle] .pz2{display:none}
html.pz3-gl:is([data-orb=h],[data-orb=i]) .tb[data-lay=puzzle] .pz3{display:block;margin-top:calc(var(--space)*6)}
${Object.entries(BLUES).map(([id, [c, ink]]) => `html[data-orb=i] .pz3-p[data-tool="${id}"]{--ink:${ink}!important;--lo:${shade(c, -.34)}!important;--hi:${shade(c, .32)}!important}`   /* !important: the piece's inline H colours would otherwise win (that was the white title on the pale grey) */).join('\n')}
.pz3-in{position:relative;width:100%;max-width:1144px;margin-inline:auto;aspect-ratio:${W}/${H};container-type:inline-size}
.pz3-c{position:absolute;display:block;left:${f(-M / W * 100)}%;top:${f(-M / H * 100)}%;width:${f((W + 2 * M) / W * 100)}%;height:${f((H + 2 * M) / H * 100)}%}
.pz3-in.hot{cursor:pointer}
.pz3-p{position:absolute;pointer-events:none;transform-origin:50% 50%}
.pz3-vid{position:absolute;opacity:.001;pointer-events:none}   /* the source only: what you see is the same frames painted onto the 3D card */
.pz3-vid>*{width:100%;height:100%;display:block}
.pz3-l{all:unset;position:absolute;inset:0;box-sizing:border-box;display:flex;flex-direction:column;justify-content:flex-end;gap:clamp(6px,1vw,12px);padding:clamp(10px,2.2vw,28px);gap:min(clamp(6px,1vw,12px),1.05cqw);padding:min(clamp(10px,2.2vw,28px),2.5cqw);color:var(--ink);pointer-events:none}
/* hover (her 2026-12-02: "I liked the way that like mobile editing and editor and all that stuff disappeared before"): where the piece has a
   loop, the icon and title simply fade out in place while the component fades in on the card; on leave they fade back */
/* her 2026-12-02: "Can the title visible while the animations are happening? ... You might need to move around or reorganize stuff": the icon
   sits BESIDE its title on one line (bottom-left), so the title stays short and the drawing gets the room above it */
/* A (default): icon right above its title, bottom-left. B (local review switch only, html[data-pzi=b]): icon in the card's top-left corner;
   on Mobile editing the red knob owns that corner, so its icon sits just right of it. Either way the icon steps aside while a drawing plays. */
.pz3-row{display:flex;flex-direction:column;align-items:flex-start;gap:inherit;white-space:nowrap}
html[data-pzi=b] .pz3 .pz3-n{position:absolute;left:min(clamp(10px,2.2vw,28px),2.5cqw);top:min(clamp(10px,2.2vw,28px),2.5cqw)}
html[data-pzi=b] .pz3 .pz3-p[data-tool=phone] .pz3-n{top:calc(min(clamp(10px,2.2vw,28px),2.5cqw) - 2px)}   /* her 2026-12-03: "just a smidge up": its flat glyph sits lower in its box, so the space above read bigger than the Editor icon's */
/* her 2026-12-03: "move the mobile editing icon all the way to the left": it lines up with its title like the others (the red knob sits lower, no overlap) */
.pz3 .pz3-l>*{opacity:0;transform:translateY(.35em);transition:opacity .9s cubic-bezier(.2,.7,.2,1),transform 1.1s cubic-bezier(.2,.7,.2,1)}
.pz3.pz3-lbl .pz3-l>*{opacity:1;transform:none}
/* her 2026-12-03 "the animations on the puzzles are not leaving at the same time": the title faded over .9s while its icon took .3s (this .35s rule never won: .pz3 .pz3-l>* outranks it). Icon now on the title's own clock */
.pz3-p.has-vid.on .pz3-l>*{opacity:0}
.pz3 .pz3-n{flex:none;display:block;width:clamp(20px,2.1vw,30px);height:clamp(20px,2.1vw,30px);width:min(clamp(20px,2.1vw,30px),4.6cqw);height:min(clamp(20px,2.1vw,30px),4.6cqw);max-width:none;overflow:visible;transition:opacity .9s cubic-bezier(.2,.7,.2,1);fill:none;stroke:currentColor;stroke-linecap:round;stroke-linejoin:round;opacity:.9}
.pz3-t{font:600 clamp(16px,3.2vw,46px)/.98 var(--font-display,'Plus Jakarta Sans',system-ui,sans-serif);font-size:min(clamp(16px,3.2vw,46px),4cqw);letter-spacing:-.035em;
 text-shadow:0 1px 0 color-mix(in srgb,var(--hi) 75%,transparent),0 -1px 0 color-mix(in srgb,var(--lo) 55%,transparent)}
.pz3-l:focus-visible{outline:2px solid currentColor;outline-offset:-8px;border-radius:14px}
`;

// the browser half. Everything in board units: x right, y up, z towards the viewer; the board lies at z = 0..REST under its pieces
const js = `<script>(function(){var b=document.getElementById('ai-tools-band'),w=b&&b.querySelector('.pz3'),de=document.documentElement;if(!w||!window.WebGL2RenderingContext)return;
var started=0;function boot(){if(started||!/^[hi]$/.test(de.dataset.orb||''))return;started=1;import('./vendor/three.module.min.js').then(run).catch(function(e){console.warn('pz3: staying on the SVG puzzle',e)})}
boot();new MutationObserver(boot).observe(de,{attributes:true,attributeFilter:['data-orb']});
function run(THREE){
var D=${JSON.stringify(DATA)},W=${W},H=${H},M=${M},GAP=6,DEP=5,BT=1.6,BS=1.6,TOP=DEP+2*BT,REST=10,Z0=REST+TOP,LIFT=18,DIST=2600,OFF=.5,TILT=3*Math.PI/180,ENV=1,KEY=3.1,
 STRIPS=[[16,6,90,14],[-16,6,90,9]];   /* [how far off the flat card's mirror angle, towards the top right (+) or bottom left (-), in degrees; width; length; brightness] */
var cv=w.querySelector('.pz3-c'),inn=w.querySelector('.pz3-in'),R;
try{R=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true,stencil:true})}catch(e){console.warn('pz3: no WebGL',e);return}
R.setClearColor(0,0);
var S=new THREE.Scene();
/* THE ROOM (her 2026-12-02: "Can we use Three.js to understand shine?", "It feels like my hand is a light torch. It doesn't feel like I'm ...
   tilting the card around to make it shine", "I like the line one a little bit better. I don't like the circle thing", and her flat-fill rule:
   "I don't like the gradient"): the lights never move. The faces are lit by an even, frontal sky light, so at rest every face is ONE flat
   colour. The only shine is real reflection: a dim, even ceiling plus two long soft STRIP lights lying diagonally (top left to bottom right),
   set just outside the angle a flat card mirrors towards this camera, one on each side. Lying flat, a card mirrors only the even ceiling, so
   nothing at rest shines; tilt it a few degrees and one strip's reflection slides onto the satin as a soft diagonal band and glides across it,
   like the light bar on a credit card you turn in your hand. */
var pm=new THREE.PMREMGenerator(R),es=new THREE.Scene();es.add(new THREE.Mesh(new THREE.SphereGeometry(50,32,16),new THREE.MeshBasicMaterial({color:0x26282d,side:THREE.BackSide})));
var R0=new THREE.Vector3(0,OFF,1).normalize(),U=new THREE.Vector3(1,0,0),V=new THREE.Vector3().crossVectors(R0,U).normalize(),
 ACROSS=U.clone().add(V).normalize(),ALONG=U.clone().sub(V).normalize();   /* ACROSS: towards the top right; ALONG: the band's own direction, top left to bottom right */
STRIPS.forEach(function(q){var o=q[0]*Math.PI/180,m=new THREE.Mesh(new THREE.PlaneGeometry(q[1],q[2]),new THREE.MeshBasicMaterial({color:new THREE.Color(q[3],q[3],q[3]),side:THREE.DoubleSide}));
 m.position.copy(R0.clone().multiplyScalar(Math.cos(o)).addScaledVector(ACROSS,Math.sin(o)).multiplyScalar(40));m.up.copy(ALONG);m.lookAt(0,0,0);es.add(m)});
var ENVT=pm.fromScene(es,.07).texture;pm.dispose();
/* every card sees the room from its OWN rest angle: its reflections are turned (envMapRotation) so that, lying flat, each one mirrors the dim
   centre of the ring, wherever it sits on the board; so no piece shines at rest, and the same small tilt brings a strip in on every piece */
function roomFor(d){var C=new THREE.Vector3(0,-OFF*DIST,Z0+DIST),v=new THREE.Vector3(d.at[0],d.at[1],Z0).sub(C).normalize();return new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(R0,new THREE.Vector3(v.x,v.y,-v.z)))}   /* (three applies it the other way round: measured, this one leaves every face dead flat at rest) */
/* the card's grain: a very fine, tiling bump (value noise, seeded so every visit is the same) that breaks the reflection up a little, like a
   real printed card, never a perfect gradient */
function grain(){var N=128,C=16,g=[],sd=7,i,j;for(i=0;i<C*C;i++){sd=(sd*16807)%2147483647;g.push(sd/2147483647)}var v=function(x,y){x=(x%C+C)%C;y=(y%C+C)%C;return g[y*C+x]};
 var h=new Float32Array(N*N);for(j=0;j<N;j++)for(i=0;i<N;i++){var fx=i/N*C,fy=j/N*C,x0=Math.floor(fx),y0=Math.floor(fy),tx=fx-x0,ty=fy-y0;tx=tx*tx*(3-2*tx);ty=ty*ty*(3-2*ty);
  var a1=v(x0,y0)+(v(x0+1,y0)-v(x0,y0))*tx,a2=v(x0,y0+1)+(v(x0+1,y0+1)-v(x0,y0+1))*tx;h[j*N+i]=a1+(a2-a1)*ty}
 var d=new Uint8Array(N*N*4);for(j=0;j<N;j++)for(i=0;i<N;i++){var nx=-(h[j*N+(i+1)%N]-h[j*N+(i+N-1)%N]),ny=-(h[((j+1)%N)*N+i]-h[((j+N-1)%N)*N+i]),nz=.25,l=Math.hypot(nx,ny,nz),o2=(j*N+i)*4;
  d[o2]=(nx/l*.5+.5)*255;d[o2+1]=(ny/l*.5+.5)*255;d[o2+2]=(nz/l*.5+.5)*255;d[o2+3]=255}
 var t=new THREE.DataTexture(d,N,N);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(1/70,1/70);t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return t}
var GR=grain();
var key=new THREE.HemisphereLight(0xffffff,0x8d939c,KEY);key.position.set(-.45,.6,1);S.add(key);   /* even and frontal: a flat face gets the same light everywhere; only the bevels, turned towards or away from the top left, shade */
/* SHADOWS: each piece's own outline, blurred once into a texture, laid under it on the page along the key light's direction (top left, so
   they fall down and right). Its offset, spread and depth follow the piece's height, so a lifted piece's shadow slides out and softens. A
   second copy sits just under the board's top surface and draws only where ANOTHER piece's face is in front of it (depth test reversed, the
   piece's own stencil id excluded), so a lifted piece shades its neighbours and nothing else: never the air, never itself.
   (A shadow map gave a hard grey slab at this size and cost a second render of every piece each frame.) */
var LX=.6,LY=-.78,SHC=new THREE.Color(0x161a24),BL=12,shBase=[.26,.3];
function blobTex(d){var xs=[d.s[0]],ys=[d.s[1]];d.d.forEach(function(q){for(var j=0;j<q.length;j+=2){xs.push(q[j]);ys.push(q[j+1])}});
 var x0=Math.min.apply(0,xs)-BL*3,x1=Math.max.apply(0,xs)+BL*3,y0=Math.min.apply(0,ys)-BL*3,y1=Math.max.apply(0,ys)+BL*3,k=2,c=document.createElement('canvas');c.width=Math.ceil((x1-x0)*k/4)*4;c.height=Math.ceil((y1-y0)*k/4)*4;
 var g=c.getContext('2d'),F=-1e4,T=function(x,y){return [(x-x0)*k+F,(y1-y)*k]};g.shadowColor='#fff';g.shadowBlur=BL*2*k;g.shadowOffsetX=-F;g.beginPath();var s0=T(d.s[0],d.s[1]);g.moveTo(s0[0],s0[1]);
 d.d.forEach(function(q){if(q.length===2){var e=T(q[0],q[1]);g.lineTo(e[0],e[1])}else{var a1=T(q[0],q[1]),a2=T(q[2],q[3]),e2=T(q[4],q[5]);g.bezierCurveTo(a1[0],a1[1],a2[0],a2[1],e2[0],e2[1])}});g.fillStyle='#fff';g.fill();
 var t=new THREE.CanvasTexture(c);return {t:t,w:x1-x0,h:y1-y0,cx:(x0+x1)/2,cy:(y0+y1)/2}}
function blob(b,top,id){var m=new THREE.MeshBasicMaterial({color:SHC,map:b.t,transparent:true,depthWrite:false,opacity:0});if(top){m.premultipliedAlpha=true;m.depthFunc=THREE.GreaterEqualDepth;m.stencilWrite=true;m.stencilRef=id;m.stencilFunc=THREE.NotEqualStencilFunc}else{m.premultipliedAlpha=true;m.blending=THREE.CustomBlending;m.blendEquation=m.blendEquationAlpha=THREE.MaxEquation}   /* the page shadows never stack: where two meet (under a seam) the darker one wins, so there is no dark knot at the seam ends */var g=new THREE.PlaneGeometry(b.w,b.h);g.translate(b.cx,b.cy,0);var me=new THREE.Mesh(g,m);me.renderOrder=top?2:1;S.add(me);return me}
var P=D.map(function(d,i){var sh=new THREE.Shape();sh.moveTo(d.s[0],d.s[1]);d.d.forEach(function(q){if(q.length===2)sh.lineTo(q[0],q[1]);else sh.bezierCurveTo(q[0],q[1],q[2],q[3],q[4],q[5])});
 var g=new THREE.ExtrudeGeometry(sh,{depth:DEP,bevelEnabled:true,bevelThickness:BT,bevelSize:BS,bevelOffset:-GAP/2-BS,bevelSegments:3,curveSegments:10});g.translate(0,0,BT);
 var c=new THREE.Color(d.c);
 var face=new THREE.MeshPhysicalMaterial({color:c.clone(),roughness:.52,specularIntensity:.06,clearcoat:.5,clearcoatRoughness:.2,normalMap:GR,normalScale:new THREE.Vector2(.012,.012),clearcoatNormalMap:GR,clearcoatNormalScale:new THREE.Vector2(.008,.008),transparent:true,premultipliedAlpha:true})   /* satin base under a thin clearcoat */   /* premultiplied: a half-faded piece is its colour, faded, never a white haze on the transparent canvas */,side=face.clone();side.emissive.copy(c).multiplyScalar(.32);   /* the card's edge reads as a deeper shade of its own colour (E's edge), never a black line */
 [face,side].forEach(function(m){m.stencilWrite=true;m.stencilRef=i+1;m.stencilZPass=THREE.ReplaceStencilOp});var er=roomFor(d);[face,side].forEach(function(m){m.envMap=ENVT;m.envMapIntensity=ENV;m.envMapRotation.copy(er)});var me=new THREE.Mesh(g,[face,side]);me.userData.i=i;S.add(me);var bt=blobTex(d);
 /* the loop ON the card: a plane just above the face, in the same satin and clearcoat, so it tilts with the card and the strip light's band
    passes over it in step with the card's own; painted from the webp each frame while it shows, at the recording's own pixel size */
 var pic=null;if(d.pic){var pc=document.createElement('canvas');pc.width=d.pic.iw;pc.height=d.pic.ih;var pt=new THREE.CanvasTexture(pc);pt.colorSpace=THREE.SRGBColorSpace;pt.generateMipmaps=false;pt.minFilter=pt.magFilter=THREE.LinearFilter;   /* crisp: one sharp sample, no mip blur */
  var pmat=new THREE.MeshPhysicalMaterial({map:pt,color:new THREE.Color(.9,.9,.9),roughness:.52,specularIntensity:.06,clearcoat:.5,clearcoatRoughness:.2,clearcoatNormalMap:GR,clearcoatNormalScale:new THREE.Vector2(.008,.008),transparent:true,premultipliedAlpha:true,depthWrite:false,opacity:0});
  pmat.envMap=ENVT;pmat.envMapIntensity=ENV;pmat.envMapRotation.copy(er);var pl=new THREE.Mesh(new THREE.PlaneGeometry(d.pic.w,d.pic.h),pmat);pl.position.set(d.pic.cx,d.pic.cy,TOP+.08);pl.renderOrder=1.5;pl.visible=false;me.add(pl);
  /* it SITS on the card: a soft contact shadow cast down and right (the key light is top left) and a tight whisper of occlusion where it meets
     the face, both from the component's own silhouette (its poster frame), on the face just under it */
  var cs=[[14,.3],[4,.22]].map(function(q){var mt=new THREE.MeshBasicMaterial({color:SHC,transparent:true,premultipliedAlpha:true,depthWrite:false,opacity:0}),m2=new THREE.Mesh(new THREE.PlaneGeometry(1,1),mt);m2.renderOrder=1.2;m2.visible=false;me.add(m2);return {m:m2,blur:q[0],k:q[1]}});
  pic={c:pc,g:pc.getContext('2d'),t:pt,m:pmat,pl:pl,cs:cs,a:0}}
 var el=inn.querySelector('.pz3-p[data-tool="'+d.id+'"]');
 return {d:d,me:me,face:face,side:side,el:el,ax:0,ay:0,vax:0,vay:0,sg:blob(bt),st:blob(bt,1,i+1),pic:pic,vid:el.querySelector('.pz3-vid>*'),x:0,v:0,goal:0,op:1}});
var cam=new THREE.PerspectiveCamera();cam.position.set(0,-OFF*DIST,Z0+DIST);cam.updateMatrixWorld();
/* a shifted lens: the camera sits below the board looking straight down, so every top face stays a true, unskewed shape (the HTML titles line up
   exactly) while the near walls show a sliver of card edge, the way E sweeps its wall straight down; a lifted piece rises up the screen */
function lens(){var n=100,k=n/DIST,X=W/2+M,Y=H/2+M;cam.near=n;cam.far=DIST+600;cam.projectionMatrix.makePerspective(-X*k,X*k,(Y+OFF*DIST)*k,(-Y+OFF*DIST)*k,n,DIST+600);cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()}lens();
var cw=0,ch=0,px=1;function size(){var bx=inn.getBoundingClientRect(),iw=bx.width,ih=bx.height;if(!iw)return;px=iw/W;cw=iw*(W+2*M)/W;ch=ih*(H+2*M)/H;R.setPixelRatio(Math.min(devicePixelRatio||1,2));R.setSize(cw,ch,false);kick(1)}
/* H = her bright colours, I = her blues: the same pieces, recoloured in place */
function pal(){var bl=de.dataset.orb==='i';P.forEach(function(p){var c=new THREE.Color(bl?p.d.ci:p.d.c);p.face.color.copy(c);p.side.color.copy(c);p.side.emissive.copy(c).multiplyScalar(.32)});kick(1)}
function night(){var n=de.dataset.theme==='night';shBase=n?[.55,.5]:[.26,.3];key.intensity=KEY;kick(1)}
/* arrival: each piece floats in from a little outside, above and turned, and seats itself, one after another; again each time the band comes back */
var met=0,t0=0,FZ=null,ease=function(k){return 1-Math.pow(1-k,3)};
function arrive(p,i,now){var k=met?Math.min(1,Math.max(0,((FZ!=null?FZ:now-t0)-i*90)/1050)):0,e=ease(k),q=1-e,d=p.d;
 p.op=Math.min(1,k/.42);p.op=p.op*p.op*(3-2*p.op);var seat=k>.78?Math.sin(Math.PI*(k-.78)/.22)*1.6:0;
 var h=Math.max(0,Math.min(1,p.x)),z=REST+70*Math.pow(q,1.4)-seat+LIFT*p.x,drop=Math.abs(Math.sin(p.ax))*d.hh+Math.abs(Math.sin(p.ay))*d.hw;
 z+=Math.max(0,REST+(Z0+1-REST)*h-(z-drop));   /* a tilted card is raised just enough that its low corner never dips below its neighbours */
 p.me.position.set(d.at[0]+d.o[0]*105*q,d.at[1]+d.o[1]*105*q,z);
 p.me.rotation.set(-d.o[1]*.05*q+p.ax,d.o[0]*.05*q+p.ay,d.rot*Math.PI/180*q);return k<1}
var cur=null,aim=new THREE.Vector2(),ray=new THREE.Raycaster(),plane=new THREE.Plane(new THREE.Vector3(0,0,1),-Z0),wp=new THREE.Vector3();
function lift(id){if(id===cur)return;cur=id;try{dispatchEvent(new CustomEvent('mk-wh',{detail:id?{dataset:{curious:'Try me!'}}:null}))}catch(e){}   /* her 2026-12-02: "something that shows us that the puzzle pieces are actually clickable ... an I'm curious thing should pop up": the site's own cursor pill */
 inn.classList.toggle('hot',!!id);P.forEach(function(p){var on=p.d.id===id;p.goal=on?1:0;p.el.classList.toggle('on',on); var v=p.vid;if(!v)return;clearTimeout(p.off);if(v.tagName==='VIDEO'){if(on){v.currentTime=0;var pr=v.play();pr&&pr.catch(function(){})}else p.off=setTimeout(function(){v.pause()},450)}
  else if(on)v.src=v.dataset.src;else p.off=setTimeout(function(){v.removeAttribute('src')},450)});kick()}   /* an animated webp starts again from its first frame on every hover and stops decoding once hidden */
/* the titles and pictures ride on their pieces: project the top face's centre and a point 100 units along it; at rest the transform is cleared so the type stays pixel crisp */
var a=new THREE.Vector3(),c2=new THREE.Vector3();function place(p){var me=p.me;me.updateMatrixWorld();a.set(0,0,TOP).applyMatrix4(me.matrixWorld).project(cam);c2.set(100,0,TOP).applyMatrix4(me.matrixWorld).project(cam);
 var ax=(a.x+1)/2*cw,ay=(1-a.y)/2*ch,bx=(c2.x+1)/2*cw,by=(1-c2.y)/2*ch,d=p.d,rx=(d.at[0]+W/2+M)*px,ry=(H/2-d.at[1]+M)*px,dx=ax-rx,dy=ay-ry,s=Math.hypot(bx-ax,by-ay)/(100*px),r=Math.atan2(by-ay,bx-ax);
 p.el.style.transform=Math.abs(dx)<.25&&Math.abs(dy)<.25&&Math.abs(s-1)<2e-4&&Math.abs(r)<1e-4?'':'translate('+dx.toFixed(2)+'px,'+dy.toFixed(2)+'px) rotate('+r.toFixed(4)+'rad) scale('+s.toFixed(4)+')';
 p.el.style.opacity=p.op<1?p.op.toFixed(3):''}
function shade(p){var me=p.me,z=me.position.z,r=me.rotation.z,hz=z,ht=z-Z0;
 [[p.sg,hz,.1,shBase[0]/(1+hz/90)],[p.st,ht,Z0-.6,ht>0?shBase[1]*Math.min(1,ht/8)/(1+ht/60):0]].forEach(function(o){var b=o[0],h=Math.max(0,o[1]);b.position.set(me.position.x+LX*h,me.position.y+LY*h,o[2]);b.rotation.z=r;b.scale.setScalar(1+h*.0025);b.material.opacity=o[3]*p.op;b.visible=b.material.opacity>.002})}
/* the component's silhouette, blurred twice (a soft shadow and a tight occlusion), made once from its poster frame */
function sil(p){var pk=p.pic;pk.sh=1;var im=new Image();im.onload=function(){var sx=p.d.pic.w/im.naturalWidth;pk.cs.forEach(function(c){var pad=c.blur*3/sx,cv2=document.createElement('canvas');
  cv2.width=Math.ceil(im.naturalWidth+2*pad);cv2.height=Math.ceil(im.naturalHeight+2*pad);var g=cv2.getContext('2d'),F=-1e4;g.shadowColor='#fff';g.shadowBlur=c.blur/sx*2;g.shadowOffsetX=-F;g.drawImage(im,pad+F,pad);
  var t=new THREE.CanvasTexture(cv2);c.m.material.map=t;c.m.material.needsUpdate=true;c.w=cv2.width*sx;c.h=cv2.height*sx});kick(1)};im.src=p.d.pic.png}
/* render on demand: frames run only while a piece is arriving, lifting, tilting or settling */
var vis=0,raf=0,last=0,stat={frames:0,ms:0};function kick(force){if(force)dirty=1;if(!raf&&vis)raf=requestAnimationFrame(frame)}var dirty=1;
function frame(now){raf=0;var dt=Math.min(.05,last?(now-last)/1000:.016);last=now;var busy=0,op=0;
 P.forEach(function(p,i){var w0=13,acc=w0*w0*(p.goal-p.x)-2*w0*p.v;p.v+=acc*dt;p.x+=p.v*dt;if(Math.abs(p.goal-p.x)<1e-4&&Math.abs(p.v)<1e-4){p.x=p.goal;p.v=0}else busy=1;
  /* THE TILT: where the pointer sits over the hovered card turns it, up to TILT each way (that side dips), on a gentle critically damped spring,
     so it eases there and back with no wobble; on leave it settles flat */
  var on=p.d.id===cur,ux=on?Math.max(-1,Math.min(1,(aim.x-p.d.at[0])/p.d.hw)):0,uy=on?Math.max(-1,Math.min(1,(aim.y-p.d.at[1])/p.d.hh)):0,TL=(function(){var t=document.documentElement.getAttribute('data-tilt');return (t===null||t===''?3:+t)*Math.PI/180})(),ty=ux*TL,tx=-uy*TL,w1=8;
  p.vax+=(w1*w1*(tx-p.ax)-2*w1*p.vax)*dt;p.ax+=p.vax*dt;p.vay+=(w1*w1*(ty-p.ay)-2*w1*p.vay)*dt;p.ay+=p.vay*dt;
  if(Math.abs(tx-p.ax)+Math.abs(ty-p.ay)<2e-4&&Math.abs(p.vax)+Math.abs(p.vay)<2e-4){p.ax=tx;p.ay=ty;p.vax=p.vay=0}else busy=1;
  if(arrive(p,i,now))busy=1;op+=p.op;var h=Math.max(0,Math.min(1,p.x));p.face.opacity=p.side.opacity=p.op;p.me.visible=p.op>.003;p.face.depthWrite=p.side.depthWrite=p.face.stencilWrite=p.side.stencilWrite=p.op>.6;place(p);shade(p);
  if(p.pic){var pk=p.pic,on2=p.d.id===cur;pk.a=Math.max(0,Math.min(1,pk.a+(on2?dt:-dt)/.35));if(pk.a>0&&pk.a<1)busy=1;if(on2&&!pk.sh)sil(p);
   /* her arrival: it rises gently out of the card (scale .96 to 1, a small lift, a soft fade, .35s ease) while the title fades; on leave it settles back */
   var e2=pk.a*pk.a*(3-2*pk.a),sc=.96+.04*e2,up=2.5*e2;pk.m.opacity=e2*p.op;pk.pl.visible=e2>.003;pk.pl.scale.setScalar(sc);pk.pl.position.z=TOP+.08+up;
   pk.cs.forEach(function(c){c.m.visible=pk.pl.visible&&!!c.w;if(!c.m.visible)return;c.m.material.opacity=c.k*e2*p.op;var o=(c.blur>8?1.2+up*.9:.3);c.m.position.set(p.d.pic.cx+LX*o,p.d.pic.cy+LY*o,TOP+.04);c.m.scale.set(c.w*sc,c.h*sc,1)});
   var im=p.vid;if(pk.pl.visible&&im&&im.complete&&im.naturalWidth){var pc2=pk.c;pk.g.clearRect(0,0,pc2.width,pc2.height);pk.g.drawImage(im,0,0,pc2.width,pc2.height);   /* the canvas is sized once (a WebGL texture can't change size) */pk.t.needsUpdate=true;busy=1}}});
 
 /* her 2026-12-02: "Make sure all of the text on the puzzle appears at the same time" + "make the titles ... appear ... more a little like elegant
    ... they kind of just spaz onto the screen": the text waits until every piece has seated, then all of it fades up together (CSS .pz3-lbl) */
 if(w)w.classList.toggle('pz3-lbl',!!met&&(FZ!=null?FZ:now-t0)>(P.length-1)*90+950);
 var t=performance.now();R.render(S,cam);stat.ms+=performance.now()-t;stat.frames++;dirty=0;
 if(busy&&vis)raf=requestAnimationFrame(frame);else last=0}
function pick(e){var r=cv.getBoundingClientRect();ray.setFromCamera({x:(e.clientX-r.left)/r.width*2-1,y:1-(e.clientY-r.top)/r.height*2},cam);var h=ray.intersectObjects(P.map(function(p){return p.me}),false)[0];
 if(ray.ray.intersectPlane(plane,wp))aim.set(wp.x,wp.y);return h?D[h.object.userData.i].id:null}
inn.addEventListener('pointermove',function(e){if(e.pointerType==='touch')return;var id=pick(e);lift(id);if(cur)kick()});
inn.addEventListener('pointerleave',function(){lift(null)});
/* her 2026-12-02: "each of these puzzle pieces on the phone need to feel clickable. So like when I put my thumb on them, maybe we can like tilt them
   around a little bit": a thumb on a piece lifts it and tilts it toward the thumb (stronger than the 3° hover), following the thumb while it rests;
   letting go settles it; a scroll that starts on it (pointercancel) settles it too */
var tdown=0,tprev=null,trel=0;
function tEnd(){if(!tdown)return;tdown=0;clearTimeout(trel);trel=setTimeout(function(){if(tprev===null)de.removeAttribute('data-tilt');else de.setAttribute('data-tilt',tprev);lift(null)},160)}
inn.addEventListener('pointerdown',function(e){if(e.pointerType!=='touch')return;var id=pick(e);if(!id)return;clearTimeout(trel);if(!tdown){tprev=de.getAttribute('data-tilt')}tdown=1;de.setAttribute('data-tilt','7');lift(id);kick()});
inn.addEventListener('pointermove',function(e){if(e.pointerType!=='touch'||!tdown)return;pick(e);kick()});
['pointerup','pointercancel','pointerleave'].forEach(function(n){inn.addEventListener(n,function(e){if(e.pointerType==='touch')tEnd()})});
inn.addEventListener('click',function(e){var l=e.target.closest('.pz3-l'),id=l?l.dataset.tool:pick(e);if(!id)return;var o=b.querySelector('.tb-tool[data-tool="'+id+'"] .tb-open');if(o)o.click()});
w.querySelectorAll('.pz3-l').forEach(function(l){l.addEventListener('focus',function(){var p=P[D.findIndex(function(d){return d.id===l.dataset.tool})];aim.set(p.d.at[0]-p.d.hw*.5,p.d.at[1]+p.d.hh*.4);lift(l.dataset.tool)});l.addEventListener('blur',function(){lift(null)})});
de.classList.add('pz3-gl');size();night();
new MutationObserver(night).observe(de,{attributes:true,attributeFilter:['data-theme']});pal();new MutationObserver(pal).observe(de,{attributes:true,attributeFilter:['data-orb']});
if(window.ResizeObserver)new ResizeObserver(size).observe(inn);else addEventListener('resize',size);
new IntersectionObserver(function(es){es.forEach(function(e){vis=e.isIntersecting?1:0;if(e.isIntersecting&&e.intersectionRatio>.3&&!met){met=1;t0=performance.now();setTimeout(function(){kick(1)},(P.length-1)*90+1000)}   /* a frame after the last piece seats, so the text always fades in on landing (frames stop when idle) */else if(!e.isIntersecting&&met){met=0;lift(null);vis=1;kick(1);vis=0}if(vis)kick(1)})},{threshold:[0,.3]}).observe(w);
/* QA: __pz3.freeze(ms) holds the arrival at that moment (null lets it run); __pz3.stat = frames rendered and their total CPU ms */
window.__pz3={cam:cam,stat:stat,freeze:function(ms){FZ=ms;if(ms!=null){met=1}kick(1)},R:R,S:S,key:key,P:P,kick:kick}}})();</script>`;

module.exports = { html, css, js, clearGrid, PIECES };

if (require.main === module) {   // self-check: five closed outlines, each ending where it started
  DATA.forEach(d => { const e = d.d[d.d.length - 1].slice(-2); if (Math.hypot(e[0] - d.s[0], e[1] - d.s[1]) > .01) throw new Error(d.id + ' outline is not closed'); });
  console.log('puzzle-three ok:', DATA.length, 'pieces,', DATA.reduce((n, d) => n + d.d.length, 0), 'outline segments,', html().length, 'bytes of html');
}
