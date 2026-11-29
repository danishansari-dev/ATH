/**
 * Production build script for the ATH Chrome Manifest V3 extension.
 * Bundles TypeScript entry points with esbuild and copies static extension assets into dist/.
 */
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'src');
const DIST_DIR = path.join(ROOT, 'dist');

/**
 * Recursively copies a file or directory from src to dest.
 * @param {string} src - Source path
 * @param {string} dest - Destination path
 */
function copyRecursive(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
    return;
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

/**
 * Bundles all MV3 entry points into dist/ while keeping content script classic-script compatible.
 */
async function main() {
  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(DIST_DIR, { recursive: true });

  // Content scripts in MV3 manifest declarations run as classic scripts, so bundle as IIFE.
  await build({
    entryPoints: [path.join(SRC_DIR, 'content', 'content-script.ts')],
    outfile: path.join(DIST_DIR, 'content', 'content-script.js'),
    bundle: true,
    format: 'iife',
    target: ['chrome114'],
    platform: 'browser',
    sourcemap: false,
    minify: false,
    legalComments: 'none'
  });

  // Service worker, popup, and options pages run natively as ES modules in MV3.
  await build({
    entryPoints: {
      'background/service-worker': path.join(SRC_DIR, 'background', 'service-worker.ts'),
      'popup/popup': path.join(SRC_DIR, 'popup', 'popup.ts'),
      'options/options': path.join(SRC_DIR, 'options', 'options.ts')
    },
    outdir: DIST_DIR,
    bundle: true,
    format: 'esm',
    target: ['chrome114'],
    platform: 'browser',
    sourcemap: false,
    minify: false,
    legalComments: 'none'
  });

  const staticFiles = [
    ['manifest.json', 'manifest.json'],
    ['icons', 'icons'],
    ['content/highlighter.css', 'content/highlighter.css'],
    ['popup/popup.html', 'popup/popup.html'],
    ['popup/popup.css', 'popup/popup.css'],
    ['options/options.html', 'options/options.html'],
    ['options/options.css', 'options/options.css']
  ];

  for (const [srcRel, destRel] of staticFiles) {
    const srcPath = path.join(SRC_DIR, srcRel);
    if (fs.existsSync(srcPath)) {
      copyRecursive(srcPath, path.join(DIST_DIR, destRel));
    }
  }

  console.log('Built ATH Chrome Extension into dist/');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
