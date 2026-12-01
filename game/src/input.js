// Keyboard input: arrows/WASD to drive, Space to boost, Enter to start,
// R to restart, P to pause, M to mute. Also click-to-start for mouse users.

export function makeInput() {
  const keys = new Set();
  const pressed = new Set(); // keys hit since the last read (edge triggers)
  const input = {
    keys,
    pressed,
    attach() {
      window.addEventListener('keydown', (e) => {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
          e.preventDefault();
        }
        if (!e.repeat) pressed.add(e.key.toLowerCase());
        keys.add(e.key.toLowerCase());
      });
      window.addEventListener('keyup', (e) => {
        keys.delete(e.key.toLowerCase());
      });
      window.addEventListener('blur', () => {
        keys.clear();
      });
    },
    // Driving state, read every frame.
    drive() {
      const up = keys.has('arrowup') || keys.has('w');
      const down = keys.has('arrowdown') || keys.has('s');
      const left = keys.has('arrowleft') || keys.has('a');
      const right = keys.has('arrowright') || keys.has('d');
      return {
        throttle: up ? 1 : 0,
        brake: down ? 1 : 0,
        steer: (left ? -1 : 0) + (right ? 1 : 0),
        boost: keys.has(' '),
      };
    },
    // True once for a key pressed since the last call to wasPressed.
    wasPressed(key) {
      return pressed.has(key);
    },
    endFrame() {
      pressed.clear();
    },
  };
  return input;
}
