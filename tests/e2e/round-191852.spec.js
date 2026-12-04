// v19.18.52 (the owner's screen recording): the strip behind the iPhone clock is the start screen's navy while the
// start screen shows, and turns to the page colour the moment the start screen starts to fade (not a timer that could
// run late); the start screen is removed once it has faded.
const { test, expect } = require('../helpers');

// the tests normally run with reduced motion, which skips the start screen
test.use({ reducedMotion: 'no-preference' });

test('the status bar colour changes as the start screen starts to fade, then the start screen goes', async ({ app }) => {
  const p = app.page;
  await expect(p.locator('meta[name=theme-color]')).toHaveAttribute('content', '#012b59');
  const at = await p.evaluate(
    () =>
      new Promise((res) =>
        document.getElementById('splash').addEventListener('animationstart', (e) => {
          if (e.animationName == 'spOut')
            setTimeout(() => res(document.querySelector('meta[name=theme-color]').content), 0);
        })
      )
  );
  expect(at).toBe(await app.run(() => getComputedStyle(document.body).getPropertyValue('--pgc').trim()));
  await expect(p.locator('#splash')).toHaveCount(0, { timeout: 4000 });
  expect(app.errors).toEqual([]);
});

test.describe('with motion reduced', () => {
  test.use({ reducedMotion: 'reduce' });
  test('no start screen, so the status bar is the page colour straight away', async ({ app }) => {
    await expect
      .poll(() => app.page.locator('meta[name=theme-color]').getAttribute('content'))
      .toBe(await app.run(() => getComputedStyle(document.body).getPropertyValue('--pgc').trim()));
  });
});
