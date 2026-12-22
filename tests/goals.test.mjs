// Goals in My Setup: pasted lists, guessed tool links, validation, totals. Run: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseGoalList, guessLink, sanitizeGoals, goalSummary, MAX_ITEMS } from '../site/assets/js/lib/goals.js';

let n = 0;
const newId = () => `id${n++}`;

const NOTES = `Work on gear

* T5 Shield to T6
* Armor only 1/7 done right, still six pieces missing
* Finish Costume, only at divine right but with 5 perfect stats
* Finish Undergarments, only at Unique at the moment, 3 perfect stats
* After that address cloak, lunagems and accessories

Land (ideal, solely for limited self-suffiency of materials)

* convert Miner Farmhouse to 28x28 Treehouse in Lilyut
* buy Calmlands/Marcala 16x16 or 24x24
- buy Karkasse 24x24 Gazebo`;

test('pasted notes become groups of goals with a guessed tool', () => {
  const g = parseGoalList(NOTES, newId);
  assert.deepEqual(g.map((x) => [x.name, x.items.length]), [['Work on gear', 5], ['Land (ideal, solely for limited self-suffiency of materials)', 3]]);
  assert.deepEqual(g[0].items.map((x) => x.link), ['regrade', 'regrade', 'costume', 'costume', 'regrade']);
  assert.deepEqual(g[1].items.map((x) => x.link), ['land', 'land', 'land']);
  assert.equal(g[0].items[0].text, 'T5 Shield to T6');
  assert.ok(g[0].items.every((x) => x.done === false && x.cost === null));
});

test('goals before any heading, numbered lists and "#" / ":" headings', () => {
  const g = parseGoalList('- loose goal\n## Packs:\n1. run 10 packs a day\n2) buy a larder', newId);
  assert.deepEqual(g.map((x) => x.name), ['Goals', 'Packs']);
  assert.deepEqual(g[1].items.map((x) => x.text), ['run 10 packs a day', 'buy a larder']);
  assert.equal(g[1].items[0].link, 'packs');
  assert.equal(g[1].items[1].link, 'land');
  assert.deepEqual(parseGoalList('   \n\n', newId), []);
});

test('tool guesses', () => {
  assert.equal(guessLink('Craft 20 Lucid lunagems'), 'crafting');
  assert.equal(guessLink('Epic Ayanad Earth Shirt'), 'regrade');
  assert.equal(guessLink('Visit my guild'), null);
});

test('stored goals are validated', () => {
  const s = sanitizeGoals([
    { id: 'BAD ID!', name: 'x'.repeat(200), items: [
      { id: 'a1', text: 'ok\u202egoal', done: true, cost: 5000, link: 'costume' },
      { text: 5, done: 'yes', cost: -3, link: 'javascript:alert(1)' },
      null,
    ] },
    'nope',
  ], newId);
  assert.equal(s.length, 1);
  assert.match(s[0].id, /^id\d+$/);
  assert.equal(s[0].name.length, 80);
  assert.deepEqual(s[0].items[0], { id: 'a1', text: 'ok goal', done: true, cost: 5000, link: 'costume' });
  assert.deepEqual({ ...s[0].items[1], id: 0 }, { id: 0, text: '', done: false, cost: null, link: null });
  assert.equal(sanitizeGoals([{ name: 'big', items: Array(500).fill({ text: 'a' }) }], newId)[0].items.length, MAX_ITEMS);
  assert.deepEqual(sanitizeGoals('nope', newId), []);
});

test('totals count open goals, their known costs and the ones without a cost', () => {
  const t = goalSummary([
    { items: [{ done: true, cost: 9000 }, { done: false, cost: 25000 }, { done: false, cost: null }] },
    { items: [{ done: false, cost: 70000 }] },
  ]);
  assert.deepEqual(t, { open: 3, done: 1, openCost: 95000, unpriced: 1 });
});
