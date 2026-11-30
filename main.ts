// Emberwood — the hand-in program for the make.fun survival-game bounty.
// Node 22, standard library only. It copies this repository's game/ and
// screenshots/ into /output (or MAKEFUN_OUTPUT_DIR outside the grader) and
// writes /output/dossier.json with the kit's vendored library.
//
// The output directory itself is never removed: the grader runs with a
// read-only parent, so deleting /output would fail with EPERM and exit 1.
// Only its contents are cleared, then the fresh files are written in.
// The run is deterministic: files are copied in sorted order and the dossier
// carries no timestamps, so two runs write byte-identical output.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Empty only the contents of the output directory; the directory stays put.
function clearContents(dir) {
  mkdirSync(dir, { recursive: true });
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

// Count the plain files under a directory, for the run's log line.
function countFiles(dir) {
  let n = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    n += entry.isDirectory() ? countFiles(join(dir, entry.name)) : 1;
  }
  return n;
}

clearContents(outDir);

const gameDir = join(repoRoot, 'game');
const shotsDir = join(repoRoot, 'screenshots');
if (!existsSync(gameDir)) {
  console.error('main.ts: game/ is missing from the repository');
  process.exitCode = 1;
} else {
  cpSync(gameDir, join(outDir, 'game'), { recursive: true });
  if (existsSync(shotsDir)) {
    cpSync(shotsDir, join(outDir, 'screenshots'), { recursive: true });
  } else {
    mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  }

  // The dossier caps this bounty gates on: 160 KiB of source text, at most
  // 4 screenshots of 256 KiB each, game/ at most 993 entries and 48 MiB.
  const caps = {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  };
  try {
    writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
    const gameFiles = countFiles(join(outDir, 'game'));
    const shotFiles = countFiles(join(outDir, 'screenshots'));
    console.log(`main.ts: wrote ${join(outDir, 'dossier.json')} (${gameFiles} game files, ${shotFiles} screenshots)`);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: dossier refused: ${err.message}`);
    } else {
      console.error(`main.ts: ${err instanceof Error ? err.message : String(err)}`);
    }
    process.exitCode = 1;
  }
}
