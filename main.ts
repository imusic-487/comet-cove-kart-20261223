// Comet Cove Kart — entry builder.
// Copies game/ and screenshots/ into the output directory and writes
// dossier.json with the vendored buildDossier. Deterministic: sorted
// traversal, no timestamps, no network. Node standard library only.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));

function copyTree(src: string, dst: string): void {
  mkdirSync(dst, { recursive: true });
  const entries = readdirSync(src).sort();
  for (const name of entries) {
    const from = join(src, name);
    const to = join(dst, name);
    if (statSync(from).isDirectory()) copyTree(from, to);
    else cpSync(from, to);
  }
}

function build(outDir: string): void {
  mkdirSync(outDir, { recursive: true });
  for (const part of ['game', 'screenshots']) {
    const dst = join(outDir, part);
    if (existsSync(dst)) rmSync(dst, { recursive: true, force: true });
    copyTree(join(here, part), dst);
  }
  const dossier = buildDossier(outDir, {
    text_max_bytes: 1536 * 1024,
    screenshots: { max: 8, max_bytes: 256 * 1024 },
    game_max_files: 64,
    game_max_bytes: 4 * 1024 * 1024,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(outDir, 'dossier.json'), dossier);
}

const requested = process.env.MAKEFUN_OUTPUT_DIR || '/output';
try {
  build(requested);
  console.log(`wrote ${join(requested, 'dossier.json')}`);
} catch (err) {
  const code = (err as NodeJS.ErrnoException).code;
  const isOSError = typeof code === 'string' && code.length > 0;
  if (!isOSError) throw err;
  const fallback = resolve(here, 'out');
  build(fallback);
  console.log(`output dir ${requested} unavailable (${code}); wrote ${join(fallback, 'dossier.json')}`);
}
