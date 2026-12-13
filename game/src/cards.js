// The tide-card pool: 30 original cards (attack / skill / power), each with an
// upgraded form. Effects are plain data the combat engine interprets:
//   dmg (+hits)   damage to the target (or every enemy when target is 'all')
//   block         block gained      draw / energy   cards drawn / energy gained
//   vuln / weak / poison / strength / regen / frail   status stacks applied
//   heal, gold, exhaust (card leaves the fight), retain (stays in hand)
// `art` names a little scene the renderer paints in the card's window.

export const CARDS = {
  // ---- starter deck ----
  lantern_swing: { name: 'Lantern Swing', cost: 1, type: 'attack', rarity: 'starter', target: 'enemy', art: 'lantern',
    text: 'Deal 6 damage.', dmg: 6, up: { text: 'Deal 9 damage.', dmg: 9 } },
  foam_guard: { name: 'Foam Guard', cost: 1, type: 'skill', rarity: 'starter', target: 'self', art: 'foam',
    text: 'Gain 5 Block.', block: 5, up: { text: 'Gain 8 Block.', block: 8 } },

  // ---- common attacks ----
  tide_lash: { name: 'Tide Lash', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', art: 'wave',
    text: 'Deal 8 damage. Apply 1 Vulnerable.', dmg: 8, vuln: 1, up: { text: 'Deal 11 damage. Apply 2 Vulnerable.', dmg: 11, vuln: 2 } },
  gull_dive: { name: 'Gull Dive', cost: 0, type: 'attack', rarity: 'common', target: 'enemy', art: 'gull',
    text: 'Deal 4 damage. Draw 1 card.', dmg: 4, draw: 1, up: { text: 'Deal 6 damage. Draw 1 card.', dmg: 6, draw: 1 } },
  twin_breakers: { name: 'Twin Breakers', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', art: 'wave',
    text: 'Deal 4 damage twice.', dmg: 4, hits: 2, up: { text: 'Deal 6 damage twice.', dmg: 6, hits: 2 } },
  brine_sting: { name: 'Brine Sting', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', art: 'sting',
    text: 'Deal 5 damage. Apply 3 Poison.', dmg: 5, poison: 3, up: { text: 'Deal 7 damage. Apply 5 Poison.', dmg: 7, poison: 5 } },
  anchor_drop: { name: 'Anchor Drop', cost: 2, type: 'attack', rarity: 'common', target: 'enemy', art: 'anchor',
    text: 'Deal 14 damage.', dmg: 14, up: { text: 'Deal 19 damage.', dmg: 19 } },
  cross_current: { name: 'Cross Current', cost: 1, type: 'attack', rarity: 'common', target: 'all', art: 'current',
    text: 'Deal 5 damage to ALL enemies.', dmg: 5, up: { text: 'Deal 8 damage to ALL enemies.', dmg: 8 } },
  hook_and_haul: { name: 'Hook & Haul', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', art: 'hook',
    text: 'Deal 7 damage. Gain 5 gold.', dmg: 7, gold: 5, up: { text: 'Deal 10 damage. Gain 8 gold.', dmg: 10, gold: 8 } },
  fog_blade: { name: 'Fog Blade', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', art: 'fog',
    text: 'Deal 6 damage. Apply 1 Weak.', dmg: 6, weak: 1, up: { text: 'Deal 9 damage. Apply 2 Weak.', dmg: 9, weak: 2 } },

  // ---- common skills ----
  shell_wall: { name: 'Shell Wall', cost: 1, type: 'skill', rarity: 'common', target: 'self', art: 'shell',
    text: 'Gain 8 Block.', block: 8, up: { text: 'Gain 11 Block.', block: 11 } },
  read_the_swell: { name: 'Read the Swell', cost: 1, type: 'skill', rarity: 'common', target: 'self', art: 'swell',
    text: 'Draw 2 cards.', draw: 2, up: { text: 'Draw 3 cards.', draw: 3 } },
  salt_ward: { name: 'Salt Ward', cost: 1, type: 'skill', rarity: 'common', target: 'enemy', art: 'salt',
    text: 'Apply 2 Weak and 2 Vulnerable.', weak: 2, vuln: 2, up: { text: 'Apply 3 Weak and 3 Vulnerable.', weak: 3, vuln: 3 } },
  low_tide: { name: 'Low Tide', cost: 0, type: 'skill', rarity: 'common', target: 'self', art: 'tidepool',
    text: 'Gain 4 Block. Draw 1 card.', block: 4, draw: 1, up: { text: 'Gain 6 Block. Draw 1 card.', block: 6, draw: 1 } },
  kelp_snare: { name: 'Kelp Snare', cost: 1, type: 'skill', rarity: 'common', target: 'enemy', art: 'kelp',
    text: 'Apply 4 Poison and 1 Frail.', poison: 4, frail: 1, up: { text: 'Apply 6 Poison and 2 Frail.', poison: 6, frail: 2 } },
  second_wind: { name: 'Second Wind', cost: 1, type: 'skill', rarity: 'common', target: 'self', art: 'wind',
    text: 'Gain 1 Energy. Draw 1 card. Exhaust.', energy: 1, draw: 1, exhaust: true,
    up: { text: 'Gain 2 Energy. Draw 1 card. Exhaust.', energy: 2, draw: 1, exhaust: true } },

  // ---- uncommon ----
  harpoon_line: { name: 'Harpoon Line', cost: 2, type: 'attack', rarity: 'uncommon', target: 'enemy', art: 'harpoon',
    text: 'Deal 10 damage. Apply 2 Vulnerable. Draw 1 card.', dmg: 10, vuln: 2, draw: 1,
    up: { text: 'Deal 14 damage. Apply 3 Vulnerable. Draw 1 card.', dmg: 14, vuln: 3, draw: 1 } },
  storm_surge: { name: 'Storm Surge', cost: 2, type: 'attack', rarity: 'uncommon', target: 'all', art: 'storm',
    text: 'Deal 9 damage to ALL enemies. Apply 1 Weak to ALL.', dmg: 9, weak: 1,
    up: { text: 'Deal 13 damage to ALL enemies. Apply 2 Weak to ALL.', dmg: 13, weak: 2 } },
  lighthouse_beam: { name: 'Lighthouse Beam', cost: 2, type: 'attack', rarity: 'uncommon', target: 'enemy', art: 'beam',
    text: 'Deal 16 damage. If it kills, gain 1 Energy.', dmg: 16, refundOnKill: 1,
    up: { text: 'Deal 22 damage. If it kills, gain 1 Energy.', dmg: 22, refundOnKill: 1 } },
  riptide: { name: 'Riptide', cost: 1, type: 'attack', rarity: 'uncommon', target: 'enemy', art: 'riptide',
    text: 'Deal 3 damage 3 times.', dmg: 3, hits: 3, up: { text: 'Deal 5 damage 3 times.', dmg: 5, hits: 3 } },
  iron_tide: { name: 'Iron Tide', cost: 2, type: 'skill', rarity: 'uncommon', target: 'self', art: 'iron',
    text: 'Gain 14 Block. Retain.', block: 14, retain: true, up: { text: 'Gain 19 Block. Retain.', block: 19, retain: true } },
  mending_mist: { name: 'Mending Mist', cost: 1, type: 'skill', rarity: 'uncommon', target: 'self', art: 'mist',
    text: 'Heal 5 HP. Exhaust.', heal: 5, exhaust: true, up: { text: 'Heal 8 HP. Exhaust.', heal: 8, exhaust: true } },
  chart_a_course: { name: 'Chart a Course', cost: 1, type: 'skill', rarity: 'uncommon', target: 'self', art: 'chart',
    text: 'Draw 2 cards. Gain 6 Block.', draw: 2, block: 6, up: { cost: 0, text: 'Draw 2 cards. Gain 6 Block.', draw: 2, block: 6 } },
  venomous_reef: { name: 'Venomous Reef', cost: 2, type: 'skill', rarity: 'uncommon', target: 'all', art: 'reef',
    text: 'Apply 5 Poison to ALL enemies.', poison: 5, up: { text: 'Apply 8 Poison to ALL enemies.', poison: 8 } },

  // ---- powers ----
  keepers_resolve: { name: "Keeper's Resolve", cost: 1, type: 'power', rarity: 'uncommon', target: 'self', art: 'resolve',
    text: 'Gain 2 Strength.', strength: 2, up: { text: 'Gain 3 Strength.', strength: 3 } },
  tidebound_heart: { name: 'Tidebound Heart', cost: 2, type: 'power', rarity: 'uncommon', target: 'self', art: 'heart',
    text: 'Gain 3 Regen.', regen: 3, up: { cost: 1, text: 'Gain 3 Regen.', regen: 3 } },
  storm_lantern: { name: 'Storm Lantern', cost: 2, type: 'power', rarity: 'rare', target: 'self', art: 'stormlamp',
    text: 'At the start of your turn, gain 1 Energy and 4 Block.', power: 'storm_lantern',
    up: { text: 'At the start of your turn, gain 1 Energy and 7 Block.', power: 'storm_lantern', powerBlock: 7 } },
  ninth_tide: { name: 'The Ninth Tide', cost: 3, type: 'power', rarity: 'rare', target: 'self', art: 'ninth',
    text: 'Gain 3 Strength and 2 Regen. Draw 2 cards.', strength: 3, regen: 2, draw: 2,
    up: { cost: 2, text: 'Gain 3 Strength and 2 Regen. Draw 2 cards.', strength: 3, regen: 2, draw: 2 } },
  undertow: { name: 'Undertow', cost: 2, type: 'attack', rarity: 'rare', target: 'all', art: 'undertow',
    text: 'Deal 12 damage to ALL enemies. Apply 2 Vulnerable to ALL.', dmg: 12, vuln: 2,
    up: { text: 'Deal 17 damage to ALL enemies. Apply 3 Vulnerable to ALL.', dmg: 17, vuln: 3 } },
  dawn_breaks: { name: 'Dawn Breaks', cost: 2, type: 'skill', rarity: 'rare', target: 'self', art: 'dawn',
    text: 'Heal 10 HP. Gain 10 Block. Exhaust.', heal: 10, block: 10, exhaust: true,
    up: { text: 'Heal 15 HP. Gain 14 Block. Exhaust.', heal: 15, block: 14, exhaust: true } },
};

