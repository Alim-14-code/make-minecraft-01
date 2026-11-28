// RIMHOLD hand-in (Node 22, standard library only). Copies the game and its screenshots into
// the output folder and writes the dossier the judge reads, using the kit's vendored library.
// Outside the grader, point MAKEFUN_OUTPUT_DIR at a local folder:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repo = fileURLToPath(new URL('.', import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const LIMITS = {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

mkdirSync(output, { recursive: true });
cpSync(join(repo, 'game'), join(output, 'game'), { recursive: true });
mkdirSync(join(output, 'screenshots'), { recursive: true });
cpSync(join(repo, 'screenshots'), join(output, 'screenshots'), { recursive: true });

const dossier = buildDossier(output, LIMITS);
writeFileSync(join(output, 'dossier.json'), dossier);
console.log(`RIMHOLD handed in: ${dossier.length} bytes of dossier at ${join(output, 'dossier.json')}`);
