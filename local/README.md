# Gated: standalone logic gate editor

The p5.js logic gate editor from the Gated project, extracted so it runs without
the Express server, MongoDB or login system.

**`index.html` is the whole app.** Open it in a browser (double-click works, no
server needed). p5.js, fmin, the gate images and all the editor code are inlined,
so it also works offline.

## Using it

- Choose a task from the dropdown; its truth table is shown on the left.
- Drag gates from the tray at the bottom onto the board.
- Drag from an output (right-hand circle) to an input to wire them up. An
  output can feed several inputs; an input takes one wire.
- Click the **A**, **B** and **C** switches to set the inputs. Wires carrying a
  1 are drawn red, and Q turns red when the output is 1.
- Hover over a gate or wire and press Delete (or Backspace) to remove it.
- **Evaluate** steps through each input combination, one per second. The
  wires show each combination in red, and the current truth-table row is highlighted with
  your circuit's output. At the end every row turns green or red, as with
  Submit. Press it again (Stop) to end early.
- A circuit with a loop (a gate's output feeding back into its own inputs,
  directly or through other gates) can't be evaluated. The loop is drawn in
  orange, and Submit and Evaluate explain why they won't run.
- **Submit** checks your circuit against the truth table and highlights each row.
- **Undo** (or Ctrl+Z / Cmd+Z) reverses your last change: deleting, placing,
  moving or wiring a gate, or clearing the circuit. It's one level only.
- **Clear circuit** removes everything you've placed.

## Source and rebuilding

`index.html` is generated from `src/`; edit those files, then rebuild:

```bash
npm install
npm run build
```

| File | What it is |
|---|---|
| `src/GateInterface.js`, `Gate.js` | Copied unchanged from `public/js/` |
| `src/ConnectionPoint.js` | From `public/js/`; holds a list of wires so outputs can feed several |
| `src/Connection.js` | From `public/js/`; draws wires red (carrying a 1) or orange (in a loop) |
| `src/InputOutput.js` | From `public/js/`; adds the clickable A/B/C switches |
| `src/main.js` | From `public/js/main.js`, with the changes listed below |
| `src/fmin.min.js`, `src/images/` | Copied unchanged from `public/` |
| `src/tasks.js` | The three tasks from `db/addTasks.js`, plus three new ones |
| `src/ui.js`, `src/template.html` | Page around the canvas, replacing `views/circuitEditor.ejs` |
| `build.js` | Inlines everything into `index.html` (p5.js 1.1.9 comes from npm) |

## Changes from the original

- Task data comes from `src/tasks.js` instead of the database, and you can switch
  between tasks on the page. Three tasks were added: "A xor B xor C",
  "(A and B) or (not A and C)" and "(A and B) or (B and C) or (A and C)".
- Outputs can feed more than one wire. The original allowed one wire per
  output, which made tasks that use an input twice impossible.
- Clickable input switches with live red wires.
- Loops are detected and block evaluation. In the original, a loop made
  Submit recurse forever and crash.
- Added a single-level Undo button and Ctrl+Z shortcut.
- Added an Evaluate button that animates the circuit through every input.
- Submit shows the result on the page instead of POSTing to `/tasks/:id`.
- Bootstrap and jQuery are no longer loaded; a few lines of CSS replace Bootstrap,
  and jQuery was never used.
- Backspace deletes as well as Delete (Mac keyboards have no Delete key).
- Added a Clear circuit button and a "Yours" column in the truth table.
- Truth tables are generated from each task's expression. The original data for
  "A or (B and not C)" had the A=0, B=0, C=0 row set to 1; it should be 0.
