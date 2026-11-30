// main.js — Neon Dojo, Jakarta 2088. Boot, screen state machine, fight loop,
// rounds, timer, projectiles, particles, screen shake and scripted shots.
// One canvas, 1280x720, 60 fps. No network, no assets: everything is drawn.
import { FIGHTERS, fighterById } from './fighters.js';
import { STAGES, stageById } from './stages.js';
import { Input, P1_KEYS, P2_KEYS } from './input.js';
import { makeFighter, ARENA, ROUND_TIME, Projectile } from './combat.js';
import { applyHit } from './combat.js';
import { Brain, DIFFICULTIES } from './ai.js';
import { Sound } from './audio.js';
import * as R from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = R.W; canvas.height = R.H;

const input = new Input();
const sound = new Sound();
const params = new URLSearchParams(location.search);

// ---- game state ------------------------------------------------------------
const game = {
  screen: 'title',        // title|mode|difficulty|select|stage|fight
  mode: 'cpu',            // cpu|versus|training
  diff: DIFFICULTIES[1],
  stages: STAGES,
  stage: STAGES[0],
  p1: null, p2: null,
  p1Sel: 0, p2Sel: 1, stageSel: 0, modeSel: 0, diffSel: 1, pick: 1,
  brain: null,
  round: 1,
  phase: 'intro',         // intro|fight|roundEnd|matchEnd
  phaseT: 0,
  timer: ROUND_TIME,
  timerFrames: 0,
  banner: null, subBanner: null, bannerT: 0,
  projectiles: [],
  particles: [],
  shake: 0,
  t: 0,
  frozen: false,
  paused: false,
  winner: null,
  trainingInfo: 0,
};

function burst(x, y, color, n) {
  for (let i = 0; i < (n || 1); i++) {
    game.particles.push({ kind: 'spark', x: x + (Math.random() - 0.5) * 30, y: y + (Math.random() - 0.5) * 30, r: 26 + Math.random() * 22, life: 10, max: 10, color, seed: Math.random() * 6 });
  }
  game.particles.push({ kind: 'ring', x, y, r: 12, life: 8, max: 8, color });
}
function damageText(x, y, dmg) {
  game.particles.push({ kind: 'text', x, y, text: String(dmg), life: 30, max: 30, color: '#fff' });
}
function showBanner(main, sub, frames) {
  game.banner = main; game.subBanner = sub || null; game.bannerT = frames || 70;
}

function startMatch() {
  const s1 = FIGHTERS[game.p1Sel], s2 = FIGHTERS[game.p2Sel];
  game.p1 = makeFighter(s1.id, 440, 1);
  game.p2 = makeFighter(s2.id, 840, -1);
  game.stage = STAGES[game.stageSel];
  game.round = 1;
  game.winner = null;
  game.projectiles = []; game.particles = [];
  game.brain = game.mode === 'cpu' ? new Brain(game.diff) : null;
  startRound();
  game.screen = 'fight';
}

function startRound() {
  game.p1.reset(440, 1);
  game.p2.reset(840, -1);
  game.p1.roundsWon = game.round === 1 ? 0 : game.p1.roundsWon;
  game.p2.roundsWon = game.round === 1 ? 0 : game.p2.roundsWon;
  game.timer = ROUND_TIME; game.timerFrames = 0;
  game.projectiles = [];
  game.phase = 'intro'; game.phaseT = 0;
  showBanner(`ROUND ${game.round}`, game.mode === 'training' ? 'Training — dummy does not fight back' : 'FIGHT!', 80);
  sound.round();
}

function endRound(winner, how) {
  game.phase = 'roundEnd'; game.phaseT = 0;
  if (winner) {
    winner.roundsWon++;
    winner.state = 'win';
    const loser = winner === game.p1 ? game.p2 : game.p1;
    if (loser.hp > 0) loser.state = 'ko';
    showBanner(how === 'timeout' ? 'TIME UP!' : 'K.O.!', `${winner.def.name} takes Round ${game.round}`, 150);
    sound.ko();
    burst(loser.x, 520, loser.def.color, 3);
  } else {
    showBanner('DRAW', 'Nobody takes the round', 120);
  }
  if (game.mode === 'training' && game.p2.hp <= 0) {
    // Dummy resets so practice never stops.
    setTimeout(() => { if (game.screen === 'fight') { game.p2.reset(840, -1); game.p2.roundsWon = 0; game.p1.roundsWon = 0; startRound(); } }, 10);
  }
}

