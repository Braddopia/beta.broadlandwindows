/* features/app/install-ask: (v19.18.96, the owner's request) on a computer using the website in a browser, without
   the desktop app installed, a pop-up offers to install it. It shows once the site has been open a few seconds and
   nothing else is open; Not Now asks again in 14 days, Don't Ask Again stops it on this computer. Phones (the
   warehouse screen) are not asked, and neither is a copy opened from a file. */
import { onClick } from '../../core/actions.js';
import { LOGO_SRC } from '../../core/assets.js';
import { html, raw } from '../../core/html.js';
import { $ } from '../../core/dom.js';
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
    if ((st == 'ready' || st == 'browser') && !onPhone() && !later() && !$('#modal.open') && !$('#updWin'))
      installAsk();
  }, 8000);
}
/** the pop-up itself, laid out like the What's New window (v19.18.97, the owner's request) */
export function installAsk() {
  if ($('#instWin')) return;
  const ready = appState() == 'ready',
    e = document.createElement('div');
  e.id = 'instWin';
  e.className = 'updw';
  e.innerHTML = String(
    html`<div class="updw-card" role="dialog" aria-modal="true" aria-labelledby="instT">
      <button type="button" class="updw-x" ${raw(onClick('installAskNo', 'later'))} aria-label="Not now">&times;</button>
      <div class="updw-h"><div class="updw-ic"><img src="${LOGO_SRC.icon}" alt=""></div><div><h2 id="instT">Install The Desktop App</h2><span class="updw-v">Free · Takes a few seconds</span></div></div>
      <div class="updw-b">
        <section class="updw-s c0"><h3>A Window Of Its Own</h3><p>Open the CRM from your Start menu, taskbar or Dock, without the browser around it.</p></section>
        <section class="updw-s c1"><h3>Always Up To Date</h3><p>It updates itself, just like the website.</p></section>
        <section class="updw-s c2"><h3>The Same Data</h3><p>Everything you have done here is there too. Nothing to move over.</p></section>
        ${ready ? '' : html`<section class="updw-s c3"><h3>How To Install</h3><p>${installHow()}</p></section>`}
      </div>
      <div class="updw-f"><b class="updw-r">${ready ? 'Ready To Install' : 'Install It From Your Browser'}</b>
      ${ready ? html`<button type="button" class="btn updw-go" ${raw(onClick('installAskGo'))}>Install App</button>` : html`<button type="button" class="btn updw-go" ${raw(onClick('installAskNo', 'later'))}>Got It</button>`}
      <button type="button" class="updw-l" ${raw(onClick('installAskNo', 'later'))}>Not Now</button><button type="button" class="updw-l" ${raw(onClick('installAskNo', 'never'))}>Don't Ask Again</button></div>
    </div>`
  );
  document.body.appendChild(e);
  e.addEventListener('keydown', (ev) => {
    if (ev.key == 'Escape') installAskNo('later');
    /* keep the keyboard inside the window */
    if (ev.key == 'Tab') {
      const b = [...e.querySelectorAll('button')],
        i = b.indexOf(document.activeElement);
      ev.preventDefault();
      b[(i + (ev.shiftKey ? b.length - 1 : 1)) % b.length].focus();
    }
  });
  requestAnimationFrame(() => {
    e.classList.add('in');
    e.querySelector('.updw-go').focus();
  });
}
const shut = () => {
  const e = $('#instWin');
  if (!e) return;
  e.classList.remove('in');
  e.classList.add('out');
  setTimeout(() => e.remove(), 220);
};
export function installAskNo(how) {
  try {
    localStorage.setItem(KEY, how == 'never' ? 'never' : String(Date.now() + DAYS * 864e5));
  } catch (e) {}
  shut();
}
export function installAskGo() {
  shut();
  installApp();
}
