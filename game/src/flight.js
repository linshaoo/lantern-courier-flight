// Flight model: throttle, banked turns, pitch, stall, fuel, damage, missions.
import { GATES, WORLD } from './config.js';
import { terrainHeight } from './world.js';

export function newFlight() {
  return {
    x: WORLD.start.x, y: WORLD.start.y, z: WORLD.start.z,
    heading: WORLD.start.heading, pitch: 0, bank: 0,
    speed: WORLD.start.speed, throttle: 0.62, vy: 0,
    fuel: WORLD.fuelSeconds, hull: 100, gate: 0, score: 0,
    time: 0, phase: 'title', message: '', messageT: 0,
    landed: false, crashed: false, stall: false, camera: 'chase',
    parcelDropped: false, bestGateTime: null,
  };
}

export function headingDeg(f) {
  return ((f.heading * 180 / Math.PI) % 360 + 360) % 360;
}
export function altitudeAgl(f) { return f.y - terrainHeight(f.x, f.z); }

export function stepFlight(f, input, dt) {
  if (f.phase !== 'flying') return;
  f.time += dt;
  f.messageT = Math.max(0, f.messageT - dt);

  // Throttle: Shift/Ctrl, wheel, or R/F trim.
  f.throttle = clamp(f.throttle + input.throttle * dt * 0.55, 0, 1);
  const targetSpeed = 30 + f.throttle * (WORLD.maxSpeed - 30);
  f.speed += (targetSpeed - f.speed) * Math.min(1, dt * 0.55);
  f.speed -= Math.sin(f.pitch) * 26 * dt;              // climbing bleeds speed
  f.speed = clamp(f.speed, 12, WORLD.maxSpeed + 18);

  // Bank from keys or mouse; banked flight turns the nose.
  const bankTarget = clamp(input.roll, -1, 1) * 1.05;
  f.bank += (bankTarget - f.bank) * Math.min(1, dt * 4.2);
  const turnRate = Math.tan(f.bank) * 9.81 / Math.max(34, f.speed) * 3.4;
  f.heading += turnRate * dt;

  // Pitch with speed authority; slow flight stalls and drops the nose.
  f.stall = f.speed < WORLD.stallSpeed;
  const authority = clamp(f.speed / 80, 0.25, 1.15);
  const pitchTarget = clamp(input.pitch, -1, 1) * 0.52 * authority + (f.stall ? -0.42 : 0);
  f.pitch += (pitchTarget - f.pitch) * Math.min(1, dt * 3.4);

  f.vy = Math.sin(f.pitch) * f.speed * 0.62 - (f.stall ? 13 : 0);
  f.x += Math.sin(f.heading) * Math.cos(f.pitch) * f.speed * dt;
  f.z += Math.cos(f.heading) * Math.cos(f.pitch) * f.speed * dt;
  f.y += f.vy * dt;
  f.y = Math.min(f.y, 980);

  f.fuel = Math.max(0, f.fuel - dt * (0.45 + f.throttle * 0.95));
  if (f.fuel <= 0) { f.throttle = Math.max(0, f.throttle - dt * 0.4); say(f, 'FUEL EMPTY — glide home!'); }

  checkGate(f);
  checkGround(f);
}

function checkGate(f) {
  const g = GATES[f.gate];
  if (!g) return;
  const d = Math.hypot(f.x - g.x, f.y - g.y, f.z - g.z);
  if (d < g.r) {
    f.gate++; f.score += 250; f.fuel = Math.min(WORLD.fuelSeconds, f.fuel + 18);
    say(f, f.gate >= GATES.length ? 'All gates lit — land on the home strip!' : `${g.name} lit!  +250  ·  fuel +18s`);
  }
}

function checkGround(f) {
  const ground = terrainHeight(f.x, f.z);
  if (f.y > ground + 4) return;
  const onStrip = Math.abs(f.x - WORLD.runway.x) < WORLD.runway.width
    && Math.abs(f.z - WORLD.runway.z) < WORLD.runway.length / 2;
  const aligned = Math.abs(Math.sin(f.heading)) < 0.34;
  const gentle = f.vy > -9 && f.speed < 96 && Math.abs(f.bank) < 0.35;
  if (onStrip && aligned && gentle && f.gate >= GATES.length) {
    f.phase = 'landed'; f.landed = true;
    f.score += Math.round(f.fuel * 4 + f.hull * 3);
    say(f, 'Touchdown! The lanterns are home.');
  } else if (onStrip && aligned && gentle) {
    f.y = ground + 4; f.vy = 0; f.speed *= 0.985;   // rolling on the strip
    say(f, 'On the strip — but gates remain. Throttle up and climb!');
    if (f.speed > 62 && f.pitch > 0.08) f.y = ground + 16;
  } else {
    f.phase = 'crashed'; f.crashed = true; f.hull = 0;
    say(f, onStrip ? 'Hard arrival — the courier plane is bent.' : 'Down in the archipelago.');
  }
}

export function dropParcel(f) {
  if (f.phase !== 'flying' || f.parcelDropped) return null;
  f.parcelDropped = true;
  const nearHome = Math.hypot(f.x, f.z) < 700;
  if (nearHome && f.gate >= GATES.length) { f.score += 150; say(f, 'Parcel away — perfect drop! +150'); }
  else say(f, 'Parcel away (bonus only over Home Island, after the gates).');
  return { x: f.x, y: f.y - 6, z: f.z, vy: 0 };
}

export function say(f, text) { if (f.message !== text || f.messageT <= 0) { f.message = text; f.messageT = 3.4; } }
export function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
