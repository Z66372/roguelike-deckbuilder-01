// All painting: the drowned-coast scene, the keeper, ten enemy silhouettes,
// tide-cards with painted windows, map glyphs and HUD primitives.
// Everything is canvas vector work — no image assets, no fonts fetched.

export const W = 1280, H = 800;

export const TYPE_COLORS = { attack: '#c8433c', skill: '#2e7d8c', power: '#7a4fa3' };
export const RARITY_COLORS = { starter: '#9db4c0', common: '#cfd8dc', uncommon: '#6fc3df', rare: '#ffd76a' };

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function text(ctx, str, x, y, { size = 16, color = '#eaf4f8', align = 'center', weight = 600, font = 'Georgia, serif', alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}

export function wrapText(ctx, str, x, y, maxWidth, lineHeight, opts = {}) {
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    ctx.font = `${opts.weight || 500} ${opts.size || 14}px ${opts.font || 'Georgia, serif'}`;
    if (ctx.measureText(trial).width > maxWidth && line) { lines.push(line); line = word; }
    else line = trial;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => text(ctx, l, x, y + i * lineHeight, opts));
  return lines.length;
}

// Deterministic pseudo-random from an integer, for stars and foam flecks.
function hash(n) { let x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

// ---- the scene -------------------------------------------------------------
export function drawScene(ctx, time, { title = false, dim = 0 } = {}) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#071a30'); sky.addColorStop(0.45, '#0d3350');
  sky.addColorStop(0.72, '#17536b'); sky.addColorStop(1, '#0a2e42');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

  // stars
  for (let i = 0; i < 130; i++) {
    const sx = hash(i) * W, sy = hash(i + 500) * 380;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * 0.7 + i));
    ctx.fillStyle = `rgba(220,240,255,${0.5 * tw * (1 - sy / 500)})`;
    ctx.fillRect(sx, sy, hash(i + 900) > 0.85 ? 2.4 : 1.4, 1.4);
  }
  // moon + halo
  const mx = title ? 1030 : 1120, my = title ? 130 : 96, mr = title ? 52 : 38;
  const halo = ctx.createRadialGradient(mx, my, mr * 0.4, mx, my, mr * 4.2);
  halo.addColorStop(0, 'rgba(240,248,220,0.35)'); halo.addColorStop(1, 'rgba(240,248,220,0)');
  ctx.fillStyle = halo; ctx.fillRect(mx - mr * 4.2, my - mr * 4.2, mr * 8.4, mr * 8.4);
  ctx.fillStyle = '#f4f1dc';
  ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(190,196,170,0.5)';
  for (const [dx, dy, r] of [[-0.3, -0.2, 0.16], [0.25, 0.3, 0.12], [0.05, -0.45, 0.09]]) {
    ctx.beginPath(); ctx.arc(mx + dx * mr, my + dy * mr, r * mr, 0, Math.PI * 2); ctx.fill();
  }

  // distant headlands
  ctx.fillStyle = '#0b2a40';
  ctx.beginPath(); ctx.moveTo(0, 470);
  for (let x = 0; x <= W; x += 80) ctx.lineTo(x, 440 + hash(x) * 46);
  ctx.lineTo(W, 560); ctx.lineTo(0, 560); ctx.closePath(); ctx.fill();

  drawLighthouse(ctx, time, title ? 250 : 150, title ? 560 : 520, title ? 1.5 : 0.92);

  // sea
  const sea = ctx.createLinearGradient(0, 500, 0, H);
  sea.addColorStop(0, '#124a63'); sea.addColorStop(1, '#062336');
  ctx.fillStyle = sea; ctx.fillRect(0, 505, W, H - 505);
  // moon glitter path
  for (let i = 0; i < 70; i++) {
    const gy = 515 + hash(i + 40) * 250;
    const spread = 26 + (gy - 515) * 0.35;
    const gx = mx + (hash(i + 80) - 0.5) * 2 * spread + Math.sin(time * 1.6 + i) * 4;
    ctx.fillStyle = `rgba(244,241,220,${0.10 + hash(i) * 0.22})`;
    ctx.fillRect(gx, gy, 8 + hash(i + 7) * 22, 2);
  }
  // rolling wave lines
  for (let row = 0; row < 7; row++) {
    const wy = 528 + row * 38;
    ctx.strokeStyle = `rgba(160,220,235,${0.16 - row * 0.014})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 16) {
      const yy = wy + Math.sin(x * 0.012 + time * (0.9 + row * 0.12) + row * 2.1) * 5;
      x === 0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // foreground rock shelf the fight stands on
  ctx.fillStyle = '#10222e';
  ctx.beginPath();
  ctx.moveTo(0, 640);
  for (let x = 0; x <= W; x += 64) ctx.lineTo(x, 618 + hash(x + 31) * 30);
  ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(120,190,205,0.10)';
  ctx.beginPath();
  ctx.moveTo(0, 640);
  for (let x = 0; x <= W; x += 64) ctx.lineTo(x, 618 + hash(x + 31) * 30);
  ctx.lineTo(W, 656); ctx.lineTo(0, 668); ctx.closePath(); ctx.fill();
  // foam at the rock lip
  ctx.strokeStyle = 'rgba(230,248,252,0.5)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 14) {
    const yy = 632 + Math.sin(x * 0.02 + time * 1.8) * 4 + hash(Math.floor(x / 64) + 31) * 22;
    x === 0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
  }
  ctx.stroke();

  if (dim > 0) { ctx.fillStyle = `rgba(3,14,24,${dim})`; ctx.fillRect(0, 0, W, H); }
}

export function drawLighthouse(ctx, time, x, baseY, s) {
  ctx.save();
  ctx.translate(x, baseY); ctx.scale(s, s);
  // rock
  ctx.fillStyle = '#0d2436';
  ctx.beginPath(); ctx.moveTo(-95, 40); ctx.lineTo(-40, -6); ctx.lineTo(45, -6); ctx.lineTo(100, 40); ctx.closePath(); ctx.fill();
  // tower, banded
  const bands = ['#e8e2d2', '#b6453a', '#e8e2d2', '#b6453a', '#e8e2d2'];
  for (let i = 0; i < bands.length; i++) {
    const y0 = -8 - i * 44, w0 = 30 - i * 2.6, w1 = 30 - (i + 1) * 2.6;
    ctx.fillStyle = bands[i];
    ctx.beginPath();
    ctx.moveTo(-w0, y0); ctx.lineTo(w0, y0); ctx.lineTo(w1, y0 - 44); ctx.lineTo(-w1, y0 - 44);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(10,30,45,0.25)';
    ctx.fillRect(0, y0 - 44, w1, 44);
  }
  // gallery + lamp room
  ctx.fillStyle = '#1b2f3f'; ctx.fillRect(-24, -240, 48, 8);
  ctx.fillStyle = '#ffd76a'; ctx.fillRect(-13, -262, 26, 24);
  ctx.fillStyle = '#1b2f3f';
  ctx.beginPath(); ctx.moveTo(-20, -262); ctx.lineTo(0, -284); ctx.lineTo(20, -262); ctx.closePath(); ctx.fill();
  // sweeping beam
  const ang = Math.sin(time * 0.22) * 0.5;
  ctx.save();
  ctx.translate(0, -250); ctx.rotate(ang);
  const beam = ctx.createLinearGradient(0, 0, 560, 0);
  beam.addColorStop(0, 'rgba(255,230,160,0.34)'); beam.addColorStop(1, 'rgba(255,230,160,0)');
  ctx.fillStyle = beam;
  ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(560, -64); ctx.lineTo(560, 84); ctx.closePath(); ctx.fill();
  ctx.restore();
  const glow = ctx.createRadialGradient(0, -250, 2, 0, -250, 60);
  glow.addColorStop(0, 'rgba(255,226,150,0.75)'); glow.addColorStop(1, 'rgba(255,226,150,0)');
  ctx.fillStyle = glow; ctx.fillRect(-60, -310, 120, 120);
  ctx.restore();
}

// ---- the keeper ------------------------------------------------------------
export function drawKeeper(ctx, x, y, s, time, flash = 0) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const bob = Math.sin(time * 1.7) * 2;
  ctx.translate(0, bob);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 4, 42, 9, 0, 0, Math.PI * 2); ctx.fill();
  // coat
  const coat = ctx.createLinearGradient(0, -150, 0, 0);
  coat.addColorStop(0, flash > 0 ? '#a33' : '#274b63'); coat.addColorStop(1, '#122c3f');
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-26, 0); ctx.quadraticCurveTo(-34, -80, -18, -118);
  ctx.quadraticCurveTo(0, -132, 18, -118);
  ctx.quadraticCurveTo(34, -80, 27, 0);
  ctx.quadraticCurveTo(12, -8, 0, 0); ctx.quadraticCurveTo(-13, -8, -26, 0);
  ctx.closePath(); ctx.fill();
  // scarf
  ctx.fillStyle = '#d98a3d';
  ctx.beginPath(); ctx.ellipse(0, -116, 17, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(10, -112); ctx.quadraticCurveTo(30, -92 + Math.sin(time * 2.4) * 4, 24, -66);
  ctx.lineTo(12, -70); ctx.quadraticCurveTo(16, -94, 4, -108); ctx.closePath(); ctx.fill();
  // hood + face
  ctx.fillStyle = '#1d3d54';
  ctx.beginPath(); ctx.arc(0, -134, 21, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8c39a';
  ctx.beginPath(); ctx.arc(2, -132, 13.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#20303c';
  ctx.beginPath(); ctx.arc(7, -134, 2, 0, Math.PI * 2); ctx.arc(14, -134, 2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a5a3a'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(9, -126, 4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  // arm + lantern staff
  ctx.strokeStyle = '#274b63'; ctx.lineWidth = 11; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(14, -104); ctx.quadraticCurveTo(38, -96, 46, -78); ctx.stroke();
  ctx.strokeStyle = '#5a4230'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(46, -128); ctx.lineTo(46, 0); ctx.stroke();
  const sway = Math.sin(time * 2.1) * 3;
  ctx.save(); ctx.translate(46 + sway, -122);
  const lg = ctx.createRadialGradient(0, 8, 2, 0, 8, 52);
  lg.addColorStop(0, 'rgba(255,214,120,0.85)'); lg.addColorStop(1, 'rgba(255,214,120,0)');
  ctx.fillStyle = lg; ctx.fillRect(-52, -44, 104, 104);
  ctx.fillStyle = '#2c2c34'; roundRect(ctx, -10, -6, 20, 28, 3); ctx.fill();
  ctx.fillStyle = '#ffd76a'; roundRect(ctx, -6, -2, 12, 19, 2); ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.ellipse(0, 8, 3.4, 6.5 + Math.sin(time * 9) * 1.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.restore();
}

// ---- enemies ---------------------------------------------------------------
export function drawEnemyFigure(ctx, enemy, x, y, s, time) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const bob = Math.sin(time * 1.9 + x * 0.01) * 3;
  ctx.translate(0, bob);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 6 - bob, 52, 10, 0, 0, Math.PI * 2); ctx.fill();
  const flash = enemy.flash > 0;
  const body = (h, l) => flash ? '#e8e8e8' : `hsl(${enemy.hue}, 42%, ${l}%)`;
  const dark = flash ? '#bbb' : `hsl(${enemy.hue}, 45%, 16%)`;
  const eye = (ex, ey, r = 3) => {
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(ex, ey, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#14202a';
    ctx.beginPath(); ctx.arc(ex, ey, r * 0.45, 0, Math.PI * 2); ctx.fill();
  };
  ctx.lineCap = 'round';
  switch (enemy.art) {
    case 'imp': {
      ctx.fillStyle = body(0, 30);
      ctx.beginPath(); ctx.ellipse(0, -52, 34, 46, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = dark;
      for (const d of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(d * 16, -92); ctx.quadraticCurveTo(d * 40, -118, d * 30, -84); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = body(0, 26); ctx.lineWidth = 10;
        ctx.beginPath(); ctx.moveTo(d * 30, -58); ctx.quadraticCurveTo(d * 54, -40 + Math.sin(time * 3 + d) * 5, d * 48, -18); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 9 - 4, -38); ctx.lineTo(i * 9 + 4, -38); ctx.lineTo(i * 9, -28); ctx.closePath(); ctx.fill(); }
      eye(-13, -66, 5); eye(13, -66, 5);
      break;
    }
    case 'kelp': {
      for (let i = -3; i <= 3; i++) {
        ctx.strokeStyle = body(0, 24 + Math.abs(i) * 3); ctx.lineWidth = 13 - Math.abs(i);
        ctx.beginPath(); ctx.moveTo(i * 13, 0);
        ctx.quadraticCurveTo(i * 17 + Math.sin(time * 1.6 + i * 1.7) * 12, -62, i * 11 + Math.sin(time * 1.3 + i) * 9, -118 + Math.abs(i) * 9);
        ctx.stroke();
      }
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.ellipse(0, -86, 24, 27, 0, 0, Math.PI * 2); ctx.fill();
      eye(-9, -92, 4.4); eye(9, -92, 4.4);
      ctx.strokeStyle = '#cfe8d8'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, -74, 9, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
      break;
    }
    case 'gull': {
      const flap = Math.sin(time * 5.2) * 16;
      ctx.fillStyle = flash ? '#eee' : '#c9d6dd';
      for (const d of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(d * 8, -78);
        ctx.quadraticCurveTo(d * 62, -108 - flap, d * 88, -84 - flap);
        ctx.quadraticCurveTo(d * 52, -66, d * 10, -58);
        ctx.closePath(); ctx.fill();
      }
      ctx.beginPath(); ctx.ellipse(0, -62, 24, 34, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(-4, -100, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e8a13d';
      ctx.beginPath(); ctx.moveTo(-16, -102); ctx.lineTo(-40, -95); ctx.lineTo(-15, -90); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#e8a13d'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-6, -30); ctx.lineTo(-8, -6); ctx.moveTo(8, -30); ctx.lineTo(10, -6); ctx.stroke();
      eye(-8, -104, 3.4);
      break;
    }
    case 'eel': {
      ctx.strokeStyle = body(0, 32); ctx.lineWidth = 26;
      ctx.beginPath(); ctx.moveTo(46, -4);
      ctx.bezierCurveTo(10, -30, -34, -18 + Math.sin(time * 2.2) * 7, -26, -66);
      ctx.bezierCurveTo(-20, -104, 22, -112, 30, -138);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(200,190,255,0.5)'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(40, -16); ctx.bezierCurveTo(6, -40, -24, -30, -18, -66); ctx.stroke();
      ctx.fillStyle = body(0, 38);
      ctx.beginPath(); ctx.ellipse(32, -140, 24, 16, 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(38 + i * 6, -128); ctx.lineTo(42 + i * 6, -128); ctx.lineTo(40 + i * 6, -119); ctx.closePath(); ctx.fill(); }
      eye(24, -146, 4);
      break;
    }
    case 'brute': {
      ctx.fillStyle = body(0, 26);
      ctx.beginPath();
      ctx.moveTo(-58, 0); ctx.quadraticCurveTo(-66, -96, -30, -128);
      ctx.quadraticCurveTo(0, -146, 34, -126);
      ctx.quadraticCurveTo(66, -92, 56, 0);
      ctx.closePath(); ctx.fill();
      for (let i = 0; i < 16; i++) {
        const bx = (hash(i + 3) - 0.5) * 92, by = -18 - hash(i + 60) * 104, br = 5 + hash(i + 9) * 8;
        ctx.fillStyle = flash ? '#ddd' : '#d8cbb2';
        ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(60,45,30,0.7)';
        ctx.beginPath(); ctx.arc(bx, by, br * 0.42, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = body(0, 22); ctx.lineWidth = 17;
      for (const d of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(d * 52, -84); ctx.quadraticCurveTo(d * 82, -52, d * 74, -12); ctx.stroke();
      }
      eye(-15, -104, 4.6); eye(15, -104, 4.6);
      ctx.fillStyle = '#1c1410'; roundRect(ctx, -17, -88, 34, 9, 4); ctx.fill();
      break;
    }
    case 'hexer': {
      ctx.fillStyle = body(0, 24);
      ctx.beginPath();
      ctx.moveTo(-34, 0); ctx.quadraticCurveTo(-30, -84, -14, -116);
      ctx.quadraticCurveTo(0, -128, 14, -116);
      ctx.quadraticCurveTo(30, -84, 34, 0);
      ctx.closePath(); ctx.fill();
      // coral antlers
      ctx.strokeStyle = flash ? '#eee' : '#e88ca0'; ctx.lineWidth = 5;
      for (const d of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(d * 8, -124);
        ctx.quadraticCurveTo(d * 30, -146, d * 38, -168);
        ctx.moveTo(d * 22, -140); ctx.quadraticCurveTo(d * 40, -146, d * 48, -158);
        ctx.moveTo(d * 30, -152); ctx.quadraticCurveTo(d * 26, -166, d * 18, -174);
        ctx.stroke();
      }
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.arc(0, -112, 16, 0, Math.PI * 2); ctx.fill();
      eye(-6, -114, 3.2); eye(6, -114, 3.2);
      // orb
      const oy = -64 + Math.sin(time * 2.6) * 5;
      const og = ctx.createRadialGradient(38, oy, 2, 38, oy, 30);
      og.addColorStop(0, 'rgba(255,150,200,0.9)'); og.addColorStop(1, 'rgba(255,150,200,0)');
      ctx.fillStyle = og; ctx.fillRect(8, oy - 30, 60, 60);
      ctx.fillStyle = '#ffb7d5'; ctx.beginPath(); ctx.arc(38, oy, 9, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'crab': {
      ctx.strokeStyle = body(0, 24); ctx.lineWidth = 7;
      for (const d of [-1, 1]) for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.moveTo(d * 38, -34 + i * 6);
        ctx.quadraticCurveTo(d * 72, -30 + i * 12, d * 80, -4 + i * 2); ctx.stroke();
      }
      ctx.fillStyle = body(0, 34);
      ctx.beginPath(); ctx.ellipse(0, -48, 52, 36, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = body(0, 26);
      ctx.beginPath(); ctx.ellipse(0, -62, 40, 22, 0, Math.PI, Math.PI * 2); ctx.fill();
      for (const d of [-1, 1]) {
        const cy = -92 + Math.sin(time * 2.8 + d * 2) * 6;
        ctx.strokeStyle = body(0, 28); ctx.lineWidth = 11;
        ctx.beginPath(); ctx.moveTo(d * 40, -58); ctx.quadraticCurveTo(d * 66, -76, d * 62, cy + 12); ctx.stroke();
        ctx.fillStyle = body(0, 38);
        ctx.beginPath(); ctx.ellipse(d * 62, cy, 19, 24, d * 0.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = dark;
        ctx.beginPath(); ctx.moveTo(d * 62, cy - 22); ctx.lineTo(d * 74, cy - 4); ctx.lineTo(d * 56, cy - 2); ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = dark; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-12, -78); ctx.lineTo(-14, -98); ctx.moveTo(12, -78); ctx.lineTo(14, -98); ctx.stroke();
      eye(-14, -102, 5); eye(14, -102, 5);
      break;
    }
    case 'diver': {
      ctx.fillStyle = body(0, 26);
      ctx.beginPath();
      ctx.moveTo(-34, 0); ctx.quadraticCurveTo(-38, -78, -20, -104);
      ctx.lineTo(20, -104); ctx.quadraticCurveTo(38, -78, 34, 0);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = body(0, 22); ctx.lineWidth = 14;
      for (const d of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(d * 28, -88); ctx.quadraticCurveTo(d * 56, -64, d * 50, -30 + Math.sin(time * 2 + d) * 4); ctx.stroke();
      }
      // brass helmet
      const hg = ctx.createRadialGradient(-12, -142, 6, 0, -128, 46);
      hg.addColorStop(0, flash ? '#fff' : '#e8c476'); hg.addColorStop(1, flash ? '#ccc' : '#8a6428');
      ctx.fillStyle = hg;
      ctx.beginPath(); ctx.arc(0, -128, 38, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#10222e';
      ctx.beginPath(); ctx.arc(0, -126, 21, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#5e451c'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, -126, 21, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-21, -126); ctx.lineTo(21, -126); ctx.moveTo(0, -147); ctx.lineTo(0, -105); ctx.stroke();
      eye(-8, -130, 3.6); eye(8, -130, 3.6);
      ctx.fillStyle = '#6e5226'; ctx.fillRect(-30, -96, 60, 9);
      break;
    }
    case 'herald': {
      ctx.fillStyle = body(0, 22);
      ctx.beginPath();
      ctx.moveTo(-36, 0); ctx.quadraticCurveTo(-40, -96, -16, -132);
      ctx.quadraticCurveTo(0, -146, 16, -132);
      ctx.quadraticCurveTo(40, -96, 36, 0);
      ctx.quadraticCurveTo(18, -10, 0, 0); ctx.quadraticCurveTo(-18, -10, -36, 0);
      ctx.closePath(); ctx.fill();
      // storm cloud crown
      ctx.fillStyle = flash ? '#eee' : '#3a3f5c';
      for (const [cx, cy, cr] of [[-26, -140, 20], [0, -152, 26], [27, -140, 19]]) {
        ctx.beginPath(); ctx.arc(cx, cy, cr, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(6, -136); ctx.lineTo(-4, -112); ctx.lineTo(4, -112); ctx.lineTo(-8, -88);
      ctx.stroke();
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.arc(0, -118, 17, 0, Math.PI * 2); ctx.fill();
      eye(-7, -120, 3.4); eye(7, -120, 3.4);
      // raised staff
      ctx.strokeStyle = '#4a3a2c'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(48, 0); ctx.lineTo(56, -150); ctx.stroke();
      ctx.fillStyle = '#b9a7ff'; ctx.beginPath(); ctx.arc(57, -158, 8, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'mother': {
      // tentacles
      ctx.strokeStyle = body(0, 26); ctx.lineWidth = 17;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath(); ctx.moveTo(i * 30, -34);
        ctx.bezierCurveTo(i * 46, -8, i * 58 + Math.sin(time * 1.8 + i * 2) * 12, 2, i * 66, -26 + Math.abs(i) * 6);
        ctx.stroke();
      }
      // great bell body
      const bg = ctx.createLinearGradient(0, -230, 0, -30);
      bg.addColorStop(0, flash ? '#f4f4f4' : `hsl(${enemy.hue}, 48%, 44%)`);
      bg.addColorStop(1, flash ? '#ccc' : `hsl(${enemy.hue}, 52%, 20%)`);
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(-78, -36);
      ctx.quadraticCurveTo(-84, -150, -38, -198);
      ctx.quadraticCurveTo(0, -228, 38, -198);
      ctx.quadraticCurveTo(84, -150, 78, -36);
      ctx.quadraticCurveTo(40, -22, 0, -34);
      ctx.quadraticCurveTo(-40, -22, -78, -36);
      ctx.closePath(); ctx.fill();
      // bell bands + rivets
      ctx.strokeStyle = 'rgba(255,226,160,0.55)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-80, -58); ctx.quadraticCurveTo(0, -40, 80, -58); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-66, -150); ctx.quadraticCurveTo(0, -136, 66, -150); ctx.stroke();
      ctx.fillStyle = '#ffe2a0';
      for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.arc(i * 21, -50 + Math.abs(i) * 2, 3.4, 0, Math.PI * 2); ctx.fill(); }
      // crown of shells
      ctx.fillStyle = '#e8dcc0';
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 26 - 10, -204 + Math.abs(i) * 8);
        ctx.lineTo(i * 26, -238 + Math.abs(i) * 10);
        ctx.lineTo(i * 26 + 10, -204 + Math.abs(i) * 8);
        ctx.closePath(); ctx.fill();
      }
      // face in the bell mouth
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.ellipse(0, -104, 34, 40, 0, 0, Math.PI * 2); ctx.fill();
      eye(-14, -118, 6); eye(14, -118, 6);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(i * 9 - 4, -86); ctx.lineTo(i * 9 + 4, -86); ctx.lineTo(i * 9, -72); ctx.closePath(); ctx.fill(); }
      break;
    }
    default: {
      ctx.fillStyle = body(0, 30);
      ctx.beginPath(); ctx.ellipse(0, -60, 40, 58, 0, 0, Math.PI * 2); ctx.fill();
      eye(-14, -80, 5); eye(14, -80, 5);
    }
  }
  ctx.restore();
}

// ---- icons -----------------------------------------------------------------
export function drawIcon(ctx, icon, x, y, s, color = '#eaf4f8') {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  switch (icon) {
    case 'sword':
      ctx.beginPath(); ctx.moveTo(-7, 7); ctx.lineTo(6, -6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(2, -9); ctx.lineTo(9, -9); ctx.lineTo(9, -2); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-9, 3); ctx.lineTo(-3, 9); ctx.stroke();
      break;
    case 'shield':
      ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(8, -7); ctx.lineTo(8, 1);
      ctx.quadraticCurveTo(8, 8, 0, 11); ctx.quadraticCurveTo(-8, 8, -8, 1);
      ctx.lineTo(-8, -7); ctx.closePath(); ctx.stroke();
      break;
    case 'coin':
      ctx.beginPath(); ctx.arc(0, 0, 8.5, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 4.6, 0, Math.PI * 2); ctx.stroke();
      break;
    case 'heart':
      ctx.beginPath(); ctx.moveTo(0, 9);
      ctx.bezierCurveTo(-13, -1, -8, -11, 0, -5);
      ctx.bezierCurveTo(8, -11, 13, -1, 0, 9); ctx.fill();
      break;
    case 'skull':
      ctx.beginPath(); ctx.arc(0, -2, 8, Math.PI * 0.95, Math.PI * 2.05); ctx.lineTo(5, 7); ctx.lineTo(-5, 7); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.arc(-3.4, -2, 1.9, 0, Math.PI * 2); ctx.arc(3.4, -2, 1.9, 0, Math.PI * 2); ctx.fill();
      break;
    case 'flame':
      ctx.beginPath(); ctx.moveTo(0, -11);
      ctx.quadraticCurveTo(8, -2, 6, 4); ctx.quadraticCurveTo(4, 10, 0, 10);
      ctx.quadraticCurveTo(-6, 10, -6, 2); ctx.quadraticCurveTo(-6, -4, 0, -11); ctx.fill();
      break;
    case 'wave':
      ctx.beginPath();
      for (let i = 0; i <= 16; i++) { const px = -11 + i * 1.4, py = Math.sin(i * 0.9) * 4; i ? ctx.lineTo(px, py - 3) : ctx.moveTo(px, py - 3); }
      ctx.stroke();
      ctx.beginPath();
      for (let i = 0; i <= 16; i++) { const px = -11 + i * 1.4, py = Math.sin(i * 0.9 + 2) * 4; i ? ctx.lineTo(px, py + 5) : ctx.moveTo(px, py + 5); }
      ctx.stroke();
      break;
    case 'chest':
      ctx.strokeRect(-10, -4, 20, 12);
      ctx.beginPath(); ctx.arc(0, -4, 10, Math.PI, 0); ctx.stroke();
      ctx.fillRect(-2, -3, 4, 6);
      break;
    case 'bell':
      ctx.beginPath(); ctx.moveTo(-8, 7); ctx.quadraticCurveTo(-8, -6, 0, -9);
      ctx.quadraticCurveTo(8, -6, 8, 7); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 10, 2.4, 0, Math.PI * 2); ctx.fill();
      break;
    case 'key':
      ctx.beginPath(); ctx.arc(-4, -4, 5.5, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(9, 9); ctx.moveTo(5, 5); ctx.lineTo(9, 3); ctx.moveTo(8, 8); ctx.lineTo(11, 6); ctx.stroke();
      break;
    case 'feather':
      ctx.beginPath(); ctx.moveTo(-7, 10); ctx.quadraticCurveTo(-8, -8, 9, -11);
      ctx.quadraticCurveTo(8, 4, -7, 10); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-7, 10); ctx.lineTo(7, -8); ctx.stroke();
      break;
    case 'pearl':
      ctx.beginPath(); ctx.arc(0, 1, 7.5, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(-2.5, -2, 2, 0, Math.PI * 2); ctx.fill();
      break;
    case 'salt':
      ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(7, 0); ctx.lineTo(0, 10); ctx.lineTo(-7, 0); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(7, 0); ctx.stroke();
      break;
    case 'lantern':
      ctx.strokeRect(-6, -7, 12, 15);
      ctx.beginPath(); ctx.moveTo(-3, -7); ctx.quadraticCurveTo(0, -13, 3, -7); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 1, 2.6, 4.6, 0, 0, Math.PI * 2); ctx.fill();
      break;
    case 'oath':
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 4.6 : 10;
        const px = Math.cos(a) * r, py = Math.sin(a) * r;
        i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.closePath(); ctx.stroke();
      break;
    case 'up':
      ctx.beginPath(); ctx.moveTo(0, 9); ctx.lineTo(0, -7); ctx.moveTo(-6, -2); ctx.lineTo(0, -9); ctx.lineTo(6, -2); ctx.stroke();
      break;
    case 'curse':
      ctx.beginPath(); ctx.arc(0, 0, 8, 0.4, Math.PI * 1.75); ctx.stroke();
      ctx.beginPath(); ctx.arc(3, -3, 6.4, 0.6, Math.PI * 1.7); ctx.stroke();
      break;
    case 'charge':
      ctx.beginPath(); ctx.moveTo(2, -11); ctx.lineTo(-6, 2); ctx.lineTo(0, 2); ctx.lineTo(-3, 11); ctx.lineTo(7, -2); ctx.lineTo(1, -2); ctx.closePath(); ctx.fill();
      break;
    case 'energy':
      ctx.beginPath(); ctx.moveTo(0, -11);
      ctx.quadraticCurveTo(8, 0, 6, 6); ctx.quadraticCurveTo(4, 11, 0, 11);
      ctx.quadraticCurveTo(-5, 11, -6, 5); ctx.quadraticCurveTo(-7, -1, 0, -11); ctx.fill();
      break;
    case 'deck':
      ctx.strokeRect(-8, -10, 14, 19);
      ctx.beginPath(); ctx.moveTo(-4, -13); ctx.lineTo(10, -13); ctx.lineTo(10, 6); ctx.stroke();
      break;
    default:
      ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

// ---- cards -----------------------------------------------------------------
function drawCardArt(ctx, art, x, y, w, h, time) {
  ctx.save();
  roundRect(ctx, x, y, w, h, 7); ctx.clip();
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#173d57'); g.addColorStop(0.62, '#1d5a73'); g.addColorStop(1, '#0e3349');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(244,241,220,0.9)';
  ctx.beginPath(); ctx.arc(x + w * 0.78, y + h * 0.24, h * 0.13, 0, Math.PI * 2); ctx.fill();
  const wave = (wy, amp, alpha, lw = 2.4) => {
    ctx.strokeStyle = `rgba(190,232,244,${alpha})`; ctx.lineWidth = lw;
    ctx.beginPath();
    for (let px = 0; px <= w; px += 6) {
      const py = y + wy + Math.sin(px * 0.07 + time * 1.4 + wy) * amp;
      px === 0 ? ctx.moveTo(x + px, py) : ctx.lineTo(x + px, py);
    }
    ctx.stroke();
  };
  const cx = x + w / 2, cy = y + h * 0.52;
  switch (art) {
    case 'lantern': case 'stormlamp': case 'resolve': {
      const lg = ctx.createRadialGradient(cx, cy, 3, cx, cy, h * 0.62);
      lg.addColorStop(0, 'rgba(255,216,130,0.95)'); lg.addColorStop(1, 'rgba(255,216,130,0)');
      ctx.fillStyle = lg; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#22262e'; roundRect(ctx, cx - 13, cy - 22, 26, 40, 4); ctx.fill();
      ctx.fillStyle = '#ffd76a'; roundRect(ctx, cx - 8, cy - 16, 16, 28, 3); ctx.fill();
      ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.ellipse(cx, cy - 1, 4, 8, 0, 0, Math.PI * 2); ctx.fill();
      wave(h * 0.86, 3, 0.7);
      break;
    }
    case 'beam': case 'dawn': case 'ninth': {
      ctx.fillStyle = 'rgba(255,230,160,0.5)';
      ctx.beginPath(); ctx.moveTo(x + 12, cy - 16); ctx.lineTo(x + w, y + 4); ctx.lineTo(x + w, y + h - 6); ctx.lineTo(x + 12, cy + 16); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e8e2d2'; ctx.fillRect(x + 8, cy - 26, 12, 52);
      ctx.fillStyle = '#b6453a'; ctx.fillRect(x + 8, cy - 12, 12, 12); ctx.fillRect(x + 8, cy + 12, 12, 12);
      ctx.fillStyle = '#ffd76a'; ctx.fillRect(x + 9, cy - 34, 10, 9);
      wave(h * 0.88, 3, 0.7);
      break;
    }
    case 'anchor': case 'iron': {
      ctx.strokeStyle = '#c8d4da'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx, y + 12); ctx.lineTo(cx, y + h - 18); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, y + 14, 7, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - 20, y + 28); ctx.lineTo(cx + 20, y + 28); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, y + h - 34, 26, Math.PI * 0.08, Math.PI * 0.92); ctx.stroke();
      wave(h * 0.3, 3, 0.45); wave(h * 0.9, 3, 0.7);
      break;
    }
    case 'gull': case 'wind': {
      ctx.strokeStyle = '#eef6f8'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      for (const [gx, gy, gs] of [[0.34, 0.4, 1], [0.62, 0.58, 0.7], [0.5, 0.24, 0.55]]) {
        ctx.beginPath();
        ctx.moveTo(x + w * gx - 20 * gs, y + h * gy);
        ctx.quadraticCurveTo(x + w * gx - 7 * gs, y + h * gy - 13 * gs, x + w * gx, y + h * gy);
        ctx.quadraticCurveTo(x + w * gx + 7 * gs, y + h * gy - 13 * gs, x + w * gx + 20 * gs, y + h * gy);
        ctx.stroke();
      }
      wave(h * 0.86, 3, 0.7);
      break;
    }
    case 'shell': case 'foam': case 'salt': {
      ctx.strokeStyle = '#f2e3c8'; ctx.lineWidth = 3.4;
      for (let r = 6; r < 34; r += 7) {
        ctx.beginPath(); ctx.arc(cx, cy + 8, r, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      }
      ctx.beginPath();
      for (let i = -3; i <= 3; i++) { ctx.moveTo(cx, cy + 10); ctx.lineTo(cx + i * 12, cy - 24 + Math.abs(i) * 4); }
      ctx.stroke();
      wave(h * 0.88, 3, 0.75);
      break;
    }
    case 'heart': {
      ctx.fillStyle = '#e4576e';
      ctx.beginPath(); ctx.moveTo(cx, cy + 26);
      ctx.bezierCurveTo(cx - 40, cy - 4, cx - 22, cy - 34, cx, cy - 14);
      ctx.bezierCurveTo(cx + 22, cy - 34, cx + 40, cy - 4, cx, cy + 26);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let px = -30; px <= 30; px += 5) {
        const py = cy + 2 + Math.sin(px * 0.22 + time * 2) * 4;
        px === -30 ? ctx.moveTo(cx + px, py) : ctx.lineTo(cx + px, py);
      }
      ctx.stroke();
      break;
    }
    case 'chart': {
      ctx.strokeStyle = 'rgba(240,226,190,0.9)'; ctx.lineWidth = 2.2; ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.moveTo(x + 14, y + h - 16);
      ctx.bezierCurveTo(x + w * 0.35, y + h * 0.6, x + w * 0.55, y + h * 0.85, x + w - 20, y + 20);
      ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = '#e4572e'; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + w - 28, y + 12); ctx.lineTo(x + w - 12, y + 28);
      ctx.moveTo(x + w - 12, y + 12); ctx.lineTo(x + w - 28, y + 28);
      ctx.stroke();
      ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.arc(x + 14, y + h - 16, 4.5, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'hook': case 'harpoon': case 'sting': {
      ctx.strokeStyle = '#d9e4e8'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x + 18, y + 10); ctx.lineTo(cx + 16, cy + 8); ctx.stroke();
      ctx.fillStyle = '#d9e4e8';
      ctx.beginPath(); ctx.moveTo(cx + 34, cy + 20); ctx.lineTo(cx + 8, cy + 16); ctx.lineTo(cx + 16, cy - 4); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(240,226,190,0.8)'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(x + 18, y + 10); ctx.quadraticCurveTo(x + w * 0.3, y + h * 0.75, cx - 8, y + h - 12); ctx.stroke();
      wave(h * 0.88, 3, 0.7);
      break;
    }
    case 'kelp': case 'reef': case 'tidepool': {
      for (let i = -2; i <= 2; i++) {
        ctx.strokeStyle = i % 2 ? '#4fae7d' : '#35795c'; ctx.lineWidth = 7; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(cx + i * 18, y + h - 4);
        ctx.quadraticCurveTo(cx + i * 22 + Math.sin(time * 1.8 + i * 2) * 8, cy, cx + i * 15, y + 14 + Math.abs(i) * 8);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(220,250,240,0.8)';
      for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(x + hash(i + 4) * w, y + hash(i + 21) * h, 2.2, 0, Math.PI * 2); ctx.fill(); }
      break;
    }
    case 'storm': case 'undertow': case 'riptide': case 'current': {
      ctx.fillStyle = '#39415e';
      for (const [ox, oy, r] of [[0.3, 0.3, 0.24], [0.52, 0.22, 0.3], [0.74, 0.32, 0.22]]) {
        ctx.beginPath(); ctx.arc(x + w * ox, y + h * oy, h * r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 3.6; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(cx + 6, y + h * 0.34); ctx.lineTo(cx - 8, cy + 6); ctx.lineTo(cx + 2, cy + 6); ctx.lineTo(cx - 10, y + h - 10); ctx.stroke();
      wave(h * 0.8, 4, 0.85, 3); wave(h * 0.92, 3, 0.6);
      break;
    }
    default: { // wave, swell, fog, mist, low tide…
      wave(h * 0.42, 6, 0.55, 3);
      wave(h * 0.6, 7, 0.8, 3.6);
      wave(h * 0.78, 5, 0.95, 3);
      ctx.fillStyle = 'rgba(240,250,252,0.85)';
      for (let i = 0; i < 9; i++) {
        ctx.beginPath();
        ctx.arc(x + hash(i + 11) * w, y + h * (0.52 + hash(i + 33) * 0.3), 2 + hash(i) * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(10,26,38,0.65)'; ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, h, 7); ctx.stroke();
}

// A tide-card centred at (x, y), `w` wide (height follows at 1.42×).
export function drawCard(ctx, def, x, y, w, { angle = 0, hover = false, selected = false, affordable = true, time = 0 } = {}) {
  const h = w * 1.42;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(angle);
  if (hover || selected) { ctx.shadowColor = selected ? 'rgba(255,215,106,0.85)' : 'rgba(140,220,245,0.7)'; ctx.shadowBlur = 22; }
  // body
  const bodyG = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  bodyG.addColorStop(0, '#f3ead2'); bodyG.addColorStop(1, '#ddcda6');
  ctx.fillStyle = bodyG;
  roundRect(ctx, -w / 2, -h / 2, w, h, 11); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = selected ? '#ffd76a' : '#6e5a38'; ctx.lineWidth = selected ? 3.4 : 2;
  roundRect(ctx, -w / 2, -h / 2, w, h, 11); ctx.stroke();
  // type band
  ctx.fillStyle = TYPE_COLORS[def.type];
  ctx.save(); roundRect(ctx, -w / 2, -h / 2, w, h, 11); ctx.clip();
  ctx.fillRect(-w / 2, -h / 2, w, h * 0.155);
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(-w / 2, -h / 2, w, h * 0.05);
  ctx.restore();
  // name
  const nameSize = w * (def.name.length > 15 ? 0.082 : def.name.length > 12 ? 0.09 : 0.1);
  text(ctx, def.name, w * 0.11, -h / 2 + h * 0.078, { size: nameSize, color: '#fdf6e0', weight: 700 });
  // cost gem
  const gx = -w / 2 + w * 0.13, gy = -h / 2 + h * 0.078, gr = w * 0.115;
  const gem = ctx.createRadialGradient(gx - 3, gy - 4, 2, gx, gy, gr + 3);
  gem.addColorStop(0, affordable ? '#9fe8f5' : '#8a97a0');
  gem.addColorStop(1, affordable ? '#1d7d99' : '#4c5a62');
  ctx.fillStyle = gem;
  ctx.beginPath();
  ctx.moveTo(gx, gy - gr); ctx.lineTo(gx + gr * 0.82, gy); ctx.lineTo(gx, gy + gr); ctx.lineTo(gx - gr * 0.82, gy);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#0e3349'; ctx.lineWidth = 1.6; ctx.stroke();
  text(ctx, `${def.cost}`, gx, gy + 1, { size: w * 0.13, color: '#ffffff', weight: 800, font: 'Verdana, sans-serif' });
  // art window
  drawCardArt(ctx, def.art, -w / 2 + w * 0.07, -h / 2 + h * 0.185, w * 0.86, h * 0.36, time);
  // type + rarity line
  text(ctx, `${def.type.toUpperCase()} · ${def.rarity.toUpperCase()}`, 0, h * 0.085, { size: w * 0.072, color: RARITY_COLORS[def.rarity] === '#cfd8dc' ? '#7a6a48' : '#8a6d2f', weight: 700, font: 'Verdana, sans-serif' });
  // rules text
  wrapText(ctx, def.text, 0, h * 0.19, w * 0.84, w * 0.125, { size: w * 0.098, color: '#2c2417', weight: 600 });
  if (!affordable) {
    ctx.fillStyle = 'rgba(20,30,40,0.42)';
    roundRect(ctx, -w / 2, -h / 2, w, h, 11); ctx.fill();
  }
  ctx.restore();
  return { w, h };
}

// ---- HUD primitives ----------------------------------------------------------
export function panel(ctx, x, y, w, h, { fill = 'rgba(8,28,42,0.88)', stroke = 'rgba(140,200,220,0.35)', r = 14 } = {}) {
  ctx.fillStyle = fill; roundRect(ctx, x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = stroke; ctx.lineWidth = 1.6; roundRect(ctx, x, y, w, h, r); ctx.stroke();
}

export function button(ctx, x, y, w, h, label, { hover = false, primary = false, disabled = false, size = 19 } = {}) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  if (disabled) { g.addColorStop(0, '#3c4a54'); g.addColorStop(1, '#2a353e'); }
  else if (primary) { g.addColorStop(0, hover ? '#f0b95c' : '#dd9c3c'); g.addColorStop(1, hover ? '#c07f28' : '#a96d20'); }
  else { g.addColorStop(0, hover ? '#2a5a76' : '#1d435c'); g.addColorStop(1, hover ? '#1d435c' : '#14334a'); }
  ctx.fillStyle = g; roundRect(ctx, x, y, w, h, 11); ctx.fill();
  ctx.strokeStyle = primary ? '#ffe2a0' : 'rgba(160,215,235,0.55)'; ctx.lineWidth = 1.8;
  roundRect(ctx, x, y, w, h, 11); ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, { size, color: disabled ? '#8fa3ae' : primary ? '#2c1e08' : '#eaf4f8', weight: 700 });
}

export function hpBar(ctx, x, y, w, h, hp, maxHp, block = 0) {
  ctx.fillStyle = 'rgba(6,18,28,0.85)'; roundRect(ctx, x, y, w, h, h / 2); ctx.fill();
  const frac = Math.max(0, Math.min(1, hp / maxHp));
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, frac > 0.3 ? '#c8433c' : '#e4572e'); g.addColorStop(1, frac > 0.3 ? '#e4655a' : '#ff7a4d');
  ctx.fillStyle = g;
  if (frac > 0) { roundRect(ctx, x + 1.5, y + 1.5, (w - 3) * frac, h - 3, (h - 3) / 2); ctx.fill(); }
  ctx.strokeStyle = 'rgba(230,245,250,0.5)'; ctx.lineWidth = 1.2;
  roundRect(ctx, x, y, w, h, h / 2); ctx.stroke();
  text(ctx, `${hp} / ${maxHp}`, x + w / 2, y + h / 2 + 1, { size: Math.min(15, h * 0.78), color: '#ffffff', weight: 800, font: 'Verdana, sans-serif' });
  if (block > 0) {
    ctx.fillStyle = '#2e6d8c';
    ctx.beginPath(); ctx.arc(x - 4, y + h / 2, h * 0.72, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#bfe6f2'; ctx.lineWidth = 1.6; ctx.stroke();
    text(ctx, `${block}`, x - 4, y + h / 2 + 1, { size: h * 0.72, color: '#ffffff', weight: 800, font: 'Verdana, sans-serif' });
  }
}

const STATUS_META = {
  vuln: ['Vuln', '#e8a13d'], weak: ['Weak', '#b9a7ff'], poison: ['Poison', '#7fd08a'],
  strength: ['Str', '#ff9d7a'], frail: ['Frail', '#9db4c0'], regen: ['Regen', '#8fe3c0'],
};

export function statusChips(ctx, status, cx, y) {
  const active = Object.entries(STATUS_META).filter(([k]) => status[k] > 0);
  if (!active.length) return;
  const widths = active.map(([k]) => 34 + STATUS_META[k][0].length * 7.4);
  let x = cx - widths.reduce((a, b) => a + b + 6, -6) / 2;
  active.forEach(([key], i) => {
    const w = widths[i];
    ctx.fillStyle = 'rgba(8,24,36,0.88)'; roundRect(ctx, x, y, w, 24, 12); ctx.fill();
    ctx.strokeStyle = STATUS_META[key][1]; ctx.lineWidth = 1.4; roundRect(ctx, x, y, w, 24, 12); ctx.stroke();
    text(ctx, `${STATUS_META[key][0]} ${status[key]}`, x + w / 2, y + 13, { size: 13.5, color: STATUS_META[key][1], weight: 700, font: 'Verdana, sans-serif' });
    x += w + 6;
  });
}
