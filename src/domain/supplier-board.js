/* domain/supplier-board: (v19.18.113, the owner's request) what goes where on the printed Supplier Contact Board: the
   cards of each supplier, how wide its panel is, which A3 page it is on, and colours that stay readable. */

/** what a person's row on Edit Supplier, People does on the board. The first person shown is always Contact First. */
export const BOARD_SHOW = ['Show', 'Contact Second', 'Leave Off'];
/** an A3 page holds four columns of cards, eight cards down (the owner's poster) */
export const BOARD_COLS = 4;
const ROWS = 8,
  MIN_ROWS = 4;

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

/** the panels shared out over A3 pages: [{ rows, panels: [{ ...panel, cols, across }] }], cols the panel's width and
    across its cards side by side (fewer when there are not enough cards to fill the width). Each supplier goes on the first page
    with room; spare width goes to the panels with the most cards down, and every card on a page is the same height. */
export function boardPages(panels) {
  const pages = [];
  panels.forEach((p) => {
    const cols = Math.min(BOARD_COLS, Math.max(1, Math.ceil(p.cards.length / ROWS))),
      used = (g) => g.reduce((a, q) => a + q.cols, 0),
      g = pages.find((q) => used(q) + cols <= BOARD_COLS);
    if (g) g.push({ ...p, cols });
    else pages.push([{ ...p, cols }]);
  });
  const deep = (p) => Math.ceil(p.cards.length / p.cols);
  return pages.map((g) => {
    let spare = BOARD_COLS - g.reduce((a, q) => a + q.cols, 0);
    /* equal panels when they fit evenly (two suppliers, or one); else the fullest gets the room */
    while (spare-- > 0) {
      const w = [...g].sort((a, b) => deep(b) - deep(a) || a.cols - b.cols)[0];
      w.cols++;
    }
    g.forEach((p) => (p.across = Math.min(p.cols, Math.max(1, Math.ceil(p.cards.length / MIN_ROWS)))));
    return { rows: Math.max(MIN_ROWS, ...g.map((p) => Math.ceil(p.cards.length / p.across))), panels: g };
  });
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
