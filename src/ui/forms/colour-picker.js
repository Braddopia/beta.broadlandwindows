/* ui/forms/colour-picker: The colour picker (RAL colours and finishes). */
import { onClick } from '../../core/actions.js';
import { $, esc } from '../../core/dom.js';
import {
  CODES,
  PRE,
  RANGES,
  codeIn,
  codeLabel,
  codeName,
  codeTip,
  colBase,
  RAL_FINISHES,
  preLabel,
  ralShort,
  ralTyped,
  rangeOf,
} from '../../config/colours.js';
import { SAFE } from '../../data/sanitize.js';
import { codeFind, codeOf, codeText } from '../../domain/stock-lists.js';

/** the screen colour for a colour as typed: a preset name (Blue), one of our colour codes linked to a RAL colour
    (KL016), or a RAL number or name ("RAL 7016", "Anthracite grey"); '' when it is not known */
export function nameHex(n) {
  const t = String(n || '').trim();
  if (!t || t == '-') return '';
  /* our KL, SEN and CWD codes, unless the office linked that code to a different RAL colour in Stock Lists */
  const oc = officeCode(t);
  if (oc) return codeHex(oc);
  const k = codeIn(t);
  if (k) return k[4];
  const p = PRE.find(([a]) => a.toLowerCase() == colBase(t).toLowerCase());
  if (p) return p[1];
  const c = codeOf(t);
  if (c && c.ral) return codeHex(c);
  const m = /\b(\d{4})(?:mst|st|m|s|g)?\b/i.exec(t),
    r = RAL.find((x) => (m && x[0] == m[1]) || x[1].toLowerCase() == t.toLowerCase());
  return r ? r[2] : '';
}
const GREY = '#8a8a8a';
/** the colour box: a name, a button showing its colour, and the presets. v is the whole record: a colour box
    "cInName" keeps its screen colour in "cIn" (v19.17.3: the button used to show grey when the product was opened
    again, and a colour typed instead of clicked was saved as grey) */
export function colourField(f, v) {
  /* (v19.18.24, the owner's choice) a preset colour shows its RAL in the box, as a picked colour does */
  const pre = PRE.find(
    ([n]) =>
      n.toLowerCase() ==
      String(v[f.k] ?? '')
        .trim()
        .toLowerCase()
  );
  if (pre) v = { ...v, [f.k]: preLabel(pre) };
  const base = f.k.slice(0, -4),
    saved = v[base] && String(v[base]).toLowerCase() != GREY ? v[base] : '',
    hx = SAFE.hex(saved || nameHex(v[f.k]) || GREY),
    /* (v19.18.43, the owner's colour sheet) the KL, SEN and CWD codes, one range at a time (the one the box holds
       first); (v19.18.46, the owner's request) no read-out when a swatch is pointed at: the code is on the box once picked.
       (v19.18.50, the owner's request: the dots got mixed up) each swatch is a card with its colour, code and name */
    cur = codeIn(v[f.k]),
    /* (v19.18.86, the owner's request) RAL colours have their own tab, with the finish picked on pill buttons */
    rt = !cur && ralTyped(v[f.k]),
    fin = rt ? rt[1] : 'M',
    on = rt ? 'RAL' : rangeOf(cur || ['KL']) || 'KL',
    tabs = TABS.map(
      ([r, t]) =>
        `<button type="button" class="sgt${r == on ? ' on' : ''}" aria-pressed="${r == on}" ${onClick('swRange', f.k, r)}>${esc(t)}</button>`
    ).join(''),
    sw =
      CODES.map(
        (c, i) =>
          (i == 0 || rangeOf(CODES[i - 1]) != rangeOf(c)
            ? `<b class="sws-rh" data-r="${esc(rangeOf(c))}">${esc((RANGES.find(([r]) => r == rangeOf(c)) || ['', rangeOf(c)])[1])}</b>`
            : '') +
          `<button type="button" class="sw${cur && cur[0] == c[0] ? ' on' : ''}" data-g="${rangeOf(c)}" data-tip="${esc(codeTip(c))}" aria-label="${esc(codeTip(c))}" ${onClick('pickC', f.k, codeLabel(c), c[4])}>${swatchI(c)}<b>${esc(codeName(c))}</b><small>${esc(c[2] || 'RAL ' + c[3])}</small></button>`
      ).join('') + ralCards(f.k, rt && rt[0]);
  return `<div class="inl"><input id="f_${f.k}" autocomplete="off"${f.ro ? ' readonly' : ''} placeholder="${esc(f.ph || 'Colour name or code (optional)')}" maxlength="40" data-onchange="colCodeIn" data-args-change="[${esc(JSON.stringify(f.k))}]" value="${esc(v[f.k] ?? '')}"><input type="hidden" id="f_${f.k}_hex" value="${hx}"><button type="button" class="cbtn" id="cb_${f.k}" style="background:${hx}" title="Pick a colour" aria-label="Pick a colour" ${onClick('cpOpen', f.k)}></button></div><div class="sws" id="sws_${f.k}" data-g="${on}" data-fin="${esc(fin)}"><div class="sws-t"><button type="button" class="mini" ${onClick('pickC', f.k, '', '#8a8a8a', 1)}>No Colour</button><span class="sws-gs">${tabs}</span></div><div class="sws-r">${sw}</div><p class="sws-no muted" hidden>No colour code matches: it is kept as typed</p></div>`;
}
/** (v19.18.84, the owner's request, as on the supplier's own picker) a colour code's swatch with its finish: the SEN
    range and the Structured codes (KL14ST, KL15ST) have a fine white fleck, the CWD range a sandy grain */
