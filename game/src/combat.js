// Turn-based tide-card combat. Pure rules over the run state; every visible
// consequence is reported through the `fx` callback (damage numbers, sounds,
// screen shake) so this file never touches the canvas.
//
// Statuses: Vulnerable (+50% damage taken), Weak (-25% damage dealt),
// Frail (-25% Block gained), Poison (ticks at the start of the owner's
// turn, then fades by 1), Strength (+damage per hit), Regen (heals each turn).

import { cardDef } from './cards.js';
import { rollEncounter, rollIntent, spawnEnemy } from './enemies.js';

const HAND_MAX = 10;

export function startCombat(run, rng, kind) {
  const pack = rollEncounter(rng, run.floor, kind);
  const combat = {
    kind, floor: run.floor, turn: 1, phase: 'player',
    enemies: pack.map((id) => spawnEnemy(rng, id, run.floor)),
    draw: rng.shuffle(run.deck.map((c) => ({ ...c }))),
    hand: [], discard: [], exhausted: [],
    energy: 3, maxEnergy: 3, playerBlock: 0,
    status: { strength: 0, weak: 0, vuln: 0, frail: 0, poison: 0, regen: 0 },
    powers: [], log: [`${kind === 'boss' ? 'The bell tolls under the water…' : 'The tide brings something in.'}`],
    snap: null,
  };
  run.combat = combat;
  // Relic openers.
  if (run.relics.includes('brass_key')) combat.playerBlock += 6;
  if (run.relics.includes('iron_lantern')) combat.status.strength += 1;
  if (run.relics.includes('tide_pearl')) combat.energy += 1;
  if (run.relics.includes('drowned_bell') && kind !== 'fight') {
    for (const e of combat.enemies) e.status.vuln += 2;
  }
  for (const e of combat.enemies) rollIntent(rng, e);
  drawCards(run, rng, 5 + (run.relics.includes('gull_feather') ? 1 : 0));
  snapshot(run);
  return combat;
}

function snapshot(run) {
  const c = run.combat;
  c.snap = {
    playerWeak: c.status.weak, playerFrail: c.status.frail,
    enemyVuln: c.enemies.map((e) => e.status.vuln),
  };
}

export function drawCards(run, rng, n, fx = () => {}) {
  const c = run.combat;
  for (let i = 0; i < n; i++) {
    if (c.hand.length >= HAND_MAX) { fx({ type: 'log', text: 'Hand is full.' }); return; }
    if (!c.draw.length) {
      if (!c.discard.length) return;
      c.draw = rng.shuffle(c.discard);
      c.discard = [];
      fx({ type: 'log', text: 'The discard pile is shuffled back in.' });
    }
    c.hand.push(c.draw.pop());
    fx({ type: 'sfx', name: 'draw' });
  }
}

function damageEnemy(run, enemy, base, fx) {
  const c = run.combat;
  let dmg = base + c.status.strength;
  if (c.status.weak > 0) dmg = Math.floor(dmg * 0.75);
  if (enemy.status.vuln > 0) dmg = Math.floor(dmg * 1.5);
  dmg = Math.max(0, dmg);
  const blocked = Math.min(enemy.block, dmg);
  enemy.block -= blocked;
  const dealt = dmg - blocked;
  enemy.hp -= dealt;
  enemy.flash = 1;
  fx({ type: 'damage', who: 'enemy', index: c.enemies.indexOf(enemy), amount: dealt, blocked });
  fx({ type: 'sfx', name: 'attack' });
  if (enemy.hp <= 0 && !enemy.dead) {
    enemy.dead = true; enemy.hp = 0;
    run.stats.kills++;
    fx({ type: 'death', index: c.enemies.indexOf(enemy), name: enemy.name });
    fx({ type: 'sfx', name: 'die' });
  }
  return dealt;
}

function damagePlayer(run, base, attacker, fx) {
  const c = run.combat;
  let dmg = base + (attacker ? attacker.status.strength : 0);
  if (attacker && attacker.status.weak > 0) dmg = Math.floor(dmg * 0.75);
  if (c.status.vuln > 0) dmg = Math.floor(dmg * 1.5);
  dmg = Math.max(0, dmg);
  const blocked = Math.min(c.playerBlock, dmg);
  c.playerBlock -= blocked;
  const dealt = dmg - blocked;
  run.hp -= dealt;
  fx({ type: 'damage', who: 'player', amount: dealt, blocked });
  fx({ type: 'sfx', name: dealt > 0 ? 'hurt' : 'block' });
  if (dealt > 0) fx({ type: 'shake', amount: Math.min(10, 3 + dealt * 0.4) });
  if (run.hp <= 0) { run.hp = 0; c.phase = 'lost'; }
  return dealt;
}

