// Outside JSON (the saved copy, another tab's save, a backup file) can never write onto Object.prototype, and the page's
// security policy only lets in the exact third-party scripts the app loads.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parseJson, safeKey } from '../../src/core/safe-json.js';
import { mergeGone, mergeState } from '../../src/data/merge.js';

const clean = () => {
  for (const k of ['polluted', 'money', 'x', '2026-11-08']) delete Object.prototype[k];
};

test('parseJson drops __proto__, constructor and prototype keys at every depth (escaped spellings too)', () => {
  const n = parseJson(
    '{"a":1,"__proto__":{"polluted":1},"list":[{"id":"L1","constructor":{"prototype":{"polluted":1}}}],' +
      '"deep":{"\\u005f_proto__":{"polluted":1},"ok":"\\u00e9"}}'
  );
  assert.equal(n.a, 1);
  assert.equal(Object.getPrototypeOf(n), Object.prototype);
  assert.equal(Object.hasOwn(n, '__proto__'), false);
  assert.deepEqual(Object.keys(n.list[0]), ['id']);
  assert.deepEqual(Object.keys(n.deep), ['ok']);
  assert.equal(n.deep.ok, 'é');
  assert.equal({}.polluted, undefined);
  // ordinary data is read exactly as JSON.parse reads it
  const plain = '{"items":[{"pid":"P1","qty":2}],"leads":[],"co":{"name":"Sample Ltd"}}';
  assert.deepEqual(parseJson(plain), JSON.parse(plain));
  assert.equal(safeKey('__proto__'), false);
  assert.equal(safeKey('constructor'), false);
  assert.equal(safeKey('L1'), true);
});

test('a deletion list called "__proto__" in a saved copy does not pollute Object.prototype when merged', () => {
  const now = Date.now();
  try {
    const saved = JSON.parse(`{"__proto__":{"money":${now},"x":${now}},"leads":{"__proto__":${now},"L1":${now}}}`);
    const out = mergeGone(saved, {}, now);
    assert.equal({}.money, undefined, 'Object.prototype was written to');
    assert.equal({}.x, undefined);
    assert.equal(Object.hasOwn(out, '__proto__'), false);
    assert.deepEqual(Object.keys(out.leads), ['L1']);
  } finally {
    clean();
  }
});

test('mergeState never copies a "__proto__" key from either copy', () => {
  const now = Date.now();
  try {
    const saved = JSON.parse(
      `{"items":[],"__proto__":{"polluted":1},"_deleted":{"__proto__":{"polluted":${now}}},"co":{"name":"A"}}`
    );
    const mine = JSON.parse('{"items":[],"__proto__":{"polluted":2},"co":{"name":"B"}}');
    const { data } = mergeState(saved, mine);
    assert.equal(Object.hasOwn(data, '__proto__'), false);
    assert.equal(Object.getPrototypeOf(data), Object.prototype);
    assert.equal(data.co.name, 'B');
    assert.equal(data.polluted, undefined);
    assert.equal({}.polluted, undefined);
  } finally {
    clean();
  }
});

test('the security policy allows exactly the third-party scripts the app loads, not whole sites', () => {
  const page = readFileSync(new URL('../../src/index.html', import.meta.url), 'utf8');
  const csp = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(page)[1];
  const scriptSrc = /script-src ([^;]+)/.exec(csp)[1].split(/\s+/);
  const hosts = scriptSrc.filter((s) => /^https:/.test(s));
  for (const h of hosts) assert.match(h, /^https:\/\/[^/]+\/.+/, `${h} allows every script on that site`);
  assert.ok(!/unsafe-inline|unsafe-eval/.test(scriptSrc.join(' ')), 'inline code must stay blocked');
  // every script URL the code loads is listed exactly
  const src = new URL('../../src/', import.meta.url).pathname;
  const files = [];
  (function walk(d) {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (p.endsWith('.js')) files.push(p);
    }
  })(src);
  const used = new Set();
  for (const f of files)
    for (const m of readFileSync(f, 'utf8').matchAll(
      /['"](https:\/\/[^'"]+?\.js|https:\/\/accounts\.google\.com\/gsi\/client)['"]/g
    ))
      used.add(m[1]);
  assert.ok(used.size >= 3, 'found the scanner, Microsoft and Google sign-in scripts');
  for (const u of used) assert.ok(hosts.includes(u), `${u} is loaded but not allowed by the security policy`);
});
