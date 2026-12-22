/* features/notifications/notifications: The notification centre (bell). */
import { onClick } from '../../core/actions.js';
import { addDays, fd, today } from '../../core/dates.js';
import { $ } from '../../core/dom.js';
import { html, raw } from '../../core/html.js';
import { store } from '../../data/persistence.js';
import { state } from '../../data/state.js';
import * as repos from '../../data/repository.js';
import { dToSort } from '../../domain/deliveries.js';
import { byUid, colTxt, hasLoc, isLow, isMove, products, stockText } from '../../domain/stock.js';
import { can } from '../../domain/permissions.js';
import { need } from '../auth/session.js';
import { grpAnswer } from '../messages/groups.js';
import { fensaDue } from '../contracts/contracts.js';
import { moveClear, reqApprove, reqReceive, reqReject } from '../stock/stock.js';
import { invitesFor } from '../../domain/groups.js';
import { viewItem } from '../stock/item-window.js';
import { emptyArt } from '../../ui/components/art.js';
import { ordTag } from '../../ui/components/tags.js';
import { go, render } from '../../ui/shell/router.js';
import { uiState } from '../../ui/ui-state.js';

/* ==========================================================================
   14 · Notification centre: stock requests, alerts, stock in/out, mentions
   ========================================================================== */
const NCTABS_ALL = ['All', 'Requests', 'Stock In/Out', 'Alerts'],
  NCTABS_STD = ['All', 'My Requests', 'Alerts'];
export const ncTabs = () => (can('money') ? NCTABS_ALL : NCTABS_STD);
export let ncAlerts = [];
/* read marks for requests and alerts (stock movements keep theirs in state.seen). A request is unread again
   when its status changes, and a low-stock alert when the stock level changes. */
const nread = () => (state.nread && typeof state.nread == 'object' ? state.nread : (state.nread = {}));
const reqKey = (r) => 'r:' + r.uid + ':' + r.reqStatus;
const alrKey = (x) => (x.uid ? 'u:' + x.uid : 'a:' + x.key + ':' + x.stock);
export const ncUnread = (d = ncData()) =>
  d.req.filter((r) => !nread()[reqKey(r)]).length +
  d.mov.filter((x) => x.n).length +
  d.alr.filter((x) => !nread()[alrKey(x)]).length +
  d.men.filter((n) => !n.read).length +
  d.inv.length;