function gainBlock(run, amount, fx) {
  const c = run.combat;
  const gained = c.status.frail > 0 ? Math.floor(amount * 0.75) : amount;
  c.playerBlock += gained;
  fx({ type: 'block', who: 'player', amount: gained });
  fx({ type: 'sfx', name: 'block' });
}

function applyStatuses(targetStatus, def, fx, who, index) {
  const parts = [];
  for (const key of ['vuln', 'weak', 'poison', 'frail']) {
    if (def[key]) { targetStatus[key] += def[key]; parts.push(`${key} +${def[key]}`); }
  }
  if (parts.length) fx({ type: 'status', who, index, text: parts.join(' · ') });
}

// Play hand[handIndex]. Targeted cards need a living enemy index.
// Returns { ok } or { ok:false, reason } — the UI explains refusals.
export function playCard(run, rng, handIndex, targetIndex, fx = () => {}) {
  const c = run.combat;
  if (!c || c.phase !== 'player') return { ok: false, reason: 'Not your turn.' };
  const inst = c.hand[handIndex];
  if (!inst) return { ok: false, reason: 'No such card.' };
  const def = cardDef(inst);
  if (def.cost > c.energy) return { ok: false, reason: `Needs ${def.cost} energy — you have ${c.energy}.` };
  const living = c.enemies.filter((e) => !e.dead);
  let target = null;
  if (def.target === 'enemy') {
    target = c.enemies[targetIndex];
    if (!target || target.dead) return { ok: false, reason: 'Choose a target.' };
  }
  c.energy -= def.cost;
  c.hand.splice(handIndex, 1);
  run.stats.cardsPlayed++;
  fx({ type: 'sfx', name: def.type === 'power' ? 'power' : 'play' });
  fx({ type: 'log', text: `You play ${def.name}.` });

  const victims = def.target === 'all' ? living : target ? [target] : [];
  let killedAny = false;
  if (def.dmg) {
    for (const victim of victims) {
      for (let hit = 0; hit < (def.hits || 1) && !victim.dead; hit++) {
        damageEnemy(run, victim, def.dmg, fx);
        if (victim.dead) killedAny = true;
      }
    }
  }
  for (const victim of victims) if (!victim.dead) applyStatuses(victim.status, def, fx, 'enemy', c.enemies.indexOf(victim));
  if (def.refundOnKill && killedAny) { c.energy += def.refundOnKill; fx({ type: 'energy', amount: def.refundOnKill }); }
  if (def.block) gainBlock(run, def.block, fx);
  if (def.strength) { c.status.strength += def.strength; fx({ type: 'status', who: 'player', text: `Strength +${def.strength}` }); }
  if (def.regen) { c.status.regen += def.regen; fx({ type: 'status', who: 'player', text: `Regen +${def.regen}` }); }
  if (def.heal) {
    const healed = Math.min(run.maxHp - run.hp, def.heal);
    run.hp += healed;
    fx({ type: 'heal', who: 'player', amount: healed });
    fx({ type: 'sfx', name: 'heal' });
  }
  if (def.gold) { run.gold += def.gold; fx({ type: 'gold', amount: def.gold }); fx({ type: 'sfx', name: 'coin' }); }
  if (def.energy) { c.energy += def.energy; fx({ type: 'energy', amount: def.energy }); }
  if (def.power) c.powers.push({ id: def.power, block: def.powerBlock || 4 });
  if (def.draw) drawCards(run, rng, def.draw, fx);

  if (def.type === 'power' || def.exhaust) c.exhausted.push(inst);
  else c.discard.push(inst);

  if (c.enemies.every((e) => e.dead)) c.phase = 'won';
  return { ok: true };
}

