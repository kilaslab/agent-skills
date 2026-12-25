# Stranger test

Ask one reader who knows nothing about the plan to tell the story back. A new agent with a clean context works. A colleague works too.

- Give only the chapter images from the output folder, in order. Each image has the legend and the story text. Do not give the spec, the chat or your own doubts.
- Do not use yourself, or an agent that helped to make the board.
- Put each open question of the user in the prompt. The board alone must answer it.

## Prompt

```text
You see a storyboard for the first time. Read these images in order: <paths>.
Do not read any other file, and do not guess what the author meant.

1. For each step, write: who, which device, what they press, what they see next.
2. Name each place where the next screen is not the clear result of the step before it. Say what is missing.
3. List each name, value, time or status that appears with no earlier cause, and facts that contradict each other.
4. List each caption that you had to read twice.
5. Answer from the board alone: <the user's questions>.

Report a table: # | blocker or small | story and step | what you saw | what you expected.
A blocker is a place where you had to guess.
```

## After the test

1. Fix every blocker. Fix it in the spec or in the screen, then build again.
2. Fix the small ones in one round.
3. If you added, removed or moved steps, run the test again with a new reader. The first reader now knows the story.
4. If you could not run a test that these rules ask for, say so in the handover.

If you cannot start a new agent, ask the user to show the board to one person, and to write down where that person stops.
