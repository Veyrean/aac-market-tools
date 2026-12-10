// Costume & undergarment builder: wanted stats → build order (keep / roll for at each grade) and the
// synthium stones needed, each priced at the cheaper of buying or crafting it.
import { h, mount, notice, field, select, kpi } from '../lib/dom.js';
import { itemIcon } from '../lib/icons.js';
import { loadMarket, loadRegrade, loadCrafts, priceResolver, regradeItemNames } from '../lib/data.js';
import { money, fmt, toCopper } from '../lib/format.js';
import { get as settings, update } from '../lib/store.js';
import * as setup from '../lib/setup.js';
import { makeCraftCalc } from '../lib/craft.js';
import {
  GRADES, SLOTS, STATS, KINDS, MAX_STATS, STONES, STONE_ITEM, SERENDIPITY_ID, stoneName, statValue, buildOrder, lockedAt, synthiumNeeded, rollEstimate,
  restartAdvice, BOUND_STONE_ITEM, ACTIVITY_TOKEN_ID, withoutHigherBoundTokenRecipes,
} from '../lib/costume.js';

export async function render(root) {
  const [market, { rules }, crafts] = await Promise.all([loadMarket(), loadRegrade(), loadCrafts().catch(() => ({ recipes: [] }))]);
  const priceInfo = priceResolver(market, rules, regradeItemNames(rules));
  const box = h('div'), controls = h('div', { class: 'card' });

  function calc() {
    const c = settings().crafting, b = settings().costume.bound;
    return makeCraftCalc({
      // tokens are weekly: only Bound Clear is bought with them, the higher bound stones are crafted up from it
      recipes: b.use ? withoutHigherBoundTokenRecipes(crafts.recipes) : crafts.recipes,
      // Activity Tokens can't be sold: priced at the player's own value, and only when bound stones are used
      buyPrice: (id) => (id === ACTIVITY_TOKEN_ID ? (b.use ? toCopper(b.tokenGold || 0) : null) : priceInfo(id).copper),
      laborFactor: (v) => (v ? setup.laborFactor(v) : 1),
      laborCopper: (setup.active().laborSilver || 0) * 100,
      vocationOf: (r) => c.vocation[String(r.id)] ?? null,
      choiceOf: (id) => c.choice[String(id)] || 'auto',
      recipeOf: (id) => c.recipe[String(id)] ?? null,
      perDay: (id) => priceInfo(id).perDay ?? null,
      minCrafts: c.minBuyCrafts,
    });
  }
  const st = () => settings().costume;
  const set = (fn) => { update((s) => fn(s.costume)); drawControls(); draw(); };

  /** What a fresh item at Basic costs the player: to compare starting over with rerolling. */
  function newPriceInput(kind) {
    const v = st().newPrice[kind];
    const el = h('input', { type: 'number', min: 0, step: 0.01, value: v ?? '', placeholder: 'e.g. 5', inputmode: 'decimal', 'aria-label': `Price of a new ${KINDS[kind].toLowerCase()} in gold`,
      title: 'What a fresh one at Basic costs you (bought or crafted). Used to check whether starting over beats rerolling with Serendipity Stones.' });
    el.addEventListener('input', () => {
      const x = el.value === '' ? null : Number(el.value);
      if (x === null || (Number.isFinite(x) && x >= 0 && x < 1e7)) { update((s) => { s.costume.newPrice[kind] = x; }); draw(); }
    });
    return el;
  }

  /** Use bound stones (Activity Tokens, cheaper bound upgrades) and what one token is worth to the player. */
  function boundControls() {
    const b = st().bound;
    const box = h('input', { type: 'checkbox', checked: b.use });
    box.addEventListener('change', () => set((c) => { c.bound.use = box.checked; }));
    const val = h('input', { type: 'number', min: 0, step: 0.01, value: b.tokenGold, inputmode: 'decimal', style: { width: '90px', display: 'inline-block', margin: '0 4px' }, 'aria-label': 'Value of one Activity Token in gold',
      title: 'Activity Tokens cannot be sold: 0 counts them as free; enter what one is worth to you if you would spend them on something else.' });
    val.addEventListener('input', () => { const x = Number(val.value); if (Number.isFinite(x) && x >= 0 && x < 1e5) { update((s) => { s.costume.bound.tokenGold = x; }); draw(); } });
    return h('div', null, h('label', { class: 'check small' }, box, 'Use them (Activity Tokens, 5 Charcoal per upgrade)'),
      h('div', { class: 'small muted', style: { marginTop: '4px', display: 'flex', alignItems: 'center', flexWrap: 'wrap' } }, 'Activity Token worth', val, 'g each'));
  }

  function drawControls() {
    const s = st(), kind = s.kind, list = STATS[kind], wanted = s.stats[kind];
    const gradeOpts = GRADES.map((g, i) => [i, `${g}${SLOTS[i] ? ` · ${SLOTS[i]} stat${SLOTS[i] > 1 ? 's' : ''}` : ''}`]);
    const statSelect = (i) => {
      const el = h('select', { 'aria-label': `Wanted stat ${i + 1}` },
        h('option', { value: '', selected: !wanted[i] }, '— none —'),
        GRADES.slice(1).map((g) => {
          const opts = list.filter((x) => x.unlock === g);
          return opts.length ? h('optgroup', { label: `Unlocks at ${g}` },
            opts.map((x) => h('option', { value: x.name, selected: wanted[i] === x.name, disabled: wanted.includes(x.name) && wanted[i] !== x.name }, x.name))) : null;
        }));
      el.addEventListener('change', () => set((c) => {
        const next = [...c.stats[kind]];
        next[i] = el.value;
        c.stats[kind] = next.filter(Boolean).slice(0, MAX_STATS);
      }));
      return el;
    };
    mount(controls,
      h('div', { class: 'form' },
        field('Item', select(Object.entries(KINDS), kind, (v) => set((c) => { c.kind = v; }), { 'aria-label': 'Costume or undergarment' })),
        field('Current grade', select(gradeOpts, s.from, (v) => set((c) => { c.from = Number(v); if (c.to <= c.from) c.to = Math.min(GRADES.length - 1, c.from + 1); }), { 'aria-label': 'Current grade' })),
        field('Target grade', select(gradeOpts.slice(1), s.to, (v) => set((c) => { c.to = Number(v); if (c.from >= c.to) c.from = c.to - 1; }), { 'aria-label': 'Target grade' })),
        field(`Price of a new ${KINDS[kind].toLowerCase()} (gold)`, newPriceInput(kind)),
        field('Bound synthium stones', boundControls())),
      h('h3', { style: { marginTop: '12px' } }, `Wanted stats (up to ${MAX_STATS})`),
      h('p', { class: 'small muted' }, 'Stats that unlock at the same grade can be rolled interchangeably, so don\'t reroll one wanted stat for another of the same grade. Costumes and undergarments go up to Mythic in this version; Mythic 100% is Mythic with a full experience bar (44 more Radiant stones).'),
      h('div', { class: 'stat-picks' }, Array.from({ length: MAX_STATS }, (_, i) => statSelect(i))),
      h('details', { class: 'small', style: { marginTop: '10px' } }, h('summary', null, `Stat reference (${KINDS[kind].toLowerCase()})`),
        h('p', { class: 'muted' }, 'Values at Mythic 100% (the highest this version of the game has), from the "AA - Costume Spreadsheet".'),
        h('div', { class: 'tablewrap' }, h('table', null,
          h('thead', null, h('tr', null, h('th', { class: 'l' }, 'Stat'), h('th', { class: 'l' }, 'Unlocks at'), h('th', null, 'At Mythic 100%'))),
          h('tbody', null, list.map((x) => h('tr', null, h('td', { class: 'l' }, x.name), h('td', { class: 'l' }, x.unlock), h('td', null, statValue(x)))))))));
  }

  function draw() {
    const s = st(), kind = s.kind, wanted = s.stats[kind];
    const order = buildOrder(kind, wanted, s.to);
    const rerolls = rollEstimate(kind, order) - order.filter((o) => o.gradeIndex <= s.from).reduce((a, o) => a + o.stones, 0);
    const locked = lockedAt(kind, wanted, s.to);
    const syn = synthiumNeeded(s.from, s.to);
    const c = calc();
    // each stone type: the cheaper of the normal stone (bought or crafted) and, when used, the bound stone
    // (Bound Clear bought with Activity Tokens, each higher one upgraded from the one below with 5 Charcoal Stabilizer)
    const useBound = st().bound.use;
    const stone = Object.fromEntries(STONES.map((name) => {
      const normal = { ...c.best(STONE_ITEM[name]), id: STONE_ITEM[name], bound: false };
      if (!useBound) return [name, normal];
      const b = { ...c.best(BOUND_STONE_ITEM[name]), id: BOUND_STONE_ITEM[name], bound: true };
      const pick = b.unit != null && (normal.unit == null || b.unit <= normal.unit) ? b : normal;
      if (pick.bound) pick.tokens = c.shoppingList(c.tree(pick.id, 1, 0, new Set(), true)).find((x) => x.id === ACTIVITY_TOKEN_ID)?.qty || 0;
      return [name, pick];
    }));
    const tokens = Object.entries(syn.totals).reduce((a, [name, qty]) => a + (stone[name].tokens || 0) * qty, 0);
    let total = 0, labor = 0, missing = [];
    for (const [name, qty] of Object.entries(syn.totals)) {
      const b = stone[name];
      if (b.unit == null) missing.push(stoneName(name)); else total += b.unit * qty;
      labor += (b.labor || 0) * qty;
    }
    const laborValue = (setup.active().laborSilver || 0) * 100 * labor;
    const seren = c.best(SERENDIPITY_ID);
    const newPrice = st().newPrice[kind];
    const adv = restartAdvice(kind, order, { serendipity: seren.unit, newItem: newPrice == null ? null : toCopper(newPrice), stoneUnit: (name) => stone[name].unit });
    // steps where starting over is cheaper: those misses cost fresh items instead of stones
    let restartStones = 0, restartCost = 0;
    order.forEach((o, i) => {
      const a = adv[i];
      if (a?.restart && o.gradeIndex > s.from) { restartStones += a.misses; restartCost += a.misses * a.restartEach; }
    });
    const rerollsLeft = Math.max(0, rerolls - restartStones);
    const rerollCost = seren.unit == null ? null : seren.unit * rerollsLeft + restartCost;
    if (rerolls > 0 && seren.unit == null) missing.push('Serendipity Stone');

    /** Serendipity column: stones, or "start over" when a fresh item up to this grade is cheaper than a stone. */
    function adviceCell(o, a) {
      if (!o.stones) return '—';
      if (!a) return `≈ ${fmt(o.stones, 1)}`;
      const title = a.restartEach == null
        ? `Nothing kept yet: enter the price of a new ${KINDS[kind].toLowerCase()} to compare starting over with rerolling.`
        : `Each miss: 1 Serendipity Stone (${money(a.rerollEach)}) or a new ${KINDS[kind].toLowerCase()} synthesized to ${o.grade} (${money(a.restartEach)}: ${money(toCopper(newPrice))} + ${money(a.synth)} synthium).`;
      if (a.restart) return h('span', { class: 'good', title }, `start over ≈ ${fmt(a.misses, 1)}×`, h('div', { class: 'small muted' }, `saves ≈ ${money(a.saving)}`));
      return h('span', { title }, `≈ ${fmt(o.stones, 1)}`, a.restartEach != null ? h('div', { class: 'small muted' }, 'cheaper than starting over') : h('div', { class: 'small muted' }, 'or start over?'));
    }

    mount(box,
      h('div', { class: 'kpis' },
        kpi('Synthium stones', fmt(Object.values(syn.totals).reduce((a, b) => a + b, 0), 0), `${GRADES[s.from]} → ${GRADES[s.to]}`, 'blue'),
        kpi('Stone cost', missing.length ? `${money(total)} + ?` : money(total), laborValue ? `incl. ${money(laborValue)} labor value` : useBound ? `cheapest of bought, crafted and bound${tokens ? ` · ${fmt(tokens, 0)} Activity Tokens` : ''}` : 'each stone bought or crafted, whichever is cheaper', 'bad'),
        kpi('Rerolls (estimate)', wanted.length ? `≈ ${fmt(rerollsLeft, 0)}` : '—', wanted.length
          ? `Serendipity Stones${restartStones ? ` + ≈ ${fmt(restartStones, 0)} fresh ${KINDS[kind].toLowerCase()}s` : ''}${rerollCost != null ? ` · ${money(rerollCost)}` : ''}` : 'pick wanted stats', 'blue'),
        kpi('Total (estimate)', money(total + (rerollCost || 0)), `stones${rerollCost ? ' + rerolls' : ''}${labor ? ` · ${fmt(labor, 0)} crafting labor` : ''}`, 'bad')),
      locked.length ? notice('warn', `Not available at ${GRADES[s.to]}: ${locked.map((x) => `${x.name} (unlocks at ${x.unlock})`).join(', ')}.`) : null,
      missing.length ? notice('warn', `No price for ${missing.join(', ')}: set one under `, h('a', { href: '#/settings' }, 'Settings → Your prices'), '.') : null,
      h('div', { class: 'stack', style: { marginTop: '12px' } },
        h('div', { class: 'card inner' },
          h('h3', null, 'Build order'),
          wanted.length ? h('div', { class: 'tablewrap' }, h('table', null,
            h('thead', null, h('tr', null, h('th', { class: 'l' }, 'At grade'), h('th', null, 'Stats'), h('th', { class: 'l' }, 'Keep'), h('th', { class: 'l' }, 'Roll for'), h('th', null, 'Other slots'), h('th', null, 'Serendipity (est.)'))),
            h('tbody', null, order.map((o) => h('tr', { class: o.gradeIndex <= s.from ? 'dim' : '' },
              h('td', { class: 'l' }, h('b', null, o.grade)),
              h('td', null, String(o.slots)),
              h('td', { class: 'l' }, o.keep.length ? o.keep.join(', ') : h('span', { class: 'dim' }, '—')),
              h('td', { class: 'l good' }, o.roll.length ? o.roll.join(', ') : h('span', { class: 'dim' }, '—'),
                o.alt?.length ? h('div', { class: 'small muted', title: 'Just as good: the build then rolls for the other one later' }, `or ${o.alt.join(', ')}`) : null),
              h('td', null, o.free ? `${o.free} × any, keep upgrading` : '—'),
              h('td', null, adviceCell(o, adv[order.indexOf(o)])))))))
            : h('p', { class: 'muted small' }, 'Pick the stats you want above to see when to keep and when to roll.'),
          h('p', { class: 'small muted' }, 'A wanted stat gets a slot as soon as it has unlocked and a slot is free, earliest-unlocking first. Slots: 1 at Grand and Rare, 2 at Arcane, 3 at Heroic, 4 from Unique to Epic, 5 from Legendary. Rerolling a stat costs one Serendipity Stone ',
            seren.unit != null ? `(${money(seren.unit)}, ${seren.decision === 'craft' ? 'crafted' : 'market'})` : '(no price)',
            '. The estimate assumes each roll gives a random stat, all equally likely, from the stats unlocked at that grade that the item does not have yet; that any wanted stat already unlocked is a hit ("or …": the build then rolls for the other one later); and that the first stat of a newly opened slot is free. Real luck varies a lot. ',
            'While nothing is kept yet, a miss can also be fixed by starting over: a new item synthesized to that grade rolls its new slot for free. "Start over" shows where that is cheaper than a Serendipity Stone (enter the price of a new item above). Once a wanted stat is kept, starting over would lose it.')),
        h('div', { class: 'card inner' },
          h('h3', null, 'Synthium stones'),
          h('div', { class: 'tablewrap' }, h('table', null,
            h('thead', null, h('tr', null, h('th', { class: 'l' }, 'Upgrade'), h('th', null, 'Stones'), h('th', null, 'Cost'))),
            h('tbody', null, syn.steps.map((x) => {
              const b = stone[x.stone];
              return h('tr', null,
                h('td', { class: 'l' }, `${x.from} → ${x.to}`),
                h('td', null, `${x.qty} × ${x.stone}`),
                h('td', { class: b.unit == null ? 'warn' : '' }, b.unit == null ? 'no price' : money(b.unit * x.qty)));
            })))),
          h('h3', { style: { marginTop: '12px' } }, 'Shopping list'),
          h('div', { class: 'tablewrap' }, h('table', null,
            h('thead', null, h('tr', null, h('th', { class: 'l' }, 'Stone'), h('th', null, 'Qty'), h('th', null, 'Each'), h('th', { class: 'l' }, 'Get by'), h('th', null, 'Total'))),
            h('tbody', null, Object.entries(syn.totals).map(([name, qty]) => {
              const b = stone[name], id = b.id;
              const how = b.bound
                ? h('a', { href: `#/crafting/item/${id}`, title: 'Open its recipe tree' }, b.tokens ? `${fmt(b.tokens, 0)} tokens each` : 'bound upgrade')
                : b.decision === 'craft' ? h('a', { href: `#/crafting/item/${id}`, title: 'Open its craft-or-buy tree' }, 'craft') : b.decision === 'buy' ? 'buy' : '—';
              return h('tr', null,
                h('td', { class: 'l' }, itemIcon(id), b.bound ? `Bound ${stoneName(name)}` : h('a', { href: `#/item/${id}` }, stoneName(name))),
                h('td', null, fmt(qty, 0)),
                h('td', { class: b.unit == null ? 'warn' : '' }, b.unit == null ? 'no price' : money(b.unit)),
                h('td', { class: 'l' }, how),
                h('td', null, b.unit == null ? '—' : money(b.unit * qty)));
            })))),
          tokens ? h('p', { class: 'small' }, `Activity Tokens needed: `, h('b', null, fmt(tokens, 0)), st().bound.tokenGold ? ` (counted at ${money(toCopper(st().bound.tokenGold))} each)` : ' (counted as free)') : null,
          h('p', { class: 'small muted' }, 'Each stone is priced at the cheaper of the Auction House and crafting it from the stone below (Vivid = Clear + 10g + 20 Charcoal Stabilizer; Lucid adds 1 Misagon\'s Crystal, Radiant 2). With bound stones on, a bound stone is used when cheaper: Bound Clear is bought with 5 Activity Tokens and each higher one is upgraded from the bound stone below with only 5 Charcoal Stabilizer. Tokens only come weekly from weekend missions, so the higher bound stones are never bought with tokens. Bound stones can\'t be traded. "craft" opens the full material list.'))));
  }

  mount(root,
    h('div', { class: 'page-head' }, h('div', null, h('h1', null, 'Costume & undergarment builder'),
      h('p', { class: 'sub' }, 'Choose the stats you want and the grade to reach: get the order in which to keep and roll for them, and the synthium stones it takes. Stat tables and build order: "Costume and Undergarments Guide" by Raffin; values at Mythic 100% and the synthium table checked against the "AA - Costume Spreadsheet" and "Costume calculations".'))),
    controls,
    h('div', { class: 'card', style: { marginTop: '12px' } }, box));
  drawControls();
  draw();
}
