/* start/boot: The last start-up step: first draw of the page and background syncs. */
import { ssoBoot } from '../features/sign-in/sign-in.js';
import { tourBoot } from '../features/tour/tour.js';
import { seedHM, syncHM } from '../integrations/hallmark.js';
import { render } from '../ui/shell/router.js';
import { syncBar } from '../ui/shell/theme.js';

/* ==========================================================================
   99 · Start-up
   ========================================================================== */
export function boot() {
  seedHM();
  ssoBoot();
  render();
  if (!document.body.classList.contains('gated')) tourBoot();
  splashBar();
  document.body.classList.add('ready');
  setTimeout(() => document.body.classList.remove('ready'), 2000);
  setTimeout(() => syncHM(true), 1500);
  setInterval(() => syncHM(true), 600000);
}
/** (v19.18.51, the owner's report: on the phone the page came in and the top strip only caught up after) the phone
    paints the strip under the clock itself. While the start screen shows, the strip is the start screen's navy; it
    turns to the page's colour as the start screen begins to fade (2.25s, set in 03-shell.css), not after, and the start
    screen is taken away the moment its fade ends so the phone redraws the strip at once. */
function splashBar() {
  const sp = document.getElementById('splash');
  if (!sp || getComputedStyle(sp).display == 'none') return syncBar();
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', '#012b59');
  setTimeout(syncBar, 2250);
  setTimeout(() => sp.remove(), 2720);
}