// End the player's turn: discard, let every enemy act on its shown intent,
// then open the next turn (block fades, energy refills, draw five).
export function endTurn(run, rng, fx = () => {}) {
  const c = run.combat;
  if (!c || c.phase !== 'player') return { ok: false };
  c.phase = 'enemy';
  run.stats.turns++;
  // Hand: retained cards stay, the rest go to the discard pile.
  c.hand = c.hand.filter((inst) => {
    if (cardDef(inst).retain) return true;
    c.discard.push(inst);
    return false;
  });
  // Player Weak/Frail that were already on at turn start fade now;
  // enemy Vulnerable likewise (it covered this turn's attacks).
  c.status.weak = Math.max(0, c.status.weak - Math.min(1, c.snap.playerWeak));
  c.status.frail = Math.max(0, c.status.frail - Math.min(1, c.snap.playerFrail));
  c.enemies.forEach((e, i) => { e.status.vuln = Math.max(0, e.status.vuln - Math.min(1, c.snap.enemyVuln[i] || 0)); });
  const enemySnap = c.enemies.map((e) => ({ weak: e.status.weak, frail: e.status.frail }));
  const playerVulnSnap = c.status.vuln;
  fx({ type: 'sfx', name: 'turn' });

  for (const enemy of c.enemies) {
    if (enemy.dead || c.phase === 'lost') continue;
    enemy.block = 0;
    if (enemy.status.poison > 0) {
      const tick = enemy.status.poison;
      enemy.hp -= tick;
      enemy.status.poison--;
      enemy.flash = 1;
      fx({ type: 'poison', who: 'enemy', index: c.enemies.indexOf(enemy), amount: tick });
      fx({ type: 'sfx', name: 'poison' });
      if (enemy.hp <= 0) {
        enemy.dead = true; enemy.hp = 0; run.stats.kills++;
        fx({ type: 'death', index: c.enemies.indexOf(enemy), name: enemy.name });
        continue;
      }
    }
    const move = enemy.intent;
    if (!move) continue;
    fx({ type: 'log', text: `${enemy.name}: ${describeMove(move)}.` });
    switch (move.kind) {
      case 'attack':
        for (let hit = 0; hit < (move.hits || 1) && c.phase !== 'lost'; hit++) damagePlayer(run, move.dmg, enemy, fx);
        break;
      case 'block': enemy.block += move.amount; fx({ type: 'block', who: 'enemy', index: c.enemies.indexOf(enemy), amount: move.amount }); break;
      case 'buff': enemy.status.strength += move.strength; fx({ type: 'status', who: 'enemy', index: c.enemies.indexOf(enemy), text: `Strength +${move.strength}` }); break;
      case 'debuff': applyStatuses(c.status, move, fx, 'player'); fx({ type: 'sfx', name: 'poison' }); break;
      case 'heal': {
        const healed = Math.min(enemy.maxHp - enemy.hp, move.amount);
        enemy.hp += healed;
        fx({ type: 'heal', who: 'enemy', index: c.enemies.indexOf(enemy), amount: healed });
        break;
      }
      case 'charge': fx({ type: 'log', text: `${enemy.name} gathers itself…` }); fx({ type: 'sfx', name: 'bell' }); break;
    }
  }
  // Enemy Weak/Frail fade after they have acted; player Vulnerable that
  // predates this enemy phase fades too (fresh hexes still cover next turn).
  c.enemies.forEach((e, i) => {
    e.status.weak = Math.max(0, e.status.weak - Math.min(1, enemySnap[i].weak));
    e.status.frail = Math.max(0, e.status.frail - Math.min(1, enemySnap[i].frail));
  });
  c.status.vuln = Math.max(0, c.status.vuln - Math.min(1, playerVulnSnap));

  if (c.phase === 'lost') return { ok: true };
  if (c.enemies.every((e) => e.dead)) { c.phase = 'won'; return { ok: true }; }

  // Next player turn.
  c.turn++;
  c.phase = 'player';
  c.playerBlock = 0;
  c.energy = c.maxEnergy;
  for (const power of c.powers) {
    if (power.id === 'storm_lantern') { c.energy += 1; gainBlock(run, power.block, fx); }
  }
  if (c.status.regen > 0 && run.hp < run.maxHp) {
    const healed = Math.min(run.maxHp - run.hp, c.status.regen);
    run.hp += healed;
    fx({ type: 'heal', who: 'player', amount: healed });
  }
  if (c.status.poison > 0) {
    const tick = c.status.poison;
    c.status.poison--;
    run.hp -= tick;
    fx({ type: 'poison', who: 'player', amount: tick });
    if (run.hp <= 0) { run.hp = 0; c.phase = 'lost'; return { ok: true }; }
  }
  for (const e of c.enemies) if (!e.dead) rollIntent(rng, e);
  drawCards(run, rng, 5, fx);
  snapshot(run);
  return { ok: true };
}

export function describeMove(move) {
  switch (move.kind) {
    case 'attack': return move.hits > 1 ? `attacks for ${move.dmg}×${move.hits}` : `attacks for ${move.dmg}`;
    case 'block': return `gains ${move.amount} Block`;
    case 'buff': return `gains ${move.strength} Strength`;
    case 'debuff': return 'hexes you';
    case 'heal': return `mends ${move.amount} HP`;
    case 'charge': return 'is charging something heavy';
    default: return 'waits';
  }
}
