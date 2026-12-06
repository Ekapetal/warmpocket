/**
 * Remove a file from the repository's HEAD tree.
 *
 * The Contents API cannot delete a path; the Git Data API can, by rebuilding
 * the tree without the entry.
 *
 * Usage:
 *   node scripts/delete-remote-path.mjs scripts/caption-shim.mjs
 */
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileP = promisify(execFile);
const TOKEN_FILE = process.env.TOKEN_FILE
  || 'F:/dorahacks/3.Gnome Tavern(4585907)/Github API 4585907@qq.com.txt';
const OWNER = 'Ekapetal';
const REPO = 'warmpocket';
const BRANCH = 'main';
const API = `https://api.github.com/repos/${OWNER}/${REPO}`;

const targets = process.argv.slice(2);
if (!targets.length) {
  console.log('usage: node scripts/delete-remote-path.mjs <path> [...]');
  process.exit(1);
}

const raw = (await import('node:fs/promises')).readFile;
const fs = await import('node:fs/promises');
const tokenText = await fs.readFile(TOKEN_FILE, 'utf8');
const TOKEN = (tokenText.match(/github_pat_[A-Za-z0-9_]+/) || tokenText.match(/ghp_[A-Za-z0-9]{20,}/))[0];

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
  if (res.status >= 300) throw new Error(`${method} ${path} -> ${res.status}: ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}

const branch = await api('GET', `/git/ref/heads/${BRANCH}`);
const commit = await api('GET', `/git/commits/${branch.object.sha}`);
const tree = await api('GET', `/git/trees/${commit.tree.sha}?recursive=1`);

const removed = tree.tree.filter((e) => targets.includes(e.path)).map((e) => e.path);
const entries = tree.tree
  .filter((e) => e.type === 'blob' && !targets.includes(e.path))
  .map((e) => ({ path: e.path, mode: e.mode, type: 'blob', sha: e.sha }));
console.log('removing from remote tree:', removed.length ? removed : '(nothing matched)');

const newTree = await api('POST', '/git/trees', { tree: entries });
const newCommit = await api('POST', '/git/commits', {
  message: 'chore: remove stale files from the published tree',
  tree: newTree.sha,
  parents: [branch.object.sha],
});
await api('PATCH', `/git/refs/heads/${BRANCH}`, { sha: newCommit.sha, force: false });
console.log('commit:', newCommit.sha);
console.log('done');
