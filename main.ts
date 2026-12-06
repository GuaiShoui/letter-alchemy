// Letter Alchemy — the program that hands this entry in.
//
// The game is plain static files under game/: index.html plus its ES
// modules, no build step and no network requests. This file copies game/
// and screenshots/ into the output directory and writes dossier.json
// there, using the make.fun dossier library vendored under vendor/.
//
// Local run (the grader uses /output instead):
//   MAKEFUN_OUTPUT_DIR=out node main.ts
//
// If the dossier library refuses the entry, this file prints every reason
// it can find and exits with code 1, so the problem is visible here
// instead of only at submission time.

import {
  closeSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  buildDossier,
  type DossierCaps,
} from './vendor/makefun-game.ts';

// The repository root is the directory this file lives in.
const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: text_max_bytes is the only one that shapes the
// dossier's bytes; the rest refuse an entry the scorer would refuse
// (too many or too large screenshots; too many game files, too many
// game bytes, or a game path over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  // buildDossier stops at the first refusal it meets; list them all.
  console.error(refusalReport(outputDir, caps, error));
  process.exitCode = 1;
}

// ---- refusal report: everything buildDossier would refuse, listed ----

/** A count written with thousands separators, so caps read clearly. */
function fmt(value: number): string {
  return value.toLocaleString('en-US');
}