export function ncData() {
  const td = today(),
    req = [],
    mov = [],
    alr = [];
  const Ad = can('money');
  state.items.forEach((r) => {
    if (r.type == 'request') {
      if (['Pending', 'Approved'].includes(r.reqStatus) && !r.cleared && (Ad || r.user == USER)) req.push(r);
    } else if (Ad && isMove(r)) {
      mov.push({ r, n: !state.seen[r.uid] });
      if (r.flag && !r.cleared)
        alr.push({
          k: 'Alert',
          t: r.item + ': ' + r.type + ' ' + r.qty,
          s: (r.why ? r.why + '. ' : '') + r.user + ', ' + r.time,
          uid: r.uid,
          pid: r.pid,
        });
    }
  });
  products().forEach((r) => {
    const k = 'low:' + r.pid;
    if (isLow(r) && state.dis[k] !== r.stock)
      alr.push({
        k: r.stock <= 0 ? 'Out Of Stock' : 'Low Stock',
        t: r.item,
        pid: r.pid,
        s: stockText(r) + ' left at ' + (hasLoc(r) ? r.location : 'no location'),
        key: k,
        stock: r.stock,
      });
  });
  state.contracts
    .filter((c) => fensaDue(c) && c.fit && c.fit <= addDays(-14))
    .forEach((c) => {
      const g = Math.round((new Date(td) - new Date(c.fit)) / 864e5);
      alr.push({
        k: 'FENSA',
        t: c.name + ' #' + c.id,
        s: 'Fitted ' + g + ' days ago. Notify FENSA within 30 days of fitting.',
        go: 'contracts',
        key: 'fensa:' + c.id,
        stock: 1,
      });
    });
  state.deliveries
    .filter((d) => d.status != 'Received' && d.due <= td)
    .forEach((d) =>
      alr.push({
        k: 'Delivery',
        t: d.supplier + ': ' + d.items,
        s: d.due < td ? 'Overdue since ' + fd(d.due) : 'Due today',
        go: 'deliveries',
        key: 'del:' + d.id + ':' + d.due,
        stock: 1,
      })
    );
  /* (v19.18.41) a damaged item reported from the phone stays on the office's list until it is cleared */
  /* (v19.18.44) until it is marked Sorted on Inventory, Damaged */
  (state.damage || [])
    .filter((d) => !d.done)
    .forEach((d) =>
      alr.push({
        k: 'Damaged',
        t:
          (d.no ? 'Report ' + String(d.no).replace(/^1-/, 'R-') + ': ' : '') +
          d.qty +
          ' × ' +
          d.code +
          (d.cIn || d.cOut ? ' (' + [d.cIn, d.cOut].filter(Boolean).join(' / ') + ')' : ''),
        s:
          (d.jobName ? d.jobName + ', job ' : 'Job ') +
          d.job +
          ': ' +
          d.why +
          '. ' +
          d.by +
          ', ' +
          fd(new Date(d.at).toISOString().slice(0, 10)) +
          ' ' +
          d.time,
        key: 'dmg:' + d.id,
        stock: 1,
      })
    );
  /* (v19.18.27) a delivery with something missing or damaged stays on the list until it is sorted out */
  state.deliveries.filter(dToSort).forEach((d) =>
    alr.push({
      k: 'Delivery',
      t: d.supplier + ': ' + d.items,
      s:
        'To sort out: ' +
          [
            d.complete == 'Some missing' ? 'some missing' : '',
            d.damaged == 'Yes' ? 'damaged' : '',
            d.qc == 'Failed' ? 'failed QC' : '',
          ]
            .filter(Boolean)
            .join(', ') || 'To sort out',
      go: 'deliveries',
      key: 'delsort:' + d.id,
    })
  );
  return {
    req,
    mov: Ad ? mov.slice(0, 20) : [],
    alr: alr.filter(
      (x) => (Ad || !['FENSA', 'Alert', 'Damaged'].includes(x.k)) && !(x.stock === 1 && state.dis[x.key] === 1)
    ),
    men: [],
    /* (v19.18.36, the owner's rule) group invites stay until they are accepted or declined: never cleared or read */
    inv: invitesFor(state.groups, USER),
  };
}
/** the number on the bell: everything not yet read */
export function ncCount() {
  return ncUnread();
}
export function ncDraw() {
  const nc = $('#nc'),
    d = ncData(),
    T = uiState.nc.t,
    show = (k) => T == 'All' || T == k || (k == 'Requests' && T == 'My Requests'),
    Ad = can('money');
  ncAlerts = d.alr;
  const sec = (t, h) => `<h3 class="nch">${t}</h3>${h || emptyArt('done', 'Nothing here.')}`;
  const rq = d.req
    .map((r) =>
      String(
        html`<div class="nrow ${r.flag ? 'hot' : ''} ${nread()[reqKey(r)] ? 'seen' : ''}"><span><span class="tag ${r.reqStatus == 'Pending' ? 'y' : 'g'}">${r.reqStatus}</span> <b>${raw(ordTag(r))} ${stockText({ ...r, stock: r.qty })} of ${r.item}</b><small>${colTxt(r)}, ${r.user}, ${r.time}${r.note ? ', ' + r.note : ''}</small></span><span class="acts">${r.reqStatus == 'Pending' && Ad ? html`<button class="mini pri" ${raw(onClick('ncAct', 'approve', r.uid))}>Approve</button><button class="mini del" ${raw(onClick('ncAct', 'reject', r.uid))}>Reject</button>` : ''}${r.reqStatus == 'Approved' ? html`<button class="mini" ${raw(onClick('ncAct', 'receive', r.uid))}>Receive</button><button class="mini" ${raw(onClick('ncAct', 'clr', r.uid))}>Clear</button>` : ''}</span></div>`
      )
    )
    .join('');
  /* a low or out of stock line opens its product; a delivery or FENSA alert opens its page */
  const al = d.alr
    .map((x, j) =>
      String(
        html`<div class="nrow ${nread()[alrKey(x)] ? 'seen' : ''}"><span><span class="tag ${x.k == 'Alert' || x.k == 'Out Of Stock' ? 'r' : 'y'}">${x.k}</span> <b>${x.t}</b><small>${x.s}</small></span><span class="acts">${x.go ? html`<button class="mini" ${raw(onClick('ncAct', 'go', x.go))}>Open</button>` : ''}${x.pid ? html`<button class="mini" ${raw(onClick('ncAct', 'item', x.pid))}>Open</button>` : ''}${can('manage') ? html`<button class="mini pri" ${raw(onClick('ncAct', 'alr', j))}>Clear</button>` : ''}</span></div>`
      )
    )
    .join('');
  const iv = d.inv
    .map((g) =>
      String(
        html`<div class="nrow hot"><span><span class="tag y">Invite</span> <b>${g.invites[USER].by} invited you to ${g.name}</b><small>${g.desc || 'A group chat in Messages'}. Accept or decline to clear this.</small></span><span class="acts"><button class="mini pri" ${raw(onClick('ncInvite', g.id, true))}>Accept</button><button class="mini del" ${raw(onClick('ncInvite', g.id, false))}>Decline</button></span></div>`
      )
    )
    .join('');
  const mv = d.mov
    .map((x) =>
      String(
        html`<div class="nrow ${x.n ? '' : 'seen'}"><span><span class="tag ${x.r.type == 'add' ? 'g' : 'r'}">${x.r.type == 'add' ? 'In' : 'Out'}</span> <b>${stockText({ ...x.r, stock: x.r.qty })} of ${x.r.item}</b><small>${x.r.user}, ${x.r.time}, stock now ${x.r.stock}</small></span>${x.n ? raw('<span class="dotn"></span>') : ''}</div>`
      )
    )
    .join('');

  nc.innerHTML = `<div class="nc-h"><h2>Notification Centre</h2><button class="mini" data-act="ncToggle" data-args="[false]">Close</button></div><div class="chips" style="padding:.6rem 1.1rem 0">${ncTabs()
    .map((t) => `<button class="chip ${T == t ? 'on' : ''}" ${onClick('ncTab', t)}>${t}</button>`)
    .join(
      ''
    )}</div><div class="nc-t"><button class="mini" ${onClick('ncAct', 'readall')}>Mark All Read</button><button class="mini" ${onClick('ncAct', 'clrall')}>Clear All</button><button class="mini pri" data-act="ncGoMessages">Messages</button></div><div class="nc-b">${iv ? sec('Group Invites (' + d.inv.length + ')', iv) : ''}${show('Requests') ? sec((can('money') ? 'Stock Requests' : 'My Stock Requests') + ' (' + d.req.length + ')', rq) : ''}${show('Alerts') ? sec('Alerts (' + d.alr.length + ')', al) : ''}${can('money') && show('Stock In/Out') ? sec('Stock In And Out', mv) : ''}</div>`;
}
export function ncTab(t) {
  uiState.nc.t = t;
  ncDraw();
}
export function ncToggle(o) {
  $('#nc').classList.toggle('open', o);
  $('#ncbg').classList.toggle('open', o);
  if (o) ncDraw();
}
export function ncAct(a, x) {
  if (a == 'approve') {
    reqApprove(x);
    return;
  }
  if (a == 'reject') {
    reqReject(x);
    return;
  }
  if (a == 'receive') {
    ncToggle(false);
    reqReceive(x);
    return;
  }
  if (a == 'go') {
    ncToggle(false);
    go(x);
    return;
  }
  /* a low or out of stock alert opens its product */
  if (a == 'item') {
    ncToggle(false);
    viewItem(x);
    return;
  }
  if (a == 'clr') moveClear(x);
  else if (a == 'alr') {
    /* (v19.18.21, the owner's choice) clearing an alert hides it for everyone, so only a manager can */
    if (!need('manage', 'Clearing alerts')) return;
    const q = ncAlerts[x];
    if (!q) return;
    if (q.uid) {
      const r = byUid(q.uid);
      if (r) {
        r.cleared = true;
        r.flag = false;
      }
    } else if (q.key) state.dis[q.key] = q.stock;
  } else if (a == 'read') {
    const n = state.notes.find((n) => n.id == x);
    if (n) n.read = true;
  } else if (a == 'del') repos.messages.remove((n) => n.id == x);
  else if (a == 'readall') {
    /* everything on the tab being looked at (or everything, on All) is marked read: the rows stay, dimmed,
       and stop counting on the bell */
    const d = ncData(),
      T = uiState.nc.t,
      all = T == 'All';
    if (all || T == 'Stock In/Out') d.mov.forEach((m) => (state.seen[m.r.uid] = 1));
    if (all || T == 'Requests' || T == 'My Requests') d.req.forEach((r) => (nread()[reqKey(r)] = 1));
    if (all || T == 'Alerts') d.alr.forEach((x) => (nread()[alrKey(x)] = 1));
    state.notes.forEach((n) => {
      if (n.to == USER) n.read = true;
    });
  } else if (a == 'clrall') {
    const d = ncData(),
      T = uiState.nc.t,
      all = T == 'All';
    if (all || T == 'Requests' || T == 'My Requests')
      d.req
        .filter((r) => r.reqStatus != 'Pending')
        .forEach((r) => {
          r.cleared = true;
          r.reqStatus = 'Cleared';
        });
    if ((all || T == 'Alerts') && can('manage'))
      d.alr.forEach((q) => {
        if (q.uid) {
          const r = byUid(q.uid);
          if (r) {
            r.cleared = true;
            r.flag = false;
          }
        } else if (q.key) state.dis[q.key] = q.stock;
      });
    if (all || T == 'Mentions') repos.messages.remove((n) => n.to == USER);
    if (all || T == 'Stock In/Out') d.mov.forEach((m) => (state.seen[m.r.uid] = 1));
  }
  /* keep the seen-list from growing forever */
  const keep = new Set(state.items.map((r) => r.uid));
  Object.keys(state.seen).forEach((k) => {
    if (!keep.has(k)) delete state.seen[k];
  });
  const now = ncData(),
    live = new Set([...now.req.map(reqKey), ...now.alr.map(alrKey)]);
  Object.keys(nread()).forEach((k) => {
    if (!live.has(k)) delete state.nread[k];
  });
  store();
  render();
}
/** accept or decline a group invite from the bell */
export function ncInvite(id, yes) {
  grpAnswer(id, yes);
  if ($('#nc').classList.contains('open')) ncDraw();
}
export function ncGoMessages() {
  ncToggle(false);
  go('messages');
}
