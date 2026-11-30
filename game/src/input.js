// Keyboard + mouse state. A factory so importing this module has no side effects;
// main.js attaches it to the canvas once.
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: 0, y: 0, down: false, clicked: false, clickedX: 0, clickedY: 0 },
    attach() {
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      canvas.addEventListener('mousemove', onMouseMove);
      canvas.addEventListener('mousedown', onMouseDown);
      canvas.addEventListener('mouseup', onMouseUp);
      canvas.addEventListener('contextmenu', onContextMenu);
      window.addEventListener('blur', onBlur);
    },
    detach() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mousedown', onMouseDown);
      canvas.removeEventListener('mouseup', onMouseUp);
      canvas.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('blur', onBlur);
    },
    isDown(code) {
      return input.keys.has(code);
    },
    /** WASD / arrow movement vector, normalised. */
    moveVector() {
      let x = 0;
      let y = 0;
      if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) x -= 1;
      if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) x += 1;
      if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) y -= 1;
      if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) {
        const inv = 1 / Math.hypot(x, y);
        x *= inv;
        y *= inv;
      }
      return { x, y };
    },
    /** Consume one click; returns its canvas position or null. */
    takeClick() {
      if (!input.mouse.clicked) return null;
      input.mouse.clicked = false;
      return { x: input.mouse.clickedX, y: input.mouse.clickedY };
    },
    /** Was this key pressed since the last frame? Call once per frame per key. */
    pressed: new Set(),
  };

  function onKeyDown(event) {
    if (event.code === 'Tab') event.preventDefault();
    if (!event.repeat) input.pressed.add(event.code);
    input.keys.add(event.code);
  }
  function onKeyUp(event) {
    input.keys.delete(event.code);
  }
  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
  }
  function onMouseDown(event) {
    if (event.button !== 0) return;
    onMouseMove(event);
    input.mouse.down = true;
    input.mouse.clicked = true;
    input.mouse.clickedX = input.mouse.x;
    input.mouse.clickedY = input.mouse.y;
  }
  function onMouseUp(event) {
    if (event.button === 0) input.mouse.down = false;
  }
  function onContextMenu(event) {
    event.preventDefault();
  }
  function onBlur() {
    input.keys.clear();
    input.mouse.down = false;
  }
  return input;
}
