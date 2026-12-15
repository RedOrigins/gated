// Page UI around the canvas: task picker, desired-outcome table and results.
// Replaces the server-rendered parts of the original views/circuitEditor.ejs.
let currentTaskIndex = 0;

function getCurrentTask() {
  return TASKS[currentTaskIndex];
}

function bit(v) {
  return v ? "1" : "0";
}

function renderTask() {
  const task = getCurrentTask();
  document.getElementById("task-name").textContent = task.name;

  const tbody = document.getElementById("truth-table-body");
  tbody.innerHTML = "";
  for (let i = 0; i < 1 << 3; i++) {
    const inputs = [!!(i & (1 << 2)), !!(i & (1 << 1)), !!(i & 1)];
    const Q = task.data[inputs[0]][inputs[1]][inputs[2]];
    const tr = document.createElement("tr");
    tr.dataset.row = i;
    for (const v of [...inputs, Q]) {
      const td = document.createElement("td");
      td.textContent = bit(v);
      tr.appendChild(td);
    }
    const yours = document.createElement("td");
    yours.className = "yours";
    tr.appendChild(yours);
    tbody.appendChild(tr);
  }
  clearResult();
}

function clearResult() {
  document.getElementById("result").className = "result";
  document.getElementById("result").textContent = "";
  document.querySelectorAll("#truth-table-body tr").forEach((tr) => {
    tr.classList.remove("ok", "bad", "current");
    tr.querySelector(".yours").textContent = "";
  });
}

function showResult(isCorrect, rows) {
  const result = document.getElementById("result");
  result.className = "result " + (isCorrect ? "correct" : "incorrect");
  result.textContent = isCorrect
    ? "Correct! Your circuit matches the truth table."
    : "Not quite. Rows highlighted in red don't match.";

  const trs = document.querySelectorAll("#truth-table-body tr");
  rows.forEach((row, i) => {
    trs[i].querySelector(".yours").textContent = bit(row.Q);
    trs[i].classList.toggle("ok", row.Q == row.dQ);
    trs[i].classList.toggle("bad", row.Q != row.dQ);
  });
}

// Highlights the truth-table row the Evaluate button is currently showing and
// fills in the circuit's output for it.
function showEvaluationStep(rowIndex, Q) {
  document.querySelectorAll("#truth-table-body tr").forEach((tr, i) => {
    tr.classList.toggle("current", i === rowIndex);
    if (i === rowIndex) tr.querySelector(".yours").textContent = bit(Q);
  });
}

function setEvaluating(isEvaluating) {
  document.getElementById("evaluate").textContent = isEvaluating
    ? "Stop"
    : "Evaluate";
  if (!isEvaluating) {
    document
      .querySelectorAll("#truth-table-body tr")
      .forEach((tr) => tr.classList.remove("current"));
  }
}

// Shown while the circuit contains a loop. Called every frame, so it only
// touches the page when the state changes.
let loopWarningShown = false;
function setLoopWarning(hasLoop) {
  if (hasLoop === loopWarningShown) return;
  loopWarningShown = hasLoop;
  document.getElementById("loop-warning").hidden = !hasLoop;
}

function showLoopError() {
  const result = document.getElementById("result");
  result.className = "result incorrect";
  result.textContent =
    "Can't check this circuit: it contains a loop (the orange wires). " +
    "Remove a wire from the loop and try again.";
}

function setUndoAvailable(isAvailable) {
  document.getElementById("undo").disabled = !isAvailable;
}

// Ctrl+Z (Cmd+Z on a Mac) undoes the last change.
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z") {
    e.preventDefault();
    undo();
  }
});

window.addEventListener("DOMContentLoaded", () => {
  const select = document.getElementById("task-select");
  TASKS.forEach((task, i) => {
    const opt = document.createElement("option");
    opt.value = i;
    opt.textContent = task.name;
    select.appendChild(opt);
  });
  select.addEventListener("change", () => {
    stopEvaluation();
    currentTaskIndex = Number(select.value);
    renderTask();
  });
  document.getElementById("submit").addEventListener("click", submit);
  document.getElementById("evaluate").addEventListener("click", runEvaluation);
  document.getElementById("undo").addEventListener("click", undo);
  document.getElementById("reset").addEventListener("click", resetCircuit);
  renderTask();
});
