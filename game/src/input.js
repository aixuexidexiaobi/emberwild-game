// Keyboard input: a live set of held keys plus a queue of single presses
// (E, F, 1, 2, 3, R) that main.js consumes once per frame.

export function createInput() {
  const keys = new Set();
  const pressed = [];
  const down = new Set();

  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) {
      keys.add(e.code);
      pressed.push(e.code);
      down.add(e.code);
    }
  }

  function onKeyUp(e) {
    keys.delete(e.code);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', () => keys.clear());

  return {
    keys,
    // Take and clear this frame's presses.
    takePressed() {
      const out = pressed.splice(0, pressed.length);
      return out;
    },
    // One-shot edge: was this code pressed since the last check?
    wasPressed(code) {
      if (down.has(code)) {
        down.delete(code);
        return true;
      }
      return false;
    },
    dispose() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    },
  };
}
