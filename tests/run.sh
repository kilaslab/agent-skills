#!/usr/bin/env bash
# Tests for the pr-evidence scripts. No network and no GitHub access needed.
# Usage: bash tests/run.sh
set -euo pipefail

root=$(cd "$(dirname "$0")/.." && pwd)
scripts=$root/skills/pr-evidence/scripts
work=$(mktemp -d)
server_pid=""
cleanup() {
  if [ -n "$server_pid" ]; then
    kill "$server_pid" 2>/dev/null || true
    wait "$server_pid" 2>/dev/null || true
  fi
  rm -rf "$work"
}
trap cleanup EXIT

fails=0
check() {
  # check <name> <command...>: pass when the command exits 0.
  local name=$1
  shift
  if "$@" >/dev/null 2>&1; then
    echo "ok   $name"
  else
    echo "FAIL $name"
    fails=$((fails + 1))
  fi
}

echo "# push-assets.sh"
git init -q --bare "$work/remote.git"
git init -q "$work/repo"
cd "$work/repo"
git -c user.name=t -c user.email=t@t commit -q --allow-empty -m init
git remote add origin ../remote.git
echo a >a.png
echo b >b.png
export GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@t GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@t
head_before="$(git branch --show-current) $(git rev-parse HEAD)"

urls=$(REPO=o/r "$scripts/push-assets.sh" demo a.png b.png)
check "prints one URL per file" test "$(wc -l <<<"$urls" | tr -d ' ')" = 2
check "URL uses blob and raw=true" grep -q 'https://github.com/o/r/blob/pr-assets/demo/demo/a.png?raw=true' <<<"$urls"

echo c >b.png
echo d >d.png
REPO=o/r "$scripts/push-assets.sh" demo b.png d.png >/dev/null
remote=(git --git-dir=../remote.git)
check "second run adds a commit" test "$("${remote[@]}" rev-list --count pr-assets/demo)" = 2
check "branch is orphan (one root)" test "$("${remote[@]}" rev-list --max-parents=0 pr-assets/demo | wc -l | tr -d ' ')" = 1
check "keeps the old file" "${remote[@]}" cat-file -e pr-assets/demo:demo/a.png
check "replaces a file" test "$("${remote[@]}" show pr-assets/demo:demo/b.png)" = c
check "adds a new file" "${remote[@]}" cat-file -e pr-assets/demo:demo/d.png
check "current branch and HEAD unchanged" test "$(git branch --show-current) $(git rev-parse HEAD)" = "$head_before"
check "working tree has no staged change" git diff --cached --quiet
check "fails on a missing file" bash -c "! REPO=o/r '$scripts/push-assets.sh' demo missing.png"

echo "# api-capture.sh"
cat >"$work/server.py" <<'PY'
import json, sys
from http.server import BaseHTTPRequestHandler, HTTPServer

class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def reply(self, code, body):
        data = json.dumps(body).encode() if body is not None else b""
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        n = int(self.headers.get("Content-Length", 0))
        sent = json.loads(self.rfile.read(n) or b"{}")
        self.reply(201, {"id": 1, "email": sent.get("email"), "accessToken": "tok-123",
                         "auth": self.headers.get("Authorization")})

    def do_GET(self):
        if self.path.startswith("/empty"):
            self.reply(204, None)
        else:
            self.reply(200, {"items": list(range(100))})

s = HTTPServer(("127.0.0.1", 0), H)
print(s.server_port, flush=True)
s.serve_forever()
PY
python3 "$work/server.py" >"$work/port" &
server_pid=$!
for _ in $(seq 50); do [ -s "$work/port" ] && break; sleep 0.1; done
base="http://127.0.0.1:$(cat "$work/port")"

API_AUTH="Bearer SECRET-XYZ" "$scripts/api-capture.sh" "$work/post.md" POST "$base/api/users?x=1" \
  '{"email":"qa@example.com","password":"p4ss"}' >/dev/null
check "writes method, path and status" grep -q '`POST /api/users?x=1`\*\* → `201`' "$work/post.md"
check "hides the host" bash -c "! grep -q 127.0.0.1 '$work/post.md'"
check "redacts the request password" bash -c "grep -q '\"password\": \"\[REDACTED\]\"' '$work/post.md' && ! grep -q p4ss '$work/post.md'"
check "redacts the response token" bash -c "! grep -q tok-123 '$work/post.md'"
check "never writes API_AUTH" bash -c "! grep -q SECRET-XYZ '$work/post.md'"

MAX_LINES=10 "$scripts/api-capture.sh" "$work/long.md" GET "$base/list" >/dev/null
check "cuts a long response" grep -q 'more lines)' "$work/long.md"

"$scripts/api-capture.sh" "$work/empty.md" GET "$base/empty" >/dev/null
check "shows an empty body" grep -q '(empty body)' "$work/empty.md"

echo
if [ "$fails" -eq 0 ]; then
  echo "all tests passed"
else
  echo "$fails test(s) failed"
  exit 1
fi
