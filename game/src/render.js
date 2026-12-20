// Chase view over the dawn pond: the dragonfly in frame, lotus rings ahead,
// lit instruments below and altitude / speed / heading on the HUD.
import { VIEW, PALETTE, FLIGHT, FLOWER_NAMES, clamp, lerp, altitudeBand, headingDegrees, formatClock } from "./config.js";
import { nextFlower, patrolSummary } from "./world.js";

const W = VIEW.width, H = VIEW.height, HORIZON = VIEW.horizon;

function project(state, x, z, altitude) {
  const dz = z - state.z;
  const camX = state.x * 0.58;
  const camAlt = state.altitude + 30;
  const depth = dz + 115;
  return {
    dz,
    x: W / 2 + (x - camX) * 980 / depth,
    y: HORIZON + (camAlt - altitude + 16) * 640 / depth,
    scale: 980 / depth,
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSky(ctx, state) {
  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON + 90);
  sky.addColorStop(0, PALETTE.dawnTop);
  sky.addColorStop(0.55, PALETTE.dawnMid);
  sky.addColorStop(1, PALETTE.dawnGlow);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, HORIZON + 90);
  const sunX = W * 0.72 - state.x * 2.2, sunY = 128;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  glow.addColorStop(0, "rgba(255,244,190,0.95)");
  glow.addColorStop(0.25, "rgba(255,232,150,0.45)");
  glow.addColorStop(1, "rgba(255,232,150,0)");
  ctx.fillStyle = glow; ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = "#fff7cf";
  ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, 6.29); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 263 + 90 - state.z * 0.06 - state.x * 4) % (W + 260) + W + 260) % (W + 260) - 130;
    const cy = 52 + (i % 3) * 44;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 74, 17, 0, 0, 6.29);
    ctx.ellipse(cx + 44, cy + 5, 52, 13, 0, 0, 6.29);
    ctx.fill();
  }
  // Distant reed hills on both banks.
  for (const side of [-1, 1]) {
    ctx.fillStyle = side < 0 ? "#12805f" : "#0d6e52";
    ctx.beginPath();
    ctx.moveTo(side < 0 ? 0 : W, HORIZON + 26);
    for (let i = 0; i <= 8; i++) {
      const px = side < 0 ? i * 46 : W - i * 46;
      const py = HORIZON + 18 - Math.sin(i * 1.35 + (side < 0 ? 0 : 2)) * 34 - i * 3;
      ctx.lineTo(px, py);
    }
    ctx.lineTo(side < 0 ? 380 : W - 380, HORIZON + 40);
    ctx.closePath(); ctx.fill();
  }
}

function drawWater(ctx, state) {
  const water = ctx.createLinearGradient(0, HORIZON, 0, H);
  water.addColorStop(0, PALETTE.waterFar);
  water.addColorStop(0.35, PALETTE.waterNear);
  water.addColorStop(1, PALETTE.deepWater);
  ctx.fillStyle = water; ctx.fillRect(0, HORIZON, W, H - HORIZON);
  // Sun glitter path and moving ripple bands give the speed away.
  ctx.fillStyle = "rgba(255,244,180,0.20)";
  ctx.beginPath();
  ctx.moveTo(W * 0.66 - state.x * 2, HORIZON + 6);
  ctx.lineTo(W * 0.79 - state.x * 2, HORIZON + 6);
  ctx.lineTo(W * 0.92 - state.x * 5, H);
  ctx.lineTo(W * 0.52 - state.x * 5, H);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(210,255,240,0.28)"; ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const dz = ((i * 97 - state.z * 1.0) % 1500 + 1500) % 1500;
    const p = project(state, Math.sin(i * 12.9) * 62, state.z + dz, 0);
    const wdt = 26 * p.scale;
    ctx.beginPath();
    ctx.moveTo(p.x - wdt, p.y);
    ctx.quadraticCurveTo(p.x, p.y - 3 * p.scale, p.x + wdt, p.y);
    ctx.stroke();
  }
  // Course edge buoys: the patrol lane over the pond.
  for (let i = 0; i < 14; i++) {
    const z = Math.floor(state.z / 220) * 220 + i * 220;
    for (const side of [-1, 1]) {
      const p = project(state, side * 48, z, 0);
      if (p.dz < -10 || p.dz > 1600) continue;
      ctx.fillStyle = i % 2 ? "#ffdf6b" : "#ff8fb8";
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 5 * p.scale, 3.4 * p.scale, 0, 0, 6.29); ctx.fill();
    }
  }
  for (const ripple of state.ripples) {
    const p = project(state, ripple.x, ripple.z, 0);
    ctx.strokeStyle = "rgba(230,255,248," + (0.55 * (1 - ripple.age / 1.4)).toFixed(3) + ")";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, (14 + ripple.age * 46) * p.scale * 0.55, (5 + ripple.age * 15) * p.scale * 0.55, 0, 0, 6.29);
    ctx.stroke();
  }
}

