/* ui/shell/data-events: how the screen answers the data layer's messages (see core/events.js). */
import { $ } from '../../core/dom.js';
import { on } from '../../core/events.js';
import { setBusyCheck } from '../../data/sync.js';
import { tmpDraw } from '../forms/photos.js';
import { toast } from '../toast.js';
import { render } from './router.js';
import { showUpdate } from './update-card.js';

/* start-up step (run once by main.js, before the data is loaded) */
let shownOn = '';
export function connectDataToScreen() {
  on('notice', (text) => toast(text));
  /* someone typing in a box on the page (a stock-take count) keeps the box and what they have typed so far: the page
     is updated around it instead of being drawn again */
  on('data-replaced', () => {
    const a = document.activeElement;
    render(!!(a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.nodeName) && a.closest('#main')));
  });
  /* the desktop app (or a tab) is on an older version than the one just published: offer to reload */
  on('update-ready', (u) => {
    showUpdate(u);
    /* Settings says a new version is ready (v19.18.10). (v19.18.32) Only once for each new version: the check runs
       every 30 seconds, and drawing the page again each time replayed its opening (the screen seemed to jump) */
    if (document.body.dataset.view == 'settings' && !$('.ov.open') && u && u.version != shownOn) {
      shownOn = u.version;
      render(true);
    }
  });
  on('photos-loaded', () => {
    try {
      if ($('#modal.open') && typeof tmpDraw == 'function' && tmpDraw) tmpDraw();
    } catch (e) {}
    try {
      render(true);
    } catch (e) {}
  });
  /* a newer copy from another tab waits while a popup is open */
  setBusyCheck(() => !!$('.ov.open'));
}
