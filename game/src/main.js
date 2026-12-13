// Lantern of the Ninth Tide — a roguelike deckbuilder.
// You are the lighthouse keeper. Each night the ninth tide brings things in
// from the drowned coast; chart a course across 13 floors of branching
// shore, build a deck of tide-cards, gather relics, and silence the Mother
// of the Ninth Tide before the lantern goes out.
//
// Screens: title → map → combat / rest / shop / event / treasure → reward →
// map … → victory or defeat. The run (seed included) persists in
// localStorage, as does your best score. `?shot=play|map|reward|title`
// stages deterministic scenes for the entry screenshots.

import { CARDS, CARD_PRICE, STARTER_DECK, cardDef, rollRewardCards } from './cards.js';
import { intentLabel, spawnEnemy } from './enemies.js';
import { EVENTS, NODE_META, RELICS, generateMap, makeRng, rollRelic } from './map.js';
import { endTurn, playCard, startCombat } from './combat.js';
import { H, W, button, drawCard, drawEnemyFigure, drawIcon, drawKeeper, drawScene, hpBar, panel, roundRect, statusChips, text, wrapText } from './render.js';
import { ensureAudio, isMuted, setMuted, sfx } from './audio.js';

const SAVE_KEY = 'lantern-ninth-tide-save-v1';
const BEST_KEY = 'lantern-ninth-tide-best-v1';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');

let view = { scale: 1, ox: 0, oy: 0 };
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(innerWidth * dpr);
  canvas.height = Math.floor(innerHeight * dpr);
  view.scale = Math.min(canvas.width / W, canvas.height / H);
  view.ox = (canvas.width - W * view.scale) / 2;
  view.oy = (canvas.height - H * view.scale) / 2;
}
addEventListener('resize', resize);
resize();

// ---- run state ---------------------------------------------------------------
let rng = makeRng(1);
let run = null;          // the whole run; plain JSON-safe data
let screen = 'title';    // title | map | combat | reward | rest | shop | event | treasure | choose | end
let overlay = null;      // help | deck | null
let selected = -1;       // hand index awaiting a target
let mouse = { x: -99, y: -99 };
let hits = [];           // clickable regions, rebuilt every frame
let floaters = [];
let particles = [];
let toast = '';
let toastUntil = 0;
let shake = 0;
let keeperFlash = 0;
let chooseCtx = null;    // { mode: 'upgrade'|'remove', back: 'rest'|'shop' }
let endInfo = null;      // { won, score }

function newRun(seed) {
  rng = makeRng(seed);
  run = {
    seed, hp: 75, maxHp: 75, gold: 99,
    deck: STARTER_DECK.map((c) => ({ ...c })),
    relics: [], map: generateMap(rng),
    floor: 0, col: -1, visited: [],
    combat: null, reward: null, shop: null, event: null, treasure: null,
    stats: { kills: 0, fights: 0, turns: 0, cardsPlayed: 0 },
  };
  screen = 'map';
  selected = -1;
  save();
  announce(`New run. Seed ${seed}. Choose your first landing.`);
}

function save() {
  if (SHOT || !run) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ run, screen, rngState: rng.state }));
  } catch { /* storage unavailable: the run simply will not persist */ }
}
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data.run || !data.run.map) return null;
    return data;
  } catch { return null; }
}
function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ } }
function best() {
  try { return JSON.parse(localStorage.getItem(BEST_KEY)) || { score: 0, wins: 0, runs: 0 }; }
  catch { return { score: 0, wins: 0, runs: 0 }; }
}
function recordBest(won) {
  if (SHOT) return;
  const b = best();
  b.score = Math.max(b.score, score());
  b.runs += 1;
  if (won) b.wins += 1;
  try { localStorage.setItem(BEST_KEY, JSON.stringify(b)); } catch { /* ignore */ }
}
function score() {
  if (!run) return 0;
  return run.floor * 100 + run.stats.kills * 25 + run.gold + run.hp * 5 + (endInfo?.won ? 1000 : 0);
}
function announce(msg) { statusEl.textContent = msg; }
function showToast(msg, secs = 2.6) { toast = msg; toastUntil = performance.now() / 1000 + secs; }

// ---- combat fx: rules events become numbers, sparks and sound ----------------
function enemyPositions() {
  const c = run?.combat;
  if (!c) return [];
  const n = c.enemies.length;
  const xs = n === 1 ? [860] : n === 2 ? [715, 965] : [580, 785, 990];
  return c.enemies.map((e, i) => ({ x: xs[i], y: 536, s: e.boss ? 1.28 : e.elite ? 1.12 : 0.98 }));
}
const KEEPER = { x: 248, y: 536, s: 1.18 };

function burst(x, y, color, n = 16) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 40 + Math.random() * 150;
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0.7, t: 0, color, r: 2 + Math.random() * 3 });
  }
}
function floater(x, y, str, color, size = 30) {
  floaters.push({ x: x + (Math.random() - 0.5) * 30, y, str, color, size, t: 0, life: 1.25 });
}

function handleFx(ev) {
  const pos = enemyPositions();
  switch (ev.type) {
    case 'sfx': sfx[ev.name]?.(); break;
    case 'log': if (run?.combat) { run.combat.log.push(ev.text); if (run.combat.log.length > 30) run.combat.log.shift(); } break;
    case 'shake': shake = Math.max(shake, ev.amount); break;
    case 'damage': {
      const p = ev.who === 'player' ? KEEPER : pos[ev.index];
      if (!p) break;
      if (ev.who === 'player' && ev.amount > 0) keeperFlash = 1;
      floater(p.x, p.y - 185 * (p.s || 1), ev.amount > 0 ? `-${ev.amount}` : 'Blocked', ev.amount > 0 ? (ev.who === 'player' ? '#ff8a7a' : '#ffd76a') : '#bfe6f2', ev.amount >= 14 ? 40 : 30);
      if (ev.amount > 0) burst(p.x, p.y - 90 * (p.s || 1), ev.who === 'player' ? '#ff8a7a' : '#ffd76a');
      break;
    }
    case 'poison': {
      const p = ev.who === 'player' ? KEEPER : pos[ev.index];
      if (p) floater(p.x, p.y - 185 * (p.s || 1), `-${ev.amount} poison`, '#7fd08a', 24);
      break;
    }
    case 'block': {
      const p = ev.who === 'player' ? KEEPER : pos[ev.index];
      if (p) floater(p.x, p.y - 170 * (p.s || 1), `+${ev.amount} Block`, '#8fd4ee', 23);
      break;
    }
    case 'heal': {
      const p = ev.who === 'player' ? KEEPER : pos[ev.index];
      if (p && ev.amount > 0) floater(p.x, p.y - 185 * (p.s || 1), `+${ev.amount} HP`, '#8fe3c0', 25);
      break;
    }
    case 'status': {
      const p = ev.who === 'player' ? KEEPER : pos[ev.index];
      if (p) floater(p.x, p.y - 215 * (p.s || 1), ev.text, '#d9c8ff', 21);
      break;
    }
    case 'energy': floater(96, 600, `+${ev.amount} Energy`, '#9fe8f5', 22); break;
    case 'gold': floater(96, 600, `+${ev.amount} gold`, '#ffd76a', 22); break;
    case 'death': {
      const p = pos[ev.index];
      if (p) burst(p.x, p.y - 90, '#cfe8f2', 34);
      showToast(`${ev.name} dissolves into foam.`);
      break;
    }
  }
}

// ---- flow ----------------------------------------------------------------------
function availableNodes() {
  if (!run) return [];
  if (run.floor === 0) return run.map[0].map((n) => ({ floor: 1, col: n.col }));
  const current = run.map[run.floor - 1][run.col];
  if (!current || run.floor >= 13) return [];
  return current.next.map((col) => ({ floor: run.floor + 1, col }));
}

