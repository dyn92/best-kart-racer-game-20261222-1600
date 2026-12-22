// All the game's art is drawn with canvas paths at runtime: karts seen
// from behind, and the roadside dressing for each of the four zones.
// No image files, so every screenshot is the game's own code rendering.

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function circle(ctx, x, y, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}
function tri(ctx, x1, y1, x2, y2, x3, y3, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3);
  ctx.closePath(); ctx.fill();
}

// A kart from behind, centred on (x, y) at the ground, w pixels wide.
// opts: tilt (radians), boost 0..1, shield, spin (radians), name, bounce.
export function drawKart(ctx, paint, x, y, w, opts = {}) {
  const h = w * 0.78;
  ctx.save();
  ctx.translate(x, y - (opts.bounce || 0));
  ctx.rotate((opts.tilt || 0) + (opts.spin || 0));

  // Shadow stays on the ground even when the kart hops.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(0, h * 0.04, w * 0.52, h * 0.10, 0, 0, Math.PI * 2); ctx.fill();

  if (opts.boost > 0) {
    for (const side of [-1, 1]) {
      const fx = side * w * 0.20;
      const fl = h * (0.20 + opts.boost * 0.30) * (0.85 + Math.random() * 0.3);
      tri(ctx, fx - w * 0.07, -h * 0.10, fx + w * 0.07, -h * 0.10, fx, -h * 0.10 + fl, '#ff7b00');
      tri(ctx, fx - w * 0.04, -h * 0.10, fx + w * 0.04, -h * 0.10, fx, -h * 0.10 + fl * 0.65, '#ffd23f');
    }
  }

  // Rear wheels, fat and proud of the bodywork.
  for (const side of [-1, 1]) {
    const wx = side * w * 0.40;
    ctx.fillStyle = '#17171c';
    rr(ctx, wx - w * 0.115, -h * 0.34, w * 0.23, h * 0.36, w * 0.07); ctx.fill();
    ctx.fillStyle = '#2c2c34';
    rr(ctx, wx - w * 0.115, -h * 0.34, w * 0.23, h * 0.10, w * 0.05); ctx.fill();
    circle(ctx, wx, -h * 0.16, w * 0.055, paint.trim);
    circle(ctx, wx, -h * 0.16, w * 0.026, '#e8e8e8');
  }
  // Front wheels peeking out.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#1d1d23';
    rr(ctx, side * w * 0.30 - w * 0.07, -h * 0.40, w * 0.14, h * 0.24, w * 0.05); ctx.fill();
  }

  // Chassis and rear bodywork.
  ctx.fillStyle = paint.body;
  rr(ctx, -w * 0.38, -h * 0.46, w * 0.76, h * 0.34, w * 0.10); ctx.fill();
  ctx.fillStyle = paint.trim;
  rr(ctx, -w * 0.38, -h * 0.24, w * 0.76, h * 0.10, w * 0.04); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  rr(ctx, -w * 0.34, -h * 0.45, w * 0.68, h * 0.07, w * 0.03); ctx.fill();
  // Exhausts.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#8d99ae';
    rr(ctx, side * w * 0.20 - w * 0.045, -h * 0.17, w * 0.09, h * 0.09, w * 0.03); ctx.fill();
    circle(ctx, side * w * 0.20, -h * 0.125, w * 0.028, '#22222a');
  }
  // Number plate.
  ctx.fillStyle = '#fffdf5';
  rr(ctx, -w * 0.11, -h * 0.40, w * 0.22, h * 0.17, w * 0.03); ctx.fill();
  ctx.fillStyle = '#22222a';
  ctx.font = `900 ${Math.max(6, w * 0.13)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(opts.number ?? 7), 0, -h * 0.315);

  // Seat, driver torso, arms to the wheel.
  ctx.fillStyle = '#26262e';
  rr(ctx, -w * 0.20, -h * 0.66, w * 0.40, h * 0.30, w * 0.09); ctx.fill();
  ctx.fillStyle = paint.trim;
  rr(ctx, -w * 0.165, -h * 0.72, w * 0.33, h * 0.30, w * 0.10); ctx.fill();
  ctx.strokeStyle = paint.skin || '#a9714b';
  ctx.lineWidth = w * 0.075;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * w * 0.15, -h * 0.64);
    ctx.quadraticCurveTo(side * w * 0.30, -h * 0.58, side * w * 0.24, -h * 0.47);
    ctx.stroke();
  }
  // Spoiler on two struts.
  ctx.fillStyle = '#26262e';
  ctx.fillRect(-w * 0.26, -h * 0.62, w * 0.05, h * 0.18);
  ctx.fillRect(w * 0.21, -h * 0.62, w * 0.05, h * 0.18);
  ctx.fillStyle = paint.body;
  rr(ctx, -w * 0.44, -h * 0.70, w * 0.88, h * 0.09, w * 0.04); ctx.fill();
  ctx.fillStyle = paint.trim;
  rr(ctx, -w * 0.44, -h * 0.70, w * 0.88, h * 0.035, w * 0.02); ctx.fill();

  // Helmet with a centre stripe and visor shadow at the back.
  const hy = -h * 0.84;
  circle(ctx, 0, hy, w * 0.185, paint.helmet);
  ctx.fillStyle = paint.body;
  ctx.beginPath();
  ctx.arc(0, hy, w * 0.185, Math.PI * 1.18, Math.PI * 1.82);
  ctx.lineTo(w * 0.07, hy + w * 0.10);
  ctx.lineTo(-w * 0.07, hy + w * 0.10);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.ellipse(-w * 0.07, hy - w * 0.08, w * 0.055, w * 0.035, -0.6, 0, Math.PI * 2); ctx.fill();

  if (opts.shield) {
    ctx.strokeStyle = 'rgba(140,225,255,0.9)';
    ctx.lineWidth = Math.max(2, w * 0.02);
    ctx.fillStyle = 'rgba(140,225,255,0.16)';
    ctx.beginPath(); ctx.arc(0, -h * 0.48, w * 0.58, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.arc(0, -h * 0.48, w * 0.58, Math.PI * 1.15, Math.PI * 1.55); ctx.stroke();
  }
  ctx.restore();

  if (opts.name && w > 46) {
    ctx.font = `800 ${Math.min(21, Math.max(10, w * 0.11))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    const tw = ctx.measureText(opts.name).width + 12;
    ctx.fillStyle = 'rgba(10,10,20,0.55)';
    rr(ctx, x - tw / 2, y - h - w * 0.16, tw, w * 0.20, 6); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textBaseline = 'middle';
    ctx.fillText(opts.name, x, y - h - w * 0.055);
  }
}

