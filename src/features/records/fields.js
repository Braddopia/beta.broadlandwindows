/* features/records/fields: The fields of a lead and a contract, grouped into cards. */
import {
  ASTAT,
  ATYPES,
  BRANCHES,
  CSTAGES,
  CTYPES,
  GLAZ,
  OTYPES,
  PTYPES,
  RESULTS,
  SOURCES,
  STAGES,
  YN,
} from '../../config/constants.js';
import { FITL, OWNERS, RANDOM_SP, staffNames } from '../../domain/people.js';
import { can } from '../../domain/permissions.js';
import { customerChoices } from '../contacts/customer-book.js';
import { fdl, isoWeek } from '../../core/dates.js';

/* ---- customer information: same fields on leads and contracts ---- */
export const CUSTF = [
  /* pick someone already in the Contact Book to fill in the boxes below; a new customer is added to it on saving */
  {
    k: 'contact',
    l: 'Customer',
    t: 'select',
    get o() {
      return customerChoices();
    },
    g: 'Customer',
  },
  {
    k: 'title',
    l: 'Title',
    t: 'select',
    o: ['', 'Mr', 'Mrs', 'Miss', 'Ms', 'Mr & Mrs', 'Dr', 'Company'],
    g: 'Customer',
  },
  { k: 'name', l: 'Customer / contact name', req: 1, g: 'Customer' },
  { k: 'salutation', adv: 1, l: 'Letters start "Dear ..."', g: 'Customer' },
  { k: 'company', adv: 1, l: 'Company (if a business)', g: 'Customer' },
  {
    k: 'prefContact',
    l: 'Best way to contact them',
    t: 'select',
    o: ['', 'Mobile', 'Home phone', 'Work phone', 'Email', 'Post'],
    g: 'Customer',
  },
  /* (v19.18.22, from AdminBase) a short warning shown at the top of their leads and contracts, and a tick for a
     customer who has moved away */
  { k: 'flashNote', l: 'Flash note (shows at the top)', max: 120, g: 'Customer' },
  { k: 'movedAway', l: 'Customer moved away', t: 'tick', g: 'Customer' },
  { k: 'mob1', l: 'Mobile', t: 'tel', max: 30, g: 'Phone Numbers', any: 1 },
  { k: 'mob2', nx: 'mob1', l: 'Mobile 2', t: 'tel', max: 30, g: 'Phone Numbers' },
  { k: 'mob3', nx: 'mob2', l: 'Mobile 3', t: 'tel', max: 30, g: 'Phone Numbers' },
  { k: 'home1', l: 'Home phone', t: 'tel', max: 30, g: 'Phone Numbers', any: 1 },
  { k: 'home2', nx: 'home1', l: 'Home phone 2', t: 'tel', max: 30, g: 'Phone Numbers' },
  { k: 'home3', nx: 'home2', l: 'Home phone 3', t: 'tel', max: 30, g: 'Phone Numbers' },
  { k: 'work', l: 'Work phone', t: 'tel', max: 30, g: 'Phone Numbers', any: 1 },
  { k: 'work2', nx: 'work', l: 'Work phone 2', t: 'tel', max: 30, g: 'Phone Numbers' },
  { k: 'work3', nx: 'work2', l: 'Work phone 3', t: 'tel', max: 30, g: 'Phone Numbers' },
  { k: 'email1', l: 'Email', t: 'email', g: 'Email' },
  { k: 'email2', nx: 'email1', l: 'Email 2', t: 'email', g: 'Email' },
  { k: 'email3', nx: 'email2', l: 'Email 3', t: 'email', g: 'Email' },
  { k: 'addrType', l: 'Address type', t: 'select', o: ['', 'Home', 'Business'], g: 'Home Address' },
  { k: 'homeAddr', l: 'Address line 1', max: 120, g: 'Home Address', req: 1 },
  { k: 'homeAddr2', l: 'Address line 2', max: 120, g: 'Home Address' },
  { k: 'town', l: 'Town / city', max: 60, g: 'Home Address', req: 1 },
  { k: 'county', adv: 1, l: 'County', max: 60, g: 'Home Address' },
  { k: 'homePc', l: 'Postcode', max: 10, g: 'Home Address', req: 1 },
  { k: 'invSame', l: 'Send the invoice to', t: 'select', o: ['Same as home', 'Different'], g: 'Invoice Address' },
  { k: 'invAddr', dep: 'invSame', l: 'Address line 1', max: 120, g: 'Invoice Address' },
  { k: 'invAddr2', dep: 'invSame', l: 'Address line 2', max: 120, g: 'Invoice Address' },
  { k: 'invTown', dep: 'invSame', l: 'Town / city', max: 60, g: 'Invoice Address' },
  { k: 'invCounty', dep: 'invSame', adv: 1, l: 'County', max: 60, g: 'Invoice Address' },
  { k: 'invPc', dep: 'invSame', l: 'Postcode', max: 10, g: 'Invoice Address' },
  { k: 'siteSame', l: 'Where the work is', t: 'select', o: ['Same as home', 'Different'], g: 'Site Address' },
  { k: 'siteAddr', dep: 'siteSame', l: 'Address line 1', max: 120, g: 'Site Address' },
  { k: 'siteAddr2', dep: 'siteSame', l: 'Address line 2', max: 120, g: 'Site Address' },
  { k: 'siteTown', dep: 'siteSame', l: 'Town / city', max: 60, g: 'Site Address' },
  { k: 'siteCounty', dep: 'siteSame', adv: 1, l: 'County', max: 60, g: 'Site Address' },
  { k: 'sitePc', dep: 'siteSame', l: 'Postcode', max: 10, g: 'Site Address' },
  { k: 'siteAccess', l: 'Access / parking notes', max: 200, g: 'Site Address' },
];
export const GDPRF = [
  { k: 'gdprEmail', l: 'Marketing by email', t: 'select', o: YN },
  { k: 'gdprSms', l: 'Marketing by text', t: 'select', o: YN },
  { k: 'gdprPhone', l: 'Marketing by phone', t: 'select', o: YN },
  { k: 'gdprPost', l: 'Marketing by post', t: 'select', o: YN },
  { k: 'gdprDate', l: 'Consent date', t: 'date' },
  { k: 'gdprHow', l: 'How consent was given', max: 100 },
  { k: 'gdprNotes', l: 'Data notes', t: 'area', max: 500 },
];
export const CUSTK = [...CUSTF, ...GDPRF].map((f) => f.k);
export const OPF = [
  ['ref', 'Ref', 5],
  ['room', 'Room / Position', 11],
  ['type', 'Type', 0, OTYPES],
  ['w', 'Width (mm)', 6],
  ['h', 'Height (mm)', 6],
  ['glaz', 'Glass', 0, GLAZ],
  ['low', 'Glass Below 800mm', 0, ['No', 'Yes']],
  ['esc', 'Fire Escape', 0, ['No', 'Yes']],
  ['vents', 'Trickle Vents', 0, ['Yes', 'No']],
  ['col', 'Colour', 8],
  ['notes', 'Notes', 12],
];
/* ======================= LEAD record ======================= */
export const LEADF = (W) => [
  {
    k: 'id',
    l: 'Lead number',
    ro: !can('manage'),
    /* (v19.18.24) admin-only: the lock shows instead of a note in the label */
    lock: !can('manage'),
    max: 5,
    g: 'Lead',
  },
  { k: 'created', l: 'Lead date', t: 'date', g: 'Lead' },
  { k: 'officeRef', adv: 1, l: 'Office reference', g: 'Lead' },
  { k: 'takenBy', adv: 1, l: 'Taken by', t: 'select', o: staffNames(), g: 'Lead' },
  { k: 'branch', l: 'Sales area / branch', t: 'select', o: ['', ...BRANCHES], g: 'Lead' },
  { k: 'owner', l: 'Salesperson', t: 'select', o: [RANDOM_SP, ...OWNERS()], g: 'Lead' },
  { k: 'stage', l: 'Stage', t: 'select', o: STAGES, g: 'Lead' },
  { k: 'prob', adv: 1, l: 'Win chance (%)', t: 'number', max: 100, dp: 0, g: 'Lead' },
  { k: 'source', l: 'Lead source', t: 'select', o: SOURCES, req: 1, g: 'Source And Interest' },
  { k: 'subSource', l: 'Sub source', g: 'Source And Interest' },
  { k: 'subSubSource', adv: 1, l: 'Sub sub source', g: 'Source And Interest' },
  { k: 'productType', l: 'Product type', t: 'select', o: PTYPES, req: 1, g: 'Source And Interest' },
  { k: 'interest1', l: 'Product interest 1', g: 'Source And Interest' },
  { k: 'interest2', adv: 1, l: 'Product interest 2', g: 'Source And Interest' },
  { k: 'product', l: 'Work wanted', t: 'area', max: 300, g: 'Source And Interest' },
  { k: 'value', l: 'Net value (£)', t: 'number', g: 'Source And Interest' },
  { k: 'quoteType', adv: 1, l: 'Quote type', t: 'select', o: ['', 'Email', 'Post', 'In person'], g: 'Result' },
  {
    k: 'payMethod',
    adv: 1,
    l: 'Payment method',
    t: 'select',
    o: ['', 'Cash', 'Bank transfer', 'Card', 'Finance', 'Cheque'],
    g: 'Result',
  },
  { k: 'result', l: 'Result', t: 'select', o: RESULTS, g: 'Result' },
  { k: 'resultDate', adv: 1, l: 'Result date', t: 'date', g: 'Result' },
  { k: 'followup', l: 'Next action date', t: 'date', g: 'Result' },
  { k: 'next', l: 'Next action', g: 'Result' },
  { k: 'showroom', adv: 1, l: 'Showroom visit', t: 'select', o: YN, g: 'Result' },
  { k: 'notified', adv: 1, l: 'Salesperson notified', t: 'select', o: YN, g: 'Result' },
  { k: 'frameInfo', adv: 1, l: 'Frame info', g: 'Result' },
  { k: 'customCat', adv: 1, l: 'Custom category', g: 'Result' },
];
/* built when used, so the list of staff is the current one */
export const APPTF = () => [
  { k: 'apptType', l: 'Visit type', t: 'select', o: ATYPES, g: 'Next Visit' },
  { k: 'apptDate', l: 'Date', t: 'date', g: 'Next Visit' },
  { k: 'apptTime', l: 'Time', t: 'time', g: 'Next Visit' },
  { k: 'apptWith', l: 'With', t: 'select', o: ['', ...staffNames().filter(Boolean)], g: 'Next Visit' },
  { k: 'apptStatus', l: 'Status', t: 'select', o: ASTAT, g: 'Next Visit' },
  { k: 'apptNotes', l: 'Notes for the visit', t: 'area', max: 300, g: 'Next Visit' },
  { k: 'demoDate', l: 'Second visit date', t: 'date', g: 'Next Visit' },
];
/* ======================= CONTRACT record ======================= */
/* The Details tab follows the office's old system (AdminBase, v19.18): rows in its order, with its groups. A field with
   no g sits on its own row; a group (g) folds away under its heading. `t: 'tick'` is a tick box (saved as Yes / No);
   `t: 'calc'` is worked out, not typed (`calc(v)` gives the text); `head` puts a tick box on its group's heading;
   `sum` is what a folded group shows; `half: 'r'` puts a field in the right half (Other Info). */
