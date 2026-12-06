/**
 * Record just the on-chain render page for the demo's opening shot.
 *
 * The gnoweb page is slow to render, so it gets its own take with a longer
 * settle time instead of eating into the main recording.
 */
import { chromium } from 'playwright-core';
import { mkdir, rm, readdir, rename } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = resolve(fileURLToPath(new URL('.', import.meta.url)));
const ROOT = resolve(HERE, '..');
const OUT = resolve(ROOT, 'demo', 'chain');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const CHAIN = 'https://latest.testnets.gno.land/r/g1l4ummjltcfraqysyklw3vchf2vwl85fqnssupe/warmpocketen';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  recordVideo: { dir: OUT, size: { width: 1440, height: 900 } },
});
const page = await context.newPage();
const video = page.video();

await page.goto(CHAIN, { waitUntil: 'networkidle', timeout: 60000 }).catch((e) => {
  console.log('goto:', e.message.split('\n')[0]);
});
// Give gnoweb time to render the realm output.
await sleep(9000);

const text = await page.evaluate(() => document.body.innerText.slice(0, 400));
console.log('--- page text ---');
console.log(text);

await sleep(1500);
const vp = await video.path();
await context.close();
await browser.close();

const files = await readdir(OUT);
const v = files.find((f) => f.endsWith('.webm'));
if (v) {
  await rename(join(OUT, v), join(OUT, 'chain.webm'));
  console.log('saved:', join(OUT, 'chain.webm'));
}
