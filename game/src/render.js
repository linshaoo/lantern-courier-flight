// Chase / cockpit renderer: projected terrain mesh, runway, gates, aircraft.
import { GATES, H, PALETTE, W, WORLD } from './config.js';
import { BOATS, CLOUDS, LIGHTHOUSE, groundKind, sceneryNear, terrainHeight } from './world.js';
import { clamp } from './flight.js';

const KIND_COLORS = {
  sea: [38, 110, 150], sand: [232, 205, 150], grass: [96, 168, 92],
  pine: [52, 116, 78], rock: [128, 116, 108], snow: [240, 244, 248],
};

export function makeProjector(f) {
  const sinH = Math.sin(f.heading), cosH = Math.cos(f.heading);
  const chase = f.camera === 'chase';
  const camY = f.y + (chase ? 30 : 5), back = chase ? 86 : 0;
  const horizon = H * 0.46 + f.pitch * 300;
  const roll = -f.bank * 0.5;
  return function project(x, y, z) {
    const dx = x - f.x, dz = z - f.z;
    const fwd = dx * sinH + dz * cosH + back;
    const lat = dx * cosH - dz * sinH;
    if (fwd < 8) return null;
    let sx = W / 2 + (lat / fwd) * 920;
    let sy = horizon - ((y - camY) / fwd) * 920;
    const cx = W / 2, cy = H / 2, cosR = Math.cos(roll), sinR = Math.sin(roll);
    const rx = sx - cx, ry = sy - cy;
    sx = cx + rx * cosR - ry * sinR; sy = cy + rx * sinR + ry * cosR;
    return { x: sx, y: sy, fwd, scale: 920 / fwd };
  };
}

export function drawScene(ctx, f, t, parcels) {
  const project = makeProjector(f);
  drawSky(ctx, f, t);
  drawTerrain(ctx, f, project);
  drawRunway(ctx, f, project, t);
  drawBoatsAndLighthouse(ctx, project, t);
  drawScenery(ctx, f, project);
  drawGates(ctx, f, project, t);
  drawClouds(ctx, f, project);
  drawParcels(ctx, project, parcels);
  if (f.camera === 'chase') drawAircraft(ctx, f, t);
  else drawCockpit(ctx, f, t);
  return project;
}

function drawSky(ctx, f, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.72);
  g.addColorStop(0, PALETTE.skyTop); g.addColorStop(0.55, PALETTE.skyMid); g.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Sun low over the water, swinging with heading; warm glow + disc.
  const sunBearing = 0.85 - f.heading;
  const sx = W / 2 + Math.sin(sunBearing) * 760, sy = 250 - Math.cos(sunBearing) * 60 + f.pitch * 300;
  const glow = ctx.createRadialGradient(sx, sy, 8, sx, sy, 300);
  glow.addColorStop(0, 'rgba(255,214,140,0.95)'); glow.addColorStop(0.25, 'rgba(255,183,102,0.45)');
  glow.addColorStop(1, 'rgba(255,183,102,0)');
  ctx.fillStyle = glow; ctx.fillRect(sx - 300, sy - 300, 600, 600);
  ctx.fillStyle = '#fff3cf'; ctx.beginPath(); ctx.arc(sx, sy, 34, 0, 7); ctx.fill();
  // Distant island silhouettes with heading parallax.
  ctx.fillStyle = 'rgba(70,105,140,0.55)';
  for (let i = 0; i < 7; i++) {
    const bx = ((i * 340 - f.heading * 420) % (W + 500) + W + 500) % (W + 500) - 250;
    const bh = 46 + ((i * 53) % 70), horizon = H * 0.46 + f.pitch * 300;
    ctx.beginPath(); ctx.moveTo(bx - 190, horizon + 6);
    ctx.quadraticCurveTo(bx, horizon - bh, bx + 210, horizon + 6); ctx.closePath(); ctx.fill();
  }
  // Gulls wheeling near the harbour.
  ctx.strokeStyle = 'rgba(20,40,60,0.75)'; ctx.lineWidth = 2.4;
  for (let i = 0; i < 6; i++) {
    const gx = 180 + i * 165 + Math.sin(t * 0.7 + i * 2) * 26;
    const gy = 120 + (i % 3) * 44 + Math.cos(t * 0.9 + i) * 10;
    const flap = Math.sin(t * 7 + i * 1.7) * 7;
    ctx.beginPath(); ctx.moveTo(gx - 13, gy + flap); ctx.quadraticCurveTo(gx, gy - 5, gx + 13, gy + flap); ctx.stroke();
  }
}

