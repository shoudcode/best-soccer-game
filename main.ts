// Sunset Strikers — the hand-in for make.fun's "Make the best soccer game".
// Node 22, standard library only. It copies game/ and screenshots/ from
// beside this file to /output (or $MAKEFUN_OUTPUT_DIR) and writes
// /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library. Run it twice into two directories: the outputs must be
// byte-identical, or the entry is refused.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), {
    recursive: true,
  });
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the rest
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files, or a
// path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(out, err));
  process.exitCode = 1;
}

// What main.ts prints when buildDossier refuses: its own words, plus the
// measurements behind the caps a hand-in usually breaks, so the fix is
// obvious without opening the dossier library.
function refusalReport(dir: string, err: Error): string {
  const lines = [`main.ts: no dossier.json written: ${err.message}`];
  const shots = join(dir, 'screenshots');
  try {
    const names = readdirSync(shots)
      .filter((n) => !n.startsWith('.'))
      .sort();
    lines.push(`screenshots/: ${names.length} file(s) (max 4)`);
    for (const n of names) {
      const bytes = statSync(join(shots, n)).size;
      lines.push(
        `  ${n}: ${bytes.toLocaleString('en-US')} bytes (max 262,144)`,
      );
    }
  } catch {
    lines.push('screenshots/: cannot be read');
  }
  try {
    const index = statSync(join(dir, 'game', 'index.html')).size;
    lines.push(
      `game/index.html: ${index.toLocaleString('en-US')} bytes (max 1,048,576)`,
    );
  } catch {
    lines.push('game/index.html: missing');
  }
  return lines.join('\n');
}
