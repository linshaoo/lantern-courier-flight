// Keyboard + mouse controls: arrows/WASD fly, Shift/Ctrl throttle, wheel trims.
import { clamp } from './flight.js';

export function makeInput(canvas, hooks) {
  const keys = new Set();
  const input = { pitch: 0, roll: 0, throttle: 0, mouseActive: false };
  let mouseX = 0.5, mouseY = 0.5, wheel = 0;

  addEventListener('keydown', (e) => {
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
    keys.add(e.code);
    if (e.code === 'Enter') hooks.start();
    if (e.code === 'KeyP' || e.code === 'Escape') hooks.pause();
    if (e.code === 'KeyR') hooks.restart();
    if (e.code === 'KeyC') hooks.camera();
    if (e.code === 'KeyM') hooks.mute();
    if (e.code === 'Space') hooks.drop();
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouseX = (e.clientX - r.left) / r.width; mouseY = (e.clientY - r.top) / r.height;
    input.mouseActive = true;
  });
  canvas.addEventListener('mousedown', () => hooks.start());
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); wheel += e.deltaY < 0 ? 0.09 : -0.09; }, { passive: false });

  input.poll = () => {
    let pitch = 0, roll = 0, throttle = wheel; wheel = 0;
    if (keys.has('ArrowUp') || keys.has('KeyW')) pitch += 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) pitch -= 1;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) roll -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) roll += 1;
    if (keys.has('ShiftLeft') || keys.has('ShiftRight')) throttle += 1;
    if (keys.has('ControlLeft') || keys.has('ControlRight')) throttle -= 1;
    if (input.mouseActive && pitch === 0 && roll === 0) {
      roll = clamp((mouseX - 0.5) * 2.6, -1, 1);
      pitch = clamp((0.5 - mouseY) * 2.4, -1, 1);
      if (Math.abs(roll) < 0.08) roll = 0;
      if (Math.abs(pitch) < 0.08) pitch = 0;
    }
    input.pitch = pitch; input.roll = roll; input.throttle = clamp(throttle, -1.4, 1.4);
    return input;
  };
  return input;
}
