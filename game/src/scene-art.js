// The painted world: sky by time of day, layered water, pier, fisher and lanterns.
import { SPOTS, DAY_PHASES } from './fish-catalog.js';
import { drawFish } from './fish-art.js';

export const W = 1280;
export const H = 480;
export const WATER_Y = 302;
export const ROD_TIP = { x: 296, y: 196 };

function lerp(a, b, t) { return a + (b - a) * t; }
function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
export function mixColor(c1, c2, t) {
  const a = hexRgb(c1), b = hexRgb(c2);
  return `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t))).join(',')})`;
}

export function phaseBlend(dayProgress) {
  const pos = (dayProgress % 1) * DAY_PHASES.length;
  const i = Math.floor(pos) % DAY_PHASES.length;
  const j = (i + 1) % DAY_PHASES.length;
  return { from: DAY_PHASES[i], to: DAY_PHASES[j], t: pos - Math.floor(pos), index: i };
}

function drawSky(ctx, blend, time) {
  const top = mixColor(blend.from.sky[0], blend.to.sky[0], blend.t);
  const low = mixColor(blend.from.sky[1], blend.to.sky[1], blend.t);
  const grad = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  grad.addColorStop(0, top);
  grad.addColorStop(1, low);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, WATER_Y + 2);
  const night = blend.from.id === 'night' || (blend.to.id === 'night' && blend.t > 0.62);
  if (night) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 70; i++) {
      const x = (i * 173) % W, y = (i * 67) % 190 + 12;
      const tw = 0.5 + 0.5 * Math.sin(time * 2 + i);
      ctx.globalAlpha = 0.25 + 0.6 * tw;
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#f4ecd2';
    ctx.beginPath(); ctx.arc(1085, 74, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = top;
    ctx.beginPath(); ctx.arc(1072, 66, 26, 0, Math.PI * 2); ctx.fill();
  } else {
    const sunX = lerp(180, 1100, lerp(blend.from.sun, blend.to.sun, blend.t));
    const sunY = 235 - Math.sin(lerp(blend.from.sun, blend.to.sun, blend.t) * Math.PI) * 165;
    const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 130);
    halo.addColorStop(0, 'rgba(255,236,170,0.95)');
    halo.addColorStop(0.25, 'rgba(255,214,120,0.45)');
    halo.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sunX - 140, sunY - 140, 280, 280);
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(sunX, sunY, 27, 0, Math.PI * 2); ctx.fill();
  }
  // drifting clouds
  ctx.fillStyle = night ? 'rgba(40,60,95,0.55)' : 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 263 + time * (6 + i * 2)) % (W + 260)) - 130;
    const cy = 42 + (i % 3) * 44;
    for (const [dx, dy, r] of [[0, 0, 30], [34, 6, 23], [-34, 8, 21], [8, -12, 22]]) {
      ctx.beginPath(); ctx.ellipse(cx + dx, cy + dy, r * 1.5, r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  // far hills, two layers
  for (const [base, amp, color, seed] of [
    [WATER_Y - 58, 46, night ? '#24405f' : '#7fae9d', 1.7],
    [WATER_Y - 22, 30, night ? '#1a3249' : '#4d8268', 4.1],
  ]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, WATER_Y);
    for (let x = 0; x <= W; x += 32) {
      ctx.lineTo(x, base - Math.abs(Math.sin(x * 0.004 * seed + seed)) * amp - Math.sin(x * 0.011 + seed) * 8);
    }
    ctx.lineTo(W, WATER_Y);
    ctx.closePath();
    ctx.fill();
  }
  // pine silhouettes on the near hill
  ctx.fillStyle = night ? '#12263a' : '#35634d';
  for (let i = 0; i < 26; i++) {
    const x = 340 + i * 38 + ((i * 53) % 17);
    const y = WATER_Y - 26 - Math.abs(Math.sin(x * 0.004 * 4.1 + 4.1)) * 26;
    const s = 0.7 + ((i * 29) % 10) / 18;
    ctx.beginPath();
    ctx.moveTo(x, y - 34 * s); ctx.lineTo(x - 9 * s, y); ctx.lineTo(x + 9 * s, y);
    ctx.closePath(); ctx.fill();
  }
}

