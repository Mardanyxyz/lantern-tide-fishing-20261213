// Procedural fish portraits: each species drawn from its catalog colours and shape.
function bodyPath(ctx, len, hgt, shape) {
  const l = len / 2, h = hgt / 2;
  ctx.beginPath();
  if (shape === 'eel' || shape === 'ribbon') {
    ctx.moveTo(-l, 0);
    ctx.bezierCurveTo(-l * 0.4, -h, l * 0.4, -h * 0.7, l, -h * 0.15);
    ctx.bezierCurveTo(l * 0.4, h * 0.7, -l * 0.4, h, -l, 0);
  } else if (shape === 'round') {
    ctx.ellipse(0, 0, l, h, 0, 0, Math.PI * 2);
  } else if (shape === 'whale') {
    ctx.moveTo(-l, h * 0.1);
    ctx.bezierCurveTo(-l * 0.5, -h * 1.05, l * 0.55, -h * 0.95, l, -h * 0.1);
    ctx.bezierCurveTo(l * 0.6, h * 0.75, -l * 0.4, h * 0.85, -l, h * 0.1);
  } else {
    ctx.moveTo(-l, 0);
    ctx.bezierCurveTo(-l * 0.45, -h, l * 0.5, -h * 0.92, l, 0);
    ctx.bezierCurveTo(l * 0.5, h * 0.92, -l * 0.45, h, -l, 0);
  }
  ctx.closePath();
}

function tailFin(ctx, len, hgt, fish, wag) {
  const l = len / 2, h = hgt / 2;
  ctx.fillStyle = fish.fin;
  ctx.beginPath();
  const spread = fish.shape === 'whale' ? 0.55 : 1.05;
  ctx.moveTo(-l + 4, 0);
  ctx.lineTo(-l - len * 0.24, -h * spread + wag);
  ctx.lineTo(-l - len * 0.16, wag * 0.4);
  ctx.lineTo(-l - len * 0.24, h * spread + wag);
  ctx.closePath();
  ctx.fill();
}

function dorsalFin(ctx, len, hgt, fish) {
  const l = len / 2, h = hgt / 2;
  ctx.fillStyle = fish.fin;
  ctx.beginPath();
  if (fish.shape === 'ribbon') {
    ctx.moveTo(-l * 0.9, -h * 0.4);
    for (let i = 0; i <= 8; i++) {
      const x = -l * 0.9 + (len * 0.85 * i) / 8;
      ctx.lineTo(x, -h * (0.9 + 0.35 * Math.sin(i * 1.7)));
    }
    ctx.lineTo(l * 0.8, -h * 0.3);
  } else {
    ctx.moveTo(-l * 0.35, -h * 0.82);
    ctx.quadraticCurveTo(0, -h * 1.45, l * 0.42, -h * 0.78);
    ctx.quadraticCurveTo(0, -h * 0.62, -l * 0.35, -h * 0.82);
  }
  ctx.closePath();
  ctx.fill();
}

export function drawFish(ctx, fish, x, y, len, opts = {}) {
  const { flip = false, wag = 0, silhouette = false, alpha = 1 } = opts;
  const ratio = { slim: 0.30, deep: 0.52, round: 0.62, eel: 0.20, long: 0.34, ribbon: 0.24, whale: 0.46 }[fish.shape] || 0.4;
  const hgt = len * ratio;
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  ctx.rotate(opts.tilt || 0);
  ctx.globalAlpha = alpha;
  if (fish.glow && !silhouette) {
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, len * 0.75);
    glow.addColorStop(0, fish.glow + '55');
    glow.addColorStop(1, fish.glow + '00');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, len * 0.75, 0, Math.PI * 2); ctx.fill();
  }
  const paint = silhouette
    ? { ...fish, body: '#12303f', fin: '#0d2735', belly: '#12303f' }
    : fish;
  tailFin(ctx, len, hgt, paint, wag);
  dorsalFin(ctx, len, hgt, paint);
  const grad = ctx.createLinearGradient(0, -hgt / 2, 0, hgt / 2);
  grad.addColorStop(0, paint.body);
  grad.addColorStop(0.62, paint.body);
  grad.addColorStop(1, paint.belly);
  bodyPath(ctx, len, hgt, fish.shape);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.save();
  bodyPath(ctx, len, hgt, fish.shape);
  ctx.clip();
  if (fish.stripes && !silhouette) {
    ctx.fillStyle = fish.fin + 'aa';
    for (let i = 0; i < fish.stripes; i++) {
      const sx = -len * 0.32 + i * len * 0.13;
      ctx.beginPath();
      ctx.ellipse(sx, 0, len * 0.028, hgt * 0.55, 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (fish.spots && !silhouette) {
    ctx.fillStyle = 'rgba(20,30,25,0.35)';
    const spots = [[-0.25, -0.15], [-0.05, 0.12], [0.15, -0.2], [0.3, 0.08], [-0.38, 0.18], [0.02, -0.28]];
    for (const [sx, sy] of spots) {
      ctx.beginPath(); ctx.arc(sx * len, sy * hgt, len * 0.045, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (fish.patches && !silhouette) {
    ctx.fillStyle = fish.patches;
    for (const [sx, sy, r] of [[-0.18, -0.18, 0.16], [0.22, 0.1, 0.13], [0.02, 0.28, 0.1]]) {
      ctx.beginPath(); ctx.ellipse(sx * len, sy * hgt, r * len, r * hgt * 0.9, 0.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  // scale sheen
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.ellipse(len * 0.05, -hgt * 0.28, len * 0.34, hgt * 0.16, -0.08, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // pectoral fin
  ctx.fillStyle = paint.fin;
  ctx.beginPath();
  ctx.ellipse(len * 0.16, hgt * 0.24, len * 0.11, hgt * 0.2, 0.7 + wag * 0.01, 0, Math.PI * 2);
  ctx.fill();
  // gill + eye + mouth
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = Math.max(1.2, len * 0.012);
  ctx.beginPath(); ctx.arc(len * 0.3, 0, hgt * 0.42, -1.1, 1.1); ctx.stroke();
  const eyeX = len * 0.38, eyeY = -hgt * 0.14;
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(eyeX, eyeY, Math.max(2.4, len * 0.035), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#12222b';
  ctx.beginPath(); ctx.arc(eyeX + len * 0.012, eyeY, Math.max(1.4, len * 0.02), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.arc(len * 0.47, hgt * 0.08, len * 0.045, 0.4, 2.4); ctx.stroke();
  if (fish.glow && !silhouette) {
    ctx.fillStyle = fish.glow;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(-len * 0.3 + i * len * 0.16, hgt * 0.3, Math.max(1.6, len * 0.018), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}
