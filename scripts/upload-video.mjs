/**
 * Upload the demo video to the repository through the Git Data API.
 *
 * The Contents API only handles text, so a binary file has to go through
 * git/blobs -> git/trees -> git/commits -> git/refs.
 */
import { readFile, stat } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = resolve(fileURLToPath(new URL('.', import.meta.url)));
const ROOT = resolve(HERE, '..');
const TOKEN_FILE = process.env.TOKEN_FILE
  || 'F:/dorahacks/3.Gnome Tavern(4585907)/Github API 4585907@qq.com.txt';
const OWNER = 'Ekapetal';
const REPO = 'warmpocket';
const BRANCH = 'main';
const API = `https://api.github.com/repos/${OWNER}/${REPO}`;

const TARGET_PATH = process.env.VIDEO_PATH || 'demo/warmpocket-demo.mp4';

const raw = await readFile(TOKEN_FILE, 'utf8');
const TOKEN = (raw.match(/github_pat_[A-Za-z0-9_]+/) || raw.match(/ghp_[A-Za-z0-9]{20,}/))[0];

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
  if (res.status >= 300) {
    throw new Error(`${method} ${path} -> ${res.status}: ${text.slice(0, 300)}`);
  }
  return json;
}

const src = join(ROOT, TARGET_PATH);
const buf = await readFile(src);
console.log(`uploading ${basename(src)} (${(buf.length / 1024 / 1024).toFixed(2)} MB)`);

// 1. Create the blob.
const blob = await api('POST', '/git/blobs', {
  content: buf.toString('base64'),
  encoding: 'base64',
});
console.log('blob:', blob.sha);

// 2. Read the current tree.
const branch = await api('GET', `/git/ref/heads/${BRANCH}`);
const commit = await api('GET', `/git/commits/${branch.object.sha}`);
const tree = await api('GET', `/git/trees/${commit.tree.sha}?recursive=1`);

// Reuse the existing entries so the new tree keeps every other file.
const entries = tree.tree
  .filter((e) => e.path !== TARGET_PATH)
  .map((e) => ({ path: e.path, mode: e.mode, type: e.type, sha: e.sha }));

entries.push({ path: TARGET_PATH, mode: '100644', type: 'blob', sha: blob.sha });
console.log('tree entries:', entries.length);

// 3. Create the tree.
const newTree = await api('POST', '/git/trees', { base_tree: commit.tree.sha, tree: entries });
console.log('tree:', newTree.sha);

// 4. Commit.
const newCommit = await api('POST', '/git/commits', {
  message: `docs: add ${basename(src)} (real testnet transactions)`,
  tree: newTree.sha,
  parents: [branch.object.sha],
});
console.log('commit:', newCommit.sha);

// 5. Move the branch.
await api('PATCH', `/git/refs/heads/${BRANCH}`, {
  sha: newCommit.sha,
  force: false,
});
console.log('\ndone: https://github.com/' + OWNER + '/' + REPO + '/blob/' + BRANCH + '/' + TARGET_PATH);
