import Gate from "./Gate.js";
import InputOutput from "./InputOutput.js";
import Connection from "./Connection.js";

// The circuit editor: a p5.js sketch. game.js runs the levels around it and
// provides the sounds (sfx) and the page UI these functions call.

const buffer = 20;
const gateScaleFactor = 0.8;
const trayTop = 620;

// Size of each gate in the tray; placed gates are gateScaleFactor of this.
const templateSizes = {
  not: { width: 186, height: 116 },
  and: { width: 240, height: 134 },
  or: { width: 250, height: 136 },
  xor: { width: 266, height: 134 },
};

const holderElementId = "sketch-holder";
let canvas;

let level;
let gates = [];
let inputOutputs = [];
let outputPoints = [];
let connections = [];
let trayDividers = [];

let selectedGate;
let selectedGateIsNew = false;
let mouseOffset = {
  x: 0,
  y: 0,
};

let currentDrawingConnection;
const fakeConnPoint = {
  connections: [],
  getPos: function () {
    return {
      x: mouseX,
      y: mouseY,
    };
  },
};

// Inputs being shown by the Step through button ({ A, B, ... }), or undefined.
let simulationInputs;
let simulationTimer;
const simulationStepMs = 1000;

// Single-level undo: a snapshot of the circuit from before the last change.
let undoSnapshot;
// Snapshot taken on mouse press, kept as the undo point only if the drag
// actually changed something.
let pendingSnapshot;

function setup() {
  canvas = createCanvas(1200, 800);
  canvas.parent(holderElementId);

  updatePixelDensity();

  onEditorReady();
}

// Sets the board up for a level: its inputs, outputs and gate tray.
function loadLevel(newLevel) {
  stopEvaluation();
  level = newLevel;
  connections = [];
  selectedGate = undefined;
  currentDrawingConnection = undefined;
  fakeConnPoint.connections = [];
  undoSnapshot = undefined;
  setUndoAvailable(false);

  // Inputs on the left and outputs on the right, spread evenly.
  const spread = (i, n) => (trayTop * (i + 1)) / (n + 1);
  const inputs = level.inputs.map(
    (label, i) =>
      new InputOutput("out", { x: 80, y: spread(i, level.inputs.length) }, label)
  );
  const outputLabels = Object.keys(level.outputs);
  outputPoints = outputLabels.map(
    (label, i) =>
      new InputOutput(
        "in",
        {
          // Leave room for longer labels such as "Carry".
          x: 1150 - (label.length - 1) * 14,
          y: spread(i, outputLabels.length),
        },
        label
      )
  );
  inputOutputs = [...inputs, ...outputPoints];

  // Tray: one equal slot per available gate, each gate centred in its slot.
  const slotWidth = width / Math.max(level.gates.length, 1);
  trayDividers = [];
  gates = level.gates.map((type, i) => {
    const size = templateSizes[type];
    if (i > 0) trayDividers.push(slotWidth * i);
    return new Gate(
      type,
      {
        x: slotWidth * i + (slotWidth - size.width) / 2,
        y: trayTop + (height - trayTop - size.height) / 2,
      },
      size.width,
      size.height,
      true
    );
  });
}

// The board is 1200x800 in drawing units but is shown at whatever size fits
// the page. Match the canvas's real pixels to its displayed size and the
// screen's density, so it isn't upscaled (and blurry) on big or high-DPI
// screens. Capped to keep the canvas a sensible size.
function updatePixelDensity() {
  const shownWidth = canvas.elt.getBoundingClientRect().width || width;
  const density = Math.min(
    4,
    (window.devicePixelRatio || 1) * Math.max(1, shownWidth / width)
  );
  if (Math.abs(density - pixelDensity()) > 0.05) pixelDensity(density);
}

function windowResized() {
  updatePixelDensity();
}

