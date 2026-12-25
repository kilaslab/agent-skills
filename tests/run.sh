#!/usr/bin/env bash
# Tests for the scripts of all skills. No network and no GitHub access needed.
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

echo "# storyboard.mjs"
board=$root/skills/feature-storyboard/scripts/storyboard.mjs
example=$root/skills/feature-storyboard/examples/cake-order
# broken <name> <js that changes the spec s>: a copy of the example with one defect.
broken() {
  node -e "const fs=require('fs');const s=JSON.parse(fs.readFileSync('$example/spec.json'));const c=s.stories[0].chapters;$2;fs.writeFileSync('$work/cake/$1.json',JSON.stringify(s))"
}
# refuses <name> <text> [--check]: the script exits 1 and says why.
refuses() {
  local said code=0
  said=$(node "$board" "$work/cake/$1.json" --out "$work/refused" "${@:3}" 2>&1) || code=$?
  [ "$code" = 1 ] && grep -qF -- "$2" <<<"$said"
}
cp -R "$example" "$work/cake"
check "accepts the example flow" node "$board" "$example/spec.json" --check
broken no-press "delete c[0].steps[1].press; delete c[0].steps[1].target"
check "refuses a step with no cause" refuses no-press "nothing shows why the next screen appears" --check
broken no-text "delete c[1].text"
check "refuses a chapter with no cause" refuses no-text "nothing shows why the next chapter starts" --check
broken no-return "delete c[0].sidePaths[0].ends"
check "refuses a side path that goes nowhere" refuses no-return 'give "returnsTo"' --check
broken no-result "c[1].steps.pop()"
check "refuses a last press with no result" refuses no-result "has a press but no result" --check
broken no-steps "delete c[1].steps"
check "refuses a chapter with no steps" refuses no-steps '"steps" is missing or empty' --check
if (cd "$root" && node "$board" "$example/spec.json" --out "$work/board") >"$work/board.log" 2>&1; then
  check "writes one self-contained board" bash -c "[ \$(grep -o 'src=\"data:image/png' '$work/board/storyboard.html' | wc -l) -eq 7 ] && ! grep -qE 'src=\"(http|screens)' '$work/board/storyboard.html'"
  check "writes one image per chapter or more" test -s "$work/board/chapter-1-2.png"
  check "exports nothing for other tools by default" test ! -e "$work/board/export"
  node "$board" "$example/spec.json" --export --out "$work/export" >/dev/null 2>&1
  check "exports each step as a picture and as HTML with no script" bash -c "[ \$(ls '$work/export/export/steps' | wc -l) -eq 14 ] && ! grep -lE '<script' '$work'/export/export/steps/*.html '$work/export/export/board.html'"
  check "exports canvas files that all exist" node -e "
    const fs = require('fs'), p = '$work/export/export/canvas/project/', j = JSON.parse(fs.readFileSync(p + 'canvas.json'));
    if (j.order.length !== 2) process.exit(1);
    for (const f of j.order) for (const m of fs.readFileSync(p + f, 'utf8').matchAll(/src=\"(steps[^\"]+)\"/g)) fs.accessSync(p + m[1]);"
  check "exports the box of the pressed control" node -e "
    const s = JSON.parse(require('fs').readFileSync('$work/export/export/board.json')).stories[0].chapters[0].steps[0];
    process.exit(s.pressed.length === 4 && s.image === 'steps/1-1.png' ? 0 : 1)"
  check "draws the box with a border, which Figma reads" bash -c "! grep -qE '\.ring[^}]*outline' '$work/export/export/board.html'"
  check "the copy of a screen keeps the size of its device" bash -c "grep -q 'html{[^}]*width:390px!important;height:844px!important' '$work/export/export/steps/1-1.html' && ! grep -qE '@media|[0-9]vh' '$work/export/export/steps/1-1.html'"
  node "$board" "$example/spec.json" --out "$work/export" >/dev/null 2>&1
  check "a build without --export removes the old export" test ! -e "$work/export/export"
  mkdir -p "$work/mine/export" && echo keep >"$work/mine/export/notes.txt"
  check "refuses to replace an export folder of the user" bash -c "! node '$board' '$example/spec.json' --export --out '$work/mine' >/dev/null && test -f '$work/mine/export/notes.txt'"
  broken no-control "c[0].steps[0].target='Lemon cake'"
  check "refuses a control that is not there" refuses no-control "is not on this screen"
  broken heading "c[0].steps[0].target='Order a cake'"
  check "refuses a heading as a control" refuses heading "not a control"
  broken wrong-press "c[0].steps[1].state.step='review'; c[0].steps[1].target='Order for Rp180.000'"
  check "reports a press that gives another screen" bash -c "node '$board' '$work/cake/wrong-press.json' --out '$work/wrong' | grep -qF 'does not show the text of step 3'"
  broken opens "c[0].sidePaths[0].opens='Sunday'"
  check "marks the control that opens a side path" bash -c "node '$board' '$work/cake/opens.json' --out '$work/opens' >/dev/null && grep -qF '<b>2a</b>' '$work/opens/storyboard.html'"
  broken disabled "c[0].steps[1].target='Friday, full'"
  check "refuses a disabled control" refuses disabled "is disabled, covered, hidden"
  broken outside "c[0].steps[0].target='@9000,0,10,10'"
  check "refuses a box outside the screen" refuses outside "inside the 390x844 screen"
elif grep -qE 'Playwright is missing|No browser' "$work/board.log"; then
  echo "skip storyboard build: no Playwright or no browser"
else
  check "builds the example" false
  cat "$work/board.log"
fi

echo
if [ "$fails" -eq 0 ]; then
  echo "all tests passed"
else
  echo "$fails test(s) failed"
  exit 1
fi
