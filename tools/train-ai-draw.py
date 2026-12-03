# -*- coding: utf-8 -*-
"""Draws the How I train AI before/afters into index.html (between <!--draw:NAME--> markers). Run: python3 tools/train-ai-draw.py
Her "reason the design" pass (2026-12-01): ONE meaning per style, used the same way in every drawing:
  dim()    a distance = straight line with ticks at both ends (Figma's spacing look)
  radius() a radius  = dot at the curve's centre + 45° line out to the curve (her rule: "Outer radius is a diagonal line")
  pill()   an annotation = filled pill, so it never reads as the UI's own text
  band()   THE PROBLEM, shaded: the space that is wrong (or right) as a filled shape, so the eye sees it before reading a number
One annotation colour for both pictures (her 2026-12-01: the Before / After labels already say which is which; red vs blue said it twice).
Each Before carries ONE plain-words pill naming the problem; its After says the fix in the same words.
Labels sit right beside what they name (no long leader lines)."""
import math, pathlib, re

P = pathlib.Path(__file__).resolve().parent.parent / 'train-ai' / 'index.html'

def pill(x, y, text, k, anchor='start'):
    """a label pill; (x, y) = its left-middle (start), centre (middle) or right-middle (end)"""
    w = round(len(text) * 6.6 + 14)
    x0 = x if anchor == 'start' else x - w / 2 if anchor == 'middle' else x - w
    return (f'<g class="pl k-{k} a-{anchor}"><rect x="{x0:.1f}" y="{y - 10:.1f}" width="{w}" height="20" rx="10"/>'
            f'<text x="{x0 + w / 2:.1f}" y="{y + 4:.1f}" text-anchor="middle">{text}</text></g>')

def dim(x1, y1, x2, y2, k, tick=6, start=True):
    """start=False: no tick at the first end (it ends on a dot: a tick through a dot reads as a slashed circle)"""
    dx, dy = x2 - x1, y2 - y1; L = math.hypot(dx, dy); nx, ny = -dy / L * tick, dx / L * tick
    return (f'<path class="dm k-{k}" d="M{x1:.1f} {y1:.1f}L{x2:.1f} {y2:.1f}'
            + (f'M{x1 - nx:.1f} {y1 - ny:.1f}L{x1 + nx:.1f} {y1 + ny:.1f}' if start else '') + f'M{x2 - nx:.1f} {y2 - ny:.1f}L{x2 + nx:.1f} {y2 + ny:.1f}"/>')

def radius(cx, cy, r, k, ox=0, oy=0, ang=45):
    """centre dot + line out to the curve toward the top-left, ang degrees up from the leftward horizontal (45 by default);
    (ox, oy) shifts it sideways when two would overlap"""
    dx, dy = r * math.cos(math.radians(ang)), r * math.sin(math.radians(ang))
    return (f'<path class="rd k-{k}" d="M{cx + ox:.1f} {cy + oy:.1f}L{cx - dx + ox:.1f} {cy - dy + oy:.1f}"/>'
            f'<circle class="cd k-{k}" cx="{cx + ox:.1f}" cy="{cy + oy:.1f}" r="4.5"/>')

def band(d):
    return f'<path class="bd" fill-rule="evenodd" d="{d}"/>'

def svg(label, body):
    return f'<svg viewBox="0 0 400 300" role="img" aria-label="{label}">{body}</svg>'

D = {}

