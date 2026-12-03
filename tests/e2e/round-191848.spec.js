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
            glow: l.backgroundImage.slice(0, 15),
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
        expect(r.glow).toBe('radial-gradient');
      }
    }
});