const swatchI = (c) => {
  const t = /ST$/.test(c[0]) || rangeOf(c) == 'SEN' ? 'tx' : rangeOf(c) == 'CWD' ? 'tx-s' : '';
  return `<i${t ? ` class="${t}"` : ''} style="background-color:${c[4]}"></i>`;
};
/** (v19.18.86, the owner's request) the tabs over the colour cards: our ranges, then every RAL colour */
const TABS = [...RANGES, ['RAL', 'RAL']];
/** the finish buttons, in the pill style of the tabs: M Matt, G Gloss, S Satin (v19.18.102, the owner's order), ST,
    MST, or none */
const FINS = [
  ...['M', 'G', 'S', 'ST', 'MST'].map((c) => RAL_FINISHES.find(([x]) => x == c)).filter(Boolean),
  ['', 'None'],
];
const finPills = (fin, act) =>
  `<span class="sws-gs sws-fin" role="group" aria-label="Finish">${FINS.map(
    ([c, t]) =>
      `<button type="button" class="sgt${c == fin ? ' on' : ''}" aria-pressed="${c == fin}" title="${esc(t)}" data-fin="${esc(c)}" ${act(c)}>${esc(c || 'None')}</button>`
  ).join('')}</span>`;
/** the RAL tab's cards; (v19.18.87, the owner's report: a card pointed at covered them) the finish buttons sit in the
    top row beside the tabs, shown while the RAL tab is open */
function ralCards(k, on) {
  return (
    `<b class="sws-rh" data-r="RAL">RAL</b>` +
    RAL.map(
      (r) =>
        `<button type="button" class="sw${r[0] == on ? ' on' : ''}" data-g="RAL" data-ral="${r[0]}" data-tip="${esc('RAL ' + r[0] + ' ' + r[1])}" aria-label="${esc('RAL ' + r[0] + ' ' + r[1])}" ${onClick('pickRal', k, r[0])}><i style="background-color:${r[2]}"></i><b>RAL ${r[0]}</b><small>${esc(r[1])}</small></button>`
    ).join('')
  );
}
/** a RAL card picked: written with the finish last used ("RAL 7016M"), then (v19.18.102, the owner's request) the
    finish buttons pop up right under that card, to change it there */
export function pickRal(k, n) {
  const w = $('#sws_' + k),
    r = RAL.find((x) => x[0] == n);
  if (!r) return;
  pickC(k, ralShort(n, w ? w.dataset.fin : 'M'), r[2]);
  const card = w && w.querySelector('.sw[data-ral="' + n + '"]');
  if (card) finPop(k, w, card);
}
/** the small finish pop-up under a RAL card; it scrolls with the cards and goes when a finish is picked, on Esc or on a
    click anywhere else */
