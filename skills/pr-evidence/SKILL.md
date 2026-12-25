---
name: pr-evidence
description: Captures evidence for a pull request and writes its Evidence and Release strategy sections. It derives the flow from the PR scope, runs it on the real app, and takes one screenshot per state (web, iOS or Android). For a backend change, it captures the real API requests and responses. It hosts the images on a `pr-assets/<slug>` branch and puts a screenshot table in the PR body. The Release strategy says what a deploy changes, the steps before and after it, the migration and the rollback. Use when the user asks for PR evidence, screenshots for a PR, "bukti PR", API response capture, release strategy or deploy notes for a PR, or before opening or updating a PR.
---

# pr-evidence

The Evidence section proves to a reviewer that the change works in the real app. The reviewer sees the result without running the branch. The Release strategy section tells the person who deploys what to do. Every PR gets both sections.

Pipeline: **PR scope → shot list → run the flow → capture → host → Evidence section → Release strategy section → PR body**.

## Rules

- **Real app only.** Capture from the running app on a real environment (local dev, staging). Never use a mockup, a Figma frame or an edited image.
- **One shot per state.** Each image or capture shows one state that the PR adds or changes.
- **Before and after for a changed screen.** For a screen that already existed, capture the base branch and the PR branch in the same state: same data, same scroll position, same device. A new screen needs only the after shot.
- **Motion needs a recording.** For an animation, a gesture or a multi-step interaction, add a short GIF. A still image cannot show motion.
- **Evidence matches the last commit.** When the PR changes after review, capture the changed shots again and replace the old images.
- **No UI or endpoint change: no screenshots.** Put the command output in the Evidence section, and say why it has no images. Skip steps 2 and 3.
- **Release strategy is mandatory.** A PR without it is not ready for review, also when each part is "None".
- **Test data only.** Use test accounts and test records. Before you capture, make sure that no real customer data, token or password is visible.
- **Clean up.** Delete the test records that the flow created, and say so in the Evidence section.
- **Push only with consent.** The asset branch is visible to the team. If the user did not ask you to update the PR, ask before you push the branch or edit the PR body.
- **Keep the asset branch.** Never delete `pr-assets/<slug>` after the merge. The images in the merged PR use it.

## Steps

### 1. Make the shot list

1. Read the scope: `gh pr view <n> --json title,body,files` (or `git diff <base>...HEAD --stat` before a PR exists), the ticket and its acceptance criteria.
2. Write the journey of each role that the PR touches, to its end state.
3. Make a numbered shot list. Give each shot a short slug and a caption. Include these states when the PR touches them:
   - the entry point (menu row, button, route);
   - the main screen with data;
   - the form or action;
   - validation and error states;
   - confirmation dialogs;
   - the success state;
   - the empty state.
4. Mark each shot as `after`, `before + after` (changed screen) or `gif` (motion).
5. For a backend change, list each endpoint and the cases to call: success, validation error, permission error, not found.

Done when every acceptance criterion and every changed screen or endpoint has at least one shot.

### 2. Run the flow and capture

Pick the reference for the platform. Read only that one.

| Platform | Reference |
| --- | --- |
| Web app | [references/web.md](references/web.md) |
| iOS or Android app | [references/mobile.md](references/mobile.md) |
| Backend / API | [references/api.md](references/api.md) |

Save every file in one folder outside the repo, for example `<scratchpad>/pr-evidence/<slug>/`. Name the files `<n>-<shot-slug>.png` in shot-list order. Use `<n>-<shot-slug>-before.png` for a before shot, `.gif` for a recording and `.md` for an API capture.

For before shots, run the base branch in a separate worktree (`git worktree add <tmp> <base>`), so the PR branch stays as it is.

Look at each image after you capture it. Capture it again if a loader, a keyboard, a toast from an earlier step or test-unrelated data covers the state.

Done when every shot in the list has a file and you looked at each one.

### 3. Host the images

Run the script from the repo root. `<slug>` is the feature slug, usually the branch name without its prefix.

```bash
<skill>/scripts/push-assets.sh <slug> <folder>/*.png
```

The script commits the files to the orphan branch `pr-assets/<slug>` under `<slug>/`, without a checkout. It does not change the working tree. It prints one URL per file. Run it again to add or replace files. Each run adds one commit on top.

The URLs use `blob/...?raw=true`. That form shows the image for every reader who can open the repo, private repos included. A `raw.githubusercontent.com` URL does not work in a private repo.

### 4. Write the Evidence section

Use [references/evidence-template.md](references/evidence-template.md). It has:

- one line with the environment, the device or browser, and the role;
- screenshot tables, three images per row, the caption as the column header;
- the API captures (backend);
- the end-to-end checks: method, path, status, and what the UI showed;
- the checks: tests, lint and type check, with the numbers.

If the PR body follows the `pr` skill, this section replaces its `## Evidence` part. Keep the other parts as they are.

### 5. Write the Release strategy section

Use [references/release-strategy-template.md](references/release-strategy-template.md). It has five parts:

- what changes for users, and what turns it on;
- the steps before the deploy, in order;
- the migration, and whether the previous release still works with it;
- the checks on production after the deploy;
- the rollback.

Take each fact from the repo: the deploy workflow, the release doc, the config file and the migrations. Put the section after the review notes and before the Evidence section.

Done when a person who did not write the code can deploy the change and undo it with this section only.

### 6. Update the PR and check it

1. Write the full body to a file, then run `gh pr edit <n> --body-file <file>`.
2. Check that each image URL is on the branch: `gh api "repos/<owner>/<repo>/contents/<slug>/<file>?ref=pr-assets/<slug>" -q .size`.
3. Open the PR page with a browser tool and look at the Evidence section. Every image must show.

4. Read the Release strategy section again. It must match the last commit.

Done when the PR page shows every image, every capture and the Release strategy section.

## Scripts

- `scripts/push-assets.sh <slug> <file>...`: host images on `pr-assets/<slug>`. Prints the URLs. Set `REMOTE` to use a remote other than `origin`.
- `scripts/api-capture.sh <out.md> <METHOD> <url> [json-body]`: call an endpoint and write a redacted request and response as Markdown. See [references/api.md](references/api.md).
