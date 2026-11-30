// Emberwild's hand-in program for make.fun's best-survival-game bounty.
//
// The game itself is plain static files a desktop browser loads offline
// (game/index.html and its modules, no library, no network). This program
// does no work in a browser at all: it copies the committed game/ and
// screenshots/ directories into the output directory and writes
// dossier.json there with buildDossier from the vendored make.fun library,
// so the scorer can rebuild the same dossier from the same files and get
// the same bytes.
//
// Play it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   MAKEFUN_OUTPUT_DIR=out node main.ts
//
// In the grader the program runs as `node /bot/main.ts` (Node 22, no
// network, 10 s of wall time, the repository read-only at /bot, an empty
// writable /output, working directory /), so it locates the repository
// from its own file URL, never from the working directory, and only ever
// reads the repository's files.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

// The repository's root: the directory this file sits in, whatever the
// working directory is.
const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps (from the competition's gate): only text_max_bytes
// shapes the bytes; the others refuse an entry the scorer would refuse
// (more than 4 screenshots or one over 256 KiB; more than 993 files in
// game/ or 48 MiB of game files in all, or a path under game/ over 1000
// bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/**
 * Copy `name` (a directory of the repository) into the output directory,
 * replacing any earlier copy. A copy made from the read-only repository
 * carries its read-only mode, so overwriting it in place would fail;
 * removing the old copy first and writing a fresh one always works, and
 * the output directory itself is never removed.
 */
function copyFresh(name: string): void {
  const src = join(here, name);
  if (!existsSync(src)) throw new Error(`main.ts: ${name}/ is missing from the repository`);
  const dest = join(out, name);
  if (existsSync(dest)) rmSync(dest, { recursive: true, force: true });
  cpSync(src, dest, { recursive: true });
}

function main(): void {
  mkdirSync(out, { recursive: true });
  copyFresh('game');
  copyFresh('screenshots');

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(out, caps);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: no dossier.json written: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
  writeFileSync(join(out, 'dossier.json'), dossier);
  const shots = readdirSync(join(out, 'screenshots')).filter((f) => !f.startsWith('.'));
  console.log(`dossier written (${dossier.length} bytes), ${shots.length} screenshots`);
}

try {
  main();
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
}
