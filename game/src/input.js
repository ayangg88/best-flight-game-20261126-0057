// Kestrel Bay Mail Run — keyboard + mouse input.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouseDown = false;
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.onPause = null;
    this.onRestart = null;
    this.onCamera = null;
    this.onMute = null;
    this.onStart = null;
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.key.toLowerCase());
      if (e.key.toLowerCase() === 'p' && this.onPause) this.onPause();
      if (e.key.toLowerCase() === 'r' && this.onRestart) this.onRestart();
      if (e.key.toLowerCase() === 'c' && this.onCamera) this.onCamera();
      if (e.key.toLowerCase() === 'm' && this.onMute) this.onMute();
      if ((e.key === 'Enter' || e.key === ' ') && this.onStart) this.onStart();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    canvas.addEventListener('mousedown', (e) => { this.mouseDown = true; });
    window.addEventListener('mouseup', () => { this.mouseDown = false; });
    window.addEventListener('mousemove', (e) => {
      if (!this.mouseDown) return;
      this.mouseDX += e.movementX || 0;
      this.mouseDY += e.movementY || 0;
    });
    window.addEventListener('blur', () => this.keys.clear());
  }
  held(k) { return this.keys.has(k); }
  // Returns -1..1 control axes for this frame and consumes mouse deltas.
  axes() {
    const a = { pitch: 0, roll: 0, yaw: 0, throttle: 0 };
    // Throttle: W / S (Shift / Ctrl also work).
    if (this.held('w')) a.throttle += 1;
    if (this.held('s')) a.throttle -= 1;
    if (this.held('shift')) a.throttle += 1;
    if (this.held('control')) a.throttle -= 1;
    // Pitch: Up arrow / I pulls the nose up, Down / K pushes it down.
    if (this.held('arrowup') || this.held('i')) a.pitch += 1;
    if (this.held('arrowdown') || this.held('k')) a.pitch -= 1;
    // Roll: Left / Right arrows or A / D bank the wings. Positive roll in
    // the flight model is left-wing-down (bank left), so A gives +1.
    if (this.held('arrowleft') || this.held('a')) a.roll += 1;
    if (this.held('arrowright') || this.held('d')) a.roll -= 1;
    if (this.held('q')) a.yaw -= 1;
    if (this.held('e')) a.yaw += 1;
    // Mouse drag steers: horizontal = roll, vertical = pitch.
    if (this.mouseDown) {
      a.roll -= Math.max(-1, Math.min(1, this.mouseDX * 0.02));
      a.pitch -= Math.max(-1, Math.min(1, this.mouseDY * 0.02));
    }
    this.mouseDX = 0; this.mouseDY = 0;
    // Clamp.
    for (const k of ['pitch', 'roll', 'yaw', 'throttle']) a[k] = Math.max(-1, Math.min(1, a[k]));
    return a;
  }
}
