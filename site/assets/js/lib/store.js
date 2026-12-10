// Per-browser settings. Everything stays in localStorage on the visitor's device.
// Reads and writes are wrapped so the app still works when storage is blocked.

const KEY = 'aacmt.settings.v1';
// crafting vocation names accepted from storage (same list as My Setup)
const VOCATION_NAMES = ['Alchemy', 'Cooking', 'Handicrafts', 'Machining', 'Metalwork', 'Printing', 'Masonry', 'Tailoring', 'Leatherwork',
  'Weaponry', 'Carpentry', 'Construction', 'Commerce', 'Artistry', 'Husbandry', 'Farming', 'Fishing', 'Logging', 'Gathering', 'Mining', 'Larceny', 'Exploration', 'Taming'];
const listeners = new Set();

export const DEFAULTS = Object.freeze({
  patron: true,              // Patron halves the AH trade fee (10% → 5%)
  priceBasis: 'latest',      // 'latest' | 'avg7' | 'avg30'
  laborSilver: 0,            // gold value of one labor point, in silver
  overrides: {},             // itemId → copper, user's own prices (beat market data)
  watchlist: [],             // [{id, name, buyBelow, sellAbove, added}]
  costume: {
    kind: 'costume',         // 'costume' | 'undergarment'
    from: 0,                 // current grade index (0 = Basic)
    to: 9,                   // target grade index (9 = Legendary)
    stats: { costume: [], undergarment: [] }, // wanted stats (max 5 each)
    newPrice: { costume: null, undergarment: null }, // gold for a fresh item at Basic (to compare starting over with rerolling)
    bound: { use: false, tokenGold: 0 }, // bound synthium stones: Activity Tokens and the cheaper bound upgrade recipes
  },
  crafting: {
    choice: {},              // itemId → 'buy' | 'craft' (missing = cheapest)
    recipe: {},              // itemId → recipe id, for items with several recipes
    vocation: {},            // recipe id → crafting vocation (overrides the suggestion)
    minVolume: 5,            // Opportunities: minimum sold per day
    plan: [],                // craft plan: [{id, qty}]
    showNoSale: false,       // What to craft: also list items without a sale price (gear, not traded)
    minBuyCrafts: 1,         // buy a material only when the AH sells this many crafts' worth a day (0 = always)
    level: { vocation: '', target: 10000, sell: true, points: 'spent', minSupply: 1, others: false }, // Level up tab: vocation to level, points to gain
  },
  packs: {
    defaultDemand: 130,      // demand % used for every route that has no own %
    favRoutes: {},           // 'From→To' → own demand % (70–130) for starred routes
    advantage: 0,            // commerce proficiency labor reduction %
    gildaStarGold: null,     // null = 4 × Gilda Dust price
    lordsPenceGold: null,
    vehicleId: null,         // My Setup vehicle used on the Routes view (null = on foot)
    excludeSea: false,
    excludeLarder: false,
    faction: 'all',          // 'all' | 'Nuia' | 'Haranya': only packs made on this continent
    deliver: { home: true, cross: true, auroria: true }, // which turn-ins to show, seen from the pack's continent
    larderTheftPct: 0,       // share of larder packs stolen while aging in a public spot
  },
  regrade: {
    emblemExtraGold: 0,
    last: null,
  },
});

function clone(v) { return JSON.parse(JSON.stringify(v)); }

