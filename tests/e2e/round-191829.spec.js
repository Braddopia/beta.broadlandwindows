// v19.18.29: Panel Optimiser. The side note is inside the colour boxes (so every box in a row sits on one line), one
// empty piece to start, and the rainbow glow walks the page: the piece's width and height, then the board's thickness
// and colours, then how many.
const { test, expect } = require('../helpers');

const glowing = (app) =>
  app.run(() => {
    const g = document.querySelector('#main .nx-glow');
    return g ? g.querySelector('input,select').id : '';
  });

test('Panel Optimiser: side notes inside the colour boxes, one empty piece, the glow in order', async ({ app }) => {
  const p = app.page;
  await app.role('staff');
  await app.run(() => {
    delete state.cut;
  });
  await app.go('cutting');
  await expect(p.locator('#cut_sheets_0_cIn')).toHaveAttribute('placeholder', 'B – Typically Inside');
  await expect(p.locator('#main .cut-r .hint')).toHaveCount(0);
  /* every box in the board row sits on the same line */
  const tops = await p
    .locator('#main .cut-r-sheets input')
    .evaluateAll((L) => [...new Set(L.map((e) => Math.round(e.getBoundingClientRect().top)))]);
  expect(tops.length).toBe(1);
  await expect(p.locator('#main .cut-r-parts')).toHaveCount(1);
  const order = [];
  for (let i = 0; i < 8; i++) {
    await expect.poll(() => glowing(app)).not.toBe(order[order.length - 1] || 'x');
    const id = await glowing(app);
    order.push(id);
    await p.fill('#' + id, /c(In|Out)$/.test(id) ? 'White' : '400');
  }
  /* (v19.18.30, the owner's request) top to bottom and left to right, as the boxes sit on the page */
  expect(order).toEqual([
    'cut_job_no',
    'cut_job_name',
    'cut_sheets_0_T',
    'cut_sheets_0_cIn',
    'cut_sheets_0_cOut',
    'cut_parts_0_L',
    'cut_parts_0_W',
    'cut_parts_0_qty',
  ]);
  await expect.poll(() => glowing(app)).toBe('');
  /* a new piece starts again from its width */
  await app.call('cutAdd', 'parts');
  await expect.poll(() => glowing(app)).toBe('cut_parts_1_L');
});
