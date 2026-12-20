// Keyboard, mouse and touch controls for the patrol.
export function createInput(canvas) {
  const input = {
    left: false, right: false, faster: false, slower: false,
    climb: false, dash: false, mouseSteer: 0, pressed: new Set(),
  };
  const keyMap = {
    ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
    ArrowUp: "faster", KeyW: "faster", ArrowDown: "slower", KeyS: "slower",
    Space: "climb", ShiftLeft: "dash", ShiftRight: "dash", KeyK: "dash",
  };
  window.addEventListener("keydown", (event) => {
    if (keyMap[event.code]) { input[keyMap[event.code]] = true; event.preventDefault(); }
    if (!event.repeat) input.pressed.add(event.code);
  });
  window.addEventListener("keyup", (event) => {
    if (keyMap[event.code]) input[keyMap[event.code]] = false;
  });
  canvas.addEventListener("pointermove", (event) => {
    const rect = canvas.getBoundingClientRect();
    const nx = (event.clientX - rect.left) / rect.width;
    input.mouseSteer = Math.max(-1, Math.min(1, (nx - 0.5) * 2.4));
  });
  canvas.addEventListener("pointerdown", (event) => {
    input.pressed.add("Pointer");
    if (event.button === 0) input.climb = true;
  });
  window.addEventListener("pointerup", () => { input.climb = false; });
  const bindHold = (id, field) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("pointerdown", (e) => { input[field] = true; e.preventDefault(); });
    el.addEventListener("pointerup", () => { input[field] = false; });
    el.addEventListener("pointerleave", () => { input[field] = false; });
  };
  bindHold("btn-climb", "climb");
  bindHold("btn-dash", "dash");
  input.consume = (code) => {
    if (input.pressed.has(code)) { input.pressed.delete(code); return true; }
    return false;
  };
  input.anyStart = () => input.consume("Enter") || input.consume("Space") || input.consume("Pointer");
  return input;
}
