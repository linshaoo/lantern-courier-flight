// Lantern Courier — game loop, shot staging for screenshots, mission wiring.
import { makeAudio } from './audio.js';
import { dropParcel, newFlight, say, stepFlight } from './flight.js';
import { drawEnd, drawHud, drawPaused, drawTitle, setAgl } from './hud.js';
import { altitudeAgl } from './flight.js';
import { makeInput } from './input.js';
import { drawScene } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const audio = makeAudio();
let flight = newFlight();
let parcels = [];
let paused = false;
let lastGate = 0;

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) stageShot(shot);

function stageShot(name) {
  // Deterministic scenes for the entry screenshots: real renders, fixed state.
  flight.phase = 'flying';
  if (name === 'title') {
    Object.assign(flight, { x: -560, y: 250, z: -2350, heading: 0.22, pitch: 0.03, bank: -0.22, speed: 104, throttle: 0.72 });
    flight.phase = 'title';
  } else if (name === 'gates') {
    Object.assign(flight, { x: 40, y: 205, z: -1980, heading: 0.17, pitch: 0.02, bank: 0.30, speed: 118, throttle: 0.8, gate: 0, score: 0, fuel: 196 });
    say(flight, 'Harbour Gate ahead — thread the lantern ring!');
  } else if (name === 'cockpit') {
    Object.assign(flight, { x: 560, y: 330, z: 120, heading: 0.42, pitch: -0.04, bank: -0.34, speed: 126, throttle: 0.84, gate: 2, score: 500, fuel: 158, camera: 'cockpit' });
    say(flight, 'Pine Ridge Gate lit!  +250  ·  fuel +18s');
  } else if (name === 'landing') {
    Object.assign(flight, { x: -150, y: 86, z: -1020, heading: 0.14, pitch: -0.07, bank: 0.10, speed: 74, throttle: 0.34, gate: 5, score: 1400, fuel: 84 });
    say(flight, 'All gates lit — land on the home strip!');
  }
}

function start() {
  audio.start();
  if (flight.phase === 'title') { flight.phase = 'flying'; say(flight, 'Thread the Harbour Gate, courier!'); }
  else if (flight.phase === 'landed' || flight.phase === 'crashed') restart();
}
function restart() { flight = newFlight(); flight.phase = 'flying'; parcels = []; paused = false; lastGate = 0; }
const input = makeInput(canvas, {
  start,
  pause() { if (flight.phase === 'flying') paused = !paused; },
  restart,
  camera() { flight.camera = flight.camera === 'chase' ? 'cockpit' : 'chase'; },
  mute() { say(flight, audio.toggleMute() ? 'Sound off' : 'Sound on'); },
  drop() { const p = dropParcel(flight); if (p) parcels.push(p); },
});

let last = performance.now(), clock = shot ? 12.4 : 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!shot) clock += dt;
  if (!paused && !shot) {
    stepFlight(flight, input.poll(), dt);
    for (const p of parcels) { p.vy -= 22 * dt; p.y += p.vy * dt; p.z += Math.cos(flight.heading) * 30 * dt; }
    parcels = parcels.filter(p => p.y > 4);
    if (flight.gate !== lastGate) { lastGate = flight.gate; audio.chime(true); }
    if (flight.phase === 'crashed' && flight.hull === 0) audio.chime(false);
  }
  audio.update(flight.throttle, flight.phase === 'flying' && !paused && !shot);
  setAgl(altitudeAgl(flight));
  const project = drawScene(ctx, flight, clock, parcels);
  if (flight.phase === 'title') drawTitle(ctx, flight, clock);
  else {
    drawHud(ctx, flight, project);
    if (flight.phase === 'landed' || flight.phase === 'crashed') drawEnd(ctx, flight);
    if (paused) drawPaused(ctx);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
