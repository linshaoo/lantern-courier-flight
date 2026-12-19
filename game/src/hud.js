// Instruments and screens: compass, tapes, gauges, minimap, title and results.
import { GATES, H, ISLANDS, PALETTE, W } from './config.js';
import { altitudeAgl, clamp, headingDeg } from './flight.js';
import { roundRect } from './render.js';

const CARDINALS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export function drawHud(ctx, f, project) {
  drawCompass(ctx, f);
  drawTape(ctx, 86, 'SPD', Math.round(f.speed * 1.94), 'kt', f.speed < 42 ? '#ff7a59' : PALETTE.paper);
  drawTape(ctx, W - 86, 'ALT', Math.round(f.y * 3.28), 'ft', PALETTE.paper);
  drawMission(ctx, f);
  drawMinimap(ctx, f);
  drawGauges(ctx, f);
  drawObjectiveArrow(ctx, f, project);
  if (f.messageT > 0 && f.message) banner(ctx, f.message, f.stall ? '#ff7a59' : PALETTE.amber);
  if (f.stall && f.phase === 'flying') banner(ctx, '⚠ STALL — nose down, add throttle', '#ff5a4d', 150);
  ctx.fillStyle = 'rgba(255,244,220,0.82)'; ctx.font = '15px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('W/S pitch · A/D bank · Shift/Ctrl throttle · mouse steers · wheel trims · Space drop parcel · C camera · P pause', W / 2, H - 14);
}

function panel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.fillStyle = `rgba(13,30,50,${alpha})`; roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,150,0.45)'; ctx.lineWidth = 1.4; ctx.stroke();
}

function drawCompass(ctx, f) {
  const deg = headingDeg(f), cx = W / 2;
  panel(ctx, cx - 230, 16, 460, 46);
  ctx.save(); ctx.beginPath(); ctx.rect(cx - 222, 20, 444, 38); ctx.clip();
  ctx.textAlign = 'center';
  for (let d = -70; d <= 70; d += 5) {
    const heading = ((Math.round(deg / 5) * 5 + d) % 360 + 360) % 360;
    const x = cx + (heading - deg + (heading - deg > 180 ? -360 : heading - deg < -180 ? 360 : 0)) * 3.1;
    const major = heading % 45 === 0;
    ctx.strokeStyle = 'rgba(255,244,220,0.8)'; ctx.lineWidth = major ? 2.4 : 1.2;
    ctx.beginPath(); ctx.moveTo(x, 48); ctx.lineTo(x, major ? 34 : 41); ctx.stroke();
    if (major) {
      ctx.fillStyle = heading === 0 ? PALETTE.amber : PALETTE.paper;
      ctx.font = '700 17px Georgia, serif';
      ctx.fillText(CARDINALS[heading / 45], x, 32);
    }
  }
  ctx.restore();
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath(); ctx.moveTo(cx - 8, 16); ctx.lineTo(cx + 8, 16); ctx.lineTo(cx, 28); ctx.closePath(); ctx.fill();
  ctx.font = '700 19px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(`${String(Math.round(deg)).padStart(3, '0')}°`, cx, 82);
}

function drawTape(ctx, x, label, value, unit, color) {
  panel(ctx, x - 52, 196, 104, 300);
  ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,244,220,0.75)';
  ctx.font = '700 14px Georgia, serif'; ctx.fillText(label, x, 222);
  ctx.strokeStyle = 'rgba(255,244,220,0.5)'; ctx.lineWidth = 1.2;
  const step = label === 'ALT' ? 200 : 20;
  for (let i = -5; i <= 5; i++) {
    const v = Math.round(value / step) * step + i * step;
    const y = 346 - (v - value) / step * 26;
    if (y < 236 || y > 462) continue;
    ctx.beginPath(); ctx.moveTo(x - 34, y); ctx.lineTo(x - 18, y); ctx.stroke();
    ctx.fillStyle = 'rgba(255,244,220,0.85)'; ctx.font = '13px Georgia, serif';
    ctx.fillText(String(Math.max(0, v)), x + 12, y + 4);
  }
  ctx.fillStyle = 'rgba(255,184,77,0.92)'; roundRect(ctx, x - 44, 322, 88, 48, 8); ctx.fill();
  ctx.fillStyle = PALETTE.ink; ctx.font = '800 27px Georgia, serif';
  ctx.fillText(String(value), x, 350);
  ctx.font = '700 13px Georgia, serif'; ctx.fillText(unit, x, 366);
  if (label === 'ALT') {
    ctx.fillStyle = color; ctx.font = '14px Georgia, serif';
    ctx.fillText(`AGL ${Math.max(0, Math.round(altitudeAglCache))} m`, x, 486);
  }
}
let altitudeAglCache = 0;
export function setAgl(v) { altitudeAglCache = v; }

