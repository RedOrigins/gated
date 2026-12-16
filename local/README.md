# Gated: learn logic gates

A game that teaches logic gates one at a time, built on the p5.js logic gate
editor from the Gated A Level project. It runs without the original Express
server, MongoDB or login system.

**`index.html` is the whole game.** Open it in a browser (double-click works, no
server needed). p5.js, fmin and all the code are inlined, so it
also works offline. Progress is saved in the browser (localStorage), so it's
per browser and per device.

## Playing

- The path on the left lists 16 levels, level 1 at the top. Each unlocks when
  you complete the one before; completed levels turn green.
- Levels introduce gates one at a time (NOT, AND, OR, XOR), each with an intro
  card showing its symbol and truth table. Only unlocked gates are in the tray.
- Drag gates from the tray onto the board; drag one back to the tray to remove
  it. Drag from an output circle to an input circle to add a wire. An output can
  feed several inputs; an input takes one wire.
- Click the input switches to try values: wires carrying a 1 glow red.
- **Check** runs every row of the truth table, with a rising note per row, and
  celebrates with confetti when they all match.
- **Step through** shows each row on the wires, one per second, then checks.
- **Undo** (or Ctrl+Z / Cmd+Z) reverses your last change, one level only.
- Hover over a gate or wire and press Delete or Backspace to remove it.
- A circuit with a loop can't be evaluated: the loop is drawn in orange.
- Click a chapter's gate icon in the path to see that gate's card again.
- Solving the last level opens a full-screen finale with a trophy, the gates
  you've learned and a fanfare. The trophy at the end of the path reopens it.
- Intro and Hint buttons are by the level title. The hint unlocks once you've
  had a go: pressed Check or Step through with something on the board. Start over (bottom of the
  path) erases saved progress after a second click.

## Levels

| Chapter | Levels |
|---|---|
| Getting started | Wire it up |
| NOT | Opposite day |
| AND | Both at once, Picky, Three's company |
| OR | Either will do, A and (B or C), A or (B and not C), Neither (NOR), Not both (NAND) |
| XOR | One or the other, XOR from scratch, Odd one out |
| Putting it together | The selector, Majority vote, Half adder |

Levels live in `src/levels.js`. Each has its inputs, its outputs as functions
(the truth table is generated from them), the gates in its tray, a goal, a hint
and an optional intro card. Levels can have 1 to 3 inputs and several outputs.

## Source and rebuilding

`index.html` is generated from `src/`; edit those files, then rebuild:

```bash
npm install
npm run build
```

| File | What it is |
|---|---|
| `src/levels.js` | Level and gate definitions |
| `src/game.js` | Level path, intro and complete cards, checking, sounds, confetti, saved progress |
| `src/main.js` | The p5.js editor: building each level's board, dragging, wiring, undo, loop detection |
| `src/gateShapes.js` | The four gate symbols as vector paths, traced from the original PNGs, so they stay sharp at any size |
| `src/template.html` | Page layout and styles |
| `src/GateInterface.js` | Copied unchanged from `public/js/` |
| `src/Gate.js` | From `public/js/`; draws the vector symbol instead of an image |
| `src/ConnectionPoint.js`, `Connection.js`, `InputOutput.js` | From `public/js/`, extended for multi-wire outputs, red/orange wires and input switches |
| `src/fmin.min.js` | Copied unchanged from `public/js/` |
| `build.js` | Inlines everything into `index.html` (p5.js 1.1.9 comes from npm) |
