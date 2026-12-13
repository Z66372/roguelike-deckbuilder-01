# Lantern of the Ninth Tide

[![make.fun · best-roguelike-deckbuilder-game](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/z66372/roguelike-deckbuilder-01/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/z66372/roguelike-deckbuilder-01/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

Entry for the make.fun bounty **best-roguelike-deckbuilder-game-20261212-1600**
("Make the best roguelike deckbuilder game").

You are the keeper of a lighthouse on a drowned coast. Every night the ninth
tide brings things in — brine imps, fog eels, a diver in a brass helmet —
and every path along the shore ends at the Mother of the Ninth Tide, whose
bell tolls under the water. Chart a course across 13 floors of branching
coast, build a deck of tide-cards, gather relics from wrecks and elites,
and keep the lantern lit until dawn.

## Play

Serve the `game/` folder with any static HTTP server and open it in a desktop
browser, or from this repository:

```sh
node serve.ts        # then open http://localhost:8080
```

No build step, no network requests, no assets: every script is a file in
`game/`, every picture is drawn on the canvas, and every sound is synthesized
with WebAudio (surf, card paper, lantern glass, a distant bell).

## Controls

- **Mouse** — click a landing on the chart; click a card to play it, then
  click an enemy to aim targeted cards (right-click / Esc cancels)
- **1–9** — select / play a card from your hand
- **Space / E / Enter** — end your turn
- **D** deck · **H** help · **M** mute

## The run

- **The chart** — 13 floors of branching landings: fights, elites, rest
  coves, the wrecker's stall, shore events and strongboxes, always ending
  at the boss. Generated from a seed, so a run can be shared and replayed
  (`?seed=42&autostart=1`).
- **Combat** — 3 Energy, draw 5, a fanned hand with draw/discard piles and
  counts. Every enemy telegraphs its next move in an intent bubble (sword
  damage, shield, hex, charge), so Block is a decision, not a guess.
- **Statuses** — Vulnerable (+50% damage taken), Weak (−25% dealt), Frail
  (−25% Block), Poison (ticks, then fades), Strength and Regen.
- **28 tide-cards** — attacks, skills and powers, each with an upgraded
  printing; pick 1 of 3 after every fight, upgrade at rest coves, buy and
  remove cards at the stall.
- **10 enemies** — from the Brine Imp to the elite Bell Diver and Storm
  Herald, each with its own silhouette and behaviour (fixed rhythms you can
  learn, weighted bags you cannot, charges you must respect).
- **8 relics** — passive keepsakes from elites, strongboxes, events and the
  shop: extra Block, extra draw, a bell that marks elites Vulnerable…
- **Persistence** — the run (seed, deck, chart, mid-fight state) and your
  best score live in `localStorage`; close the tab and the watch resumes.

## Layout

- `game/index.html` — the page; loads `game/src/main.js` as an ES module.
- `game/src/main.js` — screens (title, chart, combat, reward, rest, shop,
  event, treasure, victory/defeat), input, persistence, and the deterministic
  `?shot=` staging the screenshots use.
- `game/src/cards.js` — the 28-card pool as data, upgraded forms, reward rolls.
- `game/src/enemies.js` — the 10 enemies, encounter tables, intent labels.
- `game/src/map.js` — seeded RNG, the 13-floor branching chart, relics, events.
- `game/src/combat.js` — turn rules: energy, piles, statuses, enemy intents.
- `game/src/render.js` — all canvas painting: coast, lighthouse, keeper,
  enemy silhouettes, tide-cards, HUD.
- `game/src/audio.js` — the synthesized sea.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the
  output and writes `dossier.json` with the vendored `vendor/makefun-game.ts`.
- `screenshots/` — 1-play (cover: mid-fight, hand + energy + intents),
  2-map (the chart), 3-reward (elite spoils), 4-title; real browser renders
  staged through `shots.json`.
- `serve.ts` — a tiny static server for playing locally.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed; see `LICENSE`.