function endMatch(winner) {
  game.phase = 'matchEnd'; game.phaseT = 0;
  game.winner = winner;
  showBanner(`${winner.def.name} WINS!`, game.mode === 'versus' ? 'Rematch? Enter = again · Esc = menu' : 'Enter = rematch · Esc = menu', 9999);
}

// ---- per-frame fight update --------------------------------------------------
function fightStep() {
  const g = game;
  if (g.phase === 'intro') {
    if (++g.phaseT > 80) { g.phase = 'fight'; g.banner = null; g.subBanner = null; }
    return;
  }
  if (g.phase === 'roundEnd') {
    if (++g.phaseT > 150) {
      if (g.p1.roundsWon >= 2 || g.p2.roundsWon >= 2) endMatch(g.p1.roundsWon >= 2 ? g.p1 : g.p2);
      else { g.round++; startRound(); }
    }
    return;
  }
  if (g.phase === 'matchEnd') return;

  // Timer.
  if (++g.timerFrames >= 60) { g.timerFrames = 0; g.timer--; }
  if (g.timer <= 0) {
    const w = g.p1.hp === g.p2.hp ? null : (g.p1.hp > g.p2.hp ? g.p1 : g.p2);
    endRound(w, 'timeout');
    return;
  }

  // Inputs.
  const in1 = input.read(P1_KEYS);
  let in2;
  if (g.mode === 'cpu' || g.mode === 'training') {
    in2 = g.mode === 'training' ? { left: false, right: false, up: false, down: false, jab: false, kick: false, heavy: false, special: false } : g.brain.decide(g.p2, g.p1);
  } else in2 = input.read(P2_KEYS);

  // Specials spawn projectiles / dash at startup.
  for (const [f, inp] of [[g.p1, in1], [g.p2, in2]]) {
    const ev = f.step(inp, f === g.p1 ? g.p2 : g.p1);
    if (ev === 'jump') sound.jump();
    if (f.attack && f.attack.key === 'special' && !f.attack.spawned && f.attack.frame >= f.attack.move.startup) {
      f.attack.spawned = true;
      const m = f.attack.move;
      sound.special();
      if (m.projectile) g.projectiles.push(new Projectile(f, f.def, f.x + f.facing * 60, 470 - f.y));
      else if (m.dash) { f.state = 'dash'; f.dashT = 10; f.attack = null; }
      else if (m.shockwave) { burst(f.x + f.facing * 150, 545, f.def.accent, 2); g.shake = 10; }
    }
  }

  // Body push-apart so fighters never stand inside each other.
  const minGap = (g.p1.w + g.p2.w) / 2 + 8;
  if (g.p1.grounded && g.p2.grounded && Math.abs(g.p1.x - g.p2.x) < minGap) {
    const mid = (g.p1.x + g.p2.x) / 2;
    const dir = g.p1.x < g.p2.x ? -1 : 1;
    g.p1.x = Math.max(ARENA.left, mid + dir * minGap / 2);
    g.p2.x = Math.min(ARENA.right, mid - dir * minGap / 2);
  }

  // Melee hits.
  for (const [att, foe] of [[g.p1, g.p2], [g.p2, g.p1]]) {
    // Dash attack contact.
    if (att.state === 'dash' && !att.dashHit && Math.abs(foe.x - att.x) < 60 && Math.abs(foe.y - att.y) < 80) {
      att.dashHit = true;
      const ev2 = applyHit(att, foe, att.def.moves.special);
      resolveHit(att, foe, att.def.moves.special, ev2);
      continue;
    }
    const ev = att.tryHit(foe);
    if (ev) resolveHit(att, foe, att.attack.move, ev);
  }
  // Reset dash-hit flag when not dashing.
  for (const f of [g.p1, g.p2]) if (f.state !== 'dash') f.dashHit = false;

  // Projectiles.
  for (const pr of g.projectiles) {
    const foe = pr.owner === g.p1 ? g.p2 : g.p1;
    const ev = pr.step(foe);
    if (ev) resolveHit(pr.owner, foe, pr.def.moves.special, ev);
  }
  g.projectiles = g.projectiles.filter((p) => !p.dead);

  // Particles age.
  for (const p of g.particles) { p.life--; if (p.kind === 'ring') p.r += 4; if (p.kind === 'text') p.y -= 1.2; }
  g.particles = g.particles.filter((p) => p.life > 0);
  if (g.bannerT > 0 && --g.bannerT === 0) { g.banner = null; g.subBanner = null; }
  if (g.shake > 0) g.shake *= 0.86;

  // Round end check.
  if (g.p1.hp <= 0 || g.p2.hp <= 0) {
    const w = g.p1.hp <= 0 ? g.p2 : g.p1;
    endRound(w, 'ko');
  }
}

