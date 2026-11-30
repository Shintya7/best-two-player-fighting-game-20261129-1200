// ai.js — the CPU opponent. Three difficulties: it reads the gap, walks in,
// blocks sometimes, and picks a move by range. Reaction time and aggression
// scale with difficulty; it never reads the player's inputs directly.
export const DIFFICULTIES = [
  { id: 'easy',   name: 'ROOKIE',  react: 26, aggro: 0.35, block: 0.10, jump: 0.05 },
  { id: 'normal', name: 'RIVAL',   react: 16, aggro: 0.55, block: 0.25, jump: 0.12 },
  { id: 'hard',   name: 'MASTER',  react: 9,  aggro: 0.75, block: 0.40, jump: 0.20 },
];

export class Brain {
  constructor(diff) {
    this.d = diff;
    this.think = 0;      // frames until the next decision
    this.plan = { left: false, right: false, up: false, down: false, jab: false, kick: false, heavy: false, special: false };
    this.rng = Math.random;
  }
  // Returns a fresh input object for this frame (edges only on decision frames).
  decide(me, foe) {
    const out = { left: false, right: false, up: false, down: false, jab: false, kick: false, heavy: false, special: false };
    if (me.busy || me.state === 'ko') return out;
    if (--this.think > 0) {
      // Hold the current walk/block plan between decisions.
      out.left = this.plan.left; out.right = this.plan.right; out.down = this.plan.down;
      return out;
    }
    this.think = this.d.react + Math.floor(this.rng() * 8);
    const gap = Math.abs(foe.x - me.x);
    const toward = foe.x > me.x ? 'right' : 'left';
    const away = toward === 'right' ? 'left' : 'right';
    this.plan = { left: false, right: false, up: false, down: false, jab: false, kick: false, heavy: false, special: false };

    // Foe is mid-attack and close: block or jump away.
    if (foe.state === 'attack' && gap < 150 && this.rng() < this.d.block + 0.25) {
      this.plan.down = true;
      return { ...out, down: true };
    }
    if (gap > 110) {
      // Walk in; sometimes jump in, sometimes fire a projectile special.
      this.plan[toward] = true;
      if (this.rng() < this.d.jump) out.up = true;
      if (me.meter >= 50 && me.cooldown === 0 && me.def.moves.special.projectile && this.rng() < this.d.aggro * 0.4) out.special = true;
      return { ...out, [toward]: true, up: out.up, special: out.special };
    }
    // In range: pick a move by distance and aggression.
    const r = this.rng();
    if (r < this.d.aggro) {
      if (gap < 70) out.jab = true;
      else if (gap < 100) out.kick = true;
      else if (this.rng() < 0.5) out.heavy = true;
      else out.kick = true;
    } else if (r < this.d.aggro + 0.15) {
      this.plan.down = true; // turtle a beat
      return { ...out, down: true };
    } else {
      this.plan[away] = true; // back off, reset spacing
      return { ...out, [away]: true };
    }
    if (me.meter >= 50 && me.cooldown === 0 && this.rng() < 0.3) out.special = true;
    return out;
  }
}