function enterNode(floor, col) {
  const node = run.map[floor - 1][col];
  run.floor = floor; run.col = col;
  run.visited.push(`${floor}:${col}`);
  selected = -1;
  sfx.click();
  if (node.kind === 'fight' || node.kind === 'elite' || node.kind === 'boss') {
    run.stats.fights++;
    startCombat(run, rng, node.kind);
    screen = 'combat';
    if (node.kind === 'boss') { sfx.bell(); showToast('Mother of the Ninth Tide rises…', 3.4); }
    else if (node.kind === 'elite') showToast('An elite of the deep coast!', 2.8);
  } else if (node.kind === 'rest') {
    screen = 'rest';
  } else if (node.kind === 'shop') {
    const cards = rollRewardCards(rng, 3, 'elite').map((inst) => ({
      inst, price: Math.round(CARD_PRICE[CARDS[inst.id].rarity] * rng.range(0.9, 1.15)), sold: false,
    }));
    const relic = rollRelic(rng, run.relics);
    run.shop = { cards, relic: relic ? { ...relic, price: 160, sold: false } : null, removePrice: 75, removed: false };
    screen = 'shop';
  } else if (node.kind === 'event') {
    run.event = EVENTS[rng.int(EVENTS.length)];
    screen = 'event';
  } else if (node.kind === 'treasure') {
    run.treasure = { relic: rollRelic(rng, run.relics), gold: 40 + rng.int(41) };
    screen = 'treasure';
  }
  save();
}

function gainRelic(relic) {
  if (!relic || run.relics.includes(relic.id)) return;
  run.relics.push(relic.id);
  if (relic.id === 'keepers_oath') { run.maxHp += 12; run.hp += 12; }
  showToast(`Relic gained: ${relic.name}`, 3.2);
  sfx.power();
}

function finishCombat() {
  const c = run.combat;
  if (c.phase === 'lost') {
    endInfo = { won: false };
    recordBest(false);
    clearSave();
    screen = 'end';
    sfx.defeat();
    return;
  }
  if (c.kind === 'boss') {
    endInfo = { won: true };
    recordBest(true);
    clearSave();
    screen = 'end';
    sfx.victory();
    return;
  }
  if (run.relics.includes('salt_crust')) run.hp = Math.min(run.maxHp, run.hp + 4);
  let gold = c.kind === 'elite' ? 55 + rng.int(36) : 18 + rng.int(18) + run.floor;
  if (run.relics.includes('wreckers_coin')) gold = Math.round(gold * 1.25);
  run.gold += gold;
  run.reward = {
    gold,
    cards: rollRewardCards(rng, 3, c.kind),
    relic: c.kind === 'elite' ? rollRelic(rng, run.relics) : null,
    kind: c.kind,
  };
  if (run.reward.relic) gainRelic(run.reward.relic);
  run.combat = null;
  screen = 'reward';
  sfx.coin();
  save();
}

function afterCombatAction() {
  const c = run.combat;
  if (!c) return;
  if (c.phase === 'won' || c.phase === 'lost') {
    selected = -1;
    setTimeout(finishCombat, c.phase === 'won' ? 950 : 1200);
  }
  save();
}

function tryPlay(handIndex, targetIndex) {
  const c = run.combat;
  const def = cardDef(c.hand[handIndex]);
  if (def.target === 'enemy' && (targetIndex === undefined || targetIndex === null)) {
    if (def.cost > c.energy) { showToast(`Needs ${def.cost} energy — you have ${c.energy}.`); return; }
    selected = handIndex;
    sfx.click();
    return;
  }
  const res = playCard(run, rng, handIndex, targetIndex, handleFx);
  if (!res.ok) showToast(res.reason);
  selected = -1;
  afterCombatAction();
}

function doEndTurn() {
  if (screen !== 'combat' || run.combat?.phase !== 'player') return;
  selected = -1;
  endTurn(run, rng, handleFx);
  afterCombatAction();
}

function toMap() {
  screen = 'map';
  run.reward = null; run.shop = null; run.event = null; run.treasure = null;
  save();
}

function applyEventChoice(choice) {
  const e = choice.effect;
  const notes = [];
  if (e.gold) {
    if (e.gold < 0 && run.gold < -e.gold) { showToast('Not enough gold.'); return; }
    run.gold = Math.max(0, run.gold + e.gold);
    notes.push(`${e.gold > 0 ? '+' : ''}${e.gold} gold`);
  }
  if (e.hp) { run.hp = Math.max(1, Math.min(run.maxHp, run.hp + e.hp)); notes.push(`${e.hp > 0 ? '+' : ''}${e.hp} HP`); }
  if (e.maxHp) { run.maxHp = Math.max(20, run.maxHp + e.maxHp); run.hp = Math.min(run.hp, run.maxHp); notes.push(`${e.maxHp} Max HP`); }
  if (e.relic) { const r = rollRelic(rng, run.relics); if (r) { gainRelic(r); notes.push(r.name); } }
  if (e.upgradeRandom) {
    const n = e.upgradeRandom === true ? 1 : e.upgradeRandom;
    const options = run.deck.filter((c) => !c.up);
    for (let i = 0; i < n && options.length; i++) {
      const card = options.splice(rng.int(options.length), 1)[0];
      card.up = true;
      notes.push(`${CARDS[card.id].name} upgraded`);
    }
  }
  if (e.removeRandom && run.deck.length > 5) {
    const [gone] = run.deck.splice(rng.int(run.deck.length), 1);
    notes.push(`${CARDS[gone.id].name} removed`);
  }
  if (e.randomCard) {
    const [card] = rollRewardCards(rng, 1, 'elite');
    run.deck.push(card);
    notes.push(`gained ${CARDS[card.id].name}`);
  }
  sfx.heal();
  showToast(notes.length ? notes.join(' · ') : 'The shore keeps its secrets.', 3.4);
  toMap();
}

// ---- drawing -------------------------------------------------------------------
function hit(x, y, w, h, action, data) { hits.push({ x, y, w, h, action, data }); }
function isHover(x, y, w, h) { return mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h; }

function drawTopBar() {
  if (!run) return;
  panel(ctx, 0, -16, W, 64, { r: 0, fill: 'rgba(5,20,32,0.92)' });
  drawIcon(ctx, 'heart', 34, 16, 1.05, '#ff8a7a');
  hpBar(ctx, 56, 5, 190, 22, run.hp, run.maxHp);
  drawIcon(ctx, 'coin', 278, 16, 1.05, '#ffd76a');
  text(ctx, `${run.gold}`, 300, 17, { size: 18, align: 'left', weight: 800, font: 'Verdana, sans-serif' });
  drawIcon(ctx, 'wave', 392, 16, 1.0, '#6fc3df');
  text(ctx, run.floor === 0 ? 'The shore' : `Floor ${run.floor} / 13`, 416, 17, { size: 17, align: 'left' });
  // relics
  run.relics.forEach((id, i) => {
    const relic = RELICS.find((r) => r.id === id);
    const x = 590 + i * 42;
    ctx.fillStyle = 'rgba(30,60,82,0.9)';
    ctx.beginPath(); ctx.arc(x, 16, 16, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,215,106,0.6)'; ctx.lineWidth = 1.4; ctx.stroke();
    drawIcon(ctx, relic.icon, x, 16, 0.92, '#ffd76a');
    hit(x - 17, -1, 34, 34, 'relic', relic);
  });
  // deck / help / mute
  const deckLabel = `Deck ${run.deck.length}`;
  button(ctx, 1012, 2, 108, 32, deckLabel, { hover: isHover(1012, 2, 108, 32), size: 15 });
  hit(1012, 2, 108, 32, 'deck');
  button(ctx, 1130, 2, 52, 32, '?', { hover: isHover(1130, 2, 52, 32), size: 17 });
  hit(1130, 2, 52, 32, 'help');
  button(ctx, 1192, 2, 62, 32, isMuted() ? 'Muted' : 'Sound', { hover: isHover(1192, 2, 62, 32), size: 13.5 });
  hit(1192, 2, 62, 32, 'mute');
}

