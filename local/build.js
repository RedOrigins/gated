// Builds index.html: a single self-contained file with p5.js, fmin and all
// the game and editor code inlined.
// Usage: npm install && npm run build
const fs = require("fs");
const path = require("path");

const src = (f) => path.join(__dirname, "src", f);
const read = (f) => fs.readFileSync(f, "utf8");

// The editor was written as ES modules; strip import/export and concatenate in
// dependency order so it runs as one plain inline script.
const moduleOrder = [
  "gateShapes.js",
  "ConnectionPoint.js",
  "GateInterface.js",
  "InputOutput.js",
  "Gate.js",
  "Connection.js",
  "levels.js",
  "game.js",
  "main.js",
];
const stripModule = (code) =>
  code
    .replace(/^import .*$/gm, "")
    .replace(/^export default .*$/gm, "")
    .trim();

const app = [
  ...moduleOrder.map((f) => `// ---- ${f} ----\n${stripModule(read(src(f)))}`),
].join("\n\n");

// Inline scripts must not contain a literal closing script tag.
const safe = (code) => code.replace(/<\/script/gi, "<\\/script");

const p5 = read(require.resolve("p5/lib/p5.min.js"));
const html = read(src("template.html"))
  .replace("/*%P5%*/", () => safe(p5))
  .replace("/*%FMIN%*/", () => safe(read(src("fmin.min.js"))))
  .replace("/*%APP%*/", () => safe(app));

fs.writeFileSync(path.join(__dirname, "index.html"), html);
console.log(`Wrote index.html (${(html.length / 1024).toFixed(0)} KB)`);
