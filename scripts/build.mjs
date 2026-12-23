#!/usr/bin/env node
/**
 * Build the Broadland CRM into one self-contained HTML file.
 *
 *   npm run build   ->  dist/Broadland-Windows-CRM-<version>.html  and  index.html (GitHub Pages)
 *
 * Inputs
 *   src/index.html       page skeleton with the placeholders <!-- @@CSS@@ --> and <!-- @@JS@@ -->
 *   src/css/*.css        styles, joined in file-name order
 *   src/main.js          app entry point; esbuild bundles it and every module it imports
 *   src/assets/*.txt     base64 image (or font) data URIs, exposed to the app as ASSETS.<camelCaseName>
 *   src/boot-loader.js   start-up script: loads saved data from IndexedDB, then runs the app
 *   src/early-look.js    first thing in <body>: sets the theme and page colour before the first paint
 *
 * The app code sits in <script type="text/plain" id="appjs"> so it doesn't run until the loader
 * has the saved data ready.
 *
 * Safety checks (the build stops with a clear message if one fails):
 *   - each placeholder appears exactly once in the skeleton
 *   - assets really are base64 image or font data URIs
 *   - no inlined code can close its own <script>/<style> block early
 *   - the JavaScript parses (esbuild syntax check), so a typo can't ship as a blank page
 *
 * Security: the page's Content-Security-Policy allows only these two exact scripts (by SHA-256 hash)
 * instead of 'unsafe-inline', so injected <script> tags or inline event handlers can never run.
 */
import { readFileSync, writeFileSync, readdirSync, mkdirSync, unlinkSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformSync, buildSync } from 'esbuild';
import { createHash } from 'node:crypto';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'src');
const DIST = join(ROOT, 'dist');
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const VERSION = 'v' + pkg.version.split('.').slice(0, 2).join('.');
const NAME = 'Broadland-Windows-CRM';
/* (v19.18.58, production plan step 1) `npm run build:production` makes the copy for real use: no sample data at all.
   It is written to dist/production/ only; index.html and the desktop-app files stay the demo build. */
const PROD = process.argv.includes('--production');

const fail = (msg) => {
  console.error('Build failed: ' + msg);
  process.exit(1);
};
const read = (p) => readFileSync(p, 'utf8');
const camel = (stem) =>
  stem
    .split('-')
    .map((w, i) => (i ? w[0].toUpperCase() + w.slice(1) : w))
    .join('');

function filesIn(folder, ext) {
  const dir = join(SRC, folder);
  const names = readdirSync(dir)
    .filter((n) => n.endsWith(ext))
    .sort();
  if (!names.length) fail(`no *${ext} files in src/${folder}`);
  return names.map((n) => ({ name: n, path: join(dir, n) }));
}

/** text placed inside a <script> or <style> block must not be able to close it early */
function checkInline(text, where, bad = ['</script', '<!--']) {
  const low = text.toLowerCase();
  for (const b of bad) {
    const i = low.indexOf(b);
    if (i >= 0)
      fail(`${where} contains '${b}' near line ${low.slice(0, i).split('\n').length}, which would break the page`);
  }
}

/** catch a typo before it ships as a blank page */
function checkSyntax(code, where) {
  try {
    transformSync(code, { loader: 'js', logLevel: 'silent' });
  } catch (e) {
    const m = e.errors && e.errors[0];
    fail(`${where} has a syntax error${m ? ` at line ${m.location?.line}: ${m.text}` : ''}`);
  }
}

function place(html, marker, block) {
  if (html.split(marker).length !== 2) fail(`src/index.html must contain ${marker} exactly once`);
  return html.replace(marker, () => block);
}

// ---- styles ----
/* (v19.18.33, the owner's request: the site works on an iPhone 7) the oldest browser the CRM supports is Safari 15
   (the newest an iPhone 7 can run, iOS 15). The styles get the -webkit- prefixes it needs, and the app code is
   written so it can run it. */
const BROWSERS = ['es2020', 'safari15', 'chrome100', 'edge100', 'firefox100'];
const cssRaw = filesIn('css', '.css')
  .map((f) => read(f.path))
  .join('\n');
/* Safari 15 does not know color-mix(): each one gets a plain colour just before it (the colour with the larger share),
   which Safari 15 uses and newer browsers then replace */
