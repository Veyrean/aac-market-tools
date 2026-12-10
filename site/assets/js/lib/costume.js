// Costume and undergarment synthesis: which stats unlock at which grade, how many stat slots each
// grade has, the build order (keep / roll for) and the synthium stones needed. No DOM access.
// Stat tables and build-order logic: "Costume and Undergarments Guide" by Raffin.
// Synthium per step: provided by the site owner from the game; confirmed by both costume spreadsheets (100 experience
// per stone, 400 more per grade).

// 'Mythic 100%' is Mythic with its experience bar full: the stats reach their highest value.
export const GRADES = ['Basic', 'Grand', 'Rare', 'Arcane', 'Heroic', 'Unique', 'Celestial', 'Divine', 'Epic', 'Legendary', 'Mythic', 'Mythic 100%'];
export const gradeIndex = (name) => GRADES.indexOf(name);

/** Stat slots at each grade (Basic has none). */
export const SLOTS = [0, 1, 1, 2, 3, 4, 4, 4, 4, 5, 5, 5];

/** Synthium stones to go from grade i to grade i + 1. */
export const SYNTHIUM_STEPS = [
  { qty: 4, stone: 'Clear' },   // Basic → Grand
  { qty: 8, stone: 'Clear' },   // Grand → Rare
  { qty: 12, stone: 'Vivid' },  // Rare → Arcane
  { qty: 16, stone: 'Vivid' },  // Arcane → Heroic
  { qty: 20, stone: 'Lucid' },  // Heroic → Unique
  { qty: 24, stone: 'Lucid' },  // Unique → Celestial
  { qty: 28, stone: 'Lucid' },  // Celestial → Divine
  { qty: 32, stone: 'Lucid' },  // Divine → Epic
  { qty: 36, stone: 'Radiant' }, // Epic → Legendary
  { qty: 40, stone: 'Radiant' }, // Legendary → Mythic
  { qty: 44, stone: 'Radiant' }, // Mythic → Mythic 100%
];
export const STONES = ['Clear', 'Vivid', 'Lucid', 'Radiant'];
export const STONE_ITEM = { Clear: 8000929, Vivid: 8000930, Lucid: 8000931, Radiant: 8000932 };
export const stoneName = (s) => `${s} Synthium Stone`;
/** Bound stones: the game sells them for Activity Tokens (Clear 5, Vivid 10, Lucid 20); each is also upgraded from the
 *  bound stone below with 5 Charcoal Stabilizer instead of 20 (same gold fee and Misagon's Crystals). They can't be traded. */
export const BOUND_STONE_ITEM = { Clear: 8000997, Vivid: 8000998, Lucid: 8001099, Radiant: 8001100 };
export const ACTIVITY_TOKEN_ID = 8001120;

/** Activity Tokens only come weekly from weekend missions, so they are always best spent on the lowest bound stone
 *  (Bound Clear, 5 tokens) and crafted up from there. Drops the token recipes of the higher bound stones. */
export function withoutHigherBoundTokenRecipes(recipes) {
  const higher = new Set(STONES.slice(1).map((s) => BOUND_STONE_ITEM[s]));
  return recipes.filter((r) => !(higher.has(r.product) && r.materials.some((m) => m.id === ACTIVITY_TOKEN_ID)));
}

