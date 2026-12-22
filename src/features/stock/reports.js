/* features/stock/reports: Stock reports and labels. */
import { docOn } from '../../print/doc-options.js';
import { onClick } from '../../core/actions.js';
import { today } from '../../core/dates.js';
import { $, esc } from '../../core/dom.js';
import { grp, money, sum } from '../../core/format.js';
import { state } from '../../data/state.js';
import { pphotos } from './stock.js';
import {
  areaOf,
  colTxt,
  hasLoc,
  whereOf,
  isLow,
  isMove,
  key,
  prodRows,
  products,
  qcIssue,
  ro,
  stt,
  unitLabel,
  unitOf,
  qtyText,
} from '../../domain/stock.js';
import { areaList } from '../../domain/stock-take.js';
import { can } from '../../domain/permissions.js';
import { SEL } from './stock.js';
import { PRINT_BAR_CSS, c39, fitPage, printBar, printDoc } from '../../print/print.js';
import { closeModal, openModal } from '../../ui/modal.js';
import { closeFpop, openFpop } from '../../ui/components/popover.js';
import { takeReport } from './stock-take.js';
import { toast } from '../../ui/toast.js';
import { stockLists } from '../../domain/stock-lists.js';

/* a movement's kind in words, as the Movements tab shows it */
const moveKind = (x) => ({ add: 'In', remove: 'Out', request: 'Request', import: 'Imported' })[x.type] || x.type;

/* ---------------- stock reports ---------------- */
/** (v19.18.17) a product's report: Basic (where it is kept, how many, what it is) or Detailed (adds the supplier,
    reorder figures, cost for administrators, the movement history and requests). The owner asked for the basic one
    to leave the supplier and history out and make WHERE it is stored stand out. */
/** (v19.18.24, the owner's choice) a Report button's choices open as a small menu at the button itself, not as a
    window over the page. Put on a button with ${repBtn(pid)} (or repBtn('', 'all') for the Inventory Reports list). */
export const repBtn = (pid) =>
  `data-act="${pid ? 'reportProd' : 'invRep'}" data-args="${esc(JSON.stringify([pid || '', { $: 'this' }]))}" aria-haspopup="true"`;
