#!/usr/bin/env bash
# Usage: api-capture.sh <out.md> <METHOD> <url> [json-body]
# Calls the endpoint and writes the request and the response as Markdown.
# Auth: set API_AUTH to the full Authorization header value (for example "Bearer <token>").
# The script never writes API_AUTH. Keys that look secret are replaced with "[REDACTED]".
# Set MAX_LINES to change the response line limit (default 60).
set -euo pipefail

if [ $# -lt 3 ]; then
  echo "usage: api-capture.sh <out.md> <METHOD> <url> [json-body]" >&2
  exit 2
fi

out=$1
method=$2
url=$3
body=${4:-}
max_lines=${MAX_LINES:-60}

redact='walk(if type == "object" then with_entries(if (.key | test("token|password|secret|^auth$|authorization|api[_-]?key|otp|cookie|session|jwt|credential|bearer"; "i")) then .value = "[REDACTED]" else . end) else . end)'

scrub() {
  # Remove the API_AUTH value and its token part, wherever they appear.
  local text=$1
  if [ -n "${API_AUTH:-}" ]; then
    text=${text//"$API_AUTH"/[REDACTED]}
    local token=${API_AUTH##* }
    [ ${#token} -ge 8 ] && text=${text//"$token"/[REDACTED]}
  fi
  printf '%s' "$text"
}

pretty() {
  # Pretty-print JSON with secrets redacted. Print other text as it is.
  if jq -e . >/dev/null 2>&1 <<<"$1"; then
    jq "$redact" <<<"$1"
  else
    printf '%s\n' "$1"
  fi
}

curl_args=(-sS -X "$method" -H "Accept: application/json" -w '\n%{http_code} %{time_total}')
[ -n "${API_AUTH:-}" ] && curl_args+=(-H "Authorization: $API_AUTH")
[ -n "$body" ] && curl_args+=(-H "Content-Type: application/json" --data "$body")

raw=$(curl "${curl_args[@]}" "$url")
meta=$(tail -n 1 <<<"$raw")
response=$(sed '$d' <<<"$raw")
status=${meta%% *}
seconds=${meta##* }

# Show the path and query only. The environment line in the PR names the host.
path=$(sed -E 's#^https?://[^/]+##' <<<"$url")

if [ -z "$response" ]; then
  response_pretty="(empty body)"
else
  response_pretty=$(pretty "$response")
fi
total=$(wc -l <<<"$response_pretty" | tr -d ' ')
if [ "$total" -gt "$max_lines" ]; then
  response_pretty="$(head -n "$max_lines" <<<"$response_pretty")
... ($((total - max_lines)) more lines)"
fi

markdown=$(
  printf '**`%s %s`** → `%s` (%.2f s)\n\n' "$method" "$path" "$status" "$seconds"
  printf '<details><summary>Request and response</summary>\n\n'
  if [ -n "$body" ]; then
    printf 'Request:\n\n```json\n%s\n```\n\n' "$(pretty "$body")"
  fi
  printf 'Response:\n\n```json\n%s\n```\n\n</details>\n' "$response_pretty"
)
printf '%s\n' "$(scrub "$markdown")" >"$out"

echo "$method $path -> $status ($out)"