// [stat, unlock grade, amount at Mythic 100% (fractions are percentages)]
// Values: "AA - Costume Spreadsheet"; unlock grades match Raffin's guide.
const COSTUME = [
  ['Physical Defense', 'Grand', 1100], ['Magic Defense', 'Grand', 1100], ['Max Health', 'Grand', 1425],
  ['Move Speed', 'Grand', 0.045], ['Stealth Detection', 'Grand', 0.25], ['PvE Magic Skills', 'Grand', 0.063],
  ['PvE Melee Skills', 'Grand', 0.063], ['PvE Ranged Skills', 'Grand', 0.063],
  ['Backstab Melee Damage', 'Grand', 0.075], ['Backstab Magic Damage', 'Grand', 0.075],
  ['Backstab Ranged Damage', 'Grand', 0.075], ['Received Damage', 'Grand', 0.032], ['Melee Attack', 'Arcane', 43],
  ['Ranged Attack', 'Arcane', 43], ['Magic Attack', 'Arcane', 43], ['Healing Power', 'Arcane', 43],
  ['PvE Damage Reduction', 'Arcane', 0.045], ['Received Healing', 'Arcane', 0.1], ['Cast Time', 'Arcane', 0.042],
  ['Evasion', 'Unique', 0.031], ['Parry Rate', 'Unique', 0.031], ['Shield Block Rate', 'Unique', 0.025],
  ['Resilience', 'Unique', 835], ['Toughness', 'Unique', 270], ['Focus', 'Unique', 885],
  ['Defense Penetration', 'Celestial', 675], ['Magic Defense Penetration', 'Celestial', 675],
  ['Received Magic Damage', 'Divine', 0.028], ['Received Melee Damage', 'Divine', 0.028],
  ['Received Ranged Damage', 'Divine', 0.028], ['Magic Critical Damage', 'Divine', 0.105],
  ['Melee Critical Damage', 'Divine', 0.105], ['Ranged Critical Damage', 'Divine', 0.105],
  ['Critical Heal Bonus', 'Divine', 0.105], ['Melee Skill Damage', 'Epic', 0.032],
  ['Magic Skill Damage', 'Epic', 0.032], ['Ranged Skill Damage', 'Epic', 0.032], ['Healing', 'Epic', 0.032],
  ['Melee Critical Rate', 'Legendary', 0.046], ['Magic Critical Rate', 'Legendary', 0.046],
  ['Ranged Critical Rate', 'Legendary', 0.046], ['Critical Heal Rate', 'Legendary', 0.046],
];
const UNDERGARMENT = [
  ['Physical Defense', 'Grand', 659], ['Magic Defense', 'Grand', 659], ['Max Health', 'Grand', 855],
  ['Melee Attack', 'Grand', 20], ['Ranged Attack', 'Grand', 20], ['Magic Attack', 'Grand', 20],
  ['Healing Power', 'Grand', 20], ['Backstab Melee Damage', 'Grand', 0.068],
  ['Backstab Magic Damage', 'Grand', 0.068], ['Backstab Ranged Damage', 'Grand', 0.068],
  ['Resilience', 'Arcane', 727], ['Toughness', 'Arcane', 328], ['Focus', 'Arcane', 585],
  ['Defense Penetration', 'Arcane', 461], ['Magic Defense Penetration', 'Arcane', 461],
  ['Received Magic Damage', 'Unique', 0.06], ['Received Melee Damage', 'Unique', 0.06],
  ['Received Ranged Damage', 'Unique', 0.06], ['Shield Defense Penetration Rate', 'Unique', 0.1],
  ['Melee Skill Damage', 'Divine', 0.032], ['Magic Skill Damage', 'Divine', 0.032],
  ['Ranged Skill Damage', 'Divine', 0.032], ['Healing', 'Divine', 0.032], ['Melee Critical Rate', 'Legendary', 0.04],
  ['Magic Critical Rate', 'Legendary', 0.04], ['Ranged Critical Rate', 'Legendary', 0.04],
  ['Critical Heal Rate', 'Legendary', 0.04],
];
const toStats = (rows) => rows.map(([name, unlock, max]) => ({ name, unlock, unlockIndex: gradeIndex(unlock), max, pct: max < 1 }));
export const STATS = { costume: toStats(COSTUME), undergarment: toStats(UNDERGARMENT) };
export const KINDS = { costume: 'Costume', undergarment: 'Undergarment' };
/** Rerolling one stat costs one Serendipity Stone. */
export const SERENDIPITY_ID = 8001000;
export const MAX_STATS = 5;

/** '7.5%' for fractions, '1,100' for flat values: the stat at Mythic 100% (a fully upgraded item). */
export const statValue = (s) => (s.pct ? `${+(s.max * 100).toFixed(1)}%` : s.max.toLocaleString('en-US'));

/**
 * Build order: at each grade where something changes, which wanted stats to keep, which to roll for,
 * and how many slots are still free ("keep upgrading" with any stat).
 * Wanted stats get a slot in order of unlock grade (then the player's order), as soon as one is free.
 * @returns [{grade, slots, keep[], roll[], free}]
 */
