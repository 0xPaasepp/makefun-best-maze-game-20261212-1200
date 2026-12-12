// Keyboard and mouse, folded into one movement intent each frame.
// WASD/arrows walk, Shift sprints, holding the mouse walks toward the
// pointer; Enter and Space confirm, R restarts, M mutes the room tone.

export function createInput(canvas, onFirstInput, onConfirm, onRestart) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, down: false, seen: false };

  window.addEventListener('keydown', (event) => {
    const code = event.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      event.preventDefault();
    }
    if (!event.repeat) {
      onFirstInput();
      if (code === 'Enter' || code === 'Space') onConfirm();
      if (code === 'KeyR') onRestart();
    }
    keys.add(code);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    mouse.seen = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    onFirstInput();
    mouse.down = true;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointerup', () => { mouse.down = false; });
  canvas.addEventListener('pointercancel', () => { mouse.down = false; });

  // The intent vector in screen space, normalised; mouse steering only
  // counts while held, so a resting pointer never drags the keeper.
  function movementIntent(playerScreenX, playerScreenY) {
    let x = 0;
    let y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    if (x === 0 && y === 0 && mouse.down) {
      const dx = mouse.x - playerScreenX;
      const dy = mouse.y - playerScreenY;
      const len = Math.hypot(dx, dy);
      if (len > 14) {
        x = dx / len;
        y = dy / len;
      }
    }
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y, sprint: keys.has('ShiftLeft') || keys.has('ShiftRight') };
  }

  return { keys, mouse, movementIntent };
}
