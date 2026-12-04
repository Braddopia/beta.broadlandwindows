/* ui/shell/theme: Light and dark mode. */
import { LOGO_SRC } from '../../core/assets.js';
import { $, $$ } from '../../core/dom.js';
import { ICONS, svg } from '../../core/icons.js';

export function setTh(t) {
  document.body.dataset.theme = t;
  try {
    localStorage.setItem('bb_theme', t);
  } catch (e) {}
  $('#thb').innerHTML = svg(t == 'dark' ? ICONS.sun : ICONS.moon);
  $$('.lg-auto').forEach((i) => (i.src = t == 'dark' ? LOGO_SRC.textWhite : LOGO_SRC.textBlue));
}
/* (v19.18.53, the owner's decision after v19.18.47-52) the phone's status bar and the Mac app's title bar are the
   navy set once in index.html and the app manifests, as they were up to v19.18.46. They are never changed while the
   app runs: a phone or the Mac app repaints them late, so any change showed the top catching up after the page. */
