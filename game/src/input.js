// Keyboard and mouse input. Keys are tracked as held state for driving,
// with a one-shot queue for menu taps, item use and pauses.

export class Input {
  constructor(canvas) {
    this.held = new Set();
    this.tapped = new Set();
    this.mouseX = 0.5;        // 0..1 across the canvas
    this.mouseSeen = false;
    this.clicks = [];         // {x, y} in canvas pixels, drained by screens
    this.canvas = canvas;

    window.addEventListener('keydown', (e) => {
      const key = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
      if (!e.repeat) this.tapped.add(key);
      this.held.add(key);
    });
    window.addEventListener('keyup', (e) => this.held.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.held.clear());

    canvas.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = (e.clientX - r.left) / r.width;
      this.mouseSeen = true;
    });
    canvas.addEventListener('pointerdown', (e) => {
      const r = canvas.getBoundingClientRect();
      this.clicks.push({
        x: (e.clientX - r.left) * (canvas.width / r.width),
        y: (e.clientY - r.top) * (canvas.height / r.height),
      });
      this.tapped.add('click');
    });
  }

  down(...keys) { return keys.some((k) => this.held.has(k)); }
  tappedKey(...keys) { return keys.some((k) => this.tapped.has(k)); }

  // Steering from keys, or gently from where the mouse sits.
  steer() {
    let s = 0;
    if (this.down('arrowleft', 'a')) s -= 1;
    if (this.down('arrowright', 'd')) s += 1;
    if (s === 0 && this.mouseSeen) {
      const fromCentre = (this.mouseX - 0.5) * 2;
      if (Math.abs(fromCentre) > 0.18) s = Math.sign(fromCentre) * Math.min(1, Math.abs(fromCentre));
    }
    return s;
  }

  get accelerating() { return this.down('arrowup', 'w'); }
  get braking() { return this.down('arrowdown', 's'); }
  get drifting() { return this.down('shift', ' '); }

  endFrame() {
    this.tapped.clear();
    this.clicks.length = 0;
  }
}
