"use strict";
/* Tidebound Angler — canvas scene painter. Layered parallax waters,
   a drawn angler with a bending rod, fish shadows, weather and particles.
   All art is procedural; there are no image assets. */

const W = 1280, H = 720, WATER_Y = 438;

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967295;
}
function lerp(a, b, t) { return a + (b - a) * t; }
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

/* Draw one fish centred at (x,y), length len px, facing dir (+1 right, -1 left).
   sp is a SPECIES row; wag is tail phase; alpha for shadows/silhouettes. */
function drawFish(ctx, x, y, len, dir, sp, wag, opts) {
  opts = opts || {};
  const body = opts.silhouette ? "rgba(18,34,44,0.55)" : (opts.golden ? "#f2c93c" : sp[7]);
  const fin = opts.silhouette ? "rgba(18,34,44,0.55)" : (opts.golden ? "#c98f2d" : sp[8]);
  const hgt = len * 0.34;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  if (opts.tilt) ctx.rotate(opts.tilt);
  ctx.globalAlpha = opts.alpha == null ? 1 : opts.alpha;
  const wagA = Math.sin(wag || 0) * len * 0.07;
  // tail
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.38, 0);
  ctx.quadraticCurveTo(-len * 0.58, -hgt * 0.72 + wagA, -len * 0.62, -hgt * 0.78 + wagA);
  ctx.quadraticCurveTo(-len * 0.52, wagA * 0.5, -len * 0.62, hgt * 0.78 + wagA);
  ctx.quadraticCurveTo(-len * 0.58, hgt * 0.72 + wagA, -len * 0.38, 0);
  ctx.fill();
  // body
  const grad = ctx.createLinearGradient(0, -hgt / 2, 0, hgt / 2);
  grad.addColorStop(0, body);
  grad.addColorStop(0.55, body);
  grad.addColorStop(1, opts.silhouette ? body : "rgba(255,248,230,0.92)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-len * 0.42, 0);
  ctx.quadraticCurveTo(-len * 0.1, -hgt * 0.62, len * 0.28, -hgt * 0.34);
  ctx.quadraticCurveTo(len * 0.5, -hgt * 0.12, len * 0.5, 0);
  ctx.quadraticCurveTo(len * 0.5, hgt * 0.14, len * 0.26, hgt * 0.36);
  ctx.quadraticCurveTo(-len * 0.12, hgt * 0.6, -len * 0.42, 0);
  ctx.fill();
  if (!opts.silhouette) {
    // flank pattern: stripes or spots chosen by name hash
    ctx.save();
    ctx.clip();
    ctx.fillStyle = fin;
    ctx.globalAlpha *= 0.5;
    const seed = hashStr(sp[0]);
    if (seed < 0.5) {
      for (let i = 0; i < 5; i++) {
        const sx = -len * 0.28 + i * len * 0.15;
        ctx.beginPath();
        ctx.ellipse(sx, 0, len * 0.035, hgt * 0.52, 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      for (let i = 0; i < 14; i++) {
        const px = -len * 0.35 + hashStr(sp[0] + i) * len * 0.75;
        const py = (hashStr(sp[0] + "y" + i) - 0.5) * hgt * 0.8;
        ctx.beginPath();
        ctx.arc(px, py, len * 0.028, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    ctx.globalAlpha = opts.alpha == null ? 1 : opts.alpha;
    // dorsal + pectoral fins
    ctx.fillStyle = fin;
    ctx.beginPath();
    ctx.moveTo(-len * 0.18, -hgt * 0.42);
    ctx.quadraticCurveTo(len * 0.02, -hgt * 0.95, len * 0.2, -hgt * 0.4);
    ctx.quadraticCurveTo(0, -hgt * 0.3, -len * 0.18, -hgt * 0.42);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(len * 0.14, hgt * 0.18);
    ctx.quadraticCurveTo(len * 0.02, hgt * 0.62, -len * 0.1, hgt * 0.55);
    ctx.quadraticCurveTo(len * 0.02, hgt * 0.3, len * 0.14, hgt * 0.18);
    ctx.fill();
    // gill curve + eye + mouth
    ctx.strokeStyle = "rgba(30,30,30,0.35)";
    ctx.lineWidth = Math.max(1, len * 0.012);
    ctx.beginPath();
    ctx.arc(len * 0.3, 0, hgt * 0.34, -1.1, 1.1);
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(len * 0.38, -hgt * 0.14, Math.max(2, len * 0.045), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#18242c";
    ctx.beginPath(); ctx.arc(len * 0.395, -hgt * 0.14, Math.max(1.2, len * 0.026), 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(30,30,30,0.55)";
    ctx.beginPath();
    ctx.arc(len * 0.47, hgt * 0.08, len * 0.045, 0.4, 2.2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTree(ctx, x, baseY, s, colour, sway) {
  ctx.fillStyle = colour;
  ctx.fillRect(x - 3 * s, baseY - 34 * s, 6 * s, 34 * s);
  for (let i = 0; i < 3; i++) {
    const cy = baseY - (40 + i * 26) * s;
    const r = (34 - i * 8) * s;
    ctx.beginPath();
    ctx.ellipse(x + Math.sin(sway + i) * 2 * s, cy, r, r * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawReeds(ctx, x, baseY, count, s, colour, t, seed) {
  ctx.strokeStyle = colour;
  ctx.lineCap = "round";
  for (let i = 0; i < count; i++) {
    const rx = x + (hashStr(seed + i) - 0.5) * 90 * s;
    const rh = (70 + hashStr(seed + "h" + i) * 80) * s;
    const bend = Math.sin(t * 0.9 + i * 1.7) * 7 * s;
    ctx.lineWidth = 3.2 * s;
    ctx.beginPath();
    ctx.moveTo(rx, baseY);
    ctx.quadraticCurveTo(rx + bend * 0.4, baseY - rh * 0.6, rx + bend, baseY - rh);
    ctx.stroke();
    if (hashStr(seed + "c" + i) > 0.55) {
      ctx.fillStyle = "#6e4a2e";
      ctx.beginPath();
      ctx.ellipse(rx + bend, baseY - rh - 8 * s, 4.5 * s, 13 * s, bend * 0.02, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

const TIME_TINT = [
  { sky: "rgba(247,160,80,0.20)", dark: 0.05, sun: [0.78, 0.34] },   // Dawn
  { sky: "rgba(255,255,255,0.02)", dark: 0, sun: [0.72, 0.18] },     // Morning
  { sky: "rgba(255,255,240,0.05)", dark: 0, sun: [0.55, 0.1] },      // Noon
  { sky: "rgba(255,220,150,0.08)", dark: 0.02, sun: [0.35, 0.2] },   // Afternoon
  { sky: "rgba(230,110,70,0.26)", dark: 0.1, sun: [0.2, 0.36] },     // Dusk
  { sky: "rgba(16,26,64,0.55)", dark: 0.42, sun: [0.8, 0.16] },      // Night (moon)
];

/* view: {water, timeIdx, weather, t, phase, bobber, lineEnd, rodBend,
   shadows, fightFish, particles, aimX, castT, titleMode} */
function drawScene(ctx, v) {
  const water = v.water, tint = TIME_TINT[v.timeIdx], t = v.t;
  // sky
  const sky = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  sky.addColorStop(0, water.sky[0]);
  sky.addColorStop(0.55, water.sky[1]);
  sky.addColorStop(1, water.sky[2]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, WATER_Y + 2);
  // sun / moon
  const sunX = tint.sun[0] * W, sunY = tint.sun[1] * H;
  if (v.timeIdx === 5) {
    ctx.fillStyle = "#f4efdc";
    ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = water.sky[0];
    ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.arc(sunX + 16, sunY - 8, 30, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    for (let i = 0; i < 70; i++) {
      const sx = hashStr("star" + i) * W, sy = hashStr("stary" + i) * WATER_Y * 0.8;
      ctx.fillStyle = "rgba(255,250,230," + (0.35 + 0.5 * Math.abs(Math.sin(t * 1.3 + i))) + ")";
      ctx.fillRect(sx, sy, 2.2, 2.2);
    }
  } else {
    const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
    glow.addColorStop(0, "rgba(255,240,190,0.95)");
    glow.addColorStop(0.25, "rgba(255,220,150,0.55)");
    glow.addColorStop(1, "rgba(255,220,150,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
    ctx.fillStyle = "#fff3cf";
    ctx.beginPath(); ctx.arc(sunX, sunY, 36, 0, Math.PI * 2); ctx.fill();
  }
  // clouds
  ctx.fillStyle = v.timeIdx === 5 ? "rgba(40,52,84,0.8)" : "rgba(255,252,244,0.88)";
  for (let i = 0; i < 6; i++) {
    const cx = ((hashStr("cloud" + i) * 1500 + t * (4 + i * 1.6)) % 1560) - 140;
    const cy = 46 + hashStr("cloudy" + i) * 130;
    const s = 0.7 + hashStr("clouds" + i) * 0.9;
    for (let j = 0; j < 4; j++) {
      ctx.beginPath();
      ctx.ellipse(cx + j * 44 * s, cy + Math.sin(j * 2.1) * 7 * s, (52 - j * 7) * s, 20 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // far hills + tree line
  ctx.fillStyle = water.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, WATER_Y);
  for (let x = 0; x <= W; x += 64) {
    ctx.lineTo(x, WATER_Y - 92 - Math.sin(x * 0.004 + hashStr(water.id) * 9) * 46 - hashStr(water.id + x) * 22);
  }
  ctx.lineTo(W, WATER_Y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = water.hill;
  ctx.beginPath();
  ctx.moveTo(0, WATER_Y);
  for (let x = 0; x <= W; x += 64) {
    ctx.lineTo(x, WATER_Y - 34 - Math.sin(x * 0.006 + 2 + hashStr(water.id) * 5) * 26);
  }
  ctx.lineTo(W, WATER_Y);
  ctx.closePath(); ctx.fill();
  for (let i = 0; i < 16; i++) {
    const tx = 30 + hashStr(water.id + "tree" + i) * (W - 60);
    const ts = 0.75 + hashStr(water.id + "trees" + i) * 0.85;
    drawTree(ctx, tx, WATER_Y - 6, ts, water.tree, t * 0.6 + i);
  }
  // water body
  const wg = ctx.createLinearGradient(0, WATER_Y, 0, H);
  wg.addColorStop(0, water.water[0]);
  wg.addColorStop(0.35, water.water[1]);
  wg.addColorStop(1, water.water[2]);
  ctx.fillStyle = wg;
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
  // sun glitter path
  if (v.timeIdx !== 5) {
    for (let i = 0; i < 46; i++) {
      const gy = WATER_Y + 8 + hashStr("glit" + i) * 150;
      const spread = 26 + (gy - WATER_Y) * 0.55;
      const gx = sunX + (hashStr("glitx" + i) - 0.5) * 2 * spread + Math.sin(t * 2 + i * 2.4) * 7;
      ctx.strokeStyle = "rgba(255,240,190," + (0.16 + 0.3 * Math.abs(Math.sin(t * 2.6 + i))) + ")";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(gx - 13, gy); ctx.lineTo(gx + 13, gy);
      ctx.stroke();
    }
  }
  // surface wavelets
  ctx.strokeStyle = "rgba(255,255,255,0.28)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 34; i++) {
    const wy = WATER_Y + 10 + hashStr("wave" + i) * 210;
    const wx = (hashStr("wavex" + i) * 1400 + t * (9 + (i % 5) * 3)) % 1400 - 60;
    const wl = 22 + hashStr("wavel" + i) * 40;
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.quadraticCurveTo(wx + wl / 2, wy - 3.5, wx + wl, wy);
    ctx.stroke();
  }
  // underwater weeds
  ctx.strokeStyle = "rgba(16,52,44,0.5)";
  ctx.lineCap = "round";
  for (let i = 0; i < 22; i++) {
    const wx = 380 + hashStr(water.id + "weed" + i) * 860;
    const wh = 46 + hashStr(water.id + "weedh" + i) * 90;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(wx, H);
    ctx.quadraticCurveTo(wx + Math.sin(t + i) * 9, H - wh * 0.6, wx + Math.sin(t * 0.8 + i * 2) * 15, H - wh);
    ctx.stroke();
  }
  // lily pads (pond/marsh flavour everywhere, sparse)
  for (let i = 0; i < 9; i++) {
    const lx = 430 + hashStr(water.id + "lily" + i) * 800;
    const ly = WATER_Y + 26 + hashStr(water.id + "lilyy" + i) * 130;
    const lr = 15 + hashStr(water.id + "lilys" + i) * 17;
    ctx.fillStyle = "rgba(62,110,66,0.85)";
    ctx.beginPath();
    ctx.ellipse(lx, ly + Math.sin(t * 1.4 + i * 2) * 2, lr, lr * 0.34, 0, 0.35, Math.PI * 2 - 0.35);
    ctx.lineTo(lx, ly);
    ctx.fill();
    if (i % 4 === 0) {
      ctx.fillStyle = "#f2a8c0";
      ctx.beginPath(); ctx.arc(lx + lr * 0.3, ly - 5, 6, 0, Math.PI * 2); ctx.fill();
    }
  }
  // fish shadows circling the bait
  if (v.shadows) {
    for (const s of v.shadows) {
      drawFish(ctx, s.x, s.y, s.len, s.dir, SPECIES[s.sp], t * 6 + s.phase, { silhouette: true, alpha: 0.75 });
    }
  }
  // aim marker while choosing a cast
  if (v.aimX != null) {
    const ay = WATER_Y + 64 + Math.sin(t * 2.2) * 3;
    ctx.strokeStyle = "rgba(255,217,104,0.95)";
    ctx.lineWidth = 3;
    for (const r of [16 + Math.sin(t * 3) * 3, 30 + Math.sin(t * 3) * 4]) {
      ctx.beginPath(); ctx.ellipse(v.aimX, ay, r, r * 0.36, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = "#ffd968";
    ctx.beginPath(); ctx.arc(v.aimX, ay, 4, 0, Math.PI * 2); ctx.fill();
  }
  // dock
  const dockY = WATER_Y + 58;
  ctx.fillStyle = "rgba(20,40,44,0.35)";
  ctx.fillRect(38, dockY + 26, 330, 14);
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = i % 2 ? "#8a6844" : "#7a5a3a";
    ctx.fillRect(34 + i * 48, dockY, 45, 17);
  }
  ctx.fillStyle = "#5e4630";
  ctx.fillRect(58, dockY + 14, 15, 92);
  ctx.fillRect(300, dockY + 14, 15, 92);
  ctx.fillStyle = "#6e5236";
  ctx.fillRect(52, dockY - 26, 26, 30); // tackle crate
  ctx.strokeStyle = "#4a3823"; ctx.lineWidth = 2;
  ctx.strokeRect(52, dockY - 26, 26, 30);
  ctx.beginPath(); ctx.moveTo(52, dockY - 11); ctx.lineTo(78, dockY - 11); ctx.stroke();
  // creel basket
  ctx.fillStyle = "#a87d4a";
  ctx.beginPath();
  ctx.moveTo(96, dockY - 22); ctx.lineTo(128, dockY - 22); ctx.lineTo(122, dockY); ctx.lineTo(102, dockY);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#7a5a3a";
  ctx.beginPath(); ctx.arc(112, dockY - 22, 13, Math.PI, 0); ctx.stroke();

  // angler + rod
  const ax = 268, ay = dockY; // feet
  const bend = v.rodBend || 0; // 0 relaxed .. 1 fully loaded
  const lean = bend * 10 + (v.castSwing || 0) * 14;
  const hipY = ay - 74, shY = ay - 128;
  ctx.lineCap = "round";
  // legs + boots
  ctx.strokeStyle = "#3f4a56"; ctx.lineWidth = 15;
  ctx.beginPath(); ctx.moveTo(ax, hipY); ctx.lineTo(ax - 17, ay - 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(ax + 6, hipY); ctx.lineTo(ax + 24, ay - 4); ctx.stroke();
  ctx.fillStyle = "#2e2118";
  ctx.fillRect(ax - 30, ay - 8, 26, 9);
  ctx.fillRect(ax + 12, ay - 8, 28, 9);
  // coat
  ctx.fillStyle = "#2e6f79";
  ctx.beginPath();
  ctx.moveTo(ax - 21, hipY + 12);
  ctx.quadraticCurveTo(ax - 24 + lean * 0.4, shY + 8, ax - 12 + lean, shY - 6);
  ctx.lineTo(ax + 20 + lean, shY - 4);
  ctx.quadraticCurveTo(ax + 27, hipY + 6, ax + 23, hipY + 14);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#e8c15a";
  ctx.fillRect(ax - 21, hipY + 4, 45, 7); // belt
  // head + hat
  const hx = ax + 4 + lean, hy = shY - 26;
  ctx.fillStyle = "#eec39a";
  ctx.beginPath(); ctx.arc(hx, hy, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#c98f2d";
  ctx.beginPath(); ctx.ellipse(hx + 2, hy - 11, 27, 7.5, -0.06, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(hx + 2, hy - 12, 15, Math.PI, 0); ctx.fill();
  ctx.fillStyle = "#8a5a00";
  ctx.fillRect(hx - 13, hy - 15, 30, 5);
  // arms to rod handle
  const handX = ax + 44 + lean, handY = shY + 26 - bend * 8 - (v.castSwing || 0) * 26;
  ctx.strokeStyle = "#2e6f79"; ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(ax + 14 + lean, shY + 4); ctx.lineTo(handX, handY); ctx.stroke();
  ctx.strokeStyle = "#26555e";
  ctx.beginPath(); ctx.moveTo(ax + 8 + lean, shY + 10); ctx.lineTo(handX - 13, handY + 15); ctx.stroke();
  ctx.fillStyle = "#eec39a";
  ctx.beginPath(); ctx.arc(handX, handY, 7.5, 0, Math.PI * 2); ctx.fill();
  // rod: quadratic from handle, tip pulled down/right by bend
  const rodLen = 300;
  const baseAng = -0.72 + (v.castSwing || 0) * 0.85 + bend * 0.34;
  const tipX = handX + Math.cos(baseAng) * rodLen - bend * 66;
  const tipY = handY + Math.sin(baseAng) * rodLen + bend * 96;
  const ctrlX = handX + Math.cos(baseAng - bend * 0.28) * rodLen * 0.55;
  const ctrlY = handY + Math.sin(baseAng - bend * 0.28) * rodLen * 0.55;
  ctx.strokeStyle = "#4a3421"; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(handX - 26, handY + 17); ctx.lineTo(handX + 8, handY - 4); ctx.stroke();
  ctx.strokeStyle = "#6e4a2e"; ctx.lineWidth = 4.2;
  ctx.beginPath(); ctx.moveTo(handX, handY); ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY); ctx.stroke();
  ctx.strokeStyle = "rgba(216,185,106,0.9)"; ctx.lineWidth = 2;
  for (const tt of [0.35, 0.6, 0.85]) {
    const gx = (1 - tt) * (1 - tt) * handX + 2 * (1 - tt) * tt * ctrlX + tt * tt * tipX;
    const gy = (1 - tt) * (1 - tt) * handY + 2 * (1 - tt) * tt * ctrlY + tt * tt * tipY;
    ctx.beginPath(); ctx.arc(gx, gy + 5, 4, 0, Math.PI * 2); ctx.stroke();
  }
  // reel
  ctx.fillStyle = "#b8b0a0";
  ctx.beginPath(); ctx.arc(handX - 4, handY + 13, 9, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#6e6a5e"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(handX - 4, handY + 13, 9, 0, Math.PI * 2); ctx.stroke();

  // line + bobber / hooked fish
  if (v.lineEnd) {
    const le = v.lineEnd;
    ctx.strokeStyle = "rgba(255,252,240,0.92)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    const sag = v.lineTaut ? 4 : 46;
    ctx.quadraticCurveTo((tipX + le.x) / 2, Math.max(tipY, le.y) + sag, le.x, le.y);
    ctx.stroke();
  }
  if (v.bobber && v.bobber.visible) {
    const b = v.bobber;
    const by = b.y + Math.sin(t * 2.4) * 2.5 + (b.dip || 0);
    ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.lineWidth = 2;
    for (const r of [15, 27]) {
      ctx.beginPath();
      ctx.ellipse(b.x, WATER_Y + 64 + (b.y - (WATER_Y + 64)) * 0.4, r + Math.sin(t * 2 + r) * 2.5, (r + Math.sin(t * 2 + r) * 2.5) * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = "#d93c2e";
    ctx.beginPath(); ctx.arc(b.x, by, 10, Math.PI, 0); ctx.fill();
    ctx.fillStyle = "#fff8e6";
    ctx.beginPath(); ctx.arc(b.x, by, 10, 0, Math.PI); ctx.fill();
    ctx.strokeStyle = "#43301a"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(b.x, by, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#ffd968";
    ctx.fillRect(b.x - 2, by - 21, 4, 12);
  }
  if (v.fightFish) {
    const f = v.fightFish;
    drawFish(ctx, f.x, f.y, f.len, f.dir, SPECIES[f.sp], t * 11, {
      golden: f.golden, tilt: f.tilt || 0, alpha: f.alpha == null ? 1 : f.alpha,
    });
  }
  // particles
  if (v.particles) {
    for (const p of v.particles) {
      ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.fillStyle = p.colour;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // foreground reeds
  drawReeds(ctx, 70, H + 6, 9, 1.15, "rgba(38,66,44,0.92)", t, water.id + "fgL");
  drawReeds(ctx, 1225, H + 6, 9, 1.25, "rgba(38,66,44,0.92)", t, water.id + "fgR");
  drawReeds(ctx, 1160, WATER_Y + 40, 6, 0.7, water.tree, t, water.id + "midR");

  // weather + time grade
  if (v.weather === "Rain") {
    ctx.strokeStyle = "rgba(210,230,245,0.55)"; ctx.lineWidth = 2;
    for (let i = 0; i < 90; i++) {
      const rx = (hashStr("rain" + i) * 1400 + t * 260) % 1400 - 60;
      const ry = (hashStr("rainy" + i) * 800 + t * 640) % 800 - 40;
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 7, ry + 24); ctx.stroke();
    }
    ctx.fillStyle = "rgba(90,110,130,0.18)"; ctx.fillRect(0, 0, W, H);
  } else if (v.weather === "Fog") {
    for (let i = 0; i < 5; i++) {
      const fy = WATER_Y - 60 + i * 46;
      const fx = Math.sin(t * 0.11 + i * 1.9) * 90;
      const fg = ctx.createLinearGradient(0, fy - 30, 0, fy + 30);
      fg.addColorStop(0, "rgba(238,242,238,0)");
      fg.addColorStop(0.5, "rgba(238,242,238,0.5)");
      fg.addColorStop(1, "rgba(238,242,238,0)");
      ctx.fillStyle = fg;
      ctx.fillRect(fx - 100, fy - 30, W + 200, 60);
    }
  } else if (v.weather === "Wind") {
    ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 2.4;
    for (let i = 0; i < 7; i++) {
      const wy = 90 + hashStr("wind" + i) * 300;
      const wx = (hashStr("windx" + i) * 1500 + t * 330) % 1500 - 110;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(wx + 46, wy - 9, wx + 96, wy);
      ctx.stroke();
    }
  } else if (v.weather === "Overcast") {
    ctx.fillStyle = "rgba(110,125,140,0.16)"; ctx.fillRect(0, 0, W, H);
  }
  if (v.timeIdx === 5) {
    for (let i = 0; i < 26; i++) {
      const fx = 120 + hashStr("fly" + i) * 1060 + Math.sin(t * 0.7 + i * 2.3) * 26;
      const fy = WATER_Y - 30 + hashStr("flyy" + i) * 190 + Math.cos(t * 0.9 + i) * 14;
      ctx.fillStyle = "rgba(255,240,160," + (0.25 + 0.65 * Math.abs(Math.sin(t * 1.8 + i * 1.7))) + ")";
      ctx.beginPath(); ctx.arc(fx, fy, 2.6, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.fillStyle = tint.sky; ctx.fillRect(0, 0, W, H);
  if (tint.dark > 0) { ctx.fillStyle = "rgba(8,14,34," + tint.dark * 0.55 + ")"; ctx.fillRect(0, 0, W, H); }
  // vignette
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(10,18,24,0.34)");
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
}

/* Small painted thumbnail of a water, for the water-select cards. */
function drawWaterThumb(canvas, water, timeIdx) {
  const ctx = canvas.getContext("2d");
  ctx.save();
  ctx.scale(canvas.width / W, canvas.height / H);
  drawScene(ctx, {
    water, timeIdx: timeIdx == null ? 0 : timeIdx, weather: "Clear", t: 3.2,
    bobber: { x: 830, y: WATER_Y + 64, visible: true, dip: 0 },
    lineEnd: { x: 830, y: WATER_Y + 58 }, rodBend: 0.18, particles: [],
    shadows: [{ x: 760, y: WATER_Y + 120, len: 92, dir: 1, sp: 0, phase: 1 }],
  });
  ctx.restore();
}
