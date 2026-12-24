/* domain/supplier-board: (v19.18.113, the owner's request) what goes where on the printed Supplier Contact Board: the
   cards of each supplier, how wide its panel is, which A3 page it is on, and colours that stay readable. */

/** what a person's row on Edit Supplier, People does on the board. The first person shown is always Contact First. */
export const BOARD_SHOW = ['Show', 'Contact Second', 'Leave Off'];
/** a supplier's panel. people: the supplier's people in order; phone: the main number; colour: used when none is set */
export function boardPanel(x, people, phone, colour) {
  const L = people.filter((p) => p.board != 'Leave Off' && (p.name || p.email)),
    job = (p) => p.job || (p.role == 'Other' ? '' : p.role) || '',
    [first, ...rest] = L,
    /* the second contact comes straight after the first */
    cards = [...rest.filter((p) => p.board == 'Contact Second'), ...rest.filter((p) => p.board != 'Contact Second')];
  return {
    name: x.boardName || x.name || '',
    sub: x.boardSub || x.cat || '',
    colour: /^#[0-9a-f]{6}$/i.test(x.boardCol || '') ? x.boardCol : colour,
    logo: x.boardLogo || '',
    plate: x.boardPlate != 'No Box',
    hours: x.hours || '',
    phone: phone || '',
    first: first ? { ...first, job: job(first) } : null,
    cards: cards.map((p) => ({ ...p, job: job(p), second: p.board == 'Contact Second' })),
  };
}

/* ---- sharing out (v19.18.115, the owner's report: boards spaced badly) ----
   Sizes are mm on the A3 page at normal size: the room for panels, the narrowest column, the gap, a panel's header, the
   padding round its cards, and the least and most a card's height may be. */
const PAGE = { w: 400, h: 243, col: 94, gap: 5, cap: 21.5, pad: 6, card: 19.5, cardMax: 36, cardGap: 1.7 };
/* the largest a board is enlarged, and the smallest when one supplier alone is too long for a page */
const BIG = 1.4,
  SMALL = 0.6;

/** how tall a panel's Contact First block is, by the lines in it */
function firstH(p, wide) {
  const f = p.first || {},
    own = f.tel && p.phone && f.tel != p.phone,
    hours = p.hours ? p.hours.split('\n').length * 5.7 + 0.8 : 0,
    main = 16 + (f.tel || p.phone ? 11 : 0) + (f.name && f.email ? 6 : 0),
    more = wide ? (own ? 16 : 0) + (hours ? hours + 5.7 : 0) : (own ? 6.5 : 0) + hours;
  return 5 + (wide ? Math.max(main, more) : main + more);
}
/** one way of laying suppliers out: `cols` columns across, at most `deep` cards down, a new shelf when one is full */
function shelve(group, cols, deep) {
  const shelves = [];
  let left = 0;
  for (const p of group) {
    const n = p.cards.length,
      c = Math.max(1, Math.ceil(n / deep));
    if (c > cols) return null;
    if (c > left) {
      shelves.push([]);
      left = cols;
    }
    shelves[shelves.length - 1].push({ ...p, cols: c });
    left -= c;
  }
  return shelves.map((g) => {
    const down = (p) => Math.ceil(p.cards.length / p.cols);
    /* spare columns go to the panel with the most cards down, then to the narrowest */
    for (let spare = cols - g.reduce((t, p) => t + p.cols, 0); spare > 0; spare--)
      [...g].sort((x, y) => down(y) - down(x) || x.cols - y.cols)[0].cols++;
    g.forEach((p) => (p.across = Math.max(1, Math.min(p.cols, p.cards.length))));
    return {
      rows: Math.max(...g.map((p) => Math.ceil(p.cards.length / p.across))),
      head: PAGE.cap + Math.max(...g.map((p) => firstH(p, p.cols > 1))),
      panels: g,
    };
  });
}
/** the best layout of these suppliers on one page: the biggest that fits, with the least left empty; null if none does */
function layout(group, least = 1) {
  let best = null;
  const most = Math.max(1, ...group.map((p) => p.cards.length));
  for (let z = BIG; z > least - 0.01; z -= 0.05) {
    const room = PAGE.h / z,
      widest = Math.floor((PAGE.w / z + PAGE.gap) / (PAGE.col + PAGE.gap));
    for (let cols = 1; cols <= widest; cols++)
      for (let deep = 1; deep <= Math.min(most, 14); deep++) {
        const shelves = shelve(group, cols, deep);
        if (!shelves) continue;
        const rows = shelves.reduce((t, g) => t + g.rows, 0),
          fixed = shelves.reduce(
            (t, g) => t + g.head + (g.rows ? PAGE.pad + (g.rows - 1) * PAGE.cardGap : 0),
            (shelves.length - 1) * PAGE.gap
          ),
          card = rows ? (room - fixed) / rows : 0;
        if (fixed + rows * PAGE.card > room) continue;
        /* empty card places inside the panels, and page left over once the cards are as tall as they may be */
        const places = shelves.reduce((t, g) => t + g.panels.reduce((u, p) => u + p.across * g.rows, 0), 0),
          cards = group.reduce((t, p) => t + p.cards.length, 0),
          empty = places ? 1 - cards / places : 0,
          over = Math.max(0, room - fixed - rows * PAGE.cardMax) / room,
          score = z - 0.6 * empty - 0.4 * over;
        if (!best || score > best.score + 1e-6)
          best = {
            score,
            zoom: +z.toFixed(2),
            cols,
            card: Math.min(card, PAGE.cardMax),
            fill: card <= PAGE.cardMax,
            shelves,
          };
      }
  }
  return best;
}
/** the panels shared out over A3 pages, in the order given: [{ zoom, card, fill, shelves: [{ rows, panels: [{ ...panel,
    cols, across }] }] }]. zoom: how much the page is enlarged; card: the least height of a card; fill: the cards grow
    to the foot of the page; cols: a panel's share of the width; across: its cards side by side. Every card on a page is
    the same height, and suppliers are spread evenly when they need more than one page. */
export function boardPages(panels) {
  const pages = [];
  let at = 0;
  while (at < panels.length) {
    let n = 1;
    while (at + n < panels.length && layout(panels.slice(at, at + n + 1))) n++;
    pages.push(panels.slice(at, at + n));
    at += n;
  }
  const each = Math.ceil(panels.length / (pages.length || 1)),
    even = pages.map((_, i) => panels.slice(i * each, (i + 1) * each)).filter((g) => g.length),
    done = even.map((g) => layout(g));
  return done.every(Boolean) ? done : pages.map((g) => layout(g) || layout(g, SMALL));
}

/* ---- colours ---- */
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)),
  hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join(''),
  mix = (a, b, t) => hex(rgb(a).map((v, i) => v + (rgb(b)[i] - v) * t)),
  lum = (h) => {
    const [r, g, b] = rgb(h).map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
/** how well two colours read on each other: 1 (not at all) to 21 */
export const contrast = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
/** a brand colour's set: the header's words, the pale tint behind Contact First, and a shade dark enough for small words on it */
export function boardColours(c) {
  const tint = mix(c, '#ffffff', 0.9);
  let dark = c;
  for (let t = 0.1; contrast(dark, tint) < 4.5 && t <= 1; t += 0.1) dark = mix(c, '#000000', t);
  return { ink: contrast('#ffffff', c) >= 3 ? '#ffffff' : '#012b59', tint, dark };
}
