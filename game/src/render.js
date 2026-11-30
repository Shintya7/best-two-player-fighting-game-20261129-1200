// render.js — everything the player sees, drawn on one canvas (1280x720).
// Procedural vector fighters (no image assets): each fighter's silhouette,
// colours and gear make them readable at a glance. Stages are painted from
// their palette: skyline, props, floor glow.
import { STAGES } from './stages.js';

export const W = 1280, H = 720;

// --- tiny drawing helpers -------------------------------------------------
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function limb(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}
function text(ctx, s, x, y, size, color, align, weight, font) {
  ctx.fillStyle = color;
  ctx.font = `${weight || 800} ${size}px ${font || 'Arial Black, sans-serif'}`;
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

// --- stage background ------------------------------------------------------
export function drawStage(ctx, stage, t, seed) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, stage.sky[0]); g.addColorStop(0.55, stage.sky[1]); g.addColorStop(1, stage.sky[2]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Moon / sun glow.
  ctx.fillStyle = stage.accent; ctx.globalAlpha = 0.9;
  ctx.beginPath(); ctx.arc(1050, 110, 46, 0, 7); ctx.fill();
  ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.arc(1050, 110, 80, 0, 7); ctx.fill();
  ctx.globalAlpha = 1;
  // Skyline: deterministic from the seed so shots are stable.
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 14; i++) {
    const bw = 60 + rnd() * 90, bx = i * 95 - 20, bh = 120 + rnd() * 220;
    ctx.fillStyle = stage.buildings[i % 3];
    ctx.fillRect(bx, 560 - bh, bw, bh);
    ctx.fillStyle = stage.windows; ctx.globalAlpha = 0.7;
    for (let wy = 560 - bh + 14; wy < 540; wy += 26)
      for (let wx = bx + 10; wx < bx + bw - 12; wx += 22)
        if (rnd() < 0.4) ctx.fillRect(wx, wy, 8, 10);
    ctx.globalAlpha = 1;
  }
  // Stage props.
  if (stage.props === 'lanterns') {
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 150); ctx.quadraticCurveTo(640, 210, 1280, 140); ctx.stroke();
    for (let i = 0; i < 9; i++) {
      const x = 90 + i * 140, y = 150 + Math.sin(i * 0.9) * 22 + 18;
      ctx.fillStyle = i % 2 ? '#ff5a5a' : '#ffd166';
      ctx.beginPath(); ctx.ellipse(x, y, 16, 20, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff3'; ctx.fillRect(x - 2, y - 24, 4, 6);
    }
  } else if (stage.props === 'rain') {
    ctx.strokeStyle = 'rgba(165,243,252,0.35)'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 70; i++) {
      const x = ((i * 173 + t * 9) % 1340) - 30, y = ((i * 97 + t * 22) % 560);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 8, y + 22); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(103,232,249,0.12)';
    for (let i = 0; i < 6; i++) ctx.beginPath(), ctx.ellipse(180 + i * 200, 566, 60, 6, 0, 0, 7), ctx.fill();
  } else if (stage.props === 'stalls') {
    for (let i = 0; i < 5; i++) {
      const x = 60 + i * 250;
      ctx.fillStyle = '#7c2d12'; ctx.fillRect(x, 470, 190, 90);
      ctx.fillStyle = i % 2 ? '#dc2626' : '#ea580c';
      ctx.beginPath(); ctx.moveTo(x - 8, 470); ctx.lineTo(x + 198, 470); ctx.lineTo(x + 180, 440); ctx.lineTo(x + 10, 440); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fde68a';
      for (let b = 0; b < 4; b++) { ctx.beginPath(); ctx.arc(x + 25 + b * 48, 462, 5, 0, 7); ctx.fill(); }
    }
  }
  // Floor.
  ctx.fillStyle = stage.floor; ctx.fillRect(0, 560, W, 160);
  ctx.fillStyle = stage.floorLine; ctx.fillRect(0, 560, W, 4);
  ctx.fillStyle = stage.glow; ctx.globalAlpha = 0.18; ctx.fillRect(0, 564, W, 26); ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(0, 600, W, 2); ctx.fillRect(0, 660, W, 2);
}

