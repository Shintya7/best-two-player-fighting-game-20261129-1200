// combat.js — the fighting itself: one Fighter entity per combatant plus
// projectiles, hit resolution, hit-stop, block/chip, knockback and meter.
// All timing is in frames at 60 fps. Ground is y = 0 (feet on the floor).
import { fighterById } from './fighters.js';

export const ARENA = { left: 90, right: 1190, floorY: 560 };
export const ROUND_TIME = 60;

export class Fighter {
  constructor(def, x, facing) {
    this.def = def;
    this.x = x;
    this.y = 0;            // height above the floor
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;  // 1 = faces right, -1 = faces left
    this.hp = def.hp;
    this.maxHp = def.hp;
    this.displayHp = def.hp; // drains behind real hp (chip trail)
    this.meter = 0;
    this.cooldown = 0;
    this.state = 'idle';   // idle|walk|jump|crouch|block|attack|hit|blockstun|ko|win|dash
    this.attack = null;    // { key, move, frame, didHit }
    this.stun = 0;         // hitstun / blockstun frames left
    this.hitStop = 0;      // freeze frames (set by main on landing hits)
    this.walkPhase = 0;
    this.roundsWon = 0;
    this.combo = 0;        // hits landed in the current combo
    this.comboTimer = 0;
    this.jumps = 0;
    this.dashT = 0;
  }
  get w() { return 46 * this.def.bulk; }
  get h() { return this.def.height; }
  get blocking() { return this.state === 'block'; }
  get busy() { return this.state === 'attack' || this.state === 'hit' || this.state === 'blockstun' || this.state === 'ko' || this.state === 'win'; }
  get grounded() { return this.y <= 0; }

  reset(x, facing) {
    this.x = x; this.y = 0; this.vx = 0; this.vy = 0; this.facing = facing;
    this.hp = this.maxHp; this.displayHp = this.maxHp;
    this.meter = 0; this.cooldown = 0; this.state = 'idle'; this.attack = null;
    this.stun = 0; this.hitStop = 0; this.combo = 0; this.comboTimer = 0; this.dashT = 0;
  }

  startAttack(key) {
    const move = this.def.moves[key];
    if (!move || this.busy || !this.grounded && key !== 'special') return null;
    if (key === 'special') {
      if (this.meter < 50 || this.cooldown > 0) return null;
      this.meter += move.meter; // meter is negative cost
      this.cooldown = move.cooldown;
    }
    this.state = 'attack';
    this.attack = { key, move, frame: 0, didHit: false };
    this.vx = 0;
    return move;
  }

  // One frame of this fighter's own physics/state. `foe` is the opponent.
  // Returns an event string for the main loop: 'jump' | 'attack-start' | null.
  step(inp, foe) {
    if (this.hitStop > 0) { this.hitStop--; return null; }
    if (this.state === 'ko' || this.state === 'win') return null;
    if (this.cooldown > 0) this.cooldown--;
    if (this.comboTimer > 0 && --this.comboTimer === 0) this.combo = 0;

    // Face the foe while grounded and free.
    if (this.grounded && !this.busy) this.facing = foe.x >= this.x ? 1 : -1;

    if (this.stun > 0) {
      this.stun--;
      if (this.stun === 0 && this.state !== 'ko') this.state = 'idle';
    } else if (this.state === 'attack' && this.attack) {
      const a = this.attack;
      a.frame++;
      const total = a.move.startup + a.move.active + a.move.recovery;
      if (a.move.dash && a.frame >= a.move.startup && a.frame < a.move.startup + a.move.active) {
        this.x += this.facing * 14; // Storm Dash carries Sinta forward
      }
      if (a.frame >= total) { this.attack = null; this.state = 'idle'; }
    } else if (this.state === 'dash') {
      this.dashT--;
      this.x += this.facing * 15;
      if (this.dashT <= 0) this.state = 'idle';
    } else if (this.grounded) {
      if (inp.down) { this.state = 'block'; this.vx = 0; }
      else if (inp.up && this.jumps === 0) {
        this.vy = this.def.jump; this.jumps = 1; this.state = 'jump';
        return 'jump';
      } else if (inp.left || inp.right) {
        const dir = inp.left ? -1 : 1;
        this.x += dir * this.def.speed;
        this.state = 'walk';
        this.walkPhase += 0.22;
      } else this.state = 'idle';
      // Attacks are edge-triggered; only one can start per frame.
      if (!this.busy) {
        if (inp.jab) this.startAttack('jab');
        else if (inp.kick) this.startAttack('kick');
        else if (inp.heavy) this.startAttack('heavy');
        else if (inp.special) this.startAttack('special');
      }
    }

    // Gravity and floor.
    if (!this.grounded || this.vy !== 0) {
      this.vy -= 0.7;
      this.y += this.vy;
      if (this.y <= 0) { this.y = 0; this.vy = 0; this.jumps = 0; if (this.state === 'jump') this.state = 'idle'; }
    }
    // Arena walls + body push-apart handled by main; clamp here too.
    this.x = Math.max(ARENA.left, Math.min(ARENA.right, this.x));
    // Chip trail on the health bar.
    if (this.displayHp > this.hp) this.displayHp = Math.max(this.hp, this.displayHp - 0.35);
    return null;
  }

