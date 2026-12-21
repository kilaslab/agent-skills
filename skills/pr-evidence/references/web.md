# Web capture

## Run the flow

- Start the app from the PR branch (local dev server or a preview or staging deploy of the branch).
- Drive the flow with the `playwright-cli` skill. Load that skill first. Use a saved browser profile for the login. If the login is missing, ask the user to log in.
- Use a fixed viewport, so before and after shots line up: `1280x800` for desktop. Use `--mobile` when the change is for small screens.
- Wait for network requests and animations to end before you capture.

## Capture

```bash
playwright-cli screenshot --filename=<folder>/<n>-<shot>.png
```

- Capture one element to show a small change: `playwright-cli screenshot <ref> --filename=...`.
- For a responsive change, capture the desktop and the mobile viewport, and put them in one table row.

## Record motion

Record the page with Playwright video, or with a screen recorder, then convert it to a GIF of 8 s or less:

```bash
ffmpeg -y -i <in>.webm -vf "fps=12,scale=640:-1:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse" <folder>/<n>-<shot>.gif
```

## Before and after

Run the base branch from a separate worktree on a different port. Open the same URL with the same data and viewport.

## In the PR

Use `width="400"` on each desktop `<img>`, two images per row. Use `width="240"` for mobile viewports, three per row. Name the environment, the browser and the role.
