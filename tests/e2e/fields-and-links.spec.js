// Every field, button and link goes somewhere: a fast sweep of every page and the main windows, for a Standard
// user and the Beta (all features) account. It checks that every button names an action the app has, links are
// real, drop-downs have choices, every box has a name, required boxes complain when empty, and what is typed is saved.
const { test, expect } = require('../helpers');

const VIEWS = [
  'home',
  'messages',
  'live',
  'deliveries',
  'suppliers',
  'leads',
  'contracts',
  'fitting',
  'service',
  'cutting',
  'bars',
  'tags',
  'stock',
  'contacts',
  'staff',
  'holidays',
  'reports',
  'downloads',
  'finance',
  'admin',
  'settings',
];

/** (runs in the page) every problem on screen right now, as short lines */
function auditScreen() {
  const out = [];
  const all = (s) => [...document.querySelectorAll(s)];
  const visible = (e) => e.offsetParent !== null || e.getClientRects().length > 0;
  for (const a of ['data-act', 'data-row', 'data-onchange', 'data-oninput', 'data-onkeydown', 'data-onerror'])
    all('[' + a + ']').forEach((e) => {
      const n = e.getAttribute(a);
      if (typeof window.CRM.ACTIONS[n] != 'function') out.push('button with no action: ' + a + '="' + n + '"');
    });
  all('a[href]').forEach((e) => {
    const h = e.getAttribute('href').trim();
    if (!h || h == '#' || /^javascript:/i.test(h) || /^(tel|mailto|sms):\s*$/i.test(h) || /undefined|null/.test(h))
      out.push('link to nowhere: ' + e.outerHTML.slice(0, 100));
  });
  all('a:not([href])').forEach((e) => {
    if (!e.dataset.act && !e.dataset.row && visible(e))
      out.push('link with no href or action: ' + e.outerHTML.slice(0, 100));
  });
  all('select').forEach((e) => {
    if (!e.options.length) out.push('drop-down with no choices: #' + e.id);
  });
  all('label[for]').forEach((l) => {
    if (!document.getElementById(l.htmlFor)) out.push('label for a missing box: ' + l.htmlFor);
  });
  all('input:not([type=hidden]):not([type=file]),select,textarea').forEach((e) => {
    if (!visible(e)) return;
    const named =
      (e.id && document.querySelector('label[for="' + CSS.escape(e.id) + '"]')) ||
      e.closest('label') ||
      e.getAttribute('aria-label') ||
      e.getAttribute('aria-labelledby') ||
      e.title;
    if (!named) out.push('box with no label: ' + e.tagName.toLowerCase() + '#' + e.id);
  });
  const ids = {};
  all('input[id],select[id],textarea[id]').forEach((e) => (ids[e.id] = (ids[e.id] || 0) + 1));
  for (const [k, n] of Object.entries(ids)) if (n > 1) out.push('two boxes share the id ' + k);
  return [...new Set(out)];
}

/** (runs in the page) each box marked required, left empty on its own, stops the save and says so next to the box */
function requiredSweep(saveSel) {
  const fillerFor = (e) =>
    e.tagName == 'SELECT'
      ? ([...e.options].find((o) => o.value) || {}).value || ''
      : {
          email: 'sample@example.com',
          tel: '07700 900111',
          date: '2026-11-20',
          time: '10:00',
          number: '1',
          url: 'https://example.com',
        }[e.type] || (e.inputMode == 'numeric' ? '1' : 'Sample');
  const bad = [];
  const box = document.querySelector('#mbox');
  const ctrl = (w) => w.querySelector('input:not([type=hidden]):not([type=checkbox]),select,textarea');
  const req = [...box.querySelectorAll('.ff,.rf')].filter(
    (w) => w.querySelector('.rq') && ctrl(w) && !ctrl(w).readOnly && !ctrl(w).disabled && !w.closest('[hidden]')
  );
  const ctrls = req.map(ctrl);
  // (the Contact Book also needs one phone number, asked for under its own heading)
  [...ctrls, ...box.querySelectorAll('#cphs input[type=tel], #cphs input[type=email]')].forEach((e) => {
    if (!String(e.value).trim()) e.value = fillerFor(e);
  });
  for (const e of ctrls) {
    const was = e.value;
    // a drop-down with no empty choice can never be left empty
    if (e.tagName == 'SELECT' && ![...e.options].some((o) => !o.value)) continue;
    e.value = '';
    e.dispatchEvent(new Event('input', { bubbles: true }));
    const mk = box.firstElementChild;
    document.querySelector(saveSel).click();
    const w = e.closest('.ff,.rf');
    // next to the box, or (a box that picks others, like a Stock ID) next to the box it needs first
    const said = (w && w.querySelector('.ferr')) || box.querySelector('.ferr');
    if (!document.querySelector('#modal.open') || box.firstElementChild !== mk) {
      bad.push('saved with a required box empty: #' + e.id);
      break;
    }
    if (!said) bad.push('no message next to the empty required box #' + e.id);
    e.value = was;
    e.dispatchEvent(new Event('input', { bubbles: true }));
  }
  return { checked: ctrls.map((e) => e.id), bad };
}