export function buildOrder(kind, wanted, target = GRADES.length - 1) {
  const list = STATS[kind];
  const chosen = wanted.map((n, i) => ({ s: list.find((x) => x.name === n), i })).filter((x) => x.s)
    .sort((a, b) => a.s.unlockIndex - b.s.unlockIndex || a.i - b.i).map((x) => x.s);
  const steps = [];
  let have = [];
  for (let g = 1; g <= target; g++) {
    const slots = SLOTS[g];
    const want = chosen.filter((s) => s.unlockIndex <= g).slice(0, slots).map((s) => s.name);
    const keep = want.filter((n) => have.includes(n)), roll = want.filter((n) => !have.includes(n));
    // other wanted stats already unlocked but not given a slot yet: rolling one of those is just as good,
    // the build then rolls for the other one later (e.g. two wanted Grand stats and one slot at Grand)
    const alt = roll.length ? chosen.filter((s) => s.unlockIndex <= g && !want.includes(s.name)).map((s) => s.name) : [];
    const free = slots - want.length;
    const prev = steps[steps.length - 1];
    if (roll.length || !prev || prev.slots !== slots) steps.push({ grade: GRADES[g], gradeIndex: g, slots, keep, roll, alt, free });
    have = want;
  }
  return steps;
}

/**
 * Expected Serendipity Stones for the rolls of a build order (an estimate).
 * Assumes each roll gives a random stat, all equally likely, from the stats unlocked at that grade
 * that the item does not already have; every wanted stat already unlocked and not on the item is a hit
 * (the step's own and its alternatives); the first stat of a newly opened slot is free.
 * Adds `stones` to every step and returns the total.
 */
export function rollEstimate(kind, steps) {
  const list = STATS[kind];
  let total = 0, prevSlots = 0;
  for (const st of steps) {
    const pool = list.filter((s) => s.unlockIndex <= st.gradeIndex).length;
    let held = st.keep.length, freeTries = Math.max(0, st.slots - prevSlots), stones = 0;
    const extra = (st.alt || []).length;
    for (let left = st.roll.length; left > 0; left--) {
      const tries = (pool - held) / (left + extra); // expected tries until one of the acceptable wanted stats comes up
      stones += freeTries > 0 ? Math.max(0, tries - 1) : tries;
      if (freeTries > 0) freeTries--;
      held++;
    }
    st.stones = stones;
    total += stones;
    prevSlots = st.slots;
  }
  return total;
}

/** Stats that cannot be on the item at the target grade. */
export const lockedAt = (kind, wanted, target) => STATS[kind].filter((s) => wanted.includes(s.name) && s.unlockIndex > target);

/** Synthium stones to go from grade `from` to `to`: {steps:[{from, to, qty, stone}], totals:{stone: qty}} */
export function synthiumNeeded(from, to) {
  const steps = [], totals = {};
  for (let g = from; g < to && g < SYNTHIUM_STEPS.length; g++) {
    const st = SYNTHIUM_STEPS[g];
    steps.push({ from: GRADES[g], to: GRADES[g + 1], ...st });
    totals[st.stone] = (totals[st.stone] || 0) + st.qty;
  }
  return { steps, totals };
}

/**
 * Reroll or start over? While an item holds no wanted stat yet, a miss on the newly opened slot can be fixed
 * with one Serendipity Stone, or by taking a fresh item synthesized up to that grade, whose new slot rolls once
 * for free. Both succeed with the same odds, so per miss the cheaper of the two wins. Once a wanted stat is kept,
 * starting over would lose it: rerolling stays the way.
 * Needs rollEstimate() to have run on `steps`.
 * @param o.serendipity  copper per Serendipity Stone (null: unknown)
 * @param o.newItem      copper for a fresh item at Basic (null: not entered)
 * @param o.stoneUnit    (stone name) => copper per synthium stone (null: unknown)
 * @returns per step index: {misses, restartEach, rerollEach, restart: boolean, saving} for steps where it applies
 */
export function restartAdvice(kind, steps, o) {
  const list = STATS[kind];
  const out = {};
  let prevSlots = 0;
  steps.forEach((st, i) => {
    const opened = st.slots > prevSlots;
    prevSlots = st.slots;
    if (!opened || st.keep.length || !st.roll.length) return;
    const pool = list.filter((s) => s.unlockIndex <= st.gradeIndex).length;
    const misses = Math.max(0, pool / (st.roll.length + (st.alt || []).length) - 1); // expected misses before the free roll hits a wanted stat
    let synth = 0, known = true;
    for (const [stone, qty] of Object.entries(synthiumNeeded(0, st.gradeIndex).totals)) {
      const u = o.stoneUnit(stone);
      if (u == null) known = false; else synth += u * qty;
    }
    const restartEach = o.newItem != null && known ? o.newItem + synth : null;
    const rerollEach = o.serendipity ?? null;
    const restart = restartEach != null && rerollEach != null && restartEach < rerollEach;
    out[i] = { misses, restartEach, rerollEach, synth: known ? synth : null, restart, saving: restart ? misses * (rerollEach - restartEach) : 0 };
  });
  return out;
}
