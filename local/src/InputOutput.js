import ConnectionPoint from "./ConnectionPoint.js";

class InputOutput extends ConnectionPoint {
  constructor(type, pos, label) {
    super(type);
    this.pos = pos;
    this.label = label;
    // For A/B/C: the value set by clicking the switch next to the label.
    this.value = false;
  }

  // The clickable switch box drawn to the left of an input (A/B/C).
  getSwitchBounds() {
    return { x: this.pos.x - 68, y: this.pos.y - 22, w: 46, h: 44 };
  }

  isOverSwitch(x, y) {
    if (this.type != "out") return false;
    const b = this.getSwitchBounds();
    return x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h;
  }

  evaluate(inputValues) {
    if (this.type == "out") {
      if (this.label in inputValues) {
        this.state = inputValues[this.label];
      } else {
        this.state = false;
      }
    } else {
      if (this.connection) {
        this.state = this.connection.startPoint.evaluate(inputValues);
      } else {
        this.state = false;
      }
    }

    return this.state;
  }

  getPos() {
    return this.pos;
  }

  // isOn: for A/B/C, the input value being shown; for Q, the circuit output.
  draw(isDrawingConnection = false, isOn = false) {
    super.draw(isDrawingConnection);

    push();
    textSize(32);
    if (this.type == "out") {
      // Switch: red with a white label when 1, light grey when 0.
      const b = this.getSwitchBounds();
      stroke(0);
      strokeWeight(this.isOverSwitch(mouseX, mouseY) ? 3 : 1);
      fill(isOn ? color(220, 40, 40) : 245);
      rect(b.x, b.y, b.w, b.h, 6);

      noStroke();
      textAlign(CENTER, CENTER);
      fill(isOn ? 255 : 30);
      text(this.label, b.x + b.w / 2, b.y + b.h / 2 + 2);
      textSize(14);
      fill(30);
      text(isOn ? "1" : "0", b.x + b.w / 2, b.y + b.h + 12);
    } else {
      // Longer labels such as "Carry" are set smaller to fit the board.
      textSize(this.label.length > 1 ? 24 : 32);
      fill(isOn ? color(220, 40, 40) : 30);
      text(this.label, this.pos.x + 15, this.pos.y + (this.label.length > 1 ? 8 : 10));
    }
    pop();
  }
}

export default InputOutput;
