# Handover

Read this first, then CLAUDE.md and docs/ARCHITECTURE.md. **Starting a new session? Read docs/handover/NEXT-SESSION.md first**: it has the current state, the tasks in order and the traps.

## Working with the owner

- Not a coder: ask questions when unsure, and show screenshots or the built page rather than code.
- Every round: build, `npm run check` and `npm run test:visual` (make baselines first with
  `npm run test:visual:update` on a fresh container, before changing anything), commit, push, wait for both GitHub
  workflows (Tests, and the GitHub Pages deploy) to pass, then send the dist HTML file and a plain-English summary.
- Always publish: the owner's standing instruction is that every finished round goes live. Push the round to
  `main` (GitHub Pages deploys from `main` only), then wait for the Pages deploy to pass.
- Tours stay switched off until go-live (`TOURS_AUTO = false` in `src/features/tour/tour.js`).
- (v19.18.43, the owner's rule; was 4) This file stays short: only the **latest version** is kept below. When adding a
  new version's section, delete the one before it. Everything older is in git history and in `src/whats-new.json`.

## Added in v19.18.63-117 (latest)

- v19.18.117: KL001 is `#f7e2c7` and KL003 `#134462` (the printed colour guide); `reSwatch()` in `start/migrations.js` updates products saved with the old swatches (`OLD_SWATCHES`). A sixth value in `CODES` is the closest RAL (SEN003, 7048M): shown on the card and tip, never in `codeLabel` or as the code's own RAL.
- v19.18.116: `.wz-b:has(.ppl){min-height:0}` so a short supplier People list leaves no gap (the wizard's 12rem minimum).
- v19.18.115: the Contact Board fills its page: `boardPages` tries sizes, columns and shelves and keeps the best (`layout`, sizes in mm in `PAGE`); the panels sit in a fixed area and the footer is pinned.
- v19.18.114: the owner found the People step cluttered: each person is a `<details name="ppl">` line (`lineH`) that opens their labelled boxes, one at a time; `supPplLook` keeps the line in step, `pplOpenBad` opens the person a check is about. Keep it calm: no more boxes on the closed line.
- v19.18.113: Supplier Contact Board. `features/suppliers/supplier-board.js` (picker `supBoard`, A3 print `supBoardRun`, own CSS, no `fitPage`), `supplier-board-step.js` (Edit Supplier step 5, colour and logo), layout rules in `domain/supplier-board.js` (four card columns a page, eight down). Supplier fields `boardName`, `boardSub`, `boardCol`, `boardLogo` (small data URL on the record), `boardPlate`, `hours`, `phone`; each person has `job`, `note`, `board` and Move Up (`supPplUp`). Font inside the app: `src/assets/board-font.txt` (Figtree, OFL). Tests: `tests/e2e/supplier-board.spec.js`, `tests/unit/supplier-board.test.mjs`.
- v19.18.112: the People step has no boxes of its own (`f: []`); `supPeople` puts the old main contact first, and saving copies the first person to `contact`/`role`/`email` (`pplMain`). The People tab shows the first person as Main Contact. `.wz-b .grid:empty` is hidden.
- v19.18.111: the supplier `emails` box is gone from the People step; `supPeople` adds each old email as an Other person (`withEmails`), saving clears `emails`; a person needs a name or an email; the window's `emailsOf` is the main email only.
- v19.18.110: `.ppl-r` input/select styled like the wizard boxes (border #7f8ea6, white / #11161f in dark), wider phone column.
- v19.18.109: supplier people list (`features/suppliers/supplier-people.js`: `supPeople`, `pplEditH`/`pplRead`/`pplCheck`, `supPplAdd`/`supPplDel`, `pplTreeH`; roles in `SUP_TIERS`/`SUP_ROLES` in config/constants.js; stored as `x.people`, rep/repTel/altContact cleared on save). Supplier window People tab. Wizard steps can have `foot(v)` and `read(v)`. Price increase is last on the Account step with `riseInfoH`. Stock take text says An Administrator. Test: `tests/e2e/supplier-people.spec.js`.
- v19.18.108: the typed signature (`.sn`) on printed documents uses an embedded font (`src/assets/signature-font.txt`, Dancing Script, OFL; `SIGN_CSS` in `core/assets.js`). The build accepts woff2 assets, and the CSP's `font-src` allows `data:` (print windows inherit the page's policy).
- v19.18.107: `closeModal()` blurs whatever kept the focus on a full close (also a box inside the closed window) unless it hands the focus back to the keyboard opener; the stacked/parked restore paths return before this.
- v19.18.106: the owner's choice: delDel, delSup, ordImport, ordGo and ordClear are open to every account again (bugDel and recPayGo keep their checks). The item window's figure under the photos is Stock Value for everyone (was Our Cost Each for staff).
- v19.18.105: eight parallel clean-up passes merged. Front end (html`` moves, Title Case, empty states, dead code incl. optimiser saved lists); CSS (unused rules and 692 overridden declarations removed, map z-index under pop-ups, reduced motion runs once, dark print uses light colours); fields-and-links sweep test (`tests/e2e/fields-and-links.spec.js`, `fieldControl` `ariaLabel`, url inputs); security (`core/safe-json.js` parseJson drops __proto__/constructor, CSP lists exact scripts, `NOT_BUTTONS` in main.js keeps setRole/setRoleValue/ssoAccept off buttons, `leaveAdmin`, `ssoRole()` re-checks on reload, `isRole()`, need(money/manage) on recPayGo, delDel, delSup, bugDel, Smart Orders import/clear, backups drop `sec` and restore keeps `auth`, CI actions pinned with read-only tokens); optimisation (store() joins a waiting save, tail check skips re-parse, site index built in idle time, yearCounts once per year, faster SHA-256, 120ms search debounce).
- v19.18.104: Remove/Request/Add on an existing product: picking it (Stock ID or item code) loads its saved photos (`pickPhotos` in item-window.js), replacing the last pick's and clearing when the pick is cleared; upload buttons stay hidden.
- v19.18.103: `phUpOff()` is always true for remove and request. `.sws-pop` has the `nxGlow` rainbow outline. round-191856's phone test now checks the headings scroll (static) on touch.
- v19.18.102: RAL finish is a pop-up (`.sws-pop`, `finPop`/`finShut` in colour-picker.js) under the clicked RAL card; the pills left the tab row; order M, G, S, ST, MST, None. Photo buttons `#iePhUp` hidden by `phUp()` whenever the product already exists, except in edit. Range headings not sticky on `pointer:coarse` (iOS showed card tops above them).
- v19.18.101: Item window in remove mode has no photo buttons (`.prow` left out); an empty `#ieMain` gets `.ie-none`, hidden only on phones. Colour picker: finish pills wrapped in `.sws-fw` with a `.sws-fl` Finish label, own row at ≤700px; `.sws-r` padding-top 0 and `.sws-rh` top 0 so headings sit flush.
- v19.18.100: Count sheets: on screen each `section` is an A4 page; heading row `.r1` (blue logo 9mm left, label right). Update chip `.updc` matches `#rpb` height and bottom. My Details: emergency contacts in `<details id="p_emd">` with `emerSum()` naming who is set; a validation error opens it; admin boxes `.pf4w` under a divider.
- v19.18.99: The owner chose: Price Increase (box in Edit Supplier, button on the supplier window, `supPriceRise`/`supPriceApply`) is open to every account, no longer money-only. Count sheet heading is option B (label, area title, blue logo top right; the navy `.band` is gone).
- v19.18.98: `areaLines` sorts by Stock ID only. Count sheets: In Stock (`#tkS`) offered to every account and ticked by default; footer just counts lines. My Details emergency rows: no Person labels, four equal columns. Three older tests updated for v96 (supplier tests open `supWin` directly; Messages people avatars may be smaller).
- v19.18.97: The install popup (`install-ask.js`) is its own `#instWin` window using the What's New `.updw` styles (no longer `openModal`); Esc or × = Not Now. The `.ia` CSS was removed.
- v19.18.96: Suppliers open straight into Edit Supplier (`supOpen` → `editSup`; `supWin` kept for tests). My Details: First/Last Name, Mobile only, two emergency rows always shown, role names Title Case. New `features/app/install-ask.js` (desktop install popup, `bb_inst_ask` snooze 14 days). Theme follows the device unless picked (`themePick`/`themeStart`, Match Device in Settings). +New menu: Contact before Service Call. Messages people list compact (12 fit). Count sheets sorted by location then item, colour key `COL_KEY`; `colTxt` always B then A. Report audit: `money`/`m0` print -£, `qtyText` = `stockText`, documents use `printBar`, tag preview scales to the window.
- v19.18.95: Inventory table shows Stock Value for every account (column header renamed from Value). Company hours default "Sun Closed (By Appointment)"; `coLoad` rewrites an older saved "Sun closed". Edit Supplier Account step has `rise` (Price Increase %, money only, existing suppliers) applied via `supPriceApply` on save and never stored. Supplier window layout: three mock-ups (A contact sidebar, B dashboard, C one sheet) shown to the owner, waiting for a choice.
- v19.18.94: Settings groups all use two equal columns (`.set` in 05c-refinements.css). Supplier window toolbar has Price Increase (`supPriceRise`/`supPriceApply` in suppliers.js, money only): multiplies `cost` and `listCost` on every stock row of that supplier's products, keeps `x.rises` [{pct, at, lines}] newest first; Account card shows Last Price Increase. Contract prices already quoted are not touched.
- **v19.18.93:** Remove/Request Stock ID box matches the short number (`padId()` in `item-window.js`: "3" is 0003); the
  box keeps what is typed while focused so "10" still works; numeric keypad on phones.
- **v19.18.92:** Phone Warehouse (`vPDA`) heading no longer shows the "x low · x out" count.
- **v19.18.91:** "Complaint Number" renamed "Report Number" (form label, Damaged list column Report No, bell, toast).
- **v19.18.90:** Complaint Numbers are `R-0001`, `R-0002`, ... (`complaintNo()` reads v19.18.89's `1-0001` as `R-0001`).
- **v19.18.89:** Report Damaged Item For Job (`pdaDamage` in `phone-mode.js`) no longer touches stock: the Stock ID box,
  product matching (`dmgSync`, `dmgProduct`) and new-product creation are gone; Product Code is free text. Reports get
  `no` from `nextComplaintNo()` in `damaged.js` (1-0001, read-only box like the Stock ID) and a required `jobName`;
  both show on the Damaged list and the bell. Older reports have no number and show '-'.
- **v19.18.88:** Tours run in reading order: `readingOrder()` in `tour.js` sorts each run of on-screen steps by page
  position (top, then left within 12px); steps with no target or on another page stay put. Tested for every tour, Standard
  and Beta (`tour.spec.js`).
- **v19.18.87:** RAL finish pills moved from the sticky RAL heading into `.sws-t` beside the tabs (hidden unless
  `.sws[data-g=RAL]`), as a hovered card covered them; `swMark` now skips `.sws-fin` pills.
- **v19.18.86:** Colour boxes get a RAL tab (`TABS = [...RANGES, ['RAL','RAL']]` in `colour-picker.js`; `RANGES` itself is
  unchanged): `ralCards()` draws all 213 RAL cards under a sticky heading with finish pills (`finPills()`, `swFin`,
  finish kept on `.sws[data-fin]`); `pickRal` writes `ralShort(n, fin)`. The picker's finish `<select>` became the same
  pills (`#cpFin[data-v]`, `cpFinSet`). A Structured finish shows the fleck on the RAL cards.
- **v19.18.85:** Swatch finishes match the supplier's picker (smartaluform.co.uk): `swatchI()` gives SEN codes and
  `ST` codes `class="tx"` (sparse white fleck) and CWD codes `class="tx-s"` (sandy grain); styles in `05c-refinements.css`.
- **v19.18.84:** Colour boxes: swatch previews 1.6rem to 2.5rem tall (`.sws .sw i` in `05f-inventory.css`); codes ending
  `ST` (KL14ST, KL15ST) get `class="tx"` from `swatchI()` in `colour-picker.js`, a CSS grain (two SVG `feTurbulence`
  layers over the colour) defined in `05c-refinements.css`.
- **v19.18.83:** Install: `sw.js` pre-caches `./` and the manifest on install (an update left the new cache empty, so the
  first offline open after an update failed); the page is fetched with `cache: 'no-cache'`. Manifests gain `id`, `lang`,
  `categories` and four shortcuts (`?open=stock|fitting|deliveries|messages`, read by `openFromLink()` in `router.js`,
  which tidies the address and ignores views the role cannot see). `installHow()` in `desktop-app.js` gives per-browser
  install steps. Admin menu: new Admin group (Admin Console, Finance, Reports, Staff, Holiday Planner) and You group
  (Settings); `NAV_TIP` gives each menu button a tooltip. Settings rewritten with `html```: groups Just For You, Company,
  and for admins Data And Security (PINs, Backup, Restore, Spreadsheet export `csvPick`, Photo Storage, Reviews) and
  Reported Problems; those were removed from Admin Console (its Quick Actions, Reviews and Testing Tools backup too).
  Storage: `indexeddb-source.js` `saveFailed()` reports blocked or full storage (once a minute) unless the localStorage
  copy was written. `ieSave` rejects fractional quantities except for Meters and Bulk. `.xl-body` uses `minmax(0,1fr)`
  so the Holiday Planner chart scrolls inside narrow screens. `api-source.js` is now a working client for the Microsoft
  365 backend: sends only `takeChanges()` output to `POST /changes`, keeps unsent changes in an outbox (first
  `baseVersion` kept), clear 409/401/403 errors, polling `subscribe`; tested with a pretend server
  (`tests/unit/api-source.test.mjs`).
- **v19.18.82:** `stock-search.js` slimmed (117 to 69 lines): colour words come from `PRE`/`CODES`/`RAL_FINISHES`, and
  `stockMatch(r, q, text)` takes the caller's `srchText(r)` instead of listing fields again. Only `colourText`,
  `parseStockQuery` and `stockMatch` are exported. The v19.18.81 e2e tests merged and shortened.
- **v19.18.81:** `domain/stock-search.js` (`parseStockQuery`, `stockMatch`): stock search reads sizes, codes,
  colour words and inside/outside sides (Colour B = inside, A = outside); used by the top search, the page filter
  in `router.js` and the Inventory box. Search rows show B before A. Tours drop steps whose target is missing for
  the account; Inventory, Cutting and Bars tours rewritten. Debug sweep of every Standard-user page and window: no errors.
- **v19.18.80:** `iePickProd` also sets the Sub Area (`location`), now part of `ikey`; otherwise a pick in Add Stock
  kept the Sub Area copied from the code and made a new product.

- **v19.18.79:** `real-stock.json` v5 (37 lines, the 16 Dec afternoon backup).

- **v19.18.78 (the owner's rules):** custom RAL colours are written "RAL 7021M" (`ralTyped`, `ralShort`,
  `RAL_FINISHES` in `config/colours.js`; the name FINISHES is taken by stock-lists): typed in a colour box
  (`colCodeIn`) or picked (`#cpFin`, default M). `colShort` shows a RAL as "RAL 7021M". `CODES` are sorted numerically.
  `ikey` now includes `location` (Sub Area): another Sub Area is its own product. Add matches on it; Remove/Request
  ignore it (the box only mirrors the pick); Batch Add's fallback ignores it.

- **v19.18.77 (the owner's choices):** Inventory columns read Colour B (in) then Colour A (out), as the item window.
  Sub Area went back to a `select` with `create: 'stockLoc'` (searchable like Location), listing `subAreas(own)`, in the
  item window, Set Sub Area and Report Damaged; `subAreaPut` still fixes the spelling on save. Colour cards
  `max-height:22rem`. `netCost` placeholder "Auto". `real-stock.json` v4 (21 lines, 16 Dec backup).

- **v19.18.76:** `tr.sel td.ac` takes `--blue-bg` (a `09-consistency.css` rule kept the buttons cell transparent).

- **v19.18.75 (the owner's request):** no Sub Area drop-downs. `features/stock/sub-areas.js`: `subAreas()` (Stock
  Lists + used ones), `subAreaPut(typed)` (existing spelling, any capitals, or adds to `state.stockLists.locs`), and
  the `subAreas` combo (plugged in from main.js). Used by the item window (`f_location`), `invSetF('location')` and the
  phone's Report Damaged. The Sort & Filter Sub Area select stays (a filter). The old `stockLoc` creator is unused by
  these boxes now.

- **v19.18.74:** `invSearch` keeps a trailing space (SAFE.text trimmed it and the redraw lost it, so multi-word
  Inventory searches were impossible). One product left by the Inventory search gets `xsel`. The picked search result
  (`.sri.on` with `.sri-p`) has the same masked RGB ring; the old `.sri-x` border is off for products; the exact
  product is not repeated under Inventory; `.sri-len` is centred.

- **v19.18.73:** search results put the colour chips inside the first line (`.sri-cs` inside `<b>`). The result marked
  in the search list (`srchMark`) sets `body.dataset.xpid` and class `xsel` on `#main tr[data-pid]` (Inventory rows now
  carry `data-pid`); closing the list clears it. Exact/selected rows: one smooth ring (`td:first-child::after`, absolute in the
  `position:relative` row, masked gradient like the search bar), soft tint; `.xtag` and `.srg.xm` are plain blue text
  (the owner dislikes RGB text and the hard left bar).

- **v19.18.72 (the owner's iPhone recording):** every RGB edge holds still as solid colour (`10-performance.css`, end):
  `tr.xhit` lines at `100% 2px` with no animation (the 200% sliding gradient left gaps that strobed), the search bar
  ring, `.sri-x`, `.srg.xm` and `.xtag`. `round-191871` checks Inventory makes no changes and runs no animations for
  3s with an Exact Match showing. The owner dislikes moving RGB: keep RGB still unless asked.

- **v19.18.71 (the owner is finishing Standard mode; stay on the staff account until they say otherwise):** Inventory
  KPIs show Stock Value for everyone, and Out Of Stock only for `can('money')`. Colour A/B headers and cells have
  "Typically Outside/Inside" titles (`thS` takes an optional tip). Inventory search results use `prodHtml()` in
  `search.js` (length chip, A/B colour chips with swatches, stock, `whereOf`, Stock ID; up to 8). The search bar's RGB
  runs at one 6s speed and keeps running while `#sres` is open (`10-performance.css`).

- **v19.18.70 (the owner's requests):** cost boxes show in View/Edit for everyone (`ro` unless `can('money')`; ieSave
  ignores them for staff); `listOf`/`discOf` work the regular cost back when it was never saved. **Full-bar pricing**
  (`domain/bar-price.js`, unit-tested): aluminium in Meters (M) has `fullLen` (box "Full Bar Length (M)", default the
  code's longest length); our cost = regular × length/fullLen × (1 − discount). Start-up `barShareCosts()` cut shorter
  lengths that carried the full bar's cost (ETC452 3M/4M/5M/5.5M) once and stamps `fullLen`. Inventory has Colour A /
  Colour B columns via `colShort()` and the header "Our Cost". `openModal` now focuses the first *visible* box (it
  aimed at the hidden file input) but never steals focus from an open picker; auto-focus opens no combo list
  (`data-qf`), a click on the focused box does. Paint charge defaults to Yes when A and B differ (`paintWire`).
  Testing Tools has Download/Restore Backup. `real-stock.json` v3 (12 lines, from the 15 Dec backup).

- **v19.18.69 (the owner's reports):** Add Stock did not save `listCost` on a new product (only `cost`), so `codeFill`
  used our cost as the regular cost and the discount came off twice. The add record now keeps `listCost`; `codeFill`
  works it back (`cost / (1 - discount)`) for products saved without it, and locks the discount it set (`dataset.t`).
  `CODE_FILL` also has `area` and `location`. The flicker behind open windows was `srchHint` changing `#q`'s
  placeholder every 3.5s under the window's backdrop blur: it now skips while `#modal.open`.

- **v19.18.67 (the owner's rule):** on screen, a product's `area` is its **Location** (where stock take counts it) and
  its `location` is its **Sub Area** (R13). The data keeps the old field names. `whereOf(r)` in `domain/stock.js`
  gives "Red Container > R13"; Products shows Location and Sub Area as two columns (v19.18.68, the owner's choice). Stock Lists' "Locations" tab is
  "Sub Areas". The Excel stock sheets (export/import) keep their old column names so older files still import.

- **v19.18.66 — the owner's real stock is built in** (`src/data/real-stock.json` v2, from their backup of 15 Dec 2026:
  7 stock lines, 1 supplier). `pickStock` now also drops email addresses that are not shared mailboxes (orders@,
  sales@...). `mergeStock` on a device with `noSampleStock` (the owner's desktop) keeps anything saved there after the
  backup (newer `_meta.updatedAt`). `realStock()` is skipped in the production build and when localStorage
  `bb_sample_stock` is '1' (set by `tests/helpers.js`, so the tests keep the sample stock). To update: the owner sends a
  new backup, run `node scripts/import-stock.mjs <file>`, check the JSON for personal details, release. Never commit
  the backup itself.
- **v19.18.66 Add Stock rule:** no matches listed at the top. A code already in Inventory fills `CODE_FILL` (desc,
  notes, unit, group, material, supplier) plus regular cost and discount (`codeFill`, from the product saved last).
  Colour boxes filter their cards as you type (`swFilter` in `colour-picker.js`); cards show `codeName` ("(BL) KL008").

- **v19.18.65 (the owner's rule):** Add Stock no longer auto-picks a product by its code. A code already in Inventory
  fills only description and notes (`CODE_FILL`); the products with it are listed at the top to pick. Boxes filled
  from a matched product are emptied again (`unfill`) once it no longer matches. Add no longer asks "Make a new
  product line?". Saving in Edit redraws the product window underneath (notes showed stale). Test: `round-191865`.

- **v19.18.64 (the owner's request):** Add Stock shows every box Edit does. `IE_HIDE.add` is gone; ordering, QC and
  notes were already saved by `ieSave` for add. Test: `tests/e2e/round-191864.spec.js`.

- **Same code, different product (the owner's report):**
  - `pickC()` (colour picker) now sends a `colour-picked` event, and Add Stock's matching (`sync` in `itemWindow`)
    listens for it.
  - Before this, a colour picked in the colour window was never heard. The window kept the found product's Stock ID,
    and saving added stock to that product.
  - New `ieNewSame()`: a **New Product With This Code** button beside "found, adding to it". It clears the length,
    colours and area, gives a new Stock ID, and sets `ieNewOk`, so the "Make a new product line?" box is skipped.
- **Supplier Delivery Days:** new box type `t: 'days'` in `fieldControl()`. It shows Mon to Sun buttons (`dayToggle()`
  in `form.js`) and is saved as "Mon, Thu, Sat". `daysText()` reads the old choices ("Any weekday", "Tue and Thu",
  ...).
- Tests: `tests/e2e/round-191863.spec.js`.

## Added in v19.18.62

- **Product window (the owner's requests):**
  - The item code and description are put into capitals as they are typed, in Add and Edit, and saved in capitals.
    This uses `capsAsTyped()` / `keepCursor()` in `core/dom.js`, which `tags.js` now uses too.
  - For a product in Meters (M), the Quantity box shows no suffix, because the quantity is a count of bars. The
    Length box keeps its M.
  - The "Cut from full bars?" box (`isBar`) is gone. `ieSave` sets `o.isBar` itself: Aluminium + Meters (M) + a
    length means the product is in the Cutting Optimiser with its own length as the bar length (4M gives 4000mm).
- **Suppliers:**
  - A supplier made from the Inventory window has no Contact Book card. Editing it used to stop at step 1 ("not in
    the contact book", with the name box locked). Now step 1 lets it through, and `contactFromSup()` makes the card.
  - A new supplier is pre-filled from its contact (`fromContact()`: what they supply, address, website, account).
  - The wizard has a new `free` option: every step tab can be clicked and Save Now shows. The supplier form uses it.
- Tests: `tests/e2e/round-191862.spec.js`.

## Added in v19.18.60-61

- **Real stock built into the app until the online database (the owner's request, 15 Dec 2026).**
  - The owner clears the sample data with Admin Console, Testing Tools, **Clear Sample Stock & Suppliers**
    (`clearSampleStock()` in `admin.js`). It sets `state.noSampleStock`, so `migrate()` never adds the sample
    suppliers again.
  - The owner types the real stock in on their desktop and sends a backup from Admin Console.
  - Run `node scripts/import-stock.mjs <backup.json>`. It writes `src/data/real-stock.json` with
    `pickStock()` (`src/domain/real-stock.js`) and raises `ver` by one. Then release as usual.
  - `realStock()` (last migration before `itemUids()`) replaces each device's stock and suppliers once per `ver`.
    It keeps the device's own supplier phone numbers, addresses and contact names, and sets the sample-fix flags so
    those fixes never touch real stock.
  - **The owner's rule: the site and repo are public.** Costs stay in. Phone numbers, addresses and contact people's
    names are left out, staff names become "Office", and photos stay on the device. Never commit the backup file
    itself, only `real-stock.json`. Check it before committing.
  - Every new copy replaces each device's stock, so stock changes made on a phone in between are lost. Tell the owner
    each time.
  - Tests: `tests/unit/real-stock.test.mjs`, `tests/e2e/round-191860.spec.js`.
- **v19.18.61:** Suppliers with none shows a full-width empty card (`.sup-none`), like Inventory with no stock.
- **v19.18.59:** Job Stock Tags type the job name and colours in capitals, the job number takes digits only (the
  `digits` option in `fieldControl()`), and the Same As tick is skipped by Tab.
- **Production backend (v19.18.58):** phase 1 (client groundwork) is done. Read `docs/production-backend-plan.md` and
  `docs/adr/0006-azure-backend-and-change-tracking.md` first. Two rules from it:
  - in the save's `merged()` step, keep `takeChanges` and `noteSeen` together with no await between them;
  - lists change only through `data/repository.js`.
  - Next is phase 2, the owner's Azure setup: give them a checklist. Keys go in GitHub Secrets or Azure, never chat.
- **Still true from v19.18.56:** the owner confirmed the iPhone top and bottom of the screen are right. Do not change
  them without being asked.


## Questions to ask the owner later (they asked: "remember and ask me at a later date")
- (v19.18.50) Is the product window flicker gone on the iPhone and Mac app? If not, which part moves (whole window,
  the boxes, or the colours)?
- (v19.18.44, now planned as Entra app roles in phase 5) Microsoft 365: should account types come from Entra (Azure
  AD) roles such as "CRM Administrators" and "CRM Staff", instead of the Approved People list in Admin Console?
- (v19.18.58) Production: which web address should the live CRM use (for example crm.broadlandwindows.co.uk), and who
  needs which account type on day one?
- Contract Reports still marked "Coming Soon": which contract printouts do they use in AdminBase (job sheet, fitting sheet, invoice…)?
- Should AdminBase's other finance columns be added: Week / Month / Year No, Report Date, S/L Acc Ref, Cust Ref, Excl From Inv & Reps, Exported, Clear?
- Should a customer's contacts also go into the Contact Book?
- Still open from earlier rounds: side-menu highlight while a record is open; admin pages; go-live items (TOURS_AUTO, review secrets, PINs, welcome tour); Units On Shelf card and "Other length" option.
- Known small issues to raise: search with a shared code (or once offcuts exist) opens the first / newest match; money below zero shows "£-67.26"; Movements on a phone hides the Item column; Book Into Stock with too few bars records more than it takes; the Alerts tile only counts sample data.