function draw() {
  background(236, 239, 245);

  // Tray
  noStroke();
  const isRemoving = selectedGate && !selectedGateIsNew && isOverTray(selectedGate);
  fill(isRemoving ? color(250, 215, 215) : color(222, 227, 237));
  rect(0, trayTop, width, height - trayTop);
  stroke(180, 188, 204);
  strokeWeight(2);
  line(0, trayTop, width, trayTop);
  trayDividers.forEach((x) => line(x, trayTop + 20, x, height - 20));

  noStroke();
  fill(110, 118, 140);
  textAlign(CENTER, CENTER);
  textSize(18);
  if (isRemoving) {
    fill(170, 40, 40);
    textSize(22);
    text("Drop here to remove the gate", width / 2, trayTop + 24);
  } else if (level && level.gates.length === 0) {
    text("No gates needed for this one: just wires.", width / 2, (trayTop + height) / 2);
  }
  textAlign(LEFT, BASELINE);

  if (selectedGate) {
    selectedGate.pos = {
      x: clamp(
        mouseX - mouseOffset.x,
        buffer,
        width - selectedGate.width - buffer
      ),
      y: clamp(
        mouseY - mouseOffset.y,
        buffer,
        height - selectedGate.height - buffer
      ),
    };

    selectedGate.interfaces.forEach((gateInterface) => {
      gateInterface.connections.forEach((connection) =>
        connection.updatePosition()
      );
    });
  }

  if (currentDrawingConnection) {
    currentDrawingConnection.updatePosition();
  }

  // A circuit with a loop can't be evaluated (it would recurse forever), so
  // its wires are left uncoloured and the loop itself is drawn orange.
  const loopConnections = findLoopConnections();
  const hasLoop = loopConnections.size > 0;
  setLoopWarning(hasLoop);

  const inputs = currentInputs();
  if (!hasLoop) {
    // Re-evaluate every frame so wires stay live as the circuit is edited or
    // switches are flipped, including wires that don't (yet) lead to an output.
    connections.forEach((connection) => {
      connection.startPoint.evaluate(inputs);
    });
    outputPoints.forEach((output) => output.evaluate(inputs));
  }

  connections.forEach((connection) => {
    connection.draw(!hasLoop, loopConnections.has(connection));
  });

  gates.forEach((gate) => {
    gate.draw(currentDrawingConnection ? true : false);
  });

  inputOutputs.forEach((inputOutput) => {
    const isOn =
      inputOutput.type == "out"
        ? inputs[inputOutput.label]
        : !hasLoop && inputOutput.state;
    inputOutput.draw(currentDrawingConnection ? true : false, isOn);
  });

  const overSwitch = inputOutputs.some((inputOutput) =>
    inputOutput.isOverSwitch(mouseX, mouseY)
  );
  cursor(overSwitch ? HAND : ARROW);

}

function isOverTray(gate) {
  return gate.pos.y + gate.height / 2 > trayTop;
}

function mousePressed(event) {
  // p5 reports presses anywhere on the page; only handle ones on the board.
  if (event && event.target !== canvas.elt) return;
  if (isModalOpen()) return;

  pendingSnapshot = serializeCircuit();
  let clickedOnSomething = false;

  inputOutputs.forEach((inputOutput) => {
    if (clickedOnSomething) return;

    // Clicking an input's switch flips it between 0 and 1.
    if (inputOutput.isOverSwitch(mouseX, mouseY)) {
      clickedOnSomething = true;
      stopEvaluation();
      inputOutput.value = !inputOutput.value;
      sfx.toggle(inputOutput.value);
      return;
    }

    if (
      Math.hypot(inputOutput.pos.x - mouseX, inputOutput.pos.y - mouseY) < 12 &&
      inputOutput.type == "out"
    ) {
      clickedOnSomething = true;
      currentDrawingConnection = new Connection(inputOutput, fakeConnPoint);
      connections.push(currentDrawingConnection);
    }
  });

  gates.forEach((gate) => {
    if (clickedOnSomething) return;

    gate.interfaces.forEach((gateInterface) => {
      const pos = gateInterface.getPos();

      if (
        Math.hypot(pos.x - mouseX, pos.y - mouseY) < 12 &&
        gateInterface.type == "out" &&
        !gate.isTemplate
      ) {
        clickedOnSomething = true;
        currentDrawingConnection = new Connection(gateInterface, fakeConnPoint);
        connections.push(currentDrawingConnection);
      }
    });

    if (clickedOnSomething) return;

    if (
      mouseX > gate.pos.x &&
      mouseX < gate.pos.x + gate.width &&
      mouseY > gate.pos.y &&
      mouseY < gate.pos.y + gate.height
    ) {
      clickedOnSomething = true;

      mouseOffset = {
        x: mouseX - gate.pos.x,
        y: mouseY - gate.pos.y,
      };

      if (gate.isTemplate) {
        // Picking from the tray: the new gate is smaller, so keep the same
        // relative grip on it.
        mouseOffset.x *= gateScaleFactor;
        mouseOffset.y *= gateScaleFactor;
        selectedGate = new Gate(
          gate.type,
          { x: mouseX - mouseOffset.x, y: mouseY - mouseOffset.y },
          gate.width * gateScaleFactor,
          gate.height * gateScaleFactor
        );
        selectedGateIsNew = true;
        gates.push(selectedGate);
      } else {
        selectedGate = gate;
        selectedGateIsNew = false;
      }
    }
  });
}

