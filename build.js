#!/usr/bin/env node
/* Madhu portfolio — static site generator.
   Content lives in data/*.json. Run `node build.js` → dist/.
   No dependencies. */
const fs = require('fs');
const path = require('path');
const wordmarkSVG = require('./wordmark.js');
const PZ2 = require('./tools/puzzle-card.js');
const PZ3 = require('./tools/puzzle-three.js');   // AI tools · H: the same puzzle in three.js (her 2026-12-02)   // AI tools · E: the real puzzle (her 2026-12-02)   // the logo: the stretched goo M~K
const LOADER = JSON.parse(fs.readFileSync(path.join(__dirname, 'data/loader.json'), 'utf8')).values;   // her loader study numbers

const ROOT = __dirname;
const DIST = process.env.DIST_DIR ? path.resolve(process.env.DIST_DIR) : path.join(ROOT, 'dist');   // DIST_DIR: a test build that leaves the live dist/ (her phone link) alone
const readJSON = p => JSON.parse(fs.readFileSync(p, 'utf8'));

const theme = readJSON(path.join(ROOT, 'data/theme.json'));
const site = readJSON(path.join(ROOT, 'data/site.json'));
/* The hero sentence used to be read from assets/hero/hero-lines.json — one PNG per line of
   her handwriting, cut by tools/slice-hero-lines.js. It is now set as text in her own
   typeface (tools/make-hand-font.js), so nothing here reads the slices any more. The slicer
   and its output are left in place: they are the record of how the sheet was cut, and the
   raw lift beside them is still the source the font was measured from. */
const csDir = path.join(ROOT, 'data/case-studies');
const cases = fs.readdirSync(csDir).filter(f => f.endsWith('.json'))
  .map(f => readJSON(path.join(csDir, f)))
  .sort((a, b) => (a.order || 99) - (b.order || 99));
/* NO PERIODS IN HEADLINES OR TITLES (her rule, 2026-11-19): a title or a home-page headline that ends in "." is a
   build warning. Captions, descriptions and subtitles are sentences and keep theirs. */
[site, ...cases].forEach(d => (function walk(o, p) {
  if (typeof o === 'string') { if (/(^|\.)(title|outcome|headline)$/.test(p) && /\.$/.test(o.trim())) console.warn(`⚠ headline ends in a period: ${p} "…${o.slice(-50)}"`); return; }
  if (o && typeof o === 'object') for (const k in o) walk(o[k], p ? p + '.' + k : k);
})(d, d.slug || 'site'));

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/* Play / pause are drawn shapes centred on their 24-unit box, never the ▶ / ❚❚ characters —
   a font glyph sits wherever its font puts it, so it is never truly centred in the disc
   (2026-10-12, her rule: no off-centre icons in buttons, ever). lintIcons below enforces it. */
const PLAY_IC = '<svg class="btn-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.67 6 L8.67 18 L18.67 12 Z"/></svg>';   // drawn 1.67 right: the triangle's ink centre (a third in from its flat side) sits on the disc's centre (icon audit 2026-11-25)
const PAUSE_IC = '<svg class="btn-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 6 H10 V18 H7 Z M14 6 H17 V18 H14 Z"/></svg>';
const BUILD_V = Date.now().toString(36); // cache-buster: every rebuild gets fresh CSS/JS

/* The same stamp on every piece of MEDIA, for the same reason it is on the CSS. Half the
   images and clips on this site are regenerated in place by a tool — the flowers are cut out
   of her reference photo, the pot and her handwriting are lifted off a phone snap, the
   driftwood poster is grabbed out of its own video — so the bytes at a path change while the
   path does not, and a browser that already has the old ones is entitled to keep showing
   them. That is not a theoretical problem here: she has judged new art while being served
   the previous version out of cache, twice. Anything a tool can rewrite gets ?v=. */
const asset = p => (p ? `${p}${p.includes('?') ? '&' : '?'}v=${BUILD_V}` : '');

/* ---- intrinsic size of a local PNG/JPEG, so phone screens can be aspect-checked ---- */
const SCREEN_AR = 9 / 19.5; // 0.4615 — a modern iPhone screen
function imageSize(rel) {
  try {
    const buf = fs.readFileSync(path.join(ROOT, rel));
    if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47)         // PNG: IHDR
      return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
    if (buf[0] === 0xff && buf[1] === 0xd8) {                          // JPEG: walk to SOFn
      let i = 2;
      while (i < buf.length - 9) {
        if (buf[i] !== 0xff) { i++; continue }
        const marker = buf[i + 1];
        if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker))
          return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
        i += 2 + buf.readUInt16BE(i + 2);
      }
    }
  } catch { /* remote or unreadable — fall back to cover */ }
  return null;
}
/* SIZED PICTURES (2026-11-25, her LinkedIn in-app browser: "the whole site reloaded" while the architecture gallery loaded). The gallery
   shipped 2400px JPEGs to phones (~17MB each once decoded) and every print loaded at once; iOS ends a web page that goes over its memory
   limit and an in-app browser silently reloads it. Each picture now also exists 320 (thumbnails), 800, 1200 and 1600 wide, made here by
   macOS `sips` the first time a build sees it, saved beside it in sized/. COMMIT sized/: Vercel builds on Linux (no sips) and uses
   whichever sized copies exist; with none it falls back to the original alone. The page picks one by its shown width (srcset + sizes). */
const SIZED_W = [320, 800, 1200, 1600];
function sizedSet(rel) {
  const d = imageSize(rel); if (!d) return null;
  const dir = path.join(path.dirname(rel), 'sized'), base = path.basename(rel).replace(/\.[^.]+$/, ''), srcAt = fs.statSync(path.join(ROOT, rel)).mtimeMs, set = [];
  for (const w of SIZED_W.filter(w => w < d.w)) {
    const r = `${dir}/${base}.w${w}.jpg`, abs = path.join(ROOT, r);
    if (!fs.existsSync(abs) || fs.statSync(abs).mtimeMs < srcAt) {
      try { fs.mkdirSync(path.join(ROOT, dir), { recursive: true }); require('child_process').execFileSync('sips', ['--resampleWidth', String(w), '-s', 'format', 'jpeg', '-s', 'formatOptions', '85', path.join(ROOT, rel), '--out', abs], { stdio: 'ignore' }) } catch { /* no sips (Linux): use what is committed */ }
    }
    if (fs.existsSync(abs)) set.push([r, w]);
  }
  return { w: d.w, h: d.h, set: set.concat([[rel, d.w]]) };
}
/* pictures cropped to fit their print by her name (2026-11-22: "some pictures can be cropped to fit like the boat house one"), at its building;
   one list for the markup (sizes) and app.js (the crop) */
const GAL_FIT = { 'boat-house-01': '38% 50%' };
/* a gallery print's picture. It starts EMPTY (an empty picture of the same shape, so the print keeps its size and nothing downloads
   before the gallery opens); app.js gives it a real picture only while it can be seen (see MEMORY in the gallery code). Shown width: 84vw
   on phones, 70vw up to 1000px above (skin-walkthrough.css prints); a picture CROPPED to fit (.dg-fit) shows wider than its print by
   r/ar, so it asks for that much more (her rule: never blurry). data-peek = a print seen small (side piles, under the pile) */
function galImg(rel, alt) {
  const s = sizedSet(rel);
  if (!s) return `<img src="${esc(rel)}?v=${BUILD_V}" alt="${esc(alt)}" loading="lazy" decoding="async">`;
  const r = s.w / s.h, ar = r > 1.15 ? 4 / 3 : r < .87 ? 3 / 4 : 1, keep = Math.min(r, ar) / Math.max(r, ar), name = path.basename(rel).replace(/\.[^.]+$/, '');
  const f = (keep >= .8 || GAL_FIT[name]) && r > ar ? r / ar : 1;
  const sz = k => `(max-width:640px) ${Math.ceil(84 * f * k)}vw, (max-width:1428px) ${Math.ceil(70 * f * k)}vw, ${Math.ceil(1000 * f * k)}px`;
  const ph = `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='${s.w}' height='${s.h}'/%3E`;
  return `<img src="${ph}" data-ph="${ph}" data-srcset="${s.set.map(([u, w]) => `${esc(u)}?v=${BUILD_V} ${w}w`).join(', ')}" data-sizes="${sz(1)}" data-peek="${sz(.42)}" data-thumb="${esc(s.set[0][0])}?v=${BUILD_V}" data-pic="${esc(name)}" alt="${esc(alt)}" decoding="async">`;
}
const fitWarnings = [];
/* Hand-lifted artwork that build.js expects but cannot generate itself. Collected rather
   than thrown: a missing drawing should not stop the site building, but it must be said
   out loud, because the alternative is a section silently rendering without it. */
const missingArt = [];
/* Spec §3: if the source is within ~5% of 9:19.5 the mismatch is invisible when the
   image is stretched, and stretching keeps the whole screen — status bar AND tab bar.
   Beyond that, cover-crop from the top instead of distorting the design. */
function screenFit(src) {
  const d = imageSize(src);
  if (!d) return '';
  const ar = d.w / d.h, off = (ar / SCREEN_AR - 1) * 100;
  fitWarnings.push(`  ${src}  ${d.w}x${d.h}  ar ${ar.toFixed(4)}  ${off >= 0 ? '+' : ''}${off.toFixed(1)}% off 9:19.5  → ${Math.abs(off) <= 5 ? 'fill' : 'cover'}`);
  return Math.abs(off) <= 5 ? ' data-fit="fill"' : '';
}

/* ---- typography rule: never leave one word alone on the last line ----
   Site-wide. Escapes, then ties the last two words together with a nowrap span so the
   line breaks earlier instead. A span (not &nbsp;) because the hero's word-by-word
   reveal re-splits text nodes — it preserves elements, so the tie survives it. */
function typo(s) {
  const w = esc(s).trim().split(/\s+/);
  if (w.length < 3) return w.join(' ');
  // a dangling dash is a deliberate break, not a widow — leave it alone
  if (/^[—–-]$/.test(w[w.length - 2])) return w.join(' ');
  const tail = w.splice(-2).join(' ');
  return amp(`${w.join(' ')} <span class="nw">${tail}</span>`);
}
/* her ampersand (2026-11-19: "use the and symbol that looks like a 3 … with the two ticks"): every & set in display
   type is the Ɛ-shaped sans one, from the font chosen in studies/tweaker-amp/ (data/tweaks.json 'amp') */
const amp = h => h.replace(/&amp;/g, '<span class="amp">&amp;</span>');

/* ---------------------------------------------------------------- CSS */
/* "#F5EAD3" → "245,234,211", for tokens that need an rgba() alpha ramp of a theme hex */
const rgbTriplet = h => `${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)}`;
/* An eased fade for the edge strips: a linear-gradient whose alpha follows smoothstep
   from `peak` at the screen edge to 0 at `end`% of the strip, in 10 stops. A two-stop
   gradient interpolates STRAIGHT, and a straight ramp is exactly what read as un-iOS
   (2026-08-26 second pass: "doesn't feel as gradual") — the eye catches both of its
   corners. Smoothstep leaves with zero slope and lands with zero slope, so neither end
   of the fade is findable. `color` is a paint-maker taking the alpha: pass black for
   masks, the page-ground triplet for the tint. */
const easedFade = (dir, peak, end, color = a => `rgba(0,0,0,${a})`) => {
  const stops = [];
  for (let i = 0; i <= 10; i += 1) {
    const t = i / 10, a = peak * (1 - t * t * (3 - 2 * t));
    stops.push(`${color(+a.toFixed(3))} ${+(t * end).toFixed(1)}%`);
  }
  return `linear-gradient(to ${dir},${stops.join(',')})`;
};
/* the iPhone frame's CSS, shared with the walkthrough template (walkthrough.js) so
   every phone on the site is the same device */
/* Chrome's two rows (tab strip + toolbar), real metrics in --u = 1pt of the pretend window; shared with the walkthrough
   template so EVERY desktop screen on the site wears the same true-scale Chrome (her 2026-11-19: "all the images use this
   fake chrome header. that is literally nothing like what chrome header looks like and the scale is waaay too big") */
const CHROME_CSS = `.chrome-tabs{display:flex;align-items:flex-end;height:calc(40*var(--u));background:#DEE1E6;
  padding-left:calc(14*var(--u));flex:0 0 auto;overflow:hidden}
.chrome-tabs .lights{display:flex;gap:calc(8*var(--u));align-self:center;margin-right:calc(14*var(--u));flex:0 0 auto}
.chrome-tabs .lights i{width:calc(12*var(--u));height:calc(12*var(--u));border-radius:50%;display:block}
.chrome-tabs .lights i:nth-child(1){background:#EC6A5E}
.chrome-tabs .lights i:nth-child(2){background:#F4BF4F}
.chrome-tabs .lights i:nth-child(3){background:#61C554}
.chrome-tabs .tab{display:flex;align-items:center;gap:calc(7*var(--u));background:#fff;
  border-radius:calc(9*var(--u)) calc(9*var(--u)) 0 0;height:calc(34*var(--u));
  width:calc(240*var(--u));padding:0 calc(10*var(--u));overflow:hidden;white-space:nowrap;
  font-family:var(--font-utility);font-size:max(6px,calc(12*var(--u)));letter-spacing:.01em;color:#202124}
.chrome-tabs .fav{width:calc(14*var(--u));height:calc(14*var(--u));border-radius:calc(3*var(--u));background:var(--accent);flex:0 0 auto}
.chrome-tabs .tab-t{flex:1;overflow:hidden;text-overflow:ellipsis}
.chrome-tabs .tab-x{color:#5F6368;flex:0 0 auto}
.chrome-tabs .tab-plus{align-self:center;margin-left:calc(10*var(--u));color:#5F6368;
  font-family:var(--font-utility);font-size:max(7px,calc(16*var(--u)));line-height:1}
.chrome-nav{display:flex;align-items:center;gap:calc(10*var(--u));height:calc(40*var(--u));
  background:#fff;padding:0 calc(14*var(--u));border-bottom:1px solid #DADCE0;flex:0 0 auto}
.chrome-nav .nav-ic{font-family:var(--font-utility);font-size:max(6px,calc(13*var(--u)));color:#5F6368;flex:0 0 auto}
.chrome-nav .nav-ic.is-off{opacity:.35}
.chrome-nav .omni{flex:1;display:flex;align-items:center;gap:calc(7*var(--u));height:calc(28*var(--u));
  border-radius:999px;background:#F1F3F4;padding:0 calc(12*var(--u));overflow:hidden;white-space:nowrap;
  font-family:var(--font-utility);font-size:max(6px,calc(12*var(--u)));color:#202124}
.chrome-nav .lock{width:calc(9*var(--u));height:calc(9*var(--u));border-radius:calc(2*var(--u));
  border:1px solid #5F6368;opacity:.7;flex:0 0 auto}
.chrome-nav .prof{width:calc(18*var(--u));height:calc(18*var(--u));border-radius:50%;
  background:linear-gradient(135deg,#7A9CC6,#4A6B96);flex:0 0 auto}
`;
const PHONE_CSS = `/* ---------- iPhone frame (see DEVICE_MOCKUP_SPEC.md) ----------
   Every dimension is a fraction of the screen width SW, so one frame scales to any
   size. Screen is 9:19.5 (0.4615); black glass bezel 0.0305·SW; titanium rail
   0.0213·SW; screen corner radius 0.1341·SW. Border T = 0.0518·SW, so the device is
   1.1036·SW wide and 2.2705·SW tall — that is the aspect-ratio below. Percentages
   here are of the DEVICE width, i.e. the spec fraction divided by 1.1036.
   Container query units make 1cqw = 1% of the device width, which is what lets the
   rail be shaded by distance inward (see .phone) rather than with a flat gradient. */
.phone-media{container-type:inline-size;width:100%;max-width:222px}
.phone{position:relative;aspect-ratio:1.1036/2.2705;
  --rail:1.930cqw;              /* 0.0213·SW */
  --border:4.694cqw;            /* rail + black bezel = T */
  border-radius:16.85% / 8.19%; /* (screen radius + T) as % of device w / h */
  background:#8E9195;
  /* distance-inward metallic ramp: each inset ring follows the rounded corners, so the
     specular highlight lands ON the visible rail and wraps the corners correctly.
     A left-to-right gradient would hide the highlight under the black bezel. */
  box-shadow:
    inset 0 0 0 calc(var(--rail)*.06) rgb(108,110,114),
    inset 0 0 0 calc(var(--rail)*.16) rgb(172,175,180),
    inset 0 0 0 calc(var(--rail)*.30) rgb(240,242,245),
    inset 0 0 0 calc(var(--rail)*.50) rgb(214,216,220),
    inset 0 0 0 calc(var(--rail)*.70) rgb(190,193,198),
    inset 0 0 0 calc(var(--rail)*.86) rgb(160,163,168),
    inset 0 0 0 var(--rail) rgb(112,114,119);
  filter:drop-shadow(calc(var(--lx,0)*1.1cqw) calc(var(--ly,1)*1.1cqw) 1.9cqw rgba(12,14,20,.28)) drop-shadow(calc(var(--lx,0)*2.8cqw) calc(var(--ly,1)*2.8cqw) 4.7cqw rgba(12,14,20,.20))}   /* --lx/--ly: cursor-light.js */
/* key light from the upper left, so the frame is not symmetrical and synthetic.
   Only visible over the rail — the glass layer covers the middle. */
.phone::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:1;
  background:linear-gradient(var(--la,152deg),rgba(255,255,255,.34),rgba(255,255,255,0) 30%,rgba(0,0,0,0) 64%,rgba(0,0,0,.18))}
/* black glass, inset by the rail; radius = screen radius + bezel */
.phone::after{content:"";position:absolute;inset:var(--rail);z-index:2;pointer-events:none;
  border-radius:14.92% / 7.25%;background:#08080A;
  box-shadow:inset 0 0 0 1px rgba(60,61,64,.9)}
.phone-screen{position:absolute;inset:var(--border);z-index:3;overflow:hidden;background:#000;
  border-radius:12.15% / 5.91%}
.phone-screen img,.phone-screen video{position:absolute;inset:0;width:100%;height:100%;
  object-fit:cover;object-position:top center}
/* Sources within ~5% of 9:19.5 are stretched rather than cropped, so nothing is lost
   off the bottom of the screen. build.js decides this per source — see screenFit(). */
.phone-screen img[data-fit=fill]{object-fit:fill}
/* The still screens are only ~300px wide at source, so on a Retina display they are
   being upscaled. A gentle unsharp mask restores edge definition on the upscale — it
   cannot invent detail, only re-crisp what is there. Videos are already sharp, so the
   filter is scoped to images. */
.phone-screen img{filter:url(#screenSharpen)}
/* Dynamic Island: 0.3186 × 0.0915 of SW, sitting 0.0274·SW below the screen top */
.phone-island{position:absolute;z-index:4;left:50%;transform:translateX(-50%);
  top:7.18cqw;width:28.87cqw;height:8.29cqw;border-radius:999px;background:#06060A}
.phone-island::after{content:"";position:absolute;right:19%;top:50%;transform:translateY(-50%);
  width:2.1cqw;height:2.1cqw;border-radius:50%;background:radial-gradient(circle at 36% 32%,#243042,#0A0C12 70%)}
/* side buttons. The inner end fades to the rail colour so they read as tucked under
   it rather than pasted on top (a child can't paint behind its parent's background). */
.phone-btn{position:absolute;z-index:0}
.phone-btn.l{left:-.97cqw;width:2.4cqw;border-radius:.6cqw 0 0 .6cqw;
  background:linear-gradient(90deg,#5C5F63,#9A9DA1 46%,rgba(150,153,157,0))}
.phone-btn.r{right:-.97cqw;width:2.4cqw;border-radius:0 .6cqw .6cqw 0;
  background:linear-gradient(270deg,#5C5F63,#9A9DA1 46%,rgba(150,153,157,0))}
.phone-btn.action{top:16%;height:4.2%}
.phone-btn.volup{top:23%;height:6.4%}
.phone-btn.voldn{top:31%;height:6.4%}
.phone-btn.power{top:24%;height:9%}
.phone-btn.camera{top:36%;height:4.6%}
@media (max-width:760px){.phone-media{max-width:178px}}
/* DEPTH (her 2026-11-23: "some depth to these images, like some mild like shadowing ... just like super mild ... a little bit more polish in
   the presentation of these phone bezels"; her pick: "Probably the more depth the better. So maybe B."): the phone rests on the page, a
   tight contact shadow, a middle one and a wide faint one, a little below. Drawn as the frame's own outer box-shadow (no filter, nothing
   animates), so a moving phone costs nothing extra. On dark grounds a black shadow vanishes, so there a hairline lighter rim lifts the frame */
html .phone{isolation:isolate;filter:none;
  --rings:inset 0 0 0 calc(var(--rail)*.06) rgb(108,110,114),inset 0 0 0 calc(var(--rail)*.16) rgb(172,175,180),inset 0 0 0 calc(var(--rail)*.30) rgb(240,242,245),inset 0 0 0 calc(var(--rail)*.50) rgb(214,216,220),inset 0 0 0 calc(var(--rail)*.70) rgb(190,193,198),inset 0 0 0 calc(var(--rail)*.86) rgb(160,163,168),inset 0 0 0 var(--rail) rgb(112,114,119);
  --lift:0 .8cqw 1.8cqw rgba(12,14,20,.22),0 3cqw 7cqw -1cqw rgba(12,14,20,.16),0 10cqw 22cqw -4cqw rgba(12,14,20,.28);
  box-shadow:var(--rings),var(--lift)}
html:is([data-theme=night],[data-look=dark]) .phone,html .viewer .phone{--lift:0 0 0 1px rgba(255,255,255,.12),0 .8cqw 1.8cqw rgba(0,0,0,.6),0 3cqw 7cqw -1cqw rgba(0,0,0,.5),0 10cqw 22cqw -4cqw rgba(0,0,0,.7)}`;

/* the tweakers' saved values (data/tweaks.json, written by the dev server's /__tweak when she presses
   Save) become each visual's defaults. Missing file = the hand-set defaults. */
const TWEAKS = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'tweaks.json'), 'utf8')); } catch (e) { return {}; } })();
function swipeTweaks() {
  const t = TWEAKS['swipe-deck']; if (!t) return '';
  const u = { aw: '--sd-aw', ah: '--sd-ah', side: '--sd-side', gap: '--sd-gap', peek: '--sd-peek', settle: '--sd-settle', radius: '--sd-radius', bg: '--sd-bg',
    dh: '--sd-dh', dw: '--sd-dw', lane: '--sd-lane', tgap: '--sd-tgap', tw: '--sd-tw', ease: '--sd-ease', gmax: '--sd-gmax', commit: '--sd-commit', flick: '--sd-flick', wpush: '--sd-wpush' };
  const decl = Object.entries(t).filter(([k, v]) => u[k] && /^[#\w.%-]+$/.test(String(v))).map(([k, v]) => u[k] + ':' + v).join(';');
  return decl ? '.work-sec{' + decl + '}' : '';
}
/* THE PHONE HERO FRAME (her 2026-10-24: "something about the mobile hero doesn't sit well"): the hero fills the
   first screen, one spacing scale, accent on one thing, wordmark on the copy's left edge. Every number is a dial
   in studies/tweaker-hero/; Save writes data/tweaks.json['hero-frame'] and these become the defaults. */
/* the Ɛ-shaped ampersands (her "looks like a 3", then "the and with the two ticks, one on top and bottom" and "this
   doesnt seem to fit the font", 2026-11-19: the italic serifs were out): upright geometric sans at the heading's 600,
   each an Ɛ with a t whose stem ticks out at the top and bottom. Only the &-glyph is fetched (text=%26, ~2KB). */
const AMP_FONTS = ['Albert Sans', 'Space Grotesk', 'Archivo', 'Gabarito', 'Syne'];
const AMP = Object.assign({ font: 'Albert Sans', size: 1, drop: 0, gap: 0 }, TWEAKS['amp'] || {});
const ampLink = f => `<link href="https://fonts.googleapis.com/css2?family=${f.replace(/ /g, '+')}:wght@600&text=%26&display=swap" rel="stylesheet">`;
/* SELECTED WORK HOVER (her 2026-11-19: "If I go to hover over a project in my selected work I dont need the other
   projects to be visible"; then "i dont like it disappearing in vertical scroll … maybe just blur them out", "The case
   study hovering this only applies to the vertical scrolling", and "when im still and hovering, the state is on. when i
   start scrolling the state is off"): the list view only, the others blurred, never while the page moves. The options
   and dials live in studies/tweaker-hover/; Save writes data/tweaks.json
   'work-hover' and these become the defaults. */
/* mode 'off' (her 2026-11-22: "remove the screen dimming thing on my website when i hover to highlight a screen"): the hovered
   project keeps its highlight wash; the others no longer dim */
const WORK_HOVER = Object.assign({ mode: 'off', op: 0.45, blur: 0, scale: 1.02, ms: 320, delay: 140, settle: 250, wash: true }, TWEAKS['work-hover'] || {});
const HERO_FRAME = Object.assign({ heroH: 100, top: 112, bottom: 40, ebGap: 12, nameGap: 24, bioGap: 40, btnLow: false, accent: 'eyebrow', wm: 4, cave: .84, dark: .82, dent: .8, pressIn: 80, back: 600 }, TWEAKS['hero-frame'] || {});
function heroFrameVars() {
  const h = HERO_FRAME, n = k => Number(h[k]) || 0;
  return `@supports (height:1svh){.hero{--hx-h:${n('heroH')}svh}}.hero{--hx-h:${n('heroH')}vh;--hx-top:${n('top')}px;--hx-bottom:${n('bottom')}px;--hx-eb:${n('ebGap')}px;--hx-name:${n('nameGap')}px;--hx-bio:${n('bioGap')}px}:root{--hx-wm:${n('wm')}px;--clay-cave:${n('cave')};--clay-dark:${n('dark')};--clay-dent:${n('dent')};--clay-in:${n('pressIn')}ms;--clay-back:${n('back')}ms}`;
}
function makeCSS() {
  const c = theme.colors, g = theme.glass, f = theme.fonts, r = theme.radii, m = theme.motion;
  return `
:root{
${Object.entries(c).map(([k, v]) => `  --${k}:${v};`).join('\n')}
  --edge-rgb:${rgbTriplet(c['bg-base'])};
  --font-display:${f.display};
  --font-body:${f.body};
  --font-utility:${f.utility};
  --font-hand:${f.hand};
  --r-card:${r.card};--r-media:${r.media};--r-pill:${r.pill};
  --motion-fast:${m.fast};--motion-base:${m.base};--motion-slow:${m.slow};
  --ease-standard:${m['ease-standard']};--ease-enter:${m['ease-enter']};
  --space:${theme.space};
  --glass-grad-a:rgba(255,255,255,.50);--glass-bg:${g['light-bg']};--glass-grad-b:rgba(255,255,255,.26);
  --glass-border:${g['light-border']};
  --glass-cres-top:rgba(255,255,255,.98);--glass-cres-bottom:rgba(255,255,255,.62);
  --glass-cres-side:rgba(255,255,255,.42);--glass-glow:rgba(255,255,255,.16);--glass-prism-o:.9;
  color-scheme:light;
}
/* ---- night mode: the same site moved onto its deep-green surface. Every value here
   lives in data/theme.json under "night" — resampled LIGHTER rust/teal so all text
   pairings hold WCAG AA on the dark grounds (checked in-session 2026-08-19). The
   attribute is stamped on <html> before first paint by the boot script in <head>
   (stored choice first, otherwise the viewer's own sunrise/sunset). */
[data-theme="night"]{
${Object.entries(theme.night.colors).map(([k, v]) => `  --${k}:${v};`).join('\n')}
  --edge-rgb:${rgbTriplet(theme.night.colors['bg-base'])};
  --glass-grad-a:${theme.night.glass['grad-a']};--glass-bg:${theme.night.glass.bg};--glass-grad-b:${theme.night.glass['grad-b']};
  --glass-border:${theme.night.glass.border};
  --glass-cres-top:${theme.night.glass['cres-top']};--glass-cres-bottom:${theme.night.glass['cres-bottom']};
  --glass-cres-side:${theme.night.glass['cres-side']};--glass-glow:${theme.night.glass.glow};--glass-prism-o:${theme.night.glass['prism-o']};
  color-scheme:dark;
}
/* the theme switch: where the browser has the View Transitions API the crossing is ONE
   composited cross-fade of two full-page snapshots — no per-element work at all. The
   .theme-anim class below is the fallback for engines without it: every surface
   transitions its own paint, minus box-shadow (repainting every shadowed card's spread
   each frame was most of the lag she named 2026-08-25). Both paths are skipped under
   reduced motion by the toggle JS. */
::view-transition-old(root),::view-transition-new(root){
  animation-duration:520ms;animation-timing-function:var(--ease-standard)}
.theme-anim,.theme-anim *,.theme-anim *::before,.theme-anim *::after{
  transition:background-color 600ms var(--ease-standard),color 600ms var(--ease-standard),
    border-color 600ms var(--ease-standard),
    opacity 600ms var(--ease-standard) !important}
/* Her hand, as a typeface — cut from the sheets in story-src by tools/make-hand-font.js.
   Self-hosted and tiny (14kb), so it is fetched from the same origin as the page and there is
   no third party in the critical path for the one line of copy the hero exists to deliver.
   swap, not block: the fallback is a rounded system face at a similar x-height, and a
   sentence that arrives late in the wrong face beats a sentence that is invisible for 3s. */
@font-face{font-family:'Madhu Hand';font-style:normal;font-weight:400;font-display:swap;
  src:url(assets/fonts/madhu-hand.woff?v=${BUILD_V}) format('woff')}
/* madhu-hand.ttf ships beside it but is deliberately NOT listed here. WOFF is the same
   outlines compressed and every browser since IE9 reads it, so a second src only gets both
   files fetched. The .ttf is there to be downloaded and installed — it is her typeface, and
   she should be able to use it in Figma. */
*{margin:0;padding:0;box-sizing:border-box}
html{scroll-behavior:smooth}
body{background:var(--bg-base);color:var(--text-primary);font-family:var(--font-body);-webkit-font-smoothing:antialiased;overflow-x:hidden}
img,video{max-width:100%;display:block}
a{color:inherit}
/* site-wide typography rule: never a single word alone on the last line. build.js ties
   the last two words of every string together (see typo()); text-wrap:pretty asks the
   browser to avoid widows everywhere else it can. */
.nw{white-space:nowrap}
p,h1,h2,h3,li,figcaption,blockquote{text-wrap:pretty}
.svg-defs{position:absolute;width:0;height:0;overflow:hidden}

/* ------------------------------------------------ cursor
   A small solid dot. On a case-study card it does three quick flips and then rolls out
   into a pill offering "I'm curious".
   Three layers, because each needs its own transform: .dc is positioned by JS, .dc-spin
   owns the flips, .dc-body owns the shape. Stacking them on one element would mean the
   follow, the turn and the roll-out all fighting over 'transform'.
   dc-on is set by JS only, and only for a fine pointer, so if the script never runs or
   the visitor is on a touch device the real cursor is never taken away. */
body.dc-on,body.dc-on a,body.dc-on button,body.dc-on [role=tab]{cursor:none}
.dc{position:fixed;left:0;top:0;z-index:9999;pointer-events:none;opacity:0;
  will-change:transform;transition:opacity .25s linear}
.dc.live{opacity:1}.dc.live.on-ui{opacity:0;transition:none}
.dc-spin{position:absolute;left:0;top:0;transform:translate(-50%,-50%);transform-style:preserve-3d}
/* a solid circle has no features, so a spin would be invisible — rotateY works because
   the disc foreshortens to a line and back on each half turn */
.dc.turning .dc-spin{animation:dcTurn .5s cubic-bezier(.5,0,.5,1)}
@keyframes dcTurn{
  from{transform:translate(-50%,-50%) rotateY(0deg)}
  to{transform:translate(-50%,-50%) rotateY(1080deg)}}
.dc-body{height:13px;width:13px;border-radius:999px;background:var(--accent);
  display:flex;align-items:center;justify-content:center;overflow:hidden;white-space:nowrap;
  box-shadow:0 2px 8px rgba(38,51,47,.22);
  transition:width .34s var(--ease-enter),height .34s var(--ease-enter),background .2s linear}
/* night: the dot trades terracotta for the ink blue (2026-08-19 her ask). Night's
   ink-blue is a light value, so the dark bg-base label on the pill still reads. */
[data-theme="night"] .dc-body{background:var(--accent)}   /* the site blue, day and night (her rule "one cursor colour everywhere: the site blue"; 2026-11-19 "im curious is still white": night's --ink-blue is near-white) */
.dc-body span{opacity:0;transition:opacity .16s linear;padding:0 16px;
  font-family:var(--font-utility);font-weight:500;font-size:.75rem;letter-spacing:.16em;
  text-transform:uppercase;color:var(--bg-base)}
/* the pill animates width, so it can't be auto — the cursor code measures the label
   at hover time and pins the target width in --dc-pill-w (140px is "I'm curious") */
.dc.pill .dc-body{width:var(--dc-pill-w,140px);height:34px}
.dc.pill .dc-body span{opacity:1;transition-delay:.1s}
.dc.go .dc-spin{animation:dcGo .34s var(--ease-standard) forwards}
/* CASE STUDIES: THE OPEN RING (her 2026-10-27: "on my case studies you have an open mouse so you can circle things youre
   explaining. the home page is closed dot though"). Every case study gets the walkthrough pages' scalloped ring (same size,
   colour and stroke); the home page keeps the closed dot. Arriving on a case study, the dot OPENS into the ring: it grows
   from the dot's size while its fill drains away. The "I'm curious" pill still rolls out of it over a card */
.cur-open .dc-body{width:42px;height:42px;background:transparent url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><path d='M97.2 50.0L96.5 52.4L94.7 54.7L92.5 56.7L90.5 58.6L89.4 60.6L89.4 62.8L90.2 65.4L91.1 68.3L91.5 71.2L90.9 73.6L89.1 75.4L86.4 76.4L83.4 77.1L80.8 77.7L78.8 78.8L77.7 80.8L77.1 83.4L76.4 86.4L75.4 89.1L73.6 90.9L71.2 91.5L68.3 91.1L65.4 90.2L62.8 89.4L60.6 89.4L58.6 90.5L56.7 92.5L54.7 94.7L52.4 96.5L50.0 97.2L47.6 96.5L45.3 94.7L43.3 92.5L41.4 90.5L39.4 89.4L37.2 89.4L34.6 90.2L31.7 91.1L28.8 91.5L26.4 90.9L24.6 89.1L23.6 86.4L22.9 83.4L22.3 80.8L21.2 78.8L19.2 77.7L16.6 77.1L13.6 76.4L10.9 75.4L9.1 73.6L8.5 71.2L8.9 68.3L9.8 65.4L10.6 62.8L10.6 60.6L9.5 58.6L7.5 56.7L5.3 54.7L3.5 52.4L2.8 50.0L3.5 47.6L5.3 45.3L7.5 43.3L9.5 41.4L10.6 39.4L10.6 37.2L9.8 34.6L8.9 31.7L8.5 28.8L9.1 26.4L10.9 24.6L13.6 23.6L16.6 22.9L19.2 22.3L21.2 21.2L22.3 19.2L22.9 16.6L23.6 13.6L24.6 10.9L26.4 9.1L28.8 8.5L31.7 8.9L34.6 9.8L37.2 10.6L39.4 10.6L41.4 9.5L43.3 7.5L45.3 5.3L47.6 3.5L50.0 2.8L52.4 3.5L54.7 5.3L56.7 7.5L58.6 9.5L60.6 10.6L62.8 10.6L65.4 9.8L68.3 8.9L71.2 8.5L73.6 9.1L75.4 10.9L76.4 13.6L77.1 16.6L77.7 19.2L78.8 21.2L80.8 22.3L83.4 22.9L86.4 23.6L89.1 24.6L90.9 26.4L91.5 28.8L91.1 31.7L90.2 34.6L89.4 37.2L89.4 39.4L90.5 41.4L92.5 43.3L94.7 45.3L96.5 47.6L97.2 50.0Z' fill='none' stroke='%238fb2f2' stroke-width='4'/></svg>") center/100% 100% no-repeat;box-shadow:none;
  transition:width .5s var(--ease-enter),height .5s var(--ease-enter),background-color .45s linear}
.cur-open .dc:not(.opened) .dc-body{width:13px;height:13px;background-color:var(--accent)}   /* one cursor colour everywhere: the site blue (her 2026-10-27: "make sure the cursors are the same color") */
.cur-open .dc.pill .dc-body{width:var(--dc-pill-w,140px);height:34px;background:var(--accent)}
@keyframes dcGo{
  from{transform:translate(-50%,-50%) scale(1);opacity:1}
  to{transform:translate(-50%,-50%) scale(1.35);opacity:0}}
@media (hover:none),(pointer:coarse){.dc{display:none}body.dc-on{cursor:auto}}

/* Brushed colour across the cream field + paper grain.
   This was three big radial-gradients standing in for warm light. She asked for "no
   gradients — think more paint strokes texture", so it is now her own brush swatch: the
   texture is an alpha-only mask (tools/make-paint-wash.js strips the swatch's own shading
   and mirror-quilts it so it tiles), and the COLOUR comes from a palette token painted
   through it. Retune the wash by editing --accent-wash, not the PNG. */
.atmosphere{position:fixed;inset:0;pointer-events:none;z-index:0;
  background:var(--accent-wash);opacity:.55;
  -webkit-mask:url(assets/hero/paint-wash.png?v=${BUILD_V}) repeat center/504px 2032px;
  mask:url(assets/hero/paint-wash.png?v=${BUILD_V}) repeat center/504px 2032px}
body::after{content:"";position:fixed;inset:0;pointer-events:none;z-index:60;opacity:.045;
  background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='240'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")}

/* chalk underline in fern */
.chalk-line{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='9' viewBox='0 0 140 9'%3E%3Cfilter id='c' x='-10%25' y='-150%25' width='120%25' height='400%25'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.14 0.9' numOctaves='2' seed='7'/%3E%3CfeDisplacementMap in='SourceGraphic' scale='4'/%3E%3C/filter%3E%3Cpath d='M3 5 Q 35 3.5 70 4.5 T 137 4.5' fill='none' stroke='%231B6E49' stroke-width='2.6' stroke-linecap='round' stroke-dasharray='9 2 14 3 6 2 11 2' filter='url(%23c)' opacity='.85'/%3E%3C/svg%3E");
  background-repeat:repeat-x;background-position:left bottom;background-size:140px 9px;padding-bottom:.14em}

/* ------------------------------------------------ liquid glass
   Four things make glass read as glass, and the old version only had one of them:
   1. it bends what is behind it       → backdrop-filter:url(#glassWarp), a low-frequency
                                         feDisplacementMap, so edges of things behind
                                         the panel visibly shift
   2. light catches the top and bottom → bright inset crescents, not a flat 1px line
   3. the rim splits light like a prism→ a faint conic rainbow masked to the edge only
   4. it is never perfectly still      → a slow, tiny float
   No sweeping shimmer on hover — it read as a swipe effect, not as a material. */
.glass{
  position:relative;
  background:linear-gradient(150deg, var(--glass-grad-a) 0%, var(--glass-bg) 52%, var(--glass-grad-b) 100%);
  -webkit-backdrop-filter:blur(${g.blur}) saturate(${g.saturate});
  backdrop-filter:blur(${g.blur}) saturate(${g.saturate});
  border:1px solid var(--glass-border);
  box-shadow:
    inset 0 1.5px 1.5px -1px var(--glass-cres-top),
    inset 0 -2px 2px -1px var(--glass-cres-bottom),
    inset 1.5px 0 2px -1px var(--glass-cres-side),
    inset -1.5px 0 2px -1px var(--glass-cres-side),
    inset 0 0 18px var(--glass-glow),
    0 10px 30px var(--shadow-soft);
}
/* the prism rim. Sits on the edge only, so the middle of the panel stays clean. */
.glass::after,.theme-toggle .tt-rim{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:0;
  background:conic-gradient(from 38deg,
    rgba(255,255,255,0) 0deg, rgba(255,120,128,.34) 22deg, rgba(255,214,96,.30) 42deg,
    rgba(126,240,186,.26) 62deg, rgba(112,178,255,.34) 82deg, rgba(192,152,255,.24) 102deg,
    rgba(255,255,255,0) 128deg);
  -webkit-mask:linear-gradient(#000,#000) content-box exclude,linear-gradient(#000,#000);
  mask:linear-gradient(#000,#000) content-box exclude,linear-gradient(#000,#000);
  padding:1.5px;mix-blend-mode:screen;opacity:var(--glass-prism-o)}
.glass>*{position:relative;z-index:1}
/* .glass-dark and .float were both dropped with the button rework and are not referenced by
   any markup or script. .glass-dark existed only for the case-study tags, which are now
   chips from the button system; .float was the slow bob on the hero CTAs, which the control
   sheet rules out — a flat control that drifts contradicts "solid fills only". The glass
   material itself is untouched and still carries the nav and the panels. */

/* ------------------------------------------------ buttons
   From Madhu's control sheet. The governing note on it is "solid fills only — the label
   always sits on flat colour, so it stays readable. The watercolour lives in the artwork,
   not in the controls." So everything a control could borrow from the hero — glass, paint
   texture, the drawn ink outline, drop shadows — is deliberately absent. A button is a
   flat fill or a flat outline, and nothing else. The art and the UI stay separate.

   Three ranks, in order of how loud they are:
     .solid    terracotta fill, cream label     — one per view, the thing to actually do
     .outline  terracotta line, terracotta label — the alternative
     .teal     baby-teal line, teal label        — quiet; case studies, tags, icons

   Labels are uppercase and widely letterspaced, so the glyph count is small and the
   letterforms carry the weight — which is why the size steps below move padding and
   tracking together rather than just font-size. */
.btn{font-family:var(--font-utility);font-weight:500;font-size:.75rem;letter-spacing:.14em;
  text-transform:uppercase;text-decoration:none;white-space:nowrap;
  padding:0 26px;border-radius:var(--r-pill);min-height:48px;
  display:inline-flex;align-items:center;justify-content:center;gap:10px;
  border:1.5px solid transparent;background:none;color:var(--text-primary);
  cursor:pointer;position:relative;
  transition:background-color var(--motion-fast) var(--ease-standard),
             border-color var(--motion-fast) var(--ease-standard),
             color var(--motion-fast) var(--ease-standard)}

/* buttons used to swap into her handwriting on hover (2026-08-19); she turned it off 2026-10-23 ("I don't like the
   hover handwriting feature on my buttons"). The nav links keep theirs. */

/* PRIMARY. The hover and pressed steps are the accent walked down in value, not the accent
   plus a shadow — on a flat control the only honest way to show depression is that the
   colour gets heavier. --accent-deep is already the bottom of that walk, so pressed lands
   there and hover sits between the two. */
.btn.solid{background:var(--accent);color:var(--text-on-accent)}
.btn.solid:hover{background:var(--accent-press)}
.btn.solid:active{background:var(--accent-deep)}

/* SECONDARY. Fills with --accent-press rather than --accent on hover: a cream label on the
   plain accent measures 4.47:1, which is a hair under the 4.5 small text wants, and the
   hover state is supposed to be the darker one anyway. */
.btn.outline{border-color:var(--accent);color:var(--accent)}
.btn.outline:hover{background:var(--accent-press);border-color:var(--accent-press);color:var(--text-on-accent)}
.btn.outline:active{background:var(--accent-deep);border-color:var(--accent-deep);color:var(--text-on-accent)}

/* TERTIARY — the baby teal. The LINE is --teal-baby and the LABEL is --ink-blue, which is
   what the sheet shows and is also the only version that passes contrast: baby teal is a
   tint, and a tint that reads correctly as a 1.5px line on cream is far too pale to set
   small letterspaced type in. On hover the line fills and the label flips to cream.
   The hover fill is --ink-blue and not --teal-baby for the same reason: a cream label on
   baby teal is only 3.6:1, whereas on the full ink-blue it is 5.4:1. */
.btn.teal{border-color:var(--teal-baby);color:var(--ink-blue)}
.btn.teal:hover{background:var(--ink-blue);border-color:var(--ink-blue);color:var(--text-on-accent)}
.btn.teal:active{background:var(--bg-deep);border-color:var(--bg-deep);color:var(--text-on-deep)}

/* SIZES */
.btn.sm{min-height:38px;padding:0 20px;font-size:.75rem;letter-spacing:.12em}
nav.bar .btn.sm{min-height:42px;padding:0 22px;font-size:.76rem}
.btn.lg{min-height:62px;padding:0 40px;font-size:.9rem;letter-spacing:.16em}

/* ICON — a circle, so it is sized rather than padded. aspect-ratio keeps it round whatever
   the min-height above resolves to. */
.btn.icon{padding:0;width:56px;min-width:56px;height:56px;min-height:56px;aspect-ratio:1;
  border-radius:50%;font-size:1rem;letter-spacing:0}
.btn.icon.sm{width:42px;min-width:42px;height:42px;min-height:42px;font-size:.85rem}

/* CHIP — a label, not a control: no hover state and no pointer, because nothing happens
   when you click it. Two jobs, so the dot is opt-in rather than built in:
     .chip        taxonomy — the three tags under a case study title
     .chip.live   status   — "OPEN TO WORK", where the dot is the point
   A dot on every case-study tag would read as three bullet points in a row. */
.chip{font-family:var(--font-utility);font-weight:500;font-size:.75rem;letter-spacing:.13em;
  text-transform:uppercase;display:inline-flex;align-items:center;gap:10px;
  padding:0 20px;min-height:40px;border-radius:var(--r-pill);
  border:1.5px solid var(--teal-baby);color:var(--ink-blue)}
.chip.live::before{content:"";width:7px;height:7px;border-radius:50%;background:var(--teal-baby);flex:none}
.chip.accent{border-color:var(--accent-baby);color:var(--accent)}
.chip.accent.live::before{background:var(--accent)}

/* LINK — the quietest rank. The rule is drawn with a border rather than text-decoration so
   it sits clear of the letterforms and can animate its colour independently. */
.btn-link{font-family:var(--font-utility);font-weight:500;font-size:.78rem;letter-spacing:.14em;
  text-transform:uppercase;text-decoration:none;color:var(--accent);cursor:pointer;
  display:inline-flex;align-items:center;gap:12px;padding-bottom:7px;
  border-bottom:1.5px solid var(--accent);background:none;
  transition:color var(--motion-fast) var(--ease-standard),
             border-color var(--motion-fast) var(--ease-standard),
             gap var(--motion-fast) var(--ease-standard)}
.btn-link:hover{color:var(--accent-deep);border-color:var(--accent-deep);gap:18px}
.btn-link.teal{color:var(--ink-blue);border-color:var(--teal-baby)}
.btn-link.teal:hover{color:var(--ink-blue);border-color:var(--ink-blue)}

/* DISABLED. Colour only — a disabled control must still be legible enough to read what it
   would have done, so this is the accent desaturated toward the paper rather than made
   transparent (which would let the blooms show through a control). */
.btn[disabled],.btn[aria-disabled="true"]{background:var(--accent-mute);border-color:transparent;
  color:var(--bg-raised);cursor:not-allowed;pointer-events:none}

/* FOCUS. One ring for every control on the site, teal so it never disappears against a
   terracotta fill, and offset so it reads as a ring around the button rather than as part
   of its outline. */
.btn:focus-visible,.btn-link:focus-visible{outline:2px solid var(--ink-blue);outline-offset:3px}

/* On the dark case-study bands the terracotta line is too close in value to the ground, so
   both quiet ranks switch to the cream inks that are already used for type down there. */
.on-deep .btn.outline,.btn.outline.on-deep{border-color:var(--text-on-deep-secondary);color:var(--text-on-deep)}
.on-deep .btn.outline:hover,.btn.outline.on-deep:hover{background:var(--text-on-deep);color:var(--bg-deep)}
.on-deep .chip,.chip.on-deep{border-color:var(--line-on-deep);color:var(--text-on-deep-secondary)}
.on-deep .chip::before,.chip.on-deep::before{background:var(--text-on-deep-secondary)}

/* nothing may widen the page sideways: on iPhone a single element past the right edge zooms the WHOLE page out.
   clip (not hidden) so position:sticky keeps working */
html,body{overflow-x:clip}
/* ------------------------------------------------ nav */
.nav-wrap{position:fixed;top:14px;left:0;right:0;z-index:50;display:flex;justify-content:center;padding:0 16px}
/* STANDING RULE (her ask 2026-10-23, then "all across my page, not just the driftwood retention
   page"): the nav behaves EXACTLY like the walkthrough pages' pill (walkthrough.js .nav-away) —
   slides up and fades while reading down, drops back after a real scroll up or when the pointer
   comes near the top. Same curve and timing as the pill. app.js toggles .nav-hidden. */
.nav-wrap{transition:transform .6s cubic-bezier(.22,1,.36,1),opacity .5s ease}
.nav-wrap.nav-hidden{transform:translateY(-160%);opacity:0;pointer-events:none}
/* inside the phone REELS (html.reels-on, one project per screen) the nav stays away, scrolling up included: paging
   back a project is not "going back up the page" (her ask 2026-10-24) */
html.reels-on .nav-wrap{transform:translateY(-160%);opacity:0;pointer-events:none}
/* never two say hey!s on screen (her ask 2026-10-23): the nav's steps aside while the hero's is in view, and the pill
   CLOSES UP around the wordmark and links instead of keeping an empty stretch ("the nav bar looks empty without the
   say hey"). app.js measures that compact width into --nav-compact; scrolling past the hero opens it back out. */
nav.bar{transition:max-width .5s cubic-bezier(.22,1,.36,1)}
.nav-wrap .bar>.btn.sm{max-width:140px;transition:opacity .3s var(--ease-standard),transform .3s var(--ease-standard),max-width .5s cubic-bezier(.22,1,.36,1),padding .5s cubic-bezier(.22,1,.36,1),visibility 0s linear 0s}
body.hero-cta-on nav.bar{max-width:var(--nav-compact,820px)}
body.hero-cta-on .nav-wrap .bar>.btn.sm{opacity:0;transform:scale(.9);visibility:hidden;pointer-events:none;max-width:0;padding-left:0;padding-right:0;border-width:0;overflow:hidden;
  transition:opacity .25s var(--ease-standard),transform .25s var(--ease-standard),max-width .5s cubic-bezier(.22,1,.36,1),padding .5s cubic-bezier(.22,1,.36,1),visibility 0s linear .5s}
nav.bar{display:flex;align-items:center;gap:6px;padding:6px 6px 6px 20px;border-radius:var(--r-pill);max-width:820px;width:100%;justify-content:space-between}
/* The SVG displacement warp lives on the nav and on the company chips, and nowhere else.
   Every element carrying backdrop-filter:url() costs a full backdrop snapshot + turbulence +
   displacement pass, and there were twelve of them once (nav, every button, every chip, the
   play button), which is why this is a list and not a property of .glass. The nav has always
   been on it. The four company chips joined it 2026-08-12, at her ask — they carried .glass
   already, but .glass without the warp is a frosted pill, and a frosted pill on flat cream
   has nothing to frost. What was missing was the one thing that reads as glass rather than as
   translucency: the edges of what is behind it moving as it passes.
   Six warped elements, all static filters. Do not promote this to .glass. The sixth is
   the day/night toggle (2026-08-19: "make it the same style as the nav bar at the top") —
   a second fixed pill, so it reads as the nav's counterweight in the opposite corner. */
nav.bar.glass,.w-chip.glass,.theme-toggle.glass{backdrop-filter:url(#glassWarp) blur(${g.blur}) saturate(${g.saturate})}
.wordmark{font-family:var(--font-display);font-size:1.55rem;letter-spacing:.02em;text-decoration:none;color:var(--text-primary);margin-right:8px;white-space:nowrap}
.nav-links{display:flex;gap:2px;align-items:center}
/* header type a step up (2026-10-13, "the font on my website header is too small") */
.nav-links a,.theme-toggle{font-family:var(--font-utility);font-size:.88rem;letter-spacing:.05em;text-decoration:none;color:var(--text-secondary);
  padding:10px 13px;border-radius:var(--r-pill);transition:color var(--motion-fast) var(--ease-standard),background var(--motion-fast) var(--ease-standard)}
/* hover keeps the color shift only — the wash pill left with the handwriting swap
   (2026-08-19: "remove the hover highlight thing. just do the text") */
.nav-links a:hover,.nav-links a:focus-visible,.theme-toggle:hover,.theme-toggle:focus-visible{color:var(--accent-deep)}
/* ---- the day/night label (2026-08-19 her ask). The label names the mode you'll GET:
   in day it reads "night mode", click it and the site crosses over and the label flips.
   Both faces are CSS content keyed off [data-theme] so the right words are painted
   before any JS runs; the sans face is the ::before, and the ::after is the same
   handwriting swap every other control gets. */
.theme-toggle{position:fixed;left:18px;bottom:18px;z-index:80;cursor:pointer;white-space:nowrap;
  /* (2026-08-19 her ask) the toggle leaves the nav bar for the bottom-left corner — fixed,
     so day/night is reachable from anywhere without riding the bar, and the phone bar gets
     its width back. Bottom-LEFT because the right is spoken for: the pot stands above the
     footer on the right and say-hey caps the bar. It wears the nav's glass, not the sheet's
     flat fill (2026-08-19: "make it the same style as the nav bar at the top") — the ONE
     control allowed to, because like the nav it is a fixed pill floating over whatever
     scrolls beneath it, and a flat fill pinned over moving content read as a sticker. The
     material comes from .glass on the markup plus the warp list above; the prism rim, which
     .glass normally draws with ::after, lives on a real child (.tt-rim) here because ::after
     is spoken for below — it is the handwriting face. */
  padding:12px 18px}
/* (2026-08-25, second pass: "the line looks weird… I don't like how thick it is… it looks
   messy"). The rim still names the mode the button will GIVE you — rust ringing "Night
   Mode", night-blue ringing "Day Mode" — but the 2px full-strength band read as a frame
   fighting a grey label. Now it is a HAIRLINE at half strength and the LABEL takes the
   same ink as its ring, so line and word read as one control: matched, quiet, and still
   the only coloured pill in that corner. Both key off [data-theme] so everything flips
   together. Day ink is --accent (4.7:1 on cream); night ink is night's --ink-blue. */
.theme-toggle{color:var(--accent)}
.theme-toggle .tt-rim{background:rgba(176,69,22,.5);mix-blend-mode:normal;opacity:1;padding:1px}
[data-theme="night"] .theme-toggle{color:var(--ink-blue)}
[data-theme="night"] .theme-toggle .tt-rim{background:rgba(133,196,214,.55)}
.theme-toggle::before{content:"Night Mode"}
[data-theme="night"] .theme-toggle::before{content:"Day Mode"}
.theme-toggle::after{content:"Night Mode";
  /* this ::after also matches .glass::after (the prism rim), so the rim's paint has to be
     taken back off the handwriting BEFORE the positioning below — inset:auto first, or it
     would reset the left/right/top it is meant to protect. The rim is drawn by .tt-rim. */
  background:none;-webkit-mask:none;mask:none;padding:0;mix-blend-mode:normal;inset:auto;z-index:1;
  position:absolute;left:0;right:0;top:50%;transform:translateY(-.52em);
  text-align:center;font-family:var(--font-hand);font-size:1.05em;letter-spacing:0;color:var(--ink-blue);
  opacity:0;transition:opacity var(--motion-fast) var(--ease-standard);pointer-events:none;white-space:nowrap}
[data-theme="night"] .theme-toggle::after{content:"Day Mode"}
@media (hover:hover){
  .theme-toggle:hover,.theme-toggle:focus-visible{color:transparent}
  .theme-toggle:hover::after,.theme-toggle:focus-visible::after{opacity:1}
}
@media (max-width:900px){.nav-links a.wide{display:none}}   /* AI tools link (her 2026-12-03 "I need to push Ai tools in the nav bar"): the bar only has room for it from ~880px */
@media (max-width:700px){.nav-links a.optional{display:none}
  /* corner pill on phones too — it never fit the 375px bar; down here it clears the
     home-indicator strip instead */
  .theme-toggle{left:14px;bottom:max(14px,env(safe-area-inset-bottom, 14px))}}

/* ---- phone edge fades (2026-08-26, her iOS Messages screenshot): the nav and the
   day/night pill staying see-through is right — what was wrong was the content under
   them staying SHARP enough to read. iOS softens each end of the screen with a
   PROGRESSIVE blur: not one blur thinning out, but the blur radius itself dying toward
   the middle of the screen. The first pass here was the thinning kind — a single
   blur(12px) whose mask faded its opacity — and she caught it ("doesn't feel as
   gradual"): opacity-fading a fixed blur reads as a veil lifting, not softness
   receding. Now each strip is THREE stacked backdrop layers (the element and both
   pseudos): 18px hugging the screen edge, 8px reaching to ~60% of the strip, 3px
   running its full height, every mask and the tint an easedFade() — smoothstep, so no
   fade has a findable start or end. Where the layers overlap the radii compound, and
   the eye reads one continuous ramp from ~20px to nothing. The strips sit at z-index
   40 — under the nav (50) and the toggle (80), so the pills float on softened ground
   and stay the only crisp things in their corners. --edge-rgb is bg-base as a bare
   triplet (emitted per theme above), so night fades into its own deep green, never
   cream. pointer-events:none throughout — the pot under the bottom strip keeps its
   clicks. Phones only: on desktop the pills sit in open margins and the page never
   scrolls under them at reading size. Six static blurs total, none animated, so this
   does not repeat the feTurbulence-in-backdrop lag of 2026-08. */
.edge-fade{position:fixed;left:0;right:0;height:128px;z-index:40;pointer-events:none;display:none}
.edge-fade::before,.edge-fade::after{content:"";position:absolute;inset:0;pointer-events:none}
.edge-fade.top{top:0}
.edge-fade.bottom{bottom:0}
${['top', 'bottom'].map(edge => {
    const dir = edge === 'top' ? 'bottom' : 'top';
    const tint = a => `rgba(var(--edge-rgb),${a})`;
    return `.edge-fade.${edge}{background:${easedFade(dir, .5, 85, tint)};
  -webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);
  -webkit-mask-image:${easedFade(dir, 1, 100)};mask-image:${easedFade(dir, 1, 100)}}
.edge-fade.${edge}::before{-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);
  -webkit-mask-image:${easedFade(dir, 1, 60)};mask-image:${easedFade(dir, 1, 60)}}
.edge-fade.${edge}::after{-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px);
  -webkit-mask-image:${easedFade(dir, 1, 34)};mask-image:${easedFade(dir, 1, 34)}}`;
  }).join('\n')}
@media (max-width:700px){.edge-fade{display:block}}

/* ---- the wordmark's greeting (2026-08-19). M and K load side by side and spread apart,
   the dashes revealing themselves between them; hovering squishes them back together and
   the dashes disappear. Transforms and opacity only, and the two letters move INWARD into
   the dash's space, so the a's box never changes size — the nav does not re-layout and
   the glass filter is not disturbed. --wm-dx is half the rendered width of "--" in the
   wordmark's own font (measured at 1.35rem Cormorant + .02em tracking); the letters
   meeting exactly is that measurement, so re-measure if the font or tracking changes. */
.wm-m,.wm-k,.wm-d{display:inline-block}
.wordmark{--wm-dx:.576em}   /* half of "--" in Plus Jakarta Sans 600 + .01em (re-measured 2026-10-27 for the gooey M--K: 1.152em) */
/* the logo is the stretched goo M~K (wordmark.js): an SVG sized like the type it replaced; its strand folds from the centre */
.wm-svg{height:.92em;width:auto;vertical-align:-.12em;overflow:visible}
.wm-svg .wm-d{transform-box:fill-box;transform-origin:50% 50%}
.wm-m,.wm-k{transition:transform .38s var(--ease-enter)}
.wm-d{transform-origin:50% 50%;transition:transform .38s var(--ease-enter),opacity .28s var(--ease-standard)}
/* her 2026-12-03: "when I press my home button, it has this gray thing in the center": a phone tap kept the hover, and the strand faded
   through grey. Hover now runs only with a real mouse, and the strand folds to nothing at full ink (no half-opacity grey) */
@media (hover:hover) and (pointer:fine){
.wordmark:hover .wm-m{transform:translateX(var(--wm-dx))}
.wordmark:hover .wm-k{transform:translateX(calc(-1*var(--wm-dx)))}
.wordmark:hover .wm-d{opacity:0;transform:scaleX(0);transition:transform .38s var(--ease-enter),opacity 0s linear .38s}}
@keyframes wm-in-m{from{transform:translateX(var(--wm-dx))}to{transform:none}}
@keyframes wm-in-k{from{transform:translateX(calc(-1*var(--wm-dx)))}to{transform:none}}
@keyframes wm-in-d{from{opacity:0;transform:scaleX(.1)}to{opacity:1;transform:none}}
/* .wm-load is stamped on the index's wordmark only: the greeting plays where the site
   is entered; clicking into a case study keeps M--K still, as if the bar persisted */
.wm-load .wm-m{animation:wm-in-m .8s var(--ease-enter) .5s backwards}
.wm-load .wm-k{animation:wm-in-k .8s var(--ease-enter) .5s backwards}
.wm-load .wm-d{animation:wm-in-d .8s var(--ease-enter) .5s backwards}
/* the home loader's exit (her 2026-10-27: "collapse into a circle and drop out of the screen and then pop in the upper
   corner"): once the dot has fallen away, the logo pops in where it lives, from nothing, overshooting and settling */
@keyframes wm-pop{0%{transform:scale(0);opacity:0}45%{transform:scale(1.22);opacity:1}68%{transform:scale(.9)}84%{transform:scale(1.05)}100%{transform:none}}
.wm-pop .wm-svg{transform-origin:50% 55%;animation:wm-pop .6s cubic-bezier(.3,.7,.3,1) both}

/* ---- nav labels turn into her hand on hover (same day). The handwritten copy is a
   ::after overlay, absolutely positioned so the pill never changes width — the sans
   label fades to transparent under it rather than leaving the layout. It exists at
   opacity 0 from first paint, which is also what keeps madhu-hand.woff (14KB) warm on
   every page — no flash of fallback on the first hover. The double content declaration
   is the alt-text syntax: modern browsers take the second form and keep the duplicate
   word out of the accessibility tree; older ones keep the first and stay functional.
   Gated to (hover:hover) so a phone tap never strands a link in its hover face. */
.nav-links a{position:relative}
.nav-links a[data-hand]::after{content:attr(data-hand);content:attr(data-hand) / "";
  /* -.52em drops the hand's BASELINE onto the sans label's baseline (2026-08-19: it sat
     visibly high). Madhu Hand carries a deep descender box (asc 9 / desc 8), so centring
     the line box floats the ink upward; the constant folds the two fonts' ascents and
     half-leadings together and scales with the pill's type size. */
  position:absolute;left:0;right:0;top:50%;transform:translateY(-.52em);text-align:center;
  font-family:var(--font-hand);font-size:1.05em;letter-spacing:0;color:var(--ink-blue);
  opacity:0;transition:opacity var(--motion-fast) var(--ease-standard);pointer-events:none;white-space:nowrap}
@media (hover:hover){
  .nav-links a[data-hand]:hover,.nav-links a[data-hand]:focus-visible{color:transparent}
  .nav-links a[data-hand]:hover::after,.nav-links a[data-hand]:focus-visible::after{opacity:1}
}

/* ------------------------------------------------ shared sections */
main{position:relative;z-index:1}
section{padding:calc(var(--space)*14) calc(var(--space)*6);max-width:1240px;margin:0 auto;position:relative}
.eyebrow{font-family:var(--font-utility);font-size:.78rem;letter-spacing:.14em;text-transform:uppercase;color:var(--accent);margin-bottom:calc(var(--space)*3)}
.section-title{font-family:var(--font-display);font-weight:400;font-size:clamp(1.8rem,3.4vw,2.7rem);line-height:1.2;max-width:26ch;margin-bottom:calc(var(--space)*7);color:var(--ink-blue)}
.fade{opacity:0;transform:translateY(24px);transition:opacity var(--motion-slow) var(--ease-enter),transform var(--motion-slow) var(--ease-enter)}
.fade.visible{opacity:1;transform:none}
.below-fold{}

/* ------------------------------------------------ hero */
/* Full viewport height so the flora's clip edge lands exactly on the fold. At any shorter
   height the bottom bloom gets sliced by a visible horizontal line partway up the screen,
   which reads as the edge of a box rather than as art running off the page. */
.hero{touch-action:manipulation;/* a double tap jumps her (stickman.js tapJump), never zooms the page; pinch still zooms */padding-top:calc(var(--space)*24);padding-bottom:calc(var(--space)*10);min-height:100vh;
  display:flex;flex-direction:column;justify-content:center;isolation:isolate}
/* The copy sits in a clear column between the two blooms — no longer over them.
   The overlap used to be defended as "on thin petal tips only", but at 1440 it put the rust
   eyebrow flat on a rust petal, which is the one pairing on this site with no contrast at
   all, and ran petals through the last handwritten line. So the rule is now simply: type
   never touches paint. The blooms hold the outer margins (see --flora-keep below) and the
   copy owns everything between them.

   The indent is DERIVED from the keep-out rather than being its own hand-tuned clamp. It
   used to be clamp(0px,13vw,190px), which happened to clear the blooms at 1440 and closed
   to a 6px gap around 1200, because the two numbers grew at different rates and nothing
   tied them together. Now the copy simply starts one gutter past wherever the left bloom is
   allowed to reach, and the arithmetic converts that viewport position into a margin on the
   section box — a section is capped at 1240px and centred, so its own left edge moves with
   the viewport too and has to be subtracted back out. max(0px,…) is the narrow case, where
   the section already starts outside the keep-out and no indent is wanted at all.

   --copy-max closes the same trap on the other side. Indenting the copy past the left bloom
   without also capping its width just pushes its right edge into the RIGHT bloom instead:
   at a fixed 640px the two would have collided at about 950px of viewport, which is exactly
   the class of width-dependent overlap this rule exists to abolish. So the cap is whatever
   is left of the viewport once both keep-outs, both gutters and the indent are taken out —
   the copy is never allowed to be wider than its own channel. */
.hero{--section-left:calc(max(0px,(100vw - 1240px)/2) + var(--space)*6);
  --flora-gutter:46px;
  --copy-indent:max(0px,calc(var(--flora-keep) + var(--flora-gutter) - var(--section-left)));
  --copy-max:calc(100vw - var(--flora-keep) - var(--flora-gutter) - var(--section-left) - var(--copy-indent))}
/* 640px was the width of the old copy block, chosen when it was sitting ON the blooms and
   had to stay narrow to keep off them. In a clear channel that same 640 leaves a dead strip
   between the last handwritten line and the right bloom, and unused space at this scale
   reads as a mistake rather than as air. The block now takes most of its channel and lets
   her own line lengths — which shorten 96% → 70% down the paragraph — open the space
   diagonally, away from the bloom rising into the bottom right corner. */
.hero>:not(.hero-flora){position:relative;margin-left:var(--copy-indent);
  max-width:min(100%,760px,var(--copy-max))}
.hero .eyebrow{margin-bottom:calc(var(--space)*4)}
/* display type is the reference blue, the way the wordmark is on her Orange & Mellow
   sheet — body copy stays the warm near-black so long paragraphs still read easily */
.hero h1{font-family:var(--font-display);font-weight:300;font-size:clamp(3.2rem,8vw,7rem);
  line-height:1;letter-spacing:-.005em;color:var(--ink-blue)}
/* Madhu's own handwriting — and now actually SET, not photographed.

   It used to be four PNG masks cut out of a sheet she wrote (tools/slice-hero-lines.js), one
   per written line, dropped back at the exact fractions her hand put them at. That was the
   only way to show her writing when her writing was a picture, and it had the cost you would
   expect: the copy could not change without her writing it out again, the line breaks were
   baked into the image so they could not respond to the viewport, and none of it was text.

   tools/make-hand-font.js turns the same sheets into a real typeface, so this is now a
   paragraph. It re-flows, it selects, it is read aloud correctly, it is indexed, and the copy
   lives in data/site.json where the rest of the words live.

   SET SMALLER AND WIDER than the old block, which she asked for and the type agrees with: at
   620px the old sentence ran only five or six words to the line. At 860px and this size it
   runs ten or eleven, which is a paragraph measure rather than a pull quote — and it stays
   under 75 characters, so the eye still finds the next line.

   THE SIZE WENT UP 15% when the ascenders were fixed, and it had to. Her x-height used to be
   60% of the em because the font was built with ascenders barely above it; giving b d h k l
   their real rise puts the x-height at 53%, which is an ordinary number for a typeface but
   means the same font-size renders visibly smaller. Same optical size, taller letters.

   line-height has to be generous and is: her descenders reach 64% of the em below the baseline
   and her f goes further still, so at anything tighter the tail of a g lands in the line
   underneath. 1.75 clears everything except the f, which is allowed to reach — it does on her
   page too. */
.hero-line{font-family:var(--font-hand);color:var(--ink-blue);
  width:min(100%,860px);margin-top:calc(var(--space)*5);
  font-size:clamp(1.18rem,1.78vw,1.52rem);line-height:1.75;
  letter-spacing:.005em;text-wrap:pretty}
/* Each sentence is its own line of thought, so it starts on its own line — but as a block
   the three still read as one paragraph, so the space between them is smaller than the space
   between the paragraph and anything else. */
.hero-line span.hs{display:block}
.hero-line span.hs + span.hs{margin-top:.5em}
.hero-line .now-co{white-space:nowrap}
/* the tile is as tall as the capitals plus a hair, centred on them (her: "the driftwood logo feels oddly sized and placed") */
.hero-line .now-co img{width:var(--now-h,.86em);height:var(--now-h,.86em);border-radius:24%;vertical-align:var(--now-v,-.07em);margin:0 .3em 0 .12em;display:inline-block}
/* the company tile follows the mode: white tile on the night page, black tile on the day page */
.hero-line .now-co img.now-day{display:none}
[data-theme="day"] .hero-line .now-co img.now-day,html:not([data-theme]) .hero-line .now-co img.now-day{display:inline-block}
[data-theme="day"] .hero-line .now-co img.now-night,html:not([data-theme]) .hero-line .now-co img.now-night{display:none}
/* hovering a bio line: hover devices only (a phone tap shouldn't set anything moving) */
@media (hover:hover){
  /* the bio no longer dims anything when a line is hovered (her call 2026-10-23: "we don't need to do the dimming thing
     anymore"): no page dim, no other line stepping back. The hovered line still lifts and waves. */
  .hero-line span.hs{position:relative;transition:transform 320ms var(--ease-standard),filter 320ms var(--ease-standard)}
  .hero-line span.hs:hover{transform:translateY(-4px);filter:drop-shadow(0 6px 10px rgba(0,0,0,.55))}
  /* the hovered line WAVES like "Hi, I'm Madhu" (her ask 2026-10-23, replacing the blue glimmer): app.js splits each
     word into letters, and they rise 7px in the accent one after another, falling back in reverse on leave */
  .hero-line .hs .ch{display:inline-block;white-space:pre;transition:transform var(--motion-base) var(--ease-standard),color var(--motion-base) var(--ease-standard)}
  .hero-line .hs.waving .ch{transform:translateY(-7px);color:var(--accent)}
  .hero-line .ch.ch-img{line-height:0}
}
.vh{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;
  clip-path:inset(50%);white-space:nowrap;border:0}
.hero-cta-row{margin-top:calc(var(--space)*7);display:flex;gap:14px;flex-wrap:wrap}
/* PHONES: the clay LinkedIn + X tiles sit beside say hey! from the moment the page loads (her 2026-10-24: clay-her was
   the only clay thing on screen and read as out of place). say hey! goes straight to Calendly, same as laptops; the
   tiles are ground for clay-her. Laptops: the cloud carries the socials. */
.cta-socials{display:flex;align-items:center;gap:18px}
.cta-socials a{display:block;width:48px;height:48px;border-radius:12px}
.lit-glint{position:absolute;inset:0;pointer-events:none;opacity:0;border-radius:inherit;z-index:4;
  background:radial-gradient(circle at var(--gx,30%) var(--gy,20%),rgba(255,248,232,.8),rgba(255,248,232,.25) 28%,rgba(255,248,232,0) 58%),radial-gradient(circle at var(--sx,70%) var(--sy,80%),rgba(0,0,0,.62),rgba(0,0,0,0) 65%);
  -webkit-mask-size:contain;mask-size:contain;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;-webkit-mask-position:center;mask-position:center}   /* cursor-light.js */
.cta-socials img{display:block;width:100%;height:100%;object-fit:contain;-webkit-user-drag:none;filter:drop-shadow(calc(var(--lx,0)*4px) calc(var(--ly,1)*4px) 6px rgba(0,0,0,.45))}
.cta-socials a:focus-visible{outline:2px solid var(--ink-blue);outline-offset:3px}
@media (max-width:760px){.cta-socials{display:flex}.hero-cta-row{align-items:center}
  .hero-cta-row .btn.solid{min-height:42px;padding:0 20px 3px;font-size:.95rem}}

/* florals. The composition is her reference's: one bloom hanging from the top and running
   off the LEFT edge, one rising from the bottom and running off the RIGHT, with the copy in
   the open diagonal channel between them.

   The container is 100vw, not the section box. A section is capped at 1240px, so a bloom
   pinned inside it stops ~100px short of the screen on a wide display and reads as a framed
   picture. The whole effect is the hard crop AT THE SCREEN EDGE, so the flora spans the
   viewport and clips there. (body already sets overflow-x:hidden, so 100vw is safe.) */
.hero-flora{position:absolute;top:0;bottom:0;left:50%;width:100vw;transform:translateX(-50%);
  z-index:-1;pointer-events:none;overflow:hidden}
/* height:auto is load-bearing — the width/height attributes on the tags reserve the right
   box before the PNGs land, but without it the CSS width fights the height attribute and
   each bloom stretches into a 1680px-tall smear. */
.hero-flora img{position:absolute;display:block;height:auto}
/* KEEP-OUT. The blooms used to be placed by nudging left/right offsets until it looked
   about right, and the result was that at 1440 they covered most of the frame and the copy
   was set on top of them. This is the same composition — one bloom hanging from the top
   left, one rising from the bottom right — but stated as a rule instead of a nudge:

     a bloom may reach --flora-keep in from its own edge of the viewport, and no further.

   Everything else follows from that. Each bloom's inner edge is pinned at --flora-keep, so
   its width can change with the viewport (or be clamped at the ends) without ever
   re-entering the copy: widening a bloom pushes it further off-screen rather than inward.
   That is what makes "type never touches paint" a property of the layout and not a
   coincidence that has to be re-checked at every width. The copy column starts outside it
   — see the margin-left on .hero's children — and the gap between the two is the channel.

   Roughly half of each bloom hangs off its edge, which is what keeps them reading as art
   running off the page rather than as two pictures placed in two corners. */
/* The WIDTHS are capped at what the artwork can actually pay for. bloom-left.png is 785px
   wide, so on a 2x screen it can fill 393 CSS px before the browser starts inventing
   detail — and inventing detail is precisely the softness she is objecting to. 27vw lands
   on 389px at 1440. There is no more resolution to be had: the source sheet is 486px wide
   and these are already upscaled 3x from it, so the display size is the last lever.
   Note this does not change how much bloom is on screen — that is --flora-keep, and it is
   independent. A narrower flower at the same keep-out simply hangs less far off the edge,
   so slightly more of the whole bloom is visible. */
:root{--flora-keep:16.5vw;--flora-a-w:clamp(280px,27vw,393px);--flora-b-w:clamp(280px,28vw,396px)}
/* min(0px,…) is the ultra-wide guard (2026-08-19, her "stem is cut off" report): past
   ~2380px of viewport the keep-out grows beyond the artwork's width, keep − width goes
   POSITIVE, and the bloom detaches from the screen edge — showing the PNG's own cut
   boundary (and, before it was erased from the asset, the stem ending mid-air). A bloom
   may reach LESS far than its keep-out; it must never float free of its edge. */
.flora-a{top:-11%;width:var(--flora-a-w);left:min(0px,calc(var(--flora-keep) - var(--flora-a-w)))}
.flora-b{bottom:-12%;width:var(--flora-b-w);right:min(0px,calc(var(--flora-keep) - var(--flora-b-w)))}
/* They ran at 82% because the copy was on top of them and two inks of near-identical
   luminance cannot share a pixel. Nothing overlaps now, so the paint is at full strength —
   which is also most of what she meant by "sharper": a bloom faded into the cream loses its
   darkest edge first, and the dark rust line around each petal IS the definition. */
.hero-flora img{opacity:1}
/* Below ~1180 the copy column and the two keep-outs stop fitting side by side on one line,
   so the blooms give up width rather than the type giving up its channel. */
@media (max-width:1180px){:root{--flora-keep:13vw;--flora-a-w:clamp(260px,26vw,360px);--flora-b-w:clamp(260px,27vw,380px)}}
/* on a phone the copy runs full width, so the blooms come almost all the way off the
   edge — a sliver of colour at each margin rather than a picture behind the text */
@media (max-width:760px){.hero-flora img{opacity:.5}
  /* Same keep-out rule, just a much smaller one — and it is the one place on the site where
     type does end up over paint, because a phone has no room for both a full-width column
     and a channel either side of it. Hence the 50%: at a sliver's width and half strength
     the blooms read as colour at the margin rather than as a picture behind the words. */
  :root{--flora-keep:7vw;--flora-a-w:230px;--flora-b-w:240px}
  .flora-a{top:-6%}.flora-b{bottom:-4%}
  /* the indent that keeps the copy clear of the blooms on a desktop is pure lost margin on a
     phone, where the blooms are slivers at the edges and the copy needs the full width */
  .hero>:not(.hero-flora){margin-left:0;max-width:none}}
/* the stick figure's canvas — the hero's HEIGHT but the VIEWPORT's width, the same trick
   as .hero-flora above. A section is capped at 1240px, so a canvas pinned to the hero box
   ended his world (100vw − 1240)/2 short of the screen on a wide display: told to run
   right, he stopped at an invisible wall in the middle of the page. His cage is now the
   same box the blooms clip at — the actual screen edge. (body sets overflow-x:hidden, so
   100vw is safe here too.) pointer-events:none means every real control under it keeps
   working; stick.js listens on the document and gates input to this band. The say-hey
   button stays a real anchor — the figure only holds a drawn post under it, so the
   control sheet is untouched.
   Written as .hero>.stick-cv, not bare .stick-cv: the ".hero>:not(.hero-flora)" copy-column
   rule is specificity 0,2,0 and would otherwise win, putting the canvas back IN FLOW —
   which grows the hero, which resizes the canvas, which grows the hero, forever. Same
   specificity + later in the sheet, plus explicit resets of the column's margin and cap.
   width/height are not decor: a canvas is a replaced element, so positioning alone leaves
   it at its intrinsic bitmap size (device pixels — double size on Retina) instead of
   stretching it to its box. */
.hero>.stick-cv{position:absolute;top:0;left:50%;width:100vw;height:100%;transform:translateX(-50%);z-index:3;pointer-events:none;margin-left:0;max-width:none;
  opacity:0;transition:opacity 300ms var(--ease-standard)}
.hero.stick-on>.stick-cv{opacity:1}
.hero.stick-dragging{user-select:none;-webkit-user-select:none}
/* the clay tiles beside say hey! wiggle a little on hover (her ask 2026-10-24) */
.cta-socials a:hover img,.cta-socials a:focus-visible img{animation:jb-wiggle .5s cubic-bezier(.3,1.4,.5,1)}
@keyframes jb-wiggle{0%{transform:none}20%{transform:rotate(-9deg) scale(1.06)}45%{transform:rotate(7deg) scale(1.06)}70%{transform:rotate(-4deg) scale(1.03)}100%{transform:none}}
/* PRESS = the clay CAVES IN (her asks 2026-10-24: "squish a little like clay would if I pressed", then "squish inside,
   not top to bottom", "getting smaller isn't what clay does", and "the squishing would make the clay buttons cave in").
   The rim stays exactly where it is; the MIDDLE sinks: a copy of the tile (::before, --tile set on each link) masked
   to its centre shrinks and darkens over the original, so the centre reads as pushed in, with the original's edge
   showing round it as the dent's wall, and a ring of shade (::after) where the wall meets the floor of the dent.
   Letting go, the middle springs back up with one soft overshoot. Pressing also cancels the hover wiggle.
   Dials in studies/tweaker-hero/ (Clay press). */
.cta-socials a{position:relative}
.cta-socials a::before{content:'';position:absolute;inset:0;pointer-events:none;opacity:0;
  background:var(--tile) center/contain no-repeat;-webkit-mask-image:radial-gradient(closest-side,#000 52%,transparent 80%);mask-image:radial-gradient(closest-side,#000 52%,transparent 80%);
  transition:opacity var(--clay-back,.6s) ease-out,filter var(--clay-back,.6s) ease-out,
    transform var(--clay-back,.6s) linear(0,.167,.457,.727,.92,1.027,1.068,1.069,1.052,1.031,1.013,1.002,.997,.995,.995,.997,.998,.999,1,1,1)}
.cta-socials a:active::before{opacity:1;transform:scale(var(--clay-cave,.84));filter:brightness(var(--clay-dark,.82));
  transition:opacity var(--clay-in,80ms) ease-out,filter var(--clay-in,80ms) ease-out,transform var(--clay-in,80ms) cubic-bezier(.3,.7,.4,1)}
.cta-socials a::after{content:'';position:absolute;inset:6%;border-radius:50%;pointer-events:none;opacity:0;
  background:radial-gradient(closest-side,transparent 48%,rgba(0,0,0,.38) 66%,transparent 88%);transition:opacity var(--clay-back,.6s) ease-out}
.cta-socials a:active::after{opacity:var(--clay-dent,.8);transition:opacity var(--clay-in,80ms) ease-out}
.cta-socials a:active img{animation:none}
/* ---- the cinematic load. The hero used to arrive in two registers at once: the
   handwriting wrote itself in word by word while the blooms, the headline and the two
   buttons just APPEARED at first paint — which is the harshness she named (2026-08-19,
   "fade in cinematically"). Now it assembles in layers off the same .revealed trigger
   the word reveal already uses, each layer fading up a few px as it lands:

     paint (1.6s fade from 150ms) → headline (rises, 450ms→1.4s) → the eyebrow's
     handwriting (900ms base, in step with the blooms' own resolve) → buttons
     (1.35s→2.15s) → the hero paragraph (data-base 1800: the architecture line only
     starts writing once the blooms have fully arrived — 2026-08-25 her ask) →
     the figure last (stick.js
     boots at 2.4s and fades his canvas in — he reads his world from the LIVE rects,
     so booting while the headline is mid-rise would bake his terrain 16px low; he
     also rebuilds on hero transitionend, which catches the words settling).

   Opacity and transform only, both composited — nothing here re-runs layout or
   touches the glass filters (the feTurbulence lesson). The flora fades as a
   CONTAINER so the per-image opacity rules (1 desktop, .5 phone) stay untouched. */
.hero-flora{opacity:0;transition:opacity 1600ms var(--ease-standard) 150ms}
.hero.revealed .hero-flora{opacity:1}
.hero h1{opacity:0;transform:translateY(16px);transition:opacity 950ms var(--ease-enter) 450ms,transform 950ms var(--ease-enter) 450ms}
.hero.revealed h1{opacity:1;transform:none}
/* SLOW-CONNECTION SAFETY NET (2026-10-27, her "i can't have slow load"): the headline needs app.js to appear, and on slow 3G
   app.js can land seconds after the loader has lifted. If it hasn't started the opening 0.6s after the loader lifts, the
   headline fades in on its own; app.js then sees it already showing and joins without replaying it (see .instant). On a
   normal connection the opening starts ~0.15s after the lift, so this never fires */
html.booted .hero:not(.revealed) h1{animation:mk-late-h1 .5s ease .6s forwards}
@keyframes mk-late-h1{to{opacity:1;transform:none}}
/* the eyebrow and bio wait the same way (her 2026-11-24, M--K from a case study on her phone: "it's glitchy"): with no loader in front
   (arriving from another page), the plain words painted before app.js cut them into .w spans, then vanished and wrote in again */
.hero:not(.revealed) .reveal-words{opacity:0}
html.booted .hero:not(.revealed) .reveal-words{animation:mk-late-h1 .5s ease .6s forwards}
.hero.instant,.hero.instant *{transition:none!important}
/* THE HAND-OFF (her ask 2026-10-23: "once hi I'm Madhu loads in and rises with the blue and falls, it
   should shrink and my bio words would become the big focal"). app.js plays one wave after the
   headline lands, then adds .handoff: the name steps back to a smaller size and the bio grows into
   the lead. Reduced motion lands on the hand-off state with no movement. */
/* the name STAYS big (her follow-up: "keep Madhu big"). The bio is set at its big, focal size FROM THE
   START: growing it after load re-wrapped every sentence mid-animation ("why does the text in the bio
   readjust when it loads in?"). Height-aware, so say hey! and Resume stay on the first screen. */
.hero .hero-line{width:min(100%,1040px);font-size:clamp(1.02rem,min(2.3vw,2.9vh),2.2rem);line-height:1.36}
@media (max-width:600px){.hero .hero-line{line-height:1.3}}
/* (2026-10-23) a --hang of 136px under every line was tried so clay-her could hang without her legs crossing the next
   line; she called the spacing "insane", so the hero keeps its own rhythm and her legs simply dangle in front */
/* the clay tiles come LAST, after the bio's final word has landed: top-down, one direction (her 2026-10-26: "have the clay
   button bounce up and appear into place last on the landing after all the text loads … I like when things load in one
   direction"). Each one pops up out of the line like squeezed clay, left to right; app.js adds .tiles-in */
.cta-socials a{opacity:0;transform:translateY(28px) scale(.6)}
.hero.tiles-in .cta-socials a{animation:tile-pop 640ms cubic-bezier(.3,1.3,.5,1) both;animation-delay:calc(var(--i,0) * 120ms)}
@keyframes tile-pop{0%{opacity:0;transform:translateY(28px) scale(.6)}45%{opacity:1;transform:translateY(-10px) scale(.94,1.1)}
  70%{transform:translateY(0) scale(1.1,.9)}86%{transform:translateY(-2px) scale(.98,1.03)}100%{opacity:1;transform:none}}
/* words land clean — the blur-resolve tried on the whole hero came straight back out
   (2026-08-19, same day: "it hurts my eyes"). It survives on the EYEBROW ONLY below,
   because she asked to keep it for the word portfolio. */
.w{display:inline-block;white-space:pre;opacity:0;transform:translateY(.45em);transition:opacity var(--motion-slow) var(--ease-enter),transform var(--motion-slow) var(--ease-enter)}
/* iOS WebKit culls glyph ink it believes cannot exist: it takes a text run's ink bounds
   from the font's hhea descent (656 units), and her g's loop reaches 1098 — so on a phone
   the bottom of one g (whichever crosses a tile boundary; "guidance." on the iPhone 17
   wrap, 2026-08-19 "one of the g's on mobile is still getting cut off") was simply never
   painted. Chrome computes real outline bounds and never shows it. The fix is to make the
   overflow not be overflow: pad each word-box past the deepest tail (1.098em down, ±.35em
   sideways for the left-swinging loops and right flicks) and take the exact same amount
   back with negative margins. An inline-block's line contribution is its MARGIN box, and
   its baseline is its text baseline, so layout, wrapping and rhythm do not move by a
   pixel — only the box WebKit rasterises grows to hold all of her ink. */
.hero-line .w{padding:0 .35em .3em .35em;margin:0 -.35em -.3em -.35em}
.eyebrow .w{filter:blur(9px);transition:opacity 900ms var(--ease-enter),transform 900ms var(--ease-enter),filter 1400ms var(--ease-standard)}
.revealed .w{opacity:1;transform:none}
.revealed .eyebrow .w{filter:blur(0)}
/* the blooms arrive WITH the word Portfolio (2026-08-19 "can portfolio blur in with the
   flowers in the background") — the same blur-resolve the eyebrow kept, on the eyebrow's
   own 900ms cue with the same pair of clocks, so word and paint read as one layer
   resolving. Only the HIDDEN state is written, so each bloom lands on the stylesheet's
   own resting opacity — 1 on desktop, .5 on a phone. Was gated to no-preference; since
   2026-11-25 (her full-motion rule) it runs for everyone, Reduce Motion included. */

  .hero-flora img{transition:opacity 900ms var(--ease-enter) 900ms,filter 1400ms var(--ease-standard) 900ms}
  .hero:not(.revealed) .hero-flora img{opacity:0;filter:blur(14px)}

.lively .ch{display:inline-block;white-space:pre;transition:transform var(--motion-base) var(--ease-standard),color var(--motion-base) var(--ease-standard)}
.lively:hover .ch{color:var(--accent)}
.lively.waving .ch{transform:translateY(-7px);color:var(--accent)}   /* rises in the accent, on hover and in the load hand-off */
@media (max-width:760px){.hero{padding-top:var(--hx-top);padding-bottom:var(--hx-bottom);min-height:var(--hx-h);justify-content:center}
  .hero .eyebrow{margin-bottom:var(--hx-eb)}
  .hero h1{margin-bottom:0}
  .hero .hero-line{margin-top:var(--hx-name)}
  .hero-cta-row{margin-top:var(--hx-bio)}
  .hero[data-btn="low"]{justify-content:flex-start}
  .hero[data-btn="low"] .hero-line{margin-bottom:var(--hx-bio)}   /* the least gap, even when the screen is short */
  .hero[data-btn="low"] .hero-cta-row{margin-top:auto}
  .hero[data-accent="none"] .eyebrow,.hero[data-accent="name"] .eyebrow{color:var(--text-secondary)}
  .hero[data-accent="name"] h1{color:var(--accent)}
  .wordmark{margin-left:var(--hx-wm)}
  /* phone measure wraps her sentences onto more lines, so descender collisions that
     desktop never sees show up here — the g of "strategy" landing in "study"
     (2026-08-19 "the g in the hero text gets cut off"). More leading, not less type. */
  .hero-line{max-width:none;line-height:1.95}
  .hero-line span.hs + span.hs{margin-top:.7em}}

/* ------------------------------------------------ brands strip */
.brands{padding-top:0;padding-bottom:calc(var(--space)*6)}
.brands-head{border-top:1px solid var(--line);padding-top:calc(var(--space)*4);
  display:flex;align-items:baseline;justify-content:space-between;gap:calc(var(--space)*4);flex-wrap:wrap}
.brands-head p{font-family:var(--font-utility);font-size:.75rem;letter-spacing:.12em;text-transform:uppercase;color:var(--text-secondary)}
.brands-row{margin-top:calc(var(--space)*6);display:grid;--bs:1.25;   /* every mark 25% bigger (her 2026-10-26: "just make the logos a little bigger") */
  grid-template-columns:repeat(auto-fit,minmax(100px,1fr));align-items:center;
  gap:calc(var(--space)*5) calc(var(--space)*3.5)}
/* logos are a mixed bag of cream, black and full-colour marks — masking them to one
   ink is the only way a row of nine reads as a set rather than a clip-art pile.
   The masks come from assets/logos/clean/, not the raw files: each original is a cream
   mark with an opaque dark outline + drop shadow baked in, and an alpha mask can't tell
   mark from shadow, so every glyph doubled and smeared. tools/clean-logos.js rebuilds
   the alpha from luminance to recover just the letterforms. */
.brand{height:calc(38px * var(--bs,1));width:100%;background:var(--brand-blue);
  -webkit-mask:var(--logo) center/contain no-repeat;mask:var(--logo) center/contain no-repeat;
  transition:background var(--motion-base) var(--ease-standard)}
.brand:hover{background:var(--ink-blue)}

/* THE WALL ARRIVES AS WISPS OF DOTS (her ask 2026-10-23, after the coin roll: "make the logos roll
   in like whisp dots"). Each mark is sampled from its own mask into square dots that drift in from
   the left on curling paths, settle into the letterforms, then hand over to the crisp masked logo.
   GSAP drives the timing (vendor/gsap.min.js, fetched only when the wall nears view); one canvas over
   the row (.brands-wisp) draws every dot. .gs-roll holds the marks hidden until then, and app.js adds
   it only when motion is allowed, so no-JS and reduced motion simply show the wall. */
.brands-row{position:relative}
.brands-wisp{position:absolute;pointer-events:none;z-index:1}
.brand-slot{display:block;line-height:0}
/* display:block is load-bearing: inside a slot .brand is an inline span, where height:38px
   does not apply and the mark collapses to nothing */
.brand-slot .brand{display:block}
/* the logos that LINK somewhere glow blue ON HOVER (her ask 2026-10-23, then "only when hovering"): at rest they
   match the wall; hovering one turns it blue with a soft glow, so you learn it opens a proof link. Logos without a
   link keep the plain .brand:hover. The glow sits on the link, not the mark: a filter on the masked .brand would be
   masked away with it. */
a.brand-slot{transition:filter var(--motion-base) var(--ease-standard)}
a.brand-slot:hover,a.brand-slot:focus-visible{filter:drop-shadow(0 0 8px rgba(143,178,242,.75));filter:drop-shadow(0 0 8px color-mix(in srgb,var(--accent) 75%,transparent))}   /* rgba first: color-mix is Safari 16.2+ / Chrome 111+ */
a.brand-slot:hover .brand,a.brand-slot:focus-visible .brand{background:var(--accent)}
.brands-row.gs-roll .brand{opacity:0}
/* the row carries the observer, not the movement — the logos do that */
.brands-row.fade{opacity:1;transform:none;transition:none}
@media (max-width:600px){.brands-row{gap:calc(var(--space)*4);grid-template-columns:repeat(auto-fit,minmax(84px,1fr))}.brand{height:calc(28px * var(--bs,1))}}

/* ------------------------------------------------ work cards (outcome statements) */
.wproject{display:grid;grid-template-columns:1fr minmax(0,46%);gap:calc(var(--space)*8);align-items:center;margin-bottom:calc(var(--space)*13);
  text-decoration:none;color:inherit;border-radius:var(--r-card);padding:calc(var(--space)*3);
  transition:background var(--motion-base) var(--ease-standard)}
/* hover wash is the terracotta wash token, not white — white is not in this palette and
   read as a cold sheet laid over the warm cream */
.wproject:hover{background:var(--accent-wash)}
.wproject:last-of-type{margin-bottom:0}
/* the hover spotlight (WORK_HOVER above): app.js marks the section .wh-on and the hovered card .wh-cur; the others
   fade to --wh-op (0 = gone). It rides the card's CHILDREN and uses filter + scale, never opacity/transform, because
   the scroll/swipe morph tweens exactly those two with GSAP and a CSS transition on them would smear every frame. */
.work-sec{--wh-op:${WORK_HOVER.op};--wh-blur:${WORK_HOVER.blur}px;--wh-scale:${WORK_HOVER.scale};--wh-ms:${WORK_HOVER.ms}ms}
/* the others DIM, with only a touch of blur, and settle slowly (her 2026-11-19, in order: "it moves into blur so
   dramatically. it can transition in the time that the im curious circle is spinning"; "I dont like how fast the blur
   transition is. it can be smoother"; "dont just blur, dim. not sure why its hurting my eyes" — a strong blur makes the eye
   keep trying to focus); then "the unblur is making me super dizzy … why does my head literally hurt": NO BLUR AT ALL —
   animating a large area in and out of focus makes the eyes chase it, and it re-ran at every pause in a scroll. A plain
   dim only. 0.9s on a soft ease-out. */
/* ONE HOVER STATE (her 2026-11-19: "assess all the triggers for all the states … I notice the dimming happening as a
   separate thing"): the cursor's "I'm curious" pill, the hovered project's wash and the others' dim used to run on three
   triggers (pointerenter, plain :hover, mousemove held back by scrolls) with three timings. Now app.js sets ONE state —
   .wh-on on the section, .wh-cur on the project — and the pill, wash and dim all follow it: in together over the wash's
   320ms (--motion-base, --ease-standard), out together over 200ms, all cleared the moment a scroll starts. */
.work-sec .wproject:hover{background:none}
.work-sec .wproject,.wproject>*{transition:background .2s ease-out,filter .2s ease-out,scale .2s ease-out}
.work-sec[data-wash].wh-on .wproject.wh-cur{background:var(--accent-wash);transition:background var(--wh-ms) var(--ease-standard)}
.work-sec[data-view="list"].wh-on .wproject:not(.wh-cur)>*{transition:filter var(--wh-ms) var(--ease-standard),scale var(--wh-ms) var(--ease-standard)}   /* the others dim WITH the hovered project's highlight wash (--motion-base 320ms, same curve; her 2026-11-19: "the surrounding cases can dim faster when i hover. it can be at the speed of the highlight thing") */
.work-sec[data-view="list"].wh-on:not([data-wh="off"]) .wproject:not(.wh-cur)>*{filter:opacity(var(--wh-op))}
.work-sec[data-view="list"].wh-on[data-wh="blur"] .wproject:not(.wh-cur)>*{filter:opacity(var(--wh-op)) blur(var(--wh-blur))}
.work-sec[data-view="list"].wh-on[data-wh="lift"] .wproject.wh-cur>.project-media-wrap{scale:var(--wh-scale)}
/* ------------------------------------------------ the swipe deck (deck.html, see sdeckHTML)
   Her v2 brief, measured from reference-swipe-deck.mov: the active card is ~73% of the width (capped by the
   screen's height so card + headline fit) and centred at 51% of the deck's height; every other card waits at
   half size in a corner lane, top (30%) or bottom (72%); the two neighbours always sit in opposite corners and
   the pairing flips with each swipe, as in the video. app.js places every card from one swipe progress p (y and scale
   move with x, never as a separate step). Background #101010, corners 8% of the card. Dials read --sd-* first. */
${swipeTweaks()}
${heroFrameVars()}
/* the work section: SWIPE (deck, default) or SCROLL (list), flipped by the toggle in its head */
.work-sec[data-view="deck"]{max-width:none;padding:calc(var(--space)*9) 0 calc(var(--space)*6);background:var(--sd-bg,#101010)}
.work-head{max-width:1240px;margin:0 auto;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}
.work-sec[data-view="deck"] .work-head{padding:0 calc(var(--space)*6)}
.work-head .section-title{margin:0}
.view-toggle{position:relative;display:inline-flex;gap:4px;padding:4px;border-radius:var(--r-pill);border:1px solid rgba(169,196,245,.42)}   /* a ring you can see on the night ground (her 2026-10-26: "make the link around the toggle more visible"); was --line, nearly invisible */
/* icons, not words (her ask): three cards side by side = swipe, two stacked rows = scroll */
.view-btn{display:grid;place-items:center;width:44px;height:36px;padding:0;border:0;border-radius:var(--r-pill);
  background:transparent;color:var(--text-secondary);cursor:pointer;transition:background var(--motion-base) var(--ease-standard),color var(--motion-base) var(--ease-standard)}
.view-btn[aria-pressed="true"]{background:var(--text-primary);color:var(--bg-base)}
/* GOOEY SWITCH (her 2026-10-26: "I feel like the dragging toggle can feel more gooey and smooth"): the selected highlight is
   one soft blob (.vt-knob) that rides a spring under the icons, stretching along its travel and squashing a little across */
.view-toggle.has-knob .view-btn[aria-pressed="true"]{background:transparent}
.view-toggle.has-knob .view-btn{position:relative;z-index:1;transition:color .18s ease}
.vt-knob{position:absolute;left:0;top:4px;bottom:4px;border-radius:var(--r-pill);background:var(--text-primary);z-index:0;pointer-events:none;
  transform-origin:0 50%;will-change:transform,width}
.view-btn svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.6}
.view-btn:focus-visible{outline:2px solid var(--ink-blue);outline-offset:2px}
.work-sec[data-view="deck"] .view-list,.work-sec[data-view="list"] .view-deck{display:none}
.work-sec[data-view="list"] .view-list{margin-top:calc(var(--space)*6)}
/* the toggle's dock: sticky to the bottom of the screen while the work section is on screen, so it is always
   in reach; it comes to rest at the end of the section. z-index 45 keeps it ABOVE the phone's bottom edge-fade
   haze (40), which was blurring it (her: "the toggle at the bottom is hidden behind a haze") */
.view-dock{display:flex;justify-content:center;margin-top:calc(var(--space)*4)}
/* the deck's sideways focus mode (see focusOn): every sibling along the deck's path to <body> fades and can't be clicked */
html.hfocus .hf-path>*,html.hf-out .hf-path>*{transition:opacity .45s var(--ease-standard)}   /* only while fading, so nobody's own transitions are touched */
/* GONE, not faint (her: "why can I see selected projects in the back … it reads like noise"): legible type at a few percent
   collides with whatever is near it; layering only works when the back layer can't be read */
html.hfocus .hf-path>:not(.hf-path):not(.hf-on):not(.dc){opacity:0!important;pointer-events:none}   /* never the cursor dot (.dc): fading it left her reaching for the toggle with no cursor */
/* app.js lifts the dock out of <main> (whose z-index:1 kept it UNDER the phone's bottom haze however high its own
   z-index went) and floats it at the bottom of the screen while the work section is on screen */
.view-dock.floating{position:fixed;left:0;right:0;bottom:16px;z-index:45;margin:0;pointer-events:none}
/* laptops: bottom-right corner, on the nav's right edge (her 2026-10-26: top right, then "put the toggle at the bottom right
   actually") */
@media (hover:hover) and (pointer:fine){.view-dock.floating{top:auto;bottom:22px;left:auto;right:clamp(20px,4vw,56px)}}
/* a NARROW window with a mouse docks like a phone: centred, so it never sits on the day/night toggle (bottom-right below 640px) (her 2026-11-23: "Is there an extra night and day toggle underneath") */
@media (hover:hover) and (pointer:fine) and (max-width:640px){.view-dock.floating{left:0;right:0}}
/* the toggles' appearing and leaving is ONE materialize timeline in app.js (see vt()): a clip of the bar's own surface
   from a small centre pill to the full bar, then the controls resolve in it; leaving plays it backwards. Hidden = not
   there and not clickable; while it dematerializes it can't be clicked either */
.view-toggle.vt-hidden{visibility:hidden;pointer-events:none}
html.orient-views .view-toggle{display:none!important}   /* phones: turning the phone is the toggle (app.js) */
/* TURN-YOUR-PHONE CUE (her 2026-10-28: "On the phone I need an action prompting icon … so people know that they can move
   into horizontal swiping mode"): on an upright phone the toggle is gone (turning the phone IS the toggle), so where it
   stood sits a phone that turns sideways, twice, the first time the projects come into view, then rests upright. Same
   hairline ring and night fill as the toggle. It IS a button (her 2026-10-29: "I tried tapping the vertical horizontal button
   but it was unresponsive"): a tap switches the view, and while the swipe view is on, the phone in it rests sideways */
.turn-hint{display:none}
@media (orientation:portrait){html.orient-views .turn-hint{display:inline-grid;place-items:center;width:40px;height:40px;border-radius:var(--r-pill);
  border:1px solid rgba(169,196,245,.42);background:rgba(22,27,40,.88);color:#a9c4f5}}
.turn-hint svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.6;overflow:visible}
.turn-hint{padding:0;margin:0;font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.turn-hint .th-phone{transform-box:fill-box;transform-origin:50% 50%;transition:transform .45s var(--ease-standard)}
.turn-hint.on .th-phone{transform:rotate(-90deg)}
.turn-hint .th-phone rect+rect{fill:currentColor;stroke:none}
.turn-hint.play .th-phone{animation:th-turn 2.2s cubic-bezier(.65,0,.35,1) 2}
@keyframes th-turn{0%,12%{transform:rotate(0)}38%,70%{transform:rotate(-90deg)}96%,100%{transform:rotate(0)}}
.view-toggle{touch-action:none}   /* so a drag across it slides the switch instead of scrolling the page */
/* the circle's own blue ring (her 2026-10-26: "I want that circle to be visible with that blue line and then I want it to pause
   there for a little"): the bar's border only shows top and bottom while it's clipped to a circle, so the circle gets one */
.vt-ring{position:absolute;top:50%;left:50%;width:8px;height:8px;transform:translate(-50%,-50%);border-radius:999px;border:1.5px solid #8fb2f2;
  box-sizing:border-box;opacity:0;pointer-events:none}   /* = DOT in app.js */
.view-toggle.vt-leaving{pointer-events:none}
.work-head .head-toggle{background:rgba(22,27,40,.88)}
.view-dock .view-toggle{pointer-events:auto;background:rgba(22,27,40,.88);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
.view-dock .view-toggle.vt-leaving{pointer-events:none}   /* the rule above re-enabled clicks on the corner toggle mid-exit (device-check: "shown away from" the projects during its 1s exit) */
/* the project name, plain (no pill): small capitals over the headline/tags */
.w-name{font-family:var(--font-utility);font-size:.78rem;letter-spacing:.12em;text-transform:uppercase;color:var(--text-primary)}
.sdeck{--aw:var(--sd-aw,73);--ah:var(--sd-ah,75);--side:var(--sd-side,.5);--gap:var(--sd-gap,6);--peek:var(--sd-peek,7);
  --settle:var(--sd-settle,.42);   /* swipe time a touch shorter (her 2026-10-27: "takes a liiiittle bit too long"): glide cap .7→.56s, keys/bar .5→.42s */
  --radius:var(--sd-radius,.08);
  position:relative;margin-top:calc(var(--space)*3);overflow:hidden;touch-action:pan-y pinch-zoom;cursor:grab;outline:none;-webkit-user-select:none;user-select:none}
.sdeck:focus-visible{box-shadow:inset 0 0 0 2px var(--ink-blue)}
.sdeck.dragging{cursor:grabbing}
.sdeck-stage{position:relative;height:var(--stage,60vh)}
.scard{position:absolute;left:50%;top:0;width:var(--S,50vw);height:var(--S,50vw);margin:calc(var(--S,50vw) / -2) 0 0 calc(var(--S,50vw) / -2);
  border-radius:calc(var(--S,50vw) * var(--radius));background:var(--bg-raised);display:grid;place-items:center;padding:calc(var(--S,50vw) * .08);
  overflow:hidden;transform-origin:50% 50%;color:inherit;text-decoration:none;-webkit-user-drag:none;will-change:transform}
.scard-media{width:100%;height:100%;display:grid;place-items:center;pointer-events:none}
/* PRESS AND HOLD a card (her ask): its tech stack rises over the card while held; a tap still opens it.
   No long-press link menu on phones. */
.scard{-webkit-touch-callout:none}
.scard-stack{position:absolute;left:0;right:0;bottom:0;padding:calc(var(--S,50vw) * .07);padding-top:calc(var(--S,50vw) * .2);text-align:left;
  background:linear-gradient(to top,rgba(10,10,12,.94) 55%,rgba(10,10,12,0));opacity:0;transform:translateY(10px);
  transition:opacity 220ms var(--ease-standard),transform 220ms var(--ease-standard);pointer-events:none}
.scard.held .scard-stack{opacity:1;transform:none}
.scard-stack-label{display:block;margin-bottom:.7em;font-family:var(--font-utility);font-size:.75rem;letter-spacing:.14em;text-transform:uppercase;color:var(--text-secondary)}
.scard-stack ul{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:6px}
.scard-stack li{font-family:var(--font-utility);font-size:.75rem;line-height:1.2;color:var(--text-primary);border:1px solid rgba(255,255,255,.22);border-radius:var(--r-pill);padding:5px 11px}
.scard-media>*{max-width:100%;max-height:100%}
.scard-media .phone-media{height:100%;width:auto;max-width:none;aspect-ratio:1.1036/2.2705}
/* her photo as a card's picture (site.json project.photo; her 2026-11-22 "can we use this image?"): it stands in for the phone;
   the phone comes back with the local SPOTIFY CARD switch (B) */
.scard-photo{width:100%;height:100%;border-radius:18px;overflow:hidden;background:#0b0f0c;box-shadow:0 0 0 1px rgba(22,26,36,.08),0 24px 50px -28px rgba(0,0,0,.5)}
.scard-photo img{display:block;width:100%;height:100%;object-fit:cover}
.scard-photo{position:relative}.scard-film{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
/* her pick 2026-11-23: the Spotify card IS the film, transparent ground so only the phone is left when the corduroy fades ("I just want it to be the phone") */
.scard-photo.has-film.v-live{background:none;box-shadow:none;border-color:transparent}.scard-photo.has-film.v-live img{opacity:0}
.scard-media:has(.scard-photo) > .phone-media{display:none}

/* the centred project's full-sentence headline, directly under the card; wraps freely, and its box is held
   at the height of the longest headline so nothing below jumps when it changes */
.sdeck-title{margin:1.2rem auto 0;padding:0 16px;width:min(100%,calc(var(--S,50vw) + 2rem));min-height:var(--title-h,auto);box-sizing:border-box;
  text-align:center;font-family:var(--font-display);font-weight:500;font-size:clamp(1.05rem,2vw,1.6rem);line-height:1.3;letter-spacing:-.01em;
  color:var(--text-primary);text-wrap:balance}
.sdeck-title>span{display:inline-block;transition:opacity 240ms var(--ease-standard),transform 240ms var(--ease-standard)}
.sdeck-title.swap>span{opacity:0;transform:translateY(10px)}
/* her ask: "I can't tell that the text changed when I swiped … when you swipe the text should fully disappear":
   it is gone the moment the deck moves and comes back once a project has clicked into place */
.sdeck-title.moving>span{opacity:0;transform:translateY(10px);transition-duration:110ms}
/* the project name, plain, over its full-sentence headline */
.sdeck-name{display:block;margin-bottom:.45em;font-family:var(--font-utility);font-size:.75rem;font-weight:400;letter-spacing:.14em;text-transform:uppercase;color:var(--text-secondary)}
.sdeck-line{display:block}
/* THE COMPANY IS THE TITLE (her 2026-10-26: "have the company and their logo visible above the case study statement more
   boldly. there is power in titles"): its own icon tile (the same one the progress bar shows, copied in by app.js) beside
   the name set big, bold and white; the headline reads under it as the supporting line */
.sdeck-co{display:flex;align-items:center;justify-content:center;gap:.45em;margin-bottom:.5em;font-size:1.15rem}
.sdeck-co .sdeck-name{margin:0;font-family:var(--font-display);font-size:1em;font-weight:700;letter-spacing:-.015em;line-height:1.05;text-transform:none;color:var(--text-primary)}
.sdeck-logo{flex:none;display:grid;place-items:center;width:1.5em;height:1.5em;border-radius:24%;background:#262931;color:#f3f4f6;
  font:400 1em/1 'Cormorant Garamond',Georgia,serif;box-shadow:0 2px 5px rgba(0,0,0,.18)}
.sdeck-logo:empty{display:none}
.sdeck-logo img{width:100%;height:100%;display:block}
.sdeck.side.t2 .sdeck-co{position:absolute;left:var(--cl,0);top:var(--ct,0);margin:0;justify-content:flex-start;font-size:clamp(1.9rem,2.7vw,2.75rem);
  transform:translateY(calc(-100% - var(--space) * 4));transition:opacity 240ms var(--ease-standard),transform 240ms var(--ease-standard)}
.sdeck.side.t2 .sdeck-title.swap~.sdeck-co,.sdeck.side.t2 .sdeck-title.moving~.sdeck-co{opacity:0;transform:translateY(calc(-100% - var(--space) * 3))}
/* option 2, spaced (her 2026-10-26: "can I see 2 without selected projects and better spacing?"): the name stands a clear
   space-4 over the case, the headline starts level with the case's top edge instead of floating at its middle, and on
   laptops the swipe view drops the Selected Projects heading (still there for screen readers); the toggle keeps its place */
.sdeck.side.t2 .sdeck-title{top:var(--ct,50%);transform:none}
@media (min-width:1000px){
  .work-sec.t2[data-view="deck"] .work-head .section-title{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
  .work-sec.t2[data-view="deck"] .work-head .head-toggle{margin-left:auto}}
.sdeck.side.t3 .sdeck-title{transform:none;height:var(--th,auto)}
.sdeck.side.t3 .sdeck-title>span{display:flex;flex-direction:column;justify-content:space-between;height:100%}
.sdeck.side.t3 .sdeck-co{margin:0}
.sdeck.side.t1 .sdeck-co{font-size:var(--co-fs,clamp(1.9rem,2.7vw,2.75rem))}
.sdeck.side.t1 .sdeck-name{white-space:nowrap}
/* ?title=0, the original for comparison: the plain small-capitals name over the big headline, no logo */
.sdeck.t0 .sdeck-logo{display:none}
.sdeck.t0 .sdeck-co,.sdeck.side.t0 .sdeck-co{display:block;font-size:inherit;margin:0}
.sdeck.t0 .sdeck-co .sdeck-name{display:block;margin-bottom:.45em;font-family:var(--font-utility);font-size:.75rem;font-weight:400;letter-spacing:.14em;text-transform:uppercase;line-height:inherit;color:var(--accent)}
.sdeck.side.t0 .sdeck-co .sdeck-name{margin-bottom:.7em;font-size:.76rem}
.sdeck.side.t0 .sdeck-title{font-size:clamp(1.45rem,1.9vw,2.05rem);line-height:1.25}
/* WHERE YOU ARE, AND A WAY TO THE END (her ask 2026-10-23): one thin segment per project under the headline;
   the current one is bright, the ones passed stay lit, the rest are faint. Tap a segment or drag along the bar
   to jump straight there. Each segment's hit area is taller than its 3px line. */
/* THE DEMO IS THE CARD, on every screen (her 2026-10-23 correction for laptops, then "I want the screens to be
   bigger for the phone especially"): no navy square, no padding; each card keeps its own media's shape and app.js
   sizes it. Phones: the demo fills ~58% of the screen's height or 88% of its width, the headline under it.
   Laptops (1000px+, .sdeck.side): the demo sits left of centre and the headline reads in a column on its RIGHT
   ("can you have the case study text show up on the right? it just feels hard to read"), bigger and in white. */
.scard{width:var(--w,40vw);height:var(--h,auto);margin:calc(var(--h,0px) / -2) 0 0 calc(var(--w,40vw) / -2);padding:0;background:none;border-radius:0;overflow:visible}
.scard-media{display:block;height:auto}
.scard-media>*,.scard-media .phone-media{width:100%;height:auto;max-width:none;max-height:none}
.scard-stack{border-radius:0 0 var(--r-media) var(--r-media);padding:24px;padding-top:64px}
.sdeck-title{width:min(100% - 32px,calc(var(--sd-tw,56) * 1vw));margin-top:calc(var(--sd-tgap,28) * 1px);font-size:clamp(1.2rem,1.9vw,1.75rem)}
@media (max-width:760px){.sdeck-title{width:calc(100% - 32px);font-size:1.15rem}}
.sdeck.side .sdeck-title{position:absolute;left:var(--tl,60%);top:var(--tt,50%);width:var(--tw,30%);margin:0;padding:0;min-height:0 !important;
  transform:translateY(-50%);text-align:left;text-wrap:pretty;font-size:clamp(1.45rem,1.9vw,2.05rem);line-height:1.25;color:var(--ink-blue)}
.sdeck.side .sdeck-co{justify-content:flex-start;font-size:clamp(1.9rem,2.7vw,2.75rem);margin-bottom:.45em}
.sdeck.side .sdeck-logo{width:1.25em;height:1.25em}
.sdeck.side .sdeck-title{font-size:clamp(1.15rem,1.4vw,1.5rem);line-height:1.35}   /* the headline steps back so the name leads */
/* phones (.stack): every demo centred in the stage and the headline follows right under whichever one is showing,
   so a short landscape demo doesn't leave a tall empty gap above it; the bar below keeps room for the longest */
.sdeck.stack .sdeck-title{position:absolute;left:16px;right:16px;width:auto;top:var(--tt,100%);margin:0;min-height:0 !important}
.sdeck.stack .sdeck-progress{margin-top:var(--tres,24px)}
/* a sideways phone reads the headline as a short, calm column (her 2026-10-28: "the composition of this doesn't feel
   balanced and easy to read"): it ran 8 lines of ~25 characters at 18px, a taller, heavier block than the case beside
   it. Now ~16px in a wider column (~40 characters a line, about 5 lines), the name still leading but never outweighing
   the case, and the column centred on the CASE's middle (layout(): --tt from the active card) */
.sdeck.side.low .sdeck-title{font-size:1rem;line-height:1.4}
.sdeck.side.low .sdeck-co,.sdeck.side.low.t1 .sdeck-co{font-size:min(var(--co-fs,1.4rem),1.4rem);margin-bottom:.5em}
.sdeck.low .sdeck-progress{margin-top:20px}   /* a sideways phone (her 2026-10-27: "the ui is all overlapping"): case, headline and bar all fit in ~360px */
.sdeck-progress{display:flex;gap:6px;width:min(72vw,380px);margin:calc(var(--space)*7) auto 0;touch-action:none}   /* clear air under the cards (her: "feels too close to the case studies") */
.sdeck-progress button{flex:1;padding:10px 0;margin:0;border:0;background:none;cursor:pointer}
.sdeck-progress button::before{content:"";display:block;height:3px;border-radius:2px;background:var(--line);transition:background 200ms var(--ease-standard)}
.sdeck-progress button.done::before{background:var(--text-secondary)}
.sdeck-progress button.on::before{background:var(--text-primary)}
.sdeck-progress button:focus-visible{outline:2px solid var(--ink-blue);outline-offset:2px}
/* the company icons (her ask 2026-10-24: "if I hover over the dash line … can the icons for the companies pop up so
   people can tap on the company logo to navigate faster?"): an app-icon tile UNDER each dash (over it they covered the demos), dropping in with a quick
   left-to-right ripple while the line is hovered, focused or being scrubbed (a finger down on a phone). A tap on a tile
   is a tap on its dash, so the bar's own pointer handling takes it there. The pad below the line keeps the hover alive
   across the gaps between tiles. Real marks where she has them, else the initial on a quiet tile (site.json icon / mark). */
.sdeck-progress{position:relative;margin-bottom:64px}   /* room for the tiles: .sdeck clips its overflow (her: "logos … are getting cut off") */
.sdeck-progress button{position:relative;z-index:1}
.sdeck-progress:hover::after{content:"";position:absolute;left:-8px;right:-8px;top:100%;height:70px}
.sd-ico{position:absolute;left:50%;top:calc(100% - 4px);width:min(40px,100%);aspect-ratio:1;border-radius:24%;overflow:hidden;
  display:grid;place-items:center;background:#262931;color:#f3f4f6;font:400 1.15rem/1 'Cormorant Garamond',Georgia,serif;
  box-shadow:0 0 0 1px rgba(255,255,255,.1),0 6px 16px rgba(0,0,0,.4);opacity:0;pointer-events:none;
  transform:translate(-50%,-10px) scale(.55);transition:opacity .18s var(--ease-standard) calc(var(--k)*22ms),transform .3s cubic-bezier(.34,1.56,.64,1) calc(var(--k)*22ms)}
.sd-ico img{width:100%;height:100%;display:block;-webkit-user-drag:none}
.sdeck-progress:hover .sd-ico,.sdeck-progress:focus-within .sd-ico,.sdeck-progress.scrub .sd-ico,.sdeck-progress.lean .sd-ico{opacity:1;pointer-events:auto;transform:translate(-50%,0) scale(1)}
/* ONE icon system (her 2026-10-26: "the treatment on the app icons feels odd and inconsistent and not premium"): every
   tile is the same build: brand fill, one light mark at ~56% (the svgs are normalised to that), the same top light, the
   same hairline edge and the same shadow, laid on by ::after so no file can drift from it. The project you're on lifts
   instead of wearing a white ring (a ring read as a stray border) */
/* the tiles themselves are matte clay objects lit from the upper left (tools/clay-icon.js makes the *-clay.svg files);
   here only the one soft CONTACT shadow directly beneath: ~18%, blurred, 2px down (≤5% of the tile). No gloss overlay,
   no hairline rim, no offset silhouette */
.sd-ico{box-shadow:0 2px 5px rgba(0,0,0,.18);background:transparent;overflow:visible}
/* NOTHING OVERLAPS (her 2026-10-26: "the icon selected is running into and overlapping the nav bar. all the icons need to be
   lower. I don't like overlapping as a rule"): the icons hang 10px clear below the dashes and never lift into them; the
   one you're on is full strength and the others are mildly dimmed instead */
.sdeck-progress .sd-ico{top:calc(100% + 10px)}
/* WHICH ONE YOU'RE ON (her 2026-10-29: "In that nav bar it's hard to tell which icon is selected"): .55 was too mild
   against colourful tiles. The others now drop to a third and lose most of their colour; yours stays in full colour and
   a size up (no ring: she rejected one 2026-10-26) */
.sdeck-progress:hover button:not(.on) .sd-ico,.sdeck-progress:focus-within button:not(.on) .sd-ico,.sdeck-progress.scrub button:not(.on) .sd-ico,.sdeck-progress.lean button:not(.on) .sd-ico{opacity:.34;filter:saturate(.25)}
.sdeck-progress:hover button.on .sd-ico,.sdeck-progress:focus-within button.on .sd-ico,.sdeck-progress.scrub button.on .sd-ico,.sdeck-progress.lean button.on .sd-ico{transform:translate(-50%,0) scale(1.12)}
.sdeck-progress .sd-ico{transition-property:opacity,transform,filter}
.sdeck-progress .sd-ico:hover{opacity:1!important;transform:translate(-50%,0) scale(1.08);transition-delay:0s}
/* a SIDEWAYS PHONE (her 2026-10-29: "On mobile the icons get cut off in horizontal scroll mode in the nav bar. Maybe the nav bar
   should be lower and the icons come on top?"): ~390pt of height has no room under the dashes, so there the dashes drop lower
   and the icons rise ABOVE them, into the clear band they leave under the case (still never overlapping) */
.sdeck.low .sdeck-progress{margin-top:var(--low-gap,6px);margin-bottom:10px}   /* her 2026-11-25 (sideways phone): "I don't like how high and off centered the project and description is. It's too hard to read": a 64px gap over the bar meant the bar could only stay on screen if the case rode near the top; now the case and its words sit mid-screen */
.sdeck.low .sdeck-progress .sd-ico{top:auto;bottom:calc(100% + 8px);transform:translate(-50%,10px) scale(.55)}
.sdeck.low .sdeck-progress:hover .sd-ico,.sdeck.low .sdeck-progress:focus-within .sd-ico,.sdeck.low .sdeck-progress.scrub .sd-ico,.sdeck.low .sdeck-progress.lean .sd-ico{transform:translate(-50%,0) scale(1)}
.sdeck.low .sdeck-progress .sd-ico:hover{transform:translate(-50%,0) scale(1.08)}
.sdeck.low .sdeck-progress:hover::after{top:auto;bottom:100%}
.w-outcome{font-family:var(--font-display);font-weight:400;font-size:clamp(1.45rem,2.7vw,2.15rem);line-height:1.28;max-width:24ch}
.w-chiprow{display:flex;align-items:center;gap:12px;margin-top:calc(var(--space)*2.5);flex-wrap:wrap}
/* the project's logo leads its name in the vertical list too (her 2026-10-26: "even the vertical scrolling needs to feature
   logos somewhere"): the same flat tile the deck uses, one icon set */
.w-logo{flex:none;width:28px;height:28px;margin-right:-2px;border-radius:24%;display:block}
.w-chip{font-family:var(--font-utility);font-size:.75rem;letter-spacing:.08em;text-transform:uppercase;
  padding:9px 16px;border-radius:var(--r-pill);color:var(--text-primary)}
/* The nav reads as glass because content scrolls under it; these chips sit in the flat
   cream gutter, where the shared .glass fill (white up to .50) has nothing to frost and
   just paints a small pill solid white. So the chips keep the material but drop the milk:
   a much clearer interior lets the cream and paint wash genuinely show through, and the
   edge does the talking — the same crescents, a slightly stronger prism rim, and a real
   lift shadow so it floats the way the nav does. Label contrast survives because the ink
   is #26332F on cream either way. */
.w-chip.glass{
  background:linear-gradient(150deg, rgba(255,255,255,.22) 0%, rgba(255,252,244,.12) 52%, rgba(255,255,255,.07) 100%);
  border-color:rgba(255,255,255,.72);
  box-shadow:
    inset 0 1.5px 1.5px -1px rgba(255,255,255,.98),
    inset 0 -2px 2px -1px rgba(255,255,255,.70),
    inset 1.5px 0 2px -1px rgba(255,255,255,.48),
    inset -1.5px 0 2px -1px rgba(255,255,255,.48),
    inset 0 0 10px rgba(255,255,255,.10),
    0 6px 16px var(--shadow-soft),
    0 1px 3px rgba(30,54,52,.10)}
.w-chip.glass::after{opacity:1}
/* ONE LABEL SET PER CARD, AND IT IS THE TOOL STACK (her 2026-11-19, in order: "we dont need both the shipped labels and the
   type script pills", then "I feel like my tool stack was so important"): the status · platform · discipline line left the
   cards and the "Built with" pills came back under the name. Same rhythm on every card; the pills wrap on a 6px gap. */
.w-chiprow{row-gap:10px}
.w-tags{flex-basis:100%;font-family:var(--font-utility);font-size:.875rem;letter-spacing:.08em;text-transform:uppercase;color:var(--text-primary)}   /* the subtext under each project: 14px in the brighter grey (her 2026-10-26: "hard to read") */
/* the tech stack (her ask 2026-10-23: "a tech stack of all the things I used, the language it was coded
   in, if I used GitHub"), from site.json work.projects[].stack — only what the repos and case studies verify */
.w-stack{list-style:none;display:flex;flex-wrap:wrap;gap:6px;margin:calc(var(--space)*2) 0 0;padding:0}
.w-stack li{font-family:var(--font-utility);font-size:.8125rem;letter-spacing:.02em;line-height:1.2;color:var(--text-primary);
  border:1px solid var(--line);border-radius:var(--r-pill);padding:5px 11px}
@media (max-width:760px){.wproject{grid-template-columns:1fr;gap:calc(var(--space)*4);margin-bottom:calc(var(--space)*9)}
  .wproject .project-media-wrap{order:-1}}
/* PHONES, LIKE REELS (her ask 2026-10-23: A "doesn't feel like I'm scrolling on reels or tik tok"): each
   project fills the screen and a swipe settles on the next one, one at a time (REELS SETTLE in app.js eases
   it there once the finger is off and the scroll has stopped; nothing moves during the gesture). The GSAP focus still eases each
   project in and out on top. */
@media (max-width:760px){
  /* ONE SWIPE = ONE PROJECT, NEVER OVERSHOT (her: "I swipe and it stays over shot for too long and then snaps
     in. I just don't want the swipe to ever be over shot"). iPhone's native snapping on the page glides past and
     snaps back, so app.js pages the list itself (REELS PAGING): the page follows the finger 1:1, and on release
     GSAP eases to the next project (or back) with a decelerating curve that never passes it. */
  /* natural height, not a full screen each (her: "when I'm not in the reels there's too much white space between them");
     the reels still click one project to the centre of the screen at a time */
  #work .wproject{margin-bottom:0;align-content:center;gap:calc(var(--space)*3);
    padding-top:calc(var(--space)*4);padding-bottom:calc(var(--space)*4)}
  /* the WHOLE phone always shows (her: "the phone should never get cut off"): every screen is capped by the
     screen's height, and the card carries only the name and its headline, smaller; the tags and stack stay
     on desktop, in the swipe deck (press and hold) and on the case study */
  #work .wproject .project-media-wrap{max-height:64svh;display:grid;grid-template-columns:minmax(0,1fr);place-items:center}   /* a full-width column: an auto one sized the shots to nothing */
  #work .wproject .project-media-wrap>*{width:100%}   /* browser and laptop shots keep full width; phones size by height below */
  #work .wproject .phone-media{height:min(64svh,560px);width:auto;max-width:none;aspect-ratio:1.1036/2.2705}
  #work .wproject .project-media,#work .wproject .browser-media,#work .wproject .mac-media{max-height:64svh}
  #work .wproject .w-outcome{font-size:clamp(1.15rem,5vw,1.4rem);line-height:1.3}
  #work .wproject .w-tags,#work .wproject .w-stack{display:none}
  #work .wproject .w-chiprow{margin-top:calc(var(--space)*1.5)}
  /* paging back UP shows where you are (her ask: "when you scroll up, Selected Projects should show"): the section
     head pins to the top and slides in on the way up, tucks away on the way down. Above the top haze. */
  /* scrolls away with the page like every other heading (her 2026-10-24: "I don't like the way that selected project
     stays like weird banner when I scroll"); it used to stick under the nav over the cards */
  .work-sec[data-view="list"] .work-head{padding:10px 0 16px;margin:0}
  /* the first project sits right under the heading (her: "this is way too much space it looks weird"); every card is a
     full-screen panel with its content centred, which left ~300px of nothing between the heading and the first demo */
  .work-sec[data-view="list"] .view-list{margin-top:8px}
  #work .view-list .wproject:first-child{padding-top:12px}   /* #work: outranks the card rule below */
  .work-sec[data-view="list"] .work-head .section-title{font-size:1.25rem}
  /* no fade-at-rest (her 2026-10-29: "I don't like that when I'm scrolling I have to watch the peripherals dim every
     time"): the 2026-10-24 rest dim faded the neighbours away each time the scroll stopped and back on each swipe. The
     GSAP focus above, which follows the finger, is the only dimming now */
}
.project-media-wrap{display:flex;justify-content:center}

${PHONE_CSS}

/* the landscape card and the Mac window must end up the SAME box. The window is
   1.945 of body plus 80 logical px of chrome at a 1280pt reference, i.e. total height
   = w*(1/1.945 + 80/1280) — a constant ratio of 1.7343, whatever the width. */
.project-media{position:relative;border-radius:var(--r-media);overflow:hidden;border:1px solid var(--line);background:var(--bg-raised);aspect-ratio:1.7343;width:100%}
.project-media video,.project-media img.poster{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
[data-video] video{opacity:0;transition:opacity var(--motion-base) var(--ease-standard)}
[data-video].playing video{opacity:1}

/* ---------- Chrome, drawn once (home-card window + the MacBook's screen) ----------
   Everything is sized in --u = one logical pt of the window the chrome pretends to
   be, so the same two rows serve the 1280pt standalone window and the maximized
   window on the MacBook's 1512pt display. Metrics and colors are Chrome's own,
   checked against her screenshot: 40pt tab strip #DEE1E6 with a white 34pt active
   tab, 12pt traffic lights 8pt apart, 40pt toolbar with the #F1F3F4 omnibox pill,
   ink #202124, icons #5F6368. Hard-coded px or invented tints are the two things
   that give a fake browser away. */
${CHROME_CSS}

/* the standalone window: 1280pt wide, 10pt radius. Tab strip + toolbar stay 80u
   total — the 1.7343 SAME-box contract with the landscape cards depends on it. */
.browser{position:relative;container-type:inline-size;width:100%;--u:.0781cqw;
  border-radius:calc(10*var(--u));overflow:hidden;background:#DEE1E6;
  box-shadow:calc(var(--lx,0)*24*var(--u)) calc(var(--ly,1)*24*var(--u)) calc(54*var(--u)) var(--shadow-mid),
             calc(var(--lx,0)*2*var(--u)) calc(var(--ly,1)*2*var(--u)) calc(6*var(--u)) var(--shadow-soft),
             inset 0 0 0 1px rgba(24,38,32,.10)}
/* matches the 2880x1480 screen captures, so nothing gets cropped */
.browser-body{position:relative;aspect-ratio:1.945;background:#fff;overflow:hidden}
.browser-body img.poster,.browser-body video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:top center}

/* ---------- MacBook bezel (horizontal screens on case-study pages) ----------
   Drawn the way the phone is drawn: measured from her reference photo, not from
   memory. "mac bezel.png" is 917x576; with the base slab as the unit (896px wide)
   the pixels say: lid 759x515, inset 68px a side; bezel 11px on sides and bottom,
   25px on top with the camera 13px down; base slab 31px tall, thumb scoop 130x10px,
   bottom corners sweeping in 50px. Colors are sampled, not styled: #020202 glass
   behind a #3A3B3E edge line; base face #B1B3BA falling through #5E5F63 with a
   #97989D floor bounce; the scoop reads BRIGHTER than the face (#F2F4F9), its ends
   falling to #9EA0A5. Everything is in cqw so one frame serves every width. */
.mac-media{container-type:inline-size;width:100%}
.mac{position:relative;aspect-ratio:896/546;
  filter:drop-shadow(calc(var(--lx,0)*1.1cqw) calc(var(--ly,1)*1.1cqw) 2cqw rgba(12,14,20,.26)) drop-shadow(calc(var(--lx,0)*.3cqw) calc(var(--ly,1)*.3cqw) .7cqw rgba(12,14,20,.16))}
.mac-lid{position:absolute;top:0;left:7.59cqw;right:7.59cqw;height:57.48cqw;
  background:#020202;border-radius:1.8cqw 1.8cqw 0 0;
  box-shadow:inset 0 0 0 1px #3A3B3E,inset 0 .16cqw .3cqw rgba(255,255,255,.16)}
/* key light from the upper left, same rule as the phone — a symmetric device
   reads synthetic. The screen div paints over this, so it only touches the bezel. */
.mac-lid::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;
  background:linear-gradient(152deg,rgba(255,255,255,.07),rgba(255,255,255,0) 24%,rgba(0,0,0,0) 70%,rgba(0,0,0,.10))}
.mac-cam{position:absolute;top:1.05cqw;left:50%;transform:translateX(-50%);
  width:.6cqw;height:.6cqw;border-radius:50%;
  background:radial-gradient(circle at 36% 32%,#243048,#0A0C12 70%)}
/* The screen is a working Mac, not a void: menu bar, then Chrome maximized, then
   the page filling every remaining pixel — her rule from the reference screenshot,
   where no black glass shows around the site. The display plays a 1512pt 14",
   so inside the screen --u = screen-width/1512; the shared .chrome-* rows scale
   themselves. Menu bar is 24pt like the real one. */
.mac-screen{position:absolute;top:2.79cqw;left:8.82cqw;right:8.82cqw;bottom:4.69cqw;
  border-radius:.55cqw;background:#000;overflow:hidden;
  display:flex;flex-direction:column;--u:.05447cqw}
.mac-menubar{height:calc(24*var(--u));background:#F4F4F6;flex:0 0 auto;
  display:flex;align-items:center;gap:calc(11*var(--u));padding:0 calc(12*var(--u));
  font-family:var(--font-utility);font-size:max(4px,calc(10*var(--u)));color:#1D1D1F;
  white-space:nowrap;overflow:hidden}
.mac-menubar b{font-weight:700}
.mac-menubar .mb-apple{width:calc(11*var(--u));height:calc(11*var(--u));fill:#1D1D1F;flex:0 0 auto}
.mac-menubar .mb-right{margin-left:auto;display:flex;align-items:center;gap:calc(9*var(--u))}
.mac-menubar .mb-ic{width:calc(11*var(--u));height:calc(11*var(--u));fill:currentColor;flex:0 0 auto}
.mac-menubar .mb-batt{width:calc(17*var(--u))}
/* the page under the chrome lands at ~1.72; captures run 1.77-2.03, so cover from
   the top — a site cropping at the fold is what a real screen does anyway */
.mac-page{position:relative;flex:1;min-height:0;background:#fff;overflow:hidden}
.mac-page img.poster,.mac-page video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:top center}
.mac-base{position:absolute;left:0;right:0;bottom:0;height:3.47cqw;
  border-radius:.3cqw .3cqw 5.6cqw 5.6cqw / .3cqw .3cqw 2.6cqw 2.6cqw;
  background:linear-gradient(#B1B3BA 0 40%,#A9ABB2 50%,#83848A 62%,#5E5F63 76%,#56575C 82%,#97989D 90%,#6E6F74 100%)}
/* the ends fall off darker — the right a touch more, the same key light again */
.mac-base::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;
  background:linear-gradient(90deg,rgba(0,0,0,.14),rgba(0,0,0,0) 7%,rgba(0,0,0,0) 93%,rgba(0,0,0,.20))}
.mac-base::before{content:"";position:absolute;top:0;left:50%;transform:translateX(-50%);
  width:14.5cqw;height:1.15cqw;border-radius:0 0 999px 999px;
  background:linear-gradient(90deg,#9EA0A5,#EDEFF4 14%,#F2F4F9 86%,#9EA0A5)}

/* her ampersand in display type (see amp() in build.js; dials in studies/tweaker-amp/) */
:root{--amp-font:${AMP.font};--amp-size:${AMP.size};--amp-drop:${AMP.drop};--amp-gap:${AMP.gap}}
:is(h1,h2,h3,.section-title) .amp{font-family:var(--amp-font),var(--font-display);font-style:normal;font-weight:inherit;font-size:calc(var(--amp-size) * 1em);
  line-height:0;position:relative;top:calc(var(--amp-drop) * 1em);margin:0 calc(var(--amp-gap) * 1em)}
/* ------------------------------------------------ disciplines */
.panels{display:flex;gap:calc(var(--space)*1.5);height:min(72vh,620px)}
.panel{position:relative;flex:1 1 0;min-width:0;border-radius:var(--r-media);overflow:hidden;cursor:pointer;border:1px solid var(--line);
  transition:flex-grow var(--motion-slow) var(--ease-enter);background:var(--bg-raised)}
.panel.active{flex-grow:8}
.panel img,.panel video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:saturate(.94)}
.panel::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(18,35,32,0) 38%,rgba(18,35,32,.85) 100%);
  transition:opacity var(--motion-base) var(--ease-standard)}
.panel video{opacity:0;transition:opacity var(--motion-base) var(--ease-standard);z-index:1}
/* .v-live is stamped by JS the moment play() resolves: the clip shows whenever it is
   actually running — active or collapsed — and the poster img holds the frame anywhere
   playback can't start (Low Power Mode, reduced motion, data saver) */
.panel.has-video.v-live video{opacity:1}
.panel-collapsed-label{position:absolute;bottom:calc(var(--space)*3);left:50%;transform:translateX(-50%) rotate(180deg);writing-mode:vertical-rl;
  font-family:var(--font-utility);font-size:.75rem;letter-spacing:.12em;text-transform:uppercase;color:var(--text-on-deep);white-space:nowrap;z-index:2;opacity:.9;
  transition:opacity var(--motion-base) var(--ease-standard);text-shadow:0 1px 6px var(--shadow-strong)}
.panel.active .panel-collapsed-label{opacity:0;pointer-events:none}
.panel-content{position:absolute;left:0;right:0;bottom:0;z-index:2;padding:calc(var(--space)*4);opacity:0;transform:translateY(12px);
  transition:opacity var(--motion-base) var(--ease-enter) 120ms,transform var(--motion-base) var(--ease-enter) 120ms;pointer-events:none}
.panel.active .panel-content{opacity:1;transform:none}
/* THE WORDS NEVER RE-FLOW (her 2026-11-19: "the words adjust their layout as the squares expand and contract … it
   should just appear in the format that it will be finally when it is fully expanded"): the copy is laid out at the
   OPEN panel's width (--open-w, measured by app.js from the row) from the first frame, and the growing panel simply
   uncovers it. Phones stack the panels, where only the height moves, so they keep the plain full width. */
@media (min-width:761px){.panel-content{right:auto;width:var(--open-w,100%)}}
.p-org{font-family:var(--font-utility);font-size:.75rem;letter-spacing:.12em;text-transform:uppercase;color:var(--accent-bright);margin-bottom:calc(var(--space)*1)}
.p-title{font-family:var(--font-display);font-weight:400;color:var(--text-on-deep);font-size:clamp(1.3rem,2.2vw,1.9rem);line-height:1.2;margin-bottom:calc(var(--space)*1);max-width:24ch}
.p-desc{color:var(--text-on-deep-secondary);font-size:.98rem;line-height:1.5;max-width:52ch}
@media (max-width:760px){.panels{flex-direction:column;height:auto}
  .panel{height:84px;flex:none;transition:height var(--motion-slow) var(--ease-enter)}
  .panel.active{height:360px;flex:none}
  /* the open panel's scrim starts much higher on a phone (2026-08-19: "the gradient
     doesn't go high enough so the text is a little hard to read") — 360px of panel
     holds three lines of content, and the desktop 38% start left them on raw photo */
  .panel.active::after{background:linear-gradient(180deg,rgba(18,35,32,0) 6%,rgba(18,35,32,.62) 45%,rgba(18,35,32,.92) 100%)}
  .panel-collapsed-label{writing-mode:horizontal-tb;transform:translateX(-50%);bottom:auto;top:50%;margin-top:-.5em}}
/* press-and-hold on touch peeks at the photo: text and scrim lift while held
   (2026-08-19 her ask). Hover devices don't need it — nothing covers the image
   until the panel is active, and a mouse can simply move away. */
@media (hover:none){
  .panel,.panel img{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
  .panel.peek::after,.panel.peek .panel-content,.panel.peek .panel-collapsed-label{opacity:0}
}

/* ------------------------------------------------ story */
.story{margin:0}
/* capped at its natural width so it is never upscaled — a soft GIF would undo the point */
.story img{width:100%;max-width:1000px;height:auto}
/* the stacked cut is a different shape, and <source> carries no dimensions — without this
   the phone reserves the wide aspect and the page jumps when the GIF lands */
@media (max-width:760px){.story img{aspect-ratio:660/1060;max-width:none}}
/* night: the GIF's background is the DAY cream, baked into its pixels so it can sit
   seamlessly on the day page. Rather than repaint her artwork, night frames it as the
   object it is — a notebook page, lit on a dark desk. */
[data-theme="night"] .story img{border-radius:var(--r-media);box-shadow:0 16px 44px var(--shadow-mid)}

/* ------------------------------------------------ about + footer */
.about-band{display:grid;grid-template-columns:180px 1fr;gap:calc(var(--space)*7);align-items:center}
.about-band .headshot{width:180px;height:180px;border-radius:50%;object-fit:cover;box-shadow:calc(var(--lx,0)*18px) calc(var(--ly,1)*18px) 40px var(--shadow-mid)}
/* display type is the reference blue, same rule as .hero h1 and .section-title — this is
   the architecture/brand sentence, and it is a headline, not body copy */
.about-title{font-family:var(--font-display);font-weight:400;font-size:clamp(1.5rem,2.9vw,2.3rem);line-height:1.25;margin-bottom:calc(var(--space)*2);max-width:30ch;color:var(--ink-blue)}
/* The about copy is a short essay, not a blurb, so it is set as paragraphs. The gap between
   them is one line of its own leading — enough to separate two thoughts, not so much that
   the three read as three separate blocks — and only the last one carries the full space
   down to the resume button. */
.about-body{color:var(--text-secondary);line-height:1.6;max-width:62ch;margin-bottom:1.6em}
.about-body:last-of-type{margin-bottom:calc(var(--space)*3)}
/* ---- the longer story (2026-08-25 her ask): the headline stands alone and the writing
   folds away. The reveal is the 0fr→1fr grid-row trick — the browser animates the row,
   the inner div clips, nothing is ever measured in JS. The paragraphs also drift in a
   few px and fade, so opening reads as the text arriving, not a box resizing. */
.about-more{display:grid;grid-template-rows:0fr;transition:grid-template-rows var(--motion-slow) var(--ease-standard)}
/* visibility rides the fade with a delay so screen readers and find-in-page skip the
   folded copy, but the close animation still shows the text on its way out */
.about-more>div{overflow:hidden;opacity:0;transform:translateY(-6px);visibility:hidden;
  transition:opacity var(--motion-slow) var(--ease-standard),transform var(--motion-slow) var(--ease-standard),
    visibility 0s var(--ease-standard) var(--motion-slow)}
.about-more.open{grid-template-rows:1fr}
.about-more.open>div{opacity:1;transform:none;visibility:visible;transition-delay:0s}
.rm-mode .about-more,.rm-mode .about-more>div{transition:none}
/* .btn-link was drawn for <a>; on a real <button> the UA's own border and padding come
   with it and read as a boxed control — strip everything but the drawn underline */
.about-toggle{margin-top:10px;margin-bottom:calc(var(--space)*4);position:relative;   /* margin-top: a tiny bit lower (her ask 2026-10-24) */

  border:0;border-bottom:1.5px solid var(--teal-baby);padding:0 0 7px;background:none}
.about-toggle:hover{border-color:var(--ink-blue)}
/* ---- education (2026-08-25 her ask): the Block M and the Google G, official marks at
   full colour — credentials, so they sit small beside their words above a hairline,
   the same quiet register as the client wall. The marks are height-locked so the two
   sit optically equal whatever their native boxes are. */
.about-creds{display:flex;flex-wrap:wrap;gap:calc(var(--space)*3) calc(var(--space)*7);
  border-top:1px solid var(--line);padding-top:calc(var(--space)*4);
  margin:calc(var(--space)*1) 0 calc(var(--space)*4);max-width:62ch}
.about-cred{display:flex;align-items:center;gap:14px}
.about-cred img{height:30px;width:auto;flex:none}
.about-cred .cred-name{font-weight:500;color:var(--text-primary);font-size:.92rem;line-height:1.35}
.about-cred .cred-detail{color:var(--text-secondary);font-size:.83rem;line-height:1.4}
@media (max-width:700px){.about-band{grid-template-columns:1fr}.about-band .headshot{width:130px;height:130px}}

/* ---- the pot ---------------------------------------------------------------------------
   Madhu's ink drawing, standing on the rule that runs across the top of the footer, so it
   reads as an object resting on a surface rather than as an image placed near one.

   bottom:100% is what does that. An absolutely positioned child is laid out against its
   containing block's PADDING box, and the footer's 1px rule is drawn just outside that — so
   bottom:100% puts the base of the pot exactly on the underside of the line, and the line
   passes behind its foot. Tying it to the footer rather than to the section above also means
   it stays on the line if the about copy ever changes length.

   A MASK rather than an <img>: the drawing is ink on paper photographed on a phone, and the
   page is cream, so a plain image would land a grey rectangle above the footer.
   tools/lift-pot.js rebuilds the alpha from the photo's local contrast and the colour comes
   from the palette here — same treatment as her handwriting in the hero and the client logos.

   transform-origin is the bottom centre because that is exactly where the pot meets the
   line it is standing on; rotating about anything else reads as it pivoting in mid-air
   rather than tipping on its base. The rocking is integrated in JS — see makeJS. */
/* The shelf is the footer rule, and align-items:flex-end is what puts the pot's foot on it
   and keeps it there whatever the drawing's height does. --pot-base is the single size knob.
   It went up by half (116 -> 172px at the top of the ramp) when the dog was taken off the
   line: the old number was chosen so the pot would not be dwarfed by an animal 3.5x its
   height standing next to it, and with nothing beside it that size reads as a leftover
   rather than as an object. */
.footer-shelf{position:absolute;bottom:100%;right:clamp(8px,5vw,76px);
  --pot-base:clamp(112px,12vw,172px);
  display:flex;align-items:flex-end;pointer-events:none}
.footer-shelf>*{pointer-events:auto}

.pot{width:var(--pot-base);aspect-ratio:var(--pot-w)/var(--pot-h);
  /* no tap-highlight: iOS paints its dark rectangle over the pot's whole box on touch
     (2026-08-19 "i dont like that it has this dark background") — the rock is the feedback */
  -webkit-tap-highlight-color:transparent;
  background:var(--ink-blue);
  -webkit-mask:var(--pot) center bottom/contain no-repeat;
  mask:var(--pot) center bottom/contain no-repeat;
  transform-origin:50% 100%;will-change:transform;cursor:pointer}

/* THE DOG THAT USED TO STAND HERE IS GONE (her ask, 2026-08-12) — with it went .dog,
   .dog-l, .dog-head, the four stacked masks and the three-spring bark in makeJS. The pot is
   now the only thing on the shelf, which is why it has grown: at the old size it was scaled
   to sit beside an animal three and a half times its height, and alone on the line that
   reads as an ornament that got left behind. tools/lift-dog.js and assets/about/dog*.png
   are still on disk; nothing references them. */

@media (max-width:640px){.footer-shelf{right:clamp(6px,4vw,32px);--pot-base:clamp(92px,17vw,124px)}}
.resume-band{text-align:center}
.big-link{font-family:var(--font-display);font-size:clamp(2rem,5vw,3.6rem);color:var(--text-primary);text-decoration:none;transition:color var(--motion-fast) var(--ease-standard)}
.big-link:hover,.big-link:focus-visible{color:var(--accent)}
footer{border-top:1px solid var(--line);padding:calc(var(--space)*5) calc(var(--space)*6);display:flex;justify-content:space-between;align-items:center;gap:16px;max-width:1240px;margin:0 auto;position:relative;z-index:1}
footer a{color:var(--text-primary);text-decoration:none;font-size:.92rem;transition:color var(--motion-fast) var(--ease-standard)}
footer a:hover{color:var(--accent)}
.foot-links{display:flex;align-items:center;gap:calc(var(--space)*3);flex-wrap:wrap;justify-content:center}
.foot-mark{font-family:var(--font-display);font-size:1.3rem}
.foot-note{font-family:var(--font-utility);font-size:.75rem;letter-spacing:.08em;color:var(--text-secondary)}
@media (max-width:640px){footer{flex-direction:column;gap:10px;text-align:center;
  /* the fixed Night/Day pill lives in the bottom-left corner — without this the last
     footer line scrolls in underneath it */
  padding-bottom:calc(var(--space)*11)}
  section{padding-left:calc(var(--space)*3);padding-right:calc(var(--space)*3);padding-top:calc(var(--space)*10);padding-bottom:calc(var(--space)*10)}}

/* ------------------------------------------------ painted panels
   Every decorative panel gradient on the case-study pages is gone: she asked for paint
   texture rather than gradients. Each surface is now a flat palette token with her own
   brush swatch laid over it, so a big block of colour still has grain and brush direction
   without being shaded from one corner to another.
   The ::before sits at z-index:-1 inside the panel's own isolated stacking context, which
   paints it above the panel's background but below its content — so text stays crisp.
   ONE gradient survives on purpose: the scrim on .panel::after. That one is not decoration,
   it is what keeps cream type legible over an arbitrary photograph. */
.cs-hero-band,.cs-next-card,.cs-media-inner.deep,
.cs-stats-band,.cs-media-inner.wash,.cmp-col.after{position:relative;isolation:isolate}
.cs-hero-band::before,.cs-next-card::before,.cs-media-inner.deep::before,
.cs-stats-band::before,.cs-media-inner.wash::before,.cmp-col.after::before{
  content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;border-radius:inherit;
  background:var(--paint-ink);opacity:.5;
  -webkit-mask:url(assets/hero/paint-wash.png?v=${BUILD_V}) repeat center/504px 2032px;
  mask:url(assets/hero/paint-wash.png?v=${BUILD_V}) repeat center/504px 2032px}
/* the brush ink is one step off the panel's own fill, so the texture reads as brushwork in
   the same colour rather than as a stain in a different one */
.cs-hero-band,.cs-next-card,.cs-media-inner.deep{--paint-ink:var(--bg-deep-raised)}
.cs-hero-band.light,.cs-stats-band,.cs-media-inner.wash,.cmp-col.after{--paint-ink:var(--bg-raised)}

/* ================================================ case study pages */
.cs-hero{position:relative;z-index:1;padding:96px 16px 0}
.cs-hero-band{max-width:1240px;margin:0 auto;border-radius:24px;overflow:hidden;position:relative;
  background:var(--bg-deep);color:var(--text-on-deep);padding:clamp(28px,4.5vw,56px)}
.cs-hero-band.light{background:var(--accent-wash);color:var(--text-primary)}

/* ---- the design-system door (2026-08-26 "I just want it to be an icon"): one round
   outlined control in the hero band's top-right corner, sitting on the band's own
   padding grid. No label at rest — the brush glyph is the whole button. The words live
   in the CURSOR (2026-08-28 her ask): hovering rolls the dot out into the same pill
   the case cards use for "I'm curious", reading "View design system" — data-curious
   carries the label, the cursor code does the rest. Hairline border, matching the
   theme-toggle ring, is what "delicate" means on this site. */
/* the case-study corner arrows (see edgeArrows): the walkthrough pages' round arrow buttons, hiding with the nav */
.cs-edge{position:fixed;top:22px;z-index:60;width:48px;height:48px;border-radius:50%;border:1px solid #2a2f3a;display:grid;place-items:center;
  background:rgba(15,16,19,.75);color:#e9eaee;transition:transform .6s cubic-bezier(.22,1,.36,1),opacity .5s ease,border-color .2s}
.cs-edge svg{width:20px;height:20px}
.cs-edge.prev{left:24px}.cs-edge.next{right:24px}
.cs-edge:hover{border-color:#5a6070}
.cs-edge:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
body:has(.nav-wrap.nav-hidden) .cs-edge{transform:translateY(-160%);opacity:0;pointer-events:none}
@media (max-width:700px){.cs-edge{display:none}}
.ds-link{position:absolute;top:clamp(28px,4.5vw,56px);right:clamp(28px,4.5vw,56px);z-index:3;
  width:36px;height:36px;border-radius:50%;display:flex;align-items:center;justify-content:center;
  border:1px solid currentColor;color:var(--text-on-deep);
  transition:background-color var(--motion-fast) var(--ease-standard),
             border-color var(--motion-fast) var(--ease-standard),
             color var(--motion-fast) var(--ease-standard)}
.cs-hero-band.light .ds-link{color:var(--accent)}
.ds-link:hover,.ds-link:focus-visible{background:var(--accent-press);border-color:var(--accent-press);
  color:var(--text-on-accent)}
.ds-link svg{width:15px;height:15px;display:block}
@media (max-width:600px){
  .ds-link{width:32px;height:32px}
  .ds-link svg{width:13px;height:13px}
}
/* below 900px the title's first line can run under the circle (Stack's "Budgeting that"
   did) — clear its lane, but only when the band actually carries the button. Desktop
   widths are left alone so the twoLine() fitting keeps measuring the real column. */
@media (max-width:900px){
  .cs-hero-band:has(.ds-link) .cs-kicker,
  .cs-hero-band:has(.ds-link) .cs-title{padding-right:44px}
}

.cs-kicker{font-family:var(--font-utility);font-size:.75rem;letter-spacing:.16em;text-transform:uppercase;color:var(--accent-bright);margin-bottom:14px}
.cs-hero-band.light .cs-kicker{color:var(--accent-deep)}
.cs-title{font-family:var(--font-display);font-weight:400;font-size:clamp(2rem,4.6vw,3.6rem);line-height:1.12;max-width:22ch;text-wrap:balance;margin-bottom:12px}
/* A HEADLINE THAT STATES THE BUSINESS PROBLEM IS LONGER THAN ONE THAT ASKS A QUESTION.
   "What if your playlist knew how to DJ?" fits a 22ch measure at 3.6rem in two lines; the
   Atlantic headline is a full sentence with the number in it and would run to six. Rather
   than cut her copy, a long one steps down a size and out to a wider measure — the same
   move a magazine makes, and it still reads as the loudest thing on the band. The cut is at
   72 characters because that is where 22ch × 3.6rem stops fitting three lines. */
.cs-title.long{font-size:clamp(1.65rem,3.1vw,2.5rem);line-height:1.2;max-width:32ch}
.cs-tagline{font-size:clamp(1rem,1.6vw,1.2rem);line-height:1.5;max-width:58ch;text-wrap:balance;color:var(--text-on-deep-secondary)}
.cs-hero-band.light .cs-tagline{color:var(--text-secondary)}
.cs-hero-media{margin-top:clamp(24px,4vw,44px);border-radius:var(--r-media);overflow:hidden;box-shadow:0 30px 80px var(--shadow-strong)}
.cs-hero-media img,.cs-hero-media video{width:100%;height:auto}
.cs-hero-phones{margin-top:clamp(24px,4vw,44px);display:flex;justify-content:center;gap:clamp(16px,3vw,42px);align-items:flex-start}
.cs-hero-phones>img{width:min(38%,300px);height:auto;filter:drop-shadow(calc(var(--lx,0)*24px) calc(var(--ly,1)*24px) 44px var(--shadow-mid))}
.cs-hero-phones .phone-media{width:min(38%,218px);max-width:218px}
.cs-hero-phone-video{margin-top:clamp(24px,4vw,44px);display:flex;justify-content:center}
.cs-hero-phone-video .phone-media{max-width:225px}
.cs-intro{max-width:900px;margin:0 auto;padding:calc(var(--space)*9) calc(var(--space)*6) 0}
.cs-intro p{font-size:clamp(1.05rem,1.7vw,1.25rem);line-height:1.65;margin-bottom:calc(var(--space)*3);max-width:62ch}
.cs-meta{max-width:900px;margin:0 auto;padding:calc(var(--space)*5) calc(var(--space)*6);display:flex;flex-wrap:wrap;gap:calc(var(--space)*6) calc(var(--space)*8)}
.cs-meta div{min-width:120px}
.cs-meta dt{font-family:var(--font-utility);font-size:.75rem;letter-spacing:.14em;text-transform:uppercase;color:var(--text-secondary);margin-bottom:6px}
.cs-meta dd{font-size:.95rem}
.cs-meta a{color:var(--accent-deep)}
/* The tags under a case study title are the button sheet's chip — same shape, same rank, so
   they now carry .chip and this rule only lays them out. They used to be glass pills, which
   put a frosted panel treatment on a piece of taxonomy and made them read as controls. */
.cs-tags{display:flex;gap:10px;flex-wrap:wrap;margin-top:18px}

.cs-stats{max-width:1240px;margin:calc(var(--space)*6) auto 0;padding:0 calc(var(--space)*2)}
.cs-stats-band{border-radius:24px;background:var(--accent-wash);padding:clamp(20px,3.5vw,40px);display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px}
.stat-card{border-radius:var(--r-card);padding:22px 22px 20px}
.stat-value{font-family:var(--font-display);font-size:clamp(1.9rem,3.4vw,2.8rem);color:var(--accent-deep);line-height:1.05;margin-bottom:8px}
.stat-label{font-size:.88rem;line-height:1.45;color:var(--text-secondary)}

.cs-row{max-width:1100px;margin:0 auto;padding:calc(var(--space)*10) calc(var(--space)*6) 0;display:grid;grid-template-columns:220px 1fr;gap:calc(var(--space)*6)}
.cs-label{font-family:var(--font-utility);font-size:.75rem;letter-spacing:.14em;text-transform:uppercase;color:var(--accent);position:sticky;top:96px;align-self:start;padding-top:6px}
/* the case-study equivalent of .section-title, so it takes the same reference blue.
   .cs-title is deliberately NOT blue — it sits on the deep teal band, where the blue goes
   muddy; on that band the light cream is the display colour. */
/* a section heading breaks as AT MOST two lines: an inline per-heading
   max-width (see twoLine() in the case-study template — titles, taglines and
   captions get the same treatment) forces the wrap on long strings, and balance
   splits the pair evenly instead of leaving a one-word second line. A heading
   short enough to fit this 34ch measure on one line gets no inline clamp and
   stays a single line — never stretch a short heading across two. */
.cs-heading{font-family:var(--font-display);font-weight:400;font-size:clamp(1.5rem,2.8vw,2.2rem);line-height:1.2;margin-bottom:calc(var(--space)*3);max-width:34ch;text-wrap:balance;color:var(--ink-blue)}
.cs-body p{color:var(--text-secondary);line-height:1.65;font-size:1.02rem;margin-bottom:calc(var(--space)*2.5);max-width:62ch}
.cs-quote{border-left:3px solid var(--accent);padding:6px 0 6px 22px;margin:calc(var(--space)*3) 0}
.cs-quote p{font-family:var(--font-display);font-size:clamp(1.2rem,2vw,1.6rem);line-height:1.35;color:var(--text-primary);margin-bottom:8px}
.cs-quote cite{font-family:var(--font-utility);font-size:.75rem;letter-spacing:.08em;text-transform:uppercase;color:var(--text-secondary);font-style:normal}
@media (max-width:820px){.cs-row{grid-template-columns:1fr;gap:calc(var(--space)*2)}.cs-label{position:static}}

/* width:100% because the auto side-margins switch off flex-stretch inside .cs-section,
   and a band that shrink-wraps is sized by its CAPTION — so browser-framed videos
   (absolutely-positioned contents, no intrinsic width) rendered 755/728/576px wide in
   one scroll (2026-08-28 "jumping around in size"). Full width pins every band to the
   same 1240px rail the hero band sits on. */
.cs-media-band{width:100%;max-width:1240px;margin:calc(var(--space)*7) auto 0;padding:0 calc(var(--space)*2)}
.cs-media-inner{border-radius:24px;padding:clamp(20px,4vw,56px);display:flex;flex-direction:column;align-items:center;gap:18px}
.cs-media-inner.wash{background:var(--accent-wash)}
.cs-media-inner.deep{background:var(--bg-deep)}
.cs-media-frame{border-radius:var(--r-media);overflow:hidden;width:100%;box-shadow:0 24px 60px var(--shadow-mid);position:relative}
.cs-media-frame img,.cs-media-frame video{width:100%;height:auto}
.cs-phones{display:flex;justify-content:center;gap:clamp(14px,3vw,40px);width:100%;align-items:flex-start}
.cs-phones>img{width:min(42%,300px);height:auto;filter:drop-shadow(calc(var(--lx,0)*22px) calc(var(--ly,1)*22px) 40px var(--shadow-mid))}
.cs-phones .phone-media{width:min(42%,218px);max-width:218px}
.cs-phone-col{display:flex;flex-direction:column;align-items:center;gap:12px;width:min(42%,218px)}
.cs-phone-col .phone-media{width:100%;max-width:218px}
.cs-phone-label{font-family:var(--font-utility);font-size:.78rem;letter-spacing:.14em;text-transform:uppercase;color:var(--text-caption)}
.cs-media-inner.deep .cs-phone-label{color:var(--text-on-deep-secondary)}
/* the empty slot: a phone-shaped dashed outline (same ratio and corner radius as
   .phone) holding a sentence instead of a screen */
.cs-phone-none{width:100%;max-width:218px;aspect-ratio:1.1036/2.2705;box-sizing:border-box;
  border:1.5px dashed var(--line);border-radius:16.85%/8.19%;
  display:flex;align-items:center;justify-content:center;padding:14%}
.cs-phone-none p{font-family:var(--font-utility);font-size:.85rem;line-height:1.55;
  color:var(--text-secondary);text-align:center;text-wrap:balance;margin:0}
.cs-media-inner.deep .cs-phone-none{border-color:var(--line-on-deep)}
.cs-media-inner.deep .cs-phone-none p{color:var(--text-on-deep-secondary)}
/* 1rem = 12pt — the floor for caption legibility. --text-caption exists because
   --text-secondary is only 3.9:1 on the accent-wash band these captions sit on;
   the darker step clears WCAG AA (4.5:1) on both wash and raised fills. */
.cs-caption{font-family:var(--font-utility);font-size:1rem;letter-spacing:.03em;line-height:1.6;color:var(--text-caption);max-width:58ch;text-wrap:balance;text-align:center}
.cs-media-inner.deep .cs-caption{color:var(--text-on-deep-secondary)}

/* before / after compare */
.cs-compare{max-width:1100px;margin:calc(var(--space)*6) auto 0;padding:0 calc(var(--space)*6);display:grid;grid-template-columns:1fr 1fr;gap:16px}
.cmp-col{border-radius:var(--r-card);padding:clamp(18px,2.6vw,30px)}
.cmp-col.before{background:var(--bg-raised);border:1px solid var(--line)}
.cmp-col.after{background:var(--accent-wash);border:1px solid var(--line-accent)}
.cmp-head{font-family:var(--font-utility);font-size:.75rem;letter-spacing:.16em;text-transform:uppercase;margin-bottom:18px;color:var(--text-secondary)}
.cmp-col.after .cmp-head{color:var(--accent-deep)}
.cmp-item{margin-bottom:20px}
.cmp-item:last-child{margin-bottom:0}
.cmp-item h4{font-size:.98rem;margin-bottom:6px}
.cmp-col.before .cmp-item h4{color:var(--text-secondary)}
.cmp-item p{font-size:.9rem;line-height:1.55;color:var(--text-secondary)}
.cmp-note{margin-top:6px;font-size:.8rem;color:var(--accent-deep);font-family:var(--font-utility)}
@media (max-width:760px){.cs-compare{grid-template-columns:1fr}}

/* ---- one section at a time (2026-08-25, from the Framer reference she sent) ------------
   Each .cs-section is sized to own the screen — min-height centres its content on the
   viewport — and app.js drives a scroll-LINKED crossfade over it: a section materialises
   as it approaches the middle of the screen and dissolves as it leaves, so the reader
   always holds exactly one thought. Inside these sections the old one-shot .fade
   entrances are retired (the section IS the fade — two fades stacked read as flicker).
   .cs-scroll is stamped by app.js only when the effect actually runs, so reduced motion
   and no-JS get plain stacked sections with the classic entrances. */
.cs-section{min-height:86svh;display:flex;flex-direction:column;justify-content:center;
  padding:calc(var(--space)*4) 0}
.cs-section .cs-row{padding-top:0}
.cs-scroll .cs-section{will-change:opacity}
.cs-scroll .cs-section .fade{opacity:1;transform:none;transition:none}
/* media keeps its NATURAL size (2026-08-25: the svh caps that squeezed a section onto
   one screen made the phone screens "way too small" — reverted). A tall section simply
   scrolls; the crossfade, not shrinking, is what delivers one-section-at-a-time. */
/* phones: content runs taller than the screen, so pinning each section to a viewport
   would leave dead cream between them — the crossfade still runs, sizing goes back to
   natural flow */
@media (max-width:820px){.cs-section{min-height:0;padding:calc(var(--space)*8) 0 calc(var(--space)*2)}}

/* The next-project tease, her spec: the pop-up shows up IN the box. On hover the
   card grows 128px upward (negative margin + equal extra bottom padding, so the
   page below never moves), the text — anchored to the card's top — rides up with
   the top edge, and the next case's cover device rises inside the card from its
   bottom edge, clipped by the card's own rounded corners. The 144px of margin
   above the card is the room the expansion grows into. */
.cs-next{max-width:1240px;margin:calc(var(--space)*18) auto calc(var(--space)*4);padding:0 calc(var(--space)*2)}
.cs-next-card{position:relative;overflow:hidden;display:flex;justify-content:space-between;align-items:flex-start;gap:20px;border-radius:24px;padding:clamp(24px,4vw,48px);text-decoration:none;
  background:var(--bg-deep);color:var(--text-on-deep);
  transition:margin var(--motion-base) var(--ease-standard),padding var(--motion-base) var(--ease-standard)}
.cs-next-copy{position:relative;z-index:1}
/* the plain tools page (renderSimpleCase) */
.tools-page{max-width:980px;margin:0 auto;padding:calc(var(--space)*20) calc(var(--space)*6) calc(var(--space)*12)}
.tp-title{font-family:var(--font-display);font-weight:600;font-size:clamp(2.4rem,5.2vw,4.2rem);line-height:1.05;letter-spacing:-.02em;color:var(--ink-blue)}
.tp-lead{margin-top:calc(var(--space)*3);max-width:52ch;font-size:clamp(1.05rem,1.6vw,1.25rem);line-height:1.6;color:var(--text-secondary)}
.tools-page .tp-tool{margin:calc(var(--space)*14) 0 0;padding:0;max-width:none}   /* not the global section padding */
.tp-h{font-family:var(--font-display);font-weight:600;font-size:clamp(1.5rem,2.6vw,2rem);line-height:1.2;color:var(--ink-blue)}
.tp-p{margin-top:calc(var(--space)*1.5);max-width:56ch;font-size:1.05rem;line-height:1.65;color:var(--text-secondary)}
.tp-tool .mac-media{margin-top:calc(var(--space)*5)}
@media (max-width:760px){.tools-page{padding:calc(var(--space)*14) calc(var(--space)*3) calc(var(--space)*8)}.tools-page .tp-tool{margin-top:calc(var(--space)*10)}}
.cs-next-card .k{font-family:var(--font-utility);font-size:.75rem;letter-spacing:.16em;text-transform:uppercase;color:var(--accent-bright);margin-bottom:10px}
.cs-next-card .t{font-family:var(--font-display);font-size:clamp(1.5rem,3.2vw,2.6rem);line-height:1.15}
.cs-next-peek{position:absolute;z-index:0;top:100%;right:clamp(28px,6vw,84px);pointer-events:none;
  transition:transform var(--motion-base) var(--ease-standard)}
.cs-next-peek.is-phone{width:190px}
.cs-next-peek.is-mac{width:470px}
@media (hover:hover) and (min-width:900px){
  .cs-next-card:hover,.cs-next-card:focus-visible{margin-top:-128px;padding-bottom:calc(clamp(24px,4vw,48px) + 128px)}
  /* a fixed 190px slice rises whatever the device: with top:100% the visible
     height IS the translate, so phone and MacBook tease equally */
  .cs-next-card:hover .cs-next-peek,.cs-next-card:focus-visible .cs-next-peek{transform:translateY(-190px)}
}

/* A play button is .play-btn + .btn.icon.solid — the shape, size and colour all come from
   the button system, and this rule only says where it sits and when it appears. It carries
   .solid rather than the sheet's teal outline because it is the one control that does not
   sit on the page cream: it floats over a screenshot or a video frame, and a transparent
   pill with a 1.5px line disappears against arbitrary artwork. A filled terracotta disc is
   the same system saying the same thing on an unknown background. */
.play-btn{position:absolute;bottom:16px;right:16px;z-index:6;display:none}
.btn-ic{display:block;width:40%;height:40%;fill:currentColor}
/* min-width/height too, or .btn's own min-height wins and the disc turns into a stadium */
.phone-media .play-btn.icon{bottom:9cqw;right:50%;transform:translateX(50%);
  width:36px;min-width:36px;height:36px;min-height:36px;font-size:.8rem}
.rm-mode .play-btn{display:inline-flex}
/* the button system brings its own teal focus ring (see .btn:focus-visible); this is the
   catch-all for every other link and control on the site */
a:focus-visible,button:focus-visible,[tabindex]:not([tabindex="-1"]):focus-visible{outline:2px solid var(--accent);outline-offset:3px;border-radius:4px}
main:focus{outline:none}   /* the skip link's landing spot, not a control */

/* settle fail-safe: nothing ever stays invisible, even if transitions never run */
.settled .w{opacity:1;transform:none;filter:none}
.settled .fade{opacity:1;transform:none}
/* flora and canvas keep their translateX(-50%) centering — force OPACITY only there;
   transform:none on either shoves it half a viewport right (found the hard way) */
.settled .hero h1,.settled .hero-cta-row{opacity:1;transform:none}
.settled .hero-flora{opacity:1}

/* reduced motion (the corner logo is left out: it moves the same on every device, her 2026-10-27 "exactly the same") */
.rm-mode .w,.rm-mode .fade{opacity:1;transform:none;filter:none;transition:none}
.rm-mode .hero h1,.rm-mode .hero-cta-row{opacity:1;transform:none;transition:none}
.rm-mode .hero-flora,.rm-mode .stick-cv{opacity:1;transition:none}
.rm-mode .nav-links a::after,.rm-mode .btn::after,.rm-mode .theme-toggle::after{transition:none}
.rm-mode .hero-line span.hs,.rm-mode .hero-line:hover span.hs{color:var(--ink-blue);transition:none}
.rm-mode .hero-line span.hs:hover,.rm-mode .hero-line .hs.waving .ch{transform:none}
`;
}

/* ---------------------------------------------------------------- JS */
function makeJS() {
  return `(function(){
  const finePointer=matchMedia('(hover: hover) and (pointer: fine)');
  /* FULL MOTION FOR EVERYONE (her 2026-11-25: "I don't care about reduced motion ... I don't want to have to follow Apple's reduced
     motion policy"): the OS Reduce Motion setting is ignored; only the site's own rm-mode class (no switch for it yet) calms it */
  const rmActive=()=>document.body.classList.contains('rm-mode');

  /* ---- day/night (2026-08-19). The boot script in <head> already stamped the right
     theme before paint; this is the live half: the labelled toggle, the smooth
     cross-fade (skipped under reduced motion), and — while no explicit choice is
     stored — a timer that flips the site the moment the viewer's own sun rises or
     sets mid-visit. mk-theme tells the stickman to re-read his ink. */
  const root=document.documentElement;
  const tgl=document.querySelector('.theme-toggle');
  let themeAnimT=0;
  function setTheme(mode,anim){
    const apply=()=>{
      if(mode==='night')root.setAttribute('data-theme','night');else root.removeAttribute('data-theme');
      if(tgl)tgl.setAttribute('aria-label',mode==='night'?'Switch to day mode':'Switch to night mode');
      dispatchEvent(new Event('mk-theme'));
      try{localStorage.setItem('mk-shown',mode)}catch(e){}   /* the case studies read this: one day/night across the whole site */
    };
    if(anim&&!rmActive()){
      /* one snapshot cross-fade where the API exists; the per-element .theme-anim
         class only for engines without it */
      /* the old cross-fade, kept (her 2026-11-23: "I liked the old transition from day to night mode better") */
      if(document.startViewTransition){document.startViewTransition(apply);return;}
      root.classList.add('theme-anim');clearTimeout(themeAnimT);
      themeAnimT=setTimeout(()=>root.classList.remove('theme-anim'),900);
    }
    apply();
  }
  /* back from a case study with the back button: this page comes out of the browser's cache as it was; take up the mode shown there */
  /* mk-shown = the mode on screen NOW, written by EVERY page on load and on every switch (her 2026-11-24: switching here then going back
     to a case study flipped it, because only the case studies wrote mk-shown and the back button restored their stale one) */
  const shown=()=>{try{localStorage.setItem('mk-shown',root.getAttribute('data-theme')==='night'?'night':'day')}catch(_){}};shown();
  addEventListener('pageshow',e=>{if(!e.persisted)return;let s=null;try{s=localStorage.getItem('mk-shown')}catch(_){}
    if((s==='night'||s==='day')&&s!==(root.getAttribute('data-theme')==='night'?'night':'day'))setTheme(s,false)});
  if(tgl){
    tgl.setAttribute('aria-label',root.getAttribute('data-theme')==='night'?'Switch to day mode':'Switch to night mode');
    tgl.addEventListener('click',()=>{
      const next=root.getAttribute('data-theme')==='night'?'day':'night';
      /* the timestamp is what lets the boot script expire this at the next sunrise or
         sunset — a choice made at noon should not still be pinning the site at 1am */
      try{localStorage.setItem('mk-theme',next);localStorage.setItem('mk-theme-at',String(Date.now()));localStorage.setItem('mk-shown',next)}catch(e){}
      setTheme(next,true);
    });
  }
  (function(){
    const sun=window.__mkSun;
    if(!sun||!sun.next||!sun.mode)return;
    const wait=sun.next-Date.now();
    /* the sun takes the site back mid-visit WHATEVER is stored: a toggle override only
       lasts until the next solar event, so the timer clears it and applies the sun's
       own mode (not a blind flip — a viewer already in that mode just stays there) */
    if(wait>0&&wait<=864e5)setTimeout(()=>{
      try{localStorage.removeItem('mk-theme');localStorage.removeItem('mk-theme-at')}catch(e){}
      setTheme(sun.mode,true);
    },wait);
  })();

  /* hero word-by-word reveal */
  const hero=document.querySelector('.hero');
  if(hero){
    /* the slow-connection safety net already showed the headline (see mk-late-h1): reveal at once, no replayed entrance */
    const h1Late=hero.querySelector('h1');
    if(h1Late&&parseFloat(getComputedStyle(h1Late).opacity)>.3){window.__mkLate=true;hero.classList.add('instant','revealed');requestAnimationFrame(()=>requestAnimationFrame(()=>hero.classList.remove('instant')))}
    /* split into per-word spans, recursing through elements so inline markup
       (the <em> in the hero line) survives the rewrite */
    document.querySelectorAll('.reveal-words').forEach(el=>{
      let seq=Number(el.dataset.seq||0);
      /* 900ms base: the pen starts while the headline (450ms->1.4s) settles. The hero
         paragraph overrides it via data-base so the architecture line only starts
         writing once the blooms have fully faded in (~1.8s) — the eyebrow keeps 900,
         which is the cue the blooms themselves resolve on. */
      const base=Number(el.dataset.base||900);
      /* the hero paragraph arrives a sentence at a time: each .hs after the first sits out
         an extra beat, so a thought finishes before the next one starts writing */
      let hold=0;
      const walk=node=>{
        [...node.childNodes].forEach(child=>{
          if(child.nodeType===3){
            const frag=document.createDocumentFragment();
            /* token = run-of-ink + its trailing space (same cut as a lookbehind split
               after \\s — but written without lookbehind, which iOS Safari only parses
               from 16.4: one lookbehind literal is a SyntaxError that kills this WHOLE
               file at parse time on older phones — no reveal, no video, no pot */
            (child.textContent.match(/[^\\s]*\\s|[^\\s]+$/g)||[]).forEach(tok=>{
              if(!tok)return;
              const w=document.createElement('span');w.className='w';
              w.style.transitionDelay=(base+seq++*55+hold)+'ms';w.textContent=tok;frag.appendChild(w);
            });
            node.replaceChild(frag,child);
          }else if(child.nodeType===1&&child.tagName==='IMG'){   // a logo arrives like a word, never ahead of its line
            const w=document.createElement('span');w.className='w w-img';w.style.transitionDelay=(base+seq++*55+hold)+'ms';node.replaceChild(w,child);w.appendChild(child);
          }else if(child.nodeType===1){
            if(child.classList.contains('hs')&&child.previousElementSibling)hold+=1000;
            walk(child);
          }
        });
      };
      walk(el);
      el.dataset.seqEnd=seq;
    });
    /* the bio lines wave like the headline (see .hero-line .hs .ch). Letters go INSIDE the reveal's word spans, so the
       words still arrive the same way and the clay figure still reads each word as one block of ground */
    if(matchMedia('(hover:hover)').matches)hero.querySelectorAll('.hero-line .hs').forEach(hs=>{
      hs.querySelectorAll('.w').forEach(w=>{if(w.querySelector('img')){   /* the word with the company logo waves too, logo and letters together (her 2026-11-23: "it doesn't lift the icon as far as it lifts the words") */
        w.querySelectorAll('img').forEach(im=>{const c=document.createElement('span');c.className='ch ch-img';im.replaceWith(c);c.appendChild(im)});
        const tw=document.createTreeWalker(w,NodeFilter.SHOW_TEXT),ts=[];let n;while(n=tw.nextNode())if(n.textContent.trim())ts.push(n);
        ts.forEach(n=>{const f=document.createDocumentFragment();[...n.textContent].forEach(ch=>{const c=document.createElement('span');c.className='ch';c.textContent=ch;f.appendChild(c)});n.replaceWith(f)});return}
        const t=w.textContent;w.textContent='';[...t].forEach(ch=>{const c=document.createElement('span');c.className='ch';c.textContent=ch;w.appendChild(c)})});
      const chs=[...hs.querySelectorAll('.ch')],st=Math.min(26,700/Math.max(1,chs.length));   // the whole line rises in ~0.7s, however long it is
      hs.addEventListener('mouseenter',()=>{if(!rmActive())chs.forEach((c,i)=>c.style.transitionDelay=(i*st)+'ms');hs.classList.add('waving')});
      hs.addEventListener('mouseleave',()=>{if(!rmActive())chs.forEach((c,i)=>c.style.transitionDelay=((chs.length-1-i)*st)+'ms');hs.classList.remove('waving')});
    });
    document.querySelectorAll('.lively').forEach(el=>{
      const txt=el.textContent;el.textContent='';
      /* letters grouped per WORD in a no-wrap span, so a line only ever breaks between words (2026-11-22: at 320px "Madhu" broke as
         "Mad / hu", since every letter is its own inline-block); every letter is still a .ch for the wave and for clay-her's footing */
      /* break points = every space (her no-orphan nbsp too), EXCEPT the last one, which keeps the last two words together (no orphan):
         "Hi, I'm Madhu" wraps as "Hi," / "I'm Madhu" when it must, never "Mad / hu" and never "Madhu" alone */
      const parts=txt.split(/([\\s\\u00a0]+)/).filter(Boolean),seps=parts.map((p,i)=>/^[\\s\\u00a0]+$/.test(p)?i:-1).filter(i=>i>=0);
      const glue=seps.length?seps[seps.length-1]:-1,groups=[];let cur='';
      parts.forEach((p,i)=>{if(/^[\\s\\u00a0]+$/.test(p)&&i!==glue){if(cur)groups.push(cur);groups.push(' ');cur=''}else cur+=p});if(cur)groups.push(cur);
      groups.forEach(g=>{const box=g===' '?el:el.appendChild(Object.assign(document.createElement('span'),{className:'lw'}));
        if(box!==el)box.style.whiteSpace='nowrap';
        [...g].forEach(ch=>{const c=document.createElement('span');c.className='ch';c.textContent=ch;box.appendChild(c)})});
      const stagger=26;
      el.addEventListener('mouseenter',()=>{if(!rmActive()){[...el.querySelectorAll('.ch')].forEach((c,i)=>c.style.transitionDelay=(i*stagger)+'ms')}el.classList.add('waving')});
      el.addEventListener('mouseleave',()=>{if(!rmActive()){const chs=[...el.querySelectorAll('.ch')];chs.forEach((c,i)=>c.style.transitionDelay=((chs.length-1-i)*stagger)+'ms')}el.classList.remove('waving')});
    });
    /* "landed": the headline's rise (450ms delay + 950ms) is done, so clay-her can step onto the d WITH the name and
       before the bio starts (data-base 1800) — her ask 2026-10-24 */
    const landHero=()=>{if(window.__mkHeroLanded)return;window.__mkHeroLanded=true;dispatchEvent(new Event('mk-hero-landed'))};
    const h1El=hero.querySelector('h1');
    if(h1El)h1El.addEventListener('transitionend',e=>{if(e.target===h1El&&e.propertyName==='transform')landHero()});   // the rise has truly finished: she stands on the d where it stays
    /* the tiles land last: once the bio's final word (its own delay + the word's rise) is in */
    const tilesIn=(tries=0)=>{const ws=[...hero.querySelectorAll('.hero-line .w')];
      if(!ws.length&&tries<40&&!rmActive())return setTimeout(()=>tilesIn(tries+1),100);   // the words are cut after fonts load: wait for them
      const last=ws.reduce((m,w)=>Math.max(m,parseFloat(w.style.transitionDelay)||0),0),t0=performance.now()-tries*100;
      [...hero.querySelectorAll('.cta-socials a')].forEach((a,i)=>a.style.setProperty('--i',i));
      setTimeout(()=>hero.classList.add('tiles-in'),rmActive()?0:Math.max(0,last+500-(performance.now()-t0)))};
    Promise.race([window.__mkBoot||0,new Promise(r=>setTimeout(r,32000))]).then(()=>requestAnimationFrame(()=>setTimeout(()=>{hero.classList.add('revealed');tilesIn();window.__mkHeroAt=performance.now();setTimeout(()=>{window.__mkHeroRising=true;dispatchEvent(new Event('mk-hero-rising'))},rmActive()?0:450);setTimeout(landHero,rmActive()?0:1700)},120)));   // (fail-safe if no transition fires)
    /* the hand-off (see .handoff): the headline lands ~1.4s in, waves once (rises in the accent, falls
       back), then shrinks while the bio grows. mk-hero-settled tells the clay figure the headline is at
       its final size, so she spawns on the d where it will stay. */
    const settleHero=()=>{window.__mkHeroSettled=true;dispatchEvent(new Event('mk-hero-settled'))};
    const nameEl=hero.querySelector('h1 .lively');
    if(rmActive()||!nameEl){hero.classList.add('handoff');settleHero()}
    /* counted from when the loader lifts, not from page load (2026-10-27): the loader now holds until the page has loaded,
       and timed from load this whole entrance played out behind it (her: "it used to load in one part at a time before") */
    else Promise.race([window.__mkBoot||0,new Promise(r=>setTimeout(r,32000))]).then(()=>setTimeout(()=>{
      const chs=[...nameEl.querySelectorAll('.ch')],run=chs.length*26;
      chs.forEach((c,i)=>c.style.transitionDelay=(i*26)+'ms');nameEl.classList.add('waving');
      setTimeout(()=>{
        chs.forEach((c,i)=>c.style.transitionDelay=((chs.length-1-i)*26)+'ms');nameEl.classList.remove('waving');
        setTimeout(()=>{hero.classList.add('handoff');setTimeout(settleHero,950)},run+350);
      },run+450);
    },1720));
  }

  /* ---- the damped spring the pot rocks on -----------------------------------------------
     The pot moves by being knocked and then settling, which is an equation and not an easing
     curve:

       theta'' = -w0^2 * f(theta) - 2*zeta*w0*theta'

     The first term is the restoring force, the second is the loss. zeta below 1 is
     underdamped, which is the case where it oscillates at all, and the pot wants a low one so
     that it rocks several times before it comes back to centre.

     f() is the shape of the restoring force, and the pot passes sin, because gravity's pull
     on a leaning body really does fall off as the sine of the tilt — which is most of why a
     big lean takes visibly longer to come back than a small one. (The solver takes f as an
     argument because the dog's neck, which used to stand beside it, was linear. The dog is
     gone; the argument is kept because a spring solver that hard-codes its own force law is
     the wrong shape of function.)

     Integrated at a FIXED substep with semi-implicit Euler. Fixed, because stepping by the
     frame delta makes the damping frame-rate dependent — the same nudge would settle faster
     on a 120Hz display than on a 60Hz one. Semi-implicit (velocity first, then position from
     the NEW velocity) because plain Euler slowly gains energy and these would never stop. */
  const DT=1/240;
  function spring(w0,zeta,shape){
    const f=shape||(t=>t);
    return {
      x:0, v:0,
      kick(dv){this.v+=dv},
      advance(dt){
        let acc=dt;
        while(acc>=DT){
          this.v+=(-w0*w0*f(this.x)-2*zeta*w0*this.v)*DT;
          this.x+=this.v*DT;
          acc-=DT;
        }
        return acc;
      },
      /* "still" has to be judged on BOTH position and velocity — a spring passing through
         zero at full speed is momentarily at x=0 and is not remotely at rest */
      resting(px,pv){return Math.abs(this.x)<px&&Math.abs(this.v)<pv},
      w0:w0
    };
  }
  /* One rAF loop per animated object, started on demand and cancelled the moment it settles —
     this site has been bitten before by an idle animation costing frames. */
  function driver(tick){
    let raf=0,last=0,carry=0;
    const frame=now=>{
      raf=0;
      /* clamp the delta: returning to a backgrounded tab hands you several seconds at once,
         and integrating that in one go would fling things off the shelf */
      const dt=Math.min((now-last)/1000,0.05)+carry; last=now;
      carry=tick(dt,now);
      if(carry===false)return;
      raf=requestAnimationFrame(frame);
    };
    return ()=>{if(!raf){last=performance.now();carry=0;raf=requestAnimationFrame(frame)}};
  }

  /* ---- the pot rocks -------------------------------------------------------------------
     Nudge it and it tips, swings back past centre, and each swing overshoots less than the
     last until it is standing still again. w0 = 11 rad/s is about 1.75 swings a second, which
     reads as something heavy and ceramic; zeta = 0.11 leaves roughly six visible swings, each
     about 30% smaller than the one before. */
  const pot=document.querySelector('.pot');
  if(pot){
    const KICK=3.05;   // rad/s per nudge → about a 16 degree first lean
    const MAX=0.44;    // ~25 degrees, the most it will ever lean however hard you nudge it
    const s=spring(11.0,0.11,Math.sin);
    const start=driver(dt=>{
      const carry=s.advance(dt);
      if(s.resting(0.0015,0.012)){s.x=0;s.v=0;pot.style.transform='';return false}
      pot.style.transform='rotate('+(s.x*180/Math.PI).toFixed(3)+'deg)';
      return carry;
    });
    const nudge=(e,mult)=>{
      if(rmActive())return;
      /* push it away from the side you came in on, so it reacts to you rather than always
         falling the same way */
      const r=pot.getBoundingClientRect();
      const dir=(e&&typeof e.clientX==='number'&&e.clientX>r.left+r.width/2)?-1:1;
      s.kick(dir*KICK*(mult||1));
      // a second nudge adds energy, as it would in life — but never past the tipping point
      const peak=Math.abs(s.x)+Math.abs(s.v)/s.w0;
      if(peak>MAX)s.v*=MAX/peak;
      start();
    };
    pot.addEventListener('mouseenter',nudge);
    /* touch has no hover, and focus keeps it reachable from the keyboard; the first
       touch point stands in for the mouse so a tap still tips it away from the finger */
    pot.addEventListener('touchstart',e=>nudge(e.touches&&e.touches[0]),{passive:true});
    pot.addEventListener('focus',()=>nudge());
    pot.tabIndex=0;pot.setAttribute('role','img');pot.setAttribute('aria-label','The pot with the koi (focus wobbles it)');
    /* the koi lands here (fish.js announces its splashdown; detail.x is where it hit,
       so the pot tips away from the impact). A falling fish outranks a passing cursor,
       hence the harder kick — the spring's MAX cap still holds it under tipping. */
    addEventListener('mk-pot-kick',e=>{const d=(e&&e.detail)||{};
      nudge(typeof d.x==='number'?{clientX:d.x}:null,1.7)});
  }

  /* ---- the longer story (2026-08-25) --------------------------------------------------
     The about copy folds behind its headline; the button flips the .open class (CSS does
     the motion) and trades labels — data-more/data-less carry both faces, and data-hand
     is re-stamped so the handwriting hover always matches the visible words. */
  const at=document.querySelector('.about-toggle');
  if(at){
    const box=document.getElementById('about-more');
    at.addEventListener('click',()=>{
      const open=box.classList.toggle('open');
      at.setAttribute('aria-expanded',String(open));
      const label=open?at.dataset.less:at.dataset.more;
      at.textContent=label;
      /* data-hand only carries glyphs Madhu Hand covers (digits and marks since the 2026-10-28 clean font) — same filter as the CTAs */
      at.setAttribute('data-hand',label.replace(/[^ '!,.A-Za-z0-9?:;()&@\\/+"#\\u2019-]/g,'').trim().toUpperCase());
    });
  }

  /* absolute fail-safe: everything visible even if transitions never tick */
  /* counted from when the loader lifts (2026-10-27): it now holds until the page has loaded, and timed from here this
     fail-safe ran the whole hero entrance behind it */
  Promise.race([window.__mkBoot||0,new Promise(r=>setTimeout(r,32000))]).then(()=>setTimeout(()=>document.body.classList.add('settled'),1900));

  /* the hero-frame tweaker (studies/tweaker-hero/, local only) drives the two non-number dials here */
  addEventListener('tweak',e=>{const v=e.detail.values,h=document.querySelector('.hero');if(!h||!v)return;if('accent' in v)h.dataset.accent=v.accent;if('btnLow' in v)h.dataset.btn=v.btnLow?'low':'flow'});
  const heroSay=document.querySelector('.hero-cta-row .btn.solid');
  if(heroSay){
    const bar=document.querySelector('nav.bar'),wm=bar&&bar.querySelector('.wordmark'),lk=bar&&bar.querySelector('.nav-links');
    const fit=()=>{if(bar&&wm&&lk)bar.style.setProperty('--nav-compact',Math.ceil(wm.offsetWidth+lk.scrollWidth+20+6+44)+'px')};   // padding + gap + air
    fit();addEventListener('resize',fit,{passive:true});document.fonts&&document.fonts.ready.then(fit);
    let seen=false;const hero=heroSay.closest('.hero');
    const sync=window.__ctaSync=()=>document.body.classList.toggle('hero-cta-on',seen);   // (say hey! loads with the hero again on laptops, her 2026-10-24 call: waiting for the cloud "looks weird")
    new IntersectionObserver(es=>es.forEach(e=>{seen=e.isIntersecting;sync()})).observe(heroSay.closest('.hero-cta-row')||heroSay);   // the ROW: the button collapsing into its poof made the nav think it had scrolled away (the jerk)
  }

  /* the nav hides on the way down and comes back on the way up — the same rules as the walkthrough
     pill (walkthrough.js): hidden past 140px going down, back after 40px of scrolling up, at the top,
     or whenever the pointer comes within 90px of the top. Never hidden while it holds keyboard focus. */
  const navW=document.querySelector('.nav-wrap');
  if(navW){
    let navY=scrollY,navUp=0,navHover=false;
    addEventListener('scroll',()=>{const y=scrollY,d=y-navY;navY=y;document.body.classList.toggle('scrolled',y>40);   // the bar-less nav's soft backing
      if(d>0){navUp=0;if(y>140&&!navHover&&!navW.contains(document.activeElement))navW.classList.add('nav-hidden')}
      else{navUp-=d;if(navUp>40||y<140)navW.classList.remove('nav-hidden')}},{passive:true});   // scrolling up always brings it back (her ask), Reels included
    /* only a real mouse near the top reveals it: phones send a mousemove with every tap, which kept popping it up */
    if(matchMedia('(hover:hover) and (pointer:fine)').matches)addEventListener('mousemove',e=>{const near=e.clientY<90;if(near===navHover)return;navHover=near;if(near)navW.classList.remove('nav-hidden')},{passive:true});
    navW.addEventListener('focusin',()=>navW.classList.remove('nav-hidden'));
  }

  /* one shared loader for the vendored GSAP files: the logo wisps and the phone work-list focus both
     ask for GSAP, and whichever asks first fetches it; the other waits on the same promise */
  const vendorJS=f=>(window.__vjs=window.__vjs||{})[f]||(window.__vjs[f]=new Promise((res,rej)=>{const sc=document.createElement('script');sc.src='vendor/'+f+'?v=${BUILD_V}';sc.onload=res;sc.onerror=rej;document.head.appendChild(sc)}));

  /* the client logos arrive as wisps of dots (see .brands-wisp). window.__wisp holds every dial so the
     local tweaker (studies/tweaker-logos/) can drive it; a 'tweak' event updates it and replays. */
  const brandRow=document.querySelector('.brands-row');
  if(brandRow&&!rmActive()&&'IntersectionObserver' in window){
    const W=window.__wisp=Object.assign({step:3,dot:1.6,scatter:170,curl:36,dur:1,stagger:.06,spread:.45,lift:.6},${JSON.stringify(TWEAKS['logo-wisps'] || {})},window.__wisp||{});
    const marks=[...brandRow.querySelectorAll('.brand')],PAD=220;
    const hide=()=>marks.forEach(b=>{b.style.transition='opacity .6s ease';b.style.opacity='0'});
    brandRow.classList.add('gs-roll');
    let cv=null,tl=null,data=null;
    /* every dot of a mark: its mask drawn "contain" into the mark's own box, read back on a grid */
    const sample=b=>new Promise(res=>{
      const m=getComputedStyle(b).getPropertyValue('--logo').match(/url\\(["']?([^"')]+)/);if(!m)return res(null);
      const img=new Image();img.onerror=()=>res(null);img.onload=()=>{
        const r=b.getBoundingClientRect(),w=Math.max(1,Math.round(r.width)),h=Math.max(1,Math.round(r.height)),c=document.createElement('canvas');c.width=w;c.height=h;
        const x=c.getContext('2d'),k=Math.min(w/img.naturalWidth,h/img.naturalHeight),dw=img.naturalWidth*k,dh=img.naturalHeight*k;
        x.drawImage(img,(w-dw)/2,(h-dh)/2,dw,dh);const D=x.getImageData(0,0,w,h).data,pts=[];
        for(let yy=0;yy<h;yy+=W.step)for(let xx=0;xx<w;xx+=W.step)if(D[(yy*w+xx)*4+3]>110)pts.push(xx,yy);
        res({b,pts,col:getComputedStyle(b).backgroundColor,rnd:pts.map(()=>Math.random())});};img.src=m[1];});
    const run=()=>{
      if(tl)tl.kill();if(cv)cv.remove();hide();brandRow.classList.remove('gs-roll');
      const rr=brandRow.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1);
      cv=document.createElement('canvas');cv.className='brands-wisp';cv.setAttribute('aria-hidden','true');
      /* the canvas spans the row plus room for the drifting dots, but never past the screen's own edges: wider,
         and iPhone Safari zoomed the whole page out while the wisps played ("glitchy and keeps zooming out") */
      const padL=Math.min(PAD,Math.max(0,rr.left)),padR=Math.min(PAD,Math.max(0,document.documentElement.clientWidth-rr.right)),cw=rr.width+padL+padR,ch=rr.height+PAD*2;
      Object.assign(cv.style,{left:-padL+'px',top:-PAD+'px',width:cw+'px',height:ch+'px'});
      cv.width=cw*dpr;cv.height=ch*dpr;brandRow.appendChild(cv);
      const ctx=cv.getContext('2d');ctx.scale(dpr,dpr);
      const ms=data.filter(Boolean).map(d=>{const r=d.b.getBoundingClientRect();return Object.assign({},d,{ox:r.left-rr.left+padL,oy:r.top-rr.top+PAD,p:0,f:1})});
      const draw=()=>{ctx.clearRect(0,0,cv.width,cv.height);
        for(const m of ms){if(!m.f||!m.p)continue;ctx.fillStyle=m.col;
          for(let i=0,n=m.pts.length;i<n;i+=2){const r=m.rnd[i>>1],d=r*W.spread,q=Math.min(1,Math.max(0,(m.p-d)/(1-W.spread)));if(!q)continue;
            const e=1-Math.pow(1-q,3),tx=m.ox+m.pts[i],ty=m.oy+m.pts[i+1],ph=r*6.283,
              sx=tx-W.scatter*(.35+.65*((r*7.31)%1)),sy=ty+(((r*3.17)%1)-.5)*W.scatter*W.lift,wob=Math.sin(q*Math.PI)*W.curl*(1-e*.6);
            const x=sx+(tx-sx)*e+Math.cos(ph)*wob*.5,y=sy+(ty-sy)*e+Math.sin(ph+q*4)*wob,s=W.dot*(1+(1-e)*.7);
            ctx.globalAlpha=Math.min(1,q*2.2)*(.5+.5*e)*m.f;ctx.fillRect(x-s/2,y-s/2,s,s);}}
        ctx.globalAlpha=1;};
      tl=gsap.timeline({onUpdate:draw,onComplete:()=>{cv&&cv.remove();cv=null}});
      ms.forEach((m,i)=>{
        tl.to(m,{p:1,duration:W.dur,ease:'none'},i*W.stagger);
        /* hand-over: the crisp logo fades up as its dots fade out */
        tl.add(()=>{m.b.style.opacity=''},i*W.stagger+W.dur-.15);
        tl.to(m,{f:0,duration:.5,ease:'power1.out'},i*W.stagger+W.dur-.1);
      });
    };
    /* "the logos take too long to load in, so I scroll past" (2026-10-23): GSAP and every mark's dots are made
       READY a screen before the row arrives, and the wisps PLAY the moment its first pixel shows (it used to start
       fetching only once the row was 12% in). The wisps' own pace is unchanged: "I just wanted the animation to start faster" */
    let ready=null,seen=false;
    const prep=()=>ready||(ready=vendorJS('gsap.min.js').then(()=>Promise.all(marks.map(sample))).then(d=>{data=d},e=>{brandRow.classList.remove('gs-roll');marks.forEach(b=>b.style.opacity='');throw e}));
    const near=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)){near.disconnect();prep().catch(()=>{})}},{rootMargin:'100% 0px'});
    /* not while the home page loader is up (2026-10-27, her: "its loading in super choppy"): sampling every logo into dots
       was one of the biggest blocks of work on the page, and it ran behind the loader; it starts the moment the loader lifts */
    Promise.race([window.__mkBoot||0,new Promise(r=>setTimeout(r,32000))]).then(()=>near.observe(brandRow));
    /* (2026-10-26, her: "the logo stuff is triggered or starts too slow … people have scrolled past the logos before they load
       in. that loses all my credibility") it now plays as soon as the whole row is just on screen (its top past the bottom
       15%), and the whole row lands in ~1.9s instead of ~3s (dur 1.7 -> 1, stagger .11 -> .06). Not at page load: the row
       is below the hero, so it still waits for a scroll.
       Before that: it PLAYED only once the row was a third of the way up the screen (her 2026-10-24: "the logo
       animation loads when the page loads, not when I scroll past it"): the row sits just under the hero, so on the
       first pixel it played out while still at the bottom edge, over before she got there */
    const bio=new IntersectionObserver(es=>{
      if(seen||!es.some(e=>e.isIntersecting))return;seen=true;bio.disconnect();
      prep().then(run,()=>{});
    },{rootMargin:'0px 0px -15% 0px'});
    bio.observe(brandRow);
    addEventListener('tweak',e=>{Object.assign(W,e.detail.values||{});if(data&&window.gsap){clearTimeout(run.t);run.t=setTimeout(()=>Promise.all(marks.map(sample)).then(d=>{data=d;run()}),250)}});
    addEventListener('tweak-replay',()=>{if(data&&window.gsap)run()});
  }

  /* SWIPE / SCROLL (see .work-sec): flips the work section's view, remembers it in this browser, and tells the
     deck (it lays out when shown) and the phone list (snapping, focus) to catch up */
  const workEl=document.querySelector('.work-sec');
  if(workEl){
    /* hover spotlight (list view): the others blur while a still pointer rests on one project. Any scroll switches it
       off at once; when the page has been still for 250ms the project under the resting pointer switches it back on.
       Leaving waits a beat (--delay) so crossing the gap between cards doesn't flash. Mice only; 'off' does nothing. */
    let whT=0,whDelay=${+WORK_HOVER.delay||0},whSettle=${+WORK_HOVER.settle||250},whScroll=0,whPt=null;
    let whNow=null;
    const whTell=c=>{if(c!==whNow){whNow=c;dispatchEvent(new CustomEvent('mk-wh',{detail:c}))}};   // the cursor pill follows this (see [data-curious])
    const whClear=()=>{workEl.classList.remove('wh-on');workEl.querySelectorAll('.wh-cur').forEach(x=>x.classList.remove('wh-cur'));whTell(null)};
    /* leaving a project never dims IT (her 2026-11-19: "when I unhover … the thing i was hovering over blurs and then
       unblurs. I want it to stay unblurred"): it keeps .wh-cur until the whole spotlight clears, and only a NEW project
       takes the mark away from it */
    const whCur=c=>{clearTimeout(whT);
      if(c&&workEl.dataset.view==='list'){workEl.querySelectorAll('.wh-cur').forEach(x=>x!==c&&x.classList.remove('wh-cur'));c.classList.add('wh-cur');workEl.classList.add('wh-on');whTell(c)}
      else whT=setTimeout(whClear,c?0:whDelay)};
    /* a REAL mouse move is intent and answers at once, even right after a scroll (her 2026-11-19: "the cursor is taking
       too long to realize that im hovering"); only a pointer that sits still while the page slides under it waits for
       the scroll to settle (browsers send a no-distance mousemove when content scrolls under the pointer) */
    workEl.addEventListener('mousemove',e=>{const moved=!whPt||Math.hypot(e.clientX-whPt[0],e.clientY-whPt[1])>2;whPt=[e.clientX,e.clientY];
      if(!finePointer.matches)return;if(document.documentElement.classList.contains('pe-on'))return whCur(null);   // editing the page: no hover show (her 2026-11-19: "when Im editing, i dont need to constantly see im curious")
      if(whScroll){if(!moved)return;clearTimeout(whScroll);whScroll=0}whCur(e.target.closest('.wproject'))});
    workEl.addEventListener('mouseleave',()=>{whPt=null;whCur(null)});
    addEventListener('scroll',()=>{if(!finePointer.matches)return;clearTimeout(whT);whClear();clearTimeout(whScroll);
      whScroll=setTimeout(()=>{whScroll=0;const el=whPt&&document.elementFromPoint(whPt[0],whPt[1]);whCur(el&&workEl.contains(el)?el.closest('.wproject'):null)},whSettle)},{passive:true});   // a real rest, not a pause mid-scroll
    addEventListener('tweak',e=>{const v=e.detail.values||{};if(v.whMode==null)return;
      workEl.dataset.wh=v.whMode;workEl.toggleAttribute('data-wash',!!v.whWash);whDelay=v.whDelay;
      [['--wh-op',v.whOp/100],['--wh-blur',v.whBlur+'px'],['--wh-scale',v.whScale/100],['--wh-ms',v.whMs+'ms']].forEach(([k,x])=>workEl.style.setProperty(k,x))});
    const btns=[...workEl.querySelectorAll('.view-btn')];
    const setView=(v,save)=>{
      workEl.dataset.view=v;btns.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===v)));
      if(save)try{localStorage.setItem('mk-work-view',v)}catch(e){}
      dispatchEvent(new Event('mk-work-view'));if(window.ScrollTrigger)ScrollTrigger.refresh();
    };
    let saved=null;try{saved=localStorage.getItem('mk-work-view')}catch(e){}
    if(saved==='list'||saved==='deck')setView(saved,false);
    /* SWITCHING VIEW MORPHS (her ask 2026-10-23: "there needs to be a GSAP animation transition when you toggle rather than
       switch flip … the demo zooms in a lot and then moves into place"). The project you were looking at carries across:
       its demo is measured where it sat on screen, the views switch and the page jumps (instantly, no smooth scroll) so
       the SAME project is in view in the new one, and then GSAP flies that demo from where it was, up big in the middle
       of the screen, and down into its new place. Everything else in the new view arrives around it. Reduced motion (or
       no GSAP yet): the same project, no flight. */
    const listMedia=[...workEl.querySelectorAll('.view-list .project-media-wrap>*')];
    const deckMedia=()=>[...workEl.querySelectorAll('.sdeck .scard .scard-media>*')];
    const nowIdx=()=>{if(workEl.dataset.view==='deck')return window.__deckActive?Math.max(0,window.__deckActive()):0;
      let best=0,bd=1e9;listMedia.forEach((m,i)=>{const r=m.getBoundingClientRect(),d=Math.abs(r.top+r.height/2-innerHeight/2);if(d<bd){bd=d;best=i}});return best};
    const morph=v=>{
      if(v===workEl.dataset.view)return;
      const i=nowIdx(),fromEl=(workEl.dataset.view==='deck'?deckMedia():listMedia)[i],F=fromEl&&fromEl.getBoundingClientRect(),seen=F&&F.bottom>0&&F.top<innerHeight;
      /* the toggle only switches the view: it never re-centres anything and never starts focus mode (her 2026-10-27: "when I use
         the toggle next to selected projects it snaps to center the project … focus mode only happens based on scroll
         behavior. the toggle just maintains the condition"). In focus mode the deck is already centred, so that is kept */
      const wh=workEl.querySelector('.work-head'),H0=wh&&wh.getBoundingClientRect().top,focused=document.documentElement.classList.contains('hfocus');
      setView(v,true);
      if(v==='deck')dispatchEvent(new CustomEvent('mk-deck-go',{detail:{i}}));
      /* jump so the same project sits where you can see it */
      const toEl=(v==='deck'?deckMedia():listMedia)[i];if(!toEl)return;
      /* nowhere near the projects (e.g. a phone turned sideways while reading the hero): switch the view and leave the page alone */
      if(!seen&&!(wh&&H0>-wh.offsetHeight&&H0<innerHeight))return;
      const sd=workEl.querySelector('.sdeck'),anchor=v==='deck'?sd:toEl,ar=anchor.getBoundingClientRect();
      const keepY=v==='deck'&&!focused?(wh&&H0>-40&&H0<innerHeight*.8?null:F?Math.max(90,Math.min(F.top,innerHeight-Math.min(ar.height,innerHeight*.6))):90):focused?(v==='deck'?Math.max(70,(innerHeight-ar.height)/2):Math.max(90,(innerHeight-ar.height)/2))
        :wh&&H0>-40&&H0<innerHeight*.8?null:F?Math.max(90,Math.min(F.top,innerHeight-Math.min(ar.height,innerHeight*.6))):90;
      const top=keepY===null?wh.getBoundingClientRect().top+scrollY-H0:ar.top+scrollY-keepY;   // null: the heading stays exactly where it was
      (o=>{try{scrollTo(o)}catch(e){scrollTo(0,o.top)}})({top:Math.max(0,top),behavior:'instant'});
      if(v==='deck')dispatchEvent(new Event('mk-deck-focus'));   // 'instant', not 'auto': the page's own scroll-behavior is smooth, and the flight is measured right after this
      if(!seen||rmActive()||!window.gsap)return;
      const T=toEl.getBoundingClientRect(),big=Math.min(innerWidth*.86/T.width,innerHeight*.8/T.height,2.6);
      /* the flight: F (where it was) -> big in the middle of the screen -> T (its place). transformOrigin 0 0, so x/y
         are the top-left corner's offset from T's */
      const at=(r,sc)=>({x:r.left-T.left,y:r.top-T.top,scale:sc});
      const mid={left:(innerWidth-T.width*big)/2,top:(innerHeight-T.height*big)/2};
      const holder=v==='deck'?sd:null;if(holder)holder.style.overflow='visible';
      const card=toEl.closest('.scard,.wproject');const z0=card.style.zIndex;card.style.zIndex='60';
      /* (phones' list cards already ride their own ScrollTrigger focus, so they're left to it) */
      const others=v==='deck'?deckMedia().filter((m,k)=>k!==i):matchMedia('(max-width:760px)').matches?[]:listMedia.filter((m,k)=>k!==i).map(m=>m.closest('.wproject'));
      const extra=v==='deck'?[...sd.querySelectorAll('.sdeck-title,.sdeck-progress')]:[...toEl.closest('.wproject').querySelectorAll('.w-copy')];
      gsap.set(toEl,{transformOrigin:'0 0'});
      gsap.timeline({onComplete:()=>{gsap.set(toEl,{clearProps:'transform,transformOrigin'});if(holder)holder.style.overflow='';card.style.zIndex=z0}})
        .fromTo(toEl,at(F,F.width/T.width),{...at(mid,big),duration:.45,ease:'power2.inOut'})
        .to(toEl,{x:0,y:0,scale:1,duration:.65,ease:'expo.out'})
        .from(others,{opacity:0,y:30,duration:.5,ease:'power2.out',stagger:.04,clearProps:'opacity,transform'},.55)
        .from(extra,{opacity:0,y:12,duration:.4,ease:'power2.out',clearProps:'opacity,transform'},.8);
    };
    btns.forEach(b=>b.addEventListener('click',()=>morph(b.dataset.view)));
    /* DRAG the toggle (her 2026-10-26: "I can't drag the toggle"): press anywhere on it and slide; the view switches the
       moment the finger or cursor crosses into the other side, like a switch */
    document.querySelectorAll('.view-toggle').forEach(tg=>{
      const bs=[...tg.querySelectorAll('.view-btn')];if(bs.length<2)return;
      const knob=document.createElement('span');knob.className='vt-knob';knob.setAttribute('aria-hidden','true');tg.insertBefore(knob,tg.firstChild);tg.classList.add('has-knob');
      const at=v=>{const b=bs.find(x=>x.dataset.view===v)||bs[0];return b.offsetLeft};   // where the knob's left edge rests
      let x=null,vx=0,target=0,raf=0,drag=null,last=0,kw=0;
      const size=()=>{kw=bs[0].offsetWidth};
      /* the goo stays INSIDE the toggle's ring (her 2026-10-26: "dont like when the toggle drag extends outside of the bounding
         lines"): the trailing edge lags behind as a stretched tail, and anything that would cross a wall (a drag past the end,
         the spring's overshoot) squashes the blob flat against it instead, swelling a touch into the 4px padding */
      const paint=()=>{const lo=bs[0].offsetLeft,hi=bs[bs.length-1].offsetLeft+kw,s=Math.min(.5,Math.abs(vx)/900)*kw;
        let L=x,R=x+kw;if(vx>0)L-=s;else R+=s;
        L=Math.max(lo,L);R=Math.min(hi,R);const min=kw*.6;
        if(R-L<min){if(L===lo)R=lo+min;else L=hi-min}
        const sq=1-(R-L)/kw,sy=sq>0?1+Math.min(.12,sq*.35):1-Math.min(.15,s/kw*.3);
        knob.style.width=(R-L).toFixed(2)+'px';knob.style.transform='translateX('+L.toFixed(2)+'px) scaleY('+sy.toFixed(3)+')'};
      /* a spring with a little overshoot: k pulls to the target, d damps it; the blob's stretch comes from its speed */
      const step=now=>{const dt=Math.min(.032,(now-last)/1000||.016);last=now;
        if(!drag){vx+=((target-x)*520-vx*17)*dt;x+=vx*dt}
        paint();if(drag||Math.abs(target-x)>.3||Math.abs(vx)>4)raf=requestAnimationFrame(step);else{x=target;vx=0;paint();raf=0}};
      const go=()=>{if(x===null){size();x=target=at(workEl.dataset.view);paint()}if(!raf){last=performance.now();raf=requestAnimationFrame(step)}};
      const settle=v=>{size();target=at(v);if(x===null){x=target;paint()}rmActive()?(x=target,vx=0,paint()):go()};
      /* the drag is followed on the WINDOW: switching view mid-drag scrolls the page and can cost the toggle its pointer capture */
      tg.addEventListener('pointerdown',e=>{if(e.button)return;size();if(x===null)x=at(workEl.dataset.view);
        const r=tg.getBoundingClientRect();drag={off:e.clientX-r.left-x,px:e.clientX,t:e.timeStamp,moved:false};go()});
      addEventListener('pointermove',e=>{if(!drag)return;const r=tg.getBoundingClientRect(),lo=at(bs[0].dataset.view),hi=at(bs[bs.length-1].dataset.view);
        if(Math.abs(e.clientX-drag.px)>3)drag.moved=true;if(!drag.moved)return;
        let nx=e.clientX-r.left-drag.off;if(nx<lo)nx=lo-(lo-nx)*.3;if(nx>hi)nx=hi+(nx-hi)*.3;   // a soft rubber band past either end
        const dtm=Math.max(8,e.timeStamp-drag.t);vx=vx*.6+((nx-x)/dtm*1000)*.4;x=nx;drag.t=e.timeStamp;
        const v=(x+bs[0].offsetWidth/2)<(lo+hi+bs[0].offsetWidth)/2?bs[0].dataset.view:bs[bs.length-1].dataset.view;
        if(v!==workEl.dataset.view)morph(v)});
      const up=()=>{if(!drag)return;const moved=drag.moved;drag=null;if(moved)settle(workEl.dataset.view)};
      addEventListener('pointerup',up);addEventListener('pointercancel',up);
      addEventListener('mk-work-view',()=>{if(!drag)settle(workEl.dataset.view)});
      addEventListener('resize',()=>{if(x!==null){size();x=target=at(workEl.dataset.view);paint()}});
      requestAnimationFrame(()=>settle(workEl.dataset.view))});
    /* PHONES: the way you hold it picks the view (her 2026-10-26: "maybe on mobile, horizontal scrolling is for when you turn
       your phone. and vertical scrolling is for when it's upright"): upright = the vertical list, turned sideways = the
       swipe deck, switching as you turn it. The toggles step aside on phones, since turning the phone IS the toggle */
    const phoneDev=matchMedia('(pointer: coarse)').matches&&Math.min(screen.width,screen.height)<600;
    if(phoneDev){document.documentElement.classList.add('orient-views');
      const land=matchMedia('(orientation: landscape)'),pick=()=>land.matches?'deck':'list';
      setView(pick(),false);
      const hint=workEl.querySelector('.turn-hint'),mark=()=>{if(hint){const on=workEl.dataset.view==='deck';hint.classList.toggle('on',on);hint.setAttribute('aria-pressed',on)}};
      const turn=()=>{const v=pick();if(v!==workEl.dataset.view)morph(v);mark()};
      if(hint)hint.addEventListener('click',()=>{hint.classList.remove('play');morph(workEl.dataset.view==='deck'?'list':'deck');mark()});
      land.addEventListener?land.addEventListener('change',turn):land.addListener(turn);
      /* the cue plays once, when the projects are well in view */
      if(hint&&'IntersectionObserver'in window)new IntersectionObserver((es,io)=>{if(!es.some(e=>e.isIntersecting))return;io.disconnect();hint.classList.add('play')},{threshold:1}).observe(hint)}
    const dock=workEl.querySelector('.view-dock');
    if(dock){document.body.appendChild(dock);dock.classList.add('floating');
      const head=workEl.querySelector('.work-head'),bar=dock.querySelector('.view-toggle');
      let inWork=false,headGone=false;
      const navW=document.querySelector('.nav-wrap'),fineP=matchMedia('(hover:hover) and (pointer:fine)').matches;
      /* THE TOGGLE'S ARRIVAL AND EXIT (her 2026-10-26, in order: the Apple pill-to-bar materialize; "collapse into a circle and
         then plop down … more springy"; "quicker and bouncier"; "that circle … visible with that blue line and pause there";
         then "the two circles should never be on the screen at the same time", "that circle … needs to be way smaller",
         "it was bouncier before", and "I don't want the circle to squish out of the screen. I want it to get sucked out").
         Controls stay laid out at full size; the surface is a clip of the bar itself, so icons never stretch; squash and
         stretch only happen while the icons are hidden.
           IN   a tiny blue-ringed DOT (DOT px) pops in with a big springy overshoot and a wobble (0–340ms) → holds (to 640)
                → widens from its centre into the bar (640–940) → the bar lands with an elastic wobble (900–1300) → the icons
                resolve together (940–1140); the bar's own ring arrives lit and cools
           OUT  the icons go (0–120) → the bar draws in to the tiny ringed dot (100–400) → holds (to 700) → it leans in and is
                SUCKED away: accelerating down and off, stretching as it goes, to nothing (700–1000)
         Only ONE toggle is ever on screen: one that should appear waits until the other has fully gone. Reduced motion: shown
         or hidden at once. WHEN each toggle shows is unchanged. */
      /* the dot is a small SOLID blue dot (her 2026-10-26: "make the dot a smaller blue dot. I feel like that's more noticeable
         than the circle"): 8px, filled; the fill fades as it widens, leaving the blue outline round the bar */
      const FULL='inset(0% 0% round 999px)',DOT=8,BLUE='rgba(143,178,242,1)',CLEAR='rgba(143,178,242,0)';
      const parts=t=>{const w=t.offsetWidth||1,h=t.offsetHeight||1;
        if(!t._ring){t._ring=document.createElement('span');t._ring.className='vt-ring';t._ring.setAttribute('aria-hidden','true');t.appendChild(t._ring)}
        return {CIRC:'inset('+((h-DOT)/2/h*100).toFixed(2)+'% '+((w-DOT)/2/w*100).toFixed(2)+'% round 999px)',ring:t._ring,
          DOTS:{width:DOT+'px',height:DOT+'px',backgroundColor:BLUE},BAR:{width:w+'px',height:h+'px',backgroundColor:CLEAR},btns:[...t.querySelectorAll('.view-btn,.vt-knob')]}};   // the knob resolves with the icons
      const run=(t,show)=>{
        (t._a||[]).forEach(a=>a.cancel());t._a=null;
        if(rmActive()||!t.animate){t.classList.remove('vt-leaving');t.classList.toggle('vt-hidden',!show);return}
        t.classList.remove('vt-hidden');t.classList.toggle('vt-leaving',!show);
        const {CIRC,ring,btns,DOTS,BAR}=parts(t),A=[];
        /* the toggle beside "Selected Projects" just eases in and out; the bounce, the dot and the suck are the CORNER one's
           alone (her 2026-10-26: "just do ease in ease out for the normal toggle near selected projects. the animation is only
           for the toggle in the corner") */
        /* …and it never POPS in (her 2026-10-27: "its just popping into the screen. as a design rule, that should never happen
           anywhere"): it rises 8px into place as it fades up, slow enough to read as arriving */
        if(t!==bar){A.push(show?t.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:520,easing:'cubic-bezier(.2,.7,.2,1)',fill:'both'})
          :t.animate([{opacity:1},{opacity:0}],{duration:300,easing:'ease-in-out',fill:'both'}))}
        else if(show){
          /* IN, dramatic (her: "make the toggle bounce into place more dramatic and pronounced"): the dot pops past full size
             and rings down (0–520) → holds (to 800) → widens (800–1080) → lands with a big squash-and-stretch wobble
             (1040–1700) → icons (1080–1280) */
          /* SMOOTH MORPH (her 2026-10-26: "circle to full toggle and toggle to full circle look more smoother"): the blue line
             grows WITH the shape on the same curve, so the outline never drops out mid-morph, then hands off to the bar's own
             ring where they sit on top of each other; the widen eases out without an overshoot (a clip can't show one, it
             was cut flat into a jolt), the landing wobble carries the bounce */
          const MO='cubic-bezier(.45,0,.15,1)';
          A.push(t.animate([{clipPath:CIRC,offset:0},{clipPath:CIRC,offset:.74,easing:MO},{clipPath:FULL,offset:1}],{duration:1080,fill:'both'}),
            ring.animate([{...DOTS,opacity:1},{...DOTS,opacity:1,offset:.74,easing:MO},{...BAR,opacity:1,offset:1}],{duration:1080,fill:'both'}),
            ring.animate([{opacity:1},{opacity:0}],{duration:300,delay:1080,easing:'ease-out',fill:'forwards'}),
            /* it BURSTS up from below (her: "explode/pop in/move in from the bottom. I don't want it to ease in"): no ease-in, it
               leaves at full speed, overshoots high and big, rings down; then the hold is a little heartbeat pulse, not a
               static pause ("the pause should be a mini pulse") */
            t.animate([{transform:'translateY(70px) scale(.25)',opacity:0,easing:'cubic-bezier(.05,.9,.2,1)'},{transform:'translateY(-12px) scale(1.8)',opacity:1,offset:.2},
              {transform:'translateY(3px) scale(.7)',opacity:1,offset:.33},{transform:'scale(1.25)',opacity:1,offset:.45},{transform:'scale(.9)',opacity:1,offset:.55},{transform:'none',opacity:1,offset:.64},
              {transform:'scale(1.18)',opacity:1,offset:.76,easing:'ease-in-out'},{transform:'scale(.96)',opacity:1,offset:.88},{transform:'none',opacity:1}],{duration:800,fill:'backwards'}),
            t.animate([{transform:'none'},{transform:'scale(1.18,.8)',offset:.15},{transform:'scale(.9,1.12)',offset:.35},{transform:'scale(1.07,.95)',offset:.55},{transform:'scale(.97,1.03)',offset:.75},{transform:'none'}],{duration:660,delay:1040,easing:'ease-out'}),
            ...btns.map(b=>b.animate([{opacity:0},{opacity:1}],{duration:200,delay:1080,easing:'ease-out',fill:'both'})),
            t.animate([{borderColor:'rgba(143,178,242,1)'},{borderColor:'rgba(143,178,242,1)',offset:.6},{borderColor:'rgba(169,196,245,.42)'}],{duration:2400,easing:'ease-out'}));
        }else{
          /* OUT, exaggerated with a big range of speeds (her: "exaggerate the toggle collapse more. I want a greater variance
             in speed"): icons go (0–120) → the bar breathes out, slowly (100–220) → SNAPS into the dot, slow then very fast
             (220–400) → the dot bounces (400–560) → holds, fully solid, ringed (to 700) → leans in and is SUCKED away,
             accelerating, stretching along the pull (700–1000); it stays solid until it's almost gone */
          A.push(...btns.map(b=>b.animate([{opacity:1},{opacity:0}],{duration:120,easing:'ease-in',fill:'both'})),
            /* the ring lights on the bar's edge while it breathes out, then draws in WITH it on one curve (slow, then fast, then a
               short soft landing so the bounce reads as the same motion, not a wall) */
            t.animate([{clipPath:FULL,offset:0},{clipPath:FULL,offset:.22,easing:'cubic-bezier(.7,0,.25,1)'},{clipPath:CIRC,offset:.4},{clipPath:CIRC,offset:1}],{duration:1000,fill:'both'}),
            ring.animate([{...BAR,opacity:0},{...BAR,opacity:1,offset:.18},{...BAR,opacity:1,offset:.22,easing:'cubic-bezier(.7,0,.25,1)'},{...DOTS,opacity:1,offset:.4},{...DOTS,opacity:1}],{duration:1000,fill:'both'}),
            t.animate([{transform:'none',opacity:1},{transform:'none',opacity:1,offset:.1,easing:'ease-out'},{transform:'scale(1.07,.95)',opacity:1,offset:.22,easing:'ease-in'},{transform:'none',opacity:1,offset:.4},
              {transform:'scale(.75)',opacity:1,offset:.44},{transform:'scale(1.22)',opacity:1,offset:.49},{transform:'scale(.95)',opacity:1,offset:.53},{transform:'none',opacity:1,offset:.56},
              {transform:'scale(1.16)',opacity:1,offset:.63,easing:'ease-in-out'},{transform:'none',opacity:1,offset:.7,easing:'ease-out'},{transform:'translateY(-4px) scale(1.25)',opacity:1,offset:.76,easing:'cubic-bezier(.7,0,.95,.2)'},{transform:'translateY(80px) scale(.1,.55)',opacity:1,offset:.97},{transform:'translateY(90px) scale(0)',opacity:0}],{duration:1000,fill:'both'}));
        }
        t._a=A;
        Promise.all(A.map(a=>a.finished)).then(()=>{if(t._a!==A)return;
          if(!t._show){t.classList.add('vt-hidden');t.classList.remove('vt-leaving')}
          A.forEach(a=>a.cancel());t._a=null},()=>{});
      };
      const vt=(t,show)=>{
        if(t._show===show)return;t._show=show;clearTimeout(t._wait);
        if(!show)return run(t,false);
        /* never two on screen: wait while the other one is still on its way out */
        /* the hand-off is TIGHT (her 2026-10-27: "only after the corner dot drops out should the toggle by selected projects
           appear … you dont have the toggle on the screen at the same time. so the transition needs to be tight"): the
           waiting one starts the very frame the other's exit finishes, not on a polling tick */
        const other=t===bar?headBar:bar;
        if(other&&(other._show||other._a)){t.classList.add('vt-hidden');
          const go=()=>{if(!t._show)return;
            if(other._a&&!other._show)return Promise.all(other._a.map(a=>a.finished)).then(()=>{if(t._show&&!other._show&&!t._a)run(t,true)},()=>{});
            if(other._show||other._a){t._wait=setTimeout(go,60);return}
            run(t,true)};
          go();return}
        run(t,true);
      };
      var headBar=head.querySelector('.view-toggle');headBar._show=true;bar._show=false;bar.classList.add('vt-hidden');   // the top one is there with its section; the floating one starts away
      /* in the SWIPE view the floating toggle (bottom right on laptops) is the one, whenever the deck holds the screen (her
         2026-10-26: "on horizontal scroll the toggle isn't in the right place"); it no longer waits for the heading to leave
         or the nav to tuck away there, since bottom-right can't meet the nav */
      /* switching view WITH a toggle never replays the toggles' arrival or exit (her 2026-10-26: "when you drag the toggle it
         doesn't need to do the circle animation again"): whichever toggle you used stays put until you next scroll yourself */
      let hold=false;
      const sync=()=>{if(hold)return;const deck=workEl.dataset.view==='deck',on=inWork&&headGone;   // the corner toggle only once the heading (and its own toggle) has scrolled away, in both viewsdock.classList.toggle('on',on);
        vt(bar,on&&(deck||!fineP||!navW||navW.classList.contains('nav-hidden')));
        vt(headBar,!on)};
      /* it serves the PROJECTS, so it is here only while the projects themselves hold the middle of the screen; the section's
         own padding below the last one doesn't count (her 2026-10-26: "I've basically left the space where the toggle is
         needed. why would I need the toggle still there?"). data-serves names them for device-check's floating-UI rule */
      const served=[...workEl.querySelectorAll(dock.dataset.serves)],live=new Set();
      const seen=es=>{es.forEach(e=>e.isIntersecting?live.add(e.target):live.delete(e.target));inWork=live.size>0;sync()};
      const ioS=new IntersectionObserver(seen,{rootMargin:'-45% 0px -45% 0px'});
      /* the swipe deck keeps its toggle until it has nearly left the top of the screen (her 2026-11-19: "there was a case
         where the toggle in the bottom right wasnt there and the top section wasnt visible": scrolled down with the deck's
         case still filling the top third, the middle-band rule had taken the toggle away while the nav was tucked up, so no
         way to switch views was on screen). It counts while any of it reaches the band 25–40% down the screen */
      const ioD=new IntersectionObserver(seen,{rootMargin:'-25% 0px -60% 0px'});
      served.forEach(el=>(el.classList.contains('sdeck')?ioD:ioS).observe(el));
      if(navW)new MutationObserver(sync).observe(navW,{attributes:true,attributeFilter:['class']});
      addEventListener('mk-work-view',()=>{hold=true});
      const release=()=>{if(hold){hold=false;sync()}};
      addEventListener('wheel',e=>{if(Math.abs(e.deltaY)>Math.abs(e.deltaX))release()},{passive:true});
      addEventListener('touchmove',release,{passive:true});
      addEventListener('keydown',e=>{if(/^(ArrowUp|ArrowDown|PageUp|PageDown|Home|End| )$/.test(e.key))release()});
      /* the head is "gone" once it has slipped up under the nav band (the top 70px), not before you reach it */
      new IntersectionObserver(es=>es.forEach(e=>{headGone=!e.isIntersecting&&e.boundingClientRect.top<innerHeight/2;sync()}),{rootMargin:'-70px 0px 0px 0px'}).observe(head)}
  }

  /* THE SWIPE DECK (see .sdeck), her v2 lane model. pos is the one source of truth: a continuous index of the
     card at the centre. For card i, t = i - pos and p = max(0, 1 - |t|) is its progress toward the centre:
       y     = lane + p x (centre - lane)        lanes 30% (top) and 72% (bottom) of the stage
     Lanes as in her reference video (she chose "match the video"): the two neighbours always sit in OPPOSITE
     corners and the pairing flips with each swipe, so a card peeks from one lane on the right and the other on
     the left, switching only as it passes the centre (p = 1, where its lane doesn't show).
       scale = side + (1 - side) x p             side 0.5
       x     = sign(t) x |t| x R                 (R past one card: the next cards queue further out)
     R = 0.75 x card + gap keeps the active card's edge and the incoming card's edge a constant gap apart through
     the whole drag; on wide screens R grows so only a ~7% slice of each neighbour peeks in. Release settles on
     the nearest card with a decelerating ease (no overshoot, rotation or fading); stops at both ends; vertical
     swipes and wheel stay with the page. */
  const sd=document.querySelector('.sdeck');
  if(sd){
    const stage=sd.querySelector('.sdeck-stage'),cards=[...stage.children],titleEl=sd.querySelector('.sdeck-title'),nameEl=titleEl.querySelector('.sdeck-name'),lineEl=titleEl.querySelector('.sdeck-line'),bar=sd.querySelector('.sdeck-progress'),segs=bar?[...bar.children]:[];
    const logoEl=titleEl.querySelector('.sdeck-logo');
    const brandOf=c=>c.dataset.brand||'';const fill=i=>{nameEl.textContent=cards[i].dataset.name;nameEl.dataset.brand=brandOf(cards[i]);lineEl.textContent=cards[i].dataset.title;
      const ico=segs[i]&&segs[i].querySelector('.sd-ico');if(logoEl&&ico){logoEl.innerHTML=ico.innerHTML;logoEl.style.background=ico.querySelector('img')?'transparent':ico.style.background}
      placeCo(i)
      if(sd.classList.contains('stack')&&dims[i])sd.style.setProperty('--tt',(stage.offsetTop+dims[i].cy+dims[i].h/2+tgNow)+'px')};
    let tgNow=18;
    /* WHERE THE COMPANY TITLE SITS (her 2026-10-26: "I like where things are. i just want to explore title placement.
       nothing else"): laptops only, the layout itself is unchanged. ?title=1 (default) the name heads the headline column;
       2 the name sits over the case, on its left edge; 3 the column spans the case's height, the name level with its top
       and the headline level with its bottom; 0 the ORIGINAL (small capitals name, no logo) to compare against. Option 1's
       names share ONE size, the largest at which the longest name fits the column on one line (her: "make all the titles
       small enough that they're all one line") */
    const tq=new URLSearchParams(location.search).get('title'),tv=tq===null||isNaN(+tq)?1:+tq,coEl=titleEl.querySelector('.sdeck-co'),coHome=coEl.parentElement;sd.classList.add('t'+tv);sd.closest('section')&&sd.closest('section').classList.add('t'+tv);
    const placeCo=i=>{const side=sd.classList.contains('side'),d=dims[i];
      if(tv===2){if(side&&coEl.parentElement===coHome)titleEl.after(coEl);else if(!side&&coEl.parentElement!==coHome)coHome.prepend(coEl)}
      if(!side||!d)return;
      sd.style.setProperty('--tl',(d.cx+d.w/2+48)+'px');   // the same gap to every case (G in layout)
      if(sd.classList.contains('low'))sd.style.setProperty('--tt',(stage.offsetTop+d.cy)+'px');   // a sideways phone: level with this case's own middle (a phone case grows down, so the band's middle sat high)
      if(tv===2){sd.style.setProperty('--cl',(d.cx-d.w/2)+'px');sd.style.setProperty('--ct',(stage.offsetTop+d.cy-d.h/2)+'px')}
      if(tv===3){sd.style.setProperty('--tt',(stage.offsetTop+d.cy-d.h/2)+'px');sd.style.setProperty('--th',d.h+'px')}};
    const rm=rmActive(),num=n=>parseFloat(getComputedStyle(sd).getPropertyValue(n));
    let pos=0,S=300,H=400,W=400,R=300,R2=200,active=-1,tween=null,drag=null,suppress=false,wheelT=0;
    /* per-card geometry. Phones: every card the same square (S), centred at 51% of the stage, lanes 30%/72%.
       Laptops: each card its own media's size; R per card so each neighbour, wide or tall, peeks the same slice */
    let dims=[],top=0,bot=0,shift=0,nudging=false,touched=false,nudgeTl=null;
    const setTitle=i=>{
      active=i;cards.forEach((c,k)=>c.setAttribute('aria-current',k===i?'true':'false'));dispatchEvent(new Event('mk-focus'));
      if(rm||lineEl.textContent===cards[i].dataset.title){fill(i);return}
      titleEl.classList.add('swap');clearTimeout(setTitle.t);
      setTitle.t=setTimeout(()=>{fill(active);titleEl.classList.remove('swap')},130);
    };
    const place=v=>{
      pos=v;if(!dims.length)return;   // not laid out yet (loaded in SCROLL view, the deck hidden): layout() places it once shown
      {const n=dims.length-1,c=Math.max(0,Math.min(n,v)),i0=Math.floor(c),i1=Math.min(n,i0+1),f=c-i0;shift=dims[i0].cx+(dims[i1].cx-dims[i0].cx)*f-W/2}
      const side=num('--side')||.5;
      cards.forEach((c,i)=>{
        const t=i-v,a=Math.abs(t),p=Math.max(0,1-a),lane=t>0?(i%2?bot:top):(i%2?top:bot),d=dims[i];
        const Rs=t>0?d.Rr:d.Rl,x=shift+Math.sign(t)*(a<=1?a*Rs:Rs+(a-1)*R2),y=lane+p*(d.cy-lane),sc=side+(1-side)*p;
        c.style.transform='translate3d('+x.toFixed(2)+'px,'+y.toFixed(2)+'px,0) scale('+sc.toFixed(4)+')';c.style.zIndex=String(Math.round(p*10));
        c.style.opacity=(.6+.4*p).toFixed(3);   // the cards out on the sides sit slightly dimmed (her 2026-10-26), full as they reach the centre
      });
      titleEl.classList.toggle('moving',!nudging&&Math.abs(v-Math.round(v))>.02);
      const near=Math.max(0,Math.min(cards.length-1,Math.round(v)));if(near!==active){setTitle(near);segs.forEach((b,k)=>{b.classList.toggle('on',k===near);b.classList.toggle('done',k<near)})}
    };
    const layout=()=>{
      W=sd.clientWidth;const side=num('--side')||.5,gap=(num('--gap')||6)/100*W,peek=(num('--peek')||7)/100*W;
      /* the tallest headline sets the reserved title height, so the card can be sized to leave room for it */
      if(!W)return;   // hidden (SCROLL view): laid out again when SWIPE is shown
      let th=0;titleEl.style.minHeight='0';titleEl.style.setProperty('--S',Math.min(W*(num('--aw')||73)/100,W)+'px');sd.classList.remove('side');
      cards.forEach((c,i)=>{fill(i);th=Math.max(th,titleEl.offsetHeight)});fill(Math.max(0,active));
      const avail=innerHeight-th-150;   // nav, section heading and breathing room
      const ah=(num('--ah')||75)/100;S=Math.max(160,Math.min(W*(num('--aw')||73)/100,avail*ah));   // ~73% of the width, or 75% of the room
      H=S/ah;   // the stage the lanes live in: the active card fills ah of its height
      R=Math.max(.75*S+gap,W/2-peek+side*S/2);R2=side*S+gap;
      /* the demo's height: dh of the screen, less if everything under/around it wouldn't fit (the stage is 'room' x it:
         space above for the top lane, plus the demo). Phones and tablets: headline UNDER the demo, as wide as the
         dial allows. Laptops 1000px+ (.side): the demo's centre sits at 34% of the width, at most 48% wide, and the
         headline takes the column to its right; the neighbours peek in at both screen edges, past that column.
         Dials (studies/tweaker-swipe/): dh, dw, lane, tgap, tw. */
      const sideM=W>=1000||W>=600&&innerHeight<520&&W>innerHeight*1.4;sd.classList.toggle('side',sideM);sd.classList.toggle('low',sideM&&innerHeight<520);sd.classList.remove('stack');   // a phone turned sideways gets the headline BESIDE the case too (it can't stack in ~390px of height)
      const phone=W<761&&!sideM,dh=(num('--sd-dh')||58)/100,dw=sideM?.48:phone?.88:(num('--sd-dw')||80)/100,ln=num('--sd-lane'),lane=isNaN(ln)?(phone?.2:.28):ln,
        tgap=num('--sd-tgap'),tg=isNaN(tgap)?(phone?18:28):tgap;
      const above=Math.max(.18,lane+side/2-.5),room=above+1,cyF=above+.5;
      const under=sideM?0:th+tg;   // a side headline takes no height
      const Ht=Math.max(phone?220:200,Math.min(innerHeight*dh,(innerHeight-under-bar.offsetHeight-(phone?166:100))/room)),cyB=cyF*Ht;
      let wMax=0;
      /* phones read small beside the laptop screens at the same height (her 2026-10-26: "make the phones a little bigger on
         the horizontal scroll"): a phone stands --sd-phone (1.15) times as tall as the others */
      const PH=num('--sd-phone')||1.15;
      dims=cards.map(c=>{const m=[...c.querySelector('.scard-media').children].find(e=>getComputedStyle(e).display!=='none')||c.querySelector('.scard-media>*'),isP=m.classList.contains('phone-media'),ar=isP?1.1036/2.2705:m.offsetWidth/m.offsetHeight;
        let h=isP?Ht*PH:Ht,w=h*ar;if(w>dw*W){w=dw*W;h=w/ar}wMax=Math.max(wMax,w);
        c.style.setProperty('--w',w+'px');c.style.setProperty('--h',h+'px');return {w,h,cy:sideM||phone?cyB+(isP?(h-Ht)/2:0):cyB+(Ht-h)/2}});   // a bigger phone grows DOWN (its top stays put, so nothing above it moves)   // under: bottoms aligned so the headline gap never changes; side: centred
      /* laptops: each case and its text are ONE group, centred on the screen, with the same gap between them for every
         project (her 2026-10-26: "the distance between the case and the text to the right to be the same. and it needs
         to be centered together"); the text column keeps one width, so a narrower case simply brings the pair inward */
      const G=48,TW=sideM?Math.max(240,W-(.34*W+wMax/2+G)-peek-40,innerHeight<520?Math.min(.4*W,360):0):0;   // a sideways phone: a column wide enough for ~40 characters a line
      dims.forEach(d=>{d.cx=sideM?(W-(d.w+G+TW))/2+d.w/2:W/2;const sw=side*d.w/2,min=wMax/2+sw+gap;
        d.Rl=Math.max(min,d.cx-peek+sw);d.Rr=Math.max(min,W-peek-d.cx+sw)});
      shift=dims[Math.max(0,Math.min(dims.length-1,Math.round(pos)))].cx-W/2;
      R=(dims[0].Rl+dims[0].Rr)/2;R2=side*wMax+gap;H=room*Ht+Math.max(0,...dims.map(d=>d.cy+d.h/2-(cyB+Ht/2)));top=cyB-lane*Ht;bot=cyB+lane*Ht;   // H: the stage makes room under a bigger phone
      if(sideM){const d=dims[Math.max(0,active)];
        sd.style.setProperty('--tl',(d.cx+d.w/2+G)+'px');sd.style.setProperty('--tw',TW+'px');
        sd.style.setProperty('--tt',(stage.offsetTop+cyB)+'px')}
      sd.style.setProperty('--S',S+'px');sd.style.setProperty('--stage',H+'px');titleEl.style.setProperty('--S',S+'px');
      if(phone){tgNow=tg;sd.classList.add('stack');let thS=0;cards.forEach((c,i)=>{fill(i);thS=Math.max(thS,titleEl.offsetHeight)});   // the headline's tallest height AS LAID OUT on phones (full width), not before
        sd.style.setProperty('--tres',(cyB+Math.max(...dims.map(d=>d.h))/2+tg+thS+16-H)+'px');fill(Math.max(0,active))}   // the bar sits under the headline's lowest reach from the CARD's real bottom (cyB+Ht/2), not the stage's (her 2026-10-26: "move the nav bar … higher so that the icons under never get cut off")
      titleEl.style.minHeight=th+'px';place(pos);placeCo(Math.max(0,active));fitCo();
    };
    function fitCo(){
      sd.style.removeProperty('--co-fs');if(tv!==1||!sd.classList.contains('side'))return;
      const cs=getComputedStyle(coEl),fs=parseFloat(cs.fontSize),gap=parseFloat(cs.columnGap)||0,lg=titleEl.querySelector('.sdeck-logo').offsetWidth,keep=nameEl.textContent;
      let worst=0;const kb=nameEl.dataset.brand;cards.forEach(c=>{nameEl.textContent=c.dataset.name;nameEl.dataset.brand=brandOf(c);worst=Math.max(worst,lg+gap+nameEl.offsetWidth)});nameEl.textContent=keep;nameEl.dataset.brand=kb;
      if(worst>titleEl.clientWidth)sd.style.setProperty('--co-fs',Math.floor(fs*titleEl.clientWidth/worst)+'px')}
    document.fonts&&document.fonts.ready.then(fitCo);
    const edge=v=>Math.max(-.2,Math.min(cards.length-1+.2,v));
    /* speed (px/ms, from a swipe) = a GLIDE that CARRIES the swipe's speed (her 2026-10-26: "it feels a little tense"):
       the glide starts exactly as fast as the finger left and eases out on the --sd-ease curve, no constant-speed run
       that stops dead, no overshoot. A slow release still lands within --sd-gmax, on a gentler ease-out so it doesn't
       shoot off. Without speed (keys, the progress bar) it eases in as before. */
    const ez=()=>getComputedStyle(sd).getPropertyValue('--sd-ease').trim()||'power3.out';
    const kOf=e=>{const m=/power([0-9])/.exec(e);return m?+m[1]+1:/expo/.test(e)?6.9:/sine/.test(e)?1.6:3};   // the curve's starting slope
    /* ONE PROJECT PER GESTURE (her 2026-10-26: "it can scroll over multiple at a time. it should stop at each one"):
       home is the card the deck rests on, or is gliding to. A drag, flick or trackpad swipe tracks only within
       home ± 1 and lands on home, home + 1 or home - 1, never further. */
    let home=0;
    const lim=v=>Math.max(home-1,Math.min(home+1,edge(v)));
    const settle=(i,instant,speed)=>{
      const to=Math.max(0,Math.min(cards.length-1,i));home=to;if(tween)tween.kill();
      if(nudgeTl){nudgeTl.kill();nudgeTl=null;nudging=false}   // a real move always beats the swipe-hint nudge (it was undoing swipes made during it)
      if(instant||rm||!window.gsap)return place(to);
      const o={v:pos};
      if(speed!==undefined){const px=Math.max(1,Math.abs(to-pos)*R),v=Math.min(8,Math.max(.01,speed)),k0=kOf(ez()),
          dur=Math.max(.15,Math.min(num('--sd-gmax')||.56,k0*px/v/1000)),k=Math.max(1.6,Math.min(k0,v*dur*1000/px));
        tween=gsap.to(o,{v:to,duration:dur,ease:t=>1-Math.pow(1-t,k),onUpdate:()=>place(o.v),onComplete:()=>{tween=null}});return}
      tween=gsap.to(o,{v:to,duration:num('--settle')||.5,ease:ez(),onUpdate:()=>place(o.v)});
    };
    /* drag px -> deck units, at the rate the CARD BEING DRAGGED moves (its own left/right reach), so it stays under the
       finger 1:1 on laptops too, where the two reaches differ. dir +1 = toward the next project */
    const rAt=dir=>{const d=dims[Math.max(0,Math.min(cards.length-1,Math.round(pos)))];return d?(dir>0?d.Rl:d.Rr):R};
    /* ONE WAY PER SWIPE (her 2026-10-28: "if the swiping is mostly horizontal but not perfectly horizontal, still move it
       horizontally. if it's mostly vertical, move up and down"): the first move of a touch decides. A sideways one stops
       the page scrolling for the rest of that swipe (the deck has touch-action:pan-y, so the browser used to scroll the
       up-down part of a diagonal swipe while the deck took the sideways part: the case drifted on the swipe's angle) */
    let tAx=null,tx0=0,ty0=0;
    sd.addEventListener('touchstart',e=>{tAx=null;tx0=e.touches[0].clientX;ty0=e.touches[0].clientY},{passive:true});
    sd.addEventListener('touchmove',e=>{if(e.touches.length!==1)return;
      if(!tAx){const ax=Math.abs(e.touches[0].clientX-tx0),ay=Math.abs(e.touches[0].clientY-ty0);if(ax<2&&ay<2)return;tAx=ax>=ay?'x':'y'}
      if(tAx==='x'&&e.cancelable)e.preventDefault()},{passive:false});
    /* a second finger means a pinch (her 2026-10-28: "people can't zoom in on the horizontal mode"): the swipe lets go and
       the deck goes back to where it was, so the zoom isn't fighting a drag */
    sd.addEventListener('pointerdown',e=>{if(e.button!==0)return;if(drag&&drag.id!==e.pointerId){const d=drag;drag=null;sd.classList.remove('dragging');place(d.p0);return}
      if(tween)tween.kill();drag={sx:e.clientX,sy:e.clientY,p0:pos,axis:null,pts:[[e.timeStamp,e.clientX]],id:e.pointerId}});
    sd.addEventListener('pointermove',e=>{
      if(!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.sx,dy=e.clientY-drag.sy;
      /* follows from the first pixel: mostly-sideways moves track straight away; the axis is decided at 4px and a
         vertical one hands the page back (and puts the deck where it was) */
      if(!drag.axis&&(Math.abs(dx)>=4||Math.abs(dy)>=4)){drag.axis=e.pointerType==='touch'&&tAx||(Math.abs(dx)>=Math.abs(dy)?'x':'y');   // a touch keeps the touch's decision
        /* a finger waits to centre the deck until it lets go: gliding the page while the finger moves sideways sent the
           case off on a diagonal (her 2026-10-28: "it makes things hard to focus on and read") */
        if(drag.axis==='x'){sd.setPointerCapture(drag.id);sd.classList.add('dragging');if(e.pointerType==='touch')drag.focus=1;else focusOn()}else{place(drag.p0);return}}
      if(drag.axis==='y'||!drag.axis&&Math.abs(dy)>Math.abs(dx))return;
      drag.pts.push([e.timeStamp,e.clientX]);if(drag.pts.length>12)drag.pts.shift();
      if(!drag.r)drag.r=dx?rAt(-Math.sign(dx)):0;if(drag.r)place(lim(drag.p0-dx/drag.r));
    });
    /* release: a quick flick (--sd-flick px/ms) goes one project on, however short it was; a slow drag commits once it's
       past --sd-commit of a card (counted from home, in the way it moved), otherwise it eases back. Either way it's home
       ± 1: a flick never skips, and catching a glide mid-way counts from the card it was gliding to. */
    const end=e=>{
      if(!drag||e.pointerId!==drag.id)return;const d=drag;drag=null;sd.classList.remove('dragging');if(d.focus)focusOn();
      if(d.axis!=='x'){if(pos!==Math.round(pos))settle(Math.round(pos),false,0);return}   // a tap that caught a glide finishes it
      const now=e.timeStamp,pts=d.pts.filter(p=>now-p[0]<100),a=pts[0];
      const v=pts.length>1?(pts[pts.length-1][1]-a[1])/Math.max(16,now-a[0]):0;   // px per ms, measured to the release
      const fwd=-Math.sign(v),cm=num('--sd-commit')||.22;
      const off=pos-home,to=Math.abs(v)>=(num('--sd-flick')||.3)?home+fwd:pos>d.p0?home+(off>cm?1:0):home-(off<-cm?1:0);
      if(to<0||to>=cards.length)exitDeck(to<0?-1:1);else settle(to,false,Math.sign(to-pos)===fwd?Math.abs(v):0);suppress=true;setTimeout(()=>{suppress=false},0);
    };
    sd.addEventListener('pointerup',end);sd.addEventListener('pointercancel',end);
    stage.addEventListener('click',e=>{const c=e.target.closest('.scard');if(!c)return;if(suppress){e.preventDefault();return}const i=+c.dataset.i;if(i!==active){e.preventDefault();settle(i)}});
    /* keyboard (her 2026-10-26: "make sure people can navigate the site with the keyboard"): Tab onto a case and it glides
       to the centre, and the page glides so the whole deck is on screen (a tall phone case was left half below it). Focus
       mode stays off, so the rest of the page is there for the next Tab */
    /* the deck clips its cards (overflow:hidden), and a browser focusing a card that peeks past the edge SCROLLS that clip
       sideways to show it, shifting the whole deck off screen; it never scrolls on purpose, so it snaps straight back */
    sd.addEventListener('scroll',()=>{if(sd.scrollLeft||sd.scrollTop){sd.scrollLeft=0;sd.scrollTop=0}});
    stage.addEventListener('focusin',e=>{const c=e.target.closest('.scard');if(!c)return;if(+c.dataset.i!==active)settle(+c.dataset.i);
      if(c.matches(':focus-visible'))setTimeout(()=>{if(document.activeElement===c&&!centred()&&!centring)glide(Math.max(0,scrollY+seenMid()-innerHeight/2),rm?0:420)},520)});
    /* press and hold (~0.45s, without dragging) shows that card's tech stack while held; letting go hides it and
       swallows the click, so only a quick tap opens the case study */
    let holdT=0,held=null;
    stage.addEventListener('pointerdown',e=>{const c=e.target.closest('.scard');if(!c||e.button!==0)return;clearTimeout(holdT);
      holdT=setTimeout(()=>{held=c;c.classList.add('held');drag=null;sd.classList.remove('dragging')},450)});
    sd.addEventListener('pointermove',()=>{if(drag&&drag.axis)clearTimeout(holdT)});
    const unhold=()=>{clearTimeout(holdT);if(held){held.classList.remove('held');held=null;suppress=true;setTimeout(()=>{suppress=false},0)}};
    addEventListener('pointerup',unhold);addEventListener('pointercancel',unhold);
    stage.addEventListener('contextmenu',e=>{if(e.target.closest('.scard'))e.preventDefault()});
    /* the progress bar: tap a segment to go there, or drag along it to scrub straight to the end (or back).
       An icon that's already the active one has nowhere left to "go" — so that tap opens its project instead
       (a second tap on the same icon, mirroring the card itself: the first tap previews, the second commits).
       tapTarget is only set when the tap lands on the already-active icon AND the finger never drags onto a
       different one — a real scrub across icons must never also fire a navigation when it happens to end up back
       on the icon it started from. */
    if(bar){
      const segAt=x=>{const r=bar.getBoundingClientRect();return Math.max(0,Math.min(cards.length-1,Math.floor((x-r.left)/r.width*cards.length)))};
      let scrub=false,tapTarget=null;
      bar.addEventListener('pointerdown',e=>{e.stopPropagation();scrub=true;clearTimeout(bar._t);bar.classList.add('scrub');
        const i=segAt(e.clientX);tapTarget=i===active?cards[i]:null;settle(i);try{bar.setPointerCapture(e.pointerId)}catch(err){}});
      bar.addEventListener('pointermove',e=>{if(!scrub)return;const i=segAt(e.clientX);if(i!==Math.round(pos)){tapTarget=null;settle(i)}});
      const stop=()=>{scrub=false;bar._t=setTimeout(()=>bar.classList.remove('scrub'),1200)};   // the icons linger a beat after a finger lifts
      bar.addEventListener('pointerup',e=>{if(tapTarget){const href=tapTarget.href;tapTarget=null;location.href=href;return}stop()});
      bar.addEventListener('pointercancel',()=>{tapTarget=null;stop()});
      bar.addEventListener('keydown',e=>{const b=e.target.closest('button');if(!b||(e.key!=='Enter'&&e.key!==' '))return;e.preventDefault();
        const i=+b.dataset.i;if(i===active)location.href=cards[i].href;else settle(i)});
    }
    sd.addEventListener('keydown',e=>{if(e.key==='ArrowRight'){e.preventDefault();settle(active+1)}else if(e.key==='ArrowLeft'){e.preventDefault();settle(active-1)}});
    /* trackpad: the deck follows the fingers 1:1 until the push reaches --sd-wpush px, then COMMITS to the next card and
       glides there, starting at the push's own speed (one push = one project), so the hand-off is seamless. Everything
       after that, the momentum tail however long or bumpy, is swallowed (her: "it should stop at each one"), but a
       genuinely new swipe is never swallowed with it: see below. */
    /* SIDEWAYS = FOCUS MODE (her 2026-10-26: "when I horizontally scroll through I need all the stuff to fade and I need to
       go into scroll focus mode until I scroll up or down to get out"). A sideways swipe or drag on the deck fades
       everything else on the page (nav, headings, the other sections, the toggle); the deck stays. Any up/down scroll,
       Esc, or a click outside the deck brings it all back. It only fades: the page's own scroll is never taken over. */
    const root=document.documentElement;let hfY=0;
    /* what stays: the deck AND the view toggles (her: "I'm in horizontal scroll mode. I should be able to switch to vertical
       mode. so I don't know why you'd gray that out"): a mode never fades its own way out */
    /* only when the case is CENTRED on screen (her 2026-10-26: "selected projects shouldn't be hidden at this scroll position.
       it is only hidden when the cases are centered"): swiping with the deck still low or high on the screen leaves the
       heading and the page alone */
    /* centred = what you actually SEE (the case, its headline and the progress bar) sits mid-screen, not the stage, whose top
       lane is empty air (her 2026-10-26: "scroll mode doesn't feel like all the elements are properly centered on the screen.
       it's too moved down") */
    /* then (her 2026-10-26: "horizontal scroll mode seems to be positioned too high up now"): the bar is a thin line, so
       centring the case, headline AND bar left the case itself riding high with empty air above it. Now the case and its
       headline are what's centred, and the bar (plus the icons that hang under it on hover) only has to stay on screen */
    const seenMid=()=>{const c=cards[Math.max(0,active)].getBoundingClientRect(),t=titleEl.getBoundingClientRect(),b=bar?bar.getBoundingClientRect():c;
      const o=tv===2&&sd.classList.contains('side')?coEl.getBoundingClientRect().top:c.top;   // option 2: the name over the case is part of it
      const m=(Math.min(c.top,t.top,o)+Math.max(c.bottom,t.bottom))/2;
      return Math.max(m,b.bottom+(sd.classList.contains('low')?16:80)-innerHeight/2)};   // a sideways phone has no room for the hover icons' 56px under the bar
    const centred=()=>Math.abs(seenMid()-innerHeight/2)<innerHeight*.04;
    /* …and if it isn't centred, the first sideways swipe GLIDES it there (her 2026-10-26: "when I start horizontally scrolling
       can you move my case studies into the center of the screen so it's focused rather than me having to find that scroll
       position myself?"). One short glide, only ever started by a sideways gesture on the deck: a deliberate exception to
       the no-scroll-jacking rule. Any up/down scroll or key cancels it and focus mode, as always */
    let centring=0,exitUntil=0;
    const glide=(to,D,done,ez)=>{const from=scrollY,t0=performance.now(),id=++centring,ease=ez||(x=>1-Math.pow(1-x,3));
      addEventListener('wheel',function w(e){if(Math.abs(e.deltaY)>4&&Math.abs(e.deltaY)>Math.abs(e.deltaX)){if(centring===id)centring=0;removeEventListener('wheel',w)}},{passive:true});
      (function step(now){if(centring!==id)return;const q=D?Math.min(1,(now-t0)/D):1;
        try{scrollTo({top:from+(to-from)*ease(q),behavior:'instant'})}catch(err){scrollTo(0,from+(to-from)*ease(q))}
        if(q<1)return requestAnimationFrame(step);centring=0;done&&done()})(t0)};
    const enter=()=>{if(root.classList.contains('hfocus'))return;hfY=scrollY;
      [sd,...document.querySelectorAll('.view-toggle,.turn-hint')].forEach(k=>{k.classList.add('hf-on');for(let e=k.parentElement;e&&e!==root;e=e.parentElement)e.classList.add('hf-path')});
      root.classList.add('hfocus')};
    /* THE TOGGLE TAKES YOU INTO FOCUS MODE (her 2026-10-27, reversing her earlier ask: "when you toggle you should take them into
       focus mode actually. just do it smoothly. like slowing down speeding up when reaching motion start and end points"):
       switching to the swipe view glides the deck to the centre on an ease-in-out (slow off the mark, fast in the middle, slow
       into place), then focus mode starts */
    addEventListener('mk-deck-focus',()=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(root.classList.contains('hfocus'))return;if(centred())return enter();
      glide(Math.max(0,scrollY+seenMid()-innerHeight/2),rm?0:850,enter,x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2)})));
    const focusOn=()=>{if(root.classList.contains('hfocus')||centring||performance.now()<exitUntil)return;
      if(centred())return enter();
      glide(Math.max(0,scrollY+seenMid()-innerHeight/2),rm?0:520,enter)};
    /* OFF EITHER END (her 2026-10-26: "if you scroll back from the first case study in scroll mode you should exit scroll
       mode. if you scroll forward from the last case study you should exit scroll mode as well", her pick: leave focus and
       glide the page): swiping back past the first project glides up to the Selected Projects heading, forward past the
       last glides down to the next section; everything faded comes back. The swipe's own momentum can't re-enter focus */
    const workSec=sd.closest('section');
    const exitDeck=dir=>{exitUntil=performance.now()+1400;focusOff();settle(home,false,0);
      const nx=workSec&&workSec.nextElementSibling,y=dir<0?(workSec?workSec.getBoundingClientRect().top+scrollY:0):(nx?nx.getBoundingClientRect().top+scrollY:document.body.scrollHeight);
      glide(Math.max(0,y),rm?0:700)};
    const focusOff=()=>{if(!root.classList.contains('hfocus'))return;root.classList.add('hf-out');root.classList.remove('hfocus');
      clearTimeout(focusOff.t);focusOff.t=setTimeout(()=>{if(root.classList.contains('hfocus'))return;root.classList.remove('hf-out');document.querySelectorAll('.hf-on').forEach(e=>e.classList.remove('hf-on'));
        document.querySelectorAll('.hf-path').forEach(e=>e.classList.remove('hf-path'))},500)};
    addEventListener('wheel',e=>{if(Math.abs(e.deltaY)>4&&Math.abs(e.deltaY)>Math.abs(e.deltaX))focusOff()},{passive:true});
    addEventListener('scroll',()=>{if(Math.abs(scrollY-hfY)>30)focusOff()},{passive:true});
    addEventListener('keydown',e=>{if(/^(Escape|ArrowUp|ArrowDown|PageUp|PageDown|Home|End| )$/.test(e.key))focusOff()});
    addEventListener('pointerdown',e=>{if(!sd.contains(e.target))focusOff()});
    let wAcc=0,wLock=false,wDir=0,wPts=[],wT=0,wGap=0,wPrev=0,wPeak=0,wFloor=0,wRise=0,wGrow=0;
    /* ONE GESTURE, ONE AXIS (her 2026-11-19: "im on driftwood onboarding in horizontal scroll. im trying to scroll up but the
       site wont let me and keeps pulling me down"): a trackpad scroll up is never perfectly straight, and the diagonal bits
       of it read as a sideways swipe, which blocked the page and glided the deck back to centre. Now a gesture's axis is
       decided by its first events and kept until the trackpad has been quiet for 220ms, momentum included: a gesture that
       starts vertical belongs to the page from start to finish. */
    let wAxis=null,wAxisT=0,wSx=0,wSy=0;
    addEventListener('wheel',e=>{if(e.timeStamp-wAxisT>220){wAxis=null;wSx=wSy=0}wAxisT=e.timeStamp;
      if(!wAxis){wSx+=Math.abs(e.deltaX);wSy+=Math.abs(e.deltaY);if(wSx+wSy>=6)wAxis=wSx>wSy?'x':'y'}},{passive:true,capture:true});   // decided on the first ~6px of travel, not one noisy event
    /* on the WINDOW, not the deck, with no dead spots (her: "sometimes I have trouble horizontally scrolling … not sure
       where the dead spots are"). Three were found: (1) it only listened while the deck covered the exact middle of the
       screen — now the cursor being over the deck is always enough, or the deck simply being well on screen; (2) after one
       swipe committed, everything was swallowed until the trackpad went fully quiet, so a quick second swipe during the
       first one's momentum died — a fresh push (the wheel suddenly stronger again) now counts as a new swipe; (3) a slightly
       diagonal swipe read as vertical — mostly-sideways (dx > 0.7 dy) now counts. */
    addEventListener('wheel',e=>{
      const ax=Math.abs(e.deltaX),ay=Math.abs(e.deltaY);
      if(wAxis==='y'||ax<=ay*.7||ax<1||!sd.offsetParent)return;
      const r=sd.getBoundingClientRect(),over=e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;
      const onScreen=Math.min(r.bottom,innerHeight)-Math.max(r.top,0)>Math.min(r.height,innerHeight)*.45;
      if(!over&&!onScreen)return;
      if(!wAxis){e.preventDefault();return}   // the gesture's first few px, still undecided: hold the browser's own swipe-back, act once it's sideways
      e.preventDefault();touched=true;focusOn();
      const dir=Math.sign(e.deltaX);
      /* a NEW swipe while locked, never needing a gap (her: "sometimes my mouse is in the center … and I can't scroll
         horizontally": a second swipe made during the first one's momentum was swallowed as more tail). Momentum only
         decays, so once the tail is decaying (below 60% of its peak), deltas climbing sharply off its floor for two
         events in a row (> max(8, 2.2 x floor)) are a fresh push; a single bump in a bumpy tail isn't. Also new: a
         reversal, or a pause (event timestamps, so jank can't fake one) that was a real rest (600ms+) or is followed
         by deltas growing twice in a row (a stalled tail resumes shrinking; a bump in it grows only once) or by the
         same big step again (a mouse's sideways wheel clicks in equal steps; a trackpad tail never holds 8px+). A new swipe retargets from wherever the glide is, still one card. */
      const gap=e.timeStamp-wT;wT=e.timeStamp;if(wLock&&gap>180)wGap=gap;
      if(wLock){wPeak=Math.max(wPeak,ax);if(wFloor||ax<wPeak*.6)wFloor=Math.min(wFloor||ax,ax);
        wRise=wFloor&&ax>Math.max(8,2.2*wFloor)?wRise+1:0}
      wGrow=ax>wPrev?wGrow+1:0;
      if(wLock&&(dir!==wDir&&ax>6||wRise>=2||wGap&&(wGap>600||wGrow>=2||ax===wPrev&&ax>=8))){wLock=false;wAcc=0;wGap=0}
      wPrev=ax;
      wPts.push([e.timeStamp,e.deltaX]);wPts=wPts.filter(p=>e.timeStamp-p[0]<70);
      clearTimeout(wheelT);wheelT=setTimeout(()=>{if(!wLock&&wAcc)settle(home,false,0);wAcc=0;wPts=[]},180);   // a push too small to commit eases back
      if(wLock)return;
      if(!wAcc&&tween)tween.kill();
      wAcc+=e.deltaX;place(lim(pos+e.deltaX/rAt(dir)));
      if(Math.abs(wAcc)>=(num('--sd-wpush')||24)){wLock=true;wGap=0;wPeak=wFloor=wRise=0;wDir=Math.sign(wAcc);
        const wv=Math.abs(wPts.reduce((s,p)=>s+p[1],0))/(e.timeStamp-wPts[0][0]+16);   // px/ms over the last ~70ms
        const to=home+wDir;if(to<0||to>=cards.length)exitDeck(wDir);else settle(to,false,wv)}
    },{passive:false});
    /* "I'm not sure I realized I can swipe": the first time the deck is well in view it leans toward the next project
       and back, once, unless you've already touched it. The headline stays put for the nudge. */
    sd.addEventListener('pointerdown',()=>{touched=true});
    new IntersectionObserver((es,io)=>{if(!es.some(e=>e.intersectionRatio>=.6))return;io.disconnect();
      setTimeout(()=>{if(touched||rm||!window.gsap||pos!==0||cards.length<2)return;nudging=true;const o={v:0};
        nudgeTl=gsap.timeline({onComplete:()=>{nudging=false;nudgeTl=null;place(0)}}).to(o,{v:.22,duration:.45,ease:'power2.out',onUpdate:()=>place(o.v)}).to(o,{v:0,duration:.55,ease:'power2.inOut',onUpdate:()=>place(o.v)},'+=.08')},700)},{threshold:.6}).observe(sd);
    addEventListener('resize',layout);layout();settle(0,true);
    addEventListener('tweak',()=>{layout()});addEventListener('mk-work-view',()=>{layout()});
    addEventListener('mk-deck-go',e=>{touched=true;settle(e.detail.i,true)});   // the view toggle opens the deck on the project you were reading
    window.__deckActive=()=>active;
    if(!rm)vendorJS('gsap.min.js').catch(()=>{});
  }

  /* PHONES: the work list focuses on one project at a time (her ask 2026-10-23: "make the scroll
     between each selected project more focused, use gsap to make it more fluid"). ScrollTrigger RIDES
     the scroll, it never steers it (her no-scroll-jacking rule): each card is full size and bright as
     it crosses the middle of the screen, and eases back, smaller and dimmer, on the way in and out. The card's own .fade entrance is dropped
     here, since GSAP owns its opacity and transform. */
  const phoneList=matchMedia('(max-width:760px)');
  const cardsM=[...document.querySelectorAll('.wproject')];
  if(phoneList.matches&&cardsM.length&&!rmActive()){
    vendorJS('gsap.min.js').then(()=>vendorJS('ScrollTrigger.min.js')).then(()=>{
      gsap.registerPlugin(ScrollTrigger);
      cardsM.forEach(c=>{
        c.classList.remove('fade');c.style.transition='background var(--motion-base) var(--ease-standard)';
        gsap.timeline({scrollTrigger:{trigger:c,start:'top bottom',end:'bottom top',scrub:true}})   // locked to the scroll, no trailing ease (her 2026-10-29: watching the neighbours dim after she stopped)
          .fromTo(c,{opacity:.28,scale:.9,y:48},{opacity:1,scale:1,y:0,ease:'power2.out',duration:.45})
          .to(c,{opacity:1,scale:1,y:0,duration:.1})
          .to(c,{opacity:.28,scale:.9,y:-48,ease:'power2.in',duration:.45});
      });
    }).catch(()=>{});
  }

  /* THE CARD IN FOCUS: the one nearest the middle of the screen is .focus, on phones and laptops. Nothing dims by it
     (the 2026-10-24 fade-at-rest is gone, her 2026-10-29); it is what lets only the centred project's clip play (her
     2026-10-29, ONLY THE PROJECT IN FOCUS MOVES; see the lazy video block) */
  if(cardsM.length){
    let raf=0;
    const mark=()=>{raf=0;const mid=innerHeight/2;let best=null,bd=1e9;
      cardsM.forEach(c=>{const r=c.getBoundingClientRect(),d=Math.abs(r.top+r.height/2-mid);if(d<bd){bd=d;best=c}});
      if(best.classList.contains('focus'))return;
      cardsM.forEach(c=>c.classList.toggle('focus',c===best));dispatchEvent(new Event('mk-focus'))};
    addEventListener('scroll',()=>{if(!raf)raf=requestAnimationFrame(mark)},{passive:true});mark();
  }

  /* REELS PAGING (phones, SCROLL view). While the list holds the middle of the screen (html.reels-on), a vertical
     swipe on it is taken over: the page tracks the finger exactly, and on release eases to the next or previous
     project, or back to the same one for a small nudge, with power3.out (no overshoot, no spring). Swiping above
     the first project or below the last hands back to ordinary scrolling, so the list never traps you. Measures
     layout positions (offsetTop), which the GSAP focus effect doesn't shift. */
  /* OFF for now (her 2026-11-24: "I was told to remove scroll snap on vertical scroll on mobile. Let's turn it off for now."): the
     project list on phones scrolls like the rest of the page. Set REELS = true to bring the paging back exactly as it was. */
  const REELS=false;
  if(REELS&&phoneList.matches&&cardsM.length){
    const workSec=document.getElementById('work'),root=document.documentElement;let inMid=false;
    const sync=()=>{root.classList.toggle('reels-on',inMid&&workSec.dataset.view==='list');if(!inMid){const h=workSec.querySelector('.work-head');h&&h.classList.remove('tuck')}};
    new IntersectionObserver(es=>es.forEach(e=>{inMid=e.isIntersecting;sync()}),{rootMargin:'-50% 0px -50% 0px'}).observe(workSec);
    addEventListener('mk-work-view',sync);
    const docTop=e=>{let t=0;while(e){t+=e.offsetTop;e=e.offsetParent}return t};
    const aim=i=>docTop(cardsM[i])+cardsM[i].offsetHeight/2-innerHeight/2;
    const nearest=()=>{let n=0,bd=1e9;cardsM.forEach((c,i)=>{const d=Math.abs(aim(i)-scrollY);if(d<bd){bd=d;n=i}});return n};
    const jump=y=>{try{window.scrollTo({top:y,behavior:'instant'})}catch(e){window.scrollTo(0,y)}};   // older Safari rejects 'instant'
    let t0=null,glide=null;
    addEventListener('touchstart',e=>{
      if(!root.classList.contains('reels-on')||e.touches.length!==1||!workSec.contains(e.target)){t0=null;return}
      if(glide)glide.kill();const y=e.touches[0].clientY;t0={y,x:e.touches[0].clientX,s:scrollY,i:nearest(),pts:[[e.timeStamp,y]],own:null};
    },{passive:true});
    addEventListener('touchmove',e=>{
      if(!t0)return;const y=e.touches[0].clientY,dy=y-t0.y,dx=e.touches[0].clientX-t0.x;
      if(t0.own===null){if(Math.abs(dy)<6&&Math.abs(dx)<6)return;
        const out=(t0.i===0&&dy>0)||(t0.i===cardsM.length-1&&dy<0);   // past either end: ordinary scrolling
        t0.own=Math.abs(dy)>Math.abs(dx)&&!out;if(!t0.own){t0=null;return}}
      e.preventDefault();if(t0.done)return;   // already clicked to the next one: the rest of this drag is ignored
      /* a slow drag CLICKS into place (her ask: "when I slow scroll I want it to click into place, not slowly
         scroll and overshoot"): past ~70px it commits to the next/previous project at once */
      if(Math.abs(dy)>70){t0.done=true;glideTo(t0.i+(dy<0?1:-1));return}
      jump(t0.s-dy);t0.pts.push([e.timeStamp,y]);if(t0.pts.length>6)t0.pts.shift();
    },{passive:false});
    /* the click: a short, decisive ease onto the project (power2.out, ~0.32s), never past it */
    const head=workSec.querySelector('.work-head');let at=0;
    const glideTo=i=>{const go=Math.max(0,Math.min(cardsM.length-1,i)),o={y:scrollY},to=aim(go);if(glide)glide.kill();
      if(head){if(go>at)head.classList.add('tuck');else if(go<at)head.classList.remove('tuck')}at=go;   // down = tuck the title, up = bring it back
      if(rmActive()||!window.gsap)return jump(to);glide=gsap.to(o,{y:to,duration:.32,ease:'power2.out',onUpdate:()=>jump(o.y)})};
    const release=()=>{
      if(!t0||!t0.own||t0.done){t0=null;return}const a=t0.pts[0],b=t0.pts[t0.pts.length-1],v=(b[1]-a[1])/Math.max(16,b[0]-a[0]);
      const go=v<-.35?t0.i+1:v>.35?t0.i-1:t0.i;t0=null;glideTo(go);   // a quick flick moves one; a small nudge clicks back
    };
    addEventListener('touchend',release,{passive:true});addEventListener('touchcancel',release,{passive:true});
  }

  /* screenshot/QA hook: ?shot=1200 shifts the page up by 1200px with everything
     revealed and every lazy image eagerly loaded (headless Chrome can't screenshot
     a scrolled page, and lazy images below the fold never fire otherwise). */
  const shot=location.search.match(/shot=(\\d+)/);
  if(shot){
    document.body.classList.add('settled');
    document.querySelectorAll('.fade').forEach(el=>el.classList.add('visible'));
    document.querySelectorAll('img[loading=lazy]').forEach(i=>i.loading='eager');
    document.querySelectorAll('video[data-src]').forEach(v=>{if(!v.src)v.src=v.dataset.src});
    document.body.style.marginTop=(-shot[1])+'px';
  }

  /* ================= cursor =================
     A small solid dot that follows with a touch of lag. On a case-study card it flips
     three times, then rolls out into a pill reading "I'm curious"; clicking rolls
     it back up and turns the page. Pointer-only — on touch, coarse pointers or reduced
     motion it never arms and the real cursor is left alone. */
  const dc=document.getElementById('dc');
  if(dc&&finePointer.matches&&!rmActive()){
    document.body.classList.add('dc-on');
    let tx=innerWidth/2, ty=innerHeight/2, x=tx, y=ty, seen=false, raf=0;
    /* her 2026-12-02 "the mouse disappears when ... right clicks to like vote ... comes": the dot sat at z 9999, UNDER the review switches
       (z 2147483100) and the vote bubble / tip / mic (2147483647) while the page hides the real pointer, so over them there was no mouse at
       all. The dot now rides above every switch; over the review tool's own bubble and buttons (a shadow-root host) the real arrow shows
       and the dot steps aside, so there is always exactly one pointer */
    dc.style.zIndex='2147483647';
    addEventListener('pointermove',e=>{
      const ui=e.target&&e.target.shadowRoot&&e.target.parentNode===document.body;dc.classList.toggle('on-ui',!!ui);
      tx=e.clientX;ty=e.clientY;
      if(!seen){seen=true;x=tx;y=ty;dc.classList.add('live');if(!raf)raf=requestAnimationFrame(tick);setTimeout(()=>dc.classList.add('opened'),180)}   // case studies: the dot opens into the ring (.cur-open)
    },{passive:true});
    /* a little lag, not a lot — enough to feel physical, not enough to feel laggy */
    function tick(){
      x+=(tx-x)*0.24; y+=(ty-y)*0.24;
      dc.style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px)';
      raf=requestAnimationFrame(tick);
    }
    addEventListener('pointerleave',()=>dc.classList.remove('live'));
    addEventListener('pointerenter',()=>{if(seen)dc.classList.add('live')});
    /* keyboard users get their cursor back the moment they tab */
    addEventListener('keydown',e=>{if(e.key==='Tab'){document.body.classList.remove('dc-on');dc.classList.remove('live')}},{once:true});

    let turnTimer=0;
    const TURN_MS=500;                                   // must match the dcTurn keyframe
    const dcSpan=dc.querySelector('.dc-body span');
    /* one pill, many labels: an element's data-curious value is the words it rolls out
       (empty attr = the default "I'm curious" — the case cards; the design-system brush
       says "View design system"). The label is set and MEASURED before the turn starts —
       the pill animates width, so the target must be a fixed px, and measuring while the
       spin foreshortens the disc would read a false width. */
    function curious(on,label){
      clearTimeout(turnTimer);
      if(on){
        dcSpan.textContent=label||"I'm curious";
        /* +32 restores the air the hand-fitted 140px gave "I'm curious" beyond its
           measured 107px — every label breathes the same, whatever its length */
        dc.style.setProperty('--dc-pill-w',(Math.ceil(dcSpan.getBoundingClientRect().width)+32)+'px');
        dc.classList.add('turning');
        /* the pill only rolls out once the three turns have finished, so it reads as
           one gesture rather than two things happening at once */
        turnTimer=setTimeout(()=>{dc.classList.remove('turning');dc.classList.add('pill')},TURN_MS);
      }else{
        dc.classList.remove('turning','pill');
      }
    }
    addEventListener('mk-wh',e=>{const c=e.detail;c?curious(true,c.dataset.curious):curious(false)});
    document.querySelectorAll('[data-curious]').forEach(card=>{
      /* deck cards: the pill only on the centred demo, and the deck's own code owns the click (drag, peeks) */
      if(card.classList.contains('scard')){
        card.addEventListener('pointerenter',()=>{if(card.getAttribute('aria-current')==='true')curious(true,card.dataset.curious)});
        card.addEventListener('pointerleave',()=>curious(false));
        card.addEventListener('pointerdown',()=>curious(false));
        return;
      }
      /* a list project's pill is part of the ONE hover state (mk-wh, see .wh-on): it opens and closes with the wash and
         the dim, never on its own; other [data-curious] links and touch keep plain enter/leave */
      const inList=card.classList.contains('wproject')&&finePointer.matches;
      if(!inList){card.addEventListener('pointerenter',()=>curious(true,card.dataset.curious));card.addEventListener('pointerleave',()=>curious(false))}
      card.addEventListener('click',e=>{
        if(e.metaKey||e.ctrlKey||e.shiftKey||e.button!==0)return;   // let people open in a new tab
        if(card.target==='_blank'){curious(false);return}           // new-tab links keep their default
        e.preventDefault();
        curious(false);
        dc.classList.add('go');
        const go=()=>{location.href=card.href};
        dc.addEventListener('animationend',go,{once:true});
        setTimeout(go,420);                                        // never strand them
      });
    });
  }

  /* scroll reveal */
  const fades=[...document.querySelectorAll('.fade')];
  if(rmActive()){fades.forEach(el=>el.classList.add('visible'))}
  else{
    const io=new IntersectionObserver(es=>{es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');io.unobserve(e.target)}})},{threshold:.08});
    fades.forEach(el=>{const r=el.getBoundingClientRect();if(r.top<innerHeight*.95)el.classList.add('visible');else io.observe(el)});
    setTimeout(()=>fades.forEach(el=>el.classList.add('visible')),3000);
  }

  /* lazy video: hover-to-play on desktop, in-view autoplay on touch; src attached on first need.
     2026-08-20, "videos on mobile aren't autoplaying": two real causes, both fixed here —
     1. the old play test was intersectionRatio>=.5, which a box TALLER than the phone's
        viewport can never reach (the ratio is visible/total). "Half visible" is now judged
        against whichever is shorter, the box or the viewport.
     2. a fast scroll could land a stale pause AFTER the entering play() resolved and the
        video stayed dark — the disciplines panels got this guard on 2026-08-19, these boxes
        never did. Same cure: track inView, and replay any pause that arrives while visible
        (unless the viewer pressed the pause button — their pause is not stale). */
  /* iOS can refuse a programmatic play() outright — Low Power Mode and Settings >
     Accessibility "Auto-Play Video Previews" off both make play() reject even for a
     muted playsinline video, so every observer above fires and nothing moves
     (2026-08-26: "the gifs aren't automatically playing when i scroll past them", from
     a phone whose status bar showed the Low Power battery). The one thing that lifts
     the ban is a user gesture, and scrolling IS one: every touchend re-tries whichever
     clips are on screen and not deliberately paused, from inside the gesture Safari
     honours. One closure per clip, registered by both the boxes below and the
     disciplines panels. */
  const gestureRetries=[];
  /* (2026-11-25, her "my clip did not autoplay on my phone"): the retry listens in the CAPTURE phase on touchend AND click, so a tap on
     anything (the girl, the pot, a panel, even a control that stops the event) is the gesture that starts a refused clip */
  ['touchend','click'].forEach(t=>addEventListener(t,()=>{gestureRetries.forEach(f=>f())},{passive:true,capture:true}));
  /* LOW POWER OFF = PLAY (her 2026-11-30: "the only thing that stops the autoplay is low power mode. Once I turn off low power mode, then
     autoplay the video ... the page doesn't, like, the thing still has a play button on it"): iOS sends no event when Low Power Mode goes
     off, so every 2s, and the moment the page is back in front, each on-screen clip that should be moving quietly tries again; no tap, no reload */
  const lpmWake=()=>{if(!document.hidden)gestureRetries.forEach(f=>f())};
  setInterval(lpmWake,2000);document.addEventListener('visibilitychange',lpmWake);addEventListener('pageshow',lpmWake);
  document.querySelectorAll('[data-video]').forEach(box=>{
    const vid=box.querySelector('video');if(!vid)return;
    const btn=box.querySelector('.play-btn');
    const hoverZone=box.closest('.wproject')||box;
    /* ONLY THE PROJECT IN FOCUS MOVES (her 2026-10-29: "It's distracting when the projects that's in the peripherals
       in my website are moving when they aren't the one I'm looking at on the screen"): a clip in a project card
       plays only while its card is the one in focus (the deck's centred card, or the list card nearest the middle
       of the screen); neighbours peeking in at the edges hold still on their poster frame */
    const card=box.closest('.scard,.wproject');
    const focused=()=>!card||(card.classList.contains('scard')?card.getAttribute('aria-current')==='true':card.classList.contains('focus'));
    let inView=false,userPaused=false,onScreen=false;
    if(card)addEventListener('mk-focus',()=>{if(rmActive()||!onScreen)return;const was=inView;inView=focused();if(inView&&!userPaused){if(!was)play(true)}else pause()});
    function arm(){if(!vid.src&&vid.dataset.src){vid.preload='auto';vid.src=vid.dataset.src;vid.load()}}
    /* fetch AHEAD of arrival (2026-08-26, "the gifs still aren't playing as I scroll"):
       preload=none + src-on-half-visible meant the mp4's first byte wasn't requested
       until the clip was already on screen, so a phone showed the frozen poster for the
       whole scroll-past — instant on localhost, seconds on cellular. Start the download
       while the clip is still ~1.5 viewports away; by the time it arrives it can play
       its first frame immediately. preload flips to auto inside arm() because load()
       under preload=none fetches nothing at all. */
    /* …but only once the page itself has loaded (2026-10-27 loadability: on slow 3G a 5.5MB clip fetched ahead was competing
       with the first screen and the loader that waits for it); a clip actually on screen still starts at once via play() */
    const afterLoad=f=>document.readyState==='complete'?f():addEventListener('load',f,{once:true});
    new IntersectionObserver((es,io)=>{es.forEach(e=>{if(e.isIntersecting){afterLoad(arm);io.disconnect()}})},
      {rootMargin:'150% 0px 150% 0px'}).observe(box);
    /* THE COVER FIRST (her 2026-11-22: "I want moments where I can see the cover before the moments start"): a clip that
       comes (back) into focus restarts from its beginning and holds on its cover (the poster under the video) for COVER_HOLD
       before the video fades in; hover clips restart from the top with no hold, since they already rest on the cover */
    const COVER_HOLD=1000;let fresh=true,holdT=0;
    function play(hold){arm();
      if(fresh){fresh=false;try{vid.currentTime=0}catch(e){}
        if(hold){clearTimeout(holdT);holdT=setTimeout(()=>{if(inView&&!userPaused&&!rmActive())start()},COVER_HOLD);return}}
      start()}
    function start(){vid.play().then(()=>box.classList.add('playing')).catch(()=>{
      /* play() can lose the race with its own metadata on iOS (preload=none + src just
         attached): if the data wasn't there yet, try once more when it is */
      if(vid.readyState<2)vid.addEventListener('loadeddata',()=>{if(inView&&!userPaused&&!rmActive())start()},{once:true});   // only when the data really wasn't there (the 2s Low Power retry would pile these up)
    })}
    function pause(){clearTimeout(holdT);vid.pause();box.classList.remove('playing');fresh=true}
    vid.addEventListener('pause',()=>{if(inView&&!userPaused&&!rmActive()&&!box.classList.contains('playing'))return;if(inView&&!userPaused&&!rmActive())start()});
    gestureRetries.push(()=>{if(inView&&!userPaused&&vid.paused&&!rmActive())play()});
    if(btn){btn.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();
      if(box.classList.contains('playing')){userPaused=true;pause();btn.innerHTML=${JSON.stringify(PLAY_IC)}}
      else{userPaused=false;play();btn.innerHTML=${JSON.stringify(PAUSE_IC)}}})}
    const seen=e=>e.isIntersecting&&
      e.intersectionRect.height>=Math.min(e.boundingClientRect.height||1,innerHeight)*.5;
    /* data-autoplay = behave like a GIF: run whenever it is on screen, on any device */
    if(box.hasAttribute('data-autoplay')){
      new IntersectionObserver(es=>{es.forEach(e=>{onScreen=e.isIntersecting;inView=onScreen&&focused();
        if(rmActive())return;inView?(box.classList.contains('playing')||play(true)):pause()})},{threshold:.15}).observe(box);
      return;
    }
    if(finePointer.matches){
      hoverZone.addEventListener('mouseenter',()=>{if(!rmActive()){inView=true;play()}});
      hoverZone.addEventListener('mouseleave',()=>{inView=false;if(!rmActive())pause()});
    }else{
      new IntersectionObserver(es=>{es.forEach(e=>{if(rmActive())return;
        onScreen=seen(e);if(onScreen&&focused()){if(!inView){inView=true;if(!userPaused)play(true)}}else{inView=false;pause()}})},
        {threshold:[0,.25,.5,.75,1]}).observe(box);
    }
    new IntersectionObserver(es=>{es.forEach(e=>{if(!e.isIntersecting){onScreen=inView=false;pause()}})},{threshold:0}).observe(box);
  });

  /* disciplines panels */
  const panels=[...document.querySelectorAll('#panels .panel')];
  if(panels.length){
    /* THE GALLERY (her 2026-11-22: "if they click on the architecture and service design, is there a way to scroll through picture
       aesthetically?"): clicking the OPEN panel (a second tap on phones) opens every project big, in one native sideways scroll with
       snap, starting at that one. No arrow buttons (her no-UI-arrows rule), no scroll-jacking; only the centred film plays. */
    const dg=document.getElementById('dg');
    if(dg&&dg.showModal){
      const strip=dg.querySelector('.dg-strip'),slides=[...dg.querySelectorAll('.dg-slide')],num=dg.querySelector('.dg-n');
      let pushed=false,cur=0;
      const play=()=>slides.forEach((sl,i)=>{const v=sl.querySelector('video');if(!v)return;if(i===cur){if(!v.src)v.src=v.dataset.src;const pr=v.play();pr&&pr.catch&&pr.catch(()=>{})}else v.pause()});
      const mark=()=>{if(mode()!=='strip')return;const c=strip.scrollLeft+strip.clientWidth/2;let best=0,d=1e9;slides.forEach((sl,i)=>{const m=sl.offsetLeft+sl.offsetWidth/2,dd=Math.abs(m-c);if(dd<d){d=dd;best=i}});
        if(best!==cur||!num.textContent)setCur(best)};
      /* three ways to sift (her 2026-11-22: "i just want a creative an aesthetic way to sift through them"), on the review switch:
         strip = the sideways scroll · prints = a pile of prints, the top one flicks away · film = one big picture over a thumbnail filmstrip */
      document.documentElement.dataset.gal='prints';document.documentElement.dataset.desk='blur';   // her pick 2026-11-23: "just do something like blurred ... basic" (not the clay desk, not the soap film)
      const mode=()=>document.documentElement.dataset.gal||'prints';   // her pick 2026-11-22: "gallery b" (prints on the clay desk)
      /* CROPPED TO FIT (her 2026-11-22: "some pictures can be cropped to fit like the boat house one"): a print is 4:3, 3:4 or square. A picture
         that keeps 80% or more of itself in that shape fills it; the wide drawings stay whole; boat-house-01 by her name, at its building */
      const FIT=${JSON.stringify(GAL_FIT)};slides.forEach(sl=>{const im=sl.querySelector('img');if(!im)return;const tag=()=>{const w=im.naturalWidth,h=im.naturalHeight;if(!w)return;const r=w/h,
        ar=r>1.15?4/3:r<.87?3/4:1,keep=Math.min(r,ar)/Math.max(r,ar),k=im.dataset.pic||(im.getAttribute('src')||'').split('/').pop().split('.')[0];
        if(keep>=.8||FIT[k]){im.classList.add('dg-fit');im.style.setProperty('--ar',ar);if(FIT[k])im.style.objectPosition=FIT[k]}};im.complete?tag():im.addEventListener('load',tag,{once:true})});
      const thumbs=dg.querySelector('.dg-thumbs');
      if(thumbs&&!thumbs.childElementCount)slides.forEach((sl,i)=>{const m=sl.querySelector('img,video'),t=document.createElement('button');t.type='button';t.className='dg-th';
        t.setAttribute('aria-label',sl.dataset.name+' '+sl.dataset.k+' of '+sl.dataset.of);const im=document.createElement('img');im.alt='';im.loading='lazy';im.src=m.tagName==='VIDEO'?m.poster:m.dataset.thumb||m.getAttribute('src');t.appendChild(im);
        t.addEventListener('click',e=>{e.stopPropagation();go(i,true)});thumbs.appendChild(t)});
      const cap=dg.querySelector('.dg-cap');let capFor=null;
      /* ONE caption per project (her 2026-11-22: "i dont want a new caption with every photo"): it changes only when the project does */
      const setCap=sl=>{if(!cap||capFor===sl.dataset.i)return;capFor=sl.dataset.i;const f=sl.querySelector('figcaption');cap.classList.remove('in');
        requestAnimationFrame(()=>{cap.innerHTML=f?f.innerHTML:'';dg.style.setProperty('--capb',cap.offsetHeight+'px');requestAnimationFrame(()=>cap.classList.add('in'))})};   // --capb: the caption's real height, so on a phone the pile shrinks to sit above it instead of under it
      const pic=(im,t)=>{if(im.dataset.t===String(t))return;im.dataset.t=t;
        if(!t){im.removeAttribute('srcset');im.removeAttribute('sizes');im.src=im.dataset.ph;return}   // let go: the empty stand-in, same shape
        im.sizes=t===2?im.dataset.sizes:im.dataset.peek;im.srcset=im.dataset.srcset;if(t===2&&im.decode)im.decode().catch(()=>{})};
      /* ZOOM INTO A PRINT (her 2026-11-25: "I want you to be able to zoom into those photos. So maybe it doesn't need to be perfect, but it
         needs to be big enough that I can zoom into the details"): on the top print, pinch or double-tap (phones), double-click, a trackpad
         pinch or ctrl+scroll (laptops). Zoomed, that ONE print swaps to its full original (2400px) so details are sharp, and a drag or a
         swipe pans it instead of flipping; double-tap, pinching back out, the zoom-out tile (her Driftwood icon) or paging away returns
         it to its sized copy, so memory holds at most one extra full picture. Up to 4x. */
      const Z={im:null,s:1,x:0,y:0,full:null};let zg=0,lastTap=0,tapT=0;
      const zb=document.createElement('button');zb.type='button';zb.className='dg-x dg-zout';zb.setAttribute('aria-label','Zoom out');
      zb.innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><g transform="translate(.64 .64)"><circle cx="8.5" cy="8.5" r="5.75"/><path d="M12.75 12.75L17 17M6 8.5h5"/></g></svg>';dg.appendChild(zb);
      const topImg=()=>{const sl=slides[cur],im=sl&&sl.querySelector('img');return im&&im.dataset.ph&&mode()==='prints'?im:null};
      const zPaint=()=>{const im=Z.im,w=im.offsetWidth,h=im.offsetHeight;Z.x=Math.min(0,Math.max(w*(1-Z.s),Z.x));Z.y=Math.min(0,Math.max(h*(1-Z.s),Z.y));
        im.style.transform='translate('+Z.x+'px,'+Z.y+'px) scale('+Z.s+')'};
      const unzoom=()=>{const im=Z.im;if(!im)return;clearTimeout(tapT);Z.im=Z.full=null;Z.s=1;Z.x=Z.y=0;dg.classList.remove('zoomed');im.closest('.dg-slide').classList.remove('zoom');
        im.style.transition='transform .35s cubic-bezier(.2,.7,.2,1)';im.style.transform='';setTimeout(()=>{if(Z.im!==im){im.style.transition='';im.style.transformOrigin=''}},400);
        if(!im.getAttribute('srcset')){delete im.dataset.t;pic(im,2);im.src=im.dataset.ph}};   // back to the sized copy; the original is let go
      const zoomTo=(im,s,cx,cy)=>{if(!Z.im){if(!im||s<=1.01)return;Z.im=im;Z.s=1;Z.x=Z.y=0;im.style.transformOrigin='0 0';im.style.transition='none';dg.classList.add('zoomed');im.closest('.dg-slide').classList.add('zoom');
          const f=new Image(),src=im.dataset.srcset.split(', ').pop().split(' ')[0];Z.full=f;f.src=src;
          (f.decode?f.decode():Promise.resolve()).then(()=>{if(Z.full!==f)return;im.removeAttribute('srcset');im.removeAttribute('sizes');im.src=src}).catch(()=>{})}
        s=Math.max(1,Math.min(4,s));const r=Z.im.getBoundingClientRect(),bx=r.left-Z.x,by=r.top-Z.y,lx=(cx-bx-Z.x)/Z.s,ly=(cy-by-Z.y)/Z.s;
        Z.s=s;Z.x=cx-bx-lx*s;Z.y=cy-by-ly*s;if(s<=1.01)unzoom();else zPaint()};
      zb.addEventListener('click',e=>{e.stopPropagation();unzoom()});
      /* fingers and the mouse: two pointers pinch, one pans while zoomed (the swipe handlers below stand down while zg is fresh) */
      const pts=new Map();let pinch=null,pan=null;
      const mid=()=>{const [a,b]=[...pts.values()];return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)||1}};
      strip.addEventListener('pointerdown',e=>{pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
        if(pts.size===2&&(Z.im||topImg())){const m=mid();pinch={d:m.d,s:Z.s};pan=null}else if(pts.size===1&&Z.im)pan={x:e.clientX,y:e.clientY,ox:Z.x,oy:Z.y}});
      strip.addEventListener('pointermove',e=>{if(!pts.has(e.pointerId))return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
        if(pinch&&pts.size===2){const m=mid();zg=performance.now();zoomTo(Z.im||topImg(),pinch.s*m.d/pinch.d,m.x,m.y)}
        else if(pan&&Z.im){const dx=e.clientX-pan.x,dy=e.clientY-pan.y;if(Math.abs(dx)+Math.abs(dy)>4)zg=performance.now();Z.x=pan.ox+dx;Z.y=pan.oy+dy;zPaint()}});
      const lift=e=>{pts.delete(e.pointerId);if(pts.size<2)pinch=null;if(pts.size===1&&Z.im){const p=[...pts.values()][0];pan={x:p.x,y:p.y,ox:Z.x,oy:Z.y}}if(!pts.size)pan=null};
      strip.addEventListener('pointerup',lift);strip.addEventListener('pointercancel',lift);
      /* Safari's own pinch events (a Mac trackpad; on iPhones the pointers above already pinch, so these only stop the page zooming) */
      let gs=1;dg.addEventListener('gesturestart',e=>{e.preventDefault();gs=Z.s});
      dg.addEventListener('gesturechange',e=>{e.preventDefault();if(pts.size)return;zg=performance.now();zoomTo(Z.im||topImg(),gs*e.scale,e.clientX||innerWidth/2,e.clientY||innerHeight/2)});
      /* a tap on the top print flips it a beat later, unless a second tap makes it a double-tap (zoom in at that spot / back out) */
      const tapTop=e=>{const im=topImg();if(!im){if(!Z.im)flip(1);return}const now=performance.now();
        if(now-lastTap<300){clearTimeout(tapT);lastTap=0;Z.im?unzoom():zoomTo(im,2.5,e.clientX,e.clientY);return}
        lastTap=now;clearTimeout(tapT);if(!Z.im)tapT=setTimeout(()=>{lastTap=0;flip(1)},300)};
      const setCur=i=>{if(Z.im)unzoom();cur=i;const sl=slides[cur];num.textContent=sl.dataset.name+' · '+sl.dataset.k+' / '+sl.dataset.of;setCap(sl);
        /* PILES (her 2026-11-22: "when you're done, the next pile should come to the side … it shouldn't automatically go to the next
           picture"): the current project is the pile in the middle; the next project's pile waits at the right, the previous at the left */
        const P=+sl.dataset.i,projs=[...new Set(slides.map(x=>+x.dataset.i))],pi=projs.indexOf(P),nextP=projs[pi+1],prevP=projs[pi-1];
        /* PILE CHANGES that read as one move (her 2026-11-22: "the pile swiping is still weird"): the left pile is stacked from the END
           (the print you were on slides over and stays on top; going back lands on it), the right pile from the start; a print that is
           out of sight when it changes place jumps there unseen and only fades in (it used to fly back down from off the desk) */
        const hid=slides.map(x=>x.dataset.d==='far'||x.dataset.d==='gone'||x.dataset.pile==='off'||!x.dataset.d);
        /* ONE PILE OUT, THEN THE NEXT IN (her 2026-11-23: "it should be empty in between ... one pile comes in, the next pile moves out ...
           you can watch it move out"): on a pile change the arriving prints wait until the leaving ones have cleared the middle */
        const changed=dg._lastP!==undefined&&dg._lastP!==P;dg._lastP=P;
        /* a pile REMEMBERS its print: the one you were on stays on top of its side pile, and coming back lands on it (on phones a
           sideways swipe from 3/9 used to come back on 9/9: the print you left vanished and the last one sat on top) */
        const seen=dg._seen||(dg._seen={});seen[P]=+sl.dataset.k;
        /* both piles move together (her 2026-11-23: "they should just both be moving at the same time"); only unseen prints wait for the landing */
        slides.forEach((x,j)=>{x.classList.toggle('on',j===cur);const xp=+x.dataset.i,of=+x.dataset.of,top=seen[xp]||(xp===prevP?of:1),k=xp===prevP?(top-+x.dataset.k+of)%of:(+x.dataset.k-top+of)%of;let d;
          if(xp===P){d=(+x.dataset.k-+sl.dataset.k+ +x.dataset.of)%+x.dataset.of;d=d>3?'far':String(d);x.dataset.pile='cur'}   // a LOOP: the pile goes round (her: "it needs to feel like things are moving circularly")
          else if(xp===nextP){d=k>2?'far':String(k);x.dataset.pile='next'}else if(xp===prevP){d=k>2?'far':String(k);x.dataset.pile='prev'}else{d='far';x.dataset.pile='off'}
          const was=x.dataset.pile+x.dataset.d;x.dataset.d=d;x.style.setProperty('--tilt',((j*37)%7-3)*.9+'deg');
          if(hid[j]&&was!==x.dataset.pile+d&&!rmActive()){x.style.transition=changed?'opacity .3s cubic-bezier(.2,.7,.2,1) .5s':'opacity .45s cubic-bezier(.2,.7,.2,1)';   /* on a pile change an unseen print appears only once its pile has landed (her 2026-11-23: "there is already a photo there before the photo pile reaches there") */if(changed)setTimeout(()=>{x.style.transition=''},900);else requestAnimationFrame(()=>requestAnimationFrame(()=>{x.style.transition=''}))}});
        /* SMOOTH FLIPS (her 2026-11-22: "the pictures dont switch smoothly"): every print the next flip or side-swipe brings is fetched
           and DECODED ahead, so no picture is decoded mid-animation.
           MEMORY (2026-11-25, her LinkedIn reload): only prints that can be seen hold a picture, at the size they show. Full size (2): the
           top print, the two a flip brings (the next under it, the last that swings back round) and each side pile's top. Small (1): the
           rest you can see, under the piles. Every other print lets its picture go (0), so memory stays flat however far she pages */
        slides.forEach(x=>{const im=x.querySelector('img');if(!im||!im.dataset.ph)return;const d=x.dataset.d,of=+x.dataset.of,cp=x.dataset.pile==='cur';
          pic(im,mode()!=='prints'||d==='0'||(cp&&d==='1')||(cp&&(+x.dataset.k-+sl.dataset.k+of)%of===of-1)?2:d==='far'||x.dataset.pile==='off'?0:1)});
        dg.classList.toggle('at-end',projs.length&&slides.filter(x=>+x.dataset.i===P).pop()===sl);
        if(thumbs){[...thumbs.children].forEach((t,j)=>t.classList.toggle('on',j===cur));const t=thumbs.children[cur];t&&t.scrollIntoView({block:'nearest',inline:'center',behavior:rmActive()?'auto':'smooth'})}
        clearTimeout(dg._pl);dg._pl=setTimeout(play,mode()==='prints'&&!rmActive()?650:0)};
      const pileOf=i=>slides.filter(x=>x.dataset.i===slides[i].dataset.i),firstOf=pid=>slides.findIndex(x=>+x.dataset.i===pid);
      const bounce=()=>{const t=slides[cur];if(!t||rmActive())return;t.classList.remove('bounce');void t.offsetWidth;t.classList.add('bounce')};
      /* a flip or pile change that lands between open() and its first frame found no current print (cur is -1 until then) and threw in
         pileOf (2026-11-25, seen 3x paging on a phone check): wait for the print instead */
      const flip=dir=>{if(!slides[cur])return;const pile=pileOf(cur),k=pile.indexOf(slides[cur]);if(pile.length<2){bounce();return}const n=(k+dir+pile.length)%pile.length,
        mv=dir>0?slides[cur]:pile[n];if(!rmActive()){mv.classList.remove('cyc','cyc-back');void mv.offsetWidth;mv.classList.add(dir>0?'cyc':'cyc-back');
        mv.addEventListener('animationend',()=>mv.classList.remove('cyc','cyc-back'),{once:true})}setCur(slides.indexOf(pile[n]))};   // up: the top print swings round and under; down: the bottom one swings back on top   // one print, never into the next project
      const pile=dir=>{if(!slides[cur])return;const projs=[...new Set(slides.map(x=>+x.dataset.i))],pi=projs.indexOf(+slides[cur].dataset.i),np=projs[pi+dir];if(np===undefined){bounce();return}
        let t=firstOf(np);const k=(dg._seen||{})[np];if(k)t+=k-1;else if(dir<0)while(slides[t+1]&&+slides[t+1].dataset.i===np)t++;setCur(t)};   // back = the print you left on top
      const go=(i,smooth)=>{i=(i+slides.length)%slides.length;if(mode()!=='strip'){setCur(i);return}const sl=slides[i];strip.scrollTo({left:sl.offsetLeft-(strip.clientWidth-sl.offsetWidth)/2,behavior:smooth&&!rmActive()?'smooth':'auto'})};
      /* swipe on the pile / the big picture: a horizontal flick of 40px moves one */
      /* SWIPE UP to flip (her 2026-11-22: "i want to swipe up to flip through the pictures"): on the prints, a flick up (or a scroll
         up the wheel/trackpad) sends the top print off the desk; down brings the last one back. One gesture, one print (her rule);
         sideways flicks still work. The filmstrip keeps sideways. */
      let sx=null,sy=null;strip.addEventListener('pointerdown',e=>{if(mode()!=='strip'){sx=e.clientX;sy=e.clientY;try{strip.setPointerCapture(e.pointerId)}catch(_){}}});strip.addEventListener('pointercancel',()=>{sx=sy=null});
      strip.addEventListener('pointerup',e=>{if(sx===null)return;const dx=e.clientX-sx,dy=e.clientY-sy;sx=sy=null;if(Z.im||performance.now()-zg<350)return;   // zoomed: a drag pans
        const up=mode()==='prints'&&Math.abs(dy)>40&&Math.abs(dy)>Math.abs(dx);
        if(up||Math.abs(dx)>40){strip.dataset.swiped='1';if(mode()==='prints'){up?flip(dy<0?1:-1):pile(dx<0?1:-1)}else go(cur+(dx<0?1:-1),true);setTimeout(()=>delete strip.dataset.swiped,0)}});
      dg.addEventListener('touchmove',e=>{if(mode()==='prints')e.preventDefault()},{passive:false});   // the pile owns the vertical gesture; the whole gallery, so a drag that starts on the counter or the ✕ can't pull the page behind it
      /* ONE FLICK, ONE PRINT (her 2026-11-22: "when i flick up it should go one picture at a time"): after a print flips, the flick's
         momentum is ignored until it dies (a 180ms quiet gap) or a NEW flick begins (the deltas rise again); quick separate flicks still stack */
      /* her 2026-11-22 again: "when i swipe i cant move one picture at a time everytim": the momentum tail used to re-arm on its own
         jitter. Now a print, once flipped, holds until the gesture goes quiet (220ms) or, after the flip has landed (550ms), a NEW swipe
         clearly starts (deltas climb to 3× the tail's low point) */
      let wLock=false,wAcc=0,wT=0,wMin=1e9,wAt=0,wSideAcc=0;strip.addEventListener('wheel',e=>{if(mode()!=='prints')return;e.preventDefault();
        if(e.ctrlKey){zg=performance.now();zoomTo(Z.im||topImg(),Z.s*Math.exp(-e.deltaY/100),e.clientX,e.clientY);return}   // a trackpad pinch (Chrome) or ctrl+scroll zooms
        if(Z.im){zg=performance.now();Z.x-=e.deltaX;Z.y-=e.deltaY;zPaint();return}   // zoomed: scrolling pans
        const now=performance.now(),a=Math.max(Math.abs(e.deltaY),Math.abs(e.deltaX)),b=Math.abs(e.deltaX);
        if(now-wT>220){wLock=false;wAcc=0;wSideAcc=0}else if(wLock){wMin=Math.min(wMin,a);if(now-wAt>550&&a>wMin*3&&a>25){wLock=false;wAcc=0;wSideAcc=0}}wT=now;if(wLock)return;
        const lock=()=>{wLock=true;wAt=now;wMin=a};
        if(b>Math.abs(e.deltaY)){wSideAcc+=e.deltaX;if(Math.abs(wSideAcc)>60){lock();wSideAcc=0;pile(e.deltaX>0?1:-1)}return}
        wAcc+=e.deltaY;if(Math.abs(wAcc)<24)return;lock();flip(wAcc>0?1:-1);wAcc=0},{passive:false});
      const dcEl=document.getElementById('dc'),dcHome=dcEl&&dcEl.parentNode;
      const open=i=>{cur=-1;capFor=null;num.textContent='';dg._seen={};dg.showModal();if(dcEl)dg.appendChild(dcEl);{const rv=document.querySelector('.rv-sws');if(rv)dg.appendChild(rv)}   /* local review switch rides along, so GALLERY A/B/C can be seen while the gallery is open (her 2026-11-22: "i didnt see anything change") */   /* her cursor goes WITH the gallery (2026-11-22: "the cursor disappears when i click on the pictures") */document.documentElement.classList.add('dg-on');requestAnimationFrame(()=>{if(mode()==='strip'){go(i,false);mark()}else setCur(i);strip.focus({preventScroll:true})});
        if(!pushed){history.pushState({dg:1},'');pushed=true}};
      const close=()=>{unzoom();slides.forEach(sl=>{const v=sl.querySelector('video');v&&v.pause();const im=sl.querySelector('img');im&&im.dataset.ph&&pic(im,0)});if(dcEl&&dcHome)dcHome.appendChild(dcEl);{const rv=dg.querySelector('.rv-sws');if(rv)document.body.appendChild(rv)}dg.close();document.documentElement.classList.remove('dg-on')};
      strip.addEventListener('scroll',()=>requestAnimationFrame(mark),{passive:true});
      document.addEventListener('mk-gal',()=>{if(!dg.open)return;const i=Math.max(cur,0);cur=-1;capFor=null;strip.scrollLeft=0;requestAnimationFrame(()=>{if(mode()==='strip'){go(i,false);mark()}else setCur(i)})});   // re-lay the open gallery when the review switch changes
      slides.forEach((sl,i)=>sl.addEventListener('click',e=>{if(strip.dataset.swiped||performance.now()-zg<350)return;
        if(mode()==='prints'){if(sl.dataset.pile==='next')pile(1);else if(sl.dataset.pile==='prev')pile(-1);else if(i===cur)tapTop(e);return}
        go(i!==cur?i:cur+1,true)}));   // the picture you're on → the next one
      dg.querySelector('.dg-x').addEventListener('click',()=>pushed?history.back():close());
      dg.addEventListener('cancel',e=>{e.preventDefault();pushed?history.back():close()});
      addEventListener('popstate',()=>{if(dg.open){pushed=false;close()}});
      dg.addEventListener('keydown',e=>{const pr=mode()==='prints';
        if(e.key==='ArrowRight'){e.preventDefault();pr?pile(1):go(cur+1,true)}if(e.key==='ArrowLeft'){e.preventDefault();pr?pile(-1):go(cur-1,true)}
        if(pr&&(e.key==='ArrowUp'||e.key==='ArrowDown')){e.preventDefault();flip(e.key==='ArrowUp'?1:-1)}});
      const first=i=>slides.findIndex(sl=>+sl.dataset.i===i);
      panels.forEach((p,i)=>p.addEventListener('click',()=>{if(p.dataset.wasOpen==='1')open(first(i))}));
      panels.forEach(p=>p.addEventListener('pointerdown',()=>{p.dataset.wasOpen=p.classList.contains('active')?'1':'0'}));
      panels.forEach((p,i)=>p.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&p.classList.contains('active')){setTimeout(()=>open(first(i)),0)}}));
    }
    function activate(target){panels.forEach(p=>{const on=p===target;p.classList.toggle('active',on);p.setAttribute('aria-selected',String(on))})}
    /* the open panel's final width, so its copy is set once at that width (see .panel-content): flex-grow 8 against
       1 for each closed panel, after the gaps and each panel's 1px border */
    const row=panels[0].parentElement;
    new ResizeObserver(()=>{const gap=parseFloat(getComputedStyle(row).columnGap)||0,n=panels.length;
      row.style.setProperty('--open-w',((row.clientWidth-gap*(n-1)-2*n)*8/(8+n-1))+'px')}).observe(row);
    panels.forEach(p=>{
      p.addEventListener('click',()=>activate(p));
      p.addEventListener('mouseenter',()=>{if(finePointer.matches)activate(p)});
      p.addEventListener('keydown',e=>{
        if(e.key==='Enter'||e.key===' '){e.preventDefault();activate(p)}
        if(e.key==='ArrowRight'||e.key==='ArrowDown'){e.preventDefault();const n=panels[(panels.indexOf(p)+1)%panels.length];n.focus();activate(n)}
        if(e.key==='ArrowLeft'||e.key==='ArrowUp'){e.preventDefault();const n=panels[(panels.indexOf(p)-1+panels.length)%panels.length];n.focus();activate(n)}
      });
    });
    /* press-and-hold peek (touch, 2026-08-19 her ask): holding a panel ~350ms lifts the
       text and the scrim so the photo reads clean; releasing puts them back. The release
       of a hold must NOT count as the activating tap — the capture-phase click handler
       swallows exactly that one click. A finger that wanders >10px is scrolling, not
       holding, and cancels the peek so the page never fights the scroll gesture. */
    panels.forEach(p=>{
      let t=0,sx=0,sy=0,held=false;
      const clr=()=>{if(t){clearTimeout(t);t=0}};
      p.addEventListener('touchstart',e=>{held=false;const c=e.touches[0];sx=c.clientX;sy=c.clientY;
        clr();t=setTimeout(()=>{held=true;p.classList.add('peek')},350)},{passive:true});
      p.addEventListener('touchmove',e=>{const c=e.touches[0];
        if(Math.hypot(c.clientX-sx,c.clientY-sy)>10){clr();if(held){held=false;p.classList.remove('peek')}}},{passive:true});
      const end=()=>{clr();p.classList.remove('peek')};
      p.addEventListener('touchend',end,{passive:true});
      p.addEventListener('touchcancel',end,{passive:true});
      p.addEventListener('click',e=>{if(held){held=false;e.stopImmediatePropagation();e.preventDefault()}},true);
    });
    /* a panel clip is a GIF, not a reward for the active state (2026-08-19: "always
       autoplay the Michelob video, desktop and mobile"): it runs whenever its panel is
       on screen at all — expanded, collapsed, hovered or not — and pauses off-screen */
    panels.forEach(p=>{const v=p.querySelector('video');if(!v)return;
      let inView=false;
      const run=()=>{if(!v.src&&v.dataset.src)v.src=v.dataset.src;v.play().then(()=>p.classList.add('v-live')).catch(()=>{})};
      /* same fetch-ahead as the [data-video] boxes — start the download ~1.5 viewports out */
      new IntersectionObserver((es,io)=>{es.forEach(e=>{if(e.isIntersecting){
        const ahead=()=>{if(!v.src&&v.dataset.src){v.preload='auto';v.src=v.dataset.src;v.load()}};document.readyState==='complete'?ahead():addEventListener('load',ahead,{once:true});io.disconnect()}})},   // after the page has loaded, as above
        {rootMargin:'150% 0px 150% 0px'}).observe(p);
      /* a fast scroll can land a stale pause AFTER the entering play resolves — the
         pause listener puts it back: any pause that arrives while the panel is still
         on screen is wrong by definition and gets replayed */
      v.addEventListener('pause',()=>{if(inView)run()});
      gestureRetries.push(()=>{if(inView&&v.paused)run()});   /* plays under Reduce Motion too (her 2026-11-23 "the Michelob GIF is not playing" = Reduce Motion held it; her rule: always autoplay) */
      new IntersectionObserver(es=>{es.forEach(e=>{inView=e.isIntersecting;
        if(inView)run();else v.pause()})},{threshold:.1}).observe(p);
    });
  }

  /* ---- one section at a time (2026-08-25, case studies) -----------------------------
     Scroll-LINKED crossfade over the .cs-section wrappers: opacity follows how close a
     section sits to the viewport centre, driven by position rather than a one-shot class
     flip — scrub back up and the previous section re-materialises, exactly like the
     Framer reference. A section spanning the centre is fully on; the ramp is 28% of the
     viewport either side, smoothstepped, and it fades to ZERO — no floor. Both are her
     2026-08-25 correction to the first pass (.05 floor, 40% ramp): "the things above and
     below disappear and aren't peeking", like the reference — so a neighbour is fully
     gone while the centred section is read, at the price of a briefly quiet screen
     mid-handover, which the reference also accepts. Entering sections also drift up
     their last 18px (leaving ones drift 12px the other way), which is what makes the
     arrival read as a reveal and not a dimmer. Off under reduced motion and in ?shot=
     QA mode — .cs-scroll is only stamped when the effect runs, so those paths keep the
     classic .fade entrances. */
  const csSecs=[...document.querySelectorAll('.cs-section')];
  if(csSecs.length&&!rmActive()&&!shot){
    document.body.classList.add('cs-scroll');
    let csTick=0;
    const csUpd=()=>{csTick=0;
      const cV=innerHeight/2,ramp=innerHeight*.28;
      csSecs.forEach(s=>{
        const r=s.getBoundingClientRect();
        let d=0;
        if(r.top>cV)d=r.top-cV;else if(r.bottom<cV)d=cV-r.bottom;
        const o=Math.max(0,1-d/ramp),eased=o*o*(3-2*o);
        s.style.opacity=eased.toFixed(3);
        s.style.transform=eased>=1?'':'translateY('+((1-eased)*(r.top>cV?18:-12)).toFixed(1)+'px)';
      })};
    const csQ=()=>{if(!csTick)csTick=requestAnimationFrame(csUpd)};
    addEventListener('scroll',csQ,{passive:true});
    addEventListener('resize',csQ,{passive:true});
    csUpd();
  }

  /* ---- the koi (2026-08-20) --------------------------------------------------------
     One fish from her plate painting leaps out of the POT, flips, and dives back in
     (fish.js). The whole show happens at the pot, so the pot is the trigger — firing
     off the about eyebrow (the old flight's cue) would spend the one jump per visit
     while the pot was still below the fold. fish.js ships with three.js under it — a
     deliberately heavy module, which is exactly why it is NOT in this bundle: the code
     is FETCHED when the reader is within a screen or two of the pot and RUN when the
     pot is properly on screen (60% visible), once per visit. */
  const potEl=document.querySelector('.pot');
  if(potEl){
    /* QA hook in the ?shot= family: ?fishfreeze=0.5 holds the flight at that fraction
       of the airtime (0.5 = apex) by pre-setting the __fishFreeze knob fish.js already
       reads per frame — headless screenshots can't reach the console mid-leap */
    const ff=location.search.match(/fishfreeze=([\\d.]+)/);
    if(ff)window.__fishFreeze=+ff[1];
    const phone=matchMedia('(max-width:700px)').matches;
    let mod=null,fired=false;
    /* three.js uses class static blocks, a SYNTAX error before Safari 16.4 (iOS 16.4) — the whole module would fail to load.
       Only fetch it where the engine can read it (adoptedStyleSheets = Safari 16.4+, :has() = Chrome 105+); elsewhere the pot
       just stays still, with no error. (device-check compat audit, 2026-10-24) */
    const fishOK=('adoptedStyleSheets' in document)&&window.CSS&&CSS.supports&&CSS.supports('selector(:has(a))');
    const fetchIt=()=>mod||(mod=fishOK?import('./fish.js?v=${BUILD_V}'):Promise.reject(new Error('older engine: no koi')));
    const leap=()=>{if(!rmActive())fetchIt().then(m=>m.run({phone})).catch(()=>{})};
    /* WARM IT EARLY (her 2026-10-29: "People keep saying the site is laggy"): parsing three.js and building the koi's
       engine cost ~120ms of main thread on a 4x phone, and both used to land MID-SCROLL (the fetch at 900px out, the
       engine on the first leap as the pot came into view): the one hitch that showed on every run. Now the module is
       fetched and the engine built (fish.js prewarm: context, both shaders, the texture on the GPU) in idle time a few
       seconds after the loader lifts, while the reader is still on the hero. The 900px trigger stays as the backstop */
    /* idle AND still: iPhones have no requestIdleCallback, so the timer fallback built the engine mid-scroll, a 0.25s stall
       (her 2026-11-04: "i try to scroll and it keeps stopping and starting"); it now waits for the page to stop moving */
    let movedAt=0;addEventListener('scroll',()=>{movedAt=performance.now()},{passive:true});
    const idle=f=>{const go=()=>performance.now()-movedAt<500?setTimeout(go,300):window.requestIdleCallback?requestIdleCallback(f,{timeout:3000}):f();go()};
    const warm=()=>{if(!rmActive())fetchIt().then(m=>idle(()=>m.prewarm&&m.prewarm())).catch(()=>{})};
    Promise.resolve(window.__mkBoot).then(()=>setTimeout(()=>idle(warm),4000));
    new IntersectionObserver((es,io)=>{es.forEach(e=>{if(!e.isIntersecting)return;
      io.disconnect();warm()})},{rootMargin:'900px 0px'}).observe(potEl);
    new IntersectionObserver((es,io)=>{es.forEach(e=>{if(!e.isIntersecting||fired)return;
      fired=true;io.disconnect();leap()})},{threshold:.6}).observe(potEl);
    /* (2026-08-25 her ask) hitting the pot brings the koi back: every click/tap after the
       once-per-visit auto-leap fires another jump. 'click' and not pointerdown, so a
       scroll gesture that merely starts on the pot never launches a fish (the same rule
       the stickman follows: a drag is the scroll gesture). fish.js guards itself against
       overlapping flights — hammering the pot queues nothing, one fish at a time. */
    potEl.addEventListener('click',leap);
    potEl.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();leap()}});
    /* (2026-09-06 her ask) a WOBBLE launches the fish too — the same user gestures that
       nudge the pot's spring (hover, touch, keyboard focus). Deliberately NOT mk-pot-kick:
       that kick is the fish's own splashdown, and leaping on it would chain flights
       forever. fish.js's live flag still holds it to one fish in the air. */
    potEl.addEventListener('mouseenter',leap);
    potEl.addEventListener('touchstart',leap,{passive:true});
    potEl.addEventListener('focus',leap);
    /* the disappear-line dial (studies/tweaker-fish/, local only): moves the front-lip line, can draw it on the
       pot, slows the flight down, and re-launches the fish after each change */
    window.__fishLip=${JSON.stringify((TWEAKS['fish-lip'] || {}).lip ?? 10.5)}/100;
    window.__fishOut=${+((TWEAKS['fish-lip'] || {}).out ?? 0)}/100;window.__fishIn=${+((TWEAKS['fish-lip'] || {}).in ?? 0)}/100;window.__fishHigh=${+((TWEAKS['fish-lip'] || {}).high ?? 100)}/100;
    let guide=null,again=0;
    addEventListener('tweak',e=>{const v=e.detail.values||{};if(v.lip==null)return;
      window.__fishLip=v.lip/100;window.__fishSlow=v.slow||1;if(v.out!=null){window.__fishOut=v.out/100;window.__fishIn=v.in/100;window.__fishHigh=v.high/100}
      if(v.showLine){potEl.style.position='relative';   // the line rides on the pot, rocking and all
        guide=guide||potEl.appendChild(Object.assign(document.createElement('i'),{style:'position:absolute;left:-24px;right:-24px;height:1px;background:#ff3b6b;pointer-events:none'}));
        guide.style.top=v.lip+'%'}
      else if(guide){guide.remove();guide=null}
      clearTimeout(again);again=setTimeout(()=>fetchIt().then(m=>{m.stop();leap()}),250)});
    addEventListener('tweak-replay',leap);
  }
})();`;
}

/* ---------------------------------------------------------------- shared HTML bits */
/* the home page loader (boot-loader.js), with its settings and frame list filled in */
function bootJS() {
  const clay = JSON.parse(fs.readFileSync(path.join(__dirname, 'assets/clay/clay.json'), 'utf8'));
  const frames = {};
  [0, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 24].forEach(i => { const e = clay['jump-land-slide-x3'][i]; frames['j' + i] = { f: e.f.replace(/\.png$/, '.webp'), w: e.w, h: e.h, cx: e.cx, base: e.base }; });
  /* her wave looking straight at you, kind smile, head tipped toward her hand (2026-10-27): frames 27-29 of her wave with
     a new face; same size and anchors as the originals */
  [27, 28, 29].forEach(i => { const e = clay['idle-wave-sign-x3'][i]; frames['w' + i] = { f: 'wave-look-' + i + '.webp', w: e.w, h: e.h, cx: e.cx, base: e.base }; });
  /* her numbers, from the loader study: data/loader.json is the ONE place they live (her 2026-10-27: "whats the point of me
     giving you instructions if you dont have a system…"). Her pasted Copy values go there, nowhere else. */
  const v = JSON.parse(fs.readFileSync(path.join(__dirname, 'data/loader.json'), 'utf8')).values;
  /* every setting the loader reads must be in loader.json (fromX was missing on 2026-10-27, so her jump-on drew at NaN) */
  const src = fs.readFileSync(path.join(__dirname, 'boot-loader.js'), 'utf8'), missing = [...new Set([...src.matchAll(/V\.([a-zA-Z0-9]+)/g)].map(m => m[1]))].filter(k => !(k in v));
  if (missing.length) console.error('data/loader.json is missing loader settings: ' + missing.join(', ') + ' (copy them from her loader study)');
  const cfg = { v, frames, dir: 'assets/clay/', ver: '?v=' + BUILD_V, cap: 15000, slow: 6000 };   // slow: her frames not in by then = the short loader (boot-loader.js)
  return src.replace('__CFG__', JSON.stringify(cfg)).replace(/<\/script/gi, '<\\/script');
}

/* the link preview, pinned on her LinkedIn (her 2026-10-28 pick, "This is it."): clay her in profile with binoculars and a small
   clay UX world on her head (her budgeting phone, the Driftwood dashboard, sticky notes, cursor, toggle, flow, HER pot and koi)
   on the light moon blue; "Product Design Engineer" leads, "staying curious" in her Flora-cleaned hand, "madhumita krishnan"
   tiny, light and widely spaced; all text in the dark ink #161a24 (her 2026-10-29: "I like the black better than the blue"), short streaks either side of the hand (2026-10-29). New file name, not a
   replacement: LinkedIn caches a preview by its image URL. share.jpg is NOT a file: vercel.json rewrites it per app (her
   2026-10-29: "change the thumbnail based on what platform it's being shared on"): WhatsApp and Telegram, which show a
   square, get curious-square.jpg, composed for a square; every other app gets the wide curious.jpg. A virtual path because
   Vercel serves a real file before it ever looks at a rewrite.
   Absolute URL: preview crawlers don't resolve relative ones */
const OG = { f: 'assets/og/share.jpg?v=6', w: 1200, h: 607, type: 'image/jpeg' };   // v6 (2026-11-23): finer short-long-short sparkle streaks, even gap from the words (her ask)   // v5 (2026-10-29): her crop (less sky), and the whole composition centred so LinkedIn's Experience box (~1.58:1, cut from the middle) keeps the words and her hair   // ?v=2 (2026-10-29): her clay world now has room above it (an iPhone preview trimmed the top); a new address so apps that cached v1 fetch it again
function head(title, desc, boot, card) {   // card: {title, line} for the home link preview; never the page description (her old copy), which apps would
  // otherwise show (her 2026-10-27: "can you remove the second line")
  const og = 'https://www.m--k.me/' + OG.f;   // DOMAIN is declared further down (used here before it exists)
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
${card ? '' : `<meta name="description" content="${esc(desc)}">\n`}<meta property="og:type" content="website">
<meta property="og:title" content="${esc(card ? card.title : title)}">
${card ? (card.line ? `<meta property="og:description" content="${esc(card.line)}">\n` : '') : `<meta property="og:description" content="${esc(desc)}">\n`}
<meta property="og:image" content="${og}">
<meta property="og:image:type" content="${OG.type}">
<meta property="og:image:width" content="${OG.w}">
<meta property="og:image:height" content="${OG.h}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${og}">
<!-- the pot, standing on its line — same object that lives above the footer. Generated
     from her ink drawing by tools/make-favicon.js; the 400px square in assets/favicon/
     is for LinkedIn, not referenced here. -->
<link rel="icon" type="image/png" sizes="32x32" href="assets/favicon/favicon-32.png">
<link rel="icon" type="image/png" sizes="16x16" href="assets/favicon/favicon-16.png">
<link rel="apple-touch-icon" href="assets/favicon/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<!-- Google Fonts load WITHOUT blocking the page (media=print, then all): a slow or blocked fonts host used to leave the page
     blank until it timed out; now it shows in the fallback font and swaps (device-check blocked-third-party / slow-3g) -->
<link href="${theme.fonts['google-css']}" rel="stylesheet" media="print" onload="this.media='all'"><noscript><link href="${theme.fonts['google-css']}" rel="stylesheet"></noscript>
${process.env.VERCEL ? ampLink(AMP.font) : AMP_FONTS.map(ampLink).join('')}
<!-- a RELOAD always starts at the top (her 2026-10-24: it reopened on Selected Projects); back/forward and a Work link from a case study still land where they should -->
<script>(function(){var n=performance.getEntriesByType&&performance.getEntriesByType('navigation')[0],r=n&&n.type==='reload';
if('scrollRestoration' in history)history.scrollRestoration=r?'manual':'auto';
if(r&&location.hash)history.replaceState(null,'',location.pathname+location.search)})()</script>
<!-- theme boots BEFORE the stylesheet so night never flashes cream: a stored choice
     wins; otherwise the viewer's own sunrise/sunset decides (NOAA short-form solar
     position, coordinates approximated from the IANA timezone — no permission prompt,
     no network call). window.__mkSun carries the times so app.js can flip the theme
     live when the sun actually rises or sets mid-visit. -->
<script>(function(){try{
var Z={'America/New_York':[40.7,-74],'America/Detroit':[42.3,-83],'America/Chicago':[41.9,-87.7],'America/Denver':[39.7,-105],'America/Los_Angeles':[34.1,-118.2],'America/Phoenix':[33.4,-112.1],'America/Toronto':[43.7,-79.4],'America/Vancouver':[49.3,-123.1],'America/Mexico_City':[19.4,-99.1],'America/Sao_Paulo':[-23.5,-46.6],'America/Argentina/Buenos_Aires':[-34.6,-58.4],'America/Bogota':[4.7,-74.1],'America/Lima':[-12,-77],'America/Santiago':[-33.4,-70.7],'America/Anchorage':[61.2,-149.9],'Pacific/Honolulu':[21.3,-157.9],'Europe/London':[51.5,-.1],'Europe/Dublin':[53.3,-6.3],'Europe/Paris':[48.9,2.3],'Europe/Berlin':[52.5,13.4],'Europe/Madrid':[40.4,-3.7],'Europe/Rome':[41.9,12.5],'Europe/Amsterdam':[52.4,4.9],'Europe/Stockholm':[59.3,18.1],'Europe/Oslo':[59.9,10.8],'Europe/Copenhagen':[55.7,12.6],'Europe/Zurich':[47.4,8.5],'Europe/Vienna':[48.2,16.4],'Europe/Warsaw':[52.2,21],'Europe/Athens':[38,23.7],'Europe/Istanbul':[41,29],'Europe/Moscow':[55.8,37.6],'Europe/Lisbon':[38.7,-9.1],'Africa/Cairo':[30,31.2],'Africa/Lagos':[6.5,3.4],'Africa/Nairobi':[-1.3,36.8],'Africa/Johannesburg':[-26.2,28],'Asia/Dubai':[25.2,55.3],'Asia/Karachi':[24.9,67],'Asia/Kolkata':[19,72.8],'Asia/Dhaka':[23.8,90.4],'Asia/Bangkok':[13.8,100.5],'Asia/Singapore':[1.3,103.8],'Asia/Hong_Kong':[22.3,114.2],'Asia/Shanghai':[31.2,121.5],'Asia/Taipei':[25,121.5],'Asia/Seoul':[37.6,127],'Asia/Tokyo':[35.7,139.7],'Asia/Jakarta':[-6.2,106.8],'Asia/Manila':[14.6,121],'Asia/Jerusalem':[31.8,35.2],'Asia/Riyadh':[24.7,46.7],'Australia/Sydney':[-33.9,151.2],'Australia/Melbourne':[-37.8,145],'Australia/Brisbane':[-27.5,153],'Australia/Perth':[-32,115.9],'Pacific/Auckland':[-36.8,174.8]};
var zone='';try{zone=Intl.DateTimeFormat().resolvedOptions().timeZone||''}catch(e){}
var co=Z[zone];
if(!co){var off=-(new Date().getTimezoneOffset())/60;
  var south=/Australia|Auckland|Johannesburg|Sao_Paulo|Argentina|Santiago|Lima|La_Paz|Asuncion|Montevideo|Harare|Maputo|Antarctica/.test(zone);
  co=[south?-30:35,off*15];}
function sunUTC(d,lat,lon){
  var r=Math.PI/180,doy=Math.floor((d-Date.UTC(d.getUTCFullYear(),0,0))/864e5),
      g=2*Math.PI/365*(doy-1+.5),
      eq=229.18*(75e-6+.001868*Math.cos(g)-.032077*Math.sin(g)-.014615*Math.cos(2*g)-.040849*Math.sin(2*g)),
      dec=.006918-.399912*Math.cos(g)+.070257*Math.sin(g)-.006758*Math.cos(2*g)+9.07e-4*Math.sin(2*g)-.002697*Math.cos(3*g)+.00148*Math.sin(3*g),
      ch=(Math.cos(90.833*r)-Math.sin(lat*r)*Math.sin(dec))/(Math.cos(lat*r)*Math.cos(dec));
  if(ch>1||ch<-1)return null; /* polar day/night: fall through to the 7-19 fallback */
  var ha=Math.acos(ch)/r,noon=720-4*lon-eq,
      day0=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate());
  return{rise:day0+(noon-4*ha)*6e4,set:day0+(noon+4*ha)*6e4};}
var now=new Date(),t=null,at=NaN;
try{t=localStorage.getItem('mk-theme');at=Number(localStorage.getItem('mk-theme-at'))}catch(e){}
if(t!=='day'&&t!=='night')t=null;
/* the last solar event before now decides — computed across yesterday/today/tomorrow
   (UTC dates), because east of Greenwich "today's" set can precede "today's" rise and
   a naive before/after check calls a Sydney morning night */
var evs=[];[-1,0,1].forEach(function(k){
  var su=sunUTC(new Date(now.getTime()+k*864e5),co[0],co[1]);
  if(su){evs.push(['rise',su.rise],['set',su.set])}});
evs.sort(function(a,b){return a[1]-b[1]});
var last=null,nxt=null;
for(var i=0;i<evs.length;i++){if(evs[i][1]<=now.getTime())last=evs[i];else{nxt=evs[i];break}}
/* a toggle click is an OVERRIDE of the current stretch of day or night, not a policy
   (2026-08-20: her site sat in day at 1am because a stored choice used to win forever).
   It expires the moment the sun next rises or sets after it was made; a stored choice
   with no timestamp is from before this rule and counts as already expired. */
if(t&&(!isFinite(at)||(last&&last[1]>at))){
  t=null;try{localStorage.removeItem('mk-theme');localStorage.removeItem('mk-theme-at')}catch(e){}}
if(!t){
  if(last)t=last[0]==='rise'?'day':'night';
  else{var h=now.getHours();t=(h<7||h>=19)?'night':'day';}
}
window.__mkSun={next:nxt?nxt[1]:null,mode:nxt?(nxt[0]==='rise'?'day':'night'):null};
if(t==='night')document.documentElement.setAttribute('data-theme','night');var gq=/[?&]ground=(cool)/.exec(location.search);if(gq)document.documentElement.setAttribute('data-ground',gq[1]);var tq=/[?&]theme=(day|night)/.exec(location.search);if(tq){if(tq[1]==='night')document.documentElement.setAttribute('data-theme','night');else document.documentElement.removeAttribute('data-theme')}
try{localStorage.setItem('mk-shown',document.documentElement.getAttribute('data-theme')==='night'?'night':'day')}catch(e){}   /* what's on screen, for the case studies */
}catch(e){}})();</script>
<link rel="stylesheet" href="styles.css?v=${BUILD_V}">
<!-- .w is the word wrapper reveal-words puts around every word, and it starts at opacity 0
     waiting for the .revealed class, which only JS ever adds. Without this the hero sentence
     is invisible to a no-JS visitor. It is real text now, so a reader with no JS still gets
     the copy — but it would look like the hero simply has none. -->
<noscript><style>.w{opacity:1;transform:none;filter:none}.fade{opacity:1;transform:none}.hero h1,.hero-cta-row,.cta-socials a{opacity:1;transform:none}.hero-flora{opacity:1}.dc{display:none}.hero .reveal-words{opacity:1!important}</style></noscript>
<!-- her handwriting carries the one sentence the hero exists for, and it is same-origin and
     14kb, so it is worth the early connection rather than waiting on the stylesheet -->
<link rel="preload" href="assets/fonts/madhu-hand.woff?v=${BUILD_V}" as="font" type="font/woff" crossorigin>
<!-- the page scripts are fetched EARLY and at high priority: as plain deferred scripts at the end of the body they queued behind
     every poster and logo, and on a slow first visit app.js arrived ~19s in (device-check slow-3g network log, 2026-10-24) -->
<link rel="preload" href="app.js?v=${BUILD_V}" as="script" fetchpriority="high">
</head>
<body${boot ? '' : ' class="cur-open"'}>
<!-- KEYBOARD (her 2026-10-26: "make sure people can navigate the site with the keyboard"): the first Tab offers a jump past
     the nav straight to the page; it only shows while it has focus -->
${boot ? `
<!-- THE LOADER (her 2026-10-27; boot-loader.js has the story and her rules): the gooey M--K pulled apart while the page
     loads underneath, held until everything has loaded (capped), clay-her's flip and break on a first visit. Nothing in it
     is fetched that the page doesn't need anyway. No script: hidden. Script trouble: the CSS lifts it at 32s. The hero's
     opening waits for it (window.__mkBoot), so nothing plays unseen. -->
<div id="boot" aria-hidden="true"></div>
<noscript><style>#boot{display:none}</style></noscript>
<style>#boot{position:fixed;inset:0;z-index:2147483646;background:#0f1013;animation:boot-out .4s ease 32s forwards;touch-action:none}
.mk-ld{position:absolute;inset:0;background:#0f1013;overflow:hidden}
html:not([data-theme="night"]) #boot,html:not([data-theme="night"]) .mk-ld{background:#fafaf8}   /* the day look's ground (2026-11-22) */
.mk-mark{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);white-space:nowrap;font:600 min(${LOADER.fs}px,20vw)/1 'Plus Jakarta Sans',system-ui,sans-serif;letter-spacing:.01em;color:transparent}
.mk-mark span{display:inline-block}.mk-mark .bl{width:0;height:0;vertical-align:baseline}
.mk-goo{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}
.mk-her{position:absolute;left:0;top:0;display:none;pointer-events:none;transform-origin:50% 50%}
html:not(.booted) .wm-load .wm-m,html:not(.booted) .wm-load .wm-k,html:not(.booted) .wm-load .wm-d{animation-play-state:paused}
html.boot-swoop .dc{opacity:0!important;transition:none!important}
@keyframes boot-out{to{opacity:0;visibility:hidden}}</style>
<script>${bootJS()}</script>` : ''}
<a class="skip" href="#main">Skip to content</a><style>.skip{position:fixed;left:12px;top:12px;z-index:2147483600;padding:12px 18px;border-radius:999px;background:#8fb2f2;color:#0f1013;font:600 14px/1 'Plus Jakarta Sans',system-ui,sans-serif;letter-spacing:.04em;text-transform:uppercase;text-decoration:none;transform:translateY(-200%)}.skip:focus{transform:none;outline:2px solid #fff;outline-offset:2px}.skip:not(:focus){opacity:0;pointer-events:none}html{-webkit-tap-highlight-color:transparent}a:focus:not(:focus-visible),button:focus:not(:focus-visible){outline:none}@media (max-width:760px){html::before{content:"";position:fixed;left:0;right:0;top:-160px;height:160px;background:var(--bg-base);z-index:49;pointer-events:none}}main:focus{outline:none}</style>
${svgFilters()}
<div class="atmosphere" aria-hidden="true"></div>
<div class="dc" id="dc" aria-hidden="true"><div class="dc-spin"><div class="dc-body"><span>I'm curious</span></div></div></div>`;
}

/* Filters the CSS references. Chrome only gained SVG filter functions in
   backdrop-filter recently; where it is unsupported the -webkit- fallback in each
   rule still gives blur+saturate, so the glass degrades to frosted, never to nothing. */
function svgFilters() {
  return `<svg class="svg-defs" width="0" height="0" aria-hidden="true" focusable="false">
  <!-- nav: one octave of very low-frequency noise = a few broad, smooth swells, so the
       backdrop reads as refracted through glass, not scrambled.

       PERFORMANCE, do not re-add the <animate> that used to live in here. Animating
       baseFrequency means the browser regenerates fractal noise and re-runs the
       displacement map over the whole backdrop EVERY frame, forever, on every element
       that references this filter — it pinned the page to 43fps while sitting idle
       doing nothing. A static warp still bends what is behind the panel, which is the
       part of the look that matters; "it is never perfectly still" is carried by the
       .float translate instead, which the compositor does for free.

       The old #dropletWarp filter was deleted with it: the droplet cursor was cut, so
       nothing referenced it, but its indefinite <animate> was still in the DOM. -->
  <filter id="glassWarp" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="0.005 0.007" numOctaves="1" seed="9" result="n"/>
    <feGaussianBlur in="n" stdDeviation="1.8" result="ns"/>
    <feDisplacementMap in="SourceGraphic" in2="ns" scale="5" xChannelSelector="R" yChannelSelector="G"/>
  </filter>
  <!-- gentle unsharp mask for the low-resolution phone screenshots -->
  <filter id="screenSharpen" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feConvolveMatrix order="3" preserveAlpha="true" divisor="1"
      kernelMatrix="0 -0.35 0  -0.35 2.4 -0.35  0 -0.35 0"/>
  </filter>
</svg>`;
}


/* THE DAY / NIGHT TOGGLE (her 2026-11-22: sun + moon, "not dragable", "not gooey like my normal toggles"): her projects view
   toggle's ring + gooey knob (spring 520/17, stretch along travel, squash at the walls, rubber band), sun and moon drawn icons.
   It drives the site's own switch: pressing it clicks the (hidden) .theme-toggle, so the stored choice, the sunrise/sunset timer
   and the cross-fade all stay the one path. Phones: lifted to <body>, docked bottom-right (the nav has no room). */
/* the project photo / transparent film block, the SAME on the deck card and the list row (her 2026-11-23 Spotify pick) */
function photoBlock(p) { return `<div class="project-media scard-photo${p.photo.film ? ' has-film' : ''}" style="aspect-ratio:${p.photo.w}/${p.photo.h}"><img src="${esc(asset(p.photo.src))}" alt="${esc(p.photo.alt)}" width="${p.photo.w}" height="${p.photo.h}" loading="lazy" decoding="async">${p.photo.film ? `<video class="scard-film" muted loop playsinline preload="none" data-mov="${esc(asset(p.photo.film.mov))}" data-webm="${esc(asset(p.photo.film.webm))}" data-day="${esc(asset(p.photo.film.day))}" data-night="${esc(asset(p.photo.film.night))}" aria-hidden="true"></video>` : ''}</div>`; }

const LOOK_TOGGLE = '<span class="lt-toggle" role="group" aria-label="Day or night">'
  + '<button type="button" class="lt-btn" data-look-to="day" aria-label="Day mode" aria-pressed="true"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.6v2.3M12 19.1v2.3M2.6 12h2.3M19.1 12h2.3M5.35 5.35l1.63 1.63M17.02 17.02l1.63 1.63M5.35 18.65l1.63-1.63M17.02 6.98l1.63-1.63"/></svg></button>'
  + '<button type="button" class="lt-btn" data-look-to="night" aria-label="Night mode" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" data-optical=""><path d="M21.24 13.45A8 8 0 0 1 10.74 2.95a8 8 0 1 0 10.5 10.5z"/></svg></button>'   // moon drawn 1.64 right, 1.45 up so its ink centre sits on the button's centre (icon audit 2026-11-25)
  /* SOUND (her 2026-11-23: "We probably need like a mute site button somewhere"): mutes her avatar's sounds, the only sounds on the site; remembered */
  + '<span class="lt-sep" aria-hidden="true"></span><button type="button" class="lt-mute" aria-label="Mute sounds" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 9.6h3.2L12 5.6v12.8l-4.8-4H4z"/><path class="lm-on lm-w1" pathLength="1" d="M15.4 9.2a4 4 0 0 1 0 5.6"/><path class="lm-on lm-w2" pathLength="1" d="M17.9 6.7a7.6 7.6 0 0 1 0 10.6"/><path class="lm-off lm-x1" pathLength="1" d="M16 9.6l4.8 4.8"/><path class="lm-off lm-x2" pathLength="1" d="M20.8 9.6L16 14.4"/></svg></button></span>';
const LOOK_TOGGLE_JS = `<script>
(function(){var h=document.documentElement,m=document.querySelector('.lt-mute'),on=false;try{on=localStorage.getItem('mk-mute')==='on'}catch(e){}
 function set(x){on=x;if(x)h.dataset.mute='on';else delete h.dataset.mute;if(m){m.setAttribute('aria-pressed',String(x));m.setAttribute('aria-label',x?'Turn sounds on':'Mute sounds')}}
 set(on);if(m)m.addEventListener('click',function(){set(!on);try{localStorage.setItem('mk-mute',on?'on':'off')}catch(e){}});
 /* (no entrance of its own since 2026-11-24: it arrives with the sun, moon and nav, see .lt-mute in skin-walkthrough.css) */
})();
(function(){var h=document.documentElement,tg=document.querySelector('.lt-toggle');if(!tg)return;
 var bs=[].slice.call(tg.querySelectorAll('.lt-btn')),cur=function(){return h.getAttribute('data-theme')==='night'?'night':'day'};
 /* read live, like the view toggle's rmActive(): only the site's own reduce-motion class (body.rm-mode); the OS setting is ignored (her 2026-11-25) */
 var calm=function(){return document.body.classList.contains('rm-mode')};
 function mark(){bs.forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.lookTo===cur()))})}
 /* aim = the look asked for. The theme lands a frame or two later (inside the cross-fade's callback), so a drag that crosses
    back before it lands waits for mk-theme instead of clicking the switch twice */
 var aim=cur(),busy=false;
 function setLook(v){aim=v;if(busy||v===cur())return;var t=document.querySelector('.theme-toggle');if(t){busy=true;t.click()}}
 var knob=document.createElement('span');knob.className='lt-knob';knob.setAttribute('aria-hidden','true');tg.insertBefore(knob,tg.firstChild);tg.classList.add('has-knob');
 var at=function(v){var b=bs.filter(function(x){return x.dataset.lookTo===v})[0]||bs[0];return b.offsetLeft};
 var x=null,vx=0,target=0,raf=0,drag=null,last=0,kw=0,size=function(){kw=bs[0].offsetWidth};
 var paint=function(){var lo=bs[0].offsetLeft,hi=bs[bs.length-1].offsetLeft+kw,s=Math.min(.5,Math.abs(vx)/900)*kw,L=x,R=x+kw;if(vx>0)L-=s;else R+=s;
  L=Math.max(lo,L);R=Math.min(hi,R);var min=kw*.6;if(R-L<min){if(L===lo)R=lo+min;else L=hi-min}
  var sq=1-(R-L)/kw,sy=sq>0?1+Math.min(.12,sq*.35):1-Math.min(.15,s/kw*.3);
  knob.style.width=(R-L).toFixed(2)+'px';knob.style.transform='translateX('+L.toFixed(2)+'px) scaleY('+sy.toFixed(3)+')'};
 var step=function(now){var dt=Math.min(.032,(now-last)/1000||.016);last=now;if(!drag){vx+=((target-x)*520-vx*17)*dt;x+=vx*dt}
  paint();if(drag||Math.abs(target-x)>.3||Math.abs(vx)>4)raf=requestAnimationFrame(step);else{x=target;vx=0;paint();raf=0}};
 var go=function(){if(x===null){size();x=target=at(cur());paint()}if(!raf){last=performance.now();raf=requestAnimationFrame(step)}};
 function settle(v){size();target=at(v);if(x===null){x=target;paint()}calm()?(x=target,vx=0,paint()):go()}
 /* a click springs the knob AT ONCE, like the view toggle, instead of waiting for the theme to land */
 bs.forEach(function(b){b.addEventListener('click',function(e){if(tg._dragged){e.preventDefault();return}settle(b.dataset.lookTo);setLook(b.dataset.lookTo)})});
 tg.addEventListener('pointerdown',function(e){if(e.button||e.target.closest('.lt-mute'))return;   /* the sound button is a plain button, never a knob drag */size();if(x===null)x=at(cur());tg._dragged=false;
  var r=tg.getBoundingClientRect();drag={off:e.clientX-r.left-x,px:e.clientX,t:e.timeStamp,moved:false};go()});
 addEventListener('pointermove',function(e){if(!drag)return;var r=tg.getBoundingClientRect(),lo=at('day'),hi=at('night');
  if(Math.abs(e.clientX-drag.px)>3)drag.moved=true;if(!drag.moved)return;
  var nx=e.clientX-r.left-drag.off;if(nx<lo)nx=lo-(lo-nx)*.3;if(nx>hi)nx=hi+(nx-hi)*.3;
  var dtm=Math.max(8,e.timeStamp-drag.t);vx=vx*.6+((nx-x)/dtm*1000)*.4;x=nx;drag.t=e.timeStamp;
  /* the look switches the moment the knob crosses the middle, mid-drag, exactly as the view toggle does (it used to wait for release) */
  var v=(x+kw/2)<(lo+hi+kw)/2?'day':'night';if(v!==aim)setLook(v)});
 var up=function(){if(!drag)return;var moved=drag.moved;drag=null;if(!moved)return;tg._dragged=true;setTimeout(function(){tg._dragged=false},0);settle(aim)};
 addEventListener('pointerup',up);addEventListener('pointercancel',up);
 addEventListener('mk-theme',function(){var mine=busy;busy=false;if(mine&&aim!==cur())return setLook(aim);aim=cur();mark();if(!drag)settle(cur())});
 addEventListener('resize',function(){if(x!==null){size();x=target=at(cur());paint()}});
 var home=tg.parentNode,next=tg.nextSibling,phone=matchMedia('(max-width:640px)');
 function dock(){var want=phone.matches?document.body:home;if(tg.parentNode!==want){if(phone.matches)document.body.appendChild(tg);else home.insertBefore(tg,next);
  if(x!==null){size();x=target=at(cur());paint()}}}
 dock();phone.addEventListener?phone.addEventListener('change',dock):phone.addListener(dock);
 mark();requestAnimationFrame(function(){settle(cur())})})();
</script>`;

function navBar(kind) {
  const home = kind === 'home';
  /* the SAME links on every page (her ask 2026-10-24: "the nav bar isn't consistent across the site"); off the home page
     they point back into it. walkthrough.js draws the identical bar for the walkthrough case studies. */
  const pre = home ? '' : 'index.html';
  const links = `<a href="${pre}#work" data-hand="Work">Work</a><a class="optional" href="${pre}#disciplines" data-hand="Disciplines">Disciplines</a><a class="optional" href="${pre}#about" data-hand="About">About</a><a class="optional wide" href="${pre}#ai-tools-band" data-hand="AI tools">AI tools</a><a href="assets/Madhumita-Krishnan-Resume.pdf?v=${BUILD_V}" target="_blank" rel="noopener" data-hand="Resume">Resume</a>`;
  return `<div class="edge-fade top" aria-hidden="true"></div><div class="edge-fade bottom" aria-hidden="true"></div>
<div class="nav-wrap"><nav class="bar glass" aria-label="Main">
  <a class="wordmark${home ? ' wm-load' : ''}" href="index.html" aria-label="M--K, home">${wordmarkSVG('nav')}</a>
  <div class="nav-links">${links}</div>
  ${LOOK_TOGGLE}
  <a class="btn solid sm" href="${esc(site.calendly)}" target="_blank" rel="noopener" data-hand="SAY HEY!">say hey!</a>
</nav></div>
<button class="theme-toggle glass" type="button" aria-label="Switch to night mode"><span class="tt-rim" aria-hidden="true"></span></button>
${LOOK_TOGGLE_JS}
<script>/* the Spotify card's transparent film (her 2026-11-23 pick): Safari + every iOS browser get the HEVC-alpha .mov, others the VP9-alpha .webm,
   anything else the solid-ground mp4 for its theme. Loads when the card is near, plays while it is on screen; once playing, the photo and frame step away */
(function go(){if(document.readyState==='loading')return document.addEventListener('DOMContentLoaded',go);var vs=[].slice.call(document.querySelectorAll('.scard-film'));if(!vs.length||!('IntersectionObserver' in window))return;var ua=navigator.userAgent,
 apple=/iP(hone|ad|od)/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1)||(/Safari/.test(ua)&&!/Chrome|Chromium|Edg|OPR|Firefox|Android/.test(ua));
 vs.forEach(function(v){var box=v.parentElement,pick=function(){if(v.src)return;v.src=apple&&v.canPlayType('video/mp4; codecs="hvc1"')?v.dataset.mov:v.canPlayType('video/webm; codecs="vp09.00.10.08"')?v.dataset.webm:(document.documentElement.getAttribute('data-theme')==='night'?v.dataset.night:v.dataset.day)};
  v.addEventListener('playing',function(){box.classList.add('v-live')});
  new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){pick();var p=v.play();if(p&&p.catch)p.catch(function(){})}else v.pause()})},{threshold:.1}).observe(box);
  new IntersectionObserver(function(es,io){if(es[0].isIntersecting){pick();v.preload='auto';io.disconnect()}},{rootMargin:'150% 0px'}).observe(box)})})();</script>`;
}

/* "M--K" split for the nav interaction: the letters are movable spans, the dashes their
   own. Any wordmark not shaped letter-dashes-letter passes through untouched. */
function wordmarkHTML(wm) {
  const m = wm.match(/^(.)(-+)(.)$/);
  if (!m) return esc(wm);
  return `<span class="wm-m">${esc(m[1])}</span><span class="wm-d">${esc(m[2])}</span><span class="wm-k">${esc(m[3])}</span>`;
}

function footerHTML(extra = '') {
  /* Outbound profiles (LinkedIn) sit with the email as one group of ways to reach her,
     rather than being scattered — so the footer reads mark / contact / place. They carry
     rel=noopener like every other external link on the site. */
  const links = (site.footer.links || []).map(l =>
    `<a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join('\n    ');
  return `<footer>${extra}
  <span class="foot-mark">${wordmarkSVG('foot')}</span>
  <span class="foot-links">
    <a href="mailto:${esc(site.email)}">${esc(site.email)}</a>
    ${links}
  </span>
  <span class="foot-note">${esc(site.footer.note)}</span>
</footer>
<script src="app.js?v=${BUILD_V}" defer></script>
<script src="resume-plane.js?v=${BUILD_V}" defer></script>
<script src="press.js?v=${BUILD_V}" defer></script>
<!-- CURSOR LIGHT, saved for later (her 2026-10-26: "remove cursor lighting. save it, I'll use it later. it's very cool though"):
     cursor-light.js + the .lit-glint / --lx --ly --la CSS are all still here; to bring it back, put this tag back:
     <script src="cursor-light.js?v=${BUILD_V}" defer></script> (and the same line in walkthrough.js) -->
</body>
</html>`;
}

function videoTag(m, { eager = false } = {}) {
  return `<video muted loop playsinline preload="none" data-src="${esc(asset(m.src))}" poster="${esc(asset(m.poster))}" aria-label="${esc(m.alt || '')}"></video>`;
}

/* one phone frame for every phone screen on the site — geometry lives in the CSS,
   so it is crisp at any size and needs no bezel image. Pass island:false when the
   source recording already has a notch or island baked into it. */
function phoneFrame(inner, { attrs = '', extra = '', island = true } = {}) {
  return `<div class="phone-media"${attrs}>
      <div class="phone">
        <span class="phone-btn l action" aria-hidden="true"></span>
        <span class="phone-btn l volup" aria-hidden="true"></span>
        <span class="phone-btn l voldn" aria-hidden="true"></span>
        <span class="phone-btn r power" aria-hidden="true"></span>
        <span class="phone-btn r camera" aria-hidden="true"></span>
        <div class="phone-screen">${inner}</div>
        ${island ? '<span class="phone-island" aria-hidden="true"></span>' : ''}
        ${extra}
      </div>
    </div>`;
}

/* Mac browser window for shipped websites */
/* The two Chrome rows, shared by the standalone window and the MacBook's screen.
   Tab title falls back to the url so old data keeps rendering. */
function chromeHTML(m) {
  const url = esc(m.url || '');
  const title = esc(m.tab || m.url || '');
  return `<div class="chrome-tabs" aria-hidden="true">
        <span class="lights"><i></i><i></i><i></i></span>
        <span class="tab"><span class="fav"></span><span class="tab-t">${title}</span><span class="tab-x">×</span></span>
        <span class="tab-plus">+</span>
      </div>
      <div class="chrome-nav" aria-hidden="true">
        <span class="nav-ic">←</span><span class="nav-ic is-off">→</span><span class="nav-ic">⟳</span>
        <span class="omni"><span class="lock"></span>${url}</span>
        <span class="nav-ic">☆</span><span class="prof"></span><span class="nav-ic">⋮</span>
      </div>`;
}

function mediaBody(m, eager) {
  const isVideo = /\.(mp4|webm)$/.test(m.src || '');
  return {
    isVideo,
    body: isVideo
      ? `<img class="poster" src="${esc(asset(m.poster))}" alt="${esc(m.alt)}" loading="${eager ? 'eager' : 'lazy'}" decoding="async">
       <video muted loop playsinline preload="none" data-src="${esc(asset(m.src))}" poster="${esc(asset(m.poster))}" aria-label="${esc(m.alt || '')}"></video>
       <button class="play-btn btn icon solid" type="button" aria-label="Play preview">${PLAY_IC}</button>`
      : `<img class="poster" src="${esc(asset(m.src))}" alt="${esc(m.alt)}" loading="${eager ? 'eager' : 'lazy'}" decoding="async">`,
  };
}

function browserFrame(m, { eager = false } = {}) {
  const { isVideo, body } = mediaBody(m, eager);
  return `<div class="browser">
      ${chromeHTML(m)}
      <div class="browser-body"${isVideo ? ` data-video${m.autoplay ? ' data-autoplay' : ''}` : ''}${m.ar ? ` style="aspect-ratio:${esc(m.ar)}"` : ''}>${body}</div>
    </div>`;
}

/* The Mac menu bar: apple, Chrome's menus, and the status corner. Icons are tiny
   inline SVGs (wifi, battery, search) so they render on every platform — the
   glyph is macOS-only and would tofu elsewhere. */
const MAC_MENUBAR = `<div class="mac-menubar" aria-hidden="true">
      <svg class="mb-apple" viewBox="0 0 24 24"><path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.03 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"/></svg>
      <b>Chrome</b><span>File</span><span>Edit</span><span>View</span><span>History</span><span>Bookmarks</span><span>Profiles</span><span>Tab</span><span>Window</span><span>Help</span>
      <span class="mb-right">
        <svg class="mb-ic" viewBox="0 0 24 24"><path d="M12 18.2a2.1 2.1 0 1 1 0 4.2 2.1 2.1 0 0 1 0-4.2zm-4.9-4.6a7.4 7.4 0 0 1 9.8 0l-1.6 1.9a4.9 4.9 0 0 0-6.6 0zm-3.4-4a12.4 12.4 0 0 1 16.6 0l-1.6 1.9a9.9 9.9 0 0 0-13.4 0z"/></svg>
        <svg class="mb-ic mb-batt" viewBox="0 0 28 12"><rect x=".5" y=".5" width="23" height="11" rx="3" fill="none" stroke="currentColor"/><rect x="2.5" y="2.5" width="16" height="7" rx="1.5"/><path d="M25.5 3.6v4.8a2.4 2.4 0 0 0 0-4.8z"/></svg>
        <svg class="mb-ic" viewBox="0 0 24 24"><path d="M10.5 3a7.5 7.5 0 1 0 4.55 13.46l4.24 4.24 1.42-1.42-4.24-4.24A7.5 7.5 0 0 0 10.5 3zm0 2a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11z"/></svg>
        <span>Fri Aug 28&nbsp;&nbsp;12:52 PM</span>
      </span>
    </div>`;

/* Same media contract as browserFrame, inside the CSS MacBook: the screen shows a
   whole working Mac — menu bar, Chrome maximized, the capture filling the rest. */
function macFrame(m, { eager = false } = {}) {
  const { isVideo, body } = mediaBody(m, eager);
  return `<div class="mac-media">
      <div class="mac">
        <div class="mac-lid" aria-hidden="true"><span class="mac-cam"></span></div>
        <div class="mac-screen">
          ${MAC_MENUBAR}
          ${chromeHTML(m)}
          <div class="mac-page"${isVideo ? ` data-video${m.autoplay ? ' data-autoplay' : ''}` : ''}>${body}</div>
        </div>
        <div class="mac-base" aria-hidden="true"></div>
      </div>
    </div>`;
}

/* ---------------------------------------------------------------- home page */
function renderHome() {
  const h = site.hero;

  /* Her sentences, set in her own hand — one span each so they break where the thought
     breaks rather than wherever the measure happens to run out. reveal-words then writes
     them on a word at a time, which is the one thing the old picture could never do and the
     one thing handwriting most obviously should: it arrives the way it was written. */
  const heroLinesHTML = h.lines.map(l => `<span class="hs">${typo(l)}</span>`).join('');
  /* logoDay (her 2027-01-01 "when the mode changes, update the logo to change as well"): night shows logo, day shows logoDay */
  /* where she is now (her 2026-10-27: "Can I say currently at Driftwood in my bio? with the logo"): the last line of the bio,
     written on after it like the others; the company's flat tile (the swipe view's same one) sits before its name */
  const heroNowHTML = h.now ? `<span class="hs hs-now">${esc(h.now.text)} <span class="now-co"><img class="${h.now.logoDay ? 'now-night' : ''}" src="${esc(h.now.logo)}" alt="" width="64" height="64">${h.now.logoDay ? `<img class="now-day" src="${esc(h.now.logoDay)}" alt="" width="64" height="64">` : ''}${esc(h.now.name)}</span></span>` : '';

  const heroHTML = `
<section class="hero" id="hero" data-accent="${esc(HERO_FRAME.accent)}" data-btn="${HERO_FRAME.btnLow ? 'low' : 'flow'}">
<link rel="preload" href="stick.js?v=${BUILD_V}" as="script" fetchpriority="high"><link rel="preload" href="assets/clay/clay.json?v=${BUILD_V}" as="fetch" crossorigin fetchpriority="high"><link rel="preload" href="assets/clay/idle-wave-sign-0.png?v=${BUILD_V}" as="image" fetchpriority="high">
  <div class="hero-flora" aria-hidden="true">
    <!-- These are not drawings of her reference — they ARE her reference, cut out of
         "color pallete I like.png" pixel-for-pixel by tools/lift-flowers.js. Every attempt
         to redraw them got rejected; the brush striations and the blunt drooping petals
         only look right because they are the actual paint.
         ?v= for the same reason the handwriting mask carries it: the art is regenerated in
         place, so without a version a returning visitor keeps being served the old bloom. -->
    <img class="flora-a" src="assets/hero/bloom-left.png?v=${BUILD_V}" alt="" width="785" height="1680" loading="lazy" decoding="async">
    <img class="flora-b" src="assets/hero/bloom-right.png?v=${BUILD_V}" alt="" width="791" height="1175" loading="lazy" decoding="async">
  </div>
  <p class="eyebrow reveal-words" data-seq="0">${esc(h.eyebrow)}</p>
  <h1><span class="lively">${esc(h.headline)}</span></h1>
  <p class="hero-line reveal-words" data-seq="3" data-base="1800">${heroLinesHTML}${heroNowHTML}</p>
  <p class="hero-cta-row">
    <!-- say hey! lives in the nav now, always (her 2026-10-24: "maybe I need a different place for say hey, like that just stays at the top") -->
    <span class="cta-socials">${(site.footer.links || []).filter(l => /linkedin\.com|\/\/(www\.)?x\.com|twitter\.com/i.test(l.href)).map(l => { const src = asset('assets/clay/props/' + (/linkedin/i.test(l.href) ? 'linkedin' : 'x') + '.png'); return `<a href="${esc(l.href)}" style="--tile:url('${src}')" target="_blank" rel="noopener" aria-label="${esc(l.label)}"><img src="${src}" alt="" width="48" height="48" draggable="false"></a>`; }).join('')}<a class="cta-resume" href="${esc(h.ctaSecondary.href)}" style="--tile:url('${asset('assets/clay/props/resume.png')}')" target="_blank" rel="noopener" aria-label="Resume"><img src="${asset('assets/clay/props/resume.png')}" alt="" width="48" height="48" draggable="false"></a></span>
  </p>
</section>
<!-- the hero's stick figure (stickman.js) is loaded right AFTER app.js at the foot of the page (see homePage below) -->`;

  /* logo wall: masked to a single ink so nine marks in nine different house styles
     read as one row (see .brand). role=img + aria-label keeps the names available. */
  const brandsHTML = `
<section class="brands" id="brands">
  <div class="brands-head fade">
    <h2 class="eyebrow" style="margin:0">${typo(site.brands.title)}</h2>
    <p>${typo(site.brands.sub)}</p>
  </div>
  <div class="brands-row fade">
    ${site.brands.logos.map((l, i) => {
      /* a logo with an href (the same proof link her resume carries for that brand)
         becomes the anchor itself — the slot doubles as the link so the whole mark
         is the target; the rest stay plain spans, not dead links */
      const mark = `<span class="brand" role="img" aria-label="${esc(l.alt)}" style="--logo:url('${esc(l.src)}')${l.h ? `;height:calc(${+l.h}px * var(--bs,1))` : ''}"></span>`;   // h: a mark that needs more room than the row's 38px
      return l.href
        ? `<a class="brand-slot" style="--i:${i}" href="${esc(l.href)}" target="_blank" rel="noopener" aria-label="${esc(l.alt)}">${mark}</a>`
        : `<span class="brand-slot" style="--i:${i}">${mark}</span>`;
    }).join('\n    ')}
  </div>
</section>`;

  const projectMedia = p => {
    const m = p.media;
    if (m.type === 'phone-video') {
      return phoneFrame(`<img class="poster" src="${esc(asset(m.poster))}" alt="${esc(m.alt)}" loading="lazy" decoding="async">
          ${videoTag(m)}`, { attrs: ` data-video${m.autoplay ? ' data-autoplay' : ''}`, island: m.island !== false,
            extra: '<button class="play-btn btn icon solid" type="button" aria-label="Play project preview">${PLAY_IC}</button>' });
    }
    if (m.type === 'phone-gif' || m.type === 'phone-image') {
      return phoneFrame(`<img src="${esc(asset(m.src))}" alt="${esc(m.alt)}"${screenFit(m.src)} loading="lazy" decoding="async">`,
        { island: m.island !== false });
    }
    if (m.type === 'browser') return browserFrame(m, { lazy: true });
    /* m.ar pins the box to a recording's native aspect (default 1.7343) so a clip that
       isn't 16:9 fills the frame instead of getting cover-cropped — Vantage's console
       walkthrough is 1064x672 and its bottom captions would otherwise be cut off */
    return `<div class="project-media" data-video${m.autoplay ? ' data-autoplay' : ''}${m.ar ? ` style="aspect-ratio:${esc(m.ar)}"` : ''}>
      <img class="poster" src="${esc(asset(m.poster))}" alt="${esc(m.alt)}" loading="lazy" decoding="async">
      ${videoTag(m)}
      <button class="play-btn btn icon solid" type="button" aria-label="Play project preview">${PLAY_IC}</button>
    </div>`;
  };

  /* the SCROLL view: one project per screen on phones (Reels), the stacked list on desktop. The project name is
     plain text now: she didn't like the pill around it (2026-10-23) */
  const listHTML = `${site.work.projects.map(p => `
  <a class="wproject fade" href="${esc(p.slug)}.html" data-curious>
    <div class="w-copy">
      <h3 class="w-outcome">${typo(p.outcome)}</h3>
      <p class="w-chiprow">${p.icon ? `<img class="w-logo" src="${esc(p.icon.replace(/-clay\.svg$/, '.svg'))}" alt="" width="28" height="28" draggable="false">` : ''}<span class="w-name" data-brand="${esc(p.slug)}">${esc(p.name)}</span></p>
      ${p.stack ? `<ul class="w-stack" aria-label="Built with">${p.stack.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
    </div>
    <div class="project-media-wrap">${p.photo && p.photo.film ? photoBlock(p) : projectMedia(p)}</div>
  </a>`).join('\n')}`;

  /* THE SWIPE DECK (review copy, branch review/swipe-deck; her spec claude-case-study-swipe-deck.md and her
     reference-swipe-deck.mov): one large centred case-study card; the others wait in alternating corner lanes
     (her v2 brief, claude-case-study-swipe-deck-v2.md). Only the centred project's FULL-SENTENCE headline shows,
     UNDER the card (her change from the reference). Cards use the same media and links as the list. */
  const sdeckHTML = `
  <div class="sdeck" tabindex="0" role="region" aria-roledescription="carousel" aria-label="${esc(site.work.title)}. Drag, swipe or use the arrow keys">
    <div class="sdeck-stage">
      ${site.work.projects.map((p, i) => `<a class="scard" href="${esc(p.slug)}.html" data-curious data-i="${i}" data-brand="${esc(p.slug)}" data-name="${esc(p.name)}" data-title="${esc(p.outcome)}" aria-label="${esc(p.name)}: ${esc(p.outcome)}" draggable="false"><div class="scard-media">${p.photo ? photoBlock(p) : ''}${projectMedia(p)}</div>${p.stack ? `<div class="scard-stack" aria-hidden="true"><span class="scard-stack-label">Built with</span><ul>${p.stack.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : ''}</a>`).join('\n      ')}
    </div>
    <div class="sdeck-title" aria-live="polite"><span><span class="sdeck-co"><span class="sdeck-logo" aria-hidden="true"></span><span class="sdeck-name" data-brand="${esc(site.work.projects[0].slug)}">${esc(site.work.projects[0].name)}</span></span><span class="sdeck-line">${typo(site.work.projects[0].outcome)}</span></span></div>
    <div class="sdeck-progress" role="group" aria-label="Jump to a project">${site.work.projects.map((p, i) => `<button type="button" data-i="${i}" aria-label="Go to project ${i + 1} of ${site.work.projects.length}: ${esc(p.name)}"><span class="sd-ico" aria-hidden="true" style="--k:${i}${p.markBg ? `;background:${esc(p.markBg)}` : ''}">${p.icon ? `<img src="${esc(p.icon.replace(/-clay\.svg$/, '.svg'))}" alt="" draggable="false">` : esc(p.mark || p.name[0])}</span></button>`).join('')}</div>
  </div>`;

  /* THE WORK SECTION (her ask 2026-10-23: the swipe deck on the main screen, "with a toggle that lets you go
     into scroll mode"). SWIPE (the deck) is the default; SCROLL is the stacked list (one project per screen
     on phones). app.js flips data-view and remembers the choice in this browser. */
  const workHTML = `
<!-- the vertical list is the primary view (her 2026-10-24: "the vertical scroll should be the primary one"); the swipe deck is
     the alternative, and a visitor who picked it keeps it (localStorage) -->
<section id="work" class="work-sec" data-view="list" data-wh="${esc(WORK_HOVER.mode)}"${WORK_HOVER.wash ? ' data-wash' : ''}>
  <div class="work-head">
    <h2 class="section-title fade">${typo(site.work.title)}</h2>
    <div class="view-toggle head-toggle" role="group" aria-label="How to browse the projects (top)">
      <button type="button" class="view-btn" data-view="list" aria-pressed="true" aria-label="Scroll through the projects" title="Scroll"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="3" width="16" height="8" rx="2.2"/><rect x="4" y="13" width="16" height="8" rx="2.2"/></svg></button>
      <button type="button" class="view-btn" data-view="deck" aria-pressed="false" aria-label="Swipe through the projects" title="Swipe"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="4.5" width="10" height="15" rx="2.2"/><rect x="1.5" y="8" width="3.6" height="8" rx="1.2"/><rect x="18.9" y="8" width="3.6" height="8" rx="1.2"/></svg></button>
    </div>
    <button type="button" class="turn-hint" aria-pressed="false" aria-label="Swipe through the projects (or turn your phone sideways)"><svg viewBox="0 0 24 24" aria-hidden="true"><g class="th-phone"><rect x="7.5" y="3" width="9" height="18" rx="2.2"/><rect x="10.6" y="10" width="2.8" height="4" rx=".8"/></g></svg></button>
  </div>
  <div class="view-deck">${sdeckHTML}</div>
  <div class="view-list">${listHTML}</div>
  <!-- the toggle floats at the bottom of the screen the whole time the projects are on screen (her ask: "should always be visible") -->
  <div class="view-dock" data-serves=".view-list,.sdeck">
    <div class="view-toggle" role="group" aria-label="How to browse the projects">
      <button type="button" class="view-btn" data-view="list" aria-pressed="true" aria-label="Scroll through the projects" title="Scroll"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="3" width="16" height="8" rx="2.2"/><rect x="4" y="13" width="16" height="8" rx="2.2"/></svg></button>
      <button type="button" class="view-btn" data-view="deck" aria-pressed="false" aria-label="Swipe through the projects" title="Swipe"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="4.5" width="10" height="15" rx="2.2"/><rect x="1.5" y="8" width="3.6" height="8" rx="1.2"/><rect x="18.9" y="8" width="3.6" height="8" rx="1.2"/></svg></button>
    </div>
  </div>
</section>`;

  const panels = site.disciplines.panels;
  const panelsHTML = `
<section id="disciplines" class="below-fold">
  <p class="eyebrow fade">${esc(site.disciplines.eyebrow)}</p>
  <h2 class="section-title fade">${typo(site.disciplines.title)}</h2>
  <div class="panels" id="panels" role="tablist" aria-label="Design work across disciplines">
    ${panels.map((p, i) => `
    <div class="panel${i === 0 ? ' active' : ''}${p.video ? ' has-video' : ''}" role="tab" aria-selected="${i === 0}" tabindex="0">
      <img src="${esc(p.img)}?v=${BUILD_V}" alt="${esc(p.alt)}" loading="lazy" decoding="async">
      ${p.video ? `<video muted loop playsinline preload="none" data-src="${esc(p.video)}?v=${BUILD_V}"></video>` : ''}
      <span class="panel-collapsed-label">${esc(p.shortLabel)}</span>
      <span class="p-open" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg></span>
      <div class="panel-content">
        <p class="p-org">${esc(p.org)}</p>
        <h3 class="p-title">${typo(p.title)}</h3>
        <p class="p-desc">${typo(p.desc)}</p>
      </div>
    </div>`).join('\n')}
  </div>
</section>
<dialog class="dg" id="dg" aria-label="${esc(site.disciplines.title)}">
  <button class="dg-x" type="button" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
  <p class="dg-n" aria-live="polite"></p>
  <div class="dg-thumbs" aria-label="All pictures"></div>
  <div class="dg-cap" aria-live="polite"></div>
  <div class="dg-strip" tabindex="0">
    ${panels.map((p, i) => {
      /* every picture of the project (her 2026-11-22: "im not able to click through multiple pictures … I normally have way more
         pictures"): the panel's own picture or film first, then her project folder's pictures (site.json panels[].gallery) */
      /* galleryLeads: the gallery's first picture IS the panel's picture at full resolution, so the panel's smaller copy is not shown twice */
      const pics = (p.galleryLeads ? [] : [p.video ? `<video muted loop playsinline preload="none" poster="${esc(p.img)}?v=${BUILD_V}" data-src="${esc(p.video)}?v=${BUILD_V}" aria-label="${esc(p.alt)}"></video>` : galImg(p.img, p.alt)])
        .concat((p.gallery || []).map(g => galImg(g, p.shortLabel)));
      return pics.map((m, k) => `<figure class="dg-slide" data-i="${i}" data-k="${k + 1}" data-of="${pics.length}" data-name="${esc(p.shortLabel)}">
      ${m}
      <figcaption><span class="dg-org">${esc(p.org)}</span><b>${typo(p.title)}</b><em>${typo(p.desc)}</em></figcaption>
    </figure>`).join('');
    }).join('')}
  </div>
</dialog>`;

  /* The GIF's own background is --bg-base, so it sits on the page with no visible edge —
     the notebook page bleeding into the site rather than a framed picture.

     Two sources, first match wins: narrow screens get the stacked cut (side by side, her
     handwriting lands at ~120px on a phone and stops being readable). The loop plays for
     everyone, Reduce Motion included (her 2026-11-25 full-motion rule). The alt
     text carries the whole story, because in this section the words ARE the artwork. */
  const st = site.story;
  const storyHTML = !st ? '' : `
<section id="story" class="below-fold">
  <p class="eyebrow fade">${esc(st.eyebrow)}</p>
  <h2 class="section-title fade">${typo(st.title)}</h2>
  <figure class="story fade">
    <picture>
      <source media="(max-width:${esc(st.tallBelow)})" srcset="${esc(st.gifTall)}">
      <img src="${esc(st.gif)}" alt="${esc(st.alt)}" width="${esc(String(st.width))}" height="${esc(String(st.height))}" loading="lazy" decoding="async">
    </picture>
  </figure>
</section>`;

  /* Her ink drawing of the pot. It stands ON the rule that separates the about section from
     the footer, so it belongs to the footer and not to the about section — that line is the
     surface it is resting on, and anchoring it to anything else would leave it floating the
     moment the section above changed height. Home page only: the about section is only here,
     and a pot standing on the footer of a case study would be a non sequitur.

     It is a mask, not a picture (tools/lift-pot.js), so it takes a palette ink and composites
     onto the cream — see .pot. Rendered only when the asset exists: the drawing is lifted off
     a photo by hand, and a missing file should leave a clean footer rather than a broken image. */
  const potSrc = 'assets/about/pot.png';
  const potDims = imageSize(potSrc);
  const potHTML = !potDims ? '' : `<span class="pot" style="--pot:url(${potSrc}?v=${BUILD_V});--pot-w:${potDims.w};--pot-h:${potDims.h}"></span>`;
  if (!potDims) missingArt.push(`  ${potSrc} — run: node tools/lift-pot.js`);

  /* The shelf, anchored to the footer rule — see .footer-shelf. */
  const shelfHTML = !potDims ? '' : `
  <span class="footer-shelf" aria-hidden="false">${potHTML}</span>`;

  /* (2026-08-25 her ask) the about section leads with ONE line — "I love designing
     experiences that make it easier for people to stay curious" is the real headline —
     and the rest of the writing folds away behind "The longer story", a btn-link that
     swaps labels once it is open. The paragraphs live in about.more; the reveal is the
     0fr→1fr grid-row transition in .about-more (no measuring, no jank), wired in makeJS. */
  const edu = site.about.education;
  const eduHTML = !edu || !edu.items ? '' : `
      <div class="about-creds">
        ${edu.items.map(it => `<div class="about-cred">
          <img src="${esc(it.logo)}?v=${BUILD_V}" alt="${esc(it.name)} logo" width="${esc(String(it.logoW))}" height="${esc(String(it.logoH))}" loading="lazy" decoding="async">
          <div><p class="cred-name">${esc(it.name)}</p><p class="cred-detail">${esc(it.detail)}</p></div>
        </div>`).join('\n        ')}
      </div>`;
  const aboutHTML = `
<section id="about" class="below-fold">
  <div class="about-band fade">
    <img class="headshot" src="${esc(site.about.headshot)}" alt="Portrait of ${esc(site.fullName)}" width="180" height="180" loading="lazy" decoding="async">
    <div>
      <p class="eyebrow">${esc(site.about.eyebrow)}</p>
      <h2 class="about-title"${twoLine(site.about.title, CORMORANT, 30)}>${typo(site.about.title)}</h2>
      <div class="about-more" id="about-more">
        <div>${[].concat(site.about.more).map(p => `<p class="about-body">${typo(p)}</p>`).join('\n        ')}</div>
      </div>
      <button class="btn-link teal about-toggle" type="button" aria-expanded="false" aria-controls="about-more"
        data-more="${esc(site.about.moreLabel)}" data-less="${esc(site.about.lessLabel)}"
        data-hand="${esc(site.about.moreLabel.replace(/[^ '!,.A-Za-z0-9?:;()&@\/+"#’-]/g, '').trim().toUpperCase())}">${esc(site.about.moreLabel)}</button>
      ${eduHTML}
      <a class="btn outline" href="assets/Madhumita-Krishnan-Resume.pdf?v=${BUILD_V}" target="_blank" rel="noopener" data-hand="${esc(site.about.resumeLabel.toUpperCase())}">${esc(site.about.resumeLabel)}</a>
    </div>
  </div>
</section>`;

  return head(site.title, site.description, true, { title: site.previewTitle, line: site.previewLine }) + `
${navBar('home')}
<main id="main" tabindex="-1">
${heroHTML}
${brandsHTML}
${workHTML}
${panelsHTML}
${storyHTML}
${aboutHTML}
</main>
` + footerHTML(shelfHTML);
}

/* ---------------------------------------------------------------- case study pages */
/* A section can carry either one media object or an array of them. The array case exists for
   evidence: "The misconception" has to show two different pieces of the OLD site side by
   side, and each needs its own caption saying what was wrong with it — one shared caption
   under a collage would not attach the reason to the artefact. */
/* Case-study display text — headline, tagline, section headings, captions — breaks
   as AT MOST two lines. No single CSS measure can do that (the strings run 33–220
   chars), so each element gets an inline per-text max-width: k·length in ch, where
   k sits between the font's per-character width (forces the wrap) and half of it
   (fits in two). Measured: Cormorant renders 0.79–0.91ch per character → k 0.62;
   DM Sans 0.64–0.71 → k 0.48. text-wrap:balance splits the pair evenly.

   Short strings are left alone (her rule 2026-08-13: a heading that fits on one
   line must not be stretched across two awkward lines). "Fits" is decided with the
   font's UPPER per-char width (wide) against the class's own max-width measure, so
   a string only skips the clamp when one line is guaranteed, not merely hoped for
   — typo() still ties the last two words if a narrow viewport wraps it anyway.
   If a new string ever renders 3 lines, re-measure its k — don't eyeball one. */
const twoLine = (t, f, fitCh) =>
  t.length * f.wide <= fitCh ? '' : ` style="max-width:${(t.length * f.k).toFixed(1)}ch"`;
const CORMORANT = { k: 0.62, wide: 0.91 }, DMSANS = { k: 0.48, wide: 0.71 };

function csMedia(m) {
  if (Array.isArray(m)) return m.map(csMedia).join('\n');
  if (!m) return '';
  const caption = m.caption ? `<p class="cs-caption"${twoLine(m.caption, DMSANS, 58)}>${typo(m.caption)}</p>` : '';
  let inner = '';
  if (m.frame === 'browser') {
    inner = browserFrame(m);
  } else if (m.frame === 'mac') {
    inner = macFrame(m);
  } else if (m.type === 'video') {
    inner = `<div class="cs-media-frame" data-video>
      <img class="poster" src="${esc(asset(m.poster))}" alt="${esc(m.alt)}" loading="lazy" decoding="async" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">
      ${videoTag(m)}
      <button class="play-btn btn icon solid" type="button" aria-label="Play video">${PLAY_IC}</button>
    </div>`;
    /* the frame needs intrinsic size: use aspect ratio wrapper */
    inner = `<div class="cs-media-frame" data-video style="aspect-ratio:16/9;background:var(--bg-deep-shade)">
      <img class="poster" src="${esc(asset(m.poster))}" alt="${esc(m.alt)}" loading="lazy" decoding="async" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">
      <video muted loop playsinline preload="none" data-src="${esc(asset(m.src))}" poster="${esc(asset(m.poster))}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover" aria-label="${esc(m.alt || '')}"></video>
      <button class="play-btn btn icon solid" type="button" aria-label="Play video">${PLAY_IC}</button>
    </div>`;
  } else if (m.type === 'image') {
    inner = `<div class="cs-media-frame"><img src="${esc(asset(m.src))}" alt="${esc(m.alt)}" loading="lazy" decoding="async"></div>`;
  } else if (m.type === 'phones') {
    /* frame:"phone" wraps raw screens in the CSS frame. Screens that already have a
       device drawn into the PNG are dropped in as plain images — never double-frame. */
    inner = `<div class="cs-phones">${m.items.map(it => {
      /* an item with note instead of src is an empty slot: the counterpart product
         has no screen to show, and the slot says so rather than repeating ours */
      const ph = it.note
        ? `<div class="cs-phone-none"><p>${typo(it.note)}</p></div>`
        : m.frame === 'phone'
          ? phoneFrame(`<img src="${esc(it.src)}" alt="${esc(it.alt)}"${screenFit(it.src)} loading="lazy" decoding="async">`, { island: m.island !== false })
          : `<img src="${esc(it.src)}" alt="${esc(it.alt)}" loading="lazy" decoding="async">`;
      return it.label ? `<div class="cs-phone-col"><p class="cs-phone-label">${esc(it.label)}</p>${ph}</div>` : ph;
    }).join('')}</div>`;
  }
  return `<div class="cs-media-band fade"><div class="cs-media-inner ${esc(m.wash || 'wash')}">${inner}${caption}</div></div>`;
}

function csHeroMedia(cs) {
  const m = cs.heroMedia;
  if (!m) return '';
  if (m.frame === 'browser') return `<div class="cs-hero-media" style="box-shadow:none;border-radius:0;overflow:visible">${browserFrame(m, { eager: true })}</div>`;
  if (m.frame === 'mac') return `<div class="cs-hero-media" style="box-shadow:none;border-radius:0;overflow:visible">${macFrame(m, { eager: true })}</div>`;
  if (m.type === 'image') return `<div class="cs-hero-media"><img src="${esc(asset(m.src))}" alt="${esc(m.alt)}" loading="eager" decoding="async" fetchpriority="high"></div>`;
  if (m.type === 'video') return `<div class="cs-hero-media" data-video style="position:relative;aspect-ratio:16/9;background:var(--bg-deep-shade)">
    <img class="poster" src="${esc(asset(m.poster))}" alt="${esc(m.alt)}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">
    <video muted loop playsinline preload="none" data-src="${esc(asset(m.src))}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover" aria-label="${esc(m.alt || '')}"></video>
    <button class="play-btn btn icon solid" type="button" aria-label="Play video">${PLAY_IC}</button></div>`;
  if (m.type === 'phones') return `<div class="cs-hero-phones">${m.items.map(it => m.frame === 'phone'
    ? phoneFrame(`<img src="${esc(it.src)}" alt="${esc(it.alt)}"${screenFit(it.src)} loading="eager" decoding="async">`, { island: m.island !== false })
    : `<img src="${esc(it.src)}" alt="${esc(it.alt)}" loading="eager" decoding="async">`).join('')}</div>`;
  if (m.type === 'phone-video') return `<div class="cs-hero-phone-video">${phoneFrame(
    `<img class="poster" src="${esc(asset(m.poster))}" alt="${esc(m.alt)}" loading="eager" decoding="async">${videoTag(m)}`,
    { attrs: ' data-video', island: m.island !== false,
      extra: '<button class="play-btn btn icon solid" type="button" aria-label="Play video">${PLAY_IC}</button>' })}</div>`;
  return '';
}

/* a plain page (her ask 2026-10-23 on the AI tools page: "the tool page is weird. Make it simpler
   looking. The title should be simpler."): one title, one line, then each tool as a plain heading,
   a sentence or two, and its screen in the bezel. No hero band, badges, meta, labels or next card. */
function renderSimpleCase(cs) {
  return head(`${cs.name} — ${site.title}`, cs.tagline) + `
${navBar('case')}
<main id="main" tabindex="-1" class="tools-page">
  <header class="tp-head">
    <h1 class="tp-title">${typo(cs.title)}</h1>
    <p class="tp-lead">${typo(cs.tagline)}</p>
  </header>
  ${cs.sections.map(s => `
  <section class="tp-tool fade">
    <h2 class="tp-h">${typo(s.heading)}</h2>
    ${s.body.map(p => `<p class="tp-p">${typo(p)}</p>`).join('')}
    ${macFrame(s.media)}
  </section>`).join('')}
</main>
` + footerHTML();
}

function renderCase(cs) {
  if (cs.layout === 'simple') return renderSimpleCase(cs);
  const tone = cs.heroTone === 'light' ? 'light' : '';
  /* the light hero band sits on cream, the default band is the deep green — so the chips
     take the on-deep inks there, the same switch the rest of that band already makes */
  const tagTone = tone ? '' : ' on-deep';
  const metaHTML = `<dl class="cs-meta fade">${cs.meta.map(m => `<div><dt>${esc(m.label)}</dt><dd>${m.href ? `<a href="${esc(m.href)}" target="_blank" rel="noopener">${esc(m.value)}</a>` : esc(m.value)}</dd></div>`).join('')}</dl>`;

  const statsHTML = cs.stats ? `<div class="cs-stats fade"><div class="cs-stats-band">
    ${cs.stats.map(s => `<div class="stat-card glass"><div class="stat-value">${esc(s.value)}</div><div class="stat-label">${typo(s.label)}</div></div>`).join('')}
  </div></div>` : '';

  const sectionHTML = s => {
    const quote = s.quote ? `<blockquote class="cs-quote"><p>“${typo(s.quote.text)}”</p><cite>${esc(s.quote.attr)}</cite></blockquote>` : '';
    const compare = s.compare ? `
<div class="cs-compare fade">
  <div class="cmp-col before"><p class="cmp-head">Before</p>
    ${s.compare.before.map(i => `<div class="cmp-item"><h4>${esc(i.title)}</h4><p>${typo(i.body)}</p></div>`).join('')}
  </div>
  <div class="cmp-col after"><p class="cmp-head">After — tested winners</p>
    ${s.compare.after.map(i => `<div class="cmp-item"><h4>${esc(i.title)}</h4><p>${typo(i.body)}</p>${i.note ? `<p class="cmp-note">${esc(i.note)}</p>` : ''}</div>`).join('')}
  </div>
</div>` : '';
    /* each section is one <section class="cs-section"> — the unit the scroll-linked
       crossfade owns (2026-08-25, from the Framer reference she sent): heading, body,
       evidence and captions arrive and leave the screen together, one thought at a time */
    return `
<section class="cs-section">
<div class="cs-row fade">
  <p class="cs-label">${esc(s.label)}</p>
  <div>
    <h2 class="cs-heading"${twoLine(s.heading, CORMORANT, 34)}>${typo(s.heading)}</h2>
    <div class="cs-body">${s.body.map(p => `<p>${typo(p)}</p>`).join('')}</div>
    ${quote}
  </div>
</div>${compare}${csMedia(s.media)}
</section>`;
  };

  const next = cases.find(c => c.slug === cs.next);
  /* the tease: the next case's own cover device, waiting under the card's top edge.
     Phone cases peek as a phone, shipped-site cases as the MacBook — the same frames
     the page above already used, at card scale. */
  const nextPeek = (() => {
    if (!next || !next.heroMedia) return '';
    const hm = next.heroMedia;
    if (hm.type === 'phones' || hm.type === 'phone-video') {
      const src = hm.type === 'phones' ? hm.items[0].src : hm.poster;
      return `<div class="cs-next-peek is-phone" aria-hidden="true">${phoneFrame(`<img src="${esc(src)}" alt="" loading="lazy" decoding="async">`, { island: hm.island !== false })}</div>`;
    }
    const src = /\.(mp4|webm)$/.test(hm.src || '') ? hm.poster : hm.src;
    return src ? `<div class="cs-next-peek is-mac" aria-hidden="true">${macFrame({ src, alt: '', url: hm.url, tab: hm.tab })}</div>` : '';
  })();
  const nextHTML = next ? `<div class="cs-next fade"><a class="cs-next-card" href="${esc(next.slug)}.html">${nextPeek}
    <div class="cs-next-copy"><p class="k">Next project</p><p class="t">${esc(next.title)}</p></div></a></div>` : '';

  const refl = cs.reflection ? `
<section class="cs-section">
<div class="cs-row fade">
  <p class="cs-label">${esc(cs.reflection.label || 'Reflection')}</p>
  <div>
    <h2 class="cs-heading"${twoLine(cs.reflection.heading, CORMORANT, 34)}>${typo(cs.reflection.heading)}</h2>
    <div class="cs-body">${cs.reflection.body.map(p => `<p>${typo(p)}</p>`).join('')}</div>
  </div>
</div>
</section>` : '';

  /* the glyph is a paint brush (2026-08-28, her ask — it replaced a component-shapes
     swatch): a round artist's brush, handle up, bristles down. Strokes only,
     currentColor, so the band tone and night mode both recolor it for free. */
  const dsIcon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="m9.06 11.9 8.07-8.06a2.85 2.85 0 1 1 4.03 4.03l-8.06 8.08"/>
    <path d="M7.07 14.94c-1.66 0-3 1.35-3 3.02 0 1.33-2.5 1.52-2 2.02 1.08 1.1 2.49 2.02 4 2.02 2.2 0 4-1.8 4-4.04a3.01 3.01 0 0 0-3-3.02z"/>
  </svg>`;
  const dsLink = cs.designSystem ? `<a class="ds-link" href="${esc(cs.designSystem)}" target="_blank" rel="noopener"
      aria-label="View the design system" data-curious="View design system">${dsIcon}</a>` : '';

  return head(`${cs.name} — ${site.title}`, cs.tagline) + `
${navBar('case')}
<main id="main" tabindex="-1">
<header class="cs-hero">
  <div class="cs-hero-band ${tone}">
    ${dsLink}
    <p class="cs-kicker">${(p => p && p.icon ? `<img src="${asset(p.icon)}" alt="" width="34" height="34">` : '')((site.work.projects || []).find(p => p.slug === cs.slug))}${esc(cs.name)}</p>
    <h1 class="cs-title${cs.title.length > 72 ? ' long' : ''}"${twoLine(cs.title, CORMORANT, cs.title.length > 72 ? 32 : 22)}>${typo(cs.title)}</h1>
    <p class="cs-tagline"${twoLine(cs.tagline, DMSANS, 58)}>${typo(cs.tagline)}</p>
    <div class="cs-tags">${cs.tags.map(t => `<span class="chip${tagTone}">${esc(t)}</span>`).join('')}</div>
    ${csHeroMedia(cs)}
  </div>
</header>
<div class="cs-intro fade">${cs.intro.map(p => `<p>${typo(p)}</p>`).join('')}</div>
${metaHTML}
${statsHTML}
<div class="below-fold">
${cs.sections.map(sectionHTML).join('\n')}
${refl}
</div>
${nextHTML}
</main>
` + footerHTML();
}

/* ---------------------------------------------------------------- asset copy + emit */
function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (entry.name === '.DS_Store') continue;
    const s = path.join(src, entry.name), d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else {
      const st = fs.statSync(s);
      let stale = true;
      try { stale = fs.statSync(d).mtimeMs < st.mtimeMs; } catch { }
      if (stale) fs.copyFileSync(s, d);
    }
  }
}

/* The whole stylesheet is one long template literal with a lot of prose in it, so an unclosed
   or double-closed comment is easy to introduce and invisible afterwards: CSS does not fail
   loudly, it silently discards rules until the parser resynchronises. That is exactly what
   happened to the .btn.teal and .btn.icon rules — a stray second `*​/` left the tertiary and
   icon buttons rendering as bare text with no outline at all, and nothing reported it.
   Scanning for balance costs nothing and turns a silent visual regression into a build error. */
function checkComments(css) {
  let i = 0, depth = 0, line = 1;
  while (i < css.length) {
    if (css[i] === '\n') line++;
    if (css.startsWith('/*', i)) {
      if (depth) throw new Error(`styles.css: nested "/*" at line ${line} — CSS comments do not nest`);
      depth = 1; i += 2; continue;
    }
    if (css.startsWith('*/', i)) {
      if (!depth) throw new Error(`styles.css: stray "*/" at line ${line} — every rule after it is silently dropped`);
      depth = 0; i += 2; continue;
    }
    i++;
  }
  if (depth) throw new Error('styles.css: unclosed "/*" — the rest of the stylesheet is inside a comment');
  return css;
}

fs.mkdirSync(DIST, { recursive: true });
/* checkBraces: a stray '}' at the top level makes the browser silently drop the NEXT rule (2026-10-24: it took the About
   section's credentials row and the hero button's fade-in) — so the build refuses to ship unbalanced CSS */
function checkBraces(css) {
  const t = css.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '));
  let d = 0, line = 1;
  for (const c of t) { if (c === '\n') line++; if (c === '{') d++; if (c === '}' && --d < 0) throw new Error('styles.css: a stray "}" at line ' + line + ' would silently drop the rule after it'); }
  if (d) throw new Error('styles.css: ' + d + ' unclosed "{"');
  return css;
}
fs.writeFileSync(path.join(DIST, 'styles.css'), checkBraces(checkComments(makeCSS() + fs.readFileSync(path.join(ROOT, 'skin-walkthrough.css'), 'utf8'))));
fs.writeFileSync(path.join(DIST, 'app.js'), makeJS());
/* the stick figure ships as-is — it is hand-written client JS, not generated */
fs.copyFileSync(path.join(ROOT, 'stickman.js'), path.join(DIST, 'stick.js'));
/* the koi ships as-is too (fish.js at the repo root), with three.js under it from
   vendor/ — COMMITTED files, not node_modules: Vercel and the Pages workflow both run
   this script in a clean checkout where nothing was ever npm-installed, so a dependency
   read from node_modules builds here and 404s in production. vendor/ holds BOTH
   three.module.min.js and three.core.min.js because the module imports its core half by
   RELATIVE path — they must land in the same directory. (To upgrade three: npm i three,
   copy the two files from node_modules/three/build/ into vendor/, commit.) Vendored
   rather than CDN'd so the site stays a folder of files with no third origin; nobody
   pays the ~150k gz unless they scroll near the about section (app.js lazy-imports). */
fs.copyFileSync(path.join(ROOT, 'fish.js'), path.join(DIST, 'fish.js'));
fs.copyFileSync(path.join(ROOT, 'resume-plane.js'), path.join(DIST, 'resume-plane.js'));
fs.copyFileSync(path.join(ROOT, 'press.js'), path.join(DIST, 'press.js'));   // press down / press up on every button, every page
fs.copyFileSync(path.join(ROOT, 'lean.js'), path.join(DIST, 'lean.js'));   // her lean on the logo row, the first time someone enters focus mode   // the paper-airplane resume, on every page
fs.copyFileSync(path.join(ROOT, 'cursor-light.js'), path.join(DIST, 'cursor-light.js'));   // the cursor is the light, on every page
for (const f of ['three.module.min.js', 'three.core.min.js', 'gsap.min.js', 'ScrollTrigger.min.js']) {
  const src = path.join(ROOT, 'vendor', f);
  if (!fs.existsSync(src)) throw new Error(`build: vendor/${f} missing (three for fish.js, gsap + ScrollTrigger for the logo wisps and the phone work list)`);
  fs.mkdirSync(path.join(DIST, 'vendor'), { recursive: true });
  fs.copyFileSync(src, path.join(DIST, 'vendor', f));
}
/* lintIcons: a button (or anything acting as one) may not use a font character as its icon.
   Those glyphs are positioned by font metrics, not by the button, so they sit off-centre in
   a circle — the build fails and names the button instead of shipping it. Words in buttons
   are fine; only these icon characters are refused. */
const ICON_GLYPHS = /[‹›«»←→↑↓↗↘↖↙⇆⇄⇅✎✏✓✔✕✖×▶◀▸◂►◄❚⏸⏵⏴⌖☆★☰]/;
function lintIcons(html, page) {
  const bad = [];
  const strip = t => t.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, '').replace(/\$\{[^}]*\}/g, '');
  for (const m of html.matchAll(/<button\b[^>]*>([\s\S]*?)<\/button>/g)) if (ICON_GLYPHS.test(strip(m[1]))) bad.push(m[0].slice(0, 120));
  for (const m of html.matchAll(/<(\w+)\b[^>]*role="button"[^>]*>([^<]*)/g)) if (ICON_GLYPHS.test(m[2])) bad.push(m[0].slice(0, 120));
  for (const m of html.matchAll(/(?:textContent|innerText)\s*=\s*(['"`])([^'"`]*)\1/g)) if (ICON_GLYPHS.test(m[2])) bad.push(m[0].slice(0, 120));
  if (bad.length) throw new Error(`${page}: icon characters inside buttons — draw them as SVG (see ICONS in walkthrough.js):\n  ` + bad.join('\n  '));
  return html;
}
/* locally the home page carries the tweaker receiver for the logo wisps (studies/tweaker-logos/); never on Vercel */
/* the hero's figure (stickman.js → stick.js) goes right after app.js: deferred scripts run in PAGE order, and app.js must
   split the headline into the .ch spans she climbs first. Its tag used to sit in the hero, ABOVE app.js, so it really ran
   first, and on a slow connection the whole hero (headline included) waited for her 150KB script: the headline showed at
   ~8s on slow 3G instead of with app.js (device-check, 2026-10-27). She joins the opening late via __mkHero* flags. */
/* the localhost tweaker dock, only where its files exist (a checkout without studies/ would serve a 404 on every page) */
const DEV_TOOLS = fs.existsSync(path.join(ROOT, 'studies', 'tweaker-deck', 'tweak-dock.js'));
const homePage = lintIcons(renderHome(), 'index.html').replace('<script src="app.js?v=' + BUILD_V + '" defer></script>', m => m + '\n<script src="stick.js?v=' + BUILD_V + '" defer></script>');   // the first-focus clay hand tap (lean.js) REMOVED everywhere — her 2026-11-22: "you can remove the claymation hand tapping the reveal the horizontal scroll nav bar everywhere" (lean.js kept on disk)
fs.writeFileSync(path.join(DIST, 'index.html'), process.env.VERCEL || !DEV_TOOLS ? homePage : homePage.replace('</body>', '<script src="studies/tweaker-deck/tweaker-receiver.js"></script>\n<script src="studies/tweaker-deck/tweak-dock.js"></script>\n</body>'));
/* preview only (unlinked): the home page with the work list as the swipe deck (option C, see sdeckHTML; she ruled the first deck, B, "wrong") */
/* "template": "walkthrough" cases are the presented-live format (walkthrough.js) */
const renderWalkthrough = require('./walkthrough.js');
/* back-and-forth arrows at the top corners of EVERY case study (2026-10-23 her ask: "only the driftwood page has the back
   and forth arrows. they should all have back and forth arrows"; this overrides the old no-UI-arrows rule). The
   walkthrough pages draw their own; the others get the same pair here. Order = the home page's project order,
   wrapping round, except where a study names its own next. */
const ORDER = site.work.projects.map(p => p.slug).filter(sl => cases.some(c => c.slug === sl));
const ARROW = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const edgeArrows = cs => {
  const i = ORDER.indexOf(cs.slug), n = ORDER.length; if (i < 0 || n < 2) return '';
  const prev = cs.prev || ORDER[(i - 1 + n) % n], next = cs.next || ORDER[(i + 1) % n];
  return `<a class="cs-edge prev" href="${esc(prev)}.html" aria-label="Previous project">${ARROW('M19 12 L5 12 M11 6 L5 12 L11 18')}</a>`
    + `<a class="cs-edge next" href="${esc(next)}.html" aria-label="Next project">${ARROW('M5 12 L19 12 M13 6 L19 12 L13 18')}</a>`;
};
/* on localhost the tweaker dock on case studies too */
const caseTail = process.env.VERCEL || !DEV_TOOLS ? '' : '<script src="studies/tweaker-deck/tweaker-receiver.js"></script>\n<script src="studies/tweaker-deck/tweak-dock.js"></script>';
for (const cs of cases) fs.writeFileSync(path.join(DIST, `${cs.slug}.html`), lintIcons(
  cs.template === 'walkthrough' ? renderWalkthrough(cs, { esc, asset, site, cases, ROOT, phoneFrame, screenFit, PHONE_CSS, CHROME_CSS, chromeHTML })
    : renderCase(cs).replace(/(<a class="skip"[^>]*>[^<]*<\/a><style>[^<]*<\/style>)/, '$1' + edgeArrows(cs)), `${cs.slug}.html`).replace('</body>', caseTail + '\n</body>'));
/* THE NEW CASE STUDIES (her 2026-11-23: "the case study pages arent pushed"): her case-study-drafts pages, copied in by
   tools/ship-drafts.mjs with everything local-only taken out (their files live in assets/). They take the place of the pages written
   above at the same urls; the old pages' source is untouched, so deleting a file in case-studies-live/ brings its old page back. */
/* PHONE_LOOK: the phone case-study redesign is still being built (her 2026-11-23 push: "push after checks", phone redesign next): ship today's
   phone layout ('now'). Set to '' (the redesign's default) when she approves the redesign. */
const PHONE_LOOK = 'now';
const SPEAKER_NOTES = !process.env.CI && !process.env.VERCEL && fs.existsSync(path.join(ROOT, 'speaker-notes', 'notes.js'));
{ const LIVE_CS = path.join(ROOT, 'case-studies-live');
  if (fs.existsSync(LIVE_CS)) for (const f of fs.readdirSync(LIVE_CS).filter(f => f.endsWith('.html')))
    fs.writeFileSync(path.join(DIST, f), fs.readFileSync(path.join(LIVE_CS, f), 'utf8').split('?v=__V__').join('?v=' + BUILD_V).replace(/(clips\/dashboard\.(?:mp4|jpg))"/g, '$1?v=' + BUILD_V + '"')   /* the re-recorded dashboard clip (2026-11-23): every link gets the build's version, so a returning visitor never sees the old cached one */
    .replace(/<html\b/, PHONE_LOOK ? '<html data-phone="' + PHONE_LOOK + '"' : '<html')
    /* SPEAKER NOTES (her 2026-11-30, interview rehearsal; "never publish or push these speech bubbles"): LOCAL ONLY. speaker-notes/ is
       git-ignored, so a CI/Vercel build never has it and adds nothing; locally ?notes fetches it, a normal visit runs one regex */
    .replace('</body>', SPEAKER_NOTES ? '<script>if(/[?&]notes(=|&|$)/.test(location.search)){var s=document.createElement("script");s.src="speaker-notes/notes.js?v=' + BUILD_V + '";document.body.appendChild(s)}</script>\n</body>' : '</body>'));
  if (SPEAKER_NOTES) copyDir(path.join(ROOT, 'speaker-notes'), path.join(DIST, 'speaker-notes'));
  /* DAY/NIGHT CARRIES into them (her 2026-11-22: "if we are in day mode on the home page. we are in day mode on all the case studies"):
     a card click takes the home page's look along as ?look=, which those pages read and keep; their links home send ?theme= back */
  const ip = path.join(DIST, 'index.html');
  fs.writeFileSync(ip, fs.readFileSync(ip, 'utf8').replace('</body>', `<script>document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href]');if(!a||a.origin!==location.origin||!/\\.html$/.test(a.pathname)||/\\/index\\.html$/.test(a.pathname))return;
var u=new URL(a.href);u.searchParams.set('look',document.documentElement.getAttribute('data-theme')==='night'?'dark':'day');a.href=u.href},true);</script>\n</body>`)); }
fs.writeFileSync(path.join(DIST, 'app.js'), lintIcons(fs.readFileSync(path.join(DIST, 'app.js'), 'utf8'), 'app.js'));
copyDir(path.join(ROOT, 'assets'), path.join(DIST, 'assets'));
/* the resume sheet shows a picture of Madhumita-Krishnan-Resume.pdf with its links laid over it: a new PDF needs a new picture */
try{const rp=JSON.parse(fs.readFileSync(path.join(ROOT,'assets','resume-page.json'),'utf8'));
  if(rp.pdf!==require('crypto').createHash('sha256').update(fs.readFileSync(path.join(ROOT,'assets','Madhumita-Krishnan-Resume.pdf'))).digest('hex'))
    console.warn('⚠ assets/Madhumita-Krishnan-Resume.pdf changed: run  swift tools/resume-page.swift  (the site still shows the old resume page)')}catch(e){console.warn('⚠ resume-page.json missing: run  swift tools/resume-page.swift')}
/* the design-system showcase pages are standalone HTML (their own tokens, their own
   fonts) — copied through as-is, reachable from each case study's ds-link icon.
   The repo README rides along as the folder's "read the rules" link: the hub at
   design-systems/index.html mirrors the workshop hub (landing → rules → system),
   and the rules doc IS this README — one file, never two copies to drift. */
copyDir(path.join(ROOT, 'design-systems'), path.join(DIST, 'design-systems'));
/* SITE CHECK (her 2026-11-25: the check must work "regardless" of the Mac): m--k.me/check opens the real home page with ?vcheck; only
   then does the home page load check/probe.js FIRST (before any of its own scripts), which reports to the cloud collector api/check.js.
   Normal visits run one regex and nothing else. */
copyDir(path.join(ROOT, 'check'), path.join(DIST, 'check'));
copyDir(path.join(ROOT, 'driftwood-demo'), path.join(DIST, 'driftwood-demo'));   // the Driftwood onboarding, clickable (her 2026-12-03 "I want to publish"): only its five screens, invented test account, no outside requests; rebuild with case-study-drafts/onboarding-demo/build.sh
copyDir(path.join(ROOT, 'driftwood-demo'), path.join(DIST, 'driftwood-demo'));   // the Driftwood onboarding, clickable (her 2026-12-03 "I want to publish"): only its five screens, invented test account, no outside requests; rebuild with case-study-drafts/onboarding-demo/build.sh
copyDir(path.join(ROOT, 'train-ai'), path.join(DIST, 'train-ai'));
copyDir(path.join(ROOT, 'todo-demo'), path.join(DIST, 'todo-demo'));   // To-do list (her 2026-12-02): the 5th AI tool's demo, all made-up tasks   // How I train AI (her 2026-12-01): the 4th AI tool's page
if (fs.existsSync(path.join(ROOT, 'spotify-mix-prototype'))) copyDir(path.join(ROOT, 'spotify-mix-prototype'), path.join(DIST, 'spotify-mix-prototype'));   // Spotify Mix web prototype (her 2026-12-02), unchanged; refresh with spotify-mix-app/tools/export-portfolio.py
if (process.env.VERCEL) {   // review switches never go live (her rule): strip train-ai's review block from the deployed copy
  const tp = path.join(DIST, 'train-ai', 'index.html');
  const th = fs.readFileSync(tp, 'utf8').replace(/<!--review:start-->[\s\S]*?<!--review:end-->/g, '');
  if (/class="rv-|rv-sw2/.test(th)) throw new Error('train-ai: a review switch would ship');
  fs.writeFileSync(tp, th);
}
if (!process.env.VERCEL) copyDir(path.join(ROOT, 'links'), path.join(DIST, 'links'));   // her phone's bookmark page (2026-12-01): LOCAL ONLY, never ships
{
  const ip = path.join(DIST, 'index.html'); let h = fs.readFileSync(ip, 'utf8');
  const LOADER = '<script>try{if(/[?&]vcheck(=|&|$)/.test(location.search)||localStorage.getItem("vcheck-pending"))document.write(\'<script src="/check/probe.js"><\\/script>\')}catch(e){}</script>';
  if (!h.includes('/check/probe.js')) h = h.replace(/<head[^>]*>/i, (m) => m + LOADER);
  fs.writeFileSync(ip, h);
}
/* design studies (preview only): standalone playable studies served at /studies/<name>/ */
if (!process.env.VERCEL && fs.existsSync(path.join(ROOT, 'studies'))) copyDir(path.join(ROOT, 'studies'), path.join(DIST, 'studies'));
/* ERROR SCREENS review, localhost only (her 2026-11-30): errors/ → /errors/, with HER bezels from phoneFrame()/macFrame() so they stay verbatim. Nothing is wired live */
if (!process.env.VERCEL && fs.existsSync(path.join(ROOT, 'errors'))) { copyDir(path.join(ROOT, 'errors'), path.join(DIST, 'errors')); fs.writeFileSync(path.join(DIST, 'errors', 'bezels.js'), 'window.MK_BEZELS=' + JSON.stringify({ phone: phoneFrame('<iframe title="Error screen"></iframe>'), mac: macFrame({ src: 'x.png', url: 'm--k.me', tab: 'M--K' }) }) + ';'); }
/* her 2026-12-02: "I should not ever tell you to have to check for overlapping": the line drawings' knob check runs on EVERY build (not only when
   someone remembers). make-stage.js refits each drawing's area to keep the wide gap from every knob and THROWS if it can't, failing the build. */
if (fs.existsSync(path.join(ROOT, 'puzzle-lines/make-stage.js'))) require('child_process').execFileSync(process.execPath, [path.join(ROOT, 'puzzle-lines/make-stage.js')], { stdio: 'inherit' });
/* PUZZLE LINES (her 2026-12-02: "the lines are great"): the line drawing on each H puzzle piece, puzzle-lines/lines.js, loaded on the home page below.
   Local builds get the whole folder (its review page /puzzle-lines/ too); on Vercel only once LINES_LIVE is true, and then only lines.js. */
const LINES_LIVE = true,   /* her 2026-12-02: "the lines are great" + "ship a for train" */ LINES_ON = LINES_LIVE || !process.env.VERCEL;
if (!process.env.VERCEL && fs.existsSync(path.join(ROOT, 'puzzle-lines'))) copyDir(path.join(ROOT, 'puzzle-lines'), path.join(DIST, 'puzzle-lines'));
else if (LINES_ON) { fs.mkdirSync(path.join(DIST, 'puzzle-lines'), { recursive: true }); fs.copyFileSync(path.join(ROOT, 'puzzle-lines', 'lines.js'), path.join(DIST, 'puzzle-lines', 'lines.js')); }
if (LINES_ON) { const ip = path.join(DIST, 'index.html'), ih = fs.readFileSync(ip, 'utf8'); if (!ih.includes('puzzle-lines/lines.js')) fs.writeFileSync(ip, ih.replace('</body>', '<script src="puzzle-lines/lines.js?v=' + require('crypto').createHash('md5').update(fs.readFileSync(path.join(ROOT, 'puzzle-lines/lines.js'))).digest('hex').slice(0, 8) + '" defer></script>\n</body>')); }
fs.copyFileSync(path.join(ROOT, 'README.md'), path.join(DIST, 'design-systems', 'README.md'));

/* The custom domain has to be written INTO dist/, not just set in Settings > Pages.
   GitHub's settings page writes a CNAME file to the repo root, which works when Pages
   serves a branch — but this site is deployed as an Actions artifact built from dist/, and
   the artifact is the whole published site. A CNAME sitting in the repo root is not in it,
   so the domain silently reverts to <user>.github.io on the next deploy. Writing it here
   means the domain survives every build. Blank it out to go back to a github.io URL. */
const DOMAIN = 'm--k.me';
if (DOMAIN) fs.writeFileSync(path.join(DIST, 'CNAME'), DOMAIN + '\n');

/* Pages runs Jekyll over an artifact unless told not to, and Jekyll drops any file or
   folder whose name starts with an underscore. Nothing here starts with one today, but a
   silently missing asset is a miserable thing to debug later. */
fs.writeFileSync(path.join(DIST, '.nojekyll'), '');
fs.writeFileSync(path.join(DIST, '.buildstamp'), String(Date.now()));
console.log(`Built ${1 + cases.length} pages → dist/ (${cases.map(c => c.slug).join(', ')})`);
if (missingArt.length) {
  console.log('Missing artwork — built without it:');
  missingArt.forEach(w => console.log(w));
}
if (fitWarnings.length) {
  console.log('Phone screens (aspect check against 9:19.5 = 0.4615):');
  console.log([...new Set(fitWarnings)].join('\n'));
}

/* OLDER BROWSERS: container-query units (cqw) size every device frame (phone, browser, MacBook), and Safari < 16 /
   Chrome < 105 don't know them (iOS 15 is still on many iPhones, incl. ones stuck on it; old Android Chrome too) —
   the frames collapsed there. Every Ncqw in the shipped CSS/HTML becomes calc(N * var(--cqw, 1cqw)): modern engines
   ignore --cqw and use real cqw; older ones get --cqw in px from a tiny script that measures each container.
   (her 2026-10-24: "this needs to load on all iPhone models … and old Android") — checked by device-check's compat audit. */
{
  const CQ_POLYFILL = `<script>(function(){if(window.CSS&&CSS.supports&&CSS.supports('width','1cqw'))return;var sel='.phone-media,.mac-media,.browser';
function fit(e){var cs=getComputedStyle(e);e.style.setProperty('--cqw',(e.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight))/100+'px')}
var ro=window.ResizeObserver?new ResizeObserver(function(es){es.forEach(function(x){fit(x.target)})}):null,seen=[];
function scan(){var l=document.querySelectorAll(sel);for(var i=0;i<l.length;i++){fit(l[i]);if(ro&&seen.indexOf(l[i])<0){ro.observe(l[i]);seen.push(l[i])}}}
scan();document.addEventListener('DOMContentLoaded',scan);addEventListener('load',scan);addEventListener('resize',scan)})()</script>`;
  /* OLDER BROWSERS, part 2: a safe rewrite of the shipped CSS (styles.css and every page's <style>):
     - a rule whose selector list mixes plain selectors with :focus-visible / :has() is split in two — older
       engines drop a WHOLE rule over one unknown selector, which took hover styles down with focus rings;
     - every svh/dvh/lvh height gets a plain vh line before it (older engines keep the line they understand);
     - mask / backdrop-filter without its -webkit- twin gets the twin.
     Comments are stripped first (they're for the source, not the browser). */
  function cssCompat(css) {
    css = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const topSplit = (s, ch) => { const out = []; let d = 0, q = null, last = 0;
      for (let i = 0; i < s.length; i++) { const c = s[i];
        if (q) { if (c === q && s[i - 1] !== '\\') q = null; continue; }
        if (c === '"' || c === "'") q = c; else if (c === '(' || c === '[') d++; else if (c === ')' || c === ']') d--;
        else if (c === ch && d === 0) { out.push(s.slice(last, i)); last = i + 1; } }
      out.push(s.slice(last)); return out; };
    const findTop = (s, from) => { let q = null; for (let i = from; i < s.length; i++) { const c = s[i];
        if (q) { if (c === q && s[i - 1] !== '\\') q = null; continue; } if (c === '"' || c === "'") q = c; else if (c === '{' || c === ';' || c === '}') return i; } return -1; };
    const close = (s, open) => { let d = 0, q = null; for (let i = open; i < s.length; i++) { const c = s[i];
        if (q) { if (c === q && s[i - 1] !== '\\') q = null; continue; } if (c === '"' || c === "'") q = c; else if (c === '{') d++; else if (c === '}' && --d === 0) return i; } return s.length - 1; };
    const decls = body => topSplit(body, ';').map(d => {
      const k = d.indexOf(':'); if (k < 0) return d; const prop = d.slice(0, k).trim(), val = d.slice(k + 1);
      if (prop.startsWith('--')) return d;
      const add = [];
      if (/\d[sdl]vh\b/.test(val)) add.push(prop + ':' + val.replace(/(\d)[sdl]vh\b/g, '$1vh'));
      if (/^(mask|mask-image|mask-size|mask-position|mask-repeat|mask-composite|backdrop-filter)$/.test(prop) && !body.includes('-webkit-' + prop + ':'))
        add.push('-webkit-' + prop + ':' + val);
      return add.concat(d.trim()).join(';');
    }).join(';');
    const rules = s => { let out = '', i = 0;
      while (i < s.length) { const k = findTop(s, i); if (k < 0) { out += s.slice(i); break; }
        if (s[k] !== '{') { out += s.slice(i, k + 1); i = k + 1; continue; }
        const pre = s.slice(i, k), end = close(s, k), body = s.slice(k + 1, end), p = pre.trim();
        if (p.startsWith('@')) out += pre + '{' + (/^@(media|supports|container|layer|document)/.test(p) ? rules(body) : body) + '}';
        else { const b = decls(body), sels = topSplit(pre, ','), risky = sels.filter(x => /:focus-visible|:has\(/.test(x)), safe = sels.filter(x => !/:focus-visible|:has\(/.test(x));
          out += risky.length && safe.length ? safe.join(',') + '{' + b + '}' + risky.join(',') + '{' + b + '}' : pre + '{' + b + '}'; }
        i = end + 1; }
      return out; };
    return rules(css);
  }
  
  const walk = d => fs.readdirSync(d).forEach(f => {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) { if (!/^(studies|vendor|spotify-mix-prototype)$/.test(f)) walk(p); return; }   // the prototype ships byte-for-byte as built
    if (!/\.(css|html)$/.test(f)) return;
    let s = fs.readFileSync(p, 'utf8');
    /* idempotent: the 1cqw inside an already-rewritten var(--cqw, 1cqw) and the measurer's own '1cqw' test are left
       alone. Files copied unchanged (design-systems) are walked again on every LOCAL build, and the old pattern wrapped
       them one level deeper each time (found 2026-10-29); Vercel builds once, from clean */
    s = s.replace(/(?<!var\(--cqw, |')(-?\d*\.?\d+)cqw\b/g, 'calc($1 * var(--cqw, 1cqw))');
    if (f.endsWith('.css')) s = cssCompat(s);
    else {
      s = s.replace(/<style([^>]*)>([\s\S]*?)<\/style>/g, (m, a, b) => '<style' + a + '>' + cssCompat(b) + '</style>');
      // every page gets the measurer: the frames' cqw sizes usually live in styles.css, not in the page itself
      if (!s.includes("CSS.supports('width','1cqw')")) s = s.includes('</body>') ? s.replace('</body>', CQ_POLYFILL + '\n</body>') : s + CQ_POLYFILL;
    }
    fs.writeFileSync(p, s);
  });
  walk(DIST);
}

/* LOCAL REVIEW ONLY (2026-11-22, her: "why cant i explore the site. when I click on stuff it goes back to old stuff"): while the new
   case-study drafts live on their own server (case-study-drafts, :4191), data/review-links.local.json maps a page to its new draft so
   clicking around the site opens the new work. The file is git-ignored: delete it and every link is back to normal; it can never ship. */
{
  const rl = path.join(ROOT, 'data', 'review-links.local.json');
  if (fs.existsSync(rl)) {
    const map = JSON.parse(fs.readFileSync(rl, 'utf8'));
    for (const f of fs.readdirSync(DIST).filter(f => f.endsWith('.html'))) {
      const p = path.join(DIST, f); let h = fs.readFileSync(p, 'utf8'), n = 0;
      for (const [from, to] of Object.entries(map)) h = h.replace(new RegExp(`href="${from.replace('.', '\\.')}(#[^"]*)?"`, 'g'), (m, hash) => (n++, `href="${to}${hash || ''}"`));
      if (n) fs.writeFileSync(p, h);
    }
    console.log('review links (local only):', Object.keys(map).join(', '));
    /* the A/B/C day-look switch (her 2026-11-22: "i cant see a difference with abc, I need to see it on the big screen. i just want to
       navigate the full website with all the new changes"): full-size, pinned bottom-left, remembered while she clicks around. Local only. */
    /* HANG LOOK (her 2026-11-23: "The hanging avatar feels like a different treatment ... than the normal avatar"): NOW / COLOUR (the hang
       sheets graded to her walk, assets/clay/graded/) / STEPPED (that, and pose changes cut like her walk instead of blending). Read by
       stickman.js from html[data-hang], set in the <head> so it is there before her frames load; a pick reloads the page. Never on Vercel */
    const HANG = false; // retired 2026-11-24: her pick was NOW ("I don't see any difference"), and she asked for decided switches to leave the screen
    const HANG_SW = HANG ? `<div class="rv-sw rv-hang" role="group" aria-label="Hanging look"><span>HANG LOOK</span><button type="button" data-g="">NOW</button><button type="button" data-g="colour">COLOUR</button><button type="button" data-g="step">STEPPED</button></div>` : '';
    const HANG_HEAD = HANG ? `<script>try{var mkHg=localStorage.getItem('mk-review-hang');if(mkHg)document.documentElement.setAttribute('data-hang',mkHg)}catch(e){}</script>` : '';
    const HANG_JS = HANG ? `(function(){var K='mk-review-hang',cur=document.documentElement.getAttribute('data-hang')||'';document.querySelectorAll('.rv-hang button').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.g===cur));
 b.addEventListener('click',function(){if(b.dataset.g===cur)return;try{if(b.dataset.g)localStorage.setItem(K,b.dataset.g);else localStorage.removeItem(K)}catch(e){}location.reload()})})})();` : '';
    /* ICON SPOT (her 2026-12-02: "The icons used to by at the top left corner"): A = icon right above its title (bottom-left), B = icon in each
       card's top-left corner. Sets html[data-pzi]; remembered while she clicks around. Local only; retire it once she picks. */
    const PZI_SW = `<div class="rv-sw rv-pzi" role="group" aria-label="Puzzle icon spot" data-target=".pz3"><span>ICON SPOT</span><button type="button" data-p="now">A</button><button type="button" data-p="b">B</button></div>`;
    const SW = `<div class="rv-sws">${HANG_SW}${PZI_SW}</div>
<style>.rv-sws{position:fixed;left:16px;bottom:16px;z-index:2147483100;display:flex;flex-direction:column;align-items:flex-start;gap:8px}
/* SLIDE IN (her 2026-11-24: "when you come on a page, the toggles for the, the asks should kind of slide in from the left and onto the screen, like boom, boom, or how many ever there are … so that you can kind of see the motion and know that, ooh, that's what I need to consider"): each review switch slides in from the left once the page is there, one after another */
.rv-sws>*{animation:rv-in .6s cubic-bezier(.2,.9,.3,1.25) both}.rv-sws>:nth-child(1){animation-delay:0.60s}.rv-sws>:nth-child(2){animation-delay:0.77s}.rv-sws>:nth-child(3){animation-delay:0.94s}.rv-sws>:nth-child(4){animation-delay:1.11s}.rv-sws>:nth-child(5){animation-delay:1.28s}.rv-sws>:nth-child(6){animation-delay:1.45s}.rv-sws>:nth-child(7){animation-delay:1.62s}.rv-sws>:nth-child(8){animation-delay:1.79s}
@keyframes rv-in{from{opacity:0;transform:translateX(-72px)}}

.dg .rv-sws{top:64px;bottom:auto}
.rv-sw{display:flex;align-items:center;gap:4px;padding:5px 5px 5px 14px;border-radius:999px;background:rgba(22,26,36,.9);color:#fff;font:600 12px/1 'Plus Jakarta Sans',system-ui,sans-serif;letter-spacing:.08em;box-shadow:0 10px 30px -12px rgba(0,0,0,.5)}
.rv-sw span{margin-right:6px;opacity:.8}.rv-sw button{all:unset;cursor:pointer;display:grid;place-items:center;min-width:32px;padding:0 8px;box-sizing:border-box;height:32px;border-radius:999px}
.rv-sw button[aria-pressed=true]{background:#fff;color:#161a24}.rv-sw button:focus-visible{outline:2px solid #fff;outline-offset:2px}</style>
<script>/* CLAY, BY DAY retired: her pick 2026-11-23 "Clay by day is a" (no grade) */
(function(){var h=document.documentElement,K='mk-review-brands';function v(){try{return localStorage.getItem(K)||'a'}catch(e){return 'a'}}
function paint(x){if(x==='a')h.removeAttribute('data-brands');else h.setAttribute('data-brands',x);document.querySelectorAll('.rv-brands button').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.b===x))})}
document.querySelectorAll('.rv-brands button').forEach(function(b){b.addEventListener('click',function(){try{localStorage.setItem(K,b.dataset.b)}catch(e){}paint(b.dataset.b)})});paint(v())})();
/* GALLERY switch retired: her pick 2026-11-22 "gallery b" */
/* GALLERY BACK retired: her pick 2026-11-23, a plain blur */
/* SPOTIFY CARD retired: her pick 2026-11-23, the film */
/* SLIDER ICON retired: her pick 2026-11-23, the paper plane */
/* DAY/NIGHT CARRIES into the case studies (her 2026-11-22: "the state should carry when i click on cards"): the drafts live on another
   port (their own storage), so the link takes the look along */
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href]');if(!a)return;var u;try{u=new URL(a.href,location.href)}catch(_){return}
 if(u.pathname===location.pathname&&u.port===location.port)return;if(u.port!=='4191'&&!/\.html$/.test(u.pathname))return;
 u.searchParams.set('look',document.documentElement.getAttribute('data-theme')==='night'?'dark':'day');a.href=u.href},true);
(function(){var h=document.documentElement,K='mk-review-hov';try{localStorage.removeItem(K)}catch(e){}function v(){return 'a'}
function paint(x){if(x==='a')h.removeAttribute('data-hov');else h.setAttribute('data-hov',x);document.querySelectorAll('.rv-hov button').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.h===x))})}
document.querySelectorAll('.rv-hov button').forEach(function(b){b.addEventListener('click',function(){try{localStorage.setItem(K,b.dataset.h)}catch(e){}paint(b.dataset.h)})});paint(v())})();
(function(){var h=document.documentElement,K='mk-review-knob';function v(){try{return localStorage.getItem(K)||'a'}catch(e){return 'a'}}
function paint(x){if(x==='a')h.removeAttribute('data-knob');else h.setAttribute('data-knob',x);document.querySelectorAll('.rv-knob button').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.k===x))})}
document.querySelectorAll('.rv-knob button').forEach(function(b){b.addEventListener('click',function(){try{localStorage.setItem(K,b.dataset.k)}catch(e){}paint(b.dataset.k)})});paint(v())})();
/* DEPTH retired: her pick 2026-11-23, B (PHONE_CSS) */
/* READABILITY options 2026-11-23: PHONE PANEL switch retired 2026-11-24 (its A styles were gone, so it did nothing; she asked for undecided-looking switches to leave the screen) */
[['ppan','.rv-ppan'],['pzi','.rv-pzi']].forEach(function(s){var h=document.documentElement,K='mk-review-'+s[0],bs=document.querySelectorAll(s[1]+' button');
function v(){try{return localStorage.getItem(K)||'now'}catch(e){return 'now'}}
function paint(x){if(x==='now')h.removeAttribute('data-'+s[0]);else h.setAttribute('data-'+s[0],x);bs.forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.p===x))})}
bs.forEach(function(b){b.addEventListener('click',function(){try{localStorage.setItem(K,b.dataset.p)}catch(e){}paint(b.dataset.p)})});paint(v())});
${HANG_JS}</script>`;
    for (const f of fs.readdirSync(DIST).filter(f => f.endsWith('.html'))) {
      const p = path.join(DIST, f), h = fs.readFileSync(p, 'utf8');
      if (h.includes('</body>') && !h.includes('class="rv-sw')) fs.writeFileSync(p, h.replace('</body>', SW + '\n</body>').replace('</head>', HANG_HEAD + '</head>'));
    }

  }
}
/* THE DIVIDER CURVES UP INTO THE PAGE EDGES (her 2026-11-23: "design the divider so that it almost like curves up and she can like run up
   and get up to the wall"; her pick of the review options, "A, 38px"). The hairline under the hero (.brands-head's border-top) is drawn as
   ONE svg path from page edge to page edge: flat, then a quarter-circle up into each edge, then a short lip 0.6R straight up it.
   THE CORNER IS ONE OF HERS ("it should sort of echo the other corner radii that I have in my design system ... part of like a family";
   "what fits like the corner radius ... mathematically?"): concentric with her panels, her rule and Apple's (an outer corner = the inner
   corner + the gap between them). The line wraps the page edge with the .panel (--r-media 14) inside it, so R = the panel's radius + its
   inset from the page edge, measured live: 14 + 24 = 38 on phones (320-390), capped at 40 so wide screens (inset 48 → 62, 148 → 162) keep
   a tight corner. Her scale for reference: 12 · 14 --r-media · 16/20 · 18 --r-card · 24 · 999 --r-pill.
   stickman.js reads this drawn path (svg.mk-div inside the rule) as her floor: she walks up the curve and does her wall rebound off the
   edge. The border keeps its width (stickman finds the rule by it) and only goes transparent once the path is drawn (html[data-divider]),
   so without JS the plain border stays. The flat run sits on the device pixel the border would have snapped to: one crisp row at any DPR.
   Same ink as the border (--line), day and night. */
{
  const ip = path.join(DIST, 'index.html');
  let h = fs.readFileSync(ip, 'utf8');
  if (h.includes('class="brands-head') && !h.includes('mk-div')) {
    const DIV = `<style>html[data-divider] .brands-head{position:relative;border-top-color:transparent}
.mk-div{display:none}html[data-divider] .mk-div{display:block;position:absolute;pointer-events:none;overflow:visible;fill:none;stroke:var(--line);stroke-width:1px}</style>
<script>(function(){var h=document.documentElement,hd=document.querySelector('.brands-head');if(!hd||!document.createElementNS)return;
var NS='http://www.w3.org/2000/svg',sv=document.createElementNS(NS,'svg'),pa=document.createElementNS(NS,'path'),KQ=.5523;sv.setAttribute('class','mk-div');sv.setAttribute('aria-hidden','true');sv.setAttribute('focusable','false');sv.appendChild(pa);hd.appendChild(sv);
var dfs=document.createElementNS(NS,'defs'),mk=document.createElementNS(NS,'mask'),mr=document.createElementNS(NS,'rect'),gr=document.createElementNS(NS,'linearGradient'),tL=document.createElementNS(NS,'polygon'),tR=document.createElementNS(NS,'polygon');
mk.id='mk-div-fade';mk.setAttribute('maskUnits','userSpaceOnUse');gr.id='mk-div-tip';gr.setAttribute('gradientUnits','userSpaceOnUse');gr.setAttribute('x1',0);gr.setAttribute('x2',0);
[[0,1],[.4,1],[.75,.45],[1,0]].forEach(function(o){var st=document.createElementNS(NS,'stop');st.setAttribute('offset',o[0]);st.setAttribute('stop-color','#fff');st.setAttribute('stop-opacity',o[1]);gr.appendChild(st)});
mr.setAttribute('fill','#fff');tL.setAttribute('fill','url(#mk-div-tip)');tR.setAttribute('fill','url(#mk-div-tip)');
dfs.appendChild(gr);mk.appendChild(mr);mk.appendChild(tL);mk.appendChild(tR);dfs.appendChild(mk);sv.insertBefore(dfs,pa);pa.setAttribute('mask','url(#mk-div-fade)');
function draw(){var hr=hd.getBoundingClientRect(),V=h.clientWidth,D=devicePixelRatio||1,sn=Math.round(hr.top*D)/D-hr.top,
 p=document.querySelector('.panel'),b=p&&p.getBoundingClientRect(),r0=p&&parseFloat(getComputedStyle(p).borderTopLeftRadius)||14,
 r=Math.min(40,r0+(b&&b.width?Math.max(0,b.left):24)),e=.5,top=1.6*r,pad=Math.ceil(top+2),k=r-KQ*r;
 var f=function(x,u){return x+' '+(pad+.5-u)},g=function(x,u){return (V-x)+' '+(pad+.5-u)};
 sv.style.left=(-hr.left)+'px';sv.style.top=(-1-pad+sn)+'px';sv.setAttribute('width',V);sv.setAttribute('height',pad+2);
 pa.setAttribute('d','M'+f(e,top)+'L'+f(e,r)+'C'+f(e,k)+' '+f(e+k,0)+' '+f(e+r,0)+'L'+g(e+r,0)+'C'+g(e+k,0)+' '+g(e,k)+' '+g(e,r)+'L'+g(e,top));
 /* the lips end in a point that fades out (her 2027-01-01: "a shiny point and then maybe a very gradient at the tip, so it's almost
    dissipating into the end"): the stroke shows through a mask that is whole below the corners and, up each lip, a wedge 2.4px wide at
    the corner narrowing to nothing at the tip (the 1px stroke thins over the lip's top half) whose ink fades out over the same run */
 var y0=pad+.5-r,yT=pad+.5-top,w=1.2;mr.setAttribute('x',-4);mr.setAttribute('y',y0);mr.setAttribute('width',V+8);mr.setAttribute('height',pad+4);
 gr.setAttribute('y1',y0);gr.setAttribute('y2',yT);
 tL.setAttribute('points',(e-w)+','+y0+' '+(e+w)+','+y0+' '+e+','+yT);tR.setAttribute('points',(V-e-w)+','+y0+' '+(V-e+w)+','+y0+' '+(V-e)+','+yT);
 if(!h.hasAttribute('data-divider'))h.setAttribute('data-divider','a')}
addEventListener('resize',draw);addEventListener('load',draw);hd.addEventListener('transitionend',draw);if(window.ResizeObserver)new ResizeObserver(draw).observe(document.body);draw()})();</script>`;
    fs.writeFileSync(ip, h.replace('</body>', DIV + '\n</body>'));
  }
}
/* the three AI tools' names + her one lines: ONE copy, shared by the home band and the /demo/<tool> pages */
const TOOL_COPY = {
  editor: ['Editor', 'Granular editing for taste'],   // her words 2026-12-01 (was "Click any text on a page and rewrite it in place.")
  phone: ['Mobile editing', 'Easier editing directly on your phone'],   // name: her words 2026-12-01 (was "Mobile website editor")   // her words 2026-12-01 (was "Making mobile website editing easier.")
};
    /* AI TOOLS, reimagined (her 2026-11-23: "clear, simple, not very noisy ... just tools I've coded ... showcase it very differently, not
   traditionally, just creatively"; "you're showing me random screens ... I kind of just want to see the tools and hover over them and it
   gives me like a quick sentence"; "you've put the AI tool still in the traditional case study format ... I want to reimagine how we
   might present AI tools on the page"). THE REAL SITE since 2026-11-23 (her: "You never fixed AI tools with the instructions that I gave you": the switch defaulted to the old card). AI tools leaves
   the case-study deck and list and gets its own quiet band after them: the three tools as their OWN interfaces (the editor's panel, the
   taste sliders moving by themselves, the zoom demo's camera easing onto a click); hover / focus shows the name + her one line (always
   shown on touch screens). Her renames 2026-11-23: Tweaker → "Taste sliders"; Zoom demo → "Video editor" ("I feel like I made
   like a video editor"). No DRAFT pills on the page, ever ("why do you have these random draft pills ... remove those"). Injected into dist/index.html on every build. */
{
  const ip = path.join(DIST, 'index.html');
  let h = fs.readFileSync(ip, 'utf8');
  const T = 'assets/case-studies/ai-tools/';
  /* her 2026-11-23: "when you click on the AI tools, I want you to be able to demo each tool" -> the tile is a button that opens the try-it demo (tool-demos.js); the name still links to the tools page */
  const tool = (id, name, line, vis) => `<figure class="tb-tool" data-tool="${id}"><div class="tb-vis">${vis}<button type="button" class="tb-open" aria-label="Try ${name}" aria-haspopup="dialog"></button></div><figcaption><a href="ai-tools.html#${id}">${name}</a>`
    + `<span>${line}</span></figcaption></figure>`;
const PZ_DIR = path.join(ROOT, 'assets/case-studies/ai-tools/puzzle/gen');
  /* each look (her 2026-12-02: "I want them to kind of be connected so that they form like a full thing ... fun puzzle pieces"): [switch value, file, hotspots as % of the picture (left, top, width, height) for editor, phone, video editor, train, to-do, measured on each picture] */
  const PZ_STYLES = [['', 'f1-flat-disc.png', [[29.5, 13.4, 18, 35], [48, 12.5, 20, 37], [55, 35, 17, 37], [29, 47, 20, 36], [44, 55, 22, 32]], 1.03],
    ['pebble', 'f2-flat-pebble.png', [[28, 15, 21, 33], [50, 14, 20, 33], [51.5, 45, 20, 37], [27.5, 50, 23, 34], [40.5, 38, 16.5, 26]], 1.03],
    ['tile', 'f3-flat-tile.png', [[28.5, 12, 18, 32], [28.5, 45, 21, 40], [46.5, 12, 23.5, 36], [48.5, 52, 18, 32], [64.5, 30, 22.5, 40]], 1.03],
    ['cloud', 'f4-paper-cloud.png', [[27, 29, 18, 26], [42, 16, 20, 33], [55, 31, 24, 33], [20, 49, 26, 31], [45.5, 57, 33, 23]], 1.03]]   /* her 2026-12-02 "a little bit less 3D so it kind of fits with my website": the FLAT looks */
    .filter(x => fs.existsSync(path.join(PZ_DIR, x[1]))).map(([k, f, hot, b]) => ({ k, src: T + 'puzzle/gen/' + f, hot, b }));   /* b = brightness that lifts each picture's cream ground to the page's, so multiply leaves no box */
  const PZ_TOOLS = [['editor', 'Try ' + TOOL_COPY.editor[0]], ['phone', 'Try ' + TOOL_COPY.phone[0]], ['train', 'Open How I train AI'], ['todo', 'Open To-do list']];
  const PZ_HTML = PZ_STYLES.length ? `<div class="tb-pzg"><div class="tb-pzg-in"><img alt="" decoding="async" loading="lazy">${PZ_TOOLS.map(([id, l]) => `<button type="button" class="tb-hot" data-tool="${id}" aria-label="${l}"></button>`).join('')}</div></div>` : '';
  const PZ_JS = `<script>(function(){var s=document.getElementById('ai-tools-band'),box=s&&s.querySelector('.tb-pzg');if(!box)return;var img=box.querySelector('img'),H=[].slice.call(box.querySelectorAll('.tb-hot')),ST=${JSON.stringify(PZ_STYLES)},de=document.documentElement;
function set(){if(s.dataset.lay!=='puzzle')return;var k=de.dataset.pzs||'',st=ST.filter(function(x){return x.k===k})[0]||ST[0];if(img.getAttribute('src')!==st.src)img.src=st.src;img.style.setProperty('--pzb',st.b);H.forEach(function(b,i){var h=st.hot[i];b.style.cssText='left:'+h[0]+'%;top:'+h[1]+'%;width:'+h[2]+'%;height:'+h[3]+'%'})}
new MutationObserver(set).observe(de,{attributes:true,attributeFilter:['data-pzs']});new MutationObserver(set).observe(s,{attributes:true,attributeFilter:['data-lay']});set();
box.addEventListener('click',function(e){var b=e.target.closest('.tb-hot');if(!b)return;var o=s.querySelector('.tb-tool[data-tool="'+b.dataset.tool+'"] .tb-open');if(o)o.click()})})();</script>`;
  const BAND = `<script>/* NEW: take AI tools out of the case-study deck + list before app.js counts the cards (it is the last card, so the others keep their numbers) */
(function(){document.documentElement.dataset.ats='new';
var c=document.querySelector('.scard[data-brand=ai-tools]'),n=c&&c.dataset.i;if(c)c.remove();var b=n!=null&&document.querySelector('.sdeck-progress button[data-i="'+n+'"]');if(b)b.remove();
var w=document.querySelector('.w-name[data-brand=ai-tools]'),li=w&&w.closest('.wproject');if(li)li.remove()})();</script>
<section id="ai-tools-band" class="tb" aria-labelledby="tb-h">
  <h2 class="section-title" id="tb-h">My AI tools</h2>
  <div class="tb-row">
${tool('editor', ...TOOL_COPY.editor, `<img src="${T}editor-tool.jpg?v=3" alt="The editor: a heading selected on a card with rulers along its edges, the style panel beside it, and the tools ADD TEXT, CALL OUT, SNAP, RULERS and RESET" loading="lazy" decoding="async">`)}
${/* her 2026-11-24: "I didn't see the mobile website editor in my Ai tool set up". Name + line = her words ("Making mobile website editing
   easier"). Picture = the real vote bubble on iPhone Safari, in her iPhone bezel; tap → tool-demos.js phone() */
  tool('phone', ...TOOL_COPY.phone, `<div class="phone-media"><div class="phone">${['l action', 'l volup', 'l voldn', 'r power', 'r camera'].map(c => `<span class="phone-btn ${c}" aria-hidden="true"></span>`).join('')}<div class="phone-screen"><img src="${T}phone-edit.jpg?v=3" alt="The Mobile editing demo up close: the TAP and SWAP toggles under the before and after dashboard card, HALO picked" loading="lazy" decoding="async"></div><span class="phone-island" aria-hidden="true"></span></div></div>`)}
${/* Video editor removed 2026-12-02 (her: "Can you just drop the video editor from my entire thing? Like, I kind of hate it.") */''}${/* HOW I TRAIN AI as the 4th tool (her 2026-12-01: "how I train AI, that's like a tool, right, in itself … like a design system"): the card opens
   train-ai/, a vertical scroll of before/afters with the math drawn on. Picture = the nested-corner lesson, after. Line under the name: her words 2026-12-01 ("Design principles, rules and skills") */''}<figure class="tb-tool" data-tool="train"><div class="tb-vis tb-train"><svg viewBox="0 0 400 300" aria-hidden="true"><rect x="70" y="50" width="260" height="200" rx="32" class="tt-o"/><rect x="82" y="62" width="236" height="120" rx="20" class="tt-i"/><path d="M82 82a20 20 0 0 1 20-20" class="tt-a"/><path d="M70 82a32 32 0 0 1 32-32" class="tt-a"/><text x="200" y="222" text-anchor="middle" class="tt-t">32 = 20 + 12</text></svg><a class="tb-open" href="train-ai/" aria-label="Open How I train AI"></a></div><figcaption><a href="train-ai/">How I train AI</a><span>Design principles, rules and skills</span></figcaption></figure>${/* TO-DO LIST as the 5th tool (her 2026-12-02: "I think my to-do list is a skill ... it's like a tool ... make it fake stuff"): the card opens todo-demo/, an example list built from made-up asks. Line under the name is MINE, listed for her OK. */''}<figure class="tb-tool" data-tool="todo"><div class="tb-vis tb-todo"><svg viewBox="0 0 400 300" aria-hidden="true"><rect x="70" y="40" width="260" height="220" rx="20" class="td-c"/><rect x="98" y="72" width="110" height="12" rx="6" class="td-h"/><rect x="98" y="108" width="20" height="20" rx="6" class="td-k"/><path d="M103 118 l4 4 8-8" class="td-m"/><rect x="132" y="112" width="150" height="12" rx="6" class="td-l"/><rect x="98" y="148" width="20" height="20" rx="6" class="td-b"/><rect x="132" y="152" width="120" height="12" rx="6" class="td-l"/><rect x="98" y="188" width="20" height="20" rx="6" class="td-b"/><rect x="132" y="192" width="168" height="12" rx="6" class="td-l"/><rect x="98" y="228" width="72" height="10" rx="5" class="td-l"/></svg><a class="tb-open" href="todo-demo/" aria-label="Open To-do list"></a></div><figcaption><a href="todo-demo/">To-do list</a><span>More than three asks becomes a list</span></figcaption></figure>
  </div>
  ${PZ2.html(T)}${PZ3.html(T)}
  <div class="tb-bg" aria-hidden="true"><span class="tb-giant">AI tools</span></div>
</section>`;   /* E · PUZZLE: each tool's puzzle-piece picture, shown only in that layout */   /* the separate TRAIN band is now the 4th tool's own page (train-ai/) */
  /* HIDDEN ON THE LIVE SITE for now (her 2026-11-23 push: "Hide it this push" while the hi-fi demos are rebuilt): on Vercel only the
     card-removal script ships (AI tools is not a case study), not the band, its CSS or the demo scripts. Local builds show it all.
     Set AI_TOOLS_LIVE to true when she has tried and approved the demos. */
  const AI_TOOLS_LIVE = true, aiLive = AI_TOOLS_LIVE || !process.env.VERCEL;   /* LIVE 2026-12-02 (her: "push puzzle pieces without any of the hover stuff ... just the puzzle pieces and AI tools") */
  /* THE LOOK SHE PICKED (her 2026-12-02: "ship the colorful one, not the blue one" + "you can ship 3%"): H, the colourful three.js puzzle, tilt 3°. Set before any script reads it */
  h = h.replace('</head>', '<script>document.documentElement.dataset.orb||(document.documentElement.dataset.orb="h")</script>\n</head>');
  /* her 2026-12-03 "Why are there 2 AI tools sections": two builds ran at once and one added the band to a page the other had already finished. Once only. */
  if (!h.includes('id="ai-tools-band"')) h = h.replace('<section id="disciplines"', (aiLive ? BAND : BAND.slice(0, BAND.indexOf('<section id="ai-tools-band"'))) + '\n<section id="disciplines"');
  /* LAYOUT (her 2026-12-02, starting over: "Just come up with a bunch of fresh new layouts. I don't like that it's actually getting big when you hover. The slightly getting big is more than enough ... It's overstimulating"):
     one script for every layout. It names the layout on the section (data-lay, from her LAYOUT switch; laptops 1024px+ only, PUZZLE on
     phones too), fits the big background words, glides the SHELF, and pauses all motion off screen (.off). */
  h = h.replace('</body>', `<script>(function(){var s=document.getElementById('ai-tools-band');if(!s)return;var row=s.querySelector('.tb-row'),T=[].slice.call(row.querySelectorAll('.tb-tool')),de=document.documentElement,mq=matchMedia('(min-width:1024px)');
var MAP={'':'shelf',c:'drift',d:'shelf',e:'puzzle',f:'puzzle',g:'puzzle',i:'puzzle',h:'puzzle'},GI={c:'line',d:'line'},bg=s.querySelector('.tb-bg'),g=s.querySelector('.tb-giant'),cv;
var vis=0,run=0,last=0,v=1,hold=0,pos=0,dir=1,idle=0;
function lay(){var o=de.dataset.orb||'',l=mq.matches?(MAP[o]||MAP['']):(o==='e'||o==='h'||o==='i'?'puzzle':''),gi=GI[o];if(l)s.dataset.lay=l;else delete s.dataset.lay;if(gi)s.dataset.giant=gi;else delete s.dataset.giant;fit();
 row.scrollLeft=0;pos=0;dir=1;run=0;go()}
/* the big words fill the band top to bottom (her 2026-12-02: "it needs to be massive. Like it takes up the entire height" + her later "I don't like that you made it super skinny. It needs to follow the font and it needs to just be one line of text ... just make it AI tools"): one line, its tallest letter = band height, in her title's own weight (read from the title), its ink starting on her title's left edge; it pans slowly (16px a second) to show the rest */
function fit(){if(!s.dataset.giant)return;var h2=s.querySelector('.section-title'),hs=getComputedStyle(h2);g.style.fontWeight=hs.fontWeight;var H=bg.clientHeight,cs=getComputedStyle(g),t=g.textContent;cv=cv||document.createElement('canvas').getContext('2d');cv.font=hs.fontWeight+' 100px '+cs.fontFamily;
 var top=0;t.replace(/\s/g,'').split('').forEach(function(ch){top=Math.max(top,cv.measureText(ch).actualBoundingBoxAscent)});var m=cv.measureText(t[0]),cap=top/100,a=m.fontBoundingBoxAscent/100,d=m.fontBoundingBoxDescent/100,lsb=-m.actualBoundingBoxLeft/100;
 var F=H/cap,b=(F-(a+d)*F)/2+a*F,tf=parseFloat(hs.fontSize),hl=h2.getBoundingClientRect().left-bg.getBoundingClientRect().left;
 g.style.fontSize=F.toFixed(1)+'px';g.style.lineHeight=F.toFixed(1)+'px';g.style.top=(H-b).toFixed(1)+'px';g.style.left=(-lsb*F).toFixed(1)+'px';   /* her 2026-12-02 "so much space to like the left of the big AI ... the whole thing needs to be taken up": the ink starts at the band's very left edge, full height */
 var tr=Math.max(0,g.offsetWidth-2*lsb*F-bg.clientWidth);g.style.setProperty('--gx',-tr.toFixed(0)+'px');g.style.animationDuration=Math.max(30,tr/16).toFixed(0)+'s'}
document.fonts&&document.fonts.ready.then(fit);addEventListener('resize',fit);if(window.ResizeObserver)new ResizeObserver(fit).observe(bg);
/* NATIVE SIDEWAYS SCROLL in every layout (her 2026-12-02: "I feel like you should be able to horizontally scroll through all of the different demos"; her standing rule: no scroll-jacking): the row is an ordinary overflow-x scroller. The SHELF glides it by itself (10px a second, back and forth) only while nobody is touching it: any wheel / swipe / press / key stops the glide at once and it waits 8s after her last touch. */
function user(){idle=performance.now()+8000;v=0;row.classList.remove('glide')}   /* her touch wins at once: the glide stops dead (no easing out that could push against her) */
['wheel','touchstart','pointerdown','keydown'].forEach(function(n){row.addEventListener(n,user,{passive:true})});
row.addEventListener('scroll',function(){pos=row.scrollLeft},{passive:true});
function frame(now){if(!run)return;var dt=Math.min(.05,(now-last)/1000);last=now;var want=hold||s.dataset.giant||now<idle?0:1;v+=(want-v)*Math.min(1,dt*2.5);var max=row.scrollWidth-row.clientWidth;
 if(v>.02&&max>1){row.classList.add('glide');pos+=dir*v*10*dt;if(pos>=max){pos=max;dir=-1}if(pos<=0){pos=0;dir=1}row.scrollLeft=pos}else row.classList.remove('glide');requestAnimationFrame(frame)}
function go(){row.classList.toggle('off',!vis);if(run||!vis||s.dataset.lay!=='shelf')return;pos=row.scrollLeft;run=1;last=performance.now();requestAnimationFrame(frame)}
new IntersectionObserver(function(e){vis=e[0].isIntersecting;if(!vis)run=0;go()}).observe(row);
new MutationObserver(lay).observe(de,{attributes:true,attributeFilter:['data-orb']});
mq.addEventListener&&mq.addEventListener('change',lay);
row.addEventListener('pointerover',function(e){hold=e.target.closest('.tb-tool')?1:0});
row.addEventListener('focusin',function(){hold=1});
row.addEventListener('focusout',function(){hold=0});
row.addEventListener('pointerleave',function(){hold=0});
s.classList.add('arr');new IntersectionObserver(function(e){e.forEach(function(x){if(x.intersectionRatio>=.12)s.classList.add('in');else if(!x.isIntersecting)s.classList.remove('in')})},{threshold:[0,.12]}).observe(s);
lay()})();</script>\n</body>`);
  /* local review switches on the home page (her component, tools/sync-review-switch.py → review-home.html); never on Vercel (toggles never go live) */
  if (!process.env.VERCEL && fs.existsSync(path.join(ROOT, 'review-home.html'))) h = h.replace('</body>', fs.readFileSync(path.join(ROOT, 'review-home.html'), 'utf8') + '\n</body>');
  const TB_CSS = `<style>
.tb{--f:#fff;--ink:#161a24;--mut:#4f5866;width:min(1180px,calc(100vw - 48px));margin:0 auto;padding:96px 0 24px}
html[data-theme=night] .tb{--f:#1b1e24;--ink:#f3f4f6;--mut:#a9adb7}
.tb .section-title{margin:0 0 40px}
.tb-row{display:grid;grid-template-columns:repeat(5,1fr);gap:24px}   /* five tools since 2026-12-02 (To-do list) */   /* four tools since 2026-12-01 (How I train AI) */   /* three tools since 2026-11-24 (Mobile website editor joined): one row, no card alone on a second line */   /* two tools (her 2026-11-24: "the demo is literally the same between the editor and the taste slider thing ... We can just have one"; the tweaker tile came back 2026-11-23 and went again) */   /* two tools since 2026-11-23: her "the editor and the taste sliders are like the same tool" (the Editor demo now holds the taste-slider controls) */
.tb-tool{margin:0;display:flex;flex-direction:column;gap:18px}
.tb-vis{position:relative;container-type:inline-size;aspect-ratio:4/3;border-radius:18px;overflow:hidden;background:var(--f)}
.tb-vis{box-shadow:0 0 0 1px rgba(22,26,36,.06),0 18px 36px -24px rgba(20,40,60,.35)}html[data-theme=night] .tb-vis{box-shadow:0 0 0 1px rgba(255,255,255,.07)}   /* white cards lifted with her widget shadow, not grey on grey */
.tb-open{position:absolute;inset:0;z-index:1;margin:0;padding:0;border:0;background:none;border-radius:inherit;cursor:pointer}
.tb-open:focus-visible{outline:2px solid var(--ink);outline-offset:-4px}
.tb-vis .ts-demo{z-index:2;pointer-events:none}.tb-vis .ts-rows{pointer-events:auto}   /* the band's own sliders stay draggable in place; the rest of the tile opens the demo */
.tb-vis>.phone-media{width:62%;max-width:none;margin:0 auto;transform:translateY(-37%)}   /* the 4:3 tile frames the vote bubble + switch */
.tb-vis>img,.tb-vis>video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:left top;display:block}
/* the video editor IS a camera (her 2026-11-23: "I feel like I made a video editor"): viewfinder corners over the clip as it eases in */
/* her 2026-11-23: "the video editor does not actually look like a video editor" -> an editor view made from the real recording:
   preview window on top, under it the timeline (a filmstrip of the same clip, the camera's keyframes from its zoom-demo plan, a playhead that follows the clip) */
.ve-pre{position:absolute;left:17%;right:17%;top:5%;height:66%;border-radius:8px;overflow:hidden;background:#F0EBED;box-shadow:0 0 0 1px rgba(22,26,36,.12)}
html[data-theme=night] .ve-pre{box-shadow:0 0 0 1px rgba(243,244,246,.14)}
.ve-pre>video,.ve-pre>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.ve-tl{position:absolute;left:5%;right:5%;bottom:5%}
.ve-keys{position:relative;height:3.2cqw}
.ve-keys::before{content:'';position:absolute;left:0;right:0;top:50%;height:1px;background:var(--mut);opacity:.3}
.ve-keys i{position:absolute;top:50%;width:1.6cqw;height:1.6cqw;margin:-.8cqw 0 0 -.8cqw;background:var(--mut);transform:rotate(45deg);border-radius:.2cqw}
.ve-strip{display:flex;gap:2px;aspect-ratio:28/3}
.ve-strip b{flex:1;border-radius:3px;background:url(${T}zoom-demo-strip.jpg) 0 0/700% 100%}
${[0, 1, 2, 3, 4, 5, 6].map(i => `.ve-strip b:nth-child(${i + 1}){background-position:${(i / 6 * 100).toFixed(3)}% 0}`).join('')}
.ve-ph{position:absolute;left:0;right:0;top:0;bottom:-.7cqw;pointer-events:none;will-change:transform}
.ve-ph::before{content:'';position:absolute;left:-.25cqw;top:.7cqw;bottom:0;width:.5cqw;border-radius:.25cqw;background:var(--ink)}
.ve-ph::after{content:'';position:absolute;left:-.9cqw;top:0;width:1.8cqw;height:1.8cqw;border-radius:50%;background:var(--ink)}
.vf{position:absolute;inset:12%;pointer-events:none;--c:rgba(255,255,255,.92);
  background:linear-gradient(var(--c),var(--c)) top left/3.6cqw .5cqw,linear-gradient(var(--c),var(--c)) top left/.5cqw 3.6cqw,
  linear-gradient(var(--c),var(--c)) top right/3.6cqw .5cqw,linear-gradient(var(--c),var(--c)) top right/.5cqw 3.6cqw,
  linear-gradient(var(--c),var(--c)) bottom left/3.6cqw .5cqw,linear-gradient(var(--c),var(--c)) bottom left/.5cqw 3.6cqw,
  linear-gradient(var(--c),var(--c)) bottom right/3.6cqw .5cqw,linear-gradient(var(--c),var(--c)) bottom right/.5cqw 3.6cqw;background-repeat:no-repeat;
  filter:drop-shadow(0 .2cqw .5cqw rgba(0,0,0,.35))}
.tb-tool figcaption{display:flex;flex-direction:column;gap:6px;min-height:4.4em}
.tb-tool figcaption a{font:600 1.15rem/1.25 'Plus Jakarta Sans',system-ui,sans-serif;color:var(--ink);text-decoration:none;width:max-content}
.tb-tool figcaption a:hover,.tb-tool figcaption a:focus-visible{text-decoration:underline;text-underline-offset:4px}
.tb-tool figcaption span{font:300 1rem/1.5 'Plus Jakarta Sans',system-ui,sans-serif;color:var(--mut)}
.tb-train{display:grid;place-items:center}.tb-train svg{width:86%;height:auto}.tt-o{fill:#fff;stroke:#c9d3dc;stroke-width:1.5}.tt-i{fill:#e1e8f4}.tt-a{fill:none;stroke:#3a62ab;stroke-width:3;stroke-linecap:round}.tt-t{font:600 22px 'Plus Jakarta Sans',system-ui,sans-serif;fill:#3a62ab}
html[data-theme=night] .tt-o{fill:#262a33;stroke:#3a404c}
.tb-todo{display:grid;place-items:center}.tb-todo svg{width:86%;height:auto}.td-c{fill:#fff;stroke:#c9d3dc;stroke-width:1.5}.td-h{fill:#161a24}.td-l{fill:#dbe1e8}.td-b{fill:none;stroke:#9aa3ae;stroke-width:1.5}.td-k{fill:#3a62ab}.td-m{fill:none;stroke:#fff;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
html[data-theme=night] .td-c{fill:#262a33;stroke:#3a404c}html[data-theme=night] .td-h{fill:#e3e7ee}html[data-theme=night] .td-l{fill:#3a414d}html[data-theme=night] .td-b{stroke:#7d8592}html[data-theme=night] .td-k{fill:#8fb2f2}html[data-theme=night] .td-m{stroke:#1b1e24}html[data-theme=night] .tt-i{fill:#2b3550}html[data-theme=night] .tt-t{fill:#8fb2f2}html[data-theme=night] .tt-a{stroke:#8fb2f2}
.tr{padding-top:48px}
.tr .section-title{margin-bottom:12px}
.tr-sub{font:300 1.1rem/1.5 'Plus Jakarta Sans',system-ui,sans-serif;color:var(--mut);margin:0 0 40px}
.tr-row{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,1fr);gap:32px}
.tr-r{display:flex;flex-direction:column;gap:14px;margin:0}
.tr-ba{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.tr-ba figure{margin:0;display:flex;flex-direction:column;gap:6px}
.tr-ba .tr-v{position:relative;aspect-ratio:1;overflow:hidden;border-radius:12px;background:var(--f)}
.tr-ba video{position:absolute;left:0;top:-32%;width:200%;max-width:none;height:auto}   /* zoomed on TAP (115,197 of 480x340) so the glow reads */
.tr-ba figcaption{font:600 12px/1 'Plus Jakarta Sans',system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:var(--mut)}
.tr-q{margin:0;font:500 1.1rem/1.4 'Plus Jakarta Sans',system-ui,sans-serif;color:var(--ink)}
.tr-s{margin:0;font:300 1rem/1.5 'Plus Jakarta Sans',system-ui,sans-serif;color:var(--mut)}
.tr-s b{font-weight:600;color:var(--ink)}
@media (max-width:860px){.tr-sub{margin-bottom:28px}   /* sideways on phones, like the tools above (her 2026-11-25: "taking up a lot of space") */
.tr-row{display:flex;gap:16px;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;margin:0 -24px;padding:0 24px 4px;scroll-padding:0 24px;scrollbar-width:none;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch}
.tr-row::-webkit-scrollbar{display:none}.tr-r{flex:0 0 min(84%,360px);scroll-snap-align:start;scroll-snap-stop:always}}
/* the NAME is always there; only her one line waits for a hover (her 2026-11-23: "the names should be underneath each one regardless ... when I hover, then the subline pops up"), easing up, never popping */
@media (hover:hover){.tb-tool figcaption span{opacity:0;transform:translateY(-4px);transition:opacity .35s ease,transform .35s cubic-bezier(.2,.8,.2,1)}.tb-tool:hover figcaption span,.tb-tool:focus-within figcaption span{opacity:1;transform:none}}
/* SIDEWAYS ON PHONES (her 2026-11-25: "can we make my AI tool section like a horizontal scroll situation rather than like the vertical? Because
   I feel like it's just like taking up a lot of space"): one row that swipes, edge to edge, the next tool peeking in; native snap, one tool per swipe */

/* LAYOUT options, laptops 1024px+ (her LAYOUT switch; data-lay set by the LAYOUT script). Her 2026-12-02, in order: AI tools is its own
   section that fills the screen ("I don't want to see the other sections peeking out"), "the sublines get covered", "the grey thubmnails on
   the grey background ... looks so sad", "looks so off centered", "constant slow moving ... like in the DVD loading screen", the title left
   like her other sections, "I wanted all of them to have motion", then "start over ... fresh new layouts ... The slightly getting big is more
   than enough ... It's overstimulating". So in EVERY layout: title top left where her other titles sit, every name and line always showing,
   white cards with her soft shadow, slow motion that never stops the eye, hover = a small lift (never past 1.04), nothing ever overlaps. */
@media (min-width:1024px){
.tb{--head:calc(clamp(1.8rem,3.4vw,2.7rem) * 1.2 + var(--space) * 7);--stage:calc(100svh - var(--space) * 22 - var(--head));--lift:cubic-bezier(.2,.8,.2,1);
 --gs:calc((min(1240px,100vw) - var(--space) * 12) * .183);min-height:100svh;box-sizing:border-box;padding-top:calc(var(--space)*14);padding-bottom:calc(var(--space)*8)}
.tb>.section-title{margin:0 0 calc(var(--space)*7)}   /* 112 above, 56 below: the same as her other section titles */
.tb{--cw:calc(min(1240px,100vw) - var(--space) * 12);--gut:calc((100vw - min(1240px,100vw)) / 2 + var(--space) * 6)}
/* every layout's row is a native sideways scroller, edge to edge: it starts on her title's left edge and runs off the right of the screen;
   40px of air above and below inside it so a lifted card's shadow is never clipped; no visible scrollbar, snap to each tool */
.tb[data-lay] .tb-row{position:relative;width:100vw;margin:-40px 0 -40px calc(50% - 50vw);box-sizing:border-box;padding:40px var(--gut);min-height:calc(var(--stage) + 80px);
 overflow-x:auto;overflow-y:hidden;scroll-snap-type:x proximity;scroll-padding-inline:var(--gut);overscroll-behavior-x:contain;scrollbar-width:none}
.tb[data-lay] .tb-row::-webkit-scrollbar{display:none}
.tb[data-lay] .tb-tool{scroll-snap-align:start}
.tb[data-lay] .tb-tool figcaption span{opacity:1;transform:none}   /* her "the sublines get covered": every line always shows */
.tb[data-lay] .tb-tool figcaption{min-height:0}
.tb[data-lay] .tb-vis{transition:box-shadow .5s var(--lift)}
.tb[data-lay] .tb-tool:hover .tb-vis{box-shadow:0 0 0 1px rgba(22,26,36,.06),0 26px 44px -26px rgba(20,40,60,.45)}
html[data-theme=night] .tb[data-lay] .tb-tool:hover .tb-vis{box-shadow:0 0 0 1px rgba(255,255,255,.12),0 26px 44px -26px rgba(0,0,0,.7)}
.tb-row.off *,.tb-row.off *::before{animation-play-state:paused!important}   /* off screen: everything rests */

/* NOW · SHELF: the five tools in one row that runs off the right edge; it glides slowly sideways by itself (10px a second, back and
   forth) until she touches it, then it is hers (native scroll); a tool under the pointer lifts a little (1.04) and the glide eases to a stop */
.tb[data-lay=shelf] .tb-row{display:flex;align-items:center;gap:3.6vw}
.tb[data-lay=shelf] .tb-tool{flex:0 0 21vw;width:21vw;transition:scale .6s var(--lift)}
.tb[data-lay=shelf] .tb-tool:hover{scale:1.04}
/* D · the shelf under the big words SCROLLS SIDEWAYS by hand (her 2026-12-02 "Still can't horizontally scroll through option D"): native
   scrolling only (trackpad swipe, shift + wheel, finger), snapping card to card, first card on her title's left edge, no scrollbar */
.tb[data-lay=shelf][data-giant] .tb-row{display:flex!important;align-items:center;gap:calc(var(--space)*5);overflow-x:auto;overflow-y:hidden;overscroll-behavior-x:contain;scroll-snap-type:x mandatory;
 padding-inline:max(calc(var(--space)*6),calc((100vw - 1240px)/2 + var(--space)*6));scroll-padding-inline:max(calc(var(--space)*6),calc((100vw - 1240px)/2 + var(--space)*6));scrollbar-width:none;-webkit-mask-image:linear-gradient(90deg,#000 92%,transparent);mask-image:linear-gradient(90deg,#000 92%,transparent)}
.tb[data-lay=shelf][data-giant] .tb-row::-webkit-scrollbar{display:none}
.tb[data-lay=shelf][data-giant] .tb-tool{position:relative!important;top:auto!important;left:auto!important;translate:none!important;flex:0 0 21vw;scroll-snap-align:start}
.tb[data-lay=shelf] .tb-row.glide{scroll-snap-type:none}   /* snapping would undo each small glide step; it comes back the moment she scrolls */

/* C · DRIFT (and the big words, her 2026-12-02: "make it like super big, and then we make it like a background thing where it's like receded
   into the background and it's like a dull color in the back", "it needs to be massive. Like it takes up the entire height", "It needs to
   follow the font and it needs to just be one line of text ... just make it AI tools"). The five tools float in a gentle zigzag, each bobbing
   on its own slow path (14 to 20 seconds a loop, a few px, so they never touch); pointing at one stops it and lifts it a little. Behind them
   "AI tools" fills the band top to bottom, ink at 6%, panning slowly. D · the SHELF with the same big words behind it. */
.tb[data-lay=drift] .tb-row{display:grid;grid-template-columns:repeat(5,calc(var(--cw) * .235));column-gap:calc(var(--space)*5);align-content:center;align-items:start;z-index:1}
.tb[data-lay=drift] .tb-tool{gap:14px;animation:tb-bob var(--d) ease-in-out infinite;transition:scale .6s var(--lift)}
.tb[data-lay=drift] .tb-tool:nth-child(even){margin-top:calc(var(--space)*10)}
.tb[data-lay=drift] .tb-tool:hover{scale:1.04;animation-play-state:paused}
${[[16, -2], [19, -9], [14, -5], [20, -13], [17, -7]].map(([d, o], i) => `.tb[data-lay=drift] .tb-tool:nth-child(${i + 1}){--d:${d}s;animation-delay:${o}s}`).join('')}
@keyframes tb-bob{0%,100%{translate:0 0}25%{translate:3px -8px}50%{translate:0 -3px}75%{translate:-3px 7px}}   /* her 2026-12-02 "reduce the motion just a little bit": about two-thirds of the travel */
}
/* the big faint words, every width (C one line sliding slowly across, D three lines, still): her thinnest weight, ink at 6% */
.tb{isolation:isolate}
.tb-bg{display:none}
.tb[data-giant] .tb-bg{display:block;position:absolute;top:0;bottom:0;left:calc(50% - 50vw);width:100vw;overflow:hidden;pointer-events:none;z-index:-1}
.tb-giant{position:absolute;white-space:nowrap;font-family:var(--font-display);font-weight:400;letter-spacing:-.01em;color:rgba(22,26,36,.06);user-select:none}
html[data-theme=night] .tb-giant{color:rgba(243,244,246,.07)}
.tb[data-giant=line] .tb-giant{animation:tb-pan 60s ease-in-out infinite alternate}
@keyframes tb-pan{to{translate:var(--gx,0) 0}}
/* ONE THING MOVES (her 2026-12-02: "why are both the AI tools in the background and the widgets in the front moving? ... only one should really be moving, unless you are actually dragging around the widgets"): with the big background words, the words drift and the tools hold still (hover lift only) */
.tb[data-giant] .tb-tool,.tb[data-giant] .tb-vis>:not(.tb-open){animation:none!important}
/* (the grain band was tried and taken off 2026-12-02: "The grain feels a little weird ... You can take off the grain") */
/* the big words melt in at top and bottom (her 2026-12-02: "the tops and the bottoms of the letters should be like gradient faded out ... it's really harsh that randomly they just start") */
.tb[data-giant] .tb-bg{-webkit-mask-image:linear-gradient(to bottom,transparent 0,#000 30%,#000 70%,transparent 100%);mask-image:linear-gradient(to bottom,transparent 0,#000 30%,#000 70%,transparent 100%)}
.tb:has(.tb-row.off) .tb-giant{animation-play-state:paused}
@media (min-width:1024px){
}
/* PIECES (next, once she picks a look; not on the switch yet) (her 2026-12-02: "If you made all my AI tools like puzzle pieces, like literally puzzle pieces" ... then "I don't know why the
   puzzle pieces are super zoomed in ... simple and fun little puzzle pieces" with "the word title on there"): five separate puzzle-piece
   PICTURES (assets/case-studies/ai-tools/puzzle/<tool>.webp, each carrying its own title), a comfortable size, set in a loose row as if
   about to click together, each tipped a little and floating gently on its own slow loop (the one thing that moves); pointing at one stops it
   and lifts it 1.06. The words stay in the page for screen readers (and the button says "Try <name>"). Phones: the same pieces in her swipe row. */
.tb-pz{display:none}
.tb[data-lay=pieces] .tb-pz{display:block;position:absolute;inset:0;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 14px 16px rgba(20,40,60,.20));transition:filter .6s var(--lift,ease)}
html[data-theme=night] .tb[data-lay=pieces] .tb-pz{filter:drop-shadow(0 14px 18px rgba(0,0,0,.55))}
.tb[data-lay=pieces] .tb-tool:hover .tb-pz{filter:drop-shadow(0 22px 22px rgba(20,40,60,.24))}
.tb[data-lay=pieces] .tb-vis{aspect-ratio:1;overflow:visible;background:none;box-shadow:none!important;border-radius:0;container-type:normal}
.tb[data-lay=pieces] .tb-vis>:not(.tb-pz):not(.tb-open){display:none}
.tb[data-lay=pieces] figcaption{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}   /* the title is on the piece itself; the words stay for screen readers */
.tb[data-lay=pieces] .tb-tool{gap:0;transition:scale .6s var(--lift,ease);animation:tb-bob var(--d) ease-in-out infinite}
.tb[data-lay=pieces] .tb-tool:is(:hover,:focus-within){scale:1.06;animation-play-state:paused;z-index:2}
${[[-5, -14, 16, -2], [4, 12, 19, -9], [-3, -6, 14, -5], [6, 16, 20, -13], [-4, -10, 17, -7]].map(([r, y, d, o], i) => `.tb[data-lay=pieces] .tb-tool:nth-child(${i + 1}){rotate:${r}deg;margin-top:${y}px;--d:${d}s;animation-delay:${o}s}`).join('')}
@media (min-width:1024px){
.tb[data-lay=pieces] .tb-row{display:flex;align-items:center;gap:calc(var(--space)*3);--pzs:min(240px,(var(--cw) - var(--space) * 12) / 5)}
.tb[data-lay=pieces] .tb-tool{flex:0 0 var(--pzs);width:var(--pzs)}
}
@media (max-width:1023px){.tb[data-lay=pieces] .tb-tool{flex:0 0 min(62%,240px);padding:28px 0}}

/* E · PUZZLE, the group picture (her 2026-12-02: "use Flora and make this puzzle thing look cool. Give me different options, make it fun"):
   one generated picture of all five pieces with their titles, from her STYLE switch, shown whole (never cropped or zoomed), centred under
   her title, at most 900px wide and never taller than the band's free space; by day its off-white ground melts into the page (multiply),
   by night it sits on a soft rounded panel. Five invisible buttons over the pieces open each tool's demo, each named for screen readers. */
.tb-pzg{display:none}
.tb[data-lay=puzzle]{isolation:auto}
.tb[data-lay=puzzle] .tb-row{display:none!important}
.tb[data-lay=puzzle] .tb-pzg{display:grid;place-items:center}
.tb-pzg-in{position:relative;width:100%}
.tb-pzg-in>img{display:block;width:100%;height:auto;mix-blend-mode:multiply;filter:brightness(var(--pzb,1));
 -webkit-mask-image:linear-gradient(90deg,transparent,#000 9%,#000 91%,transparent),linear-gradient(transparent,#000 10%,#000 90%,transparent);-webkit-mask-composite:source-in;
 mask-image:linear-gradient(90deg,transparent,#000 9%,#000 91%,transparent),linear-gradient(transparent,#000 10%,#000 90%,transparent);mask-composite:intersect}   /* multiply alone left the picture's cream ground as a visible box (it is darker than the page); its edges now fade into the page, so no box is ever seen */
html[data-theme=night] .tb-pzg-in>img{-webkit-mask-image:none;mask-image:none;filter:none}
html[data-theme=night] .tb-pzg-in{border-radius:24px;overflow:hidden}html[data-theme=night] .tb-pzg-in>img{mix-blend-mode:normal}
.tb-hot{position:absolute;margin:0;padding:0;border:0;background:none;border-radius:28%;cursor:pointer}
.tb-hot:focus-visible{outline:2px solid #3a62ab;outline-offset:2px}html[data-theme=night] .tb-hot:focus-visible{outline-color:#8fb2f2}
@media (min-width:1024px){.tb[data-lay=puzzle] .tb-pzg{min-height:var(--stage)}.tb[data-lay=puzzle] .tb-pzg-in{width:min(100%,900px,calc(var(--stage) * 2752 / 1536))}}
.tb.arr>.tb-pzg{transition:opacity var(--motion-slow) var(--ease-enter) .14s,translate var(--motion-slow) var(--ease-enter) .14s}
.tb.arr:not(.in)>.tb-pzg{opacity:0;translate:0 24px}

/* ARRIVAL (her 2026-12-02: "The transition into the AI tools section just feels super, like, abrupt ... there needs to be some sort of, like,
   feeling of a different section" + "but it still needs to feel super cohesive"): the band arrives the way her other section titles do (her
   .fade: opacity + 24px rise, --motion-slow, --ease-enter), title first, then the tools, then the big background words fading up to their 6%;
   it re-arrives each time the band comes back on screen. No new colours, lines or effects. Only when the script runs (.arr). */
.tb.arr>.section-title,.tb.arr>.tb-row{transition:opacity var(--motion-slow) var(--ease-enter),translate var(--motion-slow) var(--ease-enter)}
.tb.arr>.tb-row{transition-delay:.14s}
.tb.arr:not(.in)>.section-title,.tb.arr:not(.in)>.tb-row{opacity:0;translate:0 24px}
.tb.arr .tb-giant{transition:opacity 1.6s var(--ease-enter) .2s}
.tb.arr:not(.in) .tb-giant{opacity:0}
/* TITLE WHERE THE OTHERS ARE (her 2026-12-02: "Why are you not moving the AI tools title anywhere? What are you doing?" + "even in all the options, it's still like in the middle, like, bro"): the band uses the same frame as her other sections (.work-head: max 1240, 48px in from each side), and its title sits top left in EVERY option; measured before: x 24 vs the others' 48 */
@media (min-width:861px){
html body .tb{width:auto!important;max-width:1240px!important;margin-left:auto!important;margin-right:auto!important;padding-left:calc(var(--space)*6)!important;padding-right:calc(var(--space)*6)!important;box-sizing:border-box}
html body .tb>.section-title{position:static!important;transform:none!important;left:auto!important;top:auto!important;text-align:left!important;justify-self:start!important;align-self:start!important;white-space:normal!important}
html body .tb{display:block!important;place-items:normal!important}
}
@media (max-width:860px){.tb{padding-top:72px}.tb .section-title{margin-bottom:28px}
.tb-row{display:flex;gap:16px;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;margin:0 -24px;padding:0 24px 4px;scroll-padding:0 24px;scrollbar-width:none;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch}
.tb-row::-webkit-scrollbar{display:none}
.tb-tool{flex:0 0 min(80%,360px);scroll-snap-align:start;scroll-snap-stop:always}}
</style>`;
  /* ?v= (2026-11-23): without it her browser kept the OLD demos (max-age 3600 + stale-while-revalidate) while every fix was on disk */
  const TB_JS = `<script src="${T}taste-sliders.js?v=${BUILD_V}" defer></script>
<script src="${T}tool-demos.js?v=${BUILD_V}" defer></script>
<script>document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('#ai-tools-band .tb-open'),n=!b&&e.target.closest&&e.target.closest('#ai-tools-band .tb-tool figcaption a');if(n){b=n.closest('.tb-tool').querySelector('.tb-open');if(!b)return;e.preventDefault();if(b.tagName==='A'){location.href=b.href;return}}if(!b||!window.toolDemo||b.tagName==='A')return;var f=b.closest('.tb-tool');
window.toolDemo.open(f.dataset.tool,{name:f.querySelector('figcaption a').textContent,line:f.querySelector('figcaption span').textContent,from:b})});</script>
<script>/* her 2026-12-02: "when I press open on my to-do list, you need to be taking me exactly to what I'm seeing": #demo-<tool> opens that tool's demo straight away (her to-do's OPEN links use it) */
addEventListener('load',function(){var m=/^#demo-([a-z-]+)$/.exec(location.hash);if(!m)return;var f=document.querySelector('#ai-tools-band .tb-tool[data-tool="'+m[1]+'"]');if(!f||!window.toolDemo)return;
 f.scrollIntoView({block:'center'});setTimeout(function(){window.toolDemo.open(m[1],{name:f.querySelector('figcaption a').textContent,line:f.querySelector('figcaption span').textContent,from:f.querySelector('.tb-open')})},400)});</script>
<script>(function(){
var v=document.querySelector('[data-tool=video-editor] video'),ph=document.querySelector('.ve-ph'),on=0;
if(v&&ph){var r=function(){ph.style.transform='translateX('+(v.duration?v.currentTime/v.duration*100:0)+'%)';if(!v.paused)requestAnimationFrame(r);else on=0},go=function(){if(!on){on=1;r()}};
v.addEventListener('play',go);v.addEventListener('seeked',r);if(!v.paused)go()}})();</script>`;
  if (aiLive) h = h.replace('</head>', TB_CSS.replace('</style>', PZ2.css + PZ3.css + '</style>') + '\n</head>').replace('</body>', TB_JS + PZ2.js + PZ3.js + '\n</body>');
  fs.writeFileSync(ip, h);
}


/* ONE PAGE PER AI TOOL DEMO, to send to someone (her 2026-11-25: "what if I want to like send someone one of my demos? ... check out
   this demo, see this thing that I built ... and then I want them to also be able to like download it"). Public links, NOT listed on
   the home page (the band stays behind AI_TOOLS_LIVE): /demo/editor, /demo/video-editor, /demo/phone. Each page = her nav, the tool's
   name + her one line (TOOL_COPY, never new words), DOWNLOAD (a .zip of the tool itself, made by tools/make-tool-zips.mjs) and SHARE
   (the phone's share sheet; a copied link where there is none), then the demo, open, in her bezels: the editor and the video editor
   run in a real page (demo/app.html, the same tool-demos.js the home band opens) inside her MacBook on laptops and her iPhone on phones,
   scaled from a full-size page so every click lands where it looks; the mobile website editor already draws her iPhone itself.
   Each page has its own link picture: assets/og/demo-<tool>-share.jpg is not a file, vercel.json rewrites it per app (wide / square),
   the same pattern as the home page's share.jpg. Folders + <base>, so /demo/editor and /demo/editor/ both find the site's files. */
{
  const T = 'assets/case-studies/ai-tools/';
  const ZIP = { editor: 'editor.zip', phone: 'mobile-website-editor.zip' };
  const OG_V = 1;   // bump when a demo's link picture changes (apps cache it by its address)
  fs.mkdirSync(path.join(DIST, 'demo'), { recursive: true });
  /* the demo itself, alone: opened bare (it fills the page and never closes), in the site's day/night look; mouse moves are passed up
     so her dot cursor keeps following over the frame */
  fs.writeFileSync(path.join(DIST, 'demo', 'app.html'), `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<base href="../">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="robots" content="noindex">
<title>${esc(site.title)}</title>
<link href="${theme.fonts['google-css']}" rel="stylesheet">
<link rel="stylesheet" href="styles.css?v=${BUILD_V}">
<style>html,body{margin:0;background:transparent}
.td.td-bare{padding:0;background:var(--tile)}
.td.td-bare::backdrop{background:transparent;-webkit-backdrop-filter:none;backdrop-filter:none}
.td-bare .td-x,.td-bare .td-cap,.td-bare::before{display:none}
.td-bare .td-in,.td-bare .td-in.wide{width:100%;margin:0 auto;padding:0;transform:none;align-self:flex-start}   /* top-aligned, like a real page */
.td-bare .td-stage{border-radius:0;box-shadow:none;background:transparent}   /* one surface with the page under it */
.td-bare.td-ph .td-in{padding-top:50px}   /* in her iPhone: the page starts under the island, like a real phone's safe area */
html.nocur,html.nocur *{cursor:none!important}</style>
<script>(function(){var P=null,d=document.documentElement;try{if(parent!==window)P=parent.document}catch(e){}
function sync(){var t=P?P.documentElement.getAttribute('data-theme'):null;if(t)d.setAttribute('data-theme',t);else d.removeAttribute('data-theme')}
if(P){sync();new P.defaultView.MutationObserver(sync).observe(P.documentElement,{attributes:true,attributeFilter:['data-theme']})}})()</script>
</head>
<body>
<script src="${T}taste-sliders.js?v=${BUILD_V}"></script>
<script src="${T}tool-demos.js?v=${BUILD_V}"></script>
<script>(function(){var id=(/[?&]t=([\\w-]+)/.exec(location.search)||[])[1],C=${JSON.stringify(TOOL_COPY)};if(!C[id]||!window.toolDemo)return;
window.toolDemo.open(id,{name:C[id][0],line:C[id][1],bare:true});if(/[?&]ph=1/.test(location.search))document.querySelector('dialog.td').classList.add('td-ph');
var P=null,f=frameElement;try{if(parent!==window)P=parent}catch(e){}if(!P||!f)return;
var cur=function(){document.documentElement.classList.toggle('nocur',P.document.body.classList.contains('dc-on'))};cur();
addEventListener('pointerenter',cur,true);
addEventListener('pointermove',function(e){if(e.pointerType&&e.pointerType!=='mouse')return;var r=f.getBoundingClientRect(),s=r.width/(innerWidth||1),
 o={clientX:r.left+e.clientX*s,clientY:r.top+e.clientY*s,bubbles:true,pointerType:'mouse'};
 P.document.dispatchEvent(new P.PointerEvent('pointermove',o));P.document.dispatchEvent(new P.MouseEvent('mousemove',o))},{passive:true,capture:true})})()</script>
</body>
</html>
`);
  for (const id of Object.keys(TOOL_COPY)) {
    const [name, line] = TOOL_COPY[id], own = id === 'phone';
    const m = { src: '__dm__.png', alt: '', url: `m--k.me/demo/${id}`, tab: name };
    const SLOT = '<span class="dm-slot"></span>';
    const bezels = own ? `<div class="dm-own">${SLOT}</div>`
      : `<div class="dm-mac">${macFrame(m).replace(mediaBody(m, false).body, SLOT)}</div><div class="dm-phone">${phoneFrame(SLOT)}</div>`;
    const og = `https://www.m--k.me/assets/og/demo-${id}-share.jpg?v=${OG_V}`;
    let page = head(`${name} — ${site.title}`, line, false, { title: name, line })
      .replace('<meta charset="UTF-8">', '<meta charset="UTF-8">\n<base href="../../">')
      .split('https://www.m--k.me/' + OG.f).join(og).replace(`content="${OG.h}"`, 'content="630"') + `
${navBar('case')}
<style>
.dm{--dm-gap:24px;width:min(1180px,calc(100vw - 32px));margin:0 auto;padding:112px 0 64px;display:flex;flex-direction:column;align-items:center;gap:32px}
.dm-head{display:flex;flex-direction:column;align-items:center;text-align:center;gap:8px;max-width:620px}
.dm-title{margin:0;font:600 clamp(28px,3vw,34px)/1.2 'Plus Jakarta Sans',system-ui,sans-serif;letter-spacing:-.01em;color:#f3f4f6}
.dm-line{margin:0;font:300 17px/1.5 'Plus Jakarta Sans',system-ui,sans-serif;color:#a9adb7;text-wrap:balance}
html:not([data-theme="night"]) .dm-title{color:#161a24}html:not([data-theme="night"]) .dm-line{color:#47505e}
.dm-acts{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin:16px 0 0}
.dm-acts .btn{min-width:140px;min-height:44px;justify-content:center;text-transform:uppercase}
.dm-stage{width:100%;display:flex;justify-content:center}
.dm-mac{width:var(--dm-w,100%);max-width:100%}
.dm-phone .phone-media{width:var(--dm-w,300px);max-width:none;margin:0 auto}
.dm-phone{display:none}
@media (max-width:859px){.dm-mac{display:none}.dm-phone{display:block}.dm{padding-top:96px;gap:24px}}
.dm .mac-page,.dm .phone-screen{overflow:hidden}   /* both are already positioned (relative / absolute) */
.dm-frame{position:absolute;left:0;top:0;border:0;display:block;transform-origin:0 0;background:transparent}
.dm-own{position:relative;width:100%;max-width:560px;height:var(--dm-h,640px);border-radius:14px;overflow:hidden}
.dm-own .dm-frame{width:100%;height:100%}
</style>
<main id="main" tabindex="-1" class="dm" data-demo="${id}" data-lw="1440">
  <header class="dm-head">
    <h1 class="dm-title">${esc(name)}</h1>
    <p class="dm-line">${esc(line)}</p>
    <p class="dm-acts">
      <a class="btn solid" href="assets/downloads/${ZIP[id]}" download="${ZIP[id]}" data-hand="DOWNLOAD">DOWNLOAD</a>
      <button class="btn outline" type="button" data-share data-hand="SHARE" aria-live="polite">SHARE</button>
    </p>
  </header>
  <div class="dm-stage">${bezels}</div>
</main>
<script>(function(){var m=document.querySelector('.dm'),id=m.dataset.demo,own=!!m.querySelector('.dm-own'),f=document.createElement('iframe'),
 wide=matchMedia('(min-width:860px)'),mac=m.querySelector('.dm-mac'),ph=m.querySelector('.dm-phone .phone-media');
f.className='dm-frame';f.title=${JSON.stringify(name)};f.setAttribute('allow','clipboard-write');
document.querySelector('.skip').addEventListener('click',function(e){e.preventDefault();m.focus()});   /* <base> would send #main to the home page */
/* the demo takes the height the screen has left under the words, never more than its bezel's own width allows */
function fit(){var st=m.querySelector('.dm-stage'),top=st.getBoundingClientRect().top+scrollY,lt=document.querySelector('.lt-toggle'),r=lt&&lt.getBoundingClientRect(),
  end=r&&r.height&&r.top>innerHeight/2?r.top-16:innerHeight-24,av=Math.max(own?420:300,end-top),slot;   /* on phones the day/night pill sits at the bottom: the demo ends above it */
 if(own){st.style.setProperty('--dm-h',Math.min(av,760)+'px');slot=m.querySelector('.dm-own')}
 else if(wide.matches){mac.style.setProperty('--dm-w',Math.min(1100,av/.6094)+'px');slot=mac.querySelector('.mac-page')}
 else{ph.style.setProperty('--dm-w',Math.max(220,Math.min(340,innerWidth-48,av/2.0574))+'px');slot=ph.querySelector('.phone-screen')}
 if(f.parentNode!==slot){f.src='demo/app.html?t='+id+(own||wide.matches?'':'&ph=1');slot.appendChild(f)}
 if(own)return;
 /* a full-size page, scaled down to the screen: a laptop page in the Mac (1100px; the video editor 1440px, the width it needs to show
    whole, chat included), a phone page (360px or more) in the iPhone */
 /* her 2026-12-02 (miniatures render real, then shrink as one): EVERY laptop page is 1440 wide and every phone page 375, the real sizes; the
    editor's old 1100 drew its text 1.31x too big for the Mac around it */
 var W=slot.clientWidth,H=slot.clientHeight,LW=Math.max(W,wide.matches?+m.dataset.lw:375),k=W/LW;
 f.style.width=LW+'px';f.style.height=(H/k).toFixed(1)+'px';f.style.transform=k<1?'scale('+k.toFixed(4)+')':''}
fit();addEventListener('resize',fit);addEventListener('load',fit);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fit);
/* SHARE: the phone's own share sheet; where there is none, the link is copied and the button says so */
var b=m.querySelector('[data-share]'),t=0,say=function(w){b.textContent=w;b.setAttribute('data-hand',w)};
function copy(u){if(navigator.clipboard&&navigator.clipboard.writeText)return navigator.clipboard.writeText(u).catch(function(){return old(u)});return Promise.resolve(old(u))}
function old(u){var a=document.createElement('textarea');a.value=u;a.setAttribute('readonly','');a.style.cssText='position:fixed;left:-999px;top:0;opacity:0';document.body.appendChild(a);a.select();var ok=false;try{ok=document.execCommand('copy')}catch(e){}a.remove();if(!ok)throw new Error('copy')}
b.addEventListener('click',function(){var u=location.origin+location.pathname,d={title:${JSON.stringify(name)},url:u};
 if(navigator.share&&(!navigator.canShare||navigator.canShare(d)))return navigator.share(d).catch(function(e){if(e&&e.name!=='AbortError')done(u)});
 done(u)});
function done(u){Promise.resolve().then(function(){return copy(u)}).then(function(){say('COPIED')},function(){say('COPY FAILED')}).then(function(){clearTimeout(t);t=setTimeout(function(){say('SHARE')},2200)})}
})();</script>
${footerHTML()}`;
    fs.mkdirSync(path.join(DIST, 'demo', id), { recursive: true });
    fs.writeFileSync(path.join(DIST, 'demo', id, 'index.html'), page);
  }
}
