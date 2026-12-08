// Sunset Strikers — the hand-in for make.fun's "Make the best soccer game".
// Node 22, standard library only. It takes the game and its screenshots from
// beside this file, puts them in /output (or $MAKEFUN_OUTPUT_DIR), and writes
// /output/dossier.json there with the vendored make.fun library. The hand-in
// is only valid if two runs into two directories come out byte-identical:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the scorer enforces. text_max_bytes is the only one that shapes
// the dossier's bytes; the others refuse an entry the scorer would refuse:
// too many screenshots, one too big, too many game files, game files too
// large in total, or a path under game/ that is too long.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function countTree(dir: string): { files: number; bytes: number } {
  let files = 0;
  let bytes = 0;
  const stack = [dir];
  while (stack.length > 0) {
    const cur = stack.pop()!;
    for (const name of readdirSync(cur, { withFileTypes: true })) {
      const p = join(cur, name.name);
      if (name.isDirectory()) stack.push(p);
      else if (name.isFile()) {
        files += 1;
        bytes += statSync(p).size;
      }
    }
  }
  return { files, bytes };
}

// When buildDossier refuses, say what it measured so the fix is obvious:
// how many screenshots there are and how big each is, how big game/ is,
// and whether index.html is present and within its own cap.
function describeRefusal(dir: string, err: Error): string {
  const lines = [`main.ts: no dossier.json written: ${err.message}`];
  const shotsDir = join(dir, 'screenshots');
  try {
    const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
    lines.push(`screenshots/: ${shots.length} file(s), max 4`);
    for (const name of shots) {
      lines.push(`  ${name}: ${statSync(join(shotsDir, name)).size.toLocaleString('en-US')} bytes, max 262,144`);
    }
  } catch {
    lines.push('screenshots/: cannot be read');
  }
  try {
    const game = countTree(join(dir, 'game'));
    lines.push(`game/: ${game.files} files, ${game.bytes.toLocaleString('en-US')} bytes (max 993 files, 50,331,648 bytes)`);
    lines.push(`game/index.html: ${statSync(join(dir, 'game', 'index.html')).size.toLocaleString('en-US')} bytes (max 1,048,576)`);
  } catch {
    lines.push('game/: cannot be read, or index.html is missing');
  }
  return lines.join('\n');
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(describeRefusal(out, err));
  process.exitCode = 1;
}
