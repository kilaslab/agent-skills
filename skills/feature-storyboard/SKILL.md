---
name: feature-storyboard
description: Turns a rough feature idea into a storyboard that a person can follow with no explanation. It brainstorms options with the user, writes the flow as pressed control and result, designs the screens, builds the storyboard with the pressed control marked on each screen, and tests it with a reader who has never seen it. The result is plain HTML that works with any agent, and it can also go to a Claude Design canvas, Figma or another design tool. Use when the user wants to brainstorm a new feature, explore what a feature can do, design a user flow or user journey, make a storyboard, wireflow or clickable prototype, or says that a flow is confusing or jumps between screens. Also for "storyboard in Figma", "storyboard on a canvas", "bikin storyboard", "brainstorming fitur", "design fitur baru", "alur user", "alurnya loncat-loncat".
---

# feature-storyboard

A storyboard works when a stranger can follow it alone. Correct screens are not enough. Readers get lost between the screens, at the click that nobody drew.

Pipeline: **idea → options → one choice → flow in text → screens → storyboard → stranger test → handover**.

The place is free: plain HTML, a Claude Design canvas, Figma or another design tool. The steps are the same for all of them.

Start at the step that the request needs. A user who brings a finished flow does not need a brainstorm. A user who says "this flow is confusing" starts at step 3 with the existing screens.

## Rules

- **One arrow is one visible action.** Mark the pressed control. The next screen is exactly the result.
- **Text before pixels.** Agree on the flow in text first. A missing step costs one line there and a full redraw later.
- **Ask only what changes the design.** Ask at most four questions at a time, with your recommended answer first. Decide the rest and say so.
- **Real facts only.** Check what the product and the platform can do. Name the source. Mark a guess as a guess.
- **Existing screens stay complete.** For a screen that exists, start from a screenshot or its code. List its controls, and lose none of them in the new design.
- **The author cannot judge the flow.** You fill the gaps from memory. Only a fresh reader finds them.
- **Private stays private.** Use invented people and data. Do not upload or share the board unless the user asks.

## Steps

### 1. Understand the idea

Find these five facts in the request, the code and the documents. Ask for the ones that are missing and change the design.

1. Who has the problem, and what do they do about it today?
2. What must they be able to do after this feature?
3. Which screens, data and rules exist now?
4. What does the platform allow, and what does it forbid?
5. What is out of scope?

Write the goal as one sentence: "**Raka** can **reserve a cake for a day** without **a chat with the shop**."

### 2. Brainstorm, then choose

Skip this step when the user already chose the solution. Read [references/brainstorm.md](references/brainstorm.md). Show 3 to 5 options that differ in how they work, not in how they look. Recommend one and give the reason. The user chooses.

Done when one option is chosen, and the parts that you leave out are on a "later" list.

### 3. Write the flow as text

Read [references/flow-rules.md](references/flow-rules.md) first. Then write `spec.json` ([references/spec.md](references/spec.md)): stories, chapters, steps, side paths. Check it before any design work:

```bash
node <skill>/scripts/storyboard.mjs spec.json --check
```

The script stops at each step where nothing shows why the next screen appears. It prints the flow as a list. Show that list to the user in their language, and change it until they agree.

Done when the check passes and the user agrees with the list.

### 4. Design the screens

Make each screen as one plain HTML file, with one state per step (`?step=<name>`). The same file is the prototype and the storyboard picture. Screenshots of an existing product also work.

- Read the design system of the product first: its colours, type, spacing and components.
- One clear next action per screen. Cut each word that does not help the person act.
- Every value has a cause. A count, name, price or status on a screen comes from an earlier step or from the story text.
- Draw the panel that a control opens, with its fields. Do not jump to the filled result.
- Draw the states that the flow meets: empty, loading, error, full, expired, no permission.
- Use other design, UX or copy skills when they are installed.

### 5. Build the storyboard

```bash
node <skill>/scripts/storyboard.mjs spec.json --out storyboard-out
```

The script opens each screen, finds the control named in `target`, and draws a red box around it. It stops when that control is missing, disabled, covered or not a control. The result is one `storyboard.html` that opens in any browser, and one image per chapter.

The script also presses each control in the prototype and compares the result with the next step. Read each `CHECK` line. It cannot test a press that moves to another file, person or device, or a side path: check those yourself.

Look at every chapter image yourself.

If the user wants the storyboard in a design tool, do step 6 first, because a change is cheap here. Then read [references/outputs.md](references/outputs.md), build again with `--export`, and put it in that tool.

### 6. Test it with a stranger

Read [references/stranger-test.md](references/stranger-test.md). Give the chapter images to an agent or a person who knows nothing about the plan. Fix each place where the reader had to guess.

Done when the last reader had no blocker, or when you fixed the blockers without adding, removing or moving a step. If steps changed, use a new reader.

### 7. Hand over

Give the user:

- the storyboard in the place they asked for, and the path of `storyboard.html` and of the screens they can click;
- the decision they still have to make, if there is one;
- the "later" list;
- what you did not test or could not confirm.

When you turn the flow into tickets, make one ticket per chapter and name the step numbers in it.

## When the user says "I do not understand this flow"

1. Do not explain the board in chat only. The board must explain itself.
2. Find the two steps where the user got lost. The cause is almost always an action between them that is not drawn.
3. Write the current board as a spec and run `--check`. It lists the steps with no press and no note. Then compare each press in the list with the title of the next step yourself: the script cannot see that a screen between them is missing.
4. Draw the missing screens. A longer caption does not replace a missing screen.
5. Run the stranger test, with the user's own question in it.