function drawPad(ctx, state, pad) {
  const p = project(state, pad.x, pad.z, 0);
  if (p.dz < -30 || p.dz > 1700) return;
  const r = Math.min(pad.radius * p.scale * 1.35, 150);
  if (r < 2) return;
  ctx.fillStyle = pad.tone > 0.5 ? PALETTE.pad : PALETTE.padDark;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.ellipse(p.x, p.y, r, r * 0.34, 0, pad.notch + 0.35, pad.notch + 5.93);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(220,255,235,0.35)"; ctx.lineWidth = Math.max(1, r * 0.03);
  ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 0.72, r * 0.24, 0, pad.notch + 0.4, pad.notch + 5.9); ctx.stroke();
}

function drawReed(ctx, state, reed) {
  const p = project(state, reed.x, reed.z, 0);
  if (p.dz < -20 || p.dz > 1500) return;
  const sway = Math.sin(state.time * 1.6 + reed.phase) * 0.05 + state.wind * 0.006;
  const hgt = Math.min(reed.height * p.scale * 1.15, 230);
  ctx.strokeStyle = PALETTE.reed; ctx.lineWidth = Math.max(1.4, 2.6 * p.scale);
  for (let blade = -1; blade <= 1; blade++) {
    ctx.beginPath();
    ctx.moveTo(p.x + blade * 4 * p.scale, p.y);
    ctx.quadraticCurveTo(p.x + blade * 7 * p.scale, p.y - hgt * 0.6,
      p.x + (blade * 10 + (reed.lean + sway) * 60) * p.scale, p.y - hgt);
    ctx.stroke();
  }
  ctx.fillStyle = "#7a4a21";
  ctx.beginPath();
  ctx.ellipse(p.x + (reed.lean + sway) * 60 * p.scale, p.y - hgt, 3.2 * p.scale, 8 * p.scale, reed.lean, 0, 6.29);
  ctx.fill();
}

function drawLotus(ctx, x, y, size, open) {
  for (let layer = 0; layer < 2; layer++) {
    const petals = layer === 0 ? 7 : 5;
    for (let i = 0; i < petals; i++) {
      const angle = (i / petals) * Math.PI - Math.PI / 2 + (layer ? 0.32 : 0);
      const px = x + Math.cos(angle) * size * (0.55 + layer * -0.14);
      const py = y + Math.sin(angle) * size * 0.34 - size * 0.18;
      ctx.fillStyle = layer ? "#ffb3d1" : PALETTE.lotus;
      ctx.beginPath();
      ctx.ellipse(px, py, size * (0.34 - layer * 0.07), size * (0.55 - layer * 0.1) * open,
        angle + Math.PI / 2, 0, 6.29);
      ctx.fill();
    }
  }
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath(); ctx.ellipse(x, y - size * 0.16, size * 0.24, size * 0.18, 0, 0, 6.29); ctx.fill();
}

function drawFlowerRing(ctx, state, flower, isNext) {
  const p = project(state, flower.x, flower.z, flower.altitude);
  if (p.dz < -40 || p.dz > 1900) return;
  const base = project(state, flower.x, flower.z, 0);
  const ringR = flower.radius * 2150 / (p.dz + 115);
  // Stem of light from the lotus on the water up to the target ring.
  ctx.strokeStyle = flower.done ? "rgba(160,255,205,0.5)" : "rgba(255,190,220,0.55)";
  ctx.lineWidth = Math.max(1.5, 3 * p.scale);
  ctx.setLineDash([8, 9]);
  ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(p.x, p.y); ctx.stroke();
  ctx.setLineDash([]);
  drawLotus(ctx, base.x, base.y, clamp(30 * base.scale, 6, 64), flower.done ? 1 : 0.72);
  const pulse = isNext ? 1 + Math.sin(state.time * 4.2) * 0.05 : 1;
  ctx.strokeStyle = flower.done ? "#8dffc7" : isNext ? "#ffd75e" : "rgba(255,170,210,0.85)";
  ctx.lineWidth = clamp(6 * p.scale, 2, 9);
  ctx.shadowColor = isNext ? "rgba(255,205,80,0.9)" : "transparent";
  ctx.shadowBlur = isNext ? 22 : 0;
  ctx.beginPath(); ctx.ellipse(p.x, p.y, ringR * pulse, ringR * 0.82 * pulse, 0, 0, 6.29); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(255,255,255,0.75)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(p.x, p.y, ringR * 0.86, ringR * 0.7, 0, 0, 6.29); ctx.stroke();
  // Numbered badge so the route order reads at a glance.
  const badgeR = clamp(17 * p.scale, 9, 26);
  ctx.fillStyle = flower.done ? "#0d8a5f" : PALETTE.lotusDeep;
  ctx.beginPath(); ctx.arc(p.x, p.y - ringR * 0.86, badgeR, 0, 6.29); ctx.fill();
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 " + Math.round(badgeR * 1.15) + "px Trebuchet MS, Verdana, sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(flower.done ? "✓" : String(flower.index + 1), p.x, p.y - ringR * 0.86 + 1);
  if (isNext && p.dz > 40) {
    ctx.font = "700 " + clamp(Math.round(19 * p.scale), 12, 24) + "px Trebuchet MS, Verdana, sans-serif";
    ctx.fillStyle = "rgba(4,48,40,0.82)";
    const label = "LOTUS " + (flower.index + 1) + " · " + FLOWER_NAMES[flower.index] + " · " + Math.round(p.dz) + " m";
    const wdt = ctx.measureText(label).width + 22;
    roundRect(ctx, p.x - wdt / 2, p.y + ringR * 0.92, wdt, 30, 15); ctx.fill();
    ctx.fillStyle = "#ffe9a8";
    ctx.fillText(label, p.x, p.y + ringR * 0.92 + 16);
  }
}

