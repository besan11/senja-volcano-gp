// SENJA GP — input.js
// One job: read the keyboard and the mouse into one plain state object.
// The game loop polls it; it never decides what the input means.

export function makeInput() {
  const keys = {};
  const input = {
    up: false,
    down: false,
    left: false,
    right: false,
    nitro: false,
    drift: false,
    enter: false,
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
  };

  const map = {
    ArrowUp: 'up',
    KeyW: 'up',
    ArrowDown: 'down',
    KeyS: 'down',
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
    Space: 'nitro',
    ShiftLeft: 'drift',
    ShiftRight: 'drift',
    Enter: 'enter',
  };

  function sync() {
    input.up = !!keys.up;
    input.down = !!keys.down;
    input.left = !!keys.left;
    input.right = !!keys.right;
    input.nitro = !!keys.nitro;
    input.drift = !!keys.drift;
    input.enter = !!keys.enter;
  }

  window.addEventListener('keydown', (e) => {
    const name = map[e.code];
    if (name) {
      keys[name] = true;
      sync();
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => {
    const name = map[e.code];
    if (name) {
      keys[name] = false;
      sync();
    }
  });
  window.addEventListener('blur', () => {
    for (const k of Object.keys(keys)) keys[k] = false;
    sync();
  });
  window.addEventListener('mousemove', (e) => {
    input.mouse.x = e.clientX;
    input.mouse.y = e.clientY;
  });
  window.addEventListener('mousedown', (e) => {
    input.mouse.clicked = true;
    input.mouse.clickX = e.clientX;
    input.mouse.clickY = e.clientY;
  });
  return input;
}

// A click is consumed once, so a menu button does not fire twice.
export function consumeClick(input) {
  if (!input.mouse.clicked) return null;
  input.mouse.clicked = false;
  return { x: input.mouse.clickX, y: input.mouse.clickY };
}