// --- fighters ---------------------------------------------------------------
export function drawFighter(ctx, f, t, sc) {
  const scale = sc || 1.3;
  const s = f.def;
  const groundY = 560 - f.y;
  const cx = f.x, dir = f.facing;
  const h = s.height, w = s.bulk;
  const bob = f.state === 'idle' ? Math.sin(t * 0.09 + f.x) * 2 : 0;
  const crouch = (f.state === 'block' || f.state === 'blockstun' || f.state === 'crouch') ? 16 : 0;
  const lean = f.state === 'hit' ? -14 * dir : f.state === 'attack' ? 8 * dir : 0;
  ctx.save();
  ctx.translate(cx, groundY - crouch + bob);
  ctx.scale(dir * scale, scale);
  if (f.state === 'ko') {
    // Lying flat, knocked out.
    ctx.rotate(-Math.PI / 2 * dir);
    ctx.translate(0, -14);
  }
  const hipY = -h * 0.52, shoulderY = -h * 0.86, headY = -h * 0.97;
  const legLen = h * 0.52, armLen = h * 0.34;
  const ph = f.walkPhase;
  // Shadow is drawn by the caller (needs unflipped coords); legs:
  const legSwing = f.state === 'walk' ? Math.sin(ph) * 14 : f.state === 'jump' ? 12 : 0;
  const legSpread = f.state === 'walk' ? 10 : 6;
  limb(ctx, 0, hipY, -legSpread + legSwing, 0, 11 * w, s.dark);
  limb(ctx, 0, hipY, legSpread - legSwing, 0, 11 * w, s.dark);
  // Torso.
  ctx.fillStyle = s.color;
  rr(ctx, -17 * w, shoulderY, 34 * w, hipY - shoulderY + 6, 10); ctx.fill();
  ctx.fillStyle = s.accent; ctx.fillRect(-17 * w, shoulderY + 8, 34 * w, 5);
  // Belt.
  ctx.fillStyle = s.dark; ctx.fillRect(-17 * w, hipY - 8, 34 * w, 8);
  // Head.
  ctx.fillStyle = s.skin;
  ctx.beginPath(); ctx.arc(4, headY, 15, 0, 7); ctx.fill();
  ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.arc(8, headY - 2, 4, 0, 7); ctx.fill(); // eye
  // Gear silhouettes — what makes each fighter distinct at a glance.
  if (s.gear === 'headband') {
    ctx.fillStyle = s.accent; ctx.fillRect(-12, headY - 12, 34, 7);
    ctx.strokeStyle = s.accent; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-12, headY - 8); ctx.lineTo(-30, headY - 2 + Math.sin(t * 0.15) * 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-12, headY - 4); ctx.lineTo(-26, headY + 8); ctx.stroke();
  } else if (s.gear === 'ponytail') {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.moveTo(-8, headY - 12); ctx.quadraticCurveTo(-34, headY - 6, -30, headY + 22); ctx.quadraticCurveTo(-18, headY + 6, -8, headY - 2); ctx.fill();
    ctx.fillStyle = s.accent; ctx.beginPath(); ctx.arc(-10, headY - 10, 4, 0, 7); ctx.fill();
  } else if (s.gear === 'shoulderpads') {
    ctx.fillStyle = s.dark;
    ctx.beginPath(); ctx.arc(-14, shoulderY + 4, 12, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(16, shoulderY + 4, 12, 0, 7); ctx.fill();
    ctx.fillStyle = s.accent; ctx.fillRect(-16, shoulderY - 2, 32, 3);
  } else if (s.gear === 'moonhair') {
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.moveTo(-10, headY - 14); ctx.quadraticCurveTo(4, headY - 26, 18, headY - 10); ctx.quadraticCurveTo(8, headY - 4, -10, headY - 6); ctx.fill();
    ctx.fillStyle = s.accent; ctx.beginPath(); ctx.arc(14, headY - 16, 5, 0, 7); ctx.fill();
  }
  // Arms by pose.
  const guardY = shoulderY + 16;
  if (f.state === 'block' || f.state === 'blockstun') {
    limb(ctx, 0, shoulderY + 6, 26, guardY - 6, 9 * w, s.skin);
    limb(ctx, 0, shoulderY + 6, 24, guardY + 8, 9 * w, s.skin);
    ctx.strokeStyle = s.accent; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(26, guardY, 12, -1.2, 1.2); ctx.stroke();
  } else if (f.attack) {
    const a = f.attack, m = a.move;
    const ext = a.frame < m.startup ? (a.frame / m.startup) * 0.4 : a.frame < m.startup + m.active ? 1 : 0.6;
    if (a.key === 'jab') {
      limb(ctx, 0, shoulderY + 6, 20 + 46 * ext, guardY, 10 * w, s.skin);
      limb(ctx, 0, shoulderY + 6, 16, guardY + 14, 9 * w, s.skin);
    } else if (a.key === 'kick') {
      limb(ctx, 0, hipY, 24 + 58 * ext, -h * 0.32, 11 * w, s.dark);
      limb(ctx, 0, shoulderY + 6, 18, guardY + 10, 9 * w, s.skin);
    } else if (a.key === 'heavy') {
      limb(ctx, 0, shoulderY + 6, 26 + 52 * ext, guardY - 14, 12 * w, s.skin);
      limb(ctx, 0, shoulderY + 6, 24 + 40 * ext, guardY + 16, 12 * w, s.skin);
      if (a.frame >= m.startup) { // heavy swing arc
        ctx.strokeStyle = s.accent; ctx.globalAlpha = 0.7; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(30, guardY, 44, -0.9, 0.9); ctx.stroke(); ctx.globalAlpha = 1;
      }
    } else if (a.key === 'special') {
      limb(ctx, 0, shoulderY + 6, 30 + 30 * ext, guardY - 8, 10 * w, s.skin);
      limb(ctx, 0, shoulderY + 6, 26, guardY + 14, 9 * w, s.skin);
      ctx.fillStyle = s.accent; ctx.globalAlpha = 0.85;
      ctx.beginPath(); ctx.arc(34 + 34 * ext, guardY - 8, 10 + 6 * Math.sin(t * 0.4), 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    }
  } else if (f.state === 'win') {
    limb(ctx, 0, shoulderY + 6, 10, shoulderY - 34, 10 * w, s.skin);
    limb(ctx, 0, shoulderY + 6, 22, guardY + 8, 9 * w, s.skin);
  } else if (f.state === 'hit') {
    limb(ctx, 0, shoulderY + 6, -14, guardY - 4, 9 * w, s.skin);
    limb(ctx, 0, shoulderY + 6, -10, guardY + 16, 9 * w, s.skin);
  } else {
    // Guard stance, arms bobbing.
    const g = Math.sin(t * 0.1 + f.x) * 2;
    limb(ctx, 0, shoulderY + 6, 22, guardY + g, 9 * w, s.skin);
    limb(ctx, 0, shoulderY + 6, 18, guardY + 12 + g, 9 * w, s.skin);
  }
  // Hit flash.
  if (f.state === 'hit' && f.stun > 2) { ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.arc(0, -h * 0.6, 34, 0, 7); ctx.fill(); }
  ctx.restore();
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, 562, 44 * w, 7, 0, 0, 7); ctx.fill();
  void lean;
}