const COL = String.raw`(var\(--[\w-]+(?:,[^)]*)?\)|#[0-9a-fA-F]{3,8}|[a-zA-Z]+)`;
const MIX = new RegExp(
  String.raw`([\w-]+):\s*color-mix\(in srgb,\s*` +
    COL +
    String.raw`(?:\s+(\d+)%)?\s*,\s*` +
    COL +
    String.raw`(?:\s+(\d+)%)?\s*\)(\s*!important)?`,
  'g'
);
const cssMixed = cssRaw.replace(MIX, (all, prop, a, pa, b, pb, imp) => {
  const wa = pa != null ? +pa : pb != null ? 100 - +pb : 50;
  return `${prop}:${wa >= 50 ? a : b}${imp || ''};${all}`;
});
/* the same for dvh (Safari 15.4 and later): vh first for older Safari */
const cssDvh = cssMixed.replace(
  /([\w-]+):([^;{}]*dvh\b[^;{}]*)/g,
  (all, prop, val) => `${prop}:${val.replace(/dvh\b/g, 'vh')};${all}`
);
let css;
try {
  css = transformSync(cssDvh, { loader: 'css', target: BROWSERS, minifyWhitespace: true, logLevel: 'silent' }).code;
} catch (e) {
  const m = e.errors && e.errors[0];
  fail(`the CSS has an error${m ? `: ${m.text}` : ''}`);
}
checkInline(css, 'the CSS', ['</style']);

// ---- embedded images, and the signature font ----
const assets = {};
for (const f of readdirSync(join(SRC, 'assets'))
  .filter((n) => n.endsWith('.txt'))
  .sort()) {
  const v = read(join(SRC, 'assets', f)).trim();
  if (!/^data:(image\/(png|jpeg|webp|svg\+xml)|font\/woff2);base64,[A-Za-z0-9+/=]+$/.test(v))
    fail(`src/assets/${f} is not a base64 image or woff2 font data URI`);
  assets[camel(f.replace(/\.txt$/, ''))] = v;
}

// ---- app code ----
/* (v19.18.24) the release notes go into the app too, for the Change Log in Settings (no network needed) */
let appNotes = [];
try {
  const W = JSON.parse(readFileSync(join(SRC, 'whats-new.json'), 'utf8'));
  appNotes = (Array.isArray(W.releases) ? W.releases : [])
    .filter((r) => r && r.version)
    .slice(0, 60)
    .map((r) => ({
      v: String(r.version),
      d: /^\d{4}-\d{2}-\d{2}$/.test(r.date || '') ? r.date : '',
      n: (r.notes || []).map((x) =>
        x && typeof x == 'object' ? { t: String(x.t || ''), d: String(x.d || '') } : { t: '', d: String(x) }
      ),
    }));
} catch {
  /* no notes */
}
let bundle;
try {
  bundle = buildSync({
    entryPoints: [join(SRC, 'main.js')],
    bundle: true,
    write: false,
    format: 'iife',
    target: BROWSERS,
    charset: 'utf8',
    /* smaller file: spaces and comments go, and simple code is written shorter (minifySyntax), but names are kept so
       errors stay readable (no minifyIdentifiers) */
    minifyWhitespace: true,
    minifySyntax: true,
    /* the map library's own ready-made small copy (the same version), not its readable source: about 50 KB less */
    alias: { leaflet: 'leaflet/dist/leaflet.js' },
    legalComments: 'none',
    logLevel: 'silent',
    banner: {
      js:
        '/* Embedded images (generated by the build from src/assets) */\nconst ASSETS=' +
        JSON.stringify(assets) +
        ';\n/* the version being built: the desktop app compares it with version.json to offer Reload */\nconst APP_BUILD=' +
        JSON.stringify(pkg.version) +
        ';\n/* sample data (demo build) or none (production build) */\nconst APP_SAMPLE=' +
        JSON.stringify(!PROD) +
        ';\n/* every release and what changed in it, newest first (Settings, Change Log) */\nconst APP_NOTES=' +
        JSON.stringify(appNotes).replace(/</g, '\\u003c') +
        ';',
    },
  });
} catch (e) {
  const m = e.errors && e.errors[0];
  fail(`the app code has an error${m ? ` in ${m.location?.file}:${m.location?.line}: ${m.text}` : ''}`);
}
const js = bundle.outputFiles[0].text;
checkInline(js, 'the bundled app code');
checkSyntax(js, 'the bundled app code');