// A card instance in a deck is { id, up } — `up` marks the upgraded printing.
export function cardDef(inst) {
  const base = CARDS[inst.id];
  if (!inst.up) return { ...base, id: inst.id, up: false };
  return { ...base, ...base.up, id: inst.id, up: true, name: base.name + '+' };
}

export const STARTER_DECK = [
  'lantern_swing', 'lantern_swing', 'lantern_swing', 'lantern_swing',
  'foam_guard', 'foam_guard', 'foam_guard', 'foam_guard',
  'tide_lash', 'low_tide',
].map((id) => ({ id, up: false }));

const POOL = Object.keys(CARDS).filter((id) => CARDS[id].rarity !== 'starter');

// Roll `n` distinct reward cards. Rarity odds shift up for elites and the boss.
export function rollRewardCards(rng, n, tier = 'normal') {
  const odds = tier === 'boss' ? [0.25, 0.45, 0.30] : tier === 'elite' ? [0.45, 0.40, 0.15] : [0.62, 0.30, 0.08];
  const picked = [];
  let guard = 0;
  while (picked.length < n && guard++ < 200) {
    const r = rng.next();
    const rarity = r < odds[0] ? 'common' : r < odds[0] + odds[1] ? 'uncommon' : 'rare';
    const options = POOL.filter((id) => CARDS[id].rarity === rarity && !picked.includes(id));
    if (!options.length) continue;
    picked.push(options[rng.int(options.length)]);
  }
  return picked.map((id) => ({ id, up: false }));
}

export const CARD_PRICE = { common: 45, uncommon: 75, rare: 150 };