// --- HUD --------------------------------------------------------------------
function healthBar(ctx, x, y, w, f, flip) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; rr(ctx, x - 3, y - 3, w + 6, 26, 6); ctx.fill();
  const frac = Math.max(0, f.hp / f.maxHp), dfrac = Math.max(0, f.displayHp / f.maxHp);
  const chipX = flip ? x + w * (1 - dfrac) : x;
  ctx.fillStyle = '#f8fafc'; ctx.fillRect(chipX, y, w * dfrac, 20);
  ctx.fillStyle = f.hp > 30 ? '#22c55e' : '#ef4444';
  if (flip) ctx.fillRect(x + w * (1 - frac), y, w * frac, 20);
  else ctx.fillRect(x, y, w * frac, 20);
  // Meter under the bar.
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x, y + 24, w, 7);
  ctx.fillStyle = f.meter >= 50 ? '#facc15' : '#38bdf8';
  ctx.fillRect(flip ? x + w * (1 - f.meter / 100) : x, y + 24, w * (f.meter / 100), 7);
  text(ctx, f.def.name, flip ? x + w : x, y + 44, 17, '#fff', flip ? 'right' : 'left');
  text(ctx, 'SPECIAL READY', flip ? x + w : x, y + 62, 11, '#facc15', flip ? 'right' : 'left');
  if (f.meter < 50) { ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(flip ? x + w - 110 : x, y + 54, 110, 14); }
}