function resolveHit(att, foe, move, ev) {
  const hitX = foe.x - att.facing * 10, hitY = 560 - foe.y - foe.h * 0.55;
  if (!ev) ev = { kind: 'hit', dmg: move.dmg, heavy: move.dmg >= 12 };
  if (ev.kind === 'block') {
    sound.block();
    burst(hitX, hitY, '#93c5fd', 1);
  } else {
    if (ev.heavy) { sound.heavy(); game.shake = 9; } else sound.hit();
    burst(hitX, hitY, att.def.accent, ev.heavy ? 3 : 2);
    damageText(hitX, hitY - 46, ev.dmg);
  }
}

// ---- menu navigation ---------------------------------------------------------
function menuStep() {
  const g = game;
  const enter = input.wasPressed('Enter') || input.wasPressed('NumpadEnter');
  if (input.wasPressed('KeyM')) sound.muted = !sound.muted;
  if (g.screen === 'title') {
    if (enter || input.wasPressed('Digit1')) { g.mode = 'cpu'; g.screen = 'difficulty'; g.diffSel = 1; sound.select(); }
    else if (input.wasPressed('Digit2')) { g.mode = 'versus'; g.screen = 'select'; g.pick = 1; g.p1Sel = 0; g.p2Sel = 1; sound.select(); }
    else if (input.wasPressed('Digit3')) { g.mode = 'training'; g.screen = 'select'; g.pick = 1; g.p1Sel = 0; g.p2Sel = 3; sound.select(); }
    return;
  }
  if (g.screen === 'mode') { g.screen = 'difficulty'; return; }
  if (g.screen === 'difficulty') {
    if (input.wasPressed('ArrowUp') || input.wasPressed('KeyW')) g.diffSel = (g.diffSel + 2) % 3;
    if (input.wasPressed('ArrowDown') || input.wasPressed('KeyS')) g.diffSel = (g.diffSel + 1) % 3;
    if (enter) { g.diff = DIFFICULTIES[g.diffSel]; g.screen = 'select'; g.pick = 1; g.p1Sel = 0; g.p2Sel = 1; sound.select(); }
    if (input.wasPressed('Escape')) g.screen = 'title';
    return;
  }
  if (g.screen === 'select') {
    const left1 = input.wasPressed('KeyA'), right1 = input.wasPressed('KeyD');
    const left2 = input.wasPressed('ArrowLeft'), right2 = input.wasPressed('ArrowRight');
    if (g.pick === 1) {
      if (left1) g.p1Sel = (g.p1Sel + FIGHTERS.length - 1) % FIGHTERS.length;
      if (right1) g.p1Sel = (g.p1Sel + 1) % FIGHTERS.length;
      if (enter) {
        sound.select();
        if (g.mode === 'cpu') { g.p2Sel = Math.floor(Math.random() * FIGHTERS.length); g.screen = 'stage'; }
        else if (g.mode === 'training') { g.p2Sel = 2; g.screen = 'stage'; }
        else { g.pick = 2; if (g.p2Sel === g.p1Sel) g.p2Sel = (g.p1Sel + 1) % FIGHTERS.length; }
      }
    } else {
      if (left2) g.p2Sel = (g.p2Sel + FIGHTERS.length - 1) % FIGHTERS.length;
      if (right2) g.p2Sel = (g.p2Sel + 1) % FIGHTERS.length;
      if (enter) { sound.select(); g.screen = 'stage'; }
    }
    if (input.wasPressed('Escape')) g.screen = 'title';
    return;
  }
  if (g.screen === 'stage') {
    if (input.wasPressed('KeyA') || input.wasPressed('ArrowLeft')) g.stageSel = (g.stageSel + STAGES.length - 1) % STAGES.length;
    if (input.wasPressed('KeyD') || input.wasPressed('ArrowRight')) g.stageSel = (g.stageSel + 1) % STAGES.length;
    if (enter) { sound.select(); startMatch(); }
    if (input.wasPressed('Escape')) g.screen = 'select';
    return;
  }
}

