// Abstract Class
class ConnectionPoint {
  constructor(type) {
    // "in" or "out"
    this.type = type;
    // Wires attached to this point. An "in" point takes at most one wire; an
    // "out" point can feed any number of wires.
    this.connections = [];

    this.state = false;
  }

  // The wire feeding an "in" point (for an "out" point, its first wire).
  get connection() {
    return this.connections[0];
  }

  // Abstract, must be implemented by derived classes
  // getPos(): Position

  draw(isDrawingConnection = false, isTemplate = false) {
    const pos = this.getPos();

    // Draw circle at position
    push();

    if (
      this.type == "in" &&
      isDrawingConnection &&
      !this.connection &&
      !isTemplate
    ) {
      stroke(0, 0, 255);
    } else {
      stroke(0);
    }

    const isHovered =
      Math.hypot(mouseX - pos.x, mouseY - pos.y) < 10 &&
      !isTemplate &&
      ((this.type == "out" && !isDrawingConnection) ||
        (this.type == "in" && isDrawingConnection && !this.connection));

    if (isHovered) {
      fill(180);
    } else if (this.connections.length) {
      fill(140);
    } else {
      fill(220);
    }

    circle(pos.x, pos.y, 20);
    pop();
  }
}

export default ConnectionPoint;
