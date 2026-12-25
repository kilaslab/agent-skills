# Where the storyboard goes

The flow, the screens and the tests are the same for every tool. `spec.json` stays the source. Only the last step changes.

## Choose the place

1. The user names a tool: use that tool.
2. The user names none, and their product design is in one tool (a Figma link, a design folder): offer that tool, and build the HTML first.
3. Otherwise: HTML. It works with every agent and needs no account.

Check that you have the tools for the place before you promise it. If you do not, give the HTML and say which connection is missing. Do not imitate a tool that you cannot reach.

| Place | You need | The user gets |
| --- | --- | --- |
| **HTML** | Node and Playwright | One file that opens in any browser |
| **Claude Design canvas** | The Artifact tools of Claude | A private page to open, comment on and edit |
| **Figma** | The Figma MCP server with write access | Frames with editable layers |
| **Another design tool** (Penpot, Sketch, a whiteboard, slides) | Its connector, plugin or import | What that tool can import |

For every place except HTML, add `--export`:

```bash
node <skill>/scripts/storyboard.mjs spec.json --export --out storyboard-out
```

The files are in `storyboard-out/export/`. Each build deletes that folder and makes it again, so keep no work of your own in it.

| File | Use |
| --- | --- |
| `board.html` | The storyboard with no script and a fixed width of 1600 px. Each chapter is one `.board` element. |
| `steps/<story>-<step>.html` | One screen in one state, for editable layers. It has no script, holds its local styles, pictures and fonts, and keeps the size of the device in every window. Only for HTML screens. |
| `steps/<story>-<step>.png` | The same screen as a picture, at double size. An image screen keeps its own format and size. |
| `board.json` | All text, sizes, pressed controls (`pressed`: x, y, width, height in screen px), side paths and labels, for a tool that you draw in with code. |
| `canvas/project/` | Files for a Claude Design canvas. |

## HTML

Give the user `storyboard.html`. To share it, they can send the file or put it on any web host. Do not upload it yourself unless they ask.

## Claude Design canvas

1. Call the `guide` of the Artifact tools with the intent `design`, and create a canvas from the Design type. When its instructions differ from this page, follow them.
2. Send every file in `export/canvas/project/`, with its `steps` folder, to the same path in the artifact (`project/...`).
3. Look at the canvas. Each chapter is one artboard, and each red box is on its control.

**Update an existing canvas:** the user can move and edit artboards. Read the live `canvas.json` and artboards first. Keep their positions, titles and edits. Send each chapter file that differs, and all pictures, because a removed step changes the numbers after it. Take out a chapter that is gone from the flow, and its picture files.

The screens on the board are pictures. If the user wants to edit or click the screens on the canvas, also make each screen an artboard, in the format that the Design type describes.

## Figma

Never write into a file that the user did not name. Use the file that they give, on a new page, or ask before you make a new draft.

**With an HTML import tool** (`html_to_figma` in the Figma MCP server):

1. Send `board.html` with the selector `.board`. Each chapter becomes one frame. One call takes at most 20 matches. For more chapters, send copies of `board.html` that hold at most 20 `.board` elements each.
2. Send each `steps/*.html` that the user wants to edit, with the selector `body`. Each screen becomes a frame with real text layers. The frame leaves out a margin on `body`, so give your screens `body { margin: 0 }`.
3. Take a screenshot of one chapter, and compare it with the chapter image. The red boxes, the arrow notes and the numbers must be there. Compare each screen with its PNG.

**Without it, but with a tool that runs Figma plugin code:** make one frame per step from `board.json`, put the PNG in it as an image fill, and draw the box, the caption and the arrow as layers.

These are plain layers. They do not use the components or variables of the user's design system. When the user has a design system in Figma and wants the final screens there, build those screens from its components, and use the storyboard as the reference.

## Another design tool

1. Look for its connector or import in your tools, and read what it accepts.
2. It accepts HTML: use `board.html` and `steps/*.html`.
3. It accepts pictures only: use the chapter images, or the step pictures plus the boxes from `board.json`.
4. It runs code: draw from `board.json`.
5. It has no connection: give the user the folder, and tell them which file to import.

## Check in every tool

An import can lose a part with no error message. In a real test, Figma dropped all red boxes because it does not read CSS outlines. So look at the result in the tool itself:

- one red box on each step that has a press, on the correct control;
- the arrows and the notes on them;
- the numbers and the person on each step;
- side paths, and where they return;
- no cut text.

When the flow changes, change `spec.json`, build again, and send the changed parts. Do not repair only the copy in the design tool, because the next build removes that repair.
