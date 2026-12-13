// Lantern Tide — a fisher's ledger. Cast, read the bite, ease off the surge, sell the day.
import { SPOTS, DAY_PHASES, FISH, RARITY_COLOR, rollFish, rollWeight, fishValue } from './fish-catalog.js';
import { drawFish } from './fish-art.js';
import { W, H, WATER_Y, drawScene, panel, label, phaseBlend } from './scene-art.js';
import { sfx, setMuted, isMuted } from './sound-bank.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry(Number(params.get('seed') || 20261213));

const UPGRADES = [
  { id: 'rod', name: 'Split-Cane Rod', icon: '🎣', desc: 'Longer, steadier casts', costs: [60, 140, 280] },
  { id: 'line', name: 'Braided Line', icon: '🧵', desc: 'Tension builds slower', costs: [50, 120, 240] },
  { id: 'lure', name: 'Glow Lure', icon: '✨', desc: 'Rarer fish, faster bites', costs: [70, 160, 320] },
  { id: 'lantern', name: 'Storm Lantern', icon: '🏮', desc: 'Wider bite window', costs: [45, 110, 220] },
];

const state = {
  spotIndex: 1, day: 1, dayProgress: 0.06, castsLeft: 14, quota: 150,
  coins: 35, dayEarned: 0, catchCount: 0, creel: [], log: [], best: null,
  gear: { rod: 0, line: 0, lure: 0, lantern: 0 },
  phase: 'idle', overlay: null, phaseId: 'dawn',
  charge: 0, chargeDir: 1, bobber: null, castT: 0, castFrom: null, castTo: null,
  waitT: 0, biteAt: 0, nibbleAt: 0, biteT: 0, candidate: null,
  hooked: null, tension: 0, distance: 0, stamina: 1, surgeState: 'calm', surgeT: 0,
  holding: false, lean: 0, rodBend: 0, castLift: 0, rodTipNow: { x: 296, y: 196 },
  message: 'Hold SPACE or mouse to charge your cast — release to throw.',
  messageT: 0, caughtCard: null, buttons: [], particles: [], floaters: [],
  shadows: [], reelClickT: 0, shake: 0,
};

function spot() { return SPOTS[state.spotIndex]; }
function creelValue() { return state.creel.reduce((s, c) => s + c.value, 0); }
function say(text) { state.message = text; state.messageT = 0; }

function spawnShadows() {
  const pool = FISH.filter((f) => f.spot === spot().id);
  state.shadows = Array.from({ length: 6 }, (_, i) => ({
    fish: pool[i % pool.length],
    x: 420 + rand() * 780, y: WATER_Y + 46 + rand() * 105,
    len: 52 + rand() * 78, dir: rand() > 0.5 ? 1 : -1,
    speed: 9 + rand() * 20, phase: rand() * 6.28,
  }));
}
spawnShadows();

function burst(x, y, color, n = 18, speed = 130) {
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2, v = speed * (0.3 + rand() * 0.9);
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 70,
      life: 0.55 + rand() * 0.5, t: 0, color, r: 1.6 + rand() * 2.6,
    });
  }
}
function floater(text, x, y, color = '#ffd76a', size = 24) {
  state.floaters.push({ text, x, y, color, size, t: 0 });
}