export const CCOLS = [
  ['', 'No colour'],
  ['#034ea2', 'Blue'],
  ['#12794c', 'Green'],
  ['#c77700', 'Amber'],
  ['#bf3434', 'Red'],
  ['#7a3fb0', 'Purple'],
  ['#0d7f8c', 'Teal'],
  ['#c2407a', 'Pink'],
  ['#6b7380', 'Grey'],
];
export const CDETF = (W) => [
  { k: 'id', l: 'Contract no', ro: 1 },
  { k: 'cdate', l: 'Contract date', t: 'date' },
  {
    k: 'weekRec',
    l: 'Week received',
    t: 'calc',
    calc: (v) => (SAFE_DATE.test(v.cdate || '') ? 'Week ' + isoWeek(v.cdate) + ', ' + v.cdate.slice(0, 4) : ''),
  },
  /* (v19.18.16) always in view: for a builder's work, Office Ref is their project name */
  { k: 'officeRef', l: 'Office ref (project)', max: 80 },
  { k: 'officeRef2', l: 'Office ref 2', max: 80 },
  { k: 'supplyOnly', l: 'Supply only', t: 'tick', g: 'Supply Only', head: 1 },
  { k: 'supplyNote', l: 'Supply only notes', max: 200, g: 'Supply Only' },
  { k: 'contractType', l: 'Contract type', t: 'select', o: CTYPES },
  { k: 'stage', l: 'Stage', t: 'select', o: CSTAGES },
  { k: 'installMgr', l: 'Installation manager', t: 'select', o: staffNames() },
  { k: 'surveyor', l: 'Assigned surveyor', t: 'select', o: staffNames() },
  { k: 'onHold', l: 'On hold', t: 'tick', g: 'On Hold', head: 1 },
  { k: 'holdSince', l: 'On hold since', t: 'date', g: 'On Hold' },
  { k: 'holdWhy', l: 'Why it is on hold', max: 200, g: 'On Hold' },
  { k: 'cancelled', l: 'Cancelled', t: 'tick', g: 'Cancelled', head: 1 },
  { k: 'cancelDate', l: 'Cancelled on', t: 'date', g: 'Cancelled' },
  { k: 'cancelWhy', l: 'Why it was cancelled', max: 200, g: 'Cancelled' },
  { k: 'lead', l: 'Lead number', ro: 1, g: 'Sales Information' },
  { k: 'salesArea', l: 'Sales area', t: 'select', o: ['', ...BRANCHES], g: 'Sales Information' },
  { k: 'salesDir', l: 'Sales director', t: 'select', o: staffNames(), g: 'Sales Information' },
  { k: 'salesMgr', l: 'Sales manager', t: 'select', o: staffNames(), g: 'Sales Information' },
  { k: 'soldBy', l: 'Salesperson', t: 'select', o: [RANDOM_SP, ...OWNERS()], g: 'Sales Information', sum: 1 },
  { k: 'source', l: 'Lead source', t: 'select', o: ['', ...SOURCES], g: 'Sales Information' },
  { k: 'subSource', l: 'Sub source', g: 'Sales Information' },
  { k: 'subSubSource', l: 'Sub sub source', g: 'Sales Information' },
  { k: 'createdBy', l: 'Created by', ro: 1, g: 'Created By', sum: 1 },
  {
    k: 'createdOn',
    l: 'Created on',
    t: 'calc',
    g: 'Created By',
    calc: (v) => fdl(String((v._meta || {}).created || v.cdate || '').slice(0, 10)),
  },
  { k: 'approvals', l: 'Contract approvals' },
  { k: 'ccol', l: 'Contract colour', t: 'select', o: CCOLS },
  { k: 'flash', l: 'Flash note (shows in red)', max: 160 },
  /* right half, Other Info */
  { k: 'product', l: 'Work / products summary', t: 'area', max: 300, half: 'r' },
];
/* Info for FENSA: under the products on the Details tab */
export const FENSAF = () => [
  { k: 'winCount', l: 'Window count', t: 'number', dp: 0 },
  { k: 'doorCount', l: 'Door count', t: 'number', dp: 0 },
  { k: 'conservatory', l: 'Conservatory', t: 'tick' },
  { k: 'roofline', l: 'Roofline', t: 'tick' },
  { k: 'fensaExported', l: 'Exported', t: 'tick' },
  { k: 'fensaNA', l: 'Not required', t: 'tick' },
];
const SAFE_DATE = /^\d{4}-\d{2}-\d{2}$/;
export const CFINF = () => [
  { k: 'value', l: 'Contract value, including VAT (£)', t: 'number', g: 'Money' },
  { k: 'vatRate', l: 'VAT rate (%)', t: 'select', o: ['20', '5', '0'], g: 'Money' },
  { k: 'deposit', l: 'Deposit asked for (£)', t: 'number', g: 'Money' },
  { k: 'depDue', l: 'Deposit due by', t: 'date', g: 'Money' },
  { k: 'balDue', l: 'Balance due by', t: 'date', g: 'Money' },
  { k: 'paid', l: 'Paid so far (£)', t: 'number', g: 'Money', adm: 1 },
  ...(can('money') ? [{ k: 'cost', l: 'Job cost (£)', t: 'number', g: 'Money', adm: 1 }] : []),
  {
    k: 'payMethod',
    l: 'Main payment method',
    t: 'select',
    o: ['', 'Cash', 'Bank transfer', 'Card', 'Finance', 'Cheque'],
    g: 'Money',
  },
  { k: 'finCo', l: 'Finance company', g: 'Finance Plan' },
  { k: 'finRef', l: 'Finance reference', g: 'Finance Plan' },
  {
    k: 'finStatus',
    l: 'Finance status',
    t: 'select',
    o: ['', 'Applied', 'Approved', 'Declined', 'Paid out'],
    g: 'Finance Plan',
  },
  { k: 'invoiced', l: 'Invoiced', t: 'select', o: YN, g: 'Invoice' },
  { k: 'invoiceNo', l: 'Invoice number', g: 'Invoice' },
  { k: 'invoiceDate', l: 'Invoice date', t: 'date', g: 'Invoice' },
];
export const CFITF = () => [
  { k: 'survey', l: 'Survey date', t: 'date', g: 'Dates' },
  { k: 'order', l: 'Order date', t: 'date', g: 'Dates' },
  { k: 'delDate', l: 'Delivery date', t: 'date', g: 'Dates' },
  { k: 'fit', l: 'Fit date', t: 'date', g: 'Dates' },
  { k: 'fitDays', l: 'Fitting days needed', t: 'number', dp: 0, g: 'Dates' },
  { k: 'fitDone', l: 'Fitting completed on', t: 'date', g: 'Dates' },
  ...[1, 2, 3, 4, 5, 6].map((i) => ({
    k: 'fitter' + i,
    l: i == 1 ? 'Fitter 1 (lead fitter)' : 'Fitter ' + i,
    t: 'select',
    o: ['', ...FITL()],
    g: 'Team',
  })),
  { k: 'fitNotes', l: 'Fitting notes', t: 'area', max: 600, g: 'Team' },
  /* (v19.18.22, from AdminBase's Fitting tab) how to find the job, for the fitters */
  { k: 'directions', l: 'Directions', t: 'area', max: 600, g: 'Team' },
  /* (v19.18.16) on site: the signboard, the skip and the customer's sign-off */
  { k: 'signUp', l: 'Signboard up', t: 'tick', g: 'On Site' },
  { k: 'signDown', l: 'Signboard taken down', t: 'tick', g: 'On Site' },
  { k: 'skip', l: 'Skip / waste booked', t: 'tick', g: 'On Site' },
  { k: 'signedOff', l: 'Customer signed off', t: 'tick', g: 'On Site' },
  { k: 'signUpDate', l: 'Signboard put up on', t: 'date', g: 'On Site' },
  { k: 'signDownDate', l: 'Signboard taken down on', t: 'date', g: 'On Site' },
  { k: 'skipNote', l: 'Skip / waste notes', max: 120, g: 'On Site' },
  { k: 'signedOffDate', l: 'Signed off on', t: 'date', g: 'On Site' },
  /* (v19.18.22, from AdminBase's Fitting tab) how the job went and its guarantee */
  { k: 'rightFirst', l: 'Right first time', t: 'tick', g: 'Quality And Guarantee' },
  { k: 'reviewOk', l: 'Review approved', t: 'tick', g: 'Quality And Guarantee' },
  { k: 'guarValid', l: 'Guarantee valid', t: 'tick', g: 'Quality And Guarantee' },
  { k: 'frames', l: 'Number of frames', t: 'number', dp: 0, g: 'Quality And Guarantee' },
  { k: 'guarNo', l: 'Guarantee number', max: 40, g: 'Quality And Guarantee' },
  { k: 'guarDate', l: 'Guarantee date', t: 'date', g: 'Quality And Guarantee' },
  { k: 'ibgRef', l: 'Insurance backed guarantee ref', max: 40, g: 'Quality And Guarantee' },
  { k: 'fensaCert', l: 'FENSA certificate number', max: 40, g: 'Info For FENSA' },
  { k: 'fensaDate', l: 'Notified to FENSA on', t: 'date', g: 'Info For FENSA' },
];
