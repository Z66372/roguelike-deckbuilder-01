// The things the tide brings in: 10 original enemies with distinct behaviour.
// Each move is data the combat engine runs and the intent bubble previews:
//   { kind:'attack', dmg, hits }  { kind:'block', amount }
//   { kind:'buff', strength }     { kind:'debuff', weak/vuln/frail/poison }
//   { kind:'heal', amount }      { kind:'charge' } — telegraphs a big hit next
// `pattern` is a weighted bag the enemy draws its next intent from; a few
// enemies follow a fixed `cycle` instead, so their rhythm can be learned.

export const ENEMIES = {
  brine_imp: { name: 'Brine Imp', hp: [24, 30], art: 'imp', hue: 168,
    pattern: [ { w: 3, move: { kind: 'attack', dmg: 6 } }, { w: 1, move: { kind: 'debuff', weak: 1 } } ] },
  kelp_lurker: { name: 'Kelp Lurker', hp: [34, 42], art: 'kelp', hue: 130,
    pattern: [ { w: 2, move: { kind: 'attack', dmg: 7 } }, { w: 2, move: { kind: 'block', amount: 8 } }, { w: 1, move: { kind: 'debuff', poison: 2 } } ] },
  gull_revenant: { name: 'Gull Revenant', hp: [26, 32], art: 'gull', hue: 210,
    cycle: [ { kind: 'attack', dmg: 4, hits: 2 }, { kind: 'attack', dmg: 9 }, { kind: 'debuff', vuln: 1 } ] },
  fog_eel: { name: 'Fog Eel', hp: [38, 46], art: 'eel', hue: 255,
    pattern: [ { w: 3, move: { kind: 'attack', dmg: 8 } }, { w: 1, move: { kind: 'debuff', frail: 1 } }, { w: 1, move: { kind: 'buff', strength: 2 } } ] },
  barnacle_brute: { name: 'Barnacle Brute', hp: [52, 62], art: 'brute', hue: 28,
    cycle: [ { kind: 'charge' }, { kind: 'attack', dmg: 16 }, { kind: 'block', amount: 10 } ] },
  coral_hexer: { name: 'Coral Hexer', hp: [36, 44], art: 'hexer', hue: 335,
    pattern: [ { w: 2, move: { kind: 'debuff', weak: 2 } }, { w: 2, move: { kind: 'attack', dmg: 7 } }, { w: 1, move: { kind: 'heal', amount: 8 } } ] },
  rust_crab: { name: 'Rust Crab', hp: [44, 54], art: 'crab', hue: 12,
    pattern: [ { w: 3, move: { kind: 'attack', dmg: 6, hits: 2 } }, { w: 2, move: { kind: 'block', amount: 12 } } ] },
  // elites
  bell_diver: { name: 'The Bell Diver', hp: [96, 108], art: 'diver', hue: 45, elite: true,
    cycle: [ { kind: 'attack', dmg: 11 }, { kind: 'debuff', vuln: 2 }, { kind: 'attack', dmg: 6, hits: 3 }, { kind: 'block', amount: 14 } ] },
  storm_herald: { name: 'Storm Herald', hp: [88, 100], art: 'herald', hue: 265, elite: true,
    pattern: [ { w: 3, move: { kind: 'attack', dmg: 10 } }, { w: 1, move: { kind: 'buff', strength: 3 } }, { w: 2, move: { kind: 'debuff', weak: 2, frail: 1 } } ] },
  // boss
  bellkeeper: { name: 'Mother of the Ninth Tide', hp: [185, 185], art: 'mother', hue: 190, boss: true,
    cycle: [ { kind: 'attack', dmg: 13 }, { kind: 'debuff', weak: 2, vuln: 1 }, { kind: 'charge' },
             { kind: 'attack', dmg: 24 }, { kind: 'attack', dmg: 7, hits: 3 }, { kind: 'block', amount: 18 } ] },
};

// Encounter tables by map depth (floor 1..13). Each entry is a pack of enemy ids.
const PACKS = {
  early: [['brine_imp'], ['kelp_lurker'], ['brine_imp', 'brine_imp'], ['gull_revenant']],
  mid: [['fog_eel'], ['rust_crab'], ['brine_imp', 'coral_hexer'], ['gull_revenant', 'kelp_lurker'], ['barnacle_brute']],
  late: [['barnacle_brute', 'brine_imp'], ['coral_hexer', 'fog_eel'], ['rust_crab', 'rust_crab'], ['gull_revenant', 'gull_revenant', 'brine_imp']],
  elite: [['bell_diver'], ['storm_herald']],
  boss: [['bellkeeper']],
};

export function rollEncounter(rng, floor, kind) {
  if (kind === 'boss') return [...PACKS.boss[0]];
  if (kind === 'elite') return [...PACKS.elite[rng.int(PACKS.elite.length)]];
  const table = floor <= 4 ? PACKS.early : floor <= 8 ? PACKS.mid : PACKS.late;
  return [...table[rng.int(table.length)]];
}

export function spawnEnemy(rng, id, floor) {
  const def = ENEMIES[id];
  const scale = 1 + Math.max(0, floor - 1) * 0.045; // the deeper the coast, the hungrier it gets
  const hp = Math.round((def.hp[0] + rng.int(def.hp[1] - def.hp[0] + 1)) * (def.boss ? 1 : scale));
  return {
    id, name: def.name, art: def.art, hue: def.hue, elite: !!def.elite, boss: !!def.boss,
    hp, maxHp: hp, block: 0,
    status: { vuln: 0, weak: 0, poison: 0, strength: 0, frail: 0 },
    cycleAt: 0, intent: null, flash: 0, dead: false,
  };
}

// Choose (and store) the enemy's next move so the intent bubble can show it.
export function rollIntent(rng, enemy) {
  const def = ENEMIES[enemy.id];
  let move;
  if (def.cycle) {
    move = def.cycle[enemy.cycleAt % def.cycle.length];
    enemy.cycleAt++;
  } else {
    const total = def.pattern.reduce((s, p) => s + p.w, 0);
    let r = rng.next() * total;
    move = def.pattern[0].move;
    for (const p of def.pattern) { r -= p.w; if (r <= 0) { move = p.move; break; } }
  }
  enemy.intent = { ...move };
  return enemy.intent;
}

// What the intent bubble says: an icon name plus a short label.
export function intentLabel(enemy) {
  const m = enemy.intent;
  if (!m) return { icon: '?', label: '' };
  switch (m.kind) {
    case 'attack': {
      const dmg = Math.max(0, m.dmg + enemy.status.strength);
      const shown = enemy.status.weak > 0 ? Math.floor(dmg * 0.75) : dmg;
      return { icon: 'sword', label: m.hits > 1 ? `${shown}×${m.hits}` : `${shown}` };
    }
    case 'block': return { icon: 'shield', label: `${m.amount}` };
    case 'buff': return { icon: 'up', label: `+${m.strength} STR` };
    case 'debuff': return { icon: 'curse', label: 'Hex' };
    case 'heal': return { icon: 'heart', label: `+${m.amount}` };
    case 'charge': return { icon: 'charge', label: '…' };
    default: return { icon: '?', label: '' };
  }
}