# LAYOUT (her 2026-12-02: "things are overlapping ... they don't have enough spacing around items ... not placed in a nice aesthetic way"):
# every number sits CENTRED ON ITS OWN MEASURE LINE (the line runs under it, both ends and every dot stay clear), the way an architect
# dimensions a drawing; statement pills sit in open space, centred in it. One rule instead of placing each label by eye.
# 1 · CORNERS (her 2026-12-02: "why the second 16? ... I don't know how you got that number"): the picture's radius equalled the gap, so
# "32 = 16 + 16" read as made up. Now distinct numbers and the real order of reasoning: the card corner (28) and the gap (16) are GIVEN; the
# picture corner is WORKED OUT, 28 - 16 = 12. Drawn 3.75x. One 45-degree line from the shared centre: 12 to the picture, 16 more to the card.
K = 5; RO, G = 28, 16; RI = RO - G   # 5x (was 3.75): the 12 needs a line long enough to sit on with both ends clear
ro, g, ri = RO * K, G * K, RI * K
# 2026-12-02 polish: the card starts 12 lower (T 52, was 40) so the statement pill has the same room above it as below it (it sat 7 from the card)
L, T = 40, 52
OUT = f'M{L} 330V{T + ro:g}A{ro:g} {ro:g} 0 0 1 {L + ro:g} {T}H430V330Z'
card = f'<path d="{OUT}" class="o"/>'
s2 = 1 / math.sqrt(2)
cx, cy = L + ro, T + ro                                 # outer centre; the After picture shares it (L + g + ri = cx)
o_x, o_y = cx - ro * s2, cy - ro * s2                   # outer curve on the diagonal
IN_B = f'M{L + g:g} 330V{T + g + ro:g}A{ro:g} {ro:g} 0 0 1 {L + g + ro:g} {T + g:g}H430V330Z'     # Before: picture corner = card corner
b_x, b_y = L + g + ro - ro * s2, T + g + ro - ro * s2
RA = 15   # the angle both Before radii are drawn at
D['corners-before'] = svg(
    f'Before, zoomed into one corner: the card corner is {RO} and the picture corner is also {RO}, drawn as two equal radii. '
    f'The gap is {G} along the edges and {round(G * math.sqrt(2))} across the corner.',
    card + f'<path d="{IN_B}" class="i"/>' + band(OUT + IN_B)
    + pill(200, 26, 'the gap grows at the corner', 'bad', 'middle')
    + dim(330, T, 330, T + g, 'bad') + pill(330, T + g / 2, f'gap {G}', 'bad', 'middle')
    + dim(o_x, o_y, b_x, b_y, 'bad') + pill((o_x + b_x) / 2, (o_y + b_y) / 2, f'gap {round(G * math.sqrt(2))}', 'bad', 'middle')
    # her 2026-12-02: "It is not clear that these are the same corner radii": both radii drawn the same way (centre dot + line out to its
    # curve), parallel and the same length, each labelled 28, so the eye sees one radius used twice. 15 degrees, not the usual 45: the 45-degree
    # diagonal is where the gap (23) is measured; at 15 both stay clear of it.
    + radius(cx, cy, ro, 'ctx', ang=RA) + pill(cx - ro * math.cos(math.radians(RA)) / 2, cy - ro * math.sin(math.radians(RA)) / 2, f'outer {RO}', 'ctx', 'middle')
    + radius(cx + g, cy + g, ro, 'ctx', ang=RA) + pill(cx + g - ro * math.cos(math.radians(RA)) / 2, cy + g - ro * math.sin(math.radians(RA)) / 2, f'inner {RO}', 'ctx', 'middle')
)
RA2 = 80   # the angle of the After's card radius (the 45-degree line carries 12 + 16)
IN_A = f'M{L + g:g} 330V{cy:g}A{ri:g} {ri:g} 0 0 1 {cx:g} {T + g:g}H430V330Z'
i_x, i_y = cx - ri * s2, cy - ri * s2
D['corners-after'] = svg(
    f'After, zoomed into one corner: start from the card corner, {RO}, and the gap, {G}. The picture corner is {RO} minus {G}, {RI}. '
    f'From the shared centre: {RI} to the picture, {G} more to the card. The gap is {G} across the corner too.',
    card + f'<path d="{IN_A}" class="i"/>' + band(OUT + IN_A)
    + radius(cx, cy, ro, 'ctx', ang=RA2)   # drawn first: every label sits on top of it
    + pill(cx - ro * math.cos(math.radians(RA2)) * .7, cy - ro * math.sin(math.radians(RA2)) * .7, f'outer {RO}', 'ctx', 'middle')   # 70% out: in the band, clear of the 12 and 16
    + pill(200, 26, f'the gap stays {G} all the way round', 'good', 'middle')
    + dim(330, T, 330, T + g, 'good') + pill(330, T + g / 2, f'gap {G}', 'good', 'middle')
    + f'<circle class="cd k-ctx" cx="{cx:g}" cy="{cy:g}" r="4.5"/>'
    + dim(cx, cy, i_x, i_y, 'ctx', start=False) + pill((cx + i_x) / 2, (cy + i_y) / 2, f'inner {RI}', 'ctx', 'middle')
    + dim(i_x, i_y, o_x, o_y, 'good') + pill((i_x + o_x) / 2, (i_y + o_y) / 2, f'gap {G}', 'good', 'middle')
    # her 2026-12-02 (twice): "I still don't get how you got 28 ... I don't know what the corner radii we started with in the outside was":
    # every number is NAMED (outer / inner / gap) so the outside corner's 28 reads as the starting value, in both pictures.
    # her 2026-12-02: "how did you get 12. All you start with is the original outside radius value and the spacing. Idk where 28 came from":
    # the two GIVENS are now both on the picture: the card's own radius (28, its own radius mark from the shared centre, at 70 degrees so it
    # clears the 45-degree line) and the gap (16); the picture's radius is the one worked out, and the sum says it in words
    + pill(250, 262, f'outer {RO} − gap {G} = inner {RI}', 'ctx', 'middle')
)