function drawDew(ctx, state, drop) {
  if (drop.taken) return;
  const p = project(state, drop.x, drop.z, drop.altitude);
  if (p.dz < -10 || p.dz > 1300) return;
  const r = clamp(7.5 * p.scale, 2.5, 15) * (1 + Math.sin(state.time * 5 + drop.phase) * 0.14);
  const glow = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, r * 2.6);
  glow.addColorStop(0, "rgba(210,250,255,0.95)");
  glow.addColorStop(0.4, "rgba(130,225,255,0.45)");
  glow.addColorStop(1, "rgba(130,225,255,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.6, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#e8fbff";
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - r * 1.35);
  ctx.quadraticCurveTo(p.x + r, p.y + r * 0.25, p.x, p.y + r);
  ctx.quadraticCurveTo(p.x - r, p.y + r * 0.25, p.x, p.y - r * 1.35);
  ctx.fill();
}

function drawFrog(ctx, state, frog) {
  const p = project(state, frog.x, frog.z, 0);
  if (p.dz < -20 || p.dz > 1400) return;
  const s = clamp(24 * p.scale, 5, 62) * frog.size;
  // Telegraph ring: the fair warning before the tongue snaps.
  if (frog.telegraph > 0) {
    ctx.strokeStyle = "rgba(255,90,90," + (0.35 + frog.telegraph * 0.6).toFixed(2) + ")";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, s * (1.7 - frog.telegraph * 0.55), s * 0.5, 0, 0, 6.29);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(4,60,45,0.35)";
  ctx.beginPath(); ctx.ellipse(p.x, p.y + s * 0.16, s * 1.05, s * 0.3, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = PALETTE.padDark;
  ctx.beginPath(); ctx.ellipse(p.x, p.y, s * 1.15, s * 0.34, 0, 0.4, 5.9); ctx.fill();
  ctx.fillStyle = PALETTE.frog;
  ctx.beginPath(); ctx.ellipse(p.x, p.y - s * 0.34, s * 0.72, s * 0.52, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#dff5b8";
  ctx.beginPath(); ctx.ellipse(p.x, p.y - s * 0.18, s * 0.44, s * 0.3, 0, 0, 6.29); ctx.fill();
  for (const side of [-1, 1]) {
    ctx.fillStyle = PALETTE.frog;
    ctx.beginPath(); ctx.arc(p.x + side * s * 0.34, p.y - s * 0.82, s * 0.21, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(p.x + side * s * 0.34, p.y - s * 0.84, s * 0.14, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#10231a";
    ctx.beginPath(); ctx.arc(p.x + side * s * 0.34, p.y - s * 0.86, s * 0.07, 0, 6.29); ctx.fill();
  }
  ctx.strokeStyle = "#2c6e22"; ctx.lineWidth = Math.max(1.5, s * 0.05);
  ctx.beginPath(); ctx.arc(p.x, p.y - s * 0.42, s * 0.34, 0.25, Math.PI - 0.25); ctx.stroke();
  if (frog.tongue > 0) {
    const reach = Math.sin(clamp(frog.tongue, 0, 1) * Math.PI);
    const tipX = p.x + (state.x - frog.x) * p.scale * 0.8;
    const tipY = p.y - s * (0.6 + reach * 2.1);
    ctx.strokeStyle = "#ff6f91"; ctx.lineWidth = Math.max(2.5, s * 0.13); ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(p.x, p.y - s * 0.45);
    ctx.quadraticCurveTo(p.x + (tipX - p.x) * 0.4, p.y - s * 1.2, tipX, tipY); ctx.stroke();
    ctx.fillStyle = "#ff8fab";
    ctx.beginPath(); ctx.arc(tipX, tipY, s * 0.17, 0, 6.29); ctx.fill();
  }
}

function drawWeb(ctx, state, web) {
  if (web.torn) return;
  const p = project(state, web.x, web.z, web.altitude);
  if (p.dz < -20 || p.dz > 1500) return;
  const r = web.radius * 1900 / (p.dz + 115);
  ctx.strokeStyle = "rgba(245,252,255,0.85)";
  ctx.lineWidth = clamp(1.8 * p.scale, 1, 3);
  for (let ring = 1; ring <= 4; ring++) {
    ctx.beginPath();
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * 6.283 + web.phase;
      const rr = r * ring / 4 * (i % 2 ? 0.88 : 1);
      const px = p.x + Math.cos(a) * rr, py = p.y + Math.sin(a) * rr * 0.82;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * 6.283 + web.phase;
    ctx.beginPath(); ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + Math.cos(a) * r * 1.25, p.y + Math.sin(a) * r * 1.02); ctx.stroke();
  }
  // The spider waits at the rim — high line is not free.
  const sx = p.x + r * 0.62, sy = p.y - r * 0.5;
  ctx.fillStyle = "#263238";
  ctx.beginPath(); ctx.ellipse(sx, sy, r * 0.11, r * 0.14, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = "#263238"; ctx.lineWidth = Math.max(1, r * 0.025);
  for (let leg = 0; leg < 4; leg++) {
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(sx, sy);
      ctx.lineTo(sx + side * r * 0.24, sy + (leg - 1.5) * r * 0.11); ctx.stroke();
    }
  }
}

export function dragonflyScreenPos(state) {
  return {
    x: W / 2 + state.x * 4.1 - state.steer * 26,
    y: 512 - (state.altitude - 20) * 1.55 + Math.sin(state.time * 7) * 3,
  };
}

function drawDragonfly(ctx, state) {
  const pos = dragonflyScreenPos(state);
  const shadow = project(state, state.x, state.z + 26, 0);
  const shadowScale = clamp(1.25 - state.altitude / 130, 0.42, 1.2);
  ctx.fillStyle = "rgba(3,44,36," + (0.34 * shadowScale).toFixed(3) + ")";
  ctx.beginPath();
  ctx.ellipse(shadow.x, Math.min(shadow.y, 690), 92 * shadowScale, 20 * shadowScale, 0, 0, 6.29);
  ctx.fill();
  // Altitude ring under the flyer: tight and bright low, wide and faint high.
  ctx.strokeStyle = state.altitude <= FLIGHT.lowBand ? "rgba(140,255,214,0.9)"
    : state.altitude >= FLIGHT.highBand ? "rgba(255,215,94,0.85)" : "rgba(255,255,255,0.55)";
  ctx.lineWidth = 3; ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.ellipse(shadow.x, Math.min(shadow.y, 690), 118 * shadowScale, 27 * shadowScale, 0, 0, 6.29);
  ctx.stroke(); ctx.setLineDash([]);

  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(state.bank * 0.85);
  const flap = Math.sin(state.time * 46) * 0.5;
  const blink = state.invulnerable > 0 && Math.floor(state.time * 12) % 2 === 0;
  ctx.globalAlpha = blink ? 0.45 : 1;
  // Four glassy wings with motion-blur ghosts.
  for (const ghost of [0.16, 0.3, 0.5]) {
    for (const side of [-1, 1]) {
      for (const pair of [0, 1]) {
        const lift = flap * (pair ? 26 : 34) * ghost * 2;
        ctx.fillStyle = "rgba(200,245,255," + (ghost * 0.55).toFixed(3) + ")";
        ctx.strokeStyle = "rgba(240,255,255,0.65)"; ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(side * 8, -14 + pair * 20);
        ctx.quadraticCurveTo(side * (118 - pair * 22), -58 - lift + pair * 26,
          side * (196 - pair * 38), -18 - lift + pair * 44);
        ctx.quadraticCurveTo(side * (110 - pair * 18), 6 - lift * 0.4 + pair * 24, side * 10, 2 + pair * 18);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }
  }
  // Segmented abdomen trailing toward the camera, teal to emerald.
  for (let i = 7; i >= 0; i--) {
    const t = i / 7;
    const segY = 26 + i * 17;
    const segW = lerp(17, 5, t);
    ctx.fillStyle = i % 2 ? "#0aa58a" : "#12c2a0";
    ctx.beginPath(); ctx.ellipse(0, segY, segW, 13, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = "rgba(255,215,94,0.85)";
    ctx.fillRect(-segW * 0.7, segY + 7, segW * 1.4, 3);
  }
  // Thorax, head and huge compound eyes.
  const thorax = ctx.createRadialGradient(-8, -22, 4, 0, -6, 46);
  thorax.addColorStop(0, "#5eead4"); thorax.addColorStop(0.55, "#0d9488"); thorax.addColorStop(1, "#065f56");
  ctx.fillStyle = thorax;
  ctx.beginPath(); ctx.ellipse(0, -4, 27, 40, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#0f766e";
  ctx.beginPath(); ctx.ellipse(0, -46, 24, 20, 0, 0, 6.29); ctx.fill();
  for (const side of [-1, 1]) {
    const eye = ctx.createRadialGradient(side * 13 - 4, -56, 2, side * 13, -50, 17);
    eye.addColorStop(0, "#fef9c3"); eye.addColorStop(0.45, "#f59e0b"); eye.addColorStop(1, "#92400e");
    ctx.fillStyle = eye;
    ctx.beginPath(); ctx.ellipse(side * 13, -50, 14, 16, side * 0.25, 0, 6.29); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.beginPath(); ctx.arc(side * 9, -57, 3.4, 0, 6.29); ctx.fill();
    // Legs tucked for flight.
    ctx.strokeStyle = "#064e43"; ctx.lineWidth = 4; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(side * 18, 8);
    ctx.quadraticCurveTo(side * 40, 26, side * 34, 52); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(side * 20, -8);
    ctx.quadraticCurveTo(side * 44, 2, side * 42, 28); ctx.stroke();
  }
  ctx.restore();
}

function panel(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill || "rgba(4,42,36,0.78)";
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = "rgba(140,255,214,0.55)"; ctx.lineWidth = 2; ctx.stroke();
}

function drawHud(ctx, state) {
  ctx.textBaseline = "middle";
  // Top-left flight data: altitude, speed, heading — big and lit.
  panel(ctx, 18, 16, 368, 78);
  const cells = [
    ["ALT", Math.round(state.altitude) + " m", altitudeBand(state.altitude)],
    ["SPD", Math.round(state.speed * 1.9) + " kt", state.speed > 60 ? "DASH" : ""],
    ["HDG", String(headingDegrees(state.steer)).padStart(3, "0") + "°", "N"],
  ];
  cells.forEach((cell, i) => {
    const cx = 42 + i * 128;
    ctx.textAlign = "left";
    ctx.fillStyle = "#8ff5d2"; ctx.font = "700 15px Trebuchet MS, Verdana, sans-serif";
    ctx.fillText(cell[0], cx, 36);
    ctx.fillStyle = "#ffffff"; ctx.font = "800 31px Trebuchet MS, Verdana, sans-serif";
    ctx.fillText(cell[1], cx, 66);
    ctx.fillStyle = "#ffd75e"; ctx.font = "800 14px Trebuchet MS, Verdana, sans-serif";
    ctx.fillText(cell[2], cx + 74, 38);
  });
  // Objective banner.
  const flower = nextFlower(state);
  panel(ctx, W / 2 - 218, 16, 436, 58);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffe9a8"; ctx.font = "800 22px Trebuchet MS, Verdana, sans-serif";
  ctx.fillText(flower
    ? "LOTUS " + (flower.index + 1) + " · " + FLOWER_NAMES[flower.index] + " — fly LOW through ring"
    : "Patrol complete", W / 2, 46);
  // Top-right score block.
  panel(ctx, W - 318, 16, 300, 78);
  ctx.textAlign = "left";
  ctx.fillStyle = "#8ff5d2"; ctx.font = "700 15px Trebuchet MS, Verdana, sans-serif";
  ctx.fillText("LOTUS  " + state.course.flowers.filter((f) => f.done).length + " / 5", W - 292, 36);
  ctx.fillText("DEW  " + state.dewCount + "      TIME  " + formatClock(state.elapsed), W - 292, 60);
  ctx.fillStyle = "#ffffff"; ctx.font = "800 24px Trebuchet MS, Verdana, sans-serif";
  ctx.fillText("SCORE " + state.score.toLocaleString("en-US"), W - 292, 82);
  ctx.textAlign = "right";
  ctx.font = "800 24px Trebuchet MS, Verdana, sans-serif";
  ctx.fillStyle = "#ff8fab";
  ctx.fillText("♥".repeat(Math.max(0, state.hearts)) + "♡".repeat(Math.max(0, 3 - state.hearts)), W - 36, 38);
  // Altitude tape on the right edge with LOW / HIGH bands.
  const tapeX = W - 58, tapeY = 150, tapeH = 330;
  panel(ctx, tapeX - 8, tapeY - 34, 52, tapeH + 68);
  ctx.fillStyle = "rgba(255,215,94,0.5)";
  ctx.fillRect(tapeX, tapeY, 20, tapeH * 0.36);
  ctx.fillStyle = "rgba(140,255,214,0.55)";
  ctx.fillRect(tapeX, tapeY + tapeH * 0.66, 20, tapeH * 0.34);
  ctx.fillStyle = "#ffffff"; ctx.font = "800 13px Trebuchet MS, Verdana, sans-serif"; ctx.textAlign = "center";
  ctx.fillText("HIGH", tapeX + 10, tapeY - 16);
  ctx.fillText("LOW", tapeX + 10, tapeY + tapeH + 18);
  const markerY = tapeY + tapeH * (1 - state.altitude / 100);
  ctx.fillStyle = "#ffd75e";
  ctx.beginPath();
  ctx.moveTo(tapeX - 4, markerY); ctx.lineTo(tapeX + 24, markerY - 9); ctx.lineTo(tapeX + 24, markerY + 9);
  ctx.closePath(); ctx.fill();
  if (state.messageTimer > 0 && state.message) {
    ctx.font = "800 27px Trebuchet MS, Verdana, sans-serif";
    const wdt = ctx.measureText(state.message).width + 44;
    panel(ctx, W / 2 - wdt / 2, 92, wdt, 48, "rgba(88,28,60,0.82)");
    ctx.fillStyle = "#ffffff"; ctx.textAlign = "center";
    ctx.fillText(state.message, W / 2, 117);
  }
  if (Math.abs(state.wind) > 3.2) {
    ctx.fillStyle = "rgba(4,42,36,0.75)";
    roundRect(ctx, 18, 108, 210, 36, 18); ctx.fill();
    ctx.fillStyle = "#c9f7df"; ctx.font = "800 17px Trebuchet MS, Verdana, sans-serif"; ctx.textAlign = "left";
    ctx.fillText(state.wind > 0 ? "WIND →→ pushing right" : "←← WIND pushing left", 34, 127);
  }
}

function gauge(ctx, cx, cy, r, label, valueText, fraction, color) {
  ctx.fillStyle = "#07231e";
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.29); ctx.fill();
  ctx.strokeStyle = "rgba(140,255,214,0.7)"; ctx.lineWidth = 2.5; ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.strokeStyle = i % 5 === 0 ? "#ffffff" : "rgba(255,255,255,0.45)";
    ctx.lineWidth = i % 5 === 0 ? 3 : 1.6;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 9), cy + Math.sin(a) * (r - 9));
    ctx.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3));
    ctx.stroke();
  }
  const needle = Math.PI * 0.75 + clamp(fraction, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(needle) * (r - 13), cy + Math.sin(needle) * (r - 13)); ctx.stroke();
  ctx.fillStyle = "#ffd75e";
  ctx.beginPath(); ctx.arc(cx, cy, 5, 0, 6.29); ctx.fill();
  ctx.textAlign = "center";
  ctx.fillStyle = "#8ff5d2"; ctx.font = "800 12px Trebuchet MS, Verdana, sans-serif";
  ctx.fillText(label, cx, cy + r - 12);
  ctx.fillStyle = "#ffffff"; ctx.font = "800 16px Trebuchet MS, Verdana, sans-serif";
  ctx.fillText(valueText, cx, cy + r - 28);
}