export function drawHUD(ctx, g) {
  const { p1, p2 } = g;
  healthBar(ctx, 40, 26, 480, p1, false);
  healthBar(ctx, 760, 26, 480, p2, true);
  // Timer.
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; rr(ctx, 600, 20, 80, 52, 8); ctx.fill();
  text(ctx, String(Math.max(0, Math.ceil(g.timer))), 640, 48, 30, g.timer <= 10 ? '#ef4444' : '#fff');
  // Round pips.
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = p1.roundsWon > i ? '#facc15' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(560 - i * 26, 84, 9, 0, 7); ctx.fill();
    ctx.fillStyle = p2.roundsWon > i ? '#facc15' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(720 + i * 26, 84, 9, 0, 7); ctx.fill();
  }
  text(ctx, `ROUND ${g.round}`, 640, 100, 15, '#e2e8f0');
  // Combo counters.
  if (p1.combo >= 2) { text(ctx, `${p1.combo} HITS!`, 200, 170, 30, '#facc15', 'left'); text(ctx, p1.def.moves[p1.attack?.key || 'jab']?.name || '', 200, 200, 14, '#fff', 'left'); }
  if (p2.combo >= 2) { text(ctx, `${p2.combo} HITS!`, 1080, 170, 30, '#facc15', 'right'); }
  // Announcer banner.
  if (g.banner) {
    ctx.globalAlpha = Math.min(1, g.bannerT / 8);
    text(ctx, g.banner, 640, 300, 64, '#fff', 'center', 900);
    ctx.globalAlpha = Math.min(1, g.bannerT / 8);
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3;
    ctx.strokeText(g.banner, 640, 300);
    ctx.globalAlpha = 1;
  }
  if (g.subBanner) text(ctx, g.subBanner, 640, 352, 20, '#e2e8f0');
}

// --- particles / projectiles -------------------------------------------------
export function drawParticles(ctx, parts) {
  for (const p of parts) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    if (p.kind === 'spark') {
      ctx.strokeStyle = p.color; ctx.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + p.seed;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + Math.cos(a) * p.r, p.y + Math.sin(a) * p.r);
        ctx.stroke();
      }
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, 7); ctx.fill();
    } else if (p.kind === 'ring') {
      ctx.strokeStyle = p.color; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.stroke();
    } else if (p.kind === 'text') {
      text(ctx, p.text, p.x, p.y, 22, p.color);
    }
  }
  ctx.globalAlpha = 1;
}

export function drawProjectile(ctx, pr) {
  ctx.save();
  ctx.translate(pr.x, pr.y);
  ctx.fillStyle = pr.def.accent;
  ctx.beginPath(); ctx.arc(0, 0, 14, 0, 7); ctx.fill();
  ctx.fillStyle = pr.def.color;
  ctx.beginPath(); ctx.arc(0, 0, 9, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, 7); ctx.fill();
  ctx.restore();
}