function drawTitle(time) {
  drawScene(ctx, time, { title: true });
  drawKeeper(ctx, 300, 640, 1.5, time);
  const ghost = { art: 'mother', hue: 190, flash: 0 };
  ctx.save(); ctx.globalAlpha = 0.85;
  drawEnemyFigure(ctx, ghost, 1020, 650, 1.35, time);
  ctx.restore();
  text(ctx, 'LANTERN OF THE', W / 2, 118, { size: 30, color: '#bfe0ee', weight: 600 });
  ctx.save();
  ctx.shadowColor = 'rgba(255,200,90,0.55)'; ctx.shadowBlur = 26;
  text(ctx, 'NINTH TIDE', W / 2, 188, { size: 92, color: '#fdf3d8', weight: 800 });
  ctx.restore();
  text(ctx, 'A roguelike deckbuilder of tide-cards, relics and one stubborn light.', W / 2, 248, { size: 20, color: '#cfe6f0', weight: 500 });
  const saved = SHOT ? null : loadSave();
  const bx = W / 2 - 150;
  let by = 300;
  if (saved) {
    button(ctx, bx, by, 300, 56, `Continue — Floor ${saved.run.floor || 1}`, { hover: isHover(bx, by, 300, 56), primary: true, size: 20 });
    hit(bx, by, 300, 56, 'continue');
    by += 72;
  }
  button(ctx, bx, by, 300, 56, saved ? 'New Run' : 'Begin the Night Watch', { hover: isHover(bx, by, 300, 56), primary: !saved, size: 20 });
  hit(bx, by, 300, 56, 'new');
  by += 72;
  button(ctx, bx, by, 300, 50, 'How to Play', { hover: isHover(bx, by, 300, 50), size: 18 });
  hit(bx, by, 300, 50, 'help');
  const b = best();
  if (b.runs > 0 || SHOT) {
    text(ctx, `Best score ${SHOT ? 2410 : b.score} · Nights survived ${SHOT ? 1 : b.wins} · Runs ${SHOT ? 3 : b.runs}`, W / 2, by + 86, { size: 16, color: '#9fc4d6' });
  }
  text(ctx, 'Click cards to play them · Space ends your turn · H help · M mute', W / 2, 762, { size: 15.5, color: 'rgba(207,230,240,0.85)' });
}

function nodeXY(node) {
  return { x: 250 + node.x * 790, y: 692 - (node.floor - 1) * 42 };
}

function drawMap(time) {
  drawScene(ctx, time, { dim: 0.34 });
  panel(ctx, 150, 58, 980, 706, { fill: 'rgba(7,26,40,0.82)' });
  text(ctx, 'Chart of the Drowned Coast', W / 2, 92, { size: 30, color: '#fdf3d8', weight: 700 });
  text(ctx, run.floor === 0 ? 'Choose where you make landfall.' : 'Choose your next landing. Every path ends at the bell.', W / 2, 120, { size: 16.5, color: '#b9d6e4', weight: 500 });
  const avail = new Set(availableNodes().map((n) => `${n.floor}:${n.col}`));
  // edges
  for (const row of run.map) for (const node of row) {
    const a = nodeXY(node);
    for (const col of node.next) {
      const b = nodeXY(run.map[node.floor][col]);
      const isAvail = avail.has(`${node.floor + 1}:${col}`) && run.floor === node.floor && run.col === node.col;
      const walked = run.visited.includes(`${node.floor}:${node.col}`) && run.visited.includes(`${node.floor + 1}:${col}`);
      ctx.strokeStyle = walked ? 'rgba(255,215,106,0.9)' : isAvail ? 'rgba(255,215,106,0.75)' : 'rgba(150,195,215,0.34)';
      ctx.lineWidth = walked || isAvail ? 3.4 : 2;
      ctx.setLineDash(walked || isAvail ? [] : [5, 6]);
      ctx.beginPath(); ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 - 8, b.x, b.y);
      ctx.stroke(); ctx.setLineDash([]);
    }
  }
  // nodes
  for (const row of run.map) for (const node of row) {
    const { x, y } = nodeXY(node);
    const meta = NODE_META[node.kind];
    const isAvail = avail.has(`${node.floor}:${node.col}`);
    const isCurrent = run.floor === node.floor && run.col === node.col;
    const isVisited = run.visited.includes(`${node.floor}:${node.col}`);
    const r = node.kind === 'boss' ? 30 : 18;
    if (isAvail) {
      const pulse = 1 + Math.sin(time * 3.4) * 0.1;
      ctx.strokeStyle = 'rgba(255,215,106,0.95)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, r * 1.32 * pulse, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = isVisited && !isCurrent ? 'rgba(24,44,58,0.95)' : 'rgba(13,38,56,0.97)';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = isCurrent ? '#ffffff' : meta.color;
    ctx.lineWidth = isCurrent ? 3.4 : 2.2; ctx.stroke();
    drawIcon(ctx, meta.icon, x, y, node.kind === 'boss' ? 1.7 : 1.12, isVisited && !isCurrent ? '#7d97a6' : meta.color);
    if (node.kind === 'boss') text(ctx, 'MOTHER OF THE NINTH TIDE', x, y - 44, { size: 16, color: '#ff9db0', weight: 800, font: 'Verdana, sans-serif' });
    else if (isAvail || isHover(x - r, y - r, r * 2, r * 2)) {
      text(ctx, meta.label, x, y - r - 13, { size: 14.5, color: '#fdf3d8', weight: 700 });
    }
    if (isCurrent) drawKeeper(ctx, x - 34, y + 16, 0.34, time);
    if (isAvail) hit(x - r - 6, y - r - 6, (r + 6) * 2, (r + 6) * 2, 'node', { floor: node.floor, col: node.col });
  }
  // legend
  const kinds = ['fight', 'elite', 'rest', 'shop', 'event', 'treasure'];
  kinds.forEach((kind, i) => {
    const x = 330 + i * 118, y = 742;
    drawIcon(ctx, NODE_META[kind].icon, x, y, 0.95, NODE_META[kind].color);
    text(ctx, NODE_META[kind].label, x + 16, y + 1, { size: 14.5, align: 'left', color: '#cfe6f0' });
  });
  drawTopBar();
}

