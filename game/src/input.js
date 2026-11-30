// input.js — one-keyboard two-player controls, plus menu keys.
// P1: A/D move, W jump, S block, F jab, G kick, H heavy, T special.
// P2: arrows move/jump/block, , jab, . kick, / heavy, ' special.
// Keys are tracked as a held set plus a per-frame "just pressed" edge set.
export const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS',
  jab: 'KeyF', kick: 'KeyG', heavy: 'KeyH', special: 'KeyT',
};
export const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown',
  jab: 'Comma', kick: 'Period', heavy: 'Slash', special: 'Quote',
};

export class Input {
  constructor() {
    this.held = new Set();
    this.pressed = new Set();   // edge: pressed since last consume
    this.anyPressed = new Set();
    this._onDown = (e) => {
      if (e.repeat) return;
      this.held.add(e.code);
      this.pressed.add(e.code);
      this.anyPressed.add(e.code);
      // Keep arrows/space from scrolling the page.
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    };
    this._onUp = (e) => this.held.delete(e.code);
    window.addEventListener('keydown', this._onDown);
    window.addEventListener('keyup', this._onUp);
  }
  // Read one player's directional + attack state from a key map.
  read(map) {
    return {
      left: this.held.has(map.left),
      right: this.held.has(map.right),
      up: this.held.has(map.up),
      down: this.held.has(map.down),
      jab: this.pressed.has(map.jab),
      kick: this.pressed.has(map.kick),
      heavy: this.pressed.has(map.heavy),
      special: this.pressed.has(map.special),
    };
  }
  // Edge: was this code pressed since the last frame? (menu navigation)
  wasPressed(code) { return this.pressed.has(code); }
  anyKey() { return this.anyPressed.size > 0; }
  endFrame() { this.pressed.clear(); this.anyPressed.clear(); }
}