function finPop(k, w, card) {
  finShut(w);
  const row = card.parentElement,
    p = document.createElement('div');
  p.className = 'sws-pop';
  p.setAttribute('role', 'dialog');
  p.setAttribute('aria-label', 'Finish for RAL ' + card.dataset.ral);
  p.innerHTML = `<em class="sws-fl">Finish</em>${finPills(w.dataset.fin || 'M', (c) => onClick('swFin', k, c))}`;
  row.appendChild(p);
  const left = Math.max(0, Math.min(card.offsetLeft, row.clientWidth - p.offsetWidth - 2));
  p.style.left = left + 'px';
  p.style.top = card.offsetTop + card.offsetHeight + 4 + 'px';
  /* keep it in view when it opens under the bottom row */
  const over = p.offsetTop + p.offsetHeight - (row.scrollTop + row.clientHeight);
  if (over > 0) row.scrollBy({ top: over + 6, behavior: 'smooth' });
  const off = (e) => {
    if (e.type == 'keydown' ? e.key == 'Escape' : !p.contains(e.target) && !card.contains(e.target)) finShut(w);
  };
  p._off = off;
  setTimeout(() => {
    document.addEventListener('pointerdown', off, true);
    document.addEventListener('keydown', off, true);
  });
  const b = p.querySelector('.sgt.on') || p.querySelector('.sgt');
  if (b) b.focus({ preventScroll: true });
}
function finShut(w) {
  const p = w && w.querySelector('.sws-pop');
  if (!p) return;
  document.removeEventListener('pointerdown', p._off, true);
  document.removeEventListener('keydown', p._off, true);
  p.remove();
}
function finMark(w, c) {
  w.dataset.fin = c;
  w.querySelectorAll('.sws-fin .sgt').forEach((b) => {
    b.classList.toggle('on', b.dataset.fin == c);
    b.setAttribute('aria-pressed', b.dataset.fin == c);
  });
}
/** a finish chosen; a RAL already in the box takes it at once */
export function swFin(k, c) {
  const w = $('#sws_' + k);
  if (!w) return;
  finMark(w, c);
  const rt = ralTyped(($('#f_' + k) || {}).value),
    r = rt && RAL.find((x) => x[0] == rt[0]);
  if (r) pickC(k, ralShort(r[0], c), r[2]);
  finShut(w);
}
/** (v19.18.43) a colour box's range buttons. (v19.18.50, the owner's request) every range is in one list that scrolls:
    KL, then SEN, then CWD; a range button jumps to its range, and the button lights up for the range in view */
function swMark(w, r) {
  if (!w || w.dataset.g == r) return;
  w.dataset.g = r;
  w.querySelectorAll('.sws-t .sws-gs:not(.sws-fin) .sgt').forEach((b) => {
    const is = b.textContent == (TABS.find(([x]) => x == r) || [])[1];
    b.classList.toggle('on', is);
    b.setAttribute('aria-pressed', is);
  });
}
const swTop = (w, r) => {
  /* measured from each range's first card: the range names stick to the top, so their own position moves */
  const row = w && w.querySelector('.sws-r'),
    a = row && row.querySelector('.sw'),
    b = row && row.querySelector('.sw[data-g="' + r + '"]');
  return a && b ? b.offsetTop - a.offsetTop : 0;
};
export function swRange(k, r, smooth = true) {
  const w = $('#sws_' + k);
  if (!w || !TABS.some(([x]) => x == r)) return;
  swMark(w, r);
  const row = w.querySelector('.sws-r');
  if (!row) return;
  w.dataset.jump = '1';
  row.scrollTo({ top: swTop(w, r), behavior: smooth ? 'smooth' : 'auto' });
  clearTimeout(row._j);
  row._j = setTimeout(() => delete w.dataset.jump, 600);
}
/** the range in view as the list scrolls */
function swSpy(row) {
  const w = row.closest('.sws');
  if (!w || w.dataset.jump) return;
  let cur = TABS[0][0];
  TABS.forEach(([r]) => {
    if (swTop(w, r) <= row.scrollTop + 24) cur = r;
  });
  if (row.scrollTop + row.clientHeight >= row.scrollHeight - 2) cur = TABS[TABS.length - 1][0];
  swMark(w, cur);
}
/** a colour box drawn on a range other than KL opens scrolled to that range */
function swOpen(root) {
  root.querySelectorAll('.sws:not([data-opened])').forEach((w) => {
    w.dataset.opened = '1';
    if (w.dataset.g && w.dataset.g != TABS[0][0]) {
      const row = w.querySelector('.sws-r');
      if (row) row.scrollTop = swTop(w, w.dataset.g);
    }
  });
}
/** (v19.18.66, the owner's report) typing in a colour box searches the colour cards under it: a code ("kl00",
    "wp"), a name ("anthracite") or a RAL number ("7016"); every word typed must match */
