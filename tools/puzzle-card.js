/* AI TOOLS · E · THE PUZZLE (her 2026-12-02: "I just want it to look like a regular puzzle, like a puzzle, you know, like kind of rectangular
   on the outside shapes, and then have funny connections on the inside" + "I want it to look 3D, but not, like, polished, you know what I mean?
   The way a credit card might shine"). One rectangle cut into her five tools. Every inner seam is drawn ONCE and shared by the two pieces it
   separates (one piece walks it forward, the other backward), so the pieces always fit exactly. Each seam has its own playful connector
   (heart, classic knob, mushroom, twin knobs, wiggle, block). Card-thin slab: a 5px edge swept straight down in a deeper shade of each piece's
   own colour, a soft satin top light, and a sheen band that drifts with the pointer like light across a credit card. Labels are real HTML in her
   type, so they stay crisp and readable; every piece opens that tool's demo (it clicks the tool card's own .tb-open). */

const W = 1000, H = 560, R = 26, DEPTH = 6;

// cubic segments [p0, c1, c2, p3]; a straight line is a cubic with its controls at the thirds
const L = (a, b) => [a, [a[0] + (b[0] - a[0]) / 3, a[1] + (b[1] - a[1]) / 3], [a[0] + 2 * (b[0] - a[0]) / 3, a[1] + 2 * (b[1] - a[1]) / 3], b];
const rev = segs => segs.slice().reverse().map(([a, b, c, d]) => [d, c, b, a]);
const K = 0.5523;
const corner = (from, to, ctrl) => [from, [from[0] + (ctrl[0] - from[0]) * K, from[1] + (ctrl[1] - from[1]) * K], [to[0] + (ctrl[0] - to[0]) * K, to[1] + (ctrl[1] - to[1]) * K], to];

// connector shapes in a local frame: u runs along the seam (0 at the knob's centre), v is the bulge (positive = towards the bulge side)
const SHAPES = {
  knob: [[-26, 0], [-12, 0], [-8, 14], [-20, 26], [-40, 46], [-22, 78], [0, 78], [22, 78], [40, 46], [20, 26], [8, 14], [12, 0], [26, 0]],
  heart: [[-16, 0], [-16, 12], [-42, 18], [-40, 42], [-38, 66], [-8, 68], [0, 52], [8, 68], [38, 66], [40, 42], [42, 18], [16, 12], [16, 0]],
  mushroom: [[-12, 0], [-12, 10], [-12, 18], [-12, 26], [-40, 24], [-52, 50], [-30, 62], [-10, 70], [10, 70], [30, 62], [52, 50], [40, 24], [12, 26], [12, 18], [12, 10], [12, 0]],
  twin: [[-46, 0], [-40, 0], [-38, 8], [-42, 18], [-50, 34], [-38, 48], [-26, 48], [-14, 48], [-2, 34], [-10, 18], [-14, 8], [-12, 0], [0, 0],
         [12, 0], [14, 8], [10, 18], [2, 34], [14, 48], [26, 48], [38, 48], [50, 34], [42, 18], [38, 8], [40, 0], [46, 0]],
  wiggle: [[-66, 0], [-46, 0], [-46, 38], [-22, 38], [2, 38], [-2, -38], [22, -38], [46, -38], [46, 0], [66, 0]],
  block: [[-22, 0], [-22, 10], [-22, 20], [-22, 30], [-22, 44], [-14, 48], [0, 48], [14, 48], [22, 44], [22, 30], [22, 20], [22, 10], [22, 0]],
};

// a seam from A to B (axis-aligned) with one connector at distance t from A, bulging to side s (+1 = the right of travel, -1 = left)
function seam(A, B, t, shape, s) {
  const len = Math.hypot(B[0] - A[0], B[1] - A[1]), d = [(B[0] - A[0]) / len, (B[1] - A[1]) / len], n = [-d[1] * s, d[0] * s];
  const at = (u, v) => [A[0] + d[0] * (t + u) + n[0] * v, A[1] + d[1] * (t + u) + n[1] * v];
  const pts = SHAPES[shape], start = at(pts[0][0], pts[0][1]), end = at(pts[pts.length - 1][0], pts[pts.length - 1][1]);
  const segs = [L(A, start)];
  for (let i = 0; i + 3 < pts.length; i += 3) segs.push([at(...pts[i]), at(...pts[i + 1]), at(...pts[i + 2]), at(...pts[i + 3])]);
  segs.push(L(end, B));
  return segs;
}

// the cut (her 2026-12-02 "the middle one is like really tall and skinny, and I can't really see the content"): three pieces on top, two below,
// every knob points AWAY from a title (her 2026-12-02: "Mobile editing and how I train have overlapping on them": two bottom-row knobs poked up
// behind the top titles; now all row-crossing knobs drop into the bottom row, clear of its numbers and titles; the self-check below enforces it);
// each shaped close to its own picture (Editor 380x300, Mobile editing 300x300 square, How I train AI 320x300; Video editor 520x260 and To-do
// list 480x260 wide), so the picture that fills a piece on hover reads whole
const Y = 280, XT = 560, XB = 420;   // four tools, two over two (her 2026-12-02: "why do you have like one really long piece?"): the top and bottom
// cuts are offset (560 above, 420 below) so it reads as a real puzzle, not a grid; every knob points away from a title or icon (self-check below)
// and sits near the END of its seam, leaving each piece's middle open for its component (her 2026-12-02: "move the puzzle piece connections to
// different places so that you can put the pictures in clearer")
const tV = seam([XT, 0], [XT, Y], 95, 'knob', -1);           // Editor | Mobile editing (ORIGINAL position, restored 2026-12-02 at her ask: "Why are you changing them?")           // Editor | Mobile editing (into Mobile, above its title)
const bV = seam([XB, Y], [XB, H], 205, 'knob', 1);           // How I train AI | To-do list (into How I train AI, clear of its title)
const hL = seam([0, Y], [XB, Y], 280, 'knob', -1);   // her 2026-12-02: "the green one can be closer to the middle of the red thing. It doesn't need to be so close to the edge" (was 355)           // Editor | How I train AI (up into Editor, right of its title)
const hM = seam([XB, Y], [XT, Y], 70, 'knob', -1);           // Editor | To-do list
const hR = seam([XT, Y], [W, Y], 375, 'knob', 1);            // Mobile editing | To-do list (down into To-do list)
const s1 = hL, s2a = tV, s2b = hM, s3a = bV, s3b = hR, s4 = hR;   // (names the self-check below walks)

