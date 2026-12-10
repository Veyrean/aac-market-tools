// Costume / undergarment builder. Run: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildOrder, synthiumNeeded, lockedAt, rollEstimate, STATS, gradeIndex, statValue } from '../site/assets/js/lib/costume.js';

test('stat tables match the guide and the costume spreadsheet (values at Mythic 100%)', () => {
  assert.equal(STATS.costume.length, 42);
  assert.equal(STATS.undergarment.length, 27);
  const dp = STATS.costume.find((s) => s.name === 'Defense Penetration');
  assert.deepEqual([dp.unlock, dp.max], ['Celestial', 675]);
  assert.equal(statValue(STATS.costume.find((s) => s.name === 'Backstab Melee Damage')), '7.5%');
  assert.equal(statValue(STATS.undergarment.find((s) => s.name === 'Max Health')), '855');
});

test('build order follows the guide example (costume, melee)', () => {
  const steps = buildOrder('costume', ['Backstab Melee Damage', 'Melee Skill Damage', 'Melee Critical Rate', 'Melee Critical Damage', 'Defense Penetration'], gradeIndex('Legendary'));
  const at = (g) => steps.find((s) => s.grade === g);
  assert.deepEqual(at('Grand').roll, ['Backstab Melee Damage']);
  assert.deepEqual([at('Arcane').keep, at('Arcane').free], [['Backstab Melee Damage'], 1]);
  assert.deepEqual(at('Celestial').roll, ['Defense Penetration']);
  assert.deepEqual(at('Divine').roll, ['Melee Critical Damage']);
  assert.deepEqual(at('Epic').roll, ['Melee Skill Damage']);
  assert.deepEqual([at('Legendary').keep.length, at('Legendary').roll, at('Legendary').free], [4, ['Melee Critical Rate'], 0]);
});

test('synthium per step and totals', () => {
  const r = synthiumNeeded(gradeIndex('Basic'), gradeIndex('Mythic'));
  assert.equal(r.steps.length, 10);
  assert.deepEqual(r.totals, { Clear: 12, Vivid: 28, Lucid: 104, Radiant: 76 });
  // the spreadsheet's "Stones to Mythic 100%"
  assert.deepEqual(synthiumNeeded(gradeIndex('Basic'), gradeIndex('Mythic 100%')).totals, { Clear: 12, Vivid: 28, Lucid: 104, Radiant: 120 });
  assert.deepEqual(synthiumNeeded(gradeIndex('Heroic'), gradeIndex('Celestial')).totals, { Lucid: 44 });
});

test('stats above the target grade are flagged', () => {
  assert.deepEqual(lockedAt('undergarment', ['Melee Attack', 'Melee Critical Rate'], gradeIndex('Epic')).map((s) => s.name), ['Melee Critical Rate']);
});

test('serendipity estimate: uniform rolls, first stat of a new slot free', () => {
  const steps = buildOrder('costume', ['Backstab Melee Damage', 'Defense Penetration'], gradeIndex('Celestial'));
  const total = rollEstimate('costume', steps);
  const grand = steps.find((s) => s.grade === 'Grand'), cel = steps.find((s) => s.grade === 'Celestial');
  assert.equal(grand.stones, 12 - 1);              // 12 Grand stats, new slot: first try free
  assert.equal(cel.stones, 27 - 1);                // 27 stats unlocked at Celestial, 1 held, filler slot: every try costs
  assert.equal(total, 11 + 26);
});

import { restartAdvice } from '../site/assets/js/lib/costume.js';

test('start over instead of rerolling while nothing is kept, when a fresh item is cheaper than a stone', () => {
  const steps = buildOrder('costume', ['Backstab Melee Damage', 'Defense Penetration'], gradeIndex('Celestial'));
  rollEstimate('costume', steps);
  const stoneUnit = (s) => ({ Clear: 50, Vivid: 200, Lucid: 400, Radiant: 900 })[s];
  // Grand: 12 stats, 1 wanted → 11 expected misses; fresh costume 300c + 4 Clear (200c) = 500c < 684c stone
  const adv = restartAdvice('costume', steps, { serendipity: 684, newItem: 300, stoneUnit });
  const gi = steps.findIndex((s) => s.grade === 'Grand');
  assert.equal(adv[gi].misses, 11);
  assert.equal(adv[gi].restartEach, 500);
  assert.equal(adv[gi].restart, true);
  assert.equal(adv[gi].saving, 11 * 184);
  // the Celestial step keeps Backstab: starting over would lose it, no advice
  assert.equal(adv[steps.findIndex((s) => s.grade === 'Celestial')], undefined);
  // dearer costume or no price: reroll
  assert.equal(restartAdvice('costume', steps, { serendipity: 684, newItem: 600, stoneUnit })[gi].restart, false);
  assert.equal(restartAdvice('costume', steps, { serendipity: 684, newItem: null, stoneUnit })[gi].restartEach, null);
});

