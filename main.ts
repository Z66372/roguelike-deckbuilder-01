// Lantern of the Ninth Tide — hand-in entrypoint (Node 22, stdlib only).
//
// The game itself is the static site in game/ next to this file; a desktop
// browser opens game/index.html offline, no libraries and no network. When
// the grader runs this program it copies game/ and screenshots/ into the
// output directory and writes dossier.json there with the vendored make.fun
// library — the summary the judge reads.
//
// Local preview: `node serve.ts`, then http://localhost:8080.
// Local hand-in check: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const rootDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Stage the deliverable: the game tree and its screenshots, byte for byte.
mkdirSync(outputDir, { recursive: true });
cpSync(join(rootDir, 'game'), join(outputDir, 'game'), { recursive: true });
const shotsSource = join(rootDir, 'screenshots');
if (existsSync(shotsSource)) {
  cpSync(shotsSource, join(outputDir, 'screenshots'), { recursive: true });
} else {
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
}

// The competition's caps. text_max_bytes is the one that shapes the dossier;
// the rest mirror what the scorer refuses outright (over 4 screenshots or one
// over 256 KiB, over 993 entries or 48 MiB under game/, a game path longer
// than 1000 bytes), so a local run fails here instead of at grading.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log('Lantern of the Ninth Tide handed in: game/, screenshots/ and dossier.json are in the output.');
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
