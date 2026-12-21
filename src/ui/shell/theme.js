/* ui/shell/theme: Light and dark mode. */
import { LOGO_SRC } from '../../core/assets.js';
import { $, $$ } from '../../core/dom.js';
import { ICONS, svg } from '../../core/icons.js';

/* (v19.18.96, the owner's request) dark by default, following the device: with nothing picked on this device the
   site takes the device's own light or dark setting, and changes with it; dark when the device does not say. Picking
   Light or Dark keeps that; Match Device (Settings) goes back to following the device. */
export const sysTheme = () => {
  try {
    return matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  } catch (e) {
    return 'dark';
  }
};
/** what this device picked: 'light', 'dark' or 'auto' (follow the device) */
export function themePick() {
  try {
    const t = localStorage.getItem('bb_theme');
    return t == 'light' || t == 'dark' ? t : 'auto';
  } catch (e) {
    return 'auto';
  }
}
/** start-up: the picked theme, or the device's, and follow the device when it changes */
export function themeStart() {
  thApply(themePick() == 'auto' ? sysTheme() : themePick());
  try {
    matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => {
      if (themePick() == 'auto') thApply(sysTheme());
    });
  } catch (e) {}
}
/** pick a theme ('light', 'dark' or 'auto') and keep the choice on this device */
export function setTh(t) {
  try {
    if (t == 'auto') localStorage.removeItem('bb_theme');
    else localStorage.setItem('bb_theme', t);
  } catch (e) {}
  thApply(t == 'auto' ? sysTheme() : t);
}
function thApply(t) {
  document.body.dataset.theme = t;
  barColour();
  $('#thb').innerHTML = svg(t == 'dark' ? ICONS.sun : ICONS.moon);
  $$('.lg-auto').forEach((i) => (i.src = t == 'dark' ? LOGO_SRC.textWhite : LOGO_SRC.textBlue));
}
/** (v19.18.55) the Mac app's title bar is exactly the page colour: it reads
    --pgc, the colour the page itself is painted with for the theme and Page Background in use. early-look.js sets
    the theme and the bar before the first paint, so on start-up this changes nothing; it only runs again when the
    theme or the Page Background is changed. */
export function barColour() {
  const c = getComputedStyle(document.body).getPropertyValue('--pgc').trim();
  if (!c) return;
  document.querySelectorAll('meta[name=theme-color]').forEach((m) => {
    if (m.getAttribute('content') != c) m.setAttribute('content', c);
  });
}