# 3 · ICONS (reason-the-design pass 2026-12-01: "First image has too much on it and second is too plain. Highlight what we're comparing").
# ONE idea: where the optical centre (dot) sits against the circle's centre line. So both pictures carry the SAME marks; the comparison
# (dot + centre line + the gap between them) is the only accent; how the dot is found (medians) and the bounding box are faint support;
# one label each.
# her 2026-12-01: "Optical centering doesn't need that smudge stuff on the before. Just the general centering ... On the center line isn't the
# point of the after": Before = plain bounding-box centring (box + centre line only, no shading, no medians); After = the point, it LOOKS
# centred once moved 10 right, so its box now sits 10 off the line.
# her 2026-12-02: "The dot was helpful in both but it needed to be in different places for different reasons": ONE dot per picture, each on
# the centre line, each a different centre. Before: the BOX's centre sits on the line (how code centres it), so the triangle looks left.
# After: the triangle's OPTICAL centre (its centroid, a third of the way in) sits on the line, so it looks centred; the box is now 10 off.
# her 2026-12-02: "I want to know how you calculated the before and how you calculated the after. It's not clear in the illustration": each dot
# now shows how it was found. Before: the box's two diagonals cross at its centre, 30 in from the left (half of 60). After: the triangle's three
# medians (corner to the middle of the opposite side) cross at its optical centre, 20 in (a third of 60). 30 - 20 = the 10 it moves.
def icon(shift, k, bad):
    # 2026-12-02 polish ("clip art", "the number is covering something"): the construction lines are ONE hairline, blue on the grey and pale
    # blue where they cross the ink (was a white halo under a blue line: railway tracks on the triangle); the 10 sits beside its measure,
    # clear of the centre line it starts on, with a short dashed line down to the box it measures; the picture is 312 tall so the
    # statement pill has room under the centre line.
    Z = 1.4                                       # drawn 1.4x so the construction reads on a phone; labels stay in the icon's own units (60 wide)
    W, H = 60 * Z, 80 * Z; cy = 142; Y0, Y1 = cy - H / 2, cy + H / 2
    x0 = 200 - 30 * Z + shift * Z; X1 = x0 + W
    cx = x0 + (30 if bad else 20) * Z            # the dot: box centre (Before) or where the medians meet (After); both land on x = 200
    tri = f'M{x0:.1f} {Y0:.1f}V{Y1:.1f}L{X1:.1f} {cy}Z'
    lines = (f'M{x0:.1f} {Y0:.1f}L{X1:.1f} {Y1:.1f}M{X1:.1f} {Y0:.1f}L{x0:.1f} {Y1:.1f}' if bad else      # the box's diagonals
             f'M{x0:.1f} {Y0:.1f}L{x0 + W / 2:.1f} {cy + H / 4:.1f}M{x0:.1f} {Y1:.1f}L{x0 + W / 2:.1f} {cy - H / 4:.1f}M{X1:.1f} {cy}L{x0:.1f} {cy}')  # medians
    b = (f'<defs><clipPath id="ic-{k}"><path d="{tri}"/></clipPath></defs>'
         f'<g class="lite"><circle cx="200" cy="{cy}" r="{84 * Z * .93:.1f}" class="ring"/>'
         f'<path d="{tri}" class="tri"/>'
         f'<rect x="{x0:.1f}" y="{Y0:.1f}" width="{W:.1f}" height="{H:.1f}" class="bx" style="stroke:var(--mut)"/>'
         f'<path d="M200 {cy - 117}V{cy + 117}" class="cl"/>'
         f'<path d="{lines}" class="cn"/><path d="{lines}" class="cn on-ink" clip-path="url(#ic-{k})"/>'
         f'<circle cx="{cx:.1f}" cy="{cy}" r="5" class="cd k-{k}" style="stroke:var(--card);stroke-width:2"/>')
    if shift:   # how far the box moved: from the centre line to the box's own centre, which a dashed line carries down to the box
        bx, my = 200 + shift * Z, Y0 - 20
        b += (f'<path d="M{bx:.1f} {my + 4:.1f}V{Y0:.1f}" class="bx" style="stroke:var(--mut)"/>'
              + dim(200, my, bx, my, k, 4, start=False) + pill(bx + 7, my, str(shift), k, 'start'))
    return b + '</g>' + pill(200, cy + 142, 'box centre: looks left' if bad else 'optical centre: looks centred', k, 'middle')
def svg312(label, body):
    return f'<svg viewBox="0 0 400 312" role="img" aria-label="{label}">{body}</svg>'
D['icons-before'] = svg312('Before: the box\'s diagonals cross at its centre, 30 of its 60 from the left; that centre sits on the circle\'s centre line and the triangle looks off to the left.', icon(0, 'bad', True))
D['icons-after'] = svg312('After: the triangle\'s medians cross at its optical centre, 20 of 60 from the left; that sits on the centre line, so the triangle moved 10 right and looks centred.', icon(10, 'good', False))

# VISUAL REDUNDANCY (her 2026-12-02: "See this is an example for training ai"): the real slip on this page. Asked how the optical centre was
# found, I answered three ways at once: the medians, a "20 of 60" measure, and a written line. After: the medians alone carry it.
def redund(k, bad):
    Z = 1.4; W, H = 60 * Z, 80 * Z; cy = 140; Y0, Y1 = cy - H / 2, cy + H / 2; x0 = 200 - 20 * Z; X1 = x0 + W
    halo = 'style="fill:none;stroke:var(--card);stroke-width:2.4;stroke-linecap:round;opacity:.9"'
    con = 'style="fill:none;stroke:var(--good);stroke-width:.9;stroke-linecap:round;opacity:.85"'
    med = f'M{x0:.1f} {Y0:.1f}L{x0 + W / 2:.1f} {cy + H / 4:.1f}M{x0:.1f} {Y1:.1f}L{x0 + W / 2:.1f} {cy - H / 4:.1f}M{X1:.1f} {cy}L{x0:.1f} {cy}'
    b = (f'<g class="lite"><circle cx="200" cy="{cy}" r="{84 * Z * .93:.1f}" class="ring"/>'
         f'<path d="M{x0:.1f} {Y0:.1f}V{Y1:.1f}L{X1:.1f} {cy}Z" class="tri"/>'
         f'<path d="{med}" {halo}/><path d="{med}" {con}/>'
         f'<circle cx="200" cy="{cy}" r="5.5" class="cd k-{k}" style="stroke:var(--card);stroke-width:2"/>')
    if bad:   # the same fact twice more: a measure and a written line
        b += dim(x0, Y1 + 12, 200, Y1 + 12, k, 5) + pill(192, Y1 + 30, '20 of 60', k, 'end')
        b += f'<text x="208" y="{Y1 + 35:.1f}" class="ml">a third in = 20</text>'
    return b + '</g>' + pill(200, 282, 'one fact, said three ways' if bad else 'said once', k, 'middle')
D['redund-before'] = svg('Before: the optical centre explained three ways at once: the medians, a 20 of 60 measure, and a written line.', redund('bad', True))
D['redund-after'] = svg('After: only the medians: they already show where the optical centre is.', redund('good', False))

