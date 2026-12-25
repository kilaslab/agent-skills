# spec.json and the script

[examples/cake-order](../examples/cake-order/) is a complete example: a spec and two clickable screens. Copy it to start.

```json
{
  "title": "Order a cake for a day",
  "lang": "en",
  "who": { "raka": { "label": "Raka, phone", "device": "phone" } },
  "stories": [{
    "title": "Story 1. Raka orders a birthday cake",
    "text": "Dina bakes six cakes a day. Raka needs one for Saturday.",
    "chapters": [{
      "title": "Chapter 1. Raka orders",
      "steps": [
        { "who": "raka", "screen": "screens/shop.html", "state": { "step": "menu" },
          "title": "The shop opens", "press": "Tap **Chocolate cake**", "target": "Chocolate cake, Rp180.000" },
        { "who": "raka", "screen": "screens/shop.html", "state": { "step": "day" },
          "title": "Pick a day", "text": "Friday already has six cakes." }
      ],
      "sidePaths": [
        { "at": 2, "returnsTo": 1, "who": "raka", "screen": "screens/shop.html", "state": { "step": "allfull" },
          "title": "If every day is full" }
      ]
    }]
  }]
}
```

## Fields

| Field | Meaning |
| --- | --- |
| `who` | People. `device` is `laptop` (1440x900), `tablet` (820x1180) or `phone` (390x844). Add your own sizes in `devices`: `{ "tv": { "w": 1920, "h": 1080 } }`. |
| `lang` | Language of the fixed labels: `en` or `id`. For another language, give `labels` with `pressed`, `side`, `next`, `back`, `enlarge` and `close`. |
| story `text` | The situation before step 1. |
| story `next` | Text after the last step, for example "Continue to story 2". Necessary when the last step has a `press`. |
| chapter `text` | What changed since the last chapter. Necessary when the last step has no `press`. |
| step `screen` | An HTML file or an image (`png`, `jpg`, `webp`), relative to the spec. |
| step `state` | Query values for the HTML file. `{ "step": "day" }` opens `shop.html?step=day`. |
| step `height` | Screen height in px, for a control below the first view. |
| step `press` | What the person does. `**bold**` marks the name of the control. |
| step `target` | The visible text, `aria-label`, placeholder or value of the pressed control. When more than one matches, add `#0` for the first, `#1` for the second. For an image, or a QR code, give a box: `"@x,y,width,height"` in px. |
| step `note` | Text on the arrow before this step, for time or for a system that acts. The first step of a chapter has no arrow: use the chapter `text`. |
| side path `at` | The step where it starts. Step numbers run through all chapters of a story. |
| side path `opens` | The control on step `at` that starts this path, written like `target`. It gets a yellow box with the number of the path. Leave it out when a condition starts the path, for example "If every day is full". |
| side path `returnsTo` or `ends` | The step it goes back to, or a sentence that says how it ends. |

## Screens

- One HTML file per screen. Read the state with `new URLSearchParams(location.search).get('step')`.
- Make the prototype work in the same file: a click shows the next state.
- Use real controls (`button`, `a`, `label`, `input`). The script does not accept a plain `div`.
- Keep the files local. A screen that needs a server or a login does not open from disk, so use a screenshot of it.

## Run

```bash
node storyboard.mjs spec.json --check        # flow only: no screens, no browser
node storyboard.mjs spec.json --out <dir>    # default: storyboard-out beside the spec
node storyboard.mjs spec.json --export       # also the files for other design tools, see outputs.md
```

The build needs Node 20 or newer, and Playwright: `npm install --no-save playwright && npx playwright install chromium`. It uses an installed Google Chrome when Playwright has no browser. Set `PLAYWRIGHT_CHROMIUM_PATH` for another browser.

| Output | Meaning |
| --- | --- |
| `PROBLEM` | The board is not written. Fix the spec or the screen. |
| `HANDOVER` | The person or the device changes here. Read the line: do the screens show how? |
| `CHECK ... content is cut` | Text in a screen looks cut. Look at it. |
| `CHECK ... the press does not show` | The script pressed the control in the prototype, and the text was not that of the next step. Fix the prototype or the flow. It tests only two steps in the same HTML file. |
| `storyboard.html` | The board, one file with all pictures inside. Click a screen to enlarge it. |
| `chapter-<story>-<chapter>.png` | One image per chapter for the stranger test. A long chapter has parts: `-1`, `-2`, cut between two rows. |