// ---------- the fishing loop ----------
function beginCharge() {
  if (state.phase !== 'idle' || state.overlay) return;
  if (state.castsLeft <= 0) { endDay(); return; }
  state.phase = 'charging';
  state.charge = 0; state.chargeDir = 1;
  say('Release to cast — the far water hides the big ones…');
}
function releaseCast() {
  if (state.phase !== 'charging') return;
  const power = state.charge;
  const reach = 430 + power * (620 + state.gear.rod * 55);
  state.castFrom = { ...state.rodTipNow };
  state.castTo = { x: Math.min(1215, reach), y: WATER_Y + 6 };
  state.castT = 0;
  state.phase = 'casting';
  state.castsLeft -= 1;
  state.dayProgress = Math.min(0.985, state.dayProgress + 1 / 15);
  sfx.castWhoosh();
  say(power > 0.85 ? 'A mighty throw!' : power > 0.45 ? 'Out she goes…' : 'A gentle plop near the pier.');
}
function landBobber() {
  state.bobber = { x: state.castTo.x, y: WATER_Y + 5 };
  state.phase = 'waiting';
  state.waitT = 0;
  const lureSpeed = 1 - state.gear.lure * 0.16;
  const spotWait = spot().id === 'wreck' ? 1.5 : spot().id === 'reeds' ? 0.72 : 1;
  state.biteAt = (2.2 + rand() * 4.2) * spotWait * lureSpeed;
  state.nibbleAt = state.biteAt * (0.35 + rand() * 0.3);
  state.candidate = rollFish(spot().id, state.phaseId, state.gear.lure, rand);
  burst(state.bobber.x, WATER_Y + 4, '#dff3ff', 22, 120);
  sfx.splash();
  say('Watch the bobber. Nibbles lie — strike only on the plunge!');
}
function strike() {
  if (state.phase === 'waiting') {
    say('Too soon! You yanked the lure away from a curious nose.');
    state.phase = 'idle'; state.bobber = null; state.candidate = null;
    burst(state.castTo.x, WATER_Y + 4, '#ffffff', 10, 80);
    checkDayEnd();
    return;
  }
  if (state.phase !== 'bite') return;
  const window = 0.85 + state.gear.lantern * 0.16;
  const frac = state.biteT / window;
  const fish = state.candidate;
  const kg = rollWeight(fish, rand);
  state.hooked = { fish, kg, value: fishValue(fish, kg), quality: frac < 0.34 ? 'PERFECT HOOK!' : frac < 0.7 ? 'Hooked!' : 'Barely hooked…' };
  state.phase = 'reeling';
  state.distance = 42 + (state.bobber.x - 430) / 13;
  state.stamina = fish.fight * (frac < 0.34 ? 0.68 : 1);
  state.tension = frac < 0.34 ? 22 : frac < 0.7 ? 38 : 56;
  state.surgeState = 'calm';
  state.surgeT = 1.6 + rand() * 1.6;
  state.shake = 0.35;
  if (frac < 0.34) sfx.hookPerfect(); else sfx.bite();
  burst(state.bobber.x, WATER_Y + 2, '#ffe9a8', 26, 160);
  floater(state.hooked.quality, state.bobber.x, WATER_Y - 66, frac < 0.34 ? '#ffd76a' : '#ffffff', 30);
  say(`${/^[AEIOU]/.test(fish.name) ? 'An' : 'A'} ${fish.name} is on! HOLD to reel — but ease off when it surges!`);
}
function landFish() {
  const c = state.hooked;
  state.catchCount += 1;
  state.creel.push(c);
  state.log.unshift({ ...c, day: state.day, phase: state.phaseId, spot: spot().name });
  if (!state.best || c.value > state.best.value) state.best = c;
  state.caughtCard = { ...c, t: 0 };
  state.phase = 'caught';
  state.bobber = null;
  burst(430, WATER_Y - 70, '#ffd76a', 34, 190);
  burst(430, WATER_Y - 30, '#bfe9ff', 24, 150);
  sfx.catchJingle(c.fish.rarity === 'rare' || c.fish.rarity === 'legend');
  say(`Catch #${state.catchCount} counted — ${c.fish.name}, ${c.kg.toFixed(1)} kg, worth ${c.value} coins.`);
}
function loseFish(why) {
  state.phase = 'idle';
  state.bobber = null;
  state.hooked = null;
  state.shake = 0.3;
  if (why === 'snap') { sfx.lineSnap(); say('SNAP! The line gave out. Ease off during a surge next time.'); }
  else say('It shook the hook and melted into the deep…');
  checkDayEnd();
}
function checkDayEnd() {
  if (state.castsLeft <= 0 && state.phase === 'idle') endDay();
}
function endDay() {
  state.overlay = 'dayend';
  sfx.dayBell();
}
function nextDay() {
  const sold = creelValue();
  state.coins += sold;
  state.dayEarned += sold;
  state.creel = [];
  state.day += 1;
  state.castsLeft = 14;
  state.dayProgress = 0.06;
  state.quota = Math.round(state.quota * 1.35);
  state.dayEarned = 0;
  state.overlay = null;
  state.phase = 'idle';
  say(`Day ${state.day}. The ledger opens at ${state.coins} coins. Quota: ${state.quota}.`);
}

