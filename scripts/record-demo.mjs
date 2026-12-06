/**
 * WarmPocket demo recorder.
 *
 * Drives the real web app in headless Chrome and records the screen with
 * Playwright's video capture. A small `window.adena` shim is injected so the
 * page can talk to the local wallet bridge; every transaction that appears in
 * the recording is a REAL transaction on the Gno.land testnet.
 *
 * Usage:
 *   node scripts/record-demo.mjs [--out demo] [--headed] [--act N]
 */
import { chromium } from 'playwright-core';
import { mkdir, rm, readdir, rename } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CAPTION_SHIM } from './caption-shim.mjs';

const HERE = resolve(fileURLToPath(new URL('.', import.meta.url)));
const ROOT = resolve(HERE, '..');

const args = process.argv.slice(2);
const argOf = (n, d) => {
  const i = args.indexOf(n);
  return i >= 0 && args[i + 1] ? args[i + 1] : d;
};
const OUT = resolve(ROOT, argOf('--out', 'demo'));
const HEADED = args.includes('--headed');
const BRIDGE = 'http://127.0.0.1:8788';
const APP = 'http://127.0.0.1:8777/index.html';
const STYLES = 'http://127.0.0.1:8777/envelope-styles.html';
const CHAIN = 'https://latest.testnets.gno.land/r/g1l4ummjltcfraqysyklw3vchf2vwl85fqnssupe/warmpocket';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
// The share dialog prints the current origin. In the recording we show the
// public site instead of the local dev server, so the video reads like the
// real product. Claiming still works because only the code matters.
const PUBLIC_ORIGIN = process.env.PUBLIC_ORIGIN || 'https://warmpocket.app';

