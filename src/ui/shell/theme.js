/* ui/shell/theme: Light and dark mode. */
import { LOGO_SRC } from '../../core/assets.js';
import { $, $$ } from '../../core/dom.js';
import { ICONS, svg } from '../../core/icons.js';

export function setTh(t) {
  document.body.dataset.theme = t;
  barColour();
  try {
    localStorage.setItem('bb_theme', t);
  } catch (e) {}
  $('#thb').innerHTML = svg(t == 'dark' ? ICONS.sun : ICONS.moon);
  $$('.lg-auto').forEach((i) => (i.src = t == 'dark' ? LOGO_SRC.textWhite : LOGO_SRC.textBlue));
}
/** (v19.18.55) the Mac app's title bar (and a phone's, where it uses one) is exactly the page colour: it reads
    --pgc, the colour the page itself is painted with for the theme and Page Background in use. boot-loader.js sets
    the theme and the bar before the first paint, so on start-up this changes nothing; it only runs again when the
    theme or the Page Background is changed. The iPhone's strip behind the clock follows #tcap (03-shell.css). */
export function barColour() {
  const c = getComputedStyle(document.body).getPropertyValue('--pgc').trim();
  if (!c) return;
  document.querySelectorAll('meta[name=theme-color]').forEach((m) => {
    if (m.getAttribute('content') != c) m.setAttribute('content', c);
  });
}
