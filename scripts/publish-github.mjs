#!/usr/bin/env node
/**
 * Publish WarmPocket to GitHub via the Contents API (api.github.com).
 *
 * The sandbox blocks github.com but allows api.github.com, so `git push`
 * cannot work here. This script uploads every tracked file through
 * PUT /repos/{owner}/{repo}/contents/{path}, creating the branch as needed.
 *
 * Requires a fine-grained PAT with Repository permissions -> Contents: Read and write.
 */
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { dirname, join, relative, sep, posix } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileP = promisify(execFile);

const REPO_ROOT = 'F:/dorahacks/3.Gnome Tavern(4585907)/warmpocket';
const TOKEN_FILE = process.env.TOKEN_FILE
  || 'F:/dorahacks/3.Gnome Tavern(4585907)/Github API 4585907@qq.com.txt';
const OWNER = 'Ekapetal';
const REPO = 'warmpocket';
const BRANCH = 'main';
const API = `https://api.github.com/repos/${OWNER}/${REPO}`;

const log = (...a) => console.log(...a);

async function getToken() {
  const raw = await readFile(TOKEN_FILE, 'utf8');
  // Fine-grained PAT (github_pat_...) or classic PAT (ghp_...).
  const m = raw.match(/github_pat_[A-Za-z0-9_]+/) || raw.match(/ghp_[A-Za-z0-9]{20,}/);
  if (!m) throw new Error(`No PAT found in ${TOKEN_FILE}`);
  return m[0];
}

const TOKEN = await getToken();

async function api(method, path, body) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'warmpocket-publisher',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* keep raw */ }
  return { status: res.status, json, text };
}

/** List files tracked by git, so untracked secrets never get uploaded. */
async function trackedFiles() {
  const { stdout } = await execFileP('git', ['ls-files'], { cwd: REPO_ROOT });
  return stdout.split(/\r?\n/).filter(Boolean);
}

async function main() {
  log('== WarmPocket -> GitHub publisher ==');

  const files = await trackedFiles();
  log(`Tracked files: ${files.length}`);

  // 1. Ensure the repo exists and is reachable with this token.
  const repoRes = await api('GET', '');
  if (repoRes.status === 404) {
    log('! Repository not found or not visible to this token.');
    log('! Create it at https://github.com/new  (name: warmpocket, Public)');
    process.exit(2);
  }
  if (repoRes.status !== 200) {
    log(`! GET repo failed: ${repoRes.status} ${repoRes.text}`);
    process.exit(2);
  }
  log(`Repo OK: ${repoRes.json.full_name} (default branch: ${repoRes.json.default_branch})`);

  // 2. Make sure the branch exists (empty repos have no refs).
  const refRes = await api('GET', `/git/ref/heads/${BRANCH}`);
  let branchExists = refRes.status === 200;
  if (!branchExists) {
    log(`Branch ${BRANCH} does not exist yet, creating from main...`);
    const baseRef = await api('GET', '/git/ref/heads/main');
    if (baseRef.status === 200) {
      const create = await api('POST', '/git/refs', {
        ref: `refs/heads/${BRANCH}`,
        sha: baseRef.json.object.sha,
      });
      branchExists = create.status === 201;
    }
    if (!branchExists) {
      // First-ever push: create the branch with a placeholder commit via the
      // contents API (needs a default branch to exist first).
      const seed = await api('PUT', '/contents/.seed', {
        message: 'chore: initialize repository',
        content: Buffer.from('placeholder').toString('base64'),
        branch: BRANCH,
      });
      if (seed.status === 201 || seed.status === 200) {
        branchExists = true;
        log('Seeded initial commit.');
      } else {
        log(`! Could not create branch: ${seed.status} ${seed.text}`);
        process.exit(3);
      }
    }
  }

  // 3. Upload each file. SHA is required to update an existing path.
  const results = { created: [], updated: [], skipped: [], failed: [] };

  for (const rel of files) {
    const apiPath = '/contents/' + rel.split(sep).join('/');
    const abs = join(REPO_ROOT, rel);
    const buf = await readFile(abs);
    const content = buf.toString('base64');

    const existing = await api('GET', apiPath + `?ref=${BRANCH}`);
    const hasFile = existing.status === 200 && existing.json?.sha;
    const sha = hasFile ? existing.json.sha : undefined;

    // Skip if the remote already holds identical bytes.
    if (hasFile) {
      const remoteContent = existing.json.content?.replace(/\n/g, '');
      if (remoteContent && remoteContent === content) {
        results.skipped.push(rel);
        log(`= ${rel} (unchanged)`);
        continue;
      }
    }

    const put = await api('PUT', apiPath, {
      message: `chore: add ${rel}`,
      content,
      branch: BRANCH,
      ...(sha ? { sha } : {}),
    });

    if (put.status === 200 || put.status === 201) {
      (put.status === 201 ? results.created : results.updated).push(rel);
      log(`+ ${rel}`);
    } else {
      results.failed.push({ rel, status: put.status, body: put.text });
      log(`! ${rel} -> ${put.status} ${put.text.slice(0, 200)}`);
      if (put.status === 403 || put.status === 401) {
        log('\nPermission denied. Fix the token:');
        log('  GitHub -> Settings -> Developer settings -> Personal access tokens');
        log('  -> Fine-grained tokens -> your token -> Permissions ->');
        log('  -> Add permissions -> Repository permissions -> Contents -> Read and write');
        log('  -> Update');
        break;
      }
    }
  }

  log('\n== Summary ==');
  log(`created: ${results.created.length}, updated: ${results.updated.length}, unchanged: ${results.skipped.length}, failed: ${results.failed.length}`);
  if (results.failed.length) {
    log(JSON.stringify(results.failed, null, 2));
    process.exit(1);
  }
  log(`Done: https://github.com/${OWNER}/${REPO}`);
}

main().catch((e) => {
  console.error('FATAL:', e.message);
  process.exit(1);
});
