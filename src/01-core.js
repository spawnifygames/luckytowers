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
