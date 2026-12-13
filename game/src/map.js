// The drowned coast: a seeded, branching chart of 13 floors that always ends
// at the Mother of the Ninth Tide. Also home to the seeded RNG (its state is
// a plain integer, so a run — and a screenshot — can be reproduced exactly),
// the relic cabinet, and the shore events.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return {
    next() {
      state |= 0; state = (state + 0x6D2B79F5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(n) { return Math.floor(this.next() * n); },
    range(a, b) { return a + this.next() * (b - a); },
    pick(arr) { return arr[this.int(arr.length)]; },
    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = this.int(i + 1);
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    },
    get state() { return state; },
    set state(v) { state = v | 0; },
  };
}

export const FLOORS = 13; // floors 1..12 of chart, floor 13 is the boss

// Node kinds: fight, elite, rest, shop, event, treasure, boss.
export function generateMap(rng) {
  const rows = [];
  for (let floor = 1; floor <= FLOORS; floor++) {
    if (floor === FLOORS) {
      rows.push([{ floor, col: 0, x: 0.5, kind: 'boss', next: [] }]);
      continue;
    }
    const count = floor === 1 ? 3 : 3 + (rng.next() < 0.45 ? 1 : 0);
    const row = [];
    for (let col = 0; col < count; col++) {
      const inset = floor % 2 === 0 ? 0.2 : 0.1;
      row.push({ floor, col, x: count === 1 ? 0.5 : inset + ((1 - inset * 2) * col) / (count - 1) + rng.range(-0.045, 0.045), kind: 'fight', next: [] });
    }
    rows.push(row);
  }
  // Kinds, with the usual roguelike manners: safe landing, a breather and a
  // shop before the boss, elites only once the deck can take it.
  for (let f = 2; f < FLOORS; f++) {
    for (const node of rows[f - 1]) {
      const r = rng.next();
      if (f === FLOORS - 1) node.kind = 'rest';
      else if (f === 6) node.kind = r < 0.5 ? 'treasure' : 'event';
      else if (r < 0.46) node.kind = 'fight';
      else if (r < 0.60 && f >= 4) node.kind = 'elite';
      else if (r < 0.72) node.kind = 'event';
      else if (r < 0.84) node.kind = 'rest';
      else if (r < 0.93) node.kind = 'shop';
      else node.kind = 'treasure';
    }
  }
  // Guarantee at least one shop and one rest in the middle stretch.
  const mid = rows.slice(3, 10).flat();
  if (!mid.some((n) => n.kind === 'shop')) rng.pick(mid).kind = 'shop';
  if (!mid.some((n) => n.kind === 'rest')) rng.pick(mid).kind = 'rest';
  // Edges: each node sails to the one or two nearest nodes on the next floor,
  // then any orphan on the next floor is adopted by its nearest neighbour.
  for (let f = 0; f < FLOORS - 1; f++) {
    const here = rows[f], above = rows[f + 1];
    for (const node of here) {
      const sorted = [...above].sort((a, b) => Math.abs(a.x - node.x) - Math.abs(b.x - node.x));
      node.next = [sorted[0].col];
      if (sorted[1] && rng.next() < 0.55 && Math.abs(sorted[1].x - node.x) < 0.34) node.next.push(sorted[1].col);
      node.next.sort((a, b) => a - b);
    }
    for (const up of above) {
      if (!here.some((n) => n.next.includes(up.col))) {
        const nearest = [...here].sort((a, b) => Math.abs(a.x - up.x) - Math.abs(b.x - up.x))[0];
        nearest.next.push(up.col);
        nearest.next.sort((a, b) => a - b);
      }
    }
  }
  return rows;
}

export const NODE_META = {
  fight:    { icon: 'sword', label: 'Fight',    color: '#e8b04b' },
  elite:    { icon: 'skull', label: 'Elite',    color: '#e4572e' },
  rest:     { icon: 'flame', label: 'Rest',     color: '#7fd08a' },
  shop:     { icon: 'coin',  label: 'Shop',     color: '#ffd76a' },
  event:    { icon: 'wave',  label: 'Event',    color: '#6fc3df' },
  treasure: { icon: 'chest', label: 'Treasure', color: '#f2d38a' },
  boss:     { icon: 'bell',  label: 'The Ninth Tide', color: '#ff5d73' },
};

