// shots.js — deterministic scripted scenes for the screenshots (?shot=<name>&seed=1).
// Each scene builds a frozen fight state: same seed, same pixels, every run.
// Scenes: cover (mid-exchange, spark + full HUD), ko (K.O. banner, winner pose),
// select (character select), clash (special projectile in flight).
import { makeFighter } from './combat.js';
import { mulberry32 } from './stages.js';

export function applyShot(game, name, seed) {
  const rnd = mulberry32(seed || 1);
  game.frozen = true;
  game.screen = 'fight';
  game.mode = 'versus';
  game.stage = game.stages[0];
  game.round = 1;
  game.timer = 47;
  game.p1 = makeFighter('raka', 520, 1);
  game.p2 = makeFighter('sinta', 760, -1);
  game.p1.roundsWon = 0; game.p2.roundsWon = 0;
  game.projectiles = [];
  game.particles = [];
  game.banner = null; game.subBanner = null;

  if (name === 'cover') {
    // Both mid-exchange: Raka's heavy just landed on Sinta, spark bursting.
    game.p1.state = 'attack';
    game.p1.attack = { key: 'heavy', move: game.p1.def.moves.heavy, frame: 17, didHit: true };
    game.p1.x = 560; game.p2.x = 700;
    game.p2.state = 'hit'; game.p2.stun = 18; game.p2.hp = 58; game.p2.displayHp = 72;
    game.p1.hp = 84; game.p1.displayHp = 84; game.p1.meter = 62; game.p2.meter = 34;
    game.p1.combo = 3; game.p1.comboTimer = 90;
    game.particles.push({ kind: 'spark', x: 690, y: 430, r: 42, life: 8, max: 10, color: '#ffd166', seed: rnd() * 6 });
    game.particles.push({ kind: 'ring', x: 690, y: 430, r: 30, life: 8, max: 10, color: '#ff5a2a' });
    game.particles.push({ kind: 'text', x: 700, y: 380, text: '14', life: 8, max: 10, color: '#fff' });
    game.banner = null;
  } else if (name === 'ko') {
    // Round over: Sinta flat on the floor, Raka in a win pose, K.O. banner up.
    game.p1.x = 540; game.p2.x = 760;
    game.p1.state = 'win'; game.p1.roundsWon = 1;
    game.p2.state = 'ko'; game.p2.hp = 0; game.p2.displayHp = 0;
    game.p1.hp = 41; game.p1.displayHp = 41; game.p1.meter = 80;
    game.timer = 0;
    game.banner = 'K.O.!'; game.bannerT = 20;
    game.subBanner = 'RAKA takes Round 1 — first to 2 rounds wins';
    game.particles.push({ kind: 'spark', x: 760, y: 480, r: 55, life: 8, max: 10, color: '#ff5a2a', seed: rnd() * 6 });
    game.particles.push({ kind: 'ring', x: 760, y: 500, r: 48, life: 8, max: 10, color: '#ffd166' });
  } else if (name === 'select') {
    game.frozen = false; // select screen animates lightly; scene is still fixed
    game.screen = 'select';
    game.pick = 1; game.p1Sel = 0; game.p2Sel = 1;
    return;
  } else if (name === 'clash') {
    // Specials in flight: Raka's Ember Wave vs Dewi's Crescent Arc.
    game.p2 = makeFighter('dewi', 820, -1);
    game.p1.x = 420; game.p2.x = 820;
    game.p1.state = 'attack';
    game.p1.attack = { key: 'special', move: game.p1.def.moves.special, frame: 15, didHit: false };
    game.p1.meter = 12; game.p2.meter = 88;
    game.p2.state = 'attack';
    game.p2.attack = { key: 'special', move: game.p2.def.moves.special, frame: 14, didHit: false };
    game.p1.hp = 90; game.p1.displayHp = 90; game.p2.hp = 76; game.p2.displayHp = 76;
    game.projectiles.push({ x: 620, y: 470, vx: 9, dmg: 12, def: game.p1.def, owner: game.p1, dead: false });
    game.projectiles.push({ x: 700, y: 450, vx: -9, dmg: 11, def: game.p2.def, owner: game.p2, dead: false });
    game.particles.push({ kind: 'spark', x: 660, y: 460, r: 36, life: 8, max: 10, color: '#e9d5ff', seed: rnd() * 6 });
    game.banner = null;
  }
  game.t = 0;
}
