import Gate from "./Gate.js";
import InputOutput from "./InputOutput.js";
import Connection from "./Connection.js";

const buffer = 20;
const gateScaleFactor = 0.8;

const holderElementId = "sketch-holder";
let canvas;

let gateImages = {};

let gates = [];
let inputOutputs = [];
let connections = [];

let selectedGate;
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

let circuitOutput;

// Inputs being shown by the Evaluate button ({ A, B, C }), or undefined.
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

  // Gate images are embedded as data URIs by build.js (see GATE_IMAGES).
  gateImages = {
    and: loadImage(GATE_IMAGES.and),
    not: loadImage(GATE_IMAGES.not),
    or: loadImage(GATE_IMAGES.or),
    xor: loadImage(GATE_IMAGES.xor),
  };

  gates.push(
    new Gate("and", { x: 40, y: 640 }, 240, 134, gateImages.and, true),
    new Gate("not", { x: 340, y: 646 }, 186, 116, gateImages.not, true),
    new Gate("or", { x: 580, y: 640 }, 250, 136, gateImages.or, true),
    new Gate("xor", { x: 870, y: 640 }, 266, 134, gateImages.xor, true)
  );

  circuitOutput = new InputOutput("in", { x: 1150, y: 300 }, "Q");

  inputOutputs.push(
    new InputOutput("out", { x: 80, y: 100 }, "A"),
    new InputOutput("out", { x: 80, y: 300 }, "B"),
    new InputOutput("out", { x: 80, y: 500 }, "C"),
    circuitOutput
  );
}

function draw() {
  background(220);
  stroke(0);
  line(0, 620, width, 620);
  line(310, 620, 310, height);
  line(550, 620, 550, height);
  line(850, 620, 850, height);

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
    // switches are flipped, including wires that don't (yet) lead to Q.
    connections.forEach((connection) => {
      connection.startPoint.evaluate(inputs);
    });
    circuitOutput.evaluate(inputs);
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

function mousePressed() {
  pendingSnapshot = serializeCircuit();
  let clickedOnSomething = false;

  inputOutputs.forEach((inputOutput) => {
    if (clickedOnSomething) return;

    // Clicking an input's switch flips it between 0 and 1.
    if (inputOutput.isOverSwitch(mouseX, mouseY)) {
      clickedOnSomething = true;
      stopEvaluation();
      inputOutput.value = !inputOutput.value;
      return;
    }

    if (
      Math.hypot(inputOutput.pos.x - mouseX, inputOutput.pos.y - mouseY) < 10 &&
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
        Math.hypot(pos.x - mouseX, pos.y - mouseY) < 10 &&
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
        selectedGate = new Gate(
          gate.type,
          { x: mouseX - mouseOffset.x, y: mouseY - mouseOffset.y },
          gate.width * gateScaleFactor,
          gate.height * gateScaleFactor,
          gate.image
        );
        gates.push(selectedGate);
      } else {
        selectedGate = gate;
      }
    }
  });
}

function mouseReleased() {
  if (selectedGate) {
    if (selectedGate.pos.y > 620 - selectedGate.height) {
      selectedGate.pos.y = 600 - selectedGate.height;
      selectedGate.interfaces.forEach((gateInterface) => {
        gateInterface.connections.forEach((connection) =>
          connection.updatePosition()
        );
      });
    }

    selectedGate = undefined;
  }

  if (currentDrawingConnection) {
    let isConnected = false;
    inputOutputs.forEach((inputOutput) => {
      if (isConnected) return;

      if (
        Math.hypot(inputOutput.pos.x - mouseX, inputOutput.pos.y - mouseY) <
          10 &&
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
          Math.hypot(pos.x - mouseX, pos.y - mouseY) < 10 &&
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
  }
  pendingSnapshot = undefined;
}

function keyPressed() {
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
        gate.interfaces.forEach((gateInterface) => {
          // Copy the list, as detach() removes from it.
          [...gateInterface.connections].forEach((connection) => {
            connection.detach();
            connections.splice(connections.indexOf(connection), 1);
          });
        });

        gates.splice(gates.indexOf(gate), 1);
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

    if (haveDeletedElement) setUndoSnapshot(before);
  }
}

function clamp(val, min, max) {
  if (val < min) return min;
  if (val > max) return max;
  return val;
}

// The values of A, B and C: the Evaluate button's while it is running,
// otherwise the switches'.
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

function evaluate(inputValues = {}) {
  return circuitOutput.evaluate(inputValues);
}

// Checks the circuit against the selected task's truth table. In the original
// project this POSTed the result to the server; here it is reported on the page.
function submit() {
  stopEvaluation();
  if (circuitHasLoop()) {
    showLoopError();
    return;
  }
  const task = getCurrentTask();
  let isCorrect = true;
  const rows = [];

  for (let i = 0; i < 1 << 3; i++) {
    const inputs = [!!(i & (1 << 2)), !!(i & (1 << 1)), !!(i & 1)];

    const Q = evaluate({ A: inputs[0], B: inputs[1], C: inputs[2] });
    const dQ = task.data[inputs[0]][inputs[1]][inputs[2]];

    if (Q != dQ) isCorrect = false;
    rows.push({ A: inputs[0], B: inputs[1], C: inputs[2], Q, dQ });
  }

  showResult(isCorrect, rows);
}

// Steps through each input combination in turn, colouring wires carrying a 1
// red and showing the circuit's output in the truth table. When it finishes it
// shows the full result, as Submit does. Pressing the button again while it is
// running stops it without a result.
function runEvaluation() {
  if (simulationTimer !== undefined) {
    stopEvaluation();
    return;
  }

  clearResult();
  if (circuitHasLoop()) {
    showLoopError();
    return;
  }
  setEvaluating(true);
  let i = 0;

  const step = () => {
    if (i >= 1 << 3) {
      // Finished every combination: show the full result, as Submit does.
      submit();
      return;
    }
    // The circuit can be edited mid-run, so check for a loop at every step.
    if (circuitHasLoop()) {
      stopEvaluation();
      showLoopError();
      return;
    }
    const inputs = [!!(i & (1 << 2)), !!(i & (1 << 1)), !!(i & 1)];
    simulationInputs = { A: inputs[0], B: inputs[1], C: inputs[2] };
    showEvaluationStep(i, evaluate(simulationInputs));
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

// Removes all placed gates and wires (keeps the template tray and A/B/C/Q).
function resetCircuit() {
  stopEvaluation();
  const before = serializeCircuit();
  gates = gates.filter((gate) => gate.isTemplate);
  connections = [];
  inputOutputs.forEach((inputOutput) => (inputOutput.connections = []));
  selectedGate = undefined;
  currentDrawingConnection = undefined;
  if (before !== serializeCircuit()) setUndoSnapshot(before);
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
      new Gate(g.type, g.pos, g.width, g.height, gateImages[g.type], g.isTemplate)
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
}

window.setup = setup;
window.draw = draw;
window.mousePressed = mousePressed;
window.mouseReleased = mouseReleased;
window.keyPressed = keyPressed;
window.submit = submit;
window.resetCircuit = resetCircuit;
window.runEvaluation = runEvaluation;
window.stopEvaluation = stopEvaluation;
window.undo = undo;
