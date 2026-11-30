// stages.js — the three arenas of Neon Dojo, Jakarta 2088.
// Each stage is a palette plus a procedural skyline; nothing is loaded from disk.
export const STAGES = [
  {
    id: 'dojo',
    name: 'NEON DOJO',
    sub: 'Old Town · Jakarta 2088',
    sky: ['#1a0b2e', '#3b115f', '#7c1d5e'],
    floor: '#241533',
    floorLine: '#ff2d95',
    glow: '#ff2d95',
    accent: '#ffd166',
    buildings: ['#2a1245', '#1c0b33', '#33154f'],
    windows: '#ffd166',
    props: 'lanterns',   // paper lanterns strung across the dojo
  },
  {
    id: 'rooftop',
    name: 'RAIN ROOFTOP',
    sub: 'Sudirman Spires · Storm Night',
    sky: ['#04101f', '#0a2a4a', '#155e75'],
    floor: '#0e2233',
    floorLine: '#22d3ee',
    glow: '#22d3ee',
    accent: '#67e8f9',
    buildings: ['#0a1f33', '#061524', '#0d2a44'],
    windows: '#7dd3fc',
    props: 'rain',        // slanted rain streaks + puddle glints
  },
  {
    id: 'market',
    name: 'NIGHT MARKET',
    sub: 'Glodok Alley · Festival of Lights',
    sky: ['#20060a', '#4a0e18', '#7f1d2e'],
    floor: '#2b1216',
    floorLine: '#fb923c',
    glow: '#fb923c',
    accent: '#fde68a',
    buildings: ['#33101a', '#220a10', '#3d1420'],
    windows: '#fbbf24',
    props: 'stalls',      // awning stalls with warm bulbs
  },
];

export function stageById(id) {
  return STAGES.find((s) => s.id === id) || STAGES[0];
}

// Deterministic pseudo-random from a seed, so scripted shots render identically.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
