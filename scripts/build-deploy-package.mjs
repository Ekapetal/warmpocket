/**
 * Regenerate deploy-package/ from web/.
 *
 * The site files are copies, so they are not tracked in git; this script
 * rebuilds the folder whenever web/ changes.
 */
import { mkdir, copyFile, readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = resolve(fileURLToPath(new URL('.', import.meta.url)));
const ROOT = resolve(HERE, '..');
const WEB = join(ROOT, 'web');
const OUT = join(ROOT, 'deploy-package');

await mkdir(OUT, { recursive: true });
const files = (await readdir(WEB)).filter((f) => /\.(html|css)$/.test(f));
for (const f of files) {
  await copyFile(join(WEB, f), join(OUT, f));
  console.log('copied', f);
}
console.log(`\n${files.length} site files ready in deploy-package/`);
