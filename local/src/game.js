// The game around the editor: the level path, intro cards, checking with
// sound and confetti, and saved progress.

const storageKey = "gated-progress-v1";
const reduceMotion =
  window.matchMedia &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let progress = loadProgress();
let levelIndex = 0;
let checking = false;

function $(id) {
  return document.getElementById(id);
}

function bit(v) {
  return v ? "1" : "0";
}

// ---- Saved progress (one browser only; works without storage too) ----

function loadProgress() {
  const fresh = { done: {}, seenIntro: {}, attempted: {}, current: LEVELS[0].id, muted: false };
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    return saved ? { ...fresh, ...saved } : fresh;
  } catch (e) {
    return fresh;
  }
}

function saveProgress() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(progress));
  } catch (e) {
    // Storage unavailable (private browsing etc.): progress lasts this visit.
  }
}

function isDone(level) {
  return !!progress.done[level.id];
}

function isUnlocked(index) {
  return index === 0 || isDone(LEVELS[index - 1]);
}

// ---- Sound effects (Web Audio, no files) ----

let audio;
function audioContext() {
  if (!audio) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audio = new Ctx();
  }
  if (audio.state === "suspended") audio.resume();
  return audio;
}

function tone(freq, opts = {}) {
  if (progress.muted) return;
  const a = audioContext();
  if (!a) return;
  const { start = 0, dur = 0.15, type = "sine", vol = 0.15, slideTo } = opts;
  const t = a.currentTime + start;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain);
  gain.connect(a.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

// Rising notes for each correct truth-table row (C major pentatonic).
const rowNotes = [523.3, 587.3, 659.3, 784, 880, 1046.5, 1174.7, 1318.5];

const sfx = {
  remove: () =>
    tone(320, { dur: 0.16, type: "sawtooth", vol: 0.05, slideTo: 110 }),
  toggle: (on) => tone(on ? 880 : 440, { dur: 0.07, type: "square", vol: 0.05 }),
  undo: () => tone(520, { dur: 0.12, type: "triangle", vol: 0.12, slideTo: 340 }),
  row: (i, ok) =>
    ok
      ? tone(rowNotes[i % rowNotes.length], { dur: 0.14, type: "triangle", vol: 0.15 })
      : tone(140, { dur: 0.16, type: "sawtooth", vol: 0.07 }),
  wrong: () => {
    tone(233, { dur: 0.16, type: "square", vol: 0.06 });
    tone(175, { start: 0.14, dur: 0.32, type: "square", vol: 0.06 });
  },
  win: () => {
    [523.3, 659.3, 784, 1046.5].forEach((f, i) =>
      tone(f, { start: i * 0.09, dur: 0.4, type: "triangle", vol: 0.16 })
    );
    [1568, 2093, 2637].forEach((f, i) =>
      tone(f, { start: 0.45 + i * 0.06, dur: 0.3, vol: 0.05 })
    );
  },
  tick: () => {
    tone(1318.5, { dur: 0.45, vol: 0.13 });
    tone(2637, { dur: 0.3, vol: 0.04 });
  },
  open: () => tone(392, { dur: 0.12, type: "triangle", vol: 0.08, slideTo: 523 }),
  // The end of the game: a rising run, a held major chord and a sparkle.
  finale: () => {
    [392, 523.3, 659.3, 784, 1046.5].forEach((f, i) =>
      tone(f, { start: i * 0.1, dur: 0.3, type: "triangle", vol: 0.14 })
    );
    [523.3, 659.3, 784, 1046.5].forEach((f) =>
      tone(f, { start: 0.6, dur: 1.6, type: "triangle", vol: 0.09 })
    );
    [2093, 2637, 3136, 2637, 3136, 4186].forEach((f, i) =>
      tone(f, { start: 0.7 + i * 0.09, dur: 0.35, vol: 0.035 })
    );
  },
};

// ---- Level path (left sidebar) ----

const lockIcon =
  '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M7 10V7a5 5 0 0 1 10 0v3h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h1zm2 0h6V7a3 3 0 0 0-6 0v3z"/></svg>';



const trophyIcon =
  '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M7 3h10v2h3v2a5 5 0 0 1-4.4 5A5 5 0 0 1 13 14.9V17h3v2H8v-2h3v-2.1A5 5 0 0 1 8.4 12 5 5 0 0 1 4 7V5h3V3zm0 4H6a3 3 0 0 0 1.2 2.4A7 7 0 0 1 7 8V7zm10 0v1a7 7 0 0 1-.2 1.4A3 3 0 0 0 18 7h-1zM6 20h12v2H6z"/></svg>';

function allDone() {
  return LEVELS.every(isDone);
}

function renderPath() {
  const list = $("level-list");
  list.innerHTML = "";
  let chapter;

  LEVELS.forEach((level, i) => {
    if (level.chapter !== chapter) {
      chapter = level.chapter;
      const head = document.createElement("li");
      head.className = "chapter";
      const span = document.createElement("span");
      span.textContent = chapter;

      // A chapter that introduces a gate shows its symbol. Once the chapter is
      // unlocked, clicking it shows that gate's intro card again.
      const gateLevel = LEVELS.find((l) => l.chapter === chapter && l.newGate);
      if (gateLevel) {
        const type = gateLevel.newGate;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "chapter-btn";
        btn.innerHTML = gateSvg(type);
        btn.appendChild(span);
        btn.disabled = !isUnlocked(LEVELS.indexOf(gateLevel));
        btn.title = btn.disabled
          ? `Reach this chapter to unlock the ${GATE_INFO[type].name} gate`
          : `About the ${GATE_INFO[type].name} gate`;
        btn.addEventListener("click", () => showGateCard(type));
        head.appendChild(btn);
      } else {
        head.appendChild(span);
      }
      list.appendChild(head);
    }

    const unlocked = isUnlocked(i);
    const done = isDone(level);
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className =
      "node" +
      (done ? " done" : "") +
      (!unlocked ? " locked" : "") +
      (i === levelIndex ? " current" : "");
    btn.disabled = !unlocked;
    btn.dataset.index = i;

    const dot = document.createElement("span");
    dot.className = "dot";
    if (unlocked) dot.textContent = i + 1;
    else dot.innerHTML = lockIcon;

    const name = document.createElement("span");
    name.className = "name";
    name.textContent = level.title;

    if (done) btn.setAttribute("aria-label", `${level.title}, complete`);

    btn.append(dot, name);
    btn.addEventListener("click", () => openLevel(i));
    li.appendChild(btn);
    list.appendChild(li);
  });

  // The finish line: a trophy that lights up when every level is done and
  // reopens the end screen.
  const finished = allDone();
  const li = document.createElement("li");
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "node finish" + (finished ? " done" : " locked");
  btn.disabled = !finished;
  btn.title = finished ? "You finished Gated! Click to celebrate again" : "Finish every level to win the trophy";
  btn.innerHTML = `<span class="dot">${trophyIcon}</span><span class="name">Finish</span>`;
  btn.addEventListener("click", showFinale);
  li.appendChild(btn);
  list.appendChild(li);

  const solved = LEVELS.filter(isDone).length;
  $("done-total").textContent = `${solved} of ${LEVELS.length}`;
  updatePathLine();
}

// The track line runs from the top of the path to the centre of the Finish
// trophy, and the green fill to the centre of the last completed level's dot
// (the trophy once everything is done), so neither runs past its last circle.
function updatePathLine() {
  const track = document.querySelector(".track");
  const dots = [...document.querySelectorAll("#level-list .node .dot")];
  if (!track || !dots.length) return;
  const top = track.getBoundingClientRect().top;
  const centre = (dot) => {
    const r = dot.getBoundingClientRect();
    return r.top + r.height / 2 - top;
  };
  track.style.setProperty("--line-end", `${centre(dots[dots.length - 1])}px`);

  // dots[i] is level i's dot; the last one is the trophy.
  let last = -1;
  LEVELS.forEach((level, i) => {
    if (isDone(level)) last = i;
  });
  const fillTo = allDone() ? dots.length - 1 : last;
  $("path-progress").style.height = fillTo < 0 ? "0px" : `${centre(dots[fillTo])}px`;
}

// ---- Loading a level ----

function openLevel(i, { showIntro = true } = {}) {
  if (!isUnlocked(i) || checking) return;
  levelIndex = i;
  const level = LEVELS[i];
  progress.current = level.id;
  saveProgress();

  loadLevel(level);
  renderPath();

  $("level-number").textContent = `Level ${i + 1} of ${LEVELS.length} · ${level.chapter}`;
  $("level-title").textContent = level.title;
  $("level-goal").textContent = level.goal;
  updateHintButton();
  $("intro-btn").hidden = !(level.intro || level.newGate);
  renderTruthTable(level);
  clearResult();

  const current = document.querySelector(".node.current");
  if (current) current.scrollIntoView({ block: "nearest" });

  if (showIntro && (level.intro || level.newGate) && !progress.seenIntro[level.id]) {
    showIntroCard(level);
  }
}

function renderTruthTable(level) {
  const outputs = Object.keys(level.outputs);
  const head = $("tt-head");
  head.innerHTML = "";
  const tr = document.createElement("tr");
  [...level.inputs, ...outputs].forEach((label, i) => {
    const th = document.createElement("th");
    th.textContent = label;
    if (i >= level.inputs.length) th.className = "out";
    tr.appendChild(th);
  });
  const yours = document.createElement("th");
  yours.className = "yours";
  yours.textContent = "Yours";
  yours.title = "Your circuit's output, filled in when you check it";
  tr.appendChild(yours);
  head.appendChild(tr);

  const body = $("tt-body");
  body.innerHTML = "";
  truthTable(level).forEach((row) => {
    const tr = document.createElement("tr");
    level.inputs.forEach((label) => {
      const td = document.createElement("td");
      td.textContent = bit(row.inputs[label]);
      tr.appendChild(td);
    });
    outputs.forEach((label) => {
      const td = document.createElement("td");
      td.className = "out";
      td.textContent = bit(row.expected[label]);
      tr.appendChild(td);
    });
    const td = document.createElement("td");
    td.className = "yours";
    tr.appendChild(td);
    body.appendChild(tr);
  });
}

// ---- Hints ----

// The hint unlocks once the player has had a go: pressed Check or Step through
// with something on the board. Completed levels always have it.
function hintUnlocked(level) {
  return isDone(level) || !!progress.attempted[level.id];
}

function updateHintButton() {
  const btn = $("hint-btn");
  const unlocked = hintUnlocked(LEVELS[levelIndex]);
  btn.disabled = !unlocked;
  btn.innerHTML = unlocked ? "Hint" : lockIcon + " Hint";
  btn.title = unlocked
    ? "Show a hint for this level"
    : "Build something and press Check to unlock a hint";
}

function recordAttempt() {
  const level = LEVELS[levelIndex];
  if (hintUnlocked(level)) return;
  progress.attempted[level.id] = true;
  saveProgress();
  updateHintButton();
  // A little wiggle so the newly available hint gets noticed.
  const btn = $("hint-btn");
  btn.classList.remove("unlocked");
  void btn.offsetWidth; // restart the animation
  btn.classList.add("unlocked");
}

function showHintCard() {
  const level = LEVELS[levelIndex];
  if (isModalOpen() || checking || !hintUnlocked(level)) return;
  const card = el("div", "intro");
  card.appendChild(el("p", "badge", "Hint"));
  card.appendChild(el("h2", "", level.title));
  card.appendChild(el("p", "", level.hint));
  const ok = el("button", "primary", "Got it");
  ok.type = "button";
  ok.addEventListener("click", closeModal);
  card.appendChild(ok);
  sfx.open();
  openModal(card, closeModal);
}

// ---- Feedback the editor calls ----

function clearResult() {
  if (checking) return;
  $("result").className = "result";
  $("result").textContent = "";
  document.querySelectorAll("#tt-body tr").forEach((tr) => {
    tr.classList.remove("ok", "bad", "current");
    tr.querySelector(".yours").textContent = "";
  });
}

let loopWarningShown = false;
function setLoopWarning(hasLoop) {
  if (hasLoop === loopWarningShown) return;
  loopWarningShown = hasLoop;
  $("loop-warning").hidden = !hasLoop;
}

function showLoopError() {
  showMessage(
    "bad",
    "Can't check this circuit: it contains a loop (the orange wires). Remove a wire from the loop and try again."
  );
  sfx.wrong();
}

function showMessage(kind, text) {
  $("result").className = "result " + kind;
  $("result").textContent = text;
}

function setUndoAvailable(isAvailable) {
  $("undo").disabled = !isAvailable;
}

function setEvaluating(isEvaluating) {
  $("evaluate").textContent = isEvaluating ? "Stop" : "Step through";
  if (!isEvaluating) {
    document
      .querySelectorAll("#tt-body tr")
      .forEach((tr) => tr.classList.remove("current"));
  }
}

function outputsText(outputs) {
  return Object.values(outputs).map(bit).join(" ");
}

// Step through: highlight the row being shown and fill in the circuit's output.
function showStep(rowIndex, actual) {
  document.querySelectorAll("#tt-body tr").forEach((tr, i) => {
    tr.classList.toggle("current", i === rowIndex);
    if (i === rowIndex) tr.querySelector(".yours").textContent = outputsText(actual);
  });
  sfx.toggle(true);
}

// Check: sweep down the table marking each row, then celebrate or explain.
function showCheck(rows) {
  if (checking) return;
  clearResult();
  checking = true;
  setButtonsBusy(true);

  const trs = document.querySelectorAll("#tt-body tr");
  const delay = reduceMotion ? 0 : Math.max(90, 900 / rows.length);
  let correct = 0;

  rows.forEach((row, i) => {
    setTimeout(() => {
      const ok = Object.keys(row.expected).every(
        (label) => row.expected[label] === row.actual[label]
      );
      if (ok) correct++;
      trs[i].querySelector(".yours").textContent = outputsText(row.actual);
      trs[i].classList.add(ok ? "ok" : "bad");
      sfx.row(i, ok);

      if (i === rows.length - 1) {
        setTimeout(() => {
          checking = false;
          setButtonsBusy(false);
          if (correct === rows.length) levelComplete();
          else levelFailed(correct, rows.length);
        }, delay + 150);
      }
    }, i * delay);
  });
}

function setButtonsBusy(busy) {
  ["check", "evaluate", "reset"].forEach((id) => ($(id).disabled = busy));
}

function levelFailed(correct, total) {
  sfx.wrong();
  showMessage(
    "bad",
    correct === 0
      ? "Not yet: none of the rows match. Flip the switches to see what your circuit does."
      : `So close: ${correct} of ${total} rows match. The red rows don't.`
  );
  const table = $("truth-table");
  table.classList.remove("shake");
  void table.offsetWidth; // restart the animation
  table.classList.add("shake");
}

function levelComplete() {
  const level = LEVELS[levelIndex];
  const firstSolve = !isDone(level);
  progress.done[level.id] = true;
  saveProgress();
  updateHintButton();
  renderPath();

  showMessage("ok", "Correct! Every row matches.");

  // Finishing the last level ends the game: the big finale instead of a card.
  if (levelIndex === LEVELS.length - 1 && allDone()) {
    setTimeout(showFinale, reduceMotion ? 0 : 400);
    return;
  }

  sfx.win();
  confetti();
  setTimeout(() => showCompleteCard(level, firstSolve), reduceMotion ? 0 : 650);
}

// ---- Cards (intro and level complete) ----

function isModalOpen() {
  return !$("modal").hidden || !$("finale").hidden;
}

function openModal(card, onPrimary) {
  const modal = $("modal");
  const box = $("modal-card");
  box.innerHTML = "";
  box.appendChild(card);
  modal.hidden = false;
  modal.onkeydown = (e) => {
    if (e.key === "Enter" || e.key === "Escape") {
      e.preventDefault();
      onPrimary();
    }
  };
  const primary = box.querySelector(".primary");
  if (primary) primary.focus();
}

function closeModal() {
  $("modal").hidden = true;
}

function el(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

function gateTruthTable(type) {
  const info = GATE_INFO[type];
  const table = el("table", "mini");
  const head = el("tr");
  const labels = info.inputs === 1 ? ["In"] : ["In 1", "In 2"];
  [...labels, "Out"].forEach((l) => head.appendChild(el("th", "", l)));
  table.appendChild(head);
  const combos = info.inputs === 1 ? [[false], [true]] : [[false, false], [false, true], [true, false], [true, true]];
  combos.forEach((ins) => {
    const tr = el("tr");
    ins.forEach((v) => tr.appendChild(el("td", "", bit(v))));
    const out = info.fn(...ins);
    tr.appendChild(el("td", out ? "on" : "", bit(out)));
    table.appendChild(tr);
  });
  return table;
}

// The card introducing a gate: its symbol, truth table and what it does.
function gateCardContent(card, type, badge) {
  const info = GATE_INFO[type];
  card.appendChild(el("p", "badge", badge));
  card.appendChild(el("h2", "", `Meet the ${info.name} gate`));
  const row = el("div", "gate-intro");
  const pic = el("div", "gate-pic");
  pic.innerHTML = gateSvg(type);
  pic.setAttribute("role", "img");
  pic.setAttribute("aria-label", `${info.name} gate symbol`);
  row.appendChild(pic);
  row.appendChild(gateTruthTable(type));
  card.appendChild(row);
  card.appendChild(el("p", "", `The ${info.name} gate ${info.summary}`));
  card.appendChild(
    el("p", "small", "Inputs go in on the left, the output comes out on the right.")
  );
}

// Reopened from the level path: the same card, without changing progress.
function showGateCard(type) {
  if (isModalOpen() || checking) return;
  const card = el("div", "intro");
  gateCardContent(card, type, `${GATE_INFO[type].name} gate`);
  const ok = el("button", "primary", "Got it");
  ok.type = "button";
  ok.addEventListener("click", closeModal);
  card.appendChild(ok);
  sfx.open();
  openModal(card, closeModal);
}

function showIntroCard(level) {
  const card = el("div", "intro");
  const done = () => {
    progress.seenIntro[level.id] = true;
    saveProgress();
    closeModal();
  };

  if (level.newGate) {
    gateCardContent(card, level.newGate, "New gate unlocked");
  } else {
    card.appendChild(el("h2", "", level.intro.heading));
    level.intro.body.forEach((text) => card.appendChild(el("p", "", text)));
  }

  const go = el("button", "primary", "Let's go");
  go.type = "button";
  go.addEventListener("click", done);
  card.appendChild(go);
  sfx.open();
  openModal(card, done);
}

function showCompleteCard(level, firstSolve) {
  const isLast = levelIndex === LEVELS.length - 1;
  const card = el("div", "complete");

  // A big green tick that pops in.
  const tick = el("div", "big-tick");
  tick.innerHTML =
    '<svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-16"/></svg>';
  card.appendChild(tick);
  setTimeout(sfx.tick, reduceMotion ? 0 : 350);

  card.appendChild(el("h2", "", isLast ? "You finished Gated!" : praise()));
  card.appendChild(el("p", "", `Level ${levelIndex + 1}, ${level.title}, is complete.`));

  if (isLast) {
    card.appendChild(
      el(
        "p",
        "small",
        "You've built a half adder, the starting point of every computer's arithmetic."
      )
    );
  } else if (firstSolve && LEVELS[levelIndex + 1].newGate) {
    card.appendChild(
      el("p", "unlock", `Unlocked: the ${GATE_INFO[LEVELS[levelIndex + 1].newGate].name} gate`)
    );
  }

  const buttons = el("div", "buttons");
  const replay = el("button", "", "Replay level");
  replay.type = "button";
  replay.addEventListener("click", () => {
    closeModal();
    openLevel(levelIndex, { showIntro: false });
  });
  const next = el("button", "primary", isLast ? "Back to level 1" : "Next level");
  next.type = "button";
  const goNext = () => {
    closeModal();
    openLevel(isLast ? 0 : levelIndex + 1);
  };
  next.addEventListener("click", goNext);
  buttons.append(replay, next);
  card.appendChild(buttons);
  openModal(card, goNext);
}

const praises = ["Nice work!", "Great job!", "Nailed it!", "Brilliant!", "Spot on!"];
function praise() {
  return praises[Math.floor(Math.random() * praises.length)];
}

// ---- Confetti ----

// All bursts share one canvas and one animation loop, so several can overlap.
let confettiPieces = [];
let confettiRunning = false;

// A burst of confetti from (x, y). The default is a pop from the middle of the
// screen; the finale fires cannons from the bottom corners by passing their own
// position and velocity ranges.
function confetti({
  x = innerWidth / 2,
  y = innerHeight * 0.45,
  count = 160,
  spreadX = 200,
  vx = [-9, 9],
  vy = [-22, -6],
  life = 2600,
} = {}) {
  if (reduceMotion) return;
  const colours = ["#e0282e", "#f5b301", "#22a06b", "#2f6fed", "#ff7ab6"];
  const rand = ([a, b]) => a + Math.random() * (b - a);
  const born = performance.now();
  for (let i = 0; i < count; i++) {
    confettiPieces.push({
      x: x + (Math.random() - 0.5) * spreadX,
      y,
      vx: rand(vx),
      vy: rand(vy),
      size: 6 + Math.random() * 6,
      spin: Math.random() * Math.PI,
      vspin: (Math.random() - 0.5) * 0.4,
      colour: colours[Math.floor(Math.random() * colours.length)],
      born,
      life,
    });
  }
  if (!confettiRunning) startConfetti();
}

function startConfetti() {
  const cvs = $("confetti");
  const ctx = cvs.getContext("2d");
  const dpr = window.devicePixelRatio || 1;
  cvs.width = innerWidth * dpr;
  cvs.height = innerHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cvs.hidden = false;
  confettiRunning = true;

  function frame(now) {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    confettiPieces = confettiPieces.filter(
      (p) => now - p.born < p.life && p.y < innerHeight + 40
    );
    confettiPieces.forEach((p) => {
      p.vy += 0.45;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.spin += p.vspin;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.spin);
      ctx.globalAlpha = Math.max(0, 1 - (now - p.born) / p.life);
      ctx.fillStyle = p.colour;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    });
    if (confettiPieces.length) {
      requestAnimationFrame(frame);
    } else {
      confettiRunning = false;
      cvs.hidden = true;
    }
  }
  requestAnimationFrame(frame);
}

// ---- The finale (after the last level) ----

function trophySvg() {
  const rays = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    const p = (d) => `${(80 + 78 * Math.cos(a + d)).toFixed(1)},${(80 + 78 * Math.sin(a + d)).toFixed(1)}`;
    return `<polygon points="80,80 ${p(-0.11)} ${p(0.11)}"/>`;
  }).join("");
  return `<svg viewBox="0 0 160 160" aria-hidden="true">
    <defs><linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe17a"/><stop offset="1" stop-color="#f0a500"/></linearGradient>
      <radialGradient id="glow"><stop offset="0" stop-color="#ffd25a" stop-opacity="0.45"/><stop offset="1" stop-color="#ffd25a" stop-opacity="0"/></radialGradient></defs>
    <circle class="glow" cx="80" cy="80" r="78"/>
    <g class="rays">${rays}</g>
    <g class="cup" stroke="#a86a06" stroke-width="3" stroke-linejoin="round">
      <path d="M53 46H40c0 18 8 28 18 32M107 46h13c0 18-8 28-18 32" fill="none"/>
      <path d="M52 36h56v26c0 20-12 34-28 34S52 82 52 62z" fill="url(#gold)"/>
      <rect x="73" y="95" width="14" height="13" fill="url(#gold)"/>
      <rect x="62" y="106" width="36" height="7" rx="2" fill="url(#gold)"/>
      <rect x="56" y="112" width="48" height="13" rx="3" fill="url(#gold)"/>
      <path d="M80 50l4 8.5 9.3 1.2-6.8 6.4 1.7 9.2L80 70.8l-8.2 4.5 1.7-9.2-6.8-6.4 9.3-1.2z" fill="#fff8d6" stroke="none"/>
      <path d="M60 42v18c0 8 3 14 7 18" fill="none" stroke="#fff" stroke-opacity="0.55" stroke-width="4" stroke-linecap="round"/>
    </g>
  </svg>`;
}