function drawCombat(time) {
  const c = run.combat;
  drawScene(ctx, time);
  const pos = enemyPositions();
  // keeper
  drawKeeper(ctx, KEEPER.x, KEEPER.y, KEEPER.s, time, keeperFlash);
  text(ctx, 'The Keeper', KEEPER.x, KEEPER.y + 26, { size: 16.5, color: '#fdf3d8', weight: 700 });
  hpBar(ctx, KEEPER.x - 82, KEEPER.y + 38, 164, 21, run.hp, run.maxHp, c.playerBlock);
  // enemies
  c.enemies.forEach((enemy, i) => {
    const p = pos[i];
    if (enemy.dead) return;
    if (selected >= 0) {
      ctx.strokeStyle = `rgba(255,215,106,${0.65 + Math.sin(time * 5) * 0.3})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(p.x, p.y - 82 * p.s, 86 * p.s, 104 * p.s, 0, 0, Math.PI * 2); ctx.stroke();
    }
    drawEnemyFigure(ctx, enemy, p.x, p.y, p.s, time);
    // intent bubble
    const intent = intentLabel(enemy);
    const iy = p.y - 196 * p.s - (enemy.boss ? 52 : 0);
    const labelW = intent.label ? 34 + intent.label.length * 11 : 44;
    ctx.fillStyle = intent.icon === 'sword' ? 'rgba(94,26,22,0.94)' : 'rgba(10,34,50,0.94)';
    roundRect(ctx, p.x - labelW / 2, iy - 19, labelW, 38, 19); ctx.fill();
    ctx.strokeStyle = intent.icon === 'sword' ? '#ff9d7a' : '#8fd4ee'; ctx.lineWidth = 1.8;
    roundRect(ctx, p.x - labelW / 2, iy - 19, labelW, 38, 19); ctx.stroke();
    drawIcon(ctx, intent.icon, p.x - labelW / 2 + 21, iy, 1.05, intent.icon === 'sword' ? '#ffb59d' : '#bfe6f2');
    if (intent.label) text(ctx, intent.label, p.x + 13, iy + 1, { size: 18, weight: 800, font: 'Verdana, sans-serif' });
    text(ctx, enemy.name, p.x, p.y + 26, { size: enemy.boss ? 19 : 16.5, color: enemy.elite || enemy.boss ? '#ffb59d' : '#fdf3d8', weight: 700 });
    hpBar(ctx, p.x - 82, p.y + 38, 164, 21, enemy.hp, enemy.maxHp, enemy.block);
    hit(p.x - 88 * p.s, p.y - 190 * p.s, 176 * p.s, 210 * p.s, 'enemy', i);
  });
  // turn banner + log
  text(ctx, c.phase === 'player' ? `Turn ${c.turn} — your move` : c.phase === 'won' ? 'The tide recedes…' : 'The lantern gutters…',
    W / 2, 72, { size: 19, color: '#fdf3d8', weight: 700 });
  const lastLog = c.log[c.log.length - 1];
  if (lastLog) text(ctx, lastLog, W / 2, 98, { size: 15, color: 'rgba(207,230,240,0.9)', weight: 500 });

  // energy orb
  const ex = 96, ey = 688;
  const eg = ctx.createRadialGradient(ex - 12, ey - 14, 6, ex, ey, 48);
  eg.addColorStop(0, '#bdf0fa'); eg.addColorStop(0.55, '#2e9db8'); eg.addColorStop(1, '#14586e');
  ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(ex, ey, 44, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#d8f4fc'; ctx.lineWidth = 2.4; ctx.stroke();
  drawIcon(ctx, 'energy', ex - 20, ey - 16, 0.95, 'rgba(255,255,255,0.85)');
  text(ctx, `${c.energy}/${c.maxEnergy}`, ex + 6, ey + 8, { size: 30, weight: 800, font: 'Verdana, sans-serif' });
  text(ctx, 'ENERGY', ex, ey + 58, { size: 13, color: '#bfe0ee', weight: 700, font: 'Verdana, sans-serif' });

  // draw / discard piles
  drawPile(196, 706, c.draw.length, 'DRAW');
  drawPile(1084, 706, c.discard.length, 'DISCARD');
  if (c.exhausted.length) text(ctx, `Exhausted ${c.exhausted.length}`, 1084, 640, { size: 13.5, color: '#9fc4d6' });

  // end turn
  const canEnd = c.phase === 'player';
  button(ctx, 1068, 440, 184, 54, 'End Turn  ⏎', { hover: canEnd && isHover(1068, 440, 184, 54), primary: canEnd, disabled: !canEnd, size: 20 });
  if (canEnd) hit(1068, 440, 184, 54, 'endturn');

  // hand, fanned
  const n = c.hand.length;
  const spacing = n <= 1 ? 0 : Math.min(122, 700 / (n - 1 || 1));
  const startX = W / 2 - (spacing * (n - 1)) / 2;
  let hoverIndex = -1;
  c.hand.forEach((inst, i) => {
    const x = startX + i * spacing, y = 714;
    if (isHover(x - 62, y - 96, 124, 192)) hoverIndex = i;
  });
  c.hand.forEach((inst, i) => {
    const def = cardDef(inst);
    const isSel = i === selected;
    const isHov = i === hoverIndex && selected < 0;
    const x = startX + i * spacing;
    const y = isSel ? 618 : isHov ? 640 : 714 + Math.abs(i - (n - 1) / 2) * 7;
    const w = isSel || isHov ? 162 : 138;
    const angle = isSel || isHov ? 0 : (i - (n - 1) / 2) * 0.05;
    drawCard(ctx, def, x, y, w, { angle, hover: isHov, selected: isSel, affordable: def.cost <= c.energy, time });
    text(ctx, `${i + 1}`, x - w / 2 + 12, y + w * 0.71 - 12, { size: 13, color: 'rgba(44,36,23,0.75)', weight: 800, font: 'Verdana, sans-serif' });
    hit(x - 64, (isSel ? 618 : 714) - 100, 128, 200, 'card', i);
  });
  statusChips(ctx, c.status, KEEPER.x, KEEPER.y + 66);
  c.enemies.forEach((enemy, i) => { if (!enemy.dead) statusChips(ctx, enemy.status, pos[i].x, pos[i].y + 66); });
  if (selected >= 0) {
    const fromX = startX + selected * spacing, fromY = 540;
    ctx.strokeStyle = 'rgba(255,215,106,0.95)'; ctx.lineWidth = 3.4; ctx.setLineDash([9, 7]);
    ctx.beginPath(); ctx.moveTo(fromX, fromY);
    ctx.quadraticCurveTo((fromX + mouse.x) / 2, Math.min(fromY, mouse.y) - 90, mouse.x, mouse.y);
    ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 7, 0, Math.PI * 2); ctx.fill();
    text(ctx, 'Click an enemy to strike — right-click or Esc to cancel', W / 2, 128, { size: 16, color: '#ffd76a', weight: 700 });
  }
  drawTopBar();
}

function drawPile(x, y, count, label) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(label === 'DRAW' ? -0.06 : 0.06);
  ctx.fillStyle = '#173d57'; roundRect(ctx, -33, -47, 66, 94, 8); ctx.fill();
  ctx.strokeStyle = '#8fd4ee'; ctx.lineWidth = 2; roundRect(ctx, -33, -47, 66, 94, 8); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,215,106,0.8)'; ctx.lineWidth = 1.6;
  roundRect(ctx, -26, -40, 52, 80, 6); ctx.stroke();
  drawIcon(ctx, 'lantern', 0, -8, 1.5, '#ffd76a');
  drawIcon(ctx, 'wave', 0, 24, 1.1, '#8fd4ee');
  ctx.restore();
  ctx.fillStyle = 'rgba(8,28,42,0.95)';
  ctx.beginPath(); ctx.arc(x + 30, y - 42, 16, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#bfe6f2'; ctx.lineWidth = 1.6; ctx.stroke();
  text(ctx, `${count}`, x + 30, y - 41, { size: 16, weight: 800, font: 'Verdana, sans-serif' });
  text(ctx, label, x, y + 62, { size: 12.5, color: '#bfe0ee', weight: 700, font: 'Verdana, sans-serif' });
}

function drawReward(time) {
  drawScene(ctx, time, { dim: 0.42 });
  drawKeeper(ctx, 210, 610, 1.25, time);
  panel(ctx, 300, 96, 680, 600);
  text(ctx, run.reward.kind === 'elite' ? 'Elite felled!' : 'The tide recedes', W / 2, 150, { size: 38, color: '#fdf3d8', weight: 800 });
  drawIcon(ctx, 'coin', W / 2 - 86, 196, 1.1, '#ffd76a');
  text(ctx, `+${run.reward.gold} gold salvaged`, W / 2 + 16, 197, { size: 20, color: '#ffd76a', weight: 700 });
  if (run.reward.relic) {
    const r = run.reward.relic;
    drawIcon(ctx, r.icon, 392, 238, 1.15, '#ffd76a');
    text(ctx, `${r.name} — ${r.text}`, 420, 239, { size: 17, align: 'left', color: '#ffe9b8', weight: 600 });
  }
  text(ctx, 'Choose a card for your deck', W / 2, 288, { size: 21, color: '#cfe6f0', weight: 600 });
  run.reward.cards.forEach((inst, i) => {
    const x = W / 2 + (i - 1) * 212, y = 452;
    const hov = isHover(x - 84, y - 120, 168, 240);
    drawCard(ctx, cardDef(inst), x, hov ? y - 14 : y, hov ? 178 : 168, { hover: hov, time });
    hit(x - 86, y - 122, 172, 244, 'reward-card', i);
  });
  button(ctx, W / 2 - 110, 618, 220, 50, 'Skip — take none', { hover: isHover(W / 2 - 110, 618, 220, 50), size: 17 });
  hit(W / 2 - 110, 618, 220, 50, 'reward-skip');
  drawTopBar();
}

function drawRest(time) {
  drawScene(ctx, time, { dim: 0.3 });
  drawKeeper(ctx, 300, 620, 1.35, time);
  // campfire
  const fx0 = 470, fy0 = 622;
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i === 2 ? '#ffd76a' : i === 1 ? '#f08a3c' : '#d95f2e';
    ctx.beginPath();
    ctx.moveTo(fx0 - 26 + i * 7, fy0);
    ctx.quadraticCurveTo(fx0, fy0 - 78 + i * 18 + Math.sin(time * 7 + i * 2) * 7, fx0 + 26 - i * 7, fy0);
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = '#5a4230'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(fx0 - 34, fy0 + 8); ctx.lineTo(fx0 + 30, fy0 - 4);
  ctx.moveTo(fx0 + 34, fy0 + 8); ctx.lineTo(fx0 - 28, fy0 - 4); ctx.stroke();
  panel(ctx, 590, 150, 520, 470);
  text(ctx, 'A Sheltered Cove', 850, 208, { size: 36, color: '#fdf3d8', weight: 800 });
  text(ctx, 'Dry rock, a small fire, the lantern turned low.', 850, 246, { size: 17.5, color: '#b9d6e4', weight: 500 });
  const heal = Math.floor(run.maxHp * 0.3);
  const options = [
    { action: 'rest-heal', title: 'Rest', detail: `Heal ${heal} HP (30% of max).`, icon: 'flame' },
    { action: 'rest-upgrade', title: 'Tend the Lantern', detail: 'Upgrade a card in your deck.', icon: 'lantern' },
  ];
  options.forEach((opt, i) => {
    const x = 640, y = 300 + i * 138, w = 420, h = 116;
    const hov = isHover(x, y, w, h);
    panel(ctx, x, y, w, h, { fill: hov ? 'rgba(28,66,92,0.95)' : 'rgba(13,40,58,0.95)', stroke: hov ? '#ffd76a' : 'rgba(140,200,220,0.4)' });
    drawIcon(ctx, opt.icon, x + 52, y + h / 2, 2.0, '#ffd76a');
    text(ctx, opt.title, x + 96, y + 40, { size: 24, align: 'left', color: '#fdf3d8', weight: 700 });
    text(ctx, opt.detail, x + 96, y + 76, { size: 16.5, align: 'left', color: '#b9d6e4', weight: 500 });
    hit(x, y, w, h, opt.action);
  });
  drawTopBar();
}

function drawShop(time) {
  drawScene(ctx, time, { dim: 0.36 });
  panel(ctx, 120, 70, 1040, 650);
  text(ctx, "The Wrecker's Stall", W / 2, 122, { size: 36, color: '#fdf3d8', weight: 800 });
  text(ctx, '"Everything washed up, everything priced. No refunds from the sea."', W / 2, 156, { size: 16.5, color: '#b9d6e4', weight: 500 });
  run.shop.cards.forEach((offer, i) => {
    const x = 330 + i * 240, y = 356;
    const hov = !offer.sold && isHover(x - 82, y - 118, 164, 236);
    drawCard(ctx, cardDef(offer.inst), x, hov ? y - 10 : y, 164, { hover: hov, affordable: run.gold >= offer.price && !offer.sold, time });
    if (offer.sold) text(ctx, 'SOLD', x, y, { size: 30, color: '#ff8a7a', weight: 800, font: 'Verdana, sans-serif' });
    else {
      drawIcon(ctx, 'coin', x - 30, y + 142, 1.0, '#ffd76a');
      text(ctx, `${offer.price}`, x + 8, y + 143, { size: 20, color: run.gold >= offer.price ? '#ffd76a' : '#ff8a7a', weight: 800, font: 'Verdana, sans-serif' });
      hit(x - 84, y - 120, 168, 280, 'shop-card', i);
    }
  });
  // relic + removal row
  const ry = 566;
  if (run.shop.relic) {
    const r = run.shop.relic;
    const hov = !r.sold && isHover(210, ry, 420, 104);
    panel(ctx, 210, ry, 420, 104, { fill: hov ? 'rgba(28,66,92,0.95)' : 'rgba(13,40,58,0.95)', stroke: hov ? '#ffd76a' : 'rgba(140,200,220,0.4)' });
    drawIcon(ctx, r.icon, 262, ry + 52, 1.9, '#ffd76a');
    text(ctx, r.sold ? `${r.name} — SOLD` : r.name, 302, ry + 34, { size: 20, align: 'left', color: '#fdf3d8', weight: 700 });
    text(ctx, r.text, 302, ry + 62, { size: 15, align: 'left', color: '#b9d6e4', weight: 500 });
    if (!r.sold) {
      text(ctx, `${r.price} gold`, 302, ry + 86, { size: 15.5, align: 'left', color: run.gold >= r.price ? '#ffd76a' : '#ff8a7a', weight: 800, font: 'Verdana, sans-serif' });
      hit(210, ry, 420, 104, 'shop-relic');
    }
  }
  const rem = run.shop;
  const hovR = !rem.removed && isHover(670, ry, 400, 104);
  panel(ctx, 670, ry, 400, 104, { fill: hovR ? 'rgba(28,66,92,0.95)' : 'rgba(13,40,58,0.95)', stroke: hovR ? '#ffd76a' : 'rgba(140,200,220,0.4)' });
  drawIcon(ctx, 'curse', 722, ry + 52, 1.9, '#b9a7ff');
  text(ctx, rem.removed ? 'Card removal — used' : 'Remove a card', 762, ry + 34, { size: 20, align: 'left', color: '#fdf3d8', weight: 700 });
  text(ctx, 'The sea takes one card from your deck.', 762, ry + 62, { size: 15, align: 'left', color: '#b9d6e4', weight: 500 });
  if (!rem.removed) {
    text(ctx, `${rem.removePrice} gold`, 762, ry + 86, { size: 15.5, align: 'left', color: run.gold >= rem.removePrice ? '#ffd76a' : '#ff8a7a', weight: 800, font: 'Verdana, sans-serif' });
    hit(670, ry, 400, 104, 'shop-remove');
  }
  button(ctx, W / 2 - 110, 694, 220, 50, 'Leave the stall', { hover: isHover(W / 2 - 110, 694, 220, 50), primary: true, size: 17 });
  hit(W / 2 - 110, 694, 220, 50, 'leave');
  drawTopBar();
}

function drawEvent(time) {
  drawScene(ctx, time, { dim: 0.36 });
  drawKeeper(ctx, 230, 620, 1.3, time);
  panel(ctx, 380, 110, 640, 560);
  text(ctx, run.event.title, 700, 172, { size: 33, color: '#fdf3d8', weight: 800 });
  wrapText(ctx, run.event.body, 700, 222, 540, 27, { size: 18.5, color: '#cfe6f0', weight: 500 });
  run.event.choices.forEach((choice, i) => {
    const x = 440, y = 330 + i * 104, w = 520, h = 86;
    const hov = isHover(x, y, w, h);
    panel(ctx, x, y, w, h, { fill: hov ? 'rgba(28,66,92,0.95)' : 'rgba(13,40,58,0.95)', stroke: hov ? '#ffd76a' : 'rgba(140,200,220,0.4)' });
    text(ctx, choice.label, x + 28, y + 30, { size: 20.5, align: 'left', color: '#fdf3d8', weight: 700 });
    text(ctx, choice.detail, x + 28, y + 58, { size: 15.5, align: 'left', color: '#b9d6e4', weight: 500 });
    hit(x, y, w, h, 'event-choice', i);
  });
  drawTopBar();
}

function drawTreasure(time) {
  drawScene(ctx, time, { dim: 0.3 });
  drawKeeper(ctx, 330, 620, 1.35, time);
  // chest
  const cx = 640, cy = 560;
  const glow = ctx.createRadialGradient(cx, cy - 40, 8, cx, cy - 40, 190);
  glow.addColorStop(0, 'rgba(255,220,140,0.55)'); glow.addColorStop(1, 'rgba(255,220,140,0)');
  ctx.fillStyle = glow; ctx.fillRect(cx - 190, cy - 230, 380, 380);
  ctx.fillStyle = '#6e4a2a'; roundRect(ctx, cx - 95, cy - 44, 190, 92, 10); ctx.fill();
  ctx.fillStyle = '#82582f';
  ctx.beginPath(); ctx.arc(cx, cy - 44, 95, Math.PI, 0); ctx.lineTo(cx + 95, cy - 44); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3c3c44'; ctx.fillRect(cx - 98, cy - 50, 196, 13);
  ctx.fillStyle = '#ffd76a'; roundRect(ctx, cx - 15, cy - 58, 30, 40, 5); ctx.fill();
  drawIcon(ctx, 'key', cx, cy - 38, 1.15, '#6e5226');
  panel(ctx, 430, 130, 420, 250);
  text(ctx, 'A Washed-Up Strongbox', W / 2, 182, { size: 30, color: '#fdf3d8', weight: 800 });
  drawIcon(ctx, 'coin', W / 2 - 70, 232, 1.1, '#ffd76a');
  text(ctx, `+${run.treasure.gold} gold`, W / 2 + 14, 233, { size: 21, color: '#ffd76a', weight: 700 });
  if (run.treasure.relic) {
    drawIcon(ctx, run.treasure.relic.icon, W / 2 - 150, 282, 1.2, '#ffd76a');
    text(ctx, run.treasure.relic.name, W / 2 + 12, 276, { size: 20, color: '#ffe9b8', weight: 700 });
    text(ctx, run.treasure.relic.text, W / 2, 308, { size: 15.5, color: '#b9d6e4', weight: 500 });
  }
  button(ctx, W / 2 - 120, 664, 240, 54, 'Take it all', { hover: isHover(W / 2 - 120, 664, 240, 54), primary: true, size: 19 });
  hit(W / 2 - 120, 664, 240, 54, 'treasure-take');
  drawTopBar();
}

function drawChoose(time) {
  drawScene(ctx, time, { dim: 0.45 });
  const upgrading = chooseCtx.mode === 'upgrade';
  text(ctx, upgrading ? 'Choose a card to upgrade' : 'Choose a card to remove', W / 2, 84, { size: 34, color: '#fdf3d8', weight: 800 });
  text(ctx, upgrading ? 'Upgraded cards are stronger — the lantern burns brighter.' : 'It sinks without a ripple. Your deck is leaner for it.', W / 2, 118, { size: 17, color: '#b9d6e4', weight: 500 });
  const cols = 8, cw = 126, ch = 179, gapX = 14, gapY = 16;
  const totalW = cols * cw + (cols - 1) * gapX;
  run.deck.forEach((inst, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    const x = (W - totalW) / 2 + col * (cw + gapX) + cw / 2;
    const y = 232 + row * (ch + gapY);
    const eligible = upgrading ? !inst.up : true;
    const hov = eligible && isHover(x - cw / 2, y - ch / 2, cw, ch);
    const def = cardDef(upgrading && eligible && hov ? { ...inst, up: true } : inst);
    drawCard(ctx, def, x, hov ? y - 8 : y, cw, { hover: hov, affordable: eligible, time });
    if (eligible) hit(x - cw / 2, y - ch / 2, cw, ch, 'choose-card', i);
  });
  button(ctx, W / 2 - 100, 724, 200, 48, 'Back', { hover: isHover(W / 2 - 100, 724, 200, 48), size: 17 });
  hit(W / 2 - 100, 724, 200, 48, 'choose-back');
  drawTopBar();
}

function drawEnd(time) {
  drawScene(ctx, time, { title: endInfo.won, dim: endInfo.won ? 0.12 : 0.5 });
  drawKeeper(ctx, 330, 630, 1.45, time);
  if (!endInfo.won) drawEnemyFigure(ctx, { art: 'mother', hue: 190, flash: 0 }, 950, 640, 1.2, time);
  panel(ctx, 400, 120, 480, 470);
  text(ctx, endInfo.won ? 'DAWN BREAKS' : 'THE LIGHT GOES OUT', W / 2, 190, { size: 42, color: endInfo.won ? '#ffe9b8' : '#ff9db0', weight: 800 });
  wrapText(ctx, endInfo.won
    ? 'The bell sinks silent. The coast exhales, the gulls return, and the lantern — your lantern — is still burning.'
    : 'The ninth tide takes the rock, the stairs, the lamp room. Somewhere under the water, a bell is still tolling.',
    W / 2, 246, 400, 27, { size: 17.5, color: '#cfe6f0', weight: 500 });
  const rows = [
    ['Floors charted', `${run.floor} / 13`],
    ['Things dissolved', `${run.stats.kills}`],
    ['Cards played', `${run.stats.cardsPlayed}`],
    ['Deck size', `${run.deck.length}`],
    ['Relics kept', `${run.relics.length}`],
    ['Score', `${score()}`],
  ];
  rows.forEach(([label, value], i) => {
    const y = 356 + i * 34;
    text(ctx, label, 480, y, { size: 17, align: 'left', color: '#b9d6e4' });
    text(ctx, value, 800, y, { size: 17, align: 'right', color: '#fdf3d8', weight: 800, font: 'Verdana, sans-serif' });
  });
  button(ctx, W / 2 - 230, 616, 220, 54, 'New Run', { hover: isHover(W / 2 - 230, 616, 220, 54), primary: true, size: 19 });
  hit(W / 2 - 230, 616, 220, 54, 'new');
  button(ctx, W / 2 + 10, 616, 220, 54, 'Title', { hover: isHover(W / 2 + 10, 616, 220, 54), size: 19 });
  hit(W / 2 + 10, 616, 220, 54, 'title');
}

function drawHelp() {
  ctx.fillStyle = 'rgba(3,14,24,0.72)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 290, 70, 700, 660);
  text(ctx, 'How to Keep the Light', W / 2, 122, { size: 34, color: '#fdf3d8', weight: 800 });
  const lines = [
    ['The chart', 'Sail floor by floor up the drowned coast. Gold-ringed landings are reachable; every path ends at the Mother of the Ninth Tide on floor 13.'],
    ['Combat', 'Each turn you draw 5 cards and gain 3 Energy. Click a card to play it; cards with a target then ask you to click an enemy. Numbers 1–9 select cards, Space or E ends the turn.'],
    ['Intents', 'The bubble over each enemy is its next move: a sword with damage, a shield, a hex, a charge. Plan your Block around it. Block fades at the start of your turn.'],
    ['Statuses', 'Vulnerable: +50% damage taken. Weak: −25% damage dealt. Frail: −25% Block gained. Poison: ticks each turn, then fades. Strength: +damage per hit. Regen: heals each turn.'],
    ['Growing stronger', 'After a fight, pick 1 of 3 cards (or skip). Elites and strongboxes grant relics. Rest to heal or upgrade a card; shops sell cards, relics and card removal.'],
    ['Keys', '1–9 cards · Space/E end turn · D deck · H help · M mute · Esc cancel/close. Progress and best score are saved in this browser.'],
  ];
  let y = 172;
  for (const [head, body] of lines) {
    text(ctx, head, 340, y, { size: 19, align: 'left', color: '#ffd76a', weight: 700 });
    const used = wrapText(ctx, body, 340, y + 28, 600, 23, { size: 16, align: 'left', color: '#dcecf4', weight: 500 });
    y += 44 + used * 23;
  }
  button(ctx, W / 2 - 100, 664, 200, 48, 'Close', { hover: isHover(W / 2 - 100, 664, 200, 48), primary: true, size: 17 });
  hit(W / 2 - 100, 664, 200, 48, 'close-overlay');
}

function drawDeckOverlay(time) {
  ctx.fillStyle = 'rgba(3,14,24,0.78)'; ctx.fillRect(0, 0, W, H);
  text(ctx, `Your Deck — ${run.deck.length} cards`, W / 2, 64, { size: 32, color: '#fdf3d8', weight: 800 });
  const sorted = [...run.deck].sort((a, b) => CARDS[a.id].name.localeCompare(CARDS[b.id].name));
  const cols = 8, cw = 126, ch = 179, gapX = 14, gapY = 16;
  const totalW = cols * cw + (cols - 1) * gapX;
  sorted.forEach((inst, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    const x = (W - totalW) / 2 + col * (cw + gapX) + cw / 2;
    const y = 196 + row * (ch + gapY);
    drawCard(ctx, cardDef(inst), x, y, cw, { time });
  });
  button(ctx, W / 2 - 100, 724, 200, 48, 'Close', { hover: isHover(W / 2 - 100, 724, 200, 48), primary: true, size: 17 });
  hit(W / 2 - 100, 724, 200, 48, 'close-overlay');
}

// ---- input -----------------------------------------------------------------------
function toLogical(ev) {
  const rect = canvas.getBoundingClientRect();
  const px = (ev.clientX - rect.left) * (canvas.width / rect.width);
  const py = (ev.clientY - rect.top) * (canvas.height / rect.height);
  return { x: (px - view.ox) / view.scale, y: (py - view.oy) / view.scale };
}

canvas.addEventListener('pointermove', (ev) => { mouse = toLogical(ev); });
canvas.addEventListener('contextmenu', (ev) => { ev.preventDefault(); selected = -1; });
canvas.addEventListener('pointerdown', (ev) => {
  ensureAudio();
  canvas.focus();
  mouse = toLogical(ev);
  if (ev.button === 2) { selected = -1; return; }
  // topmost hit wins
  for (let i = hits.length - 1; i >= 0; i--) {
    const h = hits[i];
    if (mouse.x >= h.x && mouse.x <= h.x + h.w && mouse.y >= h.y && mouse.y <= h.y + h.h) {
      handleAction(h.action, h.data);
      return;
    }
  }
  if (selected >= 0) selected = -1;
});

function handleAction(action, data) {
  switch (action) {
    case 'new': {
      const seedParam = Number(params.get('seed'));
      newRun(Number.isInteger(seedParam) && seedParam > 0 ? seedParam : Math.floor(Math.random() * 1e9) + 1);
      sfx.bell();
      break;
    }
    case 'continue': {
      const saved = loadSave();
      if (saved) {
        run = saved.run;
        rng = makeRng(run.seed);
        rng.state = saved.rngState;
        screen = saved.screen === 'combat' && !run.combat ? 'map' : saved.screen;
        showToast('The watch resumes.');
      }
      break;
    }
    case 'title': screen = 'title'; run = null; break;
    case 'help': overlay = 'help'; sfx.click(); break;
    case 'deck': overlay = 'deck'; sfx.click(); break;
    case 'close-overlay': overlay = null; sfx.click(); break;
    case 'mute': setMuted(!isMuted()); showToast(isMuted() ? 'Sound off.' : 'Sound on.'); break;
    case 'relic': showToast(`${data.name} — ${data.text}`, 3.4); break;
    case 'node': enterNode(data.floor, data.col); break;
    case 'card': {
      if (selected === data) { selected = -1; break; }
      tryPlay(data, null);
      break;
    }
    case 'enemy': if (selected >= 0) tryPlay(selected, data); break;
    case 'endturn': doEndTurn(); break;
    case 'reward-card':
      run.deck.push(run.reward.cards[data]);
      showToast(`${CARDS[run.reward.cards[data].id].name} added to your deck.`);
      sfx.power();
      toMap();
      break;
    case 'reward-skip': toMap(); break;
    case 'rest-heal': {
      const heal = Math.floor(run.maxHp * 0.3);
      run.hp = Math.min(run.maxHp, run.hp + heal);
      showToast(`You rest. +${heal} HP.`, 3);
      sfx.heal();
      toMap();
      break;
    }
    case 'rest-upgrade': chooseCtx = { mode: 'upgrade', back: 'rest' }; screen = 'choose'; break;
    case 'shop-card': {
      const offer = run.shop.cards[data];
      if (run.gold < offer.price) { showToast('Not enough gold.'); break; }
      run.gold -= offer.price;
      offer.sold = true;
      run.deck.push(offer.inst);
      showToast(`${CARDS[offer.inst.id].name} added to your deck.`);
      sfx.coin();
      save();
      break;
    }
    case 'shop-relic': {
      const r = run.shop.relic;
      if (run.gold < r.price) { showToast('Not enough gold.'); break; }
      run.gold -= r.price;
      r.sold = true;
      gainRelic(r);
      save();
      break;
    }
    case 'shop-remove':
      if (run.gold < run.shop.removePrice) { showToast('Not enough gold.'); break; }
      chooseCtx = { mode: 'remove', back: 'shop' };
      screen = 'choose';
      break;
    case 'leave': toMap(); break;
    case 'event-choice': applyEventChoice(run.event.choices[data]); break;
    case 'treasure-take':
      run.gold += run.treasure.gold;
      if (run.treasure.relic) gainRelic(run.treasure.relic);
      sfx.coin();
      toMap();
      break;
    case 'choose-card': {
      if (chooseCtx.mode === 'upgrade') {
        run.deck[data].up = true;
        showToast(`${CARDS[run.deck[data].id].name} upgraded!`, 3);
        sfx.power();
        toMap();
      } else {
        run.gold -= run.shop.removePrice;
        run.shop.removed = true;
        const [gone] = run.deck.splice(data, 1);
        showToast(`${CARDS[gone.id].name} sinks beneath the waves.`);
        sfx.coin();
        screen = 'shop';
        save();
      }
      chooseCtx = null;
      break;
    }
    case 'choose-back':
      screen = chooseCtx.back;
      chooseCtx = null;
      break;
  }
}

addEventListener('keydown', (ev) => {
  ensureAudio();
  const key = ev.key.toLowerCase();
  if (key === 'm') { setMuted(!isMuted()); showToast(isMuted() ? 'Sound off.' : 'Sound on.'); return; }
  if (key === 'h') { overlay = overlay === 'help' ? null : 'help'; return; }
  if (key === 'escape') {
    if (overlay) overlay = null;
    else selected = -1;
    return;
  }
  if (overlay) return;
  if (key === 'd' && run && screen !== 'title') { overlay = 'deck'; return; }
  if (screen === 'combat') {
    if (key === ' ' || key === 'e' || key === 'enter') { ev.preventDefault(); doEndTurn(); return; }
    const num = Number(key);
    if (Number.isInteger(num) && num >= 1 && num <= 9 && run.combat.hand[num - 1]) {
      if (selected === num - 1) selected = -1;
      else tryPlay(num - 1, null);
    }
  } else if (screen === 'title' && (key === 'enter' || key === ' ')) {
    ev.preventDefault();
    handleAction(loadSave() && !SHOT ? 'continue' : 'new');
  }
});

// ---- screenshot staging ------------------------------------------------------------
// Deterministic scenes for screenshots/: a real mid-fight, a mid-chart map, an
// elite reward and the title. Same seed, same sea, every render.
function stageShot(kind) {
  rng = makeRng(7);
  run = {
    seed: 7, hp: 58, maxHp: 75, gold: 132,
    deck: [
      ...STARTER_DECK.map((c) => ({ ...c })),
      { id: 'tide_lash', up: true }, { id: 'shell_wall', up: false },
      { id: 'brine_sting', up: false }, { id: 'lighthouse_beam', up: false },
      { id: 'keepers_resolve', up: false }, { id: 'storm_surge', up: false },
    ],
    relics: ['brass_key', 'gull_feather', 'tide_pearl'],
    map: generateMap(rng), floor: 6, col: 1,
    visited: ['1:1', '2:1', '3:2', '4:1', '5:2', '6:1'],
    combat: null, reward: null, shop: null, event: null, treasure: null,
    stats: { kills: 9, fights: 6, turns: 14, cardsPlayed: 31 },
  };
  // Make the walked path real: point each visited node at the next.
  const path = run.visited.map((v) => v.split(':').map(Number));
  for (let i = 0; i < path.length - 1; i++) {
    const node = run.map[path[i][0] - 1][path[i][1]];
    if (!node.next.includes(path[i + 1][1])) node.next = [...node.next, path[i + 1][1]].sort((a, b) => a - b);
  }
  run.map[5][1].kind = 'fight';
  if (kind === 'title') { screen = 'title'; run = null; return; }
  if (kind === 'map') { screen = 'map'; return; }
  if (kind === 'reward') {
    run.reward = {
      gold: 74, kind: 'elite',
      cards: [{ id: 'storm_lantern', up: false }, { id: 'undertow', up: false }, { id: 'harpoon_line', up: false }],
      relic: RELICS.find((r) => r.id === 'drowned_bell'),
    };
    run.relics.push('drowned_bell');
    screen = 'reward';
    return;
  }
  // play: mid-fight against a Fog Eel and a Coral Hexer
  startCombat(run, rng, 'fight');
  const c = run.combat;
  const eel = spawnEnemy(rng, 'fog_eel', 6);
  eel.hp = 27; eel.maxHp = 44; eel.status.vuln = 2; eel.status.poison = 3;
  eel.intent = { kind: 'attack', dmg: 8 };
  const hexer = spawnEnemy(rng, 'coral_hexer', 6);
  hexer.hp = 38; hexer.maxHp = 41; hexer.block = 6;
  hexer.intent = { kind: 'debuff', weak: 2 };
  c.enemies = [eel, hexer];
  c.turn = 3;
  c.energy = 2;
  c.playerBlock = 9;
  c.status.strength = 1;
  c.hand = [
    { id: 'lighthouse_beam', up: false }, { id: 'tide_lash', up: true },
    { id: 'shell_wall', up: false }, { id: 'brine_sting', up: false },
    { id: 'keepers_resolve', up: false },
  ];
  c.draw = Array.from({ length: 7 }, () => ({ id: 'foam_guard', up: false }));
  c.discard = Array.from({ length: 3 }, () => ({ id: 'lantern_swing', up: false }));
  c.log = ['Coral Hexer: hexes you.', 'You play Shell Wall.'];
  screen = 'combat';
  selected = 0;
  mouse = { x: 715, y: 404 };
  floaters.push(
    { x: 715, y: 278, str: '-11', color: '#ffd76a', size: 38, t: 0.25, life: 1.25 },
    { x: 248, y: 318, str: '+9 Block', color: '#8fd4ee', size: 24, t: 0.45, life: 1.25 },
  );
}

// ---- main loop -----------------------------------------------------------------------
let lastNow = performance.now() / 1000;
function frame() {
  const now = performance.now() / 1000;
  const dt = Math.min(0.05, now - lastNow);
  lastNow = now;
  const time = SHOT ? 2.4 : now;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#04121f';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.translate(view.ox, view.oy);
  ctx.scale(view.scale, view.scale);
  if (shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    shake *= Math.pow(0.001, dt); // fast decay
  } else shake = 0;
  keeperFlash = Math.max(0, keeperFlash - dt * 2.4);
  if (run?.combat) for (const e of run.combat.enemies) e.flash = Math.max(0, e.flash - dt * 2.6);

  hits = [];
  if (screen === 'title') drawTitle(time);
  else if (screen === 'map') drawMap(time);
  else if (screen === 'combat') drawCombat(time);
  else if (screen === 'reward') drawReward(time);
  else if (screen === 'rest') drawRest(time);
  else if (screen === 'shop') drawShop(time);
  else if (screen === 'event') drawEvent(time);
  else if (screen === 'treasure') drawTreasure(time);
  else if (screen === 'choose') drawChoose(time);
  else if (screen === 'end') drawEnd(time);
  if (overlay === 'help') drawHelp();
  else if (overlay === 'deck' && run) drawDeckOverlay(time);

  // particles + floaters (frozen mid-flight in shot mode)
  if (!SHOT) {
    particles = particles.filter((p) => (p.t += dt) < p.life);
    for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; }
    floaters = floaters.filter((f) => (f.t += dt) < f.life);
  }
  for (const p of particles) {
    ctx.globalAlpha = 1 - p.t / p.life;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of floaters) {
    const rise = f.t * 46;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - f.t / f.life);
    ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 6;
    text(ctx, f.str, f.x, f.y - rise, { size: f.size, color: f.color, weight: 800, font: 'Verdana, sans-serif' });
    ctx.restore();
  }
  if (toast && now < toastUntil) {
    ctx.font = '600 17px Georgia, serif';
    const w = ctx.measureText(toast).width + 44;
    panel(ctx, W / 2 - w / 2, 742, w, 42, { fill: 'rgba(8,28,42,0.94)', stroke: 'rgba(255,215,106,0.55)' });
    text(ctx, toast, W / 2, 764, { size: 17, color: '#fdf3d8', weight: 600 });
  }
  requestAnimationFrame(frame);
}

if (SHOT) stageShot(SHOT); else {
  const seedParam = Number(params.get('seed'));
  if (Number.isInteger(seedParam) && seedParam > 0 && params.get('autostart')) newRun(seedParam);
}
announce('Lantern of the Ninth Tide. Press Enter to begin, H for help.');

// A small read-only handle for automated play-testing.
window.__lantern = {
  state: () => ({
    screen, overlay, selected,
    hp: run?.hp, maxHp: run?.maxHp, gold: run?.gold, floor: run?.floor,
    deck: run?.deck.length, relics: run?.relics.length,
    combat: run?.combat ? {
      phase: run.combat.phase, turn: run.combat.turn, energy: run.combat.energy,
      hand: run.combat.hand.map((c) => c.id),
      enemies: run.combat.enemies.map((e) => ({ name: e.name, hp: e.hp, dead: e.dead, intent: e.intent?.kind })),
      draw: run.combat.draw.length, discard: run.combat.discard.length,
    } : null,
  }),
  hits: () => hits.map((h) => ({ ...h, cx: h.x + h.w / 2, cy: h.y + h.h / 2 })),
};

requestAnimationFrame(frame);
