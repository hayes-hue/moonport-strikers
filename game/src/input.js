// Keyboard and mouse input. The world only ever reads the plain state this
// module keeps: a movement vector, three held buttons and one-shot actions,
// plus the last mouse position in logical pitch coordinates.

export const ACTION_START = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

export function createInput(canvas, toLogical) {
  const held = { up: false, down: false, left: false, right: false, sprint: false, shoot: false, pass: false };
  const mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };
  let actions = 0;

  function onKey(down) {
    return (event) => {
      const key = KEYMAP[event.code];
      if (key) {
        held[key] = down;
        event.preventDefault();
      } else if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
        held.sprint = down;
      } else if (event.code === 'Space') {
        held.shoot = down;
        if (down) actions |= ACTION_START;
        event.preventDefault();
      } else if (event.code === 'KeyX' || event.code === 'KeyJ') {
        held.pass = down;
      } else if (event.code === 'Enter' && down) {
        actions |= ACTION_START;
      } else if (event.code === 'KeyP' && down) {
        actions |= ACTION_PAUSE;
      } else if (event.code === 'KeyR' && down) {
        actions |= ACTION_RESTART;
      }
    };
  }
  const keyDown = onKey(true);
  const keyUp = onKey(false);
  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);

  function onMove(event) {
    const point = toLogical(event.clientX, event.clientY);
    mouse.x = point.x;
    mouse.y = point.y;
  }
  function onDown(event) {
    const point = toLogical(event.clientX, event.clientY);
    mouse.clicked = true;
    mouse.clickX = point.x;
    mouse.clickY = point.y;
    actions |= ACTION_START;
  }
  canvas.addEventListener('mousemove', onMove);
  canvas.addEventListener('mousedown', onDown);

  return {
    /** Movement direction, normalised: {x, y} each in -1..1. */
    direction() {
      const x = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      const y = (held.down ? 1 : 0) - (held.up ? 1 : 0);
      if (x === 0 || y === 0) return { x, y };
      const inv = Math.SQRT1_2;
      return { x: x * inv, y: y * inv };
    },
    sprint() { return held.sprint; },
    shoot() { return held.shoot; },
    pass() { return held.pass; },
    mouse() { return mouse; },
    /** Consume a mouse click, if one is waiting. */
    takeClick() {
      if (!mouse.clicked) return null;
      mouse.clicked = false;
      return { x: mouse.clickX, y: mouse.clickY };
    },
    /** One-shot actions since the last call (start, pause, restart). */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    dispose() {
      window.removeEventListener('keydown', keyDown);
      window.removeEventListener('keyup', keyUp);
      canvas.removeEventListener('mousemove', onMove);
      canvas.removeEventListener('mousedown', onDown);
    },
  };
}
