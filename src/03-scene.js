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
