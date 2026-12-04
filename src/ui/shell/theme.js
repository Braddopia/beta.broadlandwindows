/* ui/shell/theme: Light and dark mode. */
import { LOGO_SRC } from '../../core/assets.js';
import { $, $$ } from '../../core/dom.js';
import { ICONS, svg } from '../../core/icons.js';

export function setTh(t) {
  document.body.dataset.theme = t;
  barColour(t);
  try {
    localStorage.setItem('bb_theme', t);
  } catch (e) {}
  $('#thb').innerHTML = svg(t == 'dark' ? ICONS.sun : ICONS.moon);
  $$('.lg-auto').forEach((i) => (i.src = t == 'dark' ? LOGO_SRC.textWhite : LOGO_SRC.textBlue));
}
/** (v19.18.54) the Mac app's title bar (and a phone's, where it uses one) is the page colour for the theme in use:
    index.html already gives the system's light or dark one, so this changes nothing unless the theme chosen in the
    CRM differs from the system's. The iPhone's strip behind the clock follows #tcap (03-shell.css). */
export function barColour(t) {
  const c = t == 'dark' ? '#0c1422' : '#e4ebf6';
  document.querySelectorAll('meta[name=theme-color]').forEach((m) => {
    if (m.getAttribute('content') != c) m.setAttribute('content', c);
  });
}
