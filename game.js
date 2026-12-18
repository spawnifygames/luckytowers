/* ==========================================================================
   LUCKY TOWERS — gameplay source (bundled into game.js)
   01 · core helpers, themes, items, icons, audio
   ========================================================================== */
(() => {
'use strict';

/* ----------------------------- tiny utilities ----------------------------- */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const randInt = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
const choice = (arr) => arr[Math.floor(Math.random() * arr.length)];
const shuffle = (arr) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const approach = (cur, target, maxDelta) => (cur < target ? Math.min(cur + maxDelta, target) : Math.max(cur - maxDelta, target));
const damp = (rate, dt) => 1 - Math.exp(-rate * dt);
const unitAngleDelta = (a, b) => {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};
const fmtTime = (s) => {
  s = Math.max(0, Math.floor(s));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const makeRng = (seed) => {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const $ = (id) => document.getElementById(id);

/* --------------------------------- constants ------------------------------ */
const TOP_Y = 40;              // the Y coordinate of every pillar's top surface
const CAGE_TIME = 3.0;         // glass cage countdown
const PLAYER_RADIUS = 0.3;
const ENTITY_HEIGHT = 1.8;
const EYE_HEIGHT = 1.62;
const REACH = 6.0;
const MAX_HP = 20;
const HOTBAR_SLOTS = 6;
const BOT_NAMES = [
  'LuckyLuke', 'BlockyBob', 'PillarPete', 'VoidVera', 'CraftyCat', 'MissTower', 'SirSplats', 'TNTina',
  'UpdraftUlf', 'BouncyBen', 'GoldieGwen', 'ClutchKing', 'NoobSlayer', 'FrostyFinn', 'ZigzagZoe',
  'CaptainCobble', 'MissileMia', 'Drift', 'KABOOM', 'PixelPip', 'YoloYuki', 'BrickBri', 'Echo', 'SplatSam'
];
const RANDOM_CALLSIGNS = ['You', 'Ace', 'Nova', 'Pip', 'Rook', 'Zest', 'Moss', 'Fizz', 'Juno', 'Echo', 'Kip', 'Wren', 'Bolt', 'Lux'];
const BOT_PALETTES = [
  { shirt: '#ff6f61', shirtDark: '#c9473b', pants: '#2c3e73', skin: '#f3c18f', hair: '#3b231a', accent: '#ffd35c' },
  { shirt: '#42c9a5', shirtDark: '#238f76', pants: '#3b2b63', skin: '#8d5a3b', hair: '#191411', accent: '#fff1c7' },
  { shirt: '#5b8cff', shirtDark: '#365fc4', pants: '#2b2f4a', skin: '#f7d3ad', hair: '#d9a441', accent: '#ffe27a' },
  { shirt: '#f7b844', shirtDark: '#c28322', pants: '#3d5a80', skin: '#c98e63', hair: '#4a2a1b', accent: '#ff6f61' },
  { shirt: '#b06bff', shirtDark: '#7b3ed1', pants: '#2d2348', skin: '#f4c7a2', hair: '#1d1a2e', accent: '#6cf0ff' },
  { shirt: '#ff6fa8', shirtDark: '#c9437b', pants: '#2f3f66', skin: '#f0b78c', hair: '#6e3b22', accent: '#ffe58f' },
  { shirt: '#54d46b', shirtDark: '#2f9c47', pants: '#40365c', skin: '#9a6646', hair: '#141018', accent: '#ffffff' },
  { shirt: '#ff8d3a', shirtDark: '#c45e18', pants: '#28415a', skin: '#f6d0aa', hair: '#7a4b2a', accent: '#b8f3ff' },
  { shirt: '#4cc9f0', shirtDark: '#2a8db5', pants: '#463366', skin: '#dba077', hair: '#2a1b16', accent: '#ffd35c' },
  { shirt: '#e8584f', shirtDark: '#a63430', pants: '#2f2c4f', skin: '#f2c59b', hair: '#d0d4e0', accent: '#7dffa8' },
  { shirt: '#8dd35f', shirtDark: '#5c9b36', pants: '#33335e', skin: '#8c5b3f', hair: '#211712', accent: '#ffc7ec' }
];
const DIFFICULTY = {
  chill:  { id: 'chill',  name: 'Chill',  dmg: 0.72, thinkMin: 1.35, thinkMax: 2.3, attackCooldown: 1.25, aimSpread: 0.19, reaction: 0.55, speed: 3.85, specialChance: 0.52, dodge: 0.22 },
  normal: { id: 'normal', name: 'Normal', dmg: 1.0,  thinkMin: 0.8,  thinkMax: 1.45, attackCooldown: 0.95, aimSpread: 0.09, reaction: 0.25, speed: 4.3,  specialChance: 0.72, dodge: 0.42 },
  sweaty: { id: 'sweaty', name: 'Sweaty', dmg: 1.18, thinkMin: 0.5,  thinkMax: 1.0,  attackCooldown: 0.74, aimSpread: 0.045, reaction: 0.1,  speed: 4.75, specialChance: 0.9,  dodge: 0.62 }
};

/* Bot personalities: real players don't all play the same way. Each bot gets a
   style that leans its choices (aggression, range, building, gadgets, caution)
   and adds small individual differences in pace and aim. */
const BOT_STYLES = {
  rusher:    { id: 'rusher',    speed: 1.05, aggro: 1.35, ranged: 0.72, caution: 0.82, build: 0.85, jump: 1.35, aim: 1.12, think: 0.9,  react: 0.85, kite: 0.72, special: 0.8,  chest: 0.85, chaos: 0.8,  loot: 1.0 },
  sniper:    { id: 'sniper',    speed: 0.97, aggro: 0.82, ranged: 1.55, caution: 1.0,  build: 0.78, jump: 0.8,  aim: 0.86, think: 1.05, react: 1.0,  kite: 1.25, special: 1.05, chest: 0.85, chaos: 0.9,  loot: 1.0 },
  builder:   { id: 'builder',   speed: 0.96, aggro: 0.86, ranged: 0.9,  caution: 1.22, build: 1.35, jump: 0.7,  aim: 1.0,  think: 1.0,  react: 1.05, kite: 1.05, special: 0.9,  chest: 1.25, chaos: 1.0,  loot: 1.0 },
  trickster: { id: 'trickster', speed: 1.0,  aggro: 1.0,  ranged: 1.1,  caution: 0.95, build: 0.92, jump: 1.3,  aim: 1.1,  think: 0.95, react: 0.95, kite: 1.0,  special: 1.55, chest: 1.1,  chaos: 2.4,  loot: 1.0 },
  scrapper:  { id: 'scrapper',  speed: 1.02, aggro: 1.1,  ranged: 1.0,  caution: 0.95, build: 0.95, jump: 1.0,  aim: 1.02, think: 1.0,  react: 0.95, kite: 0.95, special: 1.0,  chest: 1.0,  chaos: 1.0,  loot: 1.35 }
};
const BOT_STYLE_DECK = ['rusher', 'sniper', 'builder', 'trickster', 'scrapper', 'rusher', 'sniper', 'builder', 'trickster', 'scrapper', 'scrapper'];

/* ---------------------------------- themes -------------------------------- */
const THEMES = {
  og: {
    id: 'og', name: 'The OG', blurb: 'Stone towers over a rising lava sea.',
    gravity: 21.5, jumpVel: 7.95, walkSpeed: 4.8, sprintSpeed: 6.25, airControl: 0.58,
    baseLavaY: 3.0, liquidName: 'lava', liquidTitle: 'LAVA', liquidVerb: 'melted into the lava', hazardColor: 0xff5a1f,
    fog: { color: 0x38163c, density: 0.0074 },
    sky: {
      top: [0.045, 0.025, 0.16], mid: [0.27, 0.085, 0.30], horizon: [0.95, 0.38, 0.19],
      glow: [1.0, 0.76, 0.38], sunDir: [0.28, 0.10, -0.95], stars: 0.08, aurora: 0.0, clouds: 0.28
    },
    hemi: { sky: 0xa18eff, ground: 0xff6a35, intensity: 0.95 },
    sun: { color: 0xffd2a6, intensity: 1.7, pos: [20, 34, 14] },
    lava: { a: [0.92, 0.20, 0.035], b: [1.0, 0.58, 0.11], c: [0.24, 0.025, 0.02], speed: 1.0 },
    textures: {
      pillar: { kind: 'brick', base: [116, 111, 136], mortar: [55, 47, 78], accent: [184, 176, 202] },
      stone:  { kind: 'brick', base: [156, 148, 166], mortar: [89, 77, 104], accent: [220, 211, 223] },
      plank:  { kind: 'plank', base: [190, 131, 76], dark: [104, 66, 38], light: [238, 184, 112] },
      ice:    { kind: 'ice',   base: [132, 212, 242], dark: [66, 143, 193], light: [228, 251, 255] },
      gold:   { kind: 'gold',  base: [250, 188, 56], dark: [154, 92, 20], light: [255, 241, 160] }
    },
    particles: { kind: 'embers', count: 130, colors: ['#ffb347', '#ff6a2a', '#ffd98a', '#ff8d4a'] },
    farColor: 0x2a1738
  },
  frost: {
    id: 'frost', name: 'Frostbite', blurb: 'Ice spires above freezing water.',
    gravity: 21.5, jumpVel: 7.95, walkSpeed: 4.75, sprintSpeed: 6.1, airControl: 0.56,
    baseLavaY: 3.0, liquidName: 'frozen depths', liquidTitle: 'FREEZING TIDE', liquidVerb: 'plunged into the frozen depths', hazardColor: 0x65d8ff,
    fog: { color: 0x17365f, density: 0.0070 },
    sky: {
      top: [0.015, 0.055, 0.17], mid: [0.06, 0.20, 0.40], horizon: [0.46, 0.76, 0.95],
      glow: [0.74, 0.94, 1.0], sunDir: [-0.35, 0.22, -0.9], stars: 0.42, aurora: 0.75, clouds: 0.2
    },
    hemi: { sky: 0x9bd8ff, ground: 0x315b8c, intensity: 1.05 },
    sun: { color: 0xe8f6ff, intensity: 1.6, pos: [-18, 36, 16] },
    lava: { a: [0.06, 0.26, 0.48], b: [0.45, 0.82, 1.0], c: [0.02, 0.08, 0.2], speed: 0.65 },
    textures: {
      pillar: { kind: 'brick', base: [128, 190, 228], mortar: [65, 128, 180], accent: [226, 247, 255] },
      stone:  { kind: 'brick', base: [166, 188, 208], mortar: [86, 112, 146], accent: [236, 247, 255] },
      plank:  { kind: 'plank', base: [168, 130, 96], dark: [92, 66, 50], light: [228, 196, 156] },
      ice:    { kind: 'ice',   base: [144, 220, 250], dark: [66, 148, 204], light: [236, 253, 255] },
      gold:   { kind: 'gold',  base: [250, 190, 62], dark: [156, 96, 22], light: [255, 242, 166] }
    },
    particles: { kind: 'snow', count: 190, colors: ['#ffffff', '#d6f3ff', '#a9ddff', '#f2fbff'] },
    farColor: 0x1a3158
  },
  cosmic: {
    id: 'cosmic', name: 'Cosmic', blurb: 'Glass pillars floating in low gravity.',
    gravity: 11.2, jumpVel: 6.55, walkSpeed: 4.9, sprintSpeed: 6.35, airControl: 0.72,
    baseLavaY: 3.0, liquidName: 'void', liquidTitle: 'VOID TIDE', liquidVerb: 'dissolved into the void', hazardColor: 0xa25cff,
    fog: { color: 0x0e0828, density: 0.0058 },
    sky: {
      top: [0.012, 0.006, 0.05], mid: [0.045, 0.03, 0.16], horizon: [0.20, 0.08, 0.38],
      glow: [0.58, 0.36, 1.0], sunDir: [0.45, 0.34, -0.82], stars: 1.0, aurora: 0.34, clouds: 0.0
    },
    hemi: { sky: 0x9a88ff, ground: 0x3a1b6e, intensity: 0.98 },
    sun: { color: 0xd9ccff, intensity: 1.65, pos: [16, 34, 12] },
    lava: { a: [0.16, 0.05, 0.42], b: [0.64, 0.32, 1.0], c: [0.02, 0.01, 0.10], speed: 0.75 },
    textures: {
      pillar: { kind: 'cosmic', base: [73, 45, 122], mortar: [28, 16, 58], accent: [109, 232, 255] },
      stone:  { kind: 'cosmic', base: [106, 88, 162], mortar: [42, 28, 82], accent: [155, 240, 255] },
      plank:  { kind: 'plank', base: [76, 118, 174], dark: [38, 58, 112], light: [142, 208, 246] },
      ice:    { kind: 'ice',   base: [148, 210, 255], dark: [72, 110, 218], light: [238, 249, 255] },
      gold:   { kind: 'gold',  base: [252, 196, 64], dark: [158, 100, 24], light: [255, 242, 170] }
    },
    particles: { kind: 'stars', count: 150, colors: ['#9f7dff', '#6de8ff', '#ffffff', '#ff9ae6'] },
    farColor: 0x17113a
  }
};

/* ----------------------------------- items -------------------------------- */
const RARITY_ORDER = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 };

const ITEMS = {
  /* blocks */
  stone:  { id: 'stone',  name: 'Stone Bricks', type: 'block', rarity: 'common', stack: 64, blockType: 'stone', desc: 'Left-click to place a block. Right-click breaks blocks.', color: '0.65,0.61,0.69' },
  plank:  { id: 'plank',  name: 'Oak Planks',   type: 'block', rarity: 'common', stack: 64, blockType: 'plank', desc: 'Left-click to place a block. Right-click breaks blocks.', color: '0.75,0.53,0.31' },
  ice:    { id: 'ice',    name: 'Ice Blocks',   type: 'block', rarity: 'common', stack: 64, blockType: 'ice',   desc: 'Left-click to place a block. Right-click breaks blocks.', color: '0.58,0.84,0.96' },

  /* melee */
  wood_sword:    { id: 'wood_sword',    name: 'Wooden Sword',   type: 'sword', rarity: 'common',   damage: 4,  knockback: 4.8,  uses: 6, cooldown: 0.46, desc: 'Left-click to swing. 4 damage and a solid bonk. 6 uses.' },
  stone_sword:   { id: 'stone_sword',   name: 'Stone Sword',    type: 'sword', rarity: 'uncommon', damage: 6,  knockback: 5.8,  uses: 6, cooldown: 0.46, desc: 'Left-click to swing. 6 damage and a hefty bonk. 6 uses.' },
  iron_sword:    { id: 'iron_sword',    name: 'Iron Sword',     type: 'sword', rarity: 'rare',     damage: 8,  knockback: 6.8,  uses: 7, cooldown: 0.43, desc: 'Left-click to swing. 8 damage and a huge bonk. 7 uses.' },
  diamond_sword: { id: 'diamond_sword', name: 'Diamond Sword',  type: 'sword', rarity: 'epic',     damage: 10, knockback: 7.8,  uses: 8, cooldown: 0.4,  desc: 'Left-click to swing. 10 damage and a terrifying bonk. 8 uses.' },

  /* ranged */
  bow: { id: 'bow', name: 'Hunter Bow', type: 'bow', rarity: 'uncommon', damage: 5, knockback: 3.8, uses: 6, cooldown: 0.6, desc: 'Left-click to loose an arrow. 5 damage, 6 arrows. Aim slightly up.' },

  /* food */
  apple:        { id: 'apple',        name: 'Crunch Apple', type: 'food', rarity: 'common',   heal: 4, stack: 9, desc: 'Left-click to eat. Restores 4 health.' },
  golden_apple: { id: 'golden_apple', name: 'Golden Apple', type: 'food', rarity: 'rare',     heal: 8, stack: 6, desc: 'Left-click to eat. Restores 8 health.' },

  /* potions */
  potion_speed: { id: 'potion_speed', name: 'Speed Potion', type: 'potion', rarity: 'uncommon', stack: 6, potion: 'speed', duration: 8, desc: 'Left-click to drink. +35% movement speed for 8 seconds.' },
  potion_jump:  { id: 'potion_jump',  name: 'Jump Potion',  type: 'potion', rarity: 'uncommon', stack: 6, potion: 'jump',  duration: 8, desc: 'Left-click to drink. +32% jump power for 8 seconds.' },
  potion_chaos: { id: 'potion_chaos', name: 'Chaos Potion', type: 'potion', rarity: 'epic',     stack: 4, potion: 'chaos', duration: 9, desc: 'Left-click to drink. Two random buffs… and one nasty debuff.' },

  /* gadgets */
  updraft:      { id: 'updraft',      name: 'Updraft',         type: 'updraft', rarity: 'rare',   stack: 6, desc: 'Left-click to launch skyward. Your emergency brake when falling.' },
  snowdash:     { id: 'snowdash',     name: 'Snowdash',        type: 'snowdash', rarity: 'uncommon', stack: 6, desc: 'Left-click to blast forward. Ram rivals or clear gaps.' },
  floor_creator:{ id: 'floor_creator',name: 'Floor Creator',   type: 'floor',   rarity: 'rare',   stack: 4, desc: 'Left-click to summon a 3×3 gold platform beneath you.' },
  totem:        { id: 'totem',        name: 'Respawn Totem',   type: 'totem',   rarity: 'epic',   stack: 4, desc: 'Passive: shatters instead of you, returning you to your pillar with 8 HP.' },
  steal_ball:   { id: 'steal_ball',   name: 'Steal Ball',      type: 'steal',   rarity: 'rare',   stack: 5, desc: 'Left-click to throw. On hit, nabs a random item from your victim.' },
  bouncy_bomb:  { id: 'bouncy_bomb',  name: 'Bouncy Bomb',     type: 'bomb',    rarity: 'rare',   stack: 5, desc: 'Left-click to lob a bouncy bomb. Explodes after 2s and shreds bridges.' },
  remote_charge:{ id: 'remote_charge',name: 'Moonstone Charge',type: 'remote', rarity: 'epic',   stack: 3, desc: 'Left-click to throw, then click again to detonate from safety.' },

  /* loot-only pseudo item (equipped immediately) */
  armor: { id: 'armor', name: 'Iron Armor', type: 'armor', rarity: 'rare', desc: 'Absorbs part of each hit. Stacks up to 10 points.' }
};

const LOOT_TABLE = [
  { id: 'stone', weight: 14, count: 8 },
  { id: 'plank', weight: 14, count: 8 },
  { id: 'ice',   weight: 14, count: 8 },
  { id: 'wood_sword', weight: 8 },
  { id: 'stone_sword', weight: 6 },
  { id: 'iron_sword', weight: 3.4 },
  { id: 'diamond_sword', weight: 1.25 },
  { id: 'bow', weight: 8.5 },
  { id: 'apple', weight: 8.5 },
  { id: 'golden_apple', weight: 4.2 },
  { id: 'potion_speed', weight: 4.2 },
  { id: 'potion_jump', weight: 4.2 },
  { id: 'potion_chaos', weight: 3.2 },
  { id: 'updraft', weight: 5.2 },
  { id: 'snowdash', weight: 5.0 },
  { id: 'floor_creator', weight: 4.2 },
  { id: 'totem', weight: 2.7 },
  { id: 'steal_ball', weight: 4.0 },
  { id: 'bouncy_bomb', weight: 5.0 },
  { id: 'remote_charge', weight: 3.2 }
];
const FUN_LOOT_IDS = ['wood_sword', 'stone_sword', 'bow', 'updraft', 'snowdash', 'bouncy_bomb', 'steal_ball', 'remote_charge', 'floor_creator', 'stone'];
const CHEST_WEAPONS = ['stone_sword', 'iron_sword', 'iron_sword', 'diamond_sword', 'bow'];
const CHEST_SPECIALS = ['updraft', 'snowdash', 'floor_creator', 'bouncy_bomb', 'remote_charge', 'totem', 'steal_ball', 'golden_apple'];

function rollLootTable(filter) {
  const pool = LOOT_TABLE.filter((entry) => !filter || filter(entry));
  let total = 0;
  for (const e of pool) total += e.weight;
  let roll = Math.random() * total;
  for (const e of pool) {
    roll -= e.weight;
    if (roll <= 0) return e;
  }
  return pool[pool.length - 1];
}

/* ---------------------------------- icons --------------------------------- */
const svgWrap = (inner) => `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${inner}</svg>`;

function cubeIcon(top, left, right, extra = '') {
  return svgWrap(
    `<path d="M12 2.1 21.2 6.9 12 11.7 2.8 6.9Z" fill="${top}"/>` +
    `<path d="M2.8 6.9 12 11.7v10.1L2.8 17Z" fill="${left}"/>` +
    `<path d="M21.2 6.9 12 11.7v10.1l9.2-4.8Z" fill="${right}"/>` +
    extra +
    `<path d="M12 2.1 21.2 6.9 12 11.7 2.8 6.9 12 2.1Zm0 9.6v10.2" fill="none" stroke="rgba(20,10,30,.32)" stroke-width=".7" stroke-linejoin="round"/>`
  );
}
function swordIcon(blade, edge, guard = '#f2b33a') {
  return svgWrap(
    `<path d="M20.7 1.9 22.3 3.5 21.8 6.8 12.2 16.4 8.2 12.4 17.8 2.8Z" fill="${blade}"/>` +
    `<path d="M18.6 4.1 9.5 13.2" stroke="${edge}" stroke-width="1" stroke-linecap="round" opacity=".9"/>` +
    `<path d="M5.6 11.2 13.4 19 12 20.4 4.2 12.6Z" fill="${guard}"/>` +
    `<path d="M6.2 15.2 9.4 18.4 6.4 21.4 3.2 18.2Z" fill="#6b3e25"/>` +
    `<circle cx="3.2" cy="20.8" r="1.5" fill="${guard}"/>`
  );
}
function potionIcon(liquidA, liquidB, glow) {
  return svgWrap(
    `<path d="M9.2 2.6h5.6v2.3h-1.4v2.2c3.3 1 5.3 3.3 5.3 6.1 0 4-2.9 6.7-6.7 6.7s-6.7-2.7-6.7-6.7c0-2.8 2-5.1 5.3-6.1V4.9H9.2V2.6Z" fill="rgba(225,242,255,.82)" stroke="rgba(255,255,255,.55)" stroke-width=".7"/>` +
    `<path d="M6.2 14.3c.9-1.5 2.6-2 4.3-1.7 1.5.2 2.9-.2 4.1-1.2 1.5.9 2.5 2.4 2.5 4.2 0 2.9-2.3 4.8-5.5 4.8s-5.4-1.9-5.4-6.1Z" fill="${liquidA}"/>` +
    `<path d="M7.3 16.5c1.6.7 3.4.3 4.7-.2 1.2-.5 2.4-.5 3.5-.1-.4 1.5-1.8 2.4-3.8 2.4-1.9 0-3.4-.8-4.4-2.1Z" fill="${liquidB}"/>` +
    `<circle cx="14.6" cy="13.1" r="1.2" fill="${glow}" opacity=".9"/><circle cx="10.3" cy="16.2" r=".6" fill="${glow}" opacity=".8"/>` +
    `<rect x="9.8" y="1.6" width="4.4" height="1.9" rx=".6" fill="#b07a4d"/>`
  );
}

const ICONS = {
  stone: cubeIcon('#ddd6e4', '#a9a0b3', '#7e768f',
    `<path d="M4.5 10.8 9 13.1m3.4-1.7 3.4 3.6M13.2 15.6l3.5-3.1M12 18.6l3-2.1M5.2 14.5l2.7 2.7" stroke="rgba(40,28,65,.3)" stroke-width=".65" stroke-linecap="round"/>`),
  plank: cubeIcon('#efba7d', '#d09559', '#a36c3c',
    `<path d="M4.7 10.3 9.5 12.8m3.6-1.6 4.6 2.5M5.4 14.2l2.7 1.5m4-1 4.7 2.4M13 16.7l2.2-1.9m1.4 4.6 2.4-2.8" stroke="rgba(74,40,18,.36)" stroke-width=".65" stroke-linecap="round"/>`),
  ice: cubeIcon('#dff9ff', '#90d9f6', '#59acd9',
    `<path d="M13.2 4.7 16 6.1M5.2 9.3l3 1.5m4.6 2.2 3.5 1.8M13.4 12l3.6-1.8M14.4 15.8l2.2-1.2" stroke="rgba(255,255,255,.75)" stroke-width=".7" stroke-linecap="round"/>`),
  gold: cubeIcon('#fff2a8', '#ffd257', '#d59428',
    `<path d="M12 4.5v3.2M10.4 6.1h3.2M8 14.4l1.3 1.3m.8-1.9.9.9m3.6 1.8 1.6 1.6m1-2.3 1 1" stroke="rgba(255,255,255,.85)" stroke-width=".8" stroke-linecap="round"/>`),
  wood_sword: swordIcon('#bd8954', '#e4b780', '#c99544'),
  stone_sword: swordIcon('#b8bcc7', '#eef0f5', '#9c8563'),
  iron_sword: swordIcon('#e0e7f0', '#ffffff', '#f2b33a'),
  diamond_sword: swordIcon('#66e6f2', '#e7fdff', '#ffd35c'),
  bow: svgWrap(
    `<path d="M6.2 3.3c7.3 3 9.2 11.2 3.4 17.4" fill="none" stroke="#a76d3c" stroke-width="2.5" stroke-linecap="round"/>` +
    `<path d="M6.2 3.3c7.3 3 9.2 11.2 3.4 17.4" fill="none" stroke="#e3b176" stroke-width=".9" stroke-linecap="round" stroke-dasharray="2 2.4"/>` +
    `<path d="M6.2 3.3 9.6 20.7" stroke="#f7eedc" stroke-width="1" opacity=".9"/>` +
    `<path d="M3.2 12h14.4m0 0-3.1-3m3.1 3-3.1 3" fill="none" stroke="#ffe6a3" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M18.9 12 15.7 9.6v4.8L18.9 12Z" fill="#6de8ff"/>`
  ),
  apple: svgWrap(
    `<path d="M12 7.2c-1.4-1-4.8-1.4-6 1.7-1.4 3.5.5 10 3.8 11.8 1 .5 1.6-.2 2.2-.2s1.2.7 2.2.2c3.3-1.8 5.2-8.3 3.8-11.8-1.2-3.1-4.6-2.7-6-1.7Z" fill="#ff5a5f"/>` +
    `<path d="M13.3 7.1c.2-2.6 1.8-4.2 4-4.6.2 2.5-1.3 4.3-4 4.6Z" fill="#62d86b"/>` +
    `<path d="M12 7.3c0-1.4.2-2.6.9-3.6" stroke="#7a4a29" stroke-width="1.3" stroke-linecap="round"/>` +
    `<path d="M9 9.3c-1 .5-1.6 1.6-1.8 2.9" stroke="rgba(255,255,255,.6)" stroke-width="1.1" stroke-linecap="round"/>`
  ),
  golden_apple: svgWrap(
    `<path d="M12 7.2c-1.4-1-4.8-1.4-6 1.7-1.4 3.5.5 10 3.8 11.8 1 .5 1.6-.2 2.2-.2s1.2.7 2.2.2c3.3-1.8 5.2-8.3 3.8-11.8-1.2-3.1-4.6-2.7-6-1.7Z" fill="#ffd45a"/>` +
    `<path d="M8 10.1c1.3-1.6 3.3-1.9 4.7-.6 1.2-1 3.1-.8 4.1.6-1.4 4.7-2.8 7.3-4.4 8.3-1.6-1-3.2-3.7-4.4-8.3Z" fill="#fff0a6" opacity=".5"/>` +
    `<path d="M13.3 7.1c.2-2.6 1.8-4.2 4-4.6.2 2.5-1.3 4.3-4 4.6Z" fill="#7affb1"/>` +
    `<path d="M12 7.3c0-1.4.2-2.6.9-3.6" stroke="#8a5b23" stroke-width="1.3" stroke-linecap="round"/>` +
    `<path d="m18.6 3.4.4 1 .9.4-.9.4-.4 1-.4-1-.9-.4.9-.4Z" fill="#fff8cf"/>`
  ),
  potion_speed: potionIcon('#42d7ff', '#b8f6ff', '#ffffff'),
  potion_jump: potionIcon('#7dff9e', '#e3ffd6', '#ffffff'),
  potion_chaos: potionIcon('#ff5e9c', '#ffd35c', '#8cffff'),
  updraft: svgWrap(
    `<path d="M12 2.6c2.6 2.9 4.7 5.3 4.7 8.3a4.7 4.7 0 0 1-9.4 0c0-1.1.4-2.2 1.1-3.4.5 1.1 1.1 1.6 1.8 1.9.1-2.5.8-4.6 1.8-6.8Z" fill="#7ee9ff"/>` +
    `<path d="M9.1 13.2c.5 1.6 1.7 2.4 3.3 2.4" fill="none" stroke="#e9fcff" stroke-width="1.1" stroke-linecap="round"/>` +
    `<path d="M4.5 21.6c2.5-1.4 5.2-1.4 7.5 0 2.3-1.4 5-1.4 7.5 0" fill="none" stroke="#d5f8ff" stroke-width="1.7" stroke-linecap="round" opacity=".85"/>`
  ),
  snowdash: svgWrap(
    `<path d="M3 8.2h8.2M1.8 12h9.6M4 15.8h7.4" stroke="#b7f2ff" stroke-width="1.7" stroke-linecap="round" opacity=".85"/>` +
    `<path d="M17.2 3.2v17.6M8.8 7.6l16.8 8.8M24.8 7.6 8 16.4" stroke="#e6fbff" stroke-width="1.5" stroke-linecap="round" transform="translate(-4.2 0) scale(.92) translate(1.4 1.5)"/>` +
    `<path d="M13.4 6.2 16.6 3l3.2 3.2M13.4 17.8l3.2 3.2 3.2-3.2" fill="none" stroke="#7fe8ff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="16.6" cy="12" r="2.2" fill="#ffffff"/>`
  ),
  floor_creator: svgWrap(
    `<path d="M12 11.2 21.4 14.8 12 18.4 2.6 14.8Z" fill="#ffe27a"/>` +
    `<path d="M2.6 14.8 12 18.4v2.6L2.6 17.4Z" fill="#e9a72e"/><path d="M21.4 14.8 12 18.4v2.6l9.4-3.6Z" fill="#bd7d1e"/>` +
    `<path d="M5.8 14.8 12 17.2l6.2-2.4M12 11.2v7.2" stroke="rgba(90,48,6,.38)" stroke-width=".75" fill="none"/>` +
    `<path d="M12 2.2 14.2 6.4 18.8 7 15.5 10.1l.8 4.5-4.3-2.1-4.3 2.1.8-4.5L5.2 7l4.6-.6Z" fill="#fff6cf" opacity=".95" transform="translate(0 -1.2) scale(.84) translate(2.3 2.3)" clip-path="inset(0 0 42% 0)"/>`
  ),
  totem: svgWrap(
    `<path d="M8.4 3.2 12 1.8l3.6 1.4.8 3-1.4 2.2H9l-1.4-2.2Z" fill="#ffd35c"/>` +
    `<path d="M8.6 9h6.8l1.4 5.1-2.7 1.1v5.6L12 22.6l-2.1-1.8v-5.6l-2.7-1.1Z" fill="#f2ac32"/>` +
    `<path d="M6.8 9.8 4.2 11l-.8 4 2.6.7 1.8-2.2M17.2 9.8l2.6 1.2.8 4-2.6.7-1.8-2.2" fill="#ffd35c"/>` +
    `<circle cx="10.2" cy="6.2" r="1" fill="#3a1e0a"/><circle cx="13.8" cy="6.2" r="1" fill="#3a1e0a"/>` +
    `<path d="M10.6 8.1h2.8" stroke="#3a1e0a" stroke-width=".9" stroke-linecap="round"/>` +
    `<path d="M12 12.4 13.7 15 12 17.6 10.3 15Z" fill="#6affb0"/>`
  ),
  steal_ball: svgWrap(
    `<circle cx="11" cy="12.6" r="6.8" fill="#b05cff"/><circle cx="8.8" cy="10.2" r="2.2" fill="rgba(255,255,255,.38)"/>` +
    `<path d="M3.4 14.6c3.4 4.7 12.3 4.8 16.3-.2M17.6 7.2c-.8-2.2-3.2-3.7-5.9-3.8" fill="none" stroke="#ffd35c" stroke-width="1.6" stroke-linecap="round"/>` +
    `<path d="m18.4 3.8 3.4 1.4-1.9 3.2" fill="none" stroke="#ffd35c" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="14.7" cy="13.8" r="1" fill="#fff2c1"/>`
  ),
  bouncy_bomb: svgWrap(
    `<circle cx="11" cy="14" r="7.4" fill="#2a2438"/><circle cx="11" cy="14" r="7.4" fill="none" stroke="#4b4163" stroke-width="1.2"/>` +
    `<path d="M7.8 11.2c.7-1.6 2-2.5 3.6-2.7" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.5" stroke-linecap="round"/>` +
    `<path d="M13.4 6.5c1.3-1.4 3.2-1.1 3.9 0l1.8-1.1" fill="none" stroke="#d8a25d" stroke-width="1.8" stroke-linecap="round"/>` +
    `<path d="m19.8 2.5.6 1.8 1.8.6-1.8.6-.6 1.8-.6-1.8-1.8-.6 1.8-.6Z" fill="#ffb23f"/>` +
    `<circle cx="20.1" cy="5.2" r="1.2" fill="#fff2a6"/>` +
    `<rect x="9.2" y="15.5" width="3.6" height="2.2" rx=".6" fill="#4b4163" transform="rotate(-25 11 16.6)"/>`
  ),
  remote_charge: svgWrap(
    `<rect x="5.2" y="9.4" width="13.4" height="12.2" rx="3" fill="#3a245f" stroke="#6c4a9b" stroke-width="1.2"/>` +
    `<rect x="8.2" y="12.4" width="7.4" height="3" rx="1" fill="#ff7ad1"/><rect x="8.2" y="17" width="4.2" height="2.2" rx=".8" fill="#8a6bc2"/>` +
    `<path d="M15.6 9.2c.2-2 .9-3.5 2.2-4.6" fill="none" stroke="#c8b4ef" stroke-width="1.7" stroke-linecap="round"/>` +
    `<circle cx="18.2" cy="4" r="1.7" fill="#ff7ad1"/>` +
    `<path d="M19.8 9.8a6.5 6.5 0 0 1 0 6.4M22 7.6a9.5 9.5 0 0 1 0 11" fill="none" stroke="#ff7ad1" stroke-width="1.4" stroke-linecap="round" opacity=".85"/>`
  ),
  armor: svgWrap(
    `<path d="M12 2.4 20 5.5v6.1c0 4.9-3.2 8.3-8 10-4.8-1.7-8-5.1-8-10V5.5l8-3.1Z" fill="#8fd9ff"/>` +
    `<path d="M12 4.4 18.1 6.8v4.9c0 3.8-2.4 6.5-6.1 8-3.7-1.5-6.1-4.2-6.1-8V6.8L12 4.4Z" fill="#4d8fcf"/>` +
    `<path d="M12 6.7 15.4 8v3.4c0 2.5-1.3 4.3-3.4 5.4V6.7Z" fill="#a9e6ff" opacity=".8"/>`
  ),
  heart: svgWrap(`<path d="M12 21s-7.7-4.6-9.5-9C1.1 8.5 3 5 6.3 5c2.1 0 3.6 1.1 5.7 3.4C14.1 6.1 15.6 5 17.7 5 21 5 22.9 8.5 21.5 12 19.7 16.4 12 21 12 21Z" fill="currentColor"/>`),
  speed: svgWrap(`<path d="M13.8 1.8 4.6 13.2h5.7l-1.1 9 9.2-12.1h-5.8l1.2-8.3Z" fill="currentColor"/>`),
  jump: svgWrap(`<path d="M12 2.8 19 10h-4.4v6.2H9.4V10H5l7-7.2Zm-7 15h14v3.4H5Z" fill="currentColor"/>`),
  chaos: svgWrap(`<path d="M12 2.2a9.8 9.8 0 1 0 0 19.6 9.8 9.8 0 0 0 0-19.6Zm0 3.2c1.4 0 2.4 1 2.4 2.2 0 1.4-1.4 2.3-2.4 3.6-1-1.3-2.4-2.2-2.4-3.6 0-1.2 1-2.2 2.4-2.2Zm-4.5 7.1c1.3-.2 2.5.5 3.1 1.7-.5 1.6-1.6 2.8-3.1 3.3-1.2-.9-1.9-2.2-1.7-3.6.4-.7 1-1.2 1.7-1.4Zm9 0c.8.1 1.5.6 1.9 1.3.2 1.4-.5 2.8-1.8 3.7-1.5-.5-2.6-1.7-3.1-3.3.6-1.2 1.8-1.9 3-1.7Z" fill="currentColor"/>`),
  poison: svgWrap(`<path d="M12 2.2c3.8 4.5 6.6 7.9 6.6 12.1a6.6 6.6 0 0 1-13.2 0c0-4.2 2.8-7.6 6.6-12.1Z" fill="currentColor"/><path d="M9.2 14.2c.3 1.8 1.4 2.9 3 3.3" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.2" stroke-linecap="round"/>`),
  slowness: svgWrap(`<circle cx="12" cy="13" r="8" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M12 8.2V13l3.2 2M9.5 2.4h5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>`),
  regen: svgWrap(`<path d="M9.4 3h5.2v6.4H21v5.2h-6.4V21H9.4v-6.4H3V9.4h6.4V3Z" fill="currentColor" transform="rotate(0 12 12)"/>`),
  lava: svgWrap(`<path d="M2.5 16.8c1.8-2.6 4.2-2.6 6.2-.8 1.7-3.8 4.7-4.2 6.8-1.1 1.7-2.4 4.3-2.4 6 .3v4.4H2.5v-2.8Z" fill="currentColor"/><path d="M9.6 4.2c1-1.4 2.1-1.4 3.1 0 1.3 1.8 2.4 3 2.4 4.6a3.9 3.9 0 0 1-7.8 0c0-1.6 1.1-2.8 2.3-4.6Z" fill="currentColor" opacity=".8"/>`),
  skull: svgWrap(`<path d="M12 2C6.9 2 3 5.8 3 10.6c0 2.7 1.3 4.8 3.3 6.2V20c0 .9.7 1.6 1.6 1.6h1.2v-2.1h1.6v2.1h2.6v-2.1h1.6v2.1h1.2c.9 0 1.6-.7 1.6-1.6v-3.2c2-1.4 3.3-3.5 3.3-6.2C21 5.8 17.1 2 12 2Zm-3 10.6a1.8 1.8 0 1 1 0-3.6 1.8 1.8 0 0 1 0 3.6Zm6 0a1.8 1.8 0 1 1 0-3.6 1.8 1.8 0 0 1 0 3.6Z" fill="currentColor"/>`),
  double: svgWrap(`<rect x="3.2" y="5.5" width="11" height="14.5" rx="2.4" fill="currentColor" opacity=".55"/><rect x="8.8" y="3" width="12" height="15.5" rx="2.6" fill="currentColor"/><path d="M14.8 6.8 11.6 11h2.5l-.6 4.1 3.2-4.8h-2.5l.6-3.5Z" fill="#1a0d33"/>`),
  star: svgWrap(`<path d="M12 2.2 14.8 8l6.5.8-4.8 4.5 1.2 6.4L12 16.6l-5.7 3.1 1.2-6.4-4.8-4.5L9.2 8 12 2.2Z" fill="currentColor"/>`),
  chest: svgWrap(`<path d="M3 9.5h18v10.2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9.5Z" fill="#a8682f"/><path d="M3.6 9.6c0-3.7 3.4-6.2 8.4-6.2s8.4 2.5 8.4 6.2H3.6Z" fill="#d08d48"/><path d="M3 9.5h18v2.4H3Z" fill="#f0b23e"/><rect x="10.2" y="8.2" width="3.6" height="5.2" rx="1" fill="#ffe08a"/><circle cx="12" cy="10.8" r=".8" fill="#7a441c"/><path d="M5 19.5V13m14 6.5V13" stroke="rgba(70,35,8,.35)" stroke-width="1"/>`),
  eye: svgWrap(`<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="currentColor"/>`),
  arrow: svgWrap(`<path d="M4 20 20 4m0 0h-8m8 0v8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`),
  shield: svgWrap(`<path d="M12 2.4 20 5.5v6.1c0 4.9-3.2 8.3-8 10-4.8-1.7-8-5.1-8-10V5.5l8-3.1Z" fill="currentColor"/>`)
};
ICONS.shield_armor = ICONS.armor;
ICONS.sword = ICONS.iron_sword;

/* ---------------------------------- audio --------------------------------- */
/* A small hand-built synth: layered oscillators + filtered noise through a
   compressor and a generated plate reverb, plus a quiet theme ambience bed. */
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.bus = null;          // dry/wet input before master
    this.reverb = null;
    this.noiseBuf = null;
    this.muted = false;
    this.vol = 0.5;
    this.themeId = null;
    this.ambience = null;
    this.ambTimer = 0;
    this.lastPlayed = {};
    try { this.muted = localStorage.getItem('luckyTowers.muted') === '1'; } catch (e) { /* ignore */ }
  }
  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      const ctx = new AC();
      this.ctx = ctx;
      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : this.vol;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.knee.value = 22; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.18;
      master.connect(comp); comp.connect(ctx.destination);
      this.master = master;

      const bus = ctx.createGain(); bus.gain.value = 1; bus.connect(master);
      this.bus = bus;

      // generated stereo plate reverb
      const conv = ctx.createConvolver();
      const irLen = Math.floor(ctx.sampleRate * 1.5);
      const ir = ctx.createBuffer(2, irLen, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        for (let i = 0; i < irLen; i++) {
          const t = i / irLen;
          d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.6) * (i < 600 ? i / 600 : 1);
        }
      }
      conv.buffer = ir;
      const wet = ctx.createGain(); wet.gain.value = 0.34;
      const ret = ctx.createGain(); ret.gain.value = 0.8;
      bus.connect(wet); wet.connect(conv); conv.connect(ret); ret.connect(master);
      this.reverb = conv;

      // white noise buffer
      const len = Math.floor(ctx.sampleRate * 1.2);
      this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

      if (this.themeId) this.startAmbience(this.themeId, true);
    } catch (e) { this.ctx = null; }
  }
  setMuted(muted) {
    this.muted = muted;
    try { localStorage.setItem('luckyTowers.muted', muted ? '1' : '0'); } catch (e) { /* ignore */ }
    if (this.master && this.ctx) {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(muted ? 0 : this.vol, t, 0.03);
    }
  }
  gate(name, minGap) {
    if (typeof netOnSfx === 'function') netOnSfx(name);
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return false;
    const now = this.ctx.currentTime;
    if (this.lastPlayed[name] && now - this.lastPlayed[name] < minGap) return false;
    this.lastPlayed[name] = now;
    return true;
  }
  /* --- voices ------------------------------------------------------------ */
  tone(freq, freq2, dur, opts = {}) {
    if (!this.ctx) return;
    const { type = 'sine', vol = 0.2, delay = 0, attack = 0.008, curve = 'exp', detune = 0, reverb = 0, pan = 0 } = opts;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    if (detune) osc.detune.value = detune;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (freq2 && freq2 !== freq) {
      if (curve === 'lin') osc.frequency.linearRampToValueAtTime(Math.max(20, freq2), t0 + dur);
      else osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq2), t0 + dur);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(0.02, dur));
    let out = gain;
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner(); p.pan.value = pan;
      gain.connect(p); out = p;
    }
    osc.connect(gain);
    out.connect(this.bus);
    if (reverb > 0) {
      const send = ctx.createGain(); send.gain.value = reverb;
      out.connect(send); send.connect(this.reverb);
    }
    osc.start(t0); osc.stop(t0 + dur + 0.05);
    if (out !== gain) setTimeout(() => { try { out.disconnect(); } catch (e) {} }, (delay + dur + 0.12) * 1000);
  }
  noise(dur, opts = {}) {
    if (!this.ctx || !this.noiseBuf) return;
    const { vol = 0.2, delay = 0, freq = 1400, q = 0.8, type = 'bandpass', freq2 = null, attack = 0.004, reverb = 0, rate = 1 } = opts;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    src.playbackRate.value = rate;
    const filter = ctx.createBiquadFilter();
    filter.type = type; filter.Q.value = q;
    filter.frequency.setValueAtTime(freq, t0);
    if (freq2) filter.frequency.exponentialRampToValueAtTime(Math.max(30, freq2), t0 + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(0.02, dur));
    src.connect(filter); filter.connect(gain); gain.connect(this.bus);
    if (reverb > 0) {
      const send = ctx.createGain(); send.gain.value = reverb;
      gain.connect(send); send.connect(this.reverb);
    }
    src.start(t0, Math.random() * 0.4); src.stop(t0 + dur + 0.05);
  }
  bell(freq, delay, dur, vol, opts = {}) {
    this.tone(freq, freq, dur, { type: 'sine', vol, delay, attack: 0.004, reverb: opts.reverb ?? 0.35 });
    this.tone(freq * 2.01, freq * 2.01, dur * 0.55, { type: 'triangle', vol: vol * 0.35, delay, attack: 0.003, reverb: opts.reverb ?? 0.35 });
    if (opts.bright) this.tone(freq * 3.98, freq * 3.98, dur * 0.3, { type: 'sine', vol: vol * 0.16, delay, attack: 0.002 });
  }
  arp(freqs, step, dur, vol, opts = {}) {
    freqs.forEach((f, i) => this.tone(f, f, dur, { type: opts.type || 'triangle', vol, delay: (opts.delay || 0) + i * step, attack: opts.attack ?? 0.006, reverb: opts.reverb ?? 0.3 }));
  }
  /* --- ambience ---------------------------------------------------------- */
  setTheme(themeId) {
    if (this.themeId === themeId) return;
    this.themeId = themeId;
    if (this.ctx) this.startAmbience(themeId, false);
  }
  startAmbience(themeId, immediate) {
    if (!this.ctx) return;
    if (this.ambience) {
      try {
        const t = this.ctx.currentTime;
        this.ambience.gain.gain.cancelScheduledValues(t);
        this.ambience.gain.gain.setTargetAtTime(0, t, 0.25);
        const old = this.ambience;
        setTimeout(() => { try { old.src.stop(); } catch (e) {} }, 900);
      } catch (e) { /* ignore */ }
      clearInterval(this.ambTimer);
      this.ambience = null;
    }
    const ctx = this.ctx;
    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    gain.connect(this.master || ctx.destination);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf; src.loop = true;
    const filt = ctx.createBiquadFilter();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.connect(lfoGain); lfoGain.connect(filt.frequency);
    src.connect(filt); filt.connect(gain);
    const t = ctx.currentTime;
    let lvl = 0.05;
    if (themeId === 'frost') { filt.type = 'bandpass'; filt.frequency.value = 620; filt.Q.value = 0.6; lfo.frequency.value = 0.07; lfoGain.gain.value = 260; lvl = 0.035; }
    else if (themeId === 'cosmic') { filt.type = 'bandpass'; filt.frequency.value = 190; filt.Q.value = 1.4; lfo.frequency.value = 0.11; lfoGain.gain.value = 90; lvl = 0.045; }
    else { filt.type = 'lowpass'; filt.frequency.value = 170; filt.Q.value = 0.7; lfo.frequency.value = 0.13; lfoGain.gain.value = 70; lvl = 0.07; }
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(lvl, t + (immediate ? 0.4 : 1.6));
    src.start(t); lfo.start(t);
    this.ambience = { gain, src, lfo };
    // sparse little sparkles so each theme has its own tiny "room tone"
    this.ambTimer = setInterval(() => {
      if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
      const th = this.themeId;
      if (Math.random() < 0.55) {
        if (th === 'og') {
          if (Math.random() < 0.6) { const f = rand(80, 150); this.tone(f, f * 1.7, 0.09, { type: 'sine', vol: 0.022 }); }
          else this.noise(0.09, { vol: 0.02, freq: rand(1400, 2600), q: 1.2, type: 'bandpass' });
        } else if (th === 'frost') {
          const f = choice([1318, 1568, 1760, 2093]);
          this.tone(f, f, 0.6, { type: 'sine', vol: 0.012, attack: 0.04, reverb: 0.6 });
        } else if (th === 'cosmic') {
          const f = choice([196, 233, 294, 392]);
          this.tone(f, f * 0.999, 1.2, { type: 'sine', vol: 0.02, attack: 0.2, reverb: 0.5 });
          this.tone(f * 1.5, f * 1.5, 0.9, { type: 'sine', vol: 0.008, attack: 0.2, delay: 0.25, reverb: 0.5 });
        }
      }
    }, 950);
  }
  /* --- UI ---------------------------------------------------------------- */
  uiClick() { if (!this.gate('ui', 0.03)) return; this.tone(640, 480, 0.055, { type: 'triangle', vol: 0.11, attack: 0.002 }); this.noise(0.022, { vol: 0.05, freq: 2600, q: 1.4 }); }
  uiHover() { if (!this.gate('hover', 0.04)) return; this.tone(900, 980, 0.03, { type: 'sine', vol: 0.028, attack: 0.002 }); }
  select() { if (!this.gate('select', 0.04)) return; this.tone(520, 740, 0.05, { type: 'triangle', vol: 0.075, attack: 0.002 }); this.noise(0.025, { vol: 0.035, freq: 2200, q: 1.2 }); }
  click2() { if (!this.gate('click2', 0.03)) return; this.tone(1250, 1700, 0.03, { type: 'square', vol: 0.03, attack: 0.001 }); }
  join() { if (!this.gate('join', 0.2)) return; this.arp([523, 659, 880], 0.06, 0.16, 0.09, { reverb: 0.4 }); }
  leave() { if (!this.gate('leave', 0.2)) return; this.arp([660, 494, 392], 0.07, 0.16, 0.08, { reverb: 0.3 }); }
  ready() { if (!this.gate('ready', 0.15)) return; this.bell(784, 0, 0.2, 0.08); this.bell(1047, 0.08, 0.28, 0.08); }
  /* --- loot -------------------------------------------------------------- */
  loot(rarity = 'common') {
    if (!this.gate('loot', 0.07)) return;
    const scales = {
      common: [523, 659], uncommon: [587, 740, 880], rare: [659, 831, 988, 1319],
      epic: [740, 932, 1109, 1480, 1760], legendary: [784, 988, 1175, 1568, 1976, 2349]
    };
    const notes = scales[rarity] || scales.common;
    notes.forEach((f, i) => this.bell(f, i * 0.055, 0.22 + (i === notes.length - 1 ? 0.22 : 0), 0.075, { bright: i === notes.length - 1 && rarity !== 'common' }));
    if (rarity === 'legendary' || rarity === 'epic') this.noise(0.35, { vol: 0.035, freq: 6500, q: 0.7, type: 'highpass', delay: 0.05, reverb: 0.4 });
  }
  /* --- building ---------------------------------------------------------- */
  place() {
    if (!this.gate('place', 0.04)) return;
    this.tone(150, 78, 0.085, { type: 'sine', vol: 0.2, attack: 0.002 });
    this.tone(240, 130, 0.04, { type: 'triangle', vol: 0.07, attack: 0.002 });
    this.noise(0.045, { vol: 0.1, freq: 760, q: 0.9, type: 'lowpass' });
  }
  breakBlock() {
    if (!this.gate('break', 0.045)) return;
    this.noise(0.16, { vol: 0.17, freq: 2600, q: 0.7, freq2: 380, type: 'bandpass' });
    this.noise(0.09, { vol: 0.09, freq: 320, q: 0.8, type: 'lowpass', delay: 0.01 });
    this.tone(115, 52, 0.1, { type: 'sine', vol: 0.12, attack: 0.002 });
  }
  /* --- combat ------------------------------------------------------------ */
  swing() {
    if (!this.gate('swing', 0.045)) return;
    this.noise(0.11, { vol: 0.11, freq: 520, q: 1.1, freq2: 1900 });
    this.noise(0.1, { vol: 0.08, freq: 2400, q: 1.3, freq2: 520, delay: 0.07 });
  }
  hit() {
    if (!this.gate('hit', 0.035)) return;
    this.tone(205, 62, 0.13, { type: 'sine', vol: 0.24, attack: 0.002 });
    this.noise(0.055, { vol: 0.15, freq: 1300, q: 0.8, freq2: 300, type: 'bandpass' });
    this.tone(520, 260, 0.03, { type: 'triangle', vol: 0.06, attack: 0.001 });
  }
  kill() {
    if (!this.gate('kill', 0.08)) return;
    this.hit();
    this.bell(784, 0.02, 0.2, 0.1); this.bell(1175, 0.1, 0.26, 0.09); this.bell(1568, 0.18, 0.34, 0.08);
  }
  hurt() {
    if (!this.gate('hurt', 0.06)) return;
    this.tone(155, 68, 0.19, { type: 'sawtooth', vol: 0.13, attack: 0.002 });
    this.tone(140, 70, 0.18, { type: 'sine', vol: 0.16, attack: 0.002, delay: 0.01 });
    this.noise(0.09, { vol: 0.12, freq: 500, q: 0.6, type: 'lowpass' });
  }
  bow() {
    if (!this.gate('bow', 0.045)) return;
    this.tone(760, 210, 0.11, { type: 'triangle', vol: 0.13, attack: 0.002 });
    this.tone(1520, 520, 0.05, { type: 'sine', vol: 0.04, attack: 0.002 });
    this.noise(0.14, { vol: 0.075, freq: 3200, q: 0.8, freq2: 700, type: 'bandpass', delay: 0.02 });
  }
  explosion(near = true) {
    if (!this.gate('explosion', 0.055)) return;
    const v = near ? 1 : 0.45;
    this.tone(125, 26, 0.55, { type: 'sine', vol: 0.44 * v, attack: 0.002 });
    this.noise(0.65, { vol: 0.33 * v, freq: 1700, q: 0.5, freq2: 70, type: 'lowpass', reverb: 0.35 });
    this.noise(0.15, { vol: 0.17 * v, freq: 2800, q: 0.6, type: 'bandpass', freq2: 600 });
    for (let i = 0; i < 4; i++) this.noise(0.035, { vol: 0.05 * v, freq: rand(1400, 3200), q: 1.2, delay: 0.12 + i * rand(0.05, 0.09) });
  }
  alarm() {
    if (!this.gate('alarm', 0.3)) return;
    for (let i = 0; i < 3; i++) {
      this.tone(660, 660, 0.13, { type: 'sawtooth', vol: 0.055, delay: i * 0.3, attack: 0.01 });
      this.tone(880, 880, 0.13, { type: 'sawtooth', vol: 0.05, delay: i * 0.3 + 0.14, attack: 0.01 });
    }
  }
  /* --- items ------------------------------------------------------------- */
  eat() {
    if (!this.gate('eat', 0.07)) return;
    for (let i = 0; i < 3; i++) this.noise(0.055, { vol: 0.12 - i * 0.02, freq: 780 + i * 120, q: 2.2, delay: i * 0.09, type: 'bandpass' });
    this.tone(210, 130, 0.1, { type: 'sine', vol: 0.07, delay: 0.28 });
  }
  drink() {
    if (!this.gate('drink', 0.07)) return;
    for (let i = 0; i < 3; i++) {
      this.tone(280 + i * 75, 420 + i * 80, 0.09, { type: 'sine', vol: 0.11, delay: i * 0.09 });
      this.tone(560 + i * 150, 840 + i * 160, 0.03, { type: 'sine', vol: 0.035, delay: i * 0.09 + 0.03 });
    }
  }
  updraft() {
    if (!this.gate('updraft', 0.06)) return;
    this.noise(0.5, { vol: 0.19, freq: 280, q: 0.7, freq2: 2400, attack: 0.05, reverb: 0.3 });
    this.tone(250, 860, 0.42, { type: 'sine', vol: 0.09, attack: 0.04 });
    this.noise(0.3, { vol: 0.05, freq: 5200, q: 0.8, type: 'bandpass', delay: 0.08 });
  }
  dash() {
    if (!this.gate('dash', 0.06)) return;
    this.noise(0.28, { vol: 0.17, freq: 4200, q: 0.9, freq2: 520, type: 'bandpass' });
    this.tone(920, 280, 0.22, { type: 'triangle', vol: 0.07, attack: 0.004 });
    for (let i = 0; i < 3; i++) this.bell(2093 + i * 320, 0.02 + i * 0.04, 0.12, 0.025);
  }
  floor() {
    if (!this.gate('floor', 0.06)) return;
    this.tone(160, 90, 0.08, { type: 'sine', vol: 0.13 });
    this.arp([784, 988, 1175, 1568], 0.04, 0.16, 0.075, { reverb: 0.35 });
    this.noise(0.2, { vol: 0.035, freq: 6000, q: 0.8, type: 'highpass', delay: 0.03 });
  }
  totem() {
    if (!this.gate('totem', 0.12)) return;
    [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.bell(f, i * 0.065, 0.5, 0.085, { bright: true, reverb: 0.55 }));
    this.noise(0.6, { vol: 0.03, freq: 5000, q: 0.6, type: 'highpass', attack: 0.1, reverb: 0.5 });
  }
  chest() {
    if (!this.gate('chest', 0.2)) return;
    const seq = [392, 523, 659, 784, 1047, 1319];
    seq.forEach((f, i) => {
      this.tone(f, f, 0.3, { type: 'sawtooth', vol: 0.05, delay: i * 0.085, attack: 0.012 });
      this.tone(f, f, 0.32, { type: 'triangle', vol: 0.11, delay: i * 0.085, attack: 0.006, reverb: 0.4 });
    });
    [1568, 1976, 2637].forEach((f, i) => this.bell(f, 0.52 + i * 0.07, 0.45, 0.06, { bright: true }));
    this.noise(0.5, { vol: 0.04, freq: 6000, q: 0.7, type: 'highpass', delay: 0.4, reverb: 0.5 });
  }
  /* --- flow -------------------------------------------------------------- */
  countdown(final) {
    if (!this.gate('countdown', 0.15)) return;
    if (final) {
      this.tone(880, 880, 0.18, { type: 'triangle', vol: 0.16, attack: 0.003 });
      this.bell(1320, 0.03, 0.55, 0.14, { bright: true, reverb: 0.5 });
      this.bell(1760, 0.11, 0.5, 0.09, { bright: true, reverb: 0.5 });
      this.noise(0.35, { vol: 0.06, freq: 5200, q: 0.6, type: 'highpass', attack: 0.01, reverb: 0.4 });
    } else {
      this.tone(470, 430, 0.1, { type: 'triangle', vol: 0.13, attack: 0.002 });
      this.noise(0.03, { vol: 0.05, freq: 1900, q: 1.5 });
    }
  }
  win() {
    if (!this.ctx) return;
    const mel = [523, 659, 784, 1047, 784, 1047, 1319, 1568];
    const times = [0, 0.12, 0.24, 0.36, 0.54, 0.62, 0.74, 0.9];
    mel.forEach((f, i) => {
      this.tone(f, f, i === mel.length - 1 ? 0.85 : 0.26, { type: 'triangle', vol: 0.14, delay: times[i], attack: 0.008, reverb: 0.45 });
      this.tone(f / 2, f / 2, i === mel.length - 1 ? 0.85 : 0.26, { type: 'sawtooth', vol: 0.035, delay: times[i], attack: 0.01 });
    });
    [1047, 1319, 1568, 2093].forEach((f, i) => this.bell(f, 1.02 + i * 0.075, 0.7, 0.07, { bright: true, reverb: 0.5 }));
  }
  lose() {
    if (!this.ctx) return;
    [392, 330, 262, 196].forEach((f, i) => {
      this.tone(f, f * 0.97, 0.38, { type: 'triangle', vol: 0.12, delay: i * 0.17, attack: 0.012, reverb: 0.35 });
      this.tone(f / 2, f / 2, 0.4, { type: 'sine', vol: 0.09, delay: i * 0.17, attack: 0.02 });
    });
    this.noise(0.7, { vol: 0.04, freq: 300, q: 0.6, type: 'lowpass', delay: 0.1 });
  }
  step() {
    if (!this.gate('step', 0.11)) return;
    this.noise(0.05, { vol: 0.055, freq: 340 + Math.random() * 120, q: 0.9, type: 'lowpass', attack: 0.003 });
    this.tone(95 + Math.random() * 20, 62, 0.04, { type: 'sine', vol: 0.04, attack: 0.002 });
  }
}
const sfx = new SoundEngine();
/* ==========================================================================
   02 · render layer — textures, voxel world, sky, liquid, particles, models
   ========================================================================== */

const GLSL_NOISE = `
  float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * vnoise(p); p = p * 2.03 + vec2(17.3, 9.1); a *= 0.5; }
    return v;
  }
`;

/* --------------------------------- textures ------------------------------- */
const TEXTURE_SEEDS = { pillar: 1337, stone: 2401, plank: 377, ice: 911, gold: 5150 };

function makeBlockTexture(def, seed) {
  const S = 16;
  const rng = makeRng(seed);
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const put = (x, y, col) => { ctx.fillStyle = `rgb(${clamp(col[0] | 0, 0, 255)},${clamp(col[1] | 0, 0, 255)},${clamp(col[2] | 0, 0, 255)})`; ctx.fillRect(x, y, 1, 1); };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const add = (a, n) => [a[0] + n, a[1] + n, a[2] + n];
  const { base, mortar, accent, kind } = def;
  const dark = def.dark || mortar || [40, 30, 60];
  const light = def.light || accent || [255, 255, 255];
  const rnd = (amt) => (rng() - 0.5) * 2 * amt;

  if (kind === 'brick') {
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        let col = add(base, rnd(11));
        if (y % 4 === 0) col = add(col, 7);
        if (y % 4 === 3) col = add(col, -5);
        const row = Math.floor(y / 4);
        const joint = (row % 2 === 0) ? 7 : 15;
        const mortarRow = y % 4 === 3;
        const mortarCol = x === joint;
        if (mortarRow || mortarCol) col = add(mortar, rnd(8));
        else if (x === (joint + 1) % 16 || (x === 0 && joint === 15)) col = mix(col, light, 0.24);
        put(x, y, col);
        if (!mortarRow && !mortarCol && rng() < 0.022) put(x, y, mix(col, accent, 0.55));
      }
    }
    for (let i = 0; i < 3; i++) { const x = Math.floor(rng() * 16), y = Math.floor(rng() * 16); put(x, y, add(mix(base, accent, 0.5), 18)); }
  } else if (kind === 'cosmic') {
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        let col = add(base, rnd(13));
        const row = Math.floor(y / 4);
        const joint = (row % 2 === 0) ? 7 : 15;
        const mortarRow = y % 4 === 3;
        const mortarCol = x === joint;
        if (mortarRow || mortarCol) col = add(mortar, rnd(9));
        else if (y % 4 === 0) col = mix(col, accent, 0.15);
        put(x, y, col);
        if (rng() < 0.028 && !mortarRow) put(x, y, mix(col, accent, 0.85));
      }
    }
    for (let i = 0; i < 4; i++) { const x = Math.floor(rng() * 16), y = Math.floor(rng() * 16); put(x, y, mix(accent, [255, 255, 255], rng() * 0.6)); }
  } else if (kind === 'plank') {
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        let col = add(base, rnd(12));
        const seam = y % 4 === 3;
        if (seam) col = add(dark, rnd(7));
        else {
          if (y % 4 === 0) col = mix(col, light, 0.32);
          const grain = Math.sin((x + (y % 4) * 5.3) * 0.85 + y * 1.7);
          col = add(col, grain * 6);
          if (rng() < 0.07) col = mix(col, dark, 0.42);
        }
        const butt = ((y % 4) + Math.floor(y / 4) * 3) % 11 === 0 ? x === ((Math.floor(y / 4) * 7 + 4) % 16) : false;
        if (butt && !seam) col = add(dark, rnd(5));
        put(x, y, col);
      }
    }
  } else if (kind === 'ice') {
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        let col = add(base, rnd(10));
        const d1 = (x + y) % 9, d2 = (x - y + 32) % 11;
        if (d1 < 2) col = mix(col, light, 0.62);
        if (d2 === 3) col = mix(col, light, 0.3);
        if (d2 === 5) col = mix(col, dark, 0.25);
        if (x === 0 || y === 0) col = mix(col, light, 0.5);
        if (x === 15 || y === 15) col = mix(col, dark, 0.45);
        put(x, y, col);
      }
    }
    put(3, 10, light); put(4, 9, light); put(5, 8, light); put(11, 5, dark); put(12, 6, dark);
  } else if (kind === 'gold') {
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        let col = add(base, rnd(9));
        if (x === 0 || y === 0) col = mix(col, light, 0.65);
        if (x === 15 || y === 15) col = mix(col, dark, 0.72);
        if (x === 1 || y === 1) col = mix(col, light, 0.35);
        const stud = (x === 4 || x === 11) && (y === 4 || y === 11);
        if (stud) col = mix(col, light, 0.82);
        if ((x === 5 || x === 12) && (y === 5 || y === 12)) col = mix(col, dark, 0.55);
        if ((x === 6 && y === 3) || (x === 13 && y === 3) || (x === 6 && y === 10) || (x === 13 && y === 10)) col = mix(col, dark, 0.42);
        if (x >= 7 && x <= 8 && y >= 7 && y <= 8) col = add(mix(col, light, 0.65), 10);
        put(x, y, col);
      }
    }
  }
  // hand-painted bevel: light catches the top/left edge, shadow under the bottom/right
  const img = ctx.getImageData(0, 0, S, S);
  const px = (x, y) => {
    const i = (y * S + x) * 4;
    return [img.data[i], img.data[i + 1], img.data[i + 2]];
  };
  const setPx = (x, y, col) => {
    const i = (y * S + x) * 4;
    img.data[i] = clamp(col[0], 0, 255); img.data[i + 1] = clamp(col[1], 0, 255); img.data[i + 2] = clamp(col[2], 0, 255); img.data[i + 3] = 255;
  };
  for (let x = 0; x < S; x++) {
    setPx(x, 0, mix(px(x, 0), light, 0.3));
    setPx(x, 1, mix(px(x, 1), light, 0.1));
    setPx(x, S - 1, mix(px(x, S - 1), dark, 0.52));
    setPx(x, S - 2, mix(px(x, S - 2), dark, 0.2));
  }
  for (let y = 0; y < S; y++) {
    setPx(0, y, mix(px(0, y), light, 0.16));
    setPx(S - 1, y, mix(px(S - 1, y), dark, 0.42));
  }
  setPx(0, 0, mix(px(0, 0), light, 0.45));
  setPx(S - 1, S - 1, mix(px(S - 1, S - 1), dark, 0.5));
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.encoding = THREE.sRGBEncoding;
  if ('colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/* A unit cube with hand-baked face tint so every block reads as a solid voxel
   even in flat light: top catches the sky, sides step down, bottom is shaded. */
function makeShadedBoxGeometry() {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const pos = geo.attributes.position;
  const nrm = geo.attributes.normal;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const nx = nrm.getX(i), ny = nrm.getY(i), nz = nrm.getZ(i);
    let shade;
    if (ny > 0.5) shade = 1.0;
    else if (ny < -0.5) shade = 0.62;
    else if (Math.abs(nx) > 0.5) shade = 0.82;
    else shade = 0.88;
    // subtle vertical gradient down each side face
    if (ny > -0.5 && ny < 0.5) shade *= 0.94 + (pos.getY(i) + 0.5) * 0.1;
    col[i * 3] = shade; col[i * 3 + 1] = shade; col[i * 3 + 2] = shade;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

function makeBlockMaterials(theme) {
  const mats = {};
  for (const key of ['pillar', 'stone', 'plank', 'ice', 'gold']) {
    const tex = makeBlockTexture(theme.textures[key], TEXTURE_SEEDS[key] + theme.name.length * 17);
    const metal = key === 'gold' ? 0.5 : key === 'ice' ? 0.12 : 0.02;
    const rough = key === 'gold' ? 0.32 : key === 'ice' ? 0.42 : 0.86;
    const opts = { map: tex, roughness: rough, metalness: metal, vertexColors: true };
    if (key === 'ice') { opts.emissive = new THREE.Color(theme.id === 'frost' ? 0x123a52 : 0x1a3a55); opts.emissiveIntensity = 0.35; opts.emissiveMap = tex; }
    if (key === 'gold') { opts.emissive = new THREE.Color(0x3a2200); opts.emissiveIntensity = 0.4; opts.emissiveMap = tex; }
    mats[key] = new THREE.MeshStandardMaterial(opts);
  }
  return mats;
}

/* ----------------------------------- world -------------------------------- */
class World {
  constructor(scene, theme, mats) {
    this.scene = scene;
    this.theme = theme;
    this.mats = mats;
    this.blocks = new Map();
    this.baseGroups = new Map();
    this.baseMeshes = [];
    this.geometry = makeShadedBoxGeometry();
    this.dynamicGroup = new THREE.Group();
    this.dynamicGroup.name = 'dynamic-blocks';
    scene.add(this.dynamicGroup);
    this._dummy = new THREE.Object3D();
  }
  key(x, y, z) { return `${x},${y},${z}`; }
  has(x, y, z) { return this.blocks.has(`${x},${y},${z}`); }
  get(x, y, z) { return this.blocks.get(`${x},${y},${z}`); }
  addBase(x, y, z, type) {
    const k = `${x},${y},${z}`;
    if (this.blocks.has(k)) return false;
    const rec = { x, y, z, type, base: true, dynamic: false, inst: null, idx: -1 };
    this.blocks.set(k, rec);
    if (!this.baseGroups.has(type)) this.baseGroups.set(type, []);
    this.baseGroups.get(type).push(rec);
    return true;
  }
  buildBaseInstances() {
    for (const [type, recs] of this.baseGroups) {
      const mat = this.mats[type];
      if (!mat) continue;
      const im = new THREE.InstancedMesh(this.geometry, mat, recs.length);
      im.name = 'base-' + type;
      im.castShadow = true;
      im.receiveShadow = true;
      for (let i = 0; i < recs.length; i++) {
        const r = recs[i];
        this._dummy.position.set(r.x + 0.5, r.y + 0.5, r.z + 0.5);
        this._dummy.rotation.set(0, 0, 0);
        this._dummy.scale.set(1, 1, 1);
        this._dummy.updateMatrix();
        im.setMatrixAt(i, this._dummy.matrix);
        r.inst = im; r.idx = i;
      }
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      this.scene.add(im);
      this.baseMeshes.push(im);
    }
  }
  addBlock(x, y, z, type, opts = {}) {
    const k = `${x},${y},${z}`;
    if (this.blocks.has(k)) return null;
    const mat = this.mats[type] || this.mats.stone;
    const rec = { x, y, z, type, base: false, dynamic: true, source: opts.source || null, kind: opts.kind || 'placed', expiresAt: opts.expiresAt || 0, mesh: null, born: performance.now() };
    const mesh = new THREE.Mesh(this.geometry, mat);
    mesh.position.set(x + 0.5, y + 0.5, z + 0.5);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.dynamicGroup.add(mesh);
    rec.mesh = mesh;
    this.blocks.set(k, rec);
    if (typeof netOnWorldAdd === 'function') netOnWorldAdd(rec);
    return rec;
  }
  removeBlock(x, y, z) {
    const k = `${x},${y},${z}`;
    const rec = this.blocks.get(k);
    if (!rec) return null;
    this.blocks.delete(k);
    if (typeof netOnWorldRemove === 'function') netOnWorldRemove(rec);
    if (rec.base) {
      if (rec.inst) {
        this._dummy.position.set(0, -500, 0);
        this._dummy.rotation.set(0, 0, 0);
        this._dummy.scale.set(0.0001, 0.0001, 0.0001);
        this._dummy.updateMatrix();
        rec.inst.setMatrixAt(rec.idx, this._dummy.matrix);
        rec.inst.instanceMatrix.needsUpdate = true;
      }
    } else if (rec.mesh) {
      this.dynamicGroup.remove(rec.mesh);
    }
    return rec;
  }
  forEachInRadius(cx, cy, cz, radius, cb) {
    const r = Math.ceil(radius);
    for (let x = cx - r; x <= cx + r; x++) {
      for (let y = cy - r; y <= cy + r; y++) {
        for (let z = cz - r; z <= cz + r; z++) {
          const dx = x + 0.5 - cx, dy = y + 0.5 - cy, dz = z + 0.5 - cz;
          if (dx * dx + dy * dy + dz * dz <= radius * radius) {
            const rec = this.get(x, y, z);
            if (rec) cb(rec);
          }
        }
      }
    }
  }
}

/* ----------------------------------- sky ---------------------------------- */
function createSky(scene, theme) {
  const s = theme.sky;
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color().setRGB(s.top[0], s.top[1], s.top[2]) },
      uMid: { value: new THREE.Color().setRGB(s.mid[0], s.mid[1], s.mid[2]) },
      uHorizon: { value: new THREE.Color().setRGB(s.horizon[0], s.horizon[1], s.horizon[2]) },
      uGlow: { value: new THREE.Color().setRGB(s.glow[0], s.glow[1], s.glow[2]) },
      uSunDir: { value: new THREE.Vector3(s.sunDir[0], s.sunDir[1], s.sunDir[2]).normalize() },
      uStars: { value: s.stars },
      uAurora: { value: s.aurora },
      uClouds: { value: s.clouds },
      uLinearOut: { value: renderQuality === 'high' ? 1 : 0 },
      uTime: { value: 0 }
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 uTop, uMid, uHorizon, uGlow, uSunDir;
      uniform float uStars, uAurora, uClouds, uTime, uLinearOut;
      ${GLSL_NOISE}
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = mix(uHorizon, uMid, smoothstep(-0.03, 0.27, h));
        col = mix(col, uTop, smoothstep(0.20, 0.78, h));
        // soft banding near the horizon keeps the gradient painterly
        col += uHorizon * 0.16 * exp(-abs(h - 0.035) * 26.0);
        col += uMid * 0.10 * exp(-abs(h - 0.16) * 12.0);
        float sd = max(dot(d, uSunDir), 0.0);
        col += uGlow * (pow(sd, 120.0) * 1.05 + pow(sd, 24.0) * 0.34 + pow(sd, 5.0) * 0.22) * (1.0 - smoothstep(0.28, 0.75, h) * 0.55);
        float disc = smoothstep(0.99905, 0.9995, sd);
        col = mix(col, uGlow * 2.0 + vec3(0.42, 0.34, 0.24), disc);
        col += uGlow * 0.22 * exp(-abs(h) * 11.0);
        if (uClouds > 0.0) {
          vec2 cp = d.xz / (abs(h) + 0.28) * 1.25 + vec2(uTime * 0.004, 0.0);
          float warp = fbm(cp * 0.8);
          float c = fbm(cp * 1.7 + warp * 0.9);
          float c2 = fbm(cp * 3.3 - warp * 0.5 + vec2(3.7, uTime * 0.006));
          float mask = smoothstep(0.0, 0.2, h) * (1.0 - smoothstep(0.42, 0.8, h));
          float body = smoothstep(0.50, 0.78, c) * mask;
          float rim = smoothstep(0.60, 0.86, c + c2 * 0.22) * mask;
          vec3 cloudCol = mix(uHorizon * 0.72 + uGlow * 0.28, uGlow * 0.75 + vec3(0.3, 0.24, 0.2), rim);
          col = mix(col, cloudCol, clamp(body * uClouds + rim * uClouds * 0.35, 0.0, 1.0));
        }
        if (uStars > 0.0) {
          vec2 sp = d.xz / (abs(h) + 0.42) * 22.0;
          vec2 id = floor(sp);
          vec2 f = fract(sp) - 0.5;
          float rnd = hash21(id);
          vec2 off = vec2(hash21(id + 7.1), hash21(id + 13.7)) - 0.5;
          float star = smoothstep(0.11, 0.0, length(f - off * 0.65)) * step(0.86, rnd);
          float tw = 0.65 + 0.35 * sin(uTime * (1.5 + rnd * 3.0) + rnd * 40.0);
          col += vec3(0.82, 0.88, 1.0) * star * tw * uStars * smoothstep(0.02, 0.25, h) * 1.6;
          vec3 d2 = d.y > 0.0 ? d : vec3(d.x, -d.y, d.z);
          vec2 sp2 = d.zx / (abs(d2.y) + 0.62) * 9.5;
          vec2 id2 = floor(sp2);
          float rnd2 = hash21(id2 + 3.3);
          vec2 off2 = vec2(hash21(id2 + 5.1), hash21(id2 + 9.7)) - 0.5;
          float star2 = smoothstep(0.075, 0.0, length(fract(sp2) - 0.5 - off2 * 0.7)) * step(0.93, rnd2);
          col += vec3(0.75, 0.72, 1.0) * star2 * (0.6 + 0.4 * sin(uTime * 1.2 + rnd2 * 30.0)) * uStars * 0.9;
        }
        if (uAurora > 0.0) {
          float ang = atan(d.z, d.x);
          float band = sin(ang * 3.0 + uTime * 0.12) * 0.5 + 0.5;
          float wave = 0.30 + 0.17 * sin(ang * 5.0 + uTime * 0.2) + 0.065 * sin(ang * 11.0 - uTime * 0.27);
          float curtain = smoothstep(0.105, 0.0, abs(h - wave)) * (0.5 + 0.5 * band);
          float curtain2 = smoothstep(0.06, 0.0, abs(h - wave * 0.72 - 0.08)) * (0.38 + 0.4 * sin(ang * 4.0 - uTime * 0.17));
          vec3 ac = mix(vec3(0.22, 0.95, 0.76), vec3(0.52, 0.50, 1.0), smoothstep(-0.08, 0.34, h));
          vec3 ac2 = mix(vec3(0.74, 0.42, 1.0), vec3(0.24, 0.85, 0.95), smoothstep(0.0, 0.3, h));
          col += ac * curtain * uAurora * 0.62 + ac2 * curtain2 * uAurora * 0.28;
        }
        if (uLinearOut > 0.5) col = pow(max(col, 0.0), vec3(2.2));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(430, 32, 20), mat);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  sky.name = 'sky';
  scene.add(sky);
  return sky;
}

/* ---------------------------------- liquid -------------------------------- */
function createLiquid(scene, theme) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uA: { value: new THREE.Color().setRGB(theme.lava.a[0], theme.lava.a[1], theme.lava.a[2]) },
      uB: { value: new THREE.Color().setRGB(theme.lava.b[0], theme.lava.b[1], theme.lava.b[2]) },
      uC: { value: new THREE.Color().setRGB(theme.lava.c[0], theme.lava.c[1], theme.lava.c[2]) },
      uSpeed: { value: theme.lava.speed },
      uLinearOut: { value: renderQuality === 'high' ? 1 : 0 }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime, uSpeed, uLinearOut;
      uniform vec3 uA, uB, uC;
      ${GLSL_NOISE}
      void main() {
        vec2 p = vUv * 9.0;
        float t = uTime * uSpeed;
        vec2 q = vec2(fbm(p + vec2(0.0, t * 0.16)), fbm(p + vec2(5.2, 1.3) - vec2(t * 0.11, 0.0)));
        float n = fbm(p + 2.6 * q + vec2(t * 0.07, -t * 0.05));
        float n2 = fbm(p * 1.7 - 1.8 * q + vec2(-t * 0.06, t * 0.09));
        vec3 col = mix(uC, uA, smoothstep(0.24, 0.54, n));
        col = mix(col, uB, smoothstep(0.54, 0.84, n * 0.72 + n2 * 0.42));
        float hot = smoothstep(0.70, 0.96, n * 0.6 + n2 * 0.55);
        col += uB * hot * 1.05;
        // dark cooled crust veins + bright crests give the surface depth
        float crust = smoothstep(0.56, 0.34, n) * smoothstep(0.35, 0.62, n2);
        col = mix(col, uC * 0.62, crust * 0.55);
        vec2 sp = p * 5.5 + vec2(t * 0.21, -t * 0.13);
        float sparkle = smoothstep(0.86, 0.99, vnoise(sp) * vnoise(sp * 1.7 + 4.0) * 3.4);
        col += uB * sparkle * (0.55 + 0.45 * hot);
        col += uA * 0.12;
        if (uLinearOut > 0.5) col = pow(max(col, 0.0), vec3(2.2));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(190, 190, 1, 1), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = theme.baseLavaY;
  mesh.renderOrder = 1;
  mesh.name = 'liquid';
  scene.add(mesh);
  return { mesh, mat };
}

/* --------------------------- distant decor pillars ------------------------ */
function createDistantDecor(scene, theme) {
  const rng = makeRng(theme.id.length * 991 + 77);
  const group = new THREE.Group();
  group.name = 'far-decor';
  const baseCol = new THREE.Color(theme.farColor);
  const matCache = new Map();
  const matFor = (lightness, hueShift) => {
    const key = Math.round(lightness * 200) + ':' + Math.round(hueShift * 200);
    if (!matCache.has(key)) {
      const c = baseCol.clone().offsetHSL(hueShift, 0, lightness);
      matCache.set(key, new THREE.MeshLambertMaterial({ color: c, fog: true }));
    }
    return matCache.get(key);
  };
  const addPart = (geo, mat, x, y, z, ry) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (ry) m.rotation.y = ry;
    group.add(m);
    return m;
  };
  // distant island-spires: stacked, tapering voxel chunks
  for (let i = 0; i < 18; i++) {
    const ang = (i / 18) * TAU + rng() * 0.24;
    const dist = 52 + rng() * 40;
    const h = 10 + rng() * 32;
    const w = 2.6 + rng() * 4.0;
    const bx = Math.cos(ang) * dist, bz = Math.sin(ang) * dist;
    const shade = (rng() - 0.5) * 0.07;
    const hue = (rng() - 0.5) * 0.04;
    const rot = rng() * TAU;
    const topY = theme.baseLavaY + 4 + h;
    addPart(new THREE.BoxGeometry(w * 1.35, w * 0.55, w * 1.35), matFor(shade + 0.035, hue), bx, topY - w * 0.28, bz, rot);
    addPart(new THREE.BoxGeometry(w, h * 0.62, w), matFor(shade, hue), bx, topY - w * 0.55 - h * 0.31, bz, rot);
    addPart(new THREE.BoxGeometry(w * 0.68, h * 0.5, w * 0.68), matFor(shade - 0.035, hue), bx + (rng() - 0.5) * 0.8, topY - w * 0.55 - h * 0.62 - h * 0.25, bz + (rng() - 0.5) * 0.8, rot + 0.3);
    // crown of little blocks on top
    if (rng() < 0.7) {
      const cw = w * (0.28 + rng() * 0.2);
      addPart(new THREE.BoxGeometry(cw, cw * (1.0 + rng() * 1.8), cw), matFor(shade + 0.06, hue), bx + (rng() - 0.5) * w * 0.5, topY + cw * 0.7, bz + (rng() - 0.5) * w * 0.5, rot);
    }
    // floating debris island beside taller spires
    if (rng() < 0.6) {
      const fx = bx + (rng() - 0.5) * 9, fz = bz + (rng() - 0.5) * 9;
      const fy = topY + 2 + rng() * 7;
      const fw = 1.4 + rng() * 2.2;
      addPart(new THREE.BoxGeometry(fw * 1.4, fw * 0.34, fw * 1.1), matFor(shade + 0.045, hue), fx, fy, fz, rng() * 3);
      addPart(new THREE.BoxGeometry(fw * 0.7, fw * 0.62, fw * 0.6), matFor(shade - 0.02, hue), fx + (rng() - 0.5), fy - fw * 0.42, fz + (rng() - 0.5), rng() * 3);
    }
  }
  // high drifting voxel clouds ring the arena so the sky never feels empty
  const gcol = theme.sky.glow.map((v) => clamp(v * 0.62 + 0.22, 0, 1));
  const cloudMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(gcol[0], gcol[1], gcol[2]), fog: true, transparent: true, opacity: 0.5, depthWrite: false });
  for (let i = 0; i < 9; i++) {
    const ang = (i / 9) * TAU + rng() * 0.5;
    const dist = 74 + rng() * 40;
    const cy = TOP_Y + 10 + rng() * 20;
    const cg = new THREE.Group();
    const cw = 7 + rng() * 9;
    for (let j = 0; j < 4; j++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(cw * (0.5 + rng() * 0.6), 1.3 + rng() * 1.2, 3 + rng() * 3), cloudMat);
      b.position.set((j - 1.5) * cw * 0.3, (rng() - 0.5) * 1.2, (rng() - 0.5) * 3);
      cg.add(b);
    }
    cg.position.set(Math.cos(ang) * dist, cy, Math.sin(ang) * dist);
    cg.rotation.y = -ang + Math.PI / 2;
    group.add(cg);
  }
  scene.add(group);
  return group;
}

/* ----------------------------- ambient particles -------------------------- */
let _softPointTex = null;
function softPointTexture() {
  if (_softPointTex) return _softPointTex;
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 31);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.78, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  _softPointTex = new THREE.CanvasTexture(c);
  _softPointTex.colorSpace = THREE.SRGBColorSpace;
  return _softPointTex;
}

class AmbientParticles {
  constructor(scene, config, theme) {
    this.config = config;
    this.theme = theme;
    this.count = config.count;
    this.positions = new Float32Array(this.count * 3);
    this.colors = new Float32Array(this.count * 3);
    this.data = [];
    const palette = config.colors.map((c) => new THREE.Color(c));
    for (let i = 0; i < this.count; i++) {
      const c = palette[i % palette.length];
      this.colors[i * 3] = c.r; this.colors[i * 3 + 1] = c.g; this.colors[i * 3 + 2] = c.b;
      this.data.push(this.spawnData(true));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    const mat = new THREE.PointsMaterial({
      size: config.kind === 'snow' ? 0.17 : config.kind === 'stars' ? 0.3 : 0.21,
      map: softPointTexture(),
      vertexColors: true, transparent: true, opacity: config.kind === 'snow' ? 0.82 : 0.9,
      depthWrite: false, blending: config.kind === 'snow' ? THREE.NormalBlending : THREE.AdditiveBlending,
      sizeAttenuation: true
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.name = 'ambient';
    scene.add(this.points);
    this.write();
  }
  spawnData(initial) {
    const r = rand(46);
    const a = rand(TAU);
    const kind = this.config.kind;
    if (kind === 'snow') {
      return { x: Math.cos(a) * r, z: Math.sin(a) * r, y: initial ? rand(this.theme.baseLavaY + 1, TOP_Y + 26) : TOP_Y + 24 + rand(4), vy: -rand(0.7, 1.7), vx: rand(-0.5, 0.8), vz: rand(-0.35, 0.35), ph: rand(TAU), amp: rand(0.1, 0.5) };
    }
    if (kind === 'stars') {
      return { x: Math.cos(a) * r, z: Math.sin(a) * r, y: initial ? rand(TOP_Y - 12, TOP_Y + 24) : TOP_Y - 14, vy: rand(0.15, 0.6), vx: rand(-0.15, 0.15), vz: rand(-0.15, 0.15), ph: rand(TAU), amp: rand(0.1, 0.35) };
    }
    return { x: Math.cos(a) * r, z: Math.sin(a) * r, y: initial ? rand(this.theme.baseLavaY + 0.2, TOP_Y + 18) : this.theme.baseLavaY + rand(0.2, 2.0), vy: rand(0.5, 1.5), vx: rand(-0.35, 0.35), vz: rand(-0.35, 0.35), ph: rand(TAU), amp: rand(0.1, 0.5) };
  }
  write() {
    for (let i = 0; i < this.count; i++) {
      const d = this.data[i];
      this.positions[i * 3] = d.x; this.positions[i * 3 + 1] = d.y; this.positions[i * 3 + 2] = d.z;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }
  update(dt, time, liquidY) {
    const kind = this.config.kind;
    const floor = liquidY !== undefined ? liquidY : this.theme.baseLavaY;
    for (let i = 0; i < this.count; i++) {
      const d = this.data[i];
      if (kind === 'snow') {
        d.y += d.vy * dt;
        d.x += (d.vx + Math.sin(time * 0.7 + d.ph) * d.amp) * dt;
        d.z += (d.vz + Math.cos(time * 0.5 + d.ph) * d.amp) * dt;
        if (d.y < floor + 0.4) Object.assign(d, this.spawnData(false), { x: rand(-46, 46), z: rand(-46, 46), y: TOP_Y + 25 + rand(3) });
      } else if (kind === 'stars') {
        d.y += d.vy * dt;
        d.x += (d.vx + Math.sin(time * 0.35 + d.ph) * d.amp) * dt;
        d.z += (d.vz + Math.cos(time * 0.3 + d.ph) * d.amp) * dt;
        if (d.y > TOP_Y + 26) { d.y = TOP_Y - 15; d.x = rand(-46, 46); d.z = rand(-46, 46); }
      } else {
        d.y += (d.vy + Math.sin(time * 1.7 + d.ph) * 0.16) * dt;
        d.x += (d.vx + Math.sin(time * 0.9 + d.ph) * d.amp) * dt;
        d.z += (d.vz + Math.cos(time * 0.75 + d.ph) * d.amp) * dt;
        if (d.y > TOP_Y + 21) { d.y = floor + rand(0.2, 1.6); d.x = rand(-46, 46); d.z = rand(-46, 46); }
      }
    }
    this.write();
  }
}

/* ------------------------------- sparks system ---------------------------- */
const _sparkColor = new THREE.Color();
class SparkSystem {
  constructor(scene) {
    this.max = 520;
    this.parts = [];
    this.positions = new Float32Array(this.max * 3);
    this.colors = new Float32Array(this.max * 3);
    for (let i = 0; i < this.max; i++) { this.positions[i * 3 + 1] = -999; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    const mat = new THREE.PointsMaterial({ size: 0.24, map: softPointTexture(), vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.NormalBlending, sizeAttenuation: true });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    scene.add(this.points);
  }
  spawn(x, y, z, vx, vy, vz, color, life = 0.6, gravity = 18, drag = 0.6) {
    if (this.parts.length >= this.max) this.parts.shift();
    const c = color && color.isColor ? color : _sparkColor.set(color || 0xffffff);
    this.parts.push({ x, y, z, vx, vy, vz, r: c.r, g: c.g, b: c.b, life, maxLife: life, gravity, drag });
  }
  burst(pos, count, colors, speed = 5, opts = {}) {
    const { gravity = 18, life = 0.7, up = 0, radius = 0.15, drag = 0.8, lifeVar = 0.5 } = opts;
    for (let i = 0; i < count; i++) {
      const c = Array.isArray(colors) ? colors[i % colors.length] : colors;
      const a = rand(TAU), el = rand(-0.35, 1.25);
      const sp = speed * rand(0.35, 1.0);
      const sx = Math.cos(a) * Math.cos(el) * sp;
      const sz = Math.sin(a) * Math.cos(el) * sp;
      const sy = Math.sin(el) * sp + up;
      this.spawn(
        pos.x + rand(-radius, radius), pos.y + rand(-radius * 0.5, radius), pos.z + rand(-radius, radius),
        sx, sy, sz, c, life * rand(1 - lifeVar, 1 + lifeVar), gravity, drag
      );
    }
  }
  update(dt) {
    const p = this.parts;
    for (let i = p.length - 1; i >= 0; i--) {
      const q = p[i];
      q.life -= dt;
      if (q.life <= 0) { p.splice(i, 1); continue; }
      q.vy -= q.gravity * dt;
      const drag = Math.max(0, 1 - q.drag * dt);
      q.vx *= drag; q.vz *= drag;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
    }
    const n = Math.min(p.length, this.max);
    for (let i = 0; i < this.max; i++) {
      if (i < n) {
        const q = p[i];
        const f = clamp(q.life / q.maxLife, 0, 1);
        this.positions[i * 3] = q.x; this.positions[i * 3 + 1] = q.y; this.positions[i * 3 + 2] = q.z;
        this.colors[i * 3] = q.r * (0.35 + 0.65 * f); this.colors[i * 3 + 1] = q.g * (0.35 + 0.65 * f); this.colors[i * 3 + 2] = q.b * (0.35 + 0.65 * f);
      } else {
        this.positions[i * 3] = 0; this.positions[i * 3 + 1] = -999; this.positions[i * 3 + 2] = 0;
        this.colors[i * 3] = 0; this.colors[i * 3 + 1] = 0; this.colors[i * 3 + 2] = 0;
      }
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }
}

/* -------------------------------- humanoids ------------------------------- */
function createHumanoid(palette) {
  const root = new THREE.Group();
  const mkMat = (color, rough = 0.86) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.02 });
  const mats = {
    shirt: mkMat(palette.shirt), shirtDark: mkMat(palette.shirtDark), pants: mkMat(palette.pants),
    skin: mkMat(palette.skin, 0.8), skinShade: mkMat(new THREE.Color(palette.skin).multiplyScalar(0.86).getStyle(), 0.82),
    hair: mkMat(palette.hair), accent: mkMat(palette.accent, 0.7), dark: mkMat('#1a1424'),
    white: mkMat('#f7f3ff', 0.6), shoe: mkMat('#2a2233', 0.75), pack: mkMat(palette.shirtDark, 0.9)
  };
  const allMats = Object.values(mats);
  const addBox = (parent, w, h, d, x, y, z, mat) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true; mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const body = new THREE.Group();
  root.add(body);

  // --- legs: trouser leg, rolled cuff, chunky sneaker + sole
  const legL = new THREE.Group(); legL.position.set(-0.155, 0.68, 0); body.add(legL);
  addBox(legL, 0.25, 0.56, 0.27, 0, -0.28, 0, mats.pants);
  addBox(legL, 0.27, 0.08, 0.29, 0, -0.56, 0, mats.shirtDark);
  addBox(legL, 0.27, 0.14, 0.34, 0, -0.61, -0.035, mats.shoe);
  addBox(legL, 0.28, 0.055, 0.36, 0, -0.655, -0.035, mats.white);
  const legR = new THREE.Group(); legR.position.set(0.155, 0.68, 0); body.add(legR);
  addBox(legR, 0.25, 0.56, 0.27, 0, -0.28, 0, mats.pants);
  addBox(legR, 0.27, 0.08, 0.29, 0, -0.56, 0, mats.shirtDark);
  addBox(legR, 0.27, 0.14, 0.34, 0, -0.61, -0.035, mats.shoe);
  addBox(legR, 0.28, 0.055, 0.36, 0, -0.655, -0.035, mats.white);

  // --- torso: shirt, side panels, belt, collar, emblem, scarf, backpack
  addBox(body, 0.56, 0.6, 0.32, 0, 1.0, 0, mats.shirt);
  addBox(body, 0.1, 0.58, 0.33, -0.26, 1.0, 0, mats.shirtDark);
  addBox(body, 0.1, 0.58, 0.33, 0.26, 1.0, 0, mats.shirtDark);
  addBox(body, 0.6, 0.1, 0.35, 0, 0.74, 0, mats.shirtDark);
  addBox(body, 0.12, 0.11, 0.04, 0, 0.74, -0.18, mats.accent);
  addBox(body, 0.06, 0.06, 0.03, 0, 0.74, -0.2, mats.dark);
  addBox(body, 0.3, 0.07, 0.34, 0, 1.31, 0, mats.shirtDark);
  // badge / pocket
  addBox(body, 0.17, 0.14, 0.025, 0.14, 1.11, -0.168, mats.accent);
  addBox(body, 0.09, 0.09, 0.025, 0.14, 1.11, -0.18, mats.white);
  addBox(body, 0.12, 0.1, 0.03, -0.15, 1.08, -0.168, mats.shirtDark);
  // backpack with bedroll on top
  addBox(body, 0.4, 0.42, 0.17, 0, 1.0, 0.23, mats.pack);
  addBox(body, 0.42, 0.12, 0.19, 0, 1.16, 0.235, mats.shirtDark);
  addBox(body, 0.3, 0.09, 0.15, 0, 1.27, 0.22, mats.accent);
  addBox(body, 0.06, 0.4, 0.04, -0.16, 1.05, 0.165, mats.shirtDark);
  addBox(body, 0.06, 0.4, 0.04, 0.16, 1.05, 0.165, mats.shirtDark);

  // --- arms: sleeve, cuff, hand, thumb; right arm carries the held prop
  const armL = new THREE.Group(); armL.position.set(-0.385, 1.27, 0); body.add(armL);
  addBox(armL, 0.2, 0.42, 0.22, 0, -0.2, 0, mats.shirt);
  addBox(armL, 0.215, 0.08, 0.235, 0, -0.42, 0, mats.shirtDark);
  addBox(armL, 0.185, 0.2, 0.205, 0, -0.55, 0, mats.skin);
  addBox(armL, 0.06, 0.09, 0.09, 0.1, -0.55, -0.05, mats.skinShade);
  const armR = new THREE.Group(); armR.position.set(0.385, 1.27, 0); body.add(armR);
  addBox(armR, 0.2, 0.42, 0.22, 0, -0.2, 0, mats.shirt);
  addBox(armR, 0.215, 0.08, 0.235, 0, -0.42, 0, mats.shirtDark);
  addBox(armR, 0.185, 0.2, 0.205, 0, -0.55, 0, mats.skin);
  addBox(armR, 0.06, 0.09, 0.09, -0.1, -0.55, -0.05, mats.skinShade);
  const held = new THREE.Group();
  held.position.set(0, -0.66, -0.06);
  armR.add(held);

  // --- head: ears, nose, hair, headband, brows, eyes, mouth
  const headG = new THREE.Group(); headG.position.set(0, 1.54, 0); body.add(headG);
  addBox(headG, 0.55, 0.55, 0.55, 0, 0, 0, mats.skin);
  addBox(headG, 0.06, 0.14, 0.12, -0.3, -0.01, 0.02, mats.skinShade);
  addBox(headG, 0.06, 0.14, 0.12, 0.3, -0.01, 0.02, mats.skinShade);
  addBox(headG, 0.09, 0.09, 0.07, 0, -0.05, -0.3, mats.skinShade);
  addBox(headG, 0.5, 0.06, 0.57, 0, -0.28, 0.005, mats.skinShade);
  // hair cap + back + fringe tufts + sideburns
  addBox(headG, 0.6, 0.16, 0.6, 0, 0.25, 0.005, mats.hair);
  addBox(headG, 0.6, 0.36, 0.15, 0, 0.08, 0.255, mats.hair);
  addBox(headG, 0.62, 0.2, 0.14, 0, 0.16, 0.2, mats.hair);
  addBox(headG, 0.13, 0.16, 0.07, -0.22, 0.2, -0.275, mats.hair);
  addBox(headG, 0.24, 0.12, 0.08, 0.06, 0.22, -0.275, mats.hair);
  addBox(headG, 0.1, 0.2, 0.08, 0.25, 0.14, -0.25, mats.hair);
  addBox(headG, 0.07, 0.2, 0.3, -0.285, 0.13, 0.06, mats.hair);
  addBox(headG, 0.07, 0.2, 0.3, 0.285, 0.13, 0.06, mats.hair);
  // headband with trailing knot
  addBox(headG, 0.575, 0.06, 0.575, 0, 0.13, 0, mats.accent);
  addBox(headG, 0.07, 0.05, 0.16, 0.11, 0.12, 0.33, mats.accent);
  addBox(headG, 0.06, 0.04, 0.13, 0.02, 0.09, 0.34, mats.accent);
  // eyebrows + eyes with pupils and catchlights
  addBox(headG, 0.13, 0.035, 0.03, -0.13, 0.1, -0.283, mats.hair);
  addBox(headG, 0.13, 0.035, 0.03, 0.13, 0.1, -0.283, mats.hair);
  addBox(headG, 0.11, 0.1, 0.03, -0.13, 0.02, -0.283, mats.white);
  addBox(headG, 0.11, 0.1, 0.03, 0.13, 0.02, -0.283, mats.white);
  addBox(headG, 0.055, 0.08, 0.03, -0.115, 0.015, -0.29, mats.dark);
  addBox(headG, 0.055, 0.08, 0.03, 0.145, 0.015, -0.29, mats.dark);
  addBox(headG, 0.022, 0.024, 0.02, -0.1, 0.045, -0.305, mats.white);
  addBox(headG, 0.022, 0.024, 0.02, 0.16, 0.045, -0.305, mats.white);
  // smile + cheek blush
  addBox(headG, 0.16, 0.035, 0.028, 0, -0.15, -0.283, mats.dark);
  addBox(headG, 0.05, 0.035, 0.03, -0.1, -0.13, -0.284, mats.dark);
  addBox(headG, 0.05, 0.035, 0.03, 0.1, -0.13, -0.284, mats.dark);
  addBox(headG, 0.07, 0.045, 0.015, -0.2, -0.08, -0.278, mats.accent);
  addBox(headG, 0.07, 0.045, 0.015, 0.2, -0.08, -0.278, mats.accent);

  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { root, body, legL, legR, armL, armR, headG, held, mats: allMats, phase: 0, swing: 0, flash: 0, dead: false };
}

/* small low-poly props bots (and spectated players) visibly carry */
const _heldPropCache = {};
function heldPropFor(id) {
  const def = ITEMS[id];
  if (!def) return null;
  const key = def.type === 'block' ? 'block:' + def.blockType : def.type === 'sword' ? 'sword:' + id : def.type;
  if (key in _heldPropCache) return _heldPropCache[key];
  const g = new THREE.Group();
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: o.r ?? 0.6, metalness: o.m ?? 0.1, emissive: o.e ?? 0x000000, emissiveIntensity: o.ei ?? 0.5 });
  const add = (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz); g.add(mesh); return mesh; };
  if (def.type === 'block') {
    const bm = (world && world.mats[def.blockType]) || mat(0x999999);
    const b = add(makeShadedBoxGeometry(), bm, 0, 0.08, -0.06, 0.25, 0.6, 0.05);
    b.scale.setScalar(0.2);
  } else if (def.type === 'sword') {
    const bladeCol = { wood_sword: 0xc39058, stone_sword: 0xb4b8c3, iron_sword: 0xe5ebf2, diamond_sword: 0x62e4ef }[id] || 0xcccccc;
    const blade = mat(bladeCol, { m: id === 'wood_sword' ? 0 : 0.6, r: 0.3, e: id === 'diamond_sword' ? 0x1b5b66 : 0, ei: 0.7 });
    add(new THREE.BoxGeometry(0.06, 0.5, 0.035), blade, 0, 0.3, 0, 0, 0, 0);
    add(new THREE.ConeGeometry(0.045, 0.12, 4), blade, 0, 0.61, 0, 0, Math.PI / 4, 0).scale.set(1, 1, 0.65);
    add(new THREE.BoxGeometry(0.2, 0.055, 0.06), mat(0xffc349, { m: 0.5, r: 0.35 }), 0, 0.02, 0);
    add(new THREE.BoxGeometry(0.06, 0.16, 0.055), mat(0x6b3d22, { r: 0.9 }), 0, -0.08, 0);
    g.rotation.set(-0.4, 0, -0.25);
  } else if (def.type === 'bow') {
    const wood = mat(0xa76d3c, { r: 0.8 });
    add(new THREE.TorusGeometry(0.25, 0.024, 6, 18, Math.PI * 1.15), wood, -0.08, 0, 0, 0, 0, -Math.PI * 0.08);
    add(new THREE.CylinderGeometry(0.011, 0.011, 0.47, 5), mat(0xf5f0ff, { r: 0.8 }), 0.015, 0, 0);
    g.rotation.set(0.2, Math.PI / 2, 0.1);
  } else if (def.type === 'bomb') {
    add(new THREE.SphereGeometry(0.12, 10, 8), mat(0x2d283d, { r: 0.45, m: 0.25 }));
    add(new THREE.TorusGeometry(0.123, 0.022, 5, 12), mat(0xffc24c, { m: 0.5, r: 0.35 }), 0, 0, 0, Math.PI / 2, 0, 0);
    add(new THREE.SphereGeometry(0.045, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffe07a }), 0.05, 0.2, 0);
  } else if (def.type === 'food') {
    add(new THREE.SphereGeometry(0.1, 10, 8), mat(id === 'golden_apple' ? 0xffcf4a : 0xff585e, { r: 0.45, e: id === 'golden_apple' ? 0x5a3a00 : 0x220004, ei: 0.3 })).scale.set(1, 0.95, 0.95);
  } else if (def.type === 'potion') {
    const col = { potion_speed: 0x3ad4ff, potion_jump: 0x7dff9e, potion_chaos: 0xff5ba0 }[id] || 0x66e6ff;
    add(new THREE.SphereGeometry(0.1, 10, 8), mat(col, { r: 0.25, e: col, ei: 0.6 }));
    add(new THREE.CylinderGeometry(0.035, 0.042, 0.1, 8), mat(0xd9f3ff, { r: 0.2 }), 0, 0.11, 0);
  } else if (def.type === 'remote' || def.type === 'steal') {
    add(new THREE.BoxGeometry(0.17, 0.12, 0.1), mat(0x3a245f, { r: 0.45, m: 0.3 }));
    add(new THREE.BoxGeometry(0.08, 0.035, 0.02), new THREE.MeshBasicMaterial({ color: 0xff7ad1 }), 0, 0.02, -0.06);
  } else if (def.type === 'totem') {
    add(new THREE.BoxGeometry(0.13, 0.2, 0.12), mat(0xffce55, { m: 0.5, r: 0.35, e: 0x4a2a00, ei: 0.5 }), 0, 0.06, 0);
  } else if (def.type === 'floor') {
    const bm = (world && world.mats.gold) || mat(0xffc84a);
    add(makeShadedBoxGeometry(), bm, 0, 0.05, -0.04, 0.25, 0.6, 0.05).scale.setScalar(0.17);
  } else {
    add(new THREE.BoxGeometry(0.1, 0.1, 0.1), mat(0x8cecff, { e: 0x2f7f99, ei: 0.6 }));
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  _heldPropCache[key] = g;
  return g;
}
function refreshHeldProp(e) {
  const m = e.model;
  if (!m || !m.held) return;
  const slot = e.hotbar && e.hotbar[e.selected];
  const id = slot ? slot.id : null;
  const def = id ? ITEMS[id] : null;
  const sig = def ? (def.type === 'block' ? 'block:' + def.blockType : def.type === 'sword' ? 'sword:' + id : def.type) : '';
  if (e._heldSig === sig) return;
  e._heldSig = sig;
  while (m.held.children.length) m.held.remove(m.held.children[0]);
  const prop = sig ? heldPropFor(id) : null;
  if (prop) m.held.add(prop.clone());
}

function createNameplate(name, colorCss) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.encoding = THREE.sRGBEncoding;
  if ('colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.9, 0.725, 1);
  sprite.position.set(0, 2.42, 0);
  sprite.renderOrder = 30;
  const api = {
    sprite,
    draw(hp, maxHp, isPlayer = false) {
      const g = ctx;
      g.clearRect(0, 0, 512, 128);
      const r = 30;
      const x = 8, y = 8, w = 496, h = 112;
      const pill = (px, py, pw, ph, rr) => {
        g.beginPath();
        g.moveTo(px + rr, py); g.arcTo(px + pw, py, px + pw, py + ph, rr); g.arcTo(px + pw, py + ph, px, py + ph, rr); g.arcTo(px, py + ph, px, py, rr); g.arcTo(px, py, px + pw, py, rr); g.closePath();
      };
      // offset ink shadow
      pill(x + 4, y + 6, w, h, r);
      g.fillStyle = 'rgba(6,3,14,0.55)'; g.fill();
      pill(x, y, w, h, r);
      const grad = g.createLinearGradient(0, y, 0, y + h);
      grad.addColorStop(0, isPlayer ? 'rgba(60,38,12,0.92)' : 'rgba(26,16,52,0.92)');
      grad.addColorStop(1, isPlayer ? 'rgba(34,20,6,0.92)' : 'rgba(13,8,28,0.92)');
      g.fillStyle = grad; g.fill();
      g.lineWidth = 5; g.strokeStyle = colorCss || '#ffd35c'; g.globalAlpha = 0.85; g.stroke(); g.globalAlpha = 1;
      g.font = '900 46px Nunito, Trebuchet MS, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 9; g.strokeStyle = 'rgba(8,4,18,0.85)'; g.lineJoin = 'round';
      g.strokeText(name, 256, 46);
      g.fillStyle = '#fff7e8';
      g.fillText(name, 256, 46);
      // health bar with groove + gloss
      const bx = 74, by = 82, bw = 364, bh = 22;
      g.fillStyle = 'rgba(0,0,0,0.6)';
      g.beginPath(); g.roundRect(bx - 3, by - 3, bw + 6, bh + 6, 12); g.fill();
      const f = clamp(hp / maxHp, 0, 1);
      if (f > 0) {
        const col = f > 0.55 ? '#6df29a' : f > 0.3 ? '#ffd35c' : '#ff556d';
        const dark = f > 0.55 ? '#2b9c5a' : f > 0.3 ? '#d98b1e' : '#b7243e';
        const iw = Math.max(10, (bw) * f);
        const gr = g.createLinearGradient(0, by, 0, by + bh);
        gr.addColorStop(0, col); gr.addColorStop(1, dark);
        g.fillStyle = gr;
        g.beginPath(); g.roundRect(bx, by, iw, bh, 9); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.35)';
        g.beginPath(); g.roundRect(bx + 4, by + 3, Math.max(4, iw - 8), 4, 2); g.fill();
      }
      tex.needsUpdate = true;
    }
  };
  return api;
}

/* -------------------------------- chest mesh ------------------------------ */
function createChestMesh() {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x9c5d2d, roughness: 0.82 });
  const woodLight = new THREE.MeshStandardMaterial({ color: 0xb97a42, roughness: 0.8 });
  const woodDark = new THREE.MeshStandardMaterial({ color: 0x663a1d, roughness: 0.86 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffcb4a, roughness: 0.3, metalness: 0.65, emissive: 0x4a2b00, emissiveIntensity: 0.9 });
  const gem = new THREE.MeshStandardMaterial({ color: 0x8cecff, roughness: 0.15, metalness: 0.1, emissive: 0x33c8ff, emissiveIntensity: 1.4 });
  const mk = (w, h, d, x, y, z, m, parent) => { const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; (parent || g).add(mesh); return mesh; };
  // base planks with dark straps and corner studs
  mk(0.92, 0.5, 0.68, 0, 0.27, 0, wood);
  mk(0.94, 0.06, 0.7, 0, 0.46, 0, woodLight);
  mk(0.94, 0.09, 0.7, 0, 0.08, 0, woodDark);
  for (const sx of [-0.38, 0.38]) mk(0.1, 0.52, 0.7, sx, 0.27, 0, gold);
  for (const sx of [-0.4, 0.4]) for (const sz of [-0.31, 0.31]) mk(0.1, 0.1, 0.1, sx, 0.09, sz, woodDark);
  mk(0.98, 0.07, 0.72, 0, 0.37, 0, gold);
  // lock plate with glowing keyhole gem
  mk(0.24, 0.3, 0.06, 0, 0.32, -0.36, gold);
  mk(0.15, 0.17, 0.03, 0, 0.32, -0.395, woodDark);
  mk(0.07, 0.09, 0.03, 0, 0.33, -0.41, gem);
  // hinged lid
  const lid = new THREE.Group(); lid.position.set(0, 0.52, 0.33); g.add(lid);
  mk(0.92, 0.28, 0.68, 0, 0.14, -0.33, wood, lid);
  mk(0.94, 0.06, 0.7, 0, 0.275, -0.33, woodLight, lid);
  for (const sx of [-0.38, 0.38]) mk(0.1, 0.3, 0.7, sx, 0.14, -0.33, gold, lid);
  mk(0.98, 0.07, 0.72, 0, 0.05, -0.33, gold, lid);
  for (const sx of [-0.4, 0.4]) { const stud = mk(0.07, 0.07, 0.04, sx, 0.16, -0.675, gem, lid); stud.castShadow = false; }
  g.userData.lid = lid;
  return g;
}

/* ------------------------------ viewmodel setup --------------------------- */
let viewScene = null, viewCamera = null, viewRoot = null, viewArm = null, viewItemGroup = null, viewItems = {};
let viewBasePos = new THREE.Vector3();
let vmState = { bob: 0, swayX: 0, swayY: 0, swing: 0, swingType: 'none', equip: 0, visible: false, currentId: null, kick: 0 };

function initViewScene() {
  viewScene = new THREE.Scene();
  viewCamera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.01, 20);
  const hemi = new THREE.HemisphereLight(0xfff4e2, 0x463466, 1.9);
  viewScene.add(hemi);
  const dl = new THREE.DirectionalLight(0xfff0d2, 2.4); dl.position.set(-1.6, 2.2, 2.4); viewScene.add(dl);
  const rim = new THREE.DirectionalLight(0x8fdcff, 1.1); rim.position.set(1.8, 0.4, -1.5); viewScene.add(rim);
  const al = new THREE.AmbientLight(0xffffff, 0.35); viewScene.add(al);

  viewRoot = new THREE.Group();
  viewRoot.visible = false;
  viewScene.add(viewRoot);

  // Arm: sleeve cut off by the bottom-right of the screen, hand reaching in.
  viewArm = new THREE.Group();
  viewArm.position.set(0.38, -0.5, -0.72);
  viewArm.rotation.set(0.28, 0.34, -0.36);
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x2b7f88, roughness: 0.88 });
  const cuffMat = new THREE.MeshStandardMaterial({ color: 0xffc84f, roughness: 0.8 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf2bf8f, roughness: 0.85 });
  const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.62), sleeveMat);
  sleeve.position.set(0, 0.0, 0.16);
  const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.215, 0.215, 0.06), cuffMat);
  cuff.position.set(0, 0, -0.16);
  const hand = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.185, 0.22), skinMat);
  hand.position.set(0, 0, -0.27);
  viewArm.add(sleeve, cuff, hand);
  viewRoot.add(viewArm);

  viewItemGroup = new THREE.Group();
  viewItemGroup.position.set(0.28, -0.31, -0.88);
  viewRoot.add(viewItemGroup);

  viewBasePos.copy(viewItemGroup.position);
}

function viewMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: opts.roughness ?? 0.55, metalness: opts.metalness ?? 0.1, emissive: opts.emissive ?? 0x000000, emissiveIntensity: opts.ei ?? 0.5 });
}

function buildViewItem(itemId) {
  if (!itemId) return null;
  if (viewItems[itemId]) return viewItems[itemId];
  const def = ITEMS[itemId];
  if (!def) return null;
  const g = new THREE.Group();
  const add = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m;
  };
  const box = (w, h, d, mat, x, y, z, rx, ry, rz) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);
  if (def.type === 'block') {
    const type = def.blockType;
    const blockMat = world && world.mats[type] ? world.mats[type] : viewMat(0x999999);
    const m = add(makeShadedBoxGeometry(), blockMat, 0, 0, 0, 0.24, 0.62, 0.08);
    m.scale.setScalar(0.2);
    g.rotation.set(0.1, -0.2, 0.05);
  } else if (def.type === 'sword') {
    const bladeCol = { wood_sword: 0xc39058, stone_sword: 0xb4b8c3, iron_sword: 0xe5ebf2, diamond_sword: 0x62e4ef }[itemId] || 0xcccccc;
    const bladeMat = viewMat(bladeCol, { metalness: itemId === 'wood_sword' ? 0.0 : 0.65, roughness: itemId === 'wood_sword' ? 0.8 : 0.28, emissive: itemId === 'diamond_sword' ? 0x1b5b66 : 0x000000, ei: 0.8 });
    const goldMat = viewMat(0xffc349, { metalness: 0.55, roughness: 0.35, emissive: 0x3b2500, ei: 0.6 });
    const gripMat = viewMat(0x6b3d22, { roughness: 0.9 });
    const blade = box(0.07, 0.62, 0.045, bladeMat, 0, 0.3, 0);
    const tip = add(new THREE.ConeGeometry(0.05, 0.12, 4), bladeMat, 0, 0.665, 0, 0, Math.PI / 4, 0);
    tip.scale.set(1, 1, 0.64);
    box(0.26, 0.065, 0.075, goldMat, 0, -0.035, 0);
    box(0.075, 0.2, 0.07, gripMat, 0, -0.15, 0);
    box(0.105, 0.085, 0.095, goldMat, 0, -0.265, 0);
    g.rotation.set(-0.12, -0.35, -0.42);
    g.position.set(0.03, 0.0, 0.02);
  } else if (def.type === 'bow') {
    const wood = viewMat(0xa76d3c, { roughness: 0.78 });
    const woodLight = viewMat(0xdfaa6e, { roughness: 0.7 });
    const arc = add(new THREE.TorusGeometry(0.27, 0.026, 7, 26, Math.PI * 1.2), wood, -0.11, 0, 0, 0, 0, -Math.PI * 0.1);
    add(new THREE.TorusGeometry(0.27, 0.012, 6, 26, Math.PI * 1.2), woodLight, -0.125, 0, 0, 0, 0, -Math.PI * 0.1);
    const pts = [];
    const a0 = -Math.PI * 0.1, a1 = a0 + Math.PI * 1.2;
    pts.push(new THREE.Vector3(Math.cos(a0) * 0.27 - 0.11, Math.sin(a0) * 0.27, 0));
    pts.push(new THREE.Vector3(Math.cos(a1) * 0.27 - 0.11, Math.sin(a1) * 0.27, 0));
    const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
    g.add(new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xf5f0ff, transparent: true, opacity: 0.9 })));
    const arrow = new THREE.Group();
    arrow.add(new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.64, 6), viewMat(0xd9b17c, { roughness: 0.7 })));
    arrow.children[0].rotation.z = Math.PI / 2; arrow.children[0].position.x = -0.14;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.13, 4), viewMat(0x74e8ff, { emissive: 0x114455, ei: 0.7 }));
    head.rotation.z = -Math.PI / 2; head.position.x = 0.24; arrow.add(head);
    arrow.position.set(0.02, 0, 0.035);
    g.add(arrow);
    g.rotation.set(-0.15, -0.3, 0.24);
    g.position.set(0.0, 0.02, 0.03);
  } else if (def.type === 'food') {
    const col = itemId === 'golden_apple' ? 0xffcf4a : 0xff585e;
    const apple = add(new THREE.SphereGeometry(0.145, 14, 12), viewMat(col, { roughness: 0.42, emissive: itemId === 'golden_apple' ? 0x5a3a00 : 0x220004, ei: 0.35 }), 0, 0, 0);
    apple.scale.set(1, 0.95, 0.95);
    box(0.026, 0.11, 0.026, viewMat(0x744523, { roughness: 0.9 }), 0.01, 0.17, 0, 0, 0, -0.25);
    const leaf = add(new THREE.SphereGeometry(0.06, 8, 6), viewMat(0x6fdd77, { roughness: 0.6, emissive: 0x103a12, ei: 0.5 }), 0.075, 0.2, 0, 0, 0, 0.5);
    leaf.scale.set(1.25, 0.45, 0.7);
    g.rotation.set(0.1, -0.2, 0.08);
    g.position.set(-0.02, 0.0, 0.04);
  } else if (def.type === 'potion') {
    const cols = { potion_speed: 0x3ad4ff, potion_jump: 0x7dff9e, potion_chaos: 0xff5ba0 };
    const col = cols[itemId] || 0x66e6ff;
    const glass = viewMat(0xd9f3ff, { roughness: 0.15, metalness: 0.1, emissive: 0x223344, ei: 0.25 });
    const liquid = viewMat(col, { roughness: 0.2, emissive: col, ei: 0.55 });
    add(new THREE.SphereGeometry(0.135, 14, 12), glass, 0, 0, 0);
    const inner = add(new THREE.SphereGeometry(0.112, 14, 12), liquid, 0, -0.025, 0);
    inner.scale.set(1, 0.85, 1);
    add(new THREE.CylinderGeometry(0.05, 0.06, 0.13, 10), glass, 0, 0.16, 0);
    add(new THREE.CylinderGeometry(0.062, 0.062, 0.04, 10), viewMat(0xb27a4b, { roughness: 0.9 }), 0, 0.235, 0);
    add(new THREE.TorusGeometry(0.055, 0.014, 6, 12), liquid, 0, 0.1, 0, Math.PI / 2, 0, 0);
    g.rotation.set(0.1, -0.3, 0.1);
    g.position.set(-0.02, -0.01, 0.04);
  } else if (def.type === 'updraft') {
    const m1 = viewMat(0x7ee9ff, { emissive: 0x1c7f99, ei: 0.75, roughness: 0.3, metalness: 0.2 });
    const m2 = viewMat(0xf4feff, { emissive: 0x88ddef, ei: 0.6, roughness: 0.25 });
    for (let i = 0; i < 3; i++) {
      const t = add(new THREE.TorusGeometry(0.17 - i * 0.035, 0.026, 8, 24), i === 0 ? m2 : m1, 0, -0.12 + i * 0.13, 0, Math.PI / 2 + 0.30, 0, i * 0.7);
    }
    const tip = add(new THREE.ConeGeometry(0.085, 0.16, 5), m2, 0, 0.28, 0, 0, 0, 0.5);
    g.rotation.set(0.12, -0.2, 0.12);
    g.position.set(-0.01, 0.0, 0.03);
  } else if (def.type === 'snowdash') {
    const ice = viewMat(0xc9f6ff, { roughness: 0.2, metalness: 0.25, emissive: 0x3e9fc4, ei: 0.65 });
    const ice2 = viewMat(0x72dff8, { roughness: 0.2, metalness: 0.3, emissive: 0x1c6f9a, ei: 0.65 });
    const star = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.06), i === 1 ? ice2 : ice);
      bar.rotation.z = (i * Math.PI) / 3; star.add(bar);
      const tip1 = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.11, 4), ice);
      tip1.position.y = 0.245; tip1.rotation.z = (i * Math.PI) / 3; star.add(tip1);
      const tip2 = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.11, 4), ice);
      tip2.position.y = -0.245; tip2.rotation.z = Math.PI + (i * Math.PI) / 3; star.add(tip2);
    }
    g.add(star);
    star.rotation.set(0.15, 0.45, 0.24);
    g.position.set(-0.02, 0.01, 0.03);
  } else if (def.type === 'floor') {
    const blockMat = world && world.mats.gold ? world.mats.gold : viewMat(0xffc84a);
    const gbox = add(makeShadedBoxGeometry(), blockMat, 0, 0, 0, 0.24, 0.62, 0.08);
    gbox.scale.setScalar(0.2);
    const spark = viewMat(0xfff4b8, { emissive: 0xffcf5a, ei: 0.95, roughness: 0.2, metalness: 0.2 });
    box(0.045, 0.2, 0.04, spark, 0.19, 0.18, -0.02, 0, 0, 0.5);
    box(0.16, 0.045, 0.04, spark, 0.2, 0.19, -0.02, 0, 0, 0.5);
    box(0.034, 0.12, 0.035, spark, -0.19, 0.23, 0.02, 0, 0, -0.45);
    g.rotation.set(0.1, -0.2, 0.05);
  } else if (def.type === 'totem') {
    const gold = viewMat(0xffce55, { metalness: 0.55, roughness: 0.34, emissive: 0x4a2a00, ei: 0.5 });
    const goldD = viewMat(0xdf982b, { metalness: 0.5, roughness: 0.42, emissive: 0x2a1600, ei: 0.4 });
    box(0.2, 0.17, 0.18, gold, 0, 0.2, 0);
    box(0.13, 0.22, 0.14, goldD, 0, 0.02, 0);
    box(0.07, 0.15, 0.1, gold, -0.14, 0.11, 0, 0, 0, -0.35);
    box(0.07, 0.15, 0.1, gold, 0.14, 0.11, 0, 0, 0, 0.35);
    box(0.045, 0.055, 0.02, viewMat(0x2a1708), -0.05, 0.22, -0.095);
    box(0.045, 0.055, 0.02, viewMat(0x2a1708), 0.05, 0.22, -0.095);
    box(0.075, 0.085, 0.04, viewMat(0x6affb0, { emissive: 0x1b9b58, ei: 0.8, roughness: 0.2 }), 0, 0.02, -0.08, 0, 0, Math.PI / 4);
    g.rotation.set(0.05, -0.25, -0.07);
    g.position.set(-0.01, 0.0, 0.03);
  } else if (def.type === 'steal') {
    add(new THREE.SphereGeometry(0.13, 16, 12), viewMat(0xa958ff, { roughness: 0.25, metalness: 0.25, emissive: 0x5a1c9e, ei: 0.65 }));
    add(new THREE.SphereGeometry(0.048, 10, 8), viewMat(0xffd35c, { emissive: 0xffb13b, ei: 0.85, roughness: 0.2 }), 0.03, 0, -0.135);
    add(new THREE.TorusGeometry(0.19, 0.022, 7, 24), viewMat(0xffd35c, { metalness: 0.5, roughness: 0.35, emissive: 0x4a2a00, ei: 0.4 }), 0, 0, 0, 1.0, 0.3, 0.45);
    g.rotation.set(0.12, -0.25, 0.1);
    g.position.set(-0.01, 0.0, 0.04);
  } else if (def.type === 'bomb') {
    const dark = viewMat(0x2d283d, { roughness: 0.45, metalness: 0.25 });
    add(new THREE.SphereGeometry(0.155, 16, 12), dark, 0, 0, 0);
    add(new THREE.CylinderGeometry(0.05, 0.065, 0.06, 10), viewMat(0x4b4166, { metalness: 0.4, roughness: 0.4 }), 0, 0.14, 0);
    add(new THREE.CylinderGeometry(0.018, 0.018, 0.17, 6), viewMat(0xd1a15e, { roughness: 0.8 }), 0.04, 0.22, 0, 0, 0, -0.45);
    const spark = add(new THREE.SphereGeometry(0.04, 8, 8), viewMat(0xffe18a, { emissive: 0xff9c2e, ei: 1.3, roughness: 0.2 }), 0.105, 0.285, 0);
    g.rotation.set(0.1, -0.2, 0.08);
    g.position.set(-0.01, -0.01, 0.04);
  } else if (def.type === 'remote') {
    box(0.22, 0.16, 0.13, viewMat(0x3a245f, { roughness: 0.45, metalness: 0.3 }), 0, 0, 0, 0.1, -0.4, 0.05);
    box(0.11, 0.045, 0.02, viewMat(0xff7ad1, { emissive: 0xff4fc2, ei: 1.0, roughness: 0.2 }), 0.0, 0.025, -0.075, 0.1, -0.4, 0.05);
    box(0.025, 0.13, 0.025, viewMat(0xcbb7f2, { roughness: 0.4 }), 0.085, 0.14, 0.0, 0.0, 0.0, -0.3);
    add(new THREE.SphereGeometry(0.035, 10, 8), viewMat(0xff86d9, { emissive: 0xff49bd, ei: 1.2, roughness: 0.2 }), 0.12, 0.19, 0.0);
    for (let i = 0; i < 2; i++) {
      add(new THREE.TorusGeometry(0.09 + i * 0.07, 0.011, 6, 16, Math.PI * 0.62), viewMat(0xff86d9, { emissive: 0xc22c93, ei: 0.9, roughness: 0.3 }), 0.13, 0.19, 0, 0, 0, -Math.PI * 0.42);
    }
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  viewItems[itemId] = g;
  return g;
}

function equipViewItem(itemId) {
  if (!viewItemGroup) return;
  while (viewItemGroup.children.length) viewItemGroup.remove(viewItemGroup.children[0]);
  vmState.currentId = itemId || null;
  if (!itemId) return;
  const item = buildViewItem(itemId);
  if (item) viewItemGroup.add(item);
  vmState.equip = 1;
}

function clearViewItemCache() { viewItems = {}; }

/* ----------------------------- post-processing ---------------------------- */
/* Hand-rolled bloom + filmic grade pipeline (no external passes): the scene
   renders to a linear HDR target, bright areas are blurred through a half-res
   separable Gaussian, then everything is tone-mapped, graded, vignetted,
   grained and encoded to sRGB in one composite pass. Software GL skips it. */
let renderQuality = 'high';
function detectRenderQuality() {
  try {
    const q = new URLSearchParams(location.search).get('quality');
    if (q === 'low' || q === 'high') return q;
    const saved = localStorage.getItem('luckyTowers.quality');
    if (saved === 'low' || saved === 'high') return saved;
  } catch (e) { /* ignore */ }
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return 'low';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    if (/swiftshader|llvmpipe|software|softpipe|basic render|mesa offscreen/i.test(name)) return 'low';
  } catch (e) { /* ignore */ }
  return 'high';
}
renderQuality = detectRenderQuality();

class PostFX {
  constructor(renderer) {
    this.renderer = renderer;
    this.active = false;
    this.width = 1; this.height = 1; this.pr = 1;
    const gl = renderer.getContext();
    const halfFloat = renderer.capabilities.isWebGL2 && !!renderer.extensions.get('EXT_color_buffer_float');
    const rtType = halfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType;
    const mkRT = (depth, samples) => {
      const rt = new THREE.WebGLRenderTarget(4, 4, {
        minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat, type: rtType, depthBuffer: depth, stencilBuffer: false,
        samples: samples || 0
      });
      rt.texture.generateMipmaps = false;
      return rt;
    };
    this.rtScene = mkRT(true, renderer.capabilities.isWebGL2 ? 4 : 0);
    this.rtBlurA = mkRT(false);
    this.rtBlurB = mkRT(false);
    this.active = true;
    this.quadScene = new THREE.Scene();
    this.quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const geo = new THREE.PlaneGeometry(2, 2);
    const vs = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
    this.brightMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: { tDiffuse: { value: null }, uThreshold: { value: 0.82 }, uKnee: { value: 0.38 } },
      vertexShader: vs,
      fragmentShader: `
        varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uThreshold, uKnee;
        void main() {
          vec3 c = texture2D(tDiffuse, vUv).rgb;
          float br = max(max(c.r, c.g), c.b);
          float soft = clamp((br - uThreshold + uKnee) / (2.0 * uKnee + 0.0001), 0.0, 1.0);
          soft = soft * soft * uKnee;
          float contrib = max(soft, br - uThreshold) / max(br, 0.0001);
          gl_FragColor = vec4(c * contrib, 1.0);
        }`
    });
    this.blurMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: { tDiffuse: { value: null }, uDir: { value: new THREE.Vector2() } },
      vertexShader: vs,
      fragmentShader: `
        varying vec2 vUv; uniform sampler2D tDiffuse; uniform vec2 uDir;
        void main() {
          vec3 sum = texture2D(tDiffuse, vUv).rgb * 0.227027;
          sum += (texture2D(tDiffuse, vUv + uDir * 1.384615).rgb + texture2D(tDiffuse, vUv - uDir * 1.384615).rgb) * 0.316216;
          sum += (texture2D(tDiffuse, vUv + uDir * 3.230769).rgb + texture2D(tDiffuse, vUv - uDir * 3.230769).rgb) * 0.070270;
          gl_FragColor = vec4(sum, 1.0);
        }`
    });
    this.compositeMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: {
        tScene: { value: null }, tBloom: { value: null },
        uRes: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 },
        uExposure: { value: 1.02 }, uBloom: { value: 0.62 }, uVignette: { value: 0.4 },
        uGrain: { value: 0.022 }, uSat: { value: 1.1 }
      },
      vertexShader: vs,
      fragmentShader: `
        varying vec2 vUv; uniform sampler2D tScene, tBloom; uniform vec2 uRes;
        uniform float uTime, uExposure, uBloom, uVignette, uGrain, uSat;
        vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
        void main() {
          vec2 uv = vUv;
          vec2 cd = uv - 0.5;
          float r2 = dot(cd, cd);
          float ca = 0.0024 * r2;
          vec3 c;
          c.r = texture2D(tScene, uv + cd * ca).r;
          c.g = texture2D(tScene, uv).g;
          c.b = texture2D(tScene, uv - cd * ca).b;
          vec3 bloom = texture2D(tBloom, uv).rgb;
          c += bloom * uBloom;
          c *= uExposure;
          c = aces(c);
          float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
          c = mix(vec3(l), c, uSat);
          c *= mix(vec3(0.93, 0.97, 1.07), vec3(1.07, 1.0, 0.93), smoothstep(0.06, 0.7, l));
          c = clamp(c, 0.0, 1.0);
          c = pow(c, vec3(1.0 / 2.2));
          c *= 1.0 - uVignette * smoothstep(0.16, 0.8, r2 * 1.85);
          float n = fract(sin(dot(uv * uRes + fract(uTime) * 91.7, vec2(12.9898, 78.233))) * 43758.5453);
          c += (n - 0.5) * uGrain;
          gl_FragColor = vec4(c, 1.0);
        }`
    });
    this.quad = new THREE.Mesh(geo, this.brightMat);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);
  }
  setSize(w, h, pr) {
    this.width = Math.max(2, Math.floor(w * pr));
    this.height = Math.max(2, Math.floor(h * pr));
    this.pr = pr;
    this.rtScene.setSize(this.width, this.height);
    const bw = Math.max(2, Math.floor(this.width / 2)), bh = Math.max(2, Math.floor(this.height / 2));
    this.rtBlurA.setSize(bw, bh);
    this.rtBlurB.setSize(bw, bh);
    this.compositeMat.uniforms.uRes.value.set(this.width, this.height);
  }
  pass(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quadScene, this.quadCamera);
  }
  render(scene, camera, viewScene, viewCamera, viewVisible, time) {
    const r = this.renderer;
    r.setRenderTarget(this.rtScene);
    r.clear();
    r.render(scene, camera);
    if (viewVisible && viewScene && viewCamera) {
      r.clearDepth();
      r.render(viewScene, viewCamera);
    }
    // bright extraction at half res
    const bu = this.brightMat.uniforms;
    bu.tDiffuse.value = this.rtScene.texture;
    this.pass(this.brightMat, this.rtBlurA);
    const bw = this.rtBlurA.width, bh = this.rtBlurA.height;
    const blurPass = (src, dst, dx, dy, scale) => {
      this.blurMat.uniforms.tDiffuse.value = src.texture;
      this.blurMat.uniforms.uDir.value.set(dx / bw * scale, dy / bh * scale);
      this.pass(this.blurMat, dst);
    };
    blurPass(this.rtBlurA, this.rtBlurB, 1, 0, 1);
    blurPass(this.rtBlurB, this.rtBlurA, 0, 1, 1);
    blurPass(this.rtBlurA, this.rtBlurB, 1, 0, 2.1);
    blurPass(this.rtBlurB, this.rtBlurA, 0, 1, 2.1);
    // final composite to screen
    const cu = this.compositeMat.uniforms;
    cu.tScene.value = this.rtScene.texture;
    cu.tBloom.value = this.rtBlurA.texture;
    cu.uTime.value = time || 0;
    this.pass(this.compositeMat, null);
    r.setRenderTarget(null);
  }
  dispose() {
    this.rtScene.dispose(); this.rtBlurA.dispose(); this.rtBlurB.dispose();
    this.brightMat.dispose(); this.blurMat.dispose(); this.compositeMat.dispose();
  }
}
/* ==========================================================================
   03 · scene, arena, world construction
   ========================================================================== */

let renderer = null;
let camera = null;
let scene = null;
let world = null;
let sky = null;
let liquid = null;
let distantDecor = null;
let ambient = null;
let sparks = null;
let theme = THEMES.og;
let arena = { radius: 12, centers: [], themeId: 'og', bots: 7 };
let worldTime = 0;

let entities = [];
let bots = [];
let player = null;
let projectiles = [];
let effects = [];
let chestState = null;
let chestObject = null;
let eventState = null;
let activeEvent = null;
let bombardCharges = [];

let postFX = null;                // PostFX instance when high-quality rendering is available
let matchState = 'boot';          // boot | menu | countdown | playing | ended
let matchMode = 'attract';        // attract | match
let paused = false;
let matchTime = 0;
let countdownT = 0;
let countdownShown = -1;
let countdownLastBeep = 99;
let lavaY = 3;
let lavaRiseActive = false;
let lavaReceding = false;
let nextEventAt = Infinity;
let lastEventType = null;
let lavaEventUsed = false;
let endgameActive = false;        // anti-stall pressure: repeated bombardments once the arena goes quiet
let endgameNextShellAt = 0;       // collapse shelling cadence (active only during endgame)
let endgameShellCount = 0;
let lastElimAt = 0;
let doubleLootActive = false;
let jumpBoostActive = false;
let winner = null;
let playerDead = false;
let playerPlacement = 0;
let statsSaved = false;
let resultShown = false;
let spectating = false;
let lootClock = 0;
let runStats = { loot: 0, blocksPlaced: 0 };

let menuOrbit = 0.72;
let spectateOrbit = 0.72;
let silentLoot = false;
let cameraShake = 0;
let damageFlash = 0;
let flashWhite = 0;
let entityIdCounter = 1;
let cages = [];

/* ------------------------------- persisted save -------------------------- */
const save = {
  name: 'You',
  bots: 7,
  difficulty: 'normal',
  map: 'og',
  host: { map: 'og', bots: 4, difficulty: 'normal' },
  stats: { wins: 0, matches: 0, best: null, kills: 0 }
};
function loadSave() {
  try {
    const rawName = localStorage.getItem('luckyTowers.name');
    if (rawName) save.name = rawName.slice(0, 14);
    const rawBots = parseInt(localStorage.getItem('luckyTowers.bots'), 10);
    if ([3, 5, 7, 9, 11].includes(rawBots)) save.bots = rawBots;
    const rawDiff = localStorage.getItem('luckyTowers.difficulty');
    if (['chill', 'normal', 'sweaty'].includes(rawDiff)) save.difficulty = rawDiff;
    const rawMap = localStorage.getItem('luckyTowers.map');
    if (['og', 'frost', 'cosmic'].includes(rawMap)) save.map = rawMap;
    const rawHMap = localStorage.getItem('luckyTowers.hmap');
    if (['og', 'frost', 'cosmic'].includes(rawHMap)) save.host.map = rawHMap;
    const rawHBots = parseInt(localStorage.getItem('luckyTowers.hbots'), 10);
    if ([0, 2, 4, 6].includes(rawHBots)) save.host.bots = rawHBots;
    const rawHDiff = localStorage.getItem('luckyTowers.hdiff');
    if (['chill', 'normal', 'sweaty'].includes(rawHDiff)) save.host.difficulty = rawHDiff;
    const rawStats = localStorage.getItem('luckyTowers.stats');
    if (rawStats) {
      const st = JSON.parse(rawStats);
      if (st && typeof st === 'object') {
        save.stats.wins = Math.max(0, st.wins | 0);
        save.stats.matches = Math.max(0, st.matches | 0);
        save.stats.kills = Math.max(0, st.kills | 0);
        save.stats.best = Number.isFinite(st.best) && st.best > 0 ? st.best | 0 : null;
      }
    }
  } catch (e) { /* localStorage may be blocked on file:// — defaults still work */ }
}
function persistSetting(key, value) {
  try { localStorage.setItem('luckyTowers.' + key, String(value)); } catch (e) { /* ignore */ }
}
function persistStats() {
  try { localStorage.setItem('luckyTowers.stats', JSON.stringify(save.stats)); } catch (e) { /* ignore */ }
}
loadSave();

/* --------------------------------- renderer ------------------------------ */
function initRenderer() {
  const canvas = $('game-canvas');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputEncoding = THREE.sRGBEncoding;
  if ('outputColorSpace' in renderer) renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.autoClear = false;
  renderer.setClearColor(theme.fog.color, 1);
  camera = new THREE.PerspectiveCamera(76, window.innerWidth / window.innerHeight, 0.05, 800);
  camera.rotation.order = 'YXZ';
  scene = new THREE.Scene();
  // hand-rolled post pipeline (bloom + grade) on hardware GL; skipped on software GL
  postFX = null;
  if (renderQuality === 'high') {
    try {
      postFX = new PostFX(renderer);
      const hqPr = Math.min(window.devicePixelRatio || 1, 1.75);
      postFX.setSize(window.innerWidth, window.innerHeight, hqPr);
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.outputEncoding = THREE.LinearEncoding;
      if ('outputColorSpace' in renderer && THREE.LinearSRGBColorSpace) renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    } catch (e) { postFX = null; }
  }
}

function disposeScene(target) {
  if (!target) return;
  const seenGeo = new Set(), seenMat = new Set(), seenTex = new Set();
  target.traverse((o) => {
    if (o.geometry && !seenGeo.has(o.geometry)) { seenGeo.add(o.geometry); o.geometry.dispose(); }
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) {
      if (!m || seenMat.has(m)) continue;
      seenMat.add(m);
      for (const key of ['map', 'alphaMap', 'emissiveMap']) {
        const tex = m[key];
        if (tex && !seenTex.has(tex)) { seenTex.add(tex); tex.dispose(); }
      }
      m.dispose();
    }
  });
}

/* --------------------------------- arena setup --------------------------- */
// roster (optional, multiplayer): array of { name, netId, kind: 'local'|'human'|'bot',
// visual: bool (client-side snapshot copies), palette, styleId, peerId }.
// Without a roster the arena is built for a solo match: local player + botCount bots.
function setupArena(themeId, botCount, attract, roster) {
  theme = THEMES[themeId] || THEMES.og;
  sfx.setTheme(theme.id);
  const total = roster ? roster.length : botCount + 1;
  const botTotal = roster ? roster.filter((r) => r.kind === 'bot').length : botCount;

  // tear down the previous scene
  if (scene) disposeScene(scene);
  clearViewItemCache();
  equipViewItem(null);
  projectiles.forEach((p) => { if (p.mesh && p.mesh.parent) p.mesh.parent.remove(p.mesh); });
  entities.forEach((e) => { if (e.root && e.root.parent) e.root.parent.remove(e.root); });
  if (renderer) renderer.setClearColor(theme.fog.color, 1);

  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(theme.fog.color, theme.fog.density);

  // lights
  const hemi = new THREE.HemisphereLight(theme.hemi.sky, theme.hemi.ground, theme.hemi.intensity);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(theme.sun.color, theme.sun.intensity);
  sun.position.set(theme.sun.pos[0], TOP_Y + theme.sun.pos[1], theme.sun.pos[2]);
  sun.target.position.set(0, TOP_Y, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -34;
  sun.shadow.camera.right = 34;
  sun.shadow.camera.top = 34;
  sun.shadow.camera.bottom = -34;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 130;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.045;
  scene.add(sun, sun.target);
  const rim = new THREE.DirectionalLight(theme.id === 'og' ? 0xff8a55 : theme.id === 'frost' ? 0x7ad4ff : 0xb07cff, 0.5);
  rim.position.set(-theme.sun.pos[0], TOP_Y + 10, -theme.sun.pos[2]);
  scene.add(rim);

  // world + pillars
  const mats = makeBlockMaterials(theme);
  world = new World(scene, theme, mats);
  // keep the edge-to-edge gap between neighbouring 3x3 pillars roughly constant
  const radius = Math.max(7.2, 11.5 / (2 * Math.sin(Math.PI / total)));
  const centers = [];
  for (let i = 0; i < total; i++) {
    const ang = -Math.PI / 2 + (i / total) * TAU;
    let cx = Math.round(Math.cos(ang) * radius);
    let cz = Math.round(Math.sin(ang) * radius);
    // avoid touching pillars if rounding ever collides (3x3 footprint needs 4 blocks between centres)
    let guard = 0;
    while (centers.some((c) => Math.abs(c.cx - cx) < 4 && Math.abs(c.cz - cz) < 4) && guard++ < 10) {
      cx += Math.sign(cx || 1);
      if (guard > 5) cz += Math.sign(cz || 1);
    }
    // (cx, cz) is the centre cell; world-space pillar centre is at (cx+0.5, cz+0.5)
    centers.push({ cx, cz, ang, wx: cx + 0.5, wz: cz + 0.5 });
  }
  for (const c of centers) {
    for (let y = 0; y < TOP_Y; y++) {
      const cap = y === TOP_Y - 1;
      for (let x = c.cx - 1; x <= c.cx + 1; x++) {
        for (let z = c.cz - 1; z <= c.cz + 1; z++) {
          world.addBase(x, y, z, cap ? 'stone' : 'pillar');
        }
      }
    }
  }
  world.buildBaseInstances();

  sky = createSky(scene, theme);
  liquid = createLiquid(scene, theme);
  liquid.mesh.position.y = theme.baseLavaY;
  distantDecor = createDistantDecor(scene, theme);
  ambient = new AmbientParticles(scene, theme.particles, theme);
  sparks = new SparkSystem(scene);
  arena = { radius, centers, themeId: theme.id, bots: botTotal, total, roster: roster || null };
  if (roster) arena.centers = centers;

  // reset dynamic collections
  entities = []; bots = []; projectiles = []; effects = []; cages = []; bombardCharges = [];
  chestState = null; chestObject = null; eventState = null; activeEvent = null;
  winner = null;

  // spawn entities
  const styleDeck = shuffle(BOT_STYLE_DECK);
  if (attract) {
    const names = shuffle(BOT_NAMES);
    for (let i = 0; i < total; i++) {
      const c = centers[i];
      const pal = BOT_PALETTES[i % BOT_PALETTES.length];
      const e = createEntity({
        name: names[i % names.length], isPlayer: false, palette: pal,
        x: c.wx, z: c.wz, yaw: Math.atan2(c.wx, c.wz), cx: c.cx, cz: c.cz, idx: i, attract: true,
        styleId: styleDeck[i % styleDeck.length]
      });
      e.root.position.set(c.wx, TOP_Y, c.wz);
    }
    player = null;
  } else if (roster) {
    for (let i = 0; i < total; i++) {
      const c = centers[i];
      const r = roster[i];
      const yaw = Math.atan2(c.wx, c.wz);
      const common = {
        name: r.name, palette: r.palette, x: c.wx, z: c.wz, yaw, cx: c.cx, cz: c.cz,
        idx: i, attract: false, styleId: r.styleId, netId: r.netId, peerId: r.peerId || null
      };
      if (r.kind === 'local') {
        player = createEntity(Object.assign({}, common, { isPlayer: true }));
      } else if (r.visual) {
        createEntity(Object.assign({}, common, { isPlayer: false, remoteVisual: true }));
      } else if (r.kind === 'human') {
        createEntity(Object.assign({}, common, { isPlayer: false, human: true }));
      } else {
        createEntity(Object.assign({}, common, { isPlayer: false }));
      }
    }
  } else {
    player = null;
    const names = shuffle(BOT_NAMES);
    for (let i = 0; i < total; i++) {
      const c = centers[i];
      const yaw = Math.atan2(c.wx, c.wz);
      if (i === 0) {
        player = createEntity({
          name: save.name || 'You', isPlayer: true, palette: PLAYER_PALETTE,
          x: c.wx, z: c.wz, yaw, cx: c.cx, cz: c.cz, idx: 0, attract: false, netId: 1
        });
      } else {
        createEntity({
          name: names[(i - 1) % names.length], isPlayer: false, palette: BOT_PALETTES[(i - 1) % BOT_PALETTES.length],
          x: c.wx, z: c.wz, yaw, cx: c.cx, cz: c.cz, idx: i, attract: false,
          styleId: styleDeck[(i - 1) % styleDeck.length]
        });
      }
    }
  }
  playerDead = false;
}

/* --------------------------------- cages --------------------------------- */
function createGlassCage(cx, cz) {
  const g = new THREE.Group();
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xa9ecff, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.24,
    emissive: 0x2d7fae, emissiveIntensity: 0.45, depthWrite: false, side: THREE.DoubleSide
  });
  const edgeMat = new THREE.MeshStandardMaterial({
    color: 0xe4fbff, roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.7,
    emissive: 0x6fd8ff, emissiveIntensity: 0.8, depthWrite: false
  });
  const W = 3.12, H = 4.6, T = 0.085, y0 = TOP_Y + H / 2;
  const add = (w, h, d, x, y, z, mat) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    g.add(m);
  };
  g.position.set(cx, 0, cz);
  // four glass walls, floor and roof (floor hides pillar texture for a clean glass look)
  add(W, H, T, 0, y0, -W / 2 + T / 2, glassMat);
  add(W, H, T, 0, y0, W / 2 - T / 2, glassMat);
  add(T, H, W, -W / 2 + T / 2, y0, 0, glassMat);
  add(T, H, W, W / 2 - T / 2, y0, 0, glassMat);
  add(W, T, W, 0, TOP_Y + T / 2, 0, glassMat);
  add(W, T, W, 0, TOP_Y + H, 0, glassMat);
  // bright corner posts
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    add(0.08, H, 0.08, sx * (W / 2 - 0.04), y0, sz * (W / 2 - 0.04), edgeMat);
  }
  for (const y of [TOP_Y + 0.06, TOP_Y + H - 0.06]) {
    add(W, 0.075, 0.075, 0, y, -W / 2 + 0.04, edgeMat);
    add(W, 0.075, 0.075, 0, y, W / 2 - 0.04, edgeMat);
    add(0.075, 0.075, W, -W / 2 + 0.04, y, 0, edgeMat);
    add(0.075, 0.075, W, W / 2 - 0.04, y, 0, edgeMat);
  }
  g.renderOrder = 4;
  g.userData.glassMat = glassMat;
  g.userData.edgeMat = edgeMat;
  scene.add(g);
  cages.push(g);
  return g;
}
function shatterCages() {
  for (const g of cages) {
    const x = g.position.x, z = g.position.z;
    const wp = new THREE.Vector3(x, TOP_Y + 1.6, z);
    if (g.parent) g.parent.remove(g);
    if (Math.abs(wp.x - (player ? player.x : 0)) < 4 && Math.abs(wp.z - (player ? player.z : 0)) < 4) {
      sparks.burst(new THREE.Vector3(wp.x, TOP_Y + 1.8, wp.z), 42, ['#c8f6ff', '#ffffff', '#6fdcff', '#a6d8ff'], 5.5, { gravity: 12, life: 0.85, radius: 0.9, up: 2.2 });
    }
  }
  cages = [];
}

/* ------------------------------- supply chest ---------------------------- */
const CHEST_CENTER = { x: 0.5, z: 0.5 };
function spawnChestVisual(cx, cz) {
  if (chestObject) {
    if (chestObject.group.parent) chestObject.group.parent.remove(chestObject.group);
    if (chestObject.beam.parent) chestObject.beam.parent.remove(chestObject.beam);
    if (chestObject.light.parent) chestObject.light.parent.remove(chestObject.light);
    chestObject.beam.geometry.dispose();
    chestObject.beamMat.dispose();
  }
  const x = cx === undefined ? CHEST_CENTER.x : cx;
  const z = cz === undefined ? CHEST_CENTER.z : cz;
  const g = createChestMesh();
  g.position.set(x, TOP_Y + 0.02, z);
  g.scale.setScalar(1.02);
  scene.add(g);
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xffd35c, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.95, 18, 18, 1, true), beamMat);
  beam.position.set(x, TOP_Y + 9, z);
  scene.add(beam);
  const light = new THREE.PointLight(0xffc24a, 3.2, 16, 2);
  light.position.set(x, TOP_Y + 1.7, z);
  scene.add(light);
  chestObject = { group: g, lid: g.userData.lid, beam, light, beamMat };
  return chestObject;
}
function spawnChest() {
  if (chestState) removeChest(false);
  const cells = [];
  const fy = TOP_Y - 1;
  for (let x = -1; x <= 1; x++) {
    for (let z = -1; z <= 1; z++) {
      if (!world.has(x, fy, z)) {
        const rec = world.addBlock(x, fy, z, 'gold', { kind: 'chestPlatform', source: 'event', expiresAt: worldTime + 60 });
        if (rec) cells.push({ x, y: fy, z });
      }
    }
  }
  spawnChestVisual(CHEST_CENTER.x, CHEST_CENTER.z);
  chestState = { x: CHEST_CENTER.x, z: CHEST_CENTER.z, cells, opened: false, claimer: null, born: worldTime };
  sparks.burst(new THREE.Vector3(CHEST_CENTER.x, TOP_Y + 0.6, CHEST_CENTER.z), 36, ['#ffe38a', '#ffd35c', '#ffffff'], 4.5, { gravity: 3, life: 1.1, radius: 1.1, up: 3.2 });
}
function removeChest(withBurst) {
  if (chestObject) {
    if (chestObject.group.parent) chestObject.group.parent.remove(chestObject.group);
    if (chestObject.beam.parent) chestObject.beam.parent.remove(chestObject.beam);
    if (chestObject.light.parent) chestObject.light.parent.remove(chestObject.light);
    chestObject.beam.geometry.dispose();
    chestObject.beamMat.dispose();
  }
  if (chestState && chestState.cells) {
    for (const c of chestState.cells) {
      const rec = world.get(c.x, c.y, c.z);
      if (rec && rec.kind === 'chestPlatform') world.removeBlock(c.x, c.y, c.z);
    }
  }
  if (withBurst) {
    sparks.burst(new THREE.Vector3(CHEST_CENTER.x, TOP_Y + 0.7, CHEST_CENTER.z), 30, ['#ffe38a', '#ffd35c', '#ffffff', '#ff9e3d'], 5, { gravity: 10, life: 0.8, radius: 0.7, up: 2 });
  }
  chestState = null; chestObject = null;
}
/* ==========================================================================
   04 · entities, inventory and HUD rendering
   ========================================================================== */

const PLAYER_PALETTE = {
  shirt: '#2a8691', shirtDark: '#1d5f6c', pants: '#283351', skin: '#f2c49a',
  hair: '#2c1a15', accent: '#ffd35c'
};

let hotbarDirty = true;
let itemDirty = true;
let slotPopUntil = [0, 0, 0, 0, 0, 0];
let lastFullToastAt = 0;
let announceTimer = 0;
let heartsEls = [];
let armorPips = [];
let lastHudStats = { hp: -1, armor: -1, low: null, effSig: '' };

/* --------------------------------- entity -------------------------------- */
function createEntity(opts) {
  const {
    name, isPlayer, palette, x, z, yaw, cx, cz, idx, attract, styleId,
    netId, peerId, human, remoteVisual
  } = opts;
  const model = createHumanoid(palette);
  const root = model.root;
  root.name = 'entity-' + name;
  root.position.set(x, TOP_Y, z);
  root.rotation.y = yaw;
  scene.add(root);

  let nameplate = null;
  if (!isPlayer) {
    nameplate = createNameplate(name, palette.accent || '#ffd35c');
    nameplate.sprite.position.set(0, 2.52, 0);
    root.add(nameplate.sprite);
    nameplate.draw(MAX_HP, MAX_HP, false);
  }

  const e = {
    id: entityIdCounter++, name, isPlayer: !!isPlayer, idx, attract: !!attract,
    netId: netId || 0, peerId: peerId || null, isRemoteHuman: !!human, remoteVisual: !!remoteVisual,
    root, model, nameplate, palette,
    x, y: TOP_Y, z, vx: 0, vy: 0, vz: 0, yaw, pitch: 0,
    wishX: 0, wishZ: 0, jumpQueued: false,
    hp: MAX_HP, maxHp: MAX_HP, armor: 0, alive: true, onGround: true,
    knockTimer: 0, invuln: 0, attackCooldown: 0, hurtFlash: 0, stepPhase: 0, attackAnim: 0,
    hotbar: Array.from({ length: HOTBAR_SLOTS }, () => null), selected: 0,
    effects: { speed: 0, jump: 0, regen: 0, chaos: 0, slow: 0, weak: 0, poison: 0 },
    regenAcc: 0, poisonAcc: 0,
    kills: 0, loot: 0, blocksPlaced: 0,
    spawnX: x, spawnY: TOP_Y, spawnZ: z, spawnYaw: yaw, spawnCx: cx, spawnCz: cz,
    lastAttacker: null, lastAttackerTime: -99, lastCause: null,
    remote: null, hpBarDirty: true, hpBarTimer: 0, poisonSource: null,
    bot: null, cage: null, deadAt: 0
  };

  if (!isPlayer && !human && !remoteVisual) {
    const styleKey = styleId && BOT_STYLES[styleId] ? styleId : 'scrapper';
    e.bot = {
      styleId: styleKey, style: BOT_STYLES[styleKey],
      thinkTimer: rand(0.1, 0.6), target: null, attacker: null, attackerTimer: 0,
      wasKnocked: 0, wakeAt: rand(0.18, 0.8),
      strafeDir: Math.random() < 0.5 ? -1 : 1, strafeTimer: rand(0.8, 1.8),
      goChest: false, chestIgnore: false, chestRolled: false,
      recoverCooldown: 0, panicTimer: 0, panicX: 0, panicZ: 0,
      buildCooldown: 0, dashCooldown: 0, eatCooldown: rand(0.2, 0.9),
      stuckTimer: 0, lastX: x, lastZ: z, jumpCooldown: 0, repositionTimer: 0,
      remoteAt: 0, bombAt: 0, bowAt: 0, stealAt: 0, engaged: false,
      // pathfinding + tactics state
      path: null, pathIdx: 0, pathAt: -9, pathGoal: null, pathGoalId: -1,
      pathReached: false, pathCost: 0, planCooldown: 0, buildFails: 0,
      climbCooldown: 0, towerJump: 0,
      losAt: -9, losTarget: null, losVal: false,
      dodgeAt: 0, dodgeUntil: 0, dodgeX: 0, dodgeZ: 0,
      strikeAt: 0, strikeX: x, strikeZ: z, retreatUntil: 0,
      // human-like perception, aim and pacing state
      known: Object.create(null), seeAt: rand(0, 0.06), ghost: { x, y: TOP_Y, z, vx: 0, vz: 0 },
      visible: false, reactTimer: rand(0.15, 0.55), acquireAt: 0,
      scanYaw: yaw, scanLeft: rand(0.3, 0.9), hopAt: rand(0.9, 2.8),
      patrolAt: rand(0.6, 1.8), patrolX: x, patrolZ: z, patrolY: TOP_Y, patrolDur: 0,
      hunt: null, huntAt: 0,
      weavePhase: rand(0, Math.PI * 2), stride: rand(0.95, 1.05), turnRate: rand(0.86, 1.14)
    };
    bots.push(e);
  }
  entities.push(e);
  return e;
}

/* ------------------------------- inventory ------------------------------- */
function maxStackOf(id) {
  const def = ITEMS[id];
  if (!def) return 1;
  if (def.type === 'sword' || def.type === 'bow') return def.uses || 1;
  return def.stack || 1;
}
function defaultCountFor(id) {
  const def = ITEMS[id];
  if (!def) return 1;
  if (def.type === 'sword' || def.type === 'bow') return def.uses || 1;
  return 1;
}
function countItem(e, id) {
  let n = 0;
  for (const s of e.hotbar) if (s && s.id === id) n += s.count;
  return n;
}
function hasItem(e, id) { return countItem(e, id) > 0; }
function firstEmptySlot(e) { return e.hotbar.findIndex((s) => !s); }
function markPlayerInventoryDirty() { hotbarDirty = true; itemDirty = true; }

function addItem(e, id, count, opts = {}) {
  if (!e || !e.alive) return false;
  const def = ITEMS[id];
  if (!def) return false;

  if (id === 'armor') {
    const pts = Math.max(1, count || 1);
    const gained = Math.min(10 - e.armor, pts);
    if (gained <= 0) return false;
    e.armor += gained;
    if (e.isPlayer) {
      if (opts.countLoot !== false) { e.loot++; runStats.loot++; }
      showLootToast('armor', gained, opts.label || 'Shield points');
      if (!silentLoot) sfx.loot('rare');
    } else if (e.isRemoteHuman && !silentLoot) {
      netRemoteToast(e, 'armor', gained, opts.label || 'Shield points');
    }
    return true;
  }

  let remaining = count === undefined ? defaultCountFor(id) : count;
  const ms = maxStackOf(id);
  let added = 0, firstSlot = -1;
  // top up existing stacks first
  for (let i = 0; i < HOTBAR_SLOTS && remaining > 0; i++) {
    const s = e.hotbar[i];
    if (s && s.id === id && s.count < ms) {
      const put = Math.min(ms - s.count, remaining);
      s.count += put; remaining -= put; added += put;
      if (firstSlot < 0) firstSlot = i;
      if (e.isPlayer) slotPopUntil[i] = performance.now() + 360;
    }
  }
  // then empty slots
  for (let i = 0; i < HOTBAR_SLOTS && remaining > 0; i++) {
    if (!e.hotbar[i]) {
      const put = Math.min(ms, remaining);
      e.hotbar[i] = { id, count: put };
      remaining -= put; added += put;
      if (firstSlot < 0) firstSlot = i;
      if (e.isPlayer) slotPopUntil[i] = performance.now() + 360;
    }
  }
  if (added <= 0) return false;

  if (e.isPlayer) {
    if (opts.countLoot !== false) { e.loot++; runStats.loot++; }
    markPlayerInventoryDirty();
    showLootToast(id, added, opts.label || null);
    const sel = e.hotbar[e.selected];
    const want = sel ? sel.id : null;
    if (vmState.currentId !== want) equipViewItem(want);
    if (!silentLoot) sfx.loot(def.rarity);
  } else if (e.isRemoteHuman && !silentLoot) {
    netRemoteToast(e, id, added, opts.label || null);
  }
  autoSelectIfNeeded(e);
  return true;
}

function autoSelectIfNeeded(e) {
  if (e.hotbar[e.selected]) return;
  const idx = e.hotbar.findIndex(Boolean);
  e.selected = idx >= 0 ? idx : 0;
  if (e.isPlayer) {
    markPlayerInventoryDirty();
    const s = e.hotbar[e.selected];
    const want = s ? s.id : null;
    if (vmState.currentId !== want) equipViewItem(want);
  }
}

function selectSlot(e, idx, opts = {}) {
  if (!e || idx < 0 || idx >= HOTBAR_SLOTS) return;
  const changed = e.selected !== idx;
  e.selected = idx;
  if (e.isPlayer && (changed || opts.force)) {
    markPlayerInventoryDirty();
    const s = e.hotbar[idx];
    const want = s ? s.id : null;
    if (vmState.currentId !== want) equipViewItem(want);
    if (changed) sfx.select();
    if (typeof netClientSelChanged === 'function') netClientSelChanged();
  }
}

function consumeSelected(e, n = 1) {
  const slot = e.hotbar[e.selected];
  if (!slot) return false;
  slot.count -= n;
  const emptied = slot.count <= 0;
  if (emptied) e.hotbar[e.selected] = null;
  if (e.isPlayer) {
    markPlayerInventoryDirty();
    autoSelectIfNeeded(e);
  }
  return true;
}

function consumeItem(e, id, n = 1) {
  for (let i = 0; i < HOTBAR_SLOTS; i++) {
    const s = e.hotbar[i];
    if (s && s.id === id) {
      const take = Math.min(s.count, n);
      s.count -= take;
      if (s.count <= 0) e.hotbar[i] = null;
      if (e.isPlayer) {
        markPlayerInventoryDirty();
        if (!e.hotbar[e.selected]) autoSelectIfNeeded(e);
      }
      return true;
    }
  }
  return false;
}

function removeSlotItem(e, idx) {
  const s = e.hotbar[idx];
  if (!s) return null;
  e.hotbar[idx] = null;
  if (e.isPlayer) {
    markPlayerInventoryDirty();
    autoSelectIfNeeded(e);
  }
  return s;
}

/* ---------------------------------- feed / toast helpers ------------------ */
function nameTag(e) {
  return `<span class="n-player" style="color:${e.isPlayer ? '#ffd35c' : (e.palette && e.palette.accent) || '#f1e8ff'}">${escapeHtml(e.name)}</span>`;
}
function clearFeed() { const f = $('kill-feed'); if (f) f.innerHTML = ''; }
function pushFeed(html, opts = {}) {
  if (typeof netOnFeed === 'function') netOnFeed(html, opts);
  const feed = $('kill-feed');
  if (!feed) return;
  const el = document.createElement('div');
  el.className = 'feed-item' + (opts.isEvent ? ' is-event' : '') + (opts.big ? ' is-big' : '');
  el.innerHTML = (opts.icon ? `<span class="fi-ico">${opts.icon}</span>` : '') + html;
  feed.appendChild(el);
  while (feed.children.length > 5) feed.removeChild(feed.firstChild);
  setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, opts.ttl || 6000);
}

function rarityName(r) {
  return r ? r.charAt(0).toUpperCase() + r.slice(1) : 'Common';
}
function lootLabel(id, count) {
  const def = ITEMS[id];
  if (!def) return '';
  if (def.type === 'block') return `${rarityName(def.rarity)} · building blocks`;
  if (def.type === 'sword') return `${rarityName(def.rarity)} · ${def.damage} damage`;
  if (def.type === 'bow') return `${rarityName(def.rarity)} · ${count} arrows`;
  if (def.type === 'potion') return `${rarityName(def.rarity)} · drink me`;
  if (def.type === 'food') return `${rarityName(def.rarity)} · +${def.heal} health`;
  return `${rarityName(def.rarity)} · ${def.type === 'armor' ? 'shield' : 'gadget'}`;
}
function showLootToast(id, count, label) {
  if (silentLoot) return;
  const toasts = $('loot-toasts');
  if (!toasts) return;
  const def = ITEMS[id];
  if (!def) return;
  const el = document.createElement('div');
  el.className = `loot-toast rarity-${def.rarity}`;
  const title = def.name + (count > 1 ? ` ×${count}` : '');
  el.innerHTML =
    `<span class="toast-ico">${ICONS[id] || ICONS.star}</span>` +
    `<span class="toast-copy"><strong>${escapeHtml(title)}</strong><span>${escapeHtml(label || lootLabel(id, count))}</span></span>`;
  toasts.appendChild(el);
  while (toasts.children.length > 4) toasts.removeChild(toasts.firstChild);
  setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 3300);
}
function showFullToast(id, count) {
  const now = performance.now();
  if (now - lastFullToastAt < 900) return;
  lastFullToastAt = now;
  showLootToast(id, count || 1, 'Hotbar full — that loot slipped away');
}

/* --------------------------------- loot rolls ----------------------------- */
function rollLootForEntity(e) {
  // small chance for armor points to be welded on directly
  if (e.armor < 10 && Math.random() < 0.115) {
    const ok = addItem(e, 'armor', Math.random() < 0.3 ? 2 : 1);
    return { added: ok, rarity: 'rare', id: 'armor' };
  }
  const entry = rollLootTable();
  let id = entry.id;
  // Block drops keep topping up whichever block type you already carry, so you
  // never end up juggling three half-stacks of stone/plank/ice.
  if (ITEMS[id].type === 'block') {
    const held = e.hotbar.find((s) => s && ITEMS[s.id] && ITEMS[s.id].type === 'block');
    if (held) id = held.id;
  }
  const def = ITEMS[id];
  let count;
  if (entry.count !== undefined) count = entry.count;
  else if (def.type === 'sword' || def.type === 'bow') count = def.uses;
  else count = 1;
  let ok = addItem(e, id, count);
  if (!ok && e.bot && botMakeRoomFor(e, id)) ok = addItem(e, id, count);
  if (!ok && e.isPlayer) showFullToast(id, count);
  else if (!ok && e.isRemoteHuman) netRemoteFull(e, id, count);
  return { added: ok, rarity: def.rarity, id };
}
function giveStartingLoot(e) {
  // one item only at spawn — everything else arrives one drop at a time
  addItem(e, choice(['stone', 'plank', 'ice']), 16);
}
function spawnLootSparkle(e) {
  if (typeof netOnLootSparkle === 'function') netOnLootSparkle(e);
  const cols = theme.id === 'frost' ? ['#d9f7ff', '#7fe6ff', '#ffffff', '#ffd35c'] : theme.id === 'cosmic' ? ['#ffd35c', '#b48cff', '#7fe8ff', '#ffffff'] : ['#ffe394', '#ffd35c', '#ffab45', '#fff5cc'];
  sparks.burst(new THREE.Vector3(e.x, e.y + 1.1, e.z), 7, cols, 2.2, { gravity: 2.5, life: 0.65, radius: 0.5, up: 1.3 });
}

/* ---------------------------------- HUD ---------------------------------- */
function initHudSkeleton() {
  const hearts = $('hearts');
  let html = '';
  for (let i = 0; i < 10; i++) {
    html += `<span class="heart"><span class="heart-bg">${ICONS.heart}</span><span class="heart-fill" style="width:100%">${ICONS.heart}</span></span>`;
  }
  hearts.innerHTML = html;
  heartsEls = Array.from(hearts.querySelectorAll('.heart-fill'));

  const armor = $('armor-row');
  let ah = `<span class="armor-shield" aria-hidden="true">${ICONS.armor}</span>`;
  for (let i = 0; i < 10; i++) ah += `<span class="armor-pip" data-pip="${i}"></span>`;
  ah += `<span class="armor-text" id="armor-text">NO ARMOR</span>`;
  armor.innerHTML = ah;
  armorPips = Array.from(armor.querySelectorAll('.armor-pip'));

  hotbarDirty = true; itemDirty = true;
  lastHudStats = { hp: -1, armor: -1, low: null, effSig: '' };
}

function renderHotbar() {
  const bar = $('hotbar');
  if (!bar || !player) return;
  const now = performance.now();
  let html = '';
  for (let i = 0; i < HOTBAR_SLOTS; i++) {
    const s = player.hotbar[i];
    const sel = player.selected === i;
    if (!s) {
      html += `<button type="button" class="hotbar-slot is-empty${sel ? ' is-selected' : ''}" data-slot="${i}" title="Empty slot"><span class="hotbar-key">${i + 1}</span><span class="hotbar-empty-dot"></span></button>`;
      continue;
    }
    const def = ITEMS[s.id];
    if (!def) continue;
    const pop = slotPopUntil[i] > now;
    const hasDur = def.type === 'sword' || def.type === 'bow';
    const durPct = hasDur ? clamp((s.count / (def.uses || 1)) * 100, 0, 100) : 0;
    html += `<button type="button" class="hotbar-slot rarity-${def.rarity}${sel ? ' is-selected' : ''}${pop ? ' is-pop' : ''}${hasDur ? ' has-dur' : ''}" data-slot="${i}" title="${escapeHtml(def.name)}" style="color:${def.color ? `rgb(${def.color})` : '#fff'}">` +
      `<span class="hotbar-key">${i + 1}</span>` +
      `<span class="slot-icon">${ICONS[s.id] || ''}</span>` +
      (hasDur ? `<span class="hotbar-dur"><i style="width:${durPct.toFixed(0)}%"></i></span>` : '') +
      `<span class="hotbar-count">${s.count}</span>` +
      `</button>`;
  }
  bar.innerHTML = html;
  hotbarDirty = false;
  updateItemInfo();
}

function updateItemInfo() {
  if (!player) return;
  const nameEl = $('item-info-name');
  const rarEl = $('item-info-rarity');
  const descEl = $('item-info-desc');
  const s = player.hotbar[player.selected];
  if (!s) {
    nameEl.textContent = 'Empty Slot';
    rarEl.className = 'rarity-pill common';
    rarEl.textContent = 'Empty';
    descEl.textContent = 'Grab loot drops every 3 seconds — something always lands in your hotbar.';
  } else {
    const def = ITEMS[s.id];
    nameEl.textContent = def.name + (s.count > 1 ? ` ×${s.count}` : '');
    rarEl.className = `rarity-pill ${def.rarity}`;
    rarEl.textContent = rarityName(def.rarity);
    let extra = '';
    if (def.type === 'sword') extra = ` Uses left: ${s.count}.`;
    else if (def.type === 'bow') extra = ` Arrows left: ${s.count}.`;
    else if (def.type === 'totem') extra = ` You carry ${countItem(player, 'totem')} totem${countItem(player, 'totem') > 1 ? 's' : ''}.`;
    else if (def.type === 'remote') extra = ` You carry ${s.count}. Throw it, then left-click again to boom.`;
    descEl.textContent = def.desc + extra;
  }
  itemDirty = false;
}

function fmtEffectTime(t) { return t >= 1 ? `${Math.ceil(t)}s` : ''; }
function updateVitalsHud() {
  if (!player) return;
  const hp = Math.max(0, player.hp);
  if (lastHudStats.hp !== hp) {
    for (let i = 0; i < heartsEls.length; i++) {
      const f = clamp((hp - i * 2) / 2, 0, 1);
      heartsEls[i].style.width = (f * 100).toFixed(1) + '%';
    }
    $('hp-text').textContent = `${Math.ceil(hp)} / ${player.maxHp}`;
    const low = hp <= 6 && player.alive;
    const hearts = $('hearts');
    if (lastHudStats.low !== low) {
      hearts.classList.toggle('is-low', low);
      $('low-hp-vignette').classList.toggle('is-active', low && (matchState === 'playing' || matchState === 'countdown') && player.alive);
      lastHudStats.low = low;
    }
    lastHudStats.hp = hp;
  }
  if (lastHudStats.armor !== player.armor) {
    const row = $('armor-row');
    row.classList.toggle('is-empty', player.armor <= 0);
    for (let i = 0; i < armorPips.length; i++) armorPips[i].classList.toggle('is-on', i < player.armor);
    const txt = $('armor-text');
    if (txt) txt.textContent = player.armor > 0 ? `IRON ARMOR ${player.armor} / 10` : 'NO ARMOR';
    lastHudStats.armor = player.armor;
  }
  const ef = player.effects;
  const active = [];
  if (ef.speed > 0.05) active.push(['e-speed', 'speed', `SPEED ${fmtEffectTime(ef.speed)}`]);
  if (ef.jump > 0.05) active.push(['e-jump', 'jump', `JUMP ${fmtEffectTime(ef.jump)}`]);
  if (ef.regen > 0.05) active.push(['e-regen', 'regen', `REGEN ${fmtEffectTime(ef.regen)}`]);
  if (ef.chaos > 0.05) active.push(['e-chaos', 'chaos', `CHAOS ${fmtEffectTime(ef.chaos)}`]);
  if (ef.slow > 0.05) active.push(['e-bad', 'slowness', `SLOWED ${fmtEffectTime(ef.slow)}`]);
  if (ef.weak > 0.05) active.push(['e-bad', 'skull', `WEAKENED ${fmtEffectTime(ef.weak)}`]);
  if (ef.poison > 0.05) active.push(['e-bad', 'poison', `POISON ${fmtEffectTime(ef.poison)}`]);
  const sig = active.map((a) => a[2]).join('|');
  if (sig !== lastHudStats.effSig) {
    lastHudStats.effSig = sig;
    const wrap = $('effects');
    wrap.innerHTML = active.map((a) => `<span class="effect-chip ${a[0]}">${ICONS[a[1]] || ''}<span>${a[2]}</span></span>`).join('');
  }
}

function announce(title, sub, duration = 1900, scope) {
  if (typeof netOnAnnounce === 'function') netOnAnnounce(title, sub, duration, scope);
  const el = $('announce');
  if (!el) return;
  clearTimeout(announceTimer);
  el.innerHTML = `${escapeHtml(title)}${sub ? `<small>${escapeHtml(sub)}</small>` : ''}`;
  el.classList.remove('is-hidden');
  // restart CSS animation
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
  announceTimer = setTimeout(() => { el.classList.add('is-hidden'); }, duration - 60);
}

function restartCssAnim(el, className) {
  el.classList.remove(className);
  void el.offsetWidth;
  if (className) el.classList.add(className);
}

/* transient crosshair states */
let crosshairTransientUntil = 0;
let crosshairTransientClass = 'is-hit';
function flashCrosshair(cls, ms = 180) {
  const ch = $('crosshair');
  if (!ch) return;
  ch.classList.remove('is-hit', 'is-kill', 'is-build', 'is-break');
  ch.classList.add(cls);
  crosshairTransientClass = cls;
  crosshairTransientUntil = performance.now() + ms;
}
/* ==========================================================================
   05 · using items, projectiles, explosions, damage and death
   ========================================================================== */

const _eye = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _tmpV = new THREE.Vector3();

function entityEye(e, out) {
  out = out || new THREE.Vector3();
  return out.set(e.x, e.y + ((e.isPlayer || e.isRemoteHuman) ? EYE_HEIGHT : 1.52), e.z);
}
function getLookDir(e, out) {
  out = out || new THREE.Vector3();
  let yaw = e.yaw, pitch = e.pitch;
  if (e.isPlayer) { yaw = camYaw; pitch = camPitch; }
  const cp = Math.cos(pitch);
  return out.set(-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp);
}
function botDamageMult(e) {
  return e && (e.isPlayer || e.isRemoteHuman) ? 1 : DIFFICULTY[save.difficulty].dmg;
}

/* ------------------------------- ray casting ----------------------------- */
// tiny positive bias keeps rays fired exactly along a grid line (e.g. straight +Z
// from the centre of a pillar) inside the cell the player is looking into
function cellFloor(v) { return Math.floor(v + 1e-6); }
function raycastBlocks(origin, dir, maxDist) {
  const len = Math.hypot(dir.x, dir.y, dir.z) || 1;
  const dx = dir.x / len, dy = dir.y / len, dz = dir.z / len;
  const step = 0.04;
  let px = origin.x, py = origin.y, pz = origin.z;
  for (let t = 0.04; t <= maxDist; t += step) {
    const x = origin.x + dx * t, y = origin.y + dy * t, z = origin.z + dz * t;
    const cx = cellFloor(x), cy = Math.floor(y), cz = cellFloor(z);
    if (world.has(cx, cy, cz)) {
      const pcx = cellFloor(px), pcy = Math.floor(py), pcz = cellFloor(pz);
      let nx = 0, ny = 0, nz = 0;
      const ax = pcx !== cx, ay = pcy !== cy, az = pcz !== cz;
      if (ax && ay && az) {
        if (Math.abs(dx) >= Math.abs(dy) && Math.abs(dx) >= Math.abs(dz)) { nx = pcx < cx ? -1 : 1; }
        else if (Math.abs(dy) >= Math.abs(dz)) { ny = pcy < cy ? -1 : 1; }
        else { nz = pcz < cz ? -1 : 1; }
      } else {
        if (ax) nx = pcx < cx ? -1 : 1;
        if (ay) ny = pcy < cy ? -1 : 1;
        if (az) nz = pcz < cz ? -1 : 1;
      }
      if (!nx && !ny && !nz) {
        if (Math.abs(dx) >= Math.abs(dy) && Math.abs(dx) >= Math.abs(dz)) nx = dx > 0 ? -1 : 1;
        else if (Math.abs(dy) >= Math.abs(dz)) ny = dy > 0 ? -1 : 1;
        else nz = dz > 0 ? -1 : 1;
      }
      return { x: cx, y: cy, z: cz, nx, ny, nz, dist: t, rec: world.get(cx, cy, cz) };
    }
    px = x; py = y; pz = z;
  }
  return null;
}

function blockIntersectsEntity(x, y, z, ignoreEntity) {
  const bx0 = x, bx1 = x + 1, by0 = y, by1 = y + 1, bz0 = z, bz1 = z + 1;
  for (const e of entities) {
    if (!e.alive || e === ignoreEntity || e.attract) continue;
    if (e.x + PLAYER_RADIUS > bx0 && e.x - PLAYER_RADIUS < bx1 &&
        e.z + PLAYER_RADIUS > bz0 && e.z - PLAYER_RADIUS < bz1 &&
        e.y + 1.78 > by0 && e.y + 0.02 < by1) return e;
  }
  return null;
}

/* "Bridge assist": looking down past the edge of the floor you're standing on
   extends that floor one cell at the same level (aim at the gap, click, walk on). */
function findBridgeAssist(e, eye, dir) {
  if (!e || !e.onGround) return null;
  if (dir.y > -0.4) return null;
  const fy = Math.floor(e.y - 0.02);
  const planeY = fy + 1;
  const tPlane = (planeY - eye.y) / dir.y;
  if (!(tPlane > 0.2)) return null;
  const hl = Math.hypot(dir.x, dir.z);
  if (hl < 0.06) return null;
  const ux = dir.x / hl, uz = dir.z / hl;
  const distPlane = tPlane * hl;
  if (distPlane > REACH - 0.3) return null;
  // a solid block in the way of the crosshair blocks the assist
  if (raycastBlocks(eye, dir, Math.min(tPlane + 0.04, REACH))) return null;
  const ownX = cellFloor(e.x), ownZ = cellFloor(e.z);
  const maxS = Math.min(REACH - 0.4, distPlane + 0.9);
  const steps = Math.max(1, Math.ceil(maxS / 0.2));
  let lastKey = '';
  for (let i = 1; i <= steps; i++) {
    const s = (i / steps) * maxS;
    const cx = cellFloor(e.x + ux * s), cz = cellFloor(e.z + uz * s);
    const key = cx + ',' + cz;
    if (key === lastKey) continue;
    lastKey = key;
    if (cx === ownX && cz === ownZ) continue;
    if (cx < -46 || cx > 46 || cz < -46 || cz > 46 || fy < 0 || fy > TOP_Y + 26) continue;
    if (world.has(cx, fy, cz)) continue;
    const support = world.has(cx + 1, fy, cz) || world.has(cx - 1, fy, cz) ||
                    world.has(cx, fy, cz + 1) || world.has(cx, fy, cz - 1);
    if (!support) continue;
    const ddx = cx + 0.5 - eye.x, ddy = fy + 0.5 - eye.y, ddz = cz + 0.5 - eye.z;
    if (Math.hypot(ddx, ddy, ddz) > REACH) continue;
    if (blockIntersectsEntity(cx, fy, cz, e)) continue;
    return { x: cx, y: fy, z: cz };
  }
  return null;
}

function canPlaceBlockAt(x, y, z, ignoreEntity) {
  if (x < -46 || x > 46 || z < -46 || z > 46 || y < 0 || y > TOP_Y + 26) return false;
  if (world.has(x, y, z)) return false;
  if (blockIntersectsEntity(x, y, z, ignoreEntity)) return false;
  return true;
}

function placeWorldBlock(e, x, y, z, type, opts = {}) {
  if (!canPlaceBlockAt(x, y, z, opts.ignoreEntity || e)) return null;
  const rec = world.addBlock(x, y, z, type, { source: e, kind: opts.kind || 'placed', expiresAt: opts.expiresAt || 0 });
  if (!rec) return null;
  e.blocksPlaced = (e.blocksPlaced || 0) + 1;
  if (e.isPlayer) runStats.blocksPlaced = e.blocksPlaced;
  return rec;
}

/* ------------------------------- item usage ------------------------------ */
function applyPotionEffect(e, kind, duration) {
  if (kind === 'speed') { e.effects.speed = Math.max(e.effects.speed, duration); return '+Speed'; }
  if (kind === 'jump') { e.effects.jump = Math.max(e.effects.jump, duration); return '+Jump'; }
  if (kind === 'regen') { e.effects.regen = Math.max(e.effects.regen, duration); return '+Regen'; }
  if (kind === 'armor') { e.armor = Math.min(10, e.armor + 3); return '+Armor'; }
  return '';
}
function applyChaosPotion(e) {
  const buffs = shuffle(['speed', 'jump', 'regen', 'armor']).slice(0, 2);
  const debuff = choice(['slow', 'weak', 'poison']);
  const labels = [];
  for (const b of buffs) {
    const lbl = applyPotionEffect(e, b, b === 'speed' || b === 'jump' ? 10 : 8);
    if (lbl) labels.push(lbl);
  }
  if (debuff === 'slow') { e.effects.slow = Math.max(e.effects.slow, 6); labels.push('-Slow'); }
  else if (debuff === 'weak') { e.effects.weak = Math.max(e.effects.weak, 8); labels.push('-Weak'); }
  else { e.effects.poison = Math.max(e.effects.poison, 6); e.poisonSource = null; labels.push('-Poison'); }
  e.effects.chaos = Math.max(e.effects.chaos, 9);
  if (e.isPlayer) {
    pushFeed(`Chaos Potion: <b>${labels.join(' ')}</b>`, { icon: ICONS.chaos, isEvent: true });
  }
}

function useSelectedItem(e, opts = {}) {
  if (!e || !e.alive) return false;
  const slot = e.hotbar[e.selected];
  if (!slot) return false;
  const def = ITEMS[slot.id];
  if (!def) return false;
  if (def.type === 'totem') {
    if (e.isPlayer && !opts.silent) sfx.select();
    return false;
  }
  // A primed Moonstone Charge takes priority: click again to detonate.
  if (def.type === 'remote' && e.remote && !e.remote.dead) {
    if (e.isPlayer || e.isRemoteHuman) { detonateRemoteProjectile(e.remote, e); return true; }
    return false;
  }
  if (e.attackCooldown > 0) return false;

  const eye = entityEye(e, _eye.clone());
  const dir = getLookDir(e, _dir.clone());
  const id = slot.id;

  if (def.type === 'block') {
    const hit = raycastBlocks(eye, dir, REACH);
    let tx, ty, tz, rec = null;
    if (hit) {
      tx = hit.x + hit.nx; ty = hit.y + hit.ny; tz = hit.z + hit.nz;
      rec = placeWorldBlock(e, tx, ty, tz, def.blockType, { ignoreEntity: null });
    }
    if (!rec) {
      const a = findBridgeAssist(e, eye, dir);
      if (!a) return false;
      tx = a.x; ty = a.y; tz = a.z;
      rec = placeWorldBlock(e, tx, ty, tz, def.blockType, { kind: 'placed', ignoreEntity: null });
      if (!rec) return false;
    }
    consumeSelected(e, 1);
    e.attackCooldown = 0.16;
    e.attackAnim = 1;
    e.model.swing = 1;
    if (e.isPlayer) {
      sfx.place();
      flashCrosshair('is-build', 140);
      spawnBlockSparks(tx, ty, tz, def.blockType, 6);
    } else if (e.isRemoteHuman) {
      sfx.place();
    }
    return true;
  }

  if (def.type === 'sword') {
    e.attackCooldown = def.cooldown * (e.isPlayer ? 1 : 0.95);
    e.attackAnim = 1;
    e.model.swing = 1;
    sfx.swing();
    let best = null, bestScore = -Infinity;
    for (const t of entities) {
      if (!t.alive || t === e || t.attract) continue;
      const dx = t.x - eye.x, dy = (t.y + 1.0) - eye.y, dz = t.z - eye.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > 3.75) continue;
      const dot = (dx * dir.x + dy * dir.y + dz * dir.z) / (dist || 1);
      const need = dist < 1.8 ? 0.1 : 0.48;
      if (dot < need) continue;
      const score = dot * 2 - dist * 0.2;
      if (score > bestScore) { bestScore = score; best = t; }
    }
    if (!best) return true;
    const dmg = def.damage * botDamageMult(e);
    const hitPos = new THREE.Vector3(best.x, best.y + 1.05, best.z);
    sparks.burst(hitPos, 10, ['#fff3c4', '#ffd35c', '#ffffff'], 3.4, { gravity: 12, life: 0.45, radius: 0.35 });
    if (e.isPlayer) sfx.hit();
    damageEntity(best, dmg, e, { knockback: def.knockback, cause: 'sword' });
    if (e.isPlayer) flashCrosshair(best.hp <= 0 ? 'is-kill' : 'is-hit', 230);
    consumeSelected(e, 1);
    return true;
  }

  if (def.type === 'bow') {
    e.attackCooldown = def.cooldown;
    e.attackAnim = 1;
    e.model.swing = 1;
    sfx.bow();
    spawnArrow(e, dir, { damage: def.damage });
    consumeSelected(e, 1);
    if (e.isPlayer) { vmState.kick = Math.min(1, vmState.kick + 0.5); cameraShake = Math.max(cameraShake, 0.06); }
    return true;
  }

  if (def.type === 'food') {
    if (e.hp >= e.maxHp - 0.01) {
      if (e.isPlayer) sfx.select();
      return false;
    }
    const healed = Math.min(def.heal, e.maxHp - e.hp);
    e.hp += healed;
    e.hpBarDirty = true;
    e.attackCooldown = 0.5;
    e.attackAnim = 1;
    if (e.isPlayer || e.isRemoteHuman) sfx.eat();
    sparks.burst(new THREE.Vector3(e.x, e.y + 1.2, e.z), 8, ['#8cffab', '#ff8d91', '#ffe59a'], 1.8, { gravity: -2.5, life: 0.7, radius: 0.35, up: 0.8 });
    consumeSelected(e, 1);
    return true;
  }

  if (def.type === 'potion') {
    e.attackCooldown = 0.75;
    e.attackAnim = 1;
    if (e.isPlayer || e.isRemoteHuman) sfx.drink();
    if (def.potion === 'chaos') applyChaosPotion(e);
    else applyPotionEffect(e, def.potion, def.duration || 8);
    sparks.burst(new THREE.Vector3(e.x, e.y + 1.25, e.z), 10,
      def.potion === 'speed' ? ['#63e6ff', '#c8f7ff'] : def.potion === 'jump' ? ['#7dffa8', '#e6ffe9'] : ['#ff7ad1', '#ffd35c', '#8cecff'],
      2, { gravity: -2.2, life: 0.75, radius: 0.35, up: 0.5 });
    consumeSelected(e, 1);
    return true;
  }

  if (def.type === 'updraft') {
    e.attackCooldown = 0.8;
    e.vy = Math.max(e.vy + 2.6, 13.6 * (theme.id === 'cosmic' ? 0.92 : 1));
    e.onGround = false;
    e.jumpQueued = false;
    e.attackAnim = 1;
    e.model.swing = 1;
    spawnRingEffect(e.x, e.y + 0.15, e.z, 0x8cecff, 2.6, 0.45);
    sparks.burst(new THREE.Vector3(e.x, e.y + 0.3, e.z), 22, ['#bff6ff', '#7be4ff', '#ffffff'], 3.2, { gravity: -3.5, life: 0.85, radius: 0.55, up: 3.4 });
    sfx.updraft();
    consumeSelected(e, 1);
    return true;
  }

  if (def.type === 'snowdash') {
    e.attackCooldown = 0.9;
    e.attackAnim = 1;
    let fx = dir.x, fz = dir.z;
    const fl = Math.hypot(fx, fz);
    if (fl < 0.05) { fx = -Math.sin(e.yaw); fz = -Math.cos(e.yaw); }
    else { fx /= fl; fz /= fl; }
    e.vx = fx * 17.5;
    e.vz = fz * 17.5;
    e.vy = Math.max(e.vy, 2.7);
    e.onGround = false;
    e.knockTimer = 0.26;
    e.model.swing = 1;
    const originP = new THREE.Vector3(e.x, e.y + 0.9, e.z);
    sparks.burst(originP, 28, theme.id === 'frost' ? ['#e8fcff', '#8fe8ff', '#ffffff'] : ['#d5f6ff', '#7ee7ff', '#ffffff', '#b3e8ff'], 4.5, { gravity: 4, life: 0.5, radius: 0.4, up: 0.6 });
    spawnRingEffect(e.x, e.y + 0.9, e.z, 0x9feeff, 1.8, 0.3);
    sfx.dash();
    if (e.isPlayer) { cameraShake = Math.max(cameraShake, 0.18); vmState.kick = 1; }
    // ram anything in front
    for (const t of entities) {
      if (!t.alive || t === e || t.attract) continue;
      const dx = t.x - e.x, dz = t.z - e.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 2.8 || Math.abs(t.y - e.y) > 2.0) continue;
      const dot = (dx * fx + dz * fz) / (dist || 1);
      if (dot < 0.35) continue;
      sparks.burst(new THREE.Vector3(t.x, t.y + 1, t.z), 10, ['#e8fcff', '#7ee7ff', '#ffffff'], 3.6, { gravity: 8, life: 0.5, radius: 0.3 });
      damageEntity(t, 4 * botDamageMult(e), e, { knockback: 9.4, knockUp: 4.6, cause: 'snowdash', dirX: fx, dirZ: fz });
      if (e.isPlayer) flashCrosshair(t.hp <= 0 ? 'is-kill' : 'is-hit', 230);
    }
    consumeSelected(e, 1);
    return true;
  }

  if (def.type === 'floor') {
    e.attackCooldown = 0.75;
    e.attackAnim = 1;
    e.model.swing = 1;
    const fy = Math.floor(e.y - 0.55);
    const fx = Math.floor(e.x), fz = Math.floor(e.z);
    let placed = 0;
    for (let x = fx - 1; x <= fx + 1; x++) {
      for (let z = fz - 1; z <= fz + 1; z++) {
        if (!canPlaceBlockAt(x, fy, z, e)) continue;
        const rec = placeWorldBlock(e, x, fy, z, 'gold', { kind: 'floor', expiresAt: worldTime + 16, ignoreEntity: e });
        if (rec) placed++;
      }
    }
    let span = 1.4;
    if (placed === 0) {
      // standing on solid ground (e.g. the middle of your own 3x3 tower top):
      // grow a 5x5 skirt around what is already underfoot instead
      for (let x = fx - 2; x <= fx + 2; x++) {
        for (let z = fz - 2; z <= fz + 2; z++) {
          if (Math.max(Math.abs(x - fx), Math.abs(z - fz)) !== 2) continue;
          if (!canPlaceBlockAt(x, fy, z, e)) continue;
          const rec = placeWorldBlock(e, x, fy, z, 'gold', { kind: 'floor', expiresAt: worldTime + 16, ignoreEntity: e });
          if (rec) placed++;
        }
      }
      span = 2.4;
    }
    if (placed === 0) { e.attackCooldown = 0.25; return false; }
    sfx.floor();
    for (let i = 0; i < 18; i++) {
      const x = fx + rand(-span, span), z = fz + rand(-span, span);
      sparks.burst(new THREE.Vector3(x, fy + 1.05, z), 1, ['#ffe58a', '#ffd35c', '#fff8d6'], 1.5, { gravity: 5, life: 0.6, radius: 0.1, up: 1.5 });
    }
    consumeSelected(e, 1);
    return true;
  }

  if (def.type === 'steal') {
    e.attackCooldown = 0.62;
    e.attackAnim = 1;
    e.model.swing = 1;
    spawnStealBall(e, dir, {});
    sfx.bow();
    consumeSelected(e, 1);
    return true;
  }

  if (def.type === 'bomb') {
    e.attackCooldown = 0.6;
    e.attackAnim = 1;
    e.model.swing = 1;
    spawnBomb(e, { dir });
    sfx.bow();
    consumeSelected(e, 1);
    return true;
  }

  if (def.type === 'remote') {
    e.attackCooldown = 0.55;
    e.attackAnim = 1;
    e.model.swing = 1;
    spawnRemote(e, { dir, isPlayer: e.isPlayer });
    sfx.bow();
    if (e.isPlayer) { pushFeed(`Moonstone Charge armed — <b>click again to detonate!</b>`, { icon: ICONS.remote_charge, isEvent: true, ttl: 3600 }); }
    consumeSelected(e, 1);
    return true;
  }
  return false;
}

function spawnBlockSparks(x, y, z, type, count) {
  const palette = {
    stone: ['#ddd6e4', '#a9a0b3', '#ffffff'], pillar: ['#b6a7d6', '#8573ad', '#ffffff'],
    plank: ['#efba7d', '#c98d53', '#ffe0b5'], ice: ['#dff9ff', '#90d9f6', '#ffffff'],
    gold: ['#ffd35c', '#ffec9e', '#fff8d6']
  }[type] || ['#ffffff'];
  sparks.burst(new THREE.Vector3(x + 0.5, y + 0.55, z + 0.5), count, palette, 2.4, { gravity: 10, life: 0.4, radius: 0.42 });
}

/* ----------------------------- projectile meshes -------------------------- */
function projectileMesh(type) {
  const g = new THREE.Group();
  if (type === 'arrow') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.78, 6), new THREE.MeshStandardMaterial({ color: 0xdcb17b, roughness: 0.75 }));
    shaft.rotation.x = Math.PI / 2; g.add(shaft);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 5), new THREE.MeshStandardMaterial({ color: 0x78e8ff, emissive: 0x1a647c, emissiveIntensity: 0.9, roughness: 0.25, metalness: 0.4 }));
    tip.rotation.x = Math.PI / 2; tip.position.z = 0.48; g.add(tip);
    const finMat = new THREE.MeshStandardMaterial({ color: 0xffd35c, emissive: 0x5a3600, emissiveIntensity: 0.5, roughness: 0.5 });
    const f1 = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.02, 0.16), finMat); f1.position.z = -0.34; g.add(f1);
    const f2 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.13, 0.16), finMat); f2.position.z = -0.34; g.add(f2);
  } else if (type === 'steal') {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 12), new THREE.MeshStandardMaterial({ color: 0xa958ff, emissive: 0x561b9c, emissiveIntensity: 0.8, roughness: 0.25, metalness: 0.25 }));
    g.add(ball);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.035, 7, 22), new THREE.MeshStandardMaterial({ color: 0xffd35c, emissive: 0x8a5a00, emissiveIntensity: 0.7, roughness: 0.3, metalness: 0.5 }));
    ring.rotation.x = Math.PI / 2.6; g.add(ring);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), new THREE.MeshStandardMaterial({ color: 0xffd35c, emissive: 0xffb13b, emissiveIntensity: 1.2 }));
    dot.position.set(0.06, 0.02, 0.2); g.add(dot);
  } else if (type === 'bomb') {
    const dark = new THREE.MeshStandardMaterial({ color: 0x2d283d, roughness: 0.45, metalness: 0.25 });
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), dark); g.add(ball);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.035, 6, 16), new THREE.MeshStandardMaterial({ color: 0xffc24c, metalness: 0.5, roughness: 0.35, emissive: 0x4a2a00, emissiveIntensity: 0.4 }));
    band.rotation.x = Math.PI / 2; g.add(band);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.1, 0.1, 8), new THREE.MeshStandardMaterial({ color: 0x4b4166, roughness: 0.4, metalness: 0.3 }));
    cap.position.y = 0.25; g.add(cap);
    const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 5), new THREE.MeshStandardMaterial({ color: 0xd2a260, roughness: 0.8 }));
    fuse.position.set(0.07, 0.37, 0); fuse.rotation.z = -0.5; g.add(fuse);
    const spark = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffe07a }));
    spark.position.set(0.13, 0.46, 0); spark.name = 'fuseSpark'; g.add(spark);
  } else if (type === 'remote') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.2), new THREE.MeshStandardMaterial({ color: 0x3c2566, roughness: 0.4, metalness: 0.35, emissive: 0x1c0e36, emissiveIntensity: 0.5 }));
    g.add(body);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.055, 0.03), new THREE.MeshBasicMaterial({ color: 0xff7ad1 }));
    strip.position.set(0, 0.025, 0.105); g.add(strip);
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.2, 6), new THREE.MeshStandardMaterial({ color: 0xd4c2f4, roughness: 0.4 }));
    ant.position.set(0.11, 0.18, 0); ant.rotation.z = -0.3; g.add(ant);
    const gem = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff8ce0 }));
    gem.position.set(0.14, 0.27, 0); g.add(gem);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  return g;
}

function spawnProjectile(type, owner, x, y, z, vx, vy, vz, opts = {}) {
  const mesh = projectileMesh(type);
  mesh.position.set(x, y, z);
  scene.add(mesh);
  const p = {
    type, owner, mesh, x, y, z, px: x, py: y, pz: z, vx, vy, vz,
    gravity: opts.gravity !== undefined ? opts.gravity : 9,
    radius: opts.radius || 0.28, life: opts.life || 5, maxLife: opts.life || 5,
    bounces: opts.bounces || 0, restitution: opts.restitution || 0.48,
    fuse: opts.fuse || 0, exploded: false, dead: false,
    damage: opts.damage || 0, knockback: opts.knockback || 0,
    radiusXZ: opts.radius || 0.28, age: 0, spin: opts.spin || 0,
    eventBomb: !!opts.eventBomb, collapse: !!opts.collapse, autoDetonateAt: opts.autoDetonateAt || 0,
    isRemote: type === 'remote', color: opts.color || 0xffffff, ownerIsPlayer: owner && owner.isPlayer,
    netId: typeof netNextProjectileId === 'function' ? netNextProjectileId() : 0
  };
  projectiles.push(p);
  return p;
}

function spawnArrow(e, dir, opts = {}) {
  const eye = entityEye(e, new THREE.Vector3());
  const speed = opts.speed || 34;
  const ox = eye.x + dir.x * 0.55, oy = eye.y + dir.y * 0.55 - 0.08, oz = eye.z + dir.z * 0.55;
  const p = spawnProjectile('arrow', e, ox, oy, oz, dir.x * speed, dir.y * speed, dir.z * speed, {
    gravity: opts.gravity !== undefined ? opts.gravity : 8.5, radius: 0.34, life: 5.5,
    damage: (opts.damage || ITEMS.bow.damage) * botDamageMult(e), knockback: opts.knockback || ITEMS.bow.knockback
  });
  p.mesh.lookAt(ox + dir.x, oy + dir.y, oz + dir.z);
  return p;
}
function spawnStealBall(e, dir, opts = {}) {
  const eye = entityEye(e, new THREE.Vector3());
  const speed = opts.speed || 23;
  const ox = eye.x + dir.x * 0.5, oy = eye.y + dir.y * 0.5 - 0.05, oz = eye.z + dir.z * 0.5;
  const p = spawnProjectile('steal', e, ox, oy, oz, dir.x * speed, dir.y * speed, dir.z * speed, {
    gravity: 7, radius: 0.42, life: 4.2, bounces: 1, restitution: 0.45, damage: 2 * botDamageMult(e), knockback: 2.2
  });
  p.spin = 8;
  return p;
}
function spawnBomb(e, opts = {}) {
  let ox, oy, oz, vx, vy, vz;
  const fuse = opts.fuse !== undefined ? opts.fuse : 2.1;
  if (opts.velocity) {
    ox = opts.x; oy = opts.y; oz = opts.z; vx = opts.velocity.x; vy = opts.velocity.y; vz = opts.velocity.z;
  } else {
    const eye = entityEye(e, new THREE.Vector3());
    const d = opts.dir || new THREE.Vector3(-Math.sin(e.yaw), 0, -Math.cos(e.yaw));
    ox = eye.x + d.x * 0.6; oy = eye.y - 0.1 + d.y * 0.6; oz = eye.z + d.z * 0.6;
    vx = d.x * 12.5; vy = d.y * 12.5 + 2.4; vz = d.z * 12.5;
  }
  const p = spawnProjectile('bomb', opts.owner !== undefined ? opts.owner : e, ox, oy, oz, vx, vy, vz, {
    gravity: opts.gravity !== undefined ? opts.gravity : theme.gravity, radius: 0.3, life: fuse + 0.2,
    fuse, bounces: 999, restitution: 0.5, eventBomb: !!opts.eventBomb, collapse: !!opts.collapse
  });
  p.spin = 5.5;
  return p;
}
function spawnRemote(e, opts = {}) {
  let ox, oy, oz, vx, vy, vz;
  if (opts.velocity) {
    ox = opts.x; oy = opts.y; oz = opts.z; vx = opts.velocity.x; vy = opts.velocity.y; vz = opts.velocity.z;
  } else {
    const eye = entityEye(e, new THREE.Vector3());
    const d = opts.dir || new THREE.Vector3(-Math.sin(e.yaw), 0, -Math.cos(e.yaw));
    ox = eye.x + d.x * 0.55; oy = eye.y - 0.08 + d.y * 0.55; oz = eye.z + d.z * 0.55;
    vx = d.x * 13.5; vy = d.y * 13.5 + 2.1; vz = d.z * 13.5;
  }
  const p = spawnProjectile('remote', e, ox, oy, oz, vx, vy, vz, {
    gravity: opts.gravity !== undefined ? opts.gravity : theme.gravity * 0.85, radius: 0.3, life: 18,
    bounces: 4, restitution: 0.34,
    autoDetonateAt: opts.autoDetonateAt !== undefined ? opts.autoDetonateAt : (worldTime + ((e.isPlayer || e.isRemoteHuman) ? 16 : 0.85))
  });
  p.spin = 1.2;
  e.remote = p;
  return p;
}
function removeProjectile(p) {
  if (!p || p.dead) return;
  p.dead = true;
  if (p.mesh) {
    if (p.mesh.parent) p.mesh.parent.remove(p.mesh);
    p.mesh.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  }
}
function detonateRemoteProjectile(p, owner) {
  if (!p || p.dead) return;
  const o = owner || p.owner;
  if (o && o.remote === p) o.remote = null;
  const x = p.x, y = p.y, z = p.z;
  removeProjectile(p);
  explode(x, y, z, { radius: 4.3, damage: 10, knockback: 10.5, owner: o, source: 'remote' });
  if (o && o.isPlayer) spawnRingEffect(x, y + 0.1, z, 0xff7ad1, 4.3, 0.5);
}

/* -------------------------------- explosions ----------------------------- */
function explode(x, y, z, opts = {}) {
  const radius = opts.radius || 3.4;
  const maxDamage = opts.damage || 8;
  const knockback = opts.knockback || 8.5;
  const owner = opts.owner || null;
  const pos = new THREE.Vector3(x, y, z);

  // visual / audio feedback
  sparks.burst(pos, 46, ['#fff1b8', '#ffd35c', '#ff9e3d', '#ff5b3a', '#ffffff'], 9.5, { gravity: 11, life: 0.75, radius: 0.5, up: 1.8 });
  sparks.burst(pos, 16, ['#3c334c', '#5a4f6a', '#241d33'], 4.5, { gravity: 3.5, life: 1.2, radius: 0.5, up: 2.5 });
  spawnRingEffect(x, y, z, 0xffa24a, radius, 0.42);
  spawnExplosionFlash(x, y, z, radius * 0.62);
  if (player) {
    const pd = Math.hypot(player.x - x, player.y + 1 - y, player.z - z);
    cameraShake = Math.max(cameraShake, clamp(1 - pd / (radius * 3.4), 0, 1) * 0.9);
    if (pd < radius * 2.3) flashWhite = Math.max(flashWhite, clamp(1 - pd / (radius * 2.3), 0, 1) * 0.55);
  }
  if (typeof netOnExplode === 'function') netOnExplode(x, y, z, radius);
  sfx.explosion(true);

  // shatter dynamic structures
  const R = Math.ceil(radius);
  const cx = Math.floor(x), cy = Math.floor(y), cz = Math.floor(z);
  for (let bx = cx - R; bx <= cx + R; bx++) {
    for (let by = cy - R; by <= cy + R; by++) {
      for (let bz = cz - R; bz <= cz + R; bz++) {
        const rec = world.get(bx, by, bz);
        if (!rec || rec.base) continue;
        if (rec.kind === 'chestPlatform') continue;
        const dx = bx + 0.5 - x, dy = by + 0.5 - y, dz = bz + 0.5 - z;
        const d = Math.hypot(dx, dy, dz);
        if (d > radius - 0.15) continue;
        if (Math.random() < 0.12) spawnBlockSparks(bx, by, bz, rec.type, 4);
        world.removeBlock(bx, by, bz);
      }
    }
  }

  // damage + launch entities
  for (const e of entities) {
    if (!e.alive || e.attract) continue;
    const ex = e.x - x, ey = (e.y + 0.9) - y, ez = e.z - z;
    const d = Math.hypot(ex, ey, ez);
    if (d > radius + 0.55) continue;
    const falloff = clamp(1 - (d / (radius + 0.55)) * 0.82, 0.18, 1);
    let dirX = e.x - x, dirZ = e.z - z;
    const hl = Math.hypot(dirX, dirZ);
    if (hl < 0.05) { const a = rand(TAU); dirX = Math.cos(a); dirZ = Math.sin(a); }
    else { dirX /= hl; dirZ /= hl; }
    let dmg = maxDamage * falloff;
    if (owner && e === owner) dmg *= 0.38;
    damageEntity(e, dmg, owner, {
      knockback: knockback * falloff, knockUp: 3.0 + 4.6 * falloff, knockTime: 0.28,
      dirX, dirZ, cause: opts.source || 'explosion'
    });
  }
}

function spawnRingEffect(x, y, z, color, radius, life) {
  const geo = new THREE.RingGeometry(0.35, 0.62, 36);
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  scene.add(mesh);
  effects.push({ kind: 'ring', mesh, mat, age: 0, life: life || 0.45, maxRadius: radius || 2.5 });
}
function spawnExplosionFlash(x, y, z, radius) {
  const geo = new THREE.IcosahedronGeometry(0.6, 1);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffd07a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  scene.add(mesh);
  effects.push({ kind: 'flash', mesh, mat, age: 0, life: 0.24, maxRadius: radius || 2.0 });
}

/* ------------------------------ damage / death --------------------------- */
function damageEntity(target, amount, source, opts = {}) {
  if (!target || !target.alive || matchMode !== 'match') return false;
  if (matchState === 'ended') return false;
  if (matchState === 'countdown' && !opts.force) return false;
  if (target.invuln > 0 && !opts.force && !opts.dot) return false;
  if (target.isPlayer && debugFlags.god && !opts.force) return false;
  let dmg = Math.max(0, amount);
  if (source && source !== target && source.effects && source.effects.weak > 0) dmg *= 0.75;
  // bot-vs-bot scraps are a little less lethal so the arena doesn't empty in the first seconds
  const botOnBot = !!(source && source !== target && source.bot && target.bot);
  if (botOnBot) dmg *= 0.5;
  if (!opts.dot && target.armor > 0) {
    const absorbed = Math.min(target.armor, Math.ceil(dmg * 0.5));
    target.armor -= absorbed;
    dmg -= absorbed;
    if (target.isPlayer && absorbed > 0) sfx.hit();
  }
  if (dmg <= 0) return false;

  target.hp -= dmg;
  target.hurtFlash = 0.22;
  target.hpBarDirty = true;
  if (typeof netOnDamage === 'function') netOnDamage(source, target, dmg, opts);
  if (source && source !== target) {
    target.lastAttacker = source;
    target.lastAttackerTime = matchTime;
    target.lastCause = opts.cause || 'hit';
    if (target.bot) {
      target.bot.attacker = source;
      target.bot.attackerTimer = 6.5;
      target.bot.thinkTimer = Math.min(target.bot.thinkTimer, 0.1);
    }
  } else if (!target.lastCause) {
    target.lastCause = opts.cause || 'hit';
  }

  if (!opts.dot && opts.knockback) {
    let dirX = opts.dirX, dirZ = opts.dirZ;
    if (dirX === undefined || dirZ === undefined) {
      if (source && source !== target) {
        dirX = target.x - source.x; dirZ = target.z - source.z;
        const l = Math.hypot(dirX, dirZ);
        if (l < 0.05) { const a = rand(TAU); dirX = Math.cos(a); dirZ = Math.sin(a); }
        else { dirX /= l; dirZ /= l; }
      } else {
        const a = rand(TAU); dirX = Math.cos(a); dirZ = Math.sin(a);
      }
    }
    const k = opts.knockback * (botOnBot ? 0.5 : 1);
    target.vx = target.vx * 0.35 + dirX * k;
    target.vz = target.vz * 0.35 + dirZ * k;
    const up = opts.knockUp !== undefined ? opts.knockUp : Math.min(6.4, 2.1 + k * 0.34);
    target.vy = Math.max(target.vy, up);
    target.onGround = false;
    target.knockTimer = Math.max(target.knockTimer, opts.knockTime || 0.26);
    target.jumpQueued = false;
  }

  if (target.isPlayer) {
    damageFlash = Math.min(1, damageFlash + 0.42 + dmg * 0.04);
    cameraShake = Math.max(cameraShake, Math.min(0.65, 0.12 + dmg * 0.035));
    if (!opts.dot) sfx.hurt();
  }

  if (target.hp <= 0) {
    target.hp = 0;
    handleDeath(target, source, opts.cause || 'hit');
  }
  return true;
}

function causeLine(killer, victim, cause) {
  const k = killer ? nameTag(killer) : '';
  const v = nameTag(victim);
  if (cause === 'liquid' || cause === 'void') {
    if (killer && killer !== victim) {
      return `${k} <span class="feed-dim">knocked</span> ${v} <span class="feed-dim">into the ${theme.liquidName}</span>`;
    }
    return `${v} <span class="feed-dim">${theme.liquidVerb}</span>`;
  }
  if (cause === 'collapse' && (!killer || killer === victim)) {
    return `${v} <span class="feed-dim">was caught in the collapse</span>`;
  }
  if (!killer || killer === victim) {
    if (cause === 'quit') return `${v} <span class="feed-dim">disconnected</span>`;
    if (cause === 'poison') return `${v} <span class="feed-dim">succumbed to a Chaos Potion</span>`;
    return `${v} <span class="feed-dim">${victim && victim.isPlayer ? 'were eliminated' : 'was eliminated'}</span>`;
  }
  switch (cause) {
    case 'sword': return `${k} <span class="feed-dim">bonked</span> ${v}`;
    case 'arrow': return `${k} <span class="feed-dim">sniped</span> ${v}`;
    case 'bomb': return `${k} <span class="feed-dim">bombed</span> ${v}`;
    case 'remote': return `${k} <span class="feed-dim">obliterated</span> ${v}`;
    case 'snowdash': return `${k} <span class="feed-dim">rammed</span> ${v}`;
    case 'steal': return `${k} <span class="feed-dim">robbed and wrecked</span> ${v}`;
    case 'poison': return `${v} <span class="feed-dim">succumbed to chaos</span>`;
    case 'explosion': return `${k} <span class="feed-dim">blasted</span> ${v}`;
    case 'quit': return `${v} <span class="feed-dim">disconnected</span>`;
    default: return `${k} <span class="feed-dim">eliminated</span> ${v}`;
  }
}
function causeIcon(cause) {
  switch (cause) {
    case 'sword': return ICONS.iron_sword;
    case 'arrow': return ICONS.bow;
    case 'bomb': return ICONS.bouncy_bomb;
    case 'remote': return ICONS.remote_charge;
    case 'snowdash': return ICONS.snowdash;
    case 'poison': return ICONS.poison;
    case 'collapse': return ICONS.bouncy_bomb;
    case 'steal': return ICONS.steal_ball;
    case 'liquid': return ICONS.lava;
    default: return ICONS.skull;
  }
}

function handleDeath(entity, killer, cause) {
  if (!entity.alive) return;
  if (matchMode !== 'match') { entity.alive = false; entity.root.visible = false; return; }

  // Respawn Totem passive — shatter instead of dying, once per totem.
  if (cause !== 'quit' && hasItem(entity, 'totem')) {
    consumeItem(entity, 'totem', 1);
    const deathPos = new THREE.Vector3(entity.x, entity.y + 1.0, entity.z);
    sparks.burst(deathPos, 34, ['#ffd35c', '#fff3b0', '#7dffa8', '#ffffff'], 5.5, { gravity: 6, life: 0.9, radius: 0.5, up: 2.5 });
    spawnRingEffect(entity.x, entity.y + 1, entity.z, 0xffd35c, 2.6, 0.5);
    entity.x = entity.spawnX; entity.y = entity.spawnY; entity.z = entity.spawnZ;
    entity.vx = 0; entity.vy = 0; entity.vz = 0;
    entity.knockTimer = 0; entity.invuln = 1.4; entity.onGround = true;
    entity.hp = 8; entity.hpBarDirty = true;
    entity.effects.poison = 0; entity.effects.slow = 0; entity.effects.weak = 0; entity.poisonAcc = 0;
    entity.root.position.set(entity.x, entity.y, entity.z);
    entity.root.visible = true;
    if (entity.bot) {
      entity.bot.target = null; entity.bot.attacker = null; entity.bot.attackerTimer = 0;
      entity.bot.goChest = false; entity.bot.panicTimer = 0;
    }
    spawnRingEffect(entity.x, entity.y + 1, entity.z, 0x8dffc0, 2.2, 0.55);
    sparks.burst(new THREE.Vector3(entity.x, entity.y + 1, entity.z), 22, ['#ffd35c', '#7dffa8', '#ffffff'], 4.2, { gravity: 7, life: 0.7, radius: 0.4, up: 2 });
    pushFeed(`${nameTag(entity)}'s <b>Respawn Totem</b> shattered — back on their pillar!`, { icon: ICONS.totem, isEvent: true, big: entity.isPlayer });
    sfx.totem();
    if (entity.isPlayer) {
      markPlayerInventoryDirty();
      flashWhite = Math.max(flashWhite, 0.5);
      announce('TOTEM SAVED YOU!', 'Back on your pillar with 8 HP', 1900, { local: true });
    } else if (entity.isRemoteHuman && typeof netSendPersonalAnnounce === 'function') {
      netSendPersonalAnnounce(entity, 'TOTEM SAVED YOU!', 'Back on your pillar with 8 HP', 1900);
    }
    return;
  }

  entity.alive = false;
  entity.hp = 0;
  entity.deadAt = matchTime;
  entity.root.visible = false;
  entity.hpBarDirty = true;
  const deathPos = new THREE.Vector3(entity.x, entity.y + 1.0, entity.z);
  sparks.burst(deathPos, 26, entity.isPlayer ? ['#ffd35c', '#ff8a3d', '#ffffff'] : ['#ff8497', '#ffd35c', '#ffffff', ...(entity.palette ? [entity.palette.shirt] : [])], 5, { gravity: 11, life: 0.85, radius: 0.5, up: 2 });

  // pending remote charges still go off if their owner falls
  if (entity.remote && !entity.remote.dead) {
    entity.remote.autoDetonateAt = Math.min(entity.remote.autoDetonateAt || 999, worldTime + 0.9);
    entity.remote.owner = null;
    entity.remote = null;
  }

  const credited = killer && killer !== entity ? killer : null;
  const causeLabel = cause || 'hit';
  if (credited) {
    credited.kills = (credited.kills || 0) + 1;
    if (credited.isPlayer) {
      flashCrosshair('is-kill', 320);
      sfx.kill();
    }
  }
  if (entity.lastAttacker && entity.lastAttacker.alive && entity.lastAttacker !== entity && entity.lastAttacker !== credited && causeLabel === 'liquid') {
    // still credit environmental knock-offs to the last attacker who shoved them
    entity.lastAttacker.kills = (entity.lastAttacker.kills || 0) + 1;
  }
  const line = causeLine(credited || (entity.lastAttacker && causeLabel === 'liquid' ? entity.lastAttacker : null), entity, causeLabel);
  pushFeed(line, {
    icon: causeIcon(causeLabel), big: entity.isPlayer || (credited && credited.isPlayer),
    isEvent: false, ttl: 6500
  });

  lastElimAt = matchTime;
  if (entity.isPlayer) handlePlayerDeath(entity, credited, causeLabel);
  else if (entity.isRemoteHuman && typeof netOnRemoteDeath === 'function') {
    let remain = 0;
    for (const o of entities) if (o.alive && !o.attract) remain++;
    netOnRemoteDeath(entity, remain + 1, credited, causeLabel);
  }

  // win check
  if (matchMode === 'match' && (matchState === 'playing' || matchState === 'countdown')) {
    const alive = entities.filter((e) => e.alive && !e.attract);
    if (alive.length <= 1) {
      endMatch(alive[0] || credited || null);
    }
  }
}

/* ------------------------------ chest claiming --------------------------- */
function giveChestLoot(e) {
  // the chest hands over a single top-tier item (weapon or special)
  if (Math.random() < 0.5) {
    const weapon = choice(CHEST_WEAPONS);
    const count = ITEMS[weapon].type === 'sword' || ITEMS[weapon].type === 'bow' ? ITEMS[weapon].uses : 1;
    addItem(e, weapon, count, { label: 'Supply Chest loot' });
  } else {
    const special = choice(CHEST_SPECIALS);
    addItem(e, special, 1, { label: 'Supply Chest loot' });
  }
}
function claimChest(e) {
  if (!chestState || chestState.opened || !e.alive) return;
  chestState.opened = true;
  chestState.claimer = e;
  giveChestLoot(e);
  sfx.chest();
  pushFeed(`${nameTag(e)} opened the <b>Supply Chest</b>!`, { icon: ICONS.chest, isEvent: true, big: true, ttl: 6500 });
  if (e.isPlayer) {
    announce('SUPPLY CHEST CLAIMED!', 'Top-tier loot secured', 1900, { local: true });
    flashWhite = Math.max(flashWhite, 0.45);
  } else if (e.isRemoteHuman && typeof netSendPersonalAnnounce === 'function') {
    netSendPersonalAnnounce(e, 'SUPPLY CHEST CLAIMED!', 'Top-tier loot secured', 1900);
  }
  removeChest(true);
  if (activeEvent === 'chest') {
    endEvent();
    nextEventAt = matchTime + rand(14, 21);
  }
}
/* ==========================================================================
   06 · physics, status effects, projectiles and visual effects
   ========================================================================== */

function collidesAt(x, y, z, height = 1.78, r = PLAYER_RADIUS) {
  const eps = 0.001;
  const minX = Math.floor(x - r + eps), maxX = Math.floor(x + r - eps);
  const minY = Math.floor(y + eps), maxY = Math.floor(y + height - eps);
  const minZ = Math.floor(z - r + eps), maxZ = Math.floor(z + r - eps);
  for (let bx = minX; bx <= maxX; bx++) {
    for (let by = minY; by <= maxY; by++) {
      for (let bz = minZ; bz <= maxZ; bz++) {
        if (world.has(bx, by, bz)) return true;
      }
    }
  }
  return false;
}

function jumpMultiplierFor(e) {
  let m = 1;
  if (e.effects && e.effects.jump > 0) m += 0.32;
  if (jumpBoostActive) m += 0.28;
  return m;
}

function stepEntityPhysics(e, dt, opts) {
  const steps = Math.min(5, Math.max(1, Math.ceil(dt / 0.016)));
  const sub = dt / steps;
  const gravity = theme.gravity;
  const jumpVel = theme.jumpVel;

  for (let s = 0; s < steps; s++) {
    if (!e.alive) return;

    if (e.knockTimer > 0) {
      e.knockTimer = Math.max(0, e.knockTimer - sub);
      const drag = Math.max(0, 1 - 0.85 * sub);
      e.vx *= drag; e.vz *= drag;
    } else {
      const accel = e.onGround ? 54 : 15;
      e.vx = approach(e.vx, e.wishX, accel * sub);
      e.vz = approach(e.vz, e.wishZ, accel * sub);
    }

    if (e.jumpQueued) {
      if (e.onGround) {
        e.vy = jumpVel * jumpMultiplierFor(e);
        e.onGround = false;
        if (e.isPlayer && e.effects.speed > 0) {
          sparks.burst(new THREE.Vector3(e.x, e.y + 0.1, e.z), 5, ['#8cecff', '#ffffff'], 1.8, { gravity: 6, life: 0.35, radius: 0.25, up: 0.3 });
        }
      }
      e.jumpQueued = false;
    }

    e.vy -= gravity * sub;
    if (e.vy < -42) e.vy = -42;

    // --- Y axis ---
    const ny = e.y + e.vy * sub;
    if (collidesAt(e.x, ny, e.z)) {
      if (e.vy <= 0) {
        const top = Math.floor(ny + 0.001) + 1;
        if (!collidesAt(e.x, top, e.z)) e.y = top;
        e.onGround = true;
      }
      e.vy = 0;
    } else {
      e.y = ny;
      e.onGround = false;
    }

    // --- X axis ---
    if (e.vx !== 0) {
      const nx = e.x + e.vx * sub;
      if (collidesAt(nx, e.y, e.z)) {
        let stepped = false;
        if (e.onGround && !collidesAt(nx, e.y + 1.0, e.z)) {
          e.y = Math.floor(e.y + 0.001) + 1.0;
          e.x = nx; stepped = true;
          e.onGround = true;
        }
        if (!stepped) e.vx = 0;
      } else {
        e.x = nx;
      }
    }
    // --- Z axis ---
    if (e.vz !== 0) {
      const nz = e.z + e.vz * sub;
      if (collidesAt(e.x, e.y, nz)) {
        let stepped = false;
        if (e.onGround && !collidesAt(e.x, e.y + 1.0, nz)) {
          e.y = Math.floor(e.y + 0.001) + 1.0;
          e.z = nz; stepped = true;
          e.onGround = true;
        }
        if (!stepped) e.vz = 0;
      } else {
        e.z = nz;
      }
    }

    // soft footsteps for the local player
    if (e.isPlayer && e.onGround) {
      const sp = Math.hypot(e.vx, e.vz);
      if (sp > 2.6) {
        e.stepPhase = (e.stepPhase || 0) + sp * sub;
        if (e.stepPhase > 2.05) { e.stepPhase = 0; sfx.step(); }
      }
    }

    // keep entities from wandering off the finite playable area
    const limit = 48;
    if (e.x > limit) { e.x = limit; e.vx = 0; }
    if (e.x < -limit) { e.x = -limit; e.vx = 0; }
    if (e.z > limit) { e.z = limit; e.vz = 0; }
    if (e.z < -limit) { e.z = -limit; e.vz = 0; }
  }

  // client-side prediction never resolves hazards locally (the host is authoritative)
  if (opts && opts.noHazards) return;
  // hazards
  if (e.y < lavaY + 0.06) {
    handleDeath(e, (e.lastAttacker && matchTime - e.lastAttackerTime < 9) ? e.lastAttacker : null, 'liquid');
    return;
  }
  if (e.y < -18) {
    handleDeath(e, null, 'void');
  }
}

function updateEntityEffects(e, dt) {
  if (e.invuln > 0) e.invuln = Math.max(0, e.invuln - dt);
  if (e.attackCooldown > 0) e.attackCooldown = Math.max(0, e.attackCooldown - dt);
  if (e.hurtFlash > 0) e.hurtFlash = Math.max(0, e.hurtFlash - dt);
  if (e.attackAnim > 0) e.attackAnim = Math.max(0, e.attackAnim - dt * 4.5);
  if (!e.alive) return;

  const ef = e.effects;
  // regen
  if (ef.regen > 0) {
    if (e.hp < e.maxHp) {
      e.regenAcc += dt;
      while (e.regenAcc >= 0.8 && e.hp < e.maxHp) {
        e.regenAcc -= 0.8;
        e.hp = Math.min(e.maxHp, e.hp + 1);
        e.hpBarDirty = true;
        if (e.isPlayer) sparks.burst(new THREE.Vector3(e.x + rand(-0.3, 0.3), e.y + rand(0.4, 1.5), e.z + rand(-0.3, 0.3)), 2, ['#ff9fe0', '#ffd35c'], 0.8, { gravity: -2, life: 0.5, radius: 0.1, up: 0.5 });
      }
    } else e.regenAcc = 0;
  }
  // poison
  if (ef.poison > 0) {
    e.poisonAcc += dt;
    while (e.poisonAcc >= 1.0 && e.alive) {
      e.poisonAcc -= 1.0;
      damageEntity(e, 1, e.poisonSource || null, { cause: 'poison', dot: true });
    }
  } else e.poisonAcc = 0;

  for (const k of ['speed', 'jump', 'regen', 'chaos', 'slow', 'weak', 'poison']) {
    if (ef[k] > 0) ef[k] = Math.max(0, ef[k] - dt);
  }
}

/* ------------------------------ visual effects --------------------------- */
function updateEffectsList(dt) {
  for (let i = effects.length - 1; i >= 0; i--) {
    const fx = effects[i];
    fx.age += dt;
    const k = clamp(fx.age / fx.life, 0, 1);
    if (fx.kind === 'ring') {
      const sc = 1 + (fx.maxRadius - 0.62) * (1 - Math.pow(1 - k, 2.2));
      fx.mesh.scale.setScalar(sc);
      fx.mat.opacity = (1 - k) * 0.95;
    } else if (fx.kind === 'flash') {
      const sc = 0.5 + fx.maxRadius * Math.pow(k, 0.6);
      fx.mesh.scale.setScalar(sc);
      fx.mat.opacity = (1 - k) * 0.85;
    }
    if (k >= 1) {
      if (fx.mesh.parent) fx.mesh.parent.remove(fx.mesh);
      fx.mesh.geometry.dispose();
      fx.mat.dispose();
      effects.splice(i, 1);
    }
  }
}

/* --------------------------------- projectiles --------------------------- */
function solidAtPoint(x, y, z) {
  return world.has(Math.floor(x), Math.floor(y), Math.floor(z));
}

function updateProjectiles(dt) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    if (!p || p.dead) { projectiles.splice(i, 1); continue; }
    p.age += dt;
    p.life -= dt;

    if (p.type === 'bomb' && p.age >= p.fuse) {
      explodeBombProjectile(p);
      projectiles.splice(i, 1);
      continue;
    }
    if (p.type === 'remote' && p.autoDetonateAt && worldTime >= p.autoDetonateAt) {
      detonateRemoteProjectile(p, p.owner);
      projectiles.splice(i, 1);
      continue;
    }
    if (p.life <= 0 || p.y < lavaY - 0.15 || p.y < -10) {
      if (p.type === 'remote' && !p.dead) detonateRemoteProjectile(p, p.owner);
      else removeProjectile(p);
      projectiles.splice(i, 1);
      continue;
    }

    const speed = Math.hypot(p.vx, p.vy, p.vz);
    const n = Math.min(8, Math.max(1, Math.ceil((speed * dt) / 0.2)));
    const sub = dt / n;
    let removed = false;

    for (let s = 0; s < n && !p.dead; s++) {
      p.vy -= p.gravity * sub;
      const prevX = p.x, prevY = p.y, prevZ = p.z;

      // Y
      let ny = p.y + p.vy * sub;
      if (solidAtPoint(p.x, ny, p.z)) {
        if (p.bounces > 0 || p.type === 'bomb') {
          if (p.type === 'bomb' && Math.abs(p.vy) > 1.8) sfx.click2();
          p.bounces = p.bounces > 0 ? p.bounces - 1 : 0;
          p.vy = -p.vy * p.restitution;
          p.vx *= 0.88; p.vz *= 0.88;
          if (Math.abs(p.vy) < 0.45) { p.vy = 0; if (p.type === 'remote') { p.vx *= 0.4; p.vz *= 0.4; } }
        } else {
          p.vy = 0; p.vx = 0; p.vz = 0;
          if (p.type === 'arrow') { removed = true; }
        }
      } else p.y = ny;

      // X
      if (!removed) {
        const nx = p.x + p.vx * sub;
        if (solidAtPoint(nx, p.y, p.z)) {
          if (p.bounces > 0 || p.type === 'bomb') {
            p.bounces = p.bounces > 0 ? p.bounces - 1 : 0;
            p.vx = -p.vx * p.restitution;
          } else { p.vx = 0; if (p.type === 'arrow') removed = true; }
        } else p.x = nx;
      }
      // Z
      if (!removed) {
        const nz = p.z + p.vz * sub;
        if (solidAtPoint(p.x, p.y, nz)) {
          if (p.bounces > 0 || p.type === 'bomb') {
            p.bounces = p.bounces > 0 ? p.bounces - 1 : 0;
            p.vz = -p.vz * p.restitution;
          } else { p.vz = 0; if (p.type === 'arrow') removed = true; }
        } else p.z = nz;
      }

      if (removed) break;

      // remote charges settle quickly once they stop bouncing
      if (p.type === 'remote' && p.bounces <= 4 && Math.abs(p.vx) < 0.25 && Math.abs(p.vz) < 0.25 && p.y < 100) {
        // no-op: settling handled in bot/AI timer; keeps physics simple
      }

      // entity collisions for arrows & steal balls
      if ((p.type === 'arrow' || p.type === 'steal') && p.age > 0.04) {
        let hit = null, hitDist = Infinity;
        for (const e of entities) {
          if (!e.alive || e.attract || e === p.owner || e.invuln > 0) continue;
          const cx = e.x, cy = e.y + 1.02, cz = e.z;
          const rad = p.type === 'arrow' ? 0.58 : 0.68;
          // distance from point to segment prev -> cur for forgiving hits
          const sx = p.x - prevX, sy = p.y - prevY, sz = p.z - prevZ;
          const fx = cx - prevX, fy = cy - prevY, fz = cz - prevZ;
          const ll = sx * sx + sy * sy + sz * sz || 1;
          const t = clamp((fx * sx + fy * sy + fz * sz) / ll, 0, 1);
          const qx = prevX + sx * t - cx, qy = prevY + sy * t - cy, qz = prevZ + sz * t - cz;
          const d = Math.hypot(qx, qy, qz);
          if (d < rad && t < hitDist) { hit = e; hitDist = t; }
        }
        if (hit) {
          const owner = p.owner;
          if (p.type === 'arrow') {
            sparks.burst(new THREE.Vector3(p.x, p.y, p.z), 10, ['#e8fcff', '#78e8ff', '#ffffff'], 3.2, { gravity: 9, life: 0.45, radius: 0.2 });
            if (owner && owner.isPlayer) sfx.hit();
            damageEntity(hit, p.damage, owner, { knockback: p.knockback, cause: 'arrow' });
            if (owner && owner.isPlayer) flashCrosshair(hit.hp <= 0 ? 'is-kill' : 'is-hit', 240);
          } else {
            sparks.burst(new THREE.Vector3(p.x, p.y, p.z), 16, ['#c48cff', '#ffd35c', '#ffffff'], 3.8, { gravity: 7, life: 0.55, radius: 0.25 });
            damageEntity(hit, p.damage, owner, { knockback: p.knockback, cause: 'steal' });
            stealFrom(hit, owner);
          }
          removeProjectile(p);
          break;
        }
      }
    }

    if (p.dead) { projectiles.splice(i, 1); continue; }

    p.mesh.position.set(p.x, p.y, p.z);
    if (p.type === 'arrow') {
      p.mesh.lookAt(p.x + p.vx, p.y + p.vy, p.z + p.vz);
    } else if (p.type === 'bomb') {
      p.mesh.rotation.x += p.spin * dt;
      p.mesh.rotation.z += p.spin * 0.6 * dt;
      const spark = p.mesh.children[p.mesh.children.length - 1];
      if (spark) spark.scale.setScalar(0.85 + 0.35 * Math.sin(worldTime * 26 + p.age * 9));
    } else if (p.type === 'steal') {
      p.mesh.rotation.y += p.spin * dt;
      p.mesh.rotation.x += p.spin * 0.5 * dt;
    } else if (p.type === 'remote') {
      p.mesh.rotation.y += 1.4 * dt;
      p.mesh.rotation.x += 0.5 * dt;
    }
  }
}

function explodeBombProjectile(p) {
  if (!p || p.exploded || p.dead) return;
  p.exploded = true;
  const x = p.x, y = p.y, z = p.z, owner = p.owner;
  removeProjectile(p);
  explode(x, y, z, p.collapse
    ? { radius: 5.6, damage: 8.5, knockback: 10.6, owner, source: 'collapse' }
    : { radius: p.eventBomb ? 3.7 : 3.5, damage: p.eventBomb ? 7.5 : 8, knockback: p.eventBomb ? 9.2 : 8.6, owner, source: 'bomb' });
}

function stealFrom(victim, thief) {
  if (!victim || !thief) return false;
  const filled = [];
  for (let i = 0; i < HOTBAR_SLOTS; i++) if (victim.hotbar[i]) filled.push(i);
  if (!filled.length) return false;
  const idx = choice(filled);
  const slot = victim.hotbar[idx];
  const id = slot.id, count = slot.count;
  const def = ITEMS[id];
  removeSlotItem(victim, idx);
  const added = addItem(thief, id, count, { countLoot: false, label: `Stolen from ${victim.name}` });
  pushFeed(`${nameTag(thief)} stole <b>${escapeHtml(def.name)}</b> from ${nameTag(victim)}!`, { icon: ICONS.steal_ball, isEvent: true, ttl: 5200 });
  if (!added && thief.isPlayer) showFullToast(id, count);
  return true;
}
/* ==========================================================================
   07 · bot brains and voxel humanoid animation
   ========================================================================== */

const _botEye = new THREE.Vector3();
const _botDir = new THREE.Vector3();

/* --------------------------- targeting & perception ---------------------- */
function botStyle(e) { return (e.bot && e.bot.style) || BOT_STYLES.scrapper; }
function botTurnRate(e, base) {
  const d = DIFFICULTY[save.difficulty];
  // human-ish turn speed: easier bots track slower, sweaty bots snap a bit quicker
  return base * (1.05 - d.reaction * 0.55) * ((e.bot && e.bot.turnRate) || 1);
}
function botAimSpread(e) {
  return DIFFICULTY[save.difficulty].aimSpread * (botStyle(e).aim || 1);
}
function botFacingError(e, tx, ty, tz) {
  const dx = tx - e.x, dz = tz - e.z;
  const wantYaw = Math.atan2(-dx, -dz);
  const wantPitch = Math.atan2(ty - (e.y + 1.52), Math.hypot(dx, dz));
  return Math.max(Math.abs(unitAngleDelta(e.yaw, wantYaw)), Math.abs(wantPitch - e.pitch) * 1.25);
}
function botBestSword(e) {
  const order = ['diamond_sword', 'iron_sword', 'stone_sword', 'wood_sword'];
  for (const id of order) if (hasItem(e, id)) return id;
  return null;
}
function botHasBlock(e) {
  for (const s of e.hotbar) if (s && ITEMS[s.id] && ITEMS[s.id].type === 'block') return s.id;
  return null;
}
function botBlockCount(e) {
  let n = 0;
  for (const s of e.hotbar) if (s && ITEMS[s.id] && ITEMS[s.id].type === 'block') n += s.count;
  return n;
}
function botHasRanged(e) {
  return hasItem(e, 'bow') || hasItem(e, 'bouncy_bomb') || hasItem(e, 'remote_charge') || hasItem(e, 'steal_ball');
}

function botFacingYaw(e, tx, tz) {
  return Math.atan2(-(tx - e.x), -(tz - e.z));
}
function botFacePoint(e, tx, ty, tz, dt, rate = 10) {
  const dx = tx - e.x, dz = tz - e.z;
  const desiredYaw = Math.atan2(-dx, -dz);
  const diff = unitAngleDelta(e.yaw, desiredYaw);
  e.yaw += diff * Math.min(1, dt * rate);
  const desiredPitch = Math.atan2(ty - (e.y + 1.52), Math.hypot(dx, dz));
  e.pitch += (desiredPitch - e.pitch) * Math.min(1, dt * rate);
}
function botSetLook(e, tx, ty, tz) {
  const dx = tx - e.x, dz = tz - e.z;
  e.yaw = Math.atan2(-dx, -dz);
  e.pitch = Math.atan2(ty - (e.y + 1.52), Math.hypot(dx, dz));
}
function botSpeed(e) {
  const d = DIFFICULTY[save.difficulty];
  let s = d.speed * (e.bot && e.bot.style ? e.bot.style.speed : 1) * (e.bot && e.bot.stride ? e.bot.stride : 1);
  if (e.effects.speed > 0) s *= 1.35;
  if (e.effects.slow > 0) s *= 0.58;
  return s;
}
function botLOS(e, tx, ty, tz) {
  const eye = entityEye(e, _botEye);
  const dx = tx - eye.x, dy = ty - eye.y, dz = tz - eye.z;
  const len = Math.hypot(dx, dy, dz);
  if (len < 0.6) return true;
  _botDir.set(dx / len, dy / len, dz / len);
  return !raycastBlocks(eye, _botDir, Math.max(0, len - 0.65));
}
function botCheckLOS(e, target) {
  const b = e.bot;
  if (b.losTarget === target && worldTime - b.losAt < 0.14) return b.losVal;
  b.losVal = botLOS(e, target.x, target.y + 1.05, target.z);
  b.losAt = worldTime;
  b.losTarget = target;
  return b.losVal;
}

/* Real players only know what they can see or hear. Bots notice rivals inside
   a wide view cone (with line of sight), anyone right next to them, and whoever
   just hit them. What they see sticks in memory for a short while, so they can
   chase a rival around a corner — but they only shoot at a rival while they can
   actually see them. */
function botCanSee(e, t) {
  const b = e.bot;
  const dx = t.x - e.x, dz = t.z - e.z, dy = t.y - e.y;
  const distXZ = Math.hypot(dx, dz);
  const dist3 = Math.hypot(distXZ, dy);
  if (dist3 > 34) return false;
  if (dist3 < 6.0) return true;                  // close enough to hear / feel them
  if (t === b.attacker && b.attackerTimer > 0 && dist3 < 24) return true; // being hit gives them away
  const fwdX = -Math.sin(e.yaw), fwdZ = -Math.cos(e.yaw);
  const flat = distXZ || 1;
  const dot = (dx * fwdX + dz * fwdZ) / flat;
  if (dot < (distXZ < 10 ? -0.15 : 0.12)) return false; // behind their back
  return botLOS(e, t.x, t.y + 1.05, t.z);
}
function botPerceive(e) {
  const b = e.bot;
  const now = worldTime;
  const known = b.known;
  for (const id in known) {
    if (now - known[id].at > 9) delete known[id];
  }
  for (const t of entities) {
    if (!t.alive || t === e || t.attract) continue;
    if (!botCanSee(e, t)) continue;
    let k = known[t.id];
    if (!k) {
      k = known[t.id] = { x: t.x, y: t.y, z: t.z, vx: t.vx, vz: t.vz, at: now, firstAt: now };
      // somebody just came into view — take a look even between think beats
      if (!b.target && matchTime > (b.wakeAt || 0)) b.thinkTimer = Math.min(b.thinkTimer, rand(0.08, 0.24));
    }
    k.x = t.x; k.y = t.y; k.z = t.z; k.vx = t.vx; k.vz = t.vz; k.at = now;
  }
  b.visible = false;
  if (b.target) {
    const k = known[b.target.id];
    if (k && now - k.at < 0.3) b.visible = true;
  }
}

/* ------------------------------ terrain helpers -------------------------- */
function floorTopAt(x, z, feetY, maxUp = 1.05, maxDown = 0.6) {
  const bx = Math.floor(x), bz = Math.floor(z);
  const hi = Math.floor(feetY + maxUp - 1 + 0.0001);
  const lo = Math.floor(feetY - maxDown);
  for (let y = hi; y >= lo; y--) {
    if (world.has(bx, y, bz)) return y + 1;
  }
  return null;
}
function safeDirAhead(e, dx, dz, dist = 0.6) {
  const l = Math.hypot(dx, dz);
  if (l < 0.001) return false;
  dx /= l; dz /= l;
  const tx = e.x + dx * dist, tz = e.z + dz * dist;
  if (Math.abs(tx) > 46 || Math.abs(tz) > 46) return false;
  return floorTopAt(tx, tz, e.y, 1.05, 0.58) !== null;
}
function botHeadroomOK(cx, cz, top) {
  return !collidesAt(cx + 0.5, top + 0.02, cz + 0.5, 1.74, 0.26);
}

/* ------------------------------ inventory use ----------------------------- */
function botUseById(e, id) {
  for (let i = 0; i < HOTBAR_SLOTS; i++) {
    const s = e.hotbar[i];
    if (s && s.id === id) {
      e.selected = i;
      return useSelectedItem(e, { silent: true });
    }
  }
  return false;
}
function botUseBestSword(e) {
  const id = botBestSword(e);
  if (!id) return false;
  return botUseById(e, id);
}
function botShootBow(e, target) {
  const d = DIFFICULTY[save.difficulty];
  const eyeY = e.y + 1.52;
  const tx = target.x, ty = target.y + 1.05, tz = target.z;
  const dist = Math.hypot(tx - e.x, ty - eyeY, tz - e.z);
  const t = dist / 34;
  const spread = botAimSpread(e) * Math.min(1, dist / 9);
  const ax = tx + target.vx * t * 0.85 + rand(-1, 1) * spread * dist;
  const ay = ty + 0.5 * 8.5 * t * t + rand(-0.6, 0.6) * spread * dist;
  const az = tz + target.vz * t * 0.85 + rand(-1, 1) * spread * dist;
  botSetLook(e, ax, ay, az);
  e.model.swing = 1; e.attackAnim = 1;
  return botUseById(e, 'bow');
}
function botThrowSteal(e, target) {
  const d = DIFFICULTY[save.difficulty];
  const dist = Math.hypot(target.x - e.x, target.y - e.y, target.z - e.z);
  const t = dist / 23;
  const spread = botAimSpread(e) * Math.min(1, dist / 8) * 1.2;
  const ax = target.x + target.vx * t * 0.7 + rand(-1, 1) * spread * dist;
  const ay = target.y + 1.0 + 0.5 * 7 * t * t + rand(-0.4, 0.4) * spread * dist;
  const az = target.z + target.vz * t * 0.7 + rand(-1, 1) * spread * dist;
  botSetLook(e, ax, ay, az);
  e.model.swing = 1; e.attackAnim = 1;
  return botUseById(e, 'steal_ball');
}
function botThrowBomb(e, target) {
  if (e.attackCooldown > 0) return false;
  let slot = -1;
  for (let i = 0; i < HOTBAR_SLOTS; i++) if (e.hotbar[i] && e.hotbar[i].id === 'bouncy_bomb') { slot = i; break; }
  if (slot < 0) return false;
  const d = DIFFICULTY[save.difficulty];
  const eye = entityEye(e, new THREE.Vector3());
  const dx0 = target.x - eye.x, dz0 = target.z - eye.z;
  const dist = Math.hypot(dx0, target.y - eye.y, dz0);
  const g = theme.gravity;
  const t = clamp(dist / 11.5, 0.72, 1.75);
  const spread = botAimSpread(e) * Math.min(1, dist / 10);
  const ax = target.x + target.vx * t * 0.75 + rand(-1, 1) * spread * dist * 0.7;
  const az = target.z + target.vz * t * 0.75 + rand(-1, 1) * spread * dist * 0.7;
  const ay = target.y + 0.6 + rand(-0.5, 0.5);
  const v = new THREE.Vector3((ax - eye.x) / t, (ay - eye.y + 0.5 * g * t * t) / t, (az - eye.z) / t);
  e.selected = slot;
  e.model.swing = 1; e.attackAnim = 1;
  spawnBomb(e, { x: eye.x, y: eye.y - 0.1, z: eye.z, velocity: v, fuse: Math.min(2.15, t + 0.12) });
  consumeSelected(e, 1);
  sfx.bow();
  e.attackCooldown = 0.45;
  e.bot.bombAt = rand(3.6, 6.2);
  return true;
}
function botThrowRemote(e, target) {
  if (e.attackCooldown > 0 || (e.remote && !e.remote.dead)) return false;
  let slot = -1;
  for (let i = 0; i < HOTBAR_SLOTS; i++) if (e.hotbar[i] && e.hotbar[i].id === 'remote_charge') { slot = i; break; }
  if (slot < 0) return false;
  const d = DIFFICULTY[save.difficulty];
  const eye = entityEye(e, new THREE.Vector3());
  const dist = Math.hypot(target.x - eye.x, target.z - eye.z);
  const g = theme.gravity * 0.85;
  const t = clamp(dist / 13 + 0.18, 0.35, 1.05);
  const spread = botAimSpread(e) * Math.min(1, dist / 9);
  const ax = target.x + target.vx * t * 0.75 + rand(-1, 1) * spread * dist * 0.6;
  const az = target.z + target.vz * t * 0.75 + rand(-1, 1) * spread * dist * 0.6;
  const ay = target.y + 0.75 + rand(-0.4, 0.4);
  const v = new THREE.Vector3((ax - eye.x) / t, (ay - eye.y + 0.5 * g * t * t) / t, (az - eye.z) / t);
  e.selected = slot;
  e.model.swing = 1; e.attackAnim = 1;
  spawnRemote(e, { x: eye.x, y: eye.y - 0.08, z: eye.z, velocity: v, autoDetonateAt: worldTime + t + 0.32 });
  consumeSelected(e, 1);
  sfx.bow();
  e.attackCooldown = 0.45;
  e.bot.remoteAt = rand(4, 7);
  return true;
}
function botQuaff(e) {
  if (e.attackCooldown > 0) return false;
  const st = botStyle(e);
  const ef = e.effects;
  if (hasItem(e, 'potion_speed') && ef.speed <= 0.1 && Math.random() < 0.72 * (0.75 + 0.25 * st.ranged)) return botUseById(e, 'potion_speed');
  if (hasItem(e, 'potion_jump') && ef.jump <= 0.1 && Math.random() < 0.6 * (0.7 + 0.3 * st.jump)) return botUseById(e, 'potion_jump');
  if (hasItem(e, 'potion_chaos') && ef.chaos <= 0.1 && ef.poison <= 0.1 && e.hp > 12 && Math.random() < 0.35 * (st.chaos || 1)) return botUseById(e, 'potion_chaos');
  return false;
}
function botEat(e) {
  if (!e.alive || e.attackCooldown > 0 || e.bot.eatCooldown > 0) return false;
  const st = botStyle(e);
  if (e.hp > 14.6 + (st.caution || 1)) return false;
  // prefer the bigger heal when badly hurt, otherwise use apples first
  const order = (e.hp <= 11 && hasItem(e, 'golden_apple')) ? ['golden_apple', 'apple'] : ['apple', 'golden_apple'];
  for (const id of order) {
    if (!hasItem(e, id)) continue;
    if (botUseById(e, id)) {
      e.bot.eatCooldown = rand(0.9, 1.5) * (0.85 + 0.15 * (st.caution || 1));
      if (e.hp <= 11.5) e.bot.retreatUntil = worldTime + rand(0.9, 1.4) * (st.caution || 1);
      return true;
    }
  }
  return false;
}

/* ------------------------------- pathfinding ------------------------------ */
// A small weighted grid search over the voxel tops around a bot. Walking a
// pillar cell costs 1, stepping up/down a bit more, bridging a gap 2.4 per cell
// (or a 2.1 leap across a single gap when out of blocks). Bridges are capped by
// the blocks the bot is actually carrying so plans never ask for more blocks
// than it has. The resulting cost field doubles as "how hard is each rival to
// reach" for target selection.
function botHeapPush(heap, node) {
  heap.push(node);
  let i = heap.length - 1;
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (heap[p].cost <= heap[i].cost) break;
    const t = heap[p]; heap[p] = heap[i]; heap[i] = t;
    i = p;
  }
}
function botHeapPop(heap) {
  const top = heap[0];
  const last = heap.pop();
  if (heap.length) {
    heap[0] = last;
    let i = 0;
    for (;;) {
      const l = i * 2 + 1, r = l + 1;
      let m = i;
      if (l < heap.length && heap[l].cost < heap[m].cost) m = l;
      if (r < heap.length && heap[r].cost < heap[m].cost) m = r;
      if (m === i) break;
      const t = heap[m]; heap[m] = heap[i]; heap[i] = t;
      i = m;
    }
  }
  return top;
}
function botCostField(e, opts = {}) {
  const blocks = botBlockCount(e);
  const maxBridge = opts.maxBridge !== undefined ? opts.maxBridge : Math.min(blocks, 14);
  const maxCost = opts.maxCost || 56;
  const maxNodes = opts.maxNodes || 950;
  const sx = Math.floor(e.x), sz = Math.floor(e.z);
  let startTop = floorTopAt(e.x, e.z, e.y, 1.05, 0.72);
  if (startTop === null) startTop = Math.floor(e.y + 0.05);
  const start = { x: sx, z: sz, top: startTop, cost: 0, bridges: 0, bridge: false, jump: false, drop: false, prev: null };
  const nodes = new Map();
  nodes.set(sx + ',' + sz, start);
  const heap = [start];
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  let popped = 0;
  while (heap.length && popped < maxNodes) {
    const cur = botHeapPop(heap);
    popped++;
    if (cur.cost > maxCost) break;
    if (nodes.get(cur.x + ',' + cur.z) !== cur) continue;
    for (let di = 0; di < 4; di++) {
      const dx = dirs[di][0], dz = dirs[di][1];
      const nx = cur.x + dx, nz = cur.z + dz;
      if (nx < -45 || nx > 45 || nz < -45 || nz > 45) continue;
      const key = nx + ',' + nz;
      const existing = nodes.get(key);
      const solidTop = floorTopAt(nx + 0.5, nz + 0.5, cur.top, 1.02, 5.4);
      let cand = null;
      if (solidTop !== null) {
        if (solidTop > cur.top + 1.02) continue;
        if (!botHeadroomOK(nx, nz, solidTop)) continue;
        let cost, drop = false;
        if (solidTop > cur.top + 0.01) cost = 1.3;
        else if (solidTop < cur.top - 1.02) { cost = 1.4 + (cur.top - solidTop) * 0.35; drop = true; }
        else if (solidTop < cur.top - 0.01) cost = 1.12;
        else cost = 1.0;
        cand = { x: nx, z: nz, top: solidTop, cost, bridges: cur.bridges, bridge: false, jump: false, drop, prev: cur };
      } else {
        if (!botHeadroomOK(nx, nz, cur.top)) continue;
        if (cur.bridges < maxBridge && !blockIntersectsEntity(nx, cur.top - 1, nz, e)) {
          cand = { x: nx, z: nz, top: cur.top, cost: 2.4, bridges: cur.bridges + 1, bridge: true, jump: false, drop: false, prev: cur };
        } else {
          // no blocks left for a bridge: try leaping a single-cell gap
          const lx = nx + dx, lz = nz + dz;
          if (lx < -45 || lx > 45 || lz < -45 || lz > 45) continue;
          const landTop = floorTopAt(lx + 0.5, lz + 0.5, cur.top, 1.02, 1.62);
          if (landTop === null || Math.abs(landTop - cur.top) > 1.05 || !botHeadroomOK(lx, lz, landTop)) continue;
          cand = { x: nx, z: nz, top: cur.top, cost: 2.1, bridges: cur.bridges, bridge: false, jump: true, drop: false, prev: cur };
        }
      }
      if (!cand) continue;
      const nc = cur.cost + cand.cost;
      if (nc > maxCost) continue;
      if (existing && existing.cost <= nc) continue;
      cand.cost = nc;
      nodes.set(key, cand);
      botHeapPush(heap, cand);
    }
  }
  return { start, nodes, hasBlocks: blocks > 0 };
}
function botPlanPath(e, gx, gy, gz, opts = {}) {
  const field = opts.field || botCostField(e, opts);
  const stopDist = opts.stopDist || 2.1;
  const yTol = opts.yTol !== undefined ? opts.yTol : 2.6;
  let goal = null, bestScore = Infinity;
  for (const node of field.nodes.values()) {
    if (Math.abs(node.top - gy) > yTol) continue;
    const d = Math.hypot(node.x + 0.5 - gx, node.z + 0.5 - gz);
    if (d > stopDist) continue;
    const score = node.cost + d * 1.5 + (node.bridge ? 0.5 : 0);
    if (score < bestScore) { bestScore = score; goal = node; }
  }
  const reached = !!goal;
  if (!goal) {
    // no complete route: head to the reachable cell that gets us closest
    let bd = Infinity;
    for (const node of field.nodes.values()) {
      const d = Math.hypot(node.x + 0.5 - gx, node.z + 0.5 - gz) + Math.abs(node.top - gy) * 1.4;
      if (d < bd) { bd = d; goal = node; }
    }
  }
  if (!goal || goal === field.start) return { path: [], reached, cost: 0 };
  const path = [];
  for (let n = goal; n && n !== field.start; n = n.prev) {
    path.push({ x: n.x, z: n.z, top: n.top, bridge: n.bridge, jump: n.jump, drop: n.drop });
  }
  path.reverse();
  return { path, reached, cost: goal.cost };
}
function botEnsurePath(e, gx, gy, gz, opts = {}) {
  const b = e.bot;
  const d = DIFFICULTY[save.difficulty];
  const now = worldTime;
  const id = opts.id !== undefined ? opts.id : -1;
  const interval = opts.planInterval !== undefined ? opts.planInterval : (0.26 + d.reaction * 0.5) * ((b.style && b.style.think) || 1);
  let need = b.pathGoalId !== id || !b.path;
  if (!need) {
    const consumed = b.pathIdx >= b.path.length;
    const moved = b.pathGoal ? Math.hypot(b.pathGoal.x - gx, b.pathGoal.z - gz) : 99;
    const yMoved = b.pathGoal ? Math.abs(b.pathGoal.y - gy) : 99;
    if (consumed) need = now - b.pathAt >= Math.min(interval, 0.2);
    else if (moved > (opts.goalLeash || 1.3) || yMoved > 1.2 || now - b.pathAt >= interval) need = true;
  }
  if (need && b.planCooldown <= 0) {
    const plan = botPlanPath(e, gx, gy, gz, opts);
    b.path = plan.path;
    b.pathIdx = 0;
    b.pathAt = now;
    b.planCooldown = opts.replanMin !== undefined ? opts.replanMin : 0.16;
    b.pathGoalId = id;
    b.pathGoal = { x: gx, y: gy, z: gz };
    b.pathReached = plan.reached;
    b.pathCost = plan.cost;
    b.buildFails = 0;
    return plan;
  }
  return { path: b.path, reached: b.pathReached, cost: b.pathCost };
}
function botPlaceBridgeBlock(e, wy, wx, wz) {
  const b = e.bot;
  const id = botHasBlock(e);
  if (!id) return false;
  const def = ITEMS[id];
  const rec = placeWorldBlock(e, wx, wy, wz, def.blockType, { kind: 'placed', ignoreEntity: e });
  if (!rec) return false;
  botConsumeBlock(e, id);
  e.model.swing = Math.max(e.model.swing, 0.55);
  if (player && Math.hypot(player.x - e.x, player.z - e.z) < 16) {
    sfx.place();
    spawnBlockSparks(wx, wy, wz, def.blockType, 3);
  }
  return true;
}
// returns 1 while actively steering, 0 while waiting in place (mid-bridge
// placement / airborne braking), -1 when there is no path left to follow
function botFollowPath(e, dt, opts = {}) {
  const b = e.bot;
  const path = b.path;
  if (!path || !path.length) { e.wishX = 0; e.wishZ = 0; return -1; }
  if (b.pathIdx < 0) b.pathIdx = 0;
  let wp = path[b.pathIdx];
  while (wp) {
    const dx = wp.x + 0.5 - e.x, dz = wp.z + 0.5 - e.z;
    const d = Math.hypot(dx, dz);
    const dy = e.y - wp.top;
    let advance = false;
    if (wp.jump) {
      if (!e.onGround && d < 0.85) advance = true;
      else if (d < 0.34 && Math.abs(dy) < 1.35) advance = true;
    } else if (wp.drop) {
      if (e.onGround && e.y <= wp.top + 0.28 && d < 0.62) advance = true;
    } else if (d < 0.34 && Math.abs(dy) < 1.35) {
      advance = true;
    }
    if (!advance) break;
    b.pathIdx++;
    wp = path[b.pathIdx];
  }
  if (!wp) { e.wishX = 0; e.wishZ = 0; return -1; }

  // real players don't robot-walk cell centre to cell centre: cut a corner when
  // the following cell is on plain ground and the straight line between is clear
  if (e.onGround && b.pathIdx + 1 < path.length && !wp.bridge && !wp.jump && !wp.drop) {
    const nxt = path[b.pathIdx + 1];
    if (nxt && !nxt.bridge && !nxt.jump && !nxt.drop && Math.abs(nxt.top - wp.top) < 0.6) {
      const ndx = nxt.x + 0.5 - e.x, ndz = nxt.z + 0.5 - e.z;
      const nd = Math.hypot(ndx, ndz);
      if (nd > 0.55 && nd < 2.7) {
        const nux = ndx / nd, nuz = ndz / nd;
        let clear = true;
        for (const s of [0.55, 1.0, 1.45]) {
          const dist = Math.min(s, nd - 0.2);
          if (dist < 0.3) continue;
          if (floorTopAt(e.x + nux * dist, e.z + nuz * dist, e.y, 1.05, 0.68) === null) { clear = false; break; }
        }
        if (clear) { b.pathIdx++; wp = nxt; }
      }
    }
  }

  const cx = wp.x + 0.5, cz = wp.z + 0.5;
  const dx = cx - e.x, dz = cz - e.z;
  const d = Math.hypot(dx, dz) || 1;
  const ux = dx / d, uz = dz / d;

  // bridging: stop on the edge of the current cell, place the next block, walk on
  if (wp.bridge && floorTopAt(cx, cz, e.y, 1.05, 0.72) === null) {
    e.wishX = 0; e.wishZ = 0;
    if (!opts.keepYaw) {
      const wantYaw = Math.atan2(-ux, -uz);
      e.yaw += unitAngleDelta(e.yaw, wantYaw) * Math.min(1, dt * botTurnRate(e, 9));
      e.pitch += (0 - e.pitch) * Math.min(1, dt * 4);
    }
    if (Math.abs(e.y - wp.top) > 0.95) { b.path = null; b.pathGoalId = -98; return -1; }
    if (!e.onGround) return 0;
    if (b.buildCooldown > 0) return 0;
    const fy = Math.round(wp.top) - 1;
    if (world.has(wp.x, fy, wp.z)) { b.buildCooldown = 0.1; return 0; }
    if (botPlaceBridgeBlock(e, fy, wp.x, wp.z)) {
      b.buildCooldown = 0.16;
      b.buildFails = 0;
    } else {
      b.buildFails = (b.buildFails || 0) + 1;
      b.buildCooldown = 0.22;
      if (b.buildFails > 2 || !botHasBlock(e)) {
        b.buildFails = 0;
        b.path = null;
        b.pathGoalId = -99;
        return -1;
      }
    }
    return 0;
  }

  // leap a single-cell gap when there are no blocks for a bridge
  if (wp.jump && floorTopAt(cx, cz, e.y, 1.05, 0.72) === null) {
    if (e.onGround && d < 0.74 && b.jumpCooldown <= 0) {
      e.jumpQueued = true;
      b.jumpCooldown = 0.65;
    }
  }

  const sp = botSpeed(e) * (opts.speedMul || 1);
  let mode = 1;
  const plain = !wp.bridge && !wp.jump && !wp.drop && e.onGround && Math.abs(e.y - wp.top) < 0.6 && opts.weave !== false;
  let vx = ux, vz = uz;
  if (plain && d > 0.45) {
    // slight natural weave + stride rhythm so travel doesn't look like a rail
    b.weavePhase += dt * (2.3 + (b.style.jump || 1) * 0.7);
    const side = Math.sin(b.weavePhase) * 0.13;
    const px = -uz, pz = ux;
    if (Math.abs(side) > 0.02 && safeDirAhead(e, px * Math.sign(side), pz * Math.sign(side), 0.42)) {
      vx += px * side; vz += pz * side;
    }
    const vl = Math.hypot(vx, vz) || 1;
    vx /= vl; vz /= vl;
  }
  // don't sail past the waypoint while airborne
  if (!e.onGround && !wp.jump && d < 0.42) {
    e.wishX = 0; e.wishZ = 0; mode = 0;
  } else {
    e.wishX = vx * sp;
    e.wishZ = vz * sp;
  }
  // hop over a one-block lip in the way
  if (e.onGround && b.jumpCooldown <= 0 && collidesAt(e.x + ux * 0.5, e.y + 0.15, e.z + uz * 0.5)) {
    e.jumpQueued = true;
    b.jumpCooldown = 0.62;
  }
  // (no casual sprint-hops here: on 1-wide bridges a forward hop sails into the
  // gap before the next block goes down, and real players don't want that either)
  if (!opts.keepYaw) {
    const wantYaw = Math.atan2(-ux, -uz);
    e.yaw += unitAngleDelta(e.yaw, wantYaw) * Math.min(1, dt * botTurnRate(e, 8.5));
    e.pitch += (0 - e.pitch) * Math.min(1, dt * 4.5);
  }
  return mode;
}

/* ------------------------ special movement helpers ----------------------- */
function botConsumeBlock(e, id) {
  for (let i = 0; i < HOTBAR_SLOTS; i++) {
    const s = e.hotbar[i];
    if (s && s.id === id && ITEMS[id].type === 'block') {
      s.count -= 1;
      if (s.count <= 0) e.hotbar[i] = null;
      return true;
    }
  }
  return false;
}
function botPillarUp(e) {
  const b = e.bot;
  const id = botHasBlock(e);
  if (!id) return false;
  if (e.onGround && b.jumpCooldown <= 0) {
    e.jumpQueued = true;
    b.jumpCooldown = 0.62;
    b.towerJump = worldTime + 0.42;
    b.climbCooldown = Math.max(b.climbCooldown || 0, 0.5);
    return false;
  }
  if (!e.onGround && b.towerJump && worldTime >= b.towerJump && e.vy < 1.3) {
    const bx = Math.floor(e.x), bz = Math.floor(e.z);
    const by = Math.floor(e.y - 0.55);
    if (!world.has(bx, by, bz) && canPlaceBlockAt(bx, by, bz, e)) {
      const rec = placeWorldBlock(e, bx, by, bz, ITEMS[id].blockType, { kind: 'placed', ignoreEntity: e });
      if (rec) {
        botConsumeBlock(e, id);
        b.towerJump = 0;
        b.climbCooldown = 0.4;
        b.path = null;
        b.pathGoalId = -98;
        if (player && Math.hypot(player.x - e.x, player.z - e.z) < 16) sfx.place();
        spawnBlockSparks(bx, by, bz, ITEMS[id].blockType, 4);
        return true;
      }
    }
    b.towerJump = 0;
    b.climbCooldown = 1.5;
  }
  return false;
}

// Pick a spot around the target from which a sword hit would shove them toward
// a gap (or at least off their current ledge), preferring spots close to us.
function botUpdateStrikeSpot(e, target) {
  const b = e.bot;
  const ty = target.y;
  let bestX = e.x, bestZ = e.z, bestScore = -Infinity;
  const base = Math.atan2(e.z - target.z, e.x - target.x);
  for (let i = 0; i < 8; i++) {
    const ang = base + (i / 8) * TAU;
    const px = target.x + Math.cos(ang) * 1.45;
    const pz = target.z + Math.sin(ang) * 1.45;
    if (floorTopAt(px, pz, ty, 1.25, 1.4) === null) continue;
    const ux = -Math.cos(ang), uz = -Math.sin(ang);
    let score = 0;
    if (floorTopAt(target.x + ux * 1.9, target.z + uz * 1.9, ty, 0.5, 1.2) === null) score += 1.6;
    if (floorTopAt(target.x + ux * 2.8, target.z + uz * 2.8, ty, 0.5, 2.0) === null) score += 0.9;
    score -= Math.hypot(px - e.x, pz - e.z) * 0.32;
    score += Math.cos(ang - base) * 0.2;
    if (score > bestScore) { bestScore = score; bestX = px; bestZ = pz; }
  }
  b.strikeX = bestX;
  b.strikeZ = bestZ;
  b.strikeAt = worldTime + rand(0.35, 0.6);
}

function botFindArrowThreat(e) {
  let best = null, bestT = 0.8;
  for (const p of projectiles) {
    if (!p || p.dead) continue;
    if (p.type !== 'arrow' && p.type !== 'steal') continue;
    if (p.owner === e) continue;
    const vx = p.vx, vy = p.vy, vz = p.vz;
    const sp2 = vx * vx + vy * vy + vz * vz;
    if (sp2 < 36) continue;
    const rx = e.x - p.x, ry = (e.y + 1.02) - p.y, rz = e.z - p.z;
    const t = (rx * vx + ry * vy + rz * vz) / sp2;
    if (t < 0.02 || t > 0.8) continue;
    const ddx = (p.x + vx * t) - e.x, ddz = (p.z + vz * t) - e.z;
    const lateral = Math.hypot(ddx, ddz);
    const radius = p.type === 'arrow' ? 1.05 : 0.9;
    if (lateral > radius) continue;
    if (Math.hypot(rx, rz) > 24) continue;
    if (t < bestT) { bestT = t; best = { t, vx, vz, lateral }; }
  }
  return best;
}
function botPickDodgeDir(e, threat) {
  const fl = Math.hypot(threat.vx, threat.vz) || 1;
  const px = -threat.vz / fl, pz = threat.vx / fl;
  let s = (Math.random() < 0.5 ? -1 : 1) * ((e.bot.strafeDir || 1));
  for (let i = 0; i < 2; i++) {
    const dx = px * s, dz = pz * s;
    if (safeDirAhead(e, dx, dz, 0.55) && safeDirAhead(e, dx, dz, 1.05)) return { x: dx, z: dz };
    s = -s;
  }
  return null;
}
function botTryMoveDir(e, sp, dirs) {
  for (const d of dirs) {
    const l = Math.hypot(d[0], d[1]);
    if (l < 0.01) continue;
    const ux = d[0] / l, uz = d[1] / l;
    if (safeDirAhead(e, ux, uz, 0.5) && safeDirAhead(e, ux, uz, 0.95)) {
      e.wishX = ux * sp; e.wishZ = uz * sp; return true;
    }
  }
  return false;
}
// ring of 16 directions; picks the passable one best matching the wish vector
function botScanMove(e, sp, wantX, wantZ) {
  let bx = 0, bz = 0, best = -Infinity;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU, ux = Math.cos(a), uz = Math.sin(a);
    if (!safeDirAhead(e, ux, uz, 0.5) || !safeDirAhead(e, ux, uz, 0.95)) continue;
    const sc = ux * wantX + uz * wantZ + (safeDirAhead(e, ux, uz, 1.55) ? 0.2 : 0);
    if (sc > best) { best = sc; bx = ux; bz = uz; }
  }
  if (best > -Infinity) { e.wishX = bx * sp; e.wishZ = bz * sp; return true; }
  e.wishX = 0; e.wishZ = 0; return false;
}
function botKiteMove(e, target, dt, speedMul) {
  const b = e.bot;
  const dx = target.x - e.x, dz = target.z - e.z;
  const distXZ = Math.hypot(dx, dz) || 1;
  const nx = dx / distXZ, nz = dz / distXZ;
  const sp = botSpeed(e) * (speedMul || 0.95);
  if (b.strafeTimer <= 0) { b.strafeDir = -b.strafeDir; b.strafeTimer = rand(0.6, 1.2); }
  const tx = -nz * b.strafeDir, tz = nx * b.strafeDir;
  if (botTryMoveDir(e, sp, [
    [-nx, -nz],
    [-nx * 0.76 + tx * 0.65, -nz * 0.76 + tz * 0.65],
    [-nx * 0.76 - tx * 0.65, -nz * 0.76 - tz * 0.65],
    [tx, tz], [-tx, -tz]
  ])) return;
  botScanMove(e, sp, -nx, -nz);
}
function botStrafeMove(e, target, dt, speedMul) {
  const b = e.bot;
  const dx = target.x - e.x, dz = target.z - e.z;
  const distXZ = Math.hypot(dx, dz) || 1;
  const nx = dx / distXZ, nz = dz / distXZ;
  if (b.strafeTimer <= 0) { b.strafeDir = -b.strafeDir; b.strafeTimer = rand(0.65, 1.45); }
  const tx = -nz * b.strafeDir, tz = nx * b.strafeDir;
  const sp = botSpeed(e) * (speedMul || 0.6);
  if (!botTryMoveDir(e, sp, [
    [tx, tz], [-tx, -tz],
    [tx * 0.75 - nx * 0.55, tz * 0.75 - nz * 0.55],
    [tx * 0.75 + nx * 0.55, tz * 0.75 + nz * 0.55],
    [-nx, -nz], [nx, nz]
  ])) {
    botScanMove(e, sp, tx, tz);
  }
  if (e.onGround && b.jumpCooldown <= 0 && Math.random() < dt * 0.3) {
    e.jumpQueued = true; b.jumpCooldown = rand(1.1, 2.0);
  }
}

/* ------------------------------- targeting ------------------------------- */
function botThink(bot) {
  const d = DIFFICULTY[save.difficulty];
  const b = bot.bot;
  if (!b) return;
  botPerceive(bot);
  const style = botStyle(bot);
  const now = worldTime;
  const field = botCostField(bot);
  const hasRanged = botHasRanged(bot);
  let best = null, bestScore = Infinity;
  for (const t of entities) {
    if (!t.alive || t === bot || t.attract) continue;
    // only rivals this bot has actually seen or heard (and still remembers)
    const k = b.known[t.id];
    if (!k || now - k.at > 8) continue;
    const kx = k.x, ky = k.y, kz = k.z;
    const distXZ = Math.hypot(kx - bot.x, kz - bot.z);
    const dy = ky - bot.y;
    // cheapest reachable cell in or around where the target was last seen
    let pathCost = Infinity;
    const tcx = Math.floor(kx), tcz = Math.floor(kz);
    for (let ox = -1; ox <= 1; ox++) {
      for (let oz = -1; oz <= 1; oz++) {
        const node = field.nodes.get((tcx + ox) + ',' + (tcz + oz));
        if (!node || Math.abs(node.top - ky) > 2.3) continue;
        const cellD = Math.hypot(node.x + 0.5 - kx, node.z + 0.5 - kz);
        const c = node.cost + cellD * 0.9;
        if (c < pathCost) pathCost = c;
      }
    }
    const reachable = pathCost < Infinity;
    let score;
    if (reachable) score = pathCost * 0.85;
    else score = distXZ * 1.15 + 15 + Math.max(0, Math.abs(dy) - 2) * 2;
    score += distXZ * (0.16 / (style.aggro || 1));
    if (b.attacker === t && b.attackerTimer > 0) score -= 4.2 * (0.7 + 0.3 * (style.aggro || 1));
    if (t.hp <= 7) score -= 1.5 * (style.loot || 1);
    if (t === player) score -= 0.35;
    const fresh = now - k.at < 0.55;
    if (!fresh) score += 2.0; // a stale sighting is less urgent than a fresh one
    // snipers love a clean long shot, but not being crowded
    if (hasRanged && fresh && (style.ranged || 1) > 1.15 && distXZ > 4 && distXZ < 22 && botLOS(bot, kx, ky + 1.05, kz)) {
      score -= 3.4 * ((style.ranged || 1) - 0.65);
      if (distXZ < 3.6) score += 1.8;
    }
    // tricksters like clustered rivals to bomb
    if ((style.special || 1) > 1.25 && fresh) {
      let clump = 0;
      for (const o of entities) if (o.alive && o !== t && !o.attract && Math.hypot(o.x - kx, o.z - kz) < 3.4) clump++;
      if (clump > 0) score -= clump * 1.2;
    }
    // cautious builders prefer fights closer to solid ground
    if ((style.build || 1) > 1.15 && reachable) score += distXZ * 0.04;
    // spread out: don't dogpile a rival another bot is already hunting
    let rivals = 0;
    for (const o of bots) {
      if (o === bot || !o.alive || !o.bot) continue;
      if (o.bot.target === t && Math.hypot(o.x - bot.x, o.z - bot.z) > 2.5) rivals++;
    }
    if (rivals > 0) score += rivals * ((2.6 + 0.5 * d.dodge) / (style.aggro || 1));
    if (!reachable && !hasRanged) score += 14;
    if (dy > 2.2) score += (dy - 2.2) * 2.2;
    if (score < bestScore) { bestScore = score; best = t; }
  }
  if (best !== b.target) {
    b.target = best;
    if (best) {
      // spotting a rival takes a beat before the swings and arrows start flying
      b.acquireAt = now;
      b.reactTimer = (0.12 + d.reaction) * rand(0.8, 1.3) * (style.react || 1);
      b.path = null; b.pathGoalId = -1;
      b.hunt = null;
    }
  }
  b.thinkTimer = rand(d.thinkMin, d.thinkMax) * (style.think || 1);
}

/* Bot inventory management: when a bot's hotbar is full and fresh loot arrives,
   kick out the least useful non-essential stack so blocks and weapons keep flowing. */
function botItemValue(e, slot) {
  if (!slot) return 0;
  const def = ITEMS[slot.id];
  if (!def) return 0;
  if (def.type === 'block') return 120;
  if (def.type === 'totem') return 95;
  if (def.type === 'sword') return slot.id === botBestSword(e) ? 85 : 32;
  if (def.type === 'bow') return 72;
  if (def.type === 'floor') return 64;
  if (def.type === 'updraft') return 60;
  if (def.type === 'snowdash') return 48;
  if (def.type === 'bomb' || def.type === 'remote') return 54;
  if (def.type === 'steal') return 42;
  if (def.type === 'food') return e.hp < 13 ? 58 : 36;
  if (def.type === 'potion') return 30;
  return 22;
}
function botMakeRoomFor(e, incomingId) {
  const nd = ITEMS[incomingId];
  if (!nd) return false;
  const incomingVal = nd.type === 'block' ? 118 : nd.type === 'totem' ? 92 : nd.type === 'sword' ? 56 :
    nd.type === 'bow' ? 70 : nd.type === 'floor' || nd.type === 'updraft' ? 60 : nd.type === 'bomb' || nd.type === 'remote' ? 52 :
    nd.type === 'food' ? 40 : 30;
  let worst = -1, worstVal = Infinity;
  for (let i = 0; i < HOTBAR_SLOTS; i++) {
    const s = e.hotbar[i];
    if (!s) return true;
    const v = botItemValue(e, s);
    if (v < worstVal) { worstVal = v; worst = i; }
  }
  if (worst < 0 || worstVal + 10 > incomingVal) return false;
  e.hotbar[worst] = null;
  return true;
}

/* --------------------- idle searching & human pacing -------------------- */
function botLookScan(e, dt) {
  const b = e.bot;
  const d = DIFFICULTY[save.difficulty];
  if (b.scanLeft <= 0) {
    b.scanLeft = rand(0.75, 1.7) * (0.82 + 0.18 * (b.style.think || 1));
    const roll = Math.random();
    let want;
    if (b.hunt && roll < 0.55) want = botFacingYaw(e, b.hunt.x, b.hunt.z);
    else if (roll < 0.82) want = botFacingYaw(e, 0, 0) + rand(-0.55, 0.55);
    else want = e.yaw + rand(-1.5, 1.5);
    b.scanYaw = want;
  }
  const diff = unitAngleDelta(e.yaw, b.scanYaw);
  const maxStep = (1.45 + (1 - d.reaction) * 1.35) * dt * ((b.turnRate || 1));
  e.yaw += clamp(diff, -maxStep, maxStep);
  e.pitch += (Math.sin(worldTime * 1.25 + e.id) * 0.075 - e.pitch) * Math.min(1, dt * 4);
  if (b.hopAt <= 0) {
    b.hopAt = rand(1.5, 4.0) / Math.max(0.55, (b.style.jump || 1) * 0.75);
    if (e.onGround && b.jumpCooldown <= 0) { e.jumpQueued = true; b.jumpCooldown = rand(1.1, 2.2); }
  }
}
function botPickPatrolGoal(e) {
  const b = e.bot;
  let gx = null, gz = null;
  const rivals = [];
  for (const t of entities) if (t.alive && t !== e && !t.attract) rivals.push(t);
  if (rivals.length && Math.random() < 0.72) {
    // scouting: head toward another tower where rivals spawned (not their live position)
    const opts = rivals.filter((t) => Math.hypot(t.spawnX - e.x, t.spawnZ - e.z) > 2.8);
    if (opts.length) { const pick = choice(opts); gx = pick.spawnX; gz = pick.spawnZ; }
  }
  if (gx === null) {
    const opts = arena.centers.filter((c) => Math.hypot(c.wx - e.spawnX, c.wz - e.spawnZ) > 3.2 && Math.hypot(c.wx - e.x, c.wz - e.z) > 2.4);
    if (opts.length) { const c = choice(opts); gx = c.wx; gz = c.wz; }
  }
  if (gx === null) { gx = e.x; gz = e.z; }
  b.patrolX = gx; b.patrolZ = gz; b.patrolY = TOP_Y;
  b.patrolDur = rand(2.2, 4.6);
  b.path = null; b.pathGoalId = -1;
}
function botIdleBrain(e, dt) {
  const b = e.bot;
  // 1) investigate the spot where the target was last seen
  if (b.hunt) {
    b.huntAt -= dt;
    const hd = Math.hypot(b.hunt.x - e.x, b.hunt.z - e.z);
    if (hd < 1.5 || b.huntAt <= 0) {
      b.hunt = null;
    } else {
      const plan = botEnsurePath(e, b.hunt.x, b.hunt.y, b.hunt.z, { stopDist: 1.25, yTol: 2.6, id: -4, planInterval: 0.45 });
      if (plan.reached) {
        const mode = botFollowPath(e, dt, { speedMul: 0.92 });
        if (mode < 0) b.hunt = null;
        else if (mode === 1) { botFacePoint(e, b.hunt.x, b.hunt.y + 1.05, b.hunt.z, dt, botTurnRate(e, 7.5)); return; }
        else { botLookScan(e, dt); return; }
      } else {
        b.hunt = null;
      }
    }
  }
  // 2) wander toward another tower to look for rivals / a better vantage
  if (b.patrolDur > 0) {
    b.patrolDur -= dt;
    const plan = botEnsurePath(e, b.patrolX, b.patrolY, b.patrolZ, { stopDist: 1.35, yTol: 2.6, id: -5, planInterval: 0.55 });
    if (plan.reached) {
      const mode = botFollowPath(e, dt, { speedMul: 0.8 });
      if (mode < 0) { b.patrolDur = 0; b.patrolAt = Math.min(b.patrolAt, rand(0.6, 1.2)); }
      else if (mode === 0) botLookScan(e, dt);
      if (b.patrolDur > 0) return;
    } else {
      b.patrolDur = 0;
      b.patrolAt = Math.min(b.patrolAt, rand(0.6, 1.2));
    }
  }
  // 3) look around, hop a little, and soon pick another tower to check
  if (b.patrolAt <= 0) {
    botPickPatrolGoal(e);
    b.patrolAt = rand(2.6, 5.4);
  }
  e.wishX = 0; e.wishZ = 0;
  botLookScan(e, dt);
}

/* --------------------------------- bot tick ------------------------------- */
function updateBot(e, dt) {
  const b = e.bot;
  if (b.wasKnocked > 0) b.wasKnocked = Math.max(0, b.wasKnocked - dt);
  if (e.knockTimer > 0 && e.bot) b.wasKnocked = 0.95;
  updateBotBrain(e, dt);

  // knocked into the air: steer back over the nearest arena-height floor instead of
  // drifting helplessly off the edge (only after a real hit, never during normal hops)
  if (e.alive && b.wasKnocked > 0 && !e.onGround && e.knockTimer <= 0 && e.vy < 2.6 && e.y > TOP_Y - 1.3 && e.y < TOP_Y + 5 && !b.panicTimer) {
    const cx = Math.floor(e.x), cz = Math.floor(e.z);
    let best = null, bestD = 3.4;
    for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) {
      const bx = cx + dx, bz = cz + dz;
      if (!world.has(bx, TOP_Y - 1, bz)) continue;
      const px = bx + 0.5, pz = bz + 0.5;
      const d = Math.hypot(px - e.x, pz - e.z);
      if (d < bestD) { bestD = d; best = { x: px, z: pz }; }
    }
    if (best) {
      const dx = best.x - e.x, dz = best.z - e.z, l = Math.hypot(dx, dz);
      if (l > 0.3) {
        const sp = botSpeed(e) * 1.1;
        e.wishX = (dx / l) * sp; e.wishZ = (dz / l) * sp;
        e.yaw += unitAngleDelta(e.yaw, Math.atan2(-dx, -dz)) * Math.min(1, dt * botTurnRate(e, 10));
      } else { e.wishX = 0; e.wishZ = 0; }
    }
  }
}

function updateBotBrain(e, dt) {
  const b = e.bot;
  const d = DIFFICULTY[save.difficulty];
  const style = botStyle(e);
  if (e.attract) {
    e.wishX = 0; e.wishZ = 0;
    return;
  }
  if (!e.alive) return;
  if (matchState === 'countdown') { e.wishX = 0; e.wishZ = 0; return; }

  b.thinkTimer -= dt; b.attackerTimer -= dt; b.strafeTimer -= dt;
  b.recoverCooldown -= dt; b.buildCooldown -= dt; b.dashCooldown -= dt; b.eatCooldown -= dt;
  b.jumpCooldown -= dt; b.bombAt -= dt; b.remoteAt -= dt; b.stealAt -= dt; b.panicTimer -= dt;
  b.planCooldown -= dt; b.climbCooldown = (b.climbCooldown || 0) - dt;
  b.dodgeAt = (b.dodgeAt || 0) - dt;
  b.reactTimer = Math.max(0, b.reactTimer - dt);
  b.seeAt -= dt; b.scanLeft -= dt; b.patrolAt -= dt; b.hopAt -= dt;

  // chest desire bookkeeping (personality-dependent)
  if (!chestState || chestState.opened) { b.chestRolled = false; b.goChest = false; }
  else if (!b.chestRolled) {
    b.chestRolled = true;
    b.goChest = botBlockCount(e) >= 2 && Math.random() < Math.min(0.95, 0.76 * (style.chest || 1));
  }

  // match start: look around / hop a little instead of standing like a statue
  if (matchTime < (b.wakeAt || 0)) {
    e.wishX = 0; e.wishZ = 0;
    if (b.seeAt <= 0) { b.seeAt = 0.08; botPerceive(e); }
    botLookScan(e, dt);
    return;
  }

  // quick perception sweep — only what is actually in view / earshot
  if (b.seeAt <= 0) { b.seeAt = 0.08; botPerceive(e); }

  if (b.thinkTimer <= 0) {
    botThink(e);
    if (b.target && !b.goChest) botQuaff(e);
  }

  // emergency recovery while falling below the arena.
  // Only bother when the save can actually get us back to arena height —
  // otherwise a bot could hover in the pit on floor-creator platforms forever.
  if (e.vy < -0.5 && e.y < TOP_Y - 0.35 && b.recoverCooldown <= 0) {
    const catchTop = floorTopAt(e.x, e.z, e.y - 0.1, 0.7, 4.5);
    if (catchTop === null || e.y < lavaY + 2.5) {
      if (hasItem(e, 'floor_creator') && e.y > TOP_Y - 1.95) {
        if (botUseById(e, 'floor_creator')) { b.recoverCooldown = 0.75; b.path = null; return; }
      }
      if (hasItem(e, 'updraft') && e.y < TOP_Y - 1.0 && e.y > TOP_Y - 3.4 && e.vy < -4) {
        if (botUseById(e, 'updraft')) { b.recoverCooldown = 0.9; return; }
      }
      if (hasItem(e, 'snowdash') && b.dashCooldown <= 0 && e.y < TOP_Y - 0.8 && e.y > TOP_Y - 1.3) {
        let nearest = null, nd = Infinity;
        for (const c of arena.centers) {
          const dd = Math.hypot(c.wx - e.x, c.wz - e.z);
          if (dd < nd) { nd = dd; nearest = c; }
        }
        if (nearest && nd < 7.5 && nd > 0.8) {
          e.yaw = Math.atan2(-(nearest.wx - e.x), -(nearest.wz - e.z));
          e.pitch = 0.05;
          if (botUseById(e, 'snowdash')) { b.dashCooldown = 1.8; b.recoverCooldown = 0.9; return; }
        }
      }
    }
  }

  // detect primed bombs and scramble to the safest reachable direction
  let threatBomb = null, threatDist = Infinity;
  for (const p of projectiles) {
    if (p.type !== 'bomb' || p.dead) continue;
    const left = p.fuse - p.age;
    if (left < 0.05 || left > 1.9) continue;
    const dd = Math.hypot(p.x - e.x, p.z - e.z);
    if (dd < 4.9 && Math.abs(p.y - (e.y + 0.9)) < 3.8 && dd < threatDist) { threatDist = dd; threatBomb = p; }
  }
  if (threatBomb) {
    const awayX = e.x - threatBomb.x, awayZ = e.z - threatBomb.z;
    const al = Math.hypot(awayX, awayZ);
    const baseX = al > 0.05 ? awayX / al : rand(-1, 1), baseZ = al > 0.05 ? awayZ / al : rand(-1, 1);
    let esc = null, escScore = -Infinity;
    for (let i = 0; i < 16; i++) {
      const off = (i / 16) * TAU;
      const dx = Math.cos(off), dz = Math.sin(off);
      if (!safeDirAhead(e, dx, dz, 0.6) || !safeDirAhead(e, dx, dz, 1.25)) continue;
      const score = dx * baseX + dz * baseZ + (safeDirAhead(e, dx, dz, 2.1) ? 0.4 : 0);
      if (score > escScore) { escScore = score; esc = { x: dx, z: dz }; }
    }
    const fuseLeft = threatBomb.fuse - threatBomb.age;
    b.panicTimer = Math.max(b.panicTimer, Math.min(1.9, fuseLeft + 0.05));
    if (esc) { b.panicX = esc.x; b.panicZ = esc.z; } else { b.panicX = 0; b.panicZ = 0; }
    if (e.onGround && b.jumpCooldown <= 0) { e.jumpQueued = true; b.jumpCooldown = 0.5; }
  }
  if (b.panicTimer > 0) {
    if (b.panicX || b.panicZ) {
      e.wishX = b.panicX * botSpeed(e) * 1.12;
      e.wishZ = b.panicZ * botSpeed(e) * 1.12;
      const yaw = Math.atan2(-e.wishX, -e.wishZ);
      e.yaw += unitAngleDelta(e.yaw, yaw) * Math.min(1, dt * botTurnRate(e, 11));
      if (e.onGround && b.jumpCooldown <= 0 && Math.random() < 0.06) { e.jumpQueued = true; b.jumpCooldown = 0.7; }
    } else { e.wishX = 0; e.wishZ = 0; }
    e.pitch += (0 - e.pitch) * Math.min(1, dt * 8);
    return;
  }

  // read incoming arrows/steal balls and side-step (or hop) out of their path
  if (worldTime >= (b.dodgeUntil || 0) && b.dodgeAt <= 0) {
    const threat = botFindArrowThreat(e);
    if (threat && Math.random() < d.dodge) {
      const dir = botPickDodgeDir(e, threat);
      if (dir) {
        b.dodgeX = dir.x; b.dodgeZ = dir.z;
        b.dodgeUntil = worldTime + 0.3 + threat.t * 0.35;
        b.dodgeAt = 0.55;
        if (e.onGround && b.jumpCooldown <= 0 && Math.random() < 0.55) { e.jumpQueued = true; b.jumpCooldown = 0.8; }
      }
    }
  }

  // heal up
  botEat(e);

  // keep target memory in sync; drop targets that slipped away too long ago
  let target = b.target;
  if (target && !target.alive) { botThink(e); target = b.target; }
  if (target) {
    const k = b.known[target.id];
    const lostFor = k ? worldTime - k.at : 99;
    const mem = 1.35 + d.reaction * 2.0 + ((style.caution || 1) - 0.9) * 1.2;
    if (!k || lostFor > mem) {
      if (k) {
        // remember where they were last seen, then go check it out
        b.hunt = { x: k.x, y: k.y, z: k.z };
        b.huntAt = rand(2.6, 3.8);
        b.path = null; b.pathGoalId = -1;
      }
      b.target = null; target = null;
      b.thinkTimer = Math.min(b.thinkTimer, 0.18);
    }
  }
  if (target) {
    const k = b.known[target.id];
    if (k) { b.ghost.x = k.x; b.ghost.y = k.y; b.ghost.z = k.z; b.ghost.vx = k.vx; b.ghost.vz = k.vz; }
    b.visible = !!(k && worldTime - k.at < 0.3);
  } else {
    b.visible = false;
  }

  // lured to the supply chest? only commit if a full route exists
  if (b.goChest && chestState && !chestState.opened && (e.y > TOP_Y - 3.5)) {
    const cd = Math.hypot(chestState.x - e.x, chestState.z - e.z);
    const tpx = target ? (b.visible ? target.x : b.ghost.x) : 0;
    const tpz = target ? (b.visible ? target.z : b.ghost.z) : 0;
    const enemyClose = target && Math.hypot(tpx - e.x, tpz - e.z) < 2.8;
    if (!enemyClose) {
      if (cd < 1.35 && Math.abs(e.y - TOP_Y) < 1.7) {
        e.wishX = 0; e.wishZ = 0;
        botFacePoint(e, chestState.x, TOP_Y + 0.6, chestState.z, dt, botTurnRate(e, 8));
        return;
      }
      const plan = botEnsurePath(e, chestState.x, TOP_Y, chestState.z, { stopDist: 0.95, yTol: 2.3, id: -2, planInterval: 0.5 });
      if (!plan.reached) {
        b.goChest = false;
      } else {
        const mode = botFollowPath(e, dt, { speedMul: 1.0 });
        if (mode > 0) botFacePoint(e, chestState.x, TOP_Y + 0.6, chestState.z, dt, botTurnRate(e, 8.5));
        return;
      }
    }
  }

  if (!target) {
    // nobody in sight: scan, patrol to another tower, or investigate a last sighting
    botIdleBrain(e, dt);
    return;
  }

  const visible = b.visible;
  const ghost = b.ghost;
  const tp = visible ? target : ghost;
  const dx = tp.x - e.x, dz = tp.z - e.z;
  const distXZ = Math.hypot(dx, dz);
  const dy = tp.y - e.y;
  const dist3D = Math.hypot(dx, dy, dz);
  const speed = botSpeed(e);
  const swordId = botBestSword(e);
  const hasBow = hasItem(e, 'bow');
  const hasBomb = hasItem(e, 'bouncy_bomb');
  const hasRemote = hasItem(e, 'remote_charge');
  const hasSteal = hasItem(e, 'steal_ball');
  const noSword = !swordId;
  const hasAnyRanged = hasBow || hasBomb || hasRemote || hasSteal;
  const dodgeActive = worldTime < (b.dodgeUntil || 0);
  b.engaged = false;

  // human-like aiming: only release an attack once turned toward the target,
  // after the short spot-reaction beat, and while actually able to see them
  const reactReady = b.reactTimer <= 0;
  const aimErr = botFacingError(e, tp.x, tp.y + 1.02, tp.z);
  const canShoot = visible && reactReady && aimErr < 0.17;
  const canLob = visible && reactReady && aimErr < 0.34;
  const canStrike = visible && reactReady && aimErr < (dist3D < 1.8 ? 0.44 : 0.3);
  const styleSpecial = style.special || 1;
  const styleRanged = style.ranged || 1;

  // ---- special attacks first, while facing the target ----
  if (hasBomb && canLob && distXZ > 4.4 && distXZ < 15 && b.bombAt <= 0 && e.attackCooldown <= 0 &&
      Math.random() < dt * (3.2 + d.specialChance * 4) * styleSpecial && botCheckLOS(e, tp)) {
    if (botThrowBomb(e, tp)) b.engaged = true;
  }
  if (hasRemote && canLob && (!e.remote || e.remote.dead) && distXZ > 4.5 && distXZ < 16 && b.remoteAt <= 0 && e.attackCooldown <= 0 &&
      Math.random() < dt * (2.4 + d.specialChance * 3) * styleSpecial && botCheckLOS(e, tp)) {
    if (botThrowRemote(e, tp)) b.engaged = true;
  }
  if (hasBow && canShoot && distXZ > 2.7 && distXZ < (styleRanged > 1.15 ? 22 : 17.5) && e.attackCooldown <= 0 &&
      Math.random() < dt * (4.0 + d.specialChance * 2.5) * styleRanged && botCheckLOS(e, tp)) {
    if (botShootBow(e, tp)) b.engaged = true;
  }
  if (hasSteal && canShoot && distXZ > 2.3 && distXZ < 10 && b.stealAt <= 0 && e.attackCooldown <= 0 &&
      Math.random() < dt * 2.2 * styleSpecial && botCheckLOS(e, tp)) {
    if (botThrowSteal(e, tp)) { b.stealAt = rand(2.6, 5.5); b.engaged = true; }
  }
  if (hasItem(e, 'snowdash') && visible && reactReady && aimErr < 0.38 && b.dashCooldown <= 0 && e.attackCooldown <= 0 &&
      distXZ > 1.0 && distXZ < 3.3 && Math.abs(dy) < 1.8 &&
      Math.random() < dt * (1.6 + d.specialChance * 1.6) * styleSpecial) {
    const nx = dx / distXZ, nz = dz / distXZ;
    if (floorTopAt(e.x + nx * 3.2, e.z + nz * 3.2, e.y, 1.25, 1.6) !== null) {
      if (botUseById(e, 'snowdash')) { b.dashCooldown = 2.4; b.engaged = true; }
    }
  }
  if (swordId && canStrike && dist3D < 3.45 && Math.abs(dy) < 3.4 && e.attackCooldown <= 0) {
    if (botUseBestSword(e)) b.engaged = true;
  }

  // ---- dodge override: quick side-step out of a projectile's path ----
  if (dodgeActive) {
    if (safeDirAhead(e, b.dodgeX, b.dodgeZ, 0.45)) {
      e.wishX = b.dodgeX * speed * 1.18;
      e.wishZ = b.dodgeZ * speed * 1.18;
      botFacePoint(e, tp.x, tp.y + 1.02, tp.z, dt, botTurnRate(e, 11));
      return;
    }
    b.dodgeUntil = 0;
  }

  // ---- close-range sword dance: circle, hold a strike angle, shove toward gaps ----
  if (swordId && visible && dist3D < 3.5 && Math.abs(dy) < 3.4) {
    if (b.strafeTimer <= 0) { b.strafeDir = -b.strafeDir; b.strafeTimer = rand(0.65, 1.55); }
    if (worldTime >= (b.strikeAt || 0)) botUpdateStrikeSpot(e, tp);
    const nx = distXZ > 0.01 ? dx / distXZ : 1, nz = distXZ > 0.01 ? dz / distXZ : 0;
    const perpX = -nz * b.strafeDir, perpZ = nx * b.strafeDir;
    if (b.retreatUntil > worldTime && e.hp <= 11.5) {
      botKiteMove(e, tp, dt, 1.0);
    } else {
      let mx = 0, mz = 0;
      const sdx = b.strikeX - e.x, sdz = b.strikeZ - e.z, sd = Math.hypot(sdx, sdz);
      if (sd > 0.32) { mx += (sdx / sd) * 0.95; mz += (sdz / sd) * 0.95; }
      mx += perpX * 0.5; mz += perpZ * 0.5;
      if (distXZ > 2.35) { mx += nx * 0.9; mz += nz * 0.9; }
      else if (distXZ < 1.25) { mx -= nx * 0.55; mz -= nz * 0.55; }
      const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
      if (safeDirAhead(e, mx, mz, 0.5) && safeDirAhead(e, mx, mz, 0.92)) {
        e.wishX = mx * speed * 0.88; e.wishZ = mz * speed * 0.88;
      } else if (safeDirAhead(e, perpX, perpZ, 0.5) && safeDirAhead(e, perpX, perpZ, 0.92)) {
        e.wishX = perpX * speed * 0.85; e.wishZ = perpZ * speed * 0.85;
      } else if (safeDirAhead(e, -perpX, -perpZ, 0.5) && safeDirAhead(e, -perpX, -perpZ, 0.92)) {
        e.wishX = -perpX * speed * 0.85; e.wishZ = -perpZ * speed * 0.85;
      } else if (safeDirAhead(e, -nx, -nz, 0.45)) {
        e.wishX = -nx * speed * 0.7; e.wishZ = -nz * speed * 0.7;
      } else {
        botScanMove(e, speed * 0.75, mx, mz);
      }
    }
    if (e.onGround && b.jumpCooldown <= 0 && Math.random() < dt * d.dodge * 0.9 * (style.jump || 1)) {
      e.jumpQueued = true; b.jumpCooldown = rand(0.9, 1.7);
    }
    botFacePoint(e, tp.x, tp.y + 1.02, tp.z, dt, botTurnRate(e, 11));
    return;
  }

  // ---- no sword in hand: keep distance, plink with ranged tools, or just evade ----
  if (noSword) {
    const kiteDist = (hasAnyRanged ? 4.9 : 5.4) * (style.kite || 1);
    const wanderDist = (hasAnyRanged ? 11.5 : 7.8) * (0.85 + 0.15 * (style.ranged || 1));
    const near = distXZ < kiteDist || (b.retreatUntil > worldTime && distXZ < 6.2);
    const approach = distXZ > wanderDist || (hasAnyRanged && !botCheckLOS(e, tp));
    let pathFollowing = false;
    if (near) {
      botKiteMove(e, tp, dt, 0.98);
    } else if (approach) {
      pathFollowing = true;
      botEnsurePath(e, tp.x, tp.y, tp.z, {
        stopDist: hasAnyRanged ? 7.5 : 5.2, yTol: 2.5, id: target.id
      });
      const mode = botFollowPath(e, dt, { speedMul: 1.0 });
      if (mode < 0) botStrafeMove(e, tp, dt, 0.78);
      else if (mode === 0) { pathFollowing = true; }
    } else {
      botStrafeMove(e, tp, dt, 0.66);
    }
    if (visible || !pathFollowing) botFacePoint(e, tp.x, tp.y + 1.05, tp.z, dt, botTurnRate(e, 10));
    return;
  }

  // ---- mid-flight pillar climb ----
  if (b.towerJump && !e.onGround) {
    e.wishX = 0; e.wishZ = 0;
    botPillarUp(e);
    botFacePoint(e, tp.x, tp.y + 1.02, tp.z, dt, botTurnRate(e, 10));
    return;
  }
  // target clearly above and we can't walk up to them: build a step underfoot.
  // Only for a genuine ledge (not a rival who is mid-hop), otherwise two bots
  // just keep pillaring up after each other's jumps and strand themselves.
  if (dy > 1.8 && distXZ < 6.5 && botHasBlock(e) && (visible ? target.onGround : true) &&
      (!b.pathReached || (b.path && b.path.length === 0 && dy > 1.8)) &&
      b.climbCooldown <= 0 && e.onGround && b.jumpCooldown <= 0) {
    e.wishX = 0; e.wishZ = 0;
    b.path = null; b.pathGoalId = -98;
    botPillarUp(e);
    b.climbCooldown = 0.55;
    botFacePoint(e, tp.x, tp.y + 1.02, tp.z, dt, botTurnRate(e, 10));
    return;
  }

  // ---- retreat to heal ----
  if (b.retreatUntil > worldTime && distXZ < 5.5) {
    botKiteMove(e, tp, dt, 1.0);
    botFacePoint(e, tp.x, tp.y + 1.02, tp.z, dt, botTurnRate(e, 10));
    return;
  }

  // ---- chase / approach along the planned route ----
  const stopDist = swordId ? 2.1 : (hasBow ? 7.2 : 2.1);
  botEnsurePath(e, tp.x, tp.y, tp.z, { stopDist, yTol: 2.5, id: target.id });
  const follow = botFollowPath(e, dt, { speedMul: 1.0 });
  if (follow < 0) {
    // no route right now (out of blocks to bridge the gap, or already at the
    // closest reachable cell): keep circling and firing instead of freezing
    if (distXZ < 4.8) botKiteMove(e, tp, dt, 0.95);
    else botStrafeMove(e, tp, dt, 0.68);
  }
  if (visible || follow < 0) botFacePoint(e, tp.x, tp.y + 1.02, tp.z, dt, botTurnRate(e, 9));
}

/* --------------------------- voxel humanoid update ----------------------- */
function updateHumanoid(e, dt) {
  const m = e.model;
  const root = e.root;
  root.position.set(e.x, e.y, e.z);
  root.rotation.y = e.yaw;
  refreshHeldProp(e);

  const speed = Math.hypot(e.vx, e.vz);
  const moving = speed > 0.35 && e.alive;
  const amp = clamp(speed / 4.2, 0, 1.25);
  if (moving && e.onGround) e.stepPhase += dt * (5.5 + speed * 1.55);
  else if (moving) e.stepPhase += dt * 4.2;

  // limbs
  const swingLeg = moving ? Math.sin(e.stepPhase) * 0.72 * amp : 0;
  if (e.onGround) {
    m.legL.rotation.x = swingLeg;
    m.legR.rotation.x = -swingLeg;
    m.armL.rotation.x = -swingLeg * 0.72;
  } else {
    // airborne pose
    m.legL.rotation.x = approach(m.legL.rotation.x, -0.45, dt * 6);
    m.legR.rotation.x = approach(m.legR.rotation.x, 0.35, dt * 6);
    m.armL.rotation.x = approach(m.armL.rotation.x, -0.9, dt * 6);
  }

  // attack swing
  if (m.swing > 0) m.swing = Math.max(0, m.swing - dt * 4.4);
  const sw = Math.sin(m.swing * Math.PI);
  const attackPose = -2.25 * sw;
  if (m.swing > 0) {
    m.armR.rotation.x = attackPose - 0.15;
    m.armR.rotation.z = -0.25 * sw;
  } else {
    m.armR.rotation.x = approach(m.armR.rotation.x, (moving && e.onGround) ? swingLeg * 0.72 : (e.isPlayer ? 0 : -0.15), dt * 10);
    m.armR.rotation.z = approach(m.armR.rotation.z, 0, dt * 8);
  }

  // body bob + tiny lean
  const bob = moving && e.onGround ? Math.abs(Math.sin(e.stepPhase)) * 0.045 * amp : 0;
  m.body.position.y = bob;
  m.body.rotation.x = clamp(speed * 0.012, 0, 0.08) + (e.onGround ? 0 : -0.05);
  m.armL.rotation.z = 0.05;
  m.armR.rotation.z = m.armR.rotation.z || -0.05;

  // invulnerability shimmer / revive flicker
  if (e.invuln > 0) {
    root.visible = e.alive && (Math.floor(worldTime * 18) % 2 === 0 || e.invuln < 0.15);
  } else {
    root.visible = e.alive;
  }

  // damage flash via emissive tint
  const flashOn = e.hurtFlash > 0;
  if (flashOn !== !!m._flashOn) {
    m._flashOn = flashOn;
    for (const mat of m.mats) {
      if (mat && mat.emissive) {
        if (flashOn) { mat.emissive.setHex(0xff2233); mat.emissiveIntensity = 0.85; }
        else { mat.emissive.setHex(0x000000); mat.emissiveIntensity = 1; }
      }
    }
  }

  // nameplate health bar
  if (e.nameplate) {
    e.hpBarTimer -= dt;
    if (e.hpBarDirty || e.hpBarTimer <= 0) {
      e.nameplate.draw(e.hp, e.maxHp, false);
      e.hpBarDirty = false;
      e.hpBarTimer = 0.22;
    }
    const camD = camera ? camera.position.distanceTo(root.position) : 20;
    e.nameplate.sprite.visible = e.alive && camD < 42;
    // keep plates upright & legible at distance
    const s = clamp(camD / 14, 0.7, 1.35);
    e.nameplate.sprite.scale.set(2.9 * s, 0.725 * s, 1);
  }
}
/* ==========================================================================
   08 · events, loot distribution and per-frame simulation
   ========================================================================== */

const EVENT_DEFS = {
  chest:       { title: 'SUPPLY CHEST',  sub: 'First to the golden platform grabs top-tier loot!', tone: '',        icon: 'chest',        duration: 26 },
  double:      { title: 'DOUBLE LOOT',   sub: 'Loot is dropping twice as fast!',                   tone: 'tone-cyan', icon: 'double',       duration: 15 },
  jump:        { title: 'JUMP BOOST',    sub: 'Everyone jumps higher. Go bounce on someone!',     tone: 'tone-green', icon: 'jump',        duration: 14 },
  lava:        { title: 'RISING LAVA',   sub: 'The lava is climbing. Get off the low ground!',    tone: 'tone-orange', icon: 'lava',       duration: 24 },
  bombardment: { title: 'BOMBARDMENT',   sub: 'Primed bombs at everyone\'s feet — RUN!',           tone: 'tone-red',  icon: 'bouncy_bomb', duration: 8 }
};

function showEventBanner(type, title, sub, tone, icon, duration) {
  const b = $('event-banner');
  if (!b) return;
  b.className = 'event-banner' + (tone ? ' ' + tone : '');
  $('event-banner-icon').innerHTML = icon;
  $('event-banner-title').textContent = title;
  $('event-banner-sub').textContent = sub;
  $('event-banner-timer').textContent = Math.ceil(duration) + 's';
  void b.offsetWidth;
  b.style.animation = 'none';
  void b.offsetWidth;
  b.style.animation = '';
}
function hideEventBanner() {
  const b = $('event-banner');
  if (b) { b.classList.add('is-hidden'); b.style.animation = ''; }
}

function activeAliveCount() {
  let n = 0;
  for (const e of entities) if (e.alive && !e.attract) n++;
  return n;
}

function scheduleNextEvent(min, max) {
  nextEventAt = matchTime + rand(min === undefined ? 15 : min, max === undefined ? 23 : max);
}

function triggerRandomEvent(forced) {
  if (matchMode !== 'match' || (matchState !== 'playing' && !forced)) return false;
  if (activeEvent) endEvent(true);
  let pool = ['chest', 'double', 'jump', 'bombardment'];
  if (!lavaEventUsed && lavaY <= theme.baseLavaY + 0.5) pool.push('lava');
  let choices = pool.filter((t) => t !== lastEventType);
  if (!choices.length) choices = pool;
  let type = forced && EVENT_DEFS[forced] ? forced : choice(choices);
  if (type === 'lava' && lavaEventUsed && !forced) type = 'double';
  beginEvent(type);
  return true;
}

function beginEvent(type) {
  const def = EVENT_DEFS[type];
  if (!def) return;
  let title = def.title, sub = def.sub, tone = def.tone, icon = ICONS[def.icon] || ICONS.star, duration = def.duration;
  eventState = { type, startedAt: matchTime, endAt: matchTime + duration, duration };
  activeEvent = type;
  lastEventType = type;

  if (type === 'double') {
    doubleLootActive = true;
    sub = `Loot is dropping every 1.5 seconds for ${duration}s!`;
  } else if (type === 'jump') {
    jumpBoostActive = true;
  } else if (type === 'lava') {
    lavaEventUsed = true;
    lavaRiseActive = true; lavaReceding = false;
    title = theme.id === 'og' ? 'RISING LAVA' : theme.id === 'frost' ? 'FREEZING TIDE' : 'RISING VOID';
    sub = `The ${theme.liquidName} is climbing. Get off the low ground!`;
    announce(title + '!', `The ${theme.liquidName} is rising!`, 2100);
    sfx.alarm();
  } else if (type === 'chest') {
    spawnChest();
    announce('SUPPLY CHEST!', 'First to the golden platform wins the loot', 2100);
    sfx.alarm();
  } else if (type === 'bombardment') {
    bombardCharges = [];
    for (const e of entities) {
      if (e.alive && !e.attract) bombardCharges.push({ at: worldTime + rand(0, 0.45), target: e, fuse: 3.0 });
    }
    announce('BOMBARDMENT!', 'Primed bombs are landing — keep moving!', 2100);
    sfx.alarm();
  }
  if (eventState) eventState.banner = { type, title, sub, tone, icon, duration };
  showEventBanner(type, title, sub, tone, icon, duration);
  pushFeed(`<b>${escapeHtml(title)}</b> <span class="feed-dim">— ${escapeHtml(sub)}</span>`, { icon, isEvent: true, ttl: 5200 });
}

function endEvent(silent) {
  if (!activeEvent) return;
  const type = activeEvent;
  if (type === 'double') {
    doubleLootActive = false;
    if (lootClock > 1.5) lootClock = 1.5;
  } else if (type === 'jump') {
    jumpBoostActive = false;
  } else if (type === 'lava') {
    lavaRiseActive = false; lavaReceding = true;
  } else if (type === 'chest') {
    if (chestState && !chestState.opened) {
      pushFeed(`The <b>Supply Chest</b> sank back into the arena...`, { icon: ICONS.chest, isEvent: true, ttl: 4500 });
    }
    removeChest(false);
  } else if (type === 'bombardment') {
    bombardCharges = [];
  }
  activeEvent = null;
  eventState = null;
  hideEventBanner();
  if (!silent) {
    if (endgameActive) scheduleNextEvent(4, 7);
    else scheduleNextEvent(14, 22);
  }
}

function updateEvents(dt) {
  // the tide slowly recedes once a rising-liquid event is over
  if (lavaReceding && !lavaRiseActive) {
    if (lavaY > theme.baseLavaY) lavaY = Math.max(theme.baseLavaY, lavaY - 2.6 * dt);
    else lavaReceding = false;
  }

  // ---- anti-stall endgame ------------------------------------------------
  // If nobody has been eliminated for a while (turtling on bridges / hiding on
  // high towers), or the match drags past ~100s, the arena starts collapsing:
  // bombardments keep raining down until somebody falls.
  const aliveNow = activeAliveCount();
  if (matchState === 'playing' && aliveNow >= 2 && !endgameActive) {
    const quiet = matchTime - lastElimAt;
    if ((matchTime >= 32 && quiet >= 26) || matchTime >= 100) {
      endgameActive = true;
      announce('THE TOWERS ARE COLLAPSING!', 'Bombardments incoming — nowhere left to hide!', 2400);
      pushFeed('<b>THE TOWERS ARE COLLAPSING!</b> <span class="feed-dim">— the arena starts shelling the stragglers</span>', { icon: ICONS.bouncy_bomb, isEvent: true, ttl: 5600 });
      sfx.alarm();
      if (activeEvent && activeEvent !== 'bombardment') endEvent(true);
      nextEventAt = Math.min(nextEventAt, matchTime + 0.8);
    }
  }
  if (matchState === 'playing' && aliveNow < 2) endgameActive = false;

  // Collapse shelling: while the endgame is on, the collapsing towers lob
  // heavy shells at every straggler. These hit harder, cover a wider area and
  // ramp up in pace, so two survivors can't just keep side-stepping one small
  // bomb forever — the match always resolves.
  if (matchState === 'playing' && endgameActive && aliveNow >= 2) {
    if (endgameNextShellAt <= 0) endgameNextShellAt = matchTime + 0.9;
    if (matchTime >= endgameNextShellAt) {
      const ramp = Math.min(1, endgameShellCount / 8);
      endgameShellCount++;
      endgameNextShellAt = matchTime + 2.5 - ramp * 1.05;   // 2.5s -> ~1.45s between waves
      for (const e of entities) {
        if (!e.alive || e.attract || e.y < TOP_Y - 6) continue;
        const lead = (e.isPlayer || e.isRemoteHuman) ? 0.25 : 0.5;              // slight lead on moving targets
        spawnBomb(null, {
          owner: null, eventBomb: true, collapse: true,
          x: e.x + e.vx * lead + rand(-0.3, 0.3), y: e.y + 0.5, z: e.z + e.vz * lead + rand(-0.3, 0.3),
          velocity: new THREE.Vector3(rand(-0.6, 0.6), rand(1.3, 2.1), rand(-0.6, 0.6)),
          fuse: 2.45 - ramp * 0.5
        });
      }
    }
  } else if (!endgameActive || aliveNow < 2) {
    endgameNextShellAt = 0; endgameShellCount = 0;
  }

  if (matchState === 'playing' && !activeEvent && matchTime >= nextEventAt) {
    if (aliveNow >= 2) {
      if (endgameActive) {
        const pick = Math.random() < 0.45 ? 'lava' : 'bombardment';
        beginEvent(pick);
        if (pick === 'bombardment') eventState.endAt = matchTime + 6.5;
      } else triggerRandomEvent();
    } else scheduleNextEvent(6, 10);
  }

  // bomb drops from Bombardment
  if (bombardCharges.length) {
    for (let i = bombardCharges.length - 1; i >= 0; i--) {
      const c = bombardCharges[i];
      if (worldTime < c.at) continue;
      bombardCharges.splice(i, 1);
      const t = c.target;
      if (!t || !t.alive) continue;
      spawnBomb(null, {
        owner: null, eventBomb: true,
        x: t.x + rand(-0.2, 0.2), y: t.y + 0.45, z: t.z + rand(-0.2, 0.2),
        velocity: new THREE.Vector3(t.vx * 0.25 + rand(-1.2, 1.2), rand(1.6, 2.8), t.vz * 0.25 + rand(-1.2, 1.2)),
        fuse: c.fuse
      });
    }
  }

  if (!eventState || !activeEvent) return;

  if (activeEvent === 'lava' && lavaRiseActive) {
    lavaY = Math.min(38.9, lavaY + 1.15 * dt);
  }
  // hard failsafe: a match that somehow survives three minutes is flooded out
  if (matchState === 'playing' && matchTime > 180) {
    lavaY = Math.min(TOP_Y + 0.8, lavaY + 0.9 * dt);
  }
  if (activeEvent === 'chest') {
    if (chestState) {
      if (!chestState.opened) updateChestClaims();
      if (activeEvent !== 'chest') return;
    }
  }
  if (matchState === 'ended' || !eventState) return;
  const remain = Math.max(0, eventState.endAt - matchTime);
  const timerEl = $('event-banner-timer');
  if (timerEl) timerEl.textContent = Math.ceil(remain) + 's';
  if (matchTime >= eventState.endAt) endEvent();
}

function updateChestClaims() {
  if (!chestState || chestState.opened) return;
  for (const e of entities) {
    if (!e.alive || e.attract) continue;
    if (Math.hypot(e.x - chestState.x, e.z - chestState.z) < 1.45 && Math.abs(e.y - TOP_Y) < 1.7) {
      claimChest(e);
      return;
    }
  }
}

function distributeLoot() {
  for (const e of entities) {
    if (!e.alive || e.attract) continue;
    rollLootForEntity(e);
    spawnLootSparkle(e);
  }
}

function updateWorldVisuals(dt) {
  worldTime += dt;
  if (sky) sky.material.uniforms.uTime.value = worldTime;
  if (liquid) {
    liquid.mat.uniforms.uTime.value = worldTime;
    liquid.mesh.position.y = lavaY + Math.sin(worldTime * 1.25) * 0.025;
  }
  if (ambient) ambient.update(dt, worldTime, lavaY);
  if (sparks) sparks.update(dt);
  updateEffectsList(dt);

  if (chestObject && chestState) {
    const bob = Math.sin(worldTime * 2.3) * 0.07;
    chestObject.group.position.y = TOP_Y + 0.06 + bob;
    chestObject.group.rotation.y = worldTime * 0.55;
    if (chestObject.lid) chestObject.lid.rotation.x = -0.28 + Math.sin(worldTime * 2.3 + 0.8) * 0.07;
    chestObject.beamMat.opacity = 0.1 + 0.05 * (0.5 + 0.5 * Math.sin(worldTime * 3.1));
    chestObject.light.intensity = 2.6 + Math.sin(worldTime * 4.2) * 0.9;
  }

  for (const e of entities) updateHumanoid(e, dt);
  if (cages.length) {
    for (const g of cages) {
      if (g.userData.glassMat) g.userData.glassMat.opacity = 0.2 + 0.06 * Math.sin(worldTime * 3.2);
    }
  }
}

function simulatePlaying(dt) {
  if (typeof netIsClient === 'function' && netIsClient()) { simulateClientNet(dt); return; }
  matchTime += dt;
  lootClock += dt;
  const interval = doubleLootActive ? 1.5 : 3.0;
  let guard = 0;
  while (lootClock >= interval && guard++ < 3) {
    lootClock -= interval;
    distributeLoot();
  }

  updateEvents(dt);
  if (matchState !== 'playing') return;

  // player input -> wish velocity (also syncs view direction)
  if (player && player.alive) updatePlayerControl(dt);

  // bot decisions
  for (const b of bots) {
    if (b.alive) updateBot(b, dt);
  }

  // remote human players (host-authoritative): drive their entities from net input
  if (typeof updateRemoteHumans === 'function') updateRemoteHumans(dt);

  // status effects + physics
  const list = entities.slice();
  for (const e of list) {
    if (!e.alive || e.attract) continue;
    updateEntityEffects(e, dt);
    if (!e.alive) continue;
    if (matchState === 'ended') break;
    stepEntityPhysics(e, dt);
  }
  if (matchState === 'ended') return;

  updateProjectiles(dt);
  if (matchState === 'ended') return;

  // chest claim check (in case a player walked onto the platform)
  if (chestState && !chestState.opened) updateChestClaims();

  // safety: if everyone somehow perished at once
  if (matchState === 'playing') {
    const alive = entities.filter((e) => e.alive && !e.attract);
    if (alive.length === 0) endMatch(null);
  }
}
/* ==========================================================================
   09 · input, player control, camera and first-person viewmodel
   ========================================================================== */

let camYaw = Math.PI;
let camPitch = 0;
let strafeTilt = 0;
let bobPhase = 0;
let breakCooldown = 0;
let sprintingNow = false;
let ignoreUnlock = false;
let lockUnavailable = false;
let lockBackoffUntil = 0;
let lastTime = 0;
let rafId = 0;
let goHideTimer = 0;

const debugFlags = {
  god: false,
  disableLock: false,
  infLoot: false
};

const input = {
  keys: Object.create(null),
  mouseHeld: false,
  rightHeld: false,
  dragging: false,
  lastX: 0,
  lastY: 0,
  jumpBuffer: 0,
  locked: false
};

const _aimEye = new THREE.Vector3();
const _aimDir = new THREE.Vector3();
let aimHit = null;

/* --------------------------------- pointer lock --------------------------- */
function requestLock() {
  if (debugFlags.disableLock || lockUnavailable || ignoreUnlockBlocked()) return;
  const canvas = $('game-canvas');
  if (!canvas || !canvas.requestPointerLock) { lockUnavailable = true; return; }
  if (document.pointerLockElement === canvas) return;
  const now = performance.now();
  if (now < lockBackoffUntil) return;
  try {
    const res = canvas.requestPointerLock();
    if (res && typeof res.catch === 'function') {
      res.catch(() => { lockBackoffUntil = performance.now() + 380; });
    }
  } catch (err) {
    lockBackoffUntil = performance.now() + 380;
  }
}
function ignoreUnlockBlocked() { return false; }
function releasePointerLock() {
  ignoreUnlock = true;
  if (document.pointerLockElement) {
    try { document.exitPointerLock(); } catch (err) { /* ignore */ }
  }
  setTimeout(() => { ignoreUnlock = false; }, 260);
}
function onPointerLockChange() {
  const canvas = $('game-canvas');
  const locked = document.pointerLockElement === canvas;
  const was = input.locked;
  input.locked = locked;
  if (locked) { lockUnavailable = false; return; }
  if (was && !ignoreUnlock && !paused && matchMode === 'match' && player && player.alive &&
      (matchState === 'playing' || matchState === 'countdown')) {
    togglePause(true);
  }
}
function onPointerLockError() {
  input.locked = false;
  lockBackoffUntil = performance.now() + 380;
}

/* -------------------------------- input events ---------------------------- */
function initInputListeners() {
  const canvas = $('game-canvas');
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', () => {
    for (const k in input.keys) input.keys[k] = false;
    input.keys = Object.create(null);
    input.mouseHeld = false; input.rightHeld = false; input.dragging = false;
  });
  canvas.addEventListener('mousedown', onCanvasMouseDown);
  window.addEventListener('mouseup', onWindowMouseUp);
  document.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', onWheel, { passive: false });
  document.addEventListener('pointerlockchange', onPointerLockChange);
  document.addEventListener('pointerlockerror', onPointerLockError);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && matchMode === 'match' && !paused && player && player.alive &&
        (matchState === 'playing' || matchState === 'countdown')) {
      togglePause(true);
    }
  });
  window.addEventListener('resize', onResize);
}

function onResize() {
  if (!renderer) return;
  const w = window.innerWidth, h = window.innerHeight;
  const pr = postFX || renderQuality === 'high' ? Math.min(window.devicePixelRatio || 1, 1.75) : Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(pr);
  renderer.setSize(w, h, false);
  if (postFX) postFX.setSize(w, h, renderer.getPixelRatio());
  if (camera) { camera.aspect = w / h; camera.updateProjectionMatrix(); }
  if (viewCamera) { viewCamera.aspect = w / h; viewCamera.updateProjectionMatrix(); }
}

function isTypingTarget(e) {
  const t = e.target;
  return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
}

function onKeyDown(e) {
  if (isTypingTarget(e)) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const code = e.code;
  const active = matchMode === 'match' && (matchState === 'playing' || matchState === 'countdown');

  if (code === 'KeyM') {
    if (!e.repeat) toggleMute();
    return;
  }
  if (code === 'Escape') {
    if (paused) { togglePause(false); e.preventDefault(); return; }
    if (matchState === 'playing' && matchMode === 'match' && player && player.alive && !input.locked) {
      togglePause(true); e.preventDefault();
    }
    return;
  }
  if (!active || !player) return;
  if (paused) return;

  if (code === 'Space' || code === 'ArrowUp' || code === 'ArrowDown' || code === 'Tab') e.preventDefault();
  if (code === 'Space') {
    if (!e.repeat) {
      input.jumpBuffer = 0.15;
      if (typeof netIsClient === 'function' && netIsClient()) netClientJumpPressed();
    }
    return;
  }
  if (code.startsWith('Digit')) {
    const n = parseInt(code.slice(5), 10);
    if (n >= 1 && n <= HOTBAR_SLOTS) {
      selectSlot(player, n - 1, { force: true });
      e.preventDefault();
    }
    return;
  }
  input.keys[code] = true;
  sfx.init();
}
function onKeyUp(e) {
  if (isTypingTarget(e)) return;
  input.keys[e.code] = false;
}

function onCanvasMouseDown(e) {
  sfx.init();
  if (matchMode !== 'match' || !player || paused) return;
  if (!(matchState === 'playing' || matchState === 'countdown')) return;
  if (e.button === 0) {
    e.preventDefault();
    if (!input.locked && !debugFlags.disableLock) {
      requestLock();
      if (matchState === 'playing' && player.alive) {
        input.dragging = true;
        input.lastX = e.clientX; input.lastY = e.clientY;
      }
    }
    input.mouseHeld = true;
    if (matchState === 'playing' && player.alive) playerPrimaryAction();
  } else if (e.button === 2) {
    e.preventDefault();
    input.rightHeld = true;
    if (matchState === 'playing' && player.alive && breakCooldown <= 0) {
      attemptBreak();
      breakCooldown = 0.2;
    }
  }
}
function onWindowMouseUp(e) {
  if (e.button === 0) { input.mouseHeld = false; input.dragging = false; }
  else if (e.button === 2) input.rightHeld = false;
}
function onMouseMove(e) {
  if (matchMode !== 'match' || paused || !player || !player.alive) return;
  if (matchState !== 'playing' && matchState !== 'countdown') return;
  let dx = 0, dy = 0;
  if (input.locked) {
    dx = e.movementX || 0; dy = e.movementY || 0;
  } else if (input.dragging) {
    dx = (e.movementX !== undefined && e.movementX !== 0) ? e.movementX : (e.clientX - input.lastX);
    dy = (e.movementY !== undefined && e.movementY !== 0) ? e.movementY : (e.clientY - input.lastY);
    input.lastX = e.clientX; input.lastY = e.clientY;
  } else return;
  dx = clamp(dx, -180, 180); dy = clamp(dy, -180, 180);
  const sens = input.locked ? 0.0022 : 0.003;
  camYaw -= dx * sens;
  camPitch = clamp(camPitch - dy * sens, -1.52, 1.52);
  player.yaw = camYaw;
  player.pitch = camPitch;
}
function onWheel(e) {
  if (matchMode !== 'match' || paused || !player || !player.alive) return;
  if (matchState !== 'playing') return;
  if (e.target && e.target.closest && e.target.closest('#hotbar')) return;
  e.preventDefault();
  const dir = Math.sign(e.deltaY);
  if (dir !== 0) selectSlot(player, (player.selected + dir + HOTBAR_SLOTS) % HOTBAR_SLOTS, { force: true });
}

/* ------------------------------- player control --------------------------- */
function updatePlayerControl(dt) {
  if (!player || !player.alive) return;
  if (matchState !== 'playing' || paused) { player.wishX = 0; player.wishZ = 0; return; }
  const k = input.keys;
  let f = ((k.KeyW || k.ArrowUp) ? 1 : 0) - ((k.KeyS || k.ArrowDown) ? 1 : 0);
  let s = ((k.KeyD || k.ArrowRight) ? 1 : 0) - ((k.KeyA || k.ArrowLeft) ? 1 : 0);
  if (f !== 0 && s !== 0) { f *= 0.70710678; s *= 0.70710678; }
  const yaw = camYaw;
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  const rx = Math.cos(yaw), rz = -Math.sin(yaw);
  const wx = f * fx + s * rx, wz = f * fz + s * rz;
  const wantSprint = (k.ShiftLeft || k.ShiftRight) && f > 0.1 && !(player.effects.slow > 0);
  let speed = wantSprint ? theme.sprintSpeed : theme.walkSpeed;
  if (player.effects.speed > 0) speed *= 1.35;
  if (player.effects.slow > 0) speed *= 0.58;
  sprintingNow = wantSprint && (Math.abs(wx) + Math.abs(wz) > 0.1);
  player.wishX = wx * speed;
  player.wishZ = wz * speed;
  player.yaw = camYaw;
  player.pitch = camPitch;

  input.jumpBuffer = Math.max(0, input.jumpBuffer - dt);
  if (input.jumpBuffer > 0 && player.onGround) {
    player.jumpQueued = true;
    input.jumpBuffer = 0;
  }
}

function playerPrimaryAction() {
  if (!player || !player.alive || matchState !== 'playing' || paused) return;
  if (typeof netIsClient === 'function' && netIsClient()) { netClientPrimaryAction(); return; }
  player.yaw = camYaw; player.pitch = camPitch;
  // a primed Moonstone Charge detonates on the next click, no matter what is selected
  if (player.remote && !player.remote.dead) {
    detonateRemoteProjectile(player.remote, player);
    vmState.swing = 1;
    return;
  }
  const slot = player.hotbar[player.selected];
  if (!slot) { sfx.select(); return; }
  const ok = useSelectedItem(player, {});
  if (!ok) {
    const def = ITEMS[slot.id];
    if (def && def.type === 'totem') pushFeed(`<b>Respawn Totem</b> <span class="feed-dim">works automatically when you fall.</span>`, { icon: ICONS.totem, isEvent: true, ttl: 3200 });
  }
}

const BREAK_COLORS = {
  pillar: ['#a594cb', '#75639f', '#d8c9f0'], stone: ['#ddd6e4', '#a9a0b3', '#ffffff'],
  plank: ['#efba7d', '#c98d53', '#ffe0b5'], ice: ['#dff9ff', '#90d9f6', '#ffffff'],
  gold: ['#ffd35c', '#ffec9e', '#fff8d6']
};
function attemptBreak() {
  if (!player || !player.alive || matchState !== 'playing' || paused) return false;
  if (typeof netIsClient === 'function' && netIsClient()) return netClientBreakRequest();
  const eye = entityEye(player, _aimEye.clone());
  const dir = getLookDir(player, _aimDir.clone());
  const hit = raycastBlocks(eye, dir, REACH);
  if (!hit) return false;
  const rec = hit.rec;
  if (!rec || rec.kind === 'chestPlatform') return false;
  world.removeBlock(hit.x, hit.y, hit.z);
  sparks.burst(new THREE.Vector3(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5), 16, BREAK_COLORS[rec.type] || BREAK_COLORS.stone, 3.8, { gravity: 11, life: 0.55, radius: 0.42 });
  sfx.breakBlock();
  flashCrosshair('is-break', 170);
  player.model.swing = 1;
  player.attackAnim = 1;
  cameraShake = Math.max(cameraShake, 0.04);
  return true;
}

function updateClientTimers(dt) {
  breakCooldown = Math.max(0, breakCooldown - dt);
  if (input.rightHeld && breakCooldown <= 0 && matchState === 'playing' && player && player.alive && !paused) {
    attemptBreak();
    breakCooldown = 0.2;
  }
}

/* ------------------------------ crosshair + HUD live --------------------- */
function updateCrosshair(dt) {
  const ch = $('crosshair');
  if (!ch) return;
  const now = performance.now();
  const show = matchMode === 'match' && player && player.alive && !paused && matchState === 'playing';
  if (!show) {
    ch.classList.add('is-idle');
    aimHit = null;
    return;
  }
  ch.classList.remove('is-idle');
  if (now <= crosshairTransientUntil) return;
  // transient state expired: reset and apply base hover state
  ch.classList.remove('is-hit', 'is-kill', 'is-build', 'is-break');
  crosshairTransientUntil = 0;
  if (!player) { aimHit = null; return; }
  player.yaw = camYaw; player.pitch = camPitch;
  const eye = entityEye(player, _aimEye);
  const dir = getLookDir(player, _aimDir);
  aimHit = raycastBlocks(eye, dir, REACH);
  if (aimHit) {
    const slot = player.hotbar[player.selected];
    const def = slot ? ITEMS[slot.id] : null;
    if (aimHit.rec && aimHit.rec.kind === 'chestPlatform') { /* untouchable */ }
    else if (def && def.type === 'block') ch.classList.add('is-build');
    else ch.classList.add('is-break');
  } else {
    // no block under the crosshair: light up when a bridge placement is lined up
    const slot = player.hotbar[player.selected];
    const def = slot ? ITEMS[slot.id] : null;
    if (def && def.type === 'block' && findBridgeAssist(player, eye, dir)) ch.classList.add('is-build');
  }
}

function updateHudLive(dt) {
  if (!player) return;
  const aliveEl = $('alive-count');
  if (aliveEl) aliveEl.textContent = String(activeAliveCount());
  const killsEl = $('kills-count');
  if (killsEl) killsEl.textContent = String(player.kills);
  const timeEl = $('match-time');
  if (timeEl) timeEl.textContent = fmtTime(matchTime);

  const interval = doubleLootActive ? 1.5 : 3.0;
  let remaining, frac;
  if (matchState === 'countdown' || matchState === 'ended') {
    remaining = matchState === 'countdown' ? 3.0 : Math.max(0, interval - lootClock);
    frac = 0;
  } else {
    remaining = Math.max(0, interval - lootClock);
    frac = clamp(lootClock / interval, 0, 1);
  }
  const ring = $('loot-ring-fg');
  if (ring) ring.style.strokeDashoffset = (138.23 * frac).toFixed(2);
  const cd = $('loot-countdown');
  if (cd) cd.textContent = remaining.toFixed(1) + 's';
  const timer = document.querySelector('.loot-timer');
  if (timer) timer.classList.toggle('is-double', doubleLootActive);

  const hint = $('remote-hint');
  if (hint) {
    const on = !!(player.remote && !player.remote.dead && player.alive && matchState === 'playing' && !paused && !resultShown);
    hint.classList.toggle('is-hidden', !on);
  }
  if (hotbarDirty) renderHotbar();
  else if (itemDirty) updateItemInfo();
  updateVitalsHud();

  if (spectating) {
    const sub = $('spectate-sub');
    const n = activeAliveCount();
    if (sub) sub.textContent = `${n} rival${n === 1 ? '' : 's'} still scrapping · ${fmtTime(matchTime)}`;
  }
}

/* --------------------------------- viewmodel ------------------------------ */
function updateViewModel(dt, isPaused) {
  const show = !isPaused && !resultShown && matchMode === 'match' && player && player.alive &&
    (matchState === 'playing' || matchState === 'countdown') && $('result').classList.contains('is-hidden');
  if (!viewRoot) return;
  viewRoot.visible = !!show;
  if (!show) return;

  const playing = matchState === 'playing';
  const speed = Math.hypot(player.vx, player.vz);
  const moving = playing && player.onGround && speed > 0.4;
  const bobAmt = moving ? clamp(speed / 6.1, 0, 1) : 0;
  if (moving) bobPhase += dt * (6.4 + speed * 1.55);
  else bobPhase += dt * 1.1;

  // strafe sway from world velocity projected onto the camera's right vector
  const rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
  const strafe = playing ? (player.vx * rx + player.vz * rz) : 0;
  vmState.swayX = lerp(vmState.swayX, clamp(-strafe * 0.008, -0.045, 0.045), damp(10, dt));
  vmState.swayY = lerp(vmState.swayY, clamp(player.vy * 0.008, -0.04, 0.04), damp(8, dt));

  if (vmState.equip > 0) vmState.equip = Math.max(0, vmState.equip - dt * 6.2);
  if (vmState.kick > 0) vmState.kick = Math.max(0, vmState.kick - dt * 5.5);
  if (vmState.swing > 0) vmState.swing = Math.max(0, vmState.swing - dt * 4.5);

  const bobX = Math.cos(bobPhase) * 0.014 * bobAmt + vmState.swayX;
  const bobY = Math.abs(Math.sin(bobPhase)) * 0.017 * bobAmt + Math.sin(worldTime * 1.7) * 0.0045 + vmState.swayY;
  const eq = vmState.equip;
  const eqDrop = eq * eq * 0.32;
  const sw = playing ? Math.sin(clamp(player.attackAnim, 0, 1) * Math.PI) : 0;
  const kick = vmState.kick * vmState.kick;

  // held item
  viewItemGroup.position.set(
    viewBasePos.x + bobX - sw * 0.06,
    viewBasePos.y + bobY - eqDrop - sw * 0.04 - kick * 0.02,
    viewBasePos.z + kick * 0.1 - sw * 0.14
  );
  viewItemGroup.rotation.set(
    -sw * 1.0 + kick * 0.22 + eq * -0.5 + vmState.swayY * 1.6,
    -sw * 0.25 + eq * 0.35 + vmState.swayX * 2.2,
    sw * 0.5 + vmState.swayX * 1.4 + eq * 0.25
  );

  // arm follows gently
  if (viewArm) {
    viewArm.position.set(
      0.38 + bobX * 0.85 - sw * 0.04,
      -0.5 + bobY * 0.85 - eqDrop,
      -0.72 - sw * 0.08
    );
    viewArm.rotation.set(0.28 + bobY * 0.9 - sw * 0.55 + kick * 0.12, 0.34, -0.36 + bobX * 1.3 + sw * 0.25);
  }
}

/* --------------------------------- camera --------------------------------- */
function updateCameraAndView(dt, isPaused) {
  if (!camera || !scene) return;
  const firstPerson = matchMode === 'match' && player && player.alive && !isPaused &&
    (matchState === 'countdown' || matchState === 'playing') && !resultShown;

  if (firstPerson) {
    camera.rotation.order = 'YXZ';
    const targetFov = 76 + (sprintingNow && matchState === 'playing' ? 3.5 : 0);
    if (Math.abs(camera.fov - targetFov) > 0.02) {
      camera.fov = approach(camera.fov, targetFov, Math.max(10, dt * 55));
      camera.updateProjectionMatrix();
    }
    const speed = Math.hypot(player.vx, player.vz);
    const playing = matchState === 'playing' && !isPaused;
    const moving = playing && player.onGround && speed > 0.4;
    const bobAmt = moving ? clamp(speed / 6.1, 0, 1) : 0;
    if (moving) bobPhase += dt * (6.4 + speed * 1.55);
    else bobPhase += dt * 1.1;
    const rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
    const side = Math.cos(bobPhase) * 0.018 * bobAmt;
    const bobY = Math.sin(bobPhase * 2) * 0.032 * bobAmt;
    const strafe = playing ? (player.vx * rx + player.vz * rz) / Math.max(1, theme.sprintSpeed) : 0;
    strafeTilt = lerp(strafeTilt, -clamp(strafe, -1, 1) * 0.024, damp(8, Math.max(dt, 0.001)));
    const sh = (isPaused ? 0 : cameraShake);
    const shX = (Math.random() - 0.5) * sh * 0.11, shY = (Math.random() - 0.5) * sh * 0.11, shZ = (Math.random() - 0.5) * sh * 0.16;
    camera.position.set(player.x + rx * side, player.y + EYE_HEIGHT + bobY, player.z + rz * side);
    camera.rotation.set(
      clamp(camPitch, -1.52, 1.52) + shX,
      camYaw + shY,
      strafeTilt + shZ
    );
    updateViewModel(isPaused ? 0 : dt, isPaused);
    return;
  }

  // non-first-person cameras
  if (viewRoot) viewRoot.visible = false;
  if (matchState === 'menu' || matchState === 'boot') {
    if (Math.abs(camera.fov - 50) > 0.01) { camera.fov = 50; camera.updateProjectionMatrix(); }
    camera.rotation.order = 'YXZ';
    const R = arena.radius + 12.5;
    const a = menuOrbit;
    camera.position.set(Math.cos(a) * R, TOP_Y + 8.4 + Math.sin(a * 0.7) * 1.8, Math.sin(a) * R);
    camera.lookAt(0, TOP_Y + 0.8, 0);
  } else {
    if (Math.abs(camera.fov - 58) > 0.01) { camera.fov = 58; camera.updateProjectionMatrix(); }
    camera.rotation.order = 'YXZ';
    const R = arena.radius + 6.5;
    const a = spectateOrbit;
    camera.position.set(Math.cos(a) * R, TOP_Y + 8.0 + Math.sin(a * 0.8) * 2.2, Math.sin(a) * R);
    camera.lookAt(0, TOP_Y + 0.6, 0);
    if (!isPaused && cameraShake > 0) {
      camera.position.x += (Math.random() - 0.5) * cameraShake * 0.5;
      camera.position.y += (Math.random() - 0.5) * cameraShake * 0.5;
    }
  }
}

function applyOverlayFlashes() {
  const dv = $('damage-vignette');
  const fw = $('flash-white');
  if (dv) dv.style.opacity = clamp(damageFlash, 0, 1).toFixed(3);
  if (fw) fw.style.opacity = clamp(flashWhite, 0, 0.85).toFixed(3);
}

function renderFrame() {
  if (!renderer || !scene || !camera) return;
  const viewVisible = !!(viewRoot && viewRoot.visible && viewScene && viewCamera);
  if (postFX && postFX.active) {
    postFX.render(scene, camera, viewScene, viewCamera, viewVisible, performance.now() * 0.001);
    return;
  }
  renderer.clear();
  renderer.render(scene, camera);
  if (viewVisible) {
    renderer.clearDepth();
    renderer.render(viewScene, viewCamera);
  }
}
/* ==========================================================================
   10 · multiplayer: rooms, transport (relay server + WebRTC), host authority,
        client-side prediction, lobby UI and net hooks
   ========================================================================== */

const NET_SFX_GAP = {
  place: 0.045, break: 0.045, swing: 0.06, hit: 0.045, kill: 0.1, hurt: 0.085, bow: 0.06,
  explosion: 0.08, alarm: 0.35, eat: 0.18, drink: 0.18, updraft: 0.25, dash: 0.25,
  floor: 0.2, totem: 0.15, chest: 0.2, loot: 0.07
};
const NET_RTC_ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };
const NET_SNAP_DT = 1 / 15;
const NET_INPUT_DT = 1 / 30;

const netState = {
  mode: 'solo',            // 'solo' | 'host' | 'client'
  transport: null,         // 'ws' | 'rtc' | null
  ws: null,
  lobbyOpen: false,
  roomCode: null,
  selfPeerId: null,
  peers: new Map(),        // host: peerId -> peer
  nextGuestNetId: 2,
  hostPeerSeq: 1,
  matchActive: false,
  prevDifficulty: null,
  hostSnapAcc: 0,
  blockAdds: [],
  blockRemoves: [],
  projSeq: 1,
  sfxAt: Object.create(null),
  rtcOffers: [],           // host: pending / connected RTC invites
  rtcHostSeq: 0,
  rtcGuest: null,          // guest: { pc, tag }
  rtcGuestSeq: 0
};

const netUi = {
  hostBusy: false,
  joinBusy: false,
  hostOfferBusy: false,
  guestAnswerBusy: false,
  lobbyPlayersSig: ''
};

const netClient = {
  selfPeerId: null,
  youNetId: 0,
  lobby: null,
  channel: null,
  rtcPc: null,
  prevDifficulty: null,
  lastSnap: null,
  own: null,
  snapMt: null,
  snapLc: null,
  snapCd: null,
  phase: 'countdown',
  snapSeq: 0,
  snapAt: 0,
  deathHandled: false,
  endHandled: false,
  inputAcc: 0,
  pendingJ: 0,
  pendingA: 0,
  pendingB: 0,
  applyingRemote: false,
  matchEnded: true,
  proj: new Map(),         // projectile netId -> visual proxy
  remote: new Map(),       // entity netId -> interpolation target
  banner: { sig: '', state: null },
  chestPresent: false,
  winnerNetId: 0,
  lastInputSig: '',
  lastInputAt: 0
};

/* --------------------------------- getters -------------------------------- */
function netIsHost() { return netState.mode === 'host'; }
function netIsClient() { return netState.mode === 'client'; }
function netIsOnline() { return netState.mode === 'host' || netState.mode === 'client'; }
function netClientDebug() {
  return {
    mode: netState.mode, transport: netState.transport, roomCode: netState.roomCode,
    lobbyOpen: netState.lobbyOpen, matchActive: netState.matchActive,
    peers: netState.mode === 'host' ? Array.from(netState.peers.values()).map((p) => ({ peerId: p.peerId, name: p.name, greeted: p.greeted, channel: p.channel, netId: p.netId })) : [],
    selfPeerId: netClient.selfPeerId, youNetId: netClient.youNetId,
    snapSeq: netClient.snapSeq, own: netClient.own ? Object.assign({}, netClient.own) : null,
    lobby: netClient.lobby, matchEnded: netClient.matchEnded,
    projCount: netClient.proj.size, matchState: typeof matchState !== 'undefined' ? matchState : ''
  };
}
function netNextProjectileId() {
  return netState.mode === 'solo' ? 0 : (netState.projSeq++);
}
function netSafeName(v) {
  const s = String(v === undefined || v === null ? '' : v).replace(/[\u0000-\u001f<>]/g, '').trim().replace(/\s+/g, ' ').slice(0, 14);
  return s || 'Player';
}

/* --------------------------------- UI helpers ----------------------------- */
function netSetStatus(id, text, kind) {
  const el = $(id);
  if (!el) return;
  el.textContent = text || '';
  el.classList.toggle('is-error', kind === 'error');
  el.classList.toggle('is-ok', kind === 'ok');
}
function netCopyText(text, btn) {
  const done = () => {
    if (!btn) return;
    const prev = btn.textContent;
    btn.textContent = 'Copied!';
    setTimeout(() => { if (btn.textContent === 'Copied!') btn.textContent = prev; }, 1400);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(String(text || '')).then(done, () => netCopyFallback(text, done));
  } else netCopyFallback(text, done);
}
function netCopyFallback(text, done) {
  try {
    const ta = document.createElement('textarea');
    ta.value = String(text || '');
    ta.style.position = 'fixed'; ta.style.left = '-9999px'; ta.style.top = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    if (ok) done();
  } catch (e) { /* ignore */ }
}
function netRenderLobbyPlayers(el, players, opts) {
  if (!el) return;
  opts = opts || {};
  let html = '';
  for (const p of players || []) {
    const isSelf = opts.selfPeerId !== null && opts.selfPeerId !== undefined && p.peerId === opts.selfPeerId;
    const tag = (p.host ? ' ★' : '') + (isSelf ? ' (you)' : '');
    html += `<span class="mp-player${isSelf ? ' is-self' : ''}${p.host ? ' is-host' : ''}"><i></i>${escapeHtml(p.name || 'Player')}${tag}</span>`;
  }
  const bots = opts.bots || 0;
  if (bots > 0) html += `<span class="mp-player is-bot"><i></i>+${bots} bot${bots === 1 ? '' : 's'}</span>`;
  el.innerHTML = html || '<span class="mp-player is-bot"><i></i>Waiting for players…</span>';
}

/* ------------------------------ WebSocket transport ----------------------- */
function netWsUrl() {
  let qs = '';
  try { qs = location.search || ''; } catch (e) { qs = ''; }
  let ov = null;
  try { ov = new URLSearchParams(qs).get('server'); } catch (e) { ov = null; }
  if (ov) {
    let u = String(ov).trim();
    if (!/^wss?:\/\//i.test(u)) u = 'ws://' + u;
    try {
      const p = new URL(u);
      if (!p.pathname || p.pathname === '/') p.pathname = '/ws';
      return p.toString();
    } catch (e) { return u; }
  }
  if (location.protocol === 'http:' || location.protocol === 'https:') {
    return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws';
  }
  return 'ws://localhost:8080/ws';
}
function wsConnect(cb) {
  let ws;
  try { ws = new WebSocket(netWsUrl()); } catch (e) { cb(new Error('WebSocket unavailable')); return; }
  let done = false;
  const timer = setTimeout(() => {
    if (done) return;
    done = true;
    try { ws.onopen = ws.onerror = ws.onclose = null; ws.close(); } catch (e) { /* ignore */ }
    cb(new Error('timeout'));
  }, 4500);
  const fail = () => {
    if (done) return;
    done = true; clearTimeout(timer);
    try { ws.onopen = ws.onerror = ws.onclose = null; ws.close(); } catch (e) { /* ignore */ }
    cb(new Error('unreachable'));
  };
  ws.onopen = () => {
    if (done) return;
    done = true; clearTimeout(timer);
    ws.onopen = null; ws.onerror = null; ws.onclose = null;
    cb(null, ws);
  };
  ws.onerror = fail;
  ws.onclose = fail;
}

/* ------------------------------ host: lobby state ------------------------- */
function hostShowLobbyUi(hideSetup) {
  const setup = $('host-setup');
  if (setup) setup.classList.toggle('is-hidden', !!hideSetup);
  const lobby = $('host-lobby');
  if (lobby) lobby.classList.remove('is-hidden');
}
function hostResetLobbyUi() {
  const lobby = $('host-lobby'); if (lobby) lobby.classList.add('is-hidden');
  const setup = $('host-setup'); if (setup) setup.classList.remove('is-hidden');
  const code = $('host-code'); if (code) code.textContent = '----';
  const players = $('host-players'); if (players) players.innerHTML = '';
  const flow = $('host-webrtc-flow'); if (flow) flow.classList.add('is-hidden');
  const out = $('host-offer-out'); if (out) out.value = '';
  const ans = $('host-answer-in'); if (ans) ans.value = '';
  netSetStatus('host-webrtc-status', '', '');
  const box = $('host-webrtc-box'); if (box) box.open = false;
  netUi.lobbyPlayersSig = '';
}
function hostGreetedGuests() {
  return Array.from(netState.peers.values()).filter((p) => p.greeted).sort((a, b) => a.peerId - b.peerId);
}
function hostEffectiveBots() {
  const humans = 1 + hostGreetedGuests().length;
  return Math.max(0, Math.min(save.host.bots | 0, 12 - humans));
}
function hostBuildLobbyMsg() {
  const players = [{ name: save.name || 'You', peerId: 0, host: true }];
  const guests = hostGreetedGuests();
  for (const p of guests) players.push({ name: p.name, peerId: p.peerId });
  return {
    t: 'lobby', code: netState.roomCode || 'P2P',
    theme: save.host.map, bots: hostEffectiveBots(), difficulty: save.host.difficulty,
    players, you: 0
  };
}
function hostBroadcastLobby() {
  if (netState.mode !== 'host' || !netState.lobbyOpen) return;
  const base = hostBuildLobbyMsg();
  for (const p of netState.peers.values()) {
    if (!p.greeted) continue;
    try { p.send(Object.assign({}, base, { you: p.peerId })); } catch (e) { /* ignore */ }
  }
  hostUpdateLobbyUi();
}
function hostUpdateLobbyUi() {
  if (netState.mode !== 'host' || !netState.lobbyOpen) return;
  const codeEl = $('host-code');
  if (codeEl) codeEl.textContent = netState.roomCode || 'P2P';
  const msg = hostBuildLobbyMsg();
  const bots = msg.bots;
  netRenderLobbyPlayers($('host-players'), msg.players, { selfPeerId: 0, bots });
  const humans = msg.players.length;
  const total = humans + bots;
  const guests = humans - 1;
  const status = $('host-status');
  if (status) {
    const text = guests > 0
      ? `${guests} friend${guests === 1 ? '' : 's'} in the lobby${bots > 0 ? ` + ${bots} bot${bots === 1 ? '' : 's'}` : ''}. Start whenever you're ready!`
      : (bots > 0 ? `Waiting for friends… or start now with ${bots} bot${bots === 1 ? '' : 's'}!` : 'Waiting for friends… share the code!');
    status.textContent = text;
    status.classList.remove('is-error');
  }
  const sub = $('host-start-sub');
  if (sub) {
    const botTxt = bots > 0 ? ` + ${bots} bot${bots === 1 ? '' : 's'}` : '';
    sub.textContent = `${total} player${total === 1 ? '' : 's'} · ${humans} human${humans === 1 ? '' : 's'}${botTxt}`;
  }
}
function hostSendToPeer(peerId, d) {
  const p = netState.peers.get(peerId);
  if (!p) return;
  try { p.send(d); } catch (e) { /* ignore */ }
}
function hostBroadcast(d) {
  for (const p of netState.peers.values()) {
    if (!p.greeted) continue;
    try { p.send(d); } catch (e) { /* ignore */ }
  }
}
function hostRegisterPeer(peerId, channel, sendFn, closeFn, extra) {
  const peer = Object.assign({
    peerId, channel, send: sendFn, close: closeFn || (() => {}),
    name: 'Player ' + peerId, greeted: false, netId: netState.nextGuestNetId++,
    input: null, breakCd: 0
  }, extra || {});
  netState.peers.set(peerId, peer);
  hostUpdateLobbyUi();
  return peer;
}
function hostDropPeer(peerId, reason) {
  const peer = netState.peers.get(peerId);
  if (!peer) return;
  netState.peers.delete(peerId);
  try { peer.close(); } catch (e) { /* ignore */ }
  if (peer.greeted) {
    const ent = entities.find((e) => e.isRemoteHuman && e.peerId === peerId && e.alive);
    if (ent && matchMode === 'match' && (matchState === 'playing' || matchState === 'countdown')) {
      handleDeath(ent, null, 'quit');
    }
    if (matchMode === 'match' && matchState !== 'playing' && matchState !== 'countdown') {
      pushFeed(`<b>${escapeHtml(peer.name)}</b> <span class="feed-dim">left the room</span>`, { icon: ICONS.skull, isEvent: true, ttl: 4500 });
    }
    if (netState.mode === 'host') hostBroadcastLobby();
  }
  hostUpdateLobbyUi();
}
function hostHandleFromPeer(peerId, d) {
  const peer = netState.peers.get(peerId);
  if (!peer || !d || typeof d !== 'object') return;
  const t = d.t;
  if (t === 'hello') {
    peer.name = netSafeName(d.name);
    peer.greeted = true;
    hostBroadcastLobby();
    hostUpdateLobbyUi();
    if (matchMode !== 'match') {
      netSetStatus('host-status', `${peer.name} joined the lobby!`, 'ok');
      setTimeout(() => { if (netState.mode === 'host') hostUpdateLobbyUi(); }, 1800);
    }
    sfx.join();
  } else if (t === 'input') {
    if (d.d && typeof d.d === 'object') hostApplyPeerInput(peer, d.d);
  } else if (t === 'want-again') {
    if (matchMode === 'match' && matchState === 'ended') {
      pushFeed(`<b>${escapeHtml(peer.name)}</b> <span class="feed-dim">started a rematch!</span>`, { icon: ICONS.double, isEvent: true, ttl: 3000 });
      hostStartMatch();
    }
  } else if (t === 'leave') {
    hostDropPeer(peerId, 'left');
  }
}
function hostApplyPeerInput(peer, d) {
  const n = (v) => (typeof v === 'number' && isFinite(v) ? Math.round(v) : 0);
  let st = peer.input;
  if (!st) {
    st = peer.input = {
      u: false, d: false, l: false, r: false, s: false,
      yaw: 0, pitch: 0, sel: -1,
      lastJ: n(d.j), lastA: n(d.a), lastB: n(d.b),
      jumpBuf: 0, primaryQueued: 0, breakQueued: 0
    };
  }
  st.u = !!d.u; st.d = !!d.d; st.l = !!d.l; st.r = !!d.r; st.s = !!d.s;
  if (typeof d.y === 'number' && isFinite(d.y)) st.yaw = clamp(d.y, -1000, 1000);
  if (typeof d.p === 'number' && isFinite(d.p)) st.pitch = clamp(d.p, -1.52, 1.52);
  if (Number.isInteger(d.sel) && d.sel >= 0 && d.sel < HOTBAR_SLOTS) st.sel = d.sel;
  const j = n(d.j), a = n(d.a), b = n(d.b);
  if (j > st.lastJ) { st.jumpBuf = 0.16; st.lastJ = j; }
  if (a > st.lastA) { st.primaryQueued = Math.min(2, st.primaryQueued + Math.min(3, a - st.lastA)); st.lastA = a; }
  if (b > st.lastB) { st.breakQueued = 1; st.lastB = b; }
}
function hostOpenP2PLobby(msg) {
  netState.mode = 'host'; netState.transport = null; netState.ws = null; netState.lobbyOpen = true;
  netState.roomCode = 'P2P'; netState.peers = new Map(); netState.nextGuestNetId = 2;
  netState.prevDifficulty = null;
  hostShowLobbyUi(true);
  hostUpdateLobbyUi();
  netSetStatus('host-status', 'Peer-to-peer lobby — create an invite code below and send it to a friend.', '');
  netSetStatus('host-net-status', msg || '', 'error');
  const box = $('host-webrtc-box'); if (box) box.open = true;
  sfx.ready();
}
function hostResetSession(statusMsg, isError) {
  const peers = netState.peers ? Array.from(netState.peers.values()) : [];
  netState.peers = new Map();
  for (const p of peers) { try { p.close(); } catch (e) { /* ignore */ } }
  const ws = netState.ws;
  netState.ws = null;
  if (ws) {
    try { ws.onclose = null; ws.onmessage = null; ws.onerror = null; } catch (e) { /* ignore */ }
    try { if (ws.readyState === 1) ws.send(JSON.stringify({ t: 'leave' })); } catch (e) { /* ignore */ }
    try { ws.close(); } catch (e) { /* ignore */ }
  }
  for (const o of netState.rtcOffers || []) {
    try { if (o.dc) { o.dc.onclose = null; o.dc.onmessage = null; o.dc.onopen = null; o.dc.close(); } } catch (e) { /* ignore */ }
    try { if (o.pc) { o.pc.onconnectionstatechange = null; o.pc.close(); } } catch (e) { /* ignore */ }
  }
  netState.rtcOffers = [];
  netState.mode = 'solo'; netState.transport = null; netState.lobbyOpen = false; netState.roomCode = null;
  netState.matchActive = false;
  netState.blockAdds = []; netState.blockRemoves = [];
  if (netState.prevDifficulty && DIFFICULTY[netState.prevDifficulty]) save.difficulty = netState.prevDifficulty;
  netState.prevDifficulty = null;
  hostResetLobbyUi();
  if (statusMsg) netSetStatus('host-net-status', statusMsg, isError ? 'error' : '');
  sfx.leave();
}
function hostOpenRoomWs() {
  if (netUi.hostBusy || (netState.mode === 'host' && netState.lobbyOpen)) return;
  netUi.hostBusy = true;
  netSetStatus('host-net-status', 'Connecting to the room server…');
  wsConnect((err, ws) => {
    if (err) {
      netUi.hostBusy = false;
      hostOpenP2PLobby('No room server found at ' + netWsUrl() + ' — switched to peer-to-peer mode. Create an invite code below and send it to a friend. (Run "node server.js" to use 4-letter room codes.)');
      return;
    }
    let settled = false;
    let timer = 0;
    const finishFail = (msg) => {
      if (settled) return;
      settled = true; clearTimeout(timer); netUi.hostBusy = false;
      try { ws.onclose = null; ws.onmessage = null; ws.onerror = null; ws.close(); } catch (e) { /* ignore */ }
      netSetStatus('host-net-status', msg, 'error');
    };
    timer = setTimeout(() => finishFail('The room server did not respond. Try again, or use peer-to-peer below.'), 4500);
    ws.onmessage = (ev) => {
      let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (!m) return;
      if (m.t === 'created') {
        if (settled) return;
        settled = true; clearTimeout(timer); netUi.hostBusy = false;
        netState.mode = 'host'; netState.transport = 'ws'; netState.ws = ws; netState.lobbyOpen = true;
        netState.roomCode = String(m.code || 'ROOM'); netState.peers = new Map();
        netState.nextGuestNetId = 2; netState.prevDifficulty = null;
        ws.onmessage = (ev2) => hostWsMessage(ev2.data);
        ws.onclose = () => { if (netState.ws !== ws) return; hostResetSession('Lost connection to the room server.', true); };
        ws.onerror = () => {};
        hostShowLobbyUi(true);
        netSetStatus('host-net-status', '');
        hostUpdateLobbyUi();
        sfx.ready();
      } else if (m.t === 'error') {
        finishFail(m.msg || 'Room server error.');
      }
    };
    ws.onclose = () => finishFail('Connection closed before the room opened. Try again, or use peer-to-peer below.');
    ws.onerror = () => {};
    try { ws.send(JSON.stringify({ t: 'create' })); } catch (e) { finishFail('Could not talk to the room server.'); }
  });
}
function hostWsMessage(raw) {
  let m; try { m = JSON.parse(raw); } catch (e) { return; }
  if (!m || typeof m !== 'object') return;
  if (m.t === 'peer-join') {
    const pid = m.peerId;
    hostRegisterPeer(pid, 'ws', (d) => {
      try {
        if (netState.ws && netState.ws.readyState === 1) netState.ws.send(JSON.stringify({ t: 'relay', to: pid, d }));
      } catch (e) { /* ignore */ }
    }, () => { /* the server closes the socket */ });
  } else if (m.t === 'peer-leave') {
    hostDropPeer(m.peerId, 'left');
  } else if (m.t === 'relay') {
    hostHandleFromPeer(m.from, m.d);
  } else if (m.t === 'error') {
    netSetStatus('host-status', m.msg || 'Room server error.', 'error');
  }
}

/* ------------------------------ client transport -------------------------- */
function clientSend(d) {
  if (netState.mode !== 'client') return false;
  try {
    if (netState.transport === 'ws' && netState.ws && netState.ws.readyState === 1) {
      netState.ws.send(JSON.stringify({ t: 'relay', d }));
      return true;
    }
    if (netState.transport === 'rtc' && netClient.channel && netClient.channel.readyState === 'open') {
      netClient.channel.send(JSON.stringify(d));
      return true;
    }
  } catch (e) { /* ignore */ }
  return false;
}
function clientResetJoinUi() {
  const lobby = $('join-lobby'); if (lobby) lobby.classList.add('is-hidden');
  const box = document.querySelector('#join-panel .mp-join-box'); if (box) box.classList.remove('is-hidden');
  const players = $('join-lobby-players'); if (players) players.innerHTML = '';
  const flow = $('join-webrtc-flow'); if (flow) flow.classList.add('is-hidden');
  const out = $('join-offer-out'); if (out) out.value = '';
  netSetStatus('join-webrtc-status', '', '');
  const boxD = $('join-webrtc-box'); if (boxD) boxD.open = false;
}
function clientEnterLobby(code, peerId) {
  netState.mode = 'client'; netState.lobbyOpen = true; netState.roomCode = code || 'P2P';
  netState.selfPeerId = peerId === undefined ? null : peerId;
  netClient.selfPeerId = netState.selfPeerId;
  const codeEl = $('join-room-code'); if (codeEl) codeEl.textContent = netState.roomCode;
  const box = document.querySelector('#join-panel .mp-join-box'); if (box) box.classList.add('is-hidden');
  const lobby = $('join-lobby'); if (lobby) lobby.classList.remove('is-hidden');
  const players = $('join-lobby-players'); if (players) players.innerHTML = '';
  netSetStatus('join-lobby-status', 'Connected! Waiting for the host…', 'ok');
  netSetStatus('join-webrtc-status', '', '');
  sfx.join();
  clientSend({ t: 'hello', name: netSafeName(save.name) });
}
function clientHandleLobby(d) {
  netClient.lobby = d;
  if (typeof d.you === 'number') { netClient.selfPeerId = d.you; netState.selfPeerId = d.you; }
  netState.roomCode = d.code || netState.roomCode || 'P2P';
  if (matchMode === 'match') return;
  const codeEl = $('join-room-code'); if (codeEl) codeEl.textContent = netState.roomCode;
  netRenderLobbyPlayers($('join-lobby-players'), d.players || [], { selfPeerId: netClient.selfPeerId, bots: d.bots || 0 });
  const humans = (d.players || []).length;
  const bots = d.bots || 0;
  netSetStatus('join-lobby-status', `Waiting for the host to start… ${humans} human${humans === 1 ? '' : 's'} + ${bots} bot${bots === 1 ? '' : 's'}`, 'ok');
}
function clientHandleApp(d) {
  if (!d || typeof d !== 'object' || netState.mode !== 'client') return;
  switch (d.t) {
    case 'lobby': clientHandleLobby(d); break;
    case 'reject':
      netSetStatus('join-lobby-status', d.reason || 'The host rejected the connection.', 'error');
      onHostLeft(d.reason || 'The host rejected the connection.');
      break;
    case 'start': if (typeof clientHandleStart === 'function') clientHandleStart(d.setup); break;
    case 'snap': if (typeof clientHandleSnap === 'function') clientHandleSnap(d); break;
    case 'ev': clientHandleEvent(d.e); break;
    default:
      if (d.k) clientHandleEvent(d);
      break;
  }
}
function clientWsMessage(raw) {
  let m; try { m = JSON.parse(raw); } catch (e) { return; }
  if (!m || typeof m !== 'object') return;
  if (m.t === 'relay') clientHandleApp(m.d);
  else if (m.t === 'host-left') onHostLeft('The host closed the room.');
  else if (m.t === 'error') netSetStatus('join-lobby-status', m.msg || 'Room server error.', 'error');
}
function clientTeardown(sendLeave) {
  if (sendLeave && netState.mode === 'client') { try { clientSend({ t: 'leave' }); } catch (e) { /* ignore */ } }
  const ws = netState.ws; netState.ws = null;
  if (ws) {
    try { ws.onclose = null; ws.onmessage = null; ws.onerror = null; } catch (e) { /* ignore */ }
    try { ws.close(); } catch (e) { /* ignore */ }
  }
  const dc = netClient.channel; netClient.channel = null;
  if (dc) {
    try { dc.onclose = null; dc.onmessage = null; dc.onopen = null; } catch (e) { /* ignore */ }
    try { dc.close(); } catch (e) { /* ignore */ }
  }
  const pc = netClient.rtcPc; netClient.rtcPc = null;
  if (pc) {
    try { pc.onconnectionstatechange = null; pc.ondatachannel = null; pc.close(); } catch (e) { /* ignore */ }
  }
  netState.rtcGuest = null;
  if (netState.mode === 'client') {
    if (netClient.prevDifficulty && DIFFICULTY[netClient.prevDifficulty]) save.difficulty = netClient.prevDifficulty;
  }
  netClient.prevDifficulty = null;
  netState.mode = 'solo'; netState.transport = null; netState.lobbyOpen = false; netState.roomCode = null;
  netState.selfPeerId = null; netState.matchActive = false;
  netClient.selfPeerId = null;
  netClient.matchEnded = true;
  netClient.lastSnap = null; netClient.own = null; netClient.snapMt = null; netClient.snapLc = null;
  netClient.lobby = null;
  if (typeof clearClientProjectiles === 'function') clearClientProjectiles();
}
function onHostLeft(message) {
  if (netState.mode !== 'client') return;
  clientTeardown(false);
  const msg = message || 'The host closed the room.';
  clientResetJoinUi();
  netSetStatus('join-status', msg, 'error');
  netSetStatus('join-lobby-status', msg, 'error');
  if (matchMode === 'match' || matchState !== 'menu') {
    if (typeof goMenu === 'function') goMenu();
  }
  sfx.leave();
}
function joinRoomWs(code) {
  const clean = String(code || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
  if (clean.length !== 4) {
    netSetStatus('join-status', 'Type the 4-letter room code first.', 'error');
    sfx.select();
    return;
  }
  if (netUi.joinBusy) return;
  netUi.joinBusy = true;
  netSetStatus('join-status', `Looking for room ${clean}…`);
  wsConnect((err, ws) => {
    if (err) {
      netUi.joinBusy = false;
      netSetStatus('join-status', 'No room server reachable. The host must run "node server.js" — or use the peer-to-peer invite code below.', 'error');
      const box = $('join-webrtc-box'); if (box) box.open = true;
      sfx.leave();
      return;
    }
    let settled = false;
    let timer = 0;
    const fail = (msg) => {
      if (settled) return;
      settled = true; clearTimeout(timer); netUi.joinBusy = false;
      try { ws.onclose = null; ws.onmessage = null; ws.onerror = null; ws.close(); } catch (e) { /* ignore */ }
      netSetStatus('join-status', msg, 'error');
      sfx.leave();
    };
    timer = setTimeout(() => fail('The room server did not answer. Try again.'), 4500);
    ws.onmessage = (ev) => {
      let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (!m) return;
      if (m.t === 'joined') {
        if (settled) return;
        settled = true; clearTimeout(timer); netUi.joinBusy = false;
        netState.mode = 'client'; netState.transport = 'ws'; netState.ws = ws; netState.lobbyOpen = true;
        netState.roomCode = m.code || clean;
        ws.onmessage = (ev2) => clientWsMessage(ev2.data);
        ws.onclose = () => { if (netState.ws !== ws) return; onHostLeft('Connection to the room was lost.'); };
        ws.onerror = () => {};
        netSetStatus('join-status', '');
        clientEnterLobby(m.code || clean, m.peerId);
      } else if (m.t === 'error') {
        fail(m.msg || 'Could not join that room.');
      }
    };
    ws.onclose = () => fail('Connection closed before joining.');
    ws.onerror = () => {};
    try { ws.send(JSON.stringify({ t: 'join', code: clean })); } catch (e) { fail('Could not send the join request.'); }
  });
}
function clientLeaveRoom(msg) {
  if (netState.mode !== 'client') return;
  if (matchMode === 'match') {
    if (typeof goMenu === 'function') goMenu();   // netOnGoMenu performs the teardown
    netSetStatus('join-status', msg || 'You left the room.', '');
    return;
  }
  clientTeardown(true);
  clientResetJoinUi();
  netSetStatus('join-status', msg || 'You left the room.', '');
  sfx.leave();
}

/* ------------------------------ WebRTC fallback --------------------------- */
function netBytesToB64(bytes) {
  let s = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    s += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(s);
}
function netB64ToBytes(b64) {
  const bin = atob(String(b64 || '').trim());
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
async function netPackSignal(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  if (typeof CompressionStream !== 'undefined') {
    try {
      const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
      const buf = await new Response(stream).arrayBuffer();
      return 'LT1z' + netBytesToB64(new Uint8Array(buf));
    } catch (e) { /* compression unsupported for deflate-raw — use plain */ }
  }
  return 'LT1p' + netBytesToB64(bytes);
}
async function netUnpackSignal(code) {
  const s = String(code || '').trim().replace(/\s+/g, '');
  if (!s) throw new Error('Paste the code first.');
  if (s.startsWith('LT1z')) {
    if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot unpack compressed codes — update it or use the room server.');
    const raw = netB64ToBytes(s.slice(4));
    const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const buf = await new Response(stream).arrayBuffer();
    return JSON.parse(new TextDecoder().decode(buf));
  }
  if (s.startsWith('LT1p')) return JSON.parse(new TextDecoder().decode(netB64ToBytes(s.slice(4))));
  if (s.startsWith('{')) return JSON.parse(s);
  throw new Error('That does not look like a Lucky Towers invite code.');
}
function netWaitIce(pc, ms) {
  return new Promise((resolve) => {
    if (!pc || pc.iceGatheringState === 'complete') { resolve(); return; }
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      try { pc.removeEventListener('icegatheringstatechange', on); } catch (e) { /* ignore */ }
      clearTimeout(timer);
      resolve();
    };
    const on = () => { if (pc.iceGatheringState === 'complete') finish(); };
    try { pc.addEventListener('icegatheringstatechange', on); } catch (e) { /* ignore */ }
    const timer = setTimeout(finish, ms || 2200);
  });
}
function netRandomTag() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  try {
    const a = new Uint8Array(8);
    crypto.getRandomValues(a);
    for (let i = 0; i < 8; i++) s += chars[a[i] % chars.length];
    return s;
  } catch (e) {
    for (let i = 0; i < 8; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s;
  }
}
function wireHostRtcEntry(entry) {
  const pc = entry.pc, dc = entry.dc;
  dc.onopen = () => onHostRtcOpen(entry);
  dc.onmessage = (ev) => {
    if (entry.peerId === null) return;
    let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
    hostHandleFromPeer(entry.peerId, m);
  };
  dc.onclose = () => { if (entry.peerId !== null) hostDropPeer(entry.peerId, 'left'); };
  pc.onconnectionstatechange = () => {
    const st = pc.connectionState;
    if ((st === 'failed' || st === 'closed') && entry.peerId !== null) hostDropPeer(entry.peerId, 'left');
  };
}
function onHostRtcOpen(entry) {
  if (entry.peerId !== null) return;
  const seq = ++netState.rtcHostSeq;
  const peerId = 1000 + seq;
  entry.peerId = peerId;
  entry.connected = true;
  const pc = entry.pc, dc = entry.dc;
  hostRegisterPeer(peerId, 'rtc', (d) => {
    try { if (dc.readyState === 'open') dc.send(JSON.stringify(d)); } catch (e) { /* ignore */ }
  }, () => {
    try { dc.onclose = null; dc.onmessage = null; dc.onopen = null; dc.close(); } catch (e) { /* ignore */ }
    try { pc.onconnectionstatechange = null; pc.close(); } catch (e) { /* ignore */ }
  }, { rtcEntry: entry });
  hostBroadcastLobby();
  hostUpdateLobbyUi();
  netSetStatus('host-webrtc-status', 'Player connected over peer-to-peer! They will appear in the lobby once they say hi.', 'ok');
  const ans = $('host-answer-in'); if (ans) ans.value = '';
  sfx.join();
}
async function hostCreateOffer() {
  if (netUi.hostOfferBusy) return;
  if (netState.mode !== 'host' || !netState.lobbyOpen) hostOpenP2PLobby('');
  if (typeof RTCPeerConnection === 'undefined') {
    netSetStatus('host-webrtc-status', 'This browser does not support WebRTC peer-to-peer connections.', 'error');
    return;
  }
  if (netState.peers.size >= 7) {
    netSetStatus('host-webrtc-status', 'The room is full (8 players max).', 'error');
    return;
  }
  netUi.hostOfferBusy = true;
  const btn = $('host-webrtc-btn'); if (btn) btn.disabled = true;
  netSetStatus('host-webrtc-status', 'Gathering network info…');
  const flow = $('host-webrtc-flow'); if (flow) flow.classList.remove('is-hidden');
  const out = $('host-offer-out'); if (out) out.value = '';
  try {
    const pc = new RTCPeerConnection(NET_RTC_ICE);
    const tag = netRandomTag();
    const entry = { pc, dc: null, tag, peerId: null, connected: false, answerApplied: false };
    netState.rtcOffers.push(entry);
    const dc = pc.createDataChannel('lucky', { ordered: true });
    entry.dc = dc;
    wireHostRtcEntry(entry);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await netWaitIce(pc, 2200);
    const sdp = pc.localDescription ? pc.localDescription.sdp : offer.sdp;
    const code = await netPackSignal({ v: 1, t: 'offer', tag, sdp });
    if (out) out.value = code;
    netSetStatus('host-webrtc-status', 'Invite ready! Send it to your friend. When they reply with a code, paste it below and press Connect player.', 'ok');
  } catch (err) {
    netSetStatus('host-webrtc-status', 'Could not create an invite: ' + ((err && err.message) || 'WebRTC unavailable.'), 'error');
  }
  netUi.hostOfferBusy = false;
  if (btn) btn.disabled = false;
}
async function hostAcceptAnswer() {
  if (netUi.hostOfferBusy) return;
  const inp = $('host-answer-in');
  const raw = inp ? inp.value : '';
  if (!String(raw || '').trim()) {
    netSetStatus('host-webrtc-status', 'Paste your friend\'s reply code first.', 'error');
    return;
  }
  netUi.hostOfferBusy = true;
  netSetStatus('host-webrtc-status', 'Checking the reply code…');
  try {
    const payload = await netUnpackSignal(raw);
    if (!payload || payload.t !== 'answer' || !payload.sdp) throw new Error('That code is not a reply code — paste the code your friend sent back.');
    if (netState.mode !== 'host' || !netState.lobbyOpen) throw new Error('Open a room first, then create an invite code.');
    let pool = netState.rtcOffers.filter((o) => !o.connected && o.peerId === null);
    if (payload.tag) pool = pool.filter((o) => o.tag === payload.tag);
    const entry = pool.length ? pool[pool.length - 1] : null;
    if (!entry) throw new Error('That reply does not match a pending invite. Press "Create invite code" again and send the fresh code.');
    await entry.pc.setRemoteDescription({ type: 'answer', sdp: payload.sdp });
    entry.answerApplied = true;
    if (entry.dc && entry.dc.readyState === 'open') onHostRtcOpen(entry);
    netSetStatus('host-webrtc-status', 'Reply accepted — finishing the handshake…', 'ok');
    if (inp) inp.value = '';
  } catch (err) {
    netSetStatus('host-webrtc-status', 'Could not connect: ' + ((err && err.message) || 'invalid reply code.'), 'error');
  }
  netUi.hostOfferBusy = false;
}
function closePendingGuestRtc() {
  const g = netState.rtcGuest;
  if (g && g.pc) {
    try { g.pc.ondatachannel = null; g.pc.onconnectionstatechange = null; g.pc.close(); } catch (e) { /* ignore */ }
  }
  netState.rtcGuest = null;
  const dc = netClient.channel;
  if (dc && dc.readyState !== 'open') {
    netClient.channel = null;
    try { dc.onclose = null; dc.onmessage = null; dc.onopen = null; dc.close(); } catch (e) { /* ignore */ }
  }
  if (netState.mode !== 'client') {
    const pc = netClient.rtcPc;
    netClient.rtcPc = null;
    if (pc) { try { pc.close(); } catch (e) { /* ignore */ } }
  }
}
function attachGuestChannel(dc) {
  if (netClient.channel === dc) return;
  netClient.channel = dc;
  dc.onopen = () => guestRtcOpen(dc);
  dc.onmessage = (ev) => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } clientHandleApp(m); };
  dc.onclose = () => {
    if (netState.mode === 'client' && netState.transport === 'rtc' && netClient.channel === dc) onHostLeft('The host closed the room.');
  };
  if (dc.readyState === 'open') guestRtcOpen(dc);
}
function guestRtcOpen(dc) {
  if (netState.mode === 'client') return;
  netState.mode = 'client'; netState.transport = 'rtc'; netState.ws = null; netState.lobbyOpen = true;
  netState.roomCode = 'P2P';
  const g = netState.rtcGuest;
  if (g && g.pc) { netClient.rtcPc = g.pc; g.pc.onconnectionstatechange = () => {}; }
  netState.rtcGuest = null;
  clientEnterLobby('P2P', null);
}
async function guestMakeAnswer() {
  if (netUi.guestAnswerBusy) return;
  if (netState.mode === 'client') {
    netSetStatus('join-webrtc-status', 'You are already connected to a room. Leave it first.', 'error');
    return;
  }
  if (typeof RTCPeerConnection === 'undefined') {
    netSetStatus('join-webrtc-status', 'This browser does not support WebRTC peer-to-peer connections.', 'error');
    return;
  }
  const inp = $('join-offer-in');
  const raw = inp ? inp.value : '';
  if (!String(raw || '').trim()) {
    netSetStatus('join-webrtc-status', 'Paste the host\'s invite code first.', 'error');
    return;
  }
  netUi.guestAnswerBusy = true;
  const btn = $('join-offer-make'); if (btn) btn.disabled = true;
  netSetStatus('join-webrtc-status', 'Reading invite and gathering network info…');
  try {
    const payload = await netUnpackSignal(raw);
    if (!payload || payload.t !== 'offer' || !payload.sdp) throw new Error('That code is not a host invite — paste the invite code the host sent you.');
    closePendingGuestRtc();
    const pc = new RTCPeerConnection(NET_RTC_ICE);
    netState.rtcGuest = { pc, tag: payload.tag || '' };
    netClient.rtcPc = pc;
    pc.ondatachannel = (ev) => {
      if (!ev || !ev.channel) return;
      if (netClient.channel && netClient.channel !== ev.channel) return;
      attachGuestChannel(ev.channel);
    };
    pc.onconnectionstatechange = () => {
      const st = pc.connectionState;
      if ((st === 'failed' || st === 'closed') && netState.mode === 'client' && netState.transport === 'rtc') {
        onHostLeft('The peer-to-peer connection closed.');
      }
    };
    await pc.setRemoteDescription({ type: 'offer', sdp: payload.sdp });
    const ans = await pc.createAnswer();
    await pc.setLocalDescription(ans);
    await netWaitIce(pc, 2200);
    const sdp = pc.localDescription ? pc.localDescription.sdp : ans.sdp;
    const reply = await netPackSignal({ v: 1, t: 'answer', tag: payload.tag || '', sdp });
    const out = $('join-offer-out'); if (out) out.value = reply;
    const flow = $('join-webrtc-flow'); if (flow) flow.classList.remove('is-hidden');
    netSetStatus('join-webrtc-status', 'Reply code ready! Send it back to the host. You\'ll join automatically once they connect.', 'ok');
  } catch (err) {
    closePendingGuestRtc();
    netSetStatus('join-webrtc-status', 'Could not read that invite: ' + ((err && err.message) || 'invalid code.'), 'error');
  }
  netUi.guestAnswerBusy = false;
  if (btn) btn.disabled = false;
}

/* ------------------------------ host: match start ------------------------- */
function hostBuildRoster() {
  const roster = [];
  roster.push({ name: netSafeName(save.name || 'You'), netId: 1, kind: 'local', palette: PLAYER_PALETTE });
  const guests = hostGreetedGuests();
  const styleDeck = shuffle(BOT_STYLE_DECK);
  const namePool = shuffle(BOT_NAMES);
  let gi = 0;
  for (const p of guests) {
    roster.push({
      name: p.name, netId: p.netId, kind: 'human', peerId: p.peerId,
      palette: BOT_PALETTES[(gi + 1) % BOT_PALETTES.length], styleId: null
    });
    gi++;
  }
  const bots = hostEffectiveBots();
  for (let b = 0; b < bots; b++) {
    roster.push({
      name: namePool[(b + gi * 2) % namePool.length], netId: 100 + b, kind: 'bot',
      palette: BOT_PALETTES[(gi + 2 + b) % BOT_PALETTES.length], styleId: styleDeck[b % styleDeck.length]
    });
  }
  return roster;
}
function hostStartMatch() {
  if (netState.mode !== 'host' || !netState.lobbyOpen) return;
  if (matchMode === 'match' && (matchState === 'countdown' || matchState === 'playing')) return;
  let guests = hostGreetedGuests();
  if (guests.length === 0 && (save.host.bots | 0) === 0) {
    save.host.bots = 2;
    persistSetting('hbots', 2);
    syncHostPrefsUi();
    hostUpdateLobbyUi();
    netSetStatus('host-status', 'Added 2 bots so there is someone to fight!', '');
  }
  const roster = hostBuildRoster();
  const themeId = save.host.map;
  const difficulty = save.host.difficulty;
  netState.prevDifficulty = save.difficulty;
  save.difficulty = difficulty;
  netState.matchActive = true;
  netState.blockAdds = []; netState.blockRemoves = [];
  for (const p of guests) {
    p.input = null; p.breakCd = 0;
    const setup = {
      themeId, difficulty,
      roster: roster.map((r) => ({
        name: r.name, netId: r.netId, kind: r.kind === 'local' ? 'human' : r.kind,
        peerId: r.peerId || null, palette: r.palette, styleId: r.styleId || null
      })),
      youNetId: p.netId
    };
    try { p.send({ t: 'start', setup }); } catch (e) { /* ignore */ }
  }
  const hostRoster = roster.map((r) => Object.assign({}, r));
  startMatch({ themeId, roster: hostRoster, bots: hostRoster.filter((r) => r.kind === 'bot').length, difficulty });
}
function clientHandleStart(setup) {
  if (netState.mode !== 'client') return;
  if (!setup || !Array.isArray(setup.roster) || !setup.roster.length) return;
  const c = netClient;
  c.youNetId = setup.youNetId || 0;
  if (!c.prevDifficulty) c.prevDifficulty = save.difficulty;
  if (DIFFICULTY[setup.difficulty]) save.difficulty = setup.difficulty;
  c.matchEnded = false;
  c.deathHandled = false; c.endHandled = false; c.phase = 'countdown';
  c.lastSnap = null; c.own = null; c.snapMt = null; c.snapLc = null; c.snapCd = null;
  c.snapSeq = 0; c.snapAt = 0;
  c.banner = { sig: '', state: null };
  c.chestPresent = false;
  c.inputAcc = 0; c.lastInputSig = ''; c.lastInputAt = 0;
  c.pendingJ = 0; c.pendingA = 0; c.pendingB = 0;
  netState.matchActive = true;
  const roster = setup.roster.map((r) => {
    const base = { name: r.name, netId: r.netId, peerId: r.peerId || null, palette: r.palette };
    if (r.netId === c.youNetId) return Object.assign(base, { kind: 'local', palette: PLAYER_PALETTE });
    return Object.assign(base, { kind: r.kind, visual: true });
  });
  const botCount = roster.filter((r) => r.kind === 'bot').length;
  startMatch({ themeId: setup.themeId, roster, bots: botCount, difficulty: setup.difficulty });
}

/* ------------------------------ host: remote humans ----------------------- */
const _netEye = new THREE.Vector3();
const _netDir = new THREE.Vector3();
function updateRemoteHumans(dt) {
  if (netState.mode !== 'host') return;
  for (const e of entities) {
    if (!e.alive || e.attract || !e.isRemoteHuman) continue;
    const peer = netState.peers.get(e.peerId);
    if (peer && peer.breakCd > 0) peer.breakCd = Math.max(0, peer.breakCd - dt);
    const st = peer && peer.input;
    if (!st) { e.wishX = 0; e.wishZ = 0; continue; }
    e.yaw = st.yaw;
    e.pitch = st.pitch;
    if (st.sel >= 0 && st.sel < HOTBAR_SLOTS && st.sel !== e.selected) selectSlot(e, st.sel, { force: true });
    if (st.jumpBuf > 0) {
      st.jumpBuf = Math.max(0, st.jumpBuf - dt);
      if (e.onGround) { e.jumpQueued = true; st.jumpBuf = 0; }
    }
    let f = (st.u ? 1 : 0) - (st.d ? 1 : 0);
    let s = (st.r ? 1 : 0) - (st.l ? 1 : 0);
    if (f !== 0 && s !== 0) { f *= 0.70710678; s *= 0.70710678; }
    const yaw = e.yaw;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const wantSprint = st.s && f > 0.1 && !(e.effects.slow > 0);
    let speed = wantSprint ? theme.sprintSpeed : theme.walkSpeed;
    if (e.effects.speed > 0) speed *= 1.35;
    if (e.effects.slow > 0) speed *= 0.58;
    e.wishX = (f * fx + s * rx) * speed;
    e.wishZ = (f * fz + s * rz) * speed;
    if (st.primaryQueued > 0) {
      st.primaryQueued = Math.max(0, st.primaryQueued - 1);
      e.attackAnim = 1;
      if (e.remote && !e.remote.dead) {
        detonateRemoteProjectile(e.remote, e);
        e.model.swing = 1;
      } else {
        useSelectedItem(e, {});
      }
      if (!e.alive) continue;
    }
    if (st.breakQueued > 0) {
      st.breakQueued = 0;
      if (!peer || peer.breakCd <= 0) {
        if (peer) peer.breakCd = 0.18;
        const eye = entityEye(e, _netEye);
        const dir = getLookDir(e, _netDir);
        const hit = raycastBlocks(eye, dir, REACH);
        if (hit && hit.rec && hit.rec.kind !== 'chestPlatform') {
          world.removeBlock(hit.x, hit.y, hit.z);
          spawnBlockSparks(hit.x, hit.y, hit.z, hit.rec.type, 8);
          sfx.breakBlock();
        }
      }
    }
  }
}

/* ------------------------------ client: input out ------------------------- */
function netClientBuildInput() {
  const k = input.keys || {};
  const p = player;
  return {
    u: !!(k.KeyW || k.ArrowUp),
    d: !!(k.KeyS || k.ArrowDown),
    l: !!(k.KeyA || k.ArrowLeft),
    r: !!(k.KeyD || k.ArrowRight),
    s: !!(k.ShiftLeft || k.ShiftRight),
    j: netClient.pendingJ,
    y: +camYaw.toFixed(3),
    p: +camPitch.toFixed(3),
    sel: p ? p.selected : 0,
    a: netClient.pendingA,
    b: netClient.pendingB
  };
}
function netSendInput(force) {
  if (netState.mode !== 'client' || !netState.matchActive) return;
  if (matchMode !== 'match' || !player) return;
  if (matchState !== 'playing' && matchState !== 'countdown') return;
  const d = netClientBuildInput();
  const sig = `${d.u ? 1 : 0}${d.d ? 1 : 0}${d.l ? 1 : 0}${d.r ? 1 : 0}${d.s ? 1 : 0}|${d.j}|${d.y}|${d.p}|${d.sel}|${d.a}|${d.b}`;
  const now = performance.now();
  if (!force && sig === netClient.lastInputSig && now - netClient.lastInputAt < 250) return;
  netClient.lastInputSig = sig;
  netClient.lastInputAt = now;
  clientSend({ t: 'input', d });
}
function netClientJumpPressed() {
  netClient.pendingJ++;
  netSendInput(true);
}
function netClientPrimaryAction() {
  netClient.pendingA++;
  if (player) {
    player.yaw = camYaw; player.pitch = camPitch;
    if (vmState) vmState.swing = Math.max(vmState.swing || 0, 0.6);
  }
  netSendInput(true);
}
function netClientBreakRequest() {
  // local prediction of the break feedback — the block itself disappears with the host snapshot
  if (player && player.alive) {
    const eye = entityEye(player, _netEye);
    const dir = getLookDir(player, _netDir);
    const hit = raycastBlocks(eye, dir, REACH);
    if (hit && hit.rec && hit.rec.kind !== 'chestPlatform') {
      sparks.burst(new THREE.Vector3(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5), 12, BREAK_COLORS[hit.rec.type] || BREAK_COLORS.stone, 3.4, { gravity: 11, life: 0.5, radius: 0.4 });
      flashCrosshair('is-break', 170);
      player.model.swing = 1;
      player.attackAnim = 1;
      cameraShake = Math.max(cameraShake, 0.04);
    }
  }
  netClient.pendingB++;
  netSendInput(true);
  return true;
}
function netClientSelChanged() {
  netSendInput(true);
}

/* ------------------------------ client: simulation ------------------------ */
function netReconcileLocal(p, own, dt) {
  if (!own || !own.alive) return;
  // the snapshot describes where the host had us a little while ago — roll it forward
  // with the host velocity so smooth movement doesn't rubber-band behind the server
  const age = clamp((performance.now() - (netClient.snapAt || performance.now())) / 1000, 0, 0.22);
  const ex = own.x + own.vx * age, ez = own.z + own.vz * age;
  const ey = own.y + own.vy * age * (own.onGround ? 0 : 1);
  const dx = ex - p.x, dy = ey - p.y, dz = ez - p.z;
  const err = Math.hypot(dx, dz);
  if (err > 2.5 || Math.abs(dy) > 2.5) {
    // only teleport when we are really out of sync (or the host says we're grounded far away)
    const rawErr = Math.hypot(own.x - p.x, own.z - p.z);
    if (rawErr > 1.4 || err > 2.5 || Math.abs(own.y - p.y) > 2.5) {
      p.x = ex; p.y = own.y; p.z = ez;
      p.vx = own.vx; p.vy = own.vy; p.vz = own.vz;
      p.onGround = own.onGround;
      return;
    }
  }
  if (err > 0.004) {
    const k = Math.min(1, dt * (err > 0.7 ? 18 : 7));
    p.x += dx * k; p.z += dz * k;
  }
  if (Math.abs(dy) > 0.004) p.y += dy * Math.min(1, dt * (own.onGround ? 14 : 8));
  // adopt host velocity when it clearly differs (knockback, updraft, dash, launches)
  const dv = Math.hypot(own.vx - p.vx, own.vy - p.vy, own.vz - p.vz);
  const hostSpeed = Math.hypot(own.vx, own.vy, own.vz);
  if (dv > 5.5 || hostSpeed > 7.5) {
    p.vx = lerp(p.vx, own.vx, 0.5);
    p.vy = lerp(p.vy, own.vy, 0.5);
    p.vz = lerp(p.vz, own.vz, 0.5);
  }
  if (own.onGround && !p.onGround && Math.abs(own.y - p.y) < 0.08) { p.onGround = true; p.y = own.y; }
}
function simulateClientNet(dt) {
  matchTime += dt;
  lootClock += dt;
  const interval = doubleLootActive ? 1.5 : 3.0;
  if (lootClock > interval + 0.3) lootClock -= interval;
  const c = netClient;
  if (c.snapMt !== null && c.snapMt !== undefined) {
    const dmt = c.snapMt - matchTime;
    if (Math.abs(dmt) > 0.5) matchTime = c.snapMt;
    else matchTime += dmt * Math.min(1, dt * 2.5);
  }
  if (c.snapLc !== null && c.snapLc !== undefined) {
    const dlc = c.snapLc - lootClock;
    if (Math.abs(dlc) > 0.45) lootClock = c.snapLc;
    else lootClock += dlc * Math.min(1, dt * 3);
  }
  updateClientBannerTimer();
  const p = player;
  if (!p) return;
  // local timers only — the host resolves poison, regen, hazards and damage
  if (p.attackCooldown > 0) p.attackCooldown = Math.max(0, p.attackCooldown - dt);
  if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
  if (p.hurtFlash > 0) p.hurtFlash = Math.max(0, p.hurtFlash - dt);
  if (p.attackAnim > 0) p.attackAnim = Math.max(0, p.attackAnim - dt * 4.5);
  if (p.knockTimer > 0) p.knockTimer = Math.max(0, p.knockTimer - dt);
  if (!p.alive || matchState !== 'playing') return;
  updatePlayerControl(dt);
  stepEntityPhysics(p, dt, { noHazards: true });
  if (c.own) netReconcileLocal(p, c.own, dt);
}
function updateCountdownClient(dt) {
  const c = netClient;
  if (c.phase === 'playing') { clientGoNet(); return; }
  const hostCd = (typeof c.snapCd === 'number') ? c.snapCd : null;
  if (hostCd !== null) {
    if (Math.abs(hostCd - countdownT) > 0.25) countdownT = hostCd;
    else countdownT += (hostCd - countdownT) * Math.min(1, dt * 12);
  }
  countdownT -= dt;
  const cd = $('countdown');
  const numEl = $('countdown-num');
  if (!cd || !numEl) return;
  if (countdownT > 0) {
    const n = Math.max(1, Math.ceil(countdownT));
    if (n !== countdownShown) {
      countdownShown = n;
      numEl.textContent = String(n);
      numEl.style.animation = 'none'; void numEl.offsetWidth; numEl.style.animation = '';
      sfx.countdown(false);
    }
    return;
  }
  // our local timer ran out — wait for the host's clock if it is still ticking
  if (hostCd === null || hostCd <= 0.06) { clientGoNet(); return; }
  numEl.textContent = '1';
}
function clientGoNet() {
  if (matchState !== 'countdown') return;
  countdownT = 0;
  countdownShown = 0;
  const cd = $('countdown');
  const numEl = $('countdown-num');
  if (cd && numEl) {
    const k = cd.querySelector('.countdown-kicker');
    if (k) k.textContent = 'GLASS SHATTERED';
    numEl.textContent = 'GO!';
    numEl.style.animation = 'none'; void numEl.offsetWidth; numEl.style.animation = '';
    cd.classList.add('is-go');
  }
  sfx.countdown(true);
  sfx.alarm();
  shatterCages();
  matchState = 'playing';
  matchTime = 0;
  lootClock = 0.35;
  goHideTimer = 0.72;
  flashWhite = Math.max(flashWhite, 0.26);
  cameraShake = Math.max(cameraShake, 0.22);
  lastTime = performance.now();
  netSendInput(true);
}

/* ------------------------------ host: snapshots --------------------------- */
const NET_EFF_KEYS = ['speed', 'jump', 'regen', 'chaos', 'slow', 'weak', 'poison'];
function netSerializeEntities() {
  const out = [];
  for (const e of entities) {
    if (e.attract) continue;
    const eff = NET_EFF_KEYS.map((k) => +(((e.effects && e.effects[k]) || 0).toFixed(1)));
    const inv = e.hotbar.map((s) => (s ? [s.id, s.count] : null));
    out.push([
      e.netId || 0, +e.x.toFixed(2), +e.y.toFixed(2), +e.z.toFixed(2),
      +e.vx.toFixed(2), +e.vy.toFixed(2), +e.vz.toFixed(2),
      +e.yaw.toFixed(3), +e.pitch.toFixed(3),
      +e.hp.toFixed(2), e.armor | 0, e.alive ? 1 : 0, e.onGround ? 1 : 0, e.kills | 0,
      inv, e.selected | 0, eff, e.loot | 0, e.blocksPlaced | 0
    ]);
  }
  return out;
}
function hostBuildSnapshot() {
  const proj = [];
  for (const p of projectiles) {
    if (!p || p.dead) continue;
    proj.push([
      p.netId || 0, p.type, +p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2),
      +p.vx.toFixed(1), +p.vy.toFixed(1), +p.vz.toFixed(1), +p.gravity.toFixed(1),
      +p.age.toFixed(1), +(p.fuse || 0).toFixed(1), +(p.spin || 0).toFixed(1),
      p.owner ? (p.owner.netId || 0) : 0
    ]);
  }
  const b = (activeEvent && eventState && eventState.banner) ? eventState.banner : null;
  const ev = b ? {
    type: activeEvent, t: b.title, s: b.sub, tone: b.tone || '', ico: b.icon || '',
    d: b.duration || 0, end: eventState.endAt || 0
  } : null;
  const snap = {
    t: 'snap',
    mt: +matchTime.toFixed(2),
    lc: +lootClock.toFixed(2),
    ph: matchState,
    cd: +countdownT.toFixed(2),
    lv: +lavaY.toFixed(2),
    ev,
    dl: doubleLootActive ? 1 : 0,
    jb: jumpBoostActive ? 1 : 0,
    ch: chestState ? { x: +chestState.x.toFixed(2), z: +chestState.z.toFixed(2), opened: !!chestState.opened } : null,
    ents: netSerializeEntities(),
    proj
  };
  if (netState.blockAdds.length || netState.blockRemoves.length) {
    snap.blk = { a: netState.blockAdds, r: netState.blockRemoves };
    netState.blockAdds = [];
    netState.blockRemoves = [];
  }
  return snap;
}
function hostFlushSnapshot(finalWinner) {
  const snap = hostBuildSnapshot();
  if (finalWinner !== undefined) {
    snap.ph = 'ended';
    snap.w = (finalWinner && finalWinner.netId) ? finalWinner.netId : 0;
  }
  hostBroadcast(snap);
  return snap;
}

/* ------------------------------ client: snapshots ------------------------- */
function clearClientProjectiles() {
  const proj = netClient.proj;
  if (proj) {
    for (const p of proj.values()) {
      if (p.mesh) {
        if (p.mesh.parent) p.mesh.parent.remove(p.mesh);
        p.mesh.traverse((o) => {
          if (o.geometry) o.geometry.dispose();
          if (o.material) o.material.dispose();
        });
      }
    }
    proj.clear();
  }
  if (netClient.remote) netClient.remote.clear();
}
function clientSyncInventory(p, inv, snapSel) {
  let changed = false;
  for (let i = 0; i < HOTBAR_SLOTS; i++) {
    const cur = p.hotbar[i];
    const raw = inv && inv[i];
    const nw = raw ? { id: raw[0], count: raw[1] } : null;
    const diff = (!cur && nw) || (cur && !nw) || (cur && nw && (cur.id !== nw.id || cur.count !== nw.count));
    if (!diff) continue;
    if (nw && (!cur || cur.id !== nw.id || nw.count > cur.count)) slotPopUntil[i] = performance.now() + 360;
    p.hotbar[i] = nw;
    changed = true;
  }
  if (!p.hotbar[p.selected]) {
    if (Number.isInteger(snapSel) && snapSel >= 0 && snapSel < HOTBAR_SLOTS && p.hotbar[snapSel]) {
      p.selected = snapSel;
      changed = true;
    } else {
      const first = p.hotbar.findIndex(Boolean);
      const pick = first >= 0 ? first : 0;
      if (pick !== p.selected) { p.selected = pick; changed = true; }
    }
  }
  if (changed) {
    hotbarDirty = true; itemDirty = true;
    const sel = p.hotbar[p.selected];
    const want = sel ? sel.id : null;
    if (vmState.currentId !== want) equipViewItem(want);
  }
}
function clientApplyBlocks(blk) {
  if (!blk || !world) return;
  if (blk.r) {
    for (const r of blk.r) {
      const rec = world.get(r[0], r[1], r[2]);
      if (rec && !rec.base) world.removeBlock(r[0], r[1], r[2]);
    }
  }
  if (blk.a) {
    for (const a of blk.a) {
      if (world.has(a[0], a[1], a[2])) continue;
      world.addBlock(a[0], a[1], a[2], a[3], { kind: a[4] || 'placed' });
    }
  }
}
function clientApplyChest(ch) {
  const c = netClient;
  if (ch) {
    if (!c.chestPresent) {
      spawnChestVisual(ch.x, ch.z);
      chestState = { x: ch.x, z: ch.z, cells: [], opened: !!ch.opened, claimer: null, born: worldTime };
      c.chestPresent = true;
    }
    if (chestState) {
      chestState.x = ch.x; chestState.z = ch.z; chestState.opened = !!ch.opened;
    }
  } else if (c.chestPresent) {
    removeChest(true);
    c.chestPresent = false;
  }
}
function clientApplyEventBanner(ev) {
  const c = netClient;
  const sig = ev ? `${ev.type}|${ev.t}|${ev.end}` : '';
  if (sig === c.banner.sig) return;
  c.banner.sig = sig;
  if (!ev) {
    activeEvent = null; eventState = null;
    lavaRiseActive = false;
    hideEventBanner();
    return;
  }
  activeEvent = ev.type;
  eventState = { type: ev.type, startedAt: matchTime, endAt: ev.end, duration: ev.d || 0, banner: { type: ev.type, title: ev.t, sub: ev.s, tone: ev.tone || '', icon: ev.ico || '', duration: ev.d || 0 } };
  if (ev.type === 'lava') lavaRiseActive = true;
  const remain = Math.max(0.5, ev.end - matchTime);
  showEventBanner(ev.type, ev.t, ev.s, ev.tone || '', ev.ico || '', remain);
}
function clientEndEventLight() {
  const type = activeEvent;
  if (!type) return;
  if (type === 'double') { doubleLootActive = false; if (lootClock > 1.5) lootClock = 1.5; }
  else if (type === 'jump') jumpBoostActive = false;
  else if (type === 'lava') lavaRiseActive = false;
  else if (type === 'chest') { if (netClient.chestPresent) { removeChest(true); netClient.chestPresent = false; } }
  activeEvent = null; eventState = null;
  hideEventBanner();
  netClient.banner.sig = '';
}
function updateClientBannerTimer() {
  if (matchState !== 'playing' || !activeEvent || !eventState) return;
  if (matchTime >= eventState.endAt) {
    clientEndEventLight();
    return;
  }
  const timerEl = $('event-banner-timer');
  if (timerEl) timerEl.textContent = Math.ceil(eventState.endAt - matchTime) + 's';
}
function clientSyncProjectiles(list, dt) {
  const c = netClient;
  const seen = new Set();
  if (Array.isArray(list)) {
    for (const row of list) {
      const netId = row[0];
      if (!netId) continue;
      seen.add(netId);
      let p = c.proj.get(netId);
      if (!p) {
        const mesh = projectileMesh(row[1]);
        scene.add(mesh);
        p = { netId, type: row[1], mesh, x: row[2], y: row[3], z: row[4], vx: 0, vy: 0, vz: 0, gravity: row[8] || 9, age: row[9] || 0, fuse: row[10] || 0, spin: row[11] || 0, tx: row[2], ty: row[3], tz: row[4], gx: 0, gy: 0, gz: 0, since: 0 };
        p.vx = row[5]; p.vy = row[6]; p.vz = row[7];
        mesh.position.set(p.x, p.y, p.z);
        c.proj.set(netId, p);
      } else {
        p.type = row[1];
        p.vx = row[5]; p.vy = row[6]; p.vz = row[7];
        p.gravity = row[8] || 9; p.age = row[9] || 0; p.fuse = row[10] || 0; p.spin = row[11] || 0;
        const jump = Math.hypot(row[2] - p.x, row[3] - p.y, row[4] - p.z);
        if (jump > 3.5) { p.x = row[2]; p.y = row[3]; p.z = row[4]; }
        p.tx = row[2]; p.ty = row[3]; p.tz = row[4];
        p.since = 0;
      }
    }
  }
  for (const [id, p] of Array.from(c.proj.entries())) {
    if (seen.has(id)) continue;
    if (p.mesh) {
      if (p.mesh.parent) p.mesh.parent.remove(p.mesh);
      p.mesh.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    }
    c.proj.delete(id);
  }
}
function clientInterpolateProjectiles(dt) {
  const c = netClient;
  for (const p of c.proj.values()) {
    p.age += dt; p.since += dt;
    p.vy -= p.gravity * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    const t = p.since;
    const ex = p.tx + p.vx * t;
    const ey = p.ty + p.vy * t - 0.5 * p.gravity * t * t;
    const ez = p.tz + p.vz * t;
    const k = Math.min(1, dt * 10);
    p.x += (ex - p.x) * k; p.y += (ey - p.y) * k; p.z += (ez - p.z) * k;
    p.mesh.position.set(p.x, p.y, p.z);
    if (p.type === 'arrow') p.mesh.lookAt(p.x + p.vx, p.y + p.vy, p.z + p.vz);
    else if (p.type === 'bomb') {
      p.mesh.rotation.x += p.spin * dt;
      p.mesh.rotation.z += p.spin * 0.6 * dt;
      const spark = p.mesh.children[p.mesh.children.length - 1];
      if (spark) spark.scale.setScalar(0.85 + 0.35 * Math.sin(worldTime * 26 + p.age * 9));
    } else if (p.type === 'steal') {
      p.mesh.rotation.y += p.spin * dt;
      p.mesh.rotation.x += p.spin * 0.5 * dt;
    } else if (p.type === 'remote') {
      p.mesh.rotation.y += 1.4 * dt;
      p.mesh.rotation.x += 0.5 * dt;
    }
  }
}
function clientInterpolateRemotes(dt) {
  const c = netClient;
  for (const e of entities) {
    if (e.isPlayer) continue;
    const t = c.remote.get(e.netId);
    if (e.hurtFlash > 0) e.hurtFlash = Math.max(0, e.hurtFlash - dt);
    if (e.invuln > 0) e.invuln = Math.max(0, e.invuln - dt);
    if (!t || !e.remoteVisual) continue;
    const dx = t.x - e.x, dy = t.y - e.y, dz = t.z - e.z;
    if (Math.abs(dx) > 6 || Math.abs(dz) > 6 || Math.abs(dy) > 5) {
      e.x = t.x; e.y = t.y; e.z = t.z;
    } else {
      const k = Math.min(1, dt * 17);
      e.x += dx * k; e.z += dz * k;
      e.y += dy * Math.min(1, dt * 20);
    }
    let dyaw = t.yaw - e.yaw;
    while (dyaw > Math.PI) dyaw -= TAU;
    while (dyaw < -Math.PI) dyaw += TAU;
    e.yaw += dyaw * Math.min(1, dt * 18);
    e.pitch = t.pitch;
  }
}
function clientHandleSnap(snap) {
  if (netState.mode !== 'client' || !snap || snap.t !== 'snap') return;
  const c = netClient;
  c.lastSnap = snap;
  c.snapSeq++;
  c.snapAt = performance.now();
  if (typeof snap.mt === 'number') c.snapMt = snap.mt;
  if (typeof snap.lc === 'number') c.snapLc = snap.lc;
  if (typeof snap.cd === 'number') c.snapCd = snap.cd;
  if (snap.ph) c.phase = snap.ph;
  if (matchMode !== 'match') return;

  if (snap.blk) clientApplyBlocks(snap.blk);
  clientApplyChest(snap.ch || null);
  doubleLootActive = !!snap.dl;
  jumpBoostActive = !!snap.jb;
  if (typeof snap.lv === 'number') lavaY = snap.lv;
  if (matchState === 'playing' || matchState === 'countdown') clientApplyEventBanner(snap.ev || null);

  // projectiles (visual extrapolation)
  clientSyncProjectiles(snap.proj || [], 0);

  const rows = snap.ents || [];
  const effK = NET_EFF_KEYS;
  for (const row of rows) {
    const netId = row[0];
    if (!netId) continue;
    if (netId === c.youNetId && player) {
      const p = player;
      c.own = { x: row[1], y: row[2], z: row[3], vx: row[4], vy: row[5], vz: row[6], hp: row[9], armor: row[10], alive: !!row[11], onGround: !!row[12], kills: row[13] };
      p.hp = row[9]; p.armor = row[10] | 0; p.kills = row[13] | 0;
      p.loot = row[17] | 0; p.blocksPlaced = row[18] | 0;
      if (Array.isArray(row[16])) {
        for (let i = 0; i < effK.length; i++) p.effects[effK[i]] = row[16][i] || 0;
      }
      clientSyncInventory(p, row[14], row[15]);
      if (!row[11] && p.alive && matchState === 'playing' && !c.deathHandled) {
        let aliveN = 0;
        for (const r2 of rows) if (r2[0] !== netId && r2[11]) aliveN++;
        clientOnOwnDeath({ k: 'death', place: aliveN + 1, killer: 0, cause: 'hit' });
      }
      continue;
    }
    if (netId === c.youNetId) continue;
    let e = null;
    for (const ent of entities) if (ent.netId === netId && !ent.isPlayer) { e = ent; break; }
    if (!e) continue;
    if (row[11]) {
      if (!e.alive) { e.alive = true; e.hurtFlash = 0.2; }
      c.remote.set(netId, { x: row[1], y: row[2], z: row[3], yaw: row[7], pitch: row[8] });
      e.vx = row[4]; e.vz = row[6];
      e.onGround = !!row[12];
      const newHp = row[9];
      if (e._netHp !== undefined && newHp < e._netHp - 0.05) e.hurtFlash = 0.22;
      e._netHp = newHp;
      e.hp = newHp; e.armor = row[10] | 0; e.kills = row[13] | 0;
      e.loot = row[17] | 0; e.blocksPlaced = row[18] | 0;
      if (e.selected !== row[15] || e.remoteVisual) {
        e.selected = row[15] | 0;
        e.hotbar = Array.isArray(row[14]) ? row[14].map((s) => (s ? { id: s[0], count: s[1] } : null)) : e.hotbar;
      }
      if (Array.isArray(row[16])) {
        for (let i = 0; i < effK.length; i++) e.effects[effK[i]] = row[16][i] || 0;
      }
    } else if (e.alive) {
      e.alive = false; e.hp = 0; e.hpBarDirty = true;
      if (e.root) e.root.visible = false;
      if (e.remoteVisual) {
        sparks.burst(new THREE.Vector3(e.x, e.y + 1.0, e.z), 22, ['#ff8497', '#ffd35c', '#ffffff'], 4.6, { gravity: 11, life: 0.8, radius: 0.5, up: 2 });
      }
    }
  }

  if (snap.ph === 'ended' && matchState !== 'ended' && !c.endHandled) {
    clientOnEnd({ w: snap.w || 0 });
  }
}

/* ------------------------------ client: events ---------------------------- */
function clientPlayNetSfx(name) {
  switch (name) {
    case 'place': sfx.place(); break;
    case 'break': sfx.breakBlock(); break;
    case 'swing': sfx.swing(); break;
    case 'hit': sfx.hit(); break;
    case 'kill': sfx.kill(); break;
    case 'hurt': sfx.hurt(); break;
    case 'bow': sfx.bow(); break;
    case 'explosion': sfx.explosion(); break;
    case 'alarm': sfx.alarm(); break;
    case 'eat': sfx.eat(); break;
    case 'drink': sfx.drink(); break;
    case 'updraft': sfx.updraft(); break;
    case 'dash': sfx.dash(); break;
    case 'floor': sfx.floor(); break;
    case 'totem': sfx.totem(); break;
    case 'chest': sfx.chest(); break;
    case 'loot': sfx.loot('rare'); break;
    default: break;
  }
}
function clientBoom(x, y, z, radius) {
  const pos = new THREE.Vector3(x, y, z);
  sparks.burst(pos, 46, ['#fff1b8', '#ffd35c', '#ff9e3d', '#ff5b3a', '#ffffff'], 9.5, { gravity: 11, life: 0.75, radius: 0.5, up: 1.8 });
  sparks.burst(pos, 16, ['#3c334c', '#5a4f6a', '#241d33'], 4.5, { gravity: 3.5, life: 1.2, radius: 0.5, up: 2.5 });
  spawnRingEffect(x, y, z, 0xffa24a, radius, 0.42);
  spawnExplosionFlash(x, y, z, radius * 0.62);
  if (player) {
    const pd = Math.hypot(player.x - x, player.y + 1 - y, player.z - z);
    cameraShake = Math.max(cameraShake, clamp(1 - pd / (radius * 3.4), 0, 1) * 0.9);
    if (pd < radius * 2.3) flashWhite = Math.max(flashWhite, clamp(1 - pd / (radius * 2.3), 0, 1) * 0.55);
  }
  sfx.explosion(true);
}
function clientOnDamage(ev) {
  if (!player) return;
  if (typeof ev.hp === 'number') player.hp = ev.hp;
  if (typeof ev.armor === 'number') player.armor = ev.armor | 0;
  player.hpBarDirty = true;
  if (ev.dmg > 0) {
    damageFlash = Math.min(1, damageFlash + 0.42 + ev.dmg * 0.04);
    cameraShake = Math.max(cameraShake, Math.min(0.65, 0.12 + ev.dmg * 0.035));
    if (!ev.dot) sfx.hurt();
  }
}
function clientOnOwnDeath(ev) {
  const c = netClient;
  if (!player || c.deathHandled) return;
  if (matchState !== 'playing' && matchState !== 'ended') return;
  c.deathHandled = true;
  const killerEnt = ev.killer ? (entities.find((e) => e.netId === ev.killer && !e.isPlayer) || null) : null;
  if (player.alive) {
    player.alive = false; player.hp = 0;
    if (player.root) player.root.visible = false;
  }
  handlePlayerDeath(player, killerEnt, ev.cause || 'hit', ev.place || 1);
}
function clientOnEnd(ev) {
  const c = netClient;
  if (c.endHandled || matchState === 'ended') return;
  c.endHandled = true;
  const wNet = ev.w || 0;
  let wEnt = null;
  if (wNet && wNet === c.youNetId) wEnt = player;
  else if (wNet) wEnt = entities.find((e) => e.netId === wNet && !e.isPlayer) || null;
  if (wEnt && wEnt.remoteVisual) { wEnt.alive = true; if (wEnt.root) wEnt.root.visible = true; }
  endMatch(wEnt);
}
function clientHandleEvent(ev) {
  if (!ev || typeof ev !== 'object' || netState.mode !== 'client') return;
  switch (ev.k) {
    case 'feed':
      pushFeed(String(ev.h || ''), ev.o || {});
      break;
    case 'ann':
      announce(String(ev.title || ''), String(ev.sub || ''), ev.d || 1900, { local: true });
      break;
    case 'sfx':
      clientPlayNetSfx(ev.n);
      break;
    case 'spark': {
      let e = null;
      if (ev.id === netClient.youNetId) e = player;
      else { for (const ent of entities) if (ent.netId === ev.id && ent.alive) { e = ent; break; } }
      if (e) {
        const cols = theme.id === 'frost' ? ['#d9f7ff', '#7fe6ff', '#ffffff', '#ffd35c'] : theme.id === 'cosmic' ? ['#ffd35c', '#b48cff', '#7fe8ff', '#ffffff'] : ['#ffe394', '#ffd35c', '#ffab45', '#fff5cc'];
        sparks.burst(new THREE.Vector3(e.x, e.y + 1.1, e.z), 7, cols, 2.2, { gravity: 2.5, life: 0.65, radius: 0.5, up: 1.3 });
      }
      break;
    }
    case 'boom':
      clientBoom(ev.x, ev.y, ev.z, ev.r || 3.4);
      break;
    case 'toast':
      if (ev.armor) showLootToast('armor', ev.added, ev.label || 'Shield points');
      else {
        showLootToast(ev.id, ev.added, ev.label || null);
        const def = ITEMS[ev.id];
        if (def) sfx.loot(def.rarity);
      }
      break;
    case 'full':
      showFullToast(ev.id, ev.count);
      break;
    case 'dmg':
      clientOnDamage(ev);
      break;
    case 'hit':
      if (matchState === 'playing') { flashCrosshair(ev.kill ? 'is-kill' : 'is-hit', 260); if (ev.kill) sfx.kill(); else sfx.hit(); }
      break;
    case 'death':
      clientOnOwnDeath(ev);
      break;
    case 'end':
      clientOnEnd(ev);
      break;
    default:
      break;
  }
}

/* ------------------------------ net hooks -------------------------------- */
function hostHasGreeted() {
  for (const p of netState.peers.values()) if (p.greeted) return true;
  return false;
}
function netOnArenaReady(opts) {
  if (netState.mode === 'host') {
    netState.matchActive = true;
    netState.blockAdds = []; netState.blockRemoves = [];
    netState.hostSnapAcc = NET_SNAP_DT;
    netState.projSeq = 1;
    netState.sfxAt = Object.create(null);
    for (const p of netState.peers.values()) { p.input = null; p.breakCd = 0; }
    if (player) player.netId = 1;
  } else if (netState.mode === 'client') {
    netState.matchActive = true;
    const c = netClient;
    clearClientProjectiles();
    c.remote.clear();
    c.lastSnap = null; c.own = null;
    c.snapMt = null; c.snapLc = null; c.snapCd = null; c.snapSeq = 0; c.snapAt = 0;
    c.banner = { sig: '', state: null };
    c.chestPresent = false;
    c.deathHandled = false; c.endHandled = false; c.matchEnded = false;
    c.phase = 'countdown';
    c.inputAcc = 0; c.lastInputSig = ''; c.lastInputAt = 0;
    c.pendingJ = 0; c.pendingA = 0; c.pendingB = 0;
  }
}
function netOnGoMenu() {
  clearClientProjectiles();
  if (netState.mode === 'host') {
    hostResetSession();
  } else if (netState.mode === 'client') {
    clientTeardown(true);
    clientResetJoinUi();
  }
  netState.matchActive = false;
  netState.blockAdds = []; netState.blockRemoves = [];
  netState.lobbyOpen = false;
}
function netOnSfx(name) {
  if (netState.mode !== 'host' || !netState.matchActive || !netState.peers.size) return;
  if (matchMode !== 'match') return;
  if (!(name in NET_SFX_GAP)) return;
  const now = performance.now();
  if (netState.sfxAt[name] && now - netState.sfxAt[name] < NET_SFX_GAP[name] * 1000) return;
  netState.sfxAt[name] = now;
  hostBroadcast({ k: 'sfx', n: name });
}
function netOnFeed(html, opts) {
  if (netState.mode !== 'host' || !netState.matchActive || !netState.peers.size) return;
  if (!hostHasGreeted()) return;
  const o = {
    icon: opts && opts.icon ? opts.icon : undefined,
    isEvent: !!(opts && opts.isEvent),
    big: !!(opts && opts.big),
    ttl: (opts && opts.ttl) || 6000
  };
  hostBroadcast({ k: 'feed', h: String(html || ''), o });
}
function netOnAnnounce(title, sub, duration, scope) {
  if (scope && scope.local) return;
  if (netState.mode !== 'host' || !netState.matchActive || !netState.peers.size) return;
  hostBroadcast({ k: 'ann', title: String(title || ''), sub: String(sub || ''), d: duration || 1900 });
}
function netSendPersonalAnnounce(e, title, sub, dur) {
  if (netState.mode !== 'host' || !e || !e.isRemoteHuman) return;
  hostSendToPeer(e.peerId, { k: 'ann', title: String(title || ''), sub: String(sub || ''), d: dur || 1900 });
}
function netOnLootSparkle(e) {
  if (netState.mode !== 'host' || !netState.matchActive) return;
  if (!e || !e.isRemoteHuman) return;
  hostSendToPeer(e.peerId, { k: 'spark', id: e.netId });
}
function netOnWorldAdd(rec) {
  if (netState.mode !== 'host' || !netState.matchActive || !rec) return;
  if (matchState !== 'playing' && matchState !== 'countdown') return;
  netState.blockAdds.push([rec.x, rec.y, rec.z, rec.type, rec.kind || 'placed']);
}
function netOnWorldRemove(rec) {
  if (netState.mode !== 'host' || !netState.matchActive || !rec) return;
  if (matchState !== 'playing' && matchState !== 'countdown' && matchState !== 'ended') return;
  netState.blockRemoves.push([rec.x, rec.y, rec.z]);
}
function netOnDamage(source, target, dmg, opts) {
  if (netState.mode !== 'host') return;
  if (target && target.isRemoteHuman) {
    hostSendToPeer(target.peerId, {
      k: 'dmg', dmg: +(+dmg).toFixed(2), hp: +target.hp.toFixed(2), armor: target.armor | 0,
      cause: (opts && opts.cause) || 'hit', dot: !!(opts && opts.dot)
    });
  }
  if (source && source !== target && source.isRemoteHuman) {
    hostSendToPeer(source.peerId, { k: 'hit', kill: !!(target && target.hp <= 0) });
  }
}
function netOnExplode(x, y, z, radius) {
  if (netState.mode !== 'host' || !netState.matchActive || !netState.peers.size) return;
  hostBroadcast({ k: 'boom', x: +(+x).toFixed(2), y: +(+y).toFixed(2), z: +(+z).toFixed(2), r: +(+radius).toFixed(2) });
}
function netRemoteToast(e, idOrArmor, added, label) {
  if (netState.mode !== 'host' || !e || !e.isRemoteHuman) return;
  const ev = idOrArmor === 'armor'
    ? { k: 'toast', armor: 1, added, label: label || 'Shield points' }
    : { k: 'toast', id: idOrArmor, added, label: label || null };
  hostSendToPeer(e.peerId, ev);
}
function netRemoteFull(e, id, count) {
  if (netState.mode !== 'host' || !e || !e.isRemoteHuman) return;
  hostSendToPeer(e.peerId, { k: 'full', id, count });
}
function netOnRemoteDeath(entity, placement, credited, cause) {
  if (netState.mode !== 'host' || !entity || !entity.isRemoteHuman) return;
  hostSendToPeer(entity.peerId, {
    k: 'death', place: placement || 1,
    killer: credited && credited.netId ? credited.netId : 0,
    cause: cause || 'hit'
  });
}
function netOnMatchEnd(winner) {
  if (netState.mode !== 'host') return;
  if (!netState.peers.size) return;
  try {
    hostFlushSnapshot(winner || null);
    hostBroadcast({ k: 'end', w: winner && winner.netId ? winner.netId : 0 });
  } catch (e) { /* ignore */ }
}

/* ------------------------------ frame tick ------------------------------- */
function netFrameTick(dt) {
  if (netState.mode === 'host') {
    if (!netState.matchActive || !netState.peers.size) return;
    if (matchMode !== 'match' || matchState === 'ended') return;
    netState.hostSnapAcc += dt;
    if (netState.hostSnapAcc >= NET_SNAP_DT) {
      netState.hostSnapAcc = Math.min(netState.hostSnapAcc - NET_SNAP_DT, NET_SNAP_DT);
      hostBroadcast(hostBuildSnapshot());
    }
  } else if (netState.mode === 'client') {
    clientInterpolateRemotes(dt);
    clientInterpolateProjectiles(dt);
    if (matchMode === 'match' && netState.matchActive) {
      netClient.inputAcc += dt;
      if (netClient.inputAcc >= NET_INPUT_DT) {
        netClient.inputAcc = Math.min(netClient.inputAcc - NET_INPUT_DT, NET_INPUT_DT);
        if (!paused && (matchState === 'playing' || matchState === 'countdown')) netSendInput(false);
      }
    }
  }
}

/* ------------------------------ rematch button --------------------------- */
function handleAgainPressed() {
  if (netState.mode === 'host') {
    if (netState.lobbyOpen) { hostStartMatch(); return; }
    startMatch();
    return;
  }
  if (netState.mode === 'client') {
    if (matchState === 'ended') {
      clientSend({ t: 'want-again' });
      pushFeed('<b>Rematch requested</b> <span class="feed-dim">— waiting for the host…</span>', { icon: ICONS.double, isEvent: true, ttl: 3200 });
      const again = $('again-btn');
      if (again) { again.disabled = true; setTimeout(() => { again.disabled = false; }, 1800); }
    }
    return;
  }
  startMatch();
}

/* ------------------------------ lobby UI wiring -------------------------- */
function syncHostPrefsUi() {
  const hm = $('host-map-cards');
  if (hm) hm.querySelectorAll('.map-card[data-map]').forEach((b) => b.classList.toggle('is-active', b.getAttribute('data-map') === save.host.map));
  const hb = $('host-bots-seg');
  if (hb) hb.querySelectorAll('button[data-hbots]').forEach((b) => b.classList.toggle('is-active', parseInt(b.getAttribute('data-hbots'), 10) === (save.host.bots | 0)));
  const hd = $('host-difficulty-seg');
  if (hd) hd.querySelectorAll('button[data-hdiff]').forEach((b) => b.classList.toggle('is-active', b.getAttribute('data-hdiff') === save.host.difficulty));
}
function setMenuMode(mode) {
  if (mode !== 'solo' && mode !== 'host' && mode !== 'join') mode = 'solo';
  const tabs = $('mode-tabs');
  if (tabs) {
    tabs.querySelectorAll('.mode-tab[data-mode]').forEach((b) => {
      const on = b.getAttribute('data-mode') === mode;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }
  const panels = { solo: $('solo-panel'), host: $('host-panel'), join: $('join-panel') };
  for (const k in panels) if (panels[k]) panels[k].classList.toggle('is-hidden', k !== mode);
}
function initNetUi() {
  syncHostPrefsUi();
  const tabs = $('mode-tabs');
  if (tabs) {
    tabs.addEventListener('click', (e) => {
      const btn = e.target.closest('.mode-tab[data-mode]');
      if (!btn) return;
      sfx.init(); sfx.uiClick();
      setMenuMode(btn.getAttribute('data-mode'));
    });
  }
  const hm = $('host-map-cards');
  if (hm) {
    hm.addEventListener('click', (e) => {
      const btn = e.target.closest('.map-card[data-map]');
      if (!btn) return;
      const m = btn.getAttribute('data-map');
      if (!THEMES[m] || m === save.host.map) return;
      sfx.init(); sfx.uiClick();
      save.host.map = m; persistSetting('hmap', m);
      syncHostPrefsUi();
      if (netState.mode === 'host' && netState.lobbyOpen) hostBroadcastLobby();
    });
  }
  const hb = $('host-bots-seg');
  if (hb) {
    hb.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-hbots]');
      if (!btn) return;
      const n = parseInt(btn.getAttribute('data-hbots'), 10);
      if (![0, 2, 4, 6].includes(n) || n === save.host.bots) return;
      sfx.init(); sfx.uiClick();
      save.host.bots = n; persistSetting('hbots', n);
      syncHostPrefsUi();
      if (netState.mode === 'host' && netState.lobbyOpen) hostBroadcastLobby();
    });
  }
  const hd = $('host-difficulty-seg');
  if (hd) {
    hd.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-hdiff]');
      if (!btn) return;
      const d = btn.getAttribute('data-hdiff');
      if (!DIFFICULTY[d] || d === save.host.difficulty) return;
      sfx.init(); sfx.uiClick();
      save.host.difficulty = d; persistSetting('hdiff', d);
      syncHostPrefsUi();
      if (netState.mode === 'host' && netState.lobbyOpen) hostBroadcastLobby();
    });
  }
  const on = (id, evName, fn) => { const el = $(id); if (el) el.addEventListener(evName, fn); };
  on('host-room-btn', 'click', () => { sfx.init(); sfx.uiClick(); hostOpenRoomWs(); });
  on('host-copy-code', 'click', () => {
    sfx.uiClick();
    const codeEl = $('host-code');
    netCopyText(codeEl ? codeEl.textContent : '', $('host-copy-code'));
  });
  on('host-start-btn', 'click', () => { sfx.init(); sfx.uiClick(); hostStartMatch(); });
  on('host-leave-btn', 'click', () => {
    sfx.init();
    if (netState.mode === 'host') hostResetSession();
  });
  on('host-webrtc-btn', 'click', () => { sfx.init(); sfx.uiClick(); hostCreateOffer(); });
  on('host-offer-copy', 'click', () => {
    sfx.uiClick();
    const out = $('host-offer-out');
    netCopyText(out ? out.value : '', $('host-offer-copy'));
  });
  on('host-answer-accept', 'click', () => { sfx.init(); sfx.uiClick(); hostAcceptAnswer(); });

  const jc = $('join-code-input');
  if (jc) {
    jc.addEventListener('input', () => {
      const clean = jc.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
      if (jc.value !== clean) jc.value = clean;
    });
    jc.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); sfx.init(); sfx.uiClick(); joinRoomWs(jc.value); }
    });
  }
  on('join-room-btn', 'click', () => { sfx.init(); sfx.uiClick(); joinRoomWs(jc ? jc.value : ''); });
  on('join-leave-btn', 'click', () => { sfx.uiClick(); clientLeaveRoom(); });
  on('join-offer-make', 'click', () => { sfx.init(); sfx.uiClick(); guestMakeAnswer(); });
  on('join-offer-copy', 'click', () => {
    sfx.uiClick();
    const out = $('join-offer-out');
    netCopyText(out ? out.value : '', $('join-offer-copy'));
  });
}
/* ==========================================================================
   09 · menus, match lifecycle, pause/results, render loop and boot
   ========================================================================== */

let resultTimerId = 0;
let deathTime = 0;
let lossInfo = null;
let startGuard = false;
let statsDirty = false;

/* ------------------------------- input helpers ---------------------------- */
function clearInputState() {
  input.keys = Object.create(null);
  input.mouseHeld = false;
  input.rightHeld = false;
  input.dragging = false;
  input.jumpBuffer = 0;
}

function toggleMute() {
  sfx.init();
  sfx.setMuted(!sfx.muted);
  updateMuteButton();
  if (!sfx.muted) sfx.uiClick();
}
function updateMuteButton() {
  const b = $('mute-btn');
  if (!b) return;
  b.classList.toggle('is-muted', !!sfx.muted);
  b.setAttribute('aria-pressed', sfx.muted ? 'true' : 'false');
  b.title = sfx.muted ? 'Unmute (M)' : 'Mute (M)';
}

/* --------------------------------- stats ---------------------------------- */
function finalizeStats(placement, won) {
  if (statsSaved || !player) return;
  statsSaved = true;
  if (won) placement = 1;
  save.stats.matches += 1;
  save.stats.kills += player.kills || 0;
  if (won) save.stats.wins += 1;
  save.stats.best = save.stats.best === null ? placement : Math.min(save.stats.best, placement);
  persistStats();
  updateMenuStats();
}

/* --------------------------------- pause ---------------------------------- */
function togglePause(force) {
  const want = force === undefined ? !paused : !!force;
  if (want === paused) return;
  if (want) {
    if (!(matchMode === 'match' && (matchState === 'playing' || matchState === 'countdown') && player && player.alive)) return;
    paused = true;
    clearInputState();
    releasePointerLock();
    const p = $('pause');
    if (p) { p.classList.remove('is-hidden'); p.style.animation = 'none'; void p.offsetWidth; p.style.animation = ''; }
    sfx.uiClick();
  } else {
    paused = false;
    const p = $('pause');
    if (p) p.classList.add('is-hidden');
    input.locked = document.pointerLockElement === $('game-canvas');
    if (!debugFlags.disableLock && !lockUnavailable) requestLock();
    lastTime = performance.now();
    sfx.uiClick();
  }
}

/* ------------------------------ results / death --------------------------- */
function lossSubtitle() {
  const info = lossInfo || {};
  const k = info.killer;
  const cause = info.cause || 'hit';
  if (cause === 'liquid' || cause === 'void') {
    return k && k !== player ? `${k.name} knocked you into the ${theme.liquidName}.` : `You took an unplanned swim in the ${theme.liquidName}.`;
  }
  if (cause === 'poison') return 'That Chaos Potion had the last laugh.';
  if (cause === 'collapse') return 'The collapsing towers shelled you into oblivion.';
  if (!k) return 'The towers were merciless this round.';
  const verbs = {
    sword: 'bonked you off the towers', arrow: 'sniped you from across the map',
    bomb: 'blew you to pieces', remote: 'obliterated you with a Moonstone Charge',
    snowdash: 'rammed you into next week', steal: 'robbed you and wrecked you',
    explosion: 'blasted you off your pillar'
  };
  return `${k.name} ${verbs[cause] || 'got the better of you'}.`;
}

function handlePlayerDeath(el, credited, cause, placementOverride) {
  if (paused) { paused = false; const p = $('pause'); if (p) p.classList.add('is-hidden'); }
  playerDead = true;
  deathTime = matchTime;
  const remain = entities.filter((e) => e.alive && !e.attract).length;
  playerPlacement = placementOverride || remain + 1;
  const killer = credited || (el && el.lastAttacker && el.lastAttacker !== el ? el.lastAttacker : null);
  lossInfo = { killer, cause: cause || 'hit' };
  finalizeStats(playerPlacement, false);
  releasePointerLock();
  clearInputState();
  damageFlash = 1;
  flashWhite = Math.max(flashWhite, 0.32);
  cameraShake = Math.max(cameraShake, 0.75);
  sfx.lose();
  $('remote-hint').classList.add('is-hidden');
  $('low-hp-vignette').classList.remove('is-active');
  announce('KNOCKED OUT!', `#${playerPlacement} of ${arena.total || (arena.bots + 1)}`, 1700, { local: true });
  if (matchState === 'playing' && remain >= 1) queueResult(1.15, false, false);
}

function queueResult(delay, win, matchOver) {
  clearTimeout(resultTimerId);
  resultTimerId = setTimeout(() => {
    resultTimerId = 0;
    if (matchMode !== 'match') return;
    if (spectating && !matchOver) return;
    if (matchState === 'menu') return;
    showResultOverlay(win, matchOver);
  }, Math.max(0, delay) * 1000);
}

function launchConfetti() {
  const burst = $('result-burst');
  if (!burst) return;
  const colors = ['#ffd35c', '#ff8c3d', '#8cecff', '#ff7ad1', '#8dffc0', '#ffffff', '#a98bff'];
  let html = '';
  for (let i = 0; i < 46; i++) {
    const dx = Math.round(rand(-250, 250));
    const dy = Math.round(rand(70, 430));
    const rot = Math.round(rand(-900, 900));
    const delay = rand(0, 0.35).toFixed(2);
    const dur = rand(2.1, 3.4).toFixed(2);
    const w = Math.round(rand(6, 11)), h = Math.round(rand(10, 17));
    const col = colors[i % colors.length];
    html += `<i class="confetti-piece" style="width:${w}px;height:${h}px;background:${col};--c-dx:${dx}px;--c-dy:${dy}px;--c-rot:${rot}deg;animation-delay:${delay}s;animation-duration:${dur}s"></i>`;
  }
  burst.innerHTML = html;
}

function showResultOverlay(win, matchOver) {
  if (!player) return;
  const total = arena.total || (arena.bots + 1);
  const placement = win ? 1 : (playerPlacement || 1);
  resultShown = true;
  spectating = false;
  $('spectate-bar').classList.add('is-hidden');
  $('hud').classList.remove('is-spectating');
  $('crosshair').classList.add('is-idle');
  $('remote-hint').classList.add('is-hidden');
  releasePointerLock();
  clearInputState();

  const card = $('result-card');
  card.classList.remove('is-win', 'is-loss');
  card.classList.add(win ? 'is-win' : 'is-loss');
  const burst = $('result-burst');
  if (burst) burst.innerHTML = '';

  let kicker, title, sub, placeText;
  if (win) {
    kicker = 'LAST TOWER STANDING';
    title = 'VICTORY!';
    placeText = '#1';
    const rivals = Math.max(1, total - 1);
    sub = `You outlasted all ${rivals} rival${rivals === 1 ? '' : 's'} and took the crown.`;
    launchConfetti();
  } else if (matchOver) {
    kicker = 'FINAL STANDINGS';
    title = winner ? 'MATCH OVER' : 'DRAW';
    placeText = `#${placement}`;
    sub = winner
      ? `${winner.name} took the crown. You placed #${placement} of ${total}.`
      : `Nobody walked away with the crown. You placed #${placement} of ${total}.`;
  } else {
    kicker = 'ELIMINATED';
    title = 'KNOCKED OUT';
    placeText = `#${placement}`;
    sub = lossSubtitle();
  }

  $('result-kicker').textContent = kicker;
  $('result-title').textContent = title;
  $('result-place').textContent = placeText;
  $('result-sub').textContent = sub;
  $('result-kills').textContent = String(player.kills || 0);
  $('result-time').textContent = fmtTime(win ? matchTime : deathTime);
  $('result-loot').textContent = String(runStats.loot || 0);
  $('result-blocks').textContent = String(runStats.blocksPlaced || 0);
  const canSpectate = !win && !matchOver && activeAliveCount() > 0 && matchState !== 'ended';
  $('spectate-btn').classList.toggle('is-hidden', !canSpectate);
  $('result').classList.remove('is-hidden');
  card.style.animation = 'none';
  void card.offsetWidth;
  card.style.animation = '';
}

function beginSpectate() {
  if (matchState === 'ended' || activeAliveCount() <= 0) return;
  resultShown = false;
  spectating = true;
  clearTimeout(resultTimerId);
  resultTimerId = 0;
  $('result').classList.add('is-hidden');
  $('spectate-bar').classList.remove('is-hidden');
  $('hud').classList.add('is-spectating');
  spectateOrbit = 0.72;
  sfx.uiClick();
}

function endMatch(w) {
  if (matchState === 'ended') return;
  winner = w || null;
  const playerWon = !!(winner && winner.isPlayer && player && player.alive);
  matchState = 'ended';
  if (activeEvent) endEvent(true);
  else hideEventBanner();
  bombardCharges = [];
  endgameNextShellAt = 0; endgameShellCount = 0;
  if (typeof netOnMatchEnd === 'function') netOnMatchEnd(winner);
  clearInputState();
  releasePointerLock();
  $('remote-hint').classList.add('is-hidden');
  $('low-hp-vignette').classList.remove('is-active');
  if (playerWon) {
    finalizeStats(1, true);
    sfx.win();
    cameraShake = Math.max(cameraShake, 0.35);
    if (player) {
      sparks.burst(new THREE.Vector3(player.x, player.y + 1.4, player.z), 46,
        ['#ffd35c', '#fff3b0', '#8cecff', '#ff8ad8', '#ffffff'], 7.5, { gravity: 5, life: 1.3, radius: 0.8, up: 4.2 });
      spawnRingEffect(player.x, player.y + 0.2, player.z, 0xffd35c, 5.0, 0.8);
    }
    flashWhite = Math.max(flashWhite, 0.35);
    announce('VICTORY!', 'Last tower standing', 2000, { local: true });
    queueResult(1.3, true, true);
  } else {
    if (!resultShown) sfx.lose();
    if (matchMode === 'match') queueResult(resultShown ? 0.45 : 1.15, false, true);
  }
}

/* --------------------------------- start ---------------------------------- */
function hideCountdown() {
  const cd = $('countdown');
  if (!cd) return;
  cd.classList.add('is-hidden');
  cd.classList.remove('is-go');
  const k = cd.querySelector('.countdown-kicker');
  if (k) k.textContent = 'THE GLASS BREAKS IN';
}

function startMatch(opts) {
  if (startGuard) return;
  startGuard = true;
  setTimeout(() => { startGuard = false; }, 220);
  sfx.init();

  const isNetClientNow = typeof netIsClient === 'function' && netIsClient();
  const nameInput = $('player-name');
  let nm = ((nameInput && nameInput.value) || '').trim().replace(/\s+/g, ' ').slice(0, 14);
  if (!nm) nm = 'You';
  save.name = nm;
  if (nameInput) nameInput.value = nm;
  persistSetting('name', nm);

  clearTimeout(resultTimerId);
  resultTimerId = 0;
  paused = false;
  $('pause').classList.add('is-hidden');
  $('result').classList.add('is-hidden');
  $('spectate-bar').classList.add('is-hidden');
  $('hud').classList.remove('is-spectating');
  resultShown = false;
  spectating = false;
  releasePointerLock();
  clearInputState();
  $('menu').classList.add('is-hidden');
  $('hud').classList.remove('is-hidden');
  $('hud').setAttribute('aria-hidden', 'false');
  clearFeed();
  $('loot-toasts').innerHTML = '';
  $('event-banner').className = 'event-banner is-hidden';
  $('announce').classList.add('is-hidden');
  $('remote-hint').classList.add('is-hidden');
  $('crosshair').classList.remove('is-idle', 'is-hit', 'is-kill', 'is-build', 'is-break');
  $('low-hp-vignette').classList.remove('is-active');
  const dv = $('damage-vignette'); if (dv) dv.style.opacity = '0';
  const fw = $('flash-white'); if (fw) fw.style.opacity = '0';

  matchMode = 'match';
  matchState = 'countdown';
  playerDead = false;
  statsSaved = false;
  winner = null;
  lossInfo = null;
  playerPlacement = 0;
  deathTime = 0;
  matchTime = 0;
  lootClock = 0;
  countdownT = CAGE_TIME;
  countdownShown = -1;
  countdownLastBeep = 99;
  goHideTimer = 0;
  lavaRiseActive = false; lavaReceding = false; lavaEventUsed = false;
  endgameActive = false; lastElimAt = 0;
  doubleLootActive = false; jumpBoostActive = false;
  nextEventAt = Infinity; lastEventType = null; activeEvent = null; eventState = null;
  bombardCharges = [];
  endgameNextShellAt = 0; endgameShellCount = 0;
  chestState = null; chestObject = null;
  damageFlash = 0; flashWhite = 0; cameraShake = 0; aimHit = null;
  camYaw = Math.PI; camPitch = -0.05; strafeTilt = 0; breakCooldown = 0; crosshairTransientUntil = 0;
  input.locked = false;
  runStats = { loot: 0, blocksPlaced: 0 };
  hotbarDirty = true; itemDirty = true;
  slotPopUntil = [0, 0, 0, 0, 0, 0];
  lastHudStats = { hp: -1, armor: -1, low: null, effSig: '' };

  const themeId = (opts && opts.themeId) || save.map;
  const roster = (opts && opts.roster) || null;
  const botCount = (opts && opts.bots !== undefined) ? opts.bots : save.bots;
  setupArena(themeId, botCount, false, roster);
  if (player && typeof player.spawnYaw === 'number') camYaw = player.spawnYaw;
  lavaY = theme.baseLavaY;
  if (liquid) liquid.mesh.position.y = lavaY;
  if (player) { player.kills = 0; player.loot = 0; player.blocksPlaced = 0; }
  if (typeof netOnArenaReady === 'function') netOnArenaReady(opts || {});

  // glass cages around every pillar
  for (const c of arena.centers) createGlassCage(c.wx, c.wz);

  // starter kit (client players receive their kit in the first host snapshot)
  if (!isNetClientNow) {
    silentLoot = true;
    for (const e of entities) if (!e.attract) giveStartingLoot(e);
    silentLoot = false;

    // choose a sensible starting slot
    let startSlot = 0;
    const weaponSlot = player.hotbar.findIndex((s) => s && ITEMS[s.id] && (ITEMS[s.id].type === 'sword' || ITEMS[s.id].type === 'bow'));
    const blockSlot = player.hotbar.findIndex((s) => s && ITEMS[s.id] && ITEMS[s.id].type === 'block');
    if (weaponSlot >= 0) startSlot = weaponSlot;
    else if (blockSlot >= 0) startSlot = blockSlot;
    player.selected = startSlot;
    selectSlot(player, startSlot, { force: true });
    equipViewItem(player.hotbar[startSlot] ? player.hotbar[startSlot].id : null);
  } else {
    player.selected = 0;
    selectSlot(player, 0, { force: true });
    equipViewItem(null);
  }

  // countdown overlay
  const cd = $('countdown');
  cd.classList.remove('is-hidden', 'is-go');
  const k = cd.querySelector('.countdown-kicker');
  if (k) k.textContent = 'THE GLASS BREAKS IN';
  const numEl = $('countdown-num');
  numEl.textContent = '3';
  numEl.style.animation = 'none'; void numEl.offsetWidth; numEl.style.animation = '';

  updateMuteButton();
  renderHotbar();
  updateItemInfo();
  updateVitalsHud();
  updateHudLive(0);
  lastTime = performance.now();

  // try to grab the pointer right away (this call happens inside a click gesture)
  if (!debugFlags.disableLock) requestLock();
}

function updateCountdown(dt) {
  countdownT -= dt;
  const cd = $('countdown');
  const numEl = $('countdown-num');
  if (!cd || !numEl) return;
  if (countdownT > 0) {
    const n = Math.max(1, Math.ceil(countdownT));
    if (n !== countdownShown) {
      countdownShown = n;
      numEl.textContent = String(n);
      numEl.style.animation = 'none'; void numEl.offsetWidth; numEl.style.animation = '';
      sfx.countdown(false);
    }
    return;
  }
  // GO!
  countdownShown = 0;
  const k = cd.querySelector('.countdown-kicker');
  if (k) k.textContent = 'GLASS SHATTERED';
  numEl.textContent = 'GO!';
  cd.classList.add('is-go');
  sfx.countdown(true);
  sfx.alarm();
  shatterCages();
  matchState = 'playing';
  matchTime = 0;
  lootClock = 0.35;
  scheduleNextEvent(16, 23);
  goHideTimer = 0.72;
  flashWhite = Math.max(flashWhite, 0.26);
  cameraShake = Math.max(cameraShake, 0.22);
  lastTime = performance.now();
}

/* ------------------------------- menu / attract --------------------------- */
function updateMenuStats() {
  const w = $('stat-wins'), m = $('stat-matches'), b = $('stat-best'), k = $('stat-kills');
  if (w) w.textContent = String(save.stats.wins || 0);
  if (m) m.textContent = String(save.stats.matches || 0);
  if (b) b.textContent = save.stats.best === null || save.stats.best === undefined ? '—' : '#' + save.stats.best;
  if (k) k.textContent = String(save.stats.kills || 0);
}

function syncMenuControls() {
  const nameInput = $('player-name');
  if (nameInput) nameInput.value = save.name || 'You';
  const botWrap = $('bot-count-seg');
  if (botWrap) botWrap.querySelectorAll('button[data-bots]').forEach((b) => b.classList.toggle('is-active', parseInt(b.getAttribute('data-bots'), 10) === save.bots));
  const diffWrap = $('difficulty-seg');
  if (diffWrap) diffWrap.querySelectorAll('button[data-difficulty]').forEach((b) => b.classList.toggle('is-active', b.getAttribute('data-difficulty') === save.difficulty));
  const maps = $('map-cards');
  if (maps) maps.querySelectorAll('.map-card[data-map]').forEach((b) => b.classList.toggle('is-active', b.getAttribute('data-map') === save.map));
}

function updateMenuUI() {
  syncMenuControls();
  updateMenuStats();
  const sub = $('play-sub');
  if (sub) {
    const diff = DIFFICULTY[save.difficulty] || DIFFICULTY.normal;
    const th = THEMES[save.map] || THEMES.og;
    const players = save.bots + 1;
    sub.textContent = `${players} players · ${diff.name} · ${th.name}`;
  }
}

function rebuildAttract() {
  if (matchMode !== 'attract') return;
  const t = worldTime;
  setupArena(save.map, save.bots, true);
  matchState = 'menu';
  matchMode = 'attract';
  worldTime = t;
  cages = [];
  activeEvent = null;
  eventState = null;
  chestState = null;
  chestObject = null;
  lavaY = theme.baseLavaY;
  lavaRiseActive = false; lavaReceding = false;
  doubleLootActive = false; jumpBoostActive = false;
  if (liquid) liquid.mesh.position.y = lavaY;
  hideEventBanner();
}

function goMenu() {
  if (typeof netOnGoMenu === 'function') netOnGoMenu();
  clearTimeout(resultTimerId);
  resultTimerId = 0;
  paused = false;
  releasePointerLock();
  clearInputState();
  matchMode = 'attract';
  matchState = 'menu';
  playerDead = false;
  resultShown = false;
  spectating = false;
  winner = null;
  lossInfo = null;
  playerPlacement = 0;
  deathTime = 0;
  matchTime = 0;
  lootClock = 0;
  goHideTimer = 0;
  countdownT = 0;
  activeEvent = null; eventState = null;
  bombardCharges = [];
  endgameNextShellAt = 0; endgameShellCount = 0;
  cages = [];
  $('pause').classList.add('is-hidden');
  $('result').classList.add('is-hidden');
  $('spectate-bar').classList.add('is-hidden');
  $('hud').classList.add('is-hidden');
  $('hud').classList.remove('is-spectating');
  $('hud').setAttribute('aria-hidden', 'true');
  $('remote-hint').classList.add('is-hidden');
  $('announce').classList.add('is-hidden');
  hideCountdown();
  hideEventBanner();
  clearFeed();
  $('loot-toasts').innerHTML = '';
  $('crosshair').classList.add('is-idle');
  $('crosshair').classList.remove('is-hit', 'is-kill', 'is-build', 'is-break');
  $('low-hp-vignette').classList.remove('is-active');
  damageFlash = 0; flashWhite = 0; cameraShake = 0; strafeTilt = 0;
  const dv = $('damage-vignette'); if (dv) dv.style.opacity = '0';
  const fw = $('flash-white'); if (fw) fw.style.opacity = '0';
  const menu = $('menu');
  menu.classList.remove('is-hidden');
  menu.scrollTop = 0;
  updateMenuUI();
  setupArena(save.map, save.bots, true);
  matchState = 'menu';
  matchMode = 'attract';
  lavaY = theme.baseLavaY;
  if (liquid) liquid.mesh.position.y = lavaY;
  menuOrbit = 0.72;
  if (!worldTime) worldTime = 0;
  lastTime = performance.now();
}

/* -------------------------------- menu binding ---------------------------- */
function bindUi() {
  // name input
  const nameInput = $('player-name');
  if (nameInput) {
    nameInput.addEventListener('input', () => {
      save.name = nameInput.value.slice(0, 14);
      persistSetting('name', save.name);
    });
    nameInput.addEventListener('change', () => {
      let nm = (nameInput.value || '').trim().replace(/\s+/g, ' ').slice(0, 14);
      if (!nm) nm = 'You';
      nameInput.value = nm;
      save.name = nm;
      persistSetting('name', nm);
    });
    nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); nameInput.blur(); startMatch(); } });
  }
  const dice = $('random-name-btn');
  if (dice) {
    dice.addEventListener('click', () => {
      sfx.init(); sfx.uiClick();
      const pool = RANDOM_CALLSIGNS.filter((n) => n !== save.name);
      const nm = pool[Math.floor(Math.random() * pool.length)] || 'Nova';
      save.name = nm;
      if (nameInput) nameInput.value = nm;
      persistSetting('name', nm);
    });
  }

  // bot count
  const botWrap = $('bot-count-seg');
  if (botWrap) {
    botWrap.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-bots]');
      if (!btn) return;
      const n = parseInt(btn.getAttribute('data-bots'), 10);
      if (![3, 5, 7, 9, 11].includes(n) || n === save.bots) return;
      sfx.init(); sfx.uiClick();
      save.bots = n;
      persistSetting('bots', n);
      updateMenuUI();
      rebuildAttract();
    });
  }

  // difficulty
  const diffWrap = $('difficulty-seg');
  if (diffWrap) {
    diffWrap.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-difficulty]');
      if (!btn) return;
      const d = btn.getAttribute('data-difficulty');
      if (!DIFFICULTY[d] || d === save.difficulty) return;
      sfx.init(); sfx.uiClick();
      save.difficulty = d;
      persistSetting('difficulty', d);
      updateMenuUI();
    });
  }

  // map cards
  const maps = $('map-cards');
  if (maps) {
    maps.addEventListener('click', (e) => {
      const btn = e.target.closest('.map-card[data-map]');
      if (!btn) return;
      const m = btn.getAttribute('data-map');
      if (!THEMES[m] || m === save.map) return;
      sfx.init(); sfx.uiClick();
      save.map = m;
      persistSetting('map', m);
      updateMenuUI();
      rebuildAttract();
    });
  }

  const playBtn = $('play-btn');
  if (playBtn) playBtn.addEventListener('click', () => { sfx.init(); sfx.uiClick(); startMatch(); });

  const muteBtn = $('mute-btn');
  if (muteBtn) muteBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleMute(); });

  // pause buttons
  const on = (id, fn) => { const el = $(id); if (el) el.addEventListener('click', fn); };
  on('resume-btn', () => { sfx.init(); togglePause(false); });
  on('restart-btn', () => { sfx.init(); sfx.uiClick(); if (typeof handleAgainPressed === 'function') handleAgainPressed(); else startMatch(); });
  on('quit-btn', () => { sfx.init(); sfx.uiClick(); goMenu(); });

  // result buttons
  on('again-btn', () => { sfx.init(); sfx.uiClick(); if (typeof handleAgainPressed === 'function') handleAgainPressed(); else startMatch(); });
  on('result-menu-btn', () => { sfx.init(); sfx.uiClick(); goMenu(); });
  on('spectate-btn', () => { beginSpectate(); });
  on('spectate-again-btn', () => { sfx.init(); sfx.uiClick(); if (typeof handleAgainPressed === 'function') handleAgainPressed(); else startMatch(); });
  on('spectate-menu-btn', () => { sfx.init(); sfx.uiClick(); goMenu(); });

  // hotbar clicks
  const hotbar = $('hotbar');
  if (hotbar) {
    hotbar.addEventListener('mousedown', (e) => {
      const btn = e.target.closest('.hotbar-slot');
      if (!btn || !player) return;
      e.preventDefault();
      e.stopPropagation();
      const idx = parseInt(btn.getAttribute('data-slot'), 10);
      if (Number.isFinite(idx)) { sfx.init(); selectSlot(player, idx, { force: true }); }
    });
  }

  // kill the context menu / drag inside the game shell
  $('app').addEventListener('dragstart', (e) => e.preventDefault());
}

/* ------------------------------ dynamic expiry ---------------------------- */
function expireDynamicBlocks() {
  if (!world) return;
  let list = null;
  for (const rec of world.blocks.values()) {
    if (rec.base || !rec.expiresAt) continue;
    if (worldTime >= rec.expiresAt) { (list || (list = [])).push(rec); }
  }
  if (!list) return;
  for (const rec of list) {
    world.removeBlock(rec.x, rec.y, rec.z);
    spawnBlockSparks(rec.x, rec.y, rec.z, rec.type, 3);
  }
}

/* ---------------------------------- loop ---------------------------------- */
function loop(now) {
  rafId = requestAnimationFrame(loop);
  if (!lastTime) lastTime = now;
  let dt = (now - lastTime) / 1000;
  lastTime = now;
  if (!(dt > 0)) dt = 0;
  if (dt > 0.05) dt = 0.05;

  if (matchMode === 'attract' || matchState === 'menu') {
    for (const e of entities) {
      e.yaw = e.spawnYaw + Math.sin((worldTime + dt) * 0.55 + e.idx * 1.9) * 0.42;
    }
    updateWorldVisuals(dt);
    menuOrbit += dt * 0.085;
    updateCameraAndView(dt, false);
    applyOverlayFlashes();
    renderFrame();
    return;
  }

  const onlineNow = typeof netIsOnline === 'function' && netIsOnline();
  if (paused) {
    if (onlineNow) {
      // online matches never freeze: the overlay only stops local control input
      updateClientTimers(dt);
      if (matchState === 'countdown') {
        if (player) { player.wishX = 0; player.wishZ = 0; }
        if (typeof netIsClient === 'function' && netIsClient()) updateCountdownClient(dt); else updateCountdown(dt);
      } else if (matchState === 'playing') {
        simulatePlaying(dt);
      }
      if (typeof netFrameTick === 'function') netFrameTick(dt);
      updateWorldVisuals(dt);
      updateHudLive(dt);
      updateCameraAndView(dt, false);
      applyOverlayFlashes();
      renderFrame();
      return;
    }
    updateCameraAndView(0, true);
    applyOverlayFlashes();
    renderFrame();
    return;
  }

  updateCrosshair(dt);
  updateClientTimers(dt);

  // first-person camera sits inside the player's own head — hide the body so hair/headband never clip the view
  const fpView = !!(player && player.alive && !resultShown && (matchState === 'countdown' || matchState === 'playing'));
  const clientMode = typeof netIsClient === 'function' && netIsClient();

  if (matchState === 'countdown') {
    if (player) { player.wishX = 0; player.wishZ = 0; }
    if (clientMode) updateCountdownClient(dt); else updateCountdown(dt);
  } else if (matchState === 'playing') {
    if (!clientMode) expireDynamicBlocks();
    simulatePlaying(dt);
  }

  if (typeof netFrameTick === 'function') netFrameTick(dt);

  updateWorldVisuals(dt);

  if (player && fpView && matchMode === 'match') {
    const stillFp = player.alive && !resultShown && (matchState === 'countdown' || matchState === 'playing');
    player.root.visible = player.alive && !stillFp;
  }

  // decay feedback overlays/shake
  damageFlash = Math.max(0, damageFlash - dt * 1.5);
  flashWhite = Math.max(0, flashWhite - dt * 2.8);
  cameraShake = Math.max(0, cameraShake - dt * 2.4);

  // GO overlay hide timer
  if (goHideTimer > 0) {
    goHideTimer -= dt;
    if (goHideTimer <= 0) { goHideTimer = 0; hideCountdown(); }
  }

  // orbit when not in first person
  const firstPersonNow = matchMode === 'match' && player && player.alive && !resultShown &&
    (matchState === 'countdown' || matchState === 'playing');
  if (!firstPersonNow) spectateOrbit += dt * 0.1;

  updateHudLive(dt);
  updateCameraAndView(dt, false);
  applyOverlayFlashes();
  renderFrame();
}

/* ---------------------------------- hooks --------------------------------- */
function installDebugHooks() {
  const snap = () => ({
    matchState, matchMode, paused, matchTime, worldTime, lootClock,
    alive: activeAliveCount(), winner: winner ? winner.name : null,
    activeEvent, lavaY, doubleLootActive, jumpBoostActive, goHideTimer,
    resultShown, spectating, pausedFlag: paused, playerDead,
    resultVisible: !$('result').classList.contains('is-hidden'),
    menuVisible: !$('menu').classList.contains('is-hidden'),
    hudVisible: !$('hud').classList.contains('is-hidden'),
    pauseVisible: !$('pause').classList.contains('is-hidden'),
    spectateVisible: !$('spectate-bar').classList.contains('is-hidden'),
    locked: !!input.locked,
    entities: entities.map((e) => ({
      name: e.name, isPlayer: e.isPlayer, alive: e.alive, hp: e.hp, armor: e.armor,
      x: +e.x.toFixed(2), y: +e.y.toFixed(2), z: +e.z.toFixed(2), kills: e.kills,
      blocks: e.blocksPlaced, attract: e.attract, idx: e.idx,
      netId: e.netId || 0, remoteHuman: e.isRemoteHuman, remoteVisual: e.remoteVisual,
      hotbar: e.hotbar.map((s) => (s ? `${s.id}x${s.count}` : null)),
      effects: Object.assign({}, e.effects)
    })),
    player: player ? {
      name: player.name, alive: player.alive, hp: player.hp, armor: player.armor, kills: player.kills,
      x: +player.x.toFixed(2), y: +player.y.toFixed(2), z: +player.z.toFixed(2),
      selected: player.selected, onGround: player.onGround, blocksPlaced: player.blocksPlaced,
      hotbar: player.hotbar.map((s) => (s ? `${s.id}x${s.count}` : null)),
      remote: !!(player.remote && !player.remote.dead)
    } : null,
    projectiles: projectiles.length,
    chest: chestState ? { opened: chestState.opened } : null,
    resultTitle: $('result-title') ? $('result-title').textContent : '',
    resultPlace: $('result-place') ? $('result-place').textContent : '',
    resultSub: $('result-sub') ? $('result-sub').textContent : ''
  });
  window.__lucky = {
    snapshot: snap,
    start: () => startMatch(),
    menu: () => goMenu(),
    forcePause: (v) => togglePause(v),
    beginSpectate: () => beginSpectate(),
    setGod: (v) => { debugFlags.god = !!v; },
    setDisableLock: (v) => { debugFlags.disableLock = !!v; if (v) input.locked = false; },
    aim: (yaw, pitch) => { camYaw = yaw; camPitch = pitch; if (player) { player.yaw = yaw; player.pitch = pitch; } },
    teleport: (x, y, z) => {
      if (!player) return;
      player.x = x; player.y = y; player.z = z; player.vx = player.vy = player.vz = 0; player.onGround = true;
    },
    give: (id, count) => { const ok = addItem(player, id, count); return ok; },
    giveBot: (i, id, count) => { const b = bots[i]; return b ? addItem(b, id, count) : false; },
    giveNet: (netId, id, count) => { const e = entities.find((x) => x.netId === netId); return e ? addItem(e, id, count) : false; },
    select: (i) => selectSlot(player, i, { force: true }),
    lootAll: () => distributeLoot(),
    startEvent: (type) => triggerRandomEvent(type),
    endEvent: () => endEvent(),
    damagePlayer: (n) => damageEntity(player, n, null, { force: true, dot: true, cause: 'hit' }),
    killBot: (i, cause) => { const b = bots[i]; if (b && b.alive) { b.hp = 0; handleDeath(b, player, cause || 'sword'); } },
    eliminateBots: (keep) => {
      const alive = bots.filter((b) => b.alive && !b.attract);
      for (let i = keep || 0; i < alive.length; i++) { alive[i].hp = 0; handleDeath(alive[i], player, 'sword'); }
    },
    setPlayerPos: (x, z, y) => { if (player) { player.x = x; player.z = z; if (y !== undefined) player.y = y; player.vx = player.vy = player.vz = 0; } },
    setBotPos: (i, x, z, y) => { const b = bots[i]; if (b) { b.x = x; b.z = z; if (y !== undefined) b.y = y; b.vx = b.vy = b.vz = 0; b.wishX = 0; b.wishZ = 0; } },
    hpBot: (i, hp) => { const b = bots[i]; if (b) { b.hp = hp; b.hpBarDirty = true; } },
    explodeAt: (x, y, z, opts) => explode(x, y, z, opts || { owner: null, cause: 'explosion' }),
    spawnChest: () => beginEvent('chest'),
    speed: (mul) => { debugFlags.speedMul = mul || 1; },
    probe: (yaw, pitch) => {
      if (!player) return null;
      const eye = entityEye(player, new THREE.Vector3());
      const cp = Math.cos(pitch);
      const dir = new THREE.Vector3(-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp);
      const hit = raycastBlocks(eye, dir, REACH);
      const assist = findBridgeAssist(player, eye, dir);
      return {
        eye: eye.toArray().map((v) => +v.toFixed(3)), dir: dir.toArray().map((v) => +v.toFixed(3)),
        hit: hit ? { x: hit.x, y: hit.y, z: hit.z, nx: hit.nx, ny: hit.ny, nz: hit.nz, dist: +hit.dist.toFixed(2), kind: hit.rec && hit.rec.kind } : null,
        assist
      };
    },
    debugFlags, input,
    get player() { return player; }, get bots() { return bots; }, get entities() { return entities; },
    get world() { return world; }, get projectiles() { return projectiles; }, get effects() { return effects; },
    get theme() { return theme; }, get arena() { return arena; }, get camera() { return camera; },
    get renderer() { return renderer; }, get scene() { return scene; },
    get viewRoot() { return viewRoot; }, get viewScene() { return viewScene; }, get viewItemGroup() { return viewItemGroup; }, get vmState() { return vmState; },
    get paused() { return paused; }, get matchState() { return matchState; }, get matchMode() { return matchMode; },
    get activeEvent() { return activeEvent; }, get lavaY() { return lavaY; }, get winner() { return winner; },
    get runStats() { return runStats; }, get save() { return save; }, get chestState() { return chestState; },
    get net() { return typeof netState !== 'undefined' ? netState : null; },
    get netClient() { return typeof netClientDebug === 'function' ? netClientDebug() : null; },
    THREE
  };
}

/* ---------------------------------- boot ---------------------------------- */
function boot() {
  try {
    initHudSkeleton();
    initRenderer();
    initViewScene();
    initInputListeners();
    bindUi();
    if (typeof initNetUi === 'function') initNetUi();
    updateMuteButton();
  } catch (err) {
    console.error('Lucky Towers failed to boot:', err);
    const note = $('error-note');
    if (note) note.classList.remove('is-hidden');
    return;
  }
  installDebugHooks();
  goMenu();
  lastTime = performance.now();
  rafId = requestAnimationFrame(loop);

  // stop the tab from scrolling on space / arrow keys while playing
  window.addEventListener('keydown', (e) => {
    if (matchMode === 'match' && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      if (!isTypingTarget(e)) e.preventDefault();
    }
  }, { passive: false });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();

})();