// Item box: a spinning golden crate with a question mark, bobbing.
export function drawItemBox(ctx, x, y, w, time, spinPhase) {
  const bob = Math.sin(time * 3 + spinPhase) * w * 0.10;
  const squash = 0.72 + Math.abs(Math.cos(time * 2.4 + spinPhase)) * 0.28;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(0, w * 0.55 - bob, w * 0.42, w * 0.10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.scale(squash, 1);
  const grad = ctx.createLinearGradient(-w / 2, -w / 2, w / 2, w / 2);
  grad.addColorStop(0, '#ffe66d'); grad.addColorStop(0.55, '#ffb703'); grad.addColorStop(1, '#fb8500');
  ctx.fillStyle = grad;
  rr(ctx, -w / 2, -w / 2, w, w, w * 0.16); ctx.fill();
  ctx.strokeStyle = '#fff3b0';
  ctx.lineWidth = Math.max(1.5, w * 0.045);
  rr(ctx, -w / 2, -w / 2, w, w, w * 0.16); ctx.stroke();
  ctx.fillStyle = '#7c2d12';
  ctx.font = `900 ${w * 0.72}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, w * 0.04);
  ctx.restore();
}

export function drawCoconut(ctx, x, y, w) {
  circle(ctx, x, y - w * 0.32, w * 0.36, '#6f4518');
  circle(ctx, x - w * 0.10, y - w * 0.44, w * 0.10, '#8a5a3b');
  circle(ctx, x - w * 0.09, y - w * 0.36, w * 0.045, '#3b2310');
  circle(ctx, x + w * 0.09, y - w * 0.36, w * 0.045, '#3b2310');
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(x, y, w * 0.4, w * 0.09, 0, 0, Math.PI * 2); ctx.fill();
}

// Roadside dressing. (x, y) is the ground point, s the height in pixels.
export function drawScenery(ctx, kind, x, y, s, time = 0) {
  ctx.save();
  ctx.translate(x, y);
  const u = s / 100; // one design unit
  ctx.fillStyle = 'rgba(0,0,0,0.20)';
  ctx.beginPath(); ctx.ellipse(0, 0, 26 * u, 5 * u, 0, 0, Math.PI * 2); ctx.fill();

  switch (kind) {
    case 'palm': {
      ctx.strokeStyle = '#8a5a3b'; ctx.lineWidth = 7 * u; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(8 * u, -45 * u, 20 * u, -78 * u); ctx.stroke();
      ctx.strokeStyle = '#2d9d5f'; ctx.lineWidth = 5 * u;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.4;
        ctx.beginPath(); ctx.moveTo(20 * u, -78 * u);
        ctx.quadraticCurveTo(20 * u + Math.cos(a) * 26 * u, -78 * u + Math.sin(a) * 14 * u - 8 * u,
          20 * u + Math.cos(a) * 40 * u, -78 * u + Math.sin(a) * 22 * u + 10 * u);
        ctx.stroke();
      }
      circle(ctx, 16 * u, -72 * u, 5 * u, '#6f4518');
      circle(ctx, 25 * u, -71 * u, 5 * u, '#6f4518');
      break;
    }
    case 'tree': {
      ctx.fillStyle = '#5d3a1a'; ctx.fillRect(-5 * u, -42 * u, 10 * u, 42 * u);
      circle(ctx, 0, -68 * u, 30 * u, '#1b6a43');
      circle(ctx, -22 * u, -50 * u, 20 * u, '#238155');
      circle(ctx, 22 * u, -52 * u, 21 * u, '#2d9d5f');
      circle(ctx, -8 * u, -78 * u, 7 * u, '#57cc7a');
      break;
    }
    case 'fern': {
      ctx.strokeStyle = '#2d9d5f'; ctx.lineWidth = 4 * u; ctx.lineCap = 'round';
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(i * 9 * u, -26 * u, i * 15 * u, -12 * u - Math.abs(i) * -3 * u);
        ctx.stroke();
      }
      break;
    }
    case 'flower': {
      for (const [fx, c] of [[-14, '#ef476f'], [0, '#ffd166'], [14, '#f72585'], [-7, '#ff9770'], [8, '#c77dff']]) {
        ctx.strokeStyle = '#2d9d5f'; ctx.lineWidth = 2.5 * u;
        ctx.beginPath(); ctx.moveTo(fx * u, 0); ctx.lineTo(fx * u, -16 * u); ctx.stroke();
        circle(ctx, fx * u, -20 * u, 6 * u, c);
        circle(ctx, fx * u, -20 * u, 2.4 * u, '#fff6e5');
      }
      break;
    }
    case 'totem': {
      const cols = ['#bc4749', '#f2a65a', '#386641', '#6a4c93'];
      cols.forEach((c, i) => {
        ctx.fillStyle = c;
        rr(ctx, -13 * u, (-26 - i * 24) * u, 26 * u, 25 * u, 4 * u); ctx.fill();
        circle(ctx, -5 * u, (-15 - i * 24) * u, 2.6 * u, '#fff6e5');
        circle(ctx, 5 * u, (-15 - i * 24) * u, 2.6 * u, '#fff6e5');
      });
      tri(ctx, -16 * u, -122 * u, 16 * u, -122 * u, 0, -140 * u, '#386641');
      break;
    }
    case 'lighthouse': {
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 ? '#e63946' : '#fff6e5';
        const wTop = (30 - i * 3) * u, wBot = (33 - i * 3) * u;
        ctx.beginPath();
        ctx.moveTo(-wBot / 2, -i * 26 * u); ctx.lineTo(wBot / 2, -i * 26 * u);
        ctx.lineTo(wTop / 2, -(i + 1) * 26 * u); ctx.lineTo(-wTop / 2, -(i + 1) * 26 * u);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#22222a'; ctx.fillRect(-13 * u, -142 * u, 26 * u, 13 * u);
      circle(ctx, 0, -135 * u, 7 * u, '#ffe66d');
      tri(ctx, -16 * u, -142 * u, 16 * u, -142 * u, 0, -160 * u, '#e63946');
      const beam = 0.10 + 0.05 * Math.sin(time * 1.4);
      ctx.fillStyle = `rgba(255,230,109,${beam})`;
      tri(ctx, 0, -135 * u, 190 * u, -165 * u, 190 * u, -105 * u, ctx.fillStyle);
      break;
    }
    case 'boat': {
      ctx.fillStyle = '#8a5a3b';
      ctx.beginPath(); ctx.moveTo(-34 * u, -8 * u); ctx.lineTo(34 * u, -8 * u);
      ctx.lineTo(22 * u, 4 * u); ctx.lineTo(-22 * u, 4 * u); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#5d3a1a'; ctx.lineWidth = 3.5 * u;
      ctx.beginPath(); ctx.moveTo(0, -8 * u); ctx.lineTo(0, -74 * u); ctx.stroke();
      tri(ctx, 2 * u, -72 * u, 2 * u, -14 * u, 30 * u, -14 * u, '#fff6e5');
      tri(ctx, -2 * u, -64 * u, -2 * u, -14 * u, -24 * u, -14 * u, '#ffd166');
      break;
    }
    case 'crate': {
      ctx.fillStyle = '#b07d4f'; ctx.fillRect(-22 * u, -34 * u, 44 * u, 34 * u);
      ctx.strokeStyle = '#7c4a2d'; ctx.lineWidth = 3 * u;
      ctx.strokeRect(-22 * u, -34 * u, 44 * u, 34 * u);
      ctx.beginPath(); ctx.moveTo(-22 * u, -34 * u); ctx.lineTo(22 * u, 0);
      ctx.moveTo(22 * u, -34 * u); ctx.lineTo(-22 * u, 0); ctx.stroke();
      ctx.fillStyle = '#c98f5e'; ctx.fillRect(-14 * u, -58 * u, 30 * u, 24 * u);
      ctx.strokeRect(-14 * u, -58 * u, 30 * u, 24 * u);
      break;
    }
    case 'lamp': {
      ctx.strokeStyle = '#2b2d42'; ctx.lineWidth = 4.5 * u;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -72 * u);
      ctx.quadraticCurveTo(0, -84 * u, 16 * u, -84 * u); ctx.stroke();
      const glow = ctx.createRadialGradient(18 * u, -80 * u, 2, 18 * u, -80 * u, 30 * u);
      glow.addColorStop(0, 'rgba(255,230,150,0.85)');
      glow.addColorStop(1, 'rgba(255,230,150,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(18 * u, -80 * u, 30 * u, 0, Math.PI * 2); ctx.fill();
      circle(ctx, 18 * u, -80 * u, 6 * u, '#ffe66d');
      break;
    }
    case 'flag': {
      ctx.strokeStyle = '#e8e8e8'; ctx.lineWidth = 3.5 * u;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -88 * u); ctx.stroke();
      const wave = Math.sin(time * 6 + x * 0.01) * 4 * u;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
        ctx.fillStyle = (r + c) % 2 ? '#17171c' : '#fffdf5';
        ctx.fillRect(c * 9 * u, (-88 + r * 9) * u + (c === 3 ? wave : wave * c / 3), 9 * u, 9 * u);
      }
      break;
    }
    case 'cactus': {
      ctx.fillStyle = '#2d9d5f';
      rr(ctx, -8 * u, -74 * u, 16 * u, 74 * u, 8 * u); ctx.fill();
      rr(ctx, -26 * u, -52 * u, 11 * u, 30 * u, 5 * u); ctx.fill();
      rr(ctx, -26 * u, -30 * u, 20 * u, 10 * u, 5 * u); ctx.fill();
      rr(ctx, 15 * u, -62 * u, 11 * u, 34 * u, 5 * u); ctx.fill();
      rr(ctx, 6 * u, -36 * u, 20 * u, 10 * u, 5 * u); ctx.fill();
      circle(ctx, 0, -78 * u, 6 * u, '#ef476f');
      break;
    }
    case 'rock': {
      ctx.fillStyle = '#8d99ae';
      ctx.beginPath(); ctx.moveTo(-30 * u, 0); ctx.lineTo(-18 * u, -30 * u);
      ctx.lineTo(2 * u, -42 * u); ctx.lineTo(24 * u, -24 * u); ctx.lineTo(30 * u, 0);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#a8b4c4';
      ctx.beginPath(); ctx.moveTo(-18 * u, -30 * u); ctx.lineTo(2 * u, -42 * u);
      ctx.lineTo(8 * u, -18 * u); ctx.lineTo(-8 * u, -12 * u); ctx.closePath(); ctx.fill();
      break;
    }
    case 'dune': {
      ctx.fillStyle = '#f2cc8f';
      ctx.beginPath(); ctx.moveTo(-70 * u, 0);
      ctx.quadraticCurveTo(-10 * u, -38 * u, 70 * u, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#e0b95c'; ctx.lineWidth = 3 * u;
      ctx.beginPath(); ctx.moveTo(-40 * u, -8 * u);
      ctx.quadraticCurveTo(0, -30 * u, 44 * u, -6 * u); ctx.stroke();
      break;
    }
    case 'bones': {
      ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 4 * u; ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc((i - 1.5) * 20 * u, 6 * u, 22 * u, Math.PI * 1.08, Math.PI * 1.92);
        ctx.stroke();
      }
      break;
    }
    case 'sign': {
      ctx.fillStyle = '#5d3a1a'; ctx.fillRect(-3 * u, -56 * u, 6 * u, 56 * u);
      ctx.fillStyle = '#bc4749';
      rr(ctx, -23 * u, -82 * u, 46 * u, 27 * u, 5 * u); ctx.fill();
      ctx.strokeStyle = '#fff6e5'; ctx.lineWidth = 2.5 * u;
      rr(ctx, -23 * u, -82 * u, 46 * u, 27 * u, 5 * u); ctx.stroke();
      ctx.fillStyle = '#fff6e5';
      ctx.font = `900 ${13.5 * u}px system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('GP →', 0, -68 * u);
      break;
    }
    case 'neon': {
      ctx.fillStyle = '#1c1b4b'; ctx.fillRect(-24 * u, -110 * u, 48 * u, 110 * u);
      const hues = ['#00f5d4', '#f15bb5', '#fee440'];
      hues.forEach((c, i) => {
        ctx.strokeStyle = c; ctx.lineWidth = 3 * u;
        ctx.shadowColor = c; ctx.shadowBlur = 12 * u;
        rr(ctx, -18 * u, (-102 + i * 32) * u, 36 * u, 24 * u, 4 * u); ctx.stroke();
      });
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fee440';
      ctx.font = `900 ${15 * u}px system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('KART', 0, -90 * u);
      ctx.fillText('BAR', 0, -58 * u);
      ctx.fillText('24H', 0, -26 * u);
      break;
    }
    case 'tower': {
      ctx.fillStyle = '#232946'; ctx.fillRect(-26 * u, -150 * u, 52 * u, 150 * u);
      for (let r = 0; r < 7; r++) for (let c = 0; c < 3; c++) {
        ctx.fillStyle = (r * 3 + c + Math.floor(time)) % 4 === 0 ? '#3a3f5c' : '#ffe66d';
        ctx.fillRect((-18 + c * 14) * u, (-140 + r * 19) * u, 9 * u, 12 * u);
      }
      circle(ctx, 0, -158 * u, 4 * u, '#f15bb5');
      break;
    }
    default: {
      circle(ctx, 0, -30 * u, 26 * u, '#2d9d5f');
      ctx.fillStyle = '#5d3a1a'; ctx.fillRect(-4 * u, -16 * u, 8 * u, 16 * u);
    }
  }
  ctx.restore();
}