# 4 · SPACING: her form numbers, every gap shaded and measured.
# 2026-12-02 polish (overlap audit: number pills 0-4px apart at 375, "Name" sitting on a shaded gap): every gap now runs INK TO INK (a
# baseline, a capital's top, a field's edge; Plus Jakarta Sans measured in Chrome: capitals .745 of the size, d/l .757), so no shade ever sits
# under a letter. The measures alternate sides of the form (title gap right, form gap left, label gap right, field gap left), the way a
# drafter chains dimensions, so neighbouring numbers are never stacked; each number sits beside its own measure. Drawn 1.25x so a 6 is a
# visible gap. Both pictures start at the same top so the eye compares them row for row.
ASC = {'Your details': .757, 'Name': .745, 'Email': .757}
SP_S, SP_W = 1.25, 184
def form(k, gaps, top=34):
    """gaps = title→caption, caption→first label, label→field, field→next label, all ink to ink, in real px"""
    S = SP_S; tg, cg, lg, fg = (v * S for v in gaps); W = SP_W * S; X = (400 - W) / 2; TS, LS = 22 * S, 14.5 * S
    y = top + ASC['Your details'] * TS                          # title baseline
    b = f'<text x="{X:.1f}" y="{y:.1f}" class="t" style="font-size:{TS:.2f}px;font-weight:600">Your details</text>'
    marks = [(y, y + tg, gaps[0], 'r')]; y += tg
    b += f'<rect x="{X:.1f}" y="{y:.1f}" width="{150 * S:.1f}" height="{9 * S:.1f}" rx="{4 * S:.1f}" class="bar2"/>'; y += 9 * S
    marks.append((y, y + cg, gaps[1], 'l')); y += cg
    for i, name in enumerate(['Name', 'Email']):
        y += ASC[name] * LS                                     # label baseline
        b += f'<text x="{X:.1f}" y="{y:.1f}" class="ml" style="font-size:{LS:.2f}px">{name}</text>'
        if i == 0: marks.append((y, y + lg, gaps[2], 'r'))
        y += lg
        b += f'<rect x="{X:.1f}" y="{y:.1f}" width="{W:.1f}" height="{34 * S:.1f}" rx="{10 * S:.1f}" class="ring"/>'; y += 34 * S
        if i == 0: marks.append((y, y + fg, gaps[3], 'l')); y += fg
    for a, z, v, side in marks:
        r = side == 'r'; mx = X + W + 10 if r else X - 10
        b += (f'<rect class="bd" x="{X:.1f}" y="{a:.1f}" width="{W:.1f}" height="{z - a:.1f}"/>' + dim(mx, a, mx, z, k, 4)
              + pill(mx + 7 if r else mx - 7, (a + z) / 2, str(v), k, 'start' if r else 'end'))
    return b
SP_TOP = (300 - SP_S * (16.65 + 8 + 9 + 24 + 10.8 + 8 + 34 + 20 + 10.95 + 8 + 34)) / 2   # the taller After, centred; the Before shares its top
D['spacing-before'] = svg('Before: a form spaced by feel: 14 under the title, 11 to the form, 6 from a label to its field, 15 between fields.',
                          form('bad', (14, 11, 6, 15), SP_TOP))
D['spacing-after'] = svg('After: my numbers: 8 from title to caption, 24 from caption to the form, 8 from label to field, 20 between fields.',
                         form('good', (8, 24, 8, 20), SP_TOP))

# 5 · WORDS: the boxed word(s) on the last line, the pill right under the box
D['words-before'] = svg('Before: the heading Race to a faster first demo breaks with demo alone on the second line.',
    '<g class="ctr"><text x="56" y="128" class="h">Race to a faster first</text><text x="56" y="174" class="h">demo</text>'
    '<rect class="hl" x="50" y="140" width="76" height="34" rx="6"/>' + pill(56, 200, 'orphan', 'bad') + '</g>')
D['words-after'] = svg('After: the heading breaks as Race to a faster, first demo: two words on the last line.',
    '<g class="ctr"><text x="56" y="128" class="h">Race to a faster</text><text x="56" y="174" class="h">first demo</text>'
    '<rect class="hl" x="50" y="140" width="138" height="34" rx="6"/>' + pill(56, 200, 'no orphan', 'good') + '</g>')

# 6 · NON-LINEAR FALLOFF: the ring's opacity by distance from the centre, the stops she set (process/tap/log.md 2026-11-24 15:39).
# x = 0..100% of the way out (60..370), y = opacity 0..40% (250..70). The shaded area IS the ring: narrow and hard-edged, then wide and soft.
def plot(stops, k, said):
    X = lambda d: 60 + d * 3.1; Y = lambda o: 250 - o * 3
    pts = ' '.join(f'{X(d):.1f},{Y(o):.1f}' for d, o in stops)
    area = f'M{X(stops[0][0]):.1f},{Y(0):.1f} L' + ' L'.join(f'{X(d):.1f},{Y(o):.1f}' for d, o in stops) + f' L{X(stops[-1][0]):.1f},{Y(0):.1f}Z'
    b = (f'<path d="M60 250H370M60 250V60" class="ax"/>'
         + ''.join(f'<text x="{X(d):.1f}" y="268" text-anchor="middle" class="ml">{d}%</text>' for d in (0, 50, 100))
         + ''.join(f'<text x="52" y="{Y(o) + 4:.1f}" text-anchor="end" class="ml">{o}%</text>' for o in (0, 30, 60))
         + '<text x="215" y="290" text-anchor="middle" class="ml">distance from the centre</text>'
         + f'<text x="18" y="205" transform="rotate(-90 18 205)" text-anchor="middle" class="ml">opacity</text>'
         + f'<path class="bd" d="{area}"/><polyline class="ln k-{k}" points="{pts}"/>'
         + ''.join(f'<circle class="cd k-{k}" cx="{X(d):.1f}" cy="{Y(o):.1f}" r="3.5"/>' for d, o in stops if o)
         + pill(215, 30, said, k, 'middle'))
    return b
