// RIMHOLD's hand-in, Node's standard library only: game/ holds the playable static game (index.html
// and its ES modules, no library build and no network request), screenshots/ holds four real renders
// of it. This copies both beside /output and writes /output/dossier.json, the summary the judge
// reads, using the vendored make.fun library.
//
// Serve it with `node serve.ts`, or over plain files with any static server.
// Outside the grader: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps (reference/gate.json): only text_max_bytes shapes the bytes; the rest refuse an
// entry the scorer would refuse (over four screenshots or one past 256 KiB; more than 993 entries in
// game/ or 48 MiB of game files or a path under game/ past 1000 bytes).
const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(out, 'dossier.json'), dossier);
console.log(`dossier: ${join(out, 'dossier.json')} (${dossier.length} bytes)`);