// ---- relics: passive keepsakes, one rule each, all applied in combat/main ----
export const RELICS = [
  { id: 'brass_key',    name: 'Brass Lighthouse Key', icon: 'key',    text: 'Start each fight with 6 Block.' },
  { id: 'gull_feather', name: 'Gull Feather',         icon: 'feather', text: 'Draw 1 extra card on turn 1.' },
  { id: 'tide_pearl',   name: 'Tide Pearl',           icon: 'pearl',  text: 'Gain 1 extra Energy on turn 1.' },
  { id: 'salt_crust',   name: 'Salt Crust',           icon: 'salt',   text: 'Heal 4 HP after each fight.' },
  { id: 'wreckers_coin', name: "Wrecker's Coin",      icon: 'coin',   text: 'Earn 25% more gold.' },
  { id: 'iron_lantern', name: 'Iron Lantern',         icon: 'lantern', text: 'Start each fight with 1 Strength.' },
  { id: 'drowned_bell', name: 'Drowned Bell',         icon: 'bell',   text: 'Elites and the boss start with 2 Vulnerable.' },
  { id: 'keepers_oath', name: "Keeper's Oath",        icon: 'oath',   text: '+12 Max HP. (Granted at once.)' },
];

export function rollRelic(rng, owned) {
  const options = RELICS.filter((r) => !owned.includes(r.id));
  return options.length ? options[rng.int(options.length)] : null;
}

// ---- shore events: a small choice, a real trade ----
export const EVENTS = [
  { id: 'wreck', title: 'The Wreck of the Paper Moon',
    body: 'A mail boat lies split on the rocks, her strongbox still chained to the mast. The tide is coming in fast.',
    choices: [
      { label: 'Force the strongbox', detail: 'Gain 90 gold. Lose 7 HP.', effect: { gold: 90, hp: -7 } },
      { label: 'Salvage her charts', detail: 'Upgrade a random card.', effect: { upgradeRandom: true } },
      { label: 'Walk on', detail: 'Nothing happens.', effect: {} },
    ] },
  { id: 'shrine', title: 'Shrine of the Low Water',
    body: 'Someone has stacked shells into a little altar. A coin slot, a candle, and a smell of rain.',
    choices: [
      { label: 'Leave an offering (40 gold)', detail: 'Heal 16 HP.', effect: { gold: -40, hp: 16 } },
      { label: 'Take the candle', detail: 'Gain a random relic. Lose 6 Max HP.', effect: { relic: true, maxHp: -6 } },
      { label: 'Bow and leave', detail: 'Nothing happens.', effect: {} },
    ] },
  { id: 'gulls', title: 'A Parliament of Gulls',
    body: 'Forty gulls stare at you from a beached buoy. One of them is holding your spare glove. A negotiation is required.',
    choices: [
      { label: 'Trade a shiny card', detail: 'Remove a random card. Gain 60 gold.', effect: { removeRandom: true, gold: 60 } },
      { label: 'Feed them your rations', detail: 'Heal 10 HP.', effect: { hp: 10 } },
      { label: 'Shoo them off', detail: 'Lose 4 HP. Gain a random card.', effect: { hp: -4, randomCard: true } },
    ] },
  { id: 'fog', title: 'The Fog That Knows Your Name',
    body: 'It says it politely, from several directions at once. It offers to carry something heavy for you.',
    choices: [
      { label: 'Give it your fear', detail: 'Upgrade 2 random cards. Lose 8 HP.', effect: { upgradeRandom: 2, hp: -8 } },
      { label: 'Give it your purse', detail: 'Lose 50 gold. Gain a random relic.', effect: { gold: -50, relic: true } },
      { label: 'Give it nothing', detail: 'Nothing happens.', effect: {} },
    ] },
];
