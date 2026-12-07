// Aurora Cup — input.js
// One clear job: keyboard and mouse state — movement keys, pass, shoot, sprint,
// switch player, pause and restart — plus the mouse position in pitch space.

export function makeInput(canvas) {
  const input = {
    keys: new Set(),
    mouseX: 0,
    mouseY: 0,
    mouseInCanvas: false,
    shootQueued: false,
    passQueued: false,
    switchQueued: false,
    pauseQueued: false,
    restartQueued: false,
    anyKeyQueued: false,
  };

  const MOVE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

  function keyDown(e) {
    if (MOVE_KEYS.includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    input.keys.add(e.code);
    input.anyKeyQueued = true;
    if (e.code === 'Space') { input.passQueued = true; e.preventDefault(); }
    if (e.code === 'KeyJ' || e.code === 'Enter') input.shootQueued = true;
    if (e.code === 'KeyQ' || e.code === 'Tab') { input.switchQueued = true; e.preventDefault(); }
    if (e.code === 'KeyP' || e.code === 'Escape') input.pauseQueued = true;
    if (e.code === 'KeyR') input.restartQueued = true;
  }

  function keyUp(e) {
    input.keys.delete(e.code);
  }

  function mouseMove(e) {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - rect.left) / rect.width) * canvas.width;
    input.mouseY = ((e.clientY - rect.top) / rect.height) * canvas.height;
    input.mouseInCanvas = true;
  }

  function mouseDown(e) {
    ensureMouse(e);
    input.shootQueued = true;
    input.anyKeyQueued = true;
  }

  function ensureMouse(e) {
    mouseMove(e);
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  canvas.addEventListener('mousemove', mouseMove);
  canvas.addEventListener('mousedown', mouseDown);
  canvas.addEventListener('mouseleave', () => { input.mouseInCanvas = false; });

  input.moveVector = function moveVector() {
    let x = 0;
    let y = 0;
    if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) x -= 1;
    if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) x += 1;
    if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) y -= 1;
    if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) y += 1;
    return { x, y };
  };

  input.isSprinting = function isSprinting() {
    return input.keys.has('ShiftLeft') || input.keys.has('ShiftRight');
  };

  input.consume = function consume() {
    const q = {
      shoot: input.shootQueued,
      pass: input.passQueued,
      switch: input.switchQueued,
      pause: input.pauseQueued,
      restart: input.restartQueued,
      anyKey: input.anyKeyQueued,
    };
    input.shootQueued = false;
    input.passQueued = false;
    input.switchQueued = false;
    input.pauseQueued = false;
    input.restartQueued = false;
    input.anyKeyQueued = false;
    return q;
  };

  return input;
}
