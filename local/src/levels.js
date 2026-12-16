// The campaign. Levels unlock in order; each one may introduce a new gate.
//
//   gates:   gate types available in the tray
//   inputs:  input labels, top to bottom
//   outputs: output label -> function of the inputs, top to bottom
//   newGate: shows that gate's intro card before the level
//   intro:   intro card text for levels that don't introduce a gate

const GATE_INFO = {
  not: {
    name: "NOT",
    summary: "flips its input. 1 becomes 0, and 0 becomes 1.",
    inputs: 1,
    fn: (a) => !a,
  },
  and: {
    name: "AND",
    summary: "outputs 1 only when both of its inputs are 1.",
    inputs: 2,
    fn: (a, b) => a && b,
  },
  or: {
    name: "OR",
    summary: "outputs 1 when either input is 1, or both.",
    inputs: 2,
    fn: (a, b) => a || b,
  },
  xor: {
    name: "XOR",
    summary:
      "means \"exclusive or\": it outputs 1 when its inputs are different, but not when both are 1.",
    inputs: 2,
    fn: (a, b) => a !== b,
  },
};

const LEVELS = [
  {
    id: "wire",
    chapter: "Getting started",
    title: "Wire it up",
    goal: "Make Q copy A: on when A is on, off when A is off.",
    gates: [],
    inputs: ["A"],
    outputs: { Q: ({ A }) => A },
    intro: {
      heading: "Welcome to Gated",
      body: [
        "Computers are built from tiny switches called logic gates. In these levels you'll learn each gate, then combine them into real circuits.",
        "Every level has inputs on the left (like A) and an output on the right (Q). Click an input's switch to turn it on: wires carrying a 1 glow red.",
        "Your job is to wire up a circuit so the output matches the truth table. Start simple: drag from the circle next to A to the circle next to Q.",
      ],
    },
    hint: "Press on the small circle to the right of A, drag to the circle to the left of Q, and let go.",
  },
  {
    id: "not",
    chapter: "NOT",
    title: "Opposite day",
    goal: "Make Q the opposite of A.",
    gates: ["not"],
    inputs: ["A"],
    outputs: { Q: ({ A }) => !A },
    newGate: "not",
    hint: "Drag a NOT gate from the tray onto the board. Wire A into its left side, and its right side into Q.",
  },
  {
    id: "and",
    chapter: "AND",
    title: "Both at once",
    goal: "Q should be on only when A and B are both on.",
    gates: ["not", "and"],
    inputs: ["A", "B"],
    outputs: { Q: ({ A, B }) => A && B },
    newGate: "and",
    hint: "One AND gate does it: A and B into its two inputs, its output into Q.",
  },
  {
    id: "and-not",
    chapter: "AND",
    title: "Picky",
    goal: "Q should be on when A is on and B is off.",
    gates: ["not", "and"],
    inputs: ["A", "B"],
    outputs: { Q: ({ A, B }) => A && !B },
    hint: "AND needs both inputs to be 1. Flip B with a NOT gate before it reaches the AND.",
  },
  {
    id: "and3",
    chapter: "AND",
    title: "Three's company",
    goal: "Q should be on only when A, B and C are all on.",
    gates: ["not", "and"],
    inputs: ["A", "B", "C"],
    outputs: { Q: ({ A, B, C }) => A && B && C },
    hint: "A gate only has two inputs. AND two of them together, then AND that result with the third.",
  },
  {
    id: "or",
    chapter: "OR",
    title: "Either will do",
    goal: "Q should be on when A is on, B is on, or both.",
    gates: ["not", "and", "or"],
    inputs: ["A", "B"],
    outputs: { Q: ({ A, B }) => A || B },
    newGate: "or",
    hint: "A single OR gate.",
  },
  {
    id: "a-and-b-or-c",
    chapter: "OR",
    title: "A and (B or C)",
    goal: "Q should be on when A is on, and at least one of B or C is on.",
    gates: ["not", "and", "or"],
    inputs: ["A", "B", "C"],
    outputs: { Q: ({ A, B, C }) => A && (B || C) },
    hint: "Work from the brackets out: OR B and C first, then AND the result with A.",
  },
  {
    id: "a-or-b-and-not-c",
    chapter: "OR",
    title: "A or (B and not C)",
    goal: "Q should be on when A is on, or when B is on and C is off.",
    gates: ["not", "and", "or"],
    inputs: ["A", "B", "C"],
    outputs: { Q: ({ A, B, C }) => A || (B && !C) },
    hint: "Build \"B and not C\" first (a NOT and an AND), then OR it with A.",
  },
  {
    id: "nor",
    chapter: "OR",
    title: "Neither",
    goal: "Q should be on only when neither A nor B is on. This is called NOR.",
    gates: ["not", "and", "or"],
    inputs: ["A", "B"],
    outputs: { Q: ({ A, B }) => !(A || B) },
    hint: "NOR is \"not OR\": put a NOT after an OR.",
  },
  {
    id: "nand",
    chapter: "OR",
    title: "Not both",
    goal: "Q should be on unless A and B are both on. This is called NAND.",
    gates: ["not", "and", "or"],
    inputs: ["A", "B"],
    outputs: { Q: ({ A, B }) => !(A && B) },
    hint: "NAND is \"not AND\": put a NOT after an AND.",
  },
  {
    id: "xor",
    chapter: "XOR",
    title: "One or the other",
    goal: "Q should be on when A and B are different.",
    gates: ["not", "and", "or", "xor"],
    inputs: ["A", "B"],
    outputs: { Q: ({ A, B }) => A !== B },
    newGate: "xor",
    hint: "This is exactly what the XOR gate does.",
  },
  {
    id: "xor-scratch",
    chapter: "XOR",
    title: "XOR from scratch",
    goal: "Same truth table as XOR, but the XOR gate is off limits.",
    gates: ["not", "and", "or"],
    inputs: ["A", "B"],
    outputs: { Q: ({ A, B }) => A !== B },
    intro: {
      heading: "No XOR allowed",
      body: [
        "Every gate can be built from simpler ones. Rebuild XOR using only NOT, AND and OR.",
        "Think about it in words: Q is on when A or B is on, but not when both are.",
      ],
    },
    hint: "\"A or B\" AND \"not (A and B)\". That's an OR, an AND, a NOT, and an AND to combine them.",
  },
  {
    id: "parity",
    chapter: "XOR",
    title: "Odd one out",
    goal: "Q should be on when an odd number of A, B and C are on.",
    gates: ["not", "and", "or", "xor"],
    inputs: ["A", "B", "C"],
    outputs: { Q: ({ A, B, C }) => A !== B !== C },
    hint: "XOR two of them, then XOR that with the third.",
  },
  {
    id: "selector",
    chapter: "Putting it together",
    title: "The selector",
    goal: "A chooses: when A is on, Q copies B. When A is off, Q copies C.",
    gates: ["not", "and", "or", "xor"],
    inputs: ["A", "B", "C"],
    outputs: { Q: ({ A, B, C }) => (A && B) || (!A && C) },
    intro: {
      heading: "One output, many wires",
      body: [
        "An output can feed as many wires as you like: drag from the same circle again.",
        "This circuit is a selector (or multiplexer). Computers use them everywhere to choose which signal goes where.",
      ],
    },
    hint: "Build \"A and B\" and \"not A and C\", then OR them together. A needs two wires.",
  },
  {
    id: "majority",
    chapter: "Putting it together",
    title: "Majority vote",
    goal: "Q should be on when at least two of A, B and C are on.",
    gates: ["not", "and", "or", "xor"],
    inputs: ["A", "B", "C"],
    outputs: { Q: ({ A, B, C }) => (A && B) || (B && C) || (A && C) },
    hint: "Either A and B are both on, or C is on along with at least one of A or B.",
  },
  {
    id: "half-adder",
    chapter: "Putting it together",
    title: "Half adder",
    goal: "Add A and B in binary: Sum is the ones digit and Carry is the twos digit.",
    gates: ["not", "and", "or", "xor"],
    inputs: ["A", "B"],
    outputs: {
      Sum: ({ A, B }) => A !== B,
      Carry: ({ A, B }) => A && B,
    },
    intro: {
      heading: "Your computer can add",
      body: [
        "In binary, 0 + 0 = 0, 0 + 1 = 1, and 1 + 1 = 10 (that's two): a 0 with a 1 carried.",
        "This level has two outputs. Build a circuit for each. Chain enough of these together and you get the adder inside every processor.",
      ],
    },
    hint: "Sum is 1 when exactly one input is 1. Carry is 1 only when both are.",
  },
];

// Every combination of a level's inputs, first input as the most significant
// bit, with the outputs it expects: [{ inputs: {A, B}, expected: {Q} }].
function truthTable(level) {
  const n = level.inputs.length;
  const rows = [];
  for (let i = 0; i < 1 << n; i++) {
    const inputs = {};
    level.inputs.forEach((label, j) => {
      inputs[label] = !!(i & (1 << (n - 1 - j)));
    });
    const expected = {};
    for (const [label, fn] of Object.entries(level.outputs)) {
      expected[label] = !!fn(inputs);
    }
    rows.push({ inputs, expected });
  }
  return rows;
}