function drawMission(ctx, f) {
  panel(ctx, 22, 16, 300, 148);
  ctx.textAlign = 'left'; ctx.fillStyle = PALETTE.amber;
  ctx.font = '800 19px Georgia, serif'; ctx.fillText('✦ LANTERN COURIER', 40, 46);
  ctx.fillStyle = PALETTE.paper; ctx.font = '16px Georgia, serif';
  const goal = f.gate < GATES.length ? `Gate ${f.gate + 1}/${GATES.length} — ${GATES[f.gate].name}` : 'Land on the home runway (heading N)';
  ctx.fillText(goal, 40, 76);
  // Gate pips.
  GATES.forEach((g, i) => {
    ctx.fillStyle = i < f.gate ? '#8fe6a0' : i === f.gate ? PALETTE.amber : 'rgba(255,244,220,0.3)';
    ctx.beginPath(); ctx.arc(52 + i * 34, 102, 10, 0, 7); ctx.fill();
    ctx.fillStyle = PALETTE.ink; ctx.font = '700 12px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(i < f.gate ? '✓' : String(i + 1), 52 + i * 34, 106); ctx.textAlign = 'left';
  });
  ctx.fillStyle = PALETTE.paper; ctx.font = '16px Georgia, serif';
  ctx.fillText(`Score ${f.score}   ·   ${Math.floor(f.time / 60)}:${String(Math.floor(f.time % 60)).padStart(2, '0')}`, 40, 140);
}

function drawMinimap(ctx, f) {
  const x = W - 196, y = 16, size = 174, scale = size / 5600;
  panel(ctx, x - 8, y - 8, size + 16, size + 16, 0.55);
  ctx.fillStyle = '#1d5f86'; roundRect(ctx, x, y, size, size, 9); ctx.fill();
  const px = (wx) => x + size / 2 + wx * scale, py = (wz) => y + size / 2 - wz * scale;
  for (const isle of ISLANDS) {
    ctx.fillStyle = isle.h > 200 ? '#7d9b6a' : '#9db87e';
    ctx.beginPath(); ctx.ellipse(px(isle.x), py(isle.z), isle.r * scale * 0.82, isle.r * scale * 0.82, 0, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = '#f4f1e4'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(px(0), py(-450)); ctx.lineTo(px(0), py(450)); ctx.stroke();
  GATES.forEach((g, i) => {
    ctx.fillStyle = i < f.gate ? '#8fe6a0' : i === f.gate ? PALETTE.amber : 'rgba(255,255,255,0.65)';
    ctx.beginPath(); ctx.arc(px(g.x), py(g.z), i === f.gate ? 6 : 4, 0, 7); ctx.fill();
  });
  // Aircraft arrow.
  ctx.save(); ctx.translate(px(f.x), py(f.z)); ctx.rotate(f.heading);
  ctx.fillStyle = '#fff'; ctx.strokeStyle = PALETTE.coral; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7);
  ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  ctx.fillStyle = 'rgba(255,244,220,0.9)'; ctx.font = '700 12px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('DAWN ARCHIPELAGO', x + size / 2, y + size + 2);
}

function gauge(ctx, x, y, r, frac, label, color, text) {
  ctx.fillStyle = 'rgba(10,24,40,0.78)'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,150,0.6)'; ctx.lineWidth = 2; ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + i / 10 * Math.PI * 1.5;
    ctx.strokeStyle = 'rgba(255,244,220,0.75)'; ctx.lineWidth = i % 5 ? 1.2 : 2.4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - 9), y + Math.sin(a) * (r - 9));
    ctx.lineTo(x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3)); ctx.stroke();
  }
  const a = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = color; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * (r - 13), y + Math.sin(a) * (r - 13)); ctx.stroke();
  ctx.fillStyle = PALETTE.paper; ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill();
  ctx.font = '700 12px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(label, x, y + r - 12);
  ctx.font = '700 14px Georgia, serif'; ctx.fillText(text, x, y + 24);
}

