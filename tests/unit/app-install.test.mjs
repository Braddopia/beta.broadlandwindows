// (v19.18.83) the desktop app's install files: both manifests describe the same app, every icon they name exists,
// every shortcut opens a page every account can see, and the service worker saves its offline copy when it installs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { ROLES } from '../../src/config/roles.js';

const APP = new URL('../../src/app/', import.meta.url);
const read = (f) => readFileSync(new URL(f, APP), 'utf8');
const manifests = ['manifest.webmanifest', 'manifest-mac.webmanifest'].map((f) => [f, JSON.parse(read(f))]);

test('each manifest is a complete, installable description of the same app', () => {
  for (const [f, m] of manifests) {
    for (const k of ['id', 'name', 'short_name', 'start_url', 'scope', 'display', 'icons'])
      assert.ok(m[k], `${f} has ${k}`);
    assert.equal(m.id, './', `${f}: the app keeps the same identity`);
    assert.equal(m.display, 'standalone');
    assert.ok(m.icons.some((i) => i.sizes == '192x192') && m.icons.some((i) => i.sizes == '512x512'), f);
    const icons = [...m.icons, ...(m.shortcuts || []).flatMap((s) => s.icons || [])];
    for (const i of icons) assert.ok(existsSync(new URL(i.src, APP)), `${f}: ${i.src} exists`);
  }
  const [[, a], [, b]] = manifests;
  for (const k of ['id', 'name', 'start_url', 'scope', 'display']) assert.equal(a[k], b[k], k);
  assert.deepEqual(
    a.shortcuts.map((s) => s.url),
    b.shortcuts.map((s) => s.url)
  );
});

test('every shortcut opens a page that every account can see', () => {
  for (const [f, m] of manifests)
    for (const s of m.shortcuts) {
      const v = new URL(s.url, 'https://x/').searchParams.get('open');
      for (const [r, R] of Object.entries(ROLES)) assert.ok(R.v == '*' || R.v.includes(v), `${f}: ${r} can open ${v}`);
    }
});

test('the service worker keeps its offline copy before taking over, and only for the CRM page', () => {
  const sw = read('sw.js');
  assert.match(sw, /'install'[\s\S]*addAll\(\['\.\/'/);
  assert.match(sw, /@@VERSION@@/);
  assert.match(sw, /url\.pathname == base/);
});