function drawInstruments(ctx, state) {
  const y = H - 118;
  const grad = ctx.createLinearGradient(0, y, 0, H);
  grad.addColorStop(0, "rgba(5,52,44,0.92)");
  grad.addColorStop(1, "rgba(3,32,27,0.97)");
  ctx.fillStyle = grad; ctx.fillRect(0, y, W, 118);
  ctx.strokeStyle = "rgba(140,255,214,0.6)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  gauge(ctx, 92, y + 60, 50, "AIRSPEED", Math.round(state.speed * 1.9) + " kt", state.speed / 80, "#7dd3fc");
  gauge(ctx, 222, y + 60, 50, "ALTIMETER", Math.round(state.altitude) + " m", state.altitude / 100, "#8ff5d2");
  gauge(ctx, 352, y + 60, 50, "COMPASS", String(headingDegrees(state.steer)).padStart(3, "0") + "°",
    headingDegrees(state.steer) / 360, "#ffd75e");
  // Artificial horizon: the pond line tilts with the bank.
  const hx = 492, hy = y + 60;
  ctx.save();
  ctx.beginPath(); ctx.arc(hx, hy, 50, 0, 6.29); ctx.clip();
  ctx.translate(hx, hy); ctx.rotate(-state.bank * 0.8);
  ctx.fillStyle = "#7fe7d2"; ctx.fillRect(-60, -60, 120, 60 + state.altitude * 0.25);
  ctx.fillStyle = "#0a6b5c"; ctx.fillRect(-60, state.altitude * 0.25, 120, 60);
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-60, state.altitude * 0.25); ctx.lineTo(60, state.altitude * 0.25); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = "rgba(140,255,214,0.7)"; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(hx, hy, 50, 0, 6.29); ctx.stroke();
  ctx.strokeStyle = "#ffd75e"; ctx.lineWidth = 4; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(hx - 30, hy); ctx.lineTo(hx - 8, hy); ctx.lineTo(hx, hy + 7);
  ctx.lineTo(hx + 8, hy); ctx.lineTo(hx + 30, hy); ctx.stroke();
  ctx.fillStyle = "#8ff5d2"; ctx.font = "800 13px Trebuchet MS, Verdana, sans-serif"; ctx.textAlign = "center";
  ctx.fillText("HORIZON", hx, hy + 40);
  // Stamina and band lamps: the risk trade made visible.
  ctx.textAlign = "left";
  ctx.fillStyle = "#8ff5d2"; ctx.font = "800 15px Trebuchet MS, Verdana, sans-serif";
  ctx.fillText("STAMINA", 584, y + 30);
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  roundRect(ctx, 584, y + 42, 300, 20, 10); ctx.fill();
  ctx.fillStyle = state.stamina > 32 ? "#34d399" : "#f87171";
  roundRect(ctx, 584, y + 42, 300 * state.stamina / 100, 20, 10); ctx.fill();
  ctx.fillStyle = "#c9f7df"; ctx.font = "700 15px Trebuchet MS, Verdana, sans-serif";
  ctx.fillText(state.altitude >= FLIGHT.highBand ? "HIGH drains stamina — webs ahead"
    : state.altitude <= FLIGHT.lowBand ? "LOW skims dew — watch frog tongues"
    : "MID air — choose LOW reward or HIGH safety", 584, y + 88);
  const lamps = [["LOW", state.altitude <= FLIGHT.lowBand, "#34d399"],
    ["MID", state.altitude > FLIGHT.lowBand && state.altitude < FLIGHT.highBand, "#facc15"],
    ["HIGH", state.altitude >= FLIGHT.highBand, "#fb923c"]];
  lamps.forEach((lamp, i) => {
    const lx = 950 + i * 104;
    ctx.fillStyle = lamp[1] ? lamp[2] : "rgba(255,255,255,0.14)";
    ctx.shadowColor = lamp[1] ? lamp[2] : "transparent"; ctx.shadowBlur = lamp[1] ? 18 : 0;
    roundRect(ctx, lx, y + 26, 88, 40, 12); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = lamp[1] ? "#06302a" : "#9fd8c8";
    ctx.font = "800 19px Trebuchet MS, Verdana, sans-serif"; ctx.textAlign = "center";
    ctx.fillText(lamp[0], lx + 44, y + 47);
  });
  ctx.fillStyle = "#c9f7df"; ctx.font = "700 14px Trebuchet MS, Verdana, sans-serif"; ctx.textAlign = "center";
  ctx.fillText("A/D steer · SPACE climb · SHIFT dash", 1106, y + 88);
}

