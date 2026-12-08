// Kampung Derby — the hand-in program (Node 22, standard library only).
// The game is this directory's game/ folder: plain static files a desktop
// browser loads offline (game/index.html and its ES modules, no library and
// no network request). This program copies game/ and screenshots/ from
// beside this file to /output and writes /output/dossier.json, the summary
// the judge reads, with the vendored make.fun library.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, openSync, readSync, closeSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Guard 1: the playable game must exist, with its entry page.
const indexPath = join(here, 'game', 'index.html');
if (!existsSync(indexPath) || !statSync(indexPath).isFile()) {
  console.error('main.ts: game/index.html is missing (the page a browser opens, at game/ root)');
  process.exit(1);
}

// Guard 2: 3 or 4 screenshots, the first by name the cover.
const shotsDir = join(here, 'screenshots');
const shotNames = existsSync(shotsDir)
  ? readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort()
  : [];
if (shotNames.length < 3 || shotNames.length > 4) {
  console.error(`main.ts: screenshots/ holds ${shotNames.length} images (need 3 or 4)`);
  process.exit(1);
}

// Guard 4: pre-flight walk of game/ — plain files only, inside every cap,
// so a refusal names the file here instead of failing inside the grader.
{
  const gameRoot = join(here, 'game');
  const stack = [''];
  let entries = 0;
  let bytes = 0;
  const problems: string[] = [];
  while (stack.length > 0) {
    const rel = stack.pop()!;
    for (const e of readdirSync(rel === '' ? gameRoot : join(gameRoot, rel), { withFileTypes: true })) {
      const path = rel === '' ? e.name : `${rel}/${e.name}`;
      entries += 1;
      if (Buffer.byteLength(path) > 1000) problems.push(`game/${path}: path over 1000 bytes`);
      const st = lstatSync(join(gameRoot, path));
      if (st.isDirectory()) stack.push(path);
      else if (st.isFile()) {
        bytes += st.size;
        if (path === 'index.html' && st.size > 1048576) problems.push(`game/index.html is ${st.size} bytes (max 1048576)`);
      } else problems.push(`game/${path}: not a plain file or directory`);
    }
  }
  if (entries > 993) problems.push(`game/ has ${entries} entries (max 993)`);
  if (bytes > 50331648) problems.push(`game/ files come to ${bytes} bytes (max 50331648)`);
  if (problems.length > 0) {
    console.error(`main.ts: game/ fails pre-flight (${problems.length} problems):\n  ${problems.join('\n  ')}`);
    process.exit(1);
  }
}

// Guard 5: every screenshot is a whole PNG or JPEG and inside 256 KiB.
{
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of shotNames) {
    const path = join(shotsDir, name);
    const size = statSync(path).size;
    if (size > 262144) {
      console.error(`main.ts: screenshots/${name} is ${size} bytes (max 262144)`);
      process.exit(1);
    }
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    const isPng = head.equals(pngMagic);
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) {
      console.error(`main.ts: screenshots/${name} is neither a PNG nor a JPEG`);
      process.exit(1);
    }
  }
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps: only text_max_bytes shapes the bytes; the others
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files in all,
// or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

let dossier: string;
try {
  dossier = buildDossier(out, caps);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exit(1);
}

// Guard 6: the dossier must be deterministic — a second build from the same
// files must produce byte-identical output, or the grader's rebuild differs.
// buildDossier returns a Uint8Array, so compare BYTES, not references:
// two distinct Uint8Array objects are never === even with identical bytes.
{
  const again = buildDossier(out, caps);
  if (!Buffer.from(again).equals(Buffer.from(dossier))) {
    console.error('main.ts: dossier.json is not deterministic across two builds');
    process.exit(1);
  }
}
writeFileSync(join(out, 'dossier.json'), dossier);

// Guard 3: the dossier must exist, be non-empty and inside its cap.
const written = statSync(join(out, 'dossier.json'));
if (written.size === 0 || written.size > DOSSIER_MAX_BYTES) {
  console.error(`main.ts: dossier.json is ${written.size} bytes (cap ${DOSSIER_MAX_BYTES})`);
  process.exit(1);
}
console.log(`main.ts: wrote ${out}/dossier.json (${written.size} bytes) from ${shotNames.length} screenshots`);