function drawWater(ctx, blend, spot, time) {
  const night = blend.from.id === 'night' || (blend.to.id === 'night' && blend.t > 0.62);
  const deep = spot.id === 'wreck' ? '#14304f' : spot.id === 'pier' ? '#17506e' : '#1d6a63';
  const shallow = spot.id === 'wreck' ? '#2a5a86' : spot.id === 'pier' ? '#2e87a8' : '#3aa58c';
  const grad = ctx.createLinearGradient(0, WATER_Y, 0, H);
  grad.addColorStop(0, night ? mixColor(shallow, '#10263f', 0.55) : shallow);
  grad.addColorStop(1, night ? mixColor(deep, '#081a2e', 0.6) : deep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
  // sun / moon glitter path
  ctx.fillStyle = night ? 'rgba(220,232,255,0.20)' : 'rgba(255,240,190,0.28)';
  for (let i = 0; i < 46; i++) {
    const y = WATER_Y + 8 + i * 3.6;
    const spread = 26 + i * 2.4;
    const x = (night ? 1085 : 820) + Math.sin(i * 12.9898) * spread + Math.sin(time * 1.6 + i) * 7;
    ctx.fillRect(x, y, 14 + (i % 5) * 6, 2);
  }
  // moving wavelets
  ctx.strokeStyle = 'rgba(255,255,255,0.30)';
  ctx.lineWidth = 1.6;
  for (let row = 0; row < 5; row++) {
    const y = WATER_Y + 16 + row * 32;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 24) {
      const yy = y + Math.sin(x * 0.02 + time * (1.4 + row * 0.22) + row * 2) * 2.6;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.globalAlpha = 0.5 - row * 0.07;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // sandy / rocky bed hints
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  for (let i = 0; i < 14; i++) {
    const x = 360 + ((i * 211) % 880);
    ctx.beginPath(); ctx.ellipse(x, H - 14 - (i % 3) * 7, 42 + (i % 4) * 16, 9, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (spot.id === 'wreck') {
    ctx.save();
    ctx.translate(980, 428); ctx.rotate(-0.1);
    ctx.fillStyle = 'rgba(24,20,28,0.72)';
    ctx.beginPath();
    ctx.moveTo(-190, 26); ctx.lineTo(-150, -16); ctx.lineTo(150, -10); ctx.lineTo(195, 24);
    ctx.lineTo(120, 40); ctx.lineTo(-120, 42); ctx.closePath(); ctx.fill();
    ctx.fillRect(-14, -86, 9, 78);
    ctx.beginPath(); ctx.moveTo(-5, -84); ctx.lineTo(66, -30); ctx.lineTo(-5, -26); ctx.closePath();
    ctx.fillStyle = 'rgba(70,80,95,0.5)'; ctx.fill();
    ctx.restore();
  }
  if (spot.id === 'reeds') {
    ctx.strokeStyle = night ? '#1d4638' : '#2f7a4e';
    ctx.lineWidth = 3;
    for (let i = 0; i < 30; i++) {
      const x = 330 + ((i * 97) % 920);
      const hgt = 34 + ((i * 41) % 36);
      const sway = Math.sin(time * 1.3 + i) * 5;
      ctx.beginPath();
      ctx.moveTo(x, WATER_Y + 26);
      ctx.quadraticCurveTo(x + sway * 0.4, WATER_Y - hgt * 0.4, x + sway, WATER_Y - hgt);
      ctx.stroke();
      if (i % 4 === 0) {
        ctx.fillStyle = '#7a5230';
        ctx.beginPath(); ctx.ellipse(x + sway, WATER_Y - hgt - 6, 4, 11, sway * 0.03, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

function drawPierAndFisher(ctx, state, time) {
  // pier deck and posts
  ctx.fillStyle = '#6e4a2f';
  ctx.fillRect(0, WATER_Y - 6, 322, 14);
  ctx.fillStyle = '#845c39';
  for (let x = 4; x < 322; x += 34) ctx.fillRect(x, WATER_Y - 6, 29, 5);
  ctx.fillStyle = '#54371f';
  for (const x of [26, 120, 214, 298]) ctx.fillRect(x, WATER_Y + 6, 13, 92);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  for (const x of [32, 126, 220, 304]) {
    ctx.beginPath(); ctx.ellipse(x, WATER_Y + 34 + Math.sin(time * 2 + x) * 2, 20, 4, 0, 0, Math.PI * 2); ctx.stroke();
  }
  // crate, bucket, lantern post
  ctx.fillStyle = '#8a6238'; ctx.fillRect(38, WATER_Y - 42, 44, 36);
  ctx.strokeStyle = '#5e4022'; ctx.lineWidth = 3; ctx.strokeRect(38, WATER_Y - 42, 44, 36);
  ctx.beginPath(); ctx.moveTo(38, WATER_Y - 42); ctx.lineTo(82, WATER_Y - 6); ctx.moveTo(82, WATER_Y - 42); ctx.lineTo(38, WATER_Y - 6); ctx.stroke();
  ctx.fillStyle = '#9db6bd';
  ctx.beginPath(); ctx.moveTo(104, WATER_Y - 30); ctx.lineTo(138, WATER_Y - 30); ctx.lineTo(133, WATER_Y - 6); ctx.lineTo(109, WATER_Y - 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3f6d8a'; ctx.fillRect(106, WATER_Y - 33, 30, 5);
  const night = state.phaseId === 'night' || state.phaseId === 'dusk';
  ctx.fillStyle = '#4a3220'; ctx.fillRect(150, WATER_Y - 118, 7, 112);
  ctx.fillRect(150, WATER_Y - 118, 34, 6);
  const flicker = 0.85 + 0.15 * Math.sin(time * 9) * Math.sin(time * 3.7);
  if (night) {
    const glow = ctx.createRadialGradient(178, WATER_Y - 96, 4, 178, WATER_Y - 96, 95);
    glow.addColorStop(0, `rgba(255,196,92,${0.55 * flicker})`);
    glow.addColorStop(1, 'rgba(255,196,92,0)');
    ctx.fillStyle = glow; ctx.fillRect(78, WATER_Y - 196, 200, 200);
  }
  ctx.fillStyle = '#2e2a26'; ctx.fillRect(166, WATER_Y - 112, 24, 32);
  ctx.fillStyle = night ? '#ffd76a' : '#cfd8d2'; ctx.fillRect(170, WATER_Y - 108, 16, 24);
  ctx.fillStyle = '#2e2a26'; ctx.beginPath();
  ctx.moveTo(163, WATER_Y - 112); ctx.lineTo(178, WATER_Y - 124); ctx.lineTo(193, WATER_Y - 112); ctx.closePath(); ctx.fill();

  // the fisher, leaning with the rod
  const fx = 238, fy = WATER_Y - 8;
  const lean = state.lean || 0;
  const bob = Math.sin(time * 1.8) * 1.6;
  ctx.save();
  ctx.translate(fx, fy + bob * 0.3);
  ctx.rotate(lean * 0.06);
  ctx.strokeStyle = '#33424f'; ctx.lineWidth = 11; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -52); ctx.lineTo(-9, -4); ctx.moveTo(0, -52); ctx.lineTo(15, -4); ctx.stroke();
  ctx.fillStyle = '#24313d';
  ctx.fillRect(-19, -8, 18, 7); ctx.fillRect(8, -8, 19, 7);
  const coat = ctx.createLinearGradient(0, -112, 0, -48);
  coat.addColorStop(0, '#d98a3d'); coat.addColorStop(1, '#b45f26');
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-16, -48); ctx.quadraticCurveTo(-19, -96, -8, -108);
  ctx.lineTo(14, -108); ctx.quadraticCurveTo(22, -84, 17, -48); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a4a1e'; ctx.fillRect(-16, -60, 34, 6);
  ctx.fillStyle = '#f0c297';
  ctx.beginPath(); ctx.arc(4, -122, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5e4022';
  ctx.beginPath(); ctx.ellipse(4, -133, 24, 6, -0.06, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(3, -140, 13, 9, 0, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#33424f';
  ctx.beginPath(); ctx.arc(11, -122, 2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#a86a3d'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(12, -116, 4, 0.3, 1.8); ctx.stroke();
  // arms to the rod grip
  ctx.strokeStyle = '#c97a32'; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(10, -98); ctx.lineTo(34, -82); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, -92); ctx.lineTo(26, -72); ctx.stroke();
  ctx.fillStyle = '#f0c297';
  ctx.beginPath(); ctx.arc(35, -81, 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(27, -71, 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // rod, bent by cast charge or fish tension
  const bend = state.rodBend || 0;
  const grip = { x: fx + 30, y: fy - 80 + bob * 0.3 };
  const tip = { x: ROD_TIP.x + bend * 26, y: ROD_TIP.y + Math.abs(bend) * 44 - (state.castLift || 0) * 46 };
  ctx.strokeStyle = '#4a3220'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(grip.x - 22, grip.y + 14); ctx.lineTo(grip.x, grip.y); ctx.stroke();
  ctx.strokeStyle = '#7a4a26'; ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(grip.x, grip.y);
  ctx.quadraticCurveTo((grip.x + tip.x) / 2 + 8, (grip.y + tip.y) / 2 - 16 + bend * 30, tip.x, tip.y);
  ctx.stroke();
  ctx.fillStyle = '#c9d4d8';
  ctx.beginPath(); ctx.arc(grip.x + 4, grip.y + 9, 7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#5e6d73'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(grip.x + 4, grip.y + 9, 7, 0, Math.PI * 2); ctx.stroke();
  return tip;
}

export function drawScene(ctx, state, time) {
  const blend = phaseBlend(state.dayProgress);
  const spot = SPOTS[state.spotIndex];
  drawSky(ctx, blend, time);
  drawWater(ctx, blend, spot, time);
  // ambient fish shadows cruising under the surface
  for (const s of state.shadows) {
    drawFish(ctx, s.fish, s.x, s.y, s.len, {
      flip: s.dir < 0, silhouette: true, alpha: 0.34,
      wag: Math.sin(time * 6 + s.phase) * 4,
    });
  }
  const tip = drawPierAndFisher(ctx, state, time);
  state.rodTipNow = tip;
  return blend;
}

export function panel(ctx, x, y, w, h, alpha = 0.88) {
  ctx.save();
  ctx.fillStyle = `rgba(16,34,48,${alpha})`;
  ctx.strokeStyle = 'rgba(255,214,140,0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

export function label(ctx, text, x, y, size = 16, color = '#f2e8d2', align = 'left', weight = 'bold') {
  ctx.save();
  ctx.font = `${weight} ${size}px Georgia, serif`;
  ctx.textAlign = align;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillText(text, x + 1.5, y + 1.5);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}