function drawTitle(ctx, state) {
  ctx.fillStyle = "rgba(3,36,30,0.42)"; ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 430, 118, 860, 470, "rgba(4,48,40,0.88)");
  ctx.textAlign = "center";
  ctx.fillStyle = "#8ff5d2"; ctx.font = "800 24px Trebuchet MS, Verdana, sans-serif";
  ctx.fillText("D R A G O N F L Y   P A T R O L", W / 2, 172);
  ctx.fillStyle = "#ffffff"; ctx.font = "900 92px Trebuchet MS, Verdana, sans-serif";
  ctx.fillText("LILY DASH", W / 2, 252);
  ctx.fillStyle = "#ffe9a8"; ctx.font = "700 25px Trebuchet MS, Verdana, sans-serif";
  ctx.fillText("Pollinate the five lotus rings in order over the dawn pond.", W / 2, 302);
  ctx.fillStyle = "#e6fff4"; ctx.font = "600 22px Trebuchet MS, Verdana, sans-serif";
  const lines = [
    "LOW skims the water: gather dew, thread each glowing ring — but frog tongues snap.",
    "HIGH is safe from frogs, yet stamina drains and spider webs block the sky.",
    "A/D or mouse steer · W/S throttle · hold SPACE to climb, release to sink · SHIFT dash",
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 356 + i * 40));
  const pulse = 1 + Math.sin(state.time * 4) * 0.03;
  ctx.save(); ctx.translate(W / 2, 516); ctx.scale(pulse, pulse);
  ctx.fillStyle = PALETTE.lotusDeep;
  roundRect(ctx, -190, -32, 380, 64, 32); ctx.fill();
  ctx.fillStyle = "#ffffff"; ctx.font = "900 29px Trebuchet MS, Verdana, sans-serif";
  ctx.fillText("▶  START PATROL", 0, 2);
  ctx.restore();
}