D['falloff-before'] = svg('Before: the ring is clear to 52% of the way out, peaks at 55% opacity at 64%, and is gone by 80%: a narrow, hard-edged ring.',
    plot([(0, 0), (52, 0), (64, 55), (72, 22), (80, 0), (100, 0)], 'bad', 'narrow, hard-edged ring'))
D['falloff-after'] = svg('After, as shipped: clear to 34%, peaks at 58% at 58%, 28% at 74%, gone at 88%: a wide ring that fades out slowly.',
    plot([(0, 0), (34, 0), (58, 58), (74, 28), (88, 0), (100, 0)], 'good', 'wide, slow fade'))

# 7 · STAGGERED RIPPLES: rings on a time line, 0..4.5s (x 40..380). Bar = one ring, its fill = how bright it peaks.
def rings(starts, durs, peaks, k, said):
    X = lambda t: 40 + t * 75.5
    b = '<path d="M40 250H380" class="ax"/>' + ''.join(f'<text x="{X(t):.1f}" y="268" text-anchor="middle" class="ml">{t}s</text>' for t in (0, 1, 2, 3, 4))
    for i, (t0, d, pk) in enumerate(zip(starts, durs, peaks)):
        y = 70 + i * 34
        b += (f'<rect x="{X(t0):.1f}" y="{y}" width="{d * 75.5:.1f}" height="22" rx="11" class="rg" style="opacity:{pk:.2f}"/>'
              f'<text x="34" y="{y + 15}" text-anchor="end" class="ml">{i + 1}</text>')
    return b + pill(210, 34, said, k, 'middle') + '<text x="210" y="290" text-anchor="middle" class="ml">time</text>'
D['cascade-before'] = svg('Before: three rings, each 0.95s, the next one only after the last is gone.',
    rings([0, 0.95, 1.9], [0.95] * 3, [0.95] * 3, 'bad', 'one ring at a time'))
st, du, pk = [0], [0.95], [0.95]
for i in range(4):
    st.append(st[-1] + 0.15 * 1.55 ** i); du.append(du[-1] * 1.28); pk.append(pk[-1] * 0.78)
D['cascade-after'] = svg('After: five overlapping rings; each starts 1.55 times later, lasts 1.28 times longer and peaks 0.78 times fainter than the last.',
    rings(st, du, pk, 'good', 'each later, longer, fainter'))

# TIMING (shipped MIST): 3 rings on a time line, 0..4s. Bar = one swell, its fill = how bright it peaks; the dashed line = the next tap.
def timing():
    X = lambda t: 70 + t * 70                     # 2026-12-02 polish: 20 left (was 90), so labels + bars + axis sit centred under the pill
    b = '<path d="M70 250H360" class="ax"/>' + ''.join(f'<text x="{X(v):.1f}" y="268" text-anchor="middle" class="ml">{v}s</text>' for v in (0, 1, 2, 3))
    b += f'<path d="M{X(3.9):.1f} 70V250" class="hp"/><text x="{X(3.9):.1f}" y="268" text-anchor="middle" class="ml">3.9s</text><text x="{X(3.9) - 6:.1f}" y="84" text-anchor="end" class="ml">again</text>'
    starts, durs, peaks = [0, .32, .32 + .32 * 1.4], [1.8 * 1.06 ** q for q in range(3)], [.9 * .8 ** q for q in range(3)]
    for i, (t0, d, pk) in enumerate(zip(starts, durs, peaks)):
        y = 104 + i * 40
        b += f'<rect x="{X(t0):.1f}" y="{y}" width="{d * 70:.1f}" height="22" rx="11" class="rg" style="opacity:{pk:.2f}"/>'
        b += f'<text x="{X(t0 + d) + 8:.1f}" y="{y + 16}" class="ml">{d:.2f}s</text>'
        if i: b += f'<text x="{X(t0) - 6:.1f}" y="{y + 16}" text-anchor="end" class="ml">+{round((t0 - starts[i - 1]) * 1000)}ms</text>'
    return b + pill(200, 38, 'each later, longer, fainter', 'good', 'middle')   # no "time" under the axis: every tick already says s (one signal per meaning)
D['timing'] = svg('Timing, as shipped: ring 1 at 0s for 1.8s; ring 2 320ms later for 1.91s, fainter; ring 3 448ms after that for 2.02s, fainter still; the next tap at 3.9s.', timing())

# 8 · BARELY-THERE SHADOWS: a card on a light page (the page is drawn so shadows read in day and night alike)
PAGE = '<rect width="400" height="300" class="pg"/>'
def shadowcard(k, heavy):
    f = f'sh-{k}'
    # all drawn shadows blur in sRGB (her 2026-12-02: "weird kind of blue cyan line bordering the gradient shadow on my laptop": the default linearRGB blur left a tinted fringe at the shadow's edge)
    flt = (f'<defs><filter color-interpolation-filters="sRGB" id="{f}" x="-40%" y="-40%" width="180%" height="180%">'
           + ('<feDropShadow dx="0" dy="18" stdDeviation="14" flood-color="#000" flood-opacity=".55"/>' if heavy
              else '<feDropShadow dx="0" dy="8" stdDeviation="12" flood-color="#141a24" flood-opacity=".14"/>') + '</filter></defs>')
    card = (f'<rect x="100" y="96" width="200" height="130" rx="16" class="cardw" filter="url(#{f})" '
            + ('style="stroke:#fff;stroke-width:7"' if heavy else 'style="stroke:rgba(22,26,36,.06);stroke-width:1"') + '/>'
            + '<rect x="118" y="114" width="164" height="70" rx="8" class="cardi"/><rect x="118" y="196" width="90" height="10" rx="5" class="cardi"/>')
    return PAGE + flt + card + pill(200, 34, 'heavy shadow, thick border' if heavy else 'hairline + one soft shadow', k, 'middle')
