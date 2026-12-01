// Starfall Harvest — keyboard and mouse input. One clear job: turn raw DOM
// events into a small, frame-stable state the world reads each tick.
const Input = {
  keys: Object.create(null),
  pressed: Object.create(null),
  mouseX: 640,
  mouseY: 300,
  mouseDown: false,
  mouseClicked: false,
  // True while any of the given codes is held.
  anyHeld(codes) {
    for (const c of codes) if (this.keys[c]) return true;
    return false;
  },
  // Edge-triggered: true once for the frame the key went down, then cleared.
  wasPressed(code) {
    return !!this.pressed[code];
  },
  // Call at the end of each frame so edge triggers last exactly one tick.
  endFrame() {
    this.pressed = Object.create(null);
    this.mouseClicked = false;
  },
  attach(canvas) {
    const self = this;
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (!e.repeat) self.pressed[e.code] = true;
      self.keys[e.code] = true;
    });
    window.addEventListener('keyup', (e) => {
      self.keys[e.code] = false;
    });
    window.addEventListener('blur', () => {
      self.keys = Object.create(null);
      self.mouseDown = false;
    });
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      const sx = CONFIG.WIDTH / r.width;
      const sy = CONFIG.HEIGHT / r.height;
      self.mouseX = (e.clientX - r.left) * sx;
      self.mouseY = (e.clientY - r.top) * sy;
    });
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) {
        self.mouseDown = true;
        self.mouseClicked = true;
      }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) self.mouseDown = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  },
};
