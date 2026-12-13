// The twelve fish of Lantern Tide: where they live, when they bite, what they are worth.
export const SPOTS = [
  { id: 'reeds', name: 'Reed Shallows', key: '1', depth: 'shallow', tint: '#2e7d6b',
    blurb: 'Warm reeds, quick bites, small silver.' },
  { id: 'pier', name: 'Lantern Pier', key: '2', depth: 'mid', tint: '#2b6ea8',
    blurb: 'Deep water under the lamps. Steady earners.' },
  { id: 'wreck', name: 'Moonwreck', key: '3', depth: 'deep', tint: '#3a4a8f',
    blurb: 'A drowned hull. Slow bites, strange prizes.' },
];

export const DAY_PHASES = [
  { id: 'dawn', name: 'Dawn', sky: ['#f7c98b', '#f2e3c2'], sun: 0.18 },
  { id: 'day', name: 'Midday', sky: ['#8fd0e8', '#dff3ef'], sun: 0.5 },
  { id: 'dusk', name: 'Dusk', sky: ['#e88a5a', '#f7d9a8'], sun: 0.82 },
  { id: 'night', name: 'Lantern Night', sky: ['#16294d', '#33507a'], sun: 0.95 },
];

// rarity: common | uncommon | rare | legend. fight = stamina, surge = how hard it runs.
export const FISH = [
  { id: 'sprat', name: 'Silver Sprat', spot: 'reeds', rarity: 'common', kg: [0.1, 0.4], coins: 4,
    body: '#c8d6da', fin: '#7fa3ad', belly: '#eef4f2', fight: 0.25, surge: 0.3, shape: 'slim' },
  { id: 'perch', name: 'Reed Perch', spot: 'reeds', rarity: 'common', kg: [0.3, 1.1], coins: 8,
    body: '#7fae56', fin: '#e08a3c', belly: '#e8e4b8', fight: 0.4, surge: 0.45, shape: 'deep', stripes: 4 },
  { id: 'frogfish', name: 'Pond Frogfish', spot: 'reeds', rarity: 'uncommon', kg: [0.4, 1.4], coins: 16,
    body: '#5d8a4a', fin: '#3f6634', belly: '#d8e0a8', fight: 0.5, surge: 0.4, shape: 'round', spots: true },
  { id: 'koi', name: 'Ember Koi', spot: 'reeds', rarity: 'rare', kg: [1.2, 3.4], coins: 55,
    body: '#f2ede2', fin: '#d94f30', belly: '#ffffff', fight: 0.65, surge: 0.6, shape: 'deep', patches: '#d94f30' },
  { id: 'mackerel', name: 'Pier Mackerel', spot: 'pier', rarity: 'common', kg: [0.4, 1.6], coins: 11,
    body: '#4a7fa5', fin: '#2c4f6e', belly: '#dcebf2', fight: 0.55, surge: 0.75, shape: 'slim', stripes: 6 },
  { id: 'bream', name: 'Lantern Bream', spot: 'pier', rarity: 'common', kg: [0.6, 2.2], coins: 14,
    body: '#c9a24d', fin: '#8a6a2a', belly: '#f2e2b0', fight: 0.5, surge: 0.5, shape: 'deep' },
  { id: 'eel', name: 'Velvet Eel', spot: 'pier', rarity: 'uncommon', kg: [0.8, 2.8], coins: 30,
    body: '#3d5a52', fin: '#22382f', belly: '#9fb8a4', fight: 0.7, surge: 0.85, shape: 'eel' },
  { id: 'sturgeon', name: 'Old Sturgeon', spot: 'pier', rarity: 'rare', kg: [4, 11], coins: 95,
    body: '#6e7a7d', fin: '#454f52', belly: '#c4cbc4', fight: 0.9, surge: 0.7, shape: 'long', spots: true },
  { id: 'lanternfish', name: 'Lanternfish', spot: 'wreck', rarity: 'uncommon', kg: [0.3, 1.0], coins: 34,
    body: '#2c3e63', fin: '#1b2947', belly: '#7d94c4', fight: 0.45, surge: 0.55, shape: 'round', glow: '#ffd76a' },
  { id: 'grouper', name: 'Wreck Grouper', spot: 'wreck', rarity: 'uncommon', kg: [2, 6.5], coins: 48,
    body: '#8a5a44', fin: '#5e3b2b', belly: '#d9b48f', fight: 0.85, surge: 0.6, shape: 'deep', spots: true },
  { id: 'oarfish', name: 'Ribbon Oarfish', spot: 'wreck', rarity: 'rare', kg: [3, 9], coins: 130,
    body: '#b8c4cc', fin: '#c23b4e', belly: '#e8eef2', fight: 0.8, surge: 0.95, shape: 'ribbon' },
  { id: 'moonwhale', name: 'Moonwhale Calf', spot: 'wreck', rarity: 'legend', kg: [12, 24], coins: 400,
    body: '#4a6fa8', fin: '#33507a', belly: '#dbe7f5', fight: 1.0, surge: 1.0, shape: 'whale', glow: '#bfe0ff' },
];

export const RARITY_WEIGHT = { common: 100, uncommon: 38, rare: 11, legend: 2.2 };
export const RARITY_COLOR = { common: '#cfe3d8', uncommon: '#7fd08a', rare: '#6ab8ff', legend: '#ffc94d' };

// Pick a fish for a spot, phase and lure level. Night favours the glowing deep fish.
export function rollFish(spotId, phaseId, lureLevel, rand) {
  const pool = FISH.filter((f) => f.spot === spotId);
  const weighted = pool.map((f) => {
    let w = RARITY_WEIGHT[f.rarity];
    if (f.rarity !== 'common') w *= 1 + lureLevel * 0.45;
    if (phaseId === 'night' && f.glow) w *= 3.2;
    if (phaseId === 'dawn' && f.rarity === 'rare') w *= 1.8;
    if (phaseId === 'dusk' && f.rarity === 'uncommon') w *= 1.5;
    return { f, w };
  });
  let total = weighted.reduce((s, x) => s + x.w, 0);
  let pick = rand() * total;
  for (const x of weighted) { pick -= x.w; if (pick <= 0) return x.f; }
  return weighted[0].f;
}

export function rollWeight(fish, rand) {
  const [lo, hi] = fish.kg;
  const t = Math.pow(rand(), 1.6); // most fish are modest; a few are trophies
  return Math.round((lo + (hi - lo) * t) * 10) / 10;
}

export function fishValue(fish, kg) {
  const sizeBonus = 1 + Math.max(0, kg - fish.kg[0]) / Math.max(0.1, fish.kg[1] - fish.kg[0]) * 1.4;
  return Math.max(1, Math.round(fish.coins * sizeBonus));
}