D['shadows-before'] = svg('Before: a card with a thick white border and a heavy dark drop shadow.', shadowcard('bad', True))
D['shadows-after'] = svg('After: the same card with a hairline edge at 6% ink and one soft, low shadow.', shadowcard('good', False))

from statistics import NormalDist as _ND
def half_shadow(dy, sd):
    """where an SVG drop shadow (dy, stdDeviation) under a box falls to HALF its visible peak; the peak you can see is at the box edge
    (the rest is hidden under the box). Same maths as case-study-drafts/parts.py half_shadow (there CSS blur b = sigma b/2)."""
    peak = 1 - _ND().cdf(-dy / sd)
    return dy + sd * _ND().inv_cdf(1 - peak / 2)
SH_DY, SH_SD = 12, 10                       # the drawn shadow (feDropShadow dy 12, stdDeviation 10)
HALF = round(half_shadow(SH_DY, SH_SD))     # 13: halfway through what you can see; the hard end (shadow fully gone) is ~12 + 3x10 = 42
assert HALF == 13, HALF
# 9 · PERCEIVED SPACING: the caption's gap counted from the box (Before) vs from where the shadow is at half its peak (After)
FULL = SH_DY + 3 * SH_SD                    # 42: where the shadow fully ends (its "perfect" end; under 0.2% of its strength is left)
# her 2026-12-02: "Is Lorem ipsum scaled down to match the true widget to font scaling? Also I think the widget probably needs to be reshaped":
# drawn to TRUE scale from her phone case study (driftwood-top.html at 375, measured): panel 343 x 228, corners 16, caption 16px light (300).
# Everything is that real size times S, so caption-to-panel and every gap keep their real proportions; the pills show the real px.
PANEL_W, PANEL_H, PANEL_R, CAP_PX = 343, 228, 16, 16
S = 1                                       # her 2026-12-02 "Should we zoom in so it's easier to see?": real size (1:1), cropped to the panel's bottom edge
def svg240(label, body):   # zoomed in, so the pictures need less height; 256 tall (was 240) so the statement pill sits clear below the longest caption
    return f'<svg viewBox="0 0 400 264" role="img" aria-label="{label}">{body}</svg>'
def perceived(k, start):
    """three tries at where the caption's 16 starts: the box edge (too close), the shadow's full end (too far), the point where the shadow
    you can see has faded to half (worked out from the drawn shadow)."""
    flt = (f'<defs><filter color-interpolation-filters="sRGB" id="ps-{start}" x="-40%" y="-40%" width="180%" height="190%"><feDropShadow dx="0" dy="{SH_DY * S:.2f}" stdDeviation="{SH_SD * S:.2f}" '
           'flood-color="#141a24" flood-opacity=".42"/></filter></defs>')
    w, h = PANEL_W * S, PANEL_H * S; x0, box_b = 112, 112; top = box_b - h   # top and right run off the picture: only the bottom edge matters; measurements sit left of it
    b = PAGE + flt + f'<rect x="{x0}" y="{top}" width="{w:.1f}" height="{h:.1f}" rx="{PANEL_R * S:.1f}" class="cardw" filter="url(#ps-{start})"/>'
    pad = 16 * S
    b += f'<rect x="{x0 + pad:.1f}" y="{top + pad:.1f}" width="{w - 2 * pad:.1f}" height="{h - 2 * pad:.1f}" rx="{8 * S:.1f}" class="cardi"/>'
    off = {'box': 0, 'full': FULL, 'half': HALF}[start]
    s0 = box_b + off * S; cap = s0 + 16 * S
    ann = ''
    if off:
        ann += f'<path d="M{x0} {s0:.1f}H400" class="hp"/>'
    # 2026-12-02 polish (overlap audit: the stacked 13 / 16 pills were 6px apart at 375, the 16 sat on its own tick): ONE chain of measures
    # left of the panel; each number beside its own measure, the shadow's offset on the left, the caption's 16 on the right, so the two
    # never stack. The panel moved right (x 112) to make room; the dashed line starts at the panel's edge, clear of the 16.
    MX = 68
    if off:
        ann += dim(MX, box_b, MX, s0, k, 4) + pill(MX - 7, (box_b + s0) / 2, str(off), k, 'end')
    ann += dim(MX, s0, MX, cap, k, 4) + pill(MX + 7, (s0 + cap) / 2, '16', k, 'start')
    # caption: a real widget caption (her 2026-12-02: "the lorem ipsum can be a little bit bolder ... like it's actually like a caption under
    # the thing. Maybe it's longer"): a 16px semibold title in ink, then a 14px regular muted line under it. The title's cap height (~.72 of
    # its size) starts at the 16 line.
    t1 = cap + CAP_PX * S * .72
    b += (f'<text x="{x0}" y="{t1:.1f}" class="t" style="font-size:{CAP_PX * S:.2f}px;font-weight:600;fill:#161a24">Lorem ipsum</text>'
          f'<text x="{x0}" y="{t1 + 20 * S:.1f}" class="t" style="font-size:{14 * S:.2f}px;font-weight:400;fill:#5b6370">Dolor sit amet, consectetur</text>')
    ann += pill(200, 234, {'box': 'from the box: still in the shadow', 'full': 'from where it fully ends: too far',
                           'half': 'from where it fades to half'}[start], k, 'middle')
    return b + f'<g class="ann">{ann}</g>'