  // Resolve my active attack frames against the foe. Returns a hit event or null.
  tryHit(foe) {
    if (!this.attack || this.attack.didHit) return null;
    const a = this.attack;
    const m = a.move;
    if (a.frame < m.startup || a.frame >= m.startup + m.active) return null;
    // Shockwave hits along the ground in front of Bimo.
    if (m.shockwave) {
      const dist = Math.abs(foe.x - this.x);
      if (dist > m.range || !foe.grounded) return null;
    } else if (m.projectile || m.dash) {
      return null; // projectiles/dash resolve in resolveProjectiles / dash check
    } else {
      const reach = m.range + this.w / 2 + foe.w / 2;
      const dist = Math.abs(foe.x - this.x);
      const facingOk = (foe.x - this.x) * this.facing > 0;
      if (dist > reach || !facingOk) return null;
      if (Math.abs(foe.y - this.y) > 70) return null; // whiffs over a jump
    }
    a.didHit = true;
    return applyHit(this, foe, m);
  }
}

// Apply one landed hit. Returns { kind: 'hit'|'block'|'ko', dmg, heavy }.
export function applyHit(att, foe, m) {
  const blocked = foe.blocking && foe.grounded && (foe.x - att.x) * att.facing > 0;
  if (blocked) {
    const chip = 1;
    foe.hp = Math.max(0, foe.hp - chip);
    foe.state = 'blockstun';
    foe.stun = 10;
    foe.vx = 0;
    foe.x += att.facing * 3;
    att.meter = Math.min(100, att.meter + 3);
    return { kind: 'block', dmg: chip, heavy: false };
  }
  foe.hp = Math.max(0, foe.hp - m.dmg);
  foe.combo = 0;
  att.combo++;
  att.comboTimer = 90;
  att.meter = Math.min(100, att.meter + m.meter);
  foe.meter = Math.min(100, foe.meter + 4);
  const heavy = m.dmg >= 12;
  foe.state = foe.hp <= 0 ? 'ko' : 'hit';
  foe.stun = m.stun;
  foe.hitStop = heavy ? 7 : 4;
  att.hitStop = heavy ? 7 : 4;
  foe.x += att.facing * m.knock;
  if (m.launcher && foe.hp > 0) { foe.vy = 8; foe.y = Math.max(foe.y, 1); }
  if (foe.hp <= 0) { foe.state = 'ko'; foe.stun = 0; }
  return { kind: foe.hp <= 0 ? 'ko' : 'hit', dmg: m.dmg, heavy };
}

// ---- projectiles (Ember Wave, Crescent Arc) ----
export class Projectile {
  constructor(owner, def, x, y) {
    this.owner = owner;
    this.def = def;
    this.x = x;
    this.y = y;
    this.vx = owner.facing * 9;
    this.dmg = def.moves.special.dmg;
    this.dead = false;
  }
  step(foe) {
    this.x += this.vx;
    if (this.x < 40 || this.x > 1240) { this.dead = true; return null; }
    if (!foe || foe.state === 'ko') return null;
    const foeScreenY = 560 - foe.y - foe.h * 0.55;
    if (Math.abs(foe.x - this.x) < 34 && Math.abs(foeScreenY - this.y) < 90) {
      this.dead = true;
      return applyHit(this.owner, foe, this.def.moves.special);
    }
    return null;
  }
}

export function makeFighter(id, x, facing) {
  return new Fighter(fighterById(id), x, facing);
}