const btnId = (b) => b.id || (b.id = 'rep' + Math.random().toString(36).slice(2, 8));
export function prodRepGo(k, d) {
  closeFpop();
  prodReport(k, d);
}
export function invRunGo(c) {
  closeFpop();
  invRun(c);
}
export function takeRepGo(id) {
  closeFpop();
  takeReport(id);
}
export function reportProd(k, btn) {
  const r = prodRows(k)[0];
  if (!r) return;
  if (btn && btn.getBoundingClientRect) {
    btnId(btn);
    return openFpop(
      btn,
      `<div class="pm rep-m" role="menu"><p class="pm-h">Report: ${esc(r.item)}</p><button type="button" class="pm-i" role="menuitem" ${onClick('prodRepGo', k, 0)}><b>Basic Report</b><small>Where it is kept, how many, what it is</small></button><button type="button" class="pm-i" role="menuitem" ${onClick('prodRepGo', k, 1)}><b>Detailed Report</b><small>Adds supplier, reorder levels, history and requests</small></button></div>`
    );
  }
  openModal(
    `<h2>Report: ${esc(r.item)}</h2><div class="rl"><button class="rb" ${onClick('docPick', 'prodReport', k, 0)}><b>Basic Report</b><span>Where it is kept, how many there are, and what it is.</span></button><button class="rb" ${onClick('docPick', 'prodReport', k, 1)}><b>Detailed Report</b><span>Adds the supplier, reorder levels, the movement history and requests.</span></button></div><div class="mact"><button class="btn ghost" data-act="closeModal">Cancel</button></div>`,
    'sm'
  );
}
export function prodReport(k, detailed) {
  const rows = prodRows(k);
  if (!rows.length) return;
  const r = rows[0],
    det = !!+detailed,
    Ad = can('money'),
    sp = state.suppliers.find((s) => s.name == r.supplier) || {},
    bc = r.barcode || r.item,
    [sl] = stt(r),
    u = unitOf(r),
    loc = hasLoc(r) ? r.location : '',
    area = areaOf(r) != 'No Area' ? areaOf(r) : '';
  const ins = sum(
      rows.filter((x) => x.type == 'add'),
      (x) => x.qty
    ),
    outs = sum(
      rows.filter((x) => x.type == 'remove'),
      (x) => x.qty
    ),
    reqs = rows.filter((x) => x.type == 'request');
  /* where it is kept, big, before anything else */
  const where = `<div class="where"><small>Where It Is Kept</small><b>${esc(whereOf(r) || 'Not set yet')}</b><em>${esc(r.stock + ' ' + u)} in stock</em></div>`;
  printDoc(
    r.item,
    [r.desc, r.length, colTxt(r)].filter((x) => x && x != '-').join(', '),
    [
      ['Item Code', r.item],
      ['Stock ID', r.pid],
      ['Description', r.desc],
      ['Unit', u],
      ['Length', r.length],
      ['Colour In (B)', r.cInName],
      ['Colour Out (A)', r.cOutName],
      ['Location', area || 'Not set'],
      ['Sub Area', loc || '-'],
      ...(det
        ? [
            ['Supplier', r.supplier || 'Not set'],
            ['Supplier Contact', [sp.contact, sp.phone, sp.email].filter(Boolean).join(', ') || '-'],
            ['Reorder Level', ro(r)],
            ['Reorder Quantity', r.reorderQty || '-'],
            ['Lead Time', r.lead ? r.lead + ' days' : '-'],
            ['Total Added', ins + ' ' + u],
            ['Total Removed', outs + ' ' + u],
            ...(Ad ? [['Cost Each', money(r.cost)]] : []),
          ]
        : []),
      ['Notes', r.notes || '-'],
    ],
    pphotos(k),
    {
      kind: det ? 'Stock Report · Detailed' : 'Stock Report',
      doc: 'Stock Report',
      ref: 'STK-' + r.pid,
      sign: det,
      barcode: bc,
      top: where,
      kpis: [
        ['In Stock', r.stock + ' ' + u],
        ['Status', sl == 'OK' ? 'In Stock' : sl == 'Low' ? 'Reorder Now' : 'Out Of Stock'],
        ...(det && Ad ? [['Stock Value', money(r.stock * r.cost)]] : []),
        ...(det ? [['Movements', rows.length]] : []),
      ],
      tables: det
        ? [
            {
              t: 'Movement History',
              h: ['Time', 'Type', 'Order No.', 'User', 'Qty', 'Stock After'],
              r: rows
                .filter((x) => x.type != 'request')
                .slice(0, 25)
                .map((x) => [x.time, moveKind(x), '-', x.user, x.qty + ' ' + unitOf(x), x.stock]),
            },
            ...(reqs.length
              ? [
                  {
                    t: 'Requests',
                    h: ['Time', 'Order No.', 'Status', 'User', 'Qty', 'Note'],
                    r: reqs
                      .slice(0, 15)
                      .map((x) => [
                        x.time,
                        x.ord || '-',
                        x.reqStatus || '-',
                        x.user,
                        x.qty + ' ' + unitOf(x),
                        x.note || '',
                      ]),
                  },
                ]
              : []),
          ]
        : [],
    }
  );
}
export function invRep(k, btn) {
  if (k) {
    reportProd(k, btn);
    return;
  }
  const n = SEL.size,
    Ad = can('money'),
    last = (state.stakes || []).filter((t) => t.status == 'done').slice(-1)[0],
    G = [
      [
        'Stock Lists',
        [
          ['find', 'Find It On The Factory Floor', 1, 'Every item A to Z with where it is kept and how many'],
          ['sel', 'Selected Items (' + n + ')', n],
          ['all', 'Full Stock List', 1],
          ['area', 'By Location', 1],
          ['sup', 'By Supplier', 1],
          ['loc', 'By Sub Area', 1],
        ],
      ],
      [
        'Money',
        [
          ['val', 'Valuation By Location', Ad, 'Value of every location and the company total'],
          ['supcost', 'Cost By Supplier', Ad, 'What is held from each supplier, biggest first'],
          ['dead', 'Not Moved In 6 Months', Ad, 'Money tied up in stock nobody is using'],
        ],
      ],
      [
        'Checks',
        [
          ['low', 'Low Stock And Reorder', 1],
          ['out', 'Out Of Stock', 1],
          ['qc', 'Quality Check Issues', 1, 'Failed, quarantined, damaged or out of date'],
          ['expiry', 'Expiring In 90 Days', 1],
          ['uncounted', 'Not Counted In A Year', 1],
        ],
      ],
      [
        'Activity',
        [
          ['moves', 'Movements: Last 30 Days', 1, 'In and out per product'],
          ['req', 'Stock Requests', 1],
          ...(last ? [['take', 'Last Stock Take Differences', 1, last.name]] : []),
        ],
      ],
    ];
  const opts = `<div class="rep-opt"><label class="cbl"><input type="checkbox" id="rdet" data-onchange="repDet" data-args-change="[{&quot;$&quot;:&quot;this&quot;}]"> Detailed (supplier, reorder level${Ad ? ' and costs' : ''})</label><label class="cbl"><input type="checkbox" id="rhist" disabled> Include movement history (Detailed only)</label><label class="cbl"><input type="checkbox" id="rphoto"> Include photos</label></div>`;
  if (btn && btn.getBoundingClientRect) {
    btnId(btn);
    return openFpop(
      btn,
      `<div class="pm rep-m rep-all" role="menu">${opts}${G.filter(([, L]) => L.some(([, , e]) => e))
        .map(
          ([g, L]) =>
            `<p class="pm-h">${g}</p>${L.filter(([, , e]) => e)
              .map(
                ([c, t, , d]) =>
                  `<button type="button" class="pm-i" role="menuitem" ${d ? `title="${esc(d)}"` : ''} ${c == 'take' ? onClick('takeRepGo', last.id) : onClick('invRunGo', c)}>${esc(t)}</button>`
              )
              .join('')}`
        )
        .join('')}</div>`
    );
  }
  openModal(
    `<h2>Inventory Reports</h2>${G.map(
      ([g, L]) =>
        `<h3 class="fsec">${g}</h3><div class="rl rl2">${L.map(
          ([c, t, e, d]) =>
            `<button class="rb" ${d ? `title="${esc(d)}"` : ''} ${e ? '' : 'disabled'} ${c == 'take' ? onClick('takeReport', last.id) : onClick('invRun', c)}><b>${t}</b></button>`
        ).join('')}</div>`
    ).join(
      ''
    )}<div class="rep-opt"><label class="cbl"><input type="checkbox" id="rdet" data-onchange="repDet" data-args-change="[{&quot;$&quot;:&quot;this&quot;}]"> Detailed (supplier, reorder level${Ad ? ' and costs' : ''})</label><label class="cbl"><input type="checkbox" id="rhist" disabled> Include movement history (Detailed only)</label><label class="cbl"><input type="checkbox" id="rphoto"> Include photos</label></div><div class="mact"><button class="btn ghost" data-act="closeModal">Close</button></div>`
  );
}
/** movement history goes only on a Detailed report */
export function repDet(el) {
  const h = $('#rhist');
  if (!h) return;
  h.disabled = !el.checked;
  if (!el.checked) h.checked = false;
}
export function invRun(sc) {
  const Ad = can('money'),
    P = products().sort((a, b) => a.item.localeCompare(b.item)),
    det = !!($('#rdet') && $('#rdet').checked),
    hist = det && $('#rhist').checked,
    ph = $('#rphoto').checked,
    ref = 'INV-' + today().replace(/-/g, '') + '-' + sc.toUpperCase();
  let L = P,
    title = 'Stock Report',
    sub = 'Full stock list';
  if (sc == 'sel') {
    L = P.filter((r) => SEL.has(key(r)));
    title = 'Selected Items';
    sub = L.length + ' selected items';
  } else if (sc == 'low') {
    L = P.filter(isLow);
    title = 'Low Stock And Reorder';
    sub = 'Items below their reorder level';
  } else if (sc == 'out') {
    L = P.filter((r) => r.stock <= 0);
    title = 'Out Of Stock';
    sub = 'Items with no stock';
  } else if (sc == 'sup') {
    title = 'Stock By Supplier';
    sub = 'Grouped by supplier';
  } else if (sc == 'loc') {
    title = 'Stock By Sub Area';
    sub = 'Grouped by sub area';
  }
  closeModal();
  if (EXTRA[sc]) return EXTRA[sc](P, ref);
  if (sc == 'area') {
    title = 'Stock By Location';
    sub = 'Grouped by location';
  }
  if (sc == 'req') {
    const R = state.items.filter((r) => r.type == 'request');
    printDoc('Stock Requests', 'Pending and approved requests', [], [], {
      kind: 'Stock Report',
      ref,
      sign: true,
      barcode: ref,
      kpis: [
        ['Pending', R.filter((r) => r.reqStatus == 'Pending').length],
        ['Approved', R.filter((r) => r.reqStatus == 'Approved').length],
        ['Rejected', R.filter((r) => r.reqStatus == 'Rejected').length],
      ],
      tables: [
        {
          t: 'Requests',
          h: ['Stock ID', 'Order No.', 'Status', 'Item', 'Qty', 'Requested by', 'Time', 'Note'],
          r: R.map((r) => [
            r.pid,
            r.ord || '-',
            r.reqStatus || '-',
            r.item,
            r.qty + ' ' + unitOf(r),
            r.user,
            r.time,
            r.note || '',
          ]),
        },
      ],
    });
    return;
  }
  /* (v19.18.4, the owner's choice) a stock list says where each thing is and how many: location, area, item, length,
     colours and quantity. Supplier, reorder level and money only on a Detailed report. */
  const where = (r) => [whereOf(r)].filter(Boolean),
    hd = [
      'Stock ID',
      'Location',
      'Sub Area',
      'Item',
      'Description',
      'Unit',
      'Colours',
      'Qty',
      ...(det ? ['Reorder', 'Supplier', ...(Ad ? ['Cost', 'Value'] : [])] : []),
    ],
    row = (r) => [
      r.pid,
      areaOf(r) != 'No Area' ? areaOf(r) : '-',
      hasLoc(r) ? r.location : '-',
      r.item,
      r.desc || '',
      unitLabel(r),
      colTxt(r),
      r.stock,
      ...(det ? [ro(r), r.supplier || '-', ...(Ad ? [money(r.cost), money(r.stock * r.cost)] : [])] : []),
    ];
  if (sc == 'find') {
    const F = P.slice().sort(
      (a, b) => a.item.localeCompare(b.item) || String(a.length).localeCompare(String(b.length))
    );
    printDoc('Find It On The Factory Floor', 'Every item A to Z, where it is kept and how many', [], [], {
      kind: 'Stock Report',
      ref,
      tables: [
        {
          t: 'Items',
          h: ['Stock ID', 'Item', 'Description', 'Unit', 'Colours', 'Where', 'Qty'],
          em: [5],
          r: F.map((r) => [
            r.pid,
            r.item,
            r.desc || '',
            unitLabel(r),
            colTxt(r),
            where(r).join(' · ') || 'Not set',
            r.stock,
          ]),
        },
      ],
    });
    return;
  }
  const grpT = (f) =>
    grp(L, (r) => f(r) || 'None')
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([k, v]) => ({
        t:
          k +
          ' (' +
          v.length +
          ' lines, ' +
          sum(v, (r) => r.stock) +
          ' units' +
          (Ad && det ? ', ' + money(sum(v, (r) => r.stock * r.cost)) : '') +
          ')',
        h: hd,
        em: [1, 2],
        r: v.map(row),
      }));
  const tables =
      sc == 'sup'
        ? grpT((r) => r.supplier)
        : sc == 'loc'
          ? grpT((r) => (hasLoc(r) ? r.location : ''))
          : sc == 'area'
            ? areaList(L, state.stockAreas).map((a) => grpT(areaOf).find((t) => t.t.startsWith(a + ' (')))
            : [{ t: 'Items', h: hd, em: [1, 2], r: L.map(row) }],
    keys = new Set(L.map(key));
  if (hist)
    tables.push({
      t: 'Recent Movements',
      h: ['Stock ID', 'Time', 'Type', 'Item', 'Qty', 'User', 'Stock After'],
      r: state.items
        .filter((x) => keys.has(key(x)) && isMove(x))
        .slice(0, 30)
        .map((x) => [x.pid, x.time, moveKind(x), x.item, x.qty + ' ' + unitOf(x), x.user, x.stock]),
    });
  const imgs = ph
    ? L.map((r) => pphotos(r.pid)[0])
        .filter(Boolean)
        .slice(0, 12)
    : [];
  printDoc(title, sub, [], imgs, {
    kind: 'Stock Report',
    ref,
    sign: true,
    barcode: ref,
    kpis: [
      ['Products', L.length],
      ['Units', sum(L, (r) => r.stock)],
      ...(det ? [['To Reorder', L.filter(isLow).length]] : []),
      ...(Ad && det ? [['Stock Value', money(sum(L, (r) => r.stock * r.cost))]] : []),
    ],
    tables,
  });
}
/* ---- the newer reports ---- */
const r2 = (n) => Math.round(n * 100) / 100;
const val = (r) => (+r.stock || 0) * (+r.cost || 0);
const name = (r) => [r.nocode ? '' : r.item, r.desc].filter(Boolean).join(' · ') || r.item;
/** when each product last went in or out */
function lastMoves() {
  const m = {};
  state.items.forEach((x) => {
    if (isMove(x) && !(x.pid in m)) m[x.pid] = x.at || 0;
  });
  return m;
}
const EXTRA = {
  val(P, ref) {
    if (!can('money')) return;
    const A = areaList(P, state.stockAreas),
      total = sum(P, val),
      rows = A.map((a) => {
        const L = P.filter((r) => areaOf(r) == a);
        return [
          a,
          L.length,
          sum(L, (r) => +r.stock || 0),
          money(sum(L, val)),
          total ? Math.round((sum(L, val) / total) * 100) + '%' : '-',
        ];
      });
    /* the same, by product group (the stock sheet's Window Accessories, Door Locks...) */
    const G = [...stockLists().groups, ...(P.some((r) => !r.group) ? [''] : [])],
      grows = G.map((g) => {
        const L = P.filter((r) => (r.group || '') == g);
        return [
          g || 'No group',
          L.length,
          sum(L, (r) => +r.stock || 0),
          money(sum(L, val)),
          total ? Math.round((sum(L, val) / total) * 100) + '%' : '-',
        ];
      }).filter((r) => r[1]);
    printDoc('Stock Valuation By Location', 'Quantity in stock × cost each', [], [], {
      kind: 'Stock Report',
      ref,
      sign: true,
      kpis: [
        ['Company Value', money(total)],
        ['Locations', A.length],
        ['Lines', P.length],
        ['No Cost Set', P.filter((r) => r.stock > 0 && !(+r.cost > 0)).length],
      ],
      tables: [
        {
          t: 'Value By Location',
          h: ['Location', 'Lines', 'Units', 'Value', 'Share'],
          r: [...rows, ['Total', P.length, sum(P, (r) => +r.stock || 0), money(total), '100%']],
        },
        {
          t: 'Value By Product Group',
          h: ['Group', 'Lines', 'Units', 'Value', 'Share'],
          r: [...grows, ['Total', P.length, sum(P, (r) => +r.stock || 0), money(total), '100%']],
        },
        {
          t: 'Most Valuable Lines',
          h: ['Stock ID', 'Item', 'Location', 'Qty', 'Cost', 'Value'],
          r: P.slice()
            .sort((a, b) => val(b) - val(a))
            .slice(0, 25)
            .map((r) => [r.pid, name(r), areaOf(r), qtyText(r), money(r.cost), money(val(r))]),
        },
        {
          t: 'In Stock With No Cost (value counted as £0)',
          h: ['Stock ID', 'Item', 'Location', 'Qty'],
          r: P.filter((r) => r.stock > 0 && !(+r.cost > 0)).map((r) => [r.pid, name(r), areaOf(r), qtyText(r)]),
        },
      ],
    });
  },
  supcost(P, ref) {
    if (!can('money')) return;
    const total = sum(P, val),
      G = grp(P, (r) => r.supplier || 'No Supplier').sort((a, b) => sum(b[1], val) - sum(a[1], val));
    printDoc('Cost By Supplier', 'Stock held from each supplier, at cost', [], [], {
      kind: 'Stock Report',
      ref,
      sign: true,
      kpis: [
        ['Company Value', money(total)],
        ['Suppliers', G.length],
        ['Biggest', G[0] ? G[0][0] : '-'],
      ],
      tables: [
        {
          t: 'Summary',
          h: ['Supplier', 'Lines', 'Units', 'Value', 'Share'],
          r: G.map(([k, L]) => [
            k,
            L.length,
            r2(sum(L, (r) => +r.stock || 0)),
            money(sum(L, val)),
            total ? Math.round((sum(L, val) / total) * 100) + '%' : '-',
          ]),
        },
        ...G.map(([k, L]) => ({
          t: k + ' · ' + money(sum(L, val)),
          h: ['Stock ID', 'Item', 'Location', 'Sub Area', 'Qty', 'Cost', 'Value'],
          r: L.slice()
            .sort((a, b) => val(b) - val(a))
            .map((r) => [
              r.pid,
              name(r),
              areaOf(r),
              hasLoc(r) ? r.location : '-',
              qtyText(r),
              money(r.cost),
              money(val(r)),
            ]),
        })),
      ],
    });
  },
  dead(P, ref) {
    if (!can('money')) return;
    const lm = lastMoves(),
      cut = Date.now() - 182 * 864e5,
      L = P.filter((r) => r.stock > 0 && (lm[r.pid] || 0) < cut).sort((a, b) => val(b) - val(a));
    printDoc('Not Moved In 6 Months', 'In stock, with nothing in or out for 6 months', [], [], {
      kind: 'Stock Report',
      ref,
      sign: true,
      kpis: [
        ['Lines', L.length],
        ['Value Tied Up', money(sum(L, val))],
        ['Share Of Stock', sum(P, val) ? Math.round((sum(L, val) / sum(P, val)) * 100) + '%' : '-'],
      ],
      tables: [
        {
          t: 'Lines',
          h: ['Stock ID', 'Item', 'Location', 'Qty', 'Value', 'Last Moved', 'Supplier'],
          r: L.map((r) => [
            r.pid,
            name(r),
            areaOf(r),
            qtyText(r),
            money(val(r)),
            lm[r.pid] ? new Date(lm[r.pid]).toLocaleDateString('en-GB') : 'Never',
            r.supplier || '-',
          ]),
        },
      ],
    });
  },
  qc(P, ref) {
    const td = today(),
      L = P.filter((r) => qcIssue(r, td));
    printDoc('Quality Check Issues', 'Failed, quarantined, damaged, faulty or past its date', [], [], {
      kind: 'Stock Report',
      ref,
      sign: true,
      kpis: [
        ['Lines', L.length],
        ['Damaged Units', sum(L, (r) => +r.damaged || 0)],
        ['Out Of Date', L.filter((r) => r.expiry && r.expiry < td).length],
        ['COSHH Items', P.filter((r) => r.coshh == 'Yes').length],
      ],
      tables: [
        {
          t: 'Lines',
          h: ['Stock ID', 'Item', 'Location', 'QC', 'Condition', 'Damaged', 'Batch', 'Expiry', 'Checked', 'Notes'],
          r: L.map((r) => [
            r.pid,
            name(r),
            areaOf(r),
            r.qc || '-',
            r.cond || '-',
            r.damaged || 0,
            r.batch || '-',
            r.expiry || '-',
            [r.qcBy, r.qcAt].filter(Boolean).join(', ') || '-',
            r.qcNote || '',
          ]),
        },
        {
          t: 'Hazardous (COSHH) Items',
          h: ['Stock ID', 'Item', 'Location', 'Sub Area', 'Qty'],
          r: P.filter((r) => r.coshh == 'Yes').map((r) => [
            r.pid,
            name(r),
            areaOf(r),
            hasLoc(r) ? r.location : '-',
            qtyText(r),
          ]),
        },
      ],
    });
  },
  expiry(P, ref) {
    const td = today(),
      lim = new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10),
      L = P.filter((r) => r.expiry && r.expiry <= lim).sort((a, b) => a.expiry.localeCompare(b.expiry));
    printDoc('Expiring In 90 Days', 'Sealants, foams, paints and anything with a use-by date', [], [], {
      kind: 'Stock Report',
      ref,
      sign: true,
      kpis: [
        ['Lines', L.length],
        ['Already Out Of Date', L.filter((r) => r.expiry < td).length],
      ],
      tables: [
        {
          t: 'Lines',
          h: ['Stock ID', 'Item', 'Location', 'Qty', 'Batch', 'Expiry'],
          r: L.map((r) => [r.pid, name(r), areaOf(r), qtyText(r), r.batch || '-', r.expiry]),
        },
      ],
    });
  },
  uncounted(P, ref) {
    const cut = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10),
      L = P.filter((r) => !r.countedAt || r.countedAt < cut);
    printDoc('Not Counted In A Year', 'Lines with no stock-take count in the last 12 months', [], [], {
      kind: 'Stock Report',
      ref,
      sign: true,
      kpis: [
        ['Lines', L.length],
        ['Never Counted', L.filter((r) => !r.countedAt).length],
      ],
      tables: areaList(L, state.stockAreas).map((a) => ({
        t: a,
        h: ['Stock ID', 'Item', 'Sub Area', 'Qty', 'Last Counted'],
        r: L.filter((r) => areaOf(r) == a).map((r) => [
          r.pid,
          name(r),
          hasLoc(r) ? r.location : '-',
          qtyText(r),
          r.countedAt || 'Never',
        ]),
      })),
    });
  },
  moves(P, ref) {
    const Ad = can('money'),
      cut = Date.now() - 30 * 864e5,
      M = state.items.filter((x) => isMove(x) && (x.at || 0) >= cut),
      G = grp(M, (x) => x.pid)
        .map(([k, L]) => {
          const inQ = sum(
              L.filter((x) => x.type == 'add'),
              (x) => +x.qty || 0
            ),
            outQ = sum(
              L.filter((x) => x.type == 'remove'),
              (x) => +x.qty || 0
            );
          return { r: L[0], inQ, outQ, n: L.length };
        })
        .sort((a, b) => b.outQ - a.outQ);
    printDoc('Movements: Last 30 Days', 'Stock in and out per product', [], [], {
      kind: 'Stock Report',
      ref,
      sign: true,
      kpis: [
        ['Movements', M.length],
        ['Products', G.length],
        ['Units In', r2(sum(G, (g) => g.inQ))],
        ['Units Out', r2(sum(G, (g) => g.outQ))],
        ...(Ad ? [['Value Out', money(sum(G, (g) => g.outQ * (+g.r.cost || 0)))]] : []),
      ],
      tables: [
        {
          t: 'Per Product (most used first)',
          h: ['Stock ID', 'Item', 'Location', 'In', 'Out', 'Moves', ...(Ad ? ['Value Out'] : [])],
          r: G.map((g) => [
            g.r.pid,
            name(g.r),
            areaOf(g.r),
            r2(g.inQ),
            r2(g.outQ),
            g.n,
            ...(Ad ? [money(g.outQ * (+g.r.cost || 0))] : []),
          ]),
        },
        {
          t: 'By Person',
          h: ['Person', 'Moves', 'Units In', 'Units Out'],
          r: grp(M, (x) => x.user || '-').map(([k, L]) => [
            k,
            L.length,
            r2(
              sum(
                L.filter((x) => x.type == 'add'),
                (x) => +x.qty || 0
              )
            ),
            r2(
              sum(
                L.filter((x) => x.type == 'remove'),
                (x) => +x.qty || 0
              )
            ),
          ]),
        },
      ],
    });
  },
};
/* one stock label, showing only the parts switched on in Settings, Document Builder */
function labelH(r) {
  const on = (p) => docOn('Stock labels', p),
    spec = [r.length, colTxt(r), unitOf(r)].filter((x) => x && x != '-').join(', '),
    foot = [
      on('pid') ? 'ID ' + r.pid : '',
      on('loc') ? whereOf(r) || 'No location' : '',
      on('supplier') ? r.supplier || '' : '',
    ]
      .filter(Boolean)
      .join(' | ');
  return `<div class="l"><div>${on('item') ? `<b>${esc(r.item)}</b><br>` : ''}${on('desc') && r.desc ? `<small>${esc(r.desc)}</small><br>` : ''}${on('spec') && spec ? `<small>${esc(spec)}</small>` : ''}</div>${on('barcode') || on('code') ? `<div style="text-align:center">${on('barcode') ? c39(r.item, 40) : ''}${on('code') ? `<div style="font:7pt monospace">${esc(r.item)}</div>` : ''}</div>` : ''}${foot ? `<small>${esc(foot)}</small>` : ''}</div>`;
}
export function invLabels() {
  const L = products().filter((r) => SEL.has(key(r)));
  if (!L.length) return;
  const w = window.open('', '_blank');
  if (!w) {
    toast('Allow pop-ups to print labels');
    return;
  }
  w.document.write(
    `<!doctype html><html><head><meta charset="utf-8"><title>Labels</title><style>@page{size:A4;margin:8mm}body{margin:0;font-family:Arial,sans-serif}.g{display:grid;grid-template-columns:repeat(3,1fr);gap:3mm;padding:3mm}.l{border:.3mm dashed #9aa6b8;padding:3mm;height:38mm;display:flex;flex-direction:column;justify-content:space-between;break-inside:avoid}.l b{font-size:11pt}.l small{font-size:7.5pt;color:#444}.l svg{max-width:100%;height:auto}@media print{.g{padding:0}}${PRINT_BAR_CSS}</style></head><body>${printBar('Stock Labels', 'Print Labels')}<div class="g">${L.map((r) => labelH(r)).join('')}</div></body></html>`
  );
  w.document.close();
  fitPage(w);
}
