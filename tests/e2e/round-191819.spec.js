// v19.18.19: every printed report follows one standard: words on the left, quantities centred under their heading,
// money on the right, and item codes kept on one line. The screen saver shows the mouse pointer.
const { test, expect } = require('../helpers');

const open = async (app, fn, ...args) => {
  const [w] = await Promise.all([app.nextPopup(), app.call(fn, ...args)]);
  await w.waitForLoadState();
  return w;
};
/* each column of the first table: header alignment, the cells' alignments, and how many short cells wrap */
const cols = (w) =>
  w.evaluate(() => {
    const t = document.querySelector('table.dt'),
      lines = (d) => {
        const r = document.createRange();
        r.selectNodeContents(d);
        return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size;
      };
    return Object.fromEntries(
      [...t.querySelectorAll('thead th')].map((h, i) => {
        const tds = [...t.querySelectorAll('tbody tr')].map((r) => r.children[i]);
        return [
          h.textContent,
          {
            h: getComputedStyle(h).textAlign,
            td: [...new Set(tds.map((d) => getComputedStyle(d).textAlign))],
            wrap: tds.filter((d) => lines(d) > 1).length,
          },
        ];
      })
    );
  });

test('Find It: item codes stay on one line and Qty is centred, header and numbers alike', async ({ app }) => {
  await app.role('staff');
  await app.go('stock');
  await app.call('invRep');
  const w = await open(app, 'invRun', 'find');
  await w.setViewportSize({ width: 800, height: 1100 });
  const c = await cols(w);
  expect(c.Item).toEqual({ h: 'left', td: ['left'], wrap: 0 });
  expect(c.Qty).toMatchObject({ h: 'center', td: ['center'] });
});

test('stock value: counts centred, money on the right, headers matching their cells', async ({ app }) => {
  await app.role('beta');
  await app.go('stock');
  await app.call('invRep');
  const w = await open(app, 'invRun', 'val');
  const c = await cols(w);
  expect(c.Lines).toMatchObject({ h: 'center', td: ['center'] });
  expect(c.Value).toMatchObject({ h: 'right', td: ['right'] });
  expect(c.Share).toMatchObject({ h: 'right', td: ['right'] });
});

test('the screen saver shows the mouse pointer', async ({ app }) => {
  await app.call('saverTry');
  await expect(app.page.locator('#saver')).toBeVisible();
  expect(await app.run(() => getComputedStyle(document.querySelector('#saver')).cursor)).toBe('default');
});
