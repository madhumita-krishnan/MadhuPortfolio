#!/usr/bin/env node
/* The DOWNLOAD buttons on /demo/<tool>: a .zip of each tool itself, with everything personal taken out first (the site and the
   repo are public, so anyone can download these).
     node tools/make-tool-zips.mjs
   Reads the tools where they live and NEVER edits them: the Editor = the page-editor Claude Code skill, the Video editor = the
   zoom-demo skill, the Mobile website editor = Vantage's `phone` command. Stripped copies go to _proof/tool-zips-staging/, the zips
   to assets/downloads/ (build.js copies assets/ to the site), the proof to _proof/tool-zips-privacy.md.
   What goes: every comment that quotes or describes a person, dates, her name, email, handles, client and project names, absolute
   paths, local project ports, tunnel and artifact links, memory-file references; pronouns become "the user". Then a final scan:
   if ANYTHING personal is left, or a secret-looking string, or a stripped file no longer parses, no zip is written (exit 1).
   Rerun whenever a tool changes. A new personal line in a tool makes this fail loudly: add an edit below, never a skip. */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HOME = os.homedir();
const STAGE = path.join(ROOT, '_proof', 'tool-zips-staging');
const OUT = path.join(ROOT, 'assets', 'downloads');
const site = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'site.json'), 'utf8'));