const loader = read(join(SRC, 'boot-loader.js'));
/* (v19.18.55) the tiny script at the top of <body> that sets the theme and page colour before the first paint */
const early = read(join(SRC, 'early-look.js'));
checkInline(early, 'src/early-look.js');
checkSyntax(early, 'src/early-look.js');
checkInline(loader, 'src/boot-loader.js');
checkSyntax(loader, 'src/boot-loader.js');

// ---- page ----
let html = read(join(SRC, 'index.html'));
html = place(html, '<!-- @@CSS@@ -->', `<style>\n/* Broadland Windows CRM ${VERSION} */\n${css}</style>`);
const appText = `\n${js}\n`,
  loaderText = `\n${loader}\n`,
  earlyText = `\n${early}\n`;
const sha = (s) => `'sha256-${createHash('sha256').update(s, 'utf8').digest('base64')}'`;
html = place(html, '@@SCRIPT_HASHES@@', `${sha(earlyText)} ${sha(loaderText)} ${sha(appText)}`);
html = place(html, '<!-- @@EARLY@@ -->', `<script>${earlyText}</script>`);
html = place(
  html,
  '<!-- @@JS@@ -->',
  `<script type="text/plain" id="appjs">${appText}</script>\n<script>${loaderText}</script>`
);

if (PROD) {
  const dir = join(DIST, 'production');
  mkdirSync(dir, { recursive: true });
  const prodOut = join(dir, `${NAME}-${VERSION}.html`);
  writeFileSync(prodOut, html);
  console.log(`Built ${relative(ROOT, prodOut)} (production: no sample data)`);
  process.exit(0);
}
mkdirSync(DIST, { recursive: true });
const out = join(DIST, `${NAME}-${VERSION}.html`);
for (const old of readdirSync(DIST)) {
  // only one build ships: drop older versions
  if (old.startsWith(NAME + '-') && old.endsWith('.html') && join(DIST, old) !== out) unlinkSync(join(DIST, old));
}
writeFileSync(out, html);
writeFileSync(join(ROOT, 'index.html'), html);

// ---- desktop app (installable web app): its files sit beside index.html, which GitHub Pages serves ----
for (const f of readdirSync(join(SRC, 'app'))) {
  const from = join(SRC, 'app', f);
  if (f == 'sw.js') writeFileSync(join(ROOT, f), read(from).replace('@@VERSION@@', pkg.version));
  else writeFileSync(join(ROOT, f), readFileSync(from));
}
/* what is new, shown in the New Version window (src/whats-new.json). v19.18.10: like Discord's What's New, each note is
   a section { "t": heading, "d": a short paragraph } (a plain string is a paragraph on its own), up to six.
   v19.18.20: the file keeps a history, { "releases": [ { "version", "date", "notes" }, ... ] } newest first, so a copy
   two or more versions behind shows everything it missed. Each round adds its release at the top. The older form
   { "date", "notes" } is still read, as this version's notes. */
const sect = (L) =>
  (L || [])
    .slice(0, 6)
    .map((n) => (n && typeof n == 'object' ? { t: String(n.t || ''), d: String(n.d || '') } : String(n)));
let releases = [];
try {
  const W = JSON.parse(read(join(SRC, 'whats-new.json')));
  const R = Array.isArray(W.releases) ? W.releases : [{ version: pkg.version, date: W.date, notes: W.notes }];
  releases = R.filter((r) => r && r.version)
    .slice(0, 30)
    .map((r) => ({
      version: String(r.version),
      date: /^\d{4}-\d{2}-\d{2}$/.test(r.date || '') ? r.date : '',
      sections: sect(r.notes),
    }));
} catch {
  /* no notes this time */
}
if (releases.length && releases[0].version != pkg.version)
  console.warn(`src/whats-new.json: the newest release is ${releases[0].version}, package.json is ${pkg.version}`);
const cur = releases.find((r) => r.version == pkg.version) || { sections: [], date: '' };
const notes = cur.sections,
  date = cur.date || new Date().toISOString().slice(0, 10);
/* `notes` stays plain lines for copies older than v19.18.10 (they show each as a line); v19.18.10 and later read
   `sections`; v19.18.20 and later read `releases` and show every version newer than their own */
const lines = notes.map((n) => (typeof n == 'object' ? [n.t, n.d].filter(Boolean).join(': ') : n)).slice(0, 3);
writeFileSync(
  join(ROOT, 'version.json'),
  JSON.stringify({ version: pkg.version, date, notes: lines, sections: notes, releases }) + '\n'
);
console.log(`Built ${relative(ROOT, out)} and index.html (${Math.round(statSync(out).size / 1024)} KB)`);