function swFilter(e) {
  const w = e && $('#sws_' + e.id.slice(2));
  if (!w) return;
  const words = String(e.value || '')
    .toLowerCase()
    .replace(/\bral\b/g, ' ')
    .split(/[\s()]+/)
    .filter(Boolean);
  /* a colour picked (the box holds a card's own words) shows every card again */
  const kc = codeIn(e.value),
    all = !words.length || (kc && e.value.trim() == codeLabel(kc)) || !!ralTyped(e.value) || !!e.dataset.none;
  let seen = 0;
  w.querySelectorAll('.sw').forEach((b) => {
    const t = (b.dataset.tip + ' ' + b.textContent).toLowerCase(),
      ok = all || words.every((x) => t.includes(x));
    b.hidden = !ok;
    if (ok) seen++;
  });
  w.querySelectorAll('.sws-rh').forEach((h) => {
    h.hidden = !w.querySelector('.sw[data-g="' + h.dataset.r + '"]:not([hidden])');
  });
  const no = w.querySelector('.sws-no');
  if (no) no.hidden = seen > 0;
  const row = w.querySelector('.sws-r');
  if (row && !all) row.scrollTop = 0;
  return all ? null : [...w.querySelectorAll('.sw:not([hidden])')];
}
/* start-up step (run once by main.js) */
export function listenForSwatchScroll() {
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t instanceof HTMLInputElement && /^f_\w+Name$/.test(t.id) && $('#sws_' + t.id.slice(2))) swFilter(t);
  });
  document.addEventListener(
    'scroll',
    (e) => e.target instanceof Element && e.target.matches('.sws-r') && swSpy(e.target),
    true
  );
  new MutationObserver(() => swOpen(document)).observe(document.body, { childList: true, subtree: true });
}
/** (v19.18.44) the office's Stock Lists entry for a code, when it is linked to a RAL colour the sheet does not give it
    (the sheet's own links read as the sheet writes them: "KL005 (RAL 7016M)") */