D['perceived-before'] = svg240('First try: the caption sits 16 below the box edge, still inside the card\'s drop shadow.', perceived('bad', 'box'))
D['perceived-then'] = svg240('Second try: 16 from where the shadow fully ends, 42 below the box: the caption drifts too far away.', perceived('bad', 'full'))
D['perceived-after'] = svg240('After: 16 from where the shadow you can see fades to half, 13 below the box, worked out from its offset and blur.', perceived('good', 'half'))

# 10 · EASING: a ball crossing (animated) + its position over time. Linear: constant speed, stops dead. Ease in-out: slow, fast, slow.
def easing(k, eased):
    X0, X1, Y0, Y1 = 70, 330, 250, 130
    curve = (f'M{X0} {Y0}C{X0 + 0.65 * 260:.0f} {Y0} {X0 + 0.35 * 260:.0f} {Y1} {X1} {Y1}' if eased else f'M{X0} {Y0}L{X1} {Y1}')
    # the moving thing is a BALL (her 2026-12-02: "Use a ball or something for easing"); still no track line under it (a ball on a line read as
    # a slider, her 2026-12-01)
    b = (f'<g class="ball {"ball-ease" if eased else "ball-lin"}"><circle cx="{X0}" cy="80" r="18"/></g>'
         f'<path d="M{X0} {Y0}H{X1}M{X0} {Y0}V{Y1 - 10}" class="ax"/><path d="{curve}" class="ln k-{k}"/>'
         f'<text x="{(X0 + X1) / 2}" y="{Y0 + 22}" text-anchor="middle" class="ml">time</text>'
         f'<text x="{X0 - 10}" y="{(Y0 + Y1 - 10) / 2}" text-anchor="middle" class="ml" transform="rotate(-90 {X0 - 10} {(Y0 + Y1 - 10) / 2})">position</text>'   # centred on its axis (was end-anchored, so it hung below the middle)
         + pill(200, 34, 'slow, fast, slow' if eased else 'constant speed, stops dead', k, 'middle'))
    return b
D['easing-before'] = svg('Before: the ball crosses at one constant speed and stops dead; its position over time is a straight line.', easing('bad', False))
D['easing-after'] = svg('After: the ball starts slowly, speeds up in the middle and slows into place; its position over time is an S-curve.', easing('good', True))

# 11 · LEADING BY SIZE: heading / subhead / body, each two lines. Before: one leading (x1.5) for all, so the heading's lines drift apart (shaded).
# After: her numbers (heading x1, subhead x1.25, body x1.5). Sizes drawn 34 / 22 / 15 (the ratios are the point).
# her 2026-12-02 ("Can I see" the title size added): all FOUR of her sizes, drawn at her real proportions (her rulebook: titles 150 x 0.9,
# headings 64 x 1, subheads 36 x 1.25, body 24 x 1.5), at half size so it fits. Before: one leading (x1.5) for all, the big lines drift apart (shaded).
LEAD = (('lt', 150, .9, ('Design', 'trust')), ('lh', 64, 1.0, ('Design people', 'can trust')),
        ('ls', 36, 1.25, ('Why it matters', 'to the business')), ('lb', 24, 1.5, ('Comfortable reading needs', 'room between small lines')))
LEAD_W = {'lt': 167.9 / 51, 'lh': 145.6 / 21.76}   # the longer line's width per px of size, measured in Chrome (was guessed from letter counts: the band ran 12 past 'Design people')
LS = .34                                   # her 2026-12-02 "Leading by size is so big": smaller, same proportions
def leading(k, mine):
    y, b = 24, '<g class="ctr">'
    for cls, real, lh, lines in LEAD:
        size = real * LS; step = size * (lh if mine else 1.5)
        y += size * .78                                  # first baseline: cap height below the block's top
        if not mine and cls in ('lt', 'lh'):             # only the extra gap: under line 1's descenders, above line 2's capitals
            b += f'<rect class="bd" x="40" y="{y + 0.26 * size:.0f}" width="{LEAD_W[cls] * size:.0f}" height="{step - 0.98 * size:.0f}"/>'   # as wide as the lines it sits between
        for n, ln in enumerate(lines):
            b += f'<text x="40" y="{y + n * step:.1f}" class="{"lh" if cls == "lt" else cls}" style="font-size:{size:g}px">{ln}</text>'
        y += step * (len(lines) - 1) + size * .25 + 20
    b += pill(40, y + 14, '×0.9 · ×1 · ×1.25 · ×1.5' if mine else '×1.5 for every size', k) + '</g>'
    return b, y + 54
def lsvg(label, body):
    return f'<svg viewBox="0 0 400 {LEAD_H}" role="img" aria-label="{label}">{body}</svg>'
LEAD_H = round(max(leading('bad', False)[1], leading('good', True)[1]))
D['leading-before'] = lsvg('Before: title, heading, subheading and body all use 1.5 line spacing; the big lines float apart.', leading('bad', False)[0])
D['leading-after'] = lsvg('After: title at 0.9, heading at 1, subheading at 1.25, body at 1.5: every size reads as one block.', leading('good', True)[0])