// ---------- shop ----------
function buyGear(item) {
  const level = state.gear[item.id];
  if (level >= 3) { sfx.denied(); return; }
  const cost = item.costs[level];
  if (state.coins < cost) { sfx.denied(); say('Not enough coins — sell the creel first.'); return; }
  state.coins -= cost;
  state.gear[item.id] += 1;
  sfx.buy();
  say(`${item.name} upgraded to level ${level + 1}!`);
}
function sellCreel() {
  const value = creelValue();
  if (!value) { sfx.denied(); return; }
  state.coins += value;
  state.dayEarned += value;
  state.creel = [];
  sfx.coin();
  floater(`+${value} coins`, 1010, 120, '#ffd76a', 28);
  say(`Sold the day's catch for ${value} coins.`);
}

// ---------- update ----------
function update(dt, time) {
  const blend = phaseBlend(state.dayProgress);
  state.phaseId = blend.t > 0.5 ? blend.to.id : blend.from.id;
  state.messageT += dt;
  state.shake = Math.max(0, state.shake - dt * 1.4);
  for (const s of state.shadows) {
    s.x += s.dir * s.speed * dt;
    if (s.x > 1260) s.dir = -1;
    if (s.x < 360) s.dir = 1;
    s.y += Math.sin(time * 0.9 + s.phase) * 4 * dt;
  }
  state.particles = state.particles.filter((p) => {
    p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 330 * dt;
    return p.t < p.life;
  });
  state.floaters = state.floaters.filter((f) => { f.t += dt; f.y -= 34 * dt; return f.t < 1.7; });

  state.lean = 0; state.rodBend = 0; state.castLift = 0;
  if (state.phase === 'charging') {
    state.charge += state.chargeDir * dt * (0.95 - state.gear.rod * 0.08);
    if (state.charge >= 1) { state.charge = 1; state.chargeDir = -1; }
    if (state.charge <= 0) { state.charge = 0; state.chargeDir = 1; }
    state.castLift = state.charge;
    state.lean = -state.charge;
  } else if (state.phase === 'casting') {
    state.castT += dt / 0.92;
    const t = Math.min(1, state.castT);
    const x = state.castFrom.x + (state.castTo.x - state.castFrom.x) * t;
    const y = state.castFrom.y + (state.castTo.y - state.castFrom.y) * t - Math.sin(t * Math.PI) * 150;
    state.bobber = { x, y };
    state.lean = 0.7 * (1 - t);
    if (t >= 1) landBobber();
  } else if (state.phase === 'waiting') {
    state.waitT += dt;
    state.bobber.y = WATER_Y + 5 + Math.sin(time * 2.6) * 2.4;
    if (state.waitT >= state.nibbleAt && state.nibbleAt > 0) {
      state.nibbleAt = -1;
      state.bobber.y += 7;
      burst(state.bobber.x, WATER_Y + 3, '#ffffff', 7, 60);
      sfx.nibble();
      floater('…nibble…', state.bobber.x, WATER_Y - 34, '#cfe8ff', 19);
    }
    if (state.waitT >= state.biteAt) {
      state.phase = 'bite';
      state.biteT = 0;
      state.shake = 0.22;
      burst(state.bobber.x, WATER_Y + 2, '#ffffff', 20, 140);
      sfx.bite();
      floater('!', state.bobber.x, WATER_Y - 58, '#ffdf5e', 52);
      say('NOW! Strike!');
    }
  } else if (state.phase === 'bite') {
    state.biteT += dt;
    state.bobber.y = WATER_Y + 17 + Math.sin(time * 22) * 3;
    const window = 0.85 + state.gear.lantern * 0.16;
    if (state.biteT > window) {
      say('Too late — it tasted the hook and left.');
      state.phase = 'idle'; state.bobber = null; state.candidate = null;
      checkDayEnd();
    }
  } else if (state.phase === 'reeling') {
    const fish = state.hooked.fish;
    state.surgeT -= dt;
    if (state.surgeState === 'calm' && state.surgeT <= 0) {
      state.surgeState = 'warn'; state.surgeT = 0.75;
      sfx.surge();
      say('It is gathering itself — SURGE coming, ease off!');
    } else if (state.surgeState === 'warn' && state.surgeT <= 0) {
      state.surgeState = 'surge'; state.surgeT = 0.95 + fish.surge * 0.5;
      state.shake = 0.4;
    } else if (state.surgeState === 'surge' && state.surgeT <= 0) {
      state.surgeState = 'calm';
      state.surgeT = (1.7 + rand() * 1.9) * (1.25 - state.stamina * 0.5);
      say('It tires… reel now, steady and sure.');
    }
    const surging = state.surgeState === 'surge';
    if (state.holding) {
      const reelRate = 15.5 - fish.fight * 4.5 + state.gear.rod * 1.6;
      state.distance -= reelRate * dt * (surging ? 0.25 : 1);
      const tensionRate = (surging ? 46 * fish.surge : 15) * (1 - state.gear.line * 0.17);
      state.tension += tensionRate * dt;
      if (state.tension < 72 && !surging) state.stamina = Math.max(0, state.stamina - dt * 0.075);
      state.reelClickT -= dt;
      if (state.reelClickT <= 0) { state.reelClickT = 0.09; sfx.reelClick(); }
    } else {
      state.tension -= 34 * dt;
      state.distance += (surging ? 9.5 * fish.surge : 2.1) * dt * (0.35 + state.stamina);
    }
    if (surging && !state.holding) state.tension += 7 * dt;
    state.tension = Math.max(0, state.tension);
    state.distance = Math.max(0, Math.min(108, state.distance));
    state.rodBend = Math.min(1, state.tension / 85) * (surging ? 1.15 : 1);
    state.lean = state.rodBend;
    const fx = 360 + state.distance * 7.6;
    state.bobber = { x: fx, y: WATER_Y + 20 + fish.fight * 26 + Math.sin(time * 3.1) * 7 };
    if (rand() < dt * 7) burst(fx - 30, WATER_Y + 4, '#e8f6ff', 5, 95);
    if (state.tension >= 100) loseFish('snap');
    else if (state.distance <= 0.5) landFish();
  } else if (state.phase === 'caught') {
    state.caughtCard.t += dt;
    if (state.caughtCard.t > 3.4) {
      state.phase = 'idle'; state.caughtCard = null; state.hooked = null;
      checkDayEnd();
      if (state.phase === 'idle' && !state.overlay) {
        say(state.castsLeft > 0 ? 'Cast again — or press B for the shop, L for the log.' : 'The light is gone.');
      }
    }
  }
}