/** the main windows, opened one after another (ids filled in from the sample data) */
const WINDOWS = (ids) => [
  ['editCall'],
  ['editCall', ids.call],
  ['editContact'],
  ['editDel'],
  ['editDel', ids.del],
  ['editProfile'],
  ['supWin', ids.sup],
  ['editSup'],
  ['editSup', 0],
  ['itemWindow', 'add'],
  ['itemWindow', 'remove'],
  ['itemWindow', 'request'],
  ['itemWindow', 'edit', ids.pid],
  ['itemWindow', 'view', ids.pid],
  ['dashEdit'],
  ['editRatings'],
  ['addQuote'],
  ['numEdit'],
  ['coEditK'],
  ['editStaff'],
  ['cutSettings'],
  ['barSettings'],
];

for (const role of ['staff', 'beta']) {
  test(`${role}: every page has working buttons, real links, filled drop-downs and named boxes`, async ({ app }) => {
    await app.role(role);
    // each page is drawn and checked inside the browser, so the sweep stays quick
    const found = await app.page.evaluate(
      ([views, audit]) => {
        const check = new Function('return (' + audit + ')')();
        const out = {};
        for (const v of views) {
          window.CRM.go(v);
          const p = check();
          if (p.length) out['page ' + v] = p;
        }
        return out;
      },
      [VIEWS, auditScreen.toString()]
    );
    expect(found).toEqual({});
  });

  test(`${role}: every record step and main window has working buttons, real links, filled drop-downs and named boxes`, async ({
    app,
  }) => {
    test.setTimeout(120_000);
    await app.role(role);
    const found = await app.page.evaluate(
      ([audit, wins]) => {
        const C = window.CRM,
          check = new Function('return (' + audit + ')')(),
          out = {};
        const look = (where) => {
          const p = check();
          if (p.length) out[where] = p;
        };
        const close = () => {
          for (let i = 0; i < 4; i++) {
            if (C.recordWin) C.recordWin.dirty = 0;
            C.closeModal();
          }
        };
        const ids = {
          lead: C.state.leads[0].id,
          con: C.state.contracts[0].id,
          pid: C.products()[0].pid,
          call: C.state.calls[0].id,
          del: C.state.deliveries[0].id,
          sup: C.state.suppliers[0].name,
        };
        // every step of a saved lead and contract, and the first step of a new one
        for (const [kind, id] of [
          ['lead', ids.lead],
          ['contract', ids.con],
          ['lead', null],
          ['contract', null],
        ]) {
          C.recOpen(kind, id);
          for (const s of id ? C.RSTEPS[kind] : []) {
            C.recTab(s);
            look(`${kind} ${s} step`);
          }
          if (!id) look('new ' + kind);
          close();
        }
        C.go('home');
        for (const w of new Function('return (' + wins + ')')()(ids)) {
          C[w[0]](...w.slice(1));
          look(w.join(' '));
          close();
        }
        return out;
      },
      [auditScreen.toString(), WINDOWS.toString()]
    );
    expect(found).toEqual({});
  });
}

test('every box marked required says so when it is left empty, in every form', async ({ app }) => {
  test.setTimeout(120_000);
  await app.role('beta');
  const ids = await app.run(() => ({ pid: products()[0].pid, del: state.deliveries[0].id }));
  const forms = [
    [['editContact'], '#saveBtn'],
    [['editDel'], '#saveBtn'],
    [['editDel', ids.del], '#saveBtn'],
    [['editProfile'], '[data-act=saveProfile]'],
    [['editSup'], '[data-act=wzSave]'],
    [['editStaff'], '#saveBtn'],
    [['addQuote'], '#saveBtn'],
    [['itemWindow', 'add'], '[data-act=ieSave]'],
    [['itemWindow', 'remove', ids.pid], '[data-act=ieSave]'],
    [['itemWindow', 'edit', ids.pid], '[data-act=ieSave]'],
  ];
  const report = {};
  for (const [w, save] of forms) {
    await app.call(...w);
    const r = await app.page.evaluate(requiredSweep, save);
    report[w.join(' ')] = r.bad;
    expect(r.checked.length, w.join(' ') + ' has required boxes').toBeGreaterThan(0);
    await app.closeAll();
  }
  for (const kind of ['lead', 'contract']) {
    await app.call('recOpen', kind, null);
    await app.fillRequired();
    const bad = await app.run(() => {
      const out = [];
      for (const f of RECORDS[recordWin.kind].fields(recordWin).filter((x) => x.req)) {
        const e = document.querySelector('#f_' + f.k);
        if (!e) continue;
        const was = e.value;
        e.value = '';
        recSave(false);
        const w = e.closest('.ff,.rf');
        if (!recordWin || !recordWin.isNew) {
          out.push('saved with ' + f.k + ' empty');
          break;
        }
        if (!(w && w.querySelector('.ferr'))) out.push('no message next to the empty ' + f.k);
        e.value = was;
      }
      return out;
    });
    report['new ' + kind] = bad;
    await app.closeAll();
  }
  expect(Object.fromEntries(Object.entries(report).filter(([, v]) => v.length))).toEqual({});
});