function officeCode(t) {
  const oc = codeOf(t);
  if (!oc || !oc.ral) return null;
  const kc = codeIn(t);
  return kc && String(kc[3]).slice(0, 4) == oc.ral ? null : oc;
}
/* the screen colour of a colour code: its RAL colour, or grey until it is linked */
const codeHex = (c) => (c && c.ral && (RAL.find((r) => r[0] == c.ral) || [])[2]) || '#8a8a8a';
/** a colour code typed into a colour box ("kl016") becomes "KL016 (RAL 7032 Matt)" with its colour */
export function colCodeIn(k) {
  const el = $('#f_' + k);
  if (!el) return;
  /* one of our colour codes ("kl005", "bl") written out with its RAL, and its range shown; a code the office linked
     to a different RAL colour in Stock Lists (or one only the office has) as the office linked it */
  const c = officeCode(el.value);
  if (c) return pickC(k, codeText(c), codeHex(c));
  const kc = codeIn(el.value);
  if (kc) {
    swRange(k, rangeOf(kc));
    return pickC(k, codeLabel(kc), kc[4]);
  }
  /* (v19.18.78, the owner's request) a RAL number typed in, with its finish ("7021m"), becomes "RAL 7021M" */
  const rt = ralTyped(el.value),
    rr = rt && RAL.find((x) => x[0] == rt[0]);
  if (rr) return pickC(k, ralShort(rt[0], rt[1]), rr[2]);
  /* (v19.18.66) a search that leaves one colour card picks it ("anthracite str" is KL14ST) */
  const left = swFilter(el);
  if (left && left.length == 1) {
    const c = CODES.find((x) => codeTip(x) == left[0].dataset.tip);
    if (c) return pickC(k, codeLabel(c), c[4]);
  }
  /* any other colour typed in: its colour when it is known, grey when not (or when the box is cleared) */
  pickC(k, el.value, nameHex(el.value) || GREY);
}
export function pickC(k, n, h, none) {
  const e = $('#f_' + k);
  e.value = n;
  $('#f_' + k + '_hex').value = h;
  const b = $('#cb_' + k);
  if (b) b.style.background = h;
  /* (v19.18.30, the owner's request) No Colour is an answer: the box says so, the button shows it is chosen, and the
     glow on the next box to fill in moves on (a bolt has no colour) */
  if (e.dataset.ph == null) e.dataset.ph = e.placeholder;
  if (none) {
    e.dataset.none = '1';
    e.placeholder = 'No Colour';
  } else {
    delete e.dataset.none;
    e.placeholder = e.dataset.ph;
  }
  const nb = e.closest('.ff') && e.closest('.ff').querySelector('.sws .mini');
  if (nb) nb.classList.toggle('on', !!none);
  /* (v19.18.43) the swatch for the colour in the box is ringed */
  const kc = codeIn(n),
    tip = kc ? codeTip(kc) : '',
    rt = !kc && ralTyped(n);
  if (e.closest('.ff'))
    e.closest('.ff')
      .querySelectorAll('.sws .sw')
      .forEach((b) => b.classList.toggle('on', (!!tip && b.dataset.tip == tip) || (!!rt && b.dataset.ral == rt[0])));
  /* a RAL typed with its finish ("7021mst") lights that finish over the RAL cards */
  if (rt && $('#sws_' + k)) finMark($('#sws_' + k), rt[1]);
  swFilter(e);
  e.dispatchEvent(new Event('guide-used', { bubbles: true }));
  /* (v19.18.63) a window that matches products by colour (Add Stock) hears every colour picked, typed or cleared */
  e.dispatchEvent(new Event('colour-picked', { bubbles: true }));
}
/* ---- colour picker: our colour codes first, then any colour (v19.18.46: the window and door finishes are gone) ---- */
/* RAL Classic: [number, name, screen colour] (screen colours are close, not exact: always check a real swatch) */
export const RAL =
  `1000|Green beige|BEBD7F;1001|Beige|C2B078;1002|Sand yellow|C6A664;1003|Signal yellow|E5BE01;1004|Golden yellow|CDA434;1005|Honey yellow|A98307;1006|Maize yellow|E4A010;1007|Daffodil yellow|DC9D00;1011|Brown beige|8A6642;1012|Lemon yellow|C7B446;1013|Oyster white|EAE6CA;1014|Ivory|E1CC4F;1015|Light ivory|E6D690;1016|Sulfur yellow|EDFF21;1017|Saffron yellow|F5D033;1018|Zinc yellow|F8F32B;1019|Grey beige|9E9764;1020|Olive yellow|999950;1021|Rape yellow|F3DA0B;1023|Traffic yellow|FAD201;1024|Ochre yellow|AEA04B;1026|Luminous yellow|FFFF00;1027|Curry|9D9101;1028|Melon yellow|F4A900;1032|Broom yellow|D6AE01;1033|Dahlia yellow|F3A505;1034|Pastel yellow|EFA94A;1035|Pearl beige|6A5D4D;1036|Pearl gold|705335;1037|Sun yellow|F39F18;2000|Yellow orange|ED760E;2001|Red orange|C93C20;2002|Vermilion|CB2821;2003|Pastel orange|FF7514;2004|Pure orange|F44611;2005|Luminous orange|FF2301;2007|Luminous bright orange|FFA420;2008|Bright red orange|F75E25;2009|Traffic orange|F54021;2010|Signal orange|D84B20;2011|Deep orange|EC7C26;2012|Salmon orange|E55137;2013|Pearl orange|C35831;3000|Flame red|AF2B1E;3001|Signal red|A52019;3002|Carmine red|A2231D;3003|Ruby red|9B111E;3004|Purple red|75151E;3005|Wine red|5E2129;3007|Black red|412227;3009|Oxide red|642424;3011|Brown red|781F19;3012|Beige red|C1876B;3013|Tomato red|A12312;3014|Antique pink|D36E70;3015|Light pink|EA899A;3016|Coral red|B32821;3017|Rose|E63244;3018|Strawberry red|D53032;3020|Traffic red|CC0605;3022|Salmon pink|D95030;3024|Luminous red|F80000;3026|Luminous bright red|FE0000;3027|Raspberry red|C51D34;3028|Pure red|CB3234;3031|Orient red|B32428;3032|Pearl ruby red|721422;3033|Pearl pink|B44C43;4001|Red lilac|6D3F5B;4002|Red violet|922B3E;4003|Heather violet|DE4C8A;4004|Claret violet|641C34;4005|Blue lilac|6C4675;4006|Traffic purple|A03472;4007|Purple violet|4A192C;4008|Signal violet|924E7D;4009|Pastel violet|A18594;4010|Telemagenta|CF3476;4011|Pearl violet|8673A1;4012|Pearl blackberry|6C6874;5000|Violet blue|354D73;5001|Green blue|1F3438;5002|Ultramarine blue|20214F;5003|Sapphire blue|1D1E33;5004|Black blue|18171C;5005|Signal blue|1E2460;5007|Brilliant blue|3E5F8A;5008|Grey blue|26252D;5009|Azure blue|025669;5010|Gentian blue|0E294B;5011|Steel blue|231A24;5012|Light blue|3B83BD;5013|Cobalt blue|1E213D;5014|Pigeon blue|606E8C;5015|Sky blue|2271B3;5017|Traffic blue|063971;5018|Turquoise blue|3F888F;5019|Capri blue|1B5583;5020|Ocean blue|1D334A;5021|Water blue|256D7B;5022|Night blue|252850;5023|Distant blue|49678D;5024|Pastel blue|5D9B9B;5025|Pearl gentian blue|2A6478;5026|Pearl night blue|102C54;6000|Patina green|316650;6001|Emerald green|287233;6002|Leaf green|2D572C;6003|Olive green|424632;6004|Blue green|1F3A3D;6005|Moss green|2F4538;6006|Grey olive|3E3B32;6007|Bottle green|343B29;6008|Brown green|39352A;6009|Fir green|31372B;6010|Grass green|35682D;6011|Reseda green|587246;6012|Black green|343E40;6013|Reed green|6C7156;6014|Yellow olive|47402E;6015|Black olive|3B3C36;6016|Turquoise green|1E5945;6017|May green|4C9141;6018|Yellow green|57A639;6019|Pastel green|BDECB6;6020|Chrome green|2E3A23;6021|Pale green|89AC76;6022|Olive drab|25221B;6024|Traffic green|308446;6025|Fern green|3D642D;6026|Opal green|015D52;6027|Light green|84C3BE;6028|Pine green|2C5545;6029|Mint green|20603D;6032|Signal green|317F43;6033|Mint turquoise|497E76;6034|Pastel turquoise|7FB5B5;6035|Pearl green|1C542D;6036|Pearl opal green|193737;6037|Pure green|008F39;6038|Luminous green|00BB2D;7000|Squirrel grey|78858B;7001|Silver grey|8A9597;7002|Olive grey|7E7B52;7003|Moss grey|6C7059;7004|Signal grey|969992;7005|Mouse grey|646B63;7006|Beige grey|6D6552;7008|Khaki grey|6A5F31;7009|Green grey|4D5645;7010|Tarpaulin grey|4C514A;7011|Iron grey|434B4D;7012|Basalt grey|4E5754;7013|Brown grey|464531;7015|Slate grey|434750;7016|Anthracite grey|293133;7021|Black grey|23282B;7022|Umbra grey|332F2C;7023|Concrete grey|686C5E;7024|Graphite grey|474A51;7026|Granite grey|2F353B;7030|Stone grey|8B8C7A;7031|Blue grey|474B4E;7032|Pebble grey|B8B799;7033|Cement grey|7D8471;7034|Yellow grey|8F8B66;7035|Light grey|D7D7D7;7036|Platinum grey|7F7679;7037|Dusty grey|7D7F7D;7038|Agate grey|B5B8B1;7039|Quartz grey|6C6960;7040|Window grey|9DA1AA;7042|Traffic grey A|8D948D;7043|Traffic grey B|4E5452;7044|Silk grey|CAC4B0;7045|Telegrey 1|909090;7046|Telegrey 2|82898F;7047|Telegrey 4|D0D0D0;7048|Pearl mouse grey|898176;8000|Green brown|826C34;8001|Ochre brown|955F20;8002|Signal brown|6C3B2A;8003|Clay brown|734222;8004|Copper brown|8E402A;8007|Fawn brown|59351F;8008|Olive brown|6F4F28;8011|Nut brown|5B3A29;8012|Red brown|592321;8014|Sepia brown|382C1E;8015|Chestnut brown|633A34;8016|Mahogany brown|4C2F27;8017|Chocolate brown|45322E;8019|Grey brown|403A3A;8022|Black brown|212121;8023|Orange brown|A65E2E;8024|Beige brown|79553D;8025|Pale brown|755C48;8028|Terra brown|4E3B31;8029|Pearl copper|763C28;9001|Cream|FDF4E3;9002|Grey white|E7EBDA;9003|Signal white|F4F4F4;9004|Signal black|282828;9005|Jet black|0A0A0A;9006|White aluminium|A5A5A5;9007|Grey aluminium|8F8F8F;9010|Pure white|FFFFFF;9011|Graphite black|1C1C1C;9016|Traffic white|F6F6F6;9017|Traffic black|1E1E1E;9018|Papyrus white|D7D7D7;9022|Pearl light grey|9C9C9C;9023|Pearl dark grey|828282`
    .split(';')
    .map((x) => {
      const [n, m, h] = x.split('|');
      return [n, m, '#' + h.toLowerCase()];
    });