// --- menus -------------------------------------------------------------------
function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8,8,20,0.78)'; rr(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2; rr(ctx, x, y, w, h, 14); ctx.stroke();
}

export function drawTitle(ctx, t) {
  text(ctx, 'NEON DOJO', 640, 190, 96, '#ff2d95', 'center', 900);
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2;
  ctx.strokeText('NEON DOJO', 640, 190);
  text(ctx, 'JAKARTA 2088 · TWO-PLAYER FIGHTING', 640, 258, 26, '#67e8f9');
  text(ctx, 'Four fighters. Three arenas. One champion.', 640, 300, 18, '#e2e8f0');
  const pulse = 0.6 + 0.4 * Math.sin(t * 0.12);
  ctx.globalAlpha = pulse;
  text(ctx, 'PRESS ENTER — 1: VS CPU   2: 2 PLAYERS   3: TRAINING', 640, 420, 22, '#fff');
  ctx.globalAlpha = 1;
  text(ctx, 'P1  A/D move · W jump · S block · F jab · G kick · H heavy · T special', 640, 520, 16, '#cbd5e1');
  text(ctx, 'P2  Arrows move/jump/block · , jab · . kick · / heavy · \' special', 640, 548, 16, '#cbd5e1');
  text(ctx, 'M mute · Esc menu', 640, 580, 14, '#94a3b8');
}

export function drawModeSelect(ctx, sel) {
  text(ctx, 'CHOOSE YOUR BATTLE', 640, 120, 40, '#fff');
  const modes = [
    ['1', 'VS CPU', 'Fight the machine — Rookie, Rival or Master'],
    ['2', '2 PLAYERS', 'One keyboard, two fighters, bragging rights'],
    ['3', 'TRAINING', 'A patient dummy. Learn every move.'],
  ];
  modes.forEach((m, i) => {
    const y = 200 + i * 110;
    panel(ctx, 340, y, 600, 84);
    if (sel === i) { ctx.strokeStyle = '#facc15'; ctx.lineWidth = 4; rr(ctx, 340, y, 600, 84, 14); ctx.stroke(); }
    text(ctx, m[0], 390, y + 42, 28, '#facc15');
    text(ctx, m[1], 440, y + 32, 26, '#fff', 'left');
    text(ctx, m[2], 440, y + 60, 15, '#cbd5e1', 'left');
  });
  text(ctx, '↑ ↓ to choose · Enter to confirm · Esc back', 640, 560, 16, '#94a3b8');
}

export function drawDifficulty(ctx, sel) {
  text(ctx, 'HOW STRONG IS THE MACHINE?', 640, 140, 36, '#fff');
  const ds = ['ROOKIE — slow, forgiving', 'RIVAL — a real fight', 'MASTER — reads your habits'];
  ds.forEach((d, i) => {
    const y = 230 + i * 100;
    panel(ctx, 380, y, 520, 72);
    if (sel === i) { ctx.strokeStyle = '#facc15'; ctx.lineWidth = 4; rr(ctx, 380, y, 520, 72, 14); ctx.stroke(); }
    text(ctx, d, 640, y + 36, 22, sel === i ? '#facc15' : '#e2e8f0');
  });
  text(ctx, '↑ ↓ to choose · Enter to confirm · Esc back', 640, 560, 16, '#94a3b8');
}

function wrapText(ctx, s, cx, y, size, color, maxW) {
  ctx.fillStyle = color;
  ctx.font = `800 ${size}px Arial`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const words = s.split(' ');
  const lines = [''];
  for (const wd of words) {
    const trial = lines[lines.length - 1] ? lines[lines.length - 1] + ' ' + wd : wd;
    if (ctx.measureText(trial).width > maxW && lines[lines.length - 1]) lines.push(wd);
    else lines[lines.length - 1] = trial;
  }
  lines.forEach((ln, i) => ctx.fillText(ln, cx, y + i * 16));
}

