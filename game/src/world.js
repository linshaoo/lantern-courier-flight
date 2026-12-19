// Terrain height field, deterministic scenery scatter and the runway strip.
import { ISLANDS, WORLD } from './config.js';

function hash(x, z) {
  let n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
}
function noise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  return hash(xi, zi) * (1 - u) * (1 - v) + hash(xi + 1, zi) * u * (1 - v)
       + hash(xi, zi + 1) * (1 - u) * v + hash(xi + 1, zi + 1) * u * v;
}

export function terrainHeight(x, z) {
  let h = -26;
  for (const isle of ISLANDS) {
    const dx = x - isle.x, dz = z - isle.z;
    const d = Math.sqrt(dx * dx + dz * dz) / isle.r;
    if (d < 1.6) {
      const fall = Math.max(0, 1 - d * d);
      h += isle.h * fall * fall * (0.72 + 0.55 * noise(x / 260, z / 260));
    }
  }
  h += 14 * noise(x / 90, z / 90) - 7;
  // Flatten the home field so the runway sits on honest ground.
  const rx = Math.abs(x - WORLD.runway.x), rz = Math.abs(z - WORLD.runway.z);
  const flat = Math.max(0, 1 - Math.max(rx / 340, rz / 760));
  if (flat > 0) h = h * (1 - flat) + 6 * flat;
  return h;
}

export function groundKind(h, slope) {
  if (h < 1.5) return 'sea';
  if (h < 9) return 'sand';
  if (h > 250 || slope > 0.85) return 'rock';
  if (h > 330) return 'snow';
  if (h > 120) return 'pine';
  return 'grass';
}

// Deterministic trees / houses / lanterns scattered on land near a point.
export function sceneryNear(cx, cz, radius) {
  const out = [];
  const step = 150, x0 = Math.floor((cx - radius) / step), x1 = Math.floor((cx + radius) / step);
  const z0 = Math.floor((cz - radius) / step), z1 = Math.floor((cz + radius) / step);
  for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) {
    const r = hash(gx * 3.7, gz * 9.1);
    if (r < 0.42) continue;
    const x = gx * step + hash(gx, gz) * step, z = gz * step + hash(gz, gx) * step;
    const h = terrainHeight(x, z);
    if (h < 10) continue;
    if (Math.abs(x) < 150 && Math.abs(z) < 560) continue; // keep the strip clear
    out.push({ x, z, h, kind: r > 0.93 ? 'house' : r > 0.86 ? 'lantern' : 'tree', s: 0.8 + r * 0.7 });
  }
  return out;
}

export const CLOUDS = Array.from({ length: 46 }, (_, i) => ({
  x: (hash(i, 7) - 0.5) * 9000, z: (hash(3, i) - 0.5) * 9000,
  y: 520 + hash(i, i) * 260, s: 130 + hash(i, 21) * 240,
}));
export const BOATS = [
  { x: -520, z: -1150, heading: 0.7 }, { x: 980, z: 260, heading: -0.4 },
  { x: -1350, z: 150, heading: 1.9 }, { x: 420, z: -2050, heading: 0.2 },
];
export const LIGHTHOUSE = { x: -640, z: -880 };