test('build order matches the costume spreadsheet example; wanted stats of the same grade are interchangeable', () => {
  const wanted = ['Move Speed', 'Received Damage', 'Ranged Attack', 'Ranged Critical Rate', 'Ranged Skill Damage'];
  const steps = buildOrder('costume', wanted, gradeIndex('Legendary'));
  const at = (g) => steps.find((s) => s.grade === g);
  assert.deepEqual([at('Grand').roll, at('Grand').alt], [['Move Speed'], ['Received Damage']]);
  assert.deepEqual([at('Arcane').keep, at('Arcane').roll], [['Move Speed'], ['Received Damage']]);
  assert.deepEqual([at('Heroic').roll, at('Epic').roll, at('Legendary').roll], [['Ranged Attack'], ['Ranged Skill Damage'], ['Ranged Critical Rate']]);
  rollEstimate('costume', steps);
  assert.equal(at('Grand').stones, 12 / 2 - 1); // either wanted Grand stat is a hit
  const ug = buildOrder('undergarment', ['Ranged Attack', 'Ranged Skill Damage', 'Ranged Critical Rate', 'Defense Penetration', 'Received Melee Damage'], gradeIndex('Legendary'));
  assert.deepEqual(ug.map((s) => [s.grade, s.roll.join()]).filter(([, r]) => r), [
    ['Grand', 'Ranged Attack'], ['Arcane', 'Defense Penetration'], ['Unique', 'Received Melee Damage'], ['Divine', 'Ranged Skill Damage'], ['Legendary', 'Ranged Critical Rate']]);
});

import { makeCraftCalc } from '../site/assets/js/lib/craft.js';
import { BOUND_STONE_ITEM, ACTIVITY_TOKEN_ID, withoutHigherBoundTokenRecipes } from '../site/assets/js/lib/costume.js';

test('bound stones: Activity Tokens or the 5-charcoal bound upgrade, whichever is cheaper', () => {
  const recipes = [
    { id: 1, product: BOUND_STONE_ITEM.Clear, name: 'Bound Clear Synthium Stone', title: 'Bound Clear Synthium Stone', category: 'Material', amount: 1, labor: 0, materials: [{ id: ACTIVITY_TOKEN_ID, name: 'Activity Token', qty: 5 }] },
    { id: 2, product: BOUND_STONE_ITEM.Vivid, name: 'Bound Vivid Synthium Stone', title: 'Bound Vivid Synthium Stone', category: 'Material', amount: 1, labor: 25, materials: [{ id: BOUND_STONE_ITEM.Clear, name: 'Bound Clear Synthium Stone', qty: 1 }, { id: 500, name: 'Coin', qty: 100000 }, { id: 32103, name: 'Charcoal Stabilizer', qty: 5 }] },
    { id: 3, product: BOUND_STONE_ITEM.Vivid, name: 'Bound Vivid Synthium Stone', title: 'Bound Vivid Synthium Stone', category: 'Material', amount: 1, labor: 0, materials: [{ id: ACTIVITY_TOKEN_ID, name: 'Activity Token', qty: 10 }] },
  ];
  const mk = (token) => makeCraftCalc({ recipes, buyPrice: (id) => (id === ACTIVITY_TOKEN_ID ? token : id === 32103 ? 17000 : null), laborFactor: () => 1, laborCopper: 0 });
  // tokens free: 10 tokens beats 5 tokens + 10g + 5 charcoal
  assert.equal(mk(0).best(BOUND_STONE_ITEM.Vivid).unit, 0);
  // a token worth 2g: 10 tokens = 20g; the upgrade = 5 tokens (10g) + 10g + 5 × 1.7g = 28.5g → tokens
  assert.equal(mk(20000).best(BOUND_STONE_ITEM.Vivid).unit, 200000);
  // a token worth 5g: 50g vs 25g + 10g + 8.5g = 43.5g → upgrade
  assert.equal(mk(50000).best(BOUND_STONE_ITEM.Vivid).unit, 435000);
});

test('bound stones: only Bound Clear is bought with tokens, the higher ones are crafted up from it', () => {
  const tok = (id, product, qty) => ({ id, product, name: 'Bound', title: 'Bound', category: 'Material', amount: 1, labor: 0, materials: [{ id: ACTIVITY_TOKEN_ID, name: 'Activity Token', qty }] });
  const up = (id, product, from) => ({ id, product, name: 'Bound', title: 'Bound', category: 'Material', amount: 1, labor: 25, materials: [{ id: from, name: 'Bound', qty: 1 }, { id: 500, name: 'Coin', qty: 100000 }, { id: 32103, name: 'Charcoal Stabilizer', qty: 5 }] });
  const all = [
    tok(1, BOUND_STONE_ITEM.Clear, 5), up(2, BOUND_STONE_ITEM.Vivid, BOUND_STONE_ITEM.Clear), tok(3, BOUND_STONE_ITEM.Vivid, 10),
    up(4, BOUND_STONE_ITEM.Lucid, BOUND_STONE_ITEM.Vivid), tok(5, BOUND_STONE_ITEM.Lucid, 20),
  ];
  const recipes = withoutHigherBoundTokenRecipes(all);
  assert.deepEqual(recipes.map((r) => r.id), [1, 2, 4]);
  // even with tokens counted as free, Lucid comes from 5 tokens crafted up twice: 2 × (10g + 5 × 1.7g)
  const c = makeCraftCalc({ recipes, buyPrice: (id) => (id === ACTIVITY_TOKEN_ID ? 0 : id === 32103 ? 17000 : null), laborFactor: () => 1, laborCopper: 0 });
  assert.equal(c.best(BOUND_STONE_ITEM.Lucid).unit, 370000);
  const tokens = c.shoppingList(c.tree(BOUND_STONE_ITEM.Lucid, 1, 0, new Set(), true)).find((x) => x.id === ACTIVITY_TOKEN_ID)?.qty;
  assert.equal(tokens, 5);
});
