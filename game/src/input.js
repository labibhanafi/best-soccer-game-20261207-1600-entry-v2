// Senja Strikers — keyboard and mouse, the only two ways a player talks
// to the match. Both feed the same action queue, so a scripted test that
// dispatches real key events exercises the exact path a human does.
export function createInput(canvas) {
  const keys = new Set();
  const state = {
    moveX: 0, moveY: 0,
    sprint: false,
    passPressed: false, shootPressed: false, switchPressed: false,
    restartPressed: false, startPressed: false,
    pointer: { x: 0, y: 0, down: false, clicked: false, clickX: 0, clickY: 0 },
    keys,
  };

  const MOVE_KEYS = {
    ArrowUp: [0, -1], KeyW: [0, -1],
    ArrowDown: [0, 1], KeyS: [0, 1],
    ArrowLeft: [-1, 0], KeyA: [-1, 0],
    ArrowRight: [1, 0], KeyD: [1, 0],
  };

  function recomputeMove() {
    let x = 0, y = 0;
    for (const code of keys) {
      const dir = MOVE_KEYS[code];
      if (dir) { x += dir[0]; y += dir[1]; }
    }
    const len = Math.hypot(x, y) || 1;
    state.moveX = x / len;
    state.moveY = y / len;
    state.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
  }

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space' || event.code === 'KeyZ') state.passPressed = true;
    if (event.code === 'KeyX' || event.code === 'Enter') state.shootPressed = true;
    if (event.code === 'KeyQ' || event.code === 'Tab') { state.switchPressed = true; event.preventDefault(); }
    if (event.code === 'KeyR') state.restartPressed = true;
    if (event.code === 'Enter' || event.code === 'Space') state.startPressed = true;
    recomputeMove();
  }

  function onKeyUp(event) {
    keys.delete(event.code);
    recomputeMove();
  }

  function pointerPos(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  function onPointerDown(event) {
    const p = pointerPos(event);
    state.pointer.down = true;
    state.pointer.x = p.x; state.pointer.y = p.y;
  }

  function onPointerUp(event) {
    const p = pointerPos(event);
    state.pointer.down = false;
    state.pointer.clicked = true;
    state.pointer.clickX = p.x; state.pointer.clickY = p.y;
  }

  function onPointerMove(event) {
    const p = pointerPos(event);
    state.pointer.x = p.x; state.pointer.y = p.y;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointermove', onPointerMove);

  // One-shot actions are consumed by the game loop once per frame.
  state.consume = function consume() {
    const out = {
      pass: state.passPressed, shoot: state.shootPressed,
      switch: state.switchPressed, restart: state.restartPressed,
      start: state.startPressed,
      click: state.pointer.clicked,
      clickX: state.pointer.clickX, clickY: state.pointer.clickY,
    };
    state.passPressed = false; state.shootPressed = false;
    state.switchPressed = false; state.restartPressed = false;
    state.startPressed = false; state.pointer.clicked = false;
    return out;
  };

  return state;
}
