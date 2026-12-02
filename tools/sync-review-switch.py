# -*- coding: utf-8 -*-
"""(PRESS was decided 2026-12-02: G sheet; the page has no switches now. Re-run after adding one to SWITCHES.)
Copies HER review-switch component (case-study-drafts/parts.py: the .rv-sw2 CSS + REVIEW_SW script, gooey knob, closed pills, bottom-left
stack, name = link to what it changes) into train-ai/index.html between <!--review:start--> and <!--review:end-->, with this page's switches
in the stack. Never hand-build a switch (her 2026-12-02: "what is the toggle standard? ... why did you do it differently?").
build.js strips the whole block on Vercel: review switches never go live."""
import re, sys, pathlib
HERE = pathlib.Path(__file__).resolve().parent.parent
PARTS = HERE.parent / 'case-study-drafts' / 'parts.py'
src = PARTS.read_text(encoding='utf-8')
css = re.search(r"\nCSS = '''(.*?)'''", src, re.S).group(1).split('\n')
keep, i = [], 0
while i < len(css):
    l = css[i]
    if 'rv-' in l:
        block = l; depth = l.count('{') - l.count('}')
        while depth > 0 and i + 1 < len(css):
            i += 1; block += '\n' + css[i]; depth += css[i].count('{') - css[i].count('}')
        keep.append(block)
    i += 1
js = re.search(r'REVIEW_SW = """(.*?)"""', src, re.S).group(1)
# LINES (her 2026-12-02: "the language with which you do the image ... feels very clip art and pixelated ... play around with line weights,
# line types ... different ways to communicate this information"): NOW = today's; A hairline drafting; B hatched gap; C soft wash
SWITCHES = (''   # LINES decided 2026-12-02: NOW stays (her: "For nested corners, I think actually just leave it as it is now. I think it's just easiest to see that way.")   # back 2026-12-02 with A and B only (her: "you can delete option C ... Option A and B are actually nice")
            # (was retired a moment earlier) (her: "Do we still need the nested corners pick thing now that we've like changed ... the look and feel"): LOOK C styles every drawing
            
# LOOK (her 2026-12-02: "the whole thing looks super dull and sad ... brighter and more spacious and just cleaner looking overall" + "this, like,
# dull background ... grayish color ... All the demos, they still need to go along with my design system"): one whole look for EVERY drawing.
# NOW = today's; A white panels; B cream panels, white drawn things; C her gradient, barely there. CSS: html[data-look2=...] in train-ai/index.html
            # COLOUR decided 2026-12-02: her home accent #3a62ab (train-ai/index.html "HER COLOURS"); switch retired
            '')   # LOOK decided 2026-12-02: C ships (<html data-look2="c"> in train-ai/index.html); switch retired
assert js.count('<div class="rv-stack"></div>') == 1
block = ('<!--review:start-->\n<style>/* her review switch, copied from case-study-drafts/parts.py by tools/sync-review-switch.py */\n'
         + '\n'.join(keep) + '\n</style>\n' + js.replace('<div class="rv-stack"></div>', f'<div class="rv-stack">{SWITCHES}</div>') + '\n<!--review:end-->')
p = HERE / 'train-ai' / 'index.html'
s = p.read_text(encoding='utf-8')
if '<!--review:start-->' in s:
    s = re.sub(r'<!--review:start-->.*?<!--review:end-->', lambda m: block, s, flags=re.S)
else:
    s = s.replace('</body>', block + '\n</body>', 1)
p.write_text(s, encoding='utf-8')
print('review switch synced:', len(keep), 'css rules')

# HOME page switches (local only): written to review-home.html; build.js puts it before </body> of index.html when not on Vercel.
# LAYOUT (her 2026-12-02: "Okay, we should start over with this AI tools design situation. Just come up with a bunch of fresh new layouts."):
# NOW = SHELF (one row running off the right edge, gliding slowly by itself until she scrolls it; native sideways scroll);
# C = DRIFT (the tools still in a zigzag row that scrolls sideways, the giant faint words "AI tools" behind them panning slowly);
# D = the SHELF, still, with the same giant words behind it; E = PUZZLE (built separately). A (INDEX) and B (BENTO) deleted 2026-12-02 at her vote.
# CSS keyed on #ai-tools-band[data-lay|data-giant] in build.js.
HOME_SWITCHES = ('<div class="rv-sw2" data-key="orb" data-attr="orb" role="group" aria-label="AI tools layout" data-target="#ai-tools-band">'
                 '<span>LAYOUT</span>' + ''.join(f'<button type="button" data-v="{v}">{k}</button>'
                 for k, v in (('NOW', ''), ('C', 'c'), ('D', 'd'), ('E', 'e'), ('F', 'f'), ('H', 'h'), ('I', 'i'))) + '</div>')
# TILT (her 2026-12-02: "can I see the puzzle pieces without the tilt? ... the tilting is a lot"): H and I only. OFF = no tilt (lift only), 3° = gentle, NOW = 8°.
HOME_SWITCHES += ('<div class="rv-sw2" data-key="tilt" data-attr="tilt" role="group" aria-label="Puzzle tilt" data-target="#ai-tools-band">'
                  '<span>TILT</span>' + ''.join(f'<button type="button" data-v="{v}">{k}</button>' for k, v in (('OFF', '0'), ('3°', '3'), ('NOW', ''))) + '</div>')

# (the STYLE switch for the generated puzzle pictures is gone: she rejected them 2026-12-02; E is drawn in code, tools/puzzle-card.js)
# (HOVER switch CARD/WHOLE retired 2026-12-02 with the drawn stand-ins; it comes back with the real-component recordings)
# LAYOUT + TILT DECIDED 2026-12-02 (her: "ship the colorful one, not the blue one" + "you can ship 3%"): H at 3° is the default in build.js; both switches retired
HOME_SWITCHES = ''
home_block = ('<!--review:start-->\n<style>/* her review switch, copied from case-study-drafts/parts.py by tools/sync-review-switch.py */\n'
              + '\n'.join(keep) + '\n</style>\n' + js.replace('<div class="rv-stack"></div>', f'<div class="rv-stack">{HOME_SWITCHES}</div>') + '\n<!--review:end-->')
(HERE / 'review-home.html').write_text(home_block, encoding='utf-8')
print('home review switch written')