function mouseReleased() {
  if (selectedGate) {
    if (isOverTray(selectedGate)) {
      // Dropped back in the tray: remove it. A new gate dropped straight back
      // is just a cancelled pick-up.
      deleteGate(selectedGate);
      if (!selectedGateIsNew) sfx.remove();
    }

    selectedGate = undefined;
  }

  if (currentDrawingConnection) {
    let isConnected = false;
    inputOutputs.forEach((inputOutput) => {
      if (isConnected) return;

      if (
        Math.hypot(inputOutput.pos.x - mouseX, inputOutput.pos.y - mouseY) <
          14 &&
        !inputOutput.connection &&
        inputOutput.type == "in"
      ) {
        currentDrawingConnection.setEndPoint(inputOutput);
        isConnected = true;
      }
    });

    gates.forEach((gate) => {
      if (isConnected || gate.isTemplate) return;

      gate.interfaces.forEach((gateInterface) => {
        const pos = gateInterface.getPos();

        if (
          Math.hypot(pos.x - mouseX, pos.y - mouseY) < 14 &&
          !gateInterface.connection &&
          gateInterface.type == "in"
        ) {
          currentDrawingConnection.setEndPoint(gateInterface);
          isConnected = true;
        }
      });
    });

    currentDrawingConnection.updatePosition();

    if (!isConnected) {
      currentDrawingConnection.detach();
      connections.splice(connections.indexOf(currentDrawingConnection), 1);
    }

    currentDrawingConnection = undefined;
  }

  if (pendingSnapshot !== undefined && pendingSnapshot !== serializeCircuit()) {
    setUndoSnapshot(pendingSnapshot);
    clearResult();
  }
  pendingSnapshot = undefined;
}

function deleteGate(gate) {
  gate.interfaces.forEach((gateInterface) => {
    // Copy the list, as detach() removes from it.
    [...gateInterface.connections].forEach((connection) => {
      connection.detach();
      connections.splice(connections.indexOf(connection), 1);
    });
  });
  gates.splice(gates.indexOf(gate), 1);
}

function keyPressed() {
  if (isModalOpen()) return;

  if (keyCode === DELETE || keyCode === BACKSPACE) {
    const before = serializeCircuit();
    let haveDeletedElement = false;

    gates.forEach((gate) => {
      if (haveDeletedElement) return;

      if (
        mouseX > gate.pos.x &&
        mouseX < gate.pos.x + gate.width &&
        mouseY > gate.pos.y &&
        mouseY < gate.pos.y + gate.height &&
        !gate.isTemplate
      ) {
        deleteGate(gate);
        haveDeletedElement = true;
      }
    });

    connections.forEach((connection) => {
      if (haveDeletedElement) return;

      const distanceFunction = connection
        .getDistanceFunction({ x: mouseX, y: mouseY })
        .bind(connection);
      const res = fmin.nelderMead(distanceFunction, [0.5]);

      if (res.fx < 5) {
        connection.detach();
        connections.splice(connections.indexOf(connection), 1);
        haveDeletedElement = true;
      }
    });

    if (haveDeletedElement) {
      setUndoSnapshot(before);
      clearResult();
      sfx.remove();
    }
  }
}

function clamp(val, min, max) {
  if (val < min) return min;
  if (val > max) return max;
  return val;
}

// The values of the inputs: Step through's while it is running, otherwise the
// switches'.
function currentInputs() {
  if (simulationInputs) return simulationInputs;
  const inputs = {};
  inputOutputs.forEach((inputOutput) => {
    if (inputOutput.type == "out") inputs[inputOutput.label] = inputOutput.value;
  });
  return inputs;
}

// Finds wires that are part of a loop: a gate's output feeding back, directly
// or through other gates, into one of its own inputs. A wire from gate X to
// gate Y is in a loop if signals from Y can find their way back to X.
function findLoopConnections() {
  const reaches = (from, target, seen) => {
    if (from === target) return true;
    if (seen.has(from)) return false;
    seen.add(from);
    return from.interfaces.some(
      (gateInterface) =>
        gateInterface.type == "out" &&
        gateInterface.connections.some(
          (connection) =>
            connection.endPoint.gate &&
            reaches(connection.endPoint.gate, target, seen)
        )
    );
  };

  const loopConnections = new Set();
  connections.forEach((connection) => {
    const from = connection.startPoint.gate;
    const to = connection.endPoint.gate;
    if (from && to && reaches(to, from, new Set())) {
      loopConnections.add(connection);
    }
  });
  return loopConnections;
}

function circuitHasLoop() {
  return findLoopConnections().size > 0;
}

