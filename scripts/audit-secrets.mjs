#!/usr/bin/env node
/**
 * Secret-leak audit for the WarmPocket repository.
 *
 * SECURITY: this script contains NO secrets. It discovers the sensitive
 * values at runtime by parsing the wallet note kept OUTSIDE the repository,
 * then checks whether any of them appear inside the repo (working tree and
 * full git history). Nothing is ever hardcoded here.
 *
 * Usage:
 *   node scripts/audit-secrets.mjs
 *   WALLET_NOTE=/path/to/wallet.txt node scripts/audit-secrets.mjs
 */
import { readFile, readdir, stat } from 'node:fs/promises';
import { join, relative, sep, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileP = promisify(execFile);
const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const WORKSPACE = resolve(ROOT, '..');

// Locate the wallet note outside the repo.
const candidates = [
  process.env.WALLET_NOTE,
  join(WORKSPACE, 'Adena wallet 4585907@qq.com.txt'),
].filter(Boolean);

let note = null;
let notePath = null;
for (const c of candidates) {
  try { note = await readFile(c, 'utf8'); notePath = c; break; } catch { /* next */ }
}
if (!note) {
  console.log('Wallet note not found — running pattern-only checks (no exact-value comparison).');
  console.log('Set WALLET_NOTE=/path/to/wallet.txt for a full audit.');
}

const secrets = [];
if (note) {
  const seed = note.match(/Seed[:：]\s*\n\s*([a-z\s]+)/i)?.[1]?.trim();
  const pk = note.match(/private\s*key[:：]\s*([0-9a-fA-F]{64})/i)?.[1];
  const addr = note.match(/\b(g1[a-z0-9]{38,})\b/i)?.[1];
  if (seed) secrets.push({ kind: 'mnemonic', value: seed, severity: 'CRITICAL' });
  if (pk) secrets.push({ kind: 'private key', value: pk, severity: 'CRITICAL' });
  if (addr) secrets.push({ kind: 'wallet address', value: addr, severity: 'REVIEW' });
}
const SEED_WORDS = new Set(
  secrets.filter((s) => s.kind === 'mnemonic').flatMap((s) => s.value.toLowerCase().split(/\s+/))
);

const mask = (s) =>
  s.length <= 8 ? s[0] + '*'.repeat(s.length - 1) : s.slice(0, 4) + '*'.repeat(Math.max(s.length - 8, 4)) + s.slice(-4);

const findings = [];
const seen = new Set();
function add(severity, file, lineNo, kind, sample) {
  const key = `${severity}|${file}|${lineNo}|${kind}|${sample}`;
  if (seen.has(key)) return;
  seen.add(key);
  findings.push({ severity, file, lineNo, kind, sample });
}

function scanText(text, label) {
  const lines = text.split(/\r?\n/);
  lines.forEach((line, i) => {
    const ln = i + 1;

    for (const s of secrets) {
      if (line.includes(s.value)) add(s.severity, label, ln, `${s.kind} (exact)`, mask(s.value));
    }

    // 4+ consecutive seed words (catches reformatted / split mnemonics)
    const words = line.toLowerCase().match(/[a-z]+/g) || [];
    for (let i = 0; i + 4 <= words.length; i++) {
      const run = words.slice(i, i + 4);
      if (run.every((w) => SEED_WORDS.has(w))) {
        add('CRITICAL', label, ln, 'mnemonic fragment (4+ seed words)', run.join(' '));
        break;
      }
    }

    // key/seed assignment patterns
    if (/\b(private[_\s-]?key|privkey|secret[_\s-]?key|mnemonic|seed[_\s-]?phrase)\b\s*[:=]/i.test(line)) {
      if (!/seed\s*phrase\b.*\bexample\b/i.test(line) && !/\bmatch\b|\.exec\b|readFile/i.test(line)) {
        add('CRITICAL', label, ln, 'key/seed assignment', line.trim().slice(0, 70));
      }
    }
    if (/^\s*(seed|mnemonic|助记词|私钥|种子)\s*[:：]/i.test(line)) {
      add('CRITICAL', label, ln, 'seed/mnemonic label', line.trim().slice(0, 60));
    }

    // 64-hex strings that are not known-benign
    for (const h of line.match(/\b[0-9a-fA-F]{64}\b/g) || []) {
      const low = h.toLowerCase();
      if (low === 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855') continue;
      if (/^(0{64}|f{64}|a{64}|1234567890)/.test(low)) continue;
      add('REVIEW', label, ln, '64-hex string (verify it is a tx hash / public id)', mask(low));
    }

    // tokens
    for (const g of line.match(/\bgh[pousr]_[A-Za-z0-9]{20,}/g) || []) add('CRITICAL', label, ln, 'GitHub token', mask(g));
    for (const g of line.match(/github_pat_[A-Za-z0-9_]{20,}/g) || []) add('CRITICAL', label, ln, 'fine-grained PAT', mask(g));
  });
}

// ---- worktree ----
async function walk(dir, acc = []) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.git') continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) await walk(p, acc);
    else acc.push(p);
  }
  return acc;
}
const files = await walk(ROOT);
for (const f of files) {
  const st = await stat(f);
  if (st.size > 3 * 1024 * 1024) continue;
  let text;
  try { text = await readFile(f, 'utf8'); } catch { continue; }
  if (text.includes('\u0000')) continue;
  scanText(text, relative(ROOT, f).split(sep).join('/'));
}