export function drawCharSelect(ctx, fighters, p1i, p2i, picking, cpuMode) {
  text(ctx, picking === 1 ? 'PLAYER 1 — CHOOSE YOUR FIGHTER' : (cpuMode ? 'CPU — CHOOSES ITS FIGHTER' : 'PLAYER 2 — CHOOSE YOUR FIGHTER'), 640, 90, 30, '#fff');
  fighters.forEach((f, i) => {
    const x = 90 + i * 300, y = 150, w = 260, h = 330;
    panel(ctx, x, y, w, h);
    ctx.fillStyle = f.color; ctx.fillRect(x, y, w, 8);
    // Mini portrait: reuse the silhouette via a fake fighter object.
    const fake = { def: f, x: x + w / 2, y: 0, facing: 1, state: 'idle', walkPhase: 0, attack: null, stun: 0 };
    ctx.save();
    ctx.translate(0, -200);
    drawFighter(ctx, fake, 0, 1.0);
    ctx.restore();
    text(ctx, f.name, x + w / 2, y + 200, 30, f.color);
    text(ctx, f.title, x + w / 2, y + 232, 15, '#e2e8f0');
    wrapText(ctx, f.desc, x + w / 2, y + 262, 13, '#cbd5e1', w - 24);
    text(ctx, `HP ${f.hp} · SPD ${f.speed}`, x + w / 2, y + 300, 13, '#94a3b8');
    if (i === p1i) { ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 4; rr(ctx, x - 4, y - 4, w + 8, h + 8, 16); ctx.stroke(); text(ctx, 'P1', x + w / 2, y - 22, 20, '#22d3ee'); }
    if (i === p2i) { ctx.strokeStyle = '#ff2d95'; ctx.lineWidth = 4; rr(ctx, x - 4, y - 4, w + 8, h + 8, 16); ctx.stroke(); text(ctx, cpuMode ? 'CPU' : 'P2', x + w / 2, y + h + 26, 20, '#ff2d95'); }
  });
  text(ctx, picking === 1 ? 'P1: A/D choose · Enter confirm' : 'P2: ←/→ choose · Enter confirm', 640, 540, 16, '#94a3b8');
  if (picking === 1) text(ctx, 'Special: ' + fighters[p1i].moves.special.name + ' — costs 50 meter', 640, 600, 16, '#facc15');
}

export function drawStageSelect(ctx, stages, sel) {
  text(ctx, 'CHOOSE THE ARENA', 640, 110, 38, '#fff');
  stages.forEach((s, i) => {
    const x = 110 + i * 380, y = 190, w = 340, h = 240;
    panel(ctx, x, y, w, h);
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, s.sky[1]); g.addColorStop(1, s.sky[2]);
    ctx.fillStyle = g; ctx.fillRect(x + 8, y + 8, w - 16, 130);
    ctx.fillStyle = s.floor; ctx.fillRect(x + 8, y + 138, w - 16, 94);
    ctx.fillStyle = s.floorLine; ctx.fillRect(x + 8, y + 138, w - 16, 4);
    text(ctx, s.name, x + w / 2, y + 168, 24, s.accent);
    text(ctx, s.sub, x + w / 2, y + 200, 14, '#e2e8f0');
    if (i === sel) { ctx.strokeStyle = '#facc15'; ctx.lineWidth = 4; rr(ctx, x - 4, y - 4, w + 8, h + 8, 16); ctx.stroke(); }
  });
  text(ctx, '← → to choose · Enter to FIGHT', 640, 520, 18, '#94a3b8');
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'PAUSED', 640, 300, 56, '#fff');
  text(ctx, 'P resume · Esc quit to menu · M mute', 640, 370, 18, '#e2e8f0');
}

export { STAGES };