export const ralLabel = (r) => r[1].replace(/\b\w/g, (c) => c.toUpperCase()) + ' (RAL ' + r[0] + ')';
export const ralNear = (hx) => {
  const c = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)),
    a = c(hx);
  let b = null,
    bd = 1e9;
  RAL.forEach((r) => {
    const q = c(r[2]),
      rm = (a[0] + q[0]) / 2,
      d = (2 + rm / 256) * (a[0] - q[0]) ** 2 + 4 * (a[1] - q[1]) ** 2 + (2 + (255 - rm) / 256) * (a[2] - q[2]) ** 2;
    if (d < bd) {
      bd = d;
      b = r;
    }
  });
  return b;
};
export const ralFind = (q) => {
  q = String(q || '')
    .trim()
    .toLowerCase()
    .replace(/^ral\s*/, '');
  if (!q) return [];
  return RAL.filter((r) => r[0].startsWith(q) || r[1].toLowerCase().includes(q)).slice(0, 6);
};
export let CP = { k: '', h: 0, s: 0, v: 0 };
export const hsv2hex = (h, s, v) => {
  const f = (n) => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return (
    '#' +
    [f(5), f(3), f(1)]
      .map((x) =>
        Math.round(x * 255)
          .toString(16)
          .padStart(2, '0')
      )
      .join('')
  );
};
export const hex2hsv = (x) => {
  const n = parseInt(x.slice(1), 16),
    r = ((n >> 16) & 255) / 255,
    g = ((n >> 8) & 255) / 255,
    b = (n & 255) / 255,
    mx = Math.max(r, g, b),
    d = mx - Math.min(r, g, b);
  let h = 0;
  if (d) {
    h = mx == r ? ((g - b) / d) % 6 : mx == g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: mx ? d / mx : 0, v: mx };
};
export function cpOpen(k) {
  let p = $('#cpop');
  if (!p) {
    p = document.createElement('div');
    p.id = 'cpop';
    document.body.appendChild(p);
    document.addEventListener('mousedown', (e) => {
      const q = $('#cpop');
      if (q && q.classList.contains('open') && !e.target.closest('#cpop,.cbtn')) q.classList.remove('open');
    });
  }
  if (p.classList.contains('open') && CP.k == k) {
    p.classList.remove('open');
    return;
  }
  const hx = SAFE.hex($('#f_' + k + '_hex').value);
  CP = { k, ...hex2hsv(hx), ral: null };
  const cur = ($('#f_' + k).value || '').toLowerCase();
  p.innerHTML = `<div class="cp-h"><b>Pick a colour</b><button type="button" class="cp-x" aria-label="Close" data-act="cpClose">&times;</button></div>
   ${codesH(cur)}
   <small class="cp-l">Any colour</small><div class="cp-sv" id="cpSv"><i id="cpKnob"></i></div><input type="range" class="cp-hue" id="cpHue" min="0" max="359" value="${Math.round(CP.h)}" data-oninput="cpHue" data-args-input="[{&quot;$&quot;:&quot;value&quot;}]" aria-label="Hue">
   <div class="cp-row"><span class="cp-pv" id="cpPv"></span><label class="cp-hx">RAL<input id="cpRal" maxlength="30" aria-label="RAL number or name" data-oninput="cpRalIn" data-args-input="[{&quot;$&quot;:&quot;value&quot;}]" autocomplete="off"></label><button type="button" class="btn sm" data-act="cpUse">Use colour</button></div>
   <div class="cp-finl" id="cpFin" data-v="M">Finish${finPills('M', (c) => onClick('cpFinSet', c))}</div>
   <div class="cp-nm" id="cpNm"></div><div class="cp-sug" id="cpSug"></div>
   <button type="button" class="cp-none" ${onClick('cpPick', '', '#8a8a8a')}>No colour</button>`;
  p.classList.add('open');
  const b = $('#cb_' + k).getBoundingClientRect();
  p.style.left = Math.max(8, Math.min(innerWidth - p.offsetWidth - 8, b.right - p.offsetWidth)) + 'px';
  p.style.top = Math.max(8, Math.min(innerHeight - p.offsetHeight - 8, b.bottom + 8)) + 'px';
  const sv = $('#cpSv'),
    drag = (e) => {
      const r = sv.getBoundingClientRect();
      CP.s = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      CP.v = 1 - Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
      cpDraw(true);
    };
  sv.addEventListener('pointerdown', (e) => {
    sv.setPointerCapture(e.pointerId);
    drag(e);
    sv.onpointermove = drag;
  });
  sv.addEventListener('pointerup', () => {
    sv.onpointermove = null;
  });
  cpDraw(false);
  const m = /RAL (\d{4})\s*(MST|ST|M|S|G)?\b/i.exec($('#f_' + k).value || '');
  const cr = m && RAL.find((r) => r[0] == m[1]);
  if (m) cpFinSet((m[2] || '').toUpperCase());
  if (cr) cpSet(cr);
  else {
    CP.ral = ralNear(hx);
    cpShow(true);
    $('#cpPv').style.background = hx;
  }
}
/* (v19.18.43, the owner's colour sheet) our colour codes, KL, SEN and CWD, as swatches with the code under each;
   (v19.18.46, the owner's request) the only list of swatches, scrolling in its own box, each range under its name */
