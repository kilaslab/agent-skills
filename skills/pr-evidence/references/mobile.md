# Mobile capture (iOS simulator, Android emulator)

## Run the flow

- Build and launch the PR branch on the simulator or emulator. A running app can be older than the source.
- Drive the flow with the simulator tool of the harness (Claude Code: `mcp__Claude_Code_iOS_Simulator__control`), or with `adb shell input` on Android. If the project has Maestro flows (`.maestro/`), run the flow and use `takeScreenshot`.
- If a step needs a password or an OTP, ask the user to do that step. Then continue.
- Wait for loaders, toasts and animations to end before you capture.

## Capture

iOS:

```bash
xcrun simctl io booted screenshot <folder>/<n>-<shot>.png
```

Android:

```bash
adb exec-out screencap -p > <folder>/<n>-<shot>.png
```

Make the images small. A width of 414 px is enough for the PR table:

```bash
sips --resampleWidth 414 <folder>/*.png
```

## Record motion

iOS: start the recording, do the interaction, then press Ctrl+C (or send SIGINT).

```bash
xcrun simctl io booted recordVideo --codec h264 <folder>/<n>-<shot>.mp4
```

Android: `adb shell screenrecord /sdcard/<shot>.mp4`, then `adb pull /sdcard/<shot>.mp4 <folder>/`.

Convert to a GIF of 8 s or less, 320 px wide. GitHub shows a GIF in an `<img>` tag, but not an MP4 from a repo URL. Keep the GIF under 10 MB.

```bash
ffmpeg -y -i <in>.mp4 -vf "fps=12,scale=320:-1:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse" <folder>/<n>-<shot>.gif
```

## Before and after

Build the base branch from a separate worktree, install it on the same simulator, and capture the same state. Then install the PR branch again.

## In the PR

Use `width="240"` on each `<img>`. Name the environment (staging, local), the device model and the role.