test('what is typed into each form is saved and shows again when the form is opened again', async ({ app }) => {
  test.setTimeout(120_000);
  await app.role('beta');
  const page = app.page;
  const val = (sel) => page.locator(sel).inputValue();
  // typed in the page itself: Playwright's own typing waits for the guiding glow to stop moving, which it never does
  const type = (sel, text) =>
    page.evaluate(
      ([s, t]) => {
        const e = document.querySelector(s);
        e.value = t;
        e.dispatchEvent(new Event('input', { bubbles: true }));
        e.dispatchEvent(new Event('change', { bubbles: true }));
      },
      [sel, text]
    );
  const press = (sel) => page.evaluate((s) => document.querySelector(s).click(), sel);
  const ids = await app.run(() => ({
    pid: products()[0].pid,
    del: state.deliveries[0].id,
    lead: state.leads[0].id,
    con: state.contracts[0].id,
    staff: state.staff[0].id,
    supName: state.suppliers[0].name,
    supAt: 0,
  }));

  // a plain form: type into a box, save, open it again
  const plain = async (open, sel, text, save = '#saveBtn') => {
    await app.call(...open);
    await page.evaluate(fillerFill);
    await type(sel, text);
    await press(save);
    await app.closeAll();
    await app.call(...open);
    expect(await val(sel), open.join(' ') + ' ' + sel).toBe(text);
    await app.closeAll();
  };
  await plain(['editSup', ids.supAt], '#f_brands', 'Sample Range', '[data-act=wzSave]');
  await plain(['editDel', ids.del], '#f_ref', 'DN-4242');
  await plain(['editStaff', ids.staff], '#f_role', 'Sample Job Title');
  await plain(['editProfile'], '#p_sig', 'Kind regards, Sample', '[data-act=saveProfile]');
  await plain(['numEdit'], '#f_call', '950');
  await plain(['coEditK'], '#f_bank', 'Sample Trading Ltd');
  await plain(['editRatings'], '#f_tpu', 'https://example.com/reviews');
  await plain(['cutSettings'], '#f_kerf', '4');
  await plain(['itemWindow', 'edit', ids.pid], '#f_notes', 'Keep dry', '[data-act=ieSave]');

  // Remove Stock opened from one product: changing its Stock ID picks the other product (it was ignored)
  const other = await app.run(() => products()[1].pid);
  await app.call('itemWindow', 'remove', ids.pid);
  await type('#f_pid', other);
  expect(await app.run(() => ieKey)).toBe(other);
  await app.closeAll();

  // a service call whose contract is no longer on the system says so, instead of only "Pick the contract"
  const said = await app.run(() => {
    const c = state.calls.find((x) => x.contract && !state.contracts.some((k) => k.id == x.contract));
    if (!c) return 'no such call';
    editCall(c.id);
    wzGo(1);
    return document.querySelector('#toast').textContent;
  });
  expect(said).toContain('is not on the system');
  await app.closeAll();

  // the record windows: a box on a later step, saved and shown again
  for (const [kind, id, step, k, text] of [
    ['lead', ids.lead, 'customer', 'next', 'Ring back Friday'],
    ['contract', ids.con, 'fitting', 'fitNotes', 'Side gate access'],
  ]) {
    await app.call('recOpen', kind, id);
    await app.step(step);
    await type('#f_' + k, text);
    await app.call('recSave', true);
    await app.closeAll();
    await app.call('recOpen', kind, id);
    await app.step(step);
    expect(await val('#f_' + k), kind + ' ' + k).toBe(text);
    await app.closeAll();
  }

  // the Contact Book: a new company, then its notes again
  await app.call('editContact');
  await page.evaluate(fillerFill);
  await type('#c_co', 'Sample Glazing Co');
  await type('#c_pc', 'NR1 1AA');
  await type('#c_notes', 'Trade account');
  await press('#saveBtn');
  await app.closeAll();
  const cid = await app.run(() => state.contacts.find((c) => c.co == 'Sample Glazing Co')?.id);
  expect(cid, 'new contact saved').toBeTruthy();
  await app.call('editContact', cid);
  expect(await val('#c_notes')).toBe('Trade account');
  await app.closeAll();
});

/** (runs in the page) fill every empty required box in the open window */
function fillerFill() {
  const fill = (e) => {
    if (e.tagName == 'SELECT') return ([...e.options].find((o) => o.value) || {}).value || '';
    if (e.type == 'email') return 'sample@example.com';
    if (e.type == 'tel') return '07700 900111';
    if (e.type == 'date') return '2026-11-20';
    if (e.type == 'number') return '1';
    return 'Sample';
  };
  document.querySelectorAll('#cphs input[type=tel]').forEach((e) => (e.value = e.value || '07700 900111'));
  document.querySelectorAll('#cphs input[type=email]').forEach((e) => (e.value = e.value || 'sample@example.com'));
  document.querySelectorAll('#mbox .ff').forEach((w) => {
    const e = w.querySelector('input:not([type=hidden]):not([type=checkbox]),select,textarea');
    if (e && w.querySelector('.rq') && !String(e.value).trim()) {
      e.value = fill(e);
      e.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });
}
