// The first three tasks are from the original project's db/addTasks.js. Each truth table is built
// from its expression, in the nested-object format the editor expects:
// data[A][B][C] -> Q.
const TASKS = [
  { name: "A and (B or C)", fn: (A, B, C) => A && (B || C) },
  { name: "A or (B and not C)", fn: (A, B, C) => A || (B && !C) },
  { name: "(not A) and B and C", fn: (A, B, C) => !A && B && C },
  { name: "A xor B xor C", fn: (A, B, C) => A !== B !== C },
  { name: "(A and B) or (not A and C)", fn: (A, B, C) => (A && B) || (!A && C) },
  { name: "(A and B) or (B and C) or (A and C)", fn: (A, B, C) => (A && B) || (B && C) || (A && C) },
].map(({ name, fn }) => {
  const data = {};
  for (const A of [false, true]) {
    data[A] = {};
    for (const B of [false, true]) {
      data[A][B] = {};
      for (const C of [false, true]) data[A][B][C] = fn(A, B, C);
    }
  }
  return { name, data };
});
