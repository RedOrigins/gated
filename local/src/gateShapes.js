// Vector versions of the gate symbols (traced from the original PNGs, in their
// pixel coordinates), so gates stay sharp at any size and screen density.
//
//   w, h:   size of the original image; gates are scaled from this box
//   body:   closed outline, filled white
//   lines:  input/output leads and other open strokes
//   bubble: NOT's output circle [cx, cy, r]

const GATE_SHAPES = {
  not: {
    w: 186,
    h: 116,
    body: "M36 2L36 114L128 58.5Z",
    lines: "M0 59H36M150 59H186",
    bubble: [140.5, 59, 9.5],
  },
  and: {
    w: 240,
    h: 134,
    body: "M46 2H144C182 2 203 30 203 67C203 104 182 132 144 132H46Z",
    lines: "M0 34.5H46M0 98.5H46M203 67H240",
  },
  or: {
    w: 250,
    h: 136,
    body: "M31 3C138 3 168 5 206 68C168 131 138 133 31 133Q65 68 31 3Z",
    lines: "M0 35.5H42M0 100H42M206 68H250",
  },
  xor: {
    w: 266,
    h: 134,
    body: "M52 2C158 2 192 5 228 67C192 129 158 132 52 132Q86 67 52 2Z",
    lines: "M27 1Q62 67 27 133M0 34H38.5M0 99H38.5M228 67H266",
  },
};

const gateStrokeWidth = 4.5;

// Draws a gate into a 2D canvas context, scaled to fill (x, y, w, h).
function drawGateShape(ctx, type, x, y, w, h) {
  const shape = GATE_SHAPES[type];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w / shape.w, h / shape.h);
  ctx.lineWidth = gateStrokeWidth;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#1b2036";
  ctx.fillStyle = "#ffffff";

  const body = new Path2D(shape.body);
  ctx.fill(body);
  ctx.stroke(body);
  ctx.stroke(new Path2D(shape.lines));
  if (shape.bubble) {
    const [cx, cy, r] = shape.bubble;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

// The same gate as an inline SVG string, for the page (path icons, cards).
function gateSvg(type, className = "") {
  const s = GATE_SHAPES[type];
  const bubble = s.bubble
    ? `<circle cx="${s.bubble[0]}" cy="${s.bubble[1]}" r="${s.bubble[2]}"/>`
    : "";
  return (
    `<svg class="${className}" viewBox="-3 -3 ${s.w + 6} ${s.h + 6}" aria-hidden="true" ` +
    `fill="#fff" stroke="#1b2036" stroke-width="${gateStrokeWidth}" stroke-linejoin="round">` +
    `<path d="${s.body}"/><path d="${s.lines}" fill="none"/>${bubble}</svg>`
  );
}
