// Keyboard and mouse input. Arrows/WASD drive, Shift or Space drifts,
// E (or a click) spends the held item, and the mouse position leans the
// kart when no steering key is held. P pauses, M mutes, Enter confirms.

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  let mouseX = null;
  let clicked = false;

  const down = (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!keys.has(k)) pressed.add(k);
    keys.add(k);
  };
  const up = (e) => keys.delete(e.key.toLowerCase());
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  });
  canvas.addEventListener('mouseleave', () => { mouseX = null; });
  canvas.addEventListener('mousedown', () => { clicked = true; });

  const held = (...names) => names.some((n) => keys.has(n));

  return {
    // One frame of driving intent for the player kart.
    drive() {
      let steer = 0;
      if (held('arrowleft', 'a')) steer -= 1;
      if (held('arrowright', 'd')) steer += 1;
      if (steer === 0 && mouseX !== null && Math.abs(mouseX) > 0.14) {
        steer = Math.max(-1, Math.min(1, mouseX * 1.5));
      }
      return {
        steer,
        throttle: held('arrowup', 'w') ? 1 : 0,
        brake: held('arrowdown', 's') ? 1 : 0,
        drift: held('shift', ' '),
      };
    },
    // Edge-triggered presses, consumed once per frame by the game loop.
    takePresses() {
      const out = new Set(pressed);
      pressed.clear();
      if (clicked) { out.add('click'); clicked = false; }
      return out;
    },
    anyKey() {
      return keys.size > 0;
    },
  };
}