// The circuit's outputs for the given inputs: { Q: true } or { Sum, Carry }.
function evaluateOutputs(inputValues) {
  const result = {};
  outputPoints.forEach((output) => {
    result[output.label] = output.evaluate(inputValues);
  });
  return result;
}

// Runs every row of the truth table and hands the results to the game, which
// animates them and celebrates a win.
// True when nothing has been placed or wired: checking that doesn't count as
// an attempt for unlocking the hint.
function circuitIsEmpty() {
  return connections.length === 0 && gates.every((gate) => gate.isTemplate);
}

function checkCircuit() {
  stopEvaluation();
  if (!circuitIsEmpty()) recordAttempt();
  if (circuitHasLoop()) {
    showLoopError();
    return;
  }
  const rows = truthTable(level).map((row) => ({
    ...row,
    actual: evaluateOutputs(row.inputs),
  }));
  showCheck(rows);
}

// Steps through each input combination in turn, colouring wires carrying a 1
// red and showing the circuit's output in the truth table, then checks the
// circuit. Pressing the button again while it is running stops it.
function runEvaluation() {
  if (simulationTimer !== undefined) {
    stopEvaluation();
    return;
  }

  clearResult();
  if (!circuitIsEmpty()) recordAttempt();
  if (circuitHasLoop()) {
    showLoopError();
    return;
  }
  setEvaluating(true);
  const rows = truthTable(level);
  let i = 0;

  const step = () => {
    if (i >= rows.length) {
      checkCircuit();
      return;
    }
    // The circuit can be edited mid-run, so check for a loop at every step.
    if (circuitHasLoop()) {
      stopEvaluation();
      showLoopError();
      return;
    }
    simulationInputs = rows[i].inputs;
    showStep(i, evaluateOutputs(simulationInputs));
    i++;
    simulationTimer = setTimeout(step, simulationStepMs);
  };
  step();
}

function stopEvaluation() {
  clearTimeout(simulationTimer);
  simulationTimer = undefined;
  simulationInputs = undefined;
  setEvaluating(false);
}

// Removes all placed gates and wires (keeps the tray and the inputs/outputs).
function resetCircuit() {
  stopEvaluation();
  const before = serializeCircuit();
  gates = gates.filter((gate) => gate.isTemplate);
  connections = [];
  inputOutputs.forEach((inputOutput) => (inputOutput.connections = []));
  selectedGate = undefined;
  currentDrawingConnection = undefined;
  if (before !== serializeCircuit()) {
    setUndoSnapshot(before);
    sfx.remove();
  }
  clearResult();
}

// Describes a connection end as indices, so the circuit can be saved as JSON.
function pointRef(point) {
  if (point instanceof InputOutput) {
    return { io: inputOutputs.indexOf(point) };
  }
  return {
    gate: gates.indexOf(point.gate),
    iface: point.gate.interfaces.indexOf(point),
  };
}

function resolvePointRef(ref) {
  if (ref.io !== undefined) return inputOutputs[ref.io];
  return gates[ref.gate].interfaces[ref.iface];
}

// Saves the placed gates and wires (not the template tray) as a JSON string.
function serializeCircuit() {
  return JSON.stringify({
    gates: gates.map((gate) => ({
      type: gate.type,
      pos: { x: gate.pos.x, y: gate.pos.y },
      width: gate.width,
      height: gate.height,
      isTemplate: gate.isTemplate,
    })),
    connections: connections.map((connection) => ({
      start: pointRef(connection.startPoint),
      end: pointRef(connection.endPoint),
    })),
  });
}

function restoreCircuit(snapshot) {
  const data = JSON.parse(snapshot);
  inputOutputs.forEach((inputOutput) => (inputOutput.connections = []));
  gates = data.gates.map(
    (g) =>
      new Gate(g.type, g.pos, g.width, g.height, g.isTemplate)
  );
  connections = [];
  data.connections.forEach((c) => {
    connections.push(
      new Connection(resolvePointRef(c.start), resolvePointRef(c.end))
    );
  });
}

function setUndoSnapshot(snapshot) {
  undoSnapshot = snapshot;
  setUndoAvailable(true);
}

// Puts the circuit back to how it was before the last change. Only one level.
function undo() {
  // Ignore mid-drag, when the circuit is half-way through a change.
  if (undoSnapshot === undefined || selectedGate || currentDrawingConnection) {
    return;
  }
  restoreCircuit(undoSnapshot);
  undoSnapshot = undefined;
  setUndoAvailable(false);
  clearResult();
  sfx.undo();
}

window.setup = setup;
window.draw = draw;
window.mousePressed = mousePressed;
window.mouseReleased = mouseReleased;
window.keyPressed = keyPressed;
window.windowResized = windowResized;