# 12 · RELATED SHAPES SCALE TOGETHER: a line that thins (animated) with a dot at its end. Before: the dot stays big. After: the dot shrinks with it.
def scaleshapes(k, together):
    # one fixed layout for both (2026-12-02 polish: the auto-centring measured the animated dot, so Before and After sat 8 apart);
    # line + dot centred on the panel, the pill 36 above the line's thickest edge, the block centred top to bottom
    b = (f'<path d="M85 181H305" class="sl"/><circle cx="305" cy="181" r="10" class="sd {"sd-on" if together else ""}"/>'
         + pill(200, 116, 'the dot shrinks with the line' if together else 'line thins, dot stays big', k, 'middle'))
    return b
D['scale-before'] = svg('Before: the line thins but the dot at its end stays the same size.', scaleshapes('bad', False))
D['scale-after'] = svg('After: as the line thins, the dot at its end shrinks with it.', scaleshapes('good', True))

# 13 · THE METHOD, one example through four pictures (her 2026-12-01: "Can you use not this example. Also can there be images?"):
# the caption under a shadow. 400 x 220, text 18+ so it stays >=12px on a phone.
def wide(label, body):
    return f'<svg viewBox="0 0 400 220" role="img" aria-label="{label}">{body}</svg>'
PG2 = '<rect width="400" height="220" class="pg"/>'
def shcard(fid):
    return (f'<defs><filter color-interpolation-filters="sRGB" id="{fid}" x="-40%" y="-40%" width="180%" height="190%"><feDropShadow dx="0" dy="12" stdDeviation="10" flood-color="#141a24" flood-opacity=".42"/></filter></defs>'
            f'<rect x="110" y="26" width="180" height="104" rx="14" class="cardw" filter="url(#{fid})"/><rect x="126" y="42" width="148" height="72" rx="8" class="cardi"/>')
D['how-1'] = wide('Observe: the code says the card ends at the box edge; the eye sees it end lower, where the shadow fades to half.',
    PG2 + shcard('hw1') + '<path d="M56 130H304" style="fill:none;stroke:var(--mut);stroke-width:1.5;opacity:.6"/>' + f'<path d="M110 {130 + HALF}H304" class="hp"/>'
    # every callout touches what it names: a dot on each line, a short line down to its pill (the box-edge line runs further left so its leader crosses nothing)
    + '<circle cx="74" cy="130" r="3.5" class="cd k-bad"/><path d="M74 130V176" style="stroke:var(--good);stroke-width:1.5"/>' + pill(74, 190, 'box edge', 'bad', 'middle')
    + f'<circle cx="262" cy="{130 + HALF}" r="3.5" class="cd k-good"/><path d="M262 {130 + HALF}V176" style="stroke:var(--good);stroke-width:1.5"/>' + pill(262, 190, "the eye's edge", 'good', 'middle'))
def short(label, body):   # a text card: no taller than its words need
    return f'<svg viewBox="0 0 400 130" role="img" aria-label="{label}">{body}</svg>'
D['how-2'] = short('Learn: its name, unclear endings.',
    '<g class="ctr"><text x="32" y="74" class="rc-t" style="font-size:24px">Unclear endings</text></g>')
D['how-3'] = short('Remember: kept as a question: where does the eye see it end?',
    '<g class="ctr"><text x="32" y="74" class="rc-t" style="font-size:22px">Where does the eye see it end?</text></g>')
# a case it was never shown, same idea: a soft glow, laid out like the Perceived spacing After so the two read as a pair. Its gradient fully
# ends at the hard end (y 186); the eye sees it end at half strength (y 147.3); the caption is spaced 16 from THAT, over the tail the eye ignores.
D['how-4'] = svg('Implement: a new case, a soft glow. Its gradient fully ends far down at the hard end; the eye sees it end partway, at half strength, and the caption is spaced 16 from there.',
    PAGE + '<defs><radialGradient id="gw"><stop offset="0.14" stop-color="#8a97a6" stop-opacity=".9"/><stop offset="1" stop-color="#8a97a6" stop-opacity="0"/></radialGradient></defs>'
    + '<circle cx="200" cy="96" r="90" fill="url(#gw)"/>'
    + '<path d="M92 186H308" style="fill:none;stroke:var(--mut);stroke-width:1.5;opacity:.6"/><path d="M92 147.3H308" class="hp"/>'
    + dim(318, 147.3, 318, 163.3, 'good', 5) + pill(330, 155.3, '16', 'good')
    + '<text x="200" y="172.7" text-anchor="middle" class="t" style="font-size:13.06px;font-weight:600;fill:#161a24">Lorem ipsum</text>'
    + pill(200, 203, 'hard end', 'bad', 'middle')
    + pill(200, 268, '16 from where it fades to half', 'good', 'middle'))

PARKED = {'shadows-before', 'shadows-after', 'cascade-before', 'cascade-after', 'falloff-before', 'falloff-after', 'how-1', 'how-2', 'how-3', 'how-4', 'redund-before', 'redund-after'}   # how-*: the method is words now (her 2026-12-02)   # falloff: folded into What to modulate (the fade dial)   # cascade: 5 rings never shipped; the timing chart replaced it   # drawn but off the page for now (her 2026-12-01: "skip this one for now")
h = P.read_text(encoding='utf-8')
# every picture on the page must still have its drawing (2026-12-01: a careless cut dropped 6 and the page kept the stale copies silently)
missing = set(re.findall(r'<!--draw:([\w-]+)-->', h)) - set(D)
assert not missing, missing
for name, body in D.items():
    h, n = re.subn(r'(<!--draw:%s-->).*?(<!--/draw-->)' % name, lambda m: m.group(1) + body + m.group(2), h, flags=re.S)
    assert n == 1 or name in PARKED, name
P.write_text(h, encoding='utf-8')
print('drew', len(D))