function sanitize(raw) {
  const s = clone(DEFAULTS);
  if (!raw || typeof raw !== 'object') return s;
  if (typeof raw.patron === 'boolean') s.patron = raw.patron;
  if (['latest', 'avg7', 'avg30'].includes(raw.priceBasis)) s.priceBasis = raw.priceBasis;
  if (Number.isFinite(raw.laborSilver) && raw.laborSilver >= 0 && raw.laborSilver < 1e6) s.laborSilver = raw.laborSilver;
  if (raw.overrides && typeof raw.overrides === 'object') {
    for (const [id, c] of Object.entries(raw.overrides)) {
      if (/^\d{1,10}$/.test(id) && Number.isFinite(c) && c >= 0 && c < 1e13) s.overrides[id] = Math.round(c);
    }
  }
  if (Array.isArray(raw.watchlist)) {
    s.watchlist = raw.watchlist.slice(0, 500).filter((w) => w && Number.isInteger(w.id)).map((w) => ({
      id: w.id,
      name: typeof w.name === 'string' ? w.name.slice(0, 120) : `Item ${w.id}`,
      buyBelow: Number.isFinite(w.buyBelow) && w.buyBelow > 0 ? Math.round(w.buyBelow) : null,
      sellAbove: Number.isFinite(w.sellAbove) && w.sellAbove > 0 ? Math.round(w.sellAbove) : null,
      added: typeof w.added === 'string' ? w.added.slice(0, 40) : null,
    }));
  }
  if (raw.costume && typeof raw.costume === 'object') {
    const c = raw.costume;
    if (c.kind === 'costume' || c.kind === 'undergarment') s.costume.kind = c.kind;
    for (const k of ['from', 'to']) if (Number.isInteger(c[k]) && c[k] >= 0 && c[k] <= 11) s.costume[k] = c[k];
    if (c.bound && typeof c.bound === 'object') {
      if (typeof c.bound.use === 'boolean') s.costume.bound.use = c.bound.use;
      if (Number.isFinite(c.bound.tokenGold) && c.bound.tokenGold >= 0 && c.bound.tokenGold < 1e5) s.costume.bound.tokenGold = c.bound.tokenGold;
    }
    if (c.newPrice && typeof c.newPrice === 'object') {
      for (const k of ['costume', 'undergarment']) {
        const v = c.newPrice[k];
        if (v === null || (Number.isFinite(v) && v >= 0 && v < 1e7)) s.costume.newPrice[k] = v;
      }
    }
    for (const k of ['costume', 'undergarment']) {
      const list = c.stats?.[k];
      if (Array.isArray(list)) s.costume.stats[k] = list.filter((n) => typeof n === 'string' && n.length <= 60).slice(0, 5);
    }
  }
  if (raw.crafting && typeof raw.crafting === 'object') {
    const c = raw.crafting, idKey = /^\d{1,10}$/;
    for (const [k, v] of Object.entries(c.choice || {}).slice(0, 2000)) if (idKey.test(k) && (v === 'buy' || v === 'craft')) s.crafting.choice[k] = v;
    for (const [k, v] of Object.entries(c.recipe || {}).slice(0, 2000)) if (idKey.test(k) && Number.isInteger(v) && v > 0) s.crafting.recipe[k] = v;
    for (const [k, v] of Object.entries(c.vocation || {}).slice(0, 2000)) if (idKey.test(k) && VOCATION_NAMES.includes(v)) s.crafting.vocation[k] = v;
    if (Number.isFinite(c.minVolume) && c.minVolume >= 0 && c.minVolume <= 1e6) s.crafting.minVolume = c.minVolume;
    if (typeof c.showNoSale === 'boolean') s.crafting.showNoSale = c.showNoSale;
    if (Number.isFinite(c.minBuyCrafts) && c.minBuyCrafts >= 0 && c.minBuyCrafts <= 1000) s.crafting.minBuyCrafts = c.minBuyCrafts;
    if (c.level && typeof c.level === 'object') {
      const l = c.level, d = s.crafting.level;
      if (VOCATION_NAMES.includes(l.vocation)) d.vocation = l.vocation;
      if (Number.isFinite(l.target) && l.target >= 0 && l.target <= 1e8) d.target = Math.round(l.target);
      if (typeof l.sell === 'boolean') d.sell = l.sell;
      if (l.points === 'spent' || l.points === 'base') d.points = l.points;
      if (Number.isFinite(l.minSupply) && l.minSupply >= 0 && l.minSupply <= 1e6) d.minSupply = l.minSupply;
      if (typeof l.others === 'boolean') d.others = l.others;
    }
    if (Array.isArray(c.plan)) {
      s.crafting.plan = c.plan.slice(0, 100).filter((x) => x && Number.isInteger(x.id) && x.id > 0)
        .map((x) => ({ id: x.id, qty: Number.isFinite(x.qty) && x.qty > 0 && x.qty <= 1e6 ? x.qty : 1 }));
    }
  }
  if (raw.packs && typeof raw.packs === 'object') {
    const p = raw.packs;
    if (Number.isFinite(p.defaultDemand) && p.defaultDemand >= 70 && p.defaultDemand <= 130) s.packs.defaultDemand = p.defaultDemand;
    if (p.favRoutes && typeof p.favRoutes === 'object') {
      for (const [k, v] of Object.entries(p.favRoutes).slice(0, 300)) {
        if (typeof k === 'string' && k.length <= 90 && k.includes('→') && Number.isFinite(v) && v >= 70 && v <= 130) s.packs.favRoutes[k] = Math.round(v);
      }
    }
    if (Number.isFinite(p.advantage) && p.advantage >= 0 && p.advantage <= 100) s.packs.advantage = p.advantage;
    if (p.vehicleId === null || (typeof p.vehicleId === 'string' && /^[a-z0-9]{1,24}$/.test(p.vehicleId))) s.packs.vehicleId = p.vehicleId;
    if (typeof p.excludeSea === 'boolean') s.packs.excludeSea = p.excludeSea;
    if (typeof p.excludeLarder === 'boolean') s.packs.excludeLarder = p.excludeLarder;
    if (['all', 'Nuia', 'Haranya'].includes(p.faction)) s.packs.faction = p.faction;
    if (p.deliver && typeof p.deliver === 'object') for (const k of ['home', 'cross', 'auroria']) if (typeof p.deliver[k] === 'boolean') s.packs.deliver[k] = p.deliver[k];
    if (Number.isFinite(p.larderTheftPct) && p.larderTheftPct >= 0 && p.larderTheftPct <= 100) s.packs.larderTheftPct = p.larderTheftPct;
    for (const k of ['gildaStarGold', 'lordsPenceGold']) {
      if (p[k] === null || (Number.isFinite(p[k]) && p[k] >= 0 && p[k] < 1e7)) s.packs[k] = p[k];
    }
  }
  if (raw.regrade && typeof raw.regrade === 'object') {
    if (Number.isFinite(raw.regrade.emblemExtraGold) && raw.regrade.emblemExtraGold >= 0) s.regrade.emblemExtraGold = raw.regrade.emblemExtraGold;
    if (raw.regrade.last && typeof raw.regrade.last === 'object') s.regrade.last = raw.regrade.last;
  }
  return s;
}

let state = (() => {
  try { return sanitize(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch { return clone(DEFAULTS); }
})();

export function get() { return state; }

export function update(fn) {
  const next = clone(state);
  fn(next);
  state = sanitize(next);
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage unavailable: keep in memory */ }
  for (const l of listeners) l(state);
}

export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export function exportJSON() { return JSON.stringify({ app: 'aac-market-tools', version: 1, settings: state }, null, 2); }

export function importJSON(text) {
  const parsed = JSON.parse(text);
  if (!parsed || parsed.app !== 'aac-market-tools') throw new Error('This file is not an AAC Market Tools export.');
  update((s) => Object.assign(s, sanitize(parsed.settings)));
}

export function wipe() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  state = clone(DEFAULTS);
  for (const l of listeners) l(state);
}

export function watchEntry(id) { return state.watchlist.find((w) => w.id === id) || null; }