const log = (...a) => console.log('  ', ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const ADENA_SHIM = `
(() => {
  const BRIDGE = '${BRIDGE}';
  const j = (u, o) => fetch(u, o).then(r => r.json());
  window.adena = {
    async GetAccount() { return j(BRIDGE + '/account'); },
    async AddEstablish() { return j(BRIDGE + '/establish'); },
    async DoContract(payload) {
      return j(BRIDGE + '/do-contract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    },
  };
})();
`;

const state = { errors: [], claimUrl: null, planClaimUrl: null, created: false, claimed: false, planStatus: '' };

/** Show an on-screen caption for the current scene. */
async function caption(page, title, sub = '') {
  await page.evaluate(
    ([t, s]) => { if (window.__wpCaption) window.__wpCaption(t, s); },
    [title, sub]
  ).catch(() => {});
}

async function main() {
  await rm(OUT, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });

  const browser = await chromium.launch({
    executablePath: CHROME,
    headless: !HEADED,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: OUT, size: { width: 1440, height: 900 } },
  });
  await context.addInitScript(ADENA_SHIM);
  await context.addInitScript(CAPTION_SHIM);

  const page = await context.newPage();
  const video = page.video();
  // Every scene happens on this single page so the recording stays one
  // continuous clip (Playwright records per page, not per context).
  page.on('pageerror', (e) => state.errors.push(String(e.message)));
  page.on('console', (m) => {
    if (m.type() === 'error') state.errors.push('console: ' + m.text());
  });

  // ---------- 1. on-chain render page ----------
  log('act 1 · on-chain render page');
  await caption(page, 'Every WarmPocket lives on chain', 'Gno.land testnet · onyx-1');
  await page.goto(CHAIN, { waitUntil: 'domcontentloaded', timeout: 40000 })
    .catch(() => log('  (unreachable from sandbox, skipped)'));
  await sleep(3000);

  // ---------- 2. web app home ----------
  log('act 2 · web app home');
  await caption(page, 'WarmPocket', 'Gift envelopes that arrive right on time');
  await page.goto(APP, { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(1800);
  await page.evaluate(() => window.scrollTo({ top: 0 }));
  await sleep(1000);

  // ---------- 3. connect wallet ----------
  log('act 3 · connect Adena wallet');
  await caption(page, 'Connect the wallet', 'Adena · Gno.land testnet');
  await page.click('#walletBtn');
  await page.waitForTimeout(3000);
  const connected = await page.evaluate(() => {
    const b = document.querySelector('#walletStatus b');
    return b ? b.textContent.trim() : '';
  });
  log('  wallet status:', connected);
  await sleep(1200);

  // ---------- 4. theme + plan form ----------
  log('act 4 · theme + recurring plan form');
  await caption(page, 'Pick a theme and a schedule', 'Monthly · 6 installments · a time zone');
  await page.click('.persona[data-theme="kids"]');
  await page.waitForTimeout(1200);

  // First show the recurring plan form (monthly / installments / time zone).
  await page.click('#tabPlan');
  await page.waitForTimeout(1200);

  await page.fill('#titleInput', 'Growth fund 2027');
  await page.fill('#messageInput', 'Every step, with someone beside you');
  await page.fill('#amountInput', '5');
  await page.fill('#installmentsInput', '6');
  await page.selectOption('#periodSelect', '1');

  // First claim date = today, so the first installment is due right away.
  const today = new Date();
  var y = today.getFullYear();
  var m = String(today.getMonth() + 1).padStart(2, '0');
  var d = String(today.getDate()).padStart(2, '0');
  await page.fill('#startInput', `${y}-${m}-${d}`);
  await page.waitForTimeout(1200);

  await page.evaluate(() => {
    const s = document.getElementById('startPreview');
    if (s) s.scrollIntoView({ block: 'center' });
  });
  await sleep(1600);

  // ---------- 5a. instant gift -> real transaction -> share dialog ----------
  log('act 5a · create instant gift (real on-chain transaction)');
  await page.click('#tabInstant');
  await page.waitForTimeout(1000);
  await page.fill('#titleInput', 'A little thank-you');
  await page.fill('#messageInput', 'For the project you shipped today');
  await page.fill('#amountInput', '2');
  const instantCode = 'gift' + Math.floor(Date.now() / 1000).toString().slice(-4);
  await page.fill('#codeInput', instantCode);
  await page.waitForTimeout(400);

  await page.click('#createBtn');
  await page.waitForTimeout(14000);

  state.created = await page.evaluate(() => {
    const m = document.getElementById('shareModal');
    return !!m && m.classList.contains('show');
  });
  log('  share dialog visible:', state.created);

  state.claimUrl = await page.evaluate(() => {
    const el = document.getElementById('shareUrl');
    return el ? (el.value || el.textContent || '').trim() : null;
  });
  log('  claim url:', state.claimUrl);
  await sleep(900);

  // Present the public origin in the dialog, but keep the working local URL.
  await page.evaluate((pub) => {
    const el = document.getElementById('shareUrl');
    if (el) {
      if ('value' in el) el.value = el.value.replace(/^https?:\/\/[^/]+/, pub);
      else el.textContent = el.textContent.replace(/^https?:\/\/[^/]+/, pub);
    }
  }, PUBLIC_ORIGIN);
  await sleep(2200);

  // ---------- 5b. recurring plan -> real transaction ----------
  log('act 5b · create recurring plan (real on-chain transaction)');
  await page.click('#closeShareBtn');
  await page.waitForTimeout(900);
  await page.click('#tabPlan');
  await page.waitForTimeout(900);
  await page.fill('#titleInput', 'Growth fund 2027');
  await page.fill('#messageInput', 'Every step, with someone beside you');
  await page.fill('#amountInput', '5');
  await page.fill('#installmentsInput', '6');
  await page.selectOption('#periodSelect', '1');
  await page.fill('#startInput', `${y}-${m}-${d}`);
  await page.fill('#codeInput', 'plan' + Math.floor(Date.now() / 1000).toString().slice(-4));
  await page.waitForTimeout(600);
  await page.click('#createBtn');
  await page.waitForTimeout(15000);
  state.planClaimUrl = await page.evaluate(() => {
    const el = document.getElementById('shareUrl');
    return el ? (el.value || el.textContent || '').trim() : null;
  });
  log('  plan claim url:', state.planClaimUrl);
  await page.click('#closeShareBtn').catch(() => {});
  await sleep(1200);

  // ---------- 6. claim the instant gift -> success card + confetti ----------
  log('act 6 · claim page');
  if (state.claimUrl) {
    const cp = page;
    await cp.goto(state.claimUrl, { waitUntil: 'networkidle', timeout: 30000 });
    await cp.waitForTimeout(2600);

    // The envelope has a continuous idle float, so it is never "stable".
    // Dispatch the click directly instead of waiting for stability.
    await cp.evaluate(() => document.getElementById('claimEnvelope')?.click());
    await cp.waitForTimeout(2200);

    await cp.evaluate(() => document.getElementById('claimBtn')?.click());
    await cp.waitForTimeout(15000);

    state.claimed = await cp.evaluate(() => {
      const panel = document.getElementById('claimPanel');
      return !!panel && panel.classList.contains('is-claimed');
    });
    log('  claim success panel visible:', state.claimed);
    await cp.waitForTimeout(3000);
  }

  // ---------- 6b. claim one installment of the recurring plan ----------
  log('act 6b · claim a plan installment');
  if (state.planClaimUrl) {
    await page.goto(state.planClaimUrl, { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(2600);
    await page.evaluate(() => document.getElementById('claimEnvelope')?.click());
    await page.waitForTimeout(2000);
    await page.evaluate(() => document.getElementById('claimBtn')?.click());
    await page.waitForTimeout(15000);
    const paid = await page.evaluate(() => {
      const el = document.getElementById('claimStatus');
      return el ? el.textContent.trim() : '';
    });
    log('  plan status after claim:', paid);
    state.planStatus = paid;
    await sleep(2200);
  }

  // ---------- 7. my warmpockets ----------
  log('act 7 · my warmpockets list');
  await caption(page, 'Progress is verifiable', 'Paid 1 / 6 · next unlock time');
  await page.goto(APP, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  await page.evaluate(() => {
    const g = document.getElementById('giftGrid');
    if (g) g.scrollIntoView({ block: 'center' });
  });
  await sleep(2500);

  // ---------- 8. envelope animation styles ----------
  log('act 8 · six envelope styles');
  await caption(page, 'Six envelope animations', 'classic · neon · paper · luxury gold · petal · coin');
  await page.goto(STYLES, { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(3000);

  // ---------- 9. Chinese UI ----------
  log('act 9 · Chinese UI');
  await caption(page, 'English first, Chinese on demand', 'One switch, links keep the language');
  await page.goto(APP, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await page.click('#langSwitch button[data-lang="zh"]');
  await sleep(600);
  const zhOk = await page.evaluate(() => {
    const t = document.body.innerText;
    return /[一-龥]/.test(t);
  });
  log('  chinese text present:', zhOk);
  await sleep(2500);

  // ---------- save ----------
  await caption(page, '');
  await page.waitForTimeout(2000);
  const videoPath = await video.path();
  await context.close();
  await browser.close();

  const files = await readdir(OUT);
  const vid = files.find((f) => f.endsWith('.webm'));
  if (vid) {
    await rename(join(OUT, vid), join(OUT, 'warmpocket-demo.webm'));
    log('video saved:', join(OUT, 'warmpocket-demo.webm'));
  }

  console.log('\n  === result ===');
  console.log('  page errors     :', state.errors.length ? state.errors.slice(0, 6) : 'none');
  console.log('  share dialog    :', state.created);
  console.log('  claim url       :', state.claimUrl);
  console.log('  claim succeeded :', state.claimed);
  console.log('  plan status     :', state.planStatus);
  console.log('  chinese UI      :', zhOk);
}

main().catch((e) => {
  console.error('RECORDER FAILED:', e);
  process.exit(1);
});