function showFinale() {
  const finale = $("finale");
  if (!finale.hidden) return;
  closeModal();

  const gates = ["not", "and", "or", "xor"]
    .map(
      (type, i) =>
        `<div class="finale-gate" style="animation-delay: ${0.5 + i * 0.15}s">${gateSvg(type)}<span>${GATE_INFO[type].name}</span></div>`
    )
    .join("");

  finale.innerHTML = `
    <div class="finale-inner" role="dialog" aria-modal="true" aria-labelledby="finale-title">
      <div class="trophy">${trophySvg()}</div>
      <p class="finale-kicker">All ${LEVELS.length} levels complete</p>
      <h2 id="finale-title">You finished Gated!</h2>
      <p class="finale-lead">You started by wiring A to Q. You finished by building a half adder: the circuit computers use to start adding numbers.</p>
      <div class="finale-gates">${gates}</div>
      <div class="finale-stats">
        <div><b>${LEVELS.length}</b><span>levels solved</span></div>
        <div><b>4</b><span>gates learned</span></div>
        <div><b>1</b><span>half adder built</span></div>
      </div>
      <p class="finale-next">What's next? Two half adders and an OR gate make a full adder. Chain full adders side by side and you can add numbers of any size, which is what the adder inside a processor does.</p>
      <div class="buttons">
        <button type="button" id="finale-replay">Play from level 1</button>
        <button type="button" class="primary" id="finale-close">Back to the levels</button>
      </div>
    </div>`;
  finale.hidden = false;

  const close = () => {
    finale.hidden = true;
  };
  $("finale-close").addEventListener("click", close);
  $("finale-replay").addEventListener("click", () => {
    close();
    openLevel(0, { showIntro: false });
  });
  finale.onkeydown = (e) => {
    if (e.key === "Enter" || e.key === "Escape") {
      e.preventDefault();
      close();
    }
  };
  $("finale-close").focus();

  sfx.finale();
  // Cannons from both bottom corners, then a pop in the middle.
  const cannon = (left) =>
    confetti({
      x: left ? 0 : innerWidth,
      y: innerHeight,
      count: 140,
      spreadX: 0,
      vx: left ? [4, 17] : [-17, -4],
      vy: [-30, -16],
      life: 3400,
    });
  cannon(true);
  cannon(false);
  setTimeout(() => {
    cannon(true);
    cannon(false);
  }, 700);
  setTimeout(() => confetti({ count: 200 }), 1300);
}

