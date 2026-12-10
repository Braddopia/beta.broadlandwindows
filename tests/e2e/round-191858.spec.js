// v19.18.58, production plan step 1 (docs/production-backend-plan.md): the groundwork for a backend.
// - every save works out what changed, record by record (data/changes.js), stamping records the page did not stamp
// - record lists are only added to through the repository (lint rule), stock lines all have their own id
// - numbers come from one function (numNext)
// - `npm run build:production` makes a copy with no sample data at all
const { test, expect } = require('../helpers');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

test('a record changed without the repository is stamped on save, with who and a new version', async ({ app }) => {
  const r = await app.run(() => {
    const l = state.leads[0],
      v = (l._meta && l._meta.version) || 0;
    l.notes = 'Changed directly by a test';
    store();
    return whenSaved().then(() => ({ v, after: l._meta.version, by: l._meta.updatedBy }));
  });
  expect(r.after).toBe(r.v + 1);
  expect(r.by).toBeTruthy();
});

test('every stock line has its own id, and new lines go through the repository with _meta', async ({ app }) => {
  const r = await app.run(() => {
    const before = state.items.length;
    stockRows.first(moveRow(products()[0], 'add', 1, (+products()[0].stock || 0) + 1));
    return {
      noId: state.items.filter((x) => x.uid == null && x.id == null).length,
      added: state.items.length - before,
      meta: !!state.items[0]._meta && state.items[0]._meta.version == 1,
    };
  });
  expect(r).toEqual({ noId: 0, added: 1, meta: true });
});

test('a deleted stock movement put back with Undo stays put back, and is not left marked as deleted', async ({
  app,
}) => {
  await app.role('beta');
  const r = await app.run(() => {
    const row = state.items.find((x) => isMove(x) && state.items.filter((y) => y.pid == x.pid).length > 1);
    const uid = row.uid;
    state.items = state.items.filter((x) => x !== row);
    store();
    return whenSaved().then(() => {
      const gone = !!(state._deleted && state._deleted.items && uid in state._deleted.items);
      stockRows.add(row, { at: 0, keepMeta: true });
      store();
      return whenSaved().then(() => ({
        gone,
        back: state.items.some((x) => x.uid == uid),
        stillDeleted: !!(state._deleted.items && uid in state._deleted.items),
      }));
    });
  });
  expect(r).toEqual({ gone: true, back: true, stillDeleted: false });
});

test('new lead, contract and service call numbers all come from numNext', async ({ app }) => {
  const r = await app.run(() => [numNext('lead'), numNext('contract'), numNext('call')]);
  expect(r[0]).toMatch(/^L\d{4}$/);
  expect(r[1]).toMatch(/^\d{7}$/);
  expect(r[2]).toMatch(/^S-\d{4}$/);
});

test('the production build starts with no sample data and every page opens without an error', async ({ page }) => {
  test.setTimeout(90000);
  const root = path.join(__dirname, '..', '..');
  execFileSync('node', [path.join(root, 'scripts', 'build.mjs'), '--production'], { cwd: root });
  const dir = path.join(root, 'dist', 'production');
  const file = fs.readdirSync(dir).find((f) => f.endsWith('.html'));
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.context().route(/^https?:\/\//, (r) => r.abort());
  await page.goto('file://' + path.join(dir, file));
  await page.waitForFunction(() => window.CRM && document.querySelector('#main').children.length > 0);
  const lists = await page.evaluate(() =>
    Object.entries(CRM.state)
      .filter(([, v]) => Array.isArray(v) && v.length)
      .map(([k]) => k)
  );
  expect(lists.filter((k) => k != 'audit')).toEqual([]);
  await page.evaluate(() => CRM.setRole('beta'));
  for (const v of [
    'home',
    'leads',
    'contracts',
    'fitting',
    'service',
    'deliveries',
    'stock',
    'contacts',
    'staff',
    'holidays',
    'reports',
    'admin',
    'messages',
    'suppliers',
    'cutting',
    'bars',
    'tags',
    'live',
  ]) {
    await page.evaluate((v) => CRM.go(v), v);
    await page.waitForTimeout(80);
  }
  expect(errors).toEqual([]);
  // the demo build in index.html still has its sample data
  expect(fs.readFileSync(path.join(root, 'index.html'), 'utf8')).toContain('const APP_SAMPLE=true');
});
