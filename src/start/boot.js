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
/** (v19.18.51-52, the owner's report and screen recording: on the iPhone the strip behind the clock stayed the start
    screen's navy for a moment after the page had faded in) the phone paints that strip in the theme colour. It is the
    start screen's navy while the start screen shows, and turns to the page's colour the instant the start screen's
    fade begins: taken from the fade itself (its animationstart), not a timer, which on a phone started late because
    it counted from when the code ran rather than from the first paint. The start screen is removed when it has faded. */
function splashBar() {
  const sp = document.getElementById('splash');
  if (!sp || getComputedStyle(sp).display == 'none' || getComputedStyle(sp).visibility == 'hidden') return syncBar();
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', '#012b59');
  let done = false;
  const go = () => {
    if (done) return;
    done = true;
    syncBar();
  };
  sp.addEventListener('animationstart', (e) => e.animationName == 'spOut' && e.target == sp && go());
  sp.addEventListener('animationend', (e) => {
    if (e.animationName != 'spOut' || e.target != sp) return;
    go();
    sp.remove();
  });
  /* in case the phone skips the animation events (a backgrounded app): never later than the fade's end */
  setTimeout(() => {
    go();
    if (sp.isConnected && getComputedStyle(sp).visibility == 'hidden') sp.remove();
  }, 3000);
}
