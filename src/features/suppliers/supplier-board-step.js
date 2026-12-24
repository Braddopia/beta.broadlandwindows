/* features/suppliers/supplier-board-step: (v19.18.113, the owner's request) Edit Supplier, Contact Board: the name, line,
   opening times, colour and logo this supplier has on the printed Supplier Contact Board (supplier-board.js). */
import { onClick, onEvent } from '../../core/actions.js';
import { $ } from '../../core/dom.js';
import { html, raw } from '../../core/html.js';
import { SAFE } from '../../data/sanitize.js';
import { boardColours } from '../../domain/supplier-board.js';
import { fieldControl } from '../../ui/forms/fields.js';
import { WZ } from '../../ui/forms/wizard.js';
import { toast } from '../../ui/toast.js';

export const boardStep = () => ({
  t: 'Contact Board',
  d: 'How they look on the printed Supplier Contact Board',
  f: [
    { k: 'boardName', l: 'Name On The Board', max: 24, hint: 'Empty uses the supplier name' },
    { k: 'boardSub', l: 'Line Under The Name', max: 40, hint: 'Empty uses What They Supply' },
    { k: 'phone', l: 'Main Number', t: 'tel', max: 30, hint: 'e.g. 01603 000 000' },
    { k: 'boardPlate', l: 'Behind The Logo', t: 'select', o: ['White Box', 'No Box'] },
    {
      k: 'hours',
      l: 'Opening Times',
      t: 'area',
      rows: 2,
      max: 80,
      w: 'full',
      hint: 'e.g. Mon To Thu, 8am To 5pm (a second line for other days)',
    },
  ],
});

/** the header as it will print, with the colour and logo picked so far */
function headH(v) {
  const c = SAFE.hex(v.boardCol),
    logo = SAFE.img(v.boardLogo);
  return html`<div class="bds-h" style="--bc:${c};--bi:${boardColours(c).ink}"><span><b>${v.boardName || v.name || 'Supplier'}</b><small>${v.boardSub || v.cat || ''}</small></span>${
    logo
      ? html`<span class="${v.boardPlate == 'No Box' ? 'bds-l' : 'bds-l w'}"><img src="${logo}" alt="Logo"></span>`
      : ''
  }</div>`;
}
const footH = (v) =>
  html`<label class="bds-c">${raw(fieldControl({ k: 'boardCol', t: 'color' }, SAFE.hex(v.boardCol)))}Board Colour</label><div class="prow"><label class="btn ghost sm">${v.boardLogo ? 'Change Logo' : 'Add Logo'}<input type="file" accept="image/*" hidden ${raw(onEvent('onchange', 'boardLogoPick', 'this'))}></label>${
    v.boardLogo
      ? html`<button type="button" class="btn ghost sm" ${raw(onClick('boardLogoClear'))}>Remove Logo</button>`
      : ''
  }</div><div id="bdsHead" class="full" style="grid-column:1/-1">${headH(v)}</div>`;

/** under the step's boxes: colour, logo and the header. colour: used until one is picked */
export function boardFoot(v, colour) {
  if (!v.boardCol) v.boardCol = colour;
  return String(html`<div class="bds" id="bds" ${raw(onEvent('oninput', 'boardLook'))}>${footH(v)}</div>`);
}
export function boardRead(v) {
  const e = $('#f_boardCol');
  if (e) v.boardCol = SAFE.hex(e.value);
  return '';
}
/** what is typed on the step now, kept, so the header can follow it */
function typed() {
  const v = WZ.v;
  boardRead(v);
  [
    ['boardName', 24],
    ['boardSub', 40],
    ['boardPlate', 10],
  ].forEach(([k, n]) => {
    const e = $('#f_' + k);
    if (e) v[k] = SAFE.text(e.value, n);
  });
  return v;
}
export function boardLook() {
  const h = $('#bdsHead');
  if (h && WZ) h.innerHTML = String(headH(typed()));
}
function redraw() {
  const b = $('#bds');
  if (b) b.innerHTML = String(footH(typed()));
}
export function boardLogoClear() {
  if (!WZ) return;
  WZ.v.boardLogo = '';
  redraw();
}
/** a logo is kept small on the supplier itself, see-through parts and all */
const LOGO_PX = 420;
export function boardLogoPick(inp) {
  const f = inp.files && inp.files[0],
    W = WZ;
  if (!f || !W) return;
  if (!/^image\//.test(f.type) || f.size > 25e6) return toast('Pick a picture file under 25 MB');
  const img = new Image(),
    src = URL.createObjectURL(f);
  img.onload = () => {
    /* a drawing (SVG) may have no size of its own */
    const w = img.width || LOGO_PX,
      h = img.height || LOGO_PX,
      s = Math.min(/svg/.test(f.type) ? 1e3 : 1, LOGO_PX / Math.max(w, h)),
      c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * s));
    c.height = Math.max(1, Math.round(h * s));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(src);
    if (WZ !== W) return;
    W.v.boardLogo = SAFE.img(c.toDataURL('image/webp', 0.92));
    redraw();
  };
  img.onerror = () => {
    URL.revokeObjectURL(src);
    toast('That file could not be read as an image');
  };
  img.src = src;
}
