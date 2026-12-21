/* features/app/install-ask: (v19.18.96, the owner's request) on a computer using the website in a browser, without
   the desktop app installed, a pop-up offers to install it. It shows once the site has been open a few seconds and
   nothing else is open; Not Now asks again in 14 days, Don't Ask Again stops it on this computer. Phones (the
   warehouse screen) are not asked, and neither is a copy opened from a file. */
import { onClick } from '../../core/actions.js';
import { LOGO_SRC } from '../../core/assets.js';
import { html, raw } from '../../core/html.js';
import { $ } from '../../core/dom.js';
import { closeModal, openModal } from '../../ui/modal.js';
import { appState, installApp, installHow } from './desktop-app.js';

const KEY = 'bb_inst_ask',
  DAYS = 14;
const later = () => {
  try {
    const v = localStorage.getItem(KEY);
    return v == 'never' || (+v > 0 && Date.now() < +v);
  } catch (e) {
    return true;
  }
};
const onPhone = () => typeof matchMedia == 'function' && matchMedia('(max-width:700px)').matches;
/** start-up step: ask a few seconds after the site opens (the browser says by then whether it can install) */
export function startInstallAsk() {
  setTimeout(() => {
    const st = appState();
    if ((st == 'ready' || st == 'browser') && !onPhone() && !later() && !$('#modal.open')) installAsk();
  }, 8000);
}
/** the pop-up itself */
export function installAsk() {
  const ready = appState() == 'ready';
  openModal(
    String(html`<button class="mx" data-act="closeModal" aria-label="Close">&times;</button>
    <div class="ia"><img class="ia-ic" src="${LOGO_SRC.icon}" alt="" aria-hidden="true"><div><h2>Install The Desktop App</h2>
    <p class="muted">Open the CRM from your Start menu, taskbar or Dock in a window of its own, without the browser around it. It stays up to date by itself and keeps the same data as the website.</p>
    ${ready ? '' : html`<p class="ia-how"><b>How:</b> ${installHow()}</p>`}</div></div>
    <div class="mact"><button class="btn ghost l" ${raw(onClick('installAskNo', 'never'))}>Don't Ask Again</button><button class="btn ghost" ${raw(onClick('installAskNo', 'later'))}>Not Now</button>${ready ? html`<button class="btn" ${raw(onClick('installAskGo'))}>Install App</button>` : html`<button class="btn" ${raw(onClick('installAskNo', 'later'))}>Got It</button>`}</div>`),
    'md'
  );
}
export function installAskNo(how) {
  try {
    localStorage.setItem(KEY, how == 'never' ? 'never' : String(Date.now() + DAYS * 864e5));
  } catch (e) {}
  closeModal();
}
export function installAskGo() {
  closeModal();
  installApp();
}
