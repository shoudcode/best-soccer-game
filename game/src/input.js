// Keyboard + mouse state for the canvas game.
// `pressed` holds keys that went down since the last frame (cleared by endFrame),
// `keys` holds keys currently held. Mouse position is in canvas pixels.

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: 640, y: 360, down: false, moved: false };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (!keys.has(e.code)) pressed.add(e.code);
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) * canvas.width) / r.width;
    mouse.y = ((e.clientY - r.top) * canvas.height) / r.height;
    mouse.moved = true;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) {
      if (!mouse.down) pressed.add('Mouse');
      mouse.down = true;
    }
  });
  window.addEventListener('mouseup', () => {
    mouse.down = false;
  });

  return {
    keys,
    mouse,
    down(code) {
      return code === 'Mouse' ? mouse.down : keys.has(code);
    },
    wasPressed(code) {
      return pressed.has(code);
    },
    endFrame() {
      pressed.clear();
    },
    // Normalised WASD / arrow movement vector.
    axis() {
      let x = 0;
      let y = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) {
        x *= 0.7071;
        y *= 0.7071;
      }
      return { x, y };
    },
  };
}