function drawDone(ctx, state) {
  const summary = patrolSummary(state);
  ctx.fillStyle = "rgba(3,36,30,0.45)"; ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 400, 108, 800, 500, "rgba(4,48,40,0.9)");
  ctx.textAlign = "center";
  ctx.fillStyle = "#8ff5d2"; ctx.font = "800 23px Trebuchet MS, Verdana, sans-serif";
  ctx.fillText("P A T R O L   C O M P L E T E", W / 2, 162);
  ctx.fillStyle = "#ffffff"; ctx.font = "900 64px Trebuchet MS, Verdana, sans-serif";
  ctx.fillText(summary.flowers + " / 5 LOTUS POLLINATED", W / 2, 228);
  // Mini pond map with the route the patrol flew.
  const mapX = W / 2 - 300, mapY = 272, mapW = 600, mapH = 128;
  ctx.fillStyle = "#0a6b5c"; roundRect(ctx, mapX, mapY, mapW, mapH, 18); ctx.fill();
  ctx.strokeStyle = "rgba(255,215,94,0.9)"; ctx.lineWidth = 3; ctx.setLineDash([9, 7]);
  ctx.beginPath();
  state.course.flowers.forEach((flower, i) => {
    const px = mapX + 50 + i * 125, py = mapY + mapH / 2 - flower.x * 1.5;
    if (i === 0) ctx.moveTo(mapX + 16, mapY + mapH / 2); 
    ctx.lineTo(px, py);
  });
  ctx.stroke(); ctx.setLineDash([]);
  state.course.flowers.forEach((flower, i) => {
    const px = mapX + 50 + i * 125, py = mapY + mapH / 2 - flower.x * 1.5;
    drawLotus(ctx, px, py, 27, flower.done ? 1 : 0.55);
    ctx.fillStyle = "#ffffff"; ctx.font = "800 17px Trebuchet MS, Verdana, sans-serif";
    ctx.fillText(String(i + 1), px, py + 42);
  });
  ctx.fillStyle = "#e6fff4"; ctx.font = "700 24px Trebuchet MS, Verdana, sans-serif";
  ctx.fillText("Dew " + summary.dew + "   ·   Hits " + summary.hits + "   ·   Time " + formatClock(summary.seconds)
    + "   ·   Stamina " + summary.stamina + "%", W / 2, 452);
  ctx.fillStyle = "#ffe9a8"; ctx.font = "900 42px Trebuchet MS, Verdana, sans-serif";
  ctx.fillText("FINAL SCORE  " + summary.score.toLocaleString("en-US"), W / 2, 504);
  ctx.fillStyle = "#ffffff"; ctx.font = "800 24px Trebuchet MS, Verdana, sans-serif";
  ctx.fillText("Press ENTER to fly the patrol again", W / 2, 556);
}

