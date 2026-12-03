/* ui/shell/theme: Light and dark mode. */
import { LOGO_SRC } from '../../core/assets.js';
import { $, $$ } from '../../core/dom.js';
import { ICONS, svg } from '../../core/icons.js';

export function setTh(t) {
  document.body.dataset.theme = t;
  /* (v19.18.47, the owner's request) the phone's status bar takes the page's own colour, light or dark, so the top of
     the screen is part of the page rather than a dark band */
  syncBar();
  try {
    localStorage.setItem('bb_theme', t);
  } catch (e) {}
  $('#thb').innerHTML = svg(t == 'dark' ? ICONS.sun : ICONS.moon);
  $$('.lg-auto').forEach((i) => (i.src = t == 'dark' ? LOGO_SRC.textWhite : LOGO_SRC.textBlue));
}
/** (v19.18.47-49) the phone's status bar takes the page's own colour (light or dark, and the Plain background's), the
    same colour the top of the page fades in from, so there is no line under the clock */
export function syncBar() {
  const c = getComputedStyle(document.body).getPropertyValue('--pgc').trim() || '#e9eef7';
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', c);
}