function drawGauges(ctx, f) {
  // Artificial horizon.
  const hx = 128, hy = H - 128, r = 66;
  ctx.save(); ctx.beginPath(); ctx.arc(hx, hy, r, 0, 7); ctx.clip();
  ctx.translate(hx, hy); ctx.rotate(-f.bank); ctx.translate(0, f.pitch * 90);
  ctx.fillStyle = '#5ea9d6'; ctx.fillRect(-r - 20, -r - 60, (r + 20) * 2, r + 60);
  ctx.fillStyle = '#8a6b42'; ctx.fillRect(-r - 20, 0, (r + 20) * 2, r + 60);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,214,150,0.8)'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(hx, hy, r, 0, 7); ctx.stroke();
  ctx.strokeStyle = PALETTE.amber; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(hx - 34, hy); ctx.lineTo(hx - 12, hy); ctx.lineTo(hx, hy + 8);
  ctx.lineTo(hx + 12, hy); ctx.lineTo(hx + 34, hy); ctx.stroke();
  ctx.fillStyle = PALETTE.paper; ctx.font = '700 12px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('ATTITUDE', hx, hy + r - 10);

  gauge(ctx, 252, H - 128, 58, f.throttle, 'THROTTLE', PALETTE.amber, `${Math.round(f.throttle * 100)}%`);
  gauge(ctx, W - 252, H - 128, 58, f.fuel / 210, 'FUEL', f.fuel < 35 ? '#ff7a59' : PALETTE.teal,
        `${Math.ceil(f.fuel)}s`);
  gauge(ctx, W - 128, H - 128, 58, f.hull / 100, 'HULL', f.hull < 40 ? '#ff7a59' : '#8fe6a0', `${Math.round(f.hull)}%`);
  // Vertical speed readout.
  panel(ctx, W / 2 - 92, H - 74, 184, 40);
  ctx.fillStyle = PALETTE.paper; ctx.font = '700 17px Georgia, serif'; ctx.textAlign = 'center';
  const vs = Math.round(f.vy * 3.28 * 60 / 100) * 100;
  ctx.fillText(`V/S ${vs >= 0 ? '+' : ''}${vs} ft/min`, W / 2, H - 48);
}

function drawObjectiveArrow(ctx, f, project) {
  const target = f.gate < GATES.length ? GATES[f.gate] : { x: 0, y: 40, z: 0 };
  const p = project(target.x, target.y, target.z);
  const dist = Math.round(Math.hypot(f.x - target.x, f.z - target.z));
  if (p && p.x > 70 && p.x < W - 70 && p.y > 90 && p.y < H - 90) return; // ring itself is visible
  const bearing = Math.atan2(target.x - f.x, target.z - f.z) - f.heading;
  const ax = W / 2 + Math.sin(bearing) * 330, ay = 300 - Math.cos(bearing) * 120;
  ctx.save(); ctx.translate(ax, ay); ctx.rotate(bearing);
  ctx.fillStyle = PALETTE.amber; ctx.shadowColor = '#ffb84d'; ctx.shadowBlur = 14;
  ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(17, 14); ctx.lineTo(0, 5); ctx.lineTo(-17, 14);
  ctx.closePath(); ctx.fill(); ctx.restore();
  ctx.fillStyle = PALETTE.paper; ctx.font = '700 15px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(`${dist} m`, ax, ay + 38);
}