// ---- Start-up ----

function updateSoundButton() {
  $("sound").textContent = progress.muted ? "Sound: off" : "Sound: on";
  $("sound").setAttribute("aria-pressed", String(!progress.muted));
}

// Called by the editor once its canvas exists.
function onEditorReady() {
  const saved = LEVELS.findIndex((l) => l.id === progress.current);
  let start = saved >= 0 && isUnlocked(saved) ? saved : 0;
  openLevel(start);
}

window.addEventListener("resize", updatePathLine);

window.addEventListener("DOMContentLoaded", () => {
  $("check").addEventListener("click", checkCircuit);
  $("evaluate").addEventListener("click", runEvaluation);
  $("undo").addEventListener("click", undo);
  $("reset").addEventListener("click", resetCircuit);
  $("hint-btn").addEventListener("click", showHintCard);
  $("intro-btn").addEventListener("click", () => showIntroCard(LEVELS[levelIndex]));
  $("sound").addEventListener("click", () => {
    progress.muted = !progress.muted;
    saveProgress();
    updateSoundButton();
    sfx.toggle(true);
  });
  updateSoundButton();

  // Start over: a two-step button, so one click can't wipe progress.
  const resetBtn = $("reset-progress");
  let armed = false;
  resetBtn.addEventListener("click", () => {
    if (!armed) {
      armed = true;
      resetBtn.textContent = "Click again to erase all progress";
      setTimeout(() => {
        armed = false;
        resetBtn.textContent = "Start over";
      }, 4000);
      return;
    }
    progress = { done: {}, seenIntro: {}, attempted: {}, current: LEVELS[0].id, muted: progress.muted };
    saveProgress();
    armed = false;
    resetBtn.textContent = "Start over";
    openLevel(0);
  });
});

// Ctrl+Z (Cmd+Z on a Mac) undoes the last change.
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z") {
    if (isModalOpen()) return;
    e.preventDefault();
    undo();
  }
});
