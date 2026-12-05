#!/usr/bin/env bash
# Push WarmPocket to GitHub using the fine-grained PAT stored in the token file.
# Usage: bash scripts/push-github.sh
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TOKEN_FILE="${TOKEN_FILE:-F:/dorahacks/3.Gnome Tavern(4585907)/Github API 4585907@qq.com.txt}"
REMOTE="https://github.com/Ekapetal/warmpocket.git"
USER_NAME="${GIT_USER_NAME:-Ekapetal}"

TOKEN="$(grep -o 'github_pat_[A-Za-z0-9_]*' "$TOKEN_FILE" | head -1)"
if [ -z "$TOKEN" ]; then
  echo "ERROR: no token found in $TOKEN_FILE" >&2
  exit 1
fi

cd "$REPO_ROOT"

echo ">> checking token write access..."
CODE=$(curl -s -o /tmp/wp_probe.json -w "%{http_code}" -X PUT \
  -H "Authorization: Bearer $TOKEN" \
  -H "Accept: application/vnd.github+json" \
  -d '{"message":"probe","content":"dGVzdA==","branch":"main"}' \
  "${REMOTE/https:\/\/github.com/https:\/\/api.github.com/repos}/contents/.wp_probe.txt")

if [ "$CODE" != "201" ] && [ "$CODE" != "200" ]; then
  echo "ERROR: token cannot write (HTTP $CODE):" >&2
  cat /tmp/wp_probe.json >&2
  echo >&2
  echo "Fix: GitHub token settings -> Permissions -> Add permissions ->" >&2
  echo "      Repository permissions -> Contents -> Read and write -> Update." >&2
  exit 1
fi
echo ">> token write access OK"

# Remove the probe file created above
SHA=$(curl -s -H "Authorization: Bearer $TOKEN" -H "Accept: application/vnd.github+json" \
  "${REMOTE/https:\/\/github.com/https:\/\/api.github.com/repos}/contents/.wp_probe.txt" | grep -o '"sha": *"[^"]*"' | head -1 | cut -d'"' -f4)
if [ -n "${SHA:-}" ]; then
  curl -s -o /dev/null -X DELETE -H "Authorization: Bearer $TOKEN" \
    -H "Accept: application/vnd.github+json" \
    "${REMOTE/https:\/\/github.com/https:\/\/api.github.com/repos}/contents/.wp_probe.txt" \
    -d "{\"message\":\"cleanup probe\",\"sha\":\"$SHA\",\"branch\":\"main\"}"
  echo ">> probe cleaned up"
fi

echo ">> pushing..."
git push -u "https://${USER_NAME}:${TOKEN}@github.com/Ekapetal/warmpocket.git" main:main

echo ">> done: https://github.com/Ekapetal/warmpocket"
