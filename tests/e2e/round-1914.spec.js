// v19.14: review counts update themselves, Messages layout, full-width Fitting Schedule and Stock Take,
// a side menu that scrolls on short screens, and no blue fill on hover over the holiday ring or calendar days.
const { test, expect } = require('../helpers');

test('new review figures from the daily file reach the Overview and the Office floor board', async ({ app }) => {
  await app.role('beta');
  await app.go('home');
  await expect(app.page.locator('#main .rate')).toContainText('(26 reviews)');
  await app.run(() =>
    reviewFeed({
      updated: '2026-11-08T05:23:00Z',
      google: { score: 4.6, count: 140 },
      trustpilot: { score: 4.7, count: 34 },
    })
  );
  await expect(app.page.locator('#main .rate')).toContainText('Trustpilot (34 reviews)');
  await expect(app.page.locator('#main .rate')).toContainText('Google (140 reviews)');
  // the links typed in Admin Console are kept, and the change is in the audit log
  expect(await app.run(() => [state.brand.tp.count, typeof state.brand.tp.url])).toEqual([34, 'string']);
  expect(
    await app.run(() => state.audit.some((a) => /Review scores updated automatically/.test(JSON.stringify(a))))
  ).toBe(true);
  await app.call('setUI', 'board', 'office');
  await app.go('live');
  await expect(app.page.locator('#main')).toContainText('34 reviews');
  expect(app.errors).toEqual([]);
});

test('Messages: People as wide as Chats, Report A Problem centred at the foot of People, its line level with the message box', async ({
  app,
}) => {
  await app.page.setViewportSize({ width: 1440, height: 900 });
  await app.role('beta');
  await app.go('messages');
  const r = await app.run(() => {
    const b = (s) => document.querySelector(s).getBoundingClientRect();
    const rp = b('.msn-p .msn-rp .btn'),
      p = b('.msn-p');
    return {
      sameWidth: Math.abs(b('.msn-l').width - p.width) < 1,
      inPeople: !!document.querySelector('.msn-p .msn-rp') && !document.querySelector('.msn-l .msn-rp'),
      centred: Math.abs((p.left + p.right) / 2 - (rp.left + rp.right) / 2) < 1.5,
      lineLevel: Math.abs(b('.msn-p .msn-rp').top - b('.msn-in').top) < 1,
      bottom: Math.abs(p.bottom - rp.bottom) < 30,
    };
  });
  expect(r).toEqual({ sameWidth: true, inPeople: true, centred: true, lineLevel: true, bottom: true });
});

test('the Fitting Schedule board and the Stock Take page use the full width', async ({ app }) => {
  await app.page.setViewportSize({ width: 1440, height: 900 });
  await app.role('beta');
  const full = (sel) =>
    app.run((s) => {
      const main = document.querySelector('#main'),
        cs = getComputedStyle(main),
        r = main.getBoundingClientRect(),
        left = r.left + parseFloat(cs.paddingLeft),
        right = r.left + main.clientWidth - parseFloat(cs.paddingRight),
        e = document.querySelector(s).getBoundingClientRect();
      return Math.abs(e.left - left) < 2 && Math.abs(e.right - right) < 2;
    }, sel);
  await app.call('setUI', 'board', 'schedule');
  await app.go('live');
  expect(await full('#main .fs-wrap')).toBe(true);
  await app.go('stock');
  await app.call('setUI', 'inv.v', 'take');
  expect(await full('#main .take-home')).toBe(true);
});

test('on a short screen the side menu keeps its group names and scrolls', async ({ app }) => {
  await app.page.setViewportSize({ width: 1440, height: 480 }); // short enough that the menu cannot fit with any font
  await app.role('beta');
  await app.go('home');
  // wait for every menu entry to be drawn (an administrator has over 20), then check (re-checked for a few seconds)
  await expect.poll(() => app.run(() => document.querySelectorAll('#nav .nav').length)).toBeGreaterThan(20);
  await expect
    .poll(() =>
      app.run(() => {
        const n = document.querySelector('#nav');
        return {
          groupNames: [...n.querySelectorAll('.nl')].every((x) => x.offsetHeight > 0),
          scrolls: n.scrollHeight > n.clientHeight + 5 && getComputedStyle(n).overflowY == 'auto',
        };
      })
    )
    .toEqual({ groupNames: true, scrolls: true });
});