// colours stay with their place; bh = the Bauhaus look's colour (her brand palette) and motif for that place
const PIECES = [
  { id: 'editor', bl: '#8fb2f2', blInk: '#1f3a6b', name: 'Editor', c: '#E4513A', bh: '#3a62ab', segs: [corner([0, R], [R, 0], [0, 0]), L([R, 0], [XT, 0]), ...tV, ...rev(hM), ...rev(hL), L([0, Y], [0, R])], box: [0, 0, XT, Y], img: 'editor-tool.jpg?v=3',
    motif: `<circle cx="350" cy="20" r="120" fill="#fff" fill-opacity=".12"/>` },
  { id: 'phone', bl: '#2d4c85', blInk: '#c9d8f5', name: 'Mobile editing', c: '#F2B42A', bh: '#c98a12', ink: '#161a24', bhInk: '#161a24', segs: [L([XT, 0], [W - R, 0]), corner([W - R, 0], [W, R], [W, 0]), L([W, R], [W, Y]), ...rev(hR), ...rev(tV)], box: [XT, 0, W, Y], img: 'puzzle/thumb-phone.jpg',
    motif: `<circle cx="${XB - 20}" cy="0" r="110" fill="#161a24" fill-opacity=".09"/>` },
  { id: 'train', bl: '#3a62ab', blInk: '#e3e8ec', name: 'How I train AI', c: '#1C9A5E', bh: '#161a24', segs: [...hL, ...bV, L([XB, H], [R, H]), corner([R, H], [0, H - R], [0, H]), L([0, H - R], [0, Y])], box: [0, Y, XB, H], img: 'puzzle/thumb-train.jpg',
    motif: `<path d="M${W} 0V150A150 150 0 0 1 ${W - 150} 0Z" fill="#fff" fill-opacity=".1"/>` },
  { id: 'todo', bl: '#e3e8ec', blInk: '#4f5866', name: 'To-do list', c: '#2D5BD2', bh: '#e3e8ec', bhInk: '#161a24', segs: [...hM, ...hR, L([W, Y], [W, H - R]), corner([W, H - R], [W - R, H], [W, H]), L([W - R, H], [XB, H]), ...rev(bV)], box: [XB, Y, W, H], img: 'puzzle/thumb-todo.jpg',
    motif: [0, 1, 2].map(k => `<rect x="${W - 150 + k * 40}" y="${Y + 34}" width="22" height="120" rx="11" fill="#3a62ab" fill-opacity=".16"/>`).join('') },
];