// ---------- drawing the play layer ----------
function drawLineAndBobber(time) {
  if (!state.bobber && state.phase !== 'charging') return;
  const tip = state.rodTipNow;
  const b = state.bobber;
  if (b) {
    const sag = state.phase === 'reeling' ? Math.max(0, 46 - state.tension * 0.55) : 58;
    ctx.strokeStyle = state.phase === 'reeling' && state.tension > 78 ? '#ff7a5e' : 'rgba(245,250,255,0.92)';
    ctx.lineWidth = state.phase === 'reeling' ? 2.2 : 1.6;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + b.x) / 2, Math.max(tip.y, b.y) + sag, b.x, b.y);
    ctx.stroke();
  }
  if (state.phase === 'waiting' || state.phase === 'bite') {
    // the interested shadow circling the lure
    const t = state.waitT / Math.max(0.1, state.biteAt);
    const sx = b.x - 120 + t * 105 + Math.sin(time * 2.2) * 16;
    drawFish(ctx, state.candidate, sx, WATER_Y + 52 + Math.sin(time * 3) * 7, 92, {
      silhouette: state.phase === 'waiting', alpha: state.phase === 'bite' ? 0.95 : 0.5,
      wag: Math.sin(time * 8) * 5, tilt: state.phase === 'bite' ? -0.35 : 0,
    });
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      const r = 12 + ((time * 26 + i * 15) % 44);
      ctx.globalAlpha = Math.max(0, 0.65 - r / 80);
      ctx.beginPath(); ctx.ellipse(b.x, WATER_Y + 7, r, r * 0.28, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // bobber
    ctx.fillStyle = '#e8e2d2';
    ctx.beginPath(); ctx.arc(b.x, b.y, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d94f30';
    ctx.beginPath(); ctx.arc(b.x, b.y, 8, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillRect(b.x - 1.6, b.y - 19, 3.2, 12);
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath(); ctx.arc(b.x, b.y - 20, 3.6, 0, Math.PI * 2); ctx.fill();
    if (state.phase === 'bite') {
      label(ctx, 'STRIKE!', b.x, WATER_Y - 92, 34, '#ffdf5e', 'center');
    }
  }
  if (state.phase === 'reeling' && state.hooked) {
    const fish = state.hooked.fish;
    const len = 105 + Math.min(120, state.hooked.kg * 13);
    const jump = Math.max(0, Math.sin(time * 2.4)) ** 6 * 58 * (1 - state.distance / 125);
    drawFish(ctx, fish, b.x, b.y - jump, len, {
      flip: true, wag: Math.sin(time * 11) * 9,
      tilt: -0.28 + Math.sin(time * 5.2) * 0.22 - jump * 0.004,
    });
    if (state.surgeState !== 'calm') {
      const warn = state.surgeState === 'warn';
      label(ctx, warn ? '⚠ SURGE INCOMING — EASE OFF!' : '💥 SURGING — LET IT RUN!',
        760, 118, 27, warn ? '#ffd76a' : '#ff8a6a', 'center');
    }
  }
  if (state.phase === 'charging') {
    // dotted cast preview arc
    const reach = Math.min(1215, 430 + state.charge * (620 + state.gear.rod * 55));
    ctx.fillStyle = 'rgba(217,95,38,0.95)';
    for (let i = 1; i < 16; i++) {
      const t = i / 16;
      const x = tip.x + (reach - tip.x) * t;
      const y = tip.y + (WATER_Y + 6 - tip.y) * t - Math.sin(t * Math.PI) * 150;
      ctx.beginPath(); ctx.arc(x, y, 4.6 - t * 1.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(reach, WATER_Y + 7, 30, 8, 0, 0, Math.PI * 2); ctx.stroke();
  }
}

function button(x, y, w, h, text, action, opts = {}) {
  state.buttons.push({ x, y, w, h, action });
  ctx.save();
  ctx.fillStyle = opts.active ? 'rgba(217,138,61,0.95)' : 'rgba(16,34,48,0.82)';
  ctx.strokeStyle = opts.active ? '#ffd76a' : 'rgba(255,214,140,0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 9); ctx.fill(); ctx.stroke();
  ctx.restore();
  label(ctx, text, x + w / 2, y + h / 2 + (opts.size || 15) * 0.36, opts.size || 15,
    opts.active ? '#fff7e0' : '#f2e8d2', 'center');
}

function drawHud() {
  state.buttons = [];
  const blend = phaseBlend(state.dayProgress);
  const phaseName = state.phaseId === 'night' ? 'Lantern Night' : DAY_PHASES.find((p) => p.id === state.phaseId).name;
  panel(ctx, 14, 12, 300, 66);
  label(ctx, '🏮 Lantern Tide', 28, 40, 23, '#ffd76a');
  label(ctx, `Day ${state.day} · ${phaseName} · ${state.castsLeft} casts left`, 28, 64, 15, '#cfe3d8');
  // day progress sun-track
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath(); ctx.roundRect(196, 28, 104, 8, 4); ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath(); ctx.roundRect(196, 28, 104 * state.dayProgress, 8, 4); ctx.fill();

  SPOTS.forEach((s, i) => {
    button(356 + i * 176, 14, 164, 40, `${s.key} · ${s.name}`, () => chooseSpot(i),
      { active: i === state.spotIndex, size: 15 });
  });
  label(ctx, spot().blurb, 620, 72, 14.5, '#e8f2e4', 'center', 'italic');

  panel(ctx, 916, 12, 350, 66);
  label(ctx, `🪙 ${state.coins} coins`, 932, 40, 20, '#ffd76a');
  label(ctx, `🎣 ${state.catchCount} caught · creel ${creelValue()}c`, 932, 64, 15.5, '#cfe3d8');
  label(ctx, `quota ${state.dayEarned + creelValue()}/${state.quota}`, 1250, 40, 15.5, '#9fd0a8', 'right');
  button(1096, 46, 74, 26, 'Shop [B]', () => { state.overlay = state.overlay === 'shop' ? null : 'shop'; }, { size: 13.5 });
  button(1178, 46, 74, 26, 'Log [L]', () => { state.overlay = state.overlay === 'log' ? null : 'log'; }, { size: 13.5 });

  // contextual hint bar
  panel(ctx, 330, 434, 620, 36, 0.78);
  label(ctx, state.message, 640, 457, 16.5, '#fff3d6', 'center');

  if (state.phase === 'charging') {
    panel(ctx, 440, 388, 400, 34);
    const grad = ctx.createLinearGradient(452, 0, 828, 0);
    grad.addColorStop(0, '#7fd08a'); grad.addColorStop(0.7, '#ffd76a'); grad.addColorStop(1, '#ff7a5e');
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.roundRect(452, 398, 376, 14, 7); ctx.fill();
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.roundRect(452, 398, 376 * state.charge, 14, 7); ctx.fill();
    label(ctx, 'CAST POWER', 640, 394, 12.5, '#cfe3d8', 'center');
  }
  if (state.phase === 'reeling' && state.hooked) {
    panel(ctx, 390, 372, 500, 54);
    label(ctx, 'LINE TENSION', 406, 392, 13, '#cfe3d8');
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.roundRect(406, 398, 468, 15, 7); ctx.fill();
    const tcol = state.tension > 78 ? '#ff5e4d' : state.tension > 55 ? '#ffb84d' : '#7fd08a';
    ctx.fillStyle = tcol;
    ctx.beginPath(); ctx.roundRect(406, 398, 468 * Math.min(1, state.tension / 100), 15, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath(); ctx.moveTo(406 + 468 * 0.78, 396); ctx.lineTo(406 + 468 * 0.78, 415); ctx.stroke();
    label(ctx, `fish stamina ${Math.round(state.stamina * 100)}% · ${Math.ceil(state.distance)}m out`,
      874, 392, 13.5, '#ffe9a8', 'right');
    label(ctx, state.holding ? 'REELING…' : 'hold SPACE / mouse to reel', 640, 392, 13.5, '#ffffff', 'center');
  }
}

function drawCaughtCard() {
  const c = state.caughtCard;
  if (!c) return;
  const pop = Math.min(1, c.t * 3.2);
  const scale = 0.7 + 0.3 * (1 - (1 - pop) ** 3);
  ctx.save();
  ctx.translate(640, 215); ctx.scale(scale, scale); ctx.translate(-640, -215);
  panel(ctx, 420, 96, 440, 238, 0.94);
  label(ctx, `CATCH #${state.catchCount} COUNTED ✓`, 640, 130, 19, '#9fd0a8', 'center');
  drawFish(ctx, c.fish, 640, 192, 205, { wag: Math.sin(c.t * 9) * 6 });
  label(ctx, c.fish.name, 640, 268, 31, RARITY_COLOR[c.fish.rarity], 'center');
  label(ctx, `${c.fish.rarity.toUpperCase()} · ${c.kg.toFixed(1)} kg · ${c.value} coins · ${spot().name}`,
    640, 296, 17, '#f2e8d2', 'center');
  label(ctx, `creel now worth ${creelValue()} coins — sell at the shop (B)`, 640, 320, 14.5, '#cfe3d8', 'center', 'italic');
  ctx.restore();
}

function drawShop() {
  ctx.fillStyle = 'rgba(6,18,28,0.55)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 290, 62, 700, 356, 0.97);
  label(ctx, 'The Tackle Shop — what the day was worth', 640, 102, 25, '#ffd76a', 'center');
  label(ctx, `coins ${state.coins} · creel ${state.creel.length} fish worth ${creelValue()}c · day total ${state.dayEarned + creelValue()}c / quota ${state.quota}c`,
    640, 130, 16.5, '#cfe3d8', 'center');
  button(470, 142, 340, 38, `Sell creel for ${creelValue()} coins`, sellCreel, { size: 17, active: creelValue() > 0 });
  UPGRADES.forEach((item, i) => {
    const x = 322 + (i % 2) * 338, y = 196 + Math.floor(i / 2) * 96;
    const level = state.gear[item.id];
    panel(ctx, x, y, 318, 84, 0.9);
    label(ctx, `${item.icon} ${item.name}`, x + 16, y + 30, 18, '#fff3d6');
    label(ctx, item.desc, x + 16, y + 54, 14, '#b9d2c2', 'left', 'italic');
    label(ctx, '●'.repeat(level) + '○'.repeat(3 - level), x + 16, y + 76, 15, '#ffd76a');
    if (level < 3) {
      button(x + 196, y + 40, 106, 34, `Buy ${item.costs[level]}c`, () => buyGear(item),
        { size: 15.5, active: state.coins >= item.costs[level] });
    } else {
      label(ctx, 'MAX', x + 248, y + 62, 17, '#9fd0a8', 'center');
    }
  });
  button(560, 388, 160, 0.1, '', () => {}); // spacer keeps button order stable
  state.buttons.pop();
  label(ctx, 'Press B or Esc to return to the water', 640, 410, 14.5, '#9db8a8', 'center', 'italic');
}

function drawLog() {
  ctx.fillStyle = 'rgba(6,18,28,0.55)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 340, 52, 600, 376, 0.97);
  label(ctx, "The Fisher's Ledger", 640, 92, 26, '#ffd76a', 'center');
  label(ctx, `${state.catchCount} fish counted · best: ${state.best ? `${state.best.fish.name} (${state.best.value}c)` : '—'} · day ${state.day} worth ${state.dayEarned + creelValue()}c`,
    640, 120, 15.5, '#cfe3d8', 'center');
  if (!state.log.length) {
    label(ctx, 'No catches yet. The first page waits for ink…', 640, 200, 18, '#e8f2e4', 'center', 'italic');
  }
  state.log.slice(0, 8).forEach((entry, i) => {
    const y = 156 + i * 33;
    drawFish(ctx, entry.fish, 420, y - 6, 74, {});
    label(ctx, entry.fish.name, 478, y, 17, RARITY_COLOR[entry.fish.rarity]);
    label(ctx, `${entry.kg.toFixed(1)} kg · ${entry.value}c · ${entry.spot} · ${entry.phase}`,
      900, y, 15, '#cfe3d8', 'right');
  });
  label(ctx, 'Press L or Esc to return to the water', 640, 410, 14.5, '#9db8a8', 'center', 'italic');
}

function drawDayEnd() {
  ctx.fillStyle = 'rgba(6,14,26,0.62)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 370, 84, 540, 312, 0.97);
  const total = state.dayEarned + creelValue();
  label(ctx, `🌙 Day ${state.day} is done`, 640, 140, 32, '#ffd76a', 'center');
  label(ctx, total >= state.quota ? 'Quota met — the lanterns approve. 🏮' : 'Short of quota — tomorrow, deeper water.',
    640, 176, 18, total >= state.quota ? '#9fd0a8' : '#ffb84d', 'center');
  label(ctx, `fish counted today: ${state.log.filter((e) => e.day === state.day).length}`, 640, 222, 19, '#f2e8d2', 'center');
  label(ctx, `creel to sell: ${creelValue()} coins`, 640, 254, 19, '#f2e8d2', 'center');
  label(ctx, `day's worth: ${total} / ${state.quota} coins`, 640, 286, 21, '#ffe9a8', 'center');
  button(510, 316, 260, 46, `Sell & start day ${state.day + 1} →`, nextDay, { size: 18, active: true });
}

// ---------- input ----------
function chooseSpot(i) {
  if (state.phase !== 'idle' && state.phase !== 'caught') {
    say('Finish this cast before moving spots.');
    return;
  }
  state.spotIndex = i;
  spawnShadows();
  say(`${spot().name}: ${spot().blurb}`);
}
function pressAction() {
  if (state.overlay) return;
  if (state.phase === 'idle') beginCharge();
  else if (state.phase === 'waiting' || state.phase === 'bite') strike();
  else if (state.phase === 'reeling') state.holding = true;
  else if (state.phase === 'caught') { state.caughtCard.t = 99; }
}
function releaseAction() {
  if (state.phase === 'charging') releaseCast();
  state.holding = false;
}
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === ' ' || k === 'enter') { e.preventDefault(); if (state.overlay === 'dayend' && k === 'enter') nextDay(); else pressAction(); }
  else if (k === '1' || k === '2' || k === '3') chooseSpot(Number(k) - 1);
  else if (k === 'a' || k === 'arrowleft') chooseSpot((state.spotIndex + 2) % 3);
  else if (k === 'd' || k === 'arrowright') chooseSpot((state.spotIndex + 1) % 3);
  else if (k === 'b') state.overlay = state.overlay === 'shop' ? null : (state.overlay ? state.overlay : 'shop');
  else if (k === 'l') state.overlay = state.overlay === 'log' ? null : (state.overlay ? state.overlay : 'log');
  else if (k === 'm') { setMuted(!isMuted()); say(isMuted() ? 'Sound off.' : 'Sound on.'); }
  else if (k === 'escape' && state.overlay !== 'dayend') state.overlay = null;
});
window.addEventListener('keyup', (e) => {
  if (e.key === ' ') releaseAction();
});
function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) };
}
canvas.addEventListener('mousedown', (e) => {
  const p = canvasPos(e);
  const hit = [...state.buttons].reverse().find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (hit) { hit.action(); return; }
  pressAction();
});
window.addEventListener('mouseup', releaseAction);