/** True when the path is a directory; false when it is missing or not one. */
function isDirectory(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

/**
 * One directory's entries. When the directory cannot be read, the problem
 * is recorded and an empty list is returned, so the walk can carry on.
 */
function readEntries(path: string, label: string, problems: string[]) {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch {
    problems.push(`dossier: ${label} cannot be read`);
    return [];
  }
}

interface GameScan {
  /** Every file, directory and link in the tree. */
  entries: number;
  /** The files' sizes added together. */
  bytes: number;
  /** The three largest files, biggest first. */
  largest: { path: string; bytes: number }[];
  /** Entries below the tree's root, counted per top-level directory. */
  belowRoot: Map<string, number>;
  /** Paths over the path cap, in walk order. */
  overlong: string[];
  /** Size of game/index.html, when it is a regular file. */
  indexBytes: number | undefined;
  /** True when game/index.html is a directory instead of the page. */
  indexIsDirectory: boolean;
}

/**
 * Walk game/ the way buildDossier walks it: every file, directory and
 * link counts as an entry, and the files' sizes are summed.
 */
function scanGameTree(gameDir: string, problems: string[]): GameScan {
  const scan: GameScan = {
    entries: 0,
    bytes: 0,
    largest: [],
    belowRoot: new Map(),
    overlong: [],
    indexBytes: undefined,
    indexIsDirectory: false,
  };

  const walk = (dir: string, rel: string): void => {
    const label = rel === '' ? 'game/' : `game/${rel}/`;
    for (const entry of readEntries(dir, label, problems)) {
      const relPath = rel === '' ? entry.name : `${rel}/${entry.name}`;
      const pathBytes = Buffer.byteLength(relPath);
      if (pathBytes > GAME_PATH_MAX_BYTES) {
        scan.overlong.push(
          `dossier cap: game/${relPath} is a path of ${fmt(pathBytes)} bytes (max ${fmt(GAME_PATH_MAX_BYTES)})`,
        );
      }
      scan.entries += 1;
      if (rel !== '') {
        const top = relPath.split('/')[0]!;
        scan.belowRoot.set(top, (scan.belowRoot.get(top) ?? 0) + 1);
      }
      const fullPath = join(gameDir, relPath);
      const stat = lstatSync(fullPath);
      if (stat.isDirectory()) {
        if (relPath === 'index.html') scan.indexIsDirectory = true;
        walk(fullPath, relPath);
      } else if (stat.isFile()) {
        scan.bytes += stat.size;
        scan.largest.push({ path: relPath, bytes: stat.size });
        if (relPath === 'index.html') scan.indexBytes = stat.size;
      } else {
        problems.push(
          `dossier: game/${relPath} is a symbolic link or special file (game/ holds plain files and directories only)`,
        );
      }
    }
  };

  if (!isDirectory(gameDir)) {
    problems.push(
      'dossier: game/ is missing or not a directory (it is a directory of static files, its index.html at its root)',
    );
    return scan;
  }
  walk(gameDir, '');
  scan.largest.sort((a, b) => b.bytes - a.bytes);
  return scan;
}

/** Every refusal the game tree itself carries, in the order the caps read. */
function gameProblems(outDir: string, caps: DossierCaps, problems: string[]): void {
  const scan = scanGameTree(join(outDir, 'game'), problems);
  const maxEntries = caps.game_max_files ?? Infinity;
  const maxBytes = caps.game_max_bytes ?? Infinity;

  problems.push(...scan.overlong.slice(0, 5));
  if (scan.overlong.length > 5) {
    problems.push(
      `dossier cap: ... and ${fmt(scan.overlong.length - 5)} more paths under game/ over ${fmt(GAME_PATH_MAX_BYTES)} bytes`,
    );
  }
  if (scan.entries > maxEntries) {
    const most = [...scan.belowRoot.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([top, count]) => `game/${top}/ (${fmt(count)})`);
    problems.push(
      `dossier cap: game/ has ${fmt(scan.entries)} files and directories (max ${fmt(maxEntries)})` +
        (most.length > 0 ? `; the most in ${most.join(', ')}` : ''),
    );
  }
  if (scan.bytes > maxBytes) {
    const largest = scan.largest
      .slice(0, 3)
      .map((file) => `game/${file.path} (${fmt(file.bytes)} bytes)`);
    problems.push(
      `dossier cap: game/'s files come to ${fmt(scan.bytes)} bytes (max ${fmt(maxBytes)}); the largest: ${largest.join(', ')}`,
    );
  }
  if (scan.indexIsDirectory) {
    problems.push('dossier: game/index.html is a directory, not the page');
  } else if (scan.indexBytes === undefined) {
    problems.push("dossier: game/index.html is missing (the page a browser opens, at game/'s root)");
  } else if (scan.indexBytes > INDEX_HTML_MAX_BYTES) {
    problems.push(
      `dossier cap: game/index.html is ${fmt(scan.indexBytes)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`,
    );
  }
}

/** Every refusal screenshots/ carries: count, names, sizes, PNG/JPEG magic. */
function screenshotProblems(outDir: string, caps: DossierCaps, problems: string[]): void {
  const shotsDir = join(outDir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(
    caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES,
    DOSSIER_MAX_BYTES,
  );
  if (!isDirectory(shotsDir)) {
    problems.push(
      'dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)',
    );
    return;
  }
  const names = readEntries(shotsDir, 'screenshots/', problems)
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .sort();
  if (names.length === 0) {
    problems.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  }
  if (names.length > maxShots) {
    problems.push(
      `dossier cap: screenshots/ has ${fmt(names.length)} files (max ${fmt(maxShots)}): ${names.join(', ')}`,
    );
  }
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of names) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      problems.push(
        `dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`,
      );
    }
    const fullPath = join(shotsDir, name);
    const size = lstatSync(fullPath).size;
    if (size > maxShotBytes) {
      problems.push(`dossier cap: screenshots/${name} is ${fmt(size)} bytes (max ${fmt(maxShotBytes)})`);
    }
    const head = Buffer.alloc(8);
    const fd = openSync(fullPath, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    const isPng = head.equals(pngMagic);
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) {
      problems.push(
        `dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`,
      );
    }
  }
}

/**
 * What main.ts prints on stderr when buildDossier refuses: every refusal
 * this file's own walk finds, then buildDossier's own words.
 */
function refusalReport(dir: string, caps: DossierCaps, error: Error): string {
  let found: string[] = [];
  try {
    gameProblems(dir, caps, found);
    screenshotProblems(dir, caps, found);
  } catch {
    // A file that went away mid-walk: buildDossier's own words below
    // still name what it refused.
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${error.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${error.message})`,
  ].join('\n');
}