function drawTerrain(ctx, f, project) {
  // Sea base under everything, then the height-field mesh far to near.
  const sea = ctx.createLinearGradient(0, H * 0.4, 0, H);
  sea.addColorStop(0, '#7fb6c9'); sea.addColorStop(0.4, '#2e7ea6'); sea.addColorStop(1, '#17597e');
  ctx.fillStyle = sea; ctx.fillRect(0, H * 0.4, W, H * 0.6);
  const sinH = Math.sin(f.heading), cosH = Math.cos(f.heading);
  const rows = 44, cols = 37, grid = [];
  for (let r = 0; r < rows; r++) {
    const depth = 40 * Math.pow(1.135, r);           // 40 m … ~9.5 km
    const row = [];
    for (let c = 0; c < cols; c++) {
      const lat = (c / (cols - 1) - 0.5) * 2 * depth * 1.35;
      const x = f.x + sinH * depth + cosH * lat;
      const z = f.z + cosH * depth - sinH * lat;
      const h = Math.max(terrainHeight(x, z), -4);
      row.push({ p: project(x, h, z), h, depth });
    }
    grid.push(row);
  }
  for (let r = rows - 2; r >= 0; r--) {
    for (let c = 0; c < cols - 1; c++) {
      const a = grid[r][c], b = grid[r][c + 1], d = grid[r + 1][c + 1], e = grid[r + 1][c];
      if (!a.p || !b.p || !d.p || !e.p) continue;
      const hAvg = (a.h + b.h + d.h + e.h) / 4;
      const slope = Math.abs(b.h - a.h) / 60 + Math.abs(e.h - a.h) / 60;
      const base = KIND_COLORS[groundKind(hAvg, slope)];
      const fog = clamp(a.depth / 8200, 0, 0.78);
      const shade = clamp(0.82 + hAvg / 520, 0.7, 1.18);
      const col = base.map((v, i) => Math.round((v * shade) * (1 - fog) + [255, 217, 160][i] * fog));
      ctx.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`;
      ctx.beginPath(); ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y);
      ctx.lineTo(d.p.x, d.p.y); ctx.lineTo(e.p.x, e.p.y); ctx.closePath(); ctx.fill();
    }
  }
}

function poly(ctx, pts, fill) {
  if (pts.some(p => !p)) return;
  ctx.fillStyle = fill; ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath(); ctx.fill();
}

function drawRunway(ctx, f, project, t) {
  const { length: L, width: Wd } = WORLD.runway, y = 7;
  poly(ctx, [project(-Wd - 16, y - 1, -L / 2 - 30), project(Wd + 16, y - 1, -L / 2 - 30),
             project(Wd + 16, y - 1, L / 2 + 30), project(-Wd - 16, y - 1, L / 2 + 30)], '#8a9a6a');
  poly(ctx, [project(-Wd, y, -L / 2), project(Wd, y, -L / 2),
             project(Wd, y, L / 2), project(-Wd, y, L / 2)], '#3c4653');
  // Threshold stripes, centreline dashes, touchdown marks.
  for (let i = -3; i <= 3; i++) {
    if (!i) continue;
    poly(ctx, [project(i * 15 - 4, y + 0.4, -L / 2 + 14), project(i * 15 + 4, y + 0.4, -L / 2 + 14),
               project(i * 15 + 4, y + 0.4, -L / 2 + 96), project(i * 15 - 4, y + 0.4, -L / 2 + 96)], '#f4f1e4');
  }
  for (let z = -L / 2 + 150; z < L / 2 - 60; z += 110) {
    poly(ctx, [project(-3, y + 0.4, z), project(3, y + 0.4, z),
               project(3, y + 0.4, z + 56), project(-3, y + 0.4, z + 56)], '#f4f1e4');
  }
  // Edge + approach lights, blinking in sequence toward the threshold.
  for (let z = -L / 2; z <= L / 2; z += 90) for (const sx of [-Wd - 7, Wd + 7]) {
    const p = project(sx, y + 2, z); if (!p) continue;
    ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(p.x, p.y, clamp(p.scale * 1.6, 1, 5), 0, 7); ctx.fill();
  }
  for (let i = 0; i < 6; i++) {
    const p = project(0, y + 2, -L / 2 - 60 - i * 70); if (!p) continue;
    const on = Math.floor(t * 3 - i) % 6 === 0;
    ctx.fillStyle = on ? '#ffffff' : 'rgba(255,233,168,0.55)';
    ctx.beginPath(); ctx.arc(p.x, p.y, clamp(p.scale * 2.2, 1.4, 7), 0, 7); ctx.fill();
  }
  // Hangar + windsock beside the strip.
  const hp = project(210, 7, -120);
  if (hp) {
    const s = hp.scale;
    ctx.fillStyle = '#b5563c'; ctx.fillRect(hp.x - 42 * s, hp.y - 30 * s, 84 * s, 30 * s);
    ctx.fillStyle = '#7e3a28'; ctx.beginPath();
    ctx.moveTo(hp.x - 48 * s, hp.y - 30 * s); ctx.lineTo(hp.x, hp.y - 52 * s); ctx.lineTo(hp.x + 48 * s, hp.y - 30 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f7e8c8'; ctx.fillRect(hp.x - 26 * s, hp.y - 24 * s, 52 * s, 24 * s);
  }
}

function drawBoatsAndLighthouse(ctx, project, t) {
  for (const boat of BOATS) {
    const p = project(boat.x, 2, boat.z); if (!p || p.fwd > 4200) continue;
    const s = clamp(p.scale, 0.06, 1.4);
    ctx.fillStyle = '#6b4632';
    ctx.beginPath(); ctx.moveTo(p.x - 34 * s, p.y); ctx.lineTo(p.x + 34 * s, p.y);
    ctx.lineTo(p.x + 22 * s, p.y + 11 * s); ctx.lineTo(p.x - 22 * s, p.y + 11 * s); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#4a3222'; ctx.lineWidth = Math.max(1, 2.4 * s);
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - 52 * s); ctx.stroke();
    ctx.fillStyle = 'rgba(255,248,230,0.95)';
    ctx.beginPath(); ctx.moveTo(p.x + 3 * s, p.y - 50 * s); ctx.lineTo(p.x + 3 * s, p.y - 4 * s);
    ctx.lineTo(p.x + 30 * s, p.y - 4 * s); ctx.closePath(); ctx.fill();
  }
  const lp = project(LIGHTHOUSE.x, terrainHeight(LIGHTHOUSE.x, LIGHTHOUSE.z), LIGHTHOUSE.z);
  if (lp && lp.fwd < 5200) {
    const s = clamp(lp.scale, 0.05, 1.6), topY = lp.y - 96 * s;
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#f2ead8' : '#c94f42';
      const wdt = (17 - i * 1.6) * s;
      ctx.fillRect(lp.x - wdt, lp.y - (i + 1) * 18 * s, wdt * 2, 18 * s);
    }
    ctx.fillStyle = '#2c3e50'; ctx.fillRect(lp.x - 10 * s, topY - 14 * s, 20 * s, 14 * s);
    const beam = 0.5 + 0.5 * Math.sin(t * 0.9);
    const grad = ctx.createLinearGradient(lp.x, topY, lp.x + 260 * s, topY - 30 * s);
    grad.addColorStop(0, `rgba(255,240,180,${0.5 * beam})`); grad.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.moveTo(lp.x, topY - 6 * s); ctx.lineTo(lp.x + 280 * s, topY - 44 * s);
    ctx.lineTo(lp.x + 280 * s, topY + 16 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff2b0'; ctx.beginPath(); ctx.arc(lp.x, topY - 7 * s, 5 * s, 0, 7); ctx.fill();
  }
}

function drawScenery(ctx, f, project) {
  const items = sceneryNear(f.x, f.z, 2600)
    .map(it => ({ ...it, p: project(it.x, it.h, it.z) }))
    .filter(it => it.p && it.p.fwd > 60 && it.p.fwd < 3600)
    .sort((a, b) => b.p.fwd - a.p.fwd);
  for (const it of items) {
    const s = clamp(it.p.scale * it.s, 0.04, 2.2), { x, y } = it.p;
    if (it.kind === 'tree') {
      ctx.fillStyle = '#5d4230'; ctx.fillRect(x - 1.6 * s, y - 12 * s, 3.2 * s, 12 * s);
      ctx.fillStyle = '#2e6b45';
      for (let i = 0; i < 3; i++) {
        const wdt = (20 - i * 5) * s, ty = y - (10 + i * 15) * s;
        ctx.beginPath(); ctx.moveTo(x - wdt, ty); ctx.lineTo(x + wdt, ty); ctx.lineTo(x, ty - 24 * s);
        ctx.closePath(); ctx.fill();
      }
    } else if (it.kind === 'house') {
      ctx.fillStyle = '#f3e5c8'; ctx.fillRect(x - 18 * s, y - 18 * s, 36 * s, 18 * s);
      ctx.fillStyle = '#a34a38'; ctx.beginPath();
      ctx.moveTo(x - 22 * s, y - 18 * s); ctx.lineTo(x, y - 34 * s); ctx.lineTo(x + 22 * s, y - 18 * s);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd98a'; ctx.fillRect(x - 4 * s, y - 12 * s, 8 * s, 8 * s);
    } else {
      ctx.strokeStyle = '#4a3826'; ctx.lineWidth = Math.max(1, 2 * s);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 26 * s); ctx.stroke();
      const glow = ctx.createRadialGradient(x, y - 30 * s, 1, x, y - 30 * s, 16 * s);
      glow.addColorStop(0, 'rgba(255,196,96,0.95)'); glow.addColorStop(1, 'rgba(255,196,96,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y - 30 * s, 16 * s, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffb84d'; ctx.beginPath(); ctx.arc(x, y - 30 * s, 5 * s, 0, 7); ctx.fill();
    }
  }
}

function drawGates(ctx, f, project, t) {
  GATES.forEach((g, i) => {
    if (i < f.gate) return; // lit gates fade from the sky
    const p = project(g.x, g.y, g.z);
    if (!p || p.fwd > 6500) return;
    const r = Math.max(9, g.r * p.scale);
    const next = i === f.gate, done = i < f.gate;
    const pulse = next ? 1 + Math.sin(t * 4) * 0.045 : 1;
    ctx.save();
    ctx.shadowColor = next ? '#ffb84d' : '#2ec4b6'; ctx.shadowBlur = next ? 26 : 10;
    ctx.strokeStyle = done ? 'rgba(120,230,150,0.85)' : next ? '#ffb84d' : 'rgba(46,196,182,0.75)';
    ctx.lineWidth = clamp(r * 0.09, 2.5, 13);
    ctx.beginPath(); ctx.arc(p.x, p.y, r * pulse, 0, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,244,220,0.9)'; ctx.lineWidth = clamp(r * 0.03, 1, 4);
    ctx.beginPath(); ctx.arc(p.x, p.y, r * pulse * 0.92, 0, 7); ctx.stroke();
    ctx.restore();
    // Lanterns strung around the ring.
    for (let k = 0; k < 12; k++) {
      const a = k / 12 * Math.PI * 2 + t * (next ? 0.5 : 0.12);
      const lx = p.x + Math.cos(a) * r * pulse, ly = p.y + Math.sin(a) * r * pulse;
      ctx.fillStyle = done ? '#8fe6a0' : '#ffd98a';
      ctx.beginPath(); ctx.arc(lx, ly, clamp(r * 0.055, 1.6, 6), 0, 7); ctx.fill();
    }
    if (next) {
      ctx.fillStyle = 'rgba(16,35,59,0.72)';
      const label = `${g.name} · ${Math.round(p.fwd)} m`;
      ctx.font = '600 17px Georgia, serif';
      const wdt = ctx.measureText(label).width + 22;
      roundRect(ctx, p.x - wdt / 2, p.y - r - 44, wdt, 28, 8); ctx.fill();
      ctx.fillStyle = '#fff4dc'; ctx.textAlign = 'center';
      ctx.fillText(label, p.x, p.y - r - 25);
    }
  });
}

function drawClouds(ctx, f, project) {
  const clouds = CLOUDS.map(c => ({ ...c, p: project(c.x, c.y, c.z) }))
    .filter(c => c.p && c.p.fwd < 8000).sort((a, b) => b.p.fwd - a.p.fwd);
  for (const c of clouds) {
    const s = c.s * c.p.scale;
    ctx.fillStyle = 'rgba(255,250,240,0.88)';
    for (const [ox, oy, r] of [[0, 0, 0.5], [-0.45, 0.08, 0.36], [0.45, 0.08, 0.38], [0.1, -0.18, 0.34]]) {
      ctx.beginPath(); ctx.ellipse(c.p.x + ox * s, c.p.y + oy * s, r * s, r * s * 0.42, 0, 0, 7); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,205,160,0.35)';
    ctx.beginPath(); ctx.ellipse(c.p.x, c.p.y + s * 0.16, s * 0.52, s * 0.16, 0, 0, 7); ctx.fill();
  }
}

function drawParcels(ctx, project, parcels) {
  for (const parcel of parcels) {
    const p = project(parcel.x, parcel.y, parcel.z); if (!p) continue;
    const s = clamp(p.scale, 0.1, 1.6);
    ctx.fillStyle = '#c98d4e'; ctx.fillRect(p.x - 9 * s, p.y - 7 * s, 18 * s, 14 * s);
    ctx.strokeStyle = '#7c5527'; ctx.lineWidth = Math.max(1, 2 * s);
    ctx.strokeRect(p.x - 9 * s, p.y - 7 * s, 18 * s, 14 * s);
    ctx.beginPath(); ctx.moveTo(p.x, p.y - 7 * s); ctx.lineTo(p.x - 16 * s, p.y - 26 * s);
    ctx.moveTo(p.x, p.y - 7 * s); ctx.lineTo(p.x + 16 * s, p.y - 26 * s); ctx.stroke();
    ctx.fillStyle = '#ff7a59';
    ctx.beginPath(); ctx.arc(p.x, p.y - 26 * s, 17 * s, Math.PI, 0); ctx.closePath(); ctx.fill();
  }
}

export function drawAircraft(ctx, f, t) {
  const bob = Math.sin(t * 2.2) * 4;
  ctx.save();
  ctx.translate(W / 2, H * 0.68 + bob + f.pitch * 46);
  ctx.rotate(f.bank * 0.82);
  const s = 0.88;
  ctx.scale(s, s);
  // Propeller blur + spinner (nose points away, seen from behind-above).
  ctx.fillStyle = 'rgba(240,240,235,0.20)';
  ctx.beginPath(); ctx.ellipse(0, -118, 86, 13, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(60,50,40,0.55)'; ctx.lineWidth = 5;
  const propA = t * 46;
  ctx.beginPath();
  ctx.moveTo(Math.cos(propA) * 84, -118 + Math.sin(propA) * 11);
  ctx.lineTo(-Math.cos(propA) * 84, -118 - Math.sin(propA) * 11); ctx.stroke();
  // Main wing with coral tips and roundels.
  const wing = ctx.createLinearGradient(-270, 0, 270, 0);
  wing.addColorStop(0, '#e4572e'); wing.addColorStop(0.16, '#f6ead2');
  wing.addColorStop(0.5, '#fdf6e3'); wing.addColorStop(0.84, '#f6ead2'); wing.addColorStop(1, '#e4572e');
  ctx.fillStyle = wing;
  ctx.beginPath();
  ctx.moveTo(-272, 26); ctx.quadraticCurveTo(-150, -16, -34, -22);
  ctx.lineTo(34, -22); ctx.quadraticCurveTo(150, -16, 272, 26);
  ctx.quadraticCurveTo(150, 44, 34, 36); ctx.lineTo(-34, 36);
  ctx.quadraticCurveTo(-150, 44, -272, 26); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,60,40,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  for (const sx of [-196, 196]) {
    ctx.fillStyle = '#2ec4b6'; ctx.beginPath(); ctx.arc(sx, 12, 21, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffb84d'; ctx.beginPath(); ctx.arc(sx, 12, 11, 0, 7); ctx.fill();
  }
  // Fuselage tapering to the tail.
  const body = ctx.createLinearGradient(-40, 0, 40, 0);
  body.addColorStop(0, '#d9c9a8'); body.addColorStop(0.5, '#fdf6e3'); body.addColorStop(1, '#cbb894');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-30, -116); ctx.quadraticCurveTo(-40, -30, -26, 60);
  ctx.quadraticCurveTo(-16, 128, -7, 158); ctx.lineTo(7, 158);
  ctx.quadraticCurveTo(16, 128, 26, 60); ctx.quadraticCurveTo(40, -30, 30, -116);
  ctx.quadraticCurveTo(0, -132, -30, -116); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,60,40,0.55)'; ctx.stroke();
  // Coral cheatline + tail feathers.
  ctx.fillStyle = '#e4572e';
  ctx.beginPath(); ctx.moveTo(-31, -64); ctx.lineTo(31, -64); ctx.lineTo(27, -38); ctx.lineTo(-27, -38);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e4572e';
  ctx.beginPath(); ctx.moveTo(-96, 142); ctx.quadraticCurveTo(0, 118, 96, 142);
  ctx.quadraticCurveTo(0, 162, -96, 142); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-6, 104); ctx.lineTo(0, 58); ctx.lineTo(10, 104); ctx.lineTo(8, 150);
  ctx.lineTo(-8, 150); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2ec4b6'; ctx.beginPath(); ctx.arc(0, 108, 9, 0, 7); ctx.fill();
  // Canopy glass with sky reflection.
  const glass = ctx.createLinearGradient(0, -96, 0, -18);
  glass.addColorStop(0, '#bfe6f2'); glass.addColorStop(0.6, '#4d84a6'); glass.addColorStop(1, '#2c5878');
  ctx.fillStyle = glass;
  ctx.beginPath(); ctx.ellipse(0, -52, 24, 46, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.ellipse(-9, -72, 7, 22, 0.35, 0, 7); ctx.fill();
  // Lantern cargo glowing under the belly + landing gear.
  const lamp = ctx.createRadialGradient(0, 78, 2, 0, 78, 44);
  lamp.addColorStop(0, 'rgba(255,205,110,0.95)'); lamp.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = lamp; ctx.beginPath(); ctx.arc(0, 78, 44, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffb84d'; ctx.beginPath(); ctx.arc(0, 78, 13, 0, 7); ctx.fill();
  ctx.strokeStyle = '#8a5a20'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 78, 13, 0, 7); ctx.stroke();
  ctx.fillStyle = '#333';
  for (const sx of [-52, 52]) { ctx.beginPath(); ctx.ellipse(sx, 52, 13, 19, 0, 0, 7); ctx.fill(); }
  ctx.restore();
}

function drawCockpit(ctx, f, t) {
  // Nose + coaming, then the instrument panel (gauges drawn in HUD layer).
  const nose = ctx.createLinearGradient(W / 2 - 130, 0, W / 2 + 130, 0);
  nose.addColorStop(0, '#c74a2a'); nose.addColorStop(0.5, '#f0784a'); nose.addColorStop(1, '#c74a2a');
  ctx.fillStyle = nose;
  ctx.beginPath(); ctx.moveTo(W / 2 - 132, H); ctx.quadraticCurveTo(W / 2 - 52, H * 0.68, W / 2, H * 0.665);
  ctx.quadraticCurveTo(W / 2 + 52, H * 0.68, W / 2 + 132, H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(253,246,227,0.85)';
  ctx.beginPath(); ctx.moveTo(W / 2 - 16, H); ctx.quadraticCurveTo(W / 2 - 6, H * 0.72, W / 2, H * 0.68);
  ctx.quadraticCurveTo(W / 2 + 6, H * 0.72, W / 2 + 16, H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(240,240,235,0.18)';
  ctx.beginPath(); ctx.ellipse(W / 2, H * 0.648, 150, 20, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#22344a';
  ctx.beginPath(); ctx.moveTo(90, H); ctx.quadraticCurveTo(W / 2, H * 0.70, W - 90, H); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#0f1e30'; ctx.lineWidth = 10; ctx.stroke();
  ctx.fillStyle = '#ffb84d'; ctx.font = '600 15px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('LANTERN COURIER · No. 7', W / 2, H - 18);
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
