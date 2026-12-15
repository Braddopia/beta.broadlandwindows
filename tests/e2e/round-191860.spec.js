// v19.18.60 (the owner's request): the real stock and suppliers, typed in on one desktop, built into the app so every
// device shows them until the online database. Admin Console clears the sample stock first; realStock() puts the
// built-in copy (data/real-stock.json, made by scripts/import-stock.mjs) on each device once.
const { test, expect } = require('../helpers');

test('Clear Sample Stock & Suppliers empties stock and suppliers, keeps everything else, and stays empty', async ({
  app,
}) => {
  await app.role('beta');
  await app.go('admin');
  const before = await app.run(() => ({
    leads: state.leads.length,
    cust: state.contacts.filter((c) => c.type != 'Supplier').length,
  }));
  await app.page.click('[data-act="clearSampleStock"]');
  await app.page.click('[data-act="askGo"]');
  await expect(app.page.locator('.toast')).toContainText('Stock and suppliers cleared');
  const r = await app.run(() =>
    whenSaved().then(() => ({
      items: state.items.length,
      sup: state.suppliers.length,
      supCards: state.contacts.filter((c) => c.type == 'Supplier').length,
      leads: state.leads.length,
      cust: state.contacts.filter((c) => c.type != 'Supplier').length,
    }))
  );
  expect(r).toEqual({ items: 0, sup: 0, supCards: 0, leads: before.leads, cust: before.cust });
  // the sample suppliers and stock do not come back when the app opens again
  await app.page.reload();
  await app.page.waitForFunction(() => window.CRM && window.CRM.state && Array.isArray(window.CRM.state.items));
  const again = await app.run(() => ({ items: state.items.length, sup: state.suppliers.length }));
  expect(again).toEqual({ items: 0, sup: 0 });
});

test('a built-in stock copy replaces the device stock once, keeping its own supplier phone numbers', async ({
  app,
}) => {
  const r = await app.run(() => {
    const s0 = state.suppliers[0];
    const R = {
      ver: 1,
      items: [{ uid: 'r1', item: 'REAL1', desc: 'Real bar', cost: 9.99 }],
      suppliers: [{ name: s0.name, account: 'NEW' }],
      supContacts: [],
      stockLists: { locs: ['Bay 1'], groups: [], colours: [] },
    };
    const first = realStock(R);
    const second = realStock(R);
    return {
      first,
      second,
      items: state.items.map((x) => x.item),
      sup: state.suppliers.map((x) => [x.account, !!x.phone]),
      locs: state.stockLists.locs,
      ver: state.realStockVer,
      noId: state.items.filter((x) => x.uid == null && x.id == null).length,
    };
  });
  expect(r).toEqual({
    first: true,
    second: false,
    items: ['REAL1'],
    sup: [['NEW', true]],
    locs: ['Bay 1'],
    ver: 1,
    noId: 0,
  });
  await app.go('stock');
  await expect(app.page.locator('#main')).toContainText('REAL1');
});

// v19.18.61 (the owner's request): with no suppliers, the empty card is full width, like Inventory with no stock
test('Suppliers with none: the empty card spans the page', async ({ app }) => {
  await app.role('beta');
  await app.run(() => {
    state.suppliers = [];
  });
  await app.go('suppliers');
  const card = app.page.locator('#main .sups > .sup-none');
  await expect(card).toContainText('No suppliers match.');
  const [c, s] = await Promise.all([card.boundingBox(), app.page.locator('#main .sups').boundingBox()]);
  expect(Math.abs(c.width - s.width)).toBeLessThan(2);
});