const f = n => +n.toFixed(1);
const open = segs => 'M' + f(segs[0][0][0]) + ' ' + f(segs[0][0][1]) + segs.map(([, b, c, d]) => `C${f(b[0])} ${f(b[1])} ${f(c[0])} ${f(c[1])} ${f(d[0])} ${f(d[1])}`).join('');
const toPath = segs => open(segs) + 'Z';
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), ch = [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)); return '#' + ch.map(v => v.toString(16).padStart(2, '0')).join(''); };
const bbox = segs => { const xs = segs.flat().map(p => p[0]), ys = segs.flat().map(p => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };

// the clay look: the outline wobbles a little (hand-pressed), then a soft top-left light rounds every edge like a pressed slab of plasticine
const CLAY = `<filter id="pz2-clay" x="-6%" y="-6%" width="112%" height="112%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".013" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="9" xChannelSelector="R" yChannelSelector="G" result="w"/><feGaussianBlur in="w" stdDeviation="10" result="b"/><feDiffuseLighting in="b" surfaceScale="7" diffuseConstant="1.3" lighting-color="#fff" result="d"><feDistantLight azimuth="225" elevation="50"/></feDiffuseLighting><feComposite in="d" in2="w" operator="in" result="di"/><feBlend in="w" in2="di" mode="multiply" result="sh"/><feSpecularLighting in="b" surfaceScale="7" specularConstant=".5" specularExponent="12" lighting-color="#fff" result="s"><feDistantLight azimuth="225" elevation="46"/></feSpecularLighting><feComposite in="s" in2="w" operator="in" result="si"/><feComposite in="si" in2="sh" operator="arithmetic" k2=".28" k3="1"/></filter>`;

const ext = (A, B, k) => { const d = Math.hypot(B[0] - A[0], B[1] - A[1]); return [B[0] + (B[0] - A[0]) / d * k, B[1] + (B[1] - A[1]) / d * k]; };
const runOut = (segs, atStart, atEnd) => { const out = segs.slice(); if (atStart) out.unshift(L(ext(segs[0][1], segs[0][0], 14), segs[0][0])); if (atEnd) { const z = segs[segs.length - 1]; out.push(L(z[3], ext(z[2], z[3], 14))); } return out; };
// [seam, starts on the outer edge, ends on the outer edge]
const CUTS = [[tV, true, false], [bV, false, true], [hL, true, false], [hM, false, false], [hR, false, true]].map(([sm, a, b]) => open(runOut(sm, a, b)));

// THE COMPONENT, NOT THE SCREENSHOT (her 2026-12-02: "We just show like the tokens or like the components ... flashier and quieter ... you
// don't need all the background of the demo"): each tool's one telling piece, drawn in her UI (ink pills, white cards, accent #3a62ab), 320x200
const INK = '#161a24', ACC = '#3a62ab', MUT = '#c8d0d8', SUB = '#5b6472';
const THUMB = `<path d="M-6 6.8v-7.5l3.4-5.5c.6-1 2.2-.6 2.2.6v3.4h3.2c1.2 0 2.1 1.1 1.8 2.3l-1.2 4.8c-.2.9-1 1.5-1.9 1.5H-6z"/>`;
// four equal slots on the toggle (her "lined up weirdly"): pill 24..296, slots 65 wide, centres 62.5 / 127.5 / 192.5 / 257.5
const SLOT = [62.5, 127.5, 192.5, 257.5];
const VIG = {
  // one action each, looping only while hovered (her "a small little advertisement flash of what would happen in that demo")
  editor: `<rect x="14" y="38" width="190" height="124" rx="14" fill="#fff"/><g class="va-grow"><text x="34" y="86" font-size="21" font-weight="600" fill="${INK}">Hi, I'm Madhu</text>
    <rect x="27" y="63" width="152" height="32" rx="4" fill="none" stroke="${ACC}" stroke-width="1.4" stroke-dasharray="4 3"/>${[[27, 63], [179, 63], [27, 95], [179, 95]].map(([x, y]) => `<rect x="${x - 3.5}" y="${y - 3.5}" width="7" height="7" rx="1.5" fill="#fff" stroke="${ACC}" stroke-width="1.4"/>`).join('')}</g>
    <rect x="34" y="112" width="132" height="7" rx="3.5" fill="${MUT}"/><rect x="34" y="128" width="132" height="7" rx="3.5" fill="${MUT}"/>
    <rect x="216" y="22" width="92" height="156" rx="14" fill="#fff"/>${[['SIZE', .5], ['WEIGHT', .8], ['SPACING', .35]].map(([l, v], k) => `<text x="230" y="${54 + k * 44}" font-size="8" font-weight="600" letter-spacing="1.2" fill="${SUB}">${l}</text><rect x="230" y="${63 + k * 44}" width="64" height="3" rx="1.5" fill="${MUT}"/><g><rect x="230" y="${63 + k * 44}" width="${64 * v}" height="3" rx="1.5" fill="${ACC}"${k ? '' : ' class="va-fill"'}/><circle cx="${230 + 64 * v}" cy="${64.5 + k * 44}" r="6" fill="#fff" stroke="${ACC}" stroke-width="1.6"${k ? '' : ' class="va-knob"'}/></g>`).join('')}`,
  phone: `<g class="va-pop"><rect x="${SLOT[1] - 48}" y="40" width="96" height="44" rx="22" fill="${INK}"/><path d="M${SLOT[1] - 8} 84l8 8 8-8z" fill="${INK}"/>
    <g fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><g transform="translate(${SLOT[1] - 19} 62)"><circle class="va-up" r="15" fill="#2f6b4f" stroke="none"/>${THUMB}</g><g transform="translate(${SLOT[1] + 19} 62) rotate(180)">${THUMB}</g></g></g>
    <rect x="24" y="112" width="272" height="48" rx="24" fill="${INK}"/><rect class="va-knob2" x="${SLOT[1] - 31}" y="118" width="62" height="36" rx="18" fill="#2f6b4f"/>
    ${['TAP', 'HALO', 'DROPS', 'MIST'].map((t, k) => `<text x="${SLOT[k]}" y="141" font-size="12" font-weight="600" letter-spacing="1.4" fill="${k === 1 ? '#b9f5d2' : '#fff'}" text-anchor="middle"${k ? '' : ' text-decoration="underline"'}>${t}</text>`).join('')}`,
  'video-editor': `<g class="va-zoom"><g fill="none" stroke="${ACC}" stroke-width="2.4" stroke-linecap="round"><path d="M92 58V46a8 8 0 0 1 8-8h12M208 38h12a8 8 0 0 1 8 8v12M228 110v12a8 8 0 0 1-8 8h-12M112 130h-12a8 8 0 0 1-8-8v-12"/></g></g>
    <rect x="114" y="68" width="92" height="32" rx="16" fill="${INK}"/><text x="160" y="88" font-size="10.5" font-weight="700" letter-spacing="1.3" fill="#fff" text-anchor="middle">SHOP NOW</text>
    <circle class="va-ring" cx="194" cy="92" r="11" fill="none" stroke="${ACC}" stroke-width="1.5"/><path class="va-cur" d="M194 92l15 5.8-6.4 2.4-2.4 6.4z" fill="#fff" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>
    <rect x="40" y="164" width="240" height="4" rx="2" fill="${MUT}"/><rect x="118" y="160" width="84" height="12" rx="6" fill="${ACC}" opacity=".9"/>${[70, 118, 202, 250].map(x => `<rect x="${x - 4}" y="162" width="8" height="8" rx="1.5" transform="rotate(45 ${x} 166)" fill="#fff" stroke="${INK}" stroke-width="1.3"/>`).join('')}<rect class="va-head" x="39" y="154" width="2" height="24" rx="1" fill="${INK}"/>`,
  train: `<rect x="60" y="24" width="200" height="152" rx="32" fill="#e7edf8" stroke="${ACC}" stroke-opacity=".35"/><rect class="va-rx" x="76" y="40" width="168" height="120" rx="16" fill="#fff"/>
    <path d="M60 100h16" stroke="${ACC}" stroke-width="1.4"/><rect x="40" y="88" width="28" height="22" rx="11" fill="${ACC}"/><text x="54" y="103" font-size="11" font-weight="600" fill="#fff" text-anchor="middle">16</text>
    <g class="va-eq"><rect x="150" y="128" width="96" height="24" rx="12" fill="${ACC}"/><text x="198" y="144" font-size="11" font-weight="600" fill="#fff" text-anchor="middle">32 − 16 = 16</text></g>`,
  todo: `<rect x="40" y="18" width="240" height="164" rx="16" fill="#fff"/><text x="60" y="50" font-size="15" font-weight="600" fill="${INK}">To-do</text>
    ${[0, 1, 2].map(k => { const cy = 77.5 + k * 34; return `<rect x="60" y="${cy - 7.5}" width="15" height="15" rx="4" ${k < 2 ? `fill="${ACC}"` : `class="va-box" fill="none" stroke="${SUB}" stroke-width="1.4"`}/><path${k < 2 ? '' : ' class="va-tick"'} d="M64 ${cy}l2.6 2.6 4.4-5" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="11" stroke-dashoffset="${k < 2 ? 0 : 11}"/><rect x="86" y="${cy - 3.5}" width="110" height="7" rx="3.5" fill="${k < 2 ? MUT : '#aab3bf'}"${k < 2 ? '' : ' class="va-bar"'}/>`; }).join('')}
    <rect x="212" y="${145.5 - 11}" width="48" height="22" rx="11" fill="${INK}"/><text x="236" y="149" font-size="9" font-weight="700" letter-spacing="1.2" fill="#fff" text-anchor="middle">OPEN</text>`,
};
const VW = 320, VH = 200;
const vig = (id, x, y, w) => `<g class="pz2-v" transform="translate(${f(x)} ${f(y)}) scale(${(w / VW).toFixed(4)})">${VIG[id]}</g>`;
// the hover picture: one card, inset from the piece's body box, the picture's own shape (never cropped), rounded, on white
// her icons (2026-12-02): Editor = the tweakers' sliders; Mobile editing = the toggle + thumbs-up vote; Video editor = the camera's viewfinder easing in on a click;
// How I train AI = a brain (it's about thinking); To-do list = a checklist
const ICON = {"editor": "<path d=\"M3.5 6.5h8.2M16.3 6.5h4.2M3.5 12h2.7M10.8 12h9.7M3.5 17.5h10.2M18.3 17.5h2.2\"/><circle cx=\"14\" cy=\"6.5\" r=\"2.3\"/><circle cx=\"8.5\" cy=\"12\" r=\"2.3\"/><circle cx=\"16\" cy=\"17.5\" r=\"2.3\"/>", "phone": "<rect x=\"1.75\" y=\"8.5\" width=\"11\" height=\"7\" rx=\"3.5\"/><circle cx=\"9.25\" cy=\"12\" r=\"2.1\"/><g transform=\"translate(0 -.9)\"><rect x=\"15.25\" y=\"10.75\" width=\"2\" height=\"5.5\" rx=\".6\"/><path d=\"M17.25 16.25h3.4a1.15 1.15 0 0 0 1.13-.93l.6-3.05a1.05 1.05 0 0 0-1.03-1.27h-2.05l.38-2.05a1.05 1.05 0 0 0-1.9-.78l-.53 2.35\"/></g>", "video-editor": "<path d=\"M3.5 8.2V5.8a2.3 2.3 0 0 1 2.3-2.3h2.4M15.8 3.5h2.4a2.3 2.3 0 0 1 2.3 2.3v2.4M20.5 15.8v2.4a2.3 2.3 0 0 1-2.3 2.3h-2.4M8.2 20.5H5.8a2.3 2.3 0 0 1-2.3-2.3v-2.4\"/><path d=\"M10.2 9.2l5.6 2.2-2.45.95-.95 2.45z\"/><path d=\"M8.3 8.3l-.9-.9M10.2 7.6V6.5M7.6 10.2H6.5\"/>", "train": "<path d=\"M11.4 5.1a2.6 2.6 0 0 0-4.4 1 2.8 2.8 0 0 0-2.3 4.2 2.9 2.9 0 0 0 .9 4.6 2.7 2.7 0 0 0 4.3 2.7c.6.5 1.5.3 1.5-.6V5.1z\"/><path d=\"M12.6 5.1a2.6 2.6 0 0 1 4.4 1 2.8 2.8 0 0 1 2.3 4.2 2.9 2.9 0 0 1-.9 4.6 2.7 2.7 0 0 1-4.3 2.7c-.6.5-1.5.3-1.5-.6V5.1z\"/><path d=\"M8 9.6c1 .1 1.8.7 2.2 1.6M7.4 14.2c.9-.3 1.9-.1 2.6.6M16 9.6c-1 .1-1.8.7-2.2 1.6M16.6 14.2c-.9-.3-1.9-.1-2.6.6\"/>", "todo": "<rect x=\"3.5\" y=\"3.5\" width=\"4\" height=\"4\" rx=\"1\"/><path d=\"M4.6 5.55l.8.8 1.25-1.45\"/><path d=\"M10.5 5.5h10\"/><rect x=\"3.5\" y=\"10\" width=\"4\" height=\"4\" rx=\"1\"/><path d=\"M4.6 12.05l.8.8 1.25-1.45\"/><path d=\"M10.5 12h10\"/><rect x=\"3.5\" y=\"16.5\" width=\"4\" height=\"4\" rx=\"1\"/><path d=\"M10.5 18.5h10\"/>"};   // redrawn finer (her 2026-12-02: "could be crafted more delicately"): 1.25 lines, knobs that break their tracks, a quiet click burst on the cursor, folds in the brain
const IMG = { 'editor-tool.jpg?v=3': 1440 / 1080, 'puzzle/thumb-phone.jpg': 1, 'puzzle/thumb-train.jpg': 900 / 761, 'zoom-demo-click.jpg': 1200 / 900, 'puzzle/thumb-todo.jpg': 900 / 486 };
let TP = '';
function card(p, i) {
  const [x0, y0, x1, y1] = p.box, pad = 30, bw = x1 - x0 - 2 * pad, bh = y1 - y0 - 2 * pad;
  let w = bw, h = bw * VH / VW; if (h > bh) { h = bh; w = bh * VW / VH; }
  return `<g class="pz2-card" data-tool="${p.id}">${vig(p.id, x0 + (x1 - x0 - w) / 2, y0 + (y1 - y0 - h) / 2, w)}</g>`;
}
// WHOLE hover (her 2026-12-02 "i wish there was a better way to showcase the thumbnails"): the whole puzzle turns into the tool's picture, as big
// as the puzzle allows, on a light tint of that tool's colour; the cuts still run across it, so it reads as a jigsaw of the screenshot
function whole(p) {   // her: "I hover over it and I don't know what I just hovered over" → the tool's icon and name lead, the component sits below
  const top = 112, pad = 40; let h = H - top - pad, w = h * VW / VH; if (w > W - 2 * pad) { w = W - 2 * pad; h = w * VH / VW; }
  const ink = p.ink || shade(p.c, -.45);
  return `<g class="pz2-w" data-tool="${p.id}"><rect width="${W}" height="${H}" fill="${shade(p.c, .86)}"/>`
    + `<svg x="40" y="38" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="${ink}" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round">${ICON[p.id]}</svg>`
    + `<text class="pz2-wt" x="92" y="72" font-size="38" font-weight="600" letter-spacing="-1.2" fill="${ink}">${p.name}</text>`
    + `${vig(p.id, (W - w) / 2, top + (H - top - pad - h) / 2, w)}</g>`;
}
function html(T = '') {
  TP = T;
  const cx = W / 2, cy = H / 2;
  const defs = PIECES.map((p, i) => `<linearGradient id="pzf${i}"><stop offset="0" stop-color="${p.c}"/></linearGradient><linearGradient id="pzb${i}"><stop offset="0" stop-color="${p.bl}"/></linearGradient><clipPath id="pzc${i}"><path d="${toPath(p.segs)}"/></clipPath>`).join('');
  const pieces = PIECES.map((p, i) => {
    const d = toPath(p.segs), edge = shade(p.c, -.32), [x0, y0, x1, y1] = bbox(p.segs);
    // the card's thickness: the outline swept straight down DEPTH px, one 1px step at a time, so every curve keeps a continuous wall
    const wall = Array.from({ length: DEPTH }, (_, k) => `<path d="${d}" transform="translate(0 ${DEPTH - k})" fill="${edge}"/>`).join('');
    // where it flies in from as the band arrives: out from the puzzle's centre, a little turned
    const mx = (x0 + x1) / 2 - cx, my = (y0 + y1) / 2 - cy, m = Math.hypot(mx, my) || 1;
    const fly = `--dx:${f(mx / m * 70)}px;--dy:${f(my / m * 70)}px;--rot:${[-7, 6, -4, 8, -6][i]}deg;--dl:${i * 70}ms`;
    return `<g class="pz2-p" data-tool="${p.id}" style="${fly}" mask="url(#pz2-cuts)"><g class="pz2-wall" clip-path="url(#pz2-bottom)" style="--blw:${shade(p.bl, -.32)}">${wall}</g>`
      + `<path class="pz2-face" d="${d}" fill="url(#pzf${i})" style="--bh:${p.bh};--blf:url(#pzb${i})"/><path class="pz2-tint" d="${d}" style="--tint:${shade(p.c, .84)};--bhtint:${shade(p.bh, .84)}"/><g class="pz2-m" clip-path="url(#pzc${i})">${p.motif}</g><path class="pz2-sheen" d="${d}" fill="url(#pz2-sheen)"/></g>`;
  }).join('');
  const labels = PIECES.map((p, i) => { const [x0, y0, x1, y1] = p.box, mx = (x0 + x1) / 2 - cx, my = (y0 + y1) / 2 - cy, m = Math.hypot(mx, my) || 1;
    return `<button type="button" class="pz2-l" data-tool="${p.id}" style="left:${f(x0 / W * 100)}%;top:${f(y0 / (H + DEPTH) * 100)}%;width:${f((x1 - x0) / W * 100)}%;height:${f((y1 - y0) / (H + DEPTH) * 100)}%;--ink:${p.ink || '#fff'};--bhink:${p.bhInk || p.ink || '#fff'};--blink:${p.blInk || '#fff'};--lo:${shade(p.c, -.34)};--hi:${shade(p.c, .32)};--dx:${f(mx / m * 70)}px;--dy:${f(my / m * 70)}px;--rot:${[-7, 6, -4, 8, -6][i]}deg;--dl:${i * 70}ms"><svg class="pz2-n" viewBox="0 0 24 24" aria-hidden="true">${ICON[p.id]}</svg><span class="pz2-t">${p.name}</span></button>`; }).join('');
  return `<div class="pz2"><div class="pz2-in"><svg viewBox="0 0 ${W} ${H + DEPTH}" aria-hidden="true" focusable="false"><defs>${defs}${CLAY}<clipPath id="pz2-outer"><rect x="0" y="0" width="${W}" height="${H}" rx="${R}"/></clipPath><clipPath id="pz2-bottom"><rect x="-10" y="${H - R}" width="${W + 20}" height="${R + DEPTH + 10}"/></clipPath><mask id="pz2-cuts" class="pz2-mk" maskUnits="userSpaceOnUse" x="-40" y="-40" width="${W + 80}" height="${H + 80}"><rect x="-40" y="-40" width="${W + 80}" height="${H + 80}" fill="#fff"/>${CUTS.map(c => `<path d="${c}"/>`).join('')}</mask><linearGradient id="pz2-sheen" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${W}" y2="${H}"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".30" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".15"/><stop offset=".7" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>${pieces}<g class="pz2-whole" clip-path="url(#pz2-outer)">${PIECES.map(p => whole(p)).join('')}</g><g class="pz2-cards">${PIECES.map(card).join('')}</g></svg>${labels}</div></div>`;
}

const EASE = 'cubic-bezier(.2,.9,.25,1)';
const css = `
/* E · THE PUZZLE (tools/puzzle-card.js) */
.pz2{display:none}
.tb[data-lay=puzzle] .tb-row,.tb[data-lay=puzzle] .tb-pzg{display:none!important}
.tb[data-lay=puzzle] .pz2{display:block;margin-top:calc(var(--space)*6)}
/* big and centred: the full width of her content column (the same 1240 frame as her other sections), equal room left and right */
.pz2-in{position:relative;width:100%;max-width:1144px;margin-inline:auto}
.pz2 svg{display:block;width:100%;height:auto;overflow:visible;filter:drop-shadow(0 18px 26px rgba(22,26,36,.13)) drop-shadow(0 2px 3px rgba(22,26,36,.10))}
html[data-theme=night] .pz2 svg{filter:drop-shadow(0 18px 30px rgba(0,0,0,.5)) drop-shadow(0 2px 3px rgba(0,0,0,.4))}
.pz2-p{cursor:pointer;transform-box:fill-box;transform-origin:center;transition:translate .45s ${EASE},rotate .9s ${EASE},opacity .45s ease}
.pz2-mk path{fill:none;stroke:#000;stroke-width:6;stroke-linejoin:round;stroke-linecap:butt}   /* the cut between pieces is a REAL gap (a mask through face, wall and picture), not a painted line: the page and the shadow show through, and where a cut meets the outer edge it runs 14px past it with a square end, so edges and the thin wall end cleanly (her 2026-12-02: "I really care about the way that endpoints look") */
.pz2-m{display:none;transition:opacity .4s ease}
.pz2-whole{display:none}.pz2-w{opacity:0;transition:opacity .35s ease}
html[data-pzh=whole] .pz2-whole{display:inline}
html[data-pzh=whole] .pz2-w.on{opacity:1}
html[data-pzh=whole] .pz2-card,html[data-pzh=whole] .pz2-sheen{display:none}
html[data-pzh=whole] .pz2-p.on,html[data-pzh=whole] .pz2-l.on{translate:none}
html[data-pzh=whole] .pz2-p.on .pz2-face,html[data-pzh=whole] .pz2-p.on .pz2-tint{opacity:1}html[data-pzh=whole] .pz2-p.on .pz2-tint{opacity:0}
html[data-pzh=whole] .pz2.hov .pz2-l>.pz2-n,html[data-pzh=whole] .pz2.hov .pz2-l>.pz2-t{opacity:0}
.pz2-face{transition:opacity .45s ease}
.pz2-tint{fill:var(--tint);opacity:0;transition:opacity .4s ease}
/* NO STAND-INS (her 2026-12-02: "All of the components you use are not the components that I used and built ... so I don't like any of them"):
   the drawn components and their loops are off; hover = lift + sheen, title and icon stay, until the recordings of HER real components land */
.pz2-cards,.pz2-whole{display:none!important}
.pz2 .pz2-p.on .pz2-face{opacity:1}.pz2 .pz2-p.on .pz2-tint{opacity:0}
.pz2 .pz2-l.on>.pz2-n,.pz2 .pz2-l.on>.pz2-t{opacity:1}
/* the one-action loops: still until hovered, then one telling action on a 3.6s loop */
.pz2-v [class^=va-]{transform-box:fill-box}
:is(.pz2-card,.pz2-w).on .va-knob{animation:va-slide 3.6s cubic-bezier(.45,0,.25,1) infinite}
.va-fill{transform-origin:0% 50%}:is(.pz2-card,.pz2-w).on .va-fill{animation:va-fill 3.6s cubic-bezier(.45,0,.25,1) infinite}
@keyframes va-fill{0%,15%,100%{scale:1 1}45%,70%{scale:1.5 1}}   /* the fill grows from the left end; only the knob travels (her: "the line is moving with it and it's like disconnecting from the left side") */
:is(.pz2-card,.pz2-w).on .va-grow{animation:va-grow 3.6s cubic-bezier(.45,0,.25,1) infinite;transform-origin:0% 50%}
@keyframes va-slide{0%,15%,100%{translate:0 0}45%,70%{translate:16px 0}}
@keyframes va-grow{0%,15%,100%{scale:1}45%,70%{scale:1.1}}
.va-pop{transform-origin:50% 100%}:is(.pz2-card,.pz2-w).on .va-pop{animation:va-pop 3.6s cubic-bezier(.2,.9,.3,1.3) infinite}
@keyframes va-pop{0%,8%{scale:.2;opacity:0}20%,62%{scale:1;opacity:1}72%,100%{scale:.2;opacity:0}}
.va-up{opacity:0}:is(.pz2-card,.pz2-w).on .va-up{animation:va-up 3.6s ease infinite}@keyframes va-up{0%,32%{opacity:0}40%,62%{opacity:1}70%,100%{opacity:0}}
:is(.pz2-card,.pz2-w).on .va-knob2{animation:va-knob2 3.6s cubic-bezier(.45,0,.25,1) infinite}@keyframes va-knob2{0%,72%{translate:0 0}84%,94%{translate:65px 0}100%{translate:0 0}}
.va-zoom{transform-origin:50% 50%}:is(.pz2-card,.pz2-w).on .va-zoom{animation:va-zoom 3.6s cubic-bezier(.45,0,.25,1) infinite}@keyframes va-zoom{0%,10%{scale:1.45;opacity:.4}45%,85%{scale:1;opacity:1}100%{scale:1.45;opacity:.4}}
:is(.pz2-card,.pz2-w).on .va-cur{animation:va-cur 3.6s cubic-bezier(.45,0,.25,1) infinite}@keyframes va-cur{0%,10%{translate:60px 50px}40%,100%{translate:0 0}}
.va-ring{transform-origin:50% 50%;opacity:0}:is(.pz2-card,.pz2-w).on .va-ring{animation:va-ring 3.6s ease-out infinite}@keyframes va-ring{0%,42%{scale:.3;opacity:0}46%{opacity:.8}62%,100%{scale:1.6;opacity:0}}
:is(.pz2-card,.pz2-w).on .va-head{animation:va-head 3.6s linear infinite}@keyframes va-head{0%{translate:0 0}100%{translate:240px 0}}
:is(.pz2-card,.pz2-w).on .va-rx{animation:va-rx 3.6s cubic-bezier(.45,0,.25,1) infinite}@keyframes va-rx{0%,15%{rx:30px}45%,85%{rx:16px}100%{rx:30px}}
.va-eq{opacity:0}:is(.pz2-card,.pz2-w).on .va-eq{animation:va-eq 3.6s ease infinite}@keyframes va-eq{0%,45%{opacity:0}55%,85%{opacity:1}100%{opacity:0}}
:is(.pz2-card,.pz2-w).on .va-box{animation:va-box 3.6s ease infinite}@keyframes va-box{0%,30%{fill:transparent;stroke:#5b6472}40%,85%{fill:#3a62ab;stroke:#3a62ab}100%{fill:transparent;stroke:#5b6472}}
:is(.pz2-card,.pz2-w).on .va-tick{animation:va-tick 3.6s ease infinite}@keyframes va-tick{0%,38%{stroke-dashoffset:11}52%,85%{stroke-dashoffset:0}100%{stroke-dashoffset:11}}
:is(.pz2-card,.pz2-w).on .va-bar{animation:va-bar 3.6s ease infinite}@keyframes va-bar{0%,40%{fill:#aab3bf}52%,85%{fill:#c8d0d8}100%{fill:#aab3bf}}
.pz2-wt{font-family:var(--font-display,'Plus Jakarta Sans',system-ui,sans-serif)}
.pz2-v text{font-family:var(--font-display,'Plus Jakarta Sans',system-ui,sans-serif)}.pz2-v>rect[fill='#fff']{filter:drop-shadow(0 6px 14px rgba(22,26,36,.12))}
.pz2-card{opacity:0;pointer-events:none;transition:opacity .4s ease,translate .45s ${EASE}}.pz2-card.on{opacity:1;translate:0 -6px}.pz2-cardbg{fill:#fff;filter:drop-shadow(0 6px 14px rgba(22,26,36,.16))}
.pz2[data-look=bauhaus] .pz2-tint{fill:var(--bhtint)}
/* the sheen: the soft diagonal band, easing after the pointer (her 2026-12-02, after trying a round glow: "I like the line one a little bit better. I don't like the circle thing"); only on the piece under the pointer (her 2026-12-02: "I'd kind of just want the sheen to be on the one that I'm over, not on all of them") */
.pz2-sheen{pointer-events:none;mix-blend-mode:soft-light;opacity:0;transition:opacity .35s ease}
.pz2-p.on .pz2-sheen{opacity:1}
.pz2-p.on{translate:0 -6px}
/* hover: the colour clears and the tool's own picture fills the piece (her 2026-12-02: "the color clears and you can ... see ... the thumbnail, which ... fills up the thing") */
.pz2-p.on .pz2-m,.pz2-p.on .pz2-face{opacity:0}.pz2-p.on .pz2-tint{opacity:1}   /* the face fades out under the tint, so no thin coloured rim is left round the lifted piece */
.pz2-l{all:unset;position:absolute;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;padding:clamp(10px,2.2vw,28px);color:var(--ink);cursor:pointer;transition:translate .45s ${EASE},rotate .9s ${EASE},opacity .45s ease}
.pz2-l>*{transition:opacity .35s ease}.pz2 .pz2-l.on>.pz2-n,.pz2 .pz2-l.on>.pz2-t{opacity:0}
.pz2 .pz2-l .pz2-n{flex:none;display:block;width:clamp(20px,2.1vw,30px);height:clamp(20px,2.1vw,30px);max-width:none;fill:none;stroke:currentColor;stroke-width:1.25;stroke-linecap:round;stroke-linejoin:round;opacity:.9}   /* her 2026-12-02 "Should we put a small icon in each puzzle piece?": a small line icon where the number was */
/* the title, big and STAMPED into the card: a light edge under each letter and a dark one over it, as if pressed into the slab */
.pz2-t{font:600 clamp(16px,3.2vw,46px)/.98 var(--font-display,'Plus Jakarta Sans',system-ui,sans-serif);letter-spacing:-.035em;max-width:9ch;text-wrap:balance;
 text-shadow:0 1px 0 color-mix(in srgb,var(--hi) 75%,transparent),0 -1px 0 color-mix(in srgb,var(--lo) 55%,transparent)}
.pz2-l.on{translate:0 -6px}
.pz2-l:focus-visible{outline:2px solid currentColor;outline-offset:-8px;border-radius:14px}
/* ARRIVAL (her 2026-12-02: "there used to be an animation of when I scrolled down to the AI tools, all of the puzzle pieces like came together. That was kind of cute"):
   the pieces start a little apart and turned, then glide together one after another; again each time the band comes back on screen */
.pz2:not(.met) .pz2-p,.pz2:not(.met) .pz2-l{translate:var(--dx) var(--dy);rotate:var(--rot);opacity:0}
.pz2.met .pz2-p,.pz2.met .pz2-l{transition-delay:var(--dl),var(--dl),var(--dl),0s}
.pz2.met .pz2-p.on,.pz2.met .pz2-l.on{transition-delay:0s}
.pz2-l{transform-origin:center}

/* LOOK · BLUES (her 2026-12-02: "What if the puzzle pieces were like blues ... go along with my design system rather than the colorful colors,
   although I love the colorful colors"): E's card, sheen, titles and icons in her blues, deep and light alternating so every piece reads on its own:
   accent-press #2d4c85 · moon #8fb2f2 · accent #3a62ab · her slate grey #4f5866 · her mist grey #e3e8ec (white or ink words, each above 4.5:1;
   her 2026-12-02: "the white does not read very clearly on that baby blue ... choose a gray and stuff") */
.pz2[data-look=blue] .pz2-face{fill:var(--blf)}
.pz2[data-look=blue] .pz2-wall path{fill:var(--blw)}
.pz2[data-look=blue] .pz2-l{color:var(--blink)}
.pz2[data-look=blue] .pz2-t{text-shadow:0 1px 0 rgba(255,255,255,.2),0 -1px 0 rgba(0,0,0,.16)}
/* LOOK · BAUHAUS (her 2026-12-02: "I want the puzzle pieces to almost feel like Bauhaus chic", then "still feel like it's using my brand color
   stuff ... The cool shapes are interesting, but they're also, like, hard to see ... I get the idea of ... rhythm and pattern"): her own colours
   (accent blue #3a62ab, sun #c98a12, ink #161a24, raspberry #b8336a, mist #e3e8ec), flat; one quiet tone-on-tone shape per piece, always in its
   top-right corner (the rhythm), never behind the words; lowercase titles in heavy geometric type */
.pz2[data-look=bauhaus] .pz2-face{fill:var(--bh)}
.pz2[data-look=bauhaus] .pz2-m{display:inline}
.pz2[data-look=bauhaus] .pz2-wall,.pz2[data-look=bauhaus] .pz2-sheen{display:none}
.pz2[data-look=bauhaus] svg{filter:drop-shadow(0 10px 20px rgba(22,26,36,.10))}
.pz2[data-look=bauhaus] .pz2-l{color:var(--bhink)}
.pz2[data-look=bauhaus] .pz2-t{font-weight:700;text-transform:lowercase;letter-spacing:-.045em;text-shadow:none}

/* LOOK · CLAY (her 2026-12-02: "a version where the puzzle pieces look like claymation clay type"): each piece pressed from plasticine, soft wobbly
   edges and rounded, matte shading from the top-left light; no sheen (clay doesn't shine) */
.pz2[data-look=clay] .pz2-face{filter:url(#pz2-clay)}
.pz2[data-look=clay] .pz2-wall,.pz2[data-look=clay] .pz2-sheen{display:none}
.pz2[data-look=clay] .pz2-mk path{stroke-width:10}
.pz2[data-look=clay] svg{filter:drop-shadow(0 16px 22px rgba(22,26,36,.16)) drop-shadow(0 3px 4px rgba(22,26,36,.12))}
.pz2[data-look=clay] .pz2-t{font-weight:700;text-shadow:0 2px 0 color-mix(in srgb,var(--lo) 45%,transparent)}
`;

// the sheen drifts with the pointer (a light passing over a card); hovering a piece or its label lifts that piece and shows its picture; a click
// opens its demo; the pieces come together each time the band scrolls into view
const js = `<script>(function(){var b=document.getElementById('ai-tools-band'),w=b&&b.querySelector('.pz2');if(!w)return;var g=w.querySelector('#pz2-sheen'),svg=w.querySelector('svg');
var cur=null;function lift(id){if(id===cur)return;cur=id;w.classList.toggle('hov',!!id);w.querySelectorAll('.pz2-p,.pz2-l,.pz2-card,.pz2-w').forEach(function(e){e.classList.toggle('on',e.dataset.tool===id)})}
function open(id){var o=b.querySelector('.tb-tool[data-tool="'+id+'"] .tb-open');if(o)o.click()}
var gx=500,gy=280,tx=500,ty=280,raf=0;function ease(){gx+=(tx-gx)*.16;gy+=(ty-gy)*.16;g.setAttribute('gradientTransform','translate('+((gx-500)*.52).toFixed(1)+' '+((gy-282)*.53).toFixed(1)+')');raf=(Math.abs(tx-gx)>.5||Math.abs(ty-gy)>.5)?requestAnimationFrame(ease):0}
w.addEventListener('pointermove',function(e){var r=svg.getBoundingClientRect();tx=(e.clientX-r.left)/r.width*1000;ty=(e.clientY-r.top)/r.height*565;if(!raf)raf=requestAnimationFrame(ease);
 if(e.pointerType==='touch')return;var t=e.target.closest('[data-tool]');if(t)lift(t.dataset.tool)});
w.addEventListener('pointerleave',function(){lift(null)});
w.addEventListener('click',function(e){var t=e.target.closest('[data-tool]');if(t)open(t.dataset.tool)});
w.querySelectorAll('.pz2-l').forEach(function(l){l.addEventListener('focus',function(){lift(l.dataset.tool)});l.addEventListener('blur',function(){lift(null)})});
var LOOK={e:'',f:'bauhaus',g:'clay',i:'blue',h:'three'};function look(){var o=document.documentElement.dataset.orb||'';if(o in LOOK)w.dataset.look=LOOK[o]}look();new MutationObserver(look).observe(document.documentElement,{attributes:true,attributeFilter:['data-orb']});
if('IntersectionObserver' in window)new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting&&e.intersectionRatio>.3)w.classList.add('met');else if(!e.isIntersecting)w.classList.remove('met')})},{threshold:[0,.3]}).observe(w);else w.classList.add('met');})();</script>`;

module.exports = { html, css, js, PIECES, ICON, W, H, R, card, shade };   // PIECES/ICON/card/shade: the H look (tools/puzzle-three.js) builds its 3D pieces from the same outlines

if (require.main === module) {   // self-check: every inner seam is shared exactly (forward in one piece, backward in its neighbour)
  const key = s => s.map(p => p.map(f).join(',')).join(';');
  const all = PIECES.flatMap(p => p.segs.map(key)), revs = PIECES.flatMap(p => p.segs.map(s => key([s[3], s[2], s[1], s[0]])));
  const inner = [s1, s2a, s2b, s3a, s3b, s4].flat().map(key);
  inner.forEach(k => { if (!all.includes(k) || !revs.includes(k)) throw new Error('seam not shared: ' + k); });
  // the title's own footprint at full size (46px = 40 units; 9ch lines; 25 units of padding), and the number's corner
  const lines = t => t.split(' ').reduce((ls, w) => { const l = ls[ls.length - 1]; if (l && (l + ' ' + w).length <= 9) ls[ls.length - 1] = l + ' ' + w; else ls.push(w); return ls; }, []);
  const zones = PIECES.flatMap(p => { const [x0, y0, x1, y1] = p.box, ls = lines(p.name); return [[p.id, x0, y1 - ls.length * 40 - 31, x0 + Math.max(...ls.map(l => l.length)) * 22.4 + 31, y1], [p.id, x0, y0, x0 + 90, y0 + 50]]; });
  PIECES.forEach(q => { const [a0, b0, a1, b1] = bbox(q.segs); zones.forEach(([id, zx0, zy0, zx1, zy1]) => { if (id === q.id) return;
    // a knob of q reaching into another piece's zone: q's outline points that fall inside the zone
    const hits = q.segs.flat().filter(([x, y]) => x > zx0 + 2 && x < zx1 - 2 && y > zy0 + 2 && y < zy1 - 2);
    if (hits.length) throw new Error(q.id + ' reaches into ' + id + "'s title/number zone"); }); });
  console.log('puzzle ok:', PIECES.length, 'pieces,', inner.length, 'shared seam segments');
}