function banner(ctx, text, color, y = 108) {
  ctx.font = '700 21px Georgia, serif';
  const wdt = ctx.measureText(text).width + 44;
  ctx.fillStyle = 'rgba(13,30,50,0.78)'; roundRect(ctx, W / 2 - wdt / 2, y, wdt, 42, 12); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.fillStyle = '#fff4dc'; ctx.textAlign = 'center'; ctx.fillText(text, W / 2, y + 28);
}

export function drawTitle(ctx, f, t) {
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, 'rgba(10,26,46,0.30)'); grad.addColorStop(0.55, 'rgba(10,26,46,0.08)');
  grad.addColorStop(1, 'rgba(10,26,46,0.55)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,184,77,0.95)'; ctx.font = '700 21px Georgia, serif';
  ctx.fillText('✦  D A W N   A R C H I P E L A G O  ✦', W / 2, 92);
  ctx.fillStyle = '#fff8e8'; ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 18;
  ctx.font = '900 92px Georgia, serif'; ctx.fillText('Lantern Courier', W / 2, 178);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.paper; ctx.font = 'italic 24px Georgia, serif';
  ctx.fillText('Light five harbour gates before the fuel runs dry — then bring her home.', W / 2, 222);
  panel(ctx, W / 2 - 360, 470, 720, 158, 0.72);
  ctx.fillStyle = PALETTE.paper; ctx.font = '19px Georgia, serif';
  ctx.fillText('W / S or ↑ ↓ — pitch        A / D or ← → — bank & turn', W / 2, 512);
  ctx.fillText('Shift / Ctrl — throttle        Mouse steers · wheel trims throttle', W / 2, 544);
  ctx.fillText('Space — drop the parcel        C — chase / cockpit camera', W / 2, 576);
  const pulse = 0.75 + Math.sin(t * 3.4) * 0.25;
  ctx.fillStyle = `rgba(255,184,77,${pulse})`; ctx.font = '800 27px Georgia, serif';
  ctx.fillText('Press ENTER or click to take off', W / 2, 668);
}

export function drawEnd(ctx, f) {
  ctx.fillStyle = 'rgba(8,20,36,0.58)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 330, 190, 660, 320, 0.88);
  ctx.textAlign = 'center';
  ctx.fillStyle = f.landed ? '#8fe6a0' : '#ff9a7a'; ctx.font = '900 54px Georgia, serif';
  ctx.fillText(f.landed ? '✦ Sortie Complete ✦' : 'Courier Down', W / 2, 272);
  ctx.fillStyle = PALETTE.paper; ctx.font = 'italic 21px Georgia, serif';
  ctx.fillText(f.landed ? 'Every gate lit, parcel delivered, wheels on the home strip.'
                        : f.message || 'The archipelago keeps its lanterns tonight.', W / 2, 316);
  ctx.font = '21px Georgia, serif';
  ctx.fillText(`Gates lit  ${f.gate} / ${GATES.length}        Time  ${Math.floor(f.time / 60)}:${String(Math.floor(f.time % 60)).padStart(2, '0')}`, W / 2, 366);
  ctx.fillText(`Fuel left  ${Math.ceil(f.fuel)}s        Hull  ${Math.round(f.hull)}%`, W / 2, 402);
  ctx.fillStyle = PALETTE.amber; ctx.font = '800 34px Georgia, serif';
  ctx.fillText(`Score  ${f.score}`, W / 2, 456);
  ctx.fillStyle = PALETTE.paper; ctx.font = '700 20px Georgia, serif';
  ctx.fillText('Press R or ENTER to fly again', W / 2, 492);
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8,20,36,0.55)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff8e8'; ctx.font = '900 58px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('Paused', W / 2, H / 2 - 10);
  ctx.font = '21px Georgia, serif'; ctx.fillText('Press P to resume · R to restart', W / 2, H / 2 + 36);
}
export { altitudeAgl };