// ---- git history (every blob of every commit) ----
const { stdout: log } = await execFileP('git', ['log', '--all', '--pretty=format:%H'], { cwd: ROOT });
const commits = log.split(/\s+/).filter(Boolean);
let blobs = 0;
for (const c of commits) {
  const { stdout: tree } = await execFileP('git', ['ls-tree', '-r', c], { cwd: ROOT });
  for (const line of tree.split('\n').filter(Boolean)) {
    const parts = line.split(/\s+/);
    const sha = parts[2];
    const path = parts.slice(3).join(' ').replace(/"/g, '');
    if (!sha) continue;
    let content;
    try {
      const r = await execFileP('git', ['cat-file', '-p', sha], { cwd: ROOT, maxBuffer: 8 * 1024 * 1024 });
      content = r.stdout;
    } catch { continue; }
    if (content.includes('\u0000')) continue;
    blobs++;
    scanText(content, `history:${c.slice(0, 8)}/${path}`);
  }
}

// ---- git internals ----
for (const cmd of [['config', '--local', '--list'], ['remote', '-v'], ['stash', 'list']]) {
  try {
    const { stdout } = await execFileP('git', cmd, { cwd: ROOT });
    if (stdout.trim()) scanText(stdout, `git:${cmd.join(' ')}`);
  } catch { /* ignore */ }
}

// ---- report ----
console.log('========================================================');
console.log(' WarmPocket secret-leak audit');
console.log('========================================================');
console.log(`wallet note    : ${notePath ? notePath.replace(WORKSPACE, '..') : 'not found (pattern checks only)'}`);
console.log(`worktree files : ${files.length}`);
console.log(`commits        : ${commits.length}`);
console.log(`history blobs  : ${blobs}`);
console.log('');

const order = ['CRITICAL', 'REVIEW'];
for (const sev of order) {
  const list = findings.filter((f) => f.severity === sev);
  if (!list.length) continue;
  console.log(`--- ${sev} (${list.length}) ---`);
  for (const f of list) {
    console.log(`  [${f.kind}] ${f.file}:${f.lineNo}`);
    console.log(`      ${f.sample}`);
  }
  console.log('');
}
if (!findings.length) console.log('No secret material or secret-shaped strings detected.\n');

console.log('--- verdict ---');
const crit = findings.filter((f) => f.severity === 'CRITICAL');
if (crit.length) {
  console.log('  CRITICAL items present — do NOT publish until resolved.');
  process.exitCode = 1;
} else {
  console.log('  No mnemonic / private key / token found in the repository.');
}
const addrHits = findings.filter((f) => f.kind === 'wallet address (exact)');
console.log(`  Wallet address occurrences: ${addrHits.length} (public address — see note below)`);
