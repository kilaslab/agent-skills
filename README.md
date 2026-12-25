<div align="center">

# agent-skills

**Agent skills from Kilaslab for everyday engineering work.**

Built for Claude Code, Codex, and any agent that reads `SKILL.md`.

[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![skills CLI](https://img.shields.io/badge/install-npx%20skills%20add-black)](https://github.com/vercel-labs/skills)
![Agents](https://img.shields.io/badge/agents-Claude%20Code%20%7C%20Codex%20%7C%20Cursor-6E56CF)
![Platforms](https://img.shields.io/badge/evidence-web%20%7C%20iOS%20%7C%20Android%20%7C%20API-0A7EA4)

</div>

---

## Skills

| Skill | Job |
| --- | --- |
| [`feature-storyboard`](skills/feature-storyboard/) | Takes a rough feature idea to a storyboard that a stranger can follow: options, flow, screens, a storyboard in HTML, Figma or a Claude canvas, and a test with a fresh reader. |
| [`pr-evidence`](skills/pr-evidence/) | Runs the flow of a pull request in the real app, captures one screenshot per state (or the real API responses for a backend change), and writes the Evidence and Release strategy sections of the PR. |

## pr-evidence

A reviewer should see that a change works without checking out the branch. Most PRs say
"tested locally" and stop there. `pr-evidence` makes the agent prove it:

| Without the skill | With the skill |
| --- | --- |
| "Tested on staging, works." | A table of real screenshots, one per state, with captions |
| One happy-path image, or none | Entry point, form, validation, confirm dialog, success, empty state |
| "API returns 201" | The real request and response, secrets redacted, for each status case |
| Screenshots dragged into the PR by hand | Images on a `pr-assets/<slug>` branch, with stable URLs that work in private repos |
| Old screenshots after review changes | Shots captured again, so the evidence matches the last commit |
| "Remember to set the env var" in chat | A Release strategy: steps before and after the deploy, migration, rollback |

### What it does

```mermaid
flowchart LR
  A[PR scope<br/>diff · ticket · AC] --> B[Shot list<br/>one shot per state]
  B --> C{Platform}
  C -->|Web| D[playwright-cli]
  C -->|iOS / Android| E[simctl · adb · Maestro]
  C -->|API| F[api-capture.sh<br/>redacted]
  D --> G[push-assets.sh<br/>pr-assets/&lt;slug&gt;]
  E --> G
  F --> H[Evidence section]
  G --> H
  H --> R[Release strategy<br/>deploy steps · rollback]
  R --> I[gh pr edit<br/>check every image shows]
```

1. **Shot list.** The agent reads the diff, the PR body and the ticket's acceptance criteria.
   It lists every state the PR adds or changes, and marks each shot as `after`,
   `before + after` or `gif`.
2. **Run and capture.** The agent runs the flow on the real app, never a mockup.
   - Web: `playwright-cli` with a fixed viewport.
   - iOS: `xcrun simctl`. Android: `adb`. Maestro flows if the project has them.
   - Backend: `api-capture.sh` calls each endpoint and saves the request and the response.
3. **Host.** `push-assets.sh` commits the images to an orphan branch without a checkout, so
   your working tree does not change.
4. **Write.** The agent fills the Evidence template: screenshot tables, API captures,
   end-to-end checks, and test, lint and type-check results with numbers.
5. **Release strategy.** The agent writes what changes for users, the steps before and after
   the deploy, the migration and the rollback. Every PR gets it.
6. **Check.** The agent updates the PR body and opens the PR page to confirm that every
   image shows.

### Example output

The Evidence section that the skill writes looks like this (images shortened here):

```markdown
## Evidence

Staging, iPhone 17 Pro, admin account.

| Sidebar | List | Add user |
| --- | --- | --- |
| <img src="…/1-sidebar.png?raw=true" width="240"> | <img src="…/2-list.png?raw=true" width="240"> | <img src="…/3-add.png?raw=true" width="240"> |

End-to-end checks on staging:

- `POST /users`: 201. The list shows "1 assigned outlet".
- `DELETE /users/{id}`: 200, after the confirmation. All test users were deleted.

Checks:

- `jest src/features/users`: 9/9 pass.
- ESLint and Prettier are clean.
```

And an API capture:

````markdown
**`POST /api/v1/users`** → `201` (0.42 s)

<details><summary>Request and response</summary>

```json
{ "email": "qa+1@example.com", "password": "[REDACTED]" }
```
</details>
````

## Quick start

```bash
# for the agents the CLI detects
npx skills add kilaslab/agent-skills --skill pr-evidence

# global, one agent
npx skills add kilaslab/agent-skills --skill pr-evidence -g -a claude-code
```

Or copy `skills/pr-evidence/` into your agent's skills folder (`.claude/skills/`,
`.agents/skills/`, ...). If you keep the real files in `~/.agents/skills/` and a symlink in
`~/.claude/skills/`, Claude Code and Codex share one copy.

Then ask your agent:

```text
/pr-evidence
add evidence to PR #42
capture the API responses for this PR
```

The agent also uses the skill on its own before it opens a PR.

## Scripts

You can run both scripts without an agent.

| Script | What it does |
| --- | --- |
| `push-assets.sh <slug> <file>...` | Commits the files to `pr-assets/<slug>` under `<slug>/`, pushes, and prints one image URL per file. Run it again to add or replace files. |
| `api-capture.sh <out.md> <METHOD> <url> [json]` | Calls the endpoint and writes the method, path, status, time, request and response as Markdown. Auth comes from `API_AUTH` and is never written. |

```bash
skills/pr-evidence/scripts/push-assets.sh checkout-flow shots/*.png
API_AUTH="Bearer $TOKEN" skills/pr-evidence/scripts/api-capture.sh 1-create.md POST http://localhost:8080/api/v1/orders '{"sku":"A1"}'
```

## Safety

- **Test data only.** The agent uses test accounts and deletes the records that the flow made.
- **Secrets stay out.** `api-capture.sh` replaces token, password, secret, API key, OTP and
  cookie values with `[REDACTED]`. The agent reads each capture before it goes into the PR.
- **You approve the push.** The asset branch and the PR body are visible to your team. If you
  did not ask the agent to update the PR, it asks before it pushes.
- **Logins are yours.** If a step needs a password or an OTP, the agent asks you to do that step.

## Requirements

- `git` and the GitHub CLI (`gh`), signed in.
- `curl` and `jq` for API captures.
- Web: the [`playwright-cli`](https://github.com/microsoft/playwright-cli) skill.
- iOS: Xcode with a simulator. Android: `adb`. GIFs: `ffmpeg`.

## feature-storyboard

A storyboard of correct screens can still lose the reader, because nobody drew the click
between two screens. `feature-storyboard` makes the agent write the flow first, and a script
stops it when a step has no visible cause.

![Two chapters of a storyboard. A red box marks the pressed control on each screen, and an arrow leads to the result.](skills/feature-storyboard/examples/cake-order/storyboard.png)

| Without the skill | With the skill |
| --- | --- |
| One idea, drawn at once | 3 to 5 options that work in different ways, and one recommendation |
| "And then the page is filled in" | The panel that opens, its fields, and the press that saves it |
| The story moves from laptop to phone with no reason | The QR code, link or message that takes it there |
| The author says it is clear | A reader who never saw the plan tells the story back |

The storyboard goes where you work:

| Place | What you get |
| --- | --- |
| Plain HTML | One file for any browser. Works with every agent, no account. |
| Claude Design canvas | One artboard per chapter, to comment on and edit |
| Figma | One frame per chapter, and each screen as editable layers |
| Another design tool | Pictures, static HTML and `board.json` to import |

```bash
npx skills add kilaslab/agent-skills --skill feature-storyboard
```

```text
/feature-storyboard a customer can reserve a cake for a day
brainstorm a loyalty feature with me, then make a storyboard in Figma
this flow is confusing, fix it
```

You can run the script without an agent:

```bash
cd skills/feature-storyboard
node scripts/storyboard.mjs examples/cake-order/spec.json --check                 # the flow only
node scripts/storyboard.mjs examples/cake-order/spec.json --out /tmp/cake-order   # storyboard.html
node scripts/storyboard.mjs examples/cake-order/spec.json --export                # and the files for design tools
```

The build needs Node 20 or newer, and Playwright. `--check` needs only Node. The
[spec format](skills/feature-storyboard/references/spec.md) has every field.

## Tests

```bash
bash tests/run.sh
```

The tests run the scripts against a throwaway local repo, a local HTTP server and the example
storyboard. They need no network and no GitHub access. Without Playwright, the storyboard build
tests are skipped.

## Contributing

Issues and pull requests are welcome. Keep each skill project-agnostic: no company names,
hosts or accounts in `SKILL.md` or the references. When you add a rule that came from real
use, say where it came from.

## License

[MIT](LICENSE) © 2026 Kilaslab