function codesH(cur) {
  const k = codeIn(cur);
  return `<small class="cp-l">Our colour codes</small><div class="cp-codes">${RANGES.map(
    ([r, t]) =>
      `<b class="cp-rg">${esc(t)}</b><div class="cp-g">${CODES.filter((c) => rangeOf(c) == r)
        .map(
          (c) =>
            `<button type="button" class="cp-s ${k && k[0] == c[0] ? 'on' : ''}" aria-label="${esc(codeTip(c))}" ${onClick('cpPick', codeLabel(c), c[4])}>${swatchI(c)}<span>${esc(codeName(c))}</span></button>`
        )
        .join('')}</div>`
  ).join('')}</div>`;
}
export function cpDraw(setHex) {
  const hx = hsv2hex(CP.h, CP.s, CP.v),
    sv = $('#cpSv');
  if (!sv) return;
  if (setHex) CP.ral = ralNear(hx);
  sv.style.background = `linear-gradient(to top,#000,transparent),linear-gradient(to right,#fff,hsl(${CP.h},100%,50%))`;
  const k = $('#cpKnob');
  k.style.left = CP.s * 100 + '%';
  k.style.top = (1 - CP.v) * 100 + '%';
  k.style.background = hx;
  cpShow(setHex);
}
export function cpShow(fill) {
  const r = CP.ral;
  $('#cpPv').style.background = r ? r[2] : '#ccc';
  $('#cpNm').innerHTML = r ? `<b>RAL ${esc(r[0])}</b> ${esc(r[1])}<span class="muted"> · closest match</span>` : '';
  if (fill && r) $('#cpRal').value = r[0];
  $('#cpSug').innerHTML = '';
}
export function cpHue(v) {
  CP.h = +v;
  cpDraw(true);
}
export function cpSet(r) {
  CP.ral = r;
  Object.assign(CP, hex2hsv(r[2]));
  $('#cpHue').value = Math.round(CP.h);
  cpDraw(false);
  $('#cpNm').innerHTML = `<b>RAL ${esc(r[0])}</b> ${esc(r[1])}`;
  $('#cpRal').value = r[0];
}
export function cpRalIn(v) {
  /* (v19.18.78) "7021m" is RAL 7021 with the Matt finish */
  const rt = ralTyped(v);
  if (rt && rt[1]) cpFinSet(rt[1]);
  const L = ralFind(rt ? rt[0] : v),
    ex = L.find(
      (r) =>
        r[0] ==
        (rt
          ? rt[0]
          : String(v)
              .trim()
              .replace(/^ral\s*/i, ''))
    );
  /* our KL, SEN and CWD codes first (by code, short name or RAL), then the office's other stock codes */
  const q = String(v || '')
      .trim()
      .toUpperCase()
      .replace(/^RAL\s*/, ''),
    ours = q
      ? CODES.filter(
          (c) => (c[0].startsWith(q) || (c[1] && c[1] == q) || (c[3] && c[3].startsWith(q))) && !officeCode(c[0])
        ).slice(0, 4)
      : [],
    codes = codeFind(v)
      .filter((c) => !codeIn(c.code) || officeCode(c.code))
      .slice(0, Math.max(1, 6 - ours.length)),
    codeBtns =
      ours
        .map(
          (c) =>
            `<button type="button" ${onClick('cpPick', codeLabel(c), c[4])}>${swatchI(c)}${esc(codeTip(c))}</button>`
        )
        .join('') +
      codes
        .map(
          (c) =>
            `<button type="button" ${onClick('cpPick', codeText(c), codeHex(c))}><i style="background:${codeHex(c)}"></i>${esc(codeText(c))}</button>`
        )
        .join('');
  /* an exact RAL number picks it, and still shows any of our codes that are that colour */
  if (ex) {
    cpSet(ex);
    $('#cpSug').innerHTML = codeBtns;
    return;
  }
  $('#cpSug').innerHTML =
    codeBtns +
      L.map(
        (r) =>
          `<button type="button" ${onClick('cpSugPick', r[0])}><i style="background:${r[2]}"></i>${esc(r[0])} ${esc(r[1])}</button>`
      ).join('') ||
    (v.trim() && !codes.length && !ours.length ? '<span class="muted">No RAL colour or code matches</span>' : '');
}
export function cpSugPick(n) {
  const r = RAL.find((x) => x[0] == n);
  if (r) {
    cpSet(r);
    $('#cpSug').innerHTML = '';
  }
}
export function cpUse() {
  const r = CP.ral || ralNear(hsv2hex(CP.h, CP.s, CP.v));
  /* (v19.18.78, the owner's rule) written as the sheet does, with its finish: "RAL 7021M" */
  pickC(CP.k, ralShort(r[0], ($('#cpFin') || { dataset: {} }).dataset.v || ''), r[2]);
  $('#cpop').classList.remove('open');
}
export function cpPick(n, h) {
  pickC(CP.k, n, h);
  $('#cpop').classList.remove('open');
}
/** (v19.18.86) the picker's finish, on the same pill buttons as the colour box */
export function cpFinSet(c) {
  const f = $('#cpFin');
  if (!f) return;
  f.dataset.v = c;
  f.querySelectorAll('.sgt').forEach((b) => {
    b.classList.toggle('on', b.dataset.fin == c);
    b.setAttribute('aria-pressed', b.dataset.fin == c);
  });
}
export function cpClose() {
  $('#cpop').classList.remove('open');
}
