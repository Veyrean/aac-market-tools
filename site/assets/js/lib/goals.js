// Goals: the player's own plan (gear to finish, land to buy, …), kept in their setup.
// Pure helpers: validation, turning a pasted list into groups, a guess at the matching tool, totals.

export const MAX_GROUPS = 20;
export const MAX_ITEMS = 60;

/** Tools a goal can point to: key → [hash link, label]. */
export const GOAL_LINKS = {
  regrade: ['#/regrade', 'Regrade Lab'],
  costume: ['#/costume', 'Costumes'],
  crafting: ['#/crafting/plan', 'Crafting plan'],
  land: ['#/setup/land', 'My land'],
  packs: ['#/packs', 'Trade Packs'],
  market: ['#/market', 'Market'],
};

const clean = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');
const okId = (v, newId) => (typeof v === 'string' && /^[a-z0-9]{1,24}$/.test(v) ? v : newId());

/** Validate stored goals: [{id, name, items: [{id, text, done, cost (gold) | null, link | null}]}]. */
export function sanitizeGoals(raw, newId) {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, MAX_GROUPS).filter((g) => g && typeof g === 'object').map((g) => ({
    id: okId(g.id, newId),
    name: clean(g.name, 80),
    items: (Array.isArray(g.items) ? g.items : []).slice(0, MAX_ITEMS).filter((x) => x && typeof x === 'object').map((x) => ({
      id: okId(x.id, newId),
      text: clean(x.text, 200),
      done: x.done === true,
      cost: Number.isFinite(x.cost) && x.cost >= 0 && x.cost <= 1e8 ? x.cost : null,
      link: Object.hasOwn(GOAL_LINKS, x.link) ? x.link : null,
    })),
  }));
}

// first match wins: costume before gear ("Finish Costume" is not regrading gear), gear before crafting
// ("cloak, lunagems and accessories" is about gear)
const GUESSES = [
  ['costume', /\b(costumes?|undergarments?|underwear|synthium)\b/i],
  ['land', /\b(land|farm|farmhouse|treehouse|gazebo|pavilion|plot|house|mansion|larders?|\d{2}\s*x\s*\d{2})\b/i],
  ['regrade', /\b(gear|armou?r|shield|weapon|regrade|cloak|accessor(y|ies)|rings?|earrings?|necklace|T\d|epic|divine|celestial|mythic)\b/i],
  ['crafting', /\b(lunagems?|lunarites?|craft\w*)\b/i],
  ['packs', /\b(trade ?packs?|packs?|cargo)\b/i],
];
/** The tool that most likely helps with a goal, from its words (null when nothing fits). */
export function guessLink(text) {
  for (const [key, re] of GUESSES) if (re.test(text)) return key;
  return null;
}

const BULLET = /^\s*(?:[-*•+]|\d{1,3}[.)])\s+(.*)$/;
/**
 * Turn pasted notes into groups: bulleted lines ("- ", "* ", "• ", "1. ") are goals,
 * other lines are group headings ("# " and a trailing ":" are dropped). Goals before any heading go to "Goals".
 */
export function parseGoalList(text, newId) {
  const groups = [];
  let cur = null;
  for (const line of String(text || '').split(/\r?\n/).slice(0, 2000)) {
    if (!line.trim()) continue;
    const m = line.match(BULLET);
    if (m) {
      const t = clean(m[1], 200);
      if (!t) continue;
      if (!cur) { cur = { id: newId(), name: 'Goals', items: [] }; groups.push(cur); }
      if (cur.items.length < MAX_ITEMS) cur.items.push({ id: newId(), text: t, done: false, cost: null, link: guessLink(t) });
    } else {
      const name = clean(line.replace(/^\s*#+\s*/, '').replace(/:\s*$/, ''), 80);
      if (!name) continue;
      cur = { id: newId(), name, items: [] };
      groups.push(cur);
    }
  }
  return groups.filter((g) => g.items.length || g.name).slice(0, MAX_GROUPS);
}

/** Totals over all groups: open / done counts, gold for the open goals with a cost, open goals without one. */
export function goalSummary(goals) {
  let open = 0, done = 0, openCost = 0, unpriced = 0;
  for (const g of goals) for (const x of g.items) {
    if (x.done) { done++; continue; }
    open++;
    if (x.cost == null) unpriced++; else openCost += x.cost;
  }
  return { open, done, openCost, unpriced };
}