/* who and what must never ship, read from the site's own data so no personal detail is typed into this public file */
const full = (site.fullName || site.previewTitle.split(/\s+[-—]\s+/)[0]).trim();
const NAMES = [...new Set([...full.split(/\s+/), (site.hero.headline.match(/I'm (\w+)/) || [])[1], os.userInfo().username].filter(Boolean))];
const HANDLES = site.footer.links.map(l => l.href.replace(/\/+$/, '').split('/').pop()).concat(site.calendly.split('/').pop());
let local = []; try { local = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'tool-zips.local.json'), 'utf8')).names || []; } catch (e) { }   // names that must not appear in this public file either (git-ignored)
const CLIENTS = ['Driftwood', 'Pratus', 'Atlantic', 'Spotify', 'paneer', ...local];
const rx = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PERSONAL = new RegExp(`\\b(${[...NAMES, ...HANDLES, ...CLIENTS].map(rx).join('|')})|${rx(site.email)}`, 'i');
/* a comment goes whole when it talks about a person or carries any of these */
const MARK = new RegExp(`\\b(her|hers|she|mom|mum)\\b|20\\d\\d-\\d\\d-\\d\\d|/Users/|localhost:4\\d{3}|trycloudflare\\.com/?[^\\\\]|claude\\.ai/|m--k|\\[\\[[a-z0-9]+-|MEMORY\\.md|${PERSONAL.source}`, 'i');
/* the final scan: any hit = no zip */
const BANNED = [
  ['her name', new RegExp(`\\b(${NAMES.map(rx).join('|')})`, 'i')],
  ['email address', /[\w.+-]+@(?!(?:[\w-]+\.)*example\.)[\w-]+\.[\w.]+/],   // you@example.com in the sample flow is fine
  ['her handles', new RegExp(`\\b(${HANDLES.map(rx).join('|')})\\b`, 'i')],
  ['client or project name', new RegExp(`\\b(${CLIENTS.map(rx).join('|')})`, 'i')],
  ['absolute path', /\/Users\/|\/home\/\w|[A-Z]:\\Users\\/],
  ['her local project ports', /localhost:41\d\d|127\.0\.0\.1:41\d\d/],
  ['a real tunnel link', /https:\/\/[a-z0-9]+(-[a-z0-9]+)+\.trycloudflare\.com/],
  ['artifact link', /claude\.ai\/(code\/)?artifact/],
  ['quote of her ("her 20…")', /\bher 20\d\d/i],
  ['her mom', /\bmom\b|\bmum\b/i],
  ['her site address', /m--k/i],
  ['memory-file reference', /MEMORY\.md|\[\[[a-z0-9]+(-[a-z0-9]+)+\]\]|\.claude\/projects/],   // [[note-name]] links, not code like [[Item]]
  ['she / her', /\b(she|her|hers)\b/i],
  ['dated note', /\b20\d\d-\d\d-\d\d\b/],
];
const SECRET = /(sk-[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{20,}|github_pat_\w{20,}|AKIA[0-9A-Z]{16}|xox[abpr]-[\w-]{10,}|AIza[\w-]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY|eyJ[\w-]{20,}\.[\w-]{20,}\.)/;

/* the three tools: where each file comes from, where it goes in the zip, and the exact edits a file needs beyond comment removal */
const SKILLS = path.join(HOME, '.claude', 'skills');
const ZOOM = path.join(path.dirname(ROOT), '.claude', 'skills', 'zoom-demo');   // the zoom-demo skill lives with the portfolio projects
const VANTAGE = path.join(HOME, 'Desktop', 'Vantage', 'cli');
const TOOLS = [
  {
    zip: 'editor.zip', dir: 'page-editor', name: 'Editor',
    files: [['SKILL.md', path.join(SKILLS, 'page-editor', 'SKILL.md')], ['assets/page-editor.js', path.join(SKILLS, 'page-editor', 'assets', 'page-editor.js')]],
    edits: {
      'SKILL.md': [
        [/^description: .*$/m, 'description: The "Editor" / edit-page tool for any web page or prototype, in any project. In edit mode, hovering anything shows an ✕ that deletes it; clicking anything turns the panel into that element\'s style editor (text size, weight, alignment, line spacing, text colour, corner radius, padding, space above/below, fill, border, opacity); double-clicking words lets the user type straight into the page with a visible cursor; a chat in the editor\'s dock reaches Claude, who answers there and edits the page with them (the page reloads itself). SAVE CHANGES writes the edits into the project when it has a save hook, copies them for Claude and downloads a page-edits-*.json file to hand back. Use whenever the user says "editor", "edit page", "edit mode", "the edit tool", "let me edit it", "add an ✕ to delete stuff", "let me change the corner radius", or wants to tweak a page by hand, and whenever they paste a "page-editor:" block or give you a page-edits-*.json file.', 'rewrote the description without her name'],
        [/^\w+ is a designer\. She would rather point at the thing and change it than describe it in\nchat\./m, 'Designers would rather point at the thing and change it than describe it in\nchat.', 'her name in the intro'],
        [/ \(like the [A-Z]\w+ prototype\)/g, '', 'client prototype name'],
        [/ \(like the portfolio\)/g, '', 'her portfolio'],
        [/the portfolio's `data-edit` \+ `\/__edit`/g, 'a `data-edit` attribute + an `/__edit` endpoint', 'her portfolio'],
        [/Copy the pattern from the storyboard's\n  `review-server\.py` \(`--wait`, `--say`, and a Host check so other websites can't post\)\./, 'Give the server a Host check so other websites can\'t post.', 'her project\'s server file'],
        [/ \(big yellow, like the tweaker's Save\)/g, ' (big yellow)', 'her other tool'],
        [/\n## Where it's wired in[\s\S]*$/, '\n', 'the list of her projects, folders and ports it is wired into'],
        [/Tell her in plain words/g, 'Tell the user in plain words', 'her name for the reader'],
        [/from her data before/g, 'from the project\'s data before', 'her data'],
      ],
    },
  },
  {
    zip: 'video-editor.zip', dir: 'zoom-demo', name: 'Video editor',
    files: ['SKILL.md', 'scripts/capture.mjs', 'scripts/plan.py', 'scripts/encode.swift', 'scripts/stills.swift'].map(f => [f, path.join(ZOOM, f)]),
    edits: {
      'SKILL.md': [
        [/Use when \w+ asks for/g, 'Use when the user asks for', 'her name'],
        [/The flow at the bottom is \w+ Kitchen's;/g, 'The flow at the bottom is an example shop\'s;', 'client name'],
        [/## Camera rules \(her calls\)/g, '## Camera rules', 'her name for the rules'],
        [/ \(20\d\d-\d\d-\d\d\)/g, '', 'dates of her notes'],
        [/, in line with her other clips\)/g, ')', 'her clips'],
        [/\n- On the portfolio, put the mp4 in her bezel[\s\S]*?(?=\n- |\n#|$)/, '', 'how it is used on her portfolio'],
      ],
      'scripts/capture.mjs': [
        [/process\.env\.PUPPETEER \|\| '[^']*'/, "process.env.PUPPETEER || 'puppeteer-core'", 'absolute path into a client project'],
        [/default: the \w+ Kitchen site's copy/g, 'default: puppeteer-core from node_modules', 'client name'],
        [/The flow at the bottom is \w+ Kitchen's;/g, 'The flow at the bottom is an example shop\'s;', 'client name'],
        [/the flow: \w+ Kitchen/g, 'the flow: an example shop', 'client name'],
        [/'http:\/\/localhost:\d+'/g, "'http://localhost:3000'", 'her local project port'],
        [/a\[href="\/product\.html\?p=[\w-]+"\]/g, 'a[href*="product"]', 'a client product name'],
      ],
      'scripts/plan.py': [
        [/Camera rule \(her call, 20\d\d-\d\d-\d\d\):/g, 'Camera rule:', 'quote attribution + date'],
      ],
    },
  },
  {
    zip: 'mobile-website-editor.zip', dir: 'vantage-phone', name: 'Mobile website editor',
    files: [['phone.js', path.join(VANTAGE, 'phone.js')], ['check-probe.js', path.join(VANTAGE, 'check-probe.js')]],
    edits: {},
    /* `node vantage.js phone <port>` on its own: the CLI's argument parser (verbatim from Vantage's cli/vantage.js) and the phone command only */
    extra: {
      'vantage.js': `#!/usr/bin/env node
'use strict';
// vantage phone: whatever you're building, on your real phone, updating itself as files change.
//   node vantage.js phone <port|folder> [--open page.html] [--watch <folder>] [--port 4300] [--no-tunnel]
//   node vantage.js phone stop
function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--no-')) args[a.slice(5)] = false;
    else if (a.startsWith('--')) {
      const k = a.slice(2);
      const v = argv[i + 1];
      if (v == null || v.startsWith('--')) args[k] = true;
      else {
        args[k] = v;
        i++;
      }
    } else args._.push(a);
  }
  return args;
}
const args = parseArgs(process.argv.slice(2));
if (args._[0] !== 'phone') {
  console.log('Usage: node vantage.js phone <port|folder> [--open page.html] [--watch <folder>]\\n       node vantage.js phone stop');
  process.exit(args._[0] ? 1 : 0);
}
require('./phone').run(args).catch((e) => {
  console.error(e.message);
  process.exit(1);
});
`,
    },
  },
];
const README = {
  'editor.zip': `# Editor

A Claude Code skill: point at anything on a web page and change it (✕ deletes, click to style, double-click to type).

Install:

    unzip editor.zip -d ~/.claude/skills/

Then ask Claude Code: "add the page editor to this page".
`,
  'video-editor.zip': `# Video editor

A Claude Code skill: a short demo video of a real website, the camera easing in on each click. Needs a Mac (it encodes with
AVFoundation), Google Chrome, Node and Python 3.

Install:

    unzip video-editor.zip -d ~/.claude/skills/
    cd ~/.claude/skills/zoom-demo && npm install puppeteer-core

Then ask Claude Code: "make a zoom demo video of my site".
`,
  'mobile-website-editor.zip': `# Mobile website editor

Vantage's phone command: the site you're building, on your real phone, full screen, updating itself as you edit. Needs Node 18+.

    unzip mobile-website-editor.zip && cd vantage-phone
    node vantage.js phone 3000        # the port your site runs on (or a folder)
    brew install cloudflared          # optional: a link that works on any network, not just your wifi

Stop it with \`node vantage.js phone stop\`. Anyone with the link can open it while it runs.
`,
};

/* ---- comment removal: a comment goes whole when it carries a MARK; comments that only explain the code stay ---- */
function stripComments(src, kind, n) {
  const line = kind === 'py' ? '#' : '//';
  if (kind !== 'py') src = src.replace(/(^[ \t]*)?\/\*[\s\S]*?\*\/([ \t]*\n)?/gm, (m, lead, tail) => {
    if (!MARK.test(m)) return m;
    n.comments++;
    return lead !== undefined && tail !== undefined ? '' : (tail ? '\n' : '');
  });
  const L = src.split('\n'), out = [], full = new RegExp(`^\\s*${rx(line)}`), trail = new RegExp(`(\\s+)${rx(line)}(?!/).*$`);
  for (let i = 0; i < L.length; i++) {
    if (full.test(L[i]) && !(kind !== 'py' && /^\s*\/\/\//.test(L[i]))) {
      let j = i; while (j + 1 < L.length && full.test(L[j + 1])) j++;
      const group = L.slice(i, j + 1);
      if (group.some(g => MARK.test(g))) n.comments++; else out.push(...group);
      i = j; continue;
    }
    const m = L[i].match(trail);
    if (m && MARK.test(m[0]) && !/['"`]\s*$/.test(L[i].slice(0, m.index))) { n.comments++; out.push(L[i].slice(0, m.index)); continue; }
    out.push(L[i]);
  }
  return out.join('\n');
}
/* anything left that names a person or a place on her machine */
function generic(s, n) {
  const before = s;
  s = s.replace(new RegExp(rx(HOME) + '(?=/)', 'g'), () => (n.paths++, '~'));
  s = s.replace(/\b(she|She)\b/g, (m) => (n.pronouns++, m === 'She' ? 'The user' : 'the user'));
  s = s.replace(/\b(her|Her)\b/g, (m) => (n.pronouns++, m === 'Her' ? 'Their' : 'their'));
  return s === before ? before : s;
}
function check(rel, text, kind) {
  const hits = [];
  text.split('\n').forEach((l, i) => {
    for (const [what, re] of BANNED) if (re.test(l)) hits.push(`${rel}:${i + 1} ${what}: ${l.trim().slice(0, 140)}`);
    if (SECRET.test(l)) hits.push(`${rel}:${i + 1} secret-looking string`);
  });
  return hits;
}
function parses(file, kind) {
  try {
    if (kind === 'js') execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
    else if (kind === 'py') execFileSync('python3', ['-c', 'import ast,sys;ast.parse(open(sys.argv[1]).read())', file], { stdio: 'pipe' });
    else if (kind === 'swift') execFileSync('swiftc', ['-parse', file], { stdio: 'pipe' });
    return null;
  } catch (e) { return String(e.stderr || e.message).split('\n').slice(0, 3).join(' '); }
}
const kindOf = f => (/\.(m?js)$/.test(f) ? 'js' : f.endsWith('.py') ? 'py' : f.endsWith('.swift') ? 'swift' : 'md');

fs.rmSync(STAGE, { recursive: true, force: true });
const report = [], problems = [];
for (const t of TOOLS) {
  const base = path.join(STAGE, t.dir), rows = [];
  const tally = { comments: 0, paths: 0, pronouns: 0, edits: {} };
  for (const [rel, src] of t.files) {
    if (!fs.existsSync(src)) { problems.push(`${t.zip}: source missing: ${rel}`); continue; }
    const kind = kindOf(rel), n = { comments: 0, paths: 0, pronouns: 0 };
    let s = fs.readFileSync(src, 'utf8');
    for (const [re, to, why] of (t.edits[rel] || [])) {
      let k = 0; s = s.replace(re, (...a) => (k++, typeof to === 'function' ? to(...a) : to));
      if (k) tally.edits[why] = (tally.edits[why] || 0) + k; else report.push(`- note: ${t.zip} ${rel}: an expected edit did not match (${why}); the scan below still decides`);
    }
    if (kind !== 'md') s = stripComments(s, kind, n);
    s = generic(s, n);
    const dest = path.join(base, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, s);
    if (fs.statSync(src).mode & 0o111) fs.chmodSync(dest, 0o755);
    const bad = kind === 'md' ? null : parses(dest, kind);
    if (bad) problems.push(`${t.zip}: ${rel} no longer parses after stripping: ${bad}`);
    problems.push(...check(`${t.dir}/${rel}`, s, kind));
    for (const k of ['comments', 'paths', 'pronouns']) tally[k] += n[k];
    rows.push(`| ${t.dir}/${rel} | ${fs.readFileSync(src).length} | ${Buffer.byteLength(s)} | ${n.comments} | ${n.paths} | ${n.pronouns} |`);
  }
  for (const [rel, body] of Object.entries(t.extra || {})) {
    const dest = path.join(base, rel); fs.writeFileSync(dest, body);
    const bad = parses(dest, kindOf(rel)); if (bad) problems.push(`${t.zip}: ${rel} does not parse: ${bad}`);
    problems.push(...check(`${t.dir}/${rel}`, body));
    rows.push(`| ${t.dir}/${rel} | (written here) | ${Buffer.byteLength(body)} | 0 | 0 | 0 |`);
  }
  fs.writeFileSync(path.join(base, 'README.md'), README[t.zip]);
  problems.push(...check(`${t.dir}/README.md`, README[t.zip]));
  rows.push(`| ${t.dir}/README.md | (written here) | ${Buffer.byteLength(README[t.zip])} | 0 | 0 | 0 |`);
  report.push(`\n## ${t.zip} (${t.name})\n\n| File | Bytes before | Bytes after | Comments removed | Paths made generic | she/her made "the user"/"their" |\n| --- | --- | --- | --- | --- | --- |\n${rows.join('\n')}\n`);
  report.push('Edits by kind (count):\n' + (Object.entries(tally.edits).map(([k, v]) => `- ${k}: ${v}`).join('\n') || '- none'));
  report.push(`- comments that quoted, dated or described a person, or named a client, place or link: ${tally.comments}\n- absolute paths: ${tally.paths}\n- she/her: ${tally.pronouns}`);
}

if (problems.length) {
  console.error('NOT ZIPPED. Fix these (add an edit above), then run again:\n' + problems.join('\n'));
  process.exit(1);
}
fs.mkdirSync(OUT, { recursive: true });
for (const t of TOOLS) {
  const z = path.join(OUT, t.zip); fs.rmSync(z, { force: true });
  execFileSync('zip', ['-X', '-r', '-q', z, t.dir, '-x', '*.DS_Store'], { cwd: STAGE });
}
/* the proof: list each zip's real contents and scan the UNZIPPED bytes, not just the staging copies */
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tool-zips-'));
const scan = [];
for (const t of TOOLS) {
  const d = path.join(tmp, t.zip); fs.mkdirSync(d);
  execFileSync('unzip', ['-q', path.join(OUT, t.zip), '-d', d]);
  const list = execFileSync('unzip', ['-Z1', path.join(OUT, t.zip)], { encoding: 'utf8' }).trim().split('\n');
  report.push(`\n### ${t.zip}: ${fs.statSync(path.join(OUT, t.zip)).size} bytes, ${list.length} entries\n\n${list.map(f => '- ' + f).join('\n')}`);
  const walk = p => fs.statSync(p).isDirectory() ? fs.readdirSync(p).flatMap(f => walk(path.join(p, f))) : [p];
  for (const f of walk(d)) for (const h of check(path.relative(d, f), fs.readFileSync(f, 'utf8'))) scan.push(`${t.zip} ${h}`);
}
fs.rmSync(tmp, { recursive: true, force: true });
const md = `# Tool zips: privacy proof

Made by \`node tools/make-tool-zips.mjs\` on ${new Date().toISOString().slice(0, 10)}. The originals were only read. Stripped copies: \`_proof/tool-zips-staging/\`.
Zips: \`assets/downloads/\`.
${report.join('\n')}

## Final scan of the unzipped files

Every line of every file, after unzipping, checked for: ${BANNED.map(b => b[0]).join(', ')}, and secret-looking strings (API keys, tokens, private keys).
Names, handles and the email address are read from data/site.json, so they are not typed into this report.

Result: **${scan.length ? scan.length + ' HITS' : '0 hits'}**${scan.length ? '\n\n' + scan.join('\n') : ''}

The one word "trycloudflare" that stays in vantage-phone/phone.js is the pattern the tool uses to read its own new tunnel
address from cloudflared's log; it is not a link. The scan above looks for real tunnel links (word-word-word.trycloudflare.com).
`;
fs.writeFileSync(path.join(ROOT, '_proof', 'tool-zips-privacy.md'), md);
console.log(scan.length ? 'zipped, but the unzipped scan found ' + scan.length + ' hits: see _proof/tool-zips-privacy.md' : 'zipped, 0 hits: assets/downloads/{' + TOOLS.map(t => t.zip).join(',') + '}');
if (scan.length) process.exit(1);