// ---- render ------------------------------------------------------------------
function render() {
  const g = game;
  ctx.save();
  if (g.shake > 0.5) ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
  if (g.screen === 'fight') {
    R.drawStage(ctx, g.stage, g.t, 1234);
    for (const pr of g.projectiles) R.drawProjectile(ctx, pr);
    R.drawFighter(ctx, g.p2, g.t);
    R.drawFighter(ctx, g.p1, g.t);
    R.drawParticles(ctx, g.particles);
    R.drawHUD(ctx, g);
    if (g.mode === 'training') {
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(440, 660, 400, 34);
      ctx.fillStyle = '#facc15'; ctx.font = '800 15px Arial';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('TRAINING — F jab · G kick · H heavy · T special · R reset dummy', 640, 678);
    }
    if (g.phase === 'matchEnd') {
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, 0, R.W, R.H);
      ctx.fillStyle = '#fff'; ctx.font = '900 54px Arial Black, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`${g.winner.def.name} WINS THE MATCH!`, 640, 300);
      ctx.font = '800 20px Arial'; ctx.fillStyle = '#e2e8f0';
      ctx.fillText('Enter = rematch · Esc = back to menu', 640, 360);
    }
    if (g.paused) R.drawPaused(ctx);
  } else {
    R.drawStage(ctx, STAGES[0], g.t, 1234);
    if (g.screen === 'title') R.drawTitle(ctx, g.t);
    else if (g.screen === 'difficulty') R.drawDifficulty(ctx, g.diffSel);
    else if (g.screen === 'select') R.drawCharSelect(ctx, FIGHTERS, g.p1Sel, g.p2Sel, g.pick, g.mode === 'cpu');
    else if (g.screen === 'stage') R.drawStageSelect(ctx, STAGES, g.stageSel);
  }
  ctx.restore();
}

// ---- main loop -----------------------------------------------------------------
function frame() {
  const g = game;
  if (!g.frozen) {
    g.t++;
    if (g.screen === 'fight') {
      if (input.wasPressed('KeyP')) g.paused = !g.paused;
      if (input.wasPressed('Escape')) { g.screen = 'title'; g.paused = false; }
      if (input.wasPressed('KeyM')) sound.muted = !sound.muted;
      if (input.wasPressed('KeyR') && g.mode === 'training') { g.p2.reset(840, -1); startRound(); }
      if (g.phase === 'matchEnd' && (input.wasPressed('Enter') || input.wasPressed('NumpadEnter'))) startMatch();
      if (!g.paused) fightStep();
    } else menuStep();
  }
  render();
  input.endFrame();
  requestAnimationFrame(frame);
}

// ---- scripted shots ------------------------------------------------------------
const shot = params.get('shot');
if (shot) {
  game.mode = 'versus';
  game.stageSel = 0;
  applyShot(game, shot, Number(params.get('seed') || 1));
} else {
  game.screen = 'title';
}

// First gesture unlocks audio.
window.addEventListener('keydown', () => sound.ensure(), { once: true });
window.addEventListener('pointerdown', () => sound.ensure(), { once: true });

requestAnimationFrame(frame);