test('no blue fill on hover over the holiday ring or a calendar day', async ({ app }) => {
  await app.page.setViewportSize({ width: 1440, height: 900 });
  await app.role('beta');
  await app.go('home');
  await app.page.locator('#main .hol2').hover();
  expect(await app.run(() => getComputedStyle(document.querySelector('#main .hol2')).backgroundColor)).toBe(
    'rgba(0, 0, 0, 0)'
  );
  await app.go('fitting');
  const day = app.page.locator('#main .dc2').nth(10);
  await day.hover();
  expect(
    await day.evaluate((e) => getComputedStyle(e).backgroundImage + getComputedStyle(e).backgroundColor)
  ).not.toContain('226, 237, 250');
});

test('Settings (Reviews) says whether review figures update by themselves (v19.15; in Settings from v19.18.83)', async ({
  app,
}) => {
  await app.role('beta');
  await app.go('settings');
  // the tests open the site as a file, so the daily figures are not read here, and the card says so
  await expect(app.page.locator('#main .rv-feed')).toContainText('Opened from a file');
  await app.run(() => reviewFeed({ updated: '2026-11-08T05:23:00Z', trustpilot: { score: 4.6, count: 26 } }));
  await app.go('home');
  await app.go('settings');
  await expect(app.page.locator('#main .rv-feed.ok')).toContainText('update automatically each morning');
});

test('older sample data is brought up to date once: sample bars 3M become 6.5M, Trustpilot 21 becomes 26', async ({
  app,
}) => {
  const r = await app.run(() => {
    const it = { pid: '0003', item: 'KL005', length: '3M', stock: 74 },
      other = { pid: '0009', item: 'REAL-1', length: '3M', stock: 5 };
    state.items = [it, other];
    state.brand.tp.count = '21';
    delete state.sample1915;
    sampleRefresh();
    const out = [it.length, other.length, state.brand.tp.count];
    state.brand.tp.count = '40'; // a real figure typed later is never changed again
    sampleRefresh();
    return [...out, state.brand.tp.count];
  });
  expect(r).toEqual(['6.5M', '3M', '26', '40']);
});

test('the very first sample stock is replaced once by the full sample; real stock is never touched', async ({
  app,
}) => {
  const r = await app.run(() => {
    const old = (pid, item) => ({ pid, item, length: '4MM', stock: 62, type: 'add' });
    state.items = [old('0001', 'ACET848'), old('0002', 'VG920 KL010'), old('0003', 'KL005')];
    delete state.sample1916;
    sampleStockRefresh();
    const replaced = [products().length, products().some((p) => p.item == 'MPL-35'), state.items.every((x) => x.uid)];
    // stock with anything real in it stays exactly as it is
    state.items = [old('0001', 'ACET848'), old('0002', 'MY-OWN-CODE')];
    delete state.sample1916;
    sampleStockRefresh();
    return [...replaced, state.items.length];
  });
  expect(r).toEqual([22, true, true, 2]);
});

test('every account sees the Company Details (VAT number, emails) to refer to; only administrators edit them', async ({
  app,
}) => {
  await app.go('settings');
  const card = app.page.locator('#main .set-c:has(h2 span:text-is("Company Details"))');
  await expect(card).toBeVisible();
  await expect(card).toContainText('Business name');
  await expect(card.locator('button:text-is("Edit")')).toHaveCount(0);
  await expect(app.page.locator('#main .set-c:has(h2 span:text-is("Money And Invoices"))')).toHaveCount(0);
  await app.role('beta');
  await app.go('settings');
  await expect(
    app.page.locator('#main .set-c:has(h2 span:text-is("Company Details"))').locator('button:text-is("Edit")')
  ).toHaveCount(1);
});
