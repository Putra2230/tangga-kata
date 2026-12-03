// TANGGA KATA — make.fun entrypoint (Node 22+, standard library only).
//
// The game is plain static files in game/ (game/index.html plus its scripts,
// no build step, no network). This program hands it in: it copies game/ and
// screenshots/ from beside this file into the output directory (env
// MAKEFUN_OUTPUT_DIR, default /output) and writes output/dossier.json with
// the vendored make.fun library, so the judge can read the entry.
//
//   MAKEFUN_OUTPUT_DIR=out node main.ts
//
// If the dossier cannot be built (a cap is over, a file is missing), the
// reason is printed to stderr and the process exits 1 without writing a
// dossier.json.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: text is the only one that shapes the dossier's
// bytes; the rest refuse an entry the scorer would refuse anyway — more
// than 4 screenshots or one over 256 KiB; more than 993 entries in game/
// or 48 MiB of game files in all; a path under game/ over 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntry(name: string): void {
  const src = join(here, name);
  if (!existsSync(src)) return;
  cpSync(src, join(out, name), { recursive: true });
}

mkdirSync(out, { recursive: true });
// Start from a clean slate: cpSync merges, so a re-run into a used output
// dir would otherwise hand in files the repo no longer has (a stale
// out/game/stale.txt survived a re-run and was counted in the dossier).
rmSync(join(out, 'game'), { recursive: true, force: true });
rmSync(join(out, 'screenshots'), { recursive: true, force: true });
copyEntry('game');
copyEntry('screenshots');

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (err instanceof DossierError) {
    console.error(describeFailure(out, err));
    process.exit(1);
  }
  throw err;
}
console.log(`dossier.json written to ${join(out, 'dossier.json')}`);

// ---- failure report: what is wrong with the staged output, in plain words ----

const fmt = (n: number): string => n.toLocaleString('en-US');

function isDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

/** Every problem describeFailure can see in the staged `out` dir, one line each. */
function findProblems(dir: string): string[] {
  const problems: string[] = [];
  const gameDir = join(dir, 'game');
  if (!isDir(gameDir)) {
    problems.push('game/ is missing or not a directory (it holds the static game files, index.html at its root)');
  } else {
    let entries = 0;
    let bytes = 0;
    const stack: string[] = [''];
    while (stack.length > 0) {
      const rel = stack.pop() as string;
      let listing;
      try {
        listing = readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true });
      } catch {
        problems.push(`game/${rel === '' ? '' : rel + '/'} cannot be read`);
        continue;
      }
      for (const entry of listing) {
        const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
        entries++;
        if (Buffer.byteLength(path) > 1000) problems.push(`game/${path} has a path over 1000 bytes`);
        const full = join(gameDir, path);
        if (entry.isDirectory()) stack.push(path);
        else if (entry.isFile()) bytes += lstatSync(full).size;
        else problems.push(`game/${path} is a link or special file (game/ holds plain files only)`);
      }
    }
    if (entries > 993) problems.push(`game/ has ${fmt(entries)} files and directories (max 993)`);
    if (bytes > 50331648) problems.push(`game/'s files come to ${fmt(bytes)} bytes (max 48 MiB)`);
    if (!existsSync(join(gameDir, 'index.html'))) problems.push('game/index.html is missing (the page a browser opens)');
  }

  const shotsDir = join(dir, 'screenshots');
  if (!isDir(shotsDir)) {
    problems.push('screenshots/ is missing or not a directory (it holds the PNG or JPEG screenshots, the first by name is the cover)');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) problems.push('screenshots/ holds no image');
    if (shots.length > 4) problems.push(`screenshots/ has ${shots.length} files (max 4): ${shots.join(', ')}`);
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotsDir, name);
      const size = lstatSync(path).size;
      if (size > 262144) problems.push(`screenshots/${name} is ${fmt(size)} bytes (max 256 KiB)`);
      const head = readFileSync(path).subarray(0, 8);
      if (!head.equals(pngMagic) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        problems.push(`screenshots/${name} is neither a PNG nor a JPEG`);
      }
    }
  }
  return problems;
}

/** The stderr text when buildDossier refuses: every problem found, then its own words. */
function describeFailure(dir: string, err: DossierError): string {
  let problems: string[] = [];
  try {
    problems = findProblems(dir);
  } catch {
    // A file vanished mid-walk; buildDossier's own words below still say why.
  }
  const head = 'main.ts: no dossier.json written: buildDossier refuses this entry';
  if (problems.length === 0) return `${head}: ${err.message}`;
  return [
    `${head} (${problems.length === 1 ? '1 reason' : `${problems.length} reasons`}):`,
    ...problems.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
