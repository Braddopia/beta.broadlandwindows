/* ui/shell/update-card: the "A New Version Is Ready" window (v19.17.5, the owner's choice: in the middle of the
   screen until restarted).
   features/app/desktop-app.js checks version.json often (every page change, coming back to the window, every 2
   minutes) and emits 'update-ready' with the new version and up to three lines of what is new. The window sits in the
   middle of a dimmed screen with Restart Now. "Remind Me In 10 Minutes" (or Esc) puts it away and leaves a small
   "Update ready" chip at the bottom, which restarts in one click; after 10 minutes the next check brings the window
   back. It waits while another pop-up window, a tour or the screen saver is open, so nothing being typed is lost. */
import { $ } from '../../core/dom.js';
import { html } from '../../core/html.js';
import { LOGO_SRC } from '../../core/assets.js';
import { openModal } from '../modal.js';
import { toast } from '../toast.js';
import { whenSaved } from '../../data/persistence.js';

const LATER_MS = 10 * 60 * 1000;
/** "28 November 2026" */
const longDate = (d) =>
  new Date(d + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
let laterUntil = 0,
  /* the version that was put away with Remind Me: a newer one shows straight away (v19.18.24, the owner's choice) */
  laterVer = '',
  last = null,
  retryT = 0;

/** show the window for update u = { version, notes, app }; while snoozed, only the chip */
export function showUpdate(u) {
  if (!u || document.body.classList.contains('tv')) return;
  last = u;
  /* put away with Remind Me Later: only the chip, unless someone pressed Check For Updates */
  if (!u.force && performance.now() < laterUntil && u.version == laterVer) return showChip(u);
  /* a newer version than the one on show (or in the chip): draw it again with everything missed */
  const open = $('#updWin');
  if (open && open.dataset.v == u.version) return;
  if (open) open.remove();
  /* (v19.18.3) wait while a pop-up window, a tour or the screen saver is showing, then try again by itself. The
     screen saver's scene stays on the page once it has been used, so it counts only while it is on ('#saver.on');
     before, its hidden scene stopped the window from ever showing again. */
  if ($('.ov.open') || $('#saver.on') || $('#tour.open')) {
    clearTimeout(retryT);
    /* (v19.18.25) looked at again every second, so it shows the moment the screen saver or pop-up closes */
    retryT = setTimeout(() => showUpdate(last), 1000);
    return;
  }
  const where = u.app ? 'app' : 'page',
    keep = (L) => (L || []).filter((n) => n && (typeof n != 'object' || n.t || n.d)),
    notes = keep(u.notes),
    /* (v19.18.20) two or more versions behind: every version missed, newest first, each under its own heading */
    rel = (u.releases || []).filter((r) => keep(r.notes).length),
    many = rel.length > 1;
  const secs = (L) =>
    L.map((n, k) =>
      typeof n == 'object'
        ? html`<section class="updw-s c${k % 4}">${n.t ? html`<h3>${n.t}</h3>` : ''}<p>${n.d}</p></section>`
        : html`<section class="updw-s"><p>${n}</p></section>`
    );
  $('#updChip')?.remove();
  const e = document.createElement('div');
  e.id = 'updWin';
  e.className = 'updw';
  e.dataset.v = u.version;
  e.innerHTML = String(
    html`<div class="updw-card" role="dialog" aria-modal="true" aria-labelledby="updT" aria-describedby="updS">
      <button type="button" class="updw-x" data-act="updLater" aria-label="Remind me in 10 minutes">&times;</button>
      <div class="updw-h"><div class="updw-ic"><img src="${LOGO_SRC.icon}" alt=""></div><div><h2 id="updT">What's New</h2><span class="updw-v">Version ${u.version}${u.date ? ' · ' + longDate(u.date) : ''}</span></div></div>
      <div class="updw-b">${
        many
          ? html`<p class="updw-m">${rel.length} updates since your version, newest first.</p>${rel.map(
              (r) =>
                html`<div class="updw-rel"><h4>Version ${r.version}${r.date ? ' · ' + longDate(r.date) : ''}</h4>${secs(keep(r.notes))}</div>`
            )}`
          : notes.length
            ? secs(notes)
            : html`<section class="updw-s"><p>Small fixes and improvements.</p></section>`
      }</div>
      <div class="updw-f"><b class="updw-r">A New Version Is Ready</b><p id="updS">Restart the ${where} to start using it. Everything you have done is saved.</p>
      <button type="button" class="btn updw-go" data-act="updRestart">Restart Now</button>
      <button type="button" class="updw-l" data-act="updLater">Remind Me In 10 Minutes</button></div>
    </div>`
  );
  document.body.appendChild(e);
  e.addEventListener('keydown', (ev) => {
    if (ev.key == 'Escape') updLater();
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
/** the small reminder at the bottom while the window is put away */
function showChip(u) {
  const had = $('#updChip');
  if (had && had.dataset.v == u.version) return;
  if (had) had.remove();
  const c = document.createElement('div');
  c.id = 'updChip';
  c.className = 'updc';
  c.dataset.v = u.version;
  c.setAttribute('role', 'status');
  c.innerHTML = String(
    html`<span class="updc-dot"></span><span>Version ${u.version} is ready</span><button type="button" data-act="updRestart">Restart</button>`
  );
  document.body.appendChild(c);
}
/** Restart Now: load the newest version */
export function updRestart() {
  /* (v19.18.32, the owner's rule: nothing may be lost to an update) a window with boxes still open is finished or
     closed first, and the restart waits until every save has reached the disk */
  const m = $('#modal');
  if (m && m.classList.contains('open') && $('#mbox input:not([type=hidden]):not([readonly]), #mbox textarea')) {
    toast('Save or close the open window first, so nothing you have typed is lost. Then press Restart.');
    return;
  }
  document.body.classList.add('upd-going');
  Promise.race([whenSaved(), new Promise((ok) => setTimeout(ok, 4000))]).then(() => location.reload());
}
/** Remind Me In 10 Minutes: put the window away, keep the chip */
export function updLater() {
  laterUntil = performance.now() + LATER_MS;
  laterVer = last ? last.version : '';
  const e = $('#updWin');
  if (e) {
    e.classList.remove('in');
    e.classList.add('out');
    setTimeout(() => e.remove(), 220);
  }
  if (last) showChip(last);
}

/** (v19.18.24, the owner's choice) Settings, Change Log: what changed in the newest version (v19.18.43: that one only) */
export function changeLog() {
  /* (v19.18.43, the owner's request) only the newest version now, not the whole history */
  const R = (typeof APP_NOTES != 'undefined' && Array.isArray(APP_NOTES) ? APP_NOTES : []).slice(0, 1);
  openModal(
    String(
      html`<button class="mx" data-act="closeModal" aria-label="Close">&times;</button><h2>Change Log</h2><p class="muted">What changed in the latest update.</p><div class="chlog">${
        R.length
          ? R.map(
              (r, i) =>
                /* (v19.18.32, the owner's request) each version stands out: its number in a badge, the date beside it,
                   and the heading stays at the top while its notes scroll */
                html`<div class="updw-rel"><h4><span class="chl-v">Version ${r.v}</span>${r.d ? html`<span class="chl-d">${longDate(r.d)}</span>` : ''}${i == 0 ? html`<span class="chl-new">Latest</span>` : ''}</h4>${r.n.map(
                  (n, k) =>
                    html`<section class="updw-s c${k % 4}">${n.t ? html`<h3>${n.t}</h3>` : ''}<p>${n.d}</p></section>`
                )}</div>`
            )
          : html`<p class="empty">No notes yet.</p>`
      }</div>`
    ),
    'md'
  );
}