export function drawScene(ctx, state) {
  drawSky(ctx, state);
  drawWater(ctx, state);
  const drawables = [];
  for (const pad of state.course.pads) drawables.push({ z: pad.z, kind: "pad", item: pad });
  for (const reed of state.course.reeds) drawables.push({ z: reed.z, kind: "reed", item: reed });
  for (const drop of state.course.dew) drawables.push({ z: drop.z, kind: "dew", item: drop });
  for (const frog of state.course.frogs) drawables.push({ z: frog.z, kind: "frog", item: frog });
  for (const web of state.course.webs) drawables.push({ z: web.z, kind: "web", item: web });
  state.course.flowers.forEach((flower) => drawables.push({ z: flower.z, kind: "flower", item: flower }));
  drawables.sort((a, b) => b.z - a.z);
  const flower = nextFlower(state);
  for (const entry of drawables) {
    if (entry.kind === "pad") drawPad(ctx, state, entry.item);
    else if (entry.kind === "reed") drawReed(ctx, state, entry.item);
    else if (entry.kind === "dew") drawDew(ctx, state, entry.item);
    else if (entry.kind === "frog") drawFrog(ctx, state, entry.item);
    else if (entry.kind === "web") drawWeb(ctx, state, entry.item);
    else drawFlowerRing(ctx, state, entry.item, entry.item === flower);
  }
  drawDragonfly(ctx, state);
  drawHud(ctx, state);
  drawInstruments(ctx, state);
  if (state.mode === "title") drawTitle(ctx, state);
  if (state.mode === "done") drawDone(ctx, state);
  if (state.mode === "paused") {
    ctx.fillStyle = "rgba(3,36,30,0.55)"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#ffffff"; ctx.font = "900 54px Trebuchet MS, Verdana, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("PAUSED — press P to resume", W / 2, H / 2);
  }
}
