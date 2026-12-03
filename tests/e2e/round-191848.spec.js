// v19.18.48 (the owner's iPhone screenshots): the page's colour glow is a layer pinned to the whole screen, as the start
// screen is, so it runs up behind the clock; nothing uses a "fixed" page background (an iPhone stops that below the
// clock, which left a flat band there).
const { test, expect } = require('../helpers');

test('every page background covers the whole screen, behind the status bar too, day and night', async ({ app }) => {
  for (const bg of ['aurora', 'glow', 'plain'])
    for (const th of ['light', 'dark']) {
      const r = await app.run(
        ([bg, th]) => {
          setTh(th);
          document.body.dataset.bg = bg;
          const b = getComputedStyle(document.body),
            l = getComputedStyle(document.body, '::before');
          return {
            fixedBg: b.backgroundAttachment.includes('fixed'),
            img: b.backgroundImage,
            html: getComputedStyle(document.documentElement).backgroundColor,
            layer: l.content == 'none' ? 'none' : [l.position, l.top, l.left, l.zIndex].join(' '),
            glow: l.backgroundImage.includes('radial-gradient'),
          };
        },
        [bg, th]
      );
      // the page colour sits on the whole screen (nothing painted over it on <html>)
      expect(r.html).toBe('rgba(0, 0, 0, 0)');
      expect(r.fixedBg).toBe(false);
      expect(r.img).toBe('none');
      if (bg == 'plain') expect(r.layer).toBe('none');
      else {
        expect(r.layer).toBe('fixed 0px 0px -1');
        expect(r.glow).toBe(true);
      }
    }
});

// v19.18.49: the status bar colour (theme-color) is the page's own colour for every background and theme
test('the status bar colour is the page colour, for every background, day and night', async ({ app }) => {
  for (const bg of ['aurora', 'glow', 'plain'])
    for (const th of ['light', 'dark']) {
      await app.run(
        ([bg, th]) => {
          document.body.dataset.bg = bg;
          setTh(th);
        },
        [bg, th]
      );
      const read = () =>
        app.run(() => {
          const c = document.createElement('i');
          c.style.color = document.querySelector('meta[name=theme-color]').content;
          document.body.appendChild(c);
          const bar = getComputedStyle(c).color;
          c.remove();
          return bar == getComputedStyle(document.body).backgroundColor;
        });
      await expect.poll(read).toBe(true);
    }
});
