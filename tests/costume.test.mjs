// Costume / undergarment builder. Run: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildOrder, synthiumNeeded, lockedAt, rollEstimate, STATS, gradeIndex, statValue } from '../site/assets/js/lib/costume.js';

test('stat tables match the guide', () => {
  assert.equal(STATS.costume.length, 42);
  assert.equal(STATS.undergarment.length, 27);
  const dp = STATS.costume.find((s) => s.name === 'Defense Penetration');
  assert.deepEqual([dp.unlock, dp.eternal], ['Celestial', 755]);
  assert.equal(statValue(STATS.costume.find((s) => s.name === 'Backstab Melee Damage')), '8.2%');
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
