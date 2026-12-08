// Keyboard and mouse input: one object, read every frame. WASD or arrows
// move, X passes, Space or Z shoots, P pauses, Enter or click confirms,
// M mutes. Nothing here touches the simulation.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_MUTE = 'mute';
export const ACTION_PASS = 'pass';
export const ACTION_SHOOT = 'shoot';
export const ACTION_STEPOVER = 'stepover';
export const ACTION_BURST = 'burst';

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  KeyX: 'pass', Space: 'shoot', KeyZ: 'shoot',
  KeyC: 'stepover', ShiftLeft: 'burst', ShiftRight: 'burst',
  Enter: 'confirm', KeyP: 'pause', KeyM: 'mute',
};

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  // Posisi klik terakhir dalam koordinat logis 1280x720 (untuk layar pilih
  // tim/formasi: klik kartu = pilih, klik tombol = lanjut/mulai). Disimpan
  // sekali per frame, dikosongkan di endFrame.
  let pointer = null;
  function onKeyDown(event) {
    const action = KEYMAP[event.code];
    if (!action) return;
    if (action === 'shoot' || action === 'pass') event.preventDefault();
    if (!event.repeat) pressed.add(action);
    held.add(action);
  }
  function onKeyUp(event) {
    const action = KEYMAP[event.code];
    if (action) held.delete(action);
  }
  function onPointerDown(event) {
    pressed.add('confirm');
    const r = canvas.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      pointer = {
        x: (event.clientX - r.left) * (1280 / r.width),
        y: (event.clientY - r.top) * (720 / r.height),
      };
    }
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  return {
    axis() {
      let x = 0;
      let y = 0;
      if (held.has('left')) x -= 1;
      if (held.has('right')) x += 1;
      if (held.has('up')) y -= 1;
      if (held.has('down')) y += 1;
      return { x, y };
    },
    isHeld(action) {
      return held.has(action);
    },
    wasPressed(action) {
      return pressed.has(action);
    },
    // Klik mouse/sentuh frame ini (null bila tidak ada): {x, y} logis.
    pointer() {
      return pointer;
    },
    endFrame() {
      pressed.clear();
      pointer = null;
    },
  };
}