// ---------- screenshot presets: real states of the same game ----------
function preset(name) {
  const sturgeon = FISH.find((f) => f.id === 'sturgeon');
  const koi = FISH.find((f) => f.id === 'koi');
  const bream = FISH.find((f) => f.id === 'bream');
  const eel = FISH.find((f) => f.id === 'eel');
  const lanternfish = FISH.find((f) => f.id === 'lanternfish');
  state.catchCount = 7;
  state.coins = 164;
  state.dayEarned = 96;
  state.creel = [
    { fish: bream, kg: 1.8, value: 24 }, { fish: eel, kg: 2.1, value: 47 },
    { fish: lanternfish, kg: 0.8, value: 52 },
  ];
  state.log = [
    { fish: koi, kg: 2.6, value: 88, day: 1, phase: 'dawn', spot: 'Reed Shallows' },
    { fish: eel, kg: 2.1, value: 47, day: 1, phase: 'dusk', spot: 'Lantern Pier' },
    { fish: bream, kg: 1.8, value: 24, day: 1, phase: 'day', spot: 'Lantern Pier' },
  ];
  state.best = state.log[0];
  state.gear = { rod: 1, line: 1, lure: 1, lantern: 0 };
  if (name === 'hooked') {
    state.spotIndex = 1; state.dayProgress = 0.56; state.phaseId = 'dusk'; state.castsLeft = 6;
    state.phase = 'reeling';
    state.hooked = { fish: sturgeon, kg: 8.4, value: 168, quality: 'PERFECT HOOK!' };
    state.tension = 64; state.distance = 47; state.stamina = 0.52;
    state.surgeState = 'warn'; state.surgeT = 99; state.holding = true;
    state.bobber = { x: 360 + state.distance * 7.6, y: WATER_Y + 34 };
    state.rodBend = 0.75; state.lean = 0.75;
    say('An Old Sturgeon is on! HOLD to reel — but ease off when it surges!');
  } else if (name === 'cast') {
    state.spotIndex = 0; state.dayProgress = 0.1; state.castsLeft = 11;
    state.phase = 'charging'; state.charge = 0.78; state.castLift = 0.78; state.lean = -0.78;
    say('Release to cast — the far water hides the big ones…');
  } else if (name === 'catch') {
    state.spotIndex = 0; state.dayProgress = 0.16; state.castsLeft = 9;
    state.phase = 'caught';
    state.caughtCard = { fish: koi, kg: 2.6, value: 88, t: 1 };
    state.hooked = state.caughtCard;
    say('Catch #7 counted — Ember Koi, 2.6 kg, worth 88 coins.');
  } else if (name === 'shop') {
    state.spotIndex = 2; state.dayProgress = 0.8; state.castsLeft = 3; state.phaseId = 'night';
    state.overlay = 'shop';
    say('The day was worth 219 coins — gear up for the Moonwreck.');
  }
  spawnShadows();
}
if (params.get('shot')) preset(params.get('shot'));

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = now / 1000;
  if (!state.overlay && !params.get('shot')) update(dt, time);
  else {
    state.particles = state.particles.filter((p) => { p.t += dt; return p.t < p.life; });
    state.floaters = state.floaters.filter((f) => { f.t += dt; f.y -= 34 * dt; return f.t < 1.7; });
  }
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((rand() - 0.5) * state.shake * 14, (rand() - 0.5) * state.shake * 10);
  }
  drawScene(ctx, state, time);
  drawLineAndBobber(time);
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  drawHud();
  if (state.phase === 'caught') drawCaughtCard();
  if (state.overlay === 'shop') drawShop();
  if (state.overlay === 'log') drawLog();
  if (state.overlay === 'dayend') drawDayEnd();
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.7);
    label(ctx, f.text, f.x, f.y, f.size, f.color, 'center');
  }
  ctx.globalAlpha = 1;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
